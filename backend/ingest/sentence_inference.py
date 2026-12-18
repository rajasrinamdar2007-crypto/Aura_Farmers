"""Deterministic inference engine that converts structured/key-value agronomic
text blocks in ``crops_catalog.json`` into natural, readable English sentences.

Handles three recurring structured patterns:
1. Key-value blocks (e.g., ``Crop: ...\\nVariety: ...\\nSpacing: ...`` or
   ``General Information:\\n- Scientific Name: ...``).
2. 12-Vegetable variety tables (``Variety: <Name>`` followed by multi-line
   ``Release year``, ``Name of Institute / University``, ``Soil type``,
   ``Climate``, ``Sowing Time / Planting period``, ``Seed Rate``,
   ``Crop duration``, ``Productivity``, ``Characters / features``, ``Remark``).
3. Heading + ``Management:`` sub-blocks (e.g., ``Management of Onion Thrips``).

Plain prose paragraphs are returned unchanged.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any

# Canonical ordered field labels for 12-Vegetable variety blocks.
_VARIETY_FIELD_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("release_year", re.compile(r"^Release\s+year$", re.I)),
    ("institute", re.compile(r"^Name\s+of\s+Institute\s*/?\s*$", re.I)),
    ("institute_cont", re.compile(r"^/?\s*University$", re.I)),
    ("soil", re.compile(r"^Soil\s+type$", re.I)),
    ("climate", re.compile(r"^Climate$", re.I)),
    ("sowing", re.compile(r"^Sowing\s+Time\s*/?\s*$", re.I)),
    ("sowing_cont", re.compile(r"^/?\s*Planting(?:\s+period)?$|^period$", re.I)),
    ("seed_rate_acre", re.compile(r"^Seed\s+Rate\s*\(Per\s+acre\)$", re.I)),
    ("seed_rate_ha", re.compile(r"^Seed\s+Rate\s*\(Per\s+ha\)$", re.I)),
    ("seed_rate_label", re.compile(r"^Seed\s+Rate$", re.I)),
    ("per_acre", re.compile(r"^\(Per\s+acre\)$", re.I)),
    ("per_ha", re.compile(r"^\(Per\s+ha\)$", re.I)),
    ("duration", re.compile(r"^Crop\s+duration$", re.I)),
    ("productivity", re.compile(r"^Productivity$", re.I)),
    ("features", re.compile(r"^Characters\s*/\s*features$", re.I)),
    ("features_start", re.compile(r"^Characters\s*/$", re.I)),
    ("features_cont", re.compile(r"^features$", re.I)),
    ("remark", re.compile(r"^Remark$", re.I)),
]


def _join_clauses(parts: list[str]) -> str:
    """Join clauses naturally with commas and 'and'."""
    parts = [p.strip().rstrip(".") for p in parts if p and p.strip()]
    if not parts:
        return ""
    if len(parts) == 1:
        return parts[0]
    if len(parts) == 2:
        return f"{parts[0]} and {parts[1]}"
    return ", ".join(parts[:-1]) + f", and {parts[-1]}"


def _clean_ws(s: str) -> str:
    return re.sub(r"\s+", " ", s).strip()


def _parse_variety_table(text: str, crop_name: str | None = None) -> str | None:
    """Convert a 12-Vegetable multi-line variety table into natural sentences."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not lines or not lines[0].startswith("Variety:"):
        return None
    if not any(re.match(r"^Release\s+year$|^Soil\s+type$|^Crop\s+duration$", ln, re.I) for ln in lines):
        return None

    variety_name = lines[0].split(":", 1)[1].strip()
    fields: dict[str, list[str]] = {}
    current_key: str | None = None
    seed_unit = "per acre"

    for ln in lines[1:]:
        matched_key: str | None = None
        for key, pat in _VARIETY_FIELD_PATTERNS:
            if pat.match(ln):
                matched_key = key
                break

        if matched_key is not None:
            if matched_key in ("institute", "institute_cont"):
                current_key = "institute"
            elif matched_key in ("sowing", "sowing_cont"):
                current_key = "sowing"
            elif matched_key == "seed_rate_acre":
                current_key = "seed_rate"
                seed_unit = "per acre"
            elif matched_key == "seed_rate_ha":
                current_key = "seed_rate"
                seed_unit = "per hectare"
            elif matched_key == "seed_rate_label":
                current_key = "seed_rate"
            elif matched_key == "per_acre":
                seed_unit = "per acre"
                current_key = "seed_rate"
            elif matched_key == "per_ha":
                seed_unit = "per hectare"
                current_key = "seed_rate"
            elif matched_key in ("features_start", "features_cont"):
                current_key = "features"
            else:
                current_key = matched_key
            fields.setdefault(current_key, [])
        elif current_key is not None:
            fields[current_key].append(ln)

    crop_label = f"{crop_name} " if crop_name else ""
    sentences: list[str] = []

    # Sentence 1: Identity, release year, and institute.
    year = _clean_ws(" ".join(fields.get("release_year", [])))
    inst = _clean_ws(" ".join(fields.get("institute", [])))
    intro = f"{variety_name} is a {crop_label}variety".replace("  ", " ")
    if year and inst:
        intro += f" released in {year} by {inst}."
    elif year:
        intro += f" released in {year}."
    elif inst:
        intro += f" developed by {inst}."
    else:
        intro += "."
    sentences.append(intro)

    # Sentence 2: Soil, climate, and sowing period.
    soil = _clean_ws(" ".join(fields.get("soil", [])))
    climate = _clean_ws(" ".join(fields.get("climate", [])))
    sowing = _clean_ws(" ".join(fields.get("sowing", [])))
    env_clauses: list[str] = []
    if soil:
        env_clauses.append(f"is suited to {soil.rstrip('.')} soil" if "soil" not in soil.lower() else f"is suited to {soil.rstrip('.')}")
    if climate:
        env_clauses.append(f"grows well in a {climate.rstrip('.')} climate" if "climate" not in climate.lower() else f"grows well in {climate.rstrip('.')}")
    if sowing:
        env_clauses.append(f"has a sowing/planting period of {sowing.rstrip('.')}")
    if env_clauses:
        sentences.append("It " + _join_clauses(env_clauses) + ".")

    # Sentence 3: Seed rate, duration, and productivity.
    seed_rate = _clean_ws(" ".join(fields.get("seed_rate", [])))
    duration = _clean_ws(" ".join(fields.get("duration", [])))
    productivity = _clean_ws(" ".join(fields.get("productivity", [])))
    agro_clauses: list[str] = []
    if seed_rate:
        if "acre" in seed_rate.lower() or "ha" in seed_rate.lower() or "hectare" in seed_rate.lower():
            agro_clauses.append(f"requires a seed rate of {seed_rate.rstrip('.')}")
        else:
            agro_clauses.append(f"requires a seed rate of {seed_rate.rstrip('.')} {seed_unit}")
    if duration:
        dur_clean = re.sub(r"^Duration\s+is\s+", "", duration, flags=re.I).rstrip(".")
        agro_clauses.append(f"matures in {dur_clean}")
    if productivity:
        prod_clean = re.sub(r"^Average\s+yield\s+is\s+", "", productivity, flags=re.I).rstrip(".")
        agro_clauses.append(f"yields {prod_clean}")
    if agro_clauses:
        sentences.append("It " + _join_clauses(agro_clauses) + ".")

    # Sentence 4: Key features.
    features = _clean_ws(" ".join(fields.get("features", [])))
    if features:
        sentences.append(f"Key features: {features.rstrip('.')}.")

    # Sentence 5: Remark.
    remark = _clean_ws(" ".join(fields.get("remark", [])))
    if remark:
        sentences.append(f"Remark: {remark.rstrip('.')}.")

    return " ".join(sentences)


