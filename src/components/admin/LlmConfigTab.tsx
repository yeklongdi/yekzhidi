"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Loader2, PlugZap, Save, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/client-api";

const PRESETS = [
  {
    label: "OpenAI 官方",
    provider: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.openai.com/v1",
    modelName: "gpt-4o-mini",
  },
  {
    label: "DeepSeek",
    provider: "OPENAI_COMPATIBLE",
    baseUrl: "https://api.deepseek.com/v1",
    modelName: "deepseek-chat",
  },
  {
    label: "通义千问 DashScope",
    provider: "OPENAI_COMPATIBLE",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    modelName: "qwen-plus",
  },
  {
    label: "Google Gemini",
    provider: "GEMINI",
    baseUrl: "https://generativelanguage.googleapis.com",
    modelName: "gemini-2.5-flash",
  },
];

export function LlmConfigTab() {
  const [provider, setProvider] = useState<"OPENAI_COMPATIBLE" | "GEMINI">("OPENAI_COMPATIBLE");
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [apiKey, setApiKey] = useState("");
  const [apiKeyHint, setApiKeyHint] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [modelName, setModelName] = useState("gpt-4o-mini");
  const [temperature, setTemperature] = useState(0.2);
  const [systemPersona, setSystemPersona] = useState("");
  const [isEnabled, setIsEnabled] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/admin/llm-settings", { cache: "no-store" });
        if (res.ok) {
          const { setting } = await res.json();
          setProvider(setting.provider);
          setBaseUrl(setting.baseUrl);
          setHasApiKey(setting.hasApiKey);
          setApiKeyHint(setting.apiKeyHint || "");
          setModelName(setting.modelName);
          setTemperature(setting.temperature);
          setSystemPersona(setting.systemPersona || "");
          setIsEnabled(setting.isEnabled);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch("/api/admin/llm-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          baseUrl,
          apiKey: apiKey.trim() || undefined,
          modelName,
          temperature: Number(temperature),
          systemPersona,
          isEnabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ ok: false, text: data.error || "保存失败" });
      } else {
        setHasApiKey(data.setting.hasApiKey);
        setApiKeyHint(data.setting.apiKeyHint || "");
        setApiKey("");
        setStatusMsg({ ok: true, text: "API 配置已加密保存至后端数据库！" });
      }
    } catch {
      setStatusMsg({ ok: false, text: "保存请求失败" });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await apiFetch("/api/admin/llm-settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          baseUrl,
          apiKey: apiKey.trim() || undefined,
          modelName,
          temperature: Number(temperature),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setStatusMsg({
          ok: true,
          text: `连接成功！延迟 ${data.latencyMs}ms，模型回复: "${data.replyPreview}"`,
        });
      } else {
        setStatusMsg({ ok: false, text: `测试失败：${data.error || "未知错误"}` });
      }
    } catch {
      setStatusMsg({ ok: false, text: "测试请求失败" });
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <div className="py-8 text-sm text-slate-500">加载大模型配置...</div>;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-[#F6F8FA] p-4">
        <div className="mb-2 text-xs font-bold text-[#07376B]">快捷预设模板</div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setProvider(p.provider as "OPENAI_COMPATIBLE" | "GEMINI");
                setBaseUrl(p.baseUrl);
                setModelName(p.modelName);
              }}
              className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#07376B] hover:text-[#07376B]"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-medium ${
            statusMsg.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {statusMsg.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">接口协议类型</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as "OPENAI_COMPATIBLE" | "GEMINI")}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="OPENAI_COMPATIBLE">OpenAI 兼容接口 (OpenAI / DeepSeek / 通义 / 中转)</option>
              <option value="GEMINI">Google Gemini API</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">模型名称 (Model)</label>
            <input
              required
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="例如 gpt-4o-mini / deepseek-chat / gemini-2.5-flash"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">API Base URL</label>
            <input
              required
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>API Key（后端 AES-256 加密存储）</span>
              {hasApiKey && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700">
                  <KeyRound className="h-3 w-3" />
                  已保存: {apiKeyHint}
                </span>
              )}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={hasApiKey ? "留空则继续使用已保存的 Key；填写新 Key 将覆盖" : "sk-..."}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Temperature（建议 0.1~0.3 保持选型严谨）
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="2"
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#07376B]">
              <input
                type="checkbox"
                checked={isEnabled}
                onChange={(e) => setIsEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              启用该大模型回答前台客户问题
            </label>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            自定义系统人设补充（可选，留空则使用默认叶智帝专业人设）
          </label>
          <textarea
            rows={3}
            value={systemPersona}
            onChange={(e) => setSystemPersona(e.target.value)}
            placeholder="例如：你是 Naga Pipe Trading 的资深技术销售叶智帝，优先推荐现货，遇到 Kohler 卫浴一定要提醒水压与预埋阀芯..."
            className="w-full rounded-md border border-slate-300 p-3 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#07376B] bg-white px-4 py-2 text-xs font-bold text-[#07376B] hover:bg-slate-50 disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlugZap className="h-4 w-4" />}
            测试连通性
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#07376B] px-5 py-2 text-xs font-bold text-white hover:bg-[#05284e] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "保存中..." : "保存加密配置"}
          </button>
        </div>
      </form>
    </div>
  );
}
