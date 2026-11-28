import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { encryptSecret, maskSecret } from "@/lib/crypto";
import { handleApiError } from "@/lib/api-helpers";

const updateSchema = z.object({
  provider: z.enum(["OPENAI_COMPATIBLE", "GEMINI"]),
  baseUrl: z.string().trim().max(300),
  apiKey: z.string().trim().optional(),
  modelName: z.string().trim().min(1, "请填写模型名称").max(120),
  temperature: z.number().min(0).max(2),
  systemPersona: z.string().max(4000).optional(),
  isEnabled: z.boolean(),
});

export async function GET() {
  try {
    await requireAdmin();
    const setting = await prisma.llmSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    return NextResponse.json({
      setting: {
        provider: setting.provider,
        baseUrl: setting.baseUrl,
        hasApiKey: Boolean(setting.encryptedApiKey),
        apiKeyHint: setting.apiKeyHint || "",
        modelName: setting.modelName,
        temperature: setting.temperature,
        systemPersona: setting.systemPersona,
        isEnabled: setting.isEnabled,
        updatedAt: setting.updatedAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireAdmin();
    const body = updateSchema.parse(await req.json());

    const existing = await prisma.llmSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    const data: Record<string, unknown> = {
      provider: body.provider,
      baseUrl:
        body.baseUrl ||
        (body.provider === "GEMINI"
          ? "https://generativelanguage.googleapis.com"
          : "https://api.openai.com/v1"),
      modelName: body.modelName,
      temperature: body.temperature,
      systemPersona: body.systemPersona ?? "",
      isEnabled: body.isEnabled,
    };

    if (body.apiKey && body.apiKey.trim().length > 0) {
      const rawKey = body.apiKey.trim();
      data.encryptedApiKey = encryptSecret(rawKey);
      data.apiKeyHint = maskSecret(rawKey);
    } else if (!existing.encryptedApiKey && body.isEnabled) {
      return NextResponse.json(
        { error: "启用大模型前请先填入 API Key" },
        { status: 400 },
      );
    }

    const updated = await prisma.llmSetting.update({
      where: { id: 1 },
      data,
    });

    return NextResponse.json({
      setting: {
        provider: updated.provider,
        baseUrl: updated.baseUrl,
        hasApiKey: Boolean(updated.encryptedApiKey),
        apiKeyHint: updated.apiKeyHint || "",
        modelName: updated.modelName,
        temperature: updated.temperature,
        systemPersona: updated.systemPersona,
        isEnabled: updated.isEnabled,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
