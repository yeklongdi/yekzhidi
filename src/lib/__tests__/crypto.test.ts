import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";
import { parseByokConfigJson, serializeByokConfig } from "@/lib/byok";

describe("crypto secret handling", () => {
  it("encrypts and decrypts API keys round-trip", () => {
    const raw = "sk-proj-abc123456789xyz";
    const cipher = encryptSecret(raw);
    expect(cipher).not.toContain(raw);
    expect(cipher.split(".").length).toBe(3);
    expect(decryptSecret(cipher)).toBe(raw);
  });

  it("rejects tampered ciphertext", () => {
    const cipher = encryptSecret("sk-secret-key-9999");
    const parts = cipher.split(".");
    const tampered = `${parts[0]}.${parts[1]}.AAAA`;
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("masks API keys safely", () => {
    expect(maskSecret("sk-1234567890abcdef")).toBe("sk-1****cdef");
    expect(maskSecret("short")).toBe("****rt");
    expect(maskSecret("")).toBe("");
  });
});

describe("BYOK config export/import helpers", () => {
  it("serializes and parses BYOK config round-trip", () => {
    const json = serializeByokConfig({
      enabled: true,
      provider: "OPENAI_COMPATIBLE",
      baseUrl: "https://api.deepseek.com/v1",
      apiKey: "sk-deepseek-test123",
      modelName: "deepseek-chat",
      temperature: 0.2,
    });
    const parsed = parseByokConfigJson(json);
    expect(parsed.provider).toBe("OPENAI_COMPATIBLE");
    expect(parsed.baseUrl).toBe("https://api.deepseek.com/v1");
    expect(parsed.apiKey).toBe("sk-deepseek-test123");
    expect(parsed.modelName).toBe("deepseek-chat");
    expect(parsed.enabled).toBe(true);
  });

  it("supports snake_case aliases when importing config JSON", () => {
    const parsed = parseByokConfigJson(
      JSON.stringify({
        provider: "GEMINI",
        base_url: "https://generativelanguage.googleapis.com",
        api_key: "AIzaTestKey",
        model: "gemini-2.5-flash",
      }),
    );
    expect(parsed.provider).toBe("GEMINI");
    expect(parsed.apiKey).toBe("AIzaTestKey");
    expect(parsed.modelName).toBe("gemini-2.5-flash");
    expect(parsed.enabled).toBe(true);
  });
});
