"""Enrich existing crops_catalog.json with PMFBY 2026 season and district info.

Reads backend/output/pmfby_maharashtra_2026.json and updates ONLY crops already
present in backend/output/crops_catalog.json:
  - merges every notified district name into the crop's ``regions`` list
  - adds/updates ``season`` with the seasons in which the crop was notified

Crops without a PMFBY 2026 notification get ``"season": []`` so the schema is
uniform; no new crops are added and existing ``regions`` entries are preserved.

Usage (from repository root):
    python backend/ingest/update_crops_catalog_pmfby.py
"""

from __future__ import annotations

import argparse
import json
import os
from collections import defaultdict
from pathlib import Path
from typing import Any

DEFAULT_CATALOG = Path(__file__).resolve().parents[1] / "output" / "crops_catalog.json"
DEFAULT_SNAPSHOT = Path(__file__).resolve().parents[1] / "output" / "pmfby_maharashtra_2026.json"
SEASON_ORDER = ("Kharif", "Rabi")

# PMFBY calculator crop names -> canonical crop_id in crops_catalog.json.
# None means the crop has no counterpart in the existing catalog and is skipped.
PMFBY_NAME_TO_CROP_ID: dict[str, str | None] = {
    "arecanut": None,
    "banana - tissue culture": "banana",
    "bengal gram (chana)": "chickpea",
    "black gram (urad)": "black_gram",
    "cashew": None,
    "coconut": None,
    "cotton (kapas)": "cotton",
    "custard apple": "custard_apple",
    "fig": None,
    "fingermillet (ragi/mandika)": None,
    "grape": "grape",
    "green gram (moong)": "green_gram",
    "groundnut (pea nut)": "groundnut",
    "groundnut (pea nut) - summer": "groundnut",
    "guava": "guava",
    "lemon": None,
    "maize (makka)": "maize",
    "mango": "mango",
    "mosambi (sweet orange)": None,
    "niger (ramtil)": None,
    "onion": "onion",
    "orange": None,
    "paddy (dhan)": "paddy",
    "paddy - summer": "paddy",
    "papaya": "papaya",
    "pearl millet (bajra)": "bajra",
    "pigeon pea (red gram/arhar/tur)": "pigeon_pea",
    "pomegranate": "pomegranate",
    "sapota": "sapota",
    "sesame (gingelly/til)/sesamum": "sesame",
    "sorghum (jowar/great millet)": "jowar",
    "sorghum (jowar/great millet) - ir": "jowar",
    "sorghum (jowar/great millet) - rf": "jowar",
    "soybean (bhat)": "soybean",
    "strawberry": None,
    "turmeric": None,
    "wheat - ir": "wheat",
}


def normalize_crop_name(name: str) -> str:
    return " ".join(name.strip().lower().replace("/", " ").split())


NORMALIZED_PMFBY_MAP = {
    normalize_crop_name(name): crop_id
    for name, crop_id in PMFBY_NAME_TO_CROP_ID.items()
}


def collect_pmfby_info(records: list[dict[str, Any]]) -> tuple[dict[str, set[str]], dict[str, set[str]], set[str]]:
    """Group notified districts and seasons by canonical crop_id."""
    districts: dict[str, set[str]] = defaultdict(set)
    seasons: dict[str, set[str]] = defaultdict(set)
    unmapped: set[str] = set()
    for row in records:
        raw_name = str(row.get("cropName") or "")
        key = normalize_crop_name(raw_name)
        crop_id = NORMALIZED_PMFBY_MAP.get(key)
        if crop_id is None:
            unmapped.add(raw_name)
            continue
        if row.get("districtName"):
            districts[crop_id].add(str(row["districtName"]).strip())
        if row.get("season"):
            seasons[crop_id].add(str(row["season"]).strip())
    return districts, seasons, unmapped


def merge_unique(existing: list[str], additions: set[str]) -> list[str]:
    result = list(existing)
    seen = set(result)
    for item in sorted(additions):
        if item not in seen:
            result.append(item)
            seen.add(item)
    return result


def update_catalog(
    catalog: dict[str, dict[str, Any]],
    records: list[dict[str, Any]],
) -> tuple[dict[str, dict[str, Any]], dict[str, Any]]:
    """Return an updated copy of the catalog plus a change summary."""
    districts, seasons, unmapped = collect_pmfby_info(records)
    updated: dict[str, dict[str, Any]] = {}
    matched: list[str] = []
    for crop_id, crop in catalog.items():
        entry = dict(crop)
        existing_regions = entry.get("regions") or []
        extra_regions = districts.get(crop_id, set())
        if extra_regions:
            entry["regions"] = merge_unique(existing_regions, extra_regions)
            matched.append(crop_id)
        entry["season"] = sorted(
            seasons.get(crop_id, set()),
            key=lambda s: (SEASON_ORDER.index(s) if s in SEASON_ORDER else len(SEASON_ORDER), s),
        )
        updated[crop_id] = entry
    return updated, {"matched": matched, "unmapped_pmfby_names": sorted(unmapped)}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=DEFAULT_CATALOG)
    parser.add_argument("--snapshot", type=Path, default=DEFAULT_SNAPSHOT)
    args = parser.parse_args(argv)

    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    snapshot = json.loads(args.snapshot.read_text(encoding="utf-8"))
    updated, summary = update_catalog(catalog, snapshot["records"])

    tmp = args.catalog.with_suffix(args.catalog.suffix + ".tmp")
    tmp.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if updated != catalog:
        if args.catalog.exists():
            os.replace(args.catalog, args.catalog.with_name(args.catalog.name + ".pmfby.bak"))
        os.replace(tmp, args.catalog)
    else:
        tmp.unlink(missing_ok=True)

    print(f"Updated {len(summary['matched'])} of {len(catalog)} crops from {args.snapshot.name}")
    print(f"  matched crop IDs: {', '.join(summary['matched'])}")
    if summary["unmapped_pmfby_names"]:
        print(f"  skipped PMFBY-only crops: {', '.join(summary['unmapped_pmfby_names'])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
