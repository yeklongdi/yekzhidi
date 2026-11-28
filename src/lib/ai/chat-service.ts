import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";
import { canViewPrice, sanitizeProductForViewer } from "@/lib/pricing/policy";
import { callLlm, type ChatTurn, type LlmConfigInput } from "@/lib/llm/provider";
import {
  DEFAULT_SYSTEM_PERSONA,
  detectMissingInfoFallback,
  parseHumanEscalationFromReply,
  parseProductIdsFromReply,
} from "@/lib/ai/matching";
import {
  retrieveActiveRules,
  retrieveProductsForAttachments,
  retrieveProductsForQuery,
} from "@/lib/ai/retrieval";
import type { SafeUser } from "@/lib/auth/session";

export { parseProductIdsFromReply };

export interface IncomingChatAttachment {
  name: string;
  kind: "EXCEL" | "WORD" | "TEXT" | "IMAGE" | "PDF" | "OTHER";
  mimeType?: string;
  extractedText: string;
  summary?: string;
  imageDataUrl?: string;
}

export async function generateAssistantReply(params: {
  user: SafeUser;
  sessionId: string;
  userMessage: string;
  attachments?: IncomingChatAttachment[];
  customLlm?: LlmConfigInput;
}) {
  const { user, sessionId, userMessage, attachments = [], customLlm } = params;

  const [siteSetting, llmSetting, recentMessages] = await Promise.all([
    prisma.siteSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    }),
    prisma.llmSetting.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1 },
    }),
    prisma.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  const orderedHistory = [...recentMessages].reverse();
  const historyText = orderedHistory
    .filter((m) => m.role === "USER")
    .slice(-2)
    .map((m) => m.content)
    .join(" ");

  const hasAttachments = attachments.length > 0;
  const attachmentTexts = attachments
    .map((a) => a.extractedText)
    .filter((t) => t && t.trim().length > 0);
  const combinedQueryForRules = `${userMessage} ${attachmentTexts.join(" ").slice(0, 600)}`;

  const [matchedProductsRaw, activeRules] = await Promise.all([
    hasAttachments
      ? retrieveProductsForAttachments(userMessage, historyText, attachmentTexts, 30)
      : retrieveProductsForQuery(userMessage, historyText, 15),
    retrieveActiveRules(combinedQueryForRules, 12),
  ]);

  const allowPrice = canViewPrice(siteSetting.priceVisibility, user);
  const sanitizedCandidates = matchedProductsRaw.map((p) =>
    sanitizeProductForViewer(p, allowPrice),
  );

  const attachmentDisplayLines = attachments.map(
    (a) => `📎 ${a.name}${a.summary ? ` (${a.summary})` : ""}`,
  );
  const storedUserContent =
    attachmentDisplayLines.length > 0
      ? `${userMessage}\n\n${attachmentDisplayLines.join("\n")}`
      : userMessage;

  // Save the user message first
  const userMessageRecord = await prisma.chatMessage.create({
    data: {
      sessionId,
      role: "USER",
      content: storedUserContent,
    },
  });

  // Update session title if this is the first message
  if (orderedHistory.length === 0) {
    await prisma.chatSession.update({
      where: { id: sessionId },
      data: {
        title: userMessage.slice(0, 36) + (userMessage.length > 36 ? "..." : ""),
      },
    });
  } else {
    await prisma.chatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });
  }

  let assistantText = "";
  let finalProductIds: string[] = [];
  let needsHumanSupport = false;
  let humanTopic = "";
  let llmUsed = false;
  let llmError: string | null = null;

  const usingCustomLlm = Boolean(customLlm && customLlm.apiKey?.trim());
  const hasValidKey =
    usingCustomLlm || Boolean(llmSetting.isEnabled && llmSetting.encryptedApiKey);

  if (hasValidKey) {
    try {
      const apiKey = usingCustomLlm
        ? customLlm!.apiKey.trim()
        : decryptSecret(llmSetting.encryptedApiKey!);

      const customerProfileBlock = [
        `公司名称: ${user.companyName}`,
        `联系人: ${user.contactName}`,
        `客户价格等级: ${user.priceTier}`,
        `常用习惯标签: ${user.habitTags || "暂无特定标签"}`,
        `偏好品牌: ${user.preferredBrands || "暂无"}`,
        `业务员备注习惯: ${user.habitNotes || "暂无"}`,
      ].join("\n");

      const rulesBlock =
        activeRules.length > 0
          ? activeRules
              .map(
                (r, i) =>
                  `${i + 1}. [${r.category}] ${r.title}: ${r.ruleContent}`,
              )
              .join("\n")
          : "暂无额外规则。";

      const productsBlock =
        sanitizedCandidates.length > 0
          ? sanitizedCandidates
              .map((p) => {
                const priceInfo =
                  p.priceVisible && p.unitPriceRm !== null
                    ? `RM ${p.unitPriceRm.toFixed(2)} / ${p.priceUnit}`
                    : "价格暂未开放（请引导客户点击「+ 询问人工客服」提交提问）";
                return [
                  `- ID: ${p.id}`,
                  `  SKU: ${p.sku}`,
                  `  品名: ${p.name}`,
                  `  分类: ${p.category}${p.subCategory ? ` / ${p.subCategory}` : ""}`,
                  `  品牌: ${p.brand}`,
                  `  规格尺寸: ${p.sizeSpec || "-"}`,
                  p.finish ? `  表面处理(Finish): ${p.finish}` : null,
                  p.roughInSpec ? `  安装参数: ${p.roughInSpec}` : null,
                  p.requiredAccessories
                    ? `  必配附件: ${p.requiredAccessories}`
                    : null,
                  `  执行标准/材质: ${[p.standard, p.material].filter(Boolean).join(" / ") || "-"}`,
                  `  包装规格: ${p.packing || "-"}`,
                  `  供货状态: ${p.stockStatus}`,
                  `  报价信息: ${priceInfo}`,
                ]
                  .filter(Boolean)
                  .join("\n");
              })
              .join("\n\n")
          : "未检索到匹配商品。";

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
        llmSetting.systemPersona?.trim() || DEFAULT_SYSTEM_PERSONA,
        "",
        "【当前登录客户档案与习惯】",
        customerProfileBlock,
        "",
        "【公司正式业务规则与老销售经验（请优先遵守）】",
        rulesBlock,
        "",
        "【检索到的真实商品目录（仅可引用以下商品）】",
        productsBlock,
        boqInstruction,
        "",
        "【输出格式要求】",
        `1. 当你向客户推荐或提及上述真实商品时，请在末尾附上：[[PRODUCT_IDS: id1, id2]]（仅填写上方确实存在且相关的商品 ID，最多 ${hasAttachments ? 24 : 6} 个）。`,
        "2. 当客户询问的内容、型号、价格、证书或规格在上方【真实商品目录】中查不到或不完整时，请在回复末尾再附上一行：[[ASK_HUMAN: 简短概括需要人工客服解答的问题或缺失型号]]，以便前端自动弹出「+ 询问人工客服」入口。",
      ].join("\n");

      const attachmentPromptBlock =
        attachments.length > 0
          ? "\n\n【客户本次上传的附件内容】\n" +
            attachments
              .map(
                (a, idx) =>
                  `--- 附件 ${idx + 1}: ${a.name} (${a.summary || a.kind}) ---\n${a.extractedText}`,
              )
              .join("\n\n")
          : "";

      const imageDataUrls = attachments
        .map((a) => a.imageDataUrl)
        .filter((u): u is string => Boolean(u));

      const turns: ChatTurn[] = [
        { role: "system", content: systemPrompt },
        ...orderedHistory.map((m) => ({
          role: (m.role === "ASSISTANT" ? "assistant" : "user") as
            | "assistant"
            | "user",
          content: m.content,
        })),
        {
          role: "user",
          content: `${userMessage}${attachmentPromptBlock}`,
          imageDataUrls: imageDataUrls.length > 0 ? imageDataUrls : undefined,
        },
      ];

      const llmRes = await callLlm(
        usingCustomLlm
          ? {
              provider: customLlm!.provider,
              baseUrl: customLlm!.baseUrl,
              apiKey,
              modelName: customLlm!.modelName,
              temperature: customLlm!.temperature,
            }
          : {
              provider: llmSetting.provider,
              baseUrl: llmSetting.baseUrl,
              apiKey,
              modelName: llmSetting.modelName,
              temperature: llmSetting.temperature,
            },
        turns,
      );

      const parsedIds = parseProductIdsFromReply(llmRes.content);
      const parsedHuman = parseHumanEscalationFromReply(parsedIds.cleanText);
      assistantText = parsedHuman.cleanText;
      const validIdsSet = new Set(sanitizedCandidates.map((p) => p.id));
      finalProductIds = parsedIds.productIds.filter((id) => validIdsSet.has(id));
      if (finalProductIds.length === 0 && sanitizedCandidates.length > 0 && !parsedHuman.needsHumanSupport) {
        finalProductIds = sanitizedCandidates
          .slice(0, hasAttachments ? 20 : 4)
          .map((p) => p.id);
      }
      needsHumanSupport =
        parsedHuman.needsHumanSupport ||
        detectMissingInfoFallback(assistantText, finalProductIds.length);
      humanTopic =
        parsedHuman.humanTopic || (needsHumanSupport ? userMessage.slice(0, 120) : "");
      llmUsed = true;
    } catch (err) {
      llmError = err instanceof Error ? err.message : "调用大模型失败";
    }
  }

  if (!llmUsed) {
    const topFallback = sanitizedCandidates.slice(0, hasAttachments ? 20 : 5);
    finalProductIds = topFallback.map((p) => p.id);
    const reasonPrefix = llmError
      ? `当前大模型接口调用失败（${llmError}），已先为你展示本地商品库检索到的最匹配型号：`
      : hasAttachments
        ? `已为你从上传文件中检索并集中匹配到以下 ${topFallback.length} 个真实商品型号（配置大模型 API 后可自动生成完整对比表）：`
        : "管理员尚未在后台启用或配置大模型 API，当前已为你展示本地真实商品库中匹配到的候选型号（配置好 API Key 后，叶智帝即可结合规则与您的习惯进行智能选型解答）：";

    const lines = topFallback.map((p, idx) => {
      const priceText =
        p.priceVisible && p.unitPriceRm !== null
          ? `参考价 RM ${p.unitPriceRm.toFixed(2)}`
          : "待补充（可向人工客服提问）";
      return `${idx + 1}. **${p.name}**（SKU: \`${p.sku}\` | 品牌: ${p.brand} | 规格: ${p.sizeSpec || "-"} | 包装: ${p.packing || "-"} | ${priceText}）`;
    });

    const fallbackBody =
      lines.length > 0
        ? lines.join("\n")
        : '暂未检索到相关商品，请尝试换用尺寸（如 20mm、1/2"）或品牌/材质关键词。';
    assistantText = `${reasonPrefix}\n\n${fallbackBody}`;
    needsHumanSupport = detectMissingInfoFallback(assistantText, finalProductIds.length);
    if (needsHumanSupport) {
      humanTopic = userMessage.slice(0, 120);
    }
  }

  const usedRuleIds = activeRules.map((r) => r.id);

  const savedAssistantMsg = await prisma.chatMessage.create({
    data: {
      sessionId,
      role: "ASSISTANT",
      content: assistantText,
      matchedProductIds: JSON.stringify(finalProductIds),
      usedRuleIds: JSON.stringify(usedRuleIds),
      needsHumanSupport,
      humanTopic: humanTopic || null,
    },
  });

  const productMap = new Map(sanitizedCandidates.map((p) => [p.id, p]));
  const matchedProducts = finalProductIds
    .map((id) => productMap.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return {
    userMessageRecord,
    message: savedAssistantMsg,
    matchedProducts,
    llmUsed,
    llmError,
  };
}

