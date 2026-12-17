"""CLI entrypoint for batch-wise OCR, layout parsing and Gemini translation of Indian agricultural PDFs."""

from __future__ import annotations

import argparse
import json
import logging
import re
from datetime import date, datetime
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

from parser import config
from parser.chunker import DocumentMetadata, chunk_pages
from parser.cleaner import clean_devanagari_text, remove_boilerplate, sha256_text
from parser.ocr_engine import PageExtraction, extract_page, extract_page_range
from parser.pdf_detector import classify_page
from parser.translator import Translator, TranslationResult

LOGGER = logging.getLogger("parser")

_BATCH_DIR_RE = re.compile(r"_p(\d{3})_(\d{3})(?:_chunks)?\.jsonl$|_p(\d{3})_(\d{3})\.md$")


def _setup_logging(verbose: bool = False) -> None:
    level = logging.DEBUG if verbose else logging.INFO
    logging.basicConfig(level=level, format="%(asctime)s | %(levelname)s | %(name)s | %(message)s")


def _iter_pdfs(input_path: Path) -> list[Path]:
    if input_path.is_file():
        if input_path.suffix.lower() != ".pdf":
            raise ValueError(f"Input file is not a PDF: {input_path}")
        return [input_path]
    if input_path.is_dir():
        return sorted(p for p in input_path.rglob(config.PDF_GLOB) if p.is_file())
    raise FileNotFoundError(f"Input path not found: {input_path}")


def _relative_output_stem(pdf_path: Path, input_root: Path) -> Path:
    """Preserve relative subfolder structure under output."""
    try:
        rel = pdf_path.relative_to(input_root)
    except ValueError:
        rel = Path(pdf_path.name)
    return rel.with_suffix("")


def batch_id_for(start: int, end: int) -> str:
    """Return a zero-padded batch identifier such as ``p009_058``."""
    return f"p{start:03d}_{end:03d}"


def iter_batches(start_page: int, end_page: int, batch_size: int) -> list[tuple[int, int]]:
    """Slice ``[start_page, end_page]`` into inclusive sequential batches."""
    if start_page < 1:
        raise ValueError("start_page must be >= 1")
    if end_page < start_page:
        raise ValueError("end_page must be >= start_page")
    if batch_size < 1:
        raise ValueError("batch_size must be >= 1")
    return [(start, min(start + batch_size - 1, end_page)) for start in range(start_page, end_page + 1, batch_size)]


def _build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m parser.cli",
        description="Batch-wise OCR and layout parsing of Indian agricultural PDFs.",
    )
    parser.add_argument("--input", type=Path, default=config.INPUT_DIR, help="Input PDF file or directory (default: data/).")
    parser.add_argument("--output", type=Path, default=config.OUTPUT_DIR, help="Output directory (default: output/).")
    parser.add_argument("--source-url", type=str, default=None, help="Source URL for provenance metadata.")
    parser.add_argument("--region", type=str, default=None, help="Region/state (e.g., Maharashtra).")
    parser.add_argument(
        "--doc-type", type=str, default=None, choices=["scheme", "crop_manual", "agromet_bulletin"],
        help="Document type for provenance metadata.",
    )
    parser.add_argument("--published-date", type=str, default=None, help="Published date (YYYY-MM-DD or free text).")
    parser.add_argument(
        "--start-page", type=int, default=config.START_PAGE,
        help="First 1-indexed inclusive page to process (default: 9, skipping front matter).",
    )
    parser.add_argument(
        "--end-page", type=int, default=None,
        help="Last 1-indexed inclusive page (default: last page of the PDF).",
    )
    parser.add_argument(
        "--batch-size", type=int, default=config.BATCH_SIZE,
        help="Pages per batch (default: 50).",
    )
    parser.add_argument(
        "--resume", action="store_true",
        help="Skip batches whose Markdown and JSONL files already exist / are checkpointed.",
    )
    parser.add_argument(
        "--batches-dir", type=str, default=str(config.BATCHES_SUBDIR),
        help="Subdirectory under --output for batch artifacts (default: batches).",
    )
    parser.add_argument(
        "--merge-batches", action="store_true",
        help="Merge completed batch Markdown/JSONL files into *_full.md and *_full_chunks.jsonl.",
    )
    parser.add_argument(
        "--max-pages", type=int, default=None,
        help="Deprecated compatibility flag: cap total pages processed from --start-page.",
    )
    parser.add_argument(
        "--translate-to-en", action=argparse.BooleanOptionalAction, default=config.TRANSLATE_TO_EN,
        help="Translate Marathi/Hindi text to English via Gemini while keeping the original text (default: disabled).",
    )
    parser.add_argument(
        "--translation-backend",
        choices=["gemini", "offline"],
        default=config.TRANSLATION_BACKEND,
        help="Translation backend: gemini (default, requires GEMINI_API_KEY) or offline (passthrough, no translation).",
    )
    parser.add_argument(
        "--api-delay", type=float, default=config.API_DELAY,
        help="Seconds between Gemini API calls for rate-limit safety (default: 4.0).",
    )
    parser.add_argument(
        "--retranslate-only", action="store_true",
        help="Regenerate text_en from stored text_original in batch JSONL files via Gemini; no OCR or PDF re-read.",
    )
    parser.add_argument("--verbose", action="store_true", help="Enable debug logging.")
    return parser


