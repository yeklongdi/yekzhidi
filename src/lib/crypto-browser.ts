/** Browser-safe API key masking helper (zero node:crypto dependency). */
export function maskSecret(plaintext: string | null | undefined): string {
  if (!plaintext) return "";
  const trimmed = plaintext.trim();
  if (trimmed.length <= 8) {
    return "****" + trimmed.slice(-2);
  }
  return `${trimmed.slice(0, 4)}****${trimmed.slice(-4)}`;
}
