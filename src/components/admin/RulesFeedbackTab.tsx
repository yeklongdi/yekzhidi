"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, MessageSquareText, Plus, Sparkles, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";

interface FeedbackItem {
  id: string;
  sessionTitle: string;
  customer: {
    companyName: string;
    contactName: string;
    email: string;
  };
  userQuestion: string;
  assistantReply: string;
  feedbackStatus: string;
  feedbackNote: string | null;
  createdAt: string;
}

interface RuleItem {
  id: string;
  title: string;
  category: string;
  triggerKeywords: string;
  ruleContent: string;
  priority: number;
  sourceType: string;
  isActive: boolean;
}

export function RulesFeedbackTab() {
  const [feedbackFilter, setFeedbackFilter] = useState<"PENDING" | "ALL">("PENDING");
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [rules, setRules] = useState<RuleItem[]>([]);

  // Teach AI chat input
  const [teachInput, setTeachInput] = useState("");
  const [teachLoading, setTeachLoading] = useState(false);

  // Rule form (shared for Teach draft + Manual add)
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [triggerKeywords, setTriggerKeywords] = useState("");
  const [ruleContent, setRuleContent] = useState("");
  const [priority, setPriority] = useState(30);
  const [sourceType, setSourceType] = useState<"ADMIN_FORM" | "ADMIN_CHAT">("ADMIN_FORM");
  const [notice, setNotice] = useState<string | null>(null);

  // Per-feedback editable approval draft
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftKeywords, setDraftKeywords] = useState("");
  const [draftContent, setDraftContent] = useState("");

  const loadData = useCallback(async () => {
    const [fbRes, rRes] = await Promise.all([
      apiFetch(`/api/admin/feedback?filter=${feedbackFilter}`, { cache: "no-store" }),
      apiFetch("/api/admin/rules", { cache: "no-store" }),
    ]);
    if (fbRes.ok) {
      const fbData = await fbRes.json();
      setFeedbackList(fbData.items || []);
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setRules(rData.rules || []);
    }
  }, [feedbackFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTeachDraft = async () => {
    if (!teachInput.trim()) return;
    setTeachLoading(true);
    setNotice(null);
    try {
      const res = await apiFetch("/api/admin/rules/teach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction: teachInput.trim(), autoSave: false }),
      });
      const data = await res.json();
      if (res.ok && data.draft) {
        setTitle(data.draft.title);
        setCategory(data.draft.category);
        setTriggerKeywords(data.draft.triggerKeywords);
        setRuleContent(data.draft.ruleContent);
        setPriority(data.draft.priority);
        setSourceType("ADMIN_CHAT");
        setNotice(
          data.draft.usedLlm
            ? "已由大模型整理成结构化规则草稿，请确认后点击「保存写入正式规则」。"
            : "已生成结构化规则草稿，请补充关键词后保存写入。",
        );
      }
    } finally {
      setTeachLoading(false);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await apiFetch("/api/admin/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        category,
        triggerKeywords,
        ruleContent,
        priority: Number(priority),
        sourceType,
      }),
    });
    if (res.ok) {
      setTitle("");
      setTriggerKeywords("");
      setRuleContent("");
      setTeachInput("");
      setSourceType("ADMIN_FORM");
      setNotice("✓ 新业务规则已写入叶智帝知识库！");
      await loadData();
    }
  };

  const handleResolveFeedback = async (id: string, action: "APPROVE" | "REJECT") => {
    const res = await apiFetch(`/api/admin/feedback/${id}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        action === "APPROVE"
          ? {
              action: "APPROVE",
              title: draftTitle,
              triggerKeywords: draftKeywords,
              ruleContent: draftContent,
              priority: 40,
            }
          : { action: "REJECT" },
      ),
    });
    if (res.ok) {
      setResolvingId(null);
      await loadData();
    }
  };

  const toggleRuleActive = async (rule: RuleItem) => {
    await apiFetch(`/api/admin/rules/${rule.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !rule.isActive }),
    });
    await loadData();
  };

  const deleteRule = async (id: string) => {
    await apiFetch(`/api/admin/rules/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-8">
      {/* 1. Customer Feedback Review Queue */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#07376B]">
              客户对话与纠偏反馈审核（确认后写入正式规则）
            </h2>
            <p className="text-xs text-slate-500">
              客户在前台提交的纠偏反馈不会直接改写规则，需经您审核采纳后才会生效。
            </p>
          </div>
          <div className="flex gap-1.5 rounded-md bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFeedbackFilter("PENDING")}
              className={`rounded px-3 py-1 ${
                feedbackFilter === "PENDING" ? "bg-[#07376B] text-white" : "text-slate-600"
              }`}
            >
              仅看待审反馈
            </button>
            <button
              type="button"
              onClick={() => setFeedbackFilter("ALL")}
              className={`rounded px-3 py-1 ${
                feedbackFilter === "ALL" ? "bg-[#07376B] text-white" : "text-slate-600"
              }`}
            >
              全部 AI 对话
            </button>
          </div>
        </div>

        {feedbackList.length === 0 ? (
          <div className="rounded-lg bg-[#F6F8FA] p-6 text-center text-xs text-slate-500">
            {feedbackFilter === "PENDING" ? "暂无待审核的客户反馈。" : "暂无对话记录。"}
          </div>
        ) : (
          <div className="space-y-3">
            {feedbackList.map((fb) => (
              <div key={fb.id} className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#07376B]">
                    {fb.customer.companyName}（{fb.customer.contactName}）
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      fb.feedbackStatus === "PENDING"
                        ? "bg-amber-100 text-amber-800"
                        : fb.feedbackStatus === "APPROVED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {fb.feedbackStatus}
                  </span>
                </div>
                <div className="mt-2 text-xs text-slate-700">
                  <strong>客户问：</strong> {fb.userQuestion || "-"}
                </div>
                <div className="mt-1 line-clamp-3 text-xs text-slate-600">
                  <strong>叶智帝答：</strong> {fb.assistantReply}
                </div>
                {fb.feedbackNote && (
                  <div className="mt-2 rounded bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <strong>客户纠偏反馈：</strong> {fb.feedbackNote}
                  </div>
                )}

                {resolvingId === fb.id ? (
                  <div className="mt-3 space-y-2 rounded-lg border border-slate-300 bg-white p-3">
                    <input
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="规则标题"
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={draftKeywords}
                      onChange={(e) => setDraftKeywords(e.target.value)}
                      placeholder="触发关键词（逗号分隔，如 PP-R, PN20, 热水管）"
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      placeholder="正式写入规则库的内容"
                      className="w-full rounded border border-slate-300 p-2 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setResolvingId(null)}
                        className="rounded px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveFeedback(fb.id, "APPROVE")}
                        className="inline-flex items-center gap-1 rounded bg-[#07376B] px-3 py-1 text-xs font-bold text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                        确认写入规则库
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingId(fb.id);
                        setDraftTitle(
                          (fb.feedbackNote || fb.userQuestion).slice(0, 26) || "客户对话纠偏规则",
                        );
                        setDraftKeywords("");
                        setDraftContent(fb.feedbackNote || "");
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#07376B] px-3 py-1 text-[11px] font-bold text-white"
                    >
                      <Plus className="h-3 w-3" />
                      整理并写入规则
                    </button>
                    {fb.feedbackStatus === "PENDING" && (
                      <button
                        type="button"
                        onClick={() => handleResolveFeedback(fb.id, "REJECT")}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600"
                      >
                        <X className="h-3 w-3" />
                        忽略
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Teach AI / Add Rule */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 flex items-center gap-1.5 text-base font-extrabold text-[#07376B]">
          <Sparkles className="h-4 w-4 text-[#E3262E]" />
          直接教「叶智帝」新经验 / 业务规则
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          像跟员工交代一样输入口语规则，系统会自动整理为结构化条目，确认后立即生效。
        </p>

        <div className="mb-4 flex gap-2">
          <input
            value={teachInput}
            onChange={(e) => setTeachInput(e.target.value)}
            placeholder="例如：以后客户问 Kohler 暗装花洒，必须提醒单独购买预埋阀芯，并推荐配 20mm PP-R PN20 热水管"
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={teachLoading || !teachInput.trim()}
            onClick={handleTeachDraft}
            className="inline-flex items-center gap-1 rounded-md bg-[#E3262E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            {teachLoading ? "整理中..." : "AI 帮我整理"}
          </button>
        </div>

        {notice && (
          <div className="mb-3 rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{notice}</div>
        )}

        <form onSubmit={handleSaveRule} className="space-y-3 rounded-lg bg-[#F6F8FA] p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="规则标题 *"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="GENERAL">通用规范 (GENERAL)</option>
              <option value="ACCESSORY">必配附件 (ACCESSORY)</option>
              <option value="SUBSTITUTION">替代平替 (SUBSTITUTION)</option>
              <option value="INSTALLATION">施工安装 (INSTALLATION)</option>
              <option value="PRICING">报价规则 (PRICING)</option>
              <option value="CUSTOMER_HABIT">客户习惯 (CUSTOMER_HABIT)</option>
            </select>
            <input
              type="number"
              min={1}
              max={100}
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              placeholder="优先级 1-100"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <input
            value={triggerKeywords}
            onChange={(e) => setTriggerKeywords(e.target.value)}
            placeholder="触发关键词（逗号分隔，如 kohler, 暗装, 阀芯, PN20）"
            className="w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <textarea
            required
            rows={2}
            value={ruleContent}
            onChange={(e) => setRuleContent(e.target.value)}
            placeholder="正式规则内容 *"
            className="w-full rounded border border-slate-300 bg-white p-2.5 text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#07376B] px-4 py-2 text-xs font-bold text-white hover:bg-[#05284e]"
          >
            <Plus className="h-3.5 w-3.5" />
            保存写入正式规则库
          </button>
        </form>
      </section>

      {/* 3. Existing Rules List */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-base font-extrabold text-[#07376B]">
          已沉淀业务规则列表（{rules.length} 条）
        </h2>
        <div className="space-y-2.5">
          {rules.map((r) => (
            <div
              key={r.id}
              className={`flex flex-col justify-between gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                r.isActive ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-100 opacity-65"
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-[#07376B]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#07376B]">
                    {r.category}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    优先级 {r.priority} · {r.sourceType}
                  </span>
                  <span className="text-xs font-bold text-slate-900">{r.title}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{r.ruleContent}</p>
                {r.triggerKeywords && (
                  <p className="mt-0.5 text-[11px] text-slate-400">关键词：{r.triggerKeywords}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleRuleActive(r)}
                  className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                    r.isActive
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {r.isActive ? "启用中" : "已停用"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteRule(r.id)}
                  className="rounded p-1 text-slate-400 hover:text-[#E3262E]"
                  title="删除"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
