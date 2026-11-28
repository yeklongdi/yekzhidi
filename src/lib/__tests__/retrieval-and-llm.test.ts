import { afterEach, describe, expect, it, vi } from "vitest";
import { extractSearchTerms, scoreProducts } from "@/lib/ai/matching";
import {
  detectMissingInfoFallback,
  parseHumanEscalationFromReply,
} from "@/lib/ai/matching";
import { parseProductIdsFromReply } from "@/lib/ai/chat-service";
import { withBasePath } from "@/lib/base-path";
import { callLlm } from "@/lib/llm/provider";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("retrieval helpers", () => {
  it("maps Chinese plumbing terms to English catalog synonyms", () => {
    const terms = extractSearchTerms("我要找 20mm 热水管 弯头 和 科勒 马桶");
    expect(terms).toContain("elbow");
    expect(terms).toContain("hot");
    expect(terms).toContain("pn20");
    expect(terms).toContain("kohler");
    expect(terms).toContain("20");
  });

  it("parses and strips [[PRODUCT_IDS: ...]] tag cleanly", () => {
    const raw = "建议选用以下 PP-R 管件。\n\n[[PRODUCT_IDS: id_1, id_2, id_1]]";
    const res = parseProductIdsFromReply(raw);
    expect(res.cleanText).toBe("建议选用以下 PP-R 管件。");
    expect(res.productIds).toEqual(["id_1", "id_2"]);
  });

  it("scores matching products by Chinese synonym and handles withBasePath", () => {
    const hits = scoreProducts(
      [
        {
          id: "1",
          sku: "PPR-ELB-20",
          name: "PP-R 90° Elbow 20mm",
          category: "PP-R",
          subCategory: "Elbow",
          brand: "+GF+",
          standard: "",
          material: "PP-R",
          sizeSpec: "20mm",
          finish: "",
          roughInSpec: "",
          requiredAccessories: "",
          packing: "200",
          unitPriceRm: null,
          priceUnit: "pc",
          stockStatus: "IN_STOCK",
          description: "",
          imagePath: "/uploads/products/a.jpg",
          sourceSheet: "PP-R-02",
        },
      ],
      "20mm 弯头",
    );
    expect(hits.length).toBe(1);
    expect(hits[0].sku).toBe("PPR-ELB-20");
    expect(withBasePath("/uploads/a.png")).toBe("/uploads/a.png");
  });

  it("parses [[ASK_HUMAN: ...]] and detects missing-info fallback", () => {
    const res = parseHumanEscalationFromReply(
      "目录暂无此款 Kohler 阀芯。\n[[ASK_HUMAN: 确认 K-8304 预埋阀芯价格与交期]]",
    );
    expect(res.needsHumanSupport).toBe(true);
    expect(res.humanTopic).toBe("确认 K-8304 预埋阀芯价格与交期");
    expect(res.cleanText).toBe("目录暂无此款 Kohler 阀芯。");

    expect(detectMissingInfoFallback("已匹配 20mm 弯头", 2)).toBe(false);
    expect(detectMissingInfoFallback("目录里没有该型号，建议联系人工", 1)).toBe(true);
    expect(detectMissingInfoFallback("ok", 0)).toBe(true);
  });
});

describe("LLM provider adapter", () => {
  it("formats OPENAI_COMPATIBLE requests and parses response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        model: "deepseek-chat",
        choices: [{ message: { content: "已为您匹配到 +GF+ PP-R PN20" } }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const out = await callLlm(
      {
        provider: "OPENAI_COMPATIBLE",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "sk-test",
        modelName: "deepseek-chat",
        temperature: 0.2,
      },
      [
        { role: "system", content: "sys" },
        { role: "user", content: "hi" },
      ],
    );

    expect(out.content).toContain("PP-R PN20");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.deepseek.com/v1/chat/completions");
  });

  it("formats GEMINI requests and parses candidates", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "OK from Gemini" }] } }],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const out = await callLlm(
      {
        provider: "GEMINI",
        baseUrl: "https://generativelanguage.googleapis.com",
        apiKey: "gm-test",
        modelName: "gemini-2.5-flash",
        temperature: 0.2,
      },
      [
        { role: "system", content: "sys" },
        { role: "user", content: "ping" },
      ],
    );

    expect(out.content).toBe("OK from Gemini");
    expect(fetchMock.mock.calls[0][0]).toContain(
      "/v1beta/models/gemini-2.5-flash:generateContent?key=gm-test",
    );
  });
});
