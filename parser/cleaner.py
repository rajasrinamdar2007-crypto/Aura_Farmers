"""Text cleaning: normalization, Devanagari cleanup, boilerplate removal, hashing."""

from __future__ import annotations

from collections import Counter
import hashlib
import re
import unicodedata

# Devanagari block and combining marks used by Marathi/Hindi.
_DEVANAGARI_COMBINING_RE = re.compile(r"(?<=[\u0900-\u097F])\s+(?=[\u093E-\u094D\u0951-\u0957\u0962-\u0963])")
# Spaces before Devanagari punctuation (danda, double danda, etc.)
_DEVANAGARI_PUNCT_SPACE_RE = re.compile(r"\s+([।॥])")
# Multiple spaces/tabs.
_MULTI_SPACE_RE = re.compile(r"[ \t]{2,}")
# Excessive blank lines.
_MULTI_BLANK_RE = re.compile(r"\n{4,}")
# Zero-width chars to strip (keep ZWJ/ZWNJ as they can be meaningful in Indic text).
_ZERO_WIDTH_RE = re.compile(r"[\u200B\u200C\u200D\uFEFF]")
# Common OCR artifacts.
_OCR_ARTIFACT_RE = re.compile(r"[\x00-\x08\x0B\x0C\x0E-\x1F]")


def normalize_unicode(text: str) -> str:
    """Normalize Unicode to NFC and remove control/zero-width noise."""
    text = unicodedata.normalize("NFC", text or "")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = _OCR_ARTIFACT_RE.sub("", text)
    # Remove BOM/zero-width space but preserve ZWJ (\u200D) and ZWNJ (\u200C).
    text = text.replace("\u200B", "").replace("\ufeff", "")
    return text


def clean_devanagari_text(text: str) -> str:
    """Fix common Devanagari spacing/matra issues from OCR or PDF extraction."""
    text = normalize_unicode(text)
    # Remove spaces inserted between a Devanagari base and its combining matra/virama.
    # Apply a few passes because multiple matras/marks can occur.
    for _ in range(3):
        new_text = _DEVANAGARI_COMBINING_RE.sub("", text)
        if new_text == text:
            break
        text = new_text
    # Remove spaces before danda/purna viram.
    text = _DEVANAGARI_PUNCT_SPACE_RE.sub(r"\1", text)
    # Collapse horizontal whitespace.
    text = "\n".join(_MULTI_SPACE_RE.sub(" ", line).strip() for line in text.split("\n"))
    # Collapse excessive blank lines.
    text = _MULTI_BLANK_RE.sub("\n\n\n", text)
    return text.strip()


def _normalize_line_for_boilerplate(line: str) -> str:
    """Normalize a line for repeated-header/footer comparison."""
    s = clean_devanagari_text(line).strip().lower()
    s = re.sub(r"\s+", " ", s)
    # Ignore pure page numbers / decorative lines.
    s = re.sub(r"^[\-\|\s\d\.\)\(]+$", "", s)
    return s.strip()


def remove_boilerplate(
    pages: list[str],
    *,
    min_page_fraction: float = 0.35,
    min_pages: int = 3,
    max_line_length: int = 120,
) -> list[str]:
    """Remove repeated header/footer lines that appear across many pages.

    A line is considered boilerplate when it appears on at least `min_page_fraction`
    of pages (and at least `min_pages` pages) and is short enough to be a header/footer.
    """
    if len(pages) < min_pages:
        return [clean_devanagari_text(p) for p in pages]

    # Count how many pages contain each normalized line.
    line_page_counts: Counter[str] = Counter()
    for page_text in pages:
        seen: set[str] = set()
        for line in (page_text or "").splitlines():
            norm = _normalize_line_for_boilerplate(line)
            if not norm or len(norm) > max_line_length:
                continue
            seen.add(norm)
        line_page_counts.update(seen)

    threshold = max(min_pages, int(len(pages) * min_page_fraction))
    boilerplate = {line for line, count in line_page_counts.items() if count >= threshold}

    cleaned_pages: list[str] = []
    for page_text in pages:
        kept: list[str] = []
        for line in (page_text or "").splitlines():
            norm = _normalize_line_for_boilerplate(line)
            if norm and norm in boilerplate:
                continue
            kept.append(line)
        cleaned_pages.append(clean_devanagari_text("\n".join(kept)))
    return cleaned_pages


def sha256_text(text: str) -> str:
    """Return SHA-256 hex digest of UTF-8 normalized text."""
    normalized = unicodedata.normalize("NFC", text or "")
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()
