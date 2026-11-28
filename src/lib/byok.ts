export interface CustomerByokConfig {
  enabled: boolean;
  provider: "OPENAI_COMPATIBLE" | "GEMINI";
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature: number;
}

const BYOK_STORAGE_KEY = "nagapipe_customer_byok_v1";

export const DEFAULT_BYOK_CONFIG: CustomerByokConfig = {
  enabled: false,
  provider: "OPENAI_COMPATIBLE",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  modelName: "gpt-4o-mini",
  temperature: 0.2,
};

export function loadCustomerByok(): CustomerByokConfig {
  if (typeof window === "undefined") return { ...DEFAULT_BYOK_CONFIG };
  try {
    const raw = localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BYOK_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed.enabled),
      provider: parsed.provider === "GEMINI" ? "GEMINI" : "OPENAI_COMPATIBLE",
      baseUrl: String(parsed.baseUrl || DEFAULT_BYOK_CONFIG.baseUrl),
      apiKey: String(parsed.apiKey || ""),
      modelName: String(parsed.modelName || DEFAULT_BYOK_CONFIG.modelName),
      temperature:
        typeof parsed.temperature === "number"
          ? parsed.temperature
          : DEFAULT_BYOK_CONFIG.temperature,
    };
  } catch {
    return { ...DEFAULT_BYOK_CONFIG };
  }
}

export function saveCustomerByok(config: CustomerByokConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify(config));
}

export function clearCustomerByok(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(BYOK_STORAGE_KEY);
}

export function serializeByokConfig(cfg: CustomerByokConfig): string {
  return JSON.stringify(
    {
      provider: cfg.provider,
      baseUrl: cfg.baseUrl.trim(),
      apiKey: cfg.apiKey.trim(),
      modelName: cfg.modelName.trim(),
      temperature: cfg.temperature,
      enabled: Boolean(cfg.apiKey.trim() && cfg.enabled !== false),
    },
    null,
    2,
  );
}

export function parseByokConfigJson(raw: string): CustomerByokConfig {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error("配置文件不是合法的 JSON 格式");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("配置文件格式无效，应为 JSON 对象");
  }

  const rawProvider = String(parsed.provider || "OPENAI_COMPATIBLE").toUpperCase();
  const provider: "OPENAI_COMPATIBLE" | "GEMINI" =
    rawProvider === "GEMINI" ? "GEMINI" : "OPENAI_COMPATIBLE";

  const baseUrl = String(
    parsed.baseUrl ??
      parsed.base_url ??
      (provider === "GEMINI"
        ? "https://generativelanguage.googleapis.com"
        : DEFAULT_BYOK_CONFIG.baseUrl),
  ).trim();
  const apiKey = String(parsed.apiKey ?? parsed.api_key ?? "").trim();
  const modelName = String(
    parsed.modelName ??
      parsed.model ??
      (provider === "GEMINI" ? "gemini-2.5-flash" : DEFAULT_BYOK_CONFIG.modelName),
  ).trim();
  const tempNum = Number(parsed.temperature);
  const temperature =
    Number.isFinite(tempNum) && tempNum >= 0 && tempNum <= 2
      ? tempNum
      : DEFAULT_BYOK_CONFIG.temperature;

  if (!baseUrl || !modelName) {
    throw new Error("配置文件缺少 baseUrl 或 modelName 字段");
  }

  return {
    provider,
    baseUrl,
    apiKey,
    modelName,
    temperature,
    enabled: Boolean(apiKey && parsed.enabled !== false),
  };
}
