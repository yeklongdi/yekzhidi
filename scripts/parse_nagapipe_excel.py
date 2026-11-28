import hashlib
import json
import os
import re
import sys
from pathlib import Path
import openpyxl

sys.stdout.reconfigure(encoding="utf-8")

ROOT_DIR = Path(__file__).resolve().parent.parent
DEFAULT_EXCEL = ROOT_DIR.parent / "nagapipe水管 ai——叶智帝" / "水管资料.xlsx"
OUTPUT_JSON = ROOT_DIR / "data" / "nagapipe-products.json"
AUDIT_JSON = ROOT_DIR / "data" / "parse-audit.json"
IMAGES_DIR = ROOT_DIR / "public" / "uploads" / "products"

SKIP_TEXT_PATTERNS = [
    "naga pipe",
    "nagapipe.com",
    "date:",
    "date :",
    "remark:",
    "lot 256",
    "tel :",
    "fax:",
    "email:",
    "prices are subject to change",
]


def slugify(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", text.strip()).strip("-").lower()
    return s or "item"


def clean_str(val) -> str:
    if val is None:
        return ""
    return " ".join(str(val).replace("\xa0", " ").split()).strip()


def is_footer_or_banner(text: str) -> bool:
    low = text.lower()
    return any(p in low for p in SKIP_TEXT_PATTERNS)


def parse_price_and_packing(val) -> tuple[float | None, str, str | None]:
    """
    Handles:
      2.3 -> (2.3, "", None)
      "2.30 (200)" -> (2.3, "200", None)
      "80.00/Lth" -> (80.0, "Lth", None)
      "8.00*" -> (8.0, "", None)
      "540.00/1,080.00" -> (540.0, "coil 50/100m", None)
      "-" -> (None, "", None)
    """
    if val is None:
        return None, "", None
    if isinstance(val, (int, float)):
        num = float(val)
        if num < 0:
            return None, str(abs(int(num))), f"negative_num:{val}"
        return round(num, 2), "", None

    s = clean_str(val)
    if not s or s in {"-", "—", "N/A", "NA", "*"}:
        return None, "", None

    # e.g. "2.30 (200)" or "0.90 ( 50)"
    m_pack = re.match(r"^\$?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*\(\s*([^)]+)\s*\)$", s)
    if m_pack:
        price = float(m_pack.group(1).replace(",", ""))
        pack = clean_str(m_pack.group(2))
        return round(price, 2), pack, None

    # e.g. "80.00/Lth"
    m_slash = re.match(r"^([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*/\s*([A-Za-z]+)$", s)
    if m_slash:
        price = float(m_slash.group(1).replace(",", ""))
        return round(price, 2), m_slash.group(2), None

    # e.g. "540.00/1,080.00" or "14.50/19.50"
    m_dual = re.match(r"^([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*/\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)$", s)
    if m_dual:
        price = float(m_dual.group(1).replace(",", ""))
        return round(price, 2), f"alt RM {m_dual.group(2)}", None

    # e.g. "8.00*" or "RM 12.50"
    m_num = re.match(r"^(?:RM\s*)?(-?[0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\*?$", s, re.I)
    if m_num:
        num = float(m_num.group(1).replace(",", ""))
        if num < 0:
            return None, str(abs(int(num))), f"negative_num:{s}"
        return round(num, 2), "", None

    return None, "", None


def infer_sheet_meta(sheet_name: str, ws) -> dict:
    s_low = sheet_name.lower()
    if s_low.startswith("pp-r"):
        category, brand, material = "PP-R", "GEORG FISCHER (+GF+)", "PP-R"
    elif s_low.startswith("buteline"):
        category, brand, material = "Buteline", "Buteline", "PE / PB"
    elif s_low.startswith("hansen"):
        category, brand, material = "Hansen", "Hansen / Vinilon", "HDPE / PE-RT"
    elif s_low.startswith("hdpe"):
        category, brand, material = "HDPE", "WEIDASAR / MTN", "HDPE / PP"
    elif "electro" in s_low:
        category, brand, material = "Electrofusion", "GEORG FISCHER (+GF+) ELGEF Plus", "PE 100"
    elif s_low.startswith("pvc"):
        category, brand, material = "PVC", "Naga Pipe", "uPVC"
    elif s_low.startswith("upvc") or s_low.startswith("besstem"):
        category, brand, material = "uPVC", "Besstem / Naga Pipe" if "besstem" in s_low else "Naga Pipe", "uPVC"
    elif s_low.startswith("abs"):
        category, brand, material = "ABS", "Naga Pipe", "ABS"
    elif s_low.startswith("pp-"):
        category, brand, material = "PP Chemical", "Naga Pipe", "Polypropylene (Black)"
    elif s_low.startswith("copper"):
        category, brand, material = "Copper", "UK / Australia", "Copper / Gunmetal"
    elif s_low.startswith("brass"):
        category, brand, material = "Brass", "Naga Pipe", "Brass"
    elif "easy press" in s_low:
        category, brand, material = "Easy-PRESS", "Easy-PRESS", "Thermoplastic"
    else:
        category, brand, material = "General", "Naga Pipe", ""

    header_lines = []
    for r in range(1, min(14, ws.max_row + 1)):
        row_txt = " ".join(clean_str(ws.cell(r, c).value) for c in range(1, min(12, ws.max_column + 1))).strip()
        if row_txt and not is_footer_or_banner(row_txt):
            header_lines.append(row_txt)

    header_blob = " | ".join(header_lines)
    if "weidasar" in header_blob.lower():
        brand = "WEIDASAR"
    elif "mtn" in header_blob.lower():
        brand = "MTN"
    elif "+gf+" in header_blob.lower() or "georg fischer" in header_blob.lower():
        brand = "GEORG FISCHER (+GF+)"
    elif "besstem" in s_low:
        brand = "Besstem"

    standards = re.findall(
        r"(?:BS\s*[0-9]+(?:\s*Part\s*[0-9]+|-[0-9]+)?|MS\s*[0-9]+|DIN\s*[0-9]+|AS\s*[0-9]+|CNS\s*[0-9]+\s*K\s*[0-9]+|EN\s*1057|PN\s*[0-9.]+|SDR\s*[0-9]+)",
        header_blob,
        flags=re.I,
    )
    standard = ", ".join(dict.fromkeys(clean_str(x) for x in standards))

    return {
        "category": category,
        "brand": brand,
        "material": material,
        "standard": standard,
        "header_blob": header_blob[:300],
    }


def extract_images(wb) -> tuple[dict[str, list[dict]], dict]:
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    # Remove old extracted files cleanly
    for old in IMAGES_DIR.glob("*"):
        if old.is_file():
            old.unlink()

    all_imgs = []
    hash_sheets: dict[str, set[str]] = {}
    for sname in wb.sheetnames:
        if sname.strip().lower() == "sheet1":
            continue
        ws = wb[sname]
        for idx, img in enumerate(getattr(ws, "_images", [])):
            try:
                raw = img._data()
            except Exception:
                continue
            md5 = hashlib.md5(raw).hexdigest()
            hash_sheets.setdefault(md5, set()).add(sname)
            anchor = img.anchor
            row = getattr(getattr(anchor, "_from", None), "row", 0) or 0
            col = getattr(getattr(anchor, "_from", None), "col", 0) or 0
            w = getattr(img, "width", 0) or 0
            h = getattr(img, "height", 0) or 0
            fmt = (getattr(img, "format", None) or "png").lower()
            if fmt == "jpeg":
                fmt = "jpg"
            all_imgs.append(
                {
                    "sheet": sname,
                    "idx": idx,
                    "md5": md5,
                    "raw": raw,
                    "row": row,
                    "col": col,
                    "w": w,
                    "h": h,
                    "fmt": fmt,
                }
            )

    # Filter out repeated header/logo banners
    repeated_hashes = {md5 for md5, sheets in hash_sheets.items() if len(sheets) >= 3}

    sheet_images: dict[str, list[dict]] = {}
    saved_by_hash: dict[str, str] = {}
    total_raw = len(all_imgs)
    skipped_logos = 0
    unique_saved = 0

    for item in all_imgs:
        is_wide_top = item["row"] <= 2 and item["h"] > 0 and (item["w"] / item["h"]) > 2.6
        if item["md5"] in repeated_hashes or is_wide_top:
            skipped_logos += 1
            continue

        if item["md5"] in saved_by_hash:
            web_path = saved_by_hash[item["md5"]]
        else:
            fname = f"{slugify(item['sheet'])}_{item['idx']}.{item['fmt']}"
            fpath = IMAGES_DIR / fname
            fpath.write_bytes(item["raw"])
            web_path = f"/uploads/products/{fname}"
            saved_by_hash[item["md5"]] = web_path
            unique_saved += 1

        sheet_images.setdefault(item["sheet"], []).append(
            {"row": item["row"] + 1, "col": item["col"] + 1, "path": web_path}
        )

    return sheet_images, {
        "totalEmbeddedImages": total_raw,
        "skippedLogoOrBannerImages": skipped_logos,
        "uniqueProductImagesSaved": unique_saved,
    }


def nearest_image(sheet_imgs: list[dict], row: int, col: int) -> str | None:
    if not sheet_imgs:
        return None
    best = min(
        sheet_imgs,
        key=lambda im: abs(im["row"] - row) * 2 + abs(im["col"] - col) * 4,
    )
    return best["path"]


def build_product(
    meta: dict,
    sheet_name: str,
    row: int,
    col: int,
    sheet_imgs: list[dict],
    sub_cat: str,
    name: str,
    size_spec: str,
    price: float | None,
    packing: str = "",
    code: str = "",
    price_unit: str = "pc",
    extra: dict | None = None,
) -> dict:
    return {
        "rawCode": clean_str(code),
        "name": clean_str(name),
        "category": meta["category"],
        "subCategory": clean_str(sub_cat),
        "brand": meta["brand"],
        "standard": meta["standard"],
        "material": meta["material"],
        "sizeSpec": clean_str(size_spec),
        "finish": "",
        "roughInSpec": "",
        "requiredAccessories": "",
        "packing": clean_str(packing),
        "unitPriceRm": price,
        "priceUnit": price_unit,
        "stockStatus": "IN_STOCK",
        "description": meta["header_blob"],
        "imagePath": nearest_image(sheet_imgs, row, col),
        "sourceSheet": sheet_name,
        "extraJson": json.dumps(extra or {}, ensure_ascii=False),
    }


def parse_paired_blocks(ws, sheet_name: str, meta: dict, sheet_imgs: list[dict]) -> list[dict]:
    """
    Handles sheets with 1, 2, or 3 side-by-side tables and stacked sub-sections, e.g.:
    PP-R-01..04, Buteline-01..02, Hansen-01..03, Electro Fusion-01..04,
    PVC-01..04, uPVC-01..04, HDPE-02..04, HDPE-06, HDPE-08,
    Besstem-35, PP-38..41, Copper-1..2, BRASS-1, Easy press.
    """
    items = []
    # Find header rows per block or parse row-by-row using detected column schemas
    max_r, max_c = ws.max_row, ws.max_column

    # Detect block start columns on each row that looks like a column header row
    active_blocks: list[dict] = []

    def is_header_row(r: int) -> list[dict]:
        row_cells = {c: clean_str(ws.cell(r, c).value) for c in range(1, max_c + 1)}
        # Find price columns: header contains RM or Unit Price or U.Price or Packing/Code/Size
        blocks = []
        price_cols = [
            c
            for c, v in row_cells.items()
            if re.search(r"(\(rm\)|u\.?\s*price|unit\s*price|^rm$|per\s*5\.8m|per\s*6m|per\s*meter)", v, re.I)
        ]
        if not price_cols:
            return []
        for idx, pcol in enumerate(price_cols):
            prev_pcol = price_cols[idx - 1] if idx > 0 else 0
            c_start = prev_pcol + 1
            c_end = pcol
            # Inspect headers in [c_start, c_end] across rows r-1..r+1
            col_roles = {}
            sub_cat = ""
            for cc in range(c_start, c_end + 1):
                h_txt = " ".join(
                    clean_str(ws.cell(rr, cc).value)
                    for rr in range(max(1, r - 2), min(max_r, r + 1) + 1)
                ).strip()
                h_cur = row_cells.get(cc, "")
                if cc == pcol:
                    col_roles["price"] = cc
                elif re.search(r"^(code|model|cat\s*no)$", h_cur, re.I):
                    col_roles["code"] = cc
                elif re.search(r"(packing|^sp$|polybag|carton|nos/per)", h_cur, re.I):
                    col_roles.setdefault("packing", cc)
                elif re.search(r"(size|nominal|^d$|^d\s*x\s*s$|^dxs$|d-d1|d-r|d-rp|^mm$|^in$|inch)", h_cur, re.I):
                    col_roles.setdefault("size", cc)
                elif not sub_cat and h_cur and not re.search(r"description|rating|backing", h_cur, re.I):
                    sub_cat = h_cur

            # Check row above for block title (like "Equal Socket", "BRASS ELBOW", "Pipe PN10")
            for rr in range(max(1, r - 3), r + 1):
                for cc in range(c_start, c_end + 1):
                    val = clean_str(ws.cell(rr, cc).value)
                    if (
                        val
                        and not is_footer_or_banner(val)
                        and not re.search(r"^(code|model|cat\s*no|size|sizes|mm|inch|in|packing|sp|u\.?price|unit price|\(rm\)|description)$", val, re.I)
                        and len(val) <= 48
                    ):
                        sub_cat = val
                        break

            if "price" in col_roles:
                blocks.append(
                    {
                        "start": c_start,
                        "end": c_end,
                        "roles": col_roles,
                        "sub_cat": sub_cat or sheet_name,
                    }
                )
        return blocks

    current_section_label: dict[int, str] = {}

    for r in range(1, max_r + 1):
        row_vals = {c: clean_str(ws.cell(r, c).value) for c in range(1, max_c + 1)}
        non_empty = {c: v for c, v in row_vals.items() if v}
        if not non_empty:
            continue
        full_line = " ".join(non_empty.values())
        if is_footer_or_banner(full_line):
            continue

        detected = is_header_row(r)
        if detected:
            active_blocks = detected
            current_section_label = {i: b["sub_cat"] for i, b in enumerate(active_blocks)}
            continue

        if not active_blocks:
            continue

        # Parse each active block in row r
        for b_idx, blk in enumerate(active_blocks):
            roles = blk["roles"]
            p_col = roles["price"]
            raw_price = ws.cell(r, p_col).value
            price, pack_from_price, anom = parse_price_and_packing(raw_price)

            # Update sub-section label if a non-numeric title appears in the block without price
            blk_cells = [(c, row_vals[c]) for c in range(blk["start"], blk["end"] + 1) if row_vals[c]]
            if price is None and len(blk_cells) == 1:
                txt = blk_cells[0][1]
                if len(txt) > 2 and not re.match(r"^[-0-9.()/\s]+$", txt):
                    if not re.search(r"^(4m/length|\(for cold|\(for hot|blue stripe|red stripe|length|mm|inch)$", txt, re.I):
                        current_section_label[b_idx] = txt
                continue

            if price is None:
                continue

            code_val = row_vals.get(roles.get("code", -1), "")
            size_val = row_vals.get(roles.get("size", -1), "")
            pack_val = row_vals.get(roles.get("packing", -1), "") or pack_from_price

            # Fallback size/code discovery within block columns
            if not size_val:
                for c in range(blk["start"], blk["end"]):
                    if c in (roles.get("code"), roles.get("packing"), p_col):
                        continue
                    v = row_vals.get(c, "")
                    if v and not is_footer_or_banner(v):
                        size_val = v
                        break

            # Combine mm + inch if adjacent columns
            if roles.get("size") and roles["size"] + 1 < p_col:
                next_v = row_vals.get(roles["size"] + 1, "")
                if next_v and '"' in next_v and next_v not in size_val:
                    size_val = f"{size_val}mm ({next_v})" if size_val.isdigit() else f"{size_val} {next_v}"

            if not size_val and not code_val:
                continue

            sub_cat = current_section_label.get(b_idx) or blk["sub_cat"] or sheet_name
            display_name = f"{meta['category']} {sub_cat} {size_val}".strip()
            if code_val and code_val not in display_name:
                display_name = f"{display_name} ({code_val})"

            items.append(
                build_product(
                    meta=meta,
                    sheet_name=sheet_name,
                    row=r,
                    col=blk["start"],
                    sheet_imgs=sheet_imgs,
                    sub_cat=sub_cat,
                    name=display_name,
                    size_spec=size_val or code_val,
                    price=price,
                    packing=pack_val,
                    code=code_val,
                    extra={"anomaly": anom} if anom else None,
                )
            )

    return items


def parse_matrix_sheet(ws, sheet_name: str, meta: dict, sheet_imgs: list[dict]) -> list[dict]:
    """
    Handles matrix-style sheets where rows are sizes (or fitting types) and columns are fitting types (or sizes):
    HDPE-05, HDPE-07, PVC-05, PVC-06, PVC-07, PVC-08, uPVC-34, ABS-01, ABS-02, Copper-3, Copper-4.
    """
    items = []
    s_low = sheet_name.lower()
    max_r, max_c = ws.max_row, ws.max_column

    if s_low == "pvc-05":
        # Rows 9-10 give sizes across cols 2..12
        sizes = []
        for c in range(2, max_c + 1):
            inch_v = clean_str(ws.cell(9, c).value)
            mm_v = clean_str(ws.cell(10, c).value)
            if inch_v or mm_v:
                sizes.append((c, f"{mm_v} ({inch_v})".strip()))
        cur_type = ""
        for r in range(12, max_r + 1):
            lbl = clean_str(ws.cell(r, 1).value)
            if is_footer_or_banner(lbl):
                continue
            # Check if this row has positive prices
            row_prices = [parse_price_and_packing(ws.cell(r, c).value) for c, _ in sizes]
            has_pos = any(p is not None for p, _, _ in row_prices)
            has_neg_only = not has_pos and any(anom and "negative" in anom for _, _, anom in row_prices)
            if lbl and not has_neg_only:
                cur_type = lbl if not cur_type or has_pos else f"{cur_type} {lbl}"
            if has_pos:
                next_r = r + 1
                for idx, (c, sz) in enumerate(sizes):
                    price, _, _ = row_prices[idx]
                    if price is None:
                        continue
                    pack_val = ""
                    extra = {}
                    if next_r <= max_r:
                        _, np_pack, np_anom = parse_price_and_packing(ws.cell(next_r, c).value)
                        if np_pack:
                            pack_val = f"{np_pack}/bag"
                        if np_anom:
                            extra["cleanedPacking"] = np_anom
                    items.append(
                        build_product(
                            meta,
                            sheet_name,
                            r,
                            c,
                            sheet_imgs,
                            cur_type or "PVC Fitting",
                            f"PVC {cur_type} {sz}".strip(),
                            sz,
                            price,
                            packing=pack_val,
                            extra=extra,
                        )
                    )
        return items

    if s_low == "hdpe-05":
        # Two stacked matrix blocks: rows 11-26 and rows 31-45; cols (2,3),(4,5),...,(12,13)
        blocks = [
            (11, 14, 27),
            (31, 34, max_r + 1),
        ]
        for hdr_r, start_r, end_r in blocks:
            col_defs = []
            for c in range(2, 14, 2):
                title = " ".join(clean_str(ws.cell(rr, c).value) for rr in (hdr_r, hdr_r + 1)).strip()
                if title:
                    col_defs.append((c, c + 1, title))
            for r in range(start_r, min(end_r, max_r + 1)):
                sz = clean_str(ws.cell(r, 1).value)
                if not sz or is_footer_or_banner(sz):
                    continue
                for pcs_c, rm_c, title in col_defs:
                    price, _, _ = parse_price_and_packing(ws.cell(r, rm_c).value)
                    if price is None:
                        continue
                    pcs = clean_str(ws.cell(r, pcs_c).value)
                    items.append(
                        build_product(
                            meta,
                            sheet_name,
                            r,
                            rm_c,
                            sheet_imgs,
                            title,
                            f"MTN PP Compression {title} {sz}",
                            sz,
                            price,
                            packing=pcs,
                        )
                    )
        return items

    if s_low == "hdpe -07":
        col_titles = {
            2: "90° Bend",
            3: "45° Bend",
            4: "Equal Tee",
            5: "Short Collar Stub End",
            6: "Long Collar Stub End",
            7: "Backing Ring",
        }
        for r in range(18, max_r + 1):
            sz = clean_str(ws.cell(r, 1).value)
            if not sz or is_footer_or_banner(sz):
                continue
            for c, title in col_titles.items():
                if c == 7:
                    # Col 7 in HDPE-07 is Backing Ring ID (mm)
                    continue
                price, _, _ = parse_price_and_packing(ws.cell(r, c).value)
                if price is None:
                    continue
                items.append(
                    build_product(
                        meta,
                        sheet_name,
                        r,
                        c,
                        sheet_imgs,
                        title,
                        f"HDPE Butt Fusion {title} {sz}mm",
                        f"{sz}mm",
                        price,
                    )
                )
        return items

    if s_low in ("copper-3", "copper-4"):
        # Find row with ART codes
        art_row = None
        for r in range(1, max_r + 1):
            if any("ART" in clean_str(ws.cell(r, c).value).upper() for c in range(2, max_c + 1)):
                art_row = r
                break
        if art_row:
            col_names = {}
            for c in range(2, max_c + 1):
                art = clean_str(ws.cell(art_row, c).value)
                desc = " ".join(clean_str(ws.cell(rr, c).value) for rr in range(max(1, art_row - 5), art_row)).strip()
                if art or desc:
                    col_names[c] = (art, desc or f"Copper Fitting {art}")
            r = art_row + 1
            while r <= max_r:
                sz = clean_str(ws.cell(r, 1).value)
                if sz and not is_footer_or_banner(sz):
                    # Check if prices are on this row or next row (Copper-4 alternates sub-sizes & prices)
                    same_row_has_price = any(parse_price_and_packing(ws.cell(r, c).value)[0] is not None for c in col_names)
                    for c, (art, desc) in col_names.items():
                        if same_row_has_price:
                            price, pack, _ = parse_price_and_packing(ws.cell(r, c).value)
                            sub_sz = sz
                        else:
                            sub = clean_str(ws.cell(r, c).value)
                            price, pack, _ = parse_price_and_packing(ws.cell(r + 1, c).value if r + 1 <= max_r else None)
                            sub_sz = f"{sz} {sub}".strip()
                        if price is not None:
                            items.append(
                                build_product(
                                    meta,
                                    sheet_name,
                                    r,
                                    c,
                                    sheet_imgs,
                                    desc,
                                    f"{desc} {sub_sz}".strip(),
                                    sub_sz,
                                    price,
                                    packing=pack,
                                    code=art,
                                )
                            )
                    r += 1 if same_row_has_price else 2
                else:
                    r += 1
            if items:
                return items

    # Generic matrix sheets: PVC-06, PVC-07, PVC-08, uPVC-34, ABS-01, ABS-02
    # Detect header row containing Nominal Sizes / mm / Sizes
    hdr_rows = []
    for r in range(1, max_r + 1):
        row_txt = " ".join(clean_str(ws.cell(r, c).value) for c in range(1, max_c + 1))
        if re.search(r"(nominal\s*sizes|^mm\s+inch|90\s*°\s*elbow|p/t\s*socket|sweep\s*bend|pn\s*12)", row_txt, re.I):
            hdr_rows.append(r)

    if hdr_rows:
        # Build blocks from each header row
        for idx, hr in enumerate(hdr_rows):
            end_r = hdr_rows[idx + 1] if idx + 1 < len(hdr_rows) else max_r + 1
            start_col = 3 if clean_str(ws.cell(hr, 2).value).lower() in {"in", "inch", "(inch)"} else 2
            col_titles = {}
            for c in range(start_col, max_c + 1):
                title = " ".join(
                    clean_str(ws.cell(rr, c).value)
                    for rr in range(max(1, hr - 2), hr + 2)
                    if clean_str(ws.cell(rr, c).value) and not is_footer_or_banner(clean_str(ws.cell(rr, c).value))
                ).strip()
                # Clean out noise
                title = re.sub(r"\b(JIS\s*10K|Description)\b", "", title, flags=re.I).strip()
                if title:
                    col_titles[c] = title

            for r in range(hr + 1, end_r):
                c1 = clean_str(ws.cell(r, 1).value)
                c2 = clean_str(ws.cell(r, 2).value) if start_col == 3 else ""
                if not c1 or is_footer_or_banner(c1):
                    continue
                if re.search(r"^(mm|in|inch|class|jis|nominal)", c1, re.I):
                    continue
                sz = f"{c1}mm ({c2})".strip() if (c1.isdigit() and c2) else (f"{c1} {c2}".strip() if c2 else c1)
                for c, title in col_titles.items():
                    price, pack, anom = parse_price_and_packing(ws.cell(r, c).value)
                    if price is None:
                        continue
                    items.append(
                        build_product(
                            meta,
                            sheet_name,
                            r,
                            c,
                            sheet_imgs,
                            title,
                            f"{meta['category']} {title} {sz}".strip(),
                            sz,
                            price,
                            packing=pack,
                            extra={"anomaly": anom} if anom else None,
                        )
                    )
    return items


def parse_hdpe_01(ws, sheet_name: str, meta: dict, sheet_imgs: list[dict]) -> list[dict]:
    """HDPE-01 has OD in col 1 and PE80/PE100 columns under PN ratings."""
    items = []
    # Scan for price rows below row 35 or wherever Unit Price / RM appears
    price_hdr_r = None
    for r in range(1, ws.max_row + 1):
        row_txt = " ".join(clean_str(ws.cell(r, c).value) for c in range(1, ws.max_column + 1))
        if re.search(r"(unit\s*price|rm/m|\(rm\)|pn\s*6|pn\s*8|pn\s*10|pn\s*12\.5|pn\s*16)", row_txt, re.I) and r > 20:
            price_hdr_r = r
            break

    if not price_hdr_r:
        # Fallback: inspect rows 45..max_row for numeric price matrices
        for r in range(35, ws.max_row + 1):
            c1 = clean_str(ws.cell(r, 1).value)
            if c1.isdigit() and int(c1) >= 16:
                for c in range(2, ws.max_column + 1):
                    price, _, _ = parse_price_and_packing(ws.cell(r, c).value)
                    if price is not None:
                        pn_label = clean_str(ws.cell(max(1, r - 2), c).value) or f"Col {c}"
                        items.append(
                            build_product(
                                meta,
                                sheet_name,
                                r,
                                c,
                                sheet_imgs,
                                f"HDPE Pipe {pn_label}",
                                f"WEIDASAR HDPE Pipe OD {c1}mm {pn_label}",
                                f"{c1}mm",
                                price,
                                price_unit="meter",
                            )
                        )
        return items

    col_labels = {}
    for c in range(2, ws.max_column + 1):
        lbl = " ".join(
            clean_str(ws.cell(rr, c).value)
            for rr in range(max(1, price_hdr_r - 2), min(ws.max_row, price_hdr_r + 1) + 1)
        ).strip()
        if lbl:
            col_labels[c] = lbl

    for r in range(price_hdr_r + 1, ws.max_row + 1):
        od = clean_str(ws.cell(r, 1).value)
        if not od or is_footer_or_banner(od) or not re.match(r"^[0-9]+", od):
            continue
        for c, lbl in col_labels.items():
            price, _, _ = parse_price_and_packing(ws.cell(r, c).value)
            if price is not None:
                items.append(
                    build_product(
                        meta,
                        sheet_name,
                        r,
                        c,
                        sheet_imgs,
                        lbl,
                        f"WEIDASAR HDPE Pipe OD {od}mm ({lbl})",
                        f"{od}mm",
                        price,
                        price_unit="meter",
                    )
                )
    return items


def parse_hansen_03(ws, sheet_name: str, meta: dict, sheet_imgs: list[dict]) -> list[dict]:
    items = []
    cur_section = "Bush"
    for r in range(1, ws.max_row + 1):
        c1 = clean_str(ws.cell(r, 1).value)
        code = clean_str(ws.cell(r, 2).value)
        sz = clean_str(ws.cell(r, 3).value)
        p_bag = clean_str(ws.cell(r, 4).value)
        p_ctn = clean_str(ws.cell(r, 5).value)
        price, _, _ = parse_price_and_packing(ws.cell(r, 6).value)
        if c1 and not is_footer_or_banner(c1) and price is None and not code:
            cur_section = c1
            continue
        if c1 and not is_footer_or_banner(c1) and price is not None:
            cur_section = c1
        if price is not None and (code or sz):
            packing = f"{p_bag}/{p_ctn}" if (p_bag or p_ctn) else ""
            items.append(
                build_product(
                    meta,
                    sheet_name,
                    r,
                    2,
                    sheet_imgs,
                    cur_section,
                    f"Hansen {cur_section} {sz or code} ({code})".strip(),
                    sz or code,
                    price,
                    packing=packing.strip("/"),
                    code=code,
                )
            )
    return items


def parse_hdpe_08(ws, sheet_name: str, meta: dict, sheet_imgs: list[dict]) -> list[dict]:
    items = []
    # Pairs: (1, 2, "Reducer"), (3, 4, "Reducer"), (6, 7, "End Cap")
    pairs = [(1, 2, "Reducer"), (3, 4, "Reducer"), (6, 7, "End Cap")]
    for r in range(14, ws.max_row + 1):
        for sz_col, pr_col, sub_cat in pairs:
            sz = clean_str(ws.cell(r, sz_col).value)
            if not sz or is_footer_or_banner(sz):
                continue
            price, _, _ = parse_price_and_packing(ws.cell(r, pr_col).value)
            if price is not None:
                items.append(
                    build_product(
                        meta,
                        sheet_name,
                        r,
                        sz_col,
                        sheet_imgs,
                        sub_cat,
                        f"HDPE Butt Fusion {sub_cat} {sz}mm",
                        f"{sz}mm" if "mm" not in sz.lower() else sz,
                        price,
                    )
                )
    return items


def main():
    excel_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_EXCEL
    if not excel_path.exists():
        print(f"ERROR: Excel file not found: {excel_path}", file=sys.stderr)
        sys.exit(1)

    wb = openpyxl.load_workbook(excel_path, data_only=True)
    sheet_images, img_stats = extract_images(wb)

    matrix_sheets = {
        "hdpe-05",
        "hdpe -07",
        "pvc-05",
        "pvc -06",
        "pvc -07",
        "pvc -08",
        "upvc-34",
        "abs -01",
        "abs-02",
        "copper-3",
        "copper-4",
    }

    all_products = []
    audit_sheets = {}
    seen_skus: dict[str, int] = {}

    for sname in wb.sheetnames:
        if sname.strip().lower() == "sheet1":
            continue
        ws = wb[sname]
        meta = infer_sheet_meta(sname, ws)
        imgs = sheet_images.get(sname, [])

        s_low = sname.lower()
        if s_low == "hdpe -01":
            parsed = parse_hdpe_01(ws, sname, meta, imgs)
            if not parsed:
                parsed = parse_paired_blocks(ws, sname, meta, imgs)
        elif s_low == "hansen-03":
            parsed = parse_hansen_03(ws, sname, meta, imgs)
        elif s_low == "hdpe -08":
            parsed = parse_hdpe_08(ws, sname, meta, imgs)
        elif s_low in matrix_sheets:
            parsed = parse_matrix_sheet(ws, sname, meta, imgs)
        else:
            parsed = parse_paired_blocks(ws, sname, meta, imgs)
            if not parsed:
                parsed = parse_matrix_sheet(ws, sname, meta, imgs)

        # Assign unique deterministic SKUs
        sheet_slug = slugify(sname).upper()
        for seq, prod in enumerate(parsed, 1):
            raw_code = prod.pop("rawCode", "")
            base_sku = re.sub(r"\s+", "-", raw_code.strip()) if raw_code else f"NP-{sheet_slug}-{seq:03d}"
            base_sku = re.sub(r"[^A-Za-z0-9._/-]", "", base_sku) or f"NP-{sheet_slug}-{seq:03d}"
            if base_sku in seen_skus:
                seen_skus[base_sku] += 1
                sku = f"{base_sku}-{seen_skus[base_sku]}"
            else:
                seen_skus[base_sku] = 1
                sku = base_sku
            prod["sku"] = sku
            all_products.append(prod)

        audit_sheets[sname] = {
            "category": meta["category"],
            "brand": meta["brand"],
            "parsedCount": len(parsed),
            "productImagesMatched": len(imgs),
        }

    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_JSON.write_text(json.dumps(all_products, ensure_ascii=False, indent=2), encoding="utf-8")

    zero_sheets = [k for k, v in audit_sheets.items() if v["parsedCount"] == 0]
    audit_summary = {
        "excelFile": str(excel_path),
        "totalDataSheets": len(audit_sheets),
        "totalProductsParsed": len(all_products),
        "zeroRowSheets": zero_sheets,
        "imageStats": img_stats,
        "sheets": audit_sheets,
    }
    AUDIT_JSON.write_text(json.dumps(audit_summary, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Parsed {len(all_products)} products across {len(audit_sheets)} sheets.")
    print(f"Images: {img_stats}")
    print(f"Zero-row sheets: {zero_sheets}")


if __name__ == "__main__":
    main()
