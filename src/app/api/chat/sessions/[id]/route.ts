import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { canViewPrice, sanitizeProductForViewer } from "@/lib/pricing/policy";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const session = await prisma.chatSession.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!session || (session.userId !== user.id && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "对话不存在或无权限查看" }, { status: 404 });
    }

    const siteSetting = await prisma.siteSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });
    const allowPrice = canViewPrice(siteSetting.priceVisibility, user);

    // Hydrate all matched product IDs across messages
    const allProductIds = new Set<string>();
    for (const m of session.messages) {
      try {
        const parsed = JSON.parse(m.matchedProductIds) as string[];
        for (const pid of parsed) allProductIds.add(pid);
      } catch {
        // ignore invalid json
      }
    }

    const products =
      allProductIds.size > 0
        ? await prisma.product.findMany({
            where: { id: { in: Array.from(allProductIds) } },
          })
        : [];
    const productMap = new Map(
      products.map((p) => [p.id, sanitizeProductForViewer(p, allowPrice)]),
    );

    const hydratedMessages = session.messages.map((m) => {
      let pids: string[] = [];
      try {
        pids = JSON.parse(m.matchedProductIds) as string[];
      } catch {
        pids = [];
      }
      return {
        ...m,
        matchedProducts: pids
          .map((pid) => productMap.get(pid))
          .filter((p): p is NonNullable<typeof p> => Boolean(p)),
      };
    });

    return NextResponse.json({
      session: {
        id: session.id,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
      },
      messages: hydratedMessages,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const session = await prisma.chatSession.findUnique({ where: { id } });
    if (!session || (session.userId !== user.id && user.role !== "ADMIN")) {
      return NextResponse.json({ error: "对话不存在" }, { status: 404 });
    }
    await prisma.chatSession.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
