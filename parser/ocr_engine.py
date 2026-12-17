"""Hybrid extraction engine: digital parsing + OCR fallback for scanned/garbled pages."""

from __future__ import annotations

from dataclasses import dataclass, field
import io
import logging
import shutil
from typing import Any

import fitz  # PyMuPDF

from parser import config
from parser.pdf_detector import ExtractionMode, PageClassification

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class PageExtraction:
    """Extracted content and diagnostics for one page."""

    page_number: int
    mode: ExtractionMode
    text: str
    confidence: float | None = None  # 0-100 for OCR pages; None for digital.
    warnings: list[str] = field(default_factory=list)


def _markdown_table(rows: list[list[str | None]]) -> str:
    """Render a 2D row matrix as a Markdown table."""
    if not rows:
        return ""
    # Normalize cells.
    clean_rows: list[list[str]] = []
    max_cols = max(len(r) for r in rows)
    for row in rows:
        clean: list[str] = []
        for i in range(max_cols):
            cell = row[i] if i < len(row) else ""
            cell = (cell or "").replace("\n", " ").strip()
            cell = cell.replace("|", "\\|")
            clean.append(cell)
        clean_rows.append(clean)
    if not clean_rows:
        return ""
    header = clean_rows[0]
    # If header is empty-ish, synthesize.
    if all(not c for c in header):
        header = [f"Col {i + 1}" for i in range(max_cols)]
        clean_rows[0] = header
    lines = [
        "| " + " | ".join(header) + " |",
        "| " + " | ".join(["---"] * max_cols) + " |",
    ]
    for row in clean_rows[1:]:
        lines.append("| " + " | ".join(row) + " |")
    return "\n".join(lines)


def _rects_intersect(a: fitz.Rect, b: fitz.Rect, tolerance: float = 2.0) -> bool:
    """Check whether two rectangles overlap meaningfully."""
    ia = fitz.Rect(a)
    ib = fitz.Rect(b)
    ia.x0 -= tolerance
    ia.y0 -= tolerance
    ia.x1 += tolerance
    ia.y1 += tolerance
    return ia.intersects(ib)


def _extract_digital_with_pymupdf(page: fitz.Page) -> str:
    """Extract digital page text, preserving detected tables as Markdown."""
    # Collect table bboxes and markdown.
    table_blocks: list[tuple[fitz.Rect, str]] = []
    try:
        finder = page.find_tables()
        for table in finder.tables:
            rows = table.extract() or []
            md = _markdown_table(rows)
            if md:
                table_blocks.append((fitz.Rect(table.bbox), md))
    except Exception as exc:  # pragma: no cover - defensive
        logger.debug("Table detection failed: %s", exc)

    # Extract text blocks (positioned).
    blocks = page.get_text("blocks") or []
    # blocks: (x0, y0, x1, y1, text, block_no, block_type)
    text_parts: list[tuple[float, float, str]] = []
    for block in blocks:
        if len(block) < 5:
            continue
        x0, y0, x1, y1, text = block[:5]
        if not text or not str(text).strip():
            continue
        rect = fitz.Rect(x0, y0, x1, y1)
        # Skip blocks that are mostly inside a detected table region.
        if any(_rects_intersect(rect, tb) for tb, _ in table_blocks):
            continue
        text_parts.append((y0, x0, str(text).strip()))

    # Merge tables and text in reading order.
    combined: list[tuple[float, float, str]] = list(text_parts)
    for rect, md in table_blocks:
        combined.append((rect.y0, rect.x0, md))

    combined.sort(key=lambda item: (round(item[0], 1), round(item[1], 1)))
    return "\n\n".join(part for _, _, part in combined if part.strip())


