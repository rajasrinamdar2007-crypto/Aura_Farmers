"""Offline unit tests for PMFBY -> crops_catalog enrichment."""

from __future__ import annotations

from backend.ingest.update_crops_catalog_pmfby import update_catalog


def _records():
    return [
        {"cropName": "Black Gram (Urad)", "districtName": "Akola", "season": "Kharif"},
        {"cropName": "Black Gram (Urad)", "districtName": "Pune", "season": "Kharif"},
        {"cropName": "Black Gram (Urad)", "districtName": "Akola", "season": "Kharif"},
        {"cropName": "Pigeon Pea (Red Gram/Arhar/Tur)", "districtName": "Nagpur", "season": "Kharif"},
        {"cropName": "Wheat - IR", "districtName": "Nashik", "season": "Rabi"},
        {"cropName": "Arecanut", "districtName": "Pune", "season": "Kharif"},
    ]


def test_update_catalog_merges_districts_and_adds_season():
    catalog = {
        "black_gram": {"crop_id": "black_gram", "regions": ["Western Maharashtra", "Konkan"]},
        "pigeon_pea": {"crop_id": "pigeon_pea", "regions": ["Vidarbha"]},
        "wheat": {"crop_id": "wheat", "regions": []},
        "tomato": {"crop_id": "tomato", "regions": ["Konkan"]},
    }
    updated, summary = update_catalog(catalog, _records())

    assert set(updated) == set(catalog)  # no new crops added
    assert updated["black_gram"]["regions"] == ["Western Maharashtra", "Konkan", "Akola", "Pune"]
    assert updated["black_gram"]["season"] == ["Kharif"]
    assert updated["pigeon_pea"]["regions"] == ["Vidarbha", "Nagpur"]
    assert updated["wheat"]["season"] == ["Rabi"]
    assert updated["tomato"]["season"] == []
    assert updated["tomato"]["regions"] == ["Konkan"]
    assert summary["matched"] == ["black_gram", "pigeon_pea", "wheat"]
    assert summary["unmapped_pmfby_names"] == ["Arecanut"]
    assert catalog == {
        "black_gram": {"crop_id": "black_gram", "regions": ["Western Maharashtra", "Konkan"]},
        "pigeon_pea": {"crop_id": "pigeon_pea", "regions": ["Vidarbha"]},
        "wheat": {"crop_id": "wheat", "regions": []},
        "tomato": {"crop_id": "tomato", "regions": ["Konkan"]},
    }
