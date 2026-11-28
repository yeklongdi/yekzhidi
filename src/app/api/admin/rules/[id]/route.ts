import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const patchRuleSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  category: z
    .enum(["GENERAL", "ACCESSORY", "PRICING", "SUBSTITUTION", "INSTALLATION", "CUSTOMER_HABIT"])
    .optional(),
  triggerKeywords: z.string().trim().max(500).optional(),
  ruleContent: z.string().trim().min(2).max(3000).optional(),
  priority: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = patchRuleSchema.parse(await req.json());
    const rule = await prisma.knowledgeRule.update({
      where: { id },
      data: body,
    });
    return NextResponse.json({ rule });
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
    await prisma.knowledgeRule.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