def _extract_digital_with_pdfplumber(page: fitz.Page, pdf_path: str, page_index: int) -> str | None:
    """Fallback digital extraction using pdfplumber for table-aware parsing."""
    try:
        import pdfplumber  # type: ignore
    except Exception:
        return None
    try:
        with pdfplumber.open(pdf_path) as pdf:
            if page_index >= len(pdf.pages):
                return None
            p = pdf.pages[page_index]
            text = (p.extract_text() or "").strip()
            tables = p.extract_tables() or []
            md_tables = []
            for t in tables:
                rows = [[cell if cell is not None else "" for cell in row] for row in t]
                md = _markdown_table(rows)
                if md:
                    md_tables.append(md)
            if md_tables:
                # Append tables that may not be inline in extracted text.
                if text:
                    return text + "\n\n" + "\n\n".join(md_tables)
                return "\n\n".join(md_tables)
            return text or None
    except Exception as exc:
        logger.debug("pdfplumber extraction failed on page %s: %s", page_index + 1, exc)
        return None


def _extract_digital_with_docling(pdf_path: str, page_index: int) -> str | None:
    """Optional Docling extraction for a single page, when installed."""
    try:
        from docling.document_converter import DocumentConverter  # type: ignore
    except Exception:
        return None
    try:
        converter = DocumentConverter()
        result = converter.convert(pdf_path, page_range=(page_index + 1, page_index + 1))
        md = result.document.export_to_markdown()
        return md.strip() or None
    except Exception as exc:
        logger.debug("Docling extraction failed on page %s: %s", page_index + 1, exc)
        return None


def extract_digital_page(
    page: fitz.Page,
    *,
    pdf_path: str,
    page_index: int,
) -> PageExtraction:
    """Extract a digital (Unicode-clean) page with layout/table preservation."""
    page_number = page_index + 1
    warnings: list[str] = []

    # Prefer Docling when available for richer layout understanding.
    docling_text = _extract_digital_with_docling(pdf_path, page_index)
    if docling_text:
        return PageExtraction(
            page_number=page_number,
            mode=ExtractionMode.DIGITAL_TEXT,
            text=docling_text,
            confidence=None,
            warnings=warnings,
        )

    # PyMuPDF + table reconstruction (primary fallback, no extra deps).
    text = _extract_digital_with_pymupdf(page)

    # If PyMuPDF produced very little, try pdfplumber.
    if len(text.strip()) < config.MIN_DIGITAL_CHAR_COUNT:
        plumber_text = _extract_digital_with_pdfplumber(page, pdf_path, page_index)
        if plumber_text and len(plumber_text.strip()) > len(text.strip()):
            text = plumber_text

    if not text.strip():
        warnings.append("Digital extraction returned empty text; page may need manual review.")

    return PageExtraction(
        page_number=page_number,
        mode=ExtractionMode.DIGITAL_TEXT,
        text=text.strip(),
        confidence=None,
        warnings=warnings,
    )


# --------------------------- OCR path ---------------------------


def _render_page_image(page: fitz.Page, dpi: int = config.OCR_DPI) -> "Any":
    """Render a PDF page to a PIL Image."""
    from PIL import Image  # type: ignore

    pix = page.get_pixmap(dpi=dpi, colorspace=fitz.csRGB, alpha=False)
    img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    return img


def _tesseract_cmd() -> str | None:
    """Find the Tesseract binary (PATH, TESSERACT_CMD, or common install locations)."""
    import os
    from pathlib import Path

    override = os.environ.get("TESSERACT_CMD")
    if override and Path(override).exists():
        return override
    found = shutil.which("tesseract")
    if found:
        return found
    for candidate in (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        "/usr/bin/tesseract",
        "/usr/local/bin/tesseract",
    ):
        if Path(candidate).exists():
            return candidate
    return None


def _tesseract_available() -> bool:
    return _tesseract_cmd() is not None


