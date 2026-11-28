import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const feedbackSchema = z.object({
  messageId: z.string().min(1),
  feedbackNote: z.string().min(2, "请填写具体的纠偏或补充说明").max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = feedbackSchema.parse(await req.json());

    const msg = await prisma.chatMessage.findUnique({
      where: { id: body.messageId },
      include: { session: true },
    });

    if (!msg || msg.role !== "ASSISTANT") {
      return NextResponse.json({ error: "未找到对应的 AI 回复" }, { status: 404 });
    }
    if (msg.session.userId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "无权对该对话提交反馈" }, { status: 403 });
    }

    const updated = await prisma.chatMessage.update({
      where: { id: msg.id },
      data: {
        feedbackStatus: "PENDING",
        feedbackNote: body.feedbackNote.trim(),
        feedbackAt: new Date(),
      },
    });

    return NextResponse.json({
      message: updated,
      info: "感谢反馈！已提交至管理员待审队列，确认后将写入叶智帝业务规则库。",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
