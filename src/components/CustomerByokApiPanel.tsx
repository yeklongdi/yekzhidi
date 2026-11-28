"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  KeyRound,
  Loader2,
  PlugZap,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { ALLOW_CUSTOMER_API_INPUT, IS_STATIC_DEMO } from "@/lib/base-path";
import {
  clearCustomerByok,
  DEFAULT_BYOK_CONFIG,
  loadCustomerByok,
  parseByokConfigJson,
  saveCustomerByok,
  serializeByokConfig,
  type CustomerByokConfig,
} from "@/lib/byok";
import { testLlmConnection } from "@/lib/llm/provider";

const BYOK_PRESETS = [
  {
    label: "OpenAI",
    provider: "OPENAI_COMPATIBLE" as const,
    baseUrl: "https://api.openai.com/v1",
    modelName: "gpt-4o-mini",
  },
  {
    label: "DeepSeek",
    provider: "OPENAI_COMPATIBLE" as const,
    baseUrl: "https://api.deepseek.com/v1",
    modelName: "deepseek-chat",
  },
  {
    label: "通义千问 DashScope",
    provider: "OPENAI_COMPATIBLE" as const,
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    modelName: "qwen-plus",
  },
  {
    label: "Google Gemini",
    provider: "GEMINI" as const,
    baseUrl: "https://generativelanguage.googleapis.com",
    modelName: "gemini-2.5-flash",
  },
];

export function CustomerByokApiPanel({
  onChange,
}: {
  onChange?: (cfg: CustomerByokConfig) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cfg, setCfg] = useState<CustomerByokConfig>(DEFAULT_BYOK_CONFIG);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loaded = loadCustomerByok();
    setCfg(loaded);
    onChange?.(loaded);
  }, [onChange]);

  if (!ALLOW_CUSTOMER_API_INPUT) return null;

  const isActive = Boolean(cfg.enabled && cfg.apiKey.trim());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const next = { ...cfg, apiKey: cfg.apiKey.trim(), enabled: Boolean(cfg.apiKey.trim()) };
    setCfg(next);
    saveCustomerByok(next);
    onChange?.(next);
    setNotice({
      ok: true,
      text: "已保存到您当前浏览器本地！提问时将使用此 API（不会传到 GitHub）。",
    });
  };

  const handleClear = () => {
    clearCustomerByok();
    const reset = { ...DEFAULT_BYOK_CONFIG };
    setCfg(reset);
    onChange?.(reset);
    setNotice({ ok: true, text: "已清除本地 API Key。" });
  };

  const handleExport = () => {
    const jsonText = serializeByokConfig(cfg);
    const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "nagapipe-api-config.json";
    a.click();
    URL.revokeObjectURL(url);
    setNotice({
      ok: true,
      text: "已导出配置文件 nagapipe-api-config.json（内含当前填写的 API Key，请妥善保管勿公开分享）。",
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const raw = await file.text();
      const imported = parseByokConfigJson(raw);
      setCfg(imported);
      saveCustomerByok(imported);
      onChange?.(imported);
      setNotice({
        ok: true,
        text: `已成功导入配置（${imported.modelName}）并保存到当前浏览器！`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "导入配置文件失败",
      });
    }
  };

  const handleTest = async () => {
    if (!cfg.apiKey.trim()) {
      setNotice({ ok: false, text: "请先填入 API Key 再测试" });
      return;
    }
    setTesting(true);
    setNotice(null);
    try {
      if (IS_STATIC_DEMO) {
        const res = await testLlmConnection({
          provider: cfg.provider,
          baseUrl: cfg.baseUrl,
          apiKey: cfg.apiKey.trim(),
          modelName: cfg.modelName,
          temperature: cfg.temperature,
        });
        setNotice(
          res.ok
            ? { ok: true, text: `连接成功（${res.latencyMs}ms）：${res.replyPreview}` }
            : {
                ok: false,
                text: `连接失败：${res.error}（提示：若浏览器提示 CORS 跨域拦截，请使用支持浏览器直连的接口如 Gemini / OpenAI / OpenRouter，或部署全栈后端版）`,
              },
        );
      } else {
        const res = await fetch("/api/chat/test-byok", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: cfg.provider,
            baseUrl: cfg.baseUrl,
            apiKey: cfg.apiKey.trim(),
            modelName: cfg.modelName,
            temperature: cfg.temperature,
          }),
        });
        const data = await res.json();
        setNotice(
          data.ok
            ? { ok: true, text: `连接成功（${data.latencyMs}ms）：${data.replyPreview}` }
            : { ok: false, text: `测试失败：${data.error || "未知错误"}` },
        );
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : "测试请求失败",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setNotice(null);
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition ${
          isActive
            ? "bg-[#4DC247] text-white hover:opacity-90"
            : "bg-white/15 text-white hover:bg-white/25"
        }`}
      >
        <KeyRound className="h-3.5 w-3.5" />
        {isActive ? `已填 API (${cfg.modelName})` : "填入 API（测试入口）"}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-slate-800 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#07376B] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" />
                <h2 className="text-sm font-bold">临时测试入口 · 填入您的 AI API</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-1 hover:bg-white/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                <strong>测试阶段临时入口（正式上线后将移除）：</strong>
                <br />
                您的 API Key <strong>仅保存在您当前浏览器的本地存储中</strong>，绝不会提交到 GitHub，也不会暴露给其他访客。
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {BYOK_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setCfg((prev) => ({
                          ...prev,
                          provider: p.provider,
                          baseUrl: p.baseUrl,
                          modelName: p.modelName,
                        }))
                      }
                      className="rounded border border-slate-300 bg-[#F6F8FA] px-2.5 py-1 text-[11px] font-semibold text-[#07376B] hover:border-[#07376B]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#07376B] hover:text-[#07376B]"
                  >
                    <Upload className="h-3 w-3" />
                    导入配置
                  </button>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex items-center gap-1 rounded border border-[#07376B] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#07376B] hover:bg-slate-50"
                  >
                    <Download className="h-3 w-3" />
                    导出配置
                  </button>
                </div>
              </div>

              {notice && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                    notice.ok
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {notice.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{notice.text}</span>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      接口类型
                    </label>
                    <select
                      value={cfg.provider}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          provider: e.target.value as "OPENAI_COMPATIBLE" | "GEMINI",
                        })
                      }
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    >
                      <option value="OPENAI_COMPATIBLE">OpenAI 兼容接口</option>
                      <option value="GEMINI">Google Gemini</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      模型名称
                    </label>
                    <input
                      required
                      value={cfg.modelName}
                      onChange={(e) => setCfg({ ...cfg, modelName: e.target.value })}
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Base URL
                  </label>
                  <input
                    required
                    value={cfg.baseUrl}
                    onChange={(e) => setCfg({ ...cfg, baseUrl: e.target.value })}
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    您的 API Key
                  </label>
                  <input
                    type="password"
                    required
                    value={cfg.apiKey}
                    onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })}
                    placeholder="sk-... 或 AIza..."
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={testing}
                      onClick={handleTest}
                      className="inline-flex items-center gap-1 rounded border border-[#07376B] px-3 py-1.5 text-xs font-bold text-[#07376B] hover:bg-slate-50 disabled:opacity-50"
                    >
                      {testing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <PlugZap className="h-3.5 w-3.5" />
                      )}
                      测试连通性
                    </button>
                    {cfg.apiKey && (
                      <button
                        type="button"
                        onClick={handleClear}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-[#E3262E]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        清除
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="rounded-md bg-[#07376B] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#05284e]"
                  >
                    保存并启用
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
