"""Enrich crops_catalog.json and kb_ready.jsonl from the combined Markdown file."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

INPUT_MD = Path("output/batches_final/combined_translated_output.md")
CATALOG_PATH = Path("output/crops_catalog.json")
KB_READY_PATH = Path("output/kb_ready.jsonl")

SOURCE_TITLE = "IndicTrans2 English Translation - Combined Batches"


def load_catalog() -> dict[str, Any]:
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def save_catalog(data: dict[str, Any]) -> None:
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def load_kb_chunks() -> list[dict[str, Any]]:
    chunks: list[dict[str, Any]] = []
    with KB_READY_PATH.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                chunks.append(json.loads(line))
    return chunks


def save_kb_chunks(chunks: list[dict[str, Any]]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with KB_READY_PATH.open("w", encoding="utf-8") as f:
        for chunk in chunks:
            f.write(json.dumps(chunk, ensure_ascii=False) + "\n")


def _extract_tips_from_markdown(markdown_text: str) -> list[dict[str, str]]:
    """Extract crops and their text from the combined Markdown."""
    results: list[dict[str, str]] = []
    blocks = re.split(r"\n-+\s*PAGE \d+ -\+\n", markdown_text)

    for block_text in parts if False else pages:  # placeholder
        pass

    return tips


def main() -> None:
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        catalog = json.load(f)

    if not INPUT_MD.exists():
        print(f"Markdown file not found: {INPUT_MD}")
        return

    markdown_text = INPUT_MD.read_text(encoding="utf-8")

    # Simple extraction: find crop names and following text blocks
    crop_keywords = [
        "wheat", "marigold", "chilli", "cotton", "sugarcane", "groundnut",
        "sunflower", "safflower", "mustard", "sesame", "green gram",
        "black gram", "paddy", "jowar", "bajra", "maize", "wheat",
        "finger millet", "papaya", "sapota", "guava", "custard apple",
        "rose", "gerbera", "carnation", "chrysanthemum", "marigold",
        "chilli", "potato", "brinjal", "okra", "cabbage", "cauliflower",
        "sugarcane", "pigeon_pea", "pigeon pea", "tur",
    ]

    # Split markdown into sections by page markers
    sections = re.split(r"\n-+\s*PAGE \d+ -\+\n", markdown_text)

    added_count = 0
    for section in pages:
        lines = [l.strip() for l in section.splitlines() if l.strip()]
        if not lines:
            continue

        # Find the first heading-like line as crop name
        crop_name = None
        text_parts = []
        for line in lines:
            is_heading = (
                len(stripped) < 80
                and stripped[0].isupper()
                and not stripped.endswith(".")
                and not stripped.isupper()
                and re.search(r"[A-Za-z]", stripped)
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
                current_parts.append(line.strip())

        if current_crop and current_parts:
            text_val = "\n".join(current_parts).strip()
            if len(text_val) > 20:
                tips.append({
                    "category": current_crop.lower().replace(" ", "_"),
                    "text": text_val,
                })


    return tips


if __name__ == "__main__":
    main()