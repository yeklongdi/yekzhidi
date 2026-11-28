import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer {
  const secret =
    process.env.APP_ENCRYPTION_SECRET ||
    process.env.AUTH_SECRET ||
    "nagapipe-ai-dev-fallback-encryption-key-2026";
  return crypto.createHash("sha256").update(secret).digest();
}

/** Encrypts a plaintext API key using AES-256-GCM. */
export function encryptSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

/** Decrypts an AES-256-GCM ciphertext produced by encryptSecret. */
export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(".");
  if (parts.length !== 3) {
    throw new Error("INVALID_CIPHERTEXT");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const encrypted = Buffer.from(dataB64, "base64url");

  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

/** Masks an API key for safe display in admin UI (never returns full plaintext). */
export function maskSecret(plaintext: string | null | undefined): string {
  if (!plaintext) return "";
  const trimmed = plaintext.trim();
  if (trimmed.length <= 8) {
    return "****" + trimmed.slice(-2);
  }
  return `${trimmed.slice(0, 4)}****${trimmed.slice(-4)}`;
}
