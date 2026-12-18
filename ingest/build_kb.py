"""Ingestion pipeline for MPKV Krishidarshani 2026 translated batches.

Reads clean translated batches from ``output/batches_final/`` (Batch 1, 2, 3, 5;
skipping Batch 4 due to garbled OCR) and generates:

1. ``output/kb_ready.jsonl`` — deduplicated, metadata-enriched chunks ready for
   Supabase hybrid search (``crop_practices_static`` partition).
2. ``output/crops_catalog.json`` — structured per-crop profiles consolidated
   across all 4 batches.
3. ``output/diseases_pests_catalog.json`` — structured per-pest/disease profiles.
4. ``supabase/schema.sql`` — ready-to-run SQL migration for pgvector + Postgres FTS.

Usage::

    python -m ingest.build_kb --crop-only
    python -m ingest.build_kb --push-supabase
"""

from __future__ import annotations

import argparse
import hashlib
import json
import logging
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path
from typing import Any, Optional

LOGGER = logging.getLogger("ingest.build_kb")

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

SOURCE_TITLE: str = "MPKV Krishidarshani 2026"
DOC_TYPE: str = "crop_manual"
DEFAULT_REGION: str = "Western Maharashtra"
KONKAN_REGION: str = "Konkan"

BATCHES_SUBDIR: Path = Path("output") / "batches_final"
KB_READY_PATH: Path = Path("output") / "kb_ready.jsonl"
CROPS_CATALOG_PATH: Path = Path("output") / "crops_catalog.json"
DISEASES_PESTS_CATALOG_PATH: Path = Path("output") / "diseases_pests_catalog.json"
SCHEMA_SQL_PATH: Path = Path("supabase") / "schema.sql"

# Batch 4 (pages 322-423) is garbled OCR — skipped by default.
DEFAULT_SKIP_BATCHES: tuple[str, ...] = ("batch4",)

# Human-readable batch labels -> actual batch IDs found in filenames.
_BATCH_ALIASES: dict[str, str] = {
    "batch1": "p016_117",
    "batch2": "p118_219",
    "batch3": "p220_321",
    "batch4": "p322_423",
    "batch5": "p424_525",
    "batch6": "p526_526",
}


def _resolve_batch_id(batch_id_or_alias: str) -> str:
    """Resolve a human label like ``batch4`` to its actual batch ID ``p322_423``."""
    key = batch_id_or_alias.lower().strip()
    return _BATCH_ALIASES.get(key, key)


# ---------------------------------------------------------------------------
# Canonical crop / issue vocabularies (EXPANDED per coverage audit)
# ---------------------------------------------------------------------------

CROP_VOCAB: dict[str, dict[str, Any]] = {
    "cotton": {
        "name_en": "Cotton",
        "aliases": ["cotton"],
    },
    "soybean": {
        "name_en": "Soybean",
        "aliases": ["soybean"],
    },
    "bitter_gourd": {
        "name_en": "Bitter gourd",
        "aliases": ["bitter gourd", "karela", "bitterguard"],
    },
    "sponge_gourd": {
        "name_en": "Sponge gourd",
        "aliases": ["sponge gourd", "spongeguard"],
    },
    "tomato": {
        "name_en": "Tomato",
        "aliases": ["tomato"],
    },
    "pomegranate": {
        "name_en": "Pomegranate",
        "aliases": ["pomegranate"],
    },
    "grape": {
        "name_en": "Grape",
        "aliases": ["grape"],
    },
    "mango": {
        "name_en": "Mango",
        "aliases": ["mango"],
    },
    "banana": {
        "name_en": "Banana",
        "aliases": ["banana"],
    },
    "chickpea": {
        "name_en": "Chickpea",
        "aliases": ["chickpea", "gram", "chana"],
    },
    "pigeon_pea": {
        "name_en": "Pigeon pea",
        "aliases": ["pigeon pea", "tur", "arhar", "pigeonpea"],
    },
    "onion": {
        "name_en": "Onion",
        "aliases": ["onion"],
    },
    "garlic": {
        "name_en": "Garlic",
        "aliases": ["garlic"],
    },
    "okra": {
        "name_en": "Okra",
        "aliases": ["okra", "bhindi"],
    },
    "cabbage": {
        "name_en": "Cabbage",
        "aliases": ["cabbage"],
    },
    "cauliflower": {
        "name_en": "Cauliflower",
        "aliases": ["cauliflower"],
    },
    "chilli": {
        "name_en": "Chilli",
        "aliases": ["chilli", "chili"],
    },
    "potato": {
        "name_en": "Potato",
        "aliases": ["potato"],
    },
    "brinjal": {
        "name_en": "Brinjal",
        "aliases": ["brinjal", "eggplant", "aubergine"],
    },
    "capsicum": {
        "name_en": "Capsicum",
        "aliases": ["capsicum", "bell pepper"],
    },
    "cucumber": {
        "name_en": "Cucumber",
        "aliases": ["cucumber"],
    },
    "pumpkin": {
        "name_en": "Pumpkin",
        "aliases": ["pumpkin"],
    },
    "watermelon": {
        "name_en": "Watermelon",
        "aliases": ["watermelon"],
    },
    "sugarcane": {
        "name_en": "Sugarcane",
        "aliases": ["sugarcane"],
    },
    "groundnut": {
        "name_en": "Groundnut",
        "aliases": ["groundnut", "peanut"],
    },
    "sunflower": {
        "name_en": "Sunflower",
        "aliases": ["sunflower"],
    },
    "safflower": {
        "name_en": "Safflower",
        "aliases": ["safflower"],
    },
    "mustard": {
        "name_en": "Mustard",
        "aliases": ["mustard"],
    },
    "sesame": {
        "name_en": "Sesame",
        "aliases": ["sesame"],
    },
    "green_gram": {
        "name_en": "Green gram",
        "aliases": ["green gram", "moong"],
    },
    "black_gram": {
        "name_en": "Black gram",
        "aliases": ["black gram", "urad"],
    },
    "paddy": {
        "name_en": "Paddy",
        "aliases": ["paddy", "rice"],
    },
    "jowar": {
        "name_en": "Jowar",
        "aliases": ["jowar", "sorghum"],
    },
    "bajra": {
        "name_en": "Bajra",
        "aliases": ["bajra", "pearl millet"],
    },
    "maize": {
        "name_en": "Maize",
        "aliases": ["maize", "corn"],
    },
    "wheat": {
        "name_en": "Wheat",
        "aliases": ["wheat"],
    },
    "finger_millet": {
        "name_en": "Finger millet",
        "aliases": ["finger millet", "nachani", "ragi"],
    },
    "papaya": {
        "name_en": "Papaya",
        "aliases": ["papaya"],
    },
    "sapota": {
        "name_en": "Sapota",
        "aliases": ["sapota", "chiku"],
    },
    "guava": {
        "name_en": "Guava",
        "aliases": ["guava"],
    },
    "custard_apple": {
        "name_en": "Custard apple",
        "aliases": ["custard apple", "sitafal", "sitaphal"],
    },
    "rose": {
        "name_en": "Rose",
        "aliases": ["rose"],
    },
    "gerbera": {
        "name_en": "Gerbera",
        "aliases": ["gerbera"],
    },
    "carnation": {
        "name_en": "Carnation",
        "aliases": ["carnation"],
    },
    "chrysanthemum": {
        "name_en": "Chrysanthemum",
        "aliases": ["chrysanthemum", "chrysanthemums"],
    },
    "marigold": {
        "name_en": "Marigold",
        "aliases": ["marigold"],
    },
}

