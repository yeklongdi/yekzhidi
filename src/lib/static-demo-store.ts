"use client";

import { withBasePath } from "@/lib/base-path";
import { maskSecret } from "@/lib/crypto-browser";
import { callLlm, testLlmConnection, type ChatTurn, type LlmConfigInput } from "@/lib/llm/provider";
import {
  DEFAULT_SYSTEM_PERSONA,
  detectMissingInfoFallback,
  matchProductsForDocument,
  parseHumanEscalationFromReply,
  parseProductIdsFromReply,
  scoreProducts,
  scoreRules,
  type MatchableProduct,
  type MatchableRule,
} from "@/lib/ai/matching";
import { canViewPrice, sanitizeProductForViewer } from "@/lib/pricing/policy";
import {
  PRODUCT_IMPORT_CSV_TEMPLATE,
  parseUploadedProductSpreadsheet,
} from "@/lib/import/excel-import";

interface DemoUser {
  id: string;
  email: string;
  password: string;
  role: "CUSTOMER" | "ADMIN";
  status: "ACTIVE" | "PENDING" | "DISABLED";
  companyName: string;
  contactName: string;
  phone: string;
  priceTier: "STANDARD" | "CONTRACTOR" | "VIP";
  habitTags: string;
  preferredBrands: string;
  habitNotes: string;
  createdAt: string;
}

interface DemoLlmSetting {
  provider: "OPENAI_COMPATIBLE" | "GEMINI";
  baseUrl: string;
  apiKey: string;
  apiKeyHint: string;
  modelName: string;
  temperature: number;
  systemPersona: string;
  isEnabled: boolean;
  updatedAt: string;
}

interface DemoSiteSetting {
  companyName: string;
  whatsappNumber: string;
  priceVisibility: "HIDDEN_QUOTE_ONLY" | "LOGGED_IN_ONLY" | "PUBLIC_REFERENCE";
  allowSelfRegister: boolean;
  requireApproval: boolean;
}

interface DemoMessage {
  id: string;
  sessionId: string;
  role: "USER" | "ASSISTANT";
  content: string;
  matchedProductIds: string;
  usedRuleIds: string;
  needsHumanSupport?: boolean;
  humanTopic?: string | null;
  feedbackStatus: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
  feedbackNote?: string | null;
  feedbackAt?: string | null;
  createdAt: string;
}

interface DemoSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

interface DemoInquiry {
  id: string;
  inquiryCode: string;
  type: "QUOTE" | "QUESTION";
  questionTopic: string;
  userId: string | null;
  companyName: string;
  contactName: string;
  phone: string;
  notes: string;
  status: "NEW" | "QUOTED" | "CLOSED";
  adminNotes: string;
  createdAt: string;
  items: Array<{
    id: string;
    productId?: string | null;
    sku: string;
    name: string;
    sizeSpec: string;
    quantity: number;
    unitPrice: number | null;
  }>;
}

interface DemoState {
  currentUserId: string | null;
  users: DemoUser[];
  rules: MatchableRule[];
  llmSetting: DemoLlmSetting;
  siteSetting: DemoSiteSetting;
  sessions: DemoSession[];
  messages: DemoMessage[];
  inquiries: DemoInquiry[];
  customProducts: Array<MatchableProduct & { isActive: boolean }>;
  deletedProductIds: string[];
}

const STATE_KEY = "nagapipe_static_demo_state_v1";
let catalogCache: Array<MatchableProduct & { isActive: boolean }> | null = null;

