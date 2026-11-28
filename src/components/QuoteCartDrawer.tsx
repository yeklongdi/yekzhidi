"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, ExternalLink, Minus, Plus, Send, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { useAppShell } from "./AppShellContext";

export function QuoteCartDrawer() {
  const {
    user,
    siteConfig,
    cart,
    cartOpen,
    setCartOpen,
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
  const whatsappText = [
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

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        setSubmittedCode(data.inquiry?.inquiryCode || "已提交");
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
          <div>
            <h2 className="text-base font-bold">询价清单（Quote Cart）</h2>
            <p className="text-xs text-slate-200">
              共 {cart.length} 种型号，可提交后台或直接发 WhatsApp
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCartOpen(false);
              setSubmittedCode(null);
            }}
            className="rounded p-1 hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {submittedCode ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
              <h3 className="text-base font-bold text-emerald-900">询价单已提交！</h3>
              <p className="mt-1 text-sm text-emerald-800">
                单号：<span className="font-mono font-bold">{submittedCode}</span>
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                我们的销售团队已收到清单，将尽快核实最新库存与工程价联系您。
              </p>
              <button
                type="button"
                onClick={() => setSubmittedCode(null)}
                className="mt-4 rounded-md bg-[#07376B] px-4 py-2 text-xs font-semibold text-white"
              >
                继续浏览商品
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              暂未加入任何商品。你可以在「全部商品目录」或「叶智帝 AI」推荐卡片上点击加入询价单。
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

        {cart.length > 0 && !submittedCode && (
          <form
            onSubmit={handleSubmitInquiry}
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
                href={`https://wa.me/${waNumber}?text=${encodeURIComponent(whatsappText)}`}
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
      </div>
    </div>
  );
}
