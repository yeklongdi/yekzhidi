"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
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
  const [questionTopic, setQuestionTopic] = useState("");
  const [questionDetail, setQuestionDetail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);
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
      setSubmittedCode(null);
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

  const totalQty = cart.reduce((s, i) => s + i.quantity, 0);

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
              setCartOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-[#4DC247] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
          >
            <Headset className="h-3 w-3" />
            打开客服提问 ({totalQty})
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

  const whatsappQuestionText = [
    `您好 Naga Pipe 人工客服，我有一个产品/技术问题想咨询：`,
    companyName ? `公司：${companyName}` : "",
    contactName ? `联系人：${contactName} (${phone})` : "",
    questionTopic ? `问题主题：${questionTopic}` : "",
    questionDetail ? `详细说明：\n${questionDetail}` : "",
    cart.length > 0
      ? `\n关联关注型号（共 ${cart.length} 款）：\n${cart
          .map(
            (i, idx) =>
              `${idx + 1}. [${i.sku}] ${i.name}${i.sizeSpec ? ` (${i.sizeSpec})` : ""} × ${i.quantity}`,
          )
          .join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const includedItems = cart.map((i) => ({
        productId: i.productId,
        sku: i.sku,
        name: i.name,
        sizeSpec: i.sizeSpec,
        quantity: i.quantity,
      }));

      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "QUESTION",
          questionTopic:
            questionTopic.trim() ||
            (cart.length > 0 ? `咨询所选 ${cart.length} 款商品` : "人工客服咨询"),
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
        setSubmittedCode(data.inquiry?.inquiryCode || "ASK-已提交");
        setQuestionTopic("");
        setQuestionDetail("");
        setQuestionDraft(null);
        clearCart();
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
          setSubmittedCode(null);
        }}
        className="pointer-events-auto fixed inset-0 bg-black/35 md:hidden"
      />
      <div className="pointer-events-auto relative flex h-full w-full max-w-md flex-col border-l border-slate-300 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#07376B] px-5 py-4 text-white">
          <div className="flex items-start gap-2.5">
            <Headset className="mt-0.5 h-5 w-5 shrink-0 text-[#4DC247]" />
            <div>
              <h2 className="text-base font-bold">人工客服提问</h2>
              <p className="text-[11px] text-slate-200">
                遇到资料库暂无、需核实或有疑问的内容，可直接提交后台或发 WhatsApp 联系客服
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setCartOpen(false);
              setSubmittedCode(null);
            }}
            className="rounded p-1 hover:bg-white/15"
            aria-label="关闭窗口"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submittedCode ? (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
              <h3 className="text-base font-bold text-emerald-900">人工客服提问已提交！</h3>
              <p className="mt-1 text-sm text-emerald-800">
                单号：<span className="font-mono font-bold">{submittedCode}</span>
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                我们的人工客服/技术销售已收到您的提问，将尽快核实资料并联系您。
              </p>
              <button
                type="button"
                onClick={() => setSubmittedCode(null)}
                className="mt-4 rounded-md bg-[#07376B] px-4 py-2 text-xs font-semibold text-white"
              >
                继续提问
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitQuestion} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
              <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs leading-relaxed text-[#07376B]">
                可以把 AI 暂未查到的型号、未收录信息、认证文件、交期库存或安装疑问直接发给我们的人工客服团队；也可在目录/聊天卡片点击「+ 关联提问」附上型号一并咨询。
              </div>

              {errorMsg && (
                <div className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</div>
              )}

              {cart.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-[#07376B]">
                      已关联关注型号（{cart.length} 款 · 将随提问一并提交）
                    </span>
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-[11px] font-semibold text-slate-500 hover:text-[#E3262E]"
                    >
                      清空
                    </button>
                  </div>
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-0.5">
                    {cart.map((item) => (
                      <div
                        key={item.sku}
                        className="rounded border border-slate-200 bg-white p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-semibold text-[#07376B]">
                              {item.sku}
                            </div>
                            <div className="truncate font-semibold text-slate-900">{item.name}</div>
                            <div className="text-[11px] text-slate-500">
                              规格: {item.sizeSpec || "-"}
                              {item.unitPriceRm !== null
                                ? ` | 参考价: RM ${item.unitPriceRm.toFixed(2)}`
                                : ""}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.sku)}
                            className="text-slate-400 hover:text-[#E3262E]"
                            aria-label={`移除 ${item.sku}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">数量：</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.sku, item.quantity - 1)}
                            className="rounded border border-slate-300 bg-slate-50 p-0.5 hover:bg-slate-100"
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
                            className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.sku, item.quantity + 1)}
                            className="rounded border border-slate-300 bg-slate-50 p-0.5 hover:bg-slate-100"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  问题主题 / 缺失型号 {cart.length === 0 ? "*" : "（选填）"}
                </label>
                <input
                  required={cart.length === 0}
                  value={questionTopic}
                  onChange={(e) => setQuestionTopic(e.target.value)}
                  placeholder="例如：询问 Kohler 某型号坑距 / 核实工程大单交期（可选关联商品）"
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs focus:border-[#07376B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  详细提问说明 {cart.length === 0 ? "*" : "（选填）"}
                </label>
                <textarea
                  required={cart.length === 0}
                  rows={4}
                  value={questionDetail}
                  onChange={(e) => setQuestionDetail(e.target.value)}
                  placeholder="请描述您需要人工客服核实的具体参数、库存、交期或项目要求..."
                  className="w-full rounded border border-slate-300 bg-white p-2.5 text-xs focus:border-[#07376B] focus:outline-none"
                />
              </div>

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

            <div className="flex gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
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
        )}
      </div>
    </div>
  );
}