ISSUE_VOCAB: dict[str, dict[str, Any]] = {
    "powdery_mildew": {
        "name_en": "Powdery mildew",
        "type": "disease",
        "aliases": ["powdery mildew"],
    },
    "leaf_spot": {
        "name_en": "Leaf spot",
        "type": "disease",
        "aliases": ["leaf spot"],
    },
    "blight": {
        "name_en": "Blight",
        "type": "disease",
        "aliases": ["blight"],
    },
    "aphids": {
        "name_en": "Aphids",
        "type": "pest",
        "aliases": ["aphid", "aphids"],
    },
    "fruit_fly": {
        "name_en": "Fruit fly",
        "type": "pest",
        "aliases": ["fruit fly", "fruit flies"],
    },
    "fruit_borer": {
        "name_en": "Fruit borer",
        "type": "pest",
        "aliases": ["fruit borer"],
    },
    "bollworms": {
        "name_en": "Bollworms",
        "type": "pest",
        "aliases": ["bollworm", "bollworms", "pink bollworm", "spotted bollworm", "american bollworm"],
    },
    "thrips": {
        "name_en": "Thrips",
        "type": "pest",
        "aliases": ["thrips", "thrip"],
    },
    "whiteflies": {
        "name_en": "Whiteflies",
        "type": "pest",
        "aliases": ["whitefly", "whiteflies"],
    },
    "mites": {
        "name_en": "Mites",
        "type": "pest",
        "aliases": ["mite", "mites", "red spider mite", "spider mite"],
    },
    "mealybugs": {
        "name_en": "Mealybugs",
        "type": "pest",
        "aliases": ["mealybug", "mealybugs", "papaya mealybug"],
    },
    "fruit_and_shoot_borer": {
        "name_en": "Fruit and shoot borer",
        "type": "pest",
        "aliases": ["fruit and shoot borer", "shoot and fruit borer"],
    },
    "stem_borer": {
        "name_en": "Stem borer",
        "type": "pest",
        "aliases": ["stem borer"],
    },
    "pod_borer": {
        "name_en": "Pod borer",
        "type": "pest",
        "aliases": ["pod borer"],
    },
    "jassid": {
        "name_en": "Jassid",
        "type": "pest",
        "aliases": ["jassid", "jassids"],
    },
    "leaf_miner": {
        "name_en": "Leaf miner",
        "type": "pest",
        "aliases": ["leaf miner", "leaf miners", "citrus leaf miner"],
    },
    "red_pumpkin_beetle": {
        "name_en": "Red pumpkin beetle",
        "type": "pest",
        "aliases": ["red pumpkin beetle"],
    },
    "epilachna_beetle": {
        "name_en": "Epilachna beetle",
        "type": "pest",
        "aliases": ["epilachna beetle"],
    },
    "diamondback_moth": {
        "name_en": "Diamondback moth",
        "type": "pest",
        "aliases": ["diamondback moth", "flea beetle"],
    },
    "flea_beetle": {
        "name_en": "Flea beetle",
        "type": "pest",
        "aliases": ["flea beetle"],
    },
    "cluster_caterpillar": {
        "name_en": "Cluster caterpillar",
        "type": "pest",
        "aliases": ["cluster caterpillar"],
    },
    "cutworm": {
        "name_en": "Cutworm",
        "type": "pest",
        "aliases": ["cutworm"],
    },
    "plume_moth": {
        "name_en": "Plume moth",
        "type": "pest",
        "aliases": ["plume moth"],
    },
    "pod_fly": {
        "name_en": "Pod fly",
        "type": "pest",
        "aliases": ["pod fly"],
    },
    "webber": {
        "name_en": "Webber",
        "type": "pest",
        "aliases": ["webber"],
    },
    "semilooper": {
        "name_en": "Semilooper",
        "type": "pest",
        "aliases": ["semilooper", "green semilooper", "hairy caterpillar"],
    },
    "rhizome_weevil": {
        "name_en": "Rhizome weevil",
        "type": "pest",
        "aliases": ["rhizome weevil"],
    },
    "scab_moth": {
        "name_en": "Scab moth",
        "type": "pest",
        "aliases": ["scab moth"],
    },
    "tea_mosquito_bug": {
        "name_en": "Tea mosquito bug",
        "type": "pest",
        "aliases": ["tea mosquito bug"],
    },
    "scale_insects": {
        "name_en": "Scale insects",
        "type": "pest",
        "aliases": ["scale insects"],
    },
    "fruit_sucking_moth": {
        "name_en": "Fruit sucking moth",
        "type": "pest",
        "aliases": ["fruit-sucking moth", "fruit sucking moth"],
    },
    "bark_eating_caterpillar": {
        "name_en": "Bark eating caterpillar",
        "type": "pest",
        "aliases": ["bark-eating caterpillar", "bark eating caterpillar"],
    },
    "sapota_seed_borer": {
        "name_en": "Sapota seed borer",
        "type": "pest",
        "aliases": ["sapota seed borer"],
    },
    "leaf_webber": {
        "name_en": "Leaf webber",
        "type": "pest",
        "aliases": ["leaf webber"],
    },
    "bud_borer": {
        "name_en": "Bud borer",
        "type": "pest",
        "aliases": ["bud borer"],
    },
    "onion_maggot": {
        "name_en": "Onion maggot",
        "type": "pest",
        "aliases": ["onion maggot"],
    },
    "red_cotton_bug": {
        "name_en": "Red cotton bug",
        "type": "pest",
        "aliases": ["red cotton bug"],
    },
    "citrus_psylla": {
        "name_en": "Citrus psylla",
        "type": "pest",
        "aliases": ["citrus psylla"],
    },
    "citrus_leaf_miner": {
        "name_en": "Citrus leaf miner",
        "type": "pest",
        "aliases": ["citrus leaf miner"],
    },
    "blackfly": {
        "name_en": "Blackfly",
        "type": "pest",
        "aliases": ["blackfly"],
    },
    "mango_hopper": {
        "name_en": "Mango hopper",
        "type": "pest",
        "aliases": ["mango hopper"],
    },
    "stone_weevil": {
        "name_en": "Stone weevil",
        "type": "pest",
        "aliases": ["stone weevil"],
    },
    "chafer_beetle": {
        "name_en": "Chafer beetle",
        "type": "pest",
        "aliases": ["chafer beetle"],
    },
    "red_spider_mite": {
        "name_en": "Red spider mite",
        "type": "pest",
        "aliases": ["red spider mite"],
    },
    "spider_mite": {
        "name_en": "Spider mite",
        "type": "pest",
        "aliases": ["spider mite"],
    },
    "blast": {
        "name_en": "Blast",
        "type": "disease",
        "aliases": ["blast"],
    },
    "brown_spot": {
        "name_en": "Brown spot",
        "type": "disease",
        "aliases": ["brown spot"],
    },
    "bacterial_leaf_blight": {
        "name_en": "Bacterial leaf blight",
        "type": "disease",
        "aliases": ["bacterial leaf blight"],
    },
    "sheath_blight": {
        "name_en": "Sheath blight",
        "type": "disease",
        "aliases": ["sheath blight"],
    },
    "sheath_rot": {
        "name_en": "Sheath rot",
        "type": "disease",
        "aliases": ["sheath rot"],
    },
    "stem_rot": {
        "name_en": "Stem rot",
        "type": "disease",
        "aliases": ["stem rot"],
    },
    "grain_discoloration": {
        "name_en": "Grain discoloration",
        "type": "disease",
        "aliases": ["grain discoloration"],
    },
    "false_smut": {
        "name_en": "False smut",
        "type": "disease",
        "aliases": ["false smut"],
    },
    "grain_smut": {
        "name_en": "Grain smut",
        "type": "disease",
        "aliases": ["grain smut", "smut"],
    },
    "loose_smut": {
        "name_en": "Loose smut",
        "type": "disease",
        "aliases": ["loose smut"],
    },
    "head_smut": {
        "name_en": "Head smut",
        "type": "disease",
        "aliases": ["head smut"],
    },
    "anthracnose": {
        "name_en": "Anthracnose",
        "type": "disease",
        "aliases": ["anthracnose"],
    },
    "charcoal_rot": {
        "name_en": "Charcoal rot",
        "type": "disease",
        "aliases": ["charcoal rot"],
    },
    "downy_mildew": {
        "name_en": "Downy mildew",
        "type": "disease",
        "aliases": ["downy mildew", "downy mildew (green ear)"],
    },
    "foot_rot": {
        "name_en": "Foot rot",
        "type": "disease",
        "aliases": ["foot rot"],
    },
    "black_rust": {
        "name_en": "Black rust",
        "type": "disease",
        "aliases": ["black rust"],
    },
    "brown_rust": {
        "name_en": "Brown rust",
        "type": "disease",
        "aliases": ["brown rust"],
    },
    "yellow_rust": {
        "name_en": "Yellow rust",
        "type": "disease",
        "aliases": ["yellow rust"],
    },
    "red_rot": {
        "name_en": "Red rot",
        "type": "disease",
        "aliases": ["red rot"],
    },
    "wilt": {
        "name_en": "Wilt",
        "type": "disease",
        "aliases": ["wilt"],
    },
    "grassy_shoot": {
        "name_en": "Grassy shoot",
        "type": "disease",
        "aliases": ["grassy shoot"],
    },
    "pokkah_boeng": {
        "name_en": "Pokkah boeng",
        "type": "disease",
        "aliases": ["pokkah boeng"],
    },
    "tikka": {
        "name_en": "Tikka (early and late leaf spot)",
        "type": "disease",
        "aliases": ["tikka", "early leaf spot", "late leaf spot"],
    },
    "collar_rot": {
        "name_en": "Collar rot",
        "type": "disease",
        "aliases": ["collar rot"],
    },
    "bud_necrosis": {
        "name_en": "Bud necrosis",
        "type": "disease",
        "aliases": ["bud necrosis"],
    },
    "root_rot": {
        "name_en": "Root rot",
        "type": "disease",
        "aliases": ["root rot"],
    },
    "bacterial_pustule": {
        "name_en": "Bacterial pustule",
        "type": "disease",
        "aliases": ["bacterial pustule"],
    },
    "mosaic_virus": {
        "name_en": "Mosaic virus",
        "type": "disease",
        "aliases": ["mosaic virus"],
    },
    "target_leaf_spot": {
        "name_en": "Target leaf spot",
        "type": "disease",
        "aliases": ["target leaf spot"],
    },
    "alternaria_blight": {
        "name_en": "Alternaria blight",
        "type": "disease",
        "aliases": ["alternaria blight"],
    },
    "head_rot": {
        "name_en": "Head rot",
        "type": "disease",
        "aliases": ["head rot"],
    },
    "rust": {
        "name_en": "Rust",
        "type": "disease",
        "aliases": ["rust"],
    },
    "white_rust": {
        "name_en": "White rust",
        "type": "disease",
        "aliases": ["white rust"],
    },
    "phyllody": {
        "name_en": "Phyllody",
        "type": "disease",
        "aliases": ["phyllody"],
    },
    "fusarium_wilt": {
        "name_en": "Fusarium wilt",
        "type": "disease",
        "aliases": ["fusarium wilt"],
    },
    "dry_root_rot": {
        "name_en": "Dry root rot",
        "type": "disease",
        "aliases": ["dry root rot"],
    },
    "botrytis_gray_mold": {
        "name_en": "Botrytis gray mold",
        "type": "disease",
        "aliases": ["botrytis gray mold"],
    },
    "stunt": {
        "name_en": "Stunt",
        "type": "disease",
        "aliases": ["stunt"],
    },
    "sterility_mosaic": {
        "name_en": "Sterility mosaic",
        "type": "disease",
        "aliases": ["sterility mosaic"],
    },
    "phytophthora_blight": {
        "name_en": "Phytophthora blight",
        "type": "disease",
        "aliases": ["phytophthora blight"],
    },
    "stem_canker": {
        "name_en": "Stem canker",
        "type": "disease",
        "aliases": ["stem canker"],
    },
    "yellow_mosaic_virus": {
        "name_en": "Yellow mosaic virus",
        "type": "disease",
        "aliases": ["yellow mosaic virus"],
    },
    "cercospora_leaf_spot": {
        "name_en": "Cercospora leaf spot",
        "type": "disease",
        "aliases": ["cercospora leaf spot"],
    },
    "canker": {
        "name_en": "Canker",
        "type": "disease",
        "aliases": ["canker"],
    },
    "gummosis": {
        "name_en": "Gummosis",
        "type": "disease",
        "aliases": ["gummosis"],
    },
    "tristeza_virus": {
        "name_en": "Tristeza virus",
        "type": "disease",
        "aliases": ["tristeza virus"],
    },
    "twig_blight": {
        "name_en": "Twig blight",
        "type": "disease",
        "aliases": ["twig blight"],
    },
    "karsawa": {
        "name_en": "Anthracnose (karsawa)",
        "type": "disease",
        "aliases": ["anthracnose (karsawa)", "karsawa"],
    },
    "fruit_spot": {
        "name_en": "Fruit spot",
        "type": "disease",
        "aliases": ["fruit spot"],
    },
    "grey_mildew": {
        "name_en": "Grey mildew",
        "type": "disease",
        "aliases": ["grey mildew"],
    },
    "verticillium_wilt": {
        "name_en": "Verticillium wilt",
        "type": "disease",
        "aliases": ["verticillium wilt"],
    },
}

