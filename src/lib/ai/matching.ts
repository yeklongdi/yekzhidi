export interface MatchableProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  subCategory: string;
  brand: string;
  standard: string;
  material: string;
  sizeSpec: string;
  finish: string;
  roughInSpec: string;
  requiredAccessories: string;
  packing: string;
  unitPriceRm: number | null;
  priceUnit: string;
  stockStatus: string;
  description: string;
  imagePath: string | null;
  sourceSheet: string;
}

export interface MatchableRule {
  id: string;
  title: string;
  category: string;
  triggerKeywords: string;
  ruleContent: string;
  priority: number;
  sourceType: string;
  isActive: boolean;
}

const CN_EN_SYNONYMS: Array<[string, string[]]> = [
  ["弯头", ["elbow", "bend", "90", "45"]],
  ["90度", ["90", "elbow", "bend"]],
  ["45度", ["45", "elbow", "bend"]],
  ["三通", ["tee", "branch"]],
  ["等径三通", ["equal tee"]],
  ["异径三通", ["reducing tee"]],
  ["直接", ["socket", "coupling", "coupler"]],
  ["管箍", ["socket", "coupling"]],
  ["补芯", ["reducing bush", "bush"]],
  ["大小头", ["reducer", "reducing"]],
  ["变径", ["reducer", "reducing"]],
  ["管帽", ["end cap", "cap", "plug"]],
  ["堵头", ["end cap", "plug"]],
  ["法兰", ["flange", "backing ring"]],
  ["活接", ["union"]],
  ["阀门", ["valve", "ball valve", "stopcock"]],
  ["球阀", ["ball valve"]],
  ["角阀", ["angle valve"]],
  ["地漏", ["floor gully", "gully trap", "trap"]],
  ["存水弯", ["trap", "p-trap", "s-trap"]],
  ["套管", ["pipe sleeve", "sleeve"]],
  ["卡压", ["easy-press", "press"]],
  ["电熔", ["electrofusion", "elgef"]],
  ["热熔", ["butt fusion", "pp-r", "ppr"]],
  ["铜管", ["copper", "en1057", "bs 864"]],
  ["铜件", ["copper", "capillary", "gunmetal"]],
  ["黄铜", ["brass"]],
  ["冷水", ["cold", "pn10", "pn16", "pe"]],
  ["热水", ["hot", "pn20", "pb", "pe-rt"]],
  ["排水", ["waste", "drainage", "soil", "upvc", "ae"]],
  ["排污", ["sewer", "sewerage", "upvc", "dwc"]],
  ["波纹管", ["corrugated"]],
  ["穿线管", ["cable protection"]],
  ["内丝", ["female", "fi", "fp"]],
  ["外丝", ["male", "mi", "mp"]],
  ["科勒", ["kohler"]],
  ["马桶", ["wc", "toilet", "water closet", "kohler"]],
  ["花洒", ["shower", "kohler"]],
  ["龙头", ["mixer", "faucet", "tap", "kohler"]],
  ["面盆", ["basin", "lavatory", "kohler"]],
];

