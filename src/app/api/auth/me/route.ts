import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { canViewPrice } from "@/lib/pricing/policy";

export async function GET() {
  const [user, siteSetting] = await Promise.all([
    getCurrentUser(),
    prisma.siteSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    }),
  ]);

  return NextResponse.json({
    user,
    siteConfig: {
      companyName: siteSetting.companyName,
      whatsappNumber: siteSetting.whatsappNumber,
      priceVisibility: siteSetting.priceVisibility,
      allowSelfRegister: siteSetting.allowSelfRegister,
      canSeePrice: canViewPrice(siteSetting.priceVisibility, user),
    },
  });
}