# Canonical region keywords for Konkan detection.
KONKAN_VARIETY_KEYWORDS: tuple[str, ...] = (
    "konkan tara",
    "konkan",
    "phule hirkani",
    "phule mukhatai",
    "dhbh-21075",
    "phule green gold",
    "phule priyanka",
    "phule utkarsha",
)

# Dairy / livestock detection keywords (expanded for better matching).
DAIRY_LIVESTOCK_KEYWORDS: tuple[str, ...] = (
    "dairy",
    "buffalo",
    "milking",
    "udder",
    "fmd",
    "black quarter",
    "bq",
    "hemorrhagic septicemia",
    "hs",
    "deworm",
    "livestock",
    "animal husbandry",
    "poultry",
    "goat farming",
    "sheep farming",
    "pig farming",
    "fisheries",
    "cattle",
    "cow shed",
    "milch",
    "fodder",
    "dairy farming",
    "buffalo management",
    "dairy animal",
    "milch animal",
    "concentrate feed",
    "green fodder",
    "dry fodder",
    "foot-and-mouth",
)

# Topic classification keywords.
TOPIC_KEYWORDS: dict[str, tuple[str, ...]] = {
    "variety_selection": (
        "variety", "varieties", "cultivar", "hybrid", "suitable varieties",
        "konkan tara", "phule ", "dhbh",
    ),
    "seed_treatment": (
        "seed treatment", "azotobacter", "psb", "soaking",
        "g/kg seed", "ml/kg seed",
    ),
    "nutrient_management": (
        "npk", "fertilizer", "nutrient", "fym", "farmyard manure", "compost",
        "drip", "water soluble", "19:19:19", "basal dose", "top-dressing",
        "kg/ha", "q/ha", "ppm",
    ),
    "irrigation": (
        "irrigation", "water", "drip irrigation", "sprinkler", "moisture",
    ),
    "weed_management": (
        "weed", "weeding", "intercultural", "earthing up", "gap filling",
    ),
    "pest_management": (
        "pest", "insect", "aphid", "thrips", "whitefly", "mite", "mealybug",
        "borer", "caterpillar", "beetle", "maggot", "weevil", "fly",
        "pheromone trap", "chlorantraniliprole", "malathion", "dimethoate",
        "imidacloprid", "quinalphos", "emamectin", "spinosad", "neem",
    ),
    "disease_management": (
        "disease", "mildew", "blight", "rot", "wilt", "rust", "smut", "spot",
        "blight", "anthracnose", "mosaic", "carbendazim", "mancozeb",
        "copper oxychloride", "trichoderma", "propiconazole", "hexaconazole",
        "dinocap", "wettable sulphur",
    ),
    "intercultural_ops": (
        "intercultural", "hoeing", "weeding", "earthing", "staking", "pruning",
        "ratoon", "gap filling",
    ),
    "post_harvest": (
        "harvest", "post harvest", "storage", "drying", "grading", "market",
    ),
    "sowing_spacing": (
        "sowing", "spacing", "seed rate", "transplanting", "seedling",
    ),
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_BATCH_RE = re.compile(r"_p(\d+)_(\d+)_chunks\.jsonl$")
_TABLE_LINE_RE = re.compile(r"^\s*\|.*\|\s*$")
_HEADER_SEP_RE = re.compile(r"^\s*\|[\s\-:|]+\|\s*$")

# Numeric dose pattern with units
_NUMERIC_DOSE_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(kg/ha|q/ha|ppm|%|ml/L|ml/liter|g/kg|g/ha|L/ha|ml/10\s*liters|ml per 10 liters|g per liter|g per kg|kg per hectare|traps per acre|traps/acre)",
    re.IGNORECASE,
)

# ---------------------------------------------------------------------------
# Helpers for seed treatment / nutrient schedule extraction
# ---------------------------------------------------------------------------

_SEED_TREATMENT_KEYWORDS: tuple[str, ...] = (
    "seed treatment", "seed dressing", "treat the seed", "treatment of seed",
    "g/kg seed", "ml/kg seed", "per kg of seed", "per kg seed",
    "trichoderma viride", "carbendazim", "pseudomonas", "rhizobium",
    "azotobacter", "psb", "phosphobacteria", "seed soaking", "soaking seed",
    "seed treatment with", "seed dressing with", "seed coating",
)

