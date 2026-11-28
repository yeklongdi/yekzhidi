import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const resolveSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  title: z.string().trim().min(2).max(120).optional(),
  category: z
    .enum(["GENERAL", "ACCESSORY", "PRICING", "SUBSTITUTION", "INSTALLATION", "CUSTOMER_HABIT"])
    .optional(),
  triggerKeywords: z.string().trim().max(500).optional(),
  ruleContent: z.string().trim().min(2).max(3000).optional(),
  priority: z.number().int().min(1).max(100).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const body = resolveSchema.parse(await req.json());

    const msg = await prisma.chatMessage.findUnique({ where: { id } });
    if (!msg || msg.role !== "ASSISTANT") {
      return NextResponse.json({ error: "未找到该条 AI 对话记录" }, { status: 404 });
    }

    if (body.action === "REJECT") {
      const updated = await prisma.chatMessage.update({
        where: { id },
        data: { feedbackStatus: "REJECTED" },
      });
      return NextResponse.json({ message: updated, rule: null });
    }

    const ruleContent = body.ruleContent || msg.feedbackNote || "";
    if (!ruleContent.trim()) {
      return NextResponse.json({ error: "采纳写入规则时必须有规则内容" }, { status: 400 });
    }

    const title = body.title || ruleContent.slice(0, 28);

    const [updatedMsg, createdRule] = await prisma.$transaction([
      prisma.chatMessage.update({
        where: { id },
        data: { feedbackStatus: "APPROVED" },
      }),
      prisma.knowledgeRule.create({
        data: {
          title,
          category: body.category || "GENERAL",
          triggerKeywords: body.triggerKeywords || "",
          ruleContent,
          priority: body.priority ?? 30,
          sourceType: "FEEDBACK_APPROVED",
          sourceMessageId: id,
          isActive: true,
        },
      }),
    ]);

    return NextResponse.json({ message: updatedMsg, rule: createdRule }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
