"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bot,
  Database,
  KeyRound,
  Lock,
  MessageSquareHeart,
  Settings,
  Users,
} from "lucide-react";
import { useAppShell } from "@/components/AppShellContext";
import { LlmConfigTab } from "@/components/admin/LlmConfigTab";
import { RulesFeedbackTab } from "@/components/admin/RulesFeedbackTab";
import { ProductsImportTab } from "@/components/admin/ProductsImportTab";
import { CustomersTab } from "@/components/admin/CustomersTab";
import { SettingsInquiriesTab } from "@/components/admin/SettingsInquiriesTab";

type AdminTab = "llm" | "rules" | "products" | "customers" | "settings";

export default function AdminPage() {
  const { user, authLoading } = useAppShell();
  const [tab, setTab] = useState<AdminTab>("llm");

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">
        正在验证管理员权限...
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <Lock className="mx-auto mb-3 h-10 w-10 text-[#E3262E]" />
          <h1 className="text-lg font-extrabold text-[#07376B]">仅限管理员访问</h1>
          <p className="mt-2 text-xs text-slate-600">
            请使用管理员账号登录后配置大模型 API、审核反馈规则与导入商品目录。
          </p>
          <Link
            href="/login?redirect=/admin"
            className="mt-5 inline-block rounded-md bg-[#07376B] px-5 py-2 text-xs font-bold text-white"
          >
            前往管理员登录
          </Link>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "llm", label: "大模型 API 配置", icon: KeyRound },
    { id: "rules", label: "反馈审核与教 AI", icon: MessageSquareHeart },
    { id: "products", label: "商品库与导入", icon: Database },
    { id: "customers", label: "客户档案与习惯", icon: Users },
    { id: "settings", label: "价格策略与客服提问", icon: Settings },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-[#07376B]">
            <Bot className="h-6 w-6 text-[#E3262E]" />
            叶智帝 AI · 单管理员后台
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            管理大模型 API Key、审核客户反馈写入规则、维护老客习惯与导入商品目录
          </p>
        </div>
        <Link
          href="/assistant"
          className="rounded-md border border-[#07376B] px-3.5 py-2 text-xs font-bold text-[#07376B] hover:bg-slate-50"
        >
          去前台测试对话 →
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#07376B] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-[#F6F8FA]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "llm" && <LlmConfigTab />}
      {tab === "rules" && <RulesFeedbackTab />}
      {tab === "products" && <ProductsImportTab />}
      {tab === "customers" && <CustomersTab />}
      {tab === "settings" && <SettingsInquiriesTab />}
    </div>
  );
}