# ---------------------------------------------------------------------------
# Shared extraction / rendering helpers
# ---------------------------------------------------------------------------


def _page_reports(
    extractions: list[PageExtraction],
    classifications: list[Any],
) -> tuple[list[dict[str, Any]], dict[int, list[str]]]:
    reports: list[dict[str, Any]] = []
    warnings_by_page: dict[int, list[str]] = {}
    for extraction, classification in zip(extractions, classifications):
        warnings: list[str] = []
        for warning in extraction.warnings:
            if warning not in warnings:
                warnings.append(warning)
        if extraction.confidence is not None and extraction.confidence < config.OCR_CONFIDENCE_WARNING_THRESHOLD:
            if not any(w.startswith("Low OCR confidence") for w in warnings):
                warnings.append(f"Low OCR confidence ({extraction.confidence:.1f}%)")
        warnings_by_page[extraction.page_number] = warnings
        reports.append(
            {
                "page_number": extraction.page_number,
                "mode": extraction.mode.value,
                "detection_reason": classification.reason,
                "char_count": classification.char_count,
                "ocr_confidence": round(extraction.confidence, 2) if extraction.confidence is not None else None,
                "warnings": warnings,
            }
        )
    return reports, warnings_by_page


def _extract_range(
    doc: fitz.Document,
    *,
    pdf_path: Path,
    start_page: int,
    end_page: int,
) -> tuple[list[tuple[int, str]], list[dict[str, Any]], dict[int, list[str]], list[float]]:
    """Extract and clean an inclusive page range (without chunking)."""
    classifications: list[Any] = []
    extractions: list[PageExtraction] = []

    for page_number in range(start_page, end_page + 1):
        page_index = page_number - 1
        classification = classify_page(doc[page_index], page_number)
        extraction = extract_page(doc, page_index=page_index, classification=classification, pdf_path=str(pdf_path))
        classifications.append(classification)
        extractions.append(extraction)
        LOGGER.info(
            "Page %s/%s | mode=%s | chars=%s | conf=%s | %s",
            page_number, end_page, extraction.mode.value, classification.char_count,
            f"{extraction.confidence:.1f}%" if extraction.confidence is not None else "n/a",
            classification.reason,
        )

    reports, warnings_by_page = _page_reports(extractions, classifications)
    raw_texts = [clean_devanagari_text(e.text) for e in extractions]
    cleaned = remove_boilerplate(raw_texts)
    page_texts = [(start_page + i, text) for i, text in enumerate(cleaned)]
    confidences = [e.confidence for e in extractions if e.confidence is not None]
    return page_texts, reports, warnings_by_page, confidences


def _translate_page_texts(
    page_texts: list[tuple[int, str]],
    translator: Translator,
) -> tuple[list[tuple[int, str]], str]:
    """Translate page texts; returns (translated_pages, engine label)."""
    translated: list[tuple[int, str]] = []
    engines: set[str] = set()
    for page_number, text in page_texts:
        result: TranslationResult = translator.translate_markdown(text)
        translated.append((page_number, result.text))
        engines.add(result.engine)
    label = "+".join(sorted(engines)) if engines else "none"
    return translated, label


