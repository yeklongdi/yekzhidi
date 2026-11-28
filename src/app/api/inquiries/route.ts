import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { canViewPrice } from "@/lib/pricing/policy";
import { handleApiError } from "@/lib/api-helpers";

const inquirySchema = z
  .object({
    type: z.enum(["QUOTE", "QUESTION"]).default("QUESTION"),
    questionTopic: z.string().max(200).optional(),
    companyName: z.string().min(1, "请填写公司名称"),
    contactName: z.string().min(1, "请填写联系人"),
    phone: z.string().min(5, "请填写联系电话"),
    notes: z.string().max(3000).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().optional(),
          sku: z.string().min(1),
          name: z.string().min(1),
          sizeSpec: z.string().optional(),
          quantity: z.number().int().min(1).max(100000),
        }),
      )
      .default([]),
  })
  .superRefine((data, ctx) => {
    if (data.type === "QUOTE" && data.items.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "提交记录请至少加入一件商品",
      });
    }
    if (
      data.type === "QUESTION" &&
      !(data.questionTopic || "").trim() &&
      !(data.notes || "").trim() &&
      data.items.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "请填写要向人工客服提问的问题内容或关联商品",
      });
    }
  });

export async function GET() {
  try {
    const user = await requireUser();
    const inquiries = await prisma.inquiry.findMany({
      where: { userId: user.id },
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ inquiries });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const [user, siteSetting] = await Promise.all([
      getCurrentUser(),
      prisma.siteSetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    const body = inquirySchema.parse(await req.json());
    const allowPrice = canViewPrice(siteSetting.priceVisibility, user);

    const productIds = body.items
      .map((i) => i.productId)
      .filter((id): id is string => Boolean(id));
    const dbProducts =
      productIds.length > 0
        ? await prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, unitPriceRm: true },
          })
        : [];
    const priceMap = new Map(dbProducts.map((p) => [p.id, p.unitPriceRm]));

    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
      now.getDate(),
    ).padStart(2, "0")}`;
    const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
    const prefix = body.type === "QUESTION" ? "ASK" : "INQ";
    const inquiryCode = `${prefix}-${datePart}-${randPart}`;

    const created = await prisma.inquiry.create({
      data: {
        inquiryCode,
        type: body.type,
        questionTopic: (body.questionTopic || "").trim(),
        userId: user?.id ?? null,
        companyName: body.companyName.trim(),
        contactName: body.contactName.trim(),
        phone: body.phone.trim(),
        notes: (body.notes || "").trim(),
        items:
          body.items.length > 0
            ? {
                create: body.items.map((item) => ({
                  productId: item.productId || null,
                  sku: item.sku,
                  name: item.name,
                  sizeSpec: item.sizeSpec || "",
                  quantity: item.quantity,
                  unitPrice:
                    allowPrice && item.productId
                      ? (priceMap.get(item.productId) ?? null)
                      : null,
                })),
              }
            : undefined,
      },
      include: { items: true },
    });

    return NextResponse.json({ inquiry: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