def _ocr_with_tesseract(image: "Any", *, lang: str = config.OCR_LANGUAGES) -> tuple[str, float | None, list[str]]:
    """Run Tesseract OCR and return (text, avg_confidence, warnings)."""
    import pytesseract  # type: ignore
    from pytesseract import Output  # type: ignore

    cmd = _tesseract_cmd()
    if cmd:
        pytesseract.pytesseract.tesseract_cmd = cmd

    warnings: list[str] = []
    try:
        data = pytesseract.image_to_data(image, lang=lang, output_type=Output.DICT)
    except pytesseract.TesseractNotFoundError:
        raise
    except Exception as exc:
        # Common case: language pack missing. Retry with eng only.
        warnings.append(f"Tesseract OCR failed for lang='{lang}': {exc}")
        try:
            data = pytesseract.image_to_data(image, lang="eng", output_type=Output.DICT)
            warnings.append("Fell back to Tesseract lang='eng'.")
        except Exception as exc2:
            raise RuntimeError(f"Tesseract OCR failed: {exc2}") from exc2

    texts: list[str] = []
    confs: list[float] = []
    # Reconstruct lines using block/line grouping.
    line_map: dict[tuple[int, int, int], list[tuple[int, str, float]]] = {}
    n = len(data.get("text", []))
    for i in range(n):
        text = str(data["text"][i]).strip()
        try:
            conf = float(data["conf"][i])
        except Exception:
            conf = -1.0
        if not text:
            continue
        key = (
            int(data.get("block_num", [0] * n)[i]),
            int(data.get("par_num", [0] * n)[i]),
            int(data.get("line_num", [0] * n)[i]),
        )
        line_map.setdefault(key, []).append((int(data.get("word_num", [0] * n)[i]), text, conf))
        if conf >= 0:
            confs.append(conf)

    # Preserve deterministic order.
    for key in sorted(line_map.keys()):
        words = sorted(line_map[key], key=lambda x: x[0])
        line = " ".join(w for _, w, _ in words).strip()
        if line:
            texts.append(line)

    avg_conf = sum(confs) / len(confs) if confs else None
    return "\n".join(texts).strip(), avg_conf, warnings


def _ocr_with_rapidocr(image: "Any") -> tuple[str, float | None, list[str]]:
    """Fallback OCR using RapidOCR (no system tesseract binary required)."""
    from rapidocr_onnxruntime import RapidOCR  # type: ignore
    import numpy as np  # type: ignore

    warnings: list[str] = ["Tesseract unavailable; used RapidOCR fallback."]
    engine = RapidOCR()
    result, _elapse = engine(np.array(image))
    if not result:
        return "", None, warnings
    lines: list[str] = []
    confs: list[float] = []
    for item in result:
        # item: [box, text, score]
        if len(item) >= 3:
            _box, text, score = item[0], item[1], item[2]
        elif len(item) == 2:
            _box, text = item
            score = None
        else:
            continue
        if text and str(text).strip():
            lines.append(str(text).strip())
            if score is not None:
                confs.append(float(score) * 100.0)
    avg_conf = sum(confs) / len(confs) if confs else None
    return "\n".join(lines).strip(), avg_conf, warnings


def _ocr_image(image: "Any") -> tuple[str, float | None, list[str]]:
    """OCR an image using Tesseract when available, else RapidOCR."""
    warnings: list[str] = []
    if _tesseract_available():
        try:
            return _ocr_with_tesseract(image)
        except Exception as exc:
            warnings.append(f"Tesseract execution failed: {exc}")
            # Fall through to RapidOCR.
    try:
        text, conf, w = _ocr_with_rapidocr(image)
        return text, conf, warnings + w
    except Exception as exc:
        warnings.append(f"RapidOCR fallback failed: {exc}")
        return "", None, warnings + ["No OCR backend available; page text could not be extracted."]


def _ocr_cell_image(image: "Any") -> str:
    """OCR a small table-cell image; return plain text."""
    text, _conf, _warnings = _ocr_image(image)
    # Collapse newlines inside a cell.
    return " ".join(line.strip() for line in text.splitlines() if line.strip()).strip()