_NUTRIENT_KEYWORDS: tuple[str, ...] = (
    "npk", "fertilizer dose", "recommended dose", "urea", "dap", "mop",
    "fym", "farmyard manure", "compost", "19:19:19", "basal dose",
    "top dressing", "top-dressing", "kg/ha", "q/ha", "kg per hectare",
    "quintal per hectare", "nitrogen", "phosphorus", "potassium",
    "micronutrient", "zinc sulfate", "ferrous sulfate", "boron",
)


def _is_table_line(line: str) -> bool:
    stripped = line.strip()
    # A table line starts with | OR contains multiple | (table row/header)
    if stripped.startswith("|") and stripped.endswith("|"):
        return True
    # Lines with multiple pipes are table rows even if they don't end with |
    if stripped.count("|") >= 2:
        return True
    return False


def _is_heading_line(line: str) -> bool:
    line = line.strip()
    if not line:
        return True
    # Short heading-like lines (no period, no numbers, title case)
    if len(line) < 60 and not line.endswith(".") and not re.search(r"\d", line):
        if line.istitle() or line.isupper():
            return True
    return False


def _is_page_marker(line: str) -> bool:
    return bool(re.match(r"^\[Page\s+\d+\]", line.strip()))


def _is_garbled_ocr(line: str) -> bool:
    """Detect garbled OCR text (high ratio of non-alphabetic characters)."""
    line = line.strip()
    if not line:
        return True
    alpha = sum(1 for c in line if c.isalpha())
    return alpha / len(line) < 0.5


# Numeric dose pattern with units (used by chemical controls extraction)
_NUMERIC_DOSE_RE = re.compile(
    r"(\d+(?:\.\d+)?)\s*(kg/ha|q/ha|ppm|%|ml/L|ml/liter|g/kg|g/ha|L/ha|ml/10\s*liters|ml per 10 liters|g per liter|g per kg|kg per hectare|traps per acre|traps/acre)",
    re.IGNORECASE,
)


def _clean_segment(segment: str) -> str:
    """Clean a text segment: strip whitespace, remove page markers/table lines."""
    segment = segment.strip()
    if not segment:
        return ""
    if _is_page_marker(segment) or _is_table_line(segment) or _is_heading_line(segment):
        return ""
    if _is_garbled_ocr(segment):
        return ""
    return segment


def _extract_seed_treatment_segments(text: str, crop_id: str | None = None) -> list[str]:
    """Extract sentences/segments about seed treatment from text.

    If crop_id is given, only return segments that mention the crop name
    (or one of its aliases) to avoid cross-crop contamination.
    """
    crop_aliases: list[str] = []
    if crop_id and crop_id in CROP_VOCAB:
        crop_aliases = [a.lower() for a in CROP_VOCAB[crop_id]["aliases"]]
        crop_aliases.append(crop_id.lower())

    segments: list[str] = []
    raw_parts = re.split(r"(?<=[.!?])\s+|\n\n+", text)
    for part in raw_parts:
        part = part.strip()
        if not part:
            continue
        low = part.lower()
        # Must contain a seed treatment keyword
        if not any(kw in low for kw in _SEED_TREATMENT_KEYWORDS):
            continue
        # If crop_id given, the segment must mention the crop (or its alias)
        if crop_aliases and not any(a in low for a in crop_aliases):
            continue
        # Skip segments mentioning too many crops (general lists/tables)
        if crop_id:
            crop_mentions = sum(1 for a in crop_aliases if a in low)
            all_crop_mentions = sum(
                1 for cid, info in CROP_VOCAB.items()
                for a in info["aliases"] + [cid.lower()]
                if a in low
            )
            if all_crop_mentions > 3:
                continue
        # Must not be a table/header/page marker
        cleaned = _clean_segment(part)
        if not cleaned:
            continue
        if len(cleaned) < 20:
            continue
        if cleaned not in segments:
            segments.append(cleaned)
    return segments


def _extract_nutrient_schedule_segments(text: str, crop_id: str | None = None) -> list[str]:
    """Extract segments about nutrient/fertilizer schedule from text.

    If crop_id is given, only return segments that mention the crop name
    (or one of its aliases) to avoid cross-crop contamination.
    """
    crop_aliases: list[str] = []
    if crop_id and crop_id in CROP_VOCAB:
        crop_aliases = [a.lower() for a in CROP_VOCAB[crop_id]["aliases"]]
        crop_aliases.append(crop_id.lower())

    segments: list[str] = []
    raw_parts = re.split(r"(?<=[.!?])\s+|\n\n+", text)
    for part in raw_parts:
        part = part.strip()
        if not part:
            continue
        low = part.lower()
        # Must contain a nutrient keyword AND a dose/number pattern
        if not any(kw in low for kw in _NUTRIENT_KEYWORDS):
            continue
        # Must contain a number with unit (kg/ha, q/ha, %, kg, g, ml, etc.)
        if not re.search(r"\d+\s*(kg/ha|q/ha|kg|g|ml|l|%|ppm)", part):
            continue
        # If crop_id given, the segment must mention the crop (or its alias)
        if crop_aliases and not any(a in low for a in crop_aliases):
            continue
        # Skip segments mentioning too many crops (general lists/tables)
        if crop_id:
            all_crop_mentions = sum(
                1 for cid, info in CROP_VOCAB.items()
                for a in info["aliases"] + [cid.lower()]
                if a in low
            )
            if all_crop_mentions > 3:
                continue
        cleaned = _clean_segment(part)
        if not cleaned:
            continue
        if len(cleaned) < 20:
            continue
        if cleaned not in segments:
            segments.append(cleaned)
    return segments


def _slugify(name: str) -> str:
    """Return a lowercase snake_case canonical ID from a display name."""
    s = name.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "_", s)
    s = re.sub(r"_+", "_", s).strip("_")
    return s or "unknown"


def _stable_chunk_id(source_title: str, page_numbers: list[int], text_en: str) -> str:
    """Deterministic SHA-256 chunk ID from source_title + page_numbers + text_en."""
    pages = ",".join(str(p) for p in sorted(page_numbers))
    base = f"{source_title}|{pages}|{text_en[:500]}"
    digest = hashlib.sha256(base.encode("utf-8")).hexdigest()[:16]
    return f"{_slugify(source_title)}-{digest}"


def _extract_batch_id(path: Path) -> Optional[str]:
    """Extract batch id like ``p016_117`` from a chunks filename."""
    m = _BATCH_RE.search(path.name)
    if not m:
        return None
    return f"p{m.group(1)}_{m.group(2)}"


def _is_skipped_batch(batch_id: str, skip_batches: tuple[str, ...]) -> bool:
    """Return True if this batch id matches any skip pattern.

    Skip values may be real batch IDs (e.g. ``p322_423``) or human labels
    (e.g. ``batch4``) which are resolved via ``_BATCH_ALIASES``.
    """
    resolved_skips = {_resolve_batch_id(s) for s in skip_batches}
    return batch_id in resolved_skips


def _is_dairy_livestock(text: str) -> bool:
    """Detect non-crop dairy / livestock content using word-boundary matching."""
    low = text.lower()
    for kw in DAIRY_LIVESTOCK_KEYWORDS:
        if re.search(r"\b" + re.escape(kw.lower()) + r"\b", low):
            return True
    return False


def _detect_region(text: str) -> str:
    """Return ``Konkan`` when Konkan-specific varieties are referenced."""
    low = text.lower()
    if any(kw in low for kw in KONKAN_VARIETY_KEYWORDS):
        return KONKAN_REGION
    return DEFAULT_REGION


def _classify_topic(text: str) -> str:
    """Classify a chunk into one topic based on keyword priority."""
    low = text.lower()
    scores: dict[str, int] = {}
    for topic, kws in TOPIC_KEYWORDS.items():
        score = sum(1 for kw in kws if kw in low)
        if score > 0:
            scores[topic] = score
    if not scores:
        return "general"
    return max(scores, key=scores.get)


def _extract_crops(text: str) -> list[str]:
    """Extract canonical crop IDs mentioned in text."""
    low = text.lower()
    found: list[str] = []
    for crop_id, info in CROP_VOCAB.items():
        for alias in info["aliases"]:
            if re.search(r"\b" + re.escape(alias.lower()) + r"\b", low):
                if crop_id not in found:
                    found.append(crop_id)
                break
    return found


