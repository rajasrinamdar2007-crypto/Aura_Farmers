"""Ingest the combined translated Markdown into crops_catalog.json and kb_ready.jsonl.

Reads output/batches_final/combined_translated_output.md which contains three sources:
  1. 12-Vegetable_20230913125651.pdf - Improved/hybrid vegetable variety details
  2. 147.pdf - Pomegranate orchard advisory
  3. Recom-2025English.pdf - PDKV Akola research recommendations

For each crop found, data is categorized into the right fields in crops_catalog.json:
  - varieties: variety names
  - tips_advice: detailed agronomic text
  - associated_pests / associated_diseases: pest/disease mentions

New crops found in the markdown but missing from the catalog are added.

And corresponding KB chunks are appended to kb_ready.jsonl.
"""

from __future__ import annotations

import json
import re
import uuid
from datetime import date
from pathlib import Path
from typing import Any

MD_PATH = Path("output/batches_final/combined_translated_output.md")
CATALOG_PATH = Path("output/crops_catalog.json")
KB_READY_PATH = Path("output/kb_ready.jsonl")

SOURCE_TITLE = "Combined Translated Output (12-Vegetable, 147, Recom-2025English)"
TODAY = date.today().isoformat()


# ---------------------------------------------------------------------------
# Catalog crop name mapping: markdown name -> catalog crop_id
# Only crops that actually exist in the catalog or should be added.
# ---------------------------------------------------------------------------
CROP_NAME_MAP: dict[str, str] = {
    # Source 1 vegetables (exact lowercase matches)
    "bitter gourd": "bitter_gourd",
    "brinjal": "brinjal",
    "cucumber": "cucumber",
    "chilli": "chilli",
    "sponge gourd": "sponge_gourd",
    "okra": "okra",
    "tomato": "tomato",
    "onion": "onion",
    "garlic": "garlic",
    # Source 2
    "pomegranate": "pomegranate",
    "custard apple": "custard_apple",
    # Source 3 varieties & recommendations
    "wheat": "wheat",
    "maize": "maize",
    "sorghum": "jowar",
    "jowar": "jowar",
    "mung": "green_gram",
    "green gram": "green_gram",
    "cotton": "cotton",
    "soybean": "soybean",
    "sunflower": "sunflower",
    "banana": "banana",
    "chickpea": "chickpea",
    "pigeon pea": "pigeon_pea",
    "groundnut": "groundnut",
    "mustard": "mustard",
    "sesame": "sesame",
    # Not yet in catalog - will be added (legitimate crops from markdown)
    "bottle gourd": None,
    "snake gourd": None,
    "dolichos bean": None,
    "broccoli": None,
    "cluster bean": None,
    "lettuce": None,
    "ridge gourd": None,
    "pea": None,
    "cherry tomato": None,
    "french bean": None,
    "double bean": None,
    "fenugreek": None,
    "linseed": None,
    "khirni": None,
}

# Non-crop words that should never be treated as crop names (from Source 3)
NON_CROP_WORDS = {
    "national", "kharif", "rabi", "summer", "june", "july", "august", "september",
    "october", "november", "january", "february", "march", "april", "may",
    "average", "weight", "length", "height", "width", "size", "grain", "fodder",
    "roti", "quality", "organoleptic", "release", "variety", "varieties",
    "salient", "features", "photograph", "directorate", "research",
    "recommendations", "agresco", "implement", "machinery", "mill", "dryer",
    "tractor", "distillation", "system", "extraction", "oil", "medicinal",
    "plants", "animal", "deterrent", "trap", "solar", "besan", "chickpea dal",
    "capacity", "motor", "hp", "recovery", "tons", "diesel", "wood", "fuel",
    "liters", "batch", "efficiency", "consumption", "ha/h", "percent",
    "bullock", "power operated", "no till", "planter", "thresher", "linseed",
    "gujarat", "rajasthan", "chhattisgarh", "karnataka", "andhra pradesh",
    "tamil nadu", "telangana", "punjab", "haryana", "madhya pradesh",
    "pdkv", "akola", "university", "college", "institute", "station",
    "scheme", "research station", "improvement project", "aicrp",
    "india", "maharashtra", "vidarbha", "konkan", "marathwada",
}

# Crop names that are valid for Source 3 variety release matching
# (must match exactly against markdown headings)
SOURCE3_VALID_CROPS = {
    "sorghum", "mung", "linseed", "khirni", "custard apple", "wheat", "maize",
}

# Phrases indicating crops are listed as alternatives (not the main subject)
ALTERNATIVE_PHRASES = (
    "alternative crops",
    "such as",
    "motivated to cultivate",
    "encouraged to cultivate",
    "promote alternative",
    "encouraged for cultivation",
)


