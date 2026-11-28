import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const [totalProducts, totalRules, categoryGroups] = await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.knowledgeRule.count({ where: { isActive: true } }),
      prisma.product.groupBy({
        by: ["category"],
        where: { isActive: true },
        _count: { category: true },
        orderBy: { _count: { category: "desc" } },
      }),
    ]);

    return NextResponse.json({
      totalProducts,
      totalRules,
      categories: categoryGroups.map((g) => ({
        category: g.category,
        count: g._count.category,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
