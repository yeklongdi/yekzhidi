"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Headset, Save, Settings } from "lucide-react";
import { apiFetch } from "@/lib/client-api";

interface InquiryRow {
  id: string;
  inquiryCode: string;
  type?: string;
  questionTopic?: string;
  companyName: string;
  contactName: string;
  phone: string;
  notes: string;
  status: string;
  adminNotes: string;
  createdAt: string;
  items: Array<{
    id: string;
    sku: string;
    name: string;
    sizeSpec: string;
    quantity: number;
    unitPrice: number | null;
  }>;
}

export function SettingsInquiriesTab() {
  const [companyName, setCompanyName] = useState("Naga Pipe Trading Sdn Bhd");
  const [whatsappNumber, setWhatsappNumber] = useState("60120000000");
  const [priceVisibility, setPriceVisibility] = useState("HIDDEN_QUOTE_ONLY");
  const [allowSelfRegister, setAllowSelfRegister] = useState(true);
  const [requireApproval, setRequireApproval] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<"ALL" | "QUESTION" | "QUOTE">("ALL");

  const loadAll = useCallback(async () => {
    const [sRes, iRes] = await Promise.all([
      apiFetch("/api/admin/site-settings", { cache: "no-store" }),
      apiFetch("/api/admin/inquiries", { cache: "no-store" }),
    ]);
    if (sRes.ok) {
      const { setting } = await sRes.json();
      setCompanyName(setting.companyName);
      setWhatsappNumber(setting.whatsappNumber);
      setPriceVisibility(setting.priceVisibility);
      setAllowSelfRegister(setting.allowSelfRegister);
      setRequireApproval(setting.requireApproval);
    }
    if (iRes.ok) {
      const { inquiries: list } = await iRes.json();
      setInquiries(list || []);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(false);
    const res = await apiFetch("/api/admin/site-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName,
        whatsappNumber,
        priceVisibility,
        allowSelfRegister,
        requireApproval,
      }),
    });
    if (res.ok) {
      setSavedNotice(true);
    }
  };

  const updateInquiryStatus = async (id: string, status: string) => {
    await apiFetch(`/api/admin/inquiries/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const filteredInquiries = inquiries.filter((inq) => {
    const t = inq.type === "QUESTION" ? "QUESTION" : "QUOTE";
    if (typeFilter === "ALL") return true;
    return t === typeFilter;
  });

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 flex items-center gap-1.5 text-base font-extrabold text-[#07376B]">
          <Settings className="h-4 w-4 text-[#E3262E]" />
          价格展示策略与注册开关
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          切换后同时生效于「全部商品目录」与「叶智帝 AI 对话上下文」，隐藏模式下 AI 也不会获得底价数据。
        </p>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="space-y-2 rounded-lg bg-[#F6F8FA] p-4 text-xs">
            <div className="font-bold text-[#07376B]">全局价格显示策略：</div>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="priceVisibility"
                checked={priceVisibility === "HIDDEN_QUOTE_ONLY"}
                onChange={() => setPriceVisibility("HIDDEN_QUOTE_ONLY")}
              />
              <span>
                <strong>完全隐藏价格（推荐默认）</strong> — 仅显示规格与包装，提示客户通过人工客服提问获取报价
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="priceVisibility"
                checked={priceVisibility === "LOGGED_IN_ONLY"}
                onChange={() => setPriceVisibility("LOGGED_IN_ONLY")}
              />
              <span>
                <strong>仅登录后老客户可见参考价</strong> — 未登录访客隐藏，登录后目录与 AI 可报目录价
              </span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="priceVisibility"
                checked={priceVisibility === "PUBLIC_REFERENCE"}
                onChange={() => setPriceVisibility("PUBLIC_REFERENCE")}
              />
              <span>
                <strong>全站公开参考价</strong> — 目录与 AI 均直接展示 RM 参考价
              </span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">公司名称</label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                销售 WhatsApp 号码（含国家区号，如 60123456789）
              </label>
              <input
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowSelfRegister}
                onChange={(e) => setAllowSelfRegister(e.target.checked)}
              />
              允许新客户在前台自助注册账号
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
              />
              新注册账号需管理员审核后才能登录问 AI
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#07376B] px-4 py-2 text-xs font-bold text-white"
            >
              <Save className="h-3.5 w-3.5" />
              保存系统策略
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                已生效
              </span>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#07376B]">
            <Headset className="h-4 w-4 text-[#E3262E]" />
            人工客服提问记录（{filteredInquiries.length} 条）
          </h2>
          {inquiries.some((i) => i.type !== "QUESTION") && (
            <div className="flex gap-1.5 rounded-md bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTypeFilter("ALL")}
                className={`rounded px-3 py-1 ${
                  typeFilter === "ALL" ? "bg-[#07376B] text-white" : "text-slate-600"
                }`}
              >
                全部
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("QUESTION")}
                className={`rounded px-3 py-1 ${
                  typeFilter === "QUESTION" ? "bg-[#E3262E] text-white" : "text-slate-600"
                }`}
              >
                人工提问
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("QUOTE")}
                className={`rounded px-3 py-1 ${
                  typeFilter === "QUOTE" ? "bg-[#07376B] text-white" : "text-slate-600"
                }`}
              >
                历史询价
              </button>
            </div>
          )}
        </div>

        {filteredInquiries.length === 0 ? (
          <div className="rounded-lg bg-[#F6F8FA] p-6 text-center text-xs text-slate-500">
            暂无客户记录。
          </div>
        ) : (
          <div className="space-y-3">
            {filteredInquiries.map((inq) => {
              const isQuestion = inq.type === "QUESTION";
              return (
                <div key={inq.id} className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                          isQuestion
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#07376B]/10 text-[#07376B]"
                        }`}
                      >
                        {isQuestion && <Headset className="h-3 w-3" />}
                        {isQuestion ? "人工提问" : "商品询价"}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#07376B]">
                        {inq.inquiryCode}
                      </span>
                      <span className="text-xs font-bold text-slate-900">{inq.companyName}</span>
                      <span className="text-xs text-slate-500">
                        {inq.contactName} · {inq.phone}
                      </span>
                    </div>
                    <select
                      value={inq.status}
                      onChange={(e) => updateInquiryStatus(inq.id, e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                    >
                      <option value="NEW">NEW（待处理）</option>
                      <option value="QUOTED">QUOTED（已回复/已报价）</option>
                      <option value="CLOSED">CLOSED（已完结）</option>
                    </select>
                  </div>

                  {inq.questionTopic && (
                    <div className="mt-2 text-xs font-bold text-slate-900">
                      提问主题：{inq.questionTopic}
                    </div>
                  )}

                  {inq.notes && (
                    <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">
                      {isQuestion ? "详情：" : "备注："}
                      {inq.notes}
                    </p>
                  )}

                  {inq.items && inq.items.length > 0 && (
                    <div className="mt-2.5 space-y-1 rounded bg-white p-2.5 text-xs">
                      {inq.items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2">
                          <span>
                            <code className="font-mono text-[#07376B]">{item.sku}</code> {item.name}{" "}
                            {item.sizeSpec ? `(${item.sizeSpec})` : ""}
                          </span>
                          <span className="shrink-0 font-bold">× {item.quantity}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