def load_catalog() -> dict[str, Any]:
    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def save_catalog(data: dict[str, Any]) -> None:
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def load_kb_chunks() -> list[dict[str, Any]]:
    chunks: list[dict[str, Any]] = []
    if not KB_READY_PATH.exists():
        return chunks
    with KB_READY_PATH.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                chunks.append(json.loads(line))
    return chunks


def save_kb_chunks(chunks: list[dict[str, Any]]) -> None:
    KB_READY_PATH.parent.mkdir(parents=True, exist_ok=True)
    with KB_READY_PATH.open("w", encoding="utf-8") as f:
        for chunk in chunks:
            f.write(json.dumps(chunk, ensure_ascii=False) + "\n")


def new_crop_template(crop_id: str, crop_name_en: str) -> dict[str, Any]:
    return {
        "crop_id": crop_id,
        "crop_name_en": crop_name_en,
        "crop_name_mr": None,
        "regions": ["Maharashtra"],
        "varieties": [],
        "stage_operations": [],
        "associated_pests": [],
        "associated_diseases": [],
        "source_refs": [
            {
                "source_title": SOURCE_TITLE,
                "pages": [],
            }
        ],
        "tips_advice": [],
    }


# ---------------------------------------------------------------------------
# Markdown parsing helpers
# ---------------------------------------------------------------------------

def split_by_source(text: str) -> list[tuple[str, str]]:
    sources: list[tuple[str, str]] = []
    parts = re.split(r"\nSOURCE: (.+)\n", text)
    idx = 1
    while idx + 1 < len(parts):
        source_name = parts[idx].strip()
        section_text = parts[idx + 1]
        sources.append((source_name, section_text))
        idx += 2
    return sources


def split_into_pages(section_text: str) -> list[tuple[int, str]]:
    pages: list[tuple[int, str]] = []
    parts = re.split(r"\n-{3,}\s*Page\s+(\d+)\s*-{3,}\n", section_text)
    idx = 1
    while idx + 1 < len(parts):
        page_num = int(parts[idx])
        page_text = parts[idx + 1]
        pages.append((page_num, page_text))
        idx += 2
    return pages


# ---------------------------------------------------------------------------
# Source 1: Vegetable variety details
# ---------------------------------------------------------------------------

VARIETY_HEADING_RE = re.compile(
    r"^([A-Za-z][A-Za-z &'()/-]+?)\s*[-–]\s*([A-Za-z0-9 A-Za-z'()/-]+?)\s*$"
)

FIELD_LABELS = (
    "release year", "name of institute", "university", "soil type", "climate",
    "sowing time", "planting period", "seed rate", "crop duration",
    "productivity", "characters", "features",
)


def extract_variety_blocks(page_text: str) -> list[dict[str, str]]:
    blocks: list[dict[str, str]] = []
    lines = [l.strip() for l in page_text.splitlines() if l.strip()]

    i = 0
    while i < len(lines):
        line = lines[i]
        m = VARIETY_HEADING_RE.match(line)
        if m:
            crop = m.group(1).strip()
            variety = m.group(2).strip()
            detail_lines: list[str] = []
            j = i + 1
            while j < len(lines):
                next_line = lines[j]
                if VARIETY_HEADING_RE.match(next_line):
                    break
                if next_line.startswith("SOURCE:") or next_line.startswith("--- Page"):
                    break
                detail_lines.append(next_line)
                j += 1
            details_text = "\n".join(detail_lines).strip()
            if details_text:
                blocks.append({
                    "crop": crop,
                    "variety": variety,
                    "details": details_text,
                })
            i = j
        else:
            i += 1
    return blocks


# ---------------------------------------------------------------------------
# Source 2: Pomegranate advisory
# ---------------------------------------------------------------------------

def extract_pomegranate_advisory(page_text: str) -> list[dict[str, str]]:
    sections: list[dict[str, str]] = []
    lines = [l.strip() for l in page_text.splitlines() if l.strip()]

    current_section: str | None = None
    current_parts: list[str] = []

    section_keywords = {
        "nutrient management": "nutrient_management",
        "insect pest management": "pest_management",
        "pest management": "pest_management",
        "disease management": "disease_management",
        "wilt and nematode management": "wilt_nematode_management",
        "nematode management": "wilt_nematode_management",
    }

    for line in lines:
        low = line.lower()
        matched_section = None
        for kw, sec_id in section_keywords.items():
            if kw in low and len(line) < 60:
                matched_section = sec_id
                break

        if matched_section:
            if current_section and current_parts:
                text_val = "\n".join(current_parts).strip()
                if len(text_val) > 20:
                    sections.append({
                        "section": current_section,
                        "text": text_val,
                    })
            current_section = matched_section
            current_parts = [line]
        elif current_section:
            current_parts.append(line)

    if current_section and current_parts:
        text_val = "\n".join(current_parts).strip()
        if len(text_val) > 20:
            sections.append({
                "section": current_section,
                "text": text_val,
            })

    return sections


