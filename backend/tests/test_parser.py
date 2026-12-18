"""End-to-end parser tests using temporary generated PDFs (never touches ./data/)."""

from __future__ import annotations

import io
import json
from pathlib import Path

import fitz  # PyMuPDF
from PIL import Image, ImageDraw

from parser import ocr_engine
from parser.chunker import Chunk, DocumentMetadata, chunk_pages
from parser.cli import _build_arg_parser, batch_id_for, iter_batches, parse_pdf

DIGITAL_TEXT = """# Fertilizer Schedule

## Dosage table

| Crop | NPK | Dose |
| --- | --- | --- |
| Wheat | 120:60:40 | 50 kg/acre |
| Sugarcane | 150:80:80 | 100 kg/acre |

Apply before sowing.
"""

# Deterministic OCR result used to avoid requiring a system OCR binary in tests.
OCR_TEXT = "## subsidy eligibility\n| Crop | Subsidy |\n| --- | --- |\n| Wheat | 5000 INR |"


def _build_sample_pdf(path: Path) -> None:
    """Create a 2-page PDF: a digital table page + a synthetic image-only page."""
    doc = fitz.open()

    # Page 1: digital text with a Markdown-style table (kept as text blocks).
    page1 = doc.new_page(width=612, height=792)
    page1.insert_text((72, 80), "Fertilizer Schedule\n", fontsize=18)
    page1.insert_text((72, 120), "Dosage table\n", fontsize=14)
    y = 160
    for line in DIGITAL_TEXT.splitlines():
        if not line.strip():
            continue
        page1.insert_text((72, y), line, fontsize=10)
        y += 16

    # Page 2: image-only page (no extractable Unicode text).
    img = Image.new("RGB", (1275, 1650), "white")
    draw = ImageDraw.Draw(img)
    draw.text((80, 80), "SCANNED CIRCULAR - SUBSIDY TABLE", fill="black")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    page2 = doc.new_page(width=612, height=792)
    page2.insert_image(page2.rect, stream=buf.getvalue())

    doc.save(str(path))
    doc.close()