function createSeedState(): DemoState {
  const now = new Date().toISOString();
  return {
    currentUserId: null,
    users: [
      {
        id: "demo-admin-1",
        email: "admin@nagapipe.com",
        password: "Admin@123456",
        role: "ADMIN",
        status: "ACTIVE",
        companyName: "Naga Pipe Trading Sdn Bhd",
        contactName: "系统管理员",
        phone: "60120000000",
        priceTier: "VIP",
        habitTags: "内部管理员",
        preferredBrands: "GEORG FISCHER (+GF+), Kohler, WEIDASAR, Buteline",
        habitNotes: "管理后台演示管理员账号",
        createdAt: now,
      },
      {
        id: "demo-customer-1",
        email: "contractor@demo.my",
        password: "Demo@123456",
        role: "CUSTOMER",
        status: "ACTIVE",
        companyName: "Sarawak MEP Builders Sdn Bhd",
        contactName: "Mr. Tan (工程采购)",
        phone: "60168889900",
        priceTier: "CONTRACTOR",
        habitTags: "常用+GF+ PP-R,偏好PN20热水管,关注整箱包装",
        preferredBrands: "GEORG FISCHER (+GF+), Kohler",
        habitNotes: "古晋本地公寓项目承包商，下单前优先推荐现货且需确认包装数量。",
        createdAt: now,
      },
    ],
    rules: [
      {
        id: "rule-starter-grounding",
        title: "严格基于真实目录作答，禁止编造型号与价格",
        category: "GENERAL",
        triggerKeywords: "价格,型号,SKU,报价,RM",
        ruleContent:
          "绝对不要编造商品目录中不存在的 SKU、尺寸或 RM 价格。当系统未开放价格时，请引导客户点击「+ 询问人工客服」提交提问或联系销售确认。",
        priority: 100,
        sourceType: "ADMIN_FORM",
        isActive: true,
      },
      {
        id: "rule-starter-kohler-accessories",
        title: "Kohler 暗装卫浴提醒核对预埋件与配套管件",
        category: "ACCESSORY",
        triggerKeywords: "kohler,科勒,马桶,花洒,龙头,暗装,挂墙",
        ruleContent:
          "遇到客户咨询 Kohler 挂墙马桶或暗装花洒/龙头时，必须提醒确认是否已包含隐蔽水箱或预埋阀芯（Valve），并建议顺手配套 Naga Pipe 给排水管件（PP-R / uPVC / 铜管件）。",
        priority: 90,
        sourceType: "ADMIN_FORM",
        isActive: true,
      },
      {
        id: "rule-starter-packing",
        title: "管件报价提醒标准包装与交期确认",
        category: "GENERAL",
        triggerKeywords: "packing,包装,箱,袋,pvc,ppr,elbow,tee,socket",
        ruleContent:
          "推荐 PVC、PP-R、Hansen、Easy-PRESS 等管件时，若商品带有包装规格（Packing），主动告知客户整包/整箱数量，并说明大批量工程单可联系销售核实最新库存与交期。",
        priority: 80,
        sourceType: "ADMIN_FORM",
        isActive: true,
      },
    ],
    llmSetting: {
      provider: "OPENAI_COMPATIBLE",
      baseUrl: "https://api.openai.com/v1",
      apiKey: "",
      apiKeyHint: "",
      modelName: "gpt-4o-mini",
      temperature: 0.2,
      systemPersona: "",
      isEnabled: false,
      updatedAt: now,
    },
    siteSetting: {
      companyName: "Naga Pipe Trading Sdn Bhd",
      whatsappNumber: "60120000000",
      priceVisibility: "HIDDEN_QUOTE_ONLY",
      allowSelfRegister: true,
      requireApproval: false,
    },
    sessions: [],
    messages: [],
    inquiries: [],
    customProducts: [],
    deletedProductIds: [],
  };
}

function loadState(): DemoState {
  if (typeof window === "undefined") return createSeedState();
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) {
      const seed = createSeedState();
      localStorage.setItem(STATE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as DemoState;
  } catch {
    return createSeedState();
  }
}