export async function draftRuleFromAdminInstruction(instruction: string): Promise<{
  title: string;
  category: string;
  triggerKeywords: string;
  ruleContent: string;
  priority: number;
  usedLlm: boolean;
}> {
  const llmSetting = await prisma.llmSetting.findUnique({ where: { id: 1 } });

  if (llmSetting?.isEnabled && llmSetting.encryptedApiKey) {
    try {
      const apiKey = decryptSecret(llmSetting.encryptedApiKey);
      const res = await callLlm(
        {
          provider: llmSetting.provider,
          baseUrl: llmSetting.baseUrl,
          apiKey,
          modelName: llmSetting.modelName,
          temperature: 0.1,
        },
        [
          {
            role: "system",
            content: `你是企业知识库整理助手。请把管理员口述的一段销售经验或产品规则，整理为严格的 JSON 对象，不要输出任何额外文字或 markdown 代码块：
{
  "title": "简短规则标题(20字内)",
  "category": "GENERAL | ACCESSORY | PRICING | SUBSTITUTION | INSTALLATION | CUSTOMER_HABIT 之一",
  "triggerKeywords": "逗号分隔的触发关键词（包含中英文型号/品类）",
  "ruleContent": "清晰、可执行的正式业务规则描述",
  "priority": 10到100之间的整数
}`,
          },
          { role: "user", content: instruction },
        ],
        20000,
      );

      const jsonMatch = res.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const allowedCats = new Set([
          "GENERAL",
          "ACCESSORY",
          "PRICING",
          "SUBSTITUTION",
          "INSTALLATION",
          "CUSTOMER_HABIT",
        ]);
        return {
          title: String(parsed.title || instruction.slice(0, 24)).slice(0, 80),
          category: allowedCats.has(parsed.category) ? parsed.category : "GENERAL",
          triggerKeywords: String(parsed.triggerKeywords || ""),
          ruleContent: String(parsed.ruleContent || instruction),
          priority: Math.min(100, Math.max(1, Number(parsed.priority) || 20)),
          usedLlm: true,
        };
      }
    } catch {
      // Fall through to deterministic fallback
    }
  }

  const trimmed = instruction.trim();
  const autoKeywords = Array.from(
    new Set([
      ...(trimmed.match(/[A-Za-z0-9+_-]{2,}/g) ?? []),
      ...(trimmed.match(/[\u4e00-\u9fff]{2,6}/g) ?? []).slice(0, 6),
    ]),
  ).join(", ");

  return {
    title: trimmed.slice(0, 28) + (trimmed.length > 28 ? "..." : ""),
    category: "GENERAL",
    triggerKeywords: autoKeywords,
    ruleContent: trimmed,
    priority: 25,
    usedLlm: false,
  };
}
