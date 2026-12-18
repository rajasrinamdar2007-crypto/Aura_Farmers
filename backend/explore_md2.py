"""Explore sources 2 and 3 structure in detail."""
import json
import re
from pathlib import Path

MD_PATH = Path("output/batches_final/combined_translated_output.md")
CATALOG_PATH = Path("output/crops_catalog.json")
OUT = Path("explore_output2.txt")

with open(MD_PATH, "r", encoding="utf-8") as f:
    lines = f.readlines()

with open(CATALOG_PATH, "r", encoding="utf-8") as f:
    catalog = json.load(f)

with open(OUT, "w", encoding="utf-8") as out:
    # Source 2 (147.pdf) - look at all pages briefly
    out.write("=== SOURCE 2 (147.pdf) - page summaries ===\n")
    src2_start = None
    src3_start = None
    for i, line in enumerate(lines):
        if line.strip() == "SOURCE: 147.pdf":
            src2_start = i
        if line.strip() == "SOURCE: Recom-2025English.pdf":
            src3_start = i
    
    if src2_start and src3_start:
        section = lines[src2_start:src3_start]
        # Split by page
        current_page = []
        page_num = 0
        for l in section:
            if l.strip().startswith("--- Page"):
                if current_page:
                    out.write(f"\n--- Source 2 Page {page_num} (first 8 lines) ---\n")
                    out.write("\n".join(current_page[:8]))
                    out.write("\n")
                page_num += 1
                current_page = []
            else:
                current_page.append(l)
        if current_page:
            out.write(f"\n--- Source 2 Page {page_num} (first 8 lines) ---\n")
            out.write("\n".join(current_page[:8]))
            out.write("\n")

    # Source 3 - look at variety table structure
    out.write("\n\n=== SOURCE 3 (Recom-2025English.pdf) - variety entries ===\n")
    if src3_start:
        section = lines[src3_start:]
        current_page = []
        page_num = 0
        for l in section:
            if l.strip().startswith("--- Page"):
                if current_page:
                    out.write(f"\n--- Source 3 Page {page_num} ---\n")
                    out.write("\n".join(current_page[:30]))
                    out.write("\n")
                page_num += 1
                current_page = []
            else:
                current_page.append(l)
        if current_page:
            out.write(f"\n--- Source 3 Page {page_num} ---\n")
            out.write("\n".join(current_page[:30]))
            out.write("\n")

    # Check catalog structure for a few crops
    out.write("\n\n=== Catalog structure examples ===\n")
    for crop_id in ["bitter_gourd", "pomegranate", "chilli", "tomato", "onion", "garlic"]:
        if crop_id in catalog:
            crop = catalog[crop_id]
            out.write(f"\n{crop_id}:\n")
            out.write(f"  varieties: {crop.get('varieties', [])}\n")
            out.write(f"  tips_advice count: {len(crop.get('tips_advice', []))}\n")
            out.write(f"  associated_pests: {crop.get('associated_pests', [])[:5]}...\n")
            out.write(f"  associated_diseases: {crop.get('associated_diseases', [])[:5]}...\n")
            out.write(f"  stage_operations: {crop.get('stage_operations', [])}\n")

print(f"Written to {OUT}")
