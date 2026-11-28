import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const ruleSchema = z.object({
  title: z.string().trim().min(2, "请填写规则标题").max(120),
  category: z
    .enum(["GENERAL", "ACCESSORY", "PRICING", "SUBSTITUTION", "INSTALLATION", "CUSTOMER_HABIT"])
    .default("GENERAL"),
  triggerKeywords: z.string().trim().max(500).default(""),
  ruleContent: z.string().trim().min(2, "请填写规则内容").max(3000),
  priority: z.number().int().min(1).max(100).default(20),
  sourceType: z.enum(["ADMIN_FORM", "ADMIN_CHAT", "FEEDBACK_APPROVED"]).default("ADMIN_FORM"),
  isActive: z.boolean().default(true),
});

export async function GET() {
  try {
    await requireAdmin();
    const rules = await prisma.knowledgeRule.findMany({
      orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
    });
    return NextResponse.json({ rules });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = ruleSchema.parse(await req.json());
    const rule = await prisma.knowledgeRule.create({ data: body });
    return NextResponse.json({ rule }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