def _write_jsonl(
    path: Path,
    page_texts: list[tuple[int, str]],
    *,
    metadata: DocumentMetadata,
    warnings_by_page: dict[int, list[str]],
    batch_id: str,
    original_page_texts: dict[int, str] | None = None,
    translation_engine: str | None = None,
) -> int:
    chunks = chunk_pages(
        page_texts,
        metadata=metadata,
        original_page_texts=original_page_texts,
        batch_id=batch_id,
        translation_engine=translation_engine,
    )
    warning_pages = {pn for pn, ws in warnings_by_page.items() if ws}
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        for chunk in chunks:
            payload = chunk.to_dict()
            flagged = [pn for pn in chunk.page_numbers if pn in warning_pages]
            if flagged:
                warnings: list[str] = []
                for pn in flagged:
                    for w in warnings_by_page.get(pn, []):
                        if w not in warnings:
                            warnings.append(w)
                payload.setdefault("metadata", {})
                payload["metadata"]["warnings"] = warnings
                payload["metadata"]["warning_pages"] = flagged
                payload["warnings"] = warnings
            f.write(json.dumps(payload, ensure_ascii=False) + "\n")
    tmp.replace(path)
    return len(chunks)


def _batch_markdown(
    title: str,
    *,
    batch_id: str,
    start: int,
    end: int,
    translated_texts: list[tuple[int, str]],
    original_texts: list[tuple[int, str]],
    translate_enabled: bool,
) -> str:
    lines = [f"# {title} — pages {start}-{end} ({batch_id})", ""]
    if translate_enabled:
        lines += ["## English translation", ""]
        for pn, text in translated_texts:
            # Strip garbled "[Page X]" corner markers from OCR'd legacy-font pages
            # and replace with the actual page number.
            cleaned = re.sub(r"\[Page\s*[^\]]*\]", f"[Page {pn}]", text or "")
            lines += [f"### [Page {pn}]", "", cleaned.strip() or "_No extractable text._", ""]
    else:
        for pn, text in original_texts:
            cleaned = re.sub(r"\[Page\s*[^\]]*\]", f"[Page {pn}]", text or "")
            lines += [f"### [Page {pn}]", "", cleaned.strip() or "_No extractable text._", ""]
    return "\n".join(lines).strip() + "\n"


def _atomic_write_text(path: Path, text: str) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


# ---------------------------------------------------------------------------
# Checkpointing
# ---------------------------------------------------------------------------


def _load_checkpoint(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"pdf": "", "completed": [], "batches": {}}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            return {"pdf": "", "completed": [], "batches": {}}
        data.setdefault("completed", [])
        data.setdefault("batches", {})
        return data
    except Exception as exc:
        LOGGER.warning("Ignoring corrupt checkpoint %s: %s", path, exc)
        return {"pdf": "", "completed": [], "batches": {}}