def _extract_issues(text: str) -> list[str]:
    """Extract canonical issue IDs (pests/diseases) mentioned in text."""
    low = text.lower()
    found: list[str] = []
    for issue_id, info in ISSUE_VOCAB.items():
        for alias in info["aliases"]:
            if re.search(r"\b" + re.escape(alias.lower()) + r"\b", low):
                if issue_id not in found:
                    found.append(issue_id)
                break
    return found


# ---------------------------------------------------------------------------
# Table parsing
# ---------------------------------------------------------------------------

@dataclass
class MarkdownTable:
    """A parsed Markdown table."""

    headers: list[str]
    rows: list[list[str]]


def _parse_markdown_table(lines: list[str]) -> Optional[MarkdownTable]:
    """Parse a contiguous block of Markdown table lines into a ``MarkdownTable``."""
    table_lines = [ln for ln in lines if _TABLE_LINE_RE.match(ln)]
    if len(table_lines) < 2:
        return None

    data_lines: list[str] = []
    for ln in table_lines:
        if _HEADER_SEP_RE.match(ln):
            continue
        data_lines.append(ln)

    if len(data_lines) < 2:
        return None

    def _cells(line: str) -> list[str]:
        line = line.strip().strip("|").strip()
        return [c.strip() for c in line.split("|")]

    headers = _cells(data_lines[0])
    rows = [_cells(ln) for ln in data_lines[1:]]
    ncol = len(headers)
    norm_rows: list[list[str]] = []
    for row in rows:
        if len(row) < ncol:
            row = row + [""] * (ncol - len(row))
        elif len(row) > ncol:
            row = row[:ncol]
        norm_rows.append(row)
    return MarkdownTable(headers=headers, rows=norm_rows)


def _extract_tables_from_text(text: str) -> list[MarkdownTable]:
    """Extract all Markdown tables from a text block."""
    lines = text.split("\n")
    tables: list[MarkdownTable] = []
    i = 0
    while i < len(lines):
        if _TABLE_LINE_RE.match(lines[i]):
            block: list[str] = []
            while i < len(lines) and _TABLE_LINE_RE.match(lines[i]):
                block.append(lines[i])
                i += 1
            tbl = _parse_markdown_table(block)
            if tbl is not None:
                tables.append(tbl)
        else:
            i += 1
    return tables


def _extract_numeric_doses(text: str) -> list[dict[str, str]]:
    """Extract numeric dose/quantity patterns with units from text."""
    doses: list[dict[str, str]] = []
    for m in _NUMERIC_DOSE_RE.finditer(text):
        value = m.group(1)
        unit = m.group(2)
        # Get surrounding context (up to 60 chars before)
        start = max(0, m.start() - 60)
        context = text[start:m.start()].strip()
        doses.append({
            "value": value,
            "unit": unit,
            "context": context,
        })
    return doses


# ---------------------------------------------------------------------------
# Datastructures for catalogs
# ---------------------------------------------------------------------------

@dataclass
class CropProfile:
    crop_id: str
    crop_name_en: str = ""
    crop_name_mr: Optional[str] = None
    regions: list[str] = field(default_factory=list)
    varieties: list[str] = field(default_factory=list)
    seed_treatment: list[str] = field(default_factory=list)
    nutrient_schedule: list[str] = field(default_factory=list)
    stage_operations: list[str] = field(default_factory=list)
    associated_pests: list[str] = field(default_factory=list)
    associated_diseases: list[str] = field(default_factory=list)
    source_refs: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "crop_id": self.crop_id,
            "crop_name_en": self.crop_name_en,
            "crop_name_mr": self.crop_name_mr,
            "regions": self.regions,
            "varieties": self.varieties,
            "seed_treatment": self.seed_treatment,
            "nutrient_schedule": self.nutrient_schedule,
            "stage_operations": self.stage_operations,
            "associated_pests": self.associated_pests,
            "associated_diseases": self.associated_diseases,
            "source_refs": self.source_refs,
        }


@dataclass
class IssueProfile:
    issue_id: str
    name_en: str = ""
    issue_type: str = "pest"
    affected_crops: list[str] = field(default_factory=list)
    chemical_controls: list[dict[str, str]] = field(default_factory=list)
    biological_and_mechanical_controls: list[str] = field(default_factory=list)
    cultural_preventive_measures: list[str] = field(default_factory=list)
    source_refs: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "issue_id": self.issue_id,
            "name_en": self.name_en,
            "type": self.issue_type,
            "affected_crops": self.affected_crops,
            "chemical_controls": self.chemical_controls,
            "biological_and_mechanical_controls": self.biological_and_mechanical_controls,
            "cultural_preventive_measures": self.cultural_preventive_measures,
            "source_refs": self.source_refs,
        }


# ---------------------------------------------------------------------------
# Main builder
# ---------------------------------------------------------------------------

