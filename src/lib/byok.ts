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
