import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { testLlmConnection } from "@/lib/llm/provider";
import { handleApiError } from "@/lib/api-helpers";

const testByokSchema = z.object({
  provider: z.enum(["OPENAI_COMPATIBLE", "GEMINI"]),
  baseUrl: z.string().trim().min(1),
  apiKey: z.string().trim().min(4),
  modelName: z.string().trim().min(1),
  temperature: z.number().min(0).max(2).default(0.2),
});

export async function POST(req: NextRequest) {
  try {
    if (process.env.NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT === "false") {
      return NextResponse.json({ ok: false, error: "当前已关闭客户自定义 API 入口" }, { status: 403 });
    }
    await requireUser();
    const body = testByokSchema.parse(await req.json());
    const result = await testLlmConnection(body);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
