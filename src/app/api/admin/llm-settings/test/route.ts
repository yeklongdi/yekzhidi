import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { decryptSecret } from "@/lib/crypto";
import { testLlmConnection } from "@/lib/llm/provider";
import { handleApiError } from "@/lib/api-helpers";

const testSchema = z.object({
  provider: z.enum(["OPENAI_COMPATIBLE", "GEMINI"]).optional(),
  baseUrl: z.string().trim().optional(),
  apiKey: z.string().trim().optional(),
  modelName: z.string().trim().optional(),
  temperature: z.number().min(0).max(2).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = testSchema.parse(await req.json().catch(() => ({})));
    const saved = await prisma.llmSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const provider = body.provider || saved.provider;
    const baseUrl =
      body.baseUrl ||
      saved.baseUrl ||
      (provider === "GEMINI"
        ? "https://generativelanguage.googleapis.com"
        : "https://api.openai.com/v1");
    const modelName = body.modelName || saved.modelName;
    const temperature = body.temperature ?? saved.temperature;

    let apiKey = body.apiKey?.trim() || "";
    if (!apiKey) {
      if (!saved.encryptedApiKey) {
        return NextResponse.json(
          { ok: false, error: "请先填入 API Key 再测试连通性" },
          { status: 400 },
        );
      }
      apiKey = decryptSecret(saved.encryptedApiKey);
    }

    const result = await testLlmConnection({
      provider,
      baseUrl,
      apiKey,
      modelName,
      temperature,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