# ---------------------------------------------------------------------------
# Source 3: Research recommendations
# ---------------------------------------------------------------------------

def extract_variety_releases(page_text: str) -> list[dict[str, str]]:
    """Extract variety release entries from Source 3 pages.

    Only matches against known crop names from SOURCE3_VALID_CROPS.
    """
    releases: list[dict[str, str]] = []
    lines = [l.strip() for l in page_text.splitlines() if l.strip()]

    i = 0
    while i < len(lines):
        line = lines[i]
        if line in ("S.N.", "Released", "Variety", "Salient features", "Photograph of variety"):
            i += 1
            continue

        # Check if this line is a known crop name (exact match, case-insensitive)
        line_lower = line.lower().strip()
        if line_lower not in SOURCE3_VALID_CROPS:
            i += 1
            continue

        # Next line should be the variety name
        if i + 1 >= len(lines):
            i += 1
            continue

        next_line = lines[i + 1]
        if not (next_line.startswith("PDKV") or next_line.startswith("AKAW")
                or next_line.startswith("AKAS") or re.match(r"^[A-Z]", next_line)):
            i += 1
            continue

        crop = line
        variety_parts = [next_line]
        j = i + 2
        while j < len(lines) and not lines[j].startswith(""):
            # Stop if next looks like a new crop entry (capitalized, short, known crop)
            nj = lines[j].lower().strip()
            if (len(lines[j]) < 40 and lines[j][0].isupper()
                    and not lines[j].startswith("(")
                    and not lines[j].startswith("")
                    and not lines[j][0].isdigit()
                    and nj in SOURCE3_VALID_CROPS):
                break
            variety_parts.append(lines[j])
            j += 1
        variety = " ".join(variety_parts).strip()

        feature_parts: list[str] = []
        while j < len(lines) and lines[j].startswith(""):
            feature_parts.append(lines[j])
            j += 1
        features = "\n".join(feature_parts).strip()

        if features:
            releases.append({
                "crop": crop,
                "variety": variety,
                "features": features,
            })
        i = j

    return releases


