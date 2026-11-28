"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Filter, Search, X } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { ProductCard } from "@/components/ProductCard";
import type { ProductItem } from "@/components/AppShellContext";

interface Facet {
  name: string;
  count: number;
}

function ProductsCatalogInner() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") || "";
  const initialQ = searchParams.get("q") || "";

  const [q, setQ] = useState(initialQ);
  const [searchInput, setSearchInput] = useState(initialQ);
  const [category, setCategory] = useState(initialCat);
  const [brand, setBrand] = useState("");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [categories, setCategories] = useState<Facet[]>([]);
  const [brands, setBrands] = useState<Facet[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (category) params.set("category", category);
      if (brand) params.set("brand", brand);
      params.set("page", String(page));
      params.set("pageSize", "24");

      const res = await apiFetch(`/api/products?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setCategories(data.facets?.categories || []);
        setBrands(data.facets?.brands || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q, category, brand, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-extrabold text-[#07376B]">全部商品目录</h1>
          <div className="mt-1.5 h-1 w-12 bg-[#E3262E]" />
          <p className="mt-2 text-xs text-slate-500">
            共检索到 <strong>{total}</strong> 个商品规格，可按材质、品牌或尺寸筛选，点击可关联到人工客服提问
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(searchInput.trim());
          }}
          className="flex w-full max-w-md gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder='搜型号、规格(如 20mm / 1/2" / PN20 / Elbow)...'
              className="w-full rounded-md border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs focus:border-[#07376B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-[#07376B] px-4 py-2 text-xs font-bold text-white hover:bg-[#05284e]"
          >
            搜索
          </button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-5">
          <div className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#07376B]">
                <Filter className="h-3.5 w-3.5" />
                产品分类
              </span>
              {(category || brand || q) && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory("");
                    setBrand("");
                    setQ("");
                    setSearchInput("");
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#E3262E]"
                >
                  <X className="h-3 w-3" />
                  重置
                </button>
              )}
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setCategory("");
                  setPage(1);
                }}
                className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs font-medium ${
                  category === ""
                    ? "bg-[#07376B] text-white"
                    : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <span>全部分类</span>
              </button>
              {categories.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    setCategory(c.name);
                    setPage(1);
                  }}
                  className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs font-medium ${
                    category === c.name
                      ? "bg-[#07376B] text-white"
                      : "text-slate-700 hover:bg-slate-200/70"
                  }`}
                >
                  <span className="truncate">{c.name}</span>
                  <span className="text-[10px] opacity-80">{c.count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-4">
            <div className="mb-3 text-xs font-bold text-[#07376B]">品牌筛选</div>
            <div className="max-h-60 space-y-1 overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setBrand("");
                  setPage(1);
                }}
                className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs ${
                  brand === "" ? "bg-[#07376B] text-white" : "text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                <span>全部品牌</span>
              </button>
              {brands.map((b) => (
                <button
                  key={b.name}
                  type="button"
                  onClick={() => {
                    setBrand(b.name);
                    setPage(1);
                  }}
                  className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left text-xs ${
                    brand === b.name
                      ? "bg-[#07376B] text-white"
                      : "text-slate-700 hover:bg-slate-200/70"
                  }`}
                >
                  <span className="truncate">{b.name}</span>
                  <span className="text-[10px] opacity-80">{b.count}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-lg border border-slate-200 bg-slate-100"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-12 text-center text-sm text-slate-500">
              未找到符合条件的商品，请尝试缩短关键词或重置筛选条件。
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    上一页
                  </button>
                  <span className="text-xs font-medium text-slate-600">
                    第 {page} / {totalPages} 页
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    下一页
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-center text-sm text-slate-500">
          正在加载商品目录...
        </div>
      }
    >
      <ProductsCatalogInner />
    </Suspense>
  );
}