export function extractSearchTerms(query: string, historyText = ""): string[] {
  const combined = `${query} ${historyText}`.toLowerCase();
  const terms = new Set<string>();

  for (const [cn, enList] of CN_EN_SYNONYMS) {
    if (combined.includes(cn)) {
      terms.add(cn);
      for (const en of enList) terms.add(en);
    }
  }

  const asciiMatches = combined.match(/[a-z0-9]+(?:[-./x*×"][a-z0-9]+)*/g) ?? [];
  for (const token of asciiMatches) {
    if (token.length >= 2 || /^\d+$/.test(token)) {
      terms.add(token);
      const mmMatch = token.match(/^(\d+(?:\.\d+)?)mm$/);
      if (mmMatch) terms.add(mmMatch[1]);
    }
  }

  const cjkMatches = query.match(/[\u4e00-\u9fff]{2,}/g) ?? [];
  for (const cjk of cjkMatches) {
    terms.add(cjk);
  }

  return Array.from(terms).slice(0, 24);
}

export function scoreProductsDetailed<T extends MatchableProduct>(
  candidates: T[],
  query: string,
  historyText = "",
  limit = 15,
): Array<{ product: T; score: number }> {
  const terms = extractSearchTerms(query, historyText);
  if (terms.length === 0) {
    return candidates.slice(0, limit).map((product) => ({ product, score: 0 }));
  }

  const queryLower = query.toLowerCase();
  const scored = candidates.map((p) => {
    const skuLower = p.sku.toLowerCase();
    const nameLower = p.name.toLowerCase();
    const catLower = `${p.category} ${p.subCategory}`.toLowerCase();
    const brandLower = p.brand.toLowerCase();
    const sizeLower = p.sizeSpec.toLowerCase();
    const specBlob =
      `${p.standard} ${p.material} ${p.finish} ${p.roughInSpec} ${p.requiredAccessories} ${p.description} ${p.sourceSheet}`.toLowerCase();

    let score = 0;
    if (queryLower.includes(skuLower) && skuLower.length >= 3) {
      score += 100;
    }

    for (const t of terms) {
      if (!t) continue;
      if (skuLower.includes(t)) score += 25;
      if (sizeLower === t || sizeLower.includes(t)) score += 16;
      if (nameLower.includes(t)) score += 14;
      if (catLower.includes(t)) score += 10;
      if (brandLower.includes(t)) score += 8;
      if (specBlob.includes(t)) score += 5;
    }

    if (score > 0 && p.imagePath) score += 1;
    return { product: p, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score > 0).slice(0, limit);
}

export function scoreProducts<T extends MatchableProduct>(
  candidates: T[],
  query: string,
  historyText = "",
  limit = 15,
): T[] {
  const hits = scoreProductsDetailed(candidates, query, historyText, limit);
  if (hits.length > 0) return hits.map((h) => h.product);
  return candidates.slice(0, Math.min(8, limit));
}

/**
 * Line-by-line BOQ/spreadsheet matcher: ensures an uploaded Excel/Word/TXT
 * with many different SKU rows returns matched candidates for each row.
 */
export function matchProductsForDocument<T extends MatchableProduct>(
  candidates: T[],
  query: string,
  attachmentTexts: string[],
  historyText = "",
  limit = 30,
): T[] {
  if (attachmentTexts.length === 0) {
    return scoreProducts(candidates, query, historyText, limit);
  }

  const lines = attachmentTexts
    .join("\n")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2 && !/^\[工作表:/.test(l))
    .slice(0, 80);

  const picked = new Map<string, T>();

  for (const line of lines) {
    if (picked.size >= limit) break;
    const hits = scoreProductsDetailed(candidates, line, "", 2);
    for (const hit of hits) {
      if (hit.score >= 16 && !picked.has(hit.product.id)) {
        picked.set(hit.product.id, hit.product);
        if (picked.size >= limit) break;
      }
    }
  }

  if (picked.size < limit) {
    const combinedQuery = `${query} ${lines.slice(0, 15).join(" ")}`.trim();
    const generalHits = scoreProductsDetailed(candidates, combinedQuery, historyText, limit);
    for (const hit of generalHits) {
      if (!picked.has(hit.product.id)) {
        picked.set(hit.product.id, hit.product);
        if (picked.size >= limit) break;
      }
    }
  }

  if (picked.size > 0) return Array.from(picked.values());
  return candidates.slice(0, Math.min(10, limit));
}

export function scoreRules<T extends MatchableRule>(
  rules: T[],
  query: string,
  limit = 12,
): T[] {
  const terms = extractSearchTerms(query);
  const queryLower = query.toLowerCase();

  const scored = rules.map((r) => {
    let score = r.priority;
    const kwList = r.triggerKeywords
      .split(/[,，;\n]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const bodyLower = `${r.title} ${r.ruleContent}`.toLowerCase();

    if (r.category === "GENERAL") score += 15;
    for (const kw of kwList) {
      if (queryLower.includes(kw) || terms.some((t) => kw.includes(t) || t.includes(kw))) {
        score += 30;
      }
    }
    for (const t of terms) {
      if (bodyLower.includes(t)) score += 8;
    }
    return { rule: r, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.rule);
}

export const DEFAULT_SYSTEM_PERSONA = `你是「叶智帝」，Naga Pipe Trading Sdn Bhd（马来西亚砂拉越专业管道、管件及 Kohler 卫浴代理供应商）的资深技术选型与配单 AI 顾问。
你的职责是：
1. 严格依据系统提供的【真实商品目录】【公司业务规则】【当前客户档案习惯】回答问题。
2. 绝对禁止编造目录里没有的 SKU 型号、尺寸、规格、认证或价格。如果未检索到完全匹配的产品，请明确说明并建议联系销售人工核对。
3. 回答专业、务实、清晰，使用客户提问的语言（支持简体中文、英文、马来语或中英混用）。
4. 若产品有包装数量（Packing）、必配附件（requiredAccessories）或适用标准（standard），请主动提醒。
5. 如果系统未向你提供价格（标注为“价格暂未开放/待补充”），绝对不要猜测或编造 RM 金额，应引导客户点击「+ 询问人工客服」提交提问或联系销售确认。
6. 只要遇到数据库/目录里没有收录的信息（例如：未收录的型号、缺少某项认证/水压/尺寸细节、特殊交期/工程折扣、或上传清单中有未匹配项），请在回复末尾附带标记 [[ASK_HUMAN: 简短需要人工客服确认的问题摘要]]，系统会自动为客户弹出「+ 询问人工客服」入口。`;

export function parseProductIdsFromReply(raw: string): {
  cleanText: string;
  productIds: string[];
} {
  const regex = /\[\[PRODUCT_IDS:\s*([^\]]*)\]\]/gi;
  const ids: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const inner = match[1] || "";
    for (const part of inner.split(/[,，\s]+/)) {
      const cleaned = part.trim();
      if (cleaned) ids.push(cleaned);
    }
  }
  const cleanText = raw.replace(regex, "").trim();
  return { cleanText, productIds: Array.from(new Set(ids)) };
}

export function parseHumanEscalationFromReply(raw: string): {
  cleanText: string;
  needsHumanSupport: boolean;
  humanTopic: string;
} {
  const regex = /\[\[ASK_HUMAN:\s*([^\]]*)\]\]/gi;
  const topics: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const inner = (match[1] || "").trim();
    if (inner) topics.push(inner);
  }
  const cleanText = raw.replace(regex, "").trim();
  return {
    cleanText,
    needsHumanSupport: topics.length > 0 || /\[\[ASK_HUMAN/i.test(raw),
    humanTopic: topics.join("；").slice(0, 180),
  };
}

export function detectMissingInfoFallback(
  replyText: string,
  matchedCount: number,
): boolean {
  if (matchedCount === 0) return true;
  return /(未在目录|目录暂无|目录里没有|数据库里没有|未收录|暂未收录|未找到完全匹配|未匹配|需人工|转人工|联系销售|联系人工|询问人工|not in catalog|not found)/i.test(
    replyText,
  );
}