def extract_recommendations(page_text: str) -> list[dict[str, str]]:
    """Extract numbered recommendations from Source 3 pages.

    Returns list of {topic, text, crops} where crops is a list of crop_ids
    that are the PRIMARY subject of the recommendation.
    """
    recs: list[dict[str, str]] = []
    lines = [l.strip() for l in page_text.splitlines() if l.strip()]

    # Join lines into paragraphs separated by blank lines
    paragraphs: list[str] = []
    current: list[str] = []
    for line in lines:
        if not line:
            if current:
                paragraphs.append(" ".join(current))
                current = []
        else:
            current.append(line)
    if current:
        paragraphs.append(" ".join(current))

    # Crop name -> id for matching (only real crops, not machinery etc.)
    crop_list = [
        ("pigeon pea", "pigeon_pea"), ("chickpea", "chickpea"), ("cotton", "cotton"),
        ("onion", "onion"), ("garlic", "garlic"), ("chilli", "chilli"),
        ("tomato", "tomato"), ("brinjal", "brinjal"), ("okra", "okra"),
        ("paddy", "paddy"), ("sunflower", "sunflower"), ("banana", "banana"),
        ("groundnut", "groundnut"), ("mustard", "mustard"), ("sesame", "sesame"),
        ("sorghum", "jowar"), ("jowar", "jowar"), ("maize", "maize"),
        ("wheat", "wheat"), ("green gram", "green_gram"), ("mung", "green_gram"),
        ("pomegranate", "pomegranate"), ("cucumber", "cucumber"), ("pumpkin", "pumpkin"),
        ("watermelon", "watermelon"), ("bitter gourd", "bitter_gourd"),
        ("cabbage", "cabbage"), ("cauliflower", "cauliflower"), ("soybean", "soybean"),
    ]

    # Sort by length descending so longer names match first
    crop_list_sorted = sorted(crop_list, key=lambda x: len(x[0]), reverse=True)

    for para in paragraphs:
        low = para.lower()

        # Find mentioned crops using word-boundary matching
        mentioned: list[str] = []
        for cname, cid in crop_list_sorted:
            # Use word boundary to avoid partial matches (e.g. "pea" matching "pigeon pea")
            pattern = r"\b" + re.escape(cname) + r"\b"
            if re.search(pattern, low) and cid not in mentioned:
                mentioned.append(cid)

        if not mentioned:
            continue

        # Determine primary crops: if text lists crops as alternatives,
        # only the crop before the alternative phrase is the primary subject
        primary = mentioned
        for phrase in ALTERNATIVE_PHRASES:
            pos = low.find(phrase)
            if pos > 0:
                before = low[:pos]
                for cname, cid in crop_list_sorted:
                    if re.search(r"\b" + re.escape(cname) + r"\b", before):
                        primary = [cid]
                        break
                break

        # Determine topic
        topic = "general"
        if any(w in low for w in ("pest", "thrips", "aphid", "insect", "borer", "moth", "caterpillar",
                                   "beetle", "fly", "mite", "jassid", "whitefly", "mealybug", "nematode",
                                   "leaf miner", "pod borer", "fruit fly", "fruit borer",
                                   "shoot and fruit borer", "stem borer", "leaf webber", "bud borer",
                                   "cutworm", "epilachna", "semilooper", "webber", "plume moth",
                                   "pod fly", "scale", "psylla", "hopper", "weevil", "bug", "maggot",
                                   "flea beetle", "red pumpkin beetle", "diamondback", "bollworm",
                                   "pink bollworm", "spotted bollworm", "american bollworm",
                                   "tobacco caterpillar", "hairy caterpillar", "cluster caterpillar",
                                   "tea mosquito", "bark-eating", "fruit-sucking", "citrus leaf",
                                   "blackfly", "mango hopper", "stone weevil", "chafer",
                                   "spider mite", "red spider", "sapota seed", "rhizome", "scab",
                                   "fruit spot", "grey mildew", "verticillium", "dry root", "botrytis",
                                   "phytophthora", "stem canker", "phyllody", "karsawa",
                                   "target leaf", "alternaria", "head rot", "head smut", "loose smut",
                                   "grain smut", "false smut", "grain discoloration",
                                   "bacterial leaf", "sheath blight", "sheath rot", "stem rot",
                                   "root rot", "collar rot", "bud necrosis", "blast", "brown spot",
                                   "black rust", "brown rust", "yellow rust", "powdery mildew",
                                   "downy mildew", "anthracnose", "charcoal rot", "foot rot",
                                   "grassy shoot", "pokkah boeng", "red rot", "smut",
                                   "mosaic virus", "yellow mosaic", "cercospora", "canker",
                                   "gummosis", "tristeza", "twig blight", "bacterial pustule",
                                   "sterility mosaic", "wilt", "rust", "white rust")):
            topic = "pest_management"
        elif any(w in low for w in ("disease", "wilt", "rot", "blight", "mosaic", "rust", "spot",
                                     "mildew", "canker", "gummosis", "necrosis", "phytophthora",
                                     "phyllody", "karsawa", "pustule", "sterility", "mosaic virus",
                                     "yellow mosaic", "cercospora", "anthracnose", "charcoal",
                                     "foot rot", "grassy", "pokkah", "red rot", "smut", "blast",
                                     "brown spot", "black rust", "brown rust", "yellow rust",
                                     "powdery", "downy", "collar", "bud necrosis", "root rot",
                                     "stem rot", "sheath", "bacterial", "target leaf", "alternaria",
                                     "head rot", "head smut", "loose smut", "grain smut",
                                     "false smut", "grain discoloration")):
            topic = "disease_management"
        elif any(w in low for w in ("fertilizer", "nutrient", "npk", "dose", "kg/ha", "kg per",
                                     "fym", "vermicompost", "neem", "bio", "manure", "urea", "dap",
                                     "mop", "ssp", "foliar", "fertigation", "split")):
            topic = "nutrient_management"
        elif any(w in low for w in ("variety", "released", "yield", "q/ha", "qt/ha",
                                     "recommended variety", "released at", "salient features")):
            topic = "variety_release"
        elif any(w in low for w in ("irrigation", "water", "drip", "sprinkler", "fertigation")):
            topic = "irrigation"
        elif any(w in low for w in ("mechaniz", "harvester", "machinery", "implement", "mill",
                                     "dryer", "tractor")):
            topic = "mechanization"

        recs.append({
            "topic": topic,
            "text": para,
            "crops": primary,
        })

    return recs


# ---------------------------------------------------------------------------
# Catalog update helpers
# ---------------------------------------------------------------------------

def _add_variety(crop: dict[str, Any], variety_name: str) -> bool:
    varieties = crop.setdefault("varieties", [])
    if variety_name and variety_name not in varieties:
        varieties.append(variety_name)
        return True
    return False


