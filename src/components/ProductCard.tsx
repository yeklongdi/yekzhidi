"use client";

import React from "react";
import { Package, Plus } from "lucide-react";
import { withBasePath } from "@/lib/base-path";
import { useAppShell, type ProductItem } from "./AppShellContext";

export function ProductCard({
  product,
  compact = false,
}: {
  product: ProductItem;
  compact?: boolean;
}) {
  const { addToCart, setCartOpen } = useAppShell();

  return (
    <div
      className={`flex flex-col justify-between rounded-lg border border-slate-200 bg-white shadow-2xs transition hover:border-[#07376B]/40 ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <div>
        <div className="flex items-start gap-3">
          <div
            className={`flex shrink-0 items-center justify-center overflow-hidden rounded border border-slate-100 bg-[#F6F8FA] ${
              compact ? "h-14 w-14" : "h-20 w-20"
            }`}
          >
            {product.imagePath ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={withBasePath(product.imagePath)}
                alt={product.name}
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <Package className="h-6 w-6 text-slate-300" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-[#07376B]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#07376B]">
                {product.category}
              </span>
              <span className="truncate font-mono text-[11px] font-semibold text-slate-500">
                {product.sku}
              </span>
            </div>
            <h3
              className={`mt-1 font-bold text-slate-900 ${
                compact ? "line-clamp-2 text-xs" : "line-clamp-2 text-sm"
              }`}
            >
              {product.name}
            </h3>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {product.brand}
              {product.standard ? ` · ${product.standard}` : ""}
            </p>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
          {product.sizeSpec && (
            <span className="rounded bg-[#F6F8FA] px-2 py-0.5">
              规格: <strong>{product.sizeSpec}</strong>
            </span>
          )}
          {product.packing && (
            <span className="rounded bg-[#F6F8FA] px-2 py-0.5">
              包装: <strong>{product.packing}</strong>
            </span>
          )}
          {product.finish && (
            <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">
              Finish: {product.finish}
            </span>
          )}
          {product.roughInSpec && (
            <span className="rounded bg-blue-50 px-2 py-0.5 text-[#07376B]">
              安装: {product.roughInSpec}
            </span>
          )}
        </div>

        {product.requiredAccessories && (
          <p className="mt-1.5 rounded bg-red-50/70 px-2 py-1 text-[11px] text-[#E3262E]">
            必配附件: {product.requiredAccessories}
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
        <div>
          {product.priceVisible && product.unitPriceRm !== null ? (
            <span className="text-sm font-extrabold text-[#07376B]">
              RM {product.unitPriceRm.toFixed(2)}
              <span className="text-[10px] font-normal text-slate-500">
                /{product.priceUnit || "unit"}
              </span>
            </span>
          ) : (
            <span className="text-xs font-semibold text-slate-500">询价获取工程价</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            addToCart(product, 1);
            setCartOpen(true);
          }}
          className="inline-flex items-center gap-1 rounded bg-[#07376B] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#05284e]"
        >
          <Plus className="h-3 w-3" />
          加入询价
        </button>
      </div>
    </div>
  );
}