def _parse_kv_block(text: str, crop_name: str | None = None) -> str | None:
    """Convert key: value lines (including '- Key: Value') into natural sentences."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        return None

    # Ignore header-only first line like "General Information:"
    header: str | None = None
    start_idx = 0
    if re.match(r"^General\s+Information\s*:?$", lines[0], re.I):
        header = "General Information"
        start_idx = 1

    kv_pairs: list[tuple[str, str]] = []
    for ln in lines[start_idx:]:
        clean_ln = re.sub(r"^[-*•]\s*", "", ln)
        m = re.match(r"^([A-Za-z][A-Za-z0-9 /&()-]{1,40}):\s*(.+)$", clean_ln)
        if not m:
            return None
        kv_pairs.append((m.group(1).strip(), m.group(2).strip().rstrip(".")))

    if len(kv_pairs) < 2:
        return None

    kv_map = {k.lower(): v for k, v in kv_pairs}

    # Build a natural sentence from the key-value pairs.
    subject = kv_map.get("crop") or crop_name or "This crop"
    clauses: list[str] = []

    for k, v in kv_pairs:
        kl = k.lower()
        if kl == "crop":
            continue
        if kl == "scientific name":
            clauses.append(f"its scientific name is {v}")
        elif kl == "family":
            clauses.append(f"it belongs to the {v} family")
        elif kl == "origin":
            clauses.append(f"its origin is {v}")
        elif kl in ("variety", "improved varieties"):
            label = "improved varieties are" if "," in v else "the recommended variety is"
            clauses.append(f"{label} {v}")
        elif kl == "spacing":
            clauses.append(f"recommended spacing is {v}")
        elif kl == "seed rate":
            clauses.append(f"the seed rate is {v}")
        elif kl == "sowing time":
            clauses.append(f"the sowing time is {v}")
        elif kl in ("manures and fertilizers", "fertilizer management"):
            clauses.append(f"recommended nutrient application is {v}")
        else:
            clauses.append(f"{k.lower()} is {v}")

    if not clauses:
        return None

    prefix = f"For {subject}, " if header is None else f"For {subject}, "
    body = _join_clauses(clauses)
    return f"{prefix}{body}."


def _parse_management_block(text: str) -> str | None:
    """Convert 'Heading\\nManagement:\\nA) ...' blocks into clean sentences."""
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        return None

    # Pattern: "Heading\nManagement:\nA) Body" or "Heading\nBody"
    if lines[1].rstrip(":").lower() == "management" and len(lines) >= 3:
        heading = lines[0].rstrip(":.")
        rest = " ".join(lines[2:])
        rest = re.sub(r"^[A-Z]\)\s*", "", rest).strip()
        if rest:
            return f"For {heading.lower()}: {rest}"
    elif lines[0].lower().startswith("integrated weed management") and len(lines) >= 2:
        rest = " ".join(lines[1:])
        return f"For Integrated Weed Management: {rest}"
    return None


def infer_sentences(text: str, crop_name: str | None = None) -> str:
    """Transform structured key-value or variety-table text into natural sentences.

    Returns the original text unchanged if it is already prose.
    """
    if not text or "\n" not in text:
        return text

    # 1. Try 12-Vegetable variety table.
    res = _parse_variety_table(text, crop_name=crop_name)
    if res:
        return res

    # 2. Try key-value block ("Crop: ...\nVariety: ...").
    res = _parse_kv_block(text, crop_name=crop_name)
    if res:
        return res

    # 3. Try management heading block.
    res = _parse_management_block(text)
    if res:
        return res

    return text


def _clean_advisory_prose(lines: list[str]) -> str:
    """Unwrap PDF line breaks and strip image captions/separators."""
    cleaned: list[str] = []
    for ln in lines:
        s = ln.strip()
        if not s:
            continue
        if re.match(r"^(?:Picture\d*|Pic|Figure)\s*:|^\*{4,}$|^={6,}$", s, re.I):
            continue
        cleaned.append(s)
    text = re.sub(r"\s+", " ", " ".join(cleaned)).strip()
    return text


def split_multistep_advisory(text: str, category: str) -> list[tuple[str, str]]:
    """Split multi-step advisory blocks into atomic per-stage/per-section entries.

    Returns a list of ``(category, text)`` pairs. If the text is not a
    multi-step advisory block, returns ``[(category, text)]``.
    """
    if "\n" not in text:
        return [(category, text)]

    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if not lines:
        return [(category, text)]

    # Simple 2-line heading + body (e.g., "AGRICULTURAL ADVISORY\n19) ..." or "Seed Treatment\n...")
    if lines[0].upper() == "AGRICULTURAL ADVISORY" and len(lines) >= 2:
        body = _clean_advisory_prose(lines[1:])
        body = re.sub(r"^\d+\)\s*", "", body)
        return [(category, body)]
    if lines[0].lower() == "seed treatment" and len(lines) >= 2:
        body = _clean_advisory_prose(lines[1:])
        return [(category, body)]

    # Multi-stage advisory (e.g., 147.pdf Pomegranate)
    stage_re = re.compile(
        r"^(?:I{1,3}\.\s+(?:Orchards|Bahar)|Stage\s+of\s+(?:the\s+)?Orchard:|"
        r"[AB]\.\s+(?:Fungal\s+Wilt|Nematode)\s+Management|Wilt\s+and\s+Nematode\s+Management:)"
    )
    if not any(stage_re.match(ln) for ln in lines) and not re.match(
        r"^(?:[BCD]\.\s+(?:Nutrient|Insect\s+Pest|Disease)\s+Management|Table\s+1:)", lines[0]
    ):
        return [(category, text)]

    sections: list[tuple[str, list[str]]] = []
    cur_label = ""
    cur_lines: list[str] = []

    for ln in lines:
        if stage_re.match(ln):
            if cur_lines:
                sections.append((cur_label, cur_lines))
            cur_label = ln.rstrip(":")
            cur_lines = [ln]
        else:
            cur_lines.append(ln)
    if cur_lines:
        sections.append((cur_label, cur_lines))

    results: list[tuple[str, str]] = []
    for _, sec_lines in sections:
        prose = _clean_advisory_prose(sec_lines)
        if len(prose) >= 25:
            results.append((category, prose))

    return results if results else [(category, _clean_advisory_prose(lines))]


def format_catalog_tips(catalog: dict[str, Any]) -> tuple[dict[str, Any], int]:
    """Apply ``infer_sentences`` and ``split_multistep_advisory`` across ``tips_advice``."""
    converted = 0
    for entry in catalog.values():
        crop_name = entry.get("crop_name_en")
        new_tips: list[dict[str, str]] = []
        for tip in entry.get("tips_advice", []):
            cat = tip.get("category", "")
            old = tip.get("text", "")
            new = infer_sentences(old, crop_name=crop_name)
            if new != old:
                converted += 1
                new_tips.append({"category": cat, "text": new})
            else:
                split_items = split_multistep_advisory(old, cat)
                if len(split_items) > 1 or (split_items and split_items[0][1] != old):
                    converted += 1
                for sub_cat, sub_txt in split_items:
                    new_tips.append({"category": sub_cat, "text": sub_txt})
        entry["tips_advice"] = new_tips
    return catalog, converted


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Convert structured tips_advice blocks into natural sentences.")
    parser.add_argument(
        "--catalog",
        type=Path,
        default=Path("output/crops_catalog.json"),
        help="Path to crops_catalog.json",
    )
    parser.add_argument("--dry-run", action="store_true", help="Report changes without writing the file.")
    args = parser.parse_args(argv)

    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    catalog, converted = format_catalog_tips(catalog)
    if not args.dry_run:
        args.catalog.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Converted {converted} structured tips_advice entries in {args.catalog}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
