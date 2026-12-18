import json
import re
from pathlib import Path

MD_PATH = Path("output/batches_final/combined_translated_output.md")
CATALOG_PATH = Path("output/crops_catalog.json")
KB_READY_PATH = Path("output/kb_ready.jsonl")

SOURCE_TITLE = "IndicTrans2 English Translation - Combined Batches"


def load_catalog():
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def save_catalog(data):
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def load_kb_chunks():
    chunks = []
    with open(KB_READY_PATH, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                chunks.append(json.loads(line))
    return chunks


def save_kb_chunks(chunks):
    with open(KB_READY_PATH, "w", encoding="utf-8") as f:
        for c in chunks:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")


def _extract_tips_from_markdown(markdown_text):
    pages = re.split(r"\n-+\s*PAGE \d+ -\+\n", markdown_text)
    tips = []

    for page_text in pages:
        lines = [l.strip() for l in page_text.splitlines() if l.strip()]
        if not lines:
            continue

        current_crop = None
        current_parts = []

        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue

            is_heading = (
                len(stripped) < 100
                and stripped[0].isupper()
                and not stripped.endswith(".")
                and not (stripped.isupper() and len(stripped) > 10)
            )

            if is_heading:
                if current_crop and current_parts:
                    text_val = "\n".join(current_parts).strip()
                    if len(text_val) > 20:
                        tips.append({
                            "category": current_crop.lower().replace(" ", "_"),
                            "text": text_val,
                        })
                current_crop = stripped
                current_parts = [stripped]
            elif current_crop:
                current_parts.append(stripped)

        if current_crop and current_parts:
            text_val = "\n".join(current_parts).strip()
            if len(text_val) > 20:
                tips.append({
                    "category": current_crop.lower().replace(" ", "_"),
                    "text": text_val,
                })

    return tips


def main():
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    with open(MD_PATH, "r", encoding="utf-8") as f:
        md_text = f.read()

    tips = _extract_tips_from_markdown(md_text)
    print("Extracted %s tips from markdown" % len(tips))

    added_count = 0
    for tip in tips:
        category = tip["category"]
        text = tip["text"]
        matched = False
        for crop_id, crop in data.items():
            crop_name_lower = crop["crop_name_en"].lower()
            category_lower = category.lower()
            if category_lower in crop_name_lower or crop_name_lower in category_lower:
                existing = crop.get("tips_advice", [])
                if not any(t["text"] == text for t in existing):
                    crop["tips_advice"].append({"category": category, "text": text})
                    added_count += 1
                matched = True
                break
        if not matched:
            print("  No crop match for: %s - %s..." % (category, text[:60]))

    save_catalog(catalog)
    print("Added %d new tips to crops_catalog.json" % added_count)
    print("Total crops: %d" % len(data))

    kb_chunks = load_kb_chunks()
    kb_count = 0

    for tip in tips:
        text = tip["text"]
        category = tip["category"]
        matched_crop_id = None
        for crop_id, crop in catalog.items():
            if category.lower() in crop["crop_name_en"].lower() or crop["crop_name_en"].lower() in category:
                matched_crop_id = crop_id
                break
        if not matched_crop_id:
            continue
        chunk = {
            "chunk_id": "enrich_%d" % hash(text) % 1000000,
            "text_en": text,
            "text_original": text,
            "page_numbers": [],
            "batch_id": "enrichment_soybean_cotton",
            "text": text,
            "page_numbers": [],
            "section_heading": tip["category"],
            "metadata": {
                "source_title": SOURCE_TITLE,
                "source_url": None,
                "region": "Maharashtra",
                "doc_type": "crop_manual",
                "published_date": None,
                "last_verified_date": None,
                "sha256_hash": "",
                "batch_id": "soybean_enrichment",
                "translation_engine": "enrichment",
                "original_text": text,
                "tips_category": tip["category"],
                "crops": [tip["category"]],
                "issues": [],
            },
            "source_refs": [{"batch": "soybean_enrichment", "pages": []}],
        }
        kb_chunks.append(chunk)
        kb_count += 1

    save_kb_chunks(kb_chunks)
    print("Added %d chunks to kb_ready.jsonl" % kb_count)
    print("Total chunks in KB: %d" % len(kb_chunks))


if __name__ == "__main__":
    main()