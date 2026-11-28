import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { generateAssistantReply } from "@/lib/ai/chat-service";
import { handleApiError } from "@/lib/api-helpers";

const messageSchema = z
  .object({
    sessionId: z.string().optional(),
    message: z.string().max(4000).default(""),
    attachments: z
      .array(
        z.object({
          name: z.string().min(1).max(200),
          kind: z.enum(["EXCEL", "WORD", "TEXT", "IMAGE", "PDF", "OTHER"]),
          mimeType: z.string().max(150).default(""),
          extractedText: z.string().max(25000).default(""),
          summary: z.string().max(150).default(""),
          imageDataUrl: z.string().max(4_000_000).optional(),
        }),
      )
      .max(5)
      .optional(),
    customLlm: z
      .object({
        provider: z.enum(["OPENAI_COMPATIBLE", "GEMINI"]),
        baseUrl: z.string().trim().min(1),
        apiKey: z.string().trim().min(4),
        modelName: z.string().trim().min(1),
        temperature: z.number().min(0).max(2).default(0.2),
      })
      .optional(),
  })
  .refine(
    (d) => d.message.trim().length > 0 || (d.attachments && d.attachments.length > 0),
    { message: "请输入问题或上传文件" },
  );

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = messageSchema.parse(await req.json());
    const effectiveMsg =
      body.message.trim() ||
      "请帮我解析上传的文件，集中整理并匹配所有商品型号；如有目录未收录的请提示我向人工客服提问。";

    let sessionId = body.sessionId;
    if (sessionId) {
      const existing = await prisma.chatSession.findUnique({
        where: { id: sessionId },
      });
      if (!existing || existing.userId !== user.id) {
        return NextResponse.json({ error: "会话不存在" }, { status: 404 });
      }
    } else {
      const firstLabel =
        body.attachments && body.attachments.length > 0
          ? `[文件] ${body.attachments[0].name}`
          : effectiveMsg;
      const created = await prisma.chatSession.create({
        data: {
          userId: user.id,
          title: firstLabel.slice(0, 36),
        },
      });
      sessionId = created.id;
    }

    const allowByok = process.env.NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT !== "false";

    const result = await generateAssistantReply({
      user,
      sessionId,
      userMessage: effectiveMsg,
      attachments: body.attachments,
      customLlm: allowByok ? body.customLlm : undefined,
    });

    return NextResponse.json({
      sessionId,
      userMessageRecord: result.userMessageRecord,
      message: result.message,
      matchedProducts: result.matchedProducts,
      llmUsed: result.llmUsed,
      llmError: result.llmError,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
