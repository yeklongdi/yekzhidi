import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = loginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    const ok = await verifyPassword(body.password, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
    }

    if (user.status === "PENDING") {
      return NextResponse.json(
        { error: "您的账号正在等待管理员审核开通，请稍后再试或联系销售团队" },
        { status: 403 },
      );
    }
    if (user.status !== "ACTIVE") {
      return NextResponse.json({ error: "该账号已被停用，请联系管理员" }, { status: 403 });
    }

    await setSessionCookie(user.id, user.role === "ADMIN" ? "ADMIN" : "CUSTOMER");

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        companyName: user.companyName,
        contactName: user.contactName,
        phone: user.phone,
        priceTier: user.priceTier,
        habitTags: user.habitTags,
        preferredBrands: user.preferredBrands,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
