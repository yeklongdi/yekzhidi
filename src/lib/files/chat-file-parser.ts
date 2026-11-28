import JSZip from "jszip";
import * as XLSX from "xlsx";

export type AttachmentKind = "EXCEL" | "WORD" | "TEXT" | "IMAGE" | "PDF" | "OTHER";

export interface ChatAttachment {
  id: string;
  name: string;
  kind: AttachmentKind;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  summary: string;
  imageDataUrl?: string;
}

const MAX_TEXT_CHARS = 20000;
const MAX_EXCEL_ROWS = 300;
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 5;

function truncateText(text: string, limit = MAX_TEXT_CHARS): string {
  const trimmed = text.trim();
  if (trimmed.length <= limit) return trimmed;
  return `${trimmed.slice(0, limit)}\n...[内容过长，已截断]`;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function parseExcelBytes(
  bytes: Uint8Array,
  fileName: string,
): { text: string; summary: string } {
  const wb = XLSX.read(bytes, { type: "array" });
  const lines: string[] = [];
  let rowCount = 0;
  let sheetCount = 0;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      blankrows: false,
    });
    const nonEmptyRows = rows.filter((row) =>
      Array.isArray(row) && row.some((cell) => String(cell ?? "").trim() !== ""),
    );
    if (nonEmptyRows.length === 0) continue;
    sheetCount += 1;
    lines.push(`[工作表: ${sheetName}]`);

    for (const row of nonEmptyRows) {
      if (rowCount >= MAX_EXCEL_ROWS) break;
      const cells = (row as unknown[])
        .map((c) => String(c ?? "").replace(/\s+/g, " ").trim())
        .filter((c) => c !== "");
      if (cells.length > 0) {
        lines.push(cells.join(" | "));
        rowCount += 1;
      }
    }
    if (rowCount >= MAX_EXCEL_ROWS) break;
  }

  const text = truncateText(lines.join("\n"));
  const summary =
    rowCount > 0
      ? `Excel · ${sheetCount} 个工作表 · ${rowCount} 行`
      : `Excel (${fileName}) · 未检测到内容`;
  return { text, summary };
}

export async function parseDocxBytes(
  bytes: Uint8Array,
): Promise<{ text: string; summary: string }> {
  const zip = await JSZip.loadAsync(bytes);
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("无法读取 Word 文档正文（仅支持 .docx 格式，旧版 .doc 请另存为 .docx 或 .txt）");
  }
  const xml = await docFile.async("string");
  const lines: string[] = [];

  // Extract table rows first or iterate paragraphs in document order
  // Walk paragraph tags <w:p ...>...</w:p> and keep cell separators inside <w:tr>
  const trSplit = xml.split(/<w:tr\b[^>]*>/);
  if (trSplit.length > 1) {
    // Parse sequentially using block tokens: table rows vs standalone paragraphs
    const tokens = xml.match(/<w:tr\b[\s\S]*?<\/w:tr>|<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
    for (const tok of tokens) {
      if (tok.startsWith("<w:tr")) {
        const cells = tok.match(/<w:tc\b[\s\S]*?<\/w:tc>/g) ?? [];
        const cellTexts = cells
          .map((cell) => {
            const runs = cell.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? [];
            return runs
              .map((r) => decodeXmlEntities(r.replace(/<[^>]+>/g, "")))
              .join("")
              .replace(/\s+/g, " ")
              .trim();
          })
          .filter(Boolean);
        if (cellTexts.length > 0) lines.push(cellTexts.join(" | "));
      } else {
        const runs = tok.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? [];
        const pText = runs
          .map((r) => decodeXmlEntities(r.replace(/<[^>]+>/g, "")))
          .join("")
          .replace(/\s+/g, " ")
          .trim();
        if (pText) lines.push(pText);
      }
    }
  } else {
    const paras = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
    for (const p of paras) {
      const runs = p.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) ?? [];
      const pText = runs
        .map((r) => decodeXmlEntities(r.replace(/<[^>]+>/g, "")))
        .join("")
        .replace(/\s+/g, " ")
        .trim();
      if (pText) lines.push(pText);
    }
  }

  const text = truncateText(lines.join("\n"));
  const summary =
    lines.length > 0 ? `Word · ${lines.length} 段/行` : "Word · 未检测到文字";
  return { text, summary };
}

