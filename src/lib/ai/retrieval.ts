import { prisma } from "@/lib/db";
import {
  extractSearchTerms,
  matchProductsForDocument,
  scoreProducts,
  scoreRules,
} from "@/lib/ai/matching";

export { extractSearchTerms };

const PRODUCT_SELECT = {
  id: true,
  sku: true,
  name: true,
  category: true,
  subCategory: true,
  brand: true,
  standard: true,
  material: true,
  sizeSpec: true,
  finish: true,
  roughInSpec: true,
  requiredAccessories: true,
  packing: true,
  unitPriceRm: true,
  priceUnit: true,
  stockStatus: true,
  description: true,
  imagePath: true,
  sourceSheet: true,
} as const;

export async function retrieveProductsForQuery(
  query: string,
  historyText = "",
  limit = 15,
) {
  const candidates = await prisma.product.findMany({
    where: { isActive: true },
    select: PRODUCT_SELECT,
  });

  return scoreProducts(candidates, query, historyText, limit);
}

export async function retrieveProductsForAttachments(
  query: string,
  historyText: string,
  attachmentTexts: string[],
  limit = 30,
) {
  const candidates = await prisma.product.findMany({
    where: { isActive: true },
    select: PRODUCT_SELECT,
  });

  return matchProductsForDocument(candidates, query, attachmentTexts, historyText, limit);
}

export async function retrieveActiveRules(query: string, limit = 12) {
  const rules = await prisma.knowledgeRule.findMany({
    where: { isActive: true },
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
  });

  return scoreRules(rules, query, limit);
}
