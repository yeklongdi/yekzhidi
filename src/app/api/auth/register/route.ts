import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api-helpers";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "密码至少 6 位"),
  companyName: z.string().min(2, "请填写公司或店铺名称"),
  contactName: z.string().min(1, "请填写联系人"),
  phone: z.string().min(6, "请填写联系电话"),
});

export async function POST(req: NextRequest) {
  try {
    const siteSetting = await prisma.siteSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    });

    if (!siteSetting.allowSelfRegister) {
      return NextResponse.json(
        { error: "当前暂未开放自助注册，请联系 Naga Pipe 销售开通账号" },
        { status: 403 },
      );
    }

    const body = registerSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json({ error: "该邮箱已注册，请直接登录" }, { status: 409 });
    }

    const passwordHash = await hashPassword(body.password);
    const status = siteSetting.requireApproval ? "PENDING" : "ACTIVE";

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: "CUSTOMER",
        status,
        companyName: body.companyName.trim(),
        contactName: body.contactName.trim(),
        phone: body.phone.trim(),
      },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        companyName: true,
        contactName: true,
        phone: true,
        priceTier: true,
      },
    });

    if (status === "ACTIVE") {
      await setSessionCookie(user.id, "CUSTOMER");
    }

    return NextResponse.json(
      {
        user,
        requiresApproval: status === "PENDING",
      },
      { status: 201 },
    );
  } catch (err) {
    return handleApiError(err);
  }
}
