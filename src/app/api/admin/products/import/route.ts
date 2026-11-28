import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import {
  PRODUCT_IMPORT_CSV_TEMPLATE,
  parseUploadedProductSpreadsheet,
} from "@/lib/import/excel-import";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireAdmin();
    return new NextResponse("\uFEFF" + PRODUCT_IMPORT_CSV_TEMPLATE, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nagapipe-product-import-template.csv"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请上传 .xlsx 或 .csv 文件" }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const { rows, skipped } = parseUploadedProductSpreadsheet(buffer, file.name);

    if (rows.length === 0) {
      return NextResponse.json(
        {
          error:
            "未解析到有效商品行，请确认表格包含 sku 和 name 列（可先下载标准导入模板）。",
        },
        { status: 400 },
      );
    }

    const chunkSize = 100;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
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
              finish: item.finish,
              roughInSpec: item.roughInSpec,
              requiredAccessories: item.requiredAccessories,
              packing: item.packing,
              unitPriceRm: item.unitPriceRm,
              priceUnit: item.priceUnit,
              stockStatus: item.stockStatus,
              description: item.description,
              ...(item.imagePath ? { imagePath: item.imagePath } : {}),
              sourceSheet: item.sourceSheet,
              isActive: true,
            },
            create: {
              ...item,
              isActive: true,
            },
          }),
        ),
      );
    }

    return NextResponse.json({
      importedCount: rows.length,
      skippedCount: skipped,
      sample: rows.slice(0, 5),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
