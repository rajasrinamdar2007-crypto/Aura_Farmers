"""Coverage audit: compare generated KB artifacts against original translated .md files."""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path("C:/Rajas/Projects/TECHFIESTA27/Aura_Farmers")
BATCHES_DIR = ROOT / "output" / "batches_final"
KB_READY = ROOT / "output" / "kb_ready.jsonl"
CROPS_CATALOG = ROOT / "output" / "crops_catalog.json"
DISEASES_CATALOG = ROOT / "output" / "diseases_pests_catalog.json"

# Batch mapping: batch_id -> md file stem prefix
BATCH_INFO = {
    "p016_117": {"name": "Batch 1", "pages": list(range(16, 118)), "md_file": None},
    "p118_219": {"name": "Batch 2", "pages": list(range(118, 220)), "md_file": None},
    "p220_321": {"name": "Batch 3", "pages": list(range(220, 322)), "md_file": None},
    "p424_525": {"name": "Batch 5", "pages": list(range(424, 526)), "md_file": None},
    "p526_526": {"name": "Batch 6", "pages": [526], "md_file": None},
}

# Map actual filenames
for f in BATCHES_DIR.glob("*.md"):
    m = re.search(r"_p(\d+)_(\d+)\.md$", f.name)
    if m:
        bid = f"p{m.group(1)}_{m.group(2)}"
        if bid in BATCH_INFO:
            BATCH_INFO[bid]["md_file"] = f


def load_md_pages(md_path: Path) -> dict[int, str]:
    """Return dict of page_number -> text content from translated .md file."""
    text = md_path.read_text(encoding="utf-8")
    pages: dict[int, str] = {}
    # Split on ### [Page X] markers
    parts = re.split(r"### \[Page (\d+)\]", text)
    # parts[0] is header, then alternating page_num, content
    for i in range(1, len(parts), 2):
        pnum = int(parts[i])
        content = parts[i + 1] if i + 1 < len(parts) else ""
        pages[pnum] = content
    return pages


def count_tables(text: str) -> int:
    return len(re.findall(r"^\s*\|.*\|\s*$", text, re.MULTILINE))


def extract_pipes(text: str) -> list[str]:
    return re.findall(r"^\s*\|.*\|\s*$", text, re.MULTILINE)


# ---------------------------------------------------------------------------
# Load artifacts
# ---------------------------------------------------------------------------

kb_records: list[dict] = []
if KB_READY.exists():
    with KB_READY.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                kb_records.append(json.loads(line))

crops_catalog: dict = {}
if CROPS_CATALOG.exists():
    crops_catalog = json.loads(CROPS_CATALOG.read_text(encoding="utf-8"))

diseases_catalog: dict = {}
if DISEASES_CATALOG.exists():
    diseases_catalog = json.loads(DISEASES_CATALOG.read_text(encoding="utf-8"))

print("=" * 70)
print("COVERAGE AUDIT: KB Artifacts vs Original Translated .md Files")
print("=" * 70)
print()

# ---------------------------------------------------------------------------
# 1. Batch & Page Coverage
# ---------------------------------------------------------------------------
print("=" * 70)
print("1. BATCH & PAGE COVERAGE")
print("=" * 70)

kb_by_batch: dict[str, list[dict]] = defaultdict(list)
kb_pages_covered: dict[str, set[int]] = defaultdict(set)
for rec in kb_records:
    bid = rec.get("batch_id", "unknown")
    kb_by_batch[bid].append(rec)
    for p in rec.get("page_numbers", []):
        kb_pages_covered[bid].add(p)

print(f"\nKB Records total: {len(kb_records)}")
print(f"Partitions: {Counter(r.get('partition','?') for r in kb_records)}")
print()

for bid, info in sorted(BATCH_INFO.items()):
    name = info["name"]
    md_file = info["md_file"]
    print(f"\n--- {name} ({bid}) ---")
    
    # MD pages
    md_pages = set()
    md_table_count = 0
    if md_file and md_file.exists():
        md_pages_data = load_md_pages(md_file)
        md_pages = set(md_pages_data.keys())
        md_text = md_file.read_text(encoding="utf-8")
        md_table_count = count_tables(md_text)
        print(f"  MD file pages found: {sorted(md_pages)}")
        print(f"  MD page count: {len(md_pages)}")
        print(f"  MD table lines: {md_table_count}")
    else:
        print(f"  MD file: NOT FOUND")
    
    # KB pages
    kb_pages = kb_pages_covered.get(bid, set())
    kb_recs = kb_by_batch.get(bid, [])
    print(f"  KB records: {len(kb_recs)}")
    print(f"  KB pages covered: {sorted(kb_pages)}")
    
    # Missing pages
    missing_in_kb = md_pages - kb_pages
    extra_in_kb = kb_pages - md_pages
    if missing_in_kb:
        print(f"  [GAP] Pages in MD but NOT in KB: {sorted(missing_in_kb)}")
    if extra_in_kb:
        print(f"  [GAP] Pages in KB but NOT in MD: {sorted(extra_in_kb)}")
    if not missing_in_kb and not extra_in_kb:
        print(f"  [OK] Page coverage matches")

