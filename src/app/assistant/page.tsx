"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  CheckCheck,
  FileSpreadsheet,
  FileText,
  Flag,
  Headset,
  Image as ImageIcon,
  Lock,
  MessageSquarePlus,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { type CustomerByokConfig } from "@/lib/byok";
import { parseChatFiles, type ChatAttachment } from "@/lib/files/chat-file-parser";
import { CustomerByokApiPanel } from "@/components/CustomerByokApiPanel";
import { useAppShell, type ProductItem } from "@/components/AppShellContext";
import { ProductCard } from "@/components/ProductCard";

interface SessionSummary {
  id: string;
  title: string;
  updatedAt: string;
}

interface ChatMessageItem {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  feedbackStatus: string;
  feedbackNote?: string | null;
  needsHumanSupport?: boolean;
  humanTopic?: string | null;
  matchedProducts?: ProductItem[];
}

const QUICK_PROMPTS = [
  "推荐 20mm 和 25mm 的 +GF+ PP-R 热水管及等径三通",
  "帮我找 1/2 寸黄铜接头和铜管 90度弯头",
  "PVC 排水管件 110mm 有哪些常用弯头和地漏？",
  "我们需要 HDPE 电熔直接 90mm 和 110mm，请列明型号",
];

export default function AssistantPage() {
  const { user, authLoading, cart, addToCart, setCartOpen, openHumanQuestionDrawer } =
    useAppShell();

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [parsingFiles, setParsingFiles] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [feedbackTargetId, setFeedbackTargetId] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [byokConfig, setByokConfig] = useState<CustomerByokConfig | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSessions = useCallback(async () => {
    const res = await apiFetch("/api/chat/sessions", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions || []);
    }
  }, []);

  const loadSessionDetail = useCallback(async (sid: string) => {
    const res = await apiFetch(`/api/chat/sessions/${sid}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages || []);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user, loadSessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setErrorMsg(null);
  };

  const handleDeleteSession = async (sid: string) => {
    await apiFetch(`/api/chat/sessions/${sid}`, { method: "DELETE" });
    if (activeSessionId === sid) {
      handleNewChat();
    }
    await loadSessions();
  };

  const handleFilesSelected = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setParsingFiles(true);
    try {
      const filesArr = Array.from(fileList);
      if (attachments.length + filesArr.length > 5) {
        setErrorMsg("单条消息最多附加 5 个文件");
        return;
      }
      const parsed = await parseChatFiles(filesArr);
      setAttachments((prev) => [...prev, ...parsed]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "解析文件失败");
    } finally {
      setParsingFiles(false);
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    const currentAttachments = attachments;
    if ((!trimmed && currentAttachments.length === 0) || sending) return;

    const effectiveText =
      trimmed || "请帮我解析上传的文件，集中整理并匹配所有商品型号；如有目录未收录的请提示我向人工客服提问。";
    const attachmentLines = currentAttachments.map(
      (a) => `📎 ${a.name}${a.summary ? ` (${a.summary})` : ""}`,
    );
    const optimisticContent =
      attachmentLines.length > 0
        ? `${effectiveText}\n\n${attachmentLines.join("\n")}`
        : effectiveText;

    setErrorMsg(null);
    setSending(true);
    setInput("");
    setAttachments([]);

    const optimisticUser: ChatMessageItem = {
      id: `tmp-${Date.now()}`,
      role: "USER",
      content: optimisticContent,
      feedbackStatus: "NONE",
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const customLlm =
        byokConfig?.enabled && byokConfig.apiKey.trim()
          ? {
              provider: byokConfig.provider,
              baseUrl: byokConfig.baseUrl,
              apiKey: byokConfig.apiKey.trim(),
              modelName: byokConfig.modelName,
              temperature: byokConfig.temperature,
            }
          : undefined;

      const res = await apiFetch("/api/chat/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSessionId || undefined,
          message: effectiveText,
          attachments:
            currentAttachments.length > 0
              ? currentAttachments.map((a) => ({
                  name: a.name,
                  kind: a.kind,
                  mimeType: a.mimeType,
                  extractedText: a.extractedText,
                  summary: a.summary,
                  imageDataUrl: a.imageDataUrl,
                }))
              : undefined,
          customLlm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "发送失败");
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
        setAttachments(currentAttachments);
      } else {
        setActiveSessionId(data.sessionId);
        const assistantMsg: ChatMessageItem = {
          ...data.message,
          matchedProducts: data.matchedProducts || [],
        };
        setMessages((prev) => [...prev, assistantMsg]);
        await loadSessions();
      }
    } catch {
      setErrorMsg("网络错误，请稍后重试");
      setAttachments(currentAttachments);
    } finally {
      setSending(false);
    }
  };

  const submitFeedback = async (messageId: string) => {
    if (!feedbackText.trim()) return;
    setFeedbackSubmitting(true);
    try {
      const res = await apiFetch("/api/chat/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, feedbackNote: feedbackText.trim() }),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, feedbackStatus: "PENDING", feedbackNote: feedbackText.trim() }
              : m,
          ),
        );
        setFeedbackTargetId(null);
        setFeedbackText("");
      }
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-500">
        正在验证登录状态...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#07376B]/10 text-[#07376B]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#07376B]">
            请先登录后使用「叶智帝 AI」
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            叶智帝 AI 会结合贵司企业档案、历史采购习惯以及 Naga Pipe 全量商品库与公司经验规则为您提供精准选型与配单建议。
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login?redirect=/assistant"
              className="rounded-md bg-[#07376B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#05284e]"
            >
              立即登录
            </Link>
            <Link
              href="/register"
              className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-[#07376B] hover:bg-slate-50"
            >
              注册客户账号
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const habitTags = user.habitTags
    .split(/[,，]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="grid min-h-[75vh] gap-5 lg:grid-cols-[270px_1fr]">
        <aside className="flex flex-col gap-4">
          <div className="rounded-xl border border-slate-200 bg-[#F6F8FA] p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#07376B]">当前企业档案</span>
              <span className="rounded bg-[#07376B] px-2 py-0.5 text-[10px] font-bold text-white">
                {user.priceTier}
              </span>
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900">{user.companyName}</div>
            <div className="text-xs text-slate-500">
              {user.contactName} · {user.phone}
            </div>
            {habitTags.length > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                  <Tag className="h-3 w-3" />
                  已识别采购习惯：
                </div>
                <div className="flex flex-wrap gap-1">
                  {habitTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#07376B] ring-1 ring-slate-200"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col rounded-xl border border-slate-200 bg-white p-3">
            <button
              type="button"
              onClick={handleNewChat}
              className="mb-3 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#07376B] px-3 py-2 text-xs font-bold text-white hover:bg-[#05284e]"
            >
              <MessageSquarePlus className="h-4 w-4" />
              新建选型对话
            </button>

            <div className="mb-1.5 px-1 text-[11px] font-semibold text-slate-400">历史会话</div>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {sessions.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-slate-400">暂无历史对话</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`group flex items-center justify-between rounded-md px-2.5 py-2 text-xs ${
                      activeSessionId === s.id
                        ? "bg-[#07376B]/10 font-bold text-[#07376B]"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSessionId(s.id);
                        loadSessionDetail(s.id);
                      }}
                      className="flex-1 truncate text-left"
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSession(s.id)}
                      className="ml-1 hidden text-slate-400 hover:text-[#E3262E] group-hover:block"
                      title="删除会话"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#07376B] px-5 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-sm font-extrabold">叶智帝 AI · 管材与卫浴选型助手</h1>
                <p className="text-[11px] text-slate-200">
                  支持中/英/马来语提问 · 自动引用真实 SKU、包装规格与公司业务规则
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CustomerByokApiPanel onChange={setByokConfig} />
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="rounded bg-white/15 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/25"
                >
                  管理后台 →
                </Link>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto bg-[#F6F8FA]/60 p-5">
            {messages.length === 0 ? (
              <div className="mx-auto max-w-2xl py-8 text-center">
                <Sparkles className="mx-auto mb-3 h-9 w-9 text-[#E3262E]" />
                <h2 className="text-lg font-bold text-[#07376B]">
                  你好，{user.contactName}！有什么管材或卫浴需求想查？
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  可以直接发型号、管径、使用场景（如冷热水/排污/电熔/Kohler 配套），我会从真实商品库中为你检索匹配型号。
                </p>
                <div className="mt-6 grid gap-2 text-left sm:grid-cols-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => sendMessage(qp)}
                      className="rounded-lg border border-slate-200 bg-white p-3 text-xs font-medium text-slate-700 transition hover:border-[#07376B] hover:text-[#07376B]"
                    >
                      “{qp}”
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === "USER" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "ASSISTANT" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#07376B] text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[88%] space-y-3 ${
                      msg.role === "USER" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`whitespace-pre-wrap rounded-xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
                        msg.role === "USER"
                          ? "bg-[#07376B] text-white"
                          : "border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      {msg.content}
                    </div>

                    {msg.role === "ASSISTANT" &&
                      msg.matchedProducts &&
                      msg.matchedProducts.length > 0 && (() => {
                        const matched = msg.matchedProducts!;
                        const cartSkus = new Set(cart.map((c) => c.sku));
                        const unadded = matched.filter((p) => !cartSkus.has(p.sku));
                        return (
                          <div className="space-y-2.5">
                            {matched.length >= 2 && (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                                <span className="text-xs font-semibold text-slate-600">
                                  共为您集中匹配到 <strong className="text-[#07376B]">{matched.length}</strong> 个型号
                                </span>
                                {unadded.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      for (const p of unadded) {
                                        addToCart(p, 1);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 rounded bg-[#E3262E] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#c81f26]"
                                  >
                                    <CheckCheck className="h-3.5 w-3.5" />
                                    一键关联到客服提问（+{unadded.length} 款）
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setCartOpen(true)}
                                    className="inline-flex items-center gap-1 rounded bg-[#4DC247] px-3 py-1 text-[11px] font-bold text-white hover:opacity-90"
                                  >
                                    <CheckCheck className="h-3.5 w-3.5" />
                                    已全部关联 · 打开客服提问
                                  </button>
                                )}
                              </div>
                            )}
                            <div className="grid gap-2.5 sm:grid-cols-2">
                              {matched.map((prod) => (
                                <ProductCard key={prod.id} product={prod} compact />
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                    {msg.role === "ASSISTANT" && (
                      <div className="space-y-2">
                        {msg.needsHumanSupport && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2.5 text-xs">
                            <div className="flex items-center gap-2 text-amber-900">
                              <Headset className="h-4 w-4 shrink-0 text-[#E3262E]" />
                              <span>
                                遇到商品库暂无或需进一步核实的信息？点击右侧{" "}
                                <strong>+</strong> 直接向人工客服提问
                                {msg.humanTopic ? `（${msg.humanTopic}）` : ""}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const msgIdx = messages.findIndex((m) => m.id === msg.id);
                                const prevUserMsg =
                                  msgIdx > 0
                                    ? [...messages.slice(0, msgIdx)]
                                        .reverse()
                                        .find((m) => m.role === "USER")?.content || ""
                                    : "";
                                openHumanQuestionDrawer({
                                  topic: msg.humanTopic || "数据库暂无 / 需人工核实",
                                  detail: prevUserMsg
                                    ? `我的原始提问：\n${prevUserMsg}\n\n待人工确认：\n${msg.humanTopic || msg.content.slice(0, 200)}`
                                    : msg.content.slice(0, 240),
                                });
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#E3262E] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-[#c81f26]"
                            >
                              <Plus className="h-3.5 w-3.5 stroke-[3]" />
                              询问人工客服
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {msg.feedbackStatus === "PENDING" ? (
                            <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                              已提交纠偏反馈（待管理员审核写入规则）：{msg.feedbackNote}
                            </span>
                          ) : msg.feedbackStatus === "APPROVED" ? (
                            <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                              ✓ 管理员已采纳该反馈并写入业务规则库
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setFeedbackTargetId(
                                  feedbackTargetId === msg.id ? null : msg.id,
                                );
                                setFeedbackText("");
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-slate-500 hover:border-[#E3262E] hover:text-[#E3262E]"
                            >
                              <Flag className="h-3 w-3" />
                              回答不够准确？提交纠偏反馈
                            </button>
                          )}

                          {!msg.needsHumanSupport && (
                            <button
                              type="button"
                              onClick={() => {
                                const msgIdx = messages.findIndex((m) => m.id === msg.id);
                                const prevUserMsg =
                                  msgIdx > 0
                                    ? [...messages.slice(0, msgIdx)]
                                        .reverse()
                                        .find((m) => m.role === "USER")?.content || ""
                                    : "";
                                openHumanQuestionDrawer({
                                  topic: prevUserMsg.slice(0, 80) || "人工客服咨询",
                                  detail: prevUserMsg,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-slate-500 hover:border-[#07376B] hover:text-[#07376B]"
                            >
                              <Plus className="h-3 w-3" />
                              人工客服提问
                            </button>
                          )}
                        </div>

                        {feedbackTargetId === msg.id && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                            <p className="mb-1.5 text-[11px] font-semibold text-amber-900">
                              写下正确的选型/配件/业务说明（提交后需管理员后台审核才会正式生效）：
                            </p>
                            <textarea
                              rows={2}
                              value={feedbackText}
                              onChange={(e) => setFeedbackText(e.target.value)}
                              placeholder="例如：这个规格应该优先推荐 PN20 热水管，并且要提醒配套同口径内丝弯头..."
                              className="w-full rounded border border-amber-300 bg-white p-2 text-xs focus:outline-none"
                            />
                            <div className="mt-2 flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setFeedbackTargetId(null)}
                                className="rounded px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                disabled={feedbackSubmitting}
                                onClick={() => submitFeedback(msg.id)}
                                className="rounded bg-[#07376B] px-3 py-1 text-xs font-bold text-white hover:bg-[#05284e] disabled:opacity-50"
                              >
                                {feedbackSubmitting ? "提交中..." : "提交给管理员审核"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === "USER" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Bot className="h-4 w-4 animate-bounce text-[#07376B]" />
                叶智帝正在检索真实商品库与业务规则并生成方案...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {errorMsg && (
            <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`border-t border-slate-200 bg-white p-3 transition ${
              isDragging ? "ring-2 ring-[#07376B] ring-inset bg-blue-50/40" : ""
            }`}
          >
            {attachments.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F6F8FA] px-2.5 py-1 text-xs text-slate-700"
                  >
                    {att.kind === "EXCEL" ? (
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                    ) : att.kind === "IMAGE" ? (
                      <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-[#07376B]" />
                    )}
                    <span className="max-w-[150px] truncate font-semibold">{att.name}</span>
                    <span className="text-[10px] text-slate-400">{att.summary}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((x) => x.id !== att.id))
                      }
                      className="ml-0.5 rounded text-slate-400 hover:text-[#E3262E]"
                      title="移除文件"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".xlsx,.xls,.csv,.docx,.txt,.md,.json,.pdf,.png,.jpg,.jpeg,.webp,image/*"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={parsingFiles || sending}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-[#F6F8FA] px-3 py-2.5 text-xs font-semibold text-[#07376B] hover:border-[#07376B] hover:bg-slate-100 disabled:opacity-50"
                title="上传 Excel / Word(.docx) / TXT / PDF / 图片清单"
              >
                <Paperclip className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {parsingFiles ? "解析中..." : "传文件"}
                </span>
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="输入问题，或点击左侧「传文件」/ 拖拽 Excel、Word(.docx)、TXT、图片进来..."
                className="flex-1 rounded-md border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#07376B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || parsingFiles || (!input.trim() && attachments.length === 0)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#07376B] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#05284e] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                发送
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
