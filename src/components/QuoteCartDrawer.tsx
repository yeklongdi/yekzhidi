"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Headset,
  Minus,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useAppShell } from "./AppShellContext";

export function QuoteCartDrawer() {
  const {
    user,
    siteConfig,
    cart,
    cartOpen,
    setCartOpen,
    drawerTab,
    setDrawerTab,
    questionDraft,
    setQuestionDraft,
    cartToast,
    dismissCartToast,
    updateCartQty,
    removeFromCart,
    clearCart,
  } = useAppShell();

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [questionTopic, setQuestionTopic] = useState("");
  const [questionDetail, setQuestionDetail] = useState("");
  const [attachCartToQuestion, setAttachCartToQuestion] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    code: string;
    type: "QUOTE" | "QUESTION";
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setCompanyName((prev) => prev || user.companyName);
      setContactName((prev) => prev || user.contactName);
      setPhone((prev) => prev || user.phone);
    }
  }, [user]);

  useEffect(() => {
    if (questionDraft) {
      setQuestionTopic(questionDraft.topic);
      setQuestionDetail(questionDraft.detail);
      setSubmittedInfo(null);
      setErrorMsg(null);
    }
  }, [questionDraft]);

  useEffect(() => {
    if (!cartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCartOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) {
    if (!cartToast) return null;
    return (
      <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 px-4">
        <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-[#07376B] px-4 py-2.5 text-xs text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4DC247]" />
          <span className="max-w-[220px] truncate font-medium">{cartToast}</span>
          <button
            type="button"
            onClick={() => {
              dismissCartToast();
              setDrawerTab("QUOTE");
              setCartOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-[#4DC247] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
          >
            <ClipboardList className="h-3 w-3" />
            打开清单 ({cart.reduce((s, i) => s + i.quantity, 0)})
          </button>
          <button
            type="button"
            onClick={dismissCartToast}
            className="rounded p-0.5 text-slate-300 hover:text-white"
            aria-label="关闭提示"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const waNumber = (siteConfig?.whatsappNumber || "60120000000").replace(/[^0-9]/g, "");

  const whatsappQuoteText = [
    `您好 Naga Pipe 团队，这是我的产品询价清单：`,
    companyName ? `公司：${companyName}` : "",
    contactName ? `联系人：${contactName} (${phone})` : "",
    "",
    ...cart.map(
      (i, idx) =>
        `${idx + 1}. [${i.sku}] ${i.name} | 规格: ${i.sizeSpec || "-"} | 数量: ${i.quantity}`,
    ),
    notes ? `\n备注：${notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const whatsappQuestionText = [
    `您好 Naga Pipe 人工客服，我有一个产品/技术问题想咨询：`,
    companyName ? `公司：${companyName}` : "",
    contactName ? `联系人：${contactName} (${phone})` : "",
    questionTopic ? `问题主题：${questionTopic}` : "",
    questionDetail ? `详细说明：\n${questionDetail}` : "",
    attachCartToQuestion && cart.length > 0
      ? `\n附带关注型号：\n${cart.map((i, idx) => `${idx + 1}. [${i.sku}] ${i.name} × ${i.quantity}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "QUOTE",
          companyName,
          contactName,
          phone,
          notes,
          items: cart.map((i) => ({
            productId: i.productId,
            sku: i.sku,
            name: i.name,
            sizeSpec: i.sizeSpec,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "提交失败，请检查填写内容");
      } else {
        setSubmittedInfo({
          code: data.inquiry?.inquiryCode || "已提交",
          type: "QUOTE",
        });
        clearCart();
      }
    } catch {
      setErrorMsg("网络错误，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const includedItems =
        attachCartToQuestion && cart.length > 0
          ? cart.map((i) => ({
              productId: i.productId,
              sku: i.sku,
              name: i.name,
              sizeSpec: i.sizeSpec,
              quantity: i.quantity,
            }))
          : [];

      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "QUESTION",
          questionTopic: questionTopic.trim() || "人工客服咨询",
          companyName,
          contactName,
          phone,
          notes: questionDetail.trim(),
          items: includedItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "提交提问失败");
      } else {
        setSubmittedInfo({
          code: data.inquiry?.inquiryCode || "ASK-已提交",
          type: "QUESTION",
        });
        setQuestionTopic("");
        setQuestionDetail("");
        setQuestionDraft(null);
      }
    } catch {
      setErrorMsg("网络错误，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex justify-end">
      <div
        onClick={() => {
          setCartOpen(false);
          setSubmittedInfo(null);
        }}
        className="pointer-events-auto fixed inset-0 bg-black/35 md:hidden"
      />
      <div className="pointer-events-auto relative flex h-full w-full max-w-md flex-col border-l border-slate-300 bg-white shadow-2xl">
        <div className="border-b border-slate-200 bg-[#07376B] px-5 pt-4 pb-3 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">
                {drawerTab === "QUOTE" ? "商品询价单（Quote Cart）" : "向人工客服提问"}
              </h2>
              <p className="text-[11px] text-slate-200">
                {drawerTab === "QUOTE"
                  ? `共 ${cart.length} 种型号，可提交后台或直接发 WhatsApp`
                  : "遇到目录暂无或需确认的信息，提交后销售/客服将尽快回复"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                setSubmittedInfo(null);
              }}
              className="rounded p-1 hover:bg-white/15"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg bg-white/10 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setDrawerTab("QUOTE");
                setSubmittedInfo(null);
                setErrorMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 transition ${
                drawerTab === "QUOTE"
                  ? "bg-white text-[#07376B]"
                  : "text-white/85 hover:bg-white/10"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              商品询价 ({cart.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawerTab("QUESTION");
                setSubmittedInfo(null);
                setErrorMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 transition ${
                drawerTab === "QUESTION"
                  ? "bg-white text-[#07376B]"
                  : "text-white/85 hover:bg-white/10"
              }`}
            >
              <Headset className="h-3.5 w-3.5" />
              人工客服提问
            </button>
          </div>
        </div>

        {submittedInfo ? (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
              <h3 className="text-base font-bold text-emerald-900">
                {submittedInfo.type === "QUESTION"
                  ? "人工客服提问已提交！"
                  : "询价单已提交！"}
              </h3>
              <p className="mt-1 text-sm text-emerald-800">
                单号：<span className="font-mono font-bold">{submittedInfo.code}</span>
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                {submittedInfo.type === "QUESTION"
                  ? "我们的人工客服/技术销售已收到您的提问，将尽快核实资料并联系您。"
                  : "我们的销售团队已收到清单，将尽快核实最新库存与工程价联系您。"}
              </p>
              <button
                type="button"
                onClick={() => setSubmittedInfo(null)}
                className="mt-4 rounded-md bg-[#07376B] px-4 py-2 text-xs font-semibold text-white"
              >
                继续操作
              </button>
            </div>
          </div>
        ) : drawerTab === "QUESTION" ? (
          <form onSubmit={handleSubmitQuestion} className="flex flex-1 flex-col overflow-y-auto p-5">
            <div className="flex-1 space-y-3">
              <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-[#07376B]">
                可以把 AI 暂未查到的型号、认证文件、工程定制交期或具体安装疑问直接发给我们的人工客服团队。
              </div>

              {errorMsg && (
                <div className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  问题主题 / 缺失型号 *
                </label>
                <input
                  required
                  value={questionTopic}
                  onChange={(e) => setQuestionTopic(e.target.value)}
                  placeholder="例如：询问 Kohler 某型号坑距 / 未收录管件交期"
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#07376B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  详细提问说明 *
                </label>
                <textarea
                  required
                  rows={5}
                  value={questionDetail}
                  onChange={(e) => setQuestionDetail(e.target.value)}
                  placeholder="请描述您需要人工客服核实的具体产品参数、价格、库存或项目要求..."
                  className="w-full rounded border border-slate-300 bg-white p-2.5 text-xs focus:border-[#07376B] focus:outline-none"
                />
              </div>

              {cart.length > 0 && (
                <label className="flex items-center gap-2 rounded bg-[#F6F8FA] p-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={attachCartToQuestion}
                    onChange={(e) => setAttachCartToQuestion(e.target.checked)}
                  />
                  同时附上当前询价单里的 {cart.length} 种商品型号
                </label>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  required
                  placeholder="公司/店名 *"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  required
                  placeholder="联系人 *"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <input
                required
                placeholder="电话 / WhatsApp *"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="mt-4 flex gap-2 border-t border-slate-200 pt-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#E3262E] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#c81f26] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "提交中..." : "提交给人工客服"}
              </button>
              <a
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(whatsappQuestionText)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1 rounded-md bg-[#4DC247] px-3 py-2.5 text-xs font-bold text-white hover:opacity-90"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
          </form>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="py-16 text-center text-sm text-slate-500">
                  暂未加入任何商品。你可以在「全部商品目录」或「叶智帝 AI」推荐卡片上点击加入询价单；
                  <br />
                  若想直接咨询未收录型号或技术问题，可切换上方「人工客服提问」标签。
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.sku}
                      className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-mono font-semibold text-[#07376B]">
                            {item.sku}
                          </div>
                          <div className="text-sm font-semibold text-slate-900">{item.name}</div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            规格: {item.sizeSpec || "-"} {item.packing ? `| 包装: ${item.packing}` : ""}
                          </div>
                          {item.unitPriceRm !== null && (
                            <div className="mt-1 text-xs font-semibold text-emerald-700">
                              参考单价: RM {item.unitPriceRm.toFixed(2)}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.sku)}
                          className="text-slate-400 hover:text-[#E3262E]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <span className="text-xs text-slate-500">数量：</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.sku, item.quantity - 1)}
                          className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            updateCartQty(item.sku, Math.max(1, Number(e.target.value) || 1))
                          }
                          className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 text-center text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.sku, item.quantity + 1)}
                          className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <form
                onSubmit={handleSubmitQuote}
                className="space-y-2.5 border-t border-slate-200 bg-slate-50 p-4"
              >
                {errorMsg && (
                  <div className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="公司/店名 *"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    required
                    placeholder="联系人 *"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <input
                  required
                  placeholder="电话 / WhatsApp *"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="项目备注（如交货地点、期望交期）"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#07376B] px-3 py-2 text-xs font-bold text-white hover:bg-[#05284e] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? "提交中..." : "提交询价单"}
                  </button>
                  <a
                    href={`https://wa.me/${waNumber}?text=${encodeURIComponent(whatsappQuoteText)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 rounded-md bg-[#4DC247] px-3 py-2 text-xs font-bold text-white hover:opacity-90"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
