"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn, ShieldCheck, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useAppShell } from "@/components/AppShellContext";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/assistant";
  const { refreshAuth } = useAppShell();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "登录失败");
      } else {
        await refreshAuth();
        if (data.user?.role === "ADMIN" && redirect === "/assistant") {
          router.push("/admin");
        } else {
          router.push(redirect);
        }
      }
    } catch {
      setError("网络请求失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl font-extrabold text-[#07376B]">账号登录</h1>
          <div className="mt-1.5 h-1 w-10 bg-[#E3262E]" />
          <p className="mt-2 text-xs text-slate-500">
            登录后即可使用「叶智帝 AI」智能商品选型，并自动关联贵司采购习惯档案。
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">邮箱</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">密码</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#07376B] py-2.5 text-sm font-bold text-white hover:bg-[#05284e] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            {loading ? "登录中..." : "立即登录"}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-500">
          还没有企业账号？{" "}
          <Link href="/register" className="font-bold text-[#07376B] hover:underline">
            立即注册
          </Link>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <div className="mb-2 text-[11px] font-semibold text-slate-400">
            本地演示快捷填充：
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail("contractor@demo.my");
                setPassword("Demo@123456");
              }}
              className="inline-flex items-center justify-center gap-1 rounded border border-slate-200 bg-[#F6F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#07376B] hover:bg-slate-200/60"
            >
              <UserCheck className="h-3.5 w-3.5" />
              示例客户账号
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@nagapipe.com");
                setPassword("Admin@123456");
              }}
              className="inline-flex items-center justify-center gap-1 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              管理员账号
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-sm text-slate-500">加载中...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