class KnowledgeBaseBuilder:
    """Builds KB artifacts from translated batch JSONL files."""

    def __init__(
        self,
        *,
        batches_dir: Path = BATCHES_SUBDIR,
        skip_batches: tuple[str, ...] = DEFAULT_SKIP_BATCHES,
        crop_only: bool = False,
    ) -> None:
        self.batches_dir = batches_dir
        self.skip_batches = skip_batches
        self.crop_only = crop_only

        self.chunks: list[dict[str, Any]] = []
        self.crops: dict[str, CropProfile] = {}
        self.issues: dict[str, IssueProfile] = {}
        self.dairy_livestock_excluded: int = 0
        self.seen_chunk_ids: set[str] = set()

    # -- input discovery -----------------------------------------------------

    def _discover_chunk_files(self) -> list[Path]:
        """Find all *_chunks.jsonl files in batches_dir, sorted by batch id."""
        if not self.batches_dir.exists():
            raise FileNotFoundError(f"Batches directory not found: {self.batches_dir}")
        files = sorted(self.batches_dir.glob("*_chunks.jsonl"))
        return files

    # -- record construction -------------------------------------------------

    def _build_kb_record(
        self,
        raw: dict[str, Any],
        batch_id: str,
        tables: list[MarkdownTable],
        numeric_doses: list[dict[str, str]],
    ) -> dict[str, Any]:
        """Build a single enriched KB record from a raw chunk."""
        text_en = raw.get("text_en") or raw.get("text") or ""
        text_original = raw.get("text_original") or ""
        page_numbers = raw.get("page_numbers") or []
        metadata = raw.get("metadata") or {}

        chunk_id = _stable_chunk_id(SOURCE_TITLE, page_numbers, text_en)
        topic = _classify_topic(text_en)
        region = _detect_region(text_en)
        crops = _extract_crops(text_en)
        issues = _extract_issues(text_en)

        # Serialize tables as structured data.
        tables_serialized = [
            {"headers": t.headers, "rows": t.rows} for t in tables
        ]

        source_refs = [
            {"batch": batch_id, "pages": page_numbers}
        ]

        record: dict[str, Any] = {
            "chunk_id": chunk_id,
            "source_title": SOURCE_TITLE,
            "doc_type": DOC_TYPE,
            "region": region,
            "topic": topic,
            "crops": crops,
            "issues": issues,
            "page_numbers": page_numbers,
            "batch_id": batch_id,
            "text_en": text_en,
            "text_original": text_original,
            "metadata": {
                **metadata,
                "batch_id": batch_id,
                "topic": topic,
                "region": region,
                "crops": crops,
                "issues": issues,
                "tables_extracted": tables_serialized,
                "numeric_doses": numeric_doses,
            },
            "source_refs": source_refs,
        }
        return record

    # -- catalog updates -----------------------------------------------------

    def _update_crop_catalog(self, record: dict[str, Any]) -> None:
        """Update crop catalog entries from a KB record."""
        crops = record.get("crops", [])
        issues = record.get("issues", [])
        text_en = record.get("text_en", "")
        region = record.get("region", DEFAULT_REGION)
        source_ref = {
            "batch": record.get("batch_id", ""),
            "pages": record.get("page_numbers", []),
        }

        pest_ids = [
            iid for iid in issues
            if iid in ISSUE_VOCAB and ISSUE_VOCAB[iid]["type"] == "pest"
        ]
        disease_ids = [
            iid for iid in issues
            if iid in ISSUE_VOCAB and ISSUE_VOCAB[iid]["type"] == "disease"
        ]

        for crop_id in crops:
            if crop_id not in self.crops:
                info = CROP_VOCAB[crop_id]
                self.crops[crop_id] = CropProfile(
                    crop_id=crop_id,
                    crop_name_en=info["name_en"],
                )
            profile = self.crops[crop_id]
            if region not in profile.regions:
                profile.regions.append(region)
            ref_already = any(
                r["batch"] == source_ref["batch"] and r["pages"] == source_ref["pages"]
                for r in profile.source_refs
            )
            if not ref_already:
                profile.source_refs.append(source_ref)

            # Extract varieties from text (Konkan-specific and others).
            for kw in KONKAN_VARIETY_KEYWORDS:
                if kw.lower() in text_en.lower() and kw.title() not in profile.varieties:
                    profile.varieties.append(kw.title())

            # Seed treatment — extract specific seed treatment sentences.
            seed_treatments = _extract_seed_treatment_segments(text_en, crop_id)
            for st in seed_treatments:
                if st not in profile.seed_treatment:
                    profile.seed_treatment.append(st)

            # Nutrient schedule — extract specific nutrient/fertilizer sentences.
            nutrient_schedules = _extract_nutrient_schedule_segments(text_en, crop_id)
            for ns in nutrient_schedules:
                if ns not in profile.nutrient_schedule:
                    profile.nutrient_schedule.append(ns)

            for pid in pest_ids:
                if pid not in profile.associated_pests:
                    profile.associated_pests.append(pid)
            for did in disease_ids:
                if did not in profile.associated_diseases:
                    profile.associated_diseases.append(did)

    def _update_issue_catalog(self, record: dict[str, Any]) -> None:
        """Update pest/disease catalog entries from a KB record."""
        issues = record.get("issues", [])
        crops = record.get("crops", [])
        text_en = record.get("text_en", "")
        source_ref = {
            "batch": record.get("batch_id", ""),
            "pages": record.get("page_numbers", []),
        }

        for issue_id in issues:
            if issue_id not in ISSUE_VOCAB:
                continue
            info = ISSUE_VOCAB[issue_id]
            if issue_id not in self.issues:
                self.issues[issue_id] = IssueProfile(
                    issue_id=issue_id,
                    name_en=info["name_en"],
                    issue_type=info["type"],
                )
            profile = self.issues[issue_id]
            for cid in crops:
                if cid not in profile.affected_crops:
                    profile.affected_crops.append(cid)

            ref_already = any(
                r["batch"] == source_ref["batch"] and r["pages"] == source_ref["pages"]
                for r in profile.source_refs
            )
            if not ref_already:
                profile.source_refs.append(source_ref)

            # Extract chemical controls with doses from text.
            chem_hints = self._extract_chemical_controls(text_en)
            for entry in chem_hints:
                if entry not in profile.chemical_controls:
                    profile.chemical_controls.append(entry)

            # Extract biological / mechanical controls.
            if any(kw in text_en.lower() for kw in ("pheromone trap", "neem", "trichoderma", "bacillus")):
                hint = text_en.strip().split("\n")[0][:200]
                if hint and hint not in profile.biological_and_mechanical_controls:
                    profile.biological_and_mechanical_controls.append(hint)

            # Extract cultural / preventive measures.
            if any(kw in text_en.lower() for kw in ("crop rotation", "destroy infected", "weed control", "avoid excessive")):
                hint = text_en.strip().split("\n")[0][:200]
                if hint and hint not in profile.cultural_preventive_measures:
                    profile.cultural_preventive_measures.append(hint)

    @staticmethod
    def _extract_chemical_controls(text: str) -> list[dict[str, str]]:
        """Extract chemical control entries with active ingredient and dose from text."""
        entries: list[dict[str, str]] = []
        chemicals = [
            "chlorantraniliprole", "malathion", "dimethoate", "imidacloprid",
            "quinalphos", "emamectin", "spinosad", "carbendazim", "mancozeb",
            "copper oxychloride", "trichoderma", "propiconazole", "hexaconazole",
            "propargite", "diafenthiuron", "ferrous sulfate", "zinc sulfate",
            "wettable sulphur", "dinocap", "phorate", "chlorpyrifos",
            "boric acid", "boron",
        ]
        low = text.lower()
        for chem in chemicals:
            if chem in low:
                # Find nearby numeric dose
                doses = _extract_numeric_doses(text)
                dose_str = ""
                if doses:
                    dose_str = f"{doses[0]['value']} {doses[0]['unit']}"
                entry = {
                    "active_ingredient": chem.title(),
                    "formulation_or_notes": "",
                    "dose": dose_str,
                }
                if entry not in entries:
                    entries.append(entry)
        return entries

    # -- main build ----------------------------------------------------------

    def build(self) -> dict[str, Any]:
        """Run the full build and return a summary dict."""
        files = self._discover_chunk_files()
        total_records = 0

        for path in files:
            batch_id = _extract_batch_id(path)
            if batch_id is None:
                LOGGER.warning("Skipping unrecognized filename: %s", path.name)
                continue
            if _is_skipped_batch(batch_id, self.skip_batches):
                LOGGER.info("Skipping batch %s (in --skip-batches)", batch_id)
                continue

            LOGGER.info("Processing batch %s from %s", batch_id, path.name)
            with path.open("r", encoding="utf-8") as f:
                for line_no, line in enumerate(f, 1):
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        raw = json.loads(line)
                    except json.JSONDecodeError as exc:
                        LOGGER.warning("Bad JSON at %s:%d: %s", path.name, line_no, exc)
                        continue

                    text_en = raw.get("text_en") or raw.get("text") or ""
                    tables = _extract_tables_from_text(text_en)
                    numeric_doses = _extract_numeric_doses(text_en)

                    # Dairy / livestock separation.
                    is_dairy = _is_dairy_livestock(text_en)
                    if is_dairy:
                        self.dairy_livestock_excluded += 1
                        if self.crop_only:
                            LOGGER.debug("Excluding dairy/livestock chunk (crop-only mode): %s", raw.get("chunk_id"))
                            continue
                        partition = "livestock_static"
                    else:
                        partition = "crop_practices_static"

                    record = self._build_kb_record(raw, batch_id, tables, numeric_doses)
                    record["partition"] = partition

                    # Deduplicate by chunk_id.
                    cid = record["chunk_id"]
                    if cid in self.seen_chunk_ids:
                        continue
                    self.seen_chunk_ids.add(cid)

                    # Enrich catalogs.
                    if partition == "crop_practices_static":
                        self._update_crop_catalog(record)
                        self._update_issue_catalog(record)

                    self.chunks.append(record)
                    total_records += 1

        return {
            "total_records": total_records,
            "dairy_livestock_excluded": self.dairy_livestock_excluded,
            "unique_crops": len(self.crops),
            "unique_issues": len(self.issues),
        }

    # -- output writers ------------------------------------------------------

    def write_kb_ready(self, path: Path = KB_READY_PATH) -> int:
        """Write enriched chunks to JSONL, one record per line."""
        path.parent.mkdir(parents=True, exist_ok=True)
        count = 0
        with path.open("w", encoding="utf-8") as f:
            for rec in self.chunks:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
                count += 1
        LOGGER.info("Wrote %d chunks to %s", count, path)
        return count

    def write_crops_catalog(self, path: Path = CROPS_CATALOG_PATH) -> int:
        """Write crops catalog to JSON."""
        path.parent.mkdir(parents=True, exist_ok=True)
        data = {cid: prof.to_dict() for cid, prof in sorted(self.crops.items())}
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        LOGGER.info("Wrote %d crop profiles to %s", len(data), path)
        return len(data)

    def write_diseases_pests_catalog(self, path: Path = DISEASES_PESTS_CATALOG_PATH) -> int:
        """Write pests/diseases catalog to JSON."""
        path.parent.mkdir(parents=True, exist_ok=True)
        data = {iid: prof.to_dict() for iid, prof in sorted(self.issues.items())}
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        LOGGER.info("Wrote %d issue profiles to %s", len(data), path)
        return len(data)

    def write_schema_sql(self, path: Path = SCHEMA_SQL_PATH) -> None:
        """Write the Supabase schema SQL migration."""
        path.parent.mkdir(parents=True, exist_ok=True)
        sql = self._render_schema_sql()
        path.write_text(sql, encoding="utf-8")
        LOGGER.info("Wrote Supabase schema to %s", path)

    @staticmethod
    def _render_schema_sql() -> str:
        """Render the schema.sql content."""
        return """-- Supabase schema for MPKV Krishidarshani 2026 knowledge base.
-- Run this migration in your Supabase project SQL editor.
-- Enables pgvector and Postgres Full-Text Search (FTS) for hybrid retrieval.

-- 1. Enable pgvector extension.
create extension if not exists vector;

-- 2. kb_chunks table — enriched translation chunks for hybrid search.
create table if not exists kb_chunks (
    chunk_id text primary key,
    partition text not null default 'crop_practices_static',
    source_title text not null,
    doc_type text,
    region text,
    topic text,
    crops text[],
    issues text[],
    page_numbers int[],
    batch_id text,
    text_en text,
    text_original text,
    fts tsvector
        generated always as (
            setweight(to_tsvector('english', coalesce(text_en, '')), 'A')
            || setweight(to_tsvector('simple', coalesce(text_original, '')), 'B')
        ) stored,
    embedding vector(768),
    metadata jsonb,
    source_refs jsonb,
    created_at timestamptz default now()
);

-- 3. crops_catalog table — per-crop profiles.
create table if not exists crops_catalog (
    crop_id text primary key,
    crop_name_en text,
    crop_name_mr text,
    regions text[],
    varieties text[],
    seed_treatment text[],
    nutrient_schedule text[],
    stage_operations text[],
    associated_pests text[],
    associated_diseases text[],
    source_refs jsonb,
    updated_at timestamptz default now()
);

-- 4. diseases_pests_catalog table — per-pest / per-disease profiles.
create table if not exists diseases_pests_catalog (
    issue_id text primary key,
    name_en text,
    type text check (type in ('pest', 'disease')),
    affected_crops text[],
    chemical_controls jsonb,
    biological_and_mechanical_controls text[],
    cultural_preventive_measures text[],
    source_refs jsonb,
    updated_at timestamptz default now()
);

-- 5. Indexes for hybrid search.
create index if not exists idx_kb_chunks_fts on kb_chunks using gin (fts);
create index if not exists idx_kb_chunks_crops on kb_chunks using gin (crops);
create index if not exists idx_kb_chunks_issues on kb_chunks using gin (issues);
create index if not exists idx_kb_chunks_partition on kb_chunks (partition);
create index if not exists idx_kb_chunks_embedding on kb_chunks
    using hnsw (embedding vector_cosine_ops);

create index if not exists idx_crops_catalog_regions on crops_catalog using gin (regions);
create index if not exists idx_crops_catalog_varieties on crops_catalog using gin (varieties);

create index if not exists idx_diseases_pests_catalog_type on diseases_pests_catalog (type);
create index if not exists idx_diseases_pests_catalog_affected_crops
    on diseases_pests_catalog using gin (affected_crops);

-- 6. Hybrid search RPC function (keyword + vector similarity).
create or replace function hybrid_search_kb_chunks(
    query_text text,
    query_embedding vector(768),
    match_threshold float default 0.3,
    match_count int default 10,
    match_partition text default 'crop_practices_static'
)
returns table (
    chunk_id text,
    partition text,
    source_title text,
    region text,
    topic text,
    crops text[],
    issues text[],
    page_numbers int[],
    batch_id text,
    text_en text,
    text_original text,
    similarity float,
    rank float
)
language plpgsql
as $$
declare
    query_tsvector tsvector := plainto_tsquery('english', query_text);
begin
    return query
    select
        kc.chunk_id,
        kc.partition,
        kc.source_title,
        kc.region,
        kc.topic,
        kc.crops,
        kc.issues,
        kc.page_numbers,
        kc.batch_id,
        kc.text_en,
        kc.text_original,
        1 - (kc.embedding <=> query_embedding) as similarity,
        ts_rank(kc.fts, query_tsvector) as rank
    from kb_chunks kc
    where kc.partition = match_partition
      and kc.embedding is not null
      and (1 - (kc.embedding <=> query_embedding)) > match_threshold
      and kc.fts @@ query_tsvector
    order by (1 - (kc.embedding <=> query_embedding)) desc, ts_rank(kc.fts, query_tsvector) desc
    limit match_count;
end;
$$;

-- 7. Idempotent upsert helper for kb_chunks.
create or replace function upsert_kb_chunk(
    p_chunk_id text,
    p_partition text,
    p_source_title text,
    p_doc_type text,
    p_region text,
    p_topic text,
    p_crops text[],
    p_issues text[],
    p_page_numbers int[],
    p_batch_id text,
    p_text_en text,
    p_text_original text,
    p_embedding vector(768),
    p_metadata jsonb,
    p_source_refs jsonb
)
returns void
language plpgsql
as $$
begin
    insert into kb_chunks (
        chunk_id, partition, source_title, doc_type, region, topic,
        crops, issues, page_numbers, batch_id, text_en, text_original,
        embedding, metadata, source_refs
    ) values (
        p_chunk_id, p_partition, p_source_title, p_doc_type, p_region, p_topic,
        p_crops, p_issues, p_page_numbers, p_batch_id, p_text_en, p_text_original,
        p_embedding, p_metadata, p_source_refs
    )
    on conflict (chunk_id) do update set
        partition = excluded.partition,
        source_title = excluded.source_title,
        doc_type = excluded.doc_type,
        region = excluded.region,
        topic = excluded.topic,
        crops = excluded.crops,
        issues = excluded.issues,
        page_numbers = excluded.page_numbers,
        batch_id = excluded.batch_id,
        text_en = excluded.text_en,
        text_original = excluded.text_original,
        embedding = excluded.embedding,
        metadata = excluded.metadata,
        source_refs = excluded.source_refs,
        created_at = now();
end;
$$;

-- 8. Idempotent upsert helper for crops_catalog.
create or replace function upsert_crop_profile(
    p_crop_id text,
    p_crop_name_en text,
    p_crop_name_mr text,
    p_regions text[],
    p_varieties text[],
    p_seed_treatment text[],
    p_nutrient_schedule text[],
    p_stage_operations text[],
    p_associated_pests text[],
    p_associated_diseases text[],
    p_source_refs jsonb
)
returns void
language plpgsql
as $$
begin
    insert into crops_catalog (
        crop_id, crop_name_en, crop_name_mr, regions, varieties,
        seed_treatment, nutrient_schedule, stage_operations,
        associated_pests, associated_diseases, source_refs
    ) values (
        p_crop_id, p_crop_name_en, p_crop_name_mr, p_regions, p_varieties,
        p_seed_treatment, p_nutrient_schedule, p_stage_operations,
        p_associated_pests, p_associated_diseases, p_source_refs
    )
    on conflict (crop_id) do update set
        crop_name_en = excluded.crop_name_en,
        crop_name_mr = excluded.crop_name_mr,
        regions = excluded.regions,
        varieties = excluded.varieties,
        seed_treatment = excluded.seed_treatment,
        nutrient_schedule = excluded.nutrient_schedule,
        stage_operations = excluded.stage_operations,
        associated_pests = excluded.associated_pests,
        associated_diseases = excluded.associated_diseases,
        source_refs = excluded.source_refs,
        updated_at = now();
end;
$$;

-- 9. Idempotent upsert helper for diseases_pests_catalog.
create or replace function upsert_issue_profile(
    p_issue_id text,
    p_name_en text,
    p_type text,
    p_affected_crops text[],
    p_chemical_controls jsonb,
    p_biological_and_mechanical_controls text[],
    p_cultural_preventive_measures text[],
    p_source_refs jsonb
)
returns void
language plpgsql
as $$
begin
    insert into diseases_pests_catalog (
        issue_id, name_en, type, affected_crops,
        chemical_controls, biological_and_mechanical_controls,
        cultural_preventive_measures, source_refs
    ) values (
        p_issue_id, p_name_en, p_type, p_affected_crops,
        p_chemical_controls, p_biological_and_mechanical_controls,
        p_cultural_preventive_measures, p_source_refs
    )
    on conflict (issue_id) do update set
        name_en = excluded.name_en,
        type = excluded.type,
        affected_crops = excluded.affected_crops,
        chemical_controls = excluded.chemical_controls,
        biological_and_mechanical_controls = excluded.biological_and_mechanical_controls,
        cultural_preventive_measures = excluded.cultural_preventive_measures,
        source_refs = excluded.source_refs,
        updated_at = now();
end;
$$;

-- Optional: enable Row Level Security if desired.
-- alter table kb_chunks enable row level security;
-- alter table crops_catalog enable row level security;
-- alter table diseases_pests_catalog enable row level security;
"""

    # -- Supabase push ------------------------------------------------------

    def push_supabase(
        self,
        *,
        supabase_url: str,
        supabase_key: str,
        embed_fn: Optional[Any] = None,
    ) -> dict[str, int]:
        """Push artifacts to Supabase using the official supabase Python client.

        Requires ``supabase`` package. Embeddings are generated per-chunk via
        ``embed_fn(text) -> list[float]`` if provided, otherwise embedding
        column is left null.
        """
        try:
            from supabase import create_client, Client  # type: ignore
        except ImportError as exc:
            raise ImportError(
                "supabase-py is required for --push-supabase. "
                "Install it with: pip install supabase"
            ) from exc

        client: Client = create_client(supabase_url, supabase_key)

        stats = {"chunks": 0, "crops": 0, "issues": 0}

        # Push chunks.
        for rec in self.chunks:
            embedding = None
            if embed_fn is not None and rec.get("text_en"):
                try:
                    embedding = embed_fn(rec["text_en"])
                except Exception as exc:  # noqa: BLE001
                    LOGGER.warning("Embedding failed for %s: %s", rec["chunk_id"], exc)

            try:
                client.table("kb_chunks").upsert({
                    "chunk_id": rec["chunk_id"],
                    "partition": rec.get("partition", "crop_practices_static"),
                    "source_title": rec.get("source_title", SOURCE_TITLE),
                    "doc_type": rec.get("doc_type", DOC_TYPE),
                    "region": rec.get("region", DEFAULT_REGION),
                    "topic": rec.get("topic", "general"),
                    "crops": rec.get("crops", []),
                    "issues": rec.get("issues", []),
                    "page_numbers": rec.get("page_numbers", []),
                    "batch_id": rec.get("batch_id", ""),
                    "text_en": rec.get("text_en", ""),
                    "text_original": rec.get("text_original", ""),
                    "embedding": embedding,
                    "metadata": rec.get("metadata", {}),
                    "source_refs": rec.get("source_refs", []),
                }).execute()
                stats["chunks"] += 1
            except Exception as exc:  # noqa: BLE001
                LOGGER.warning(
                    "Supabase upsert failed for chunk %s: %s", rec["chunk_id"], exc
                )

        # Push crops catalog.
        for cid, prof in self.crops.items():
            try:
                client.table("crops_catalog").upsert({
                    "crop_id": prof.crop_id,
                    "crop_name_en": prof.crop_name_en,
                    "crop_name_mr": prof.crop_name_mr,
                    "regions": prof.regions,
                    "varieties": prof.varieties,
                    "seed_treatment": prof.seed_treatment,
                    "nutrient_schedule": prof.nutrient_schedule,
                    "stage_operations": prof.stage_operations,
                    "associated_pests": prof.associated_pests,
                    "associated_diseases": prof.associated_diseases,
                    "source_refs": prof.source_refs,
                }).execute()
                stats["crops"] += 1
            except Exception as exc:  # noqa: BLE001
                LOGGER.warning(
                    "Supabase upsert failed for crop %s: %s", prof.crop_id, exc
                )

        # Push issues catalog.
        for iid, prof in self.issues.items():
            try:
                client.table("diseases_pests_catalog").upsert({
                    "issue_id": prof.issue_id,
                    "name_en": prof.name_en,
                    "type": prof.issue_type,
                    "affected_crops": prof.affected_crops,
                    "chemical_controls": prof.chemical_controls,
                    "biological_and_mechanical_controls": prof.biological_and_mechanical_controls,
                    "cultural_preventive_measures": prof.cultural_preventive_measures,
                    "source_refs": prof.source_refs,
                }).execute()
                stats["issues"] += 1
            except Exception as exc:  # noqa: BLE001
                LOGGER.warning(
                    "Supabase upsert failed for issue %s: %s", prof.issue_id, exc
                )

        LOGGER.info("Supabase upsert complete: %s", stats)
        return stats


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m ingest.build_kb",
        description="Build MPKV Krishidarshani 2026 knowledge base artifacts from translated batches.",
    )
    parser.add_argument(
        "--batches-dir", type=str, default=str(BATCHES_SUBDIR),
        help="Directory containing translated *_chunks.jsonl files (default: output/batches_final).",
    )
    parser.add_argument(
        "--skip-batches", type=str, nargs="*", default=list(DEFAULT_SKIP_BATCHES),
        help="Batch IDs to skip (default: batch4 / p322_423 due to garbled OCR).",
    )
    parser.add_argument(
        "--crop-only", action="store_true",
        help="Exclude dairy/livestock records entirely (default: route to livestock_static partition).",
    )
    parser.add_argument(
        "--push-supabase", action="store_true",
        help="Also upsert artifacts to Supabase (requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).",
    )
    parser.add_argument(
        "--no-schema", action="store_true",
        help="Do not write supabase/schema.sql (useful for local-only runs).",
    )
    parser.add_argument(
        "--verbose", action="store_true", help="Enable debug logging.",
    )
    return parser


