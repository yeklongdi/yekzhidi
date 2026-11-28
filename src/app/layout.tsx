import type { Metadata } from "next";
import "./globals.css";
import { AppShellProvider } from "@/components/AppShellContext";
import { Navbar } from "@/components/Navbar";
import { QuoteCartDrawer } from "@/components/QuoteCartDrawer";

export const metadata: Metadata = {
  title: "Naga Pipe × 叶智帝 AI | 工程管材与卫浴智能选型平台",
  description:
    "Naga Pipe Trading Sdn Bhd 全品类管材管件与 Kohler 卫浴代理 AI 商品问答与报价平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="flex min-h-screen flex-col bg-white text-[#444444]">
        <AppShellProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <QuoteCartDrawer />
          <footer className="border-t border-slate-200 bg-[#F6F8FA] py-8 text-xs text-slate-600">
            <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
              <div>
                <div className="font-bold text-[#07376B]">
                  Naga Pipe Trading Sdn Bhd (635619-A)
                </div>
                <p className="mt-1">
                  马来西亚工程供水、排水管材管件及 Kohler 卫浴代理 · Kuching / Sibu / Sarawak
                </p>
              </div>
              <div className="text-slate-500">
                © {new Date().getFullYear()} Naga Pipe × 叶智帝 AI 选型系统
              </div>
            </div>
          </footer>
        </AppShellProvider>
      </body>
    </html>
  );
}
