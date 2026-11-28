"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, UserPlus } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useAppShell } from "@/components/AppShellContext";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth } = useAppShell();

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, contactName, phone, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "注册失败");
      } else if (data.requiresApproval) {
        setPendingApproval(true);
      } else {
        await refreshAuth();
        router.push("/assistant");
      }
    } catch {
      setError("网络错误");
    } finally {
      setLoading(false);
    }
  };

  if (pendingApproval) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
          <h1 className="text-lg font-bold text-emerald-900">注册申请已提交</h1>
          <p className="mt-2 text-xs leading-relaxed text-emerald-800">
            管理员审核开通您的账号并关联客户档案后，即可登录使用「叶智帝 AI」。
          </p>
          <Link
            href="/login"
            className="mt-4 inline-block rounded-md bg-[#07376B] px-4 py-2 text-xs font-bold text-white"
          >
            返回登录页
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl font-extrabold text-[#07376B]">注册客户账号</h1>
          <div className="mt-1.5 h-1 w-10 bg-[#E3262E]" />
          <p className="mt-2 text-xs text-slate-500">
            开通企业/采购账号，享受叶智帝 AI 选型顾问与人工客服提问记录。
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">公司 / 工程行名称 *</label>
            <input
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="例如：Kuching Plumbing Works Sdn Bhd"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">联系人 *</label>
              <input
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="姓名"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">联系电话 *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="012-xxx xxxx"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">登录邮箱 *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">登录密码（至少6位）*</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#07376B] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#07376B] py-2.5 text-sm font-bold text-white hover:bg-[#05284e] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {loading ? "提交中..." : "注册并登录"}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-500">
          已有账号？{" "}
          <Link href="/login" className="font-bold text-[#07376B] hover:underline">
            直接登录
          </Link>
        </div>
      </div>
    </div>
  );
}
