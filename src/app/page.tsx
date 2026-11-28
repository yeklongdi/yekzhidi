"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Check, Database, ShieldCheck, Wrench } from "lucide-react";
import { apiFetch } from "@/lib/client-api";

interface CategoryCount {
  category: string;
  count: number;
}

export default function HomePage() {
  const [totalProducts, setTotalProducts] = useState<number>(2070);
  const [totalRules, setTotalRules] = useState<number>(3);
  const [categoryCounts, setCategoryCounts] = useState<CategoryCount[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/products/summary", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          setTotalProducts(data.totalProducts ?? 0);
          setTotalRules(data.totalRules ?? 0);
          setCategoryCounts(data.categories || []);
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const capabilities = [
    {
      title: "真实商品库检索，杜绝编造型号",
      desc: "已结构化整合全部管材管件目录与图片，并预留 Kohler 卫浴表面处理、坑距及必配附件字段。",
    },
    {
      title: "按老客户习惯精准配单",
      desc: "登录后自动读取贵司常用品牌、压力等级偏好及采购备注，快问快答直接出清单。",
    },
    {
      title: "老板与老销售经验持续沉淀",
      desc: "前台纠偏反馈经管理员确认后写入正式规则库，后台还可随时对话教叶智帝新经验。",
    },
    {
      title: "AI 解答 + 人工客服无缝衔接",
      desc: "商品参数与价格由资料库统一提供；遇到未收录型号或特殊工程需求，可一键提交人工客服提问或直连 WhatsApp。",
    },
  ];

  return (
    <div>
      <section className="border-b border-slate-200 bg-gradient-to-br from-[#07376B] via-[#0a4483] to-[#05284e] py-14 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <Bot className="h-3.5 w-3.5 text-[#4DC247]" />
              Naga Pipe 专属业务智能体 · 叶智帝 V1
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              查管材、配 Kohler 卫浴、按习惯出单
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base">
              专为马来西亚工程承包商、设计师与五金采购打造。已接入{" "}
              <strong className="text-white">{totalProducts}</strong> 个真实产品 SKU 与{" "}
              <strong className="text-white">{totalRules}</strong> 条公司实战经验规则。登录即可向「叶智帝
              AI」提问选型、核对包装规格，遇到未收录需求一键转人工客服。
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/assistant"
                className="inline-flex items-center gap-2 rounded-md bg-[#E3262E] px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#c81f26]"
              >
                <Bot className="h-4 w-4" />
                登录问叶智帝 AI
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 rounded-md border border-white/40 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/20"
              >
                浏览全部商品目录
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8">
            <h2 className="text-2xl font-extrabold uppercase tracking-tight text-[#07376B]">
              产品体系总览 (PRODUCT CATEGORIES)
            </h2>
            <div className="mt-2 h-1 w-14 bg-[#E3262E]" />
            <p className="mt-3 text-sm text-slate-600">
              点击任意品类直接检索具体型号、管径、标准与包装规格（支持后续后台批量导入 Kohler 卫浴系列）
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {categoryCounts.map((cat) => (
              <Link
                key={cat.category}
                href={`/products?category=${encodeURIComponent(cat.category)}`}
                className="group rounded-lg border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-[#07376B]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-[#07376B] group-hover:text-[#E3262E]">
                    {cat.category}
                  </span>
                  <span className="rounded-full bg-[#F6F8FA] px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {cat.count} 款
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">查看规格、标准与包装清单 →</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#F6F8FA] py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8">
            <h2 className="text-2xl font-extrabold uppercase tracking-tight text-[#07376B]">
              WHY NAGA PIPE × 叶智帝 AI
            </h2>
            <div className="mt-2 h-1 w-14 bg-[#E3262E]" />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {capabilities.map((cap) => (
              <div
                key={cap.title}
                className="flex items-start gap-4 rounded-lg border border-slate-200 bg-white p-5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#07376B] text-white">
                  <Check className="h-4 w-4 stroke-[3]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#07376B]">{cap.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{cap.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 grid gap-4 rounded-lg border border-slate-200 bg-white p-6 sm:grid-cols-3">
            <div className="flex items-center gap-3">
              <Database className="h-8 w-8 text-[#07376B]" />
              <div>
                <div className="text-sm font-bold text-slate-900">Excel / CSV 一键扩展</div>
                <div className="text-xs text-slate-500">管理后台直接导入 Kohler 及新报价表</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-8 w-8 text-[#07376B]" />
              <div>
                <div className="text-sm font-bold text-slate-900">API Key 安全托管</div>
                <div className="text-xs text-slate-500">支持 OpenAI 兼容接口与 Gemini 随时切换</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Wrench className="h-8 w-8 text-[#07376B]" />
              <div>
                <div className="text-sm font-bold text-slate-900">经验审核写入闭环</div>
                <div className="text-xs text-slate-500">对话纠偏经老板审核后永久生效</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
