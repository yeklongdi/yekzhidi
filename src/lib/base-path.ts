export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const IS_STATIC_DEMO = process.env.NEXT_PUBLIC_STATIC_DEMO === "true";
export const ALLOW_CUSTOMER_API_INPUT =
  process.env.NEXT_PUBLIC_ALLOW_CUSTOMER_API_INPUT !== "false";

export function withBasePath(path: string | null | undefined): string {
  if (!path) return "";
  if (!path.startsWith("/")) return path;
  if (!BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}
