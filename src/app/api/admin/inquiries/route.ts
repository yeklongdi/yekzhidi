import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireAdmin();
    const inquiries = await prisma.inquiry.findMany({
      include: {
        items: true,
        user: {
          select: { id: true, email: true, companyName: true, priceTier: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ inquiries });
  } catch (err) {
    return handleApiError(err);
  }
}
