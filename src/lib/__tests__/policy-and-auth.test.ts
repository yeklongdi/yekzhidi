import { describe, expect, it } from "vitest";
import { canViewPrice, sanitizeProductForViewer } from "@/lib/pricing/policy";
import { signSessionToken, verifySessionToken } from "@/lib/auth/session";

describe("price visibility policy", () => {
  const sampleProduct = { id: "p1", sku: "EP-S020", unitPriceRm: 2.25 };

  it("hides price from customers when HIDDEN_QUOTE_ONLY", () => {
    expect(canViewPrice("HIDDEN_QUOTE_ONLY", null)).toBe(false);
    expect(
      canViewPrice("HIDDEN_QUOTE_ONLY", { role: "CUSTOMER", status: "ACTIVE" }),
    ).toBe(false);
    expect(
      canViewPrice("HIDDEN_QUOTE_ONLY", { role: "ADMIN", status: "ACTIVE" }),
    ).toBe(true);

    const sanitized = sanitizeProductForViewer(sampleProduct, false);
    expect(sanitized.unitPriceRm).toBeNull();
    expect(sanitized.priceVisible).toBe(false);
  });

  it("allows active logged-in customer when LOGGED_IN_ONLY", () => {
    expect(canViewPrice("LOGGED_IN_ONLY", null)).toBe(false);
    expect(
      canViewPrice("LOGGED_IN_ONLY", { role: "CUSTOMER", status: "PENDING" }),
    ).toBe(false);
    expect(
      canViewPrice("LOGGED_IN_ONLY", { role: "CUSTOMER", status: "ACTIVE" }),
    ).toBe(true);
  });

  it("allows everyone when PUBLIC_REFERENCE", () => {
    expect(canViewPrice("PUBLIC_REFERENCE", null)).toBe(true);
    const sanitized = sanitizeProductForViewer(sampleProduct, true);
    expect(sanitized.unitPriceRm).toBe(2.25);
    expect(sanitized.priceVisible).toBe(true);
  });
});

describe("session token signing", () => {
  it("signs and verifies payload, rejects tampered signature", () => {
    const token = signSessionToken({ userId: "user-123", role: "CUSTOMER" });
    const parsed = verifySessionToken(token);
    expect(parsed?.userId).toBe("user-123");
    expect(parsed?.role).toBe("CUSTOMER");

    const tampered = token.slice(0, -3) + "xxx";
    expect(verifySessionToken(tampered)).toBeNull();
  });
});
