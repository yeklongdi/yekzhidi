import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const createCustomerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  companyName: z.string().min(2),
  contactName: z.string().min(1),
  phone: z.string().min(5),
  priceTier: z.enum(["STANDARD", "CONTRACTOR", "VIP"]).default("STANDARD"),
  habitTags: z.string().max(400).default(""),
  preferredBrands: z.string().max(300).default(""),
  habitNotes: z.string().max(1500).default(""),
});

export async function GET() {
  try {
    await requireAdmin();
    const customers = await prisma.user.findMany({
      where: { role: "CUSTOMER" },
      select: {
        id: true,
        email: true,
        status: true,
        companyName: true,
        contactName: true,
        phone: true,
        priceTier: true,
        habitTags: true,
        preferredBrands: true,
        habitNotes: true,
        createdAt: true,
        _count: { select: { sessions: true, inquiries: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ customers });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = createCustomerSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: "该邮箱已存在" }, { status: 409 });
    }

    const passwordHash = await hashPassword(body.password);
    const customer = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: "CUSTOMER",
        status: "ACTIVE",
        companyName: body.companyName.trim(),
        contactName: body.contactName.trim(),
        phone: body.phone.trim(),
        priceTier: body.priceTier,
        habitTags: body.habitTags.trim(),
        preferredBrands: body.preferredBrands.trim(),
        habitNotes: body.habitNotes.trim(),
      },
      select: {
        id: true,
        email: true,
        status: true,
        companyName: true,
        contactName: true,
        phone: true,
        priceTier: true,
        habitTags: true,
        preferredBrands: true,
        habitNotes: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