def extract_scanned_page(
    page: fitz.Page,
    *,
    page_index: int,
) -> PageExtraction:
    """Extract a scanned/garbled page via rendering + OCR with table preservation."""
    page_number = page_index + 1
    warnings: list[str] = []
    dpi = config.OCR_DPI

    try:
        full_image = _render_page_image(page, dpi=dpi)
    except Exception as exc:
        return PageExtraction(
            page_number=page_number,
            mode=ExtractionMode.SCANNED_IMAGE,
            text="",
            confidence=None,
            warnings=[f"Failed to render page for OCR: {exc}"],
        )

    # Detect table geometry from the original page (structure often survives garbled fonts).
    table_regions: list[tuple[fitz.Rect, list[list[str | None]]]] = []
    try:
        finder = page.find_tables()
        for table in finder.tables:
            rect = fitz.Rect(table.bbox)
            # Keep the raw structure; we'll OCR cells.
            table_regions.append((rect, table.extract() or []))
    except Exception as exc:
        logger.debug("Table geometry detection failed on page %s: %s", page_number, exc)

    parts: list[tuple[float, float, str]] = []
    table_confidences: list[float] = []

    # OCR table cells using cropped regions to preserve table structure.
    for rect, rows in table_regions:
        if not rows:
            continue
        # Render crop from the full image using page->image coordinate scaling.
        # pixmap was rendered at dpi; map page rect to image pixels.
        scale = dpi / 72.0
        clip = fitz.Rect(rect)
        # Clamp to page bounds.
        clip = clip & page.rect
        if clip.is_empty:
            continue
        bbox = (
            int(max(0, clip.x0 * scale)),
            int(max(0, clip.y0 * scale)),
            int(min(full_image.width, clip.x1 * scale)),
            int(min(full_image.height, clip.y1 * scale)),
        )
        if bbox[2] <= bbox[0] or bbox[3] <= bbox[1]:
            continue

        ocr_rows: list[list[str | None]] = []
        row_count = len(rows)
        col_count = max((len(r) for r in rows), default=0)
        if row_count == 0 or col_count == 0:
            continue

        # Use cell-level crops when possible; fall back to row/whole-table OCR.
        try:
            cells = table.cells or []  # type: ignore[attr-defined]
        except Exception:
            cells = []

        if cells and len(cells) == row_count:
            # cells is typically a list of row cell rects.
            for r_idx, row_cells in enumerate(cells):
                ocr_row: list[str | None] = []
                for c_idx, cell_rect in enumerate(row_cells):
                    if cell_rect is None:
                        # Use original extracted text as a last resort.
                        orig = rows[r_idx][c_idx] if c_idx < len(rows[r_idx]) else ""
                        ocr_row.append((orig or "").strip() or None)
                        continue
                    try:
                        cr = fitz.Rect(cell_rect) & page.rect
                        cb = (
                            int(max(0, cr.x0 * scale)),
                            int(max(0, cr.y0 * scale)),
                            int(min(full_image.width, cr.x1 * scale)),
                            int(min(full_image.height, cr.y1 * scale)),
                        )
                        if cb[2] <= cb[0] + 1 or cb[3] <= cb[1] + 1:
                            ocr_row.append("")
                            continue
                        cell_img = full_image.crop(cb)
                        cell_text = _ocr_cell_image(cell_img)
                        ocr_row.append(cell_text)
                    except Exception:
                        orig = rows[r_idx][c_idx] if c_idx < len(rows[r_idx]) else ""
                        ocr_row.append((orig or "").strip())
                # Pad row.
                while len(ocr_row) < col_count:
                    ocr_row.append("")
                ocr_rows.append(ocr_row)
        else:
            # No cell geometry: OCR the whole table crop and format as a single block.
            table_img = full_image.crop(bbox)
            table_text, tconf, twarns = _ocr_image(table_img)
            warnings.extend(twarns)
            if tconf is not None:
                table_confidences.append(tconf)
            if table_text:
                # Try to preserve as lines; if it looks tabular keep as preformatted table-like markdown.
                lines = [ln.strip() for ln in table_text.splitlines() if ln.strip()]
                if lines:
                    # Fallback: emit as a fenced block to avoid breaking structure.
                    parts.append((rect.y0, rect.x0, "```\n" + "\n".join(lines) + "\n```"))
            continue

        md = _markdown_table(ocr_rows)
        if md:
            parts.append((rect.y0, rect.x0, md))

    # OCR the full page for non-table text. We also use this as the base.
    full_text, full_conf, full_warnings = _ocr_image(full_image)
    warnings.extend(full_warnings)

    # Determine if we already produced table markdown parts.
    has_table_md = any("| ---" in p for _, _, p in parts)

    if table_regions and has_table_md:
        # Table structure was preserved via cell OCR. Keep full-page text only as a
        # fallback when it is meaningfully longer than the table content (mixed pages).
        table_text_len = sum(len(p) for _, _, p in parts)
        full_len = len(full_text.strip())
        if full_text.strip() and full_len > max(200, int(table_text_len * 1.5)):
            # Mixed page: keep full text too (recall > duplication for ag manuals).
            parts.insert(0, (0.0, 0.0, full_text.strip()))
    else:
        if full_text.strip():
            parts.append((0.0, 0.0, full_text.strip()))

    # Deduplicate identical blocks while preserving order.
    seen: set[str] = set()
    ordered: list[tuple[float, float, str]] = []
    for item in sorted(parts, key=lambda x: (round(x[0], 1), round(x[1], 1))):
        key = item[2].strip()
        if not key or key in seen:
            continue
        seen.add(key)
        ordered.append(item)

    text = "\n\n".join(p for _, _, p in ordered).strip()
    conf_values = [c for c in [full_conf, *table_confidences] if c is not None]
    avg_conf = sum(conf_values) / len(conf_values) if conf_values else None

    if avg_conf is not None and avg_conf < config.OCR_CONFIDENCE_WARNING_THRESHOLD:
        warnings.append(
            f"Low OCR confidence ({avg_conf:.1f}%); page flagged for human review."
        )
    if not text:
        warnings.append("OCR returned empty text; page may need manual review.")

    # De-dup warnings.
    deduped_warnings: list[str] = []
    for w in warnings:
        if w not in deduped_warnings:
            deduped_warnings.append(w)

    return PageExtraction(
        page_number=page_number,
        mode=ExtractionMode.SCANNED_IMAGE,
        text=text,
        confidence=avg_conf,
        warnings=deduped_warnings,
    )


