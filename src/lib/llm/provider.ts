export type LlmProviderType = "OPENAI_COMPATIBLE" | "GEMINI";

export interface LlmConfigInput {
  provider: LlmProviderType | string;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature: number;
}

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
  imageDataUrls?: string[];
}

export interface LlmCallResult {
  content: string;
  modelUsed: string;
}

function normalizeBaseUrl(url: string, fallback: string): string {
  return (url || fallback).trim().replace(/\/+$/, "");
}

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

/**
 * Calls either an OpenAI-compatible /chat/completions endpoint or Google Gemini REST API.
 * Supports optional multimodal imageDataUrls on user turns.
 */
export async function callLlm(
  config: LlmConfigInput,
  messages: ChatTurn[],
  timeoutMs = 55000,
): Promise<LlmCallResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (config.provider === "GEMINI") {
      const base = normalizeBaseUrl(
        config.baseUrl,
        "https://generativelanguage.googleapis.com",
      );
      const cleanBase = base.endsWith("/v1beta") ? base : `${base}/v1beta`;
      const modelPath = config.modelName.startsWith("models/")
        ? config.modelName
        : `models/${config.modelName}`;
      const endpoint = `${cleanBase}/${modelPath}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

      const systemParts = messages
        .filter((m) => m.role === "system")
        .map((m) => ({ text: m.content }));
      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => {
          const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> =
            [{ text: m.content }];
          for (const url of m.imageDataUrls || []) {
            const parsed = splitDataUrl(url);
            if (parsed) {
              parts.push({ inlineData: parsed });
            }
          }
          return {
            role: m.role === "assistant" ? "model" : "user",
            parts,
          };
        });

      const body: Record<string, unknown> = {
        contents,
        generationConfig: {
          temperature: config.temperature,
        },
      };
      if (systemParts.length > 0) {
        body.systemInstruction = { parts: systemParts };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data?.error?.message || `Gemini HTTP ${res.status} ${res.statusText}`;
        throw new Error(msg);
      }

      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || "")
          .join("") || "";
      if (!text) {
        throw new Error("Gemini returned an empty response");
      }
      return { content: text, modelUsed: config.modelName };
    }

    // OPENAI_COMPATIBLE
    const base = normalizeBaseUrl(config.baseUrl, "https://api.openai.com/v1");
    const endpoint = base.endsWith("/chat/completions")
      ? base
      : `${base}/chat/completions`;

    const formattedMessages = messages.map((m) => {
      if (m.role === "user" && m.imageDataUrls && m.imageDataUrls.length > 0) {
        return {
          role: m.role,
          content: [
            { type: "text", text: m.content },
            ...m.imageDataUrls.map((url) => ({
              type: "image_url",
              image_url: { url },
            })),
          ],
        };
      }
      return { role: m.role, content: m.content };
    });

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.modelName,
        temperature: config.temperature,
        messages: formattedMessages,
      }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        data?.error?.message ||
        data?.message ||
        `OpenAI-compatible HTTP ${res.status} ${res.statusText}`;
      throw new Error(msg);
    }

    const text = data?.choices?.[0]?.message?.content;
    if (!text || typeof text !== "string") {
      throw new Error("LLM endpoint returned an empty response");
    }
    return { content: text, modelUsed: data?.model || config.modelName };
  } finally {
    clearTimeout(timer);
  }
}

export async function testLlmConnection(config: LlmConfigInput): Promise<{
  ok: boolean;
  latencyMs: number;
  replyPreview?: string;
  error?: string;
}> {
  const started = Date.now();
  try {
    const res = await callLlm(
      config,
      [
        {
          role: "system",
          content: "You are a health check responder. Reply briefly with OK.",
        },
        { role: "user", content: "Reply with OK." },
      ],
      15000,
    );
    return {
      ok: true,
      latencyMs: Date.now() - started,
      replyPreview: res.content.slice(0, 120),
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : "Unknown connection error",
    };
  }
}
