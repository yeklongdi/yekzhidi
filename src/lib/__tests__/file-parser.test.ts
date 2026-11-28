import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { parseDocxBytes, parseExcelBytes } from "@/lib/files/chat-file-parser";
import { matchProductsForDocument, type MatchableProduct } from "@/lib/ai/matching";

describe("chat file parser", () => {
  it("parses multi-sheet Excel rows cleanly", () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ["型号", "规格", "数量"],
      ["EP-S020", "20x20", 10],
      ["HCP0205", "20mm PN16", 5],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "BOQ");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const parsed = parseExcelBytes(new Uint8Array(buf), "test-boq.xlsx");
    expect(parsed.summary).toContain("1 个工作表");
    expect(parsed.summary).toContain("3 行");
    expect(parsed.text).toContain("EP-S020 | 20x20 | 10");
    expect(parsed.text).toContain("HCP0205 | 20mm PN16 | 5");
  });

  it("parses Word .docx paragraphs and tables cleanly", async () => {
    const zip = new JSZip();
    const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:r><w:t>古晋项目管材需求清单</w:t></w:r></w:p>
          <w:tbl>
            <w:tr>
              <w:tc><w:p><w:r><w:t>PP001-101</w:t></w:r></w:p></w:tc>
              <w:tc><w:p><w:r><w:t>2</w:t></w:r></w:p></w:tc>
            </w:tr>
          </w:tbl>
        </w:body>
      </w:document>`;
    zip.file("word/document.xml", xml);
    const bytes = await zip.generateAsync({ type: "uint8array" });

    const parsed = await parseDocxBytes(bytes);
    expect(parsed.text).toContain("古晋项目管材需求清单");
    expect(parsed.text).toContain("PP001-101 | 2");
  });
});

describe("document multi-SKU matcher", () => {
  const catalog: MatchableProduct[] = [
    {
      id: "p1",
      sku: "EP-S020",
      name: "Easy-PRESS Equal Socket 20X20",
      category: "Easy-PRESS",
      subCategory: "Equal Socket",
      brand: "Easy-PRESS",
      standard: "",
      material: "Thermoplastic",
      sizeSpec: "20X20",
      finish: "",
      roughInSpec: "",
      requiredAccessories: "",
      packing: "150/750",
      unitPriceRm: null,
      priceUnit: "pc",
      stockStatus: "IN_STOCK",
      description: "",
      imagePath: null,
      sourceSheet: "Easy press",
    },
    {
      id: "p2",
      sku: "HCP0205",
      name: "Hansen HDPE Cold Water Pipe 20mm",
      category: "Hansen",
      subCategory: "Pipe",
      brand: "Hansen",
      standard: "",
      material: "HDPE",
      sizeSpec: '20mm (1/2")',
      finish: "",
      roughInSpec: "",
      requiredAccessories: "",
      packing: "",
      unitPriceRm: null,
      priceUnit: "length",
      stockStatus: "IN_STOCK",
      description: "",
      imagePath: null,
      sourceSheet: "Hansen-01",
    },
    {
      id: "p3",
      sku: "PP001-101",
      name: "PP Chemical Sink 548x398x235 Black",
      category: "PP Chemical",
      subCategory: "Sinks",
      brand: "Naga Pipe",
      standard: "",
      material: "PP",
      sizeSpec: "548x398x235",
      finish: "",
      roughInSpec: "",
      requiredAccessories: "",
      packing: "",
      unitPriceRm: null,
      priceUnit: "pc",
      stockStatus: "IN_STOCK",
      description: "",
      imagePath: null,
      sourceSheet: "PP-38",
    },
  ];

  it("matches all SKUs across separate spreadsheet lines", () => {
    const matched = matchProductsForDocument(
      catalog,
      "请集中所有型号",
      ["EP-S020 | 10\nHCP0205 | 5\nPP001-101 | 2"],
      "",
      20,
    );
    const skus = matched.map((m) => m.sku);
    expect(skus).toContain("EP-S020");
    expect(skus).toContain("HCP0205");
    expect(skus).toContain("PP001-101");
  });
});
