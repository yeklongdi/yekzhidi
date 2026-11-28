"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Headset,
  LogIn,
  LogOut,
  MessageCircle,
  Package,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { IS_STATIC_DEMO } from "@/lib/base-path";
import { useAppShell } from "./AppShellContext";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, siteConfig, cart, setCartOpen, logout } = useAppShell();

  const totalQty = cart.reduce((acc, item) => acc + item.quantity, 0);
  const waNumber = (siteConfig?.whatsappNumber || "60120000000").replace(/[^0-9]/g, "");

  const navItems = [
    { href: "/", label: "首页" },
    { href: "/products", label: "全部商品目录" },
    { href: "/assistant", label: "叶智帝 AI 选型", icon: Bot },
  ];

  return (
    <>
      <div className="bg-topbar border-b border-emerald-200/70 px-4 py-1.5 text-center text-xs font-medium text-[#07376B]">
        <span>
          Naga Pipe Trading Sdn Bhd · 马来西亚工程管道与 Kohler 卫浴代理 ·{" "}
          {IS_STATIC_DEMO
            ? "GitHub 静态体验版（数据存当前浏览器，支持客户自填 API 测试）"
            : siteConfig?.priceVisibility === "HIDDEN_QUOTE_ONLY"
              ? "价格资料持续完善中 · 如有疑问可随时向人工客服提问"
              : siteConfig?.priceVisibility === "LOGGED_IN_ONLY"
                ? "登录企业账号后可查看参考报价并启用叶智帝 AI"
                : "已开启参考价展示 · 支持叶智帝 AI 智能配单"}
        </span>
      </div>

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#07376B] text-white shadow-xs">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[#07376B]">
                  NAGA PIPE
                </span>
                <span className="rounded bg-[#E3262E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  叶智帝 AI
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                全品类管材管件 · Kohler 卫浴智能选型平台
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? "border-b-2 border-[#E3262E] pb-1 text-[#07376B]"
                      : "text-slate-700 hover:text-[#07376B]"
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 text-[#E3262E]" />}
                  {item.label}
                </Link>
              );
            })}

            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className={`flex items-center gap-1.5 text-sm font-semibold transition-colors ${
                  pathname.startsWith("/admin")
                    ? "border-b-2 border-[#E3262E] pb-1 text-[#07376B]"
                    : "text-amber-700 hover:text-[#07376B]"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                管理后台
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#07376B] hover:border-[#07376B] hover:bg-slate-50"
            >
              <Headset className="h-4 w-4 text-[#E3262E]" />
              <span>人工客服提问</span>
              {totalQty > 0 && (
                <span className="ml-0.5 rounded-full bg-[#E3262E] px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {totalQty}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden items-center gap-1.5 rounded-md bg-[#F6F8FA] px-2.5 py-1.5 text-xs text-slate-700 sm:flex">
                  <UserCheck className="h-3.5 w-3.5 text-[#07376B]" />
                  <span className="max-w-[140px] truncate font-semibold text-[#07376B]">
                    {user.companyName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.refresh();
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  title="退出登录"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">退出</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#07376B] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#05284e]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>登录 / 注册</span>
              </Link>
            )}
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="flex items-center justify-around border-t border-slate-100 px-2 py-2 text-xs font-semibold md:hidden">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname === item.href ? "text-[#E3262E]" : "text-[#07376B]"}
            >
              {item.label}
            </Link>
          ))}
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={pathname.startsWith("/admin") ? "text-[#E3262E]" : "text-amber-700"}
            >
              管理后台
            </Link>
          )}
        </div>
      </header>

      {/* Floating WhatsApp button */}
      <a
        href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
          "您好 Naga Pipe 人工客服，我想咨询管材/Kohler 产品问题。",
        )}`}
        target="_blank"
        rel="noreferrer"
        className="fixed right-5 bottom-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#4DC247] text-white shadow-lg transition-transform hover:scale-105"
        title="WhatsApp 联系人工客服"
      >
        <MessageCircle className="h-6 w-6" />
      </a>
    </>
  );
}
