"""Explore the combined translated markdown structure - write to file to avoid encoding issues."""
import json
import re
from pathlib import Path

MD_PATH = Path("output/batches_final/combined_translated_output.md")
CATALOG_PATH = Path("output/crops_catalog.json")
OUT = Path("explore_output.txt")

with open(MD_PATH, "r", encoding="utf-8") as f:
    content = f.read()

lines = content.splitlines()

# Find SOURCE markers
sources = []
for i, line in enumerate(lines):
    if line.startswith("SOURCE:"):
        sources.append((i + 1, line.strip()))

with open(OUT, "w", encoding="utf-8") as out:
    out.write("=== SOURCE markers ===\n")
    for ln, src in sources:
        out.write(f"  Line {ln}: {src}\n")

    out.write(f"\n=== Page count per source ===\n")
    source_boundaries = [(ln, src) for ln, src in sources] + [(len(lines) + 1, "END")]
    for idx in range(len(source_boundaries) - 1):
        start_ln, src_name = source_boundaries[idx]
        end_ln = source_boundaries[idx + 1][0]
        section_lines = lines[start_ln:end_ln - 1]
        page_count = sum(1 for l in section_lines if l.strip().startswith("--- Page"))
        out.write(f"  {src_name}: {page_count} pages (lines {start_ln}-{end_ln-1})\n")

    # Show sample pages from first source
    out.write("\n=== Sample: First source, Page 1 (first 40 lines) ===\n")
    src1_start = sources[0][0]
    src2_start = sources[1][0]
    page1_lines = lines[src1_start:src2_start]
    in_page1 = False
    page1_content = []
    for l in page1_lines:
        if l.strip() == "--- Page 1 ---":
            in_page1 = True
            continue
        if l.strip() == "--- Page 2 ---":
            break
        if in_page1:
            page1_content.append(l)
    out.write("\n".join(page1_content[:40]))
    out.write("\n")

    # Show sample pages from second source
    out.write("\n=== Sample: Second source (147.pdf), Page 1 (first 40 lines) ===\n")
    src2_start = sources[1][0]
    src3_start = sources[2][0]
    page1_2 = []
    in_p1 = False
    for l in lines[src2_start:src3_start]:
        if l.strip() == "--- Page 1 ---":
            in_p1 = True
            continue
        if l.strip() == "--- Page 2 ---":
            break
        if in_p1:
            page1_2.append(l)
    out.write("\n".join(page1_2[:40]))
    out.write("\n")

    # Show sample pages from third source
    out.write("\n=== Sample: Third source (Recom-2025English.pdf), Page 1 (first 40 lines) ===\n")
    src3_start = sources[2][0]
    page1_3 = []
    in_p1 = False
    for l in lines[src3_start:]:
        if l.strip() == "--- Page 1 ---":
            in_p1 = True
            continue
        if l.strip() == "--- Page 2 ---":
            break
        if in_p1:
            page1_3.append(l)
    out.write("\n".join(page1_3[:40]))
    out.write("\n")

    # Load catalog
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        catalog = json.load(f)
    out.write(f"\n=== Catalog crops ({len(catalog)}) ===\n")
    for crop_id, crop in catalog.items():
        out.write(f"  {crop_id}: {crop['crop_name_en']}\n")

    # Find all crop variety names in the markdown (lines that look like "Crop - Variety")
    out.write("\n=== Potential variety headings (Crop - Variety pattern) ===\n")
    variety_pattern = re.compile(r'^([A-Za-z ]+)\s*[-–]\s*([A-Za-z0-9 ]+)$')
    for i, line in enumerate(lines):
        stripped = line.strip()
        m = variety_pattern.match(stripped)
        if m:
            crop_word = m.group(1).strip().lower()
            variety_word = m.group(2).strip()
            out.write(f"  Line {i+1}: crop='{crop_word}' variety='{variety_word}'\n")

print(f"Exploration written to {OUT}")