def _add_tip(crop: dict[str, Any], category: str, text: str) -> bool:
    tips = crop.setdefault("tips_advice", [])
    for t in tips:
        if t.get("text") == text:
            return False
    tips.append({"category": category, "text": text})
    return True


def _add_pest(crop: dict[str, Any], pest: str) -> bool:
    pests = crop.setdefault("associated_pests", [])
    if pest and pest not in pests:
        pests.append(pest)
        return True
    return False


def _add_disease(crop: dict[str, Any], disease: str) -> bool:
    diseases = crop.setdefault("associated_diseases", [])
    if disease and disease not in diseases:
        diseases.append(disease)
        return True
    return False


# Pest/disease keyword -> (pest_slug, disease_slug)
PEST_DISEASE_MAP: dict[str, tuple[str | None, str | None]] = {
    "aphid": ("aphids", None),
    "thrips": ("thrips", None),
    "fruit fly": ("fruit_fly", None),
    "fruit borer": ("fruit_borer", None),
    "shoot and fruit borer": ("fruit_and_shoot_borer", None),
    "stem borer": ("stem_borer", None),
    "pod borer": ("pod_borer", None),
    "whitefly": ("whiteflies", None),
    "mite": ("mites", None),
    "mites": ("mites", None),
    "mealybug": ("mealybugs", None),
    "jassid": ("jassid", None),
    "leaf miner": ("leaf_miner", None),
    "root-knot nematode": (None, "root_rot"),
    "nematode": (None, "root_rot"),
    "bollworm": ("bollworms", None),
    "tobacco caterpillar": ("leaf_miner", None),
    "hairy caterpillar": ("leaf_miner", None),
    "spotted bollworm": ("bollworms", None),
    "american bollworm": ("bollworms", None),
    "pink bollworm": ("bollworms", None),
    "red cotton bug": ("red_cotton_bug", None),
    "red pumpkin beetle": ("red_pumpkin_beetle", None),
    "epilachna beetle": ("epilachna_beetle", None),
    "flea beetle": ("flea_beetle", None),
    "onion maggot": ("onion_maggot", None),
    "cutworm": ("cutworm", None),
    "leaf webber": ("leaf_webber", None),
    "bud borer": ("bud_borer", None),
    "pod fly": ("pod_fly", None),
    "plume moth": ("plume_moth", None),
    "webber": ("webber", None),
    "semilooper": ("semilooper", None),
    "cluster caterpillar": ("cluster_caterpillar", None),
    "scale insects": ("scale_insects", None),
    "bark-eating caterpillar": ("bark_eating_caterpillar", None),
    "fruit-sucking moth": ("fruit_sucking_moth", None),
    "citrus leaf miner": ("citrus_leaf_miner", None),
    "citrus psylla": ("citrus_psylla", None),
    "blackfly": ("blackfly", None),
    "mango hopper": ("mango_hopper", None),
    "stone weevil": ("stone_weevil", None),
    "chafer beetle": ("chafer_beetle", None),
    "red spider mite": ("red_spider_mite", None),
    "spider mite": ("spider_mite", None),
    "tea mosquito bug": ("tea_mosquito_bug", None),
    "sapota seed borer": ("sapota_seed_borer", None),
    "rhizome weevil": ("rhizome_weevil", None),
    "scab moth": ("scab_moth", None),
    "fruit spot": ("fruit_spot", None),
    "grey mildew": ("grey_mildew", None),
    "verticillium wilt": (None, "wilt"),
    "dry root rot": (None, "root_rot"),
    "botrytis gray mold": (None, "botrytis_gray_mold"),
    "phytophthora blight": (None, "phytophthora_blight"),
    "stem canker": (None, "stem_canker"),
    "phyllody": (None, "phyllody"),
    "karsawa": (None, "karsawa"),
    "target leaf spot": ("target_leaf_spot", None),
    "alternaria blight": ("alternaria_blight", None),
    "head rot": ("head_rot", None),
    "head smut": (None, "head_smuts"),
    "loose smut": (None, "loose_smut"),
    "grain smut": (None, "grain_smuts"),
    "false smut": (None, "false_smut"),
    "grain discoloration": (None, "grain_discoloration"),
    "bacterial leaf blight": (None, "bacterial_leaf_blight"),
    "sheath blight": (None, "sheath_blight"),
    "sheath rot": (None, "sheath_rot"),
    "stem rot": (None, "stem_rot"),
    "root rot": (None, "root_rot"),
    "collar rot": (None, "collar_rot"),
    "bud necrosis": (None, "bud_necrosis"),
    "blast": (None, "blast"),
    "brown spot": (None, "brown_spot"),
    "black rust": (None, "black_rust"),
    "brown rust": (None, "brown_rust"),
    "yellow rust": (None, "yellow_rust"),
    "powdery mildew": (None, "powdery_mildew"),
    "downy mildew": (None, "downy_mildew"),
    "anthracnose": (None, "anthracnose"),
    "charcoal rot": (None, "charcoal_rot"),
    "foot rot": (None, "foot_rot"),
    "grassy shoot": (None, "grassy_shoot"),
    "pokkah boeng": (None, "pokkah_boeng"),
    "red rot": (None, "red_rot"),
    "smut": (None, "smut"),
    "mosaic virus": (None, "mosaic_virus"),
    "yellow mosaic virus": (None, "yellow_mosaic_virus"),
    "cercospora leaf spot": ("cercospora_leaf_spot", None),
    "canker": (None, "canker"),
    "gummosis": (None, "gummosis"),
    "tristeza virus": (None, "tristeza_virus"),
    "twig blight": (None, "twig_blight"),
    "bacterial pustule": (None, "bacterial_pustule"),
    "sterility mosaic": (None, "sterility_mosaic"),
    "wilt": (None, "wilt"),
    "rust": (None, "rust"),
    "white rust": (None, "white_rust"),
    "leaf spot": (None, "leaf_spot"),
}