# Check Batch 3 dairy/livestock handling
print(f"\n--- Batch 3 Dairy/Livestock Check ---")
batch3_records = kb_by_batch.get("p220_321", [])
dairy_in_kb = [r for r in batch3_records if r.get("partition") == "crop_practices_static"]
livestock_in_kb = [r for r in batch3_records if r.get("partition") == "livestock_static"]
print(f"  Batch 3 total records: {len(batch3_records)}")
print(f"  In crop_practices_static: {len(dairy_in_kb)}")
print(f"  In livestock_static: {len(livestock_in_kb)}")

# ---------------------------------------------------------------------------
# 2. Markdown Table & Numeric Fidelity
# ---------------------------------------------------------------------------
print(f"\n{'=' * 70}")
print("2. MARKDOWN TABLE & NUMERIC FIDELITY")
print(f"{'=' * 70}")

for bid, info in sorted(BATCH_INFO.items()):
    name = info["name"]
    md_file = info["md_file"]
    print(f"\n--- {name} ({bid}) ---")
    if not md_file or not md_file.exists():
        print("  SKIP: MD file not found")
        continue
    
    md_text = md_file.read_text(encoding="utf-8")
    md_tables = extract_pipes(md_text)
    print(f"  MD pipe/table lines: {len(md_tables)}")
    
    # Show table lines for Batch 1 and Batch 5 specifically
    if bid in ("p016_117", "p424_525"):
        print("  Sample table lines:")
        for t in md_tables[:5]:
            print(f"    {t[:120]}")
        if len(md_tables) > 5:
            print(f"    ... and {len(md_tables)-5} more")

# Check numeric doses in KB
print(f"\n--- Numeric dose preservation in KB ---")
numeric_patterns = [
    r"\d+\s*kg/ha", r"\d+\s*q/ha", r"\d+\s*ppm", r"\d+\s*%",
    r"\d+\s*ml/L", r"\d+\s*ml/10\s*liters", r"\d+\s*g/\s*kg",
    r"19:19:19", r"\d+\s*DAT", r"\d+\s*days?"
]

for bid in ["p016_117", "p118_219", "p220_321", "p424_525"]:
    md_file = BATCH_INFO[bid]["md_file"]
    if not md_file or not md_file.exists():
        continue
    md_text = md_file.read_text(encoding="utf-8")
    kb_texts = " ".join(r.get("text_en", "") for r in kb_by_batch.get(bid, []))
    
    print(f"\n  {bid}:")
    for pat in numeric_patterns:
        md_matches = re.findall(pat, md_text, re.IGNORECASE)
        kb_matches = re.findall(pat, kb_texts, re.IGNORECASE)
        if md_matches:
            status = "OK" if set(md_matches) <= set(kb_matches) else "PARTIAL"
            print(f"    {pat}: MD={len(md_matches)}, KB={len(kb_matches)} [{status}]")
            if status == "PARTIAL":
                missing = set(md_matches) - set(kb_matches)
                if missing:
                    print(f"      Missing in KB: {sorted(missing)[:5]}")

# ---------------------------------------------------------------------------
# 3. Crop Catalog Coverage
# ---------------------------------------------------------------------------
print(f"\n{'=' * 70}")
print("3. CROP CATALOG COVERAGE")
print(f"{'=' * 70}")

# Extract crops from MD files
md_crops: set[str] = set()
md_crop_varieties: set[str] = set()
variety_keywords = [
    "konkan tara", "phule green gold", "phule priyanka", "phule utkarsha",
    "phule hirkani", "phule mukhatai", "dhbh-21075"
]

for bid in ["p016_117", "p118_219", "p220_321", "p424_525"]:
    md_file = BATCH_INFO[bid]["md_file"]
    if not md_file or not md_file.exists():
        continue
    text = md_file.read_text(encoding="utf-8").lower()
    for v in variety_keywords:
        if v in text:
            md_crop_varieties.add(v.title())

print(f"  MD varieties found: {sorted(md_crop_varieties)}")

