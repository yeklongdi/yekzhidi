import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto";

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
