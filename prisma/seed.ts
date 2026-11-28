import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface ParsedProduct {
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
  extraJson: string;
}

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@nagapipe.com";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";
  const adminHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      role: "ADMIN",
      status: "ACTIVE",
      companyName: "Naga Pipe Trading Sdn Bhd",
      contactName: "系统管理员",
      phone: "60120000000",
      priceTier: "VIP",
      habitTags: "内部管理员",
      preferredBrands: "GEORG FISCHER (+GF+), Kohler, WEIDASAR, Buteline",
      habitNotes: "管理后台超级管理员账号",
    },
  });

  const demoHash = await bcrypt.hash("Demo@123456", 10);
  await prisma.user.upsert({
    where: { email: "contractor@demo.my" },
    update: {},
    create: {
      email: "contractor@demo.my",
      passwordHash: demoHash,
      role: "CUSTOMER",
      status: "ACTIVE",
      companyName: "Sarawak MEP Builders Sdn Bhd",
      contactName: "Mr. Tan (工程采购)",
      phone: "60168889900",
      priceTier: "CONTRACTOR",
      habitTags: "常用+GF+ PP-R,偏好PN20热水管,关注整箱包装",
      preferredBrands: "GEORG FISCHER (+GF+), Kohler",
      habitNotes: "古晋本地公寓项目承包商，下单前优先推荐现货且需确认包装数量。",
    },
  });

  await prisma.siteSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      companyName: "Naga Pipe Trading Sdn Bhd",
      whatsappNumber: "60120000000",
      priceVisibility: "HIDDEN_QUOTE_ONLY",
      allowSelfRegister: true,
      requireApproval: false,
    },
  });

  await prisma.llmSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      provider: "OPENAI_COMPATIBLE",
      baseUrl: "https://api.openai.com/v1",
      modelName: "gpt-4o-mini",
      temperature: 0.2,
      systemPersona: "",
      isEnabled: false,
    },
  });

  const starterRules = [
    {
      id: "rule-starter-grounding",
      title: "严格基于真实目录作答，禁止编造型号与价格",
      category: "GENERAL",
      triggerKeywords: "价格,型号,SKU,报价,RM",
      ruleContent:
        "绝对不要编造商品目录中不存在的 SKU、尺寸或 RM 价格。当系统策略隐藏价格时，请引导客户点击「加入询价单」提交给销售报价。",
      priority: 100,
      sourceType: "ADMIN_FORM",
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
    },
  ];

  for (const r of starterRules) {
    await prisma.knowledgeRule.upsert({
      where: { id: r.id },
      update: {},
      create: r,
    });
  }

  const productsJsonPath = path.join(process.cwd(), "data", "nagapipe-products.json");
  if (fs.existsSync(productsJsonPath)) {
    const raw = fs.readFileSync(productsJsonPath, "utf8");
    const items = JSON.parse(raw) as ParsedProduct[];
    console.log(`Importing ${items.length} products from nagapipe-products.json...`);

    const chunkSize = 100;
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);
      await prisma.$transaction(
        chunk.map((item) =>
          prisma.product.upsert({
            where: { sku: item.sku },
            update: {
              name: item.name,
              category: item.category,
              subCategory: item.subCategory,
              brand: item.brand,
              standard: item.standard,
              material: item.material,
              sizeSpec: item.sizeSpec,
              packing: item.packing,
              unitPriceRm: item.unitPriceRm,
              priceUnit: item.priceUnit,
              description: item.description,
              imagePath: item.imagePath,
              sourceSheet: item.sourceSheet,
              extraJson: item.extraJson,
            },
            create: {
              sku: item.sku,
              name: item.name,
              category: item.category,
              subCategory: item.subCategory,
              brand: item.brand,
              standard: item.standard,
              material: item.material,
              sizeSpec: item.sizeSpec,
              finish: item.finish || "",
              roughInSpec: item.roughInSpec || "",
              requiredAccessories: item.requiredAccessories || "",
              packing: item.packing,
              unitPriceRm: item.unitPriceRm,
              priceUnit: item.priceUnit,
              stockStatus: item.stockStatus || "IN_STOCK",
              description: item.description,
              imagePath: item.imagePath,
              sourceSheet: item.sourceSheet,
              extraJson: item.extraJson || "{}",
            },
          }),
        ),
      );
    }
    console.log("Product seed completed.");
  } else {
    console.warn("nagapipe-products.json not found; skipping product seed.");
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
