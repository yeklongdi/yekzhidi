import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { draftRuleFromAdminInstruction } from "@/lib/ai/chat-service";
import { handleApiError } from "@/lib/api-helpers";

const teachSchema = z.object({
  instruction: z.string().trim().min(4, "请输入要教给叶智帝的业务经验或规则").max(2000),
  autoSave: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = teachSchema.parse(await req.json());

    const draft = await draftRuleFromAdminInstruction(body.instruction);

    if (body.autoSave) {
      const rule = await prisma.knowledgeRule.create({
        data: {
          title: draft.title,
          category: draft.category,
          triggerKeywords: draft.triggerKeywords,
          ruleContent: draft.ruleContent,
          priority: draft.priority,
          sourceType: "ADMIN_CHAT",
          isActive: true,
        },
      });
      return NextResponse.json({ draft, rule, saved: true }, { status: 201 });
    }

    return NextResponse.json({ draft, saved: false });
  } catch (err) {
    return handleApiError(err);
  }
}
