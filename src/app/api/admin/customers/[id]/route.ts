import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const patchCustomerSchema = z.object({
  status: z.enum(["ACTIVE", "PENDING", "DISABLED"]).optional(),
  priceTier: z.enum(["STANDARD", "CONTRACTOR", "VIP"]).optional(),
  habitTags: z.string().max(400).optional(),
  preferredBrands: z.string().max(300).optional(),
  habitNotes: z.string().max(1500).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = patchCustomerSchema.parse(await req.json());

    const customer = await prisma.user.update({
      where: { id },
      data: body,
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
    return NextResponse.json({ customer });
  } catch (err) {
    return handleApiError(err);
  }
}
