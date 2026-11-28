import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const siteSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  whatsappNumber: z.string().trim().min(6).max(30),
  priceVisibility: z.enum(["HIDDEN_QUOTE_ONLY", "LOGGED_IN_ONLY", "PUBLIC_REFERENCE"]),
  allowSelfRegister: z.boolean(),
  requireApproval: z.boolean(),
});

export async function GET() {
  try {
    await requireAdmin();
    const setting = await prisma.siteSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    return NextResponse.json({ setting });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireAdmin();
    const body = siteSchema.parse(await req.json());
    const setting = await prisma.siteSetting.upsert({
      where: { id: 1 },
      update: body,
      create: { id: 1, ...body },
    });
    return NextResponse.json({ setting });
  } catch (err) {
    return handleApiError(err);
  }
}
