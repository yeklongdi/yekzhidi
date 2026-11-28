import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { canViewPrice, sanitizeProductForViewer } from "@/lib/pricing/policy";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const [user, siteSetting, product] = await Promise.all([
      getCurrentUser(),
      prisma.siteSetting.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1 },
      }),
      prisma.product.findUnique({ where: { id } }),
    ]);

    if (!product || (!product.isActive && user?.role !== "ADMIN")) {
      return NextResponse.json({ error: "未找到该商品" }, { status: 404 });
    }

    const allowPrice = canViewPrice(siteSetting.priceVisibility, user);
    return NextResponse.json({
      product: sanitizeProductForViewer(product, allowPrice),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