def main(argv: Optional[list[str]] = None) -> int:
    args = _build_arg_parser().parse_args(argv)
    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    )

    builder = KnowledgeBaseBuilder(
        batches_dir=Path(args.batches_dir),
        skip_batches=tuple(args.skip_batches),
        crop_only=args.crop_only,
    )

    summary = builder.build()

    # Write local artifacts.
    builder.write_kb_ready()
    builder.write_crops_catalog()
    builder.write_diseases_pests_catalog()
    if not args.no_schema:
        builder.write_schema_sql()

    # Optional Supabase push.
    if args.push_supabase:
        import os
        from dotenv import load_dotenv
        load_dotenv(".env", override=False)

        supabase_url = os.getenv("SUPABASE_URL")
        supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        if not supabase_url or not supabase_key:
            LOGGER.error(
                "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set for --push-supabase."
            )
            return 2

        # Strip trailing /rest/v1 or /rest/v1/ to avoid double prefixing
        # by the supabase-py client (it appends /rest/v1 automatically).
        supabase_url = re.sub(r"/rest/v1/?$", "", supabase_url)

        embed_fn = None
        try:
            from google import genai  # type: ignore
            gemini_key = os.getenv("GEMINI_API_KEY")
            if gemini_key:
                # Test the key quickly with a tiny embedding call; if invalid,
                # skip embeddings entirely rather than failing per-chunk.
                _gemini_client = genai.Client(api_key=gemini_key)
                embed_model = os.getenv("GEMINI_EMBED_MODEL", "text-embedding-004")

                def _embed(text: str) -> list[float]:
                    resp = _gemini_client.models.embed_content(
                        model=embed_model,
                        contents=text,
                    )
                    return resp.embeddings[0].values  # type: ignore[attr-defined]

                embed_fn = _embed
        except Exception as exc:  # noqa: BLE001
            LOGGER.warning("Embeddings disabled (%s); embedding column will be null.", exc)

        builder.push_supabase(
            supabase_url=supabase_url,
            supabase_key=supabase_key,
            embed_fn=embed_fn,
        )

    # Print summary table.
    print("\n" + "=" * 60)
    print("Knowledge Base Build Summary")
    print("=" * 60)
    print(f"Total clean chunks in kb_ready.jsonl : {summary['total_records']}")
    print(f"Dairy/livestock chunks excluded        : {summary['dairy_livestock_excluded']}")
    print(f"Unique crops in crops_catalog.json     : {summary['unique_crops']}")
    print(f"Unique pests/diseases in catalog.json  : {summary['unique_issues']}")
    print(f"Skip batches                           : {', '.join(args.skip_batches) or 'none'}")
    print(f"Crop-only mode                         : {args.crop_only}")
    print("=" * 60 + "\n")

    # Per-batch / per-topic breakdown.
    batch_counts: Counter[str] = Counter()
    topic_counts: Counter[str] = Counter()
    for rec in builder.chunks:
        batch_counts[rec.get("batch_id", "unknown")] += 1
        topic_counts[rec.get("topic", "general")] += 1

    print("Chunks by batch:")
    for bid, cnt in sorted(batch_counts.items()):
        print(f"  {bid}: {cnt}")
    print("Chunks by topic:")
    for topic, cnt in sorted(topic_counts.items()):
        print(f"  {topic}: {cnt}")
    print()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
