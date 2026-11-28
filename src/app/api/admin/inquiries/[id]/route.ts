import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const patchInquirySchema = z.object({
  status: z.enum(["NEW", "QUOTED", "CLOSED"]).optional(),
  adminNotes: z.string().max(1500).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = patchInquirySchema.parse(await req.json());
    const inquiry = await prisma.inquiry.update({
      where: { id },
      data: body,
      include: { items: true },
    });
    return NextResponse.json({ inquiry });
  } catch (err) {
    return handleApiError(err);
  }
}
