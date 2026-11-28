import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const patchProductSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  subCategory: z.string().trim().max(80).optional(),
  brand: z.string().trim().max(80).optional(),
  standard: z.string().trim().max(120).optional(),
  material: z.string().trim().max(80).optional(),
  sizeSpec: z.string().trim().max(120).optional(),
  finish: z.string().trim().max(80).optional(),
  roughInSpec: z.string().trim().max(200).optional(),
  requiredAccessories: z.string().trim().max(300).optional(),
  packing: z.string().trim().max(80).optional(),
  unitPriceRm: z.number().nonnegative().nullable().optional(),
  priceUnit: z.string().trim().max(30).optional(),
  stockStatus: z.enum(["IN_STOCK", "LOW_STOCK", "INDENT"]).optional(),
  description: z.string().trim().max(1000).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = patchProductSchema.parse(await req.json());
    const product = await prisma.product.update({
      where: { id },
      data: body,
    });
    return NextResponse.json({ product });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