def extract_page(
    doc: fitz.Document,
    *,
    page_index: int,
    classification: PageClassification,
    pdf_path: str,
) -> PageExtraction:
    """Route a page to digital extraction or OCR based on classification."""
    page = doc[page_index]
    if classification.mode is ExtractionMode.DIGITAL_TEXT:
        return extract_digital_page(page, pdf_path=pdf_path, page_index=page_index)
    return extract_scanned_page(page, page_index=page_index)


def extract_page_range(
    doc: fitz.Document,
    *,
    start_page: int,
    end_page: int,
    pdf_path: str,
    progress_callback: Any | None = None,
) -> list[PageExtraction]:
    """Extract a 1-indexed inclusive page range with per-page hybrid routing.

    Args:
        doc: Open PyMuPDF document.
        start_page: First page number (1-indexed, inclusive).
        end_page: Last page number (1-indexed, inclusive).
        pdf_path: Path used by the digital extraction backends.
        progress_callback: Optional callable(page_number, extraction) invoked after each page.
    """
    results: list[PageExtraction] = []
    for page_number in range(start_page, end_page + 1):
        page_index = page_number - 1
        classification = classify_page(doc[page_index], page_number)
        extraction = extract_page(
            doc,
            page_index=page_index,
            classification=classification,
            pdf_path=pdf_path,
        )
        results.append(extraction)
        if progress_callback is not None:
            progress_callback(page_number, extraction)
    return results