# Catalog crops
catalog_crops = set(crops_catalog.keys()) if crops_catalog else set()
print(f"\n  Catalog crops ({len(catalog_crops)}): {sorted(catalog_crops)}")

# Check for missing varieties in catalog
catalog_all_varieties: set[str] = set()
for crop_id, profile in (crops_catalog or {}).items():
    for v in profile.get("varieties", []):
        catalog_all_varieties.add(v.lower())

missing_varieties = {v for v in md_crop_varieties if v.lower() not in catalog_all_varieties}
if missing_varieties:
    print(f"\n  [GAP] Varieties in MD but missing from catalog: {sorted(missing_varieties)}")
else:
    print(f"\n  [OK] All MD varieties found in catalog")

# Check crops mentioned in MD but not in catalog
# Known crop names to look for
known_crops = [
    "cotton", "soybean", "bitter gourd", "sponge gourd", "tomato", "pomegranate",
    "grape", "mango", "banana", "chickpea", "pigeon pea", "onion", "garlic",
    "okra", "cabbage", "cauliflower", "chilli", "potato", "brinjal", "capsicum",
    "cucumber", "pumpkin", "watermelon", "sugarcane", "groundnut", "sunflower",
    "safflower", "mustard", "sesame", "green gram", "black gram", "paddy",
    "jowar", "bajra", "maize", "wheat", "finger millet", "papaya", "sapota",
    "guava", "custard apple", "rose", "gerbera", "carnation", "chrysanthemum", "marigold"
]

md_crops_found: set[str] = set()
for bid in ["p016_117", "p118_219", "p220_321", "p424_525"]:
    md_file = BATCH_INFO[bid]["md_file"]
    if not md_file or not md_file.exists():
        continue
    text = md_file.read_text(encoding="utf-8").lower()
    for crop in known_crops:
        if crop in text:
            md_crops_found.add(crop)

missing_crops = md_crops_found - catalog_crops
if missing_crops:
    print(f"\n  [GAP] Crops in MD but missing from catalog: {sorted(missing_crops)}")
else:
    print(f"\n  [OK] All MD crops found in catalog")

# ---------------------------------------------------------------------------
# 4. Pest & Disease Catalog Coverage
# ---------------------------------------------------------------------------
print(f"\n{'=' * 70}")
print("4. PEST & DISEASE CATALOG COVERAGE")
print(f"{'=' * 70}")

md_pests_diseases: set[str] = set()
pest_disease_keywords = [
    "powdery mildew", "leaf spot", "blight", "aphid", "fruit fly", "fruit borer",
    "bollworm", "thrips", "whitefly", "mite", "mealybug", "stem borer", "pod borer",
    "diamondback moth", "flea beetle", "onion maggot", "wilt", "collar rot",
    "root rot", "rust", "smut", "anthracnose", "canker", "gummosis",
    "wettable sulphur", "dinocap", "mancozeb", "copper oxychloride",
    "dimethoate", "imidacloprid", "quinalphos", "malathion",
    "pheromone trap", "neem", "trichoderma", "crop rotation"
]

for bid in ["p016_117", "p118_219", "p220_321"]:
    md_file = BATCH_INFO[bid]["md_file"]
    if not md_file or not md_file.exists():
        continue
    text = md_file.read_text(encoding="utf-8").lower()
    for kw in pest_disease_keywords:
        if kw in text:
            md_pests_diseases.add(kw)

print(f"  MD pest/disease/chemical keywords found: {sorted(md_pests_diseases)}")

catalog_issues = set(diseases_catalog.keys()) if diseases_catalog else set()
print(f"\n  Catalog issues ({len(catalog_issues)}): {sorted(catalog_issues)}")

# Map catalog names back to keywords for comparison
catalog_names: set[str] = set()
for iid, profile in (diseases_catalog or {}).items():
    catalog_names.add(profile.get("name_en", "").lower())
    catalog_names.add(iid.lower())

missing_issues = md_pests_diseases - catalog_names
if missing_issues:
    print(f"\n  [GAP] MD issues/chemicals missing from catalog: {sorted(missing_issues)}")
else:
    print(f"\n  [OK] All MD pest/disease/chemical keywords found in catalog")

# Check chemical doses from Batch 3
print(f"\n--- Batch 3 chemical dose check ---")
batch3_md = BATCH_INFO["p220_321"]["md_file"]
if batch3_md and batch3_md.exists():
    batch3_text = batch3_md.read_text(encoding="utf-8")
    chemicals = re.findall(
        r"(?:spray|apply|drench|treat).{0,80}?(?:ml|g|kg|%|liter|litre).{0,30}",
        batch3_text, re.IGNORECASE
    )
    print(f"  Batch 3 chemical instruction lines: {len(chemicals)}")
    for c in chemicals[:10]:
        print(f"    {c.strip()[:150]}")

