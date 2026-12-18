"""Parse and ingest ICAR-En-Kharif-Agro-Advisories-for-Farmers-2025-155-177.pdf
(via parser.cli output) into output/batches_final/ and output/crops_catalog.json.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from ingest.sentence_inference import format_catalog_tips

RAW_PARSED_MD = Path("output/batches/ICAR-En-Kharif-Agro-Advisories-for-Farmers-2025-155-177_p001_023.md")
FINAL_MD = Path("output/batches_final/ICAR-En-Kharif-Agro-Advisories-for-Farmers-2025-155-177.md")
CATALOG_PATH = Path("output/crops_catalog.json")
SOURCE_PDF = "ICAR-En-Kharif-Agro-Advisories-for-Farmers-2025-155-177.pdf"
SOURCE_TITLE = "ICAR Kharif Agro-Advisories for Farmers 2025"

REGION_HEADERS: dict[str, tuple[str, str]] = {
    "VIDARBHA REGION": ("vidarbha", "Vidarbha"),
    "MARATHWADA REGION": ("marathwada", "Marathwada"),
    "WESTERN MAHARASHTRA": ("western_maharashtra", "Western Maharashtra"),
    "KHANDESH/ NORTHERN MAHARASHTRA": ("khandesh", "Khandesh / Northern Maharashtra"),
    "KONKAN REGION": ("konkan", "Konkan"),
}

# Section/boundary headers that end a crop block without starting a catalog crop.
STOP_HEADERS = {
    "CEREALS CROPS", "CEREAL CROPS", "COMMERCIAL CROPS", "PULSES", "PULSE CROPS",
    "FRUIT CROPS", "FRUIT & VEGETABLE CROPS", "MILLET CROPS", "OILSEED CROPS",
    "SPICES", "FODDER CROPS", "LIVESTOCK MANAGEMENT", "ENGINEERING",
    "FODDER MANAGEMENT", "MILCH ANIMALS", "Poultry", "Citrus", "Citrus (Mandarin)",
    "Turmeric", "Finger Millet (Nagli) & Proso Millet (Vari)",
    "Soil Testing & Preparation (All Crops)", "Paddy after Transplanting",
    "Maize observation in field",
}

CROP_HEADINGS: dict[str, list[str]] = {
    "Paddy": ["paddy"],
    "Rice": ["paddy"],
    "Maize": ["maize"],
    "Cotton": ["cotton"],
    "Sugarcane": ["sugarcane"],
    "Soybean": ["soybean"],
    "Pigeon Pea": ["pigeon_pea"],
    "Pigeon pea": ["pigeon_pea"],
    "Black Gram": ["black_gram"],
    "Black gram": ["black_gram"],
    "Green Gram and Black Gram": ["green_gram", "black_gram"],
    "Sorghum": ["jowar"],
    "Pearl Millet": ["bajra"],
    "Mango": ["mango"],
    "Mango (New Planting)": ["mango"],
    "Banana": ["banana"],
    "Pomegranate": ["pomegranate"],
    "Pomegranate (Mrig Bahar)": ["pomegranate"],
    "Papaya": ["papaya"],
    "Chilli": ["chilli"],
    "Tomato": ["tomato"],
    "Okra": ["okra"],
    "Brinjal": ["brinjal"],
    "Guava": ["guava"],
    "Onion (Kharif)": ["onion"],
    "Groundnut": ["groundnut"],
}


def clean_ligatures(text: str) -> str:
    """Fix PDF font-encoding ligature and ordinal artifacts."""
    replacements = {
        "ϐl": "fl",
        "ϐi": "fi",
        "ﬀ": "ff",
        "ﬁ": "fi",
        "ﬂ": "fl",
        "2ⁿƈ": "2nd",
        "1ƗƘ": "1st",
        "Ƙƌ": "th",
        "ICAR Kharif Agro-Advisory 2025": "",
    }
    for old, new in replacements.items():
        text = text.replace(old, new)
    return text


def build_final_md(raw_text: str) -> str:
    cleaned = clean_ligatures(raw_text)
    header = (
        "=" * 80 + "\n"
        f"SOURCE: {SOURCE_PDF}\n"
        + "=" * 80 + "\n\n"
    )
    return header + cleaned.strip() + "\n"


def ingest_into_catalog(md_text: str, catalog: dict[str, Any]) -> tuple[int, dict[str, set[int]]]:
    lines = md_text.splitlines()
    cur_region_slug = "maharashtra"
    cur_region_name = "Maharashtra"
    cur_page = 1
    cur_crops: list[str] | None = None
    cur_lines: list[str] = []
    cur_pages: set[int] = set()
    added = 0
    crop_pages: dict[str, set[int]] = {}

    def flush() -> None:
        nonlocal added
        if not cur_crops or not cur_lines:
            return
        body = re.sub(r"\s+", " ", " ".join(cur_lines)).strip()
        # Strip trailing standalone page numbers (e.g., "139", "140")
        body = re.sub(r"\s+\d{3}$", "", body).strip()
        if len(body) < 40:
            return
        tip_text = f"[{SOURCE_TITLE} - {cur_region_name}] {body}"
        cat = f"kharif_advisory_{cur_region_slug}"
        for cid in cur_crops:
            if cid not in catalog:
                continue
            existing_norms = {re.sub(r"\s+", " ", t["text"]).strip().lower() for t in catalog[cid].get("tips_advice", [])}
            norm = re.sub(r"\s+", " ", tip_text).strip().lower()
            if norm not in existing_norms:
                catalog[cid].setdefault("tips_advice", []).append({
                    "category": cat,
                    "text": tip_text,
                })
                added += 1
            crop_pages.setdefault(cid, set()).update(cur_pages)

    for ln in lines:
        s = ln.strip()
        if not s:
            continue
        m_pg = re.match(r"^###\s*\[Page\s+(\d+)\]$", s)
        if m_pg:
            cur_page = int(m_pg.group(1))
            if cur_crops:
                cur_pages.add(cur_page)
            continue
        if re.match(r"^={10,}$|^SOURCE:|^#\s+ICAR", s):
            continue
        if re.match(r"^\d{3}$", s):
            # Standalone PDF footer page number (139..161)
            continue
        if s in REGION_HEADERS:
            flush()
            cur_crops = None
            cur_lines = []
            cur_pages = set()
            cur_region_slug, cur_region_name = REGION_HEADERS[s]
            continue
        if s in STOP_HEADERS:
            flush()
            cur_crops = None
            cur_lines = []
            cur_pages = set()
            continue
        if s in CROP_HEADINGS:
            flush()
            cur_crops = CROP_HEADINGS[s]
            cur_lines = []
            cur_pages = {cur_page}
            continue
        if cur_crops is not None:
            cur_lines.append(s)

    flush()

    # Update source_refs for affected crops
    for cid, pages in crop_pages.items():
        refs = catalog[cid].setdefault("source_refs", [])
        if not any(r.get("source_title") == SOURCE_TITLE for r in refs):
            refs.append({"source_title": SOURCE_TITLE, "pages": sorted(pages)})

    return added, crop_pages


def main() -> int:
    raw = RAW_PARSED_MD.read_text(encoding="utf-8")
    final_md = build_final_md(raw)
    FINAL_MD.parent.mkdir(parents=True, exist_ok=True)
    FINAL_MD.write_text(final_md, encoding="utf-8")

    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    added, crop_pages = ingest_into_catalog(final_md, catalog)
    catalog, converted = format_catalog_tips(catalog)
    CATALOG_PATH.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")

    empty = [k for k, v in catalog.items() if not v.get("tips_advice")]
    print(f"Wrote {FINAL_MD} ({len(final_md)} chars)")
    print(f"Added {added} ICAR Kharif tips across {len(crop_pages)} crops (sentence-formatted: {converted}).")
    print(f"Total crops: {len(catalog)} | Remaining empty crops ({len(empty)}): {empty}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
