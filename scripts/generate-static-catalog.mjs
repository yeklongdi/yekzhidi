import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const inputPath = path.join(rootDir, "data", "nagapipe-products.json");
const outputPath = path.join(rootDir, "public", "data", "static-catalog.json");

if (!fs.existsSync(inputPath)) {
  console.error("Missing data/nagapipe-products.json. Run parse:excel first.");
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(inputPath, "utf8"));

// Strip all wholesale prices when generating the static GitHub Pages catalog
const sanitized = raw.map((item, idx) => ({
  id: `static-${idx + 1}`,
  sku: item.sku,
  name: item.name,
  category: item.category,
  subCategory: item.subCategory || "",
  brand: item.brand || "Naga Pipe",
  standard: item.standard || "",
  material: item.material || "",
  sizeSpec: item.sizeSpec || "",
  finish: item.finish || "",
  roughInSpec: item.roughInSpec || "",
  requiredAccessories: item.requiredAccessories || "",
  packing: (item.packing || "").replace(/alt\s*RM\s*[0-9.,]+/gi, "").trim(),
  unitPriceRm: null,
  priceUnit: item.priceUnit || "unit",
  stockStatus: item.stockStatus || "IN_STOCK",
  description: item.description || "",
  imagePath: item.imagePath || null,
  sourceSheet: item.sourceSheet || "",
  isActive: true,
  priceVisible: false,
}));

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(sanitized), "utf8");
console.log(`Generated ${sanitized.length} price-stripped products at public/data/static-catalog.json`);