# ---------------------------------------------------------------------------
# 5. Dairy / Livestock Leak Check
# ---------------------------------------------------------------------------
print(f"\n{'=' * 70}")
print("5. DAIRY / LIVESTOCK LEAK CHECK")
print(f"{'=' * 70}")

dairy_keywords = [
    "buffalo", "cow", "milking", "shed", "sq ft", "fmd", "bq", "hs",
    "deworming", "fodder", "udder", "milch", "dairy"
]

leaks_kb = []
for rec in kb_records:
    if rec.get("partition") == "crop_practices_static":
        text = (rec.get("text_en", "") + " " + rec.get("text_original", "")).lower()
        for kw in dairy_keywords:
            if kw in text:
                leaks_kb.append((rec["chunk_id"], kw, rec.get("batch_id")))
                break

leaks_crops = []
for crop_id, profile in (crops_catalog or {}).items():
    text = json.dumps(profile).lower()
    for kw in dairy_keywords:
        if kw in text:
            leaks_crops.append((crop_id, kw))
            break

leaks_issues = []
for iid, profile in (diseases_catalog or {}).items():
    text = json.dumps(profile).lower()
    for kw in dairy_keywords:
        if kw in text:
            leaks_issues.append((iid, kw))
            break

print(f"  kb_ready.jsonl (crop_practices_static) dairy leaks: {len(leaks_kb)}")
for cid, kw, bid in leaks_kb[:10]:
    print(f"    {cid} [{bid}]: contains '{kw}'")

print(f"  crops_catalog.json dairy leaks: {len(leaks_crops)}")
for cid, kw in leaks_crops[:10]:
    print(f"    {cid}: contains '{kw}'")

print(f"  diseases_pests_catalog.json dairy leaks: {len(leaks_issues)}")
for iid, kw in leaks_issues[:10]:
    print(f"    {iid}: contains '{kw}'")

if not leaks_kb and not leaks_crops and not leaks_issues:
    print(f"\n  [OK] No dairy/livestock leaks detected")

# ---------------------------------------------------------------------------
# 6. Batch 3 Specific Check
# ---------------------------------------------------------------------------
print(f"\n{'=' * 70}")
print("6. BATCH 3 DAIRY/LIVESTOCK VERIFICATION")
print(f"{'=' * 70}")

batch3_md = BATCH_INFO["p220_321"]["md_file"]
if batch3_md and batch3_md.exists():
    batch3_text = batch3_md.read_text(encoding="utf-8").lower()
    dairy_markers = ["dairy", "buffalo", "milking", "shed", "sq ft", "fmd", "bq", "hs", "deworm", "fodder"]
    found_dairy = [kw for kw in dairy_markers if kw in batch3_text]
    print(f"  Batch 3 MD dairy markers found: {found_dairy}")
    
    # Check KB records for batch 3
    batch3_kb = kb_by_batch.get("p220_321", [])
    crop_static = [r for r in batch3_kb if r.get("partition") == "crop_practices_static"]
    livestock_static = [r for r in batch3_kb if r.get("partition") == "livestock_static"]
    print(f"  Batch 3 KB records in crop_practices_static: {len(crop_static)}")
    print(f"  Batch 3 KB records in livestock_static: {len(livestock_static)}")

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
print(f"\n{'=' * 70}")
print("AUDIT SUMMARY")
print(f"{'=' * 70}")

print(f"\n  Batches audited: 1 (p016_117), 2 (p118_219), 3 (p220_321), 5 (p424_525)")
print(f"  Batch 4 (p322_423): SKIPPED (garbled OCR)")
print(f"  Batch 6 (p526_526): NOT in scope (single page, empty)")
print(f"  Total KB records: {len(kb_records)}")
print(f"  Total crops in catalog: {len(crops_catalog)}")
print(f"  Total issues in catalog: {len(diseases_catalog)}")
print(f"  Dairy leaks in kb_ready: {len(leaks_kb)}")
print(f"  Dairy leaks in crops_catalog: {len(leaks_crops)}")
print(f"  Dairy leaks in diseases_catalog: {len(leaks_issues)}")

overall = "PASS" if not (missing_crops or missing_varieties or missing_issues or leaks_kb or leaks_crops or leaks_issues) else "WARN"
print(f"\n  OVERALL: {overall}")