function extractLightweightPdfText(bytes: Uint8Array): { text: string; summary: string } {
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(bytes);
  // Extract literal strings inside PDF text operators (Tj/TJ)
  const matches = raw.match(/\(([^()\\]{2,120})\)\s*(?:Tj|'|")/g) ?? [];
  const pieces = matches
    .map((m) => {
      const inner = m.slice(1, m.lastIndexOf(")"));
      return inner.replace(/[^\x20-\x7E\u4e00-\u9fff]+/g, " ").trim();
    })
    .filter((s) => s.length >= 2 && /[A-Za-z0-9]/.test(s));

  const joined = truncateText(pieces.join("\n"));
  if (joined.length >= 15) {
    return { text: joined, summary: `PDF · 提取约 ${joined.length} 字符` };
  }
  return {
    text: "[PDF 文件可能为扫描图片或压缩编码，未能直接提取纯文本；请补充截图、Excel 或直接粘贴文字]",
    summary: "PDF · 建议附截图或 Excel",
  };
}

async function readImageAsDataUrl(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取图片失败"));
    reader.readAsDataURL(file);
  });

  if (file.size <= 1.2 * 1024 * 1024 || typeof document === "undefined") {
    return dataUrl;
  }

  // Downscale oversized images in browser to keep API payload lean
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function parseChatFiles(files: File[]): Promise<ChatAttachment[]> {
  if (files.length > MAX_FILES) {
    throw new Error(`单次最多上传 ${MAX_FILES} 个文件`);
  }

  const results: ChatAttachment[] = [];

  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error(`文件「${file.name}」超过 8MB 限制`);
    }
    const lower = file.name.toLowerCase();
    const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    if (/\.(xlsx|xls|csv|ods)$/.test(lower)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { text, summary } = parseExcelBytes(bytes, file.name);
      results.push({
        id,
        name: file.name,
        kind: "EXCEL",
        mimeType: file.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        sizeBytes: file.size,
        extractedText: text,
        summary,
      });
    } else if (/\.docx$/.test(lower)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { text, summary } = await parseDocxBytes(bytes);
      results.push({
        id,
        name: file.name,
        kind: "WORD",
        mimeType: file.type || "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        sizeBytes: file.size,
        extractedText: text,
        summary,
      });
    } else if (/\.doc$/.test(lower)) {
      throw new Error(`「${file.name}」为旧版 .doc 格式，请先另存为 .docx、Excel 或 .txt 后再上传`);
    } else if (
      file.type.startsWith("image/") ||
      /\.(png|jpg|jpeg|webp|gif|bmp)$/.test(lower)
    ) {
      const imageDataUrl = await readImageAsDataUrl(file);
      results.push({
        id,
        name: file.name,
        kind: "IMAGE",
        mimeType: file.type || "image/jpeg",
        sizeBytes: file.size,
        extractedText: `[图片文件: ${file.name}] 请识别图中的产品型号、管径、数量或配置要求。`,
        summary: `图片 · ${Math.max(1, Math.round(file.size / 1024))} KB`,
        imageDataUrl,
      });
    } else if (/\.pdf$/.test(lower)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { text, summary } = extractLightweightPdfText(bytes);
      results.push({
        id,
        name: file.name,
        kind: "PDF",
        mimeType: file.type || "application/pdf",
        sizeBytes: file.size,
        extractedText: text,
        summary,
      });
    } else if (
      file.type.startsWith("text/") ||
      /\.(txt|md|json|xml|tsv|log|yaml|yml)$/.test(lower)
    ) {
      const rawText = truncateText(await file.text());
      const lineCount = rawText ? rawText.split(/\r?\n/).length : 0;
      results.push({
        id,
        name: file.name,
        kind: "TEXT",
        mimeType: file.type || "text/plain",
        sizeBytes: file.size,
        extractedText: rawText,
        summary: `文本 · ${lineCount} 行`,
      });
    } else {
      const raw = await file.text().catch(() => "");
      const printable = raw.replace(/[^\x20-\x7E\r\n\t\u4e00-\u9fff]/g, "").trim();
      results.push({
        id,
        name: file.name,
        kind: "OTHER",
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        extractedText:
          printable.length > 10
            ? truncateText(printable)
            : `[附件: ${file.name}] 该文件为二进制格式，未能提取文本，请补充描述或使用 Excel/Word/TXT。`,
        summary: `文件 · ${Math.max(1, Math.round(file.size / 1024))} KB`,
      });
    }
  }

  return results;
}
