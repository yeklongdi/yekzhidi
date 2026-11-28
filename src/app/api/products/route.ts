import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canViewPrice, sanitizeProductForViewer } from "@/lib/pricing/policy";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim();
    const category = (sp.get("category") || "").trim();
    const brand = (sp.get("brand") || "").trim();
    const page = Math.max(1, Number(sp.get("page") || 1) || 1);
    const pageSize = Math.min(60, Math.max(1, Number(sp.get("pageSize") || 24) || 24));

    const [user, siteSetting] = await Promise.all([
      getCurrentUser(),
      prisma.siteSetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
    ]);

    const where: Record<string, unknown> = { isActive: true };
    if (category) where.category = category;
    if (brand) where.brand = brand;
    if (q) {
      where.OR = [
        { sku: { contains: q } },
        { name: { contains: q } },
        { subCategory: { contains: q } },
        { sizeSpec: { contains: q } },
        { brand: { contains: q } },
        { standard: { contains: q } },
        { material: { contains: q } },
        { finish: { contains: q } },
      ];
    }

    const [total, items, categoryGroups, brandGroups] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: [{ category: "asc" }, { name: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.product.groupBy({
        by: ["category"],
        where: { isActive: true },
        _count: { category: true },
        orderBy: { category: "asc" },
      }),
      prisma.product.groupBy({
        by: ["brand"],
        where: { isActive: true },
        _count: { brand: true },
        orderBy: { brand: "asc" },
      }),
    ]);

    const allowPrice = canViewPrice(siteSetting.priceVisibility, user);
    const sanitized = items.map((p) => sanitizeProductForViewer(p, allowPrice));

    return NextResponse.json({
      items: sanitized,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      priceVisibility: siteSetting.priceVisibility,
      canSeePrice: allowPrice,
      facets: {
        categories: categoryGroups.map((g) => ({
          name: g.category,
          count: g._count.category,
        })),
        brands: brandGroups.map((g) => ({
          name: g.brand,
          count: g._count.brand,
        })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