function saveState(state: DemoState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

async function getCatalog(state: DemoState): Promise<Array<MatchableProduct & { isActive: boolean }>> {
  if (!catalogCache) {
    try {
      const res = await fetch(withBasePath("/data/static-catalog.json"));
      if (res.ok) {
        catalogCache = (await res.json()) as Array<MatchableProduct & { isActive: boolean }>;
      } else {
        catalogCache = [];
      }
    } catch {
      catalogCache = [];
    }
  }
  const deleted = new Set(state.deletedProductIds);
  const bySku = new Map<string, MatchableProduct & { isActive: boolean }>();
  for (const item of catalogCache) {
    if (!deleted.has(item.id)) bySku.set(item.sku, item);
  }
  for (const custom of state.customProducts) {
    if (!deleted.has(custom.id)) bySku.set(custom.sku, custom);
  }
  return Array.from(bySku.values());
}

function jsonResp(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function stripPassword(u: DemoUser) {
  const { password: _pwd, ...safe } = u;
  void _pwd;
  return safe;
}

function getActiveUser(state: DemoState): DemoUser | null {
  if (!state.currentUserId) return null;
  const u = state.users.find((x) => x.id === state.currentUserId);
  if (!u || u.status !== "ACTIVE") return null;
  return u;
}

export async function handleStaticDemoRequest(
  rawUrl: string,
  init?: RequestInit,
): Promise<Response> {
  const url = new URL(rawUrl, "http://localhost");
  const path = url.pathname;
  const method = (init?.method || "GET").toUpperCase();
  const state = loadState();

  const parseJsonBody = async () => {
    if (!init?.body || typeof init.body !== "string") return {};
    try {
      return JSON.parse(init.body);
    } catch {
      return {};
    }
  };

  // Auth routes
  if (path === "/api/auth/me" && method === "GET") {
    const user = getActiveUser(state);
    return jsonResp({
      user: user ? stripPassword(user) : null,
      siteConfig: {
        companyName: state.siteSetting.companyName,
        whatsappNumber: state.siteSetting.whatsappNumber,
        priceVisibility: state.siteSetting.priceVisibility,
        allowSelfRegister: state.siteSetting.allowSelfRegister,
        canSeePrice: canViewPrice(state.siteSetting.priceVisibility, user),
      },
    });
  }

  if (path === "/api/auth/login" && method === "POST") {
    const body = await parseJsonBody();
    const email = String(body.email || "").trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === email);
    if (!user || user.password !== body.password) {
      return jsonResp({ error: "邮箱或密码错误" }, 401);
    }
    if (user.status === "PENDING") {
      return jsonResp({ error: "您的账号正在等待管理员审核开通" }, 403);
    }
    if (user.status !== "ACTIVE") {
      return jsonResp({ error: "该账号已被停用" }, 403);
    }
    state.currentUserId = user.id;
    saveState(state);
    return jsonResp({ user: stripPassword(user) });
  }

  if (path === "/api/auth/register" && method === "POST") {
    if (!state.siteSetting.allowSelfRegister) {
      return jsonResp({ error: "当前暂未开放自助注册" }, 403);
    }
    const body = await parseJsonBody();
    const email = String(body.email || "").trim().toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return jsonResp({ error: "该邮箱已注册，请直接登录" }, 409);
    }
    const status = state.siteSetting.requireApproval ? "PENDING" : "ACTIVE";
    const newUser: DemoUser = {
      id: `demo-user-${Date.now()}`,
      email,
      password: String(body.password || ""),
      role: "CUSTOMER",
      status,
      companyName: String(body.companyName || "").trim(),
      contactName: String(body.contactName || "").trim(),
      phone: String(body.phone || "").trim(),
      priceTier: "STANDARD",
      habitTags: "",
      preferredBrands: "",
      habitNotes: "",
      createdAt: new Date().toISOString(),
    };
    state.users.unshift(newUser);
    if (status === "ACTIVE") {
      state.currentUserId = newUser.id;
    }
    saveState(state);
    return jsonResp(
      { user: stripPassword(newUser), requiresApproval: status === "PENDING" },
      201,
    );
  }

  if (path === "/api/auth/logout" && method === "POST") {
    state.currentUserId = null;
    saveState(state);
    return jsonResp({ ok: true });
  }

  // Products routes
  if (path === "/api/products/summary" && method === "GET") {
    const all = (await getCatalog(state)).filter((p) => p.isActive);
    const catMap = new Map<string, number>();
    for (const p of all) {
      catMap.set(p.category, (catMap.get(p.category) || 0) + 1);
    }
    const categories = Array.from(catMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
    return jsonResp({
      totalProducts: all.length,
      totalRules: state.rules.filter((r) => r.isActive).length,
      categories,
    });
  }

  if (path === "/api/products" && method === "GET") {
    const user = getActiveUser(state);
    const all = (await getCatalog(state)).filter((p) => p.isActive);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const category = (url.searchParams.get("category") || "").trim();
    const brand = (url.searchParams.get("brand") || "").trim();
    const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
    const pageSize = Math.min(60, Math.max(1, Number(url.searchParams.get("pageSize") || 24) || 24));

    const catMap = new Map<string, number>();
    const brandMap = new Map<string, number>();
    for (const p of all) {
      catMap.set(p.category, (catMap.get(p.category) || 0) + 1);
      brandMap.set(p.brand, (brandMap.get(p.brand) || 0) + 1);
    }

    const filtered = all.filter((p) => {
      if (category && p.category !== category) return false;
      if (brand && p.brand !== brand) return false;
      if (q) {
        const blob =
          `${p.sku} ${p.name} ${p.subCategory} ${p.sizeSpec} ${p.brand} ${p.standard} ${p.material} ${p.finish}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });

    const allowPrice = canViewPrice(state.siteSetting.priceVisibility, user);
    const paged = filtered
      .slice((page - 1) * pageSize, page * pageSize)
      .map((p) => sanitizeProductForViewer(p, allowPrice));

    return jsonResp({
      items: paged,
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      priceVisibility: state.siteSetting.priceVisibility,
      canSeePrice: allowPrice,
      facets: {
        categories: Array.from(catMap.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => a.name.localeCompare(b.name)),
        brands: Array.from(brandMap.entries())
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      },
    });
  }

  // Require login for chat
  const activeUser = getActiveUser(state);

  if (path === "/api/chat/sessions" && method === "GET") {
    if (!activeUser) return jsonResp({ error: "请先登录" }, 401);
    const sessions = state.sessions
      .filter((s) => s.userId === activeUser.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return jsonResp({ sessions });
  }

  if (path === "/api/chat/sessions" && method === "POST") {
    if (!activeUser) return jsonResp({ error: "请先登录" }, 401);
    const body = await parseJsonBody();
    const now = new Date().toISOString();
    const session: DemoSession = {
      id: `sess-${Date.now()}`,
      userId: activeUser.id,
      title: String(body.title || "新咨询对话").slice(0, 60),
      createdAt: now,
      updatedAt: now,
    };
    state.sessions.unshift(session);
    saveState(state);
    return jsonResp({ session }, 201);
  }

  const sessMatch = path.match(/^\/api\/chat\/sessions\/([^/]+)$/);
  if (sessMatch) {
    if (!activeUser) return jsonResp({ error: "请先登录" }, 401);
    const sid = sessMatch[1];
    const sess = state.sessions.find((s) => s.id === sid);
    if (!sess || (sess.userId !== activeUser.id && activeUser.role !== "ADMIN")) {
      return jsonResp({ error: "会话不存在" }, 404);
    }
    if (method === "DELETE") {
      state.sessions = state.sessions.filter((s) => s.id !== sid);
      state.messages = state.messages.filter((m) => m.sessionId !== sid);
      saveState(state);
      return jsonResp({ ok: true });
    }
    const allProducts = await getCatalog(state);
    const allowPrice = canViewPrice(state.siteSetting.priceVisibility, activeUser);
    const pMap = new Map(allProducts.map((p) => [p.id, sanitizeProductForViewer(p, allowPrice)]));
    const msgs = state.messages
      .filter((m) => m.sessionId === sid)
      .map((m) => {
        const pids = JSON.parse(m.matchedProductIds || "[]") as string[];
        return {
          ...m,
          matchedProducts: pids.map((id) => pMap.get(id)).filter(Boolean),
        };
      });
    return jsonResp({ session: sess, messages: msgs });
  }

  if (path === "/api/chat/message" && method === "POST") {
    if (!activeUser) return jsonResp({ error: "请先登录后再问 AI" }, 401);
    const body = await parseJsonBody();
    const rawAttachments = Array.isArray(body.attachments)
      ? (body.attachments as Array<{
          name: string;
          kind: string;
          extractedText: string;
          summary?: string;
          imageDataUrl?: string;
        }>)
      : [];
    const hasAttachments = rawAttachments.length > 0;
    const userText =
      String(body.message || "").trim() ||
      (hasAttachments
        ? "请帮我解析上传的文件，集中整理并匹配所有商品型号；如有目录未收录的请提示我向人工客服提问。"
        : "");
    if (!userText && !hasAttachments) return jsonResp({ error: "请输入问题或上传文件" }, 400);

    const now = new Date().toISOString();
    let sid = body.sessionId as string | undefined;
    let sess = sid ? state.sessions.find((s) => s.id === sid && s.userId === activeUser.id) : undefined;
    if (!sess) {
      sid = `sess-${Date.now()}`;
      sess = {
        id: sid,
        userId: activeUser.id,
        title: (hasAttachments ? `[文件] ${rawAttachments[0].name}` : userText).slice(0, 36),
        createdAt: now,
        updatedAt: now,
      };
      state.sessions.unshift(sess);
    } else {
      sess.updatedAt = now;
    }

    const historyMsgs = state.messages.filter((m) => m.sessionId === sess!.id).slice(-6);
    const historyText = historyMsgs
      .filter((m) => m.role === "USER")
      .slice(-2)
      .map((m) => m.content)
      .join(" ");

    const attachmentDisplayLines = rawAttachments.map(
      (a) => `📎 ${a.name}${a.summary ? ` (${a.summary})` : ""}`,
    );
    const storedUserContent =
      attachmentDisplayLines.length > 0
        ? `${userText}\n\n${attachmentDisplayLines.join("\n")}`
        : userText;

    state.messages.push({
      id: `msg-u-${Date.now()}`,
      sessionId: sess.id,
      role: "USER",
      content: storedUserContent,
      matchedProductIds: "[]",
      usedRuleIds: "[]",
      feedbackStatus: "NONE",
      createdAt: now,
    });

    const attachmentTexts = rawAttachments
      .map((a) => a.extractedText)
      .filter((t) => t && t.trim().length > 0);
    const catalog = (await getCatalog(state)).filter((p) => p.isActive);
    const matchedRaw = hasAttachments
      ? matchProductsForDocument(catalog, userText, attachmentTexts, historyText, 30)
      : scoreProducts(catalog, userText, historyText, 15);
    const activeRules = scoreRules(
      state.rules.filter((r) => r.isActive),
      `${userText} ${attachmentTexts.join(" ").slice(0, 600)}`,
      12,
    );
    const allowPrice = canViewPrice(state.siteSetting.priceVisibility, activeUser);
    const sanitizedCandidates = matchedRaw.map((p) => sanitizeProductForViewer(p, allowPrice));

    const customLlm = body.customLlm as LlmConfigInput | undefined;
    const hasCustom = Boolean(customLlm && customLlm.apiKey?.trim());
    const hasAdminStatic = Boolean(state.llmSetting.isEnabled && state.llmSetting.apiKey?.trim());

    let assistantText = "";
    let finalIds: string[] = [];
    let needsHumanSupport = false;
    let humanTopic = "";
    let llmUsed = false;
    let llmError: string | null = null;

    if (hasCustom || hasAdminStatic) {
      const cfg: LlmConfigInput = hasCustom
        ? customLlm!
        : {
            provider: state.llmSetting.provider,
            baseUrl: state.llmSetting.baseUrl,
            apiKey: state.llmSetting.apiKey,
            modelName: state.llmSetting.modelName,
            temperature: state.llmSetting.temperature,
          };

      try {
        const customerBlock = [
          `公司名称: ${activeUser.companyName}`,
          `联系人: ${activeUser.contactName}`,
          `价格等级: ${activeUser.priceTier}`,
          `常用习惯标签: ${activeUser.habitTags || "暂无"}`,
          `偏好品牌: ${activeUser.preferredBrands || "暂无"}`,
          `业务员备注习惯: ${activeUser.habitNotes || "暂无"}`,
        ].join("\n");

        const rulesBlock = activeRules
          .map((r, i) => `${i + 1}. [${r.category}] ${r.title}: ${r.ruleContent}`)
          .join("\n");

        const productsBlock = sanitizedCandidates
          .map((p) =>
            [
              `- ID: ${p.id}`,
              `  SKU: ${p.sku}`,
              `  品名: ${p.name}`,
              `  分类: ${p.category}${p.subCategory ? ` / ${p.subCategory}` : ""}`,
              `  品牌: ${p.brand}`,
              `  规格: ${p.sizeSpec || "-"} | 包装: ${p.packing || "-"}`,
              p.finish ? `  Finish: ${p.finish}` : null,
              p.requiredAccessories ? `  必配附件: ${p.requiredAccessories}` : null,
              `  价格: ${p.priceVisible && p.unitPriceRm !== null ? `RM ${p.unitPriceRm.toFixed(2)}` : "价格暂未开放（可引导客户点击「+ 询问人工客服」）"}`,
            ]
              .filter(Boolean)
              .join("\n"),
          )
          .join("\n\n");

        const boqInstruction = hasAttachments
          ? [
              "",
              "【附件清单提取要求】",
              "客户上传了文件/清单，请系统性地逐行梳理客户文件中的所有商品型号/规格，重点输出：",
              "1.「已匹配型号汇总」（原文件型号/需求 -> 对应的真实 SKU、品名、规格、包装及建议数量）；",
              "2.「未匹配或需人工核对项」（如有未在目录查到的型号请明确列出）；",
              "3. 最后一行 [[PRODUCT_IDS: ...]] 请尽量把本次匹配到的全部相关商品 ID 列出（最多 24 个），方便客户一键关联到客服提问。",
            ].join("\n")
          : "";

        const systemPrompt = [
          state.llmSetting.systemPersona?.trim() || DEFAULT_SYSTEM_PERSONA,
          "",
          "【当前登录客户档案与习惯】",
          customerBlock,
          "",
          "【公司正式业务规则与老销售经验】",
          rulesBlock,
          "",
          "【检索到的真实商品目录】",
          productsBlock,
          boqInstruction,
          "",
          "【输出格式要求】",
          `1. 请在回复末尾附上：[[PRODUCT_IDS: id1, id2]]（仅写以上匹配到的商品 ID，最多 ${hasAttachments ? 24 : 6} 个）。`,
          "2. 当客户询问的内容、型号、价格、证书或规格在上方【真实商品目录】中查不到或不完整时，请在回复末尾再附上一行：[[ASK_HUMAN: 简短概括需要人工客服确认的问题或缺失型号]]，系统会自动为客户弹出「+ 询问人工客服」入口。",
        ].join("\n");

        const attachmentPromptBlock = hasAttachments
          ? "\n\n【客户本次上传的附件内容】\n" +
            rawAttachments
              .map(
                (a, idx) =>
                  `--- 附件 ${idx + 1}: ${a.name} (${a.summary || a.kind}) ---\n${a.extractedText}`,
              )
              .join("\n\n")
          : "";

        const imageDataUrls = rawAttachments
          .map((a) => a.imageDataUrl)
          .filter((u): u is string => Boolean(u));

        const turns: ChatTurn[] = [
          { role: "system", content: systemPrompt },
          ...historyMsgs.map((m) => ({
            role: (m.role === "ASSISTANT" ? "assistant" : "user") as "assistant" | "user",
            content: m.content,
          })),
          {
            role: "user",
            content: `${userText}${attachmentPromptBlock}`,
            imageDataUrls: imageDataUrls.length > 0 ? imageDataUrls : undefined,
          },
        ];

        const llmRes = await callLlm(cfg, turns);
        const parsedIds = parseProductIdsFromReply(llmRes.content);
        const parsedHuman = parseHumanEscalationFromReply(parsedIds.cleanText);
        assistantText = parsedHuman.cleanText;
        const validSet = new Set(sanitizedCandidates.map((p) => p.id));
        finalIds = parsedIds.productIds.filter((id) => validSet.has(id));
        if (finalIds.length === 0 && !parsedHuman.needsHumanSupport)
          finalIds = sanitizedCandidates.slice(0, hasAttachments ? 20 : 4).map((p) => p.id);
        needsHumanSupport =
          parsedHuman.needsHumanSupport ||
          detectMissingInfoFallback(assistantText, finalIds.length);
        humanTopic =
          parsedHuman.humanTopic || (needsHumanSupport ? userText.slice(0, 120) : "");
        llmUsed = true;
      } catch (err) {
        llmError = err instanceof Error ? err.message : "浏览器直连大模型失败";
      }
    }

    if (!llmUsed) {
      const top = sanitizedCandidates.slice(0, hasAttachments ? 20 : 5);
      finalIds = top.map((p) => p.id);
      const prefix = llmError
        ? `当前浏览器直连 API 调用失败（${llmError}），可能是该接口未开启浏览器跨域 CORS。已为您展示本地真实商品库检索结果：`
        : hasAttachments
          ? `已从您上传的文件中检索并集中匹配到以下 ${top.length} 个真实商品型号（配置大模型 API 后可自动汇总对照表；您也可一键关联到客服提问）：`
          : "当前尚未配置可用的 API Key（可点击右上角「填入 API（测试入口）」输入您自己的 Key 测试真实 AI 对话）。以下先展示真实商品库检索到的候选型号：";
      const lines = top.map(
        (p, idx) =>
          `${idx + 1}. **${p.name}**（SKU: \`${p.sku}\` | 品牌: ${p.brand} | 规格: ${p.sizeSpec || "-"} | 包装: ${p.packing || "-"}）`,
      );
      assistantText = `${prefix}\n\n${lines.join("\n")}`;
      needsHumanSupport = detectMissingInfoFallback(assistantText, finalIds.length);
      if (needsHumanSupport) humanTopic = userText.slice(0, 120);
    }

    const assistantMsg: DemoMessage = {
      id: `msg-a-${Date.now() + 1}`,
      sessionId: sess.id,
      role: "ASSISTANT",
      content: assistantText,
      matchedProductIds: JSON.stringify(finalIds),
      usedRuleIds: JSON.stringify(activeRules.map((r) => r.id)),
      needsHumanSupport,
      humanTopic: humanTopic || null,
      feedbackStatus: "NONE",
      createdAt: new Date().toISOString(),
    };
    state.messages.push(assistantMsg);
    saveState(state);

    const pMap = new Map(sanitizedCandidates.map((p) => [p.id, p]));
    return jsonResp({
      sessionId: sess.id,
      message: assistantMsg,
      matchedProducts: finalIds.map((id) => pMap.get(id)).filter(Boolean),
      llmUsed,
      llmError,
    });
  }

  if (path === "/api/chat/feedback" && method === "POST") {
    if (!activeUser) return jsonResp({ error: "请先登录" }, 401);
    const body = await parseJsonBody();
    const msg = state.messages.find((m) => m.id === body.messageId && m.role === "ASSISTANT");
    if (!msg) return jsonResp({ error: "未找到对应回复" }, 404);
    msg.feedbackStatus = "PENDING";
    msg.feedbackNote = String(body.feedbackNote || "").trim();
    msg.feedbackAt = new Date().toISOString();
    saveState(state);
    return jsonResp({ message: msg });
  }

  if (path === "/api/inquiries" && method === "POST") {
    const body = await parseJsonBody();
    const inqType: "QUOTE" | "QUESTION" =
      body.type === "QUOTE" ? "QUOTE" : "QUESTION";
    const items = Array.isArray(body.items) ? body.items : [];
    const topic = String(body.questionTopic || "").trim();
    const notes = String(body.notes || "").trim();
    if (inqType === "QUESTION" && !topic && !notes && items.length === 0) {
      return jsonResp({ error: "请填写要向人工客服提问的问题内容或关联商品" }, 400);
    }
    const prefix = inqType === "QUESTION" ? "ASK" : "INQ";
    const code = `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const inq: DemoInquiry = {
      id: `inq-${Date.now()}`,
      inquiryCode: code,
      type: inqType,
      questionTopic: topic,
      userId: activeUser?.id || null,
      companyName: String(body.companyName || ""),
      contactName: String(body.contactName || ""),
      phone: String(body.phone || ""),
      notes,
      status: "NEW",
      adminNotes: "",
      createdAt: new Date().toISOString(),
      items: items.map((it: { productId?: string; sku: string; name: string; sizeSpec?: string; quantity: number }, idx: number) => ({
        id: `inqi-${Date.now()}-${idx}`,
        productId: it.productId || null,
        sku: it.sku,
        name: it.name,
        sizeSpec: it.sizeSpec || "",
        quantity: Number(it.quantity) || 1,
        unitPrice: null,
      })),
    };
    state.inquiries.unshift(inq);
    saveState(state);
    return jsonResp({ inquiry: inq }, 201);
  }

  // Admin routes
  if (path.startsWith("/api/admin/")) {
    if (!activeUser) return jsonResp({ error: "请先登录" }, 401);
    if (activeUser.role !== "ADMIN") return jsonResp({ error: "仅管理员可操作" }, 403);

    if (path === "/api/admin/llm-settings") {
      if (method === "GET") {
        return jsonResp({
          setting: {
            provider: state.llmSetting.provider,
            baseUrl: state.llmSetting.baseUrl,
            hasApiKey: Boolean(state.llmSetting.apiKey),
            apiKeyHint: state.llmSetting.apiKeyHint,
            modelName: state.llmSetting.modelName,
            temperature: state.llmSetting.temperature,
            systemPersona: state.llmSetting.systemPersona,
            isEnabled: state.llmSetting.isEnabled,
            updatedAt: state.llmSetting.updatedAt,
          },
        });
      }
      if (method === "PUT") {
        const body = await parseJsonBody();
        const rawKey = String(body.apiKey || "").trim();
        state.llmSetting = {
          provider: body.provider || "OPENAI_COMPATIBLE",
          baseUrl: body.baseUrl || "https://api.openai.com/v1",
          apiKey: rawKey || state.llmSetting.apiKey,
          apiKeyHint: rawKey ? maskSecret(rawKey) : state.llmSetting.apiKeyHint,
          modelName: body.modelName || "gpt-4o-mini",
          temperature: Number(body.temperature ?? 0.2),
          systemPersona: String(body.systemPersona || ""),
          isEnabled: Boolean(body.isEnabled),
          updatedAt: new Date().toISOString(),
        };
        saveState(state);
        return jsonResp({
          setting: {
            ...state.llmSetting,
            apiKey: undefined,
            hasApiKey: Boolean(state.llmSetting.apiKey),
          },
        });
      }
    }

    if (path === "/api/admin/llm-settings/test" && method === "POST") {
      const body = await parseJsonBody();
      const key = String(body.apiKey || "").trim() || state.llmSetting.apiKey;
      if (!key) return jsonResp({ ok: false, error: "请先填入 API Key" }, 400);
      const res = await testLlmConnection({
        provider: body.provider || state.llmSetting.provider,
        baseUrl: body.baseUrl || state.llmSetting.baseUrl,
        apiKey: key,
        modelName: body.modelName || state.llmSetting.modelName,
        temperature: Number(body.temperature ?? state.llmSetting.temperature),
      });
      return jsonResp(res);
    }

    if (path === "/api/admin/site-settings") {
      if (method === "GET") return jsonResp({ setting: state.siteSetting });
      if (method === "PUT") {
        const body = await parseJsonBody();
        state.siteSetting = { ...state.siteSetting, ...body };
        saveState(state);
        return jsonResp({ setting: state.siteSetting });
      }
    }

    if (path === "/api/admin/rules" && method === "GET") {
      return jsonResp({ rules: state.rules });
    }
    if (path === "/api/admin/rules" && method === "POST") {
      const body = await parseJsonBody();
      const rule: MatchableRule = {
        id: `rule-${Date.now()}`,
        title: String(body.title || ""),
        category: String(body.category || "GENERAL"),
        triggerKeywords: String(body.triggerKeywords || ""),
        ruleContent: String(body.ruleContent || ""),
        priority: Number(body.priority || 20),
        sourceType: String(body.sourceType || "ADMIN_FORM"),
        isActive: true,
      };
      state.rules.unshift(rule);
      saveState(state);
      return jsonResp({ rule }, 201);
    }
    if (path === "/api/admin/rules/teach" && method === "POST") {
      const body = await parseJsonBody();
      const instr = String(body.instruction || "").trim();
      const autoKeywords = Array.from(
        new Set([
          ...(instr.match(/[A-Za-z0-9+_-]{2,}/g) ?? []),
          ...(instr.match(/[\u4e00-\u9fff]{2,6}/g) ?? []).slice(0, 6),
        ]),
      ).join(", ");
      return jsonResp({
        draft: {
          title: instr.slice(0, 28) + (instr.length > 28 ? "..." : ""),
          category: "GENERAL",
          triggerKeywords: autoKeywords,
          ruleContent: instr,
          priority: 25,
          usedLlm: false,
        },
        saved: false,
      });
    }
    const ruleMatch = path.match(/^\/api\/admin\/rules\/([^/]+)$/);
    if (ruleMatch) {
      const rid = ruleMatch[1];
      if (method === "PATCH") {
        const body = await parseJsonBody();
        state.rules = state.rules.map((r) => (r.id === rid ? { ...r, ...body } : r));
        saveState(state);
        return jsonResp({ rule: state.rules.find((r) => r.id === rid) });
      }
      if (method === "DELETE") {
        state.rules = state.rules.filter((r) => r.id !== rid);
        saveState(state);
        return jsonResp({ ok: true });
      }
    }

    if (path === "/api/admin/feedback" && method === "GET") {
      const filter = url.searchParams.get("filter") || "ALL";
      const msgs = state.messages
        .filter((m) => m.role === "ASSISTANT" && (filter !== "PENDING" || m.feedbackStatus === "PENDING"))
        .reverse();
      const items = msgs.map((m) => {
        const sess = state.sessions.find((s) => s.id === m.sessionId);
        const cust = state.users.find((u) => u.id === sess?.userId);
        const sessMsgs = state.messages.filter((x) => x.sessionId === m.sessionId);
        const idx = sessMsgs.findIndex((x) => x.id === m.id);
        const prevUser = sessMsgs
          .slice(0, Math.max(0, idx))
          .reverse()
          .find((x) => x.role === "USER");
        return {
          id: m.id,
          sessionId: m.sessionId,
          sessionTitle: sess?.title || "咨询对话",
          customer: {
            companyName: cust?.companyName || "客户",
            contactName: cust?.contactName || "-",
            email: cust?.email || "-",
          },
          userQuestion: prevUser?.content || "",
          assistantReply: m.content,
          feedbackStatus: m.feedbackStatus,
          feedbackNote: m.feedbackNote,
          createdAt: m.createdAt,
        };
      });
      return jsonResp({ items });
    }

    const fbResolveMatch = path.match(/^\/api\/admin\/feedback\/([^/]+)\/resolve$/);
    if (fbResolveMatch && method === "POST") {
      const mid = fbResolveMatch[1];
      const body = await parseJsonBody();
      const msg = state.messages.find((m) => m.id === mid);
      if (!msg) return jsonResp({ error: "未找到记录" }, 404);
      if (body.action === "REJECT") {
        msg.feedbackStatus = "REJECTED";
        saveState(state);
        return jsonResp({ message: msg, rule: null });
      }
      msg.feedbackStatus = "APPROVED";
      const rule: MatchableRule = {
        id: `rule-${Date.now()}`,
        title: String(body.title || "客户反馈规则"),
        category: String(body.category || "GENERAL"),
        triggerKeywords: String(body.triggerKeywords || ""),
        ruleContent: String(body.ruleContent || msg.feedbackNote || ""),
        priority: Number(body.priority || 30),
        sourceType: "FEEDBACK_APPROVED",
        isActive: true,
      };
      state.rules.unshift(rule);
      saveState(state);
      return jsonResp({ message: msg, rule }, 201);
    }

    if (path === "/api/admin/products/import") {
      if (method === "GET") {
        return new Response("\uFEFF" + PRODUCT_IMPORT_CSV_TEMPLATE, {
          status: 200,
          headers: { "Content-Type": "text/csv; charset=utf-8" },
        });
      }
      if (method === "POST" && init?.body instanceof FormData) {
        const file = init.body.get("file");
        if (file instanceof File) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const { rows, skipped } = parseUploadedProductSpreadsheet(bytes, file.name);
          for (const r of rows) {
            state.customProducts.unshift({
              id: `custom-${r.sku}`,
              ...r,
              isActive: true,
            });
          }
          saveState(state);
          return jsonResp({ importedCount: rows.length, skippedCount: skipped });
        }
      }
    }

    if (path === "/api/admin/products" && method === "GET") {
      const all = await getCatalog(state);
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
      const filtered = q
        ? all.filter((p) =>
            `${p.sku} ${p.name} ${p.brand} ${p.sizeSpec}`.toLowerCase().includes(q),
          )
        : all;
      return jsonResp({
        items: filtered.slice((page - 1) * 20, page * 20),
        total: filtered.length,
        page,
      });
    }

    if (path === "/api/admin/products" && method === "POST") {
      const body = await parseJsonBody();
      const created = {
        id: `custom-${Date.now()}`,
        sku: String(body.sku || ""),
        name: String(body.name || ""),
        category: String(body.category || "Kohler"),
        subCategory: String(body.subCategory || ""),
        brand: String(body.brand || "Kohler"),
        standard: String(body.standard || ""),
        material: String(body.material || ""),
        sizeSpec: String(body.sizeSpec || ""),
        finish: String(body.finish || ""),
        roughInSpec: String(body.roughInSpec || ""),
        requiredAccessories: String(body.requiredAccessories || ""),
        packing: String(body.packing || ""),
        unitPriceRm: body.unitPriceRm ?? null,
        priceUnit: "unit",
        stockStatus: "IN_STOCK",
        description: "",
        imagePath: null,
        sourceSheet: "ADMIN_MANUAL",
        isActive: true,
      };
      state.customProducts.unshift(created);
      saveState(state);
      return jsonResp({ product: created }, 201);
    }

    const admProdMatch = path.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (admProdMatch && method === "DELETE") {
      state.deletedProductIds.push(admProdMatch[1]);
      saveState(state);
      return jsonResp({ ok: true });
    }

    if (path === "/api/admin/customers") {
      if (method === "GET") {
        const customers = state.users
          .filter((u) => u.role === "CUSTOMER")
          .map((u) => ({
            ...stripPassword(u),
            _count: {
              sessions: state.sessions.filter((s) => s.userId === u.id).length,
              inquiries: state.inquiries.filter((i) => i.userId === u.id).length,
            },
          }));
        return jsonResp({ customers });
      }
      if (method === "POST") {
        const body = await parseJsonBody();
        const created: DemoUser = {
          id: `demo-cust-${Date.now()}`,
          email: String(body.email || "").trim().toLowerCase(),
          password: String(body.password || "Demo@123456"),
          role: "CUSTOMER",
          status: "ACTIVE",
          companyName: String(body.companyName || ""),
          contactName: String(body.contactName || ""),
          phone: String(body.phone || ""),
          priceTier: body.priceTier || "CONTRACTOR",
          habitTags: String(body.habitTags || ""),
          preferredBrands: String(body.preferredBrands || ""),
          habitNotes: String(body.habitNotes || ""),
          createdAt: new Date().toISOString(),
        };
        state.users.unshift(created);
        saveState(state);
        return jsonResp({ customer: stripPassword(created) }, 201);
      }
    }

    const custPatchMatch = path.match(/^\/api\/admin\/customers\/([^/]+)$/);
    if (custPatchMatch && method === "PATCH") {
      const cid = custPatchMatch[1];
      const body = await parseJsonBody();
      state.users = state.users.map((u) => (u.id === cid ? { ...u, ...body } : u));
      saveState(state);
      const updated = state.users.find((u) => u.id === cid);
      return jsonResp({ customer: updated ? stripPassword(updated) : null });
    }

    if (path === "/api/admin/inquiries" && method === "GET") {
      return jsonResp({ inquiries: state.inquiries });
    }
    const inqPatchMatch = path.match(/^\/api\/admin\/inquiries\/([^/]+)$/);
    if (inqPatchMatch && method === "PATCH") {
      const iid = inqPatchMatch[1];
      const body = await parseJsonBody();
      state.inquiries = state.inquiries.map((i) => (i.id === iid ? { ...i, ...body } : i));
      saveState(state);
      return jsonResp({ inquiry: state.inquiries.find((i) => i.id === iid) });
    }
  }

  return jsonResp({ error: `Static demo does not implement ${method} ${path}` }, 404);
}
