import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const productSchema = z.object({
  sku: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(60),
  subCategory: z.string().trim().max(80).default(""),
  brand: z.string().trim().max(80).default("Naga Pipe"),
  standard: z.string().trim().max(120).default(""),
  material: z.string().trim().max(80).default(""),
  sizeSpec: z.string().trim().max(120).default(""),
  finish: z.string().trim().max(80).default(""),
  roughInSpec: z.string().trim().max(200).default(""),
  requiredAccessories: z.string().trim().max(300).default(""),
  packing: z.string().trim().max(80).default(""),
  unitPriceRm: z.number().nonnegative().nullable().optional(),
  priceUnit: z.string().trim().max(30).default("pc"),
  stockStatus: z.enum(["IN_STOCK", "LOW_STOCK", "INDENT"]).default("IN_STOCK"),
  description: z.string().trim().max(1000).default(""),
  imagePath: z.string().trim().nullable().optional(),
  isActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const sp = req.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim();
    const category = (sp.get("category") || "").trim();
    const page = Math.max(1, Number(sp.get("page") || 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(sp.get("pageSize") || 30) || 30));

    const where: Record<string, unknown> = {};
    if (category) where.category = category;
    if (q) {
      where.OR = [
        { sku: { contains: q } },
        { name: { contains: q } },
        { brand: { contains: q } },
        { sizeSpec: { contains: q } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return NextResponse.json({
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = productSchema.parse(await req.json());
    const created = await prisma.product.create({
      data: {
        ...body,
        unitPriceRm: body.unitPriceRm ?? null,
        imagePath: body.imagePath || null,
        sourceSheet: "ADMIN_MANUAL",
      },
    });
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
