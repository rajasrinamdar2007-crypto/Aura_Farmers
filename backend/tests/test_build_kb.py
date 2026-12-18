"""Unit tests for ingest.build_kb."""

from __future__ import annotations

import json
from pathlib import Path

from ingest.build_kb import (
    KnowledgeBaseBuilder,
    _extract_batch_id,
    _extract_crops,
    _extract_issues,
    _is_dairy_livestock,
    _is_skipped_batch,
    _parse_markdown_table,
    _stable_chunk_id,
    _classify_topic,
    _detect_region,
    CROP_VOCAB,
    ISSUE_VOCAB,
)


# ---------------------------------------------------------------------------
# Fixtures: synthetic chunk records
# ---------------------------------------------------------------------------

def _make_chunk(
    text_en: str,
    batch_id: str = "p016_117",
    page_numbers: list[int] | None = None,
    text_original: str = "",
) -> dict:
    return {
        "chunk_id": "placeholder",
        "text_en": text_en,
        "text_original": text_original,
        "page_numbers": page_numbers or [16],
        "batch_id": batch_id,
        "metadata": {},
    }


def _write_chunks_file(tmp_path: Path, records: list[dict], batch_id: str) -> Path:
    path = tmp_path / f"test_{batch_id}_chunks.jsonl"
    with path.open("w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return path


# ---------------------------------------------------------------------------
# Helper extraction tests
# ---------------------------------------------------------------------------

def test_extract_batch_id() -> None:
    assert _extract_batch_id(Path("x_p016_117_chunks.jsonl")) == "p016_117"
    assert _extract_batch_id(Path("x_p118_219_chunks.jsonl")) == "p118_219"
    assert _extract_batch_id(Path("x_p322_423_chunks.jsonl")) == "p322_423"
    assert _extract_batch_id(Path("not_a_batch.jsonl")) is None


def test_skip_batch_logic() -> None:
    assert _is_skipped_batch("p322_423", ("batch4",)) is True
    assert _is_skipped_batch("p322_423", ("p322_423",)) is True
    assert _is_skipped_batch("p016_117", ("batch4",)) is False
    assert _is_skipped_batch("p016_117", ("p322_423",)) is False


def test_dairy_livestock_detection() -> None:
    dairy = (
        "Dairy farming and buffalo management: shed space 40 sq ft per cow, "
        "milking hygiene, FMD BQ HS vaccination, deworming, cypermethrin."
    )
    crop = "Cotton pest management: spray chlorantraniliprole for bollworm."
    assert _is_dairy_livestock(dairy) is True
    assert _is_dairy_livestock(crop) is False


def test_crop_extraction() -> None:
    assert "cotton" in _extract_crops("Cotton pest management for bollworm.")
    assert "soybean" in _extract_crops("Soybean rust and collar rot.")
    assert "bitter_gourd" in _extract_crops("Bitter gourd fruit fly management.")
    assert _extract_crops("No crops mentioned here.") == []


def test_issue_extraction() -> None:
    assert "aphids" in _extract_issues("Aphids suck cell sap from tender shoots.")
    assert "powdery_mildew" in _extract_issues("Powdery mildew on leaves.")
    assert "fruit_fly" in _extract_issues("Fruit fly management in bitter gourd.")
    assert _extract_issues("No issues here.") == []


def test_stable_chunk_id_deterministic() -> None:
    id1 = _stable_chunk_id("MPKV Krishidarshani 2026", [16, 17], "Cotton pest management.")
    id2 = _stable_chunk_id("MPKV Krishidarshani 2026", [16, 17], "Cotton pest management.")
    id3 = _stable_chunk_id("MPKV Krishidarshani 2026", [16, 17], "Different text.")
    assert id1 == id2, "Same inputs must produce same ID"
    assert id1 != id3, "Different text must produce different ID"
    assert len(id1) > 0


def test_classify_topic() -> None:
    assert _classify_topic("Spray chlorantraniliprole for aphid control.") == "pest_management"
    assert _classify_topic("Powdery mildew disease on leaves.") == "disease_management"
    assert _classify_topic("Apply NPK 100:50:50 fertilizer dose.") == "nutrient_management"
    assert _classify_topic("Seed treatment with Azotobacter and PSB.") == "seed_treatment"
    assert _classify_topic("Random agricultural text.") == "general"


def test_detect_region() -> None:
    assert _detect_region("Suitable varieties: Konkan Tara, Phule Green Gold.") == "Konkan"
    assert _detect_region("Cotton pest management in Western Maharashtra.") == "Western Maharashtra"


def test_parse_markdown_table() -> None:
    lines = [
        "| Crop | Pest |",
        "| --- | --- |",
        "| Cotton | Pink bollworm, aphid |",
        "| Soybean | Stem fly, girdle beetle |",
    ]
    tbl = _parse_markdown_table(lines)
    assert tbl is not None
    assert tbl.headers == ["Crop", "Pest"]
    assert len(tbl.rows) == 2
    assert tbl.rows[0] == ["Cotton", "Pink bollworm, aphid"]
    assert tbl.rows[1] == ["Soybean", "Stem fly, girdle beetle"]

    # Not a table.
    assert _parse_markdown_table(["just some text", "more text"]) is None


# ---------------------------------------------------------------------------
# End-to-end builder tests
# ---------------------------------------------------------------------------

def test_build_skips_batch4(tmp_path: Path) -> None:
    """Batch p322_423 (batch4) must be skipped by default."""
    rec = _make_chunk("Cotton pest management.", batch_id="p322_423", page_numbers=[322])
    _write_chunks_file(tmp_path, [rec], "p322_423")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    summary = builder.build()

    assert summary["total_records"] == 0
    assert len(builder.chunks) == 0


def test_build_processes_batches_1_2_3_5(tmp_path: Path) -> None:
    """Batches 1, 2, 3, 5 must be processed; batch 4 skipped."""
    rec1 = _make_chunk("Cotton pest management with bollworm and aphid.", batch_id="p016_117", page_numbers=[21])
    rec2 = _make_chunk("Bitter gourd fruit fly management with pheromone traps.", batch_id="p118_219", page_numbers=[118])
    rec3 = _make_chunk("Powdery mildew disease control with Wettable Sulphur.", batch_id="p220_321", page_numbers=[220])
    rec5 = _make_chunk("NPK 100:50:50 fertilizer schedule for soybean.", batch_id="p424_525", page_numbers=[424])

    files = [
        _write_chunks_file(tmp_path, [rec1], "p016_117"),
        _write_chunks_file(tmp_path, [rec2], "p118_219"),
        _write_chunks_file(tmp_path, [rec3], "p220_321"),
        _write_chunks_file(tmp_path, [rec5], "p424_525"),
    ]

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    summary = builder.build()

    assert summary["total_records"] == 4
    batch_ids = {c["batch_id"] for c in builder.chunks}
    assert batch_ids == {"p016_117", "p118_219", "p220_321", "p424_525"}


def test_crop_only_excludes_dairy(tmp_path: Path) -> None:
    """With --crop-only, dairy/livestock chunks are excluded entirely."""
    crop_rec = _make_chunk("Cotton bollworm management.", batch_id="p016_117", page_numbers=[21])
    dairy_rec = _make_chunk(
        "Dairy farming buffalo management shed space milking hygiene FMD vaccination.",
        batch_id="p220_321",
        page_numbers=[250],
    )

    _write_chunks_file(tmp_path, [crop_rec], "p016_117")
    _write_chunks_file(tmp_path, [dairy_rec], "p220_321")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",), crop_only=True)
    summary = builder.build()

    assert summary["total_records"] == 1
    assert summary["dairy_livestock_excluded"] == 1
    assert builder.chunks[0]["text_en"] == "Cotton bollworm management."
    assert builder.chunks[0]["partition"] == "crop_practices_static"


def test_dairy_routed_to_livestock_partition_without_crop_only(tmp_path: Path) -> None:
    """Without --crop-only, dairy chunks go to livestock_static partition."""
    dairy_rec = _make_chunk(
        "Dairy farming buffalo management shed space milking hygiene FMD vaccination.",
        batch_id="p220_321",
        page_numbers=[250],
    )
    _write_chunks_file(tmp_path, [dairy_rec], "p220_321")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",), crop_only=False)
    summary = builder.build()

    assert summary["total_records"] == 1
    assert summary["dairy_livestock_excluded"] == 1
    assert builder.chunks[0]["partition"] == "livestock_static"


def test_deduplication_by_chunk_id(tmp_path: Path) -> None:
    """Duplicate chunk_ids must be collapsed to one record."""
    rec = _make_chunk("Cotton pest management.", batch_id="p016_117", page_numbers=[21])
    _write_chunks_file(tmp_path, [rec, rec], "p016_117")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    summary = builder.build()

    assert summary["total_records"] == 1


def test_kb_ready_has_required_fields(tmp_path: Path) -> None:
    """Each kb_ready record must have all required metadata fields."""
    rec = _make_chunk(
        "Cotton bollworm management with pink bollworm and spotted bollworm.",
        batch_id="p016_117",
        page_numbers=[21],
    )
    _write_chunks_file(tmp_path, [rec], "p016_117")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    builder.build()
    out_path = tmp_path / "kb_ready.jsonl"
    builder.write_kb_ready(out_path)

    lines = [ln for ln in out_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    assert len(lines) == 1
    record = json.loads(lines[0])

    required = [
        "chunk_id", "source_title", "doc_type", "region", "topic",
        "crops", "issues", "page_numbers", "batch_id",
        "text_en", "text_original", "partition",
    ]
    for field_name in required:
        assert field_name in record, f"Missing field: {field_name}"

    assert record["source_title"] == "MPKV Krishidarshani 2026"
    assert record["doc_type"] == "crop_manual"
    assert record["partition"] == "crop_practices_static"
    assert record["chunk_id"] == _stable_chunk_id("MPKV Krishidarshani 2026", [21], rec["text_en"])


def test_crops_catalog_output(tmp_path: Path) -> None:
    """crops_catalog.json must contain canonical crop profiles."""
    rec = _make_chunk(
        "Cotton bollworm management. Suitable varieties: Konkan Tara.",
        batch_id="p016_117",
        page_numbers=[21],
    )
    _write_chunks_file(tmp_path, [rec], "p016_117")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    builder.build()
    out_path = tmp_path / "crops_catalog.json"
    builder.write_crops_catalog(out_path)

    data = json.loads(out_path.read_text(encoding="utf-8"))
    assert "cotton" in data
    assert data["cotton"]["crop_id"] == "cotton"
    assert data["cotton"]["crop_name_en"] == "Cotton"
    assert "Konkan" in data["cotton"]["regions"]
    assert source_ref_has_batch(data["cotton"]["source_refs"], "p016_117")


def source_ref_has_batch(refs: list[dict], batch: str) -> bool:
    return any(r["batch"] == batch for r in refs)


def test_diseases_pests_catalog_output(tmp_path: Path) -> None:
    """diseases_pests_catalog.json must contain canonical issue profiles."""
    rec = _make_chunk(
        "Powdery mildew disease control with Wettable Sulphur on cotton.",
        batch_id="p220_321",
        page_numbers=[220],
    )
    _write_chunks_file(tmp_path, [rec], "p220_321")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    builder.build()
    out_path = tmp_path / "diseases_pests_catalog.json"
    builder.write_diseases_pests_catalog(out_path)

    data = json.loads(out_path.read_text(encoding="utf-8"))
    assert "powdery_mildew" in data
    assert data["powdery_mildew"]["type"] == "disease"
    assert "cotton" in data["powdery_mildew"]["affected_crops"]


def test_batch4_not_in_output(tmp_path: Path) -> None:
    """Verify batch4 records never appear in kb_ready.jsonl."""
    rec4 = _make_chunk("Garbled OCR content.", batch_id="p322_423", page_numbers=[322])
    rec1 = _make_chunk("Cotton pest management.", batch_id="p016_117", page_numbers=[21])
    _write_chunks_file(tmp_path, [rec4], "p322_423")
    _write_chunks_file(tmp_path, [rec1], "p016_117")

    builder = KnowledgeBaseBuilder(batches_dir=tmp_path, skip_batches=("batch4",))
    builder.build()
    out_path = tmp_path / "kb_ready.jsonl"
    builder.write_kb_ready(out_path)

    lines = [ln for ln in out_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    assert len(lines) == 1
    record = json.loads(lines[0])
    assert record["batch_id"] == "p016_117"
    assert record["partition"] == "crop_practices_static"


def test_empty_batches_dir_raises(tmp_path: Path) -> None:
    """Missing batches directory should raise FileNotFoundError."""
    empty_dir = tmp_path / "nonexistent"
    builder = KnowledgeBaseBuilder(batches_dir=empty_dir, skip_batches=("batch4",))
    try:
        builder.build()
        assert False, "Expected FileNotFoundError"
    except FileNotFoundError:
        pass