DISEASE_KEYWORDS = (
    "wilt", "rot", "blight", "mildew", "rust", "mosaic", "spot", "smut",
    "canker", "gummosis", "necrosis", "phytophthora", "phyllody", "karsawa",
    "pustule", "sterility", "mosaic virus", "yellow mosaic", "cercospora",
    "anthracnose", "charcoal", "foot rot", "grassy", "pokkah", "red rot",
    "smut", "blast", "brown spot", "black rust", "brown rust", "yellow rust",
    "powdery", "downy", "collar", "bud necrosis", "root rot", "stem rot",
    "sheath", "bacterial", "target leaf", "alternaria", "head rot", "head smut",
    "loose smut", "grain smut", "false smut", "grain discoloration", "leaf spot",
    "white rust",
)


def _extract_pests_diseases(text: str) -> tuple[list[str], list[str]]:
    low = text.lower()
    found_pests: list[str] = []
    found_diseases: list[str] = []
    for kw, (p_slug, d_slug) in PEST_DISEASE_MAP.items():
        if kw in low:
            if p_slug and p_slug not in found_pests:
                found_pests.append(p_slug)
            if d_slug and d_slug not in found_diseases:
                found_diseases.append(d_slug)
            # If keyword only maps to one type but sounds like the other, add to both
            if p_slug and not d_slug and any(dk in kw for dk in DISEASE_KEYWORDS):
                if p_slug not in found_diseases:
                    found_diseases.append(p_slug)
            if d_slug and not p_slug and not any(dk in kw for dk in DISEASE_KEYWORDS):
                if d_slug not in found_pests:
                    found_pests.append(d_slug)
    return found_pests, found_diseases


# ---------------------------------------------------------------------------
# KB chunk builder
# ---------------------------------------------------------------------------

def build_kb_chunk(
    crop_id: str,
    text_en: str,
    text_original: str,
    section_heading: str,
    batch_id: str,
    topic: str,
    crops: list[str],
    issues: list[str],
    source_title: str,
    region: str = "Maharashtra",
    page_numbers: list[int] | None = None,
) -> dict[str, Any]:
    return {
        "chunk_id": f"{batch_id}_{uuid.uuid4().hex[:12]}",
        "source_title": source_title,
        "doc_type": "crop_manual",
        "region": region,
        "topic": topic,
        "crops": crops,
        "issues": issues,
        "page_numbers": page_numbers or [],
        "batch_id": batch_id,
        "text_en": text_en,
        "text_original": text_original,
        "text": text_en,
        "page_numbers": page_numbers or [],
        "section_heading": section_heading,
        "metadata": {
            "source_title": source_title,
            "source_url": None,
            "region": region,
            "doc_type": "crop_manual",
            "published_date": None,
            "last_verified_date": TODAY,
            "sha256_hash": "",
            "batch_id": batch_id,
            "translation_engine": "ingestion",
            "original_text": text_original,
            "tips_category": section_heading,
            "crops": crops,
            "issues": issues,
        },
        "source_refs": [{"batch": batch_id, "pages": page_numbers or []}],
    }


# ---------------------------------------------------------------------------
# Main ingestion
# ---------------------------------------------------------------------------