def test_end_to_end_markdown_and_jsonl(tmp_path: Path, monkeypatch) -> None:
    pdf_path = tmp_path / "sample.pdf"
    _build_sample_pdf(pdf_path)

    # Make OCR deterministic and independent of installed tesseract binaries.
    def fake_ocr(image, *, lang=None):  # type: ignore[no-untyped-def]
        return OCR_TEXT, 85.0, []

    monkeypatch.setattr(ocr_engine, "_ocr_image", fake_ocr)

    output_dir = tmp_path / "output"
    summary = parse_pdf(
        pdf_path,
        output_dir=output_dir,
        input_root=tmp_path,
        doc_type="crop_manual",
        region="Maharashtra",
        published_date="2026-07-25",
    )

    md_path = Path(summary["markdown_path"])
    jsonl_path = Path(summary["jsonl_path"])
    assert md_path.exists(), "Markdown output not created"
    assert jsonl_path.exists(), "JSONL output not created"

    markdown = md_path.read_text(encoding="utf-8")
    assert "[Page 1]" in markdown
    assert "[Page 2]" in markdown
    # Digital dosage table preserved.
    assert "| Crop | NPK | Dose |" in markdown
    assert "| Wheat | 120:60:40 | 50 kg/acre |" in markdown
    # OCR subsidy table preserved.
    assert "| Wheat | Subsidy |" in markdown or "| Crop | Subsidy |" in markdown

    lines = [ln for ln in jsonl_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    assert lines, "JSONL is empty"
    chunks = [json.loads(ln) for ln in lines]
    assert all("chunk_id" in c and "text" in c and "page_numbers" in c for c in chunks)

    # Metadata checks.
    meta = chunks[0]["metadata"]
    assert meta["doc_type"] == "crop_manual"
    assert meta["region"] == "Maharashtra"
    assert meta["published_date"] == "2026-07-25"
    assert len(meta["sha256_hash"]) == 64
    assert "last_verified_date" in meta

    # Page provenance across chunks.
    all_pages = {p for c in chunks for p in c["page_numbers"]}
    assert 1 in all_pages and 2 in all_pages

    # Per-page modes logged in summary.
    modes = {r["page_number"]: r["mode"] for r in summary["page_reports"]}
    assert modes[1] == "DIGITAL"
    assert modes[2] == "OCR"
    assert summary["average_ocr_confidence"] == 85.0


def test_table_never_split_by_chunker() -> None:
    """Tables are atomic blocks and keep their heading in the same chunk."""
    text = """# Manual

## Dose table

| Crop | Dose |
| --- | --- |
| Wheat | 50 kg/acre |
| Rice | 40 kg/acre |
"""
    metadata = DocumentMetadata(
        source_title="manual",
        source_url=None,
        region=None,
        doc_type=None,
        published_date=None,
        last_verified_date="2026-01-01",
        sha256_hash="0" * 64,
    )
    chunks = chunk_pages([(1, text)], metadata=metadata)
    assert chunks, "No chunks produced"
    joined = "\n\n".join(c.text for c in chunks)
    assert "| Wheat | 50 kg/acre |" in joined
    assert "| Rice | 40 kg/acre |" in joined
    # Heading and table live in the same chunk.
    assert any("## Dose table" in c.text and "| Crop | Dose |" in c.text for c in chunks)
    assert all(c.page_numbers == [1] for c in chunks)


def test_page_range_slicing_uses_50_page_batches() -> None:
    """The 9..58 range is one batch; the 526-page PDF ends with p509_526."""
    assert iter_batches(9, 58, 50) == [(9, 58)]
    assert batch_id_for(9, 58) == "p009_058"

    batches = iter_batches(9, 526, 50)
    assert batches[0] == (9, 58)
    assert batches[1] == (59, 108)
    assert batches[-1] == (509, 526)
    assert batch_id_for(*batches[-1]) == "p509_526"
    # Every page in the requested range is covered exactly once.
    covered = [pn for start, end in batches for pn in range(start, end + 1)]
    assert covered == list(range(9, 527))


def test_low_confidence_warning_is_flagged(tmp_path: Path, monkeypatch) -> None:
    pdf_path = tmp_path / "lowconf.pdf"
    _build_sample_pdf(pdf_path)

    def fake_ocr(image, *, lang=None):  # type: ignore[no-untyped-def]
        return "low confidence text", 55.0, []

    monkeypatch.setattr(ocr_engine, "_ocr_image", fake_ocr)

    summary = parse_pdf(
        pdf_path,
        output_dir=tmp_path / "output",
        input_root=tmp_path,
    )
    assert 2 in summary["low_confidence_pages"]
    jsonl_path = Path(summary["jsonl_path"])
    chunks = [json.loads(ln) for ln in jsonl_path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    warned = [c for c in chunks if c.get("warnings")]
    assert warned, "Expected a warning on low-confidence OCR page"
    assert any("Low OCR confidence" in w for c in warned for w in c["warnings"])


# ---------------------------------------------------------------------------
# Gemini translator tests (client mocked, no network)
# ---------------------------------------------------------------------------

class _FakeGenerateContentResponse:
    def __init__(self, text: str) -> None:
        self.text = text


class _FakeModels:
    def __init__(self, monkeypatch, responses: list[str]) -> None:
        self.responses = responses
        self.calls: list[str] = []
        self.monkeypatch = monkeypatch

    def generate_content(self, model=None, contents=None, config=None):  # type: ignore[no-untyped-def]
        self.calls.append(contents or "")
        if not self.responses:
            raise RuntimeError("no more mocked responses")
        return _FakeGenerateContentResponse(self.responses.pop(0))


def _install_fake_genai(monkeypatch, responses: list[str]) -> _FakeModels:
    """Replace google.genai.Client with a fake that returns canned responses."""
    import google.genai  # noqa: F401  (ensure package is importable)

    fake_models = _FakeModels(monkeypatch, responses)

    class _FakeClient:
        def __init__(self, api_key=None):  # type: ignore[no-untyped-def]
            self.api_key = api_key
            self.models = fake_models

    monkeypatch.setattr("google.genai.Client", _FakeClient)
    return fake_models


def test_gemini_translator_preserves_tables_and_numbers(monkeypatch) -> None:
    """Translation output preserves Markdown pipes, numbers, units, dates, variety names."""
    from parser.translator import Translator

    table = (
        "| Crop | Variety | Dose | Date |\n"
        "| --- | --- | --- | --- |\n"
        "| गहू | फुले शाश्वत | ५० किलो/हेक्टर | २९ मे २०२५ |\n"
        "| भात | Phule Mawal-8 | १०० मिली/लिटर | १५ ऑगस्ट २०२५ |"
    )
    # The fake returns a translation that keeps pipes, numbers, dates, and variety names.
    fake_responses = [
        "| Crop | Variety | Dose | Date |\n"
        "| --- | --- | --- | --- |\n"
        "| Wheat | Phule Shashwat | 50 kg/hectare | 29 May 2025 |\n"
        "| Rice | Phule Mawal-8 | 100 ml/liter | 15 August 2025 |"
    ]
    fake_models = _install_fake_genai(monkeypatch, fake_responses)

    translator = Translator(enabled=True, backend="gemini", api_delay=0.0)
    result = translator.translate_markdown(table)

    assert result.text.count("|") == table.count("|"), "Markdown pipe count changed"
    assert "Phule Mawal-8" in result.text
    assert "50" in result.text and "100" in result.text
    assert "2025" in result.text
    assert result.engine == "gemini"
    assert len(fake_models.calls) == 1


def test_gemini_translator_batches_large_input(monkeypatch) -> None:
    """Large inputs are split into multiple batches with delay between calls."""
    from parser.translator import Translator, MAX_BATCH_BLOCKS, MAX_BATCH_CHARS

    # Build text with more than MAX_BATCH_BLOCKS blocks to force multiple batches.
    blocks = [f"पिकांची वाढ झाली {i}." for i in range(MAX_BATCH_BLOCKS + 3)]
    text = "\n\n".join(blocks)

    responses = [f"Crop growth {i}." for i in range(MAX_BATCH_BLOCKS + 3)]
    fake_models = _install_fake_genai(monkeypatch, responses)

    translator = Translator(enabled=True, backend="gemini", api_delay=0.0)
    result = translator.translate_markdown(text)

    assert len(fake_models.calls) > 1, "Expected multiple batched API calls"
    assert result.engine == "gemini"


def test_gemini_translator_retries_on_rate_limit(monkeypatch) -> None:
    """Exponential backoff retries on HTTP 429 / rate-limit errors."""
    from parser.translator import Translator

    call_count = 0

    class _FlakyModels:
        def generate_content(self, model=None, contents=None, config=None):  # type: ignore[no-untyped-def]
            nonlocal call_count
            call_count += 1
            if call_count < 3:
                # Simulate a rate-limit error with "429" in the message.
                raise RuntimeError("429: rate limit exceeded for gemini-2.5-flash")
            return _FakeGenerateContentResponse("Translated text.")

    class _FakeClient:
        def __init__(self, api_key=None):  # type: ignore[no-untyped-def]
            self.api_key = api_key
            self.models = _FlakyModels()

    monkeypatch.setattr("google.genai.Client", _FakeClient)

    translator = Translator(enabled=True, backend="gemini", api_delay=0.0, max_retries=5)
    result = translator.translate_markdown("धान्य उत्पादन.")

    assert result.text == "Translated text."
    assert call_count == 3, "Expected 2 retries then success"


def test_gemini_translator_disabled_passthrough() -> None:
    """Disabled translator returns text unchanged with passthrough engine."""
    from parser.translator import Translator

    translator = Translator(enabled=False, backend="gemini")
    result = translator.translate_markdown("काही मजकूर.")
    assert result.text == "काही मजकूर."
    assert result.engine == "passthrough"

