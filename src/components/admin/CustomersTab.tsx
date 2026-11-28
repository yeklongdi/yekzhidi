"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Save, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/client-api";

interface CustomerRow {
  id: string;
  email: string;
  status: string;
  companyName: string;
  contactName: string;
  phone: string;
  priceTier: string;
  habitTags: string;
  preferredBrands: string;
  habitNotes: string;
  _count: { sessions: number; inquiries: number };
}

export function CustomersTab() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<CustomerRow>>({});

  // New customer form
  const [showNew, setShowNew] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("Demo@123456");
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [priceTier, setPriceTier] = useState("CONTRACTOR");
  const [habitTags, setHabitTags] = useState("");
  const [preferredBrands, setPreferredBrands] = useState("");
  const [habitNotes, setHabitNotes] = useState("");

  const loadCustomers = useCallback(async () => {
    const res = await apiFetch("/api/admin/customers", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch("/api/admin/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        companyName,
        contactName,
        phone,
        priceTier,
        habitTags,
        preferredBrands,
        habitNotes,
      }),
    });
    if (res.ok) {
      setShowNew(false);
      setEmail("");
      setCompanyName("");
      setContactName("");
      setPhone("");
      setHabitTags("");
      setPreferredBrands("");
      setHabitNotes("");
      await loadCustomers();
    }
  };

  const handleSaveEdit = async (id: string) => {
    await apiFetch(`/api/admin/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: editDraft.status,
        priceTier: editDraft.priceTier,
        habitTags: editDraft.habitTags,
        preferredBrands: editDraft.preferredBrands,
        habitNotes: editDraft.habitNotes,
      }),
    });
    setEditingId(null);
    await loadCustomers();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#07376B]">
            <UserCheck className="h-4 w-4 text-[#E3262E]" />
            客户档案与采购习惯标签（{customers.length} 位）
          </h2>
          <p className="text-xs text-slate-500">
            客户登录后向叶智帝提问时，系统会自动把这里维护的「习惯标签」「偏好品牌」和「业务员备注」喂给 AI。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-1 rounded-md bg-[#07376B] px-3.5 py-2 text-xs font-bold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          创建老客账号
        </button>
      </div>

      {showNew && (
        <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-slate-200 bg-[#F6F8FA] p-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="登录邮箱 *"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="初始密码 *"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={priceTier}
              onChange={(e) => setPriceTier(e.target.value)}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="STANDARD">STANDARD</option>
              <option value="CONTRACTOR">CONTRACTOR</option>
              <option value="VIP">VIP</option>
            </select>
            <input
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="公司名称 *"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="联系人 *"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="联系电话 *"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={habitTags}
              onChange={(e) => setHabitTags(e.target.value)}
              placeholder="习惯标签（逗号分隔，如 常用GF PPR,偏爱现货）"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
            <input
              value={preferredBrands}
              onChange={(e) => setPreferredBrands(e.target.value)}
              placeholder="偏好品牌（如 +GF+, Kohler, WEIDASAR）"
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={habitNotes}
            onChange={(e) => setHabitNotes(e.target.value)}
            placeholder="业务员备注客户习惯（如常做古晋公寓项目、关注整箱折扣等）"
            className="w-full rounded border border-slate-300 bg-white p-2.5 text-xs"
          />
          <button
            type="submit"
            className="rounded bg-[#07376B] px-4 py-2 text-xs font-bold text-white"
          >
            保存客户账号
          </button>
        </form>
      )}

      <div className="space-y-3">
        {customers.map((c) => {
          const isEditing = editingId === c.id;
          return (
            <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#07376B]">{c.companyName}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {c.priceTier}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        c.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800"
                          : c.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {c.contactName} · {c.phone} · {c.email} · 对话 {c._count.sessions} 次 / 提问{" "}
                    {c._count.inquiries} 条
                  </div>
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(c.id);
                      setEditDraft({ ...c });
                    }}
                    className="rounded border border-slate-300 px-3 py-1 text-xs font-semibold text-[#07376B] hover:bg-slate-50"
                  >
                    编辑习惯 / 状态
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2.5 rounded-lg bg-[#F6F8FA] p-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={editDraft.status}
                      onChange={(e) => setEditDraft({ ...editDraft, status: e.target.value })}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="ACTIVE">ACTIVE（正常启用）</option>
                      <option value="PENDING">PENDING（待审核）</option>
                      <option value="DISABLED">DISABLED（停用）</option>
                    </select>
                    <select
                      value={editDraft.priceTier}
                      onChange={(e) => setEditDraft({ ...editDraft, priceTier: e.target.value })}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="STANDARD">STANDARD</option>
                      <option value="CONTRACTOR">CONTRACTOR</option>
                      <option value="VIP">VIP</option>
                    </select>
                    <input
                      value={editDraft.habitTags || ""}
                      onChange={(e) => setEditDraft({ ...editDraft, habitTags: e.target.value })}
                      placeholder="习惯标签（逗号分隔）"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={editDraft.preferredBrands || ""}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, preferredBrands: e.target.value })
                      }
                      placeholder="偏好品牌"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={editDraft.habitNotes || ""}
                    onChange={(e) => setEditDraft({ ...editDraft, habitNotes: e.target.value })}
                    placeholder="业务员备注习惯"
                    className="w-full rounded border border-slate-300 bg-white p-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded px-3 py-1 text-xs text-slate-600"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(c.id)}
                      className="inline-flex items-center gap-1 rounded bg-[#07376B] px-3 py-1 text-xs font-bold text-white"
                    >
                      <Save className="h-3.5 w-3.5" />
                      保存修改
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 text-xs text-slate-600">
                  <div>
                    <strong>习惯标签：</strong> {c.habitTags || "暂无"} ｜{" "}
                    <strong>偏好品牌：</strong> {c.preferredBrands || "暂无"}
                  </div>
                  {c.habitNotes && (
                    <div className="mt-1 text-slate-500">
                      <strong>备注：</strong> {c.habitNotes}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