def main() -> None:
    catalog = load_catalog()
    if not MD_PATH.exists():
        print(f"Markdown file not found: {MD_PATH}")
        return
    markdown_text = MD_PATH.read_text(encoding="utf-8")

    sources = split_by_source(markdown_text)
    print(f"Found {len(sources)} sources in markdown")
    for name, _ in sources:
        print(f"  - {name}")

    stats = {
        "varieties_added": 0,
        "tips_added": 0,
        "pests_added": 0,
        "diseases_added": 0,
        "new_crops_added": 0,
        "kb_chunks_added": 0,
        "skipped_crops": set(),
    }

    kb_chunks = load_kb_chunks()

    for source_name, section_text in sources:
        pages = split_into_pages(section_text)
        print(f"\nProcessing {source_name}: {len(pages)} pages")

        if "12-Vegetable" in source_name:
            _process_source1(pages, catalog, kb_chunks, stats, source_name)
        elif "147.pdf" in source_name:
            _process_source2(pages, catalog, kb_chunks, stats, source_name)
        elif "Recom-2025English" in source_name:
            _process_source3(pages, catalog, kb_chunks, stats, source_name)

    save_catalog(catalog)
    print(f"\n=== Catalog saved ===")
    print(f"  New crops added: {stats['new_crops_added']}")
    print(f"  Varieties added: {stats['varieties_added']}")
    print(f"  Tips added: {stats['tips_added']}")
    print(f"  Pests added: {stats['pests_added']}")
    print(f"  Diseases added: {stats['diseases_added']}")
    if stats["skipped_crops"]:
        print(f"  Skipped crops (unmapped): {sorted(stats['skipped_crops'])}")

    save_kb_chunks(kb_chunks)
    print(f"\n=== KB saved ===")
    print(f"  KB chunks added: {stats['kb_chunks_added']}")
    print(f"  Total KB chunks: {len(kb_chunks)}")


def _ensure_crop(catalog: dict[str, Any], crop_id: str, crop_name_en: str) -> dict[str, Any]:
    if crop_id not in catalog:
        catalog[crop_id] = new_crop_template(crop_id, crop_name_en)
        return catalog[crop_id]
    return catalog[crop_id]


def _process_source1(
    pages: list[tuple[int, str]],
    catalog: dict[str, Any],
    kb_chunks: list[dict[str, Any]],
    stats: dict[str, Any],
    source_name: str,
) -> None:
    for page_num, page_text in pages:
        blocks = extract_variety_blocks(page_text)
        for block in blocks:
            crop_name = block["crop"].strip().lower()
            variety = block["variety"].strip()
            details = block["details"].strip()

            crop_id = CROP_NAME_MAP.get(crop_name)
            if crop_id is None:
                # Skip field labels and non-crop headings
                skip_words = {"improved", "hybrid", "varieties", "vegetable",
                              "information", "crop", "wise", "mahatma", "phule",
                              "krishi", "vidyapeeth", "rahuri", "aicrp", "university",
                              "source", "seed", "sowing", "transplanting",
                              "release", "year", "institute", "soil", "climate",
                              "sowing time", "planting", "seed rate", "crop duration",
                              "productivity", "characters", "features", "name",
                              "of", "university"}
                if any(w in crop_name for w in skip_words):
                    stats["skipped_crops"].add(crop_name)
                    continue
                # Add as new crop
                new_id = crop_name.replace(" ", "_")
                crop = _ensure_crop(catalog, new_id, block["crop"].strip())
                stats["new_crops_added"] += 1
                crop_id = new_id
                CROP_NAME_MAP[crop_name] = new_id

            crop = catalog[crop_id]

            if _add_variety(crop, variety):
                stats["varieties_added"] += 1

            tip_text = f"Variety: {variety}\n{details}"
            category = f"{crop_name.replace(' ', '_')}_variety_{variety.lower().replace(' ', '_')}"

            if _add_tip(crop, category, tip_text):
                stats["tips_added"] += 1

            found_pests, found_diseases = _extract_pests_diseases(details)
            for p in found_pests:
                if _add_pest(crop, p):
                    stats["pests_added"] += 1
            for d in found_diseases:
                if _add_disease(crop, d):
                    stats["diseases_added"] += 1

            kb_chunks.append(build_kb_chunk(
                crop_id=crop_id,
                text_en=tip_text,
                text_original=tip_text,
                section_heading=f"{crop_name} - {variety}",
                batch_id="veg_variety_ingestion",
                topic="variety_release",
                crops=[crop_id],
                issues=found_pests + found_diseases,
                source_title=source_name,
                region="Maharashtra",
                page_numbers=[page_num],
            ))
            stats["kb_chunks_added"] += 1