def _save_checkpoint(path: Path, checkpoint: dict[str, Any]) -> None:
    checkpoint["last_run"] = datetime.now().isoformat(timespec="seconds")
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(checkpoint, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


# ---------------------------------------------------------------------------
# Batch parsing
# ---------------------------------------------------------------------------


def parse_pdf_batches(
    pdf_path: Path,
    *,
    output_dir: Path,
    input_root: Path,
    start_page: int = config.START_PAGE,
    end_page: int | None = None,
    batch_size: int = config.BATCH_SIZE,
    resume: bool = False,
    translate_to_en: bool = config.TRANSLATE_TO_EN,
    translation_backend: str = config.TRANSLATION_BACKEND,
    api_delay: float = config.API_DELAY,
    batches_dir_name: str = str(config.BATCHES_SUBDIR),
    source_url: str | None = None,
    region: str | None = None,
    doc_type: str | None = None,
    published_date: str | None = None,
) -> dict[str, Any]:
    """Parse a PDF in sequential page batches with checkpointing and optional translation."""
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")
    doc = fitz.open(str(pdf_path))
    try:
        total_pages = len(doc)
        effective_end = total_pages if end_page is None else min(end_page, total_pages)
        if effective_end < start_page:
            raise ValueError(f"No pages in requested range {start_page}..{effective_end} (PDF has {total_pages} pages)")
        batches = iter_batches(start_page, effective_end, batch_size)
        LOGGER.info(
            "PDF pages=%s | processing %s..%s in %s batches of <=%s",
            total_pages, start_page, effective_end, len(batches), batch_size,
        )

        rel_stem = _relative_output_stem(pdf_path, input_root)
        batches_dir = output_dir / batches_dir_name
        checkpoint_path = batches_dir / (str(rel_stem) + "_checkpoint.json")
        checkpoint = _load_checkpoint(checkpoint_path) if resume else {"pdf": str(pdf_path), "completed": [], "batches": {}}
        checkpoint["pdf"] = str(pdf_path)
        completed: set[str] = set(checkpoint.get("completed", []))

        title = pdf_path.stem.replace("_", " ").replace("-", " ").strip() or pdf_path.name
        translator = Translator(enabled=translate_to_en, backend=translation_backend, api_delay=api_delay)
        summaries: list[dict[str, Any]] = []
        skipped: list[str] = []

        for start, end in batches:
            bid = batch_id_for(start, end)
            md_path = batches_dir / (f"{rel_stem}_{bid}.md")
            jsonl_path = batches_dir / (f"{rel_stem}_{bid}_chunks.jsonl")
            if resume and md_path.exists() and jsonl_path.exists():
                LOGGER.info("Skipping already completed batch %s (checkpoint=%s)", bid, bid in completed)
                skipped.append(bid)
                completed.add(bid)
                continue

            md_path.parent.mkdir(parents=True, exist_ok=True)
            page_texts, reports, warnings_by_page, confidences = _extract_range(
                doc, pdf_path=pdf_path, start_page=start, end_page=end
            )
            original_map = {pn: text for pn, text in page_texts}
            if translate_to_en:
                translated_texts, engine_label = _translate_page_texts(page_texts, translator)
            else:
                translated_texts, engine_label = page_texts, "passthrough"

            _atomic_write_text(
                md_path,
                _batch_markdown(title, batch_id=bid, start=start, end=end,
                                translated_texts=translated_texts,
                                original_texts=page_texts, translate_enabled=translate_to_en),
            )
            doc_hash = sha256_text("\n".join(t for _, t in translated_texts))
            metadata = DocumentMetadata(
                source_title=title, source_url=source_url, region=region, doc_type=doc_type,
                published_date=published_date, last_verified_date=date.today().isoformat(),
                sha256_hash=doc_hash,
            )
            chunk_count = _write_jsonl(
                jsonl_path, translated_texts, metadata=metadata,
                warnings_by_page=warnings_by_page, batch_id=bid,
                original_page_texts=original_map, translation_engine=engine_label,
            )

            avg = sum(confidences) / len(confidences) if confidences else None
            low = [r["page_number"] for r in reports if (r["ocr_confidence"] is not None and r["ocr_confidence"] < config.OCR_CONFIDENCE_WARNING_THRESHOLD)]
            LOGGER.info("Batch %s | pages=%s | chunks=%s | avg OCR conf=%s | low-conf=%s",
                        bid, len(page_texts), chunk_count,
                        f"{avg:.2f}%" if avg is not None else "n/a", low)
            for pn in low:
                LOGGER.warning("Batch %s: low OCR confidence on page %s", bid, pn)

            summaries.append({
                "batch_id": bid,
                "start_page": start,
                "end_page": end,
                "pages_processed": len(page_texts),
                "markdown_path": str(md_path),
                "jsonl_path": str(jsonl_path),
                "chunk_count": chunk_count,
                "average_ocr_confidence": round(avg, 2) if avg is not None else None,
                "low_confidence_pages": low,
                "page_reports": reports,
            })
            completed.add(bid)
            checkpoint["completed"] = sorted(completed)
            checkpoint["batches"][bid] = {
                "pages": [start, end],
                "markdown_path": str(md_path),
                "jsonl_path": str(jsonl_path),
                "chunk_count": chunk_count,
                "average_ocr_confidence": round(avg, 2) if avg is not None else None,
                "low_confidence_pages": low,
            }
            _save_checkpoint(checkpoint_path, checkpoint)

        return {
            "pdf": str(pdf_path),
            "pages_total": total_pages,
            "start_page": start_page,
            "end_page": effective_end,
            "batch_size": batch_size,
            "batches": summaries,
            "skipped_batches": skipped,
            "checkpoint_path": str(checkpoint_path),
            "total_pages_processed": sum(s["pages_processed"] for s in summaries),
            "all_low_confidence_pages": [p for s in summaries for p in s["low_confidence_pages"]],
        }
    finally:
        doc.close()


def parse_pdf(
    pdf_path: Path,
    *,
    output_dir: Path,
    input_root: Path,
    source_url: str | None = None,
    region: str | None = None,
    doc_type: str | None = None,
    published_date: str | None = None,
    max_pages: int | None = None,
) -> dict[str, Any]:
    """Legacy single-file parse (kept for library users/tests; writes to output root)."""
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")
    LOGGER.info("Processing PDF: %s", pdf_path)
    doc = fitz.open(str(pdf_path))
    try:
        total_pages = len(doc)
        end = total_pages if max_pages is None else min(max_pages, total_pages)
        page_texts, reports, warnings_by_page, confidences = _extract_range(
            doc, pdf_path=pdf_path, start_page=1, end_page=end
        )
        title = pdf_path.stem.replace("_", " ").replace("-", " ").strip() or pdf_path.name
        md_lines = [f"# {title}", ""]
        for pn, text in page_texts:
            md_lines += [f"<!-- Page {pn} -->", f"[Page {pn}]", "", text.strip() or "_No extractable text._", ""]
        full_markdown = "\n".join(md_lines).strip() + "\n"

        rel_stem = _relative_output_stem(pdf_path, input_root)
        md_path = output_dir / rel_stem.with_suffix(".md")
        jsonl_path = output_dir / (str(rel_stem) + "_chunks.jsonl")
        md_path.parent.mkdir(parents=True, exist_ok=True)
        _atomic_write_text(md_path, full_markdown)

        metadata = DocumentMetadata(
            source_title=title, source_url=source_url, region=region, doc_type=doc_type,
            published_date=published_date, last_verified_date=date.today().isoformat(),
            sha256_hash=sha256_text(full_markdown),
        )
        chunk_count = _write_jsonl(
            jsonl_path, page_texts, metadata=metadata,
            warnings_by_page=warnings_by_page, batch_id=None,
            original_page_texts={pn: t for pn, t in page_texts},
        )
        avg = sum(confidences) / len(confidences) if confidences else None
        low = [r["page_number"] for r in reports if (r["ocr_confidence"] is not None and r["ocr_confidence"] < config.OCR_CONFIDENCE_WARNING_THRESHOLD)]
        LOGGER.info("Wrote Markdown: %s", md_path)
        LOGGER.info("Wrote JSONL chunks: %s (%s chunks)", jsonl_path, chunk_count)
        return {
            "pdf": str(pdf_path), "pages_total": total_pages, "pages_processed": end,
            "markdown_path": str(md_path), "jsonl_path": str(jsonl_path),
            "chunk_count": chunk_count,
            "average_ocr_confidence": round(avg, 2) if avg is not None else None,
            "low_confidence_pages": low, "page_reports": reports,
        }
    finally:
        doc.close()


# ---------------------------------------------------------------------------
# Retranslation of already-extracted batches (no OCR)
# ---------------------------------------------------------------------------


def _markdown_from_bilingual_rows(
    title: str,
    *,
    start: int,
    end: int,
    batch_id: str,
    rows: list[dict[str, Any]],
) -> str:
    """Rebuild batch Markdown from bilingual chunk rows (English only)."""
    lines = [f"# {title} — pages {start}-{end} ({batch_id})", "", "## English translation", ""]
    for row in rows:
        pages = row.get("page_numbers") or []
        label = str(pages[0]) if len(pages) == 1 else f"{pages[0]}-{pages[-1]}" if pages else "?"
        text_en = str(row.get("text_en") or "")
        # Strip garbled "[Page X]" corner markers from OCR'd legacy-font pages
        text_en = re.sub(r"\[Page\s*[^\]]*\]", f"[Page {label}]", text_en)
        lines += [f"### [Page {label}]", "", text_en.strip() or "_No extractable text._", ""]
    return "\n".join(lines).strip() + "\n"


def retranslate_batches(
    pdf_path: Path,
    *,
    output_dir: Path,
    input_root: Path,
    start_page: int = config.START_PAGE,
    end_page: int | None = None,
    translation_backend: str = "gemini",
    api_delay: float = config.API_DELAY,
    batches_dir_name: str = str(config.BATCHES_SUBDIR),
) -> dict[str, Any]:
    """Replace `text_en` from stored `text_original` without re-reading the PDF."""
    rel_stem = _relative_output_stem(pdf_path, input_root)
    batches_dir = output_dir / batches_dir_name
    effective_end = 10 ** 9 if end_page is None else end_page

    batch_files: list[tuple[int, int, Path]] = []
    for path in batches_dir.rglob(f"{rel_stem.name}_p*_chunks.jsonl"):
        match = _BATCH_DIR_RE.search(path.name)
        if not match:
            continue
        groups = [g for g in match.groups() if g is not None]
        if len(groups) < 2:
            continue
        start, end = int(groups[0]), int(groups[1])
        if end < start_page or start > effective_end:
            continue
        batch_files.append((start, end, path))
    batch_files.sort(key=lambda item: (item[0], item[1]))
    if not batch_files:
        raise FileNotFoundError(f"No batch chunks found for {pdf_path} in {batches_dir}")

    title = pdf_path.stem.replace("_", " ").replace("-", " ").strip() or pdf_path.name
    translator = Translator(enabled=True, backend=translation_backend, api_delay=api_delay)
    summaries: list[dict[str, Any]] = []

    for start, end, jsonl_path in batch_files:
        batch_id = batch_id_for(start, end)
        rows = [json.loads(line) for line in jsonl_path.read_text(encoding="utf-8").splitlines() if line.strip()]
        updated: list[dict[str, Any]] = []
        engines: set[str] = set()
        for row in rows:
            pages = [int(p) for p in row.get("page_numbers", []) if isinstance(p, int)]
            if pages and not any(start_page <= p <= effective_end for p in pages):
                continue
            original = str(row.get("text_original") or row.get("text") or "")
            if not original.strip():
                continue
            result = translator.translate_markdown(original)
            row["text_en"] = result.text
            row["text"] = result.text
            row["text_original"] = original
            row["batch_id"] = batch_id
            metadata = row.setdefault("metadata", {})
            metadata["original_text"] = original
            metadata["translation_engine"] = result.engine
            metadata["translation_notes"] = result.notes
            engines.add(result.engine)
            updated.append(row)

        if not updated:
            LOGGER.info("No chunks in %s for pages %s..%s; skipping", batch_id, start_page, effective_end)
            continue

        tmp = jsonl_path.with_suffix(".jsonl.tmp")
        tmp.write_text(
            "\n".join(json.dumps(row, ensure_ascii=False) for row in updated) + "\n",
            encoding="utf-8",
        )
        tmp.replace(jsonl_path)

        md_path = jsonl_path.with_name(jsonl_path.name.replace("_chunks.jsonl", ".md"))
        _atomic_write_text(
            md_path,
            _markdown_from_bilingual_rows(title, start=start, end=end, batch_id=batch_id, rows=updated),
        )
        LOGGER.info("Retranslated %s | chunks=%s | engine=%s | jsonl=%s | md=%s",
                    batch_id, len(updated), "+".join(sorted(engines)), jsonl_path, md_path)
        summaries.append({
            "batch_id": batch_id,
            "start_page": start,
            "end_page": end,
            "chunks_updated": len(updated),
            "engines": sorted(engines),
            "markdown_path": str(md_path),
            "jsonl_path": str(jsonl_path),
        })

    merged = merge_batches(pdf_path, output_dir=output_dir, input_root=input_root) if summaries else None
    return {
        "pdf": str(pdf_path),
        "start_page": start_page,
        "end_page": effective_end if end_page is not None else None,
        "translation_backend": translation_backend,
        "batches": summaries,
        "merged": merged,
        "total_chunks_updated": sum(item["chunks_updated"] for item in summaries),
    }


# ---------------------------------------------------------------------------
# Batch merging
# ---------------------------------------------------------------------------


def _batch_sort_key(path: Path) -> tuple[int, int]:
    """Extract ``(start_page, end_page)`` from a batch filename for sorting."""
    match = _BATCH_DIR_RE.search(path.name)
    if not match:
        return (0, 0)
    groups = [g for g in match.groups() if g is not None]
    return (int(groups[0]), int(groups[1])) if len(groups) >= 2 else (0, 0)


def merge_batches(pdf_path: Path, *, output_dir: Path, input_root: Path, batches_dir_name: str = str(config.BATCHES_SUBDIR)) -> dict[str, Any]:
    """Merge all completed batch artifacts for one PDF into unified full artifacts."""
    rel_stem = _relative_output_stem(pdf_path, input_root)
    batches_dir = output_dir / batches_dir_name
    md_files = sorted(
        (p for p in batches_dir.rglob(f"{rel_stem.name}_p*_*.md") if not p.name.endswith(".tmp")),
        key=_batch_sort_key,
    )
    jsonl_files = sorted(
        (p for p in batches_dir.rglob(f"{rel_stem.name}_p*_*_chunks.jsonl") if not p.name.endswith(".tmp")),
        key=_batch_sort_key,
    )
    if not md_files or not jsonl_files:
        raise FileNotFoundError(f"No completed batch files found for {pdf_path} in {batches_dir}")

    full_md = output_dir / (str(rel_stem) + "_full.md")
    full_jsonl = output_dir / (str(rel_stem) + "_full_chunks.jsonl")
    full_md.parent.mkdir(parents=True, exist_ok=True)

    md_parts = ["\n\n".join(p.read_text(encoding="utf-8").strip() for p in md_files).strip() + "\n"]
    _atomic_write_text(full_md, md_parts[0])

    chunk_lines: list[str] = []
    seen_ids: set[str] = set()
    for path in jsonl_files:
        for line in path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            try:
                cid = json.loads(line).get("chunk_id")
            except Exception:
                continue
            if cid in seen_ids:
                continue
            seen_ids.add(cid)
            chunk_lines.append(line)
    tmp = full_jsonl.with_suffix(".jsonl.tmp")
    tmp.write_text("\n".join(chunk_lines) + ("\n" if chunk_lines else ""), encoding="utf-8")
    tmp.replace(full_jsonl)

    LOGGER.info("Merged %s Markdown batches -> %s", len(md_files), full_md)
    LOGGER.info("Merged %s JSONL batches -> %s (%s chunks)", len(jsonl_files), full_jsonl, len(chunk_lines))
    return {
        "pdf": str(pdf_path), "markdown_path": str(full_md), "jsonl_path": str(full_jsonl),
        "md_batches": len(md_files), "jsonl_batches": len(jsonl_files), "chunk_count": len(chunk_lines),
    }


# ---------------------------------------------------------------------------
# CLI entry
# ---------------------------------------------------------------------------


def main(argv: list[str] | None = None) -> int:
    args = _build_arg_parser().parse_args(argv)
    _setup_logging(verbose=args.verbose)

    input_path: Path = args.input
    output_dir: Path = args.output
    input_root = input_path if input_path.is_dir() else input_path.parent
    try:
        pdfs = _iter_pdfs(input_path)
    except Exception as exc:
        LOGGER.error("%s", exc)
        return 2
    if not pdfs:
        LOGGER.warning("No PDF files found under: %s", input_path)
        return 1

    failures = 0
    for pdf_path in pdfs:
        try:
            end_page = args.end_page
            if args.max_pages is not None:
                capped = args.start_page + args.max_pages - 1
                end_page = capped if end_page is None else min(end_page, capped)
            if args.retranslate_only:
                retranslate_batches(
                    pdf_path, output_dir=output_dir, input_root=input_root,
                    start_page=args.start_page, end_page=end_page,
                    translation_backend=args.translation_backend,
                    api_delay=args.api_delay,
                    batches_dir_name=args.batches_dir,
                )
                continue
            if args.merge_batches:
                merge_batches(pdf_path, output_dir=output_dir, input_root=input_root,
                              batches_dir_name=args.batches_dir)
                continue
            parse_pdf_batches(
                pdf_path, output_dir=output_dir, input_root=input_root,
                start_page=args.start_page, end_page=end_page, batch_size=args.batch_size,
                resume=args.resume, translate_to_en=args.translate_to_en,
                translation_backend=args.translation_backend, api_delay=args.api_delay,
                batches_dir_name=args.batches_dir,
                source_url=args.source_url, region=args.region, doc_type=args.doc_type,
                published_date=args.published_date,
            )
        except Exception:
            LOGGER.exception("Failed to process PDF: %s", pdf_path)
            failures += 1
    if failures:
        LOGGER.error("Completed with %s failure(s)", failures)
        return 1
    LOGGER.info("All PDFs processed successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
