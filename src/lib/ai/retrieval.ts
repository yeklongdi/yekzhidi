import { prisma } from "@/lib/db";
import { extractSearchTerms, scoreProducts, scoreRules } from "@/lib/ai/matching";

export { extractSearchTerms };

export async function retrieveProductsForQuery(
  query: string,
  historyText = "",
  limit = 15,
) {
  const candidates = await prisma.product.findMany({
    where: { isActive: true },
    select: {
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
    },
  });

  return scoreProducts(candidates, query, historyText, limit);
}

export async function retrieveActiveRules(query: string, limit = 12) {
  const rules = await prisma.knowledgeRule.findMany({
    where: { isActive: true },
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
  });

  return scoreRules(rules, query, limit);
}
