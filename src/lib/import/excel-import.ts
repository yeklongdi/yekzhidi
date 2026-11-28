import * as XLSX from "xlsx";

export interface ImportedProductRow {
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

const HEADER_ALIASES: Record<string, keyof ImportedProductRow> = {
  sku: "sku",
  code: "sku",
  model: "sku",
  "型号": "sku",
  name: "name",
  title: "name",
  "产品名称": "name",
  "品名": "name",
  category: "category",
  "分类": "category",
  subcategory: "subCategory",
  sub_category: "subCategory",
  "子分类": "subCategory",
  brand: "brand",
  "品牌": "brand",
  standard: "standard",
  "标准": "standard",
  material: "material",
  "材质": "material",
  sizespec: "sizeSpec",
  size_spec: "sizeSpec",
  size: "sizeSpec",
  "规格": "sizeSpec",
  "尺寸": "sizeSpec",
  finish: "finish",
  "表面处理": "finish",
  "颜色": "finish",
  roughinspec: "roughInSpec",
  rough_in_spec: "roughInSpec",
  roughin: "roughInSpec",
  "安装参数": "roughInSpec",
  "坑距": "roughInSpec",
  requiredaccessories: "requiredAccessories",
  required_accessories: "requiredAccessories",
  accessories: "requiredAccessories",
  "必配附件": "requiredAccessories",
  packing: "packing",
  "包装": "packing",
  unitpricerm: "unitPriceRm",
  unit_price_rm: "unitPriceRm",
  price: "unitPriceRm",
  unitprice: "unitPriceRm",
  "单价": "unitPriceRm",
  "价格": "unitPriceRm",
  priceunit: "priceUnit",
  price_unit: "priceUnit",
  unit: "priceUnit",
  "计价单位": "priceUnit",
  stockstatus: "stockStatus",
  stock_status: "stockStatus",
  stock: "stockStatus",
  "库存状态": "stockStatus",
  description: "description",
  "描述": "description",
  "备注": "description",
  imagepath: "imagePath",
  image_path: "imagePath",
  image: "imagePath",
  "图片": "imagePath",
};

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s\-]+/g, "");
}

function parsePriceValue(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[^0-9.]/g, "");
    if (!cleaned) return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

export function parseUploadedProductSpreadsheet(
  data: Uint8Array | ArrayBuffer,
  fileName: string,
): { rows: ImportedProductRow[]; skipped: number } {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const wb = XLSX.read(bytes, { type: "array" });
  const rows: ImportedProductRow[] = [];
  let skipped = 0;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
      defval: "",
    });
    for (let idx = 0; idx < rawObjects.length; idx++) {
      const obj = rawObjects[idx];
      const mapped: Partial<ImportedProductRow> = {};

      for (const [rawKey, val] of Object.entries(obj)) {
        const keyNorm = normalizeHeader(rawKey);
        const target =
          HEADER_ALIASES[keyNorm] || HEADER_ALIASES[rawKey.trim().toLowerCase()];
        if (!target) continue;

        if (target === "unitPriceRm") {
          mapped.unitPriceRm = parsePriceValue(val);
        } else if (target === "imagePath") {
          const s = String(val ?? "").trim();
          mapped.imagePath = s || null;
        } else {
          (mapped as Record<string, unknown>)[target] = String(val ?? "").trim();
        }
      }

      const sku = (mapped.sku || "").trim();
      const name = (mapped.name || "").trim();
      if (!sku || !name) {
        skipped += 1;
        continue;
      }

      const rawStock = (mapped.stockStatus || "IN_STOCK").toUpperCase();
      const stockStatus = ["IN_STOCK", "LOW_STOCK", "INDENT"].includes(rawStock)
        ? rawStock
        : "IN_STOCK";

      rows.push({
        sku,
        name,
        category: mapped.category || "General",
        subCategory: mapped.subCategory || "",
        brand: mapped.brand || "Naga Pipe",
        standard: mapped.standard || "",
        material: mapped.material || "",
        sizeSpec: mapped.sizeSpec || "",
        finish: mapped.finish || "",
        roughInSpec: mapped.roughInSpec || "",
        requiredAccessories: mapped.requiredAccessories || "",
        packing: mapped.packing || "",
        unitPriceRm: mapped.unitPriceRm ?? null,
        priceUnit: mapped.priceUnit || "unit",
        stockStatus,
        description: mapped.description || "",
        imagePath: mapped.imagePath ?? null,
        sourceSheet: `IMPORT:${fileName}:${sheetName}`,
      });
    }
  }

  return { rows, skipped };
}

export const PRODUCT_IMPORT_CSV_TEMPLATE = [
  "sku,name,category,subCategory,brand,standard,material,sizeSpec,finish,roughInSpec,requiredAccessories,packing,unitPriceRm,priceUnit,stockStatus,description",
  'K-24982T-0,Kohler Veil Wall-Hung WC Bowl,Kohler,Wall-Hung Toilet,Kohler,SPAN / WELS,Vitreous China,535x375x355mm,-0 White,Rough-in 180mm / 230mm wall-hung,K-18647T-NA Concealed Cistern + Faceplate,1 set/ctn,2680,set,IN_STOCK,挂墙式智能/陶瓷坐便器，必须搭配隐蔽水箱与冲水面板',
  'K-99851T-4-BL,Kohler Composed Basin Mixer Matte Black,Kohler,Basin Faucet,Kohler,WELS 3-Tick,Brass,1/2" BSP,-BL Matte Black,Min pressure 1.0 bar; single-hole deck mount,Angle Valve 1/2" x 2 + PP-R Supply Pipe,1 pc/box,890,pc,IN_STOCK,哑光黑面盆单孔冷热龙头',
].join("\n");
