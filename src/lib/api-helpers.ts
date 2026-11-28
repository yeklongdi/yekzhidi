import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function handleApiError(err: unknown) {
  if (err instanceof Error) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "请先登录后再继续操作" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "仅管理员可执行此操作" }, { status: 403 });
    }
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "请求参数格式有误", details: err.flatten() },
      { status: 400 },
    );
  }
  console.error("API Error:", err);
  return NextResponse.json({ error: "服务器内部错误" }, { status: 500 });
}
