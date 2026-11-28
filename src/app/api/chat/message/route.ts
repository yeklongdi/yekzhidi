import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { generateAssistantReply } from "@/lib/ai/chat-service";
import { handleApiError } from "@/lib/api-helpers";

const messageSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().min(1, "请输入问题").max(2000),
  customLlm: z
    .object({
      provider: z.enum(["OPENAI_COMPATIBLE", "GEMINI"]),
      baseUrl: z.string().trim().min(1),
      apiKey: z.string().trim().min(4),
      modelName: z.string().trim().min(1),
      temperature: z.number().min(0).max(2).default(0.2),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = messageSchema.parse(await req.json());

    let sessionId = body.sessionId;
    if (sessionId) {
      const existing = await prisma.chatSession.findUnique({
        where: { id: sessionId },
      });
      if (!existing || existing.userId !== user.id) {
        return NextResponse.json({ error: "会话不存在" }, { status: 404 });
      }
    } else {
      const created = await prisma.chatSession.create({
        data: {
          userId: user.id,
          title: body.message.trim().slice(0, 36),
        },
      });
      sessionId = created.id;
    }

    const allowByok = process.env.NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT !== "false";

    const result = await generateAssistantReply({
      user,
      sessionId,
      userMessage: body.message.trim(),
      customLlm: allowByok ? body.customLlm : undefined,
    });

    return NextResponse.json({
      sessionId,
      message: result.message,
      matchedProducts: result.matchedProducts,
      llmUsed: result.llmUsed,
      llmError: result.llmError,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
