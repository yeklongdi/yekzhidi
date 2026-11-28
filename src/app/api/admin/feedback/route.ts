import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
    const filter = req.nextUrl.searchParams.get("filter") || "ALL"; // PENDING | ALL

    const where =
      filter === "PENDING"
        ? { role: "ASSISTANT", feedbackStatus: "PENDING" }
        : { role: "ASSISTANT" };

    const assistantMessages = await prisma.chatMessage.findMany({
      where,
      include: {
        session: {
          include: {
            user: {
              select: {
                id: true,
                companyName: true,
                contactName: true,
                email: true,
                habitTags: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    // Attach preceding user question for each assistant message
    const sessionIds = Array.from(new Set(assistantMessages.map((m) => m.sessionId)));
    const allSessionMsgs =
      sessionIds.length > 0
        ? await prisma.chatMessage.findMany({
            where: { sessionId: { in: sessionIds } },
            orderBy: { createdAt: "asc" },
          })
        : [];

    const bySession = new Map<string, typeof allSessionMsgs>();
    for (const m of allSessionMsgs) {
      const arr = bySession.get(m.sessionId) || [];
      arr.push(m);
      bySession.set(m.sessionId, arr);
    }

    const items = assistantMessages.map((m) => {
      const list = bySession.get(m.sessionId) || [];
      const idx = list.findIndex((x) => x.id === m.id);
      let userQuestion = "";
      for (let i = idx - 1; i >= 0; i--) {
        if (list[i].role === "USER") {
          userQuestion = list[i].content;
          break;
        }
      }
      return {
        id: m.id,
        sessionId: m.sessionId,
        sessionTitle: m.session.title,
        customer: m.session.user,
        userQuestion,
        assistantReply: m.content,
        feedbackStatus: m.feedbackStatus,
        feedbackNote: m.feedbackNote,
        feedbackAt: m.feedbackAt,
        createdAt: m.createdAt,
      };
    });

    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
