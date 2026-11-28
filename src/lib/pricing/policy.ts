export type PriceVisibilityMode =
  | "HIDDEN_QUOTE_ONLY"
  | "LOGGED_IN_ONLY"
  | "PUBLIC_REFERENCE";

export interface ViewerContext {
  role: string;
  status: string;
}

export function canViewPrice(
  priceVisibility: string,
  user: ViewerContext | null | undefined,
): boolean {
  if (user && user.role === "ADMIN" && user.status === "ACTIVE") {
    return true;
  }
  if (priceVisibility === "PUBLIC_REFERENCE") {
    return true;
  }
  if (priceVisibility === "LOGGED_IN_ONLY") {
    return Boolean(user && user.status === "ACTIVE");
  }
  return false;
}

export function sanitizeProductForViewer<
  T extends { unitPriceRm: number | null },
>(product: T, allowPrice: boolean): T & { priceVisible: boolean } {
  return {
    ...product,
    unitPriceRm: allowPrice ? product.unitPriceRm : null,
    priceVisible: allowPrice,
  };
}
