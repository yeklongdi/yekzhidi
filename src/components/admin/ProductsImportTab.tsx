"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, Plus, Search, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { PRODUCT_IMPORT_CSV_TEMPLATE } from "@/lib/import/excel-import";

interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  subCategory: string;
  brand: string;
  sizeSpec: string;
  finish: string;
  roughInSpec: string;
  requiredAccessories: string;
  packing: string;
  unitPriceRm: number | null;
  stockStatus: string;
  isActive: boolean;
}

export function ProductsImportTab() {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  // Add manual product form
  const [showAdd, setShowAdd] = useState(false);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Kohler");
  const [brand, setBrand] = useState("Kohler");
  const [sizeSpec, setSizeSpec] = useState("");
  const [finish, setFinish] = useState("");
  const [roughInSpec, setRoughInSpec] = useState("");
  const [requiredAccessories, setRequiredAccessories] = useState("");
  const [packing, setPacking] = useState("");
  const [unitPriceRm, setUnitPriceRm] = useState("");

  const loadProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    params.set("page", String(page));
    params.set("pageSize", "20");
    const res = await apiFetch(`/api/admin/products?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      setTotal(data.total || 0);
    }
  }, [q, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setImporting(true);
    setImportMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiFetch("/api/admin/products/import", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setImportMsg(`导入失败：${data.error}`);
      } else {
        setImportMsg(`✓ 成功导入/更新 ${data.importedCount} 条商品（跳过空行 ${data.skippedCount}）`);
        setFile(null);
        await loadProducts();
      }
    } finally {
      setImporting(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku,
        name,
        category,
        brand,
        sizeSpec,
        finish,
        roughInSpec,
        requiredAccessories,
        packing,
        unitPriceRm: unitPriceRm ? Number(unitPriceRm) : null,
      }),
    });
    if (res.ok) {
      setShowAdd(false);
      setSku("");
      setName("");
      setSizeSpec("");
      setFinish("");
      setRoughInSpec("");
      setRequiredAccessories("");
      setPacking("");
      setUnitPriceRm("");
      await loadProducts();
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/admin/products/${id}`, { method: "DELETE" });
    await loadProducts();
  };

  return (
    <div className="space-y-6">
      {/* Batch Excel/CSV Import */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#07376B]">
              <FileSpreadsheet className="h-4 w-4 text-[#E3262E]" />
              批量导入 Excel / CSV 商品目录（支持 Kohler 与新版报价表）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              按 SKU 自动更新或新增商品，预留表面处理（Finish）、坑距（Rough-in）与必配附件字段。
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const blob = new Blob(["\uFEFF" + PRODUCT_IMPORT_CSV_TEMPLATE], {
                type: "text/csv;charset=utf-8",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "nagapipe-product-import-template.csv";
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 rounded border border-[#07376B] px-3 py-1.5 text-xs font-bold text-[#07376B] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            下载标准导入模板 (CSV)
          </button>
        </div>

        <form onSubmit={handleImport} className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="rounded border border-slate-300 bg-[#F6F8FA] px-3 py-1.5 text-xs"
          />
          <button
            type="submit"
            disabled={!file || importing}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#07376B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {importing ? "正在解析入库..." : "上传并导入"}
          </button>
        </form>
        {importMsg && (
          <div className="mt-3 rounded bg-[#F6F8FA] px-3 py-2 text-xs font-medium text-[#07376B]">
            {importMsg}
          </div>
        )}
      </section>

      {/* Product List & Manual Add */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-[#07376B]">
            商品主库管理（共 {total} 条）
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="搜 SKU / 品名 / 品牌..."
                className="rounded border border-slate-300 py-1.5 pr-3 pl-8 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAdd(!showAdd)}
              className="inline-flex items-center gap-1 rounded bg-[#E3262E] px-3 py-1.5 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              手工新增商品
            </button>
          </div>
        </div>

        {showAdd && (
          <form onSubmit={handleCreateProduct} className="mb-5 space-y-3 rounded-lg bg-[#F6F8FA] p-4">
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU 型号 *"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="商品名称 *"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
              />
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="分类 (如 Kohler / PP-R)"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="品牌"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={sizeSpec}
                onChange={(e) => setSizeSpec(e.target.value)}
                placeholder="规格尺寸"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                placeholder="表面处理 (-CP/-BL)"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                step="0.01"
                value={unitPriceRm}
                onChange={(e) => setUnitPriceRm(e.target.value)}
                placeholder="参考单价 (RM)"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                value={roughInSpec}
                onChange={(e) => setRoughInSpec(e.target.value)}
                placeholder="坑距 / 水压安装参数"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={requiredAccessories}
                onChange={(e) => setRequiredAccessories(e.target.value)}
                placeholder="必配附件 SKU 或说明"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <input
                value={packing}
                onChange={(e) => setPacking(e.target.value)}
                placeholder="包装规格"
                className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              className="rounded bg-[#07376B] px-4 py-1.5 text-xs font-bold text-white"
            >
              确认添加
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F6F8FA] text-slate-600">
                <th className="p-2.5">SKU</th>
                <th className="p-2.5">名称</th>
                <th className="p-2.5">分类 / 品牌</th>
                <th className="p-2.5">规格 / 包装</th>
                <th className="p-2.5">单价 (RM)</th>
                <th className="p-2.5">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="p-2.5 font-mono font-semibold text-[#07376B]">{p.sku}</td>
                  <td className="p-2.5 font-medium text-slate-900">{p.name}</td>
                  <td className="p-2.5 text-slate-600">
                    {p.category} · {p.brand}
                  </td>
                  <td className="p-2.5 text-slate-600">
                    {p.sizeSpec || "-"} {p.packing ? `(${p.packing})` : ""}
                  </td>
                  <td className="p-2.5 font-semibold text-slate-800">
                    {p.unitPriceRm !== null ? p.unitPriceRm.toFixed(2) : "-"}
                  </td>
                  <td className="p-2.5">
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="text-slate-400 hover:text-[#E3262E]"
                      title="删除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40"
          >
            上一页
          </button>
          <span className="py-1 text-slate-500">第 {page} 页</span>
          <button
            type="button"
            disabled={items.length < 20}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40"
          >
            下一页
          </button>
        </div>
      </section>
    </div>
  );
}