def _process_source2(
    pages: list[tuple[int, str]],
    catalog: dict[str, Any],
    kb_chunks: list[dict[str, Any]],
    stats: dict[str, Any],
    source_name: str,
) -> None:
    crop_id = "pomegranate"
    crop = catalog[crop_id]

    all_sections: list[dict[str, str]] = []
    page_nums: list[int] = []
    for page_num, page_text in pages:
        sections = extract_pomegranate_advisory(page_text)
        for sec in sections:
            all_sections.append(sec)
            page_nums.append(page_num)

    for sec in all_sections:
        section = sec["section"]
        text = sec["text"]

        category = f"pomegranate_{section}"
        if _add_tip(crop, category, text):
            stats["tips_added"] += 1

        found_pests, found_diseases = _extract_pests_diseases(text)
        for p in found_pests:
            if _add_pest(crop, p):
                stats["pests_added"] += 1
        for d in found_diseases:
            if _add_disease(crop, d):
                stats["diseases_added"] += 1

        kb_chunks.append(build_kb_chunk(
            crop_id=crop_id,
            text_en=text,
            text_original=text,
            section_heading=f"pomegranate_{section}",
            batch_id="pomegranate_advisory_ingestion",
            topic=section,
            crops=[crop_id],
            issues=found_pests + found_diseases,
            source_title=source_name,
            region="Maharashtra",
            page_numbers=page_nums,
        ))
        stats["kb_chunks_added"] += 1


def _process_source3(
    pages: list[tuple[int, str]],
    catalog: dict[str, Any],
    kb_chunks: list[dict[str, Any]],
    stats: dict[str, Any],
    source_name: str,
) -> None:
    for page_num, page_text in pages:
        # Variety releases - only match known crop names
        releases = extract_variety_releases(page_text)
        for rel in releases:
            crop_name = rel["crop"].strip().lower()
            variety = rel["variety"].strip()
            features = rel["features"].strip()

            crop_id = CROP_NAME_MAP.get(crop_name)
            if crop_id is None:
                # Only add if it's a legitimate crop (not machinery, state names, etc.)
                if crop_name in NON_CROP_WORDS or any(w in crop_name for w in NON_CROP_WORDS):
                    stats["skipped_crops"].add(crop_name)
                    continue
                new_id = crop_name.replace(" ", "_")
                crop = _ensure_crop(catalog, new_id, rel["crop"].strip())
                stats["new_crops_added"] += 1
                crop_id = new_id
                CROP_NAME_MAP[crop_name] = new_id

            crop = catalog[crop_id]

            if _add_variety(crop, variety):
                stats["varieties_added"] += 1

            tip_text = (
                f"Variety: {variety}\n"
                f"Source: PDKV Akola Research Recommendations 2024-25\n"
                f"{features}"
            )
            category = f"{crop_name.replace(' ', '_')}_variety_{variety.lower().replace(' ', '_')}"

            if _add_tip(crop, category, tip_text):
                stats["tips_added"] += 1

            found_pests, found_diseases = _extract_pests_diseases(features)
            for p in found_pests:
                if _add_pest(crop, p):
                    stats["pests_added"] += 1
            for d in found_diseases:
                if _add_disease(crop, d):
                    stats["diseases_added"] += 1

            kb_chunks.append(build_kb_chunk(
                crop_id=crop_id,
                text_en=tip_text,
                text_original=tip_text,
                section_heading=f"{crop_name} - {variety}",
                batch_id="pdkv_variety_ingestion",
                topic="variety_release",
                crops=[crop_id],
                issues=found_pests + found_diseases,
                source_title=source_name,
                region="Maharashtra",
                page_numbers=[page_num],
            ))
            stats["kb_chunks_added"] += 1

        # General recommendations - only add to primary subject crops
        recs = extract_recommendations(page_text)
        for rec in recs:
            topic = rec["topic"]
            text = rec["text"]
            crop_ids = rec["crops"]

            for crop_id in crop_ids:
                crop = catalog[crop_id]
                category = f"{crop_id}_{topic}_recommendation"

                if _add_tip(crop, category, text):
                    stats["tips_added"] += 1

                found_pests, found_diseases = _extract_pests_diseases(text)
                for p in found_pests:
                    if _add_pest(crop, p):
                        stats["pests_added"] += 1
                for d in found_diseases:
                    if _add_disease(crop, d):
                        stats["diseases_added"] += 1

                kb_chunks.append(build_kb_chunk(
                    crop_id=crop_id,
                    text_en=text,
                    text_original=text,
                    section_heading=f"{crop_id}_{topic}",
                    batch_id="pdkv_recommendation_ingestion",
                    topic=topic,
                    crops=[crop_id],
                    issues=found_pests + found_diseases,
                    source_title=source_name,
                    region="Maharashtra",
                    page_numbers=[page_num],
                ))
                stats["kb_chunks_added"] += 1


if __name__ == "__main__":
    main()
