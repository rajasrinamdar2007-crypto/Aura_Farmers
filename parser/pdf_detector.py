"""Page-level detection: decide whether a PDF page needs OCR or digital extraction."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
import re

import fitz  # PyMuPDF

from parser import config


class ExtractionMode(str, Enum):
    """How a page should be extracted."""

    DIGITAL_TEXT = "DIGITAL"
    SCANNED_IMAGE = "OCR"


@dataclass(slots=True)
class PageClassification:
    """Classification result for a single PDF page."""

    page_number: int  # 1-based
    mode: ExtractionMode
    reason: str
    char_count: int
    devanagari_ratio: float
    garbled_ratio: float
    image_count: int

    @property
    def needs_ocr(self) -> bool:
        return self.mode is ExtractionMode.SCANNED_IMAGE


_WORD_RE = re.compile(r"[A-Za-z]{2,}")
_VOWEL_RE = re.compile(r"[AEIOUaeiou]")
_PUNCTUATION_CHARS = set(".,:;$<>?`~^|\\/()\"'[]{}!@#%&*_+-=")


def _is_devanagari(ch: str) -> bool:
    return "\u0900" <= ch <= "\u097F"


def _is_suspicious_garbled_char(ch: str) -> bool:
    """Characters that commonly appear when legacy Indic fonts are decoded as ASCII."""
    code = ord(ch)
    if ch == "\ufffd":
        return True
    # Control chars (except common whitespace which is stripped before counting).
    if code < 32 or code == 0x7F:
        return True
    # Latin Extended / IPA / spacing modifiers / combining marks often appear in garbled
    # Kruti Dev / Shree-Lipi output (e.g. 'ˑ', '�', modifier letters).
    if 0x0250 <= code <= 0x02FF:
        return True
    if 0x1D00 <= code <= 0x1D7F:
        return True
    if 0x02B0 <= code <= 0x036F:
        return True
    # Private use area.
    if 0xE000 <= code <= 0xF8FF:
        return True
    # Misc symbols that are rare in normal Marathi/English text but common in garbled maps.
    if ch in {"�"}:
        return True
    return False


def _clean_ascii_token_ratio(text: str) -> float:
    """Ratio of alphabetic tokens that look like plausible English words."""
    tokens = _WORD_RE.findall(text)
    if not tokens:
        return 0.0
    plausible = sum(1 for t in tokens if _VOWEL_RE.search(t))
    return plausible / len(tokens)


def _alpha_token_count(text: str) -> int:
    return len(_WORD_RE.findall(text))


def classify_page(page: fitz.Page, page_number: int) -> PageClassification:
    """Classify a page as digital Unicode text or scanned/garbled requiring OCR.

    The detector is intentionally conservative: if text looks like broken legacy-font
    encoding (common with Kruti Dev / Shree-Lipi Marathi PDFs), it routes to OCR.
    """
    raw_text = page.get_text("text") or ""
    stripped = "".join(ch for ch in raw_text if not ch.isspace())
    total = len(stripped)
    image_count = len(page.get_images(full=True))

    if total == 0:
        reason = "no extractable text; page is image-only or blank"
        return PageClassification(
            page_number=page_number,
            mode=ExtractionMode.SCANNED_IMAGE if image_count > 0 else ExtractionMode.SCANNED_IMAGE,
            reason=reason,
            char_count=0,
            devanagari_ratio=0.0,
            garbled_ratio=0.0,
            image_count=image_count,
        )

    devanagari = sum(1 for ch in stripped if _is_devanagari(ch))
    suspicious = sum(1 for ch in stripped if _is_suspicious_garbled_char(ch))
    ascii_letters = sum(1 for ch in stripped if ("A" <= ch <= "Z") or ("a" <= ch <= "z"))
    devanagari_ratio = devanagari / total
    garbled_ratio = suspicious / total
    ascii_ratio = ascii_letters / total
    punctuation_ratio = sum(1 for ch in stripped if ch in _PUNCTUATION_CHARS) / total
    token_ratio = _clean_ascii_token_ratio(raw_text)
    token_count = _alpha_token_count(raw_text)

    # Very little text: likely scanned/image page with stray artifacts.
    if total < config.MIN_DIGITAL_CHAR_COUNT:
        return PageClassification(
            page_number=page_number,
            mode=ExtractionMode.SCANNED_IMAGE,
            reason=f"too little extractable text ({total} chars)",
            char_count=total,
            devanagari_ratio=devanagari_ratio,
            garbled_ratio=garbled_ratio,
            image_count=image_count,
        )

    # Explicit garbled markers (replacement chars, control chars, IPA/modifier noise).
    if garbled_ratio >= config.GARBLED_CHAR_RATIO_THRESHOLD:
        return PageClassification(
            page_number=page_number,
            mode=ExtractionMode.SCANNED_IMAGE,
            reason=(
                f"garbled/non-Unicode text detected (garbled_ratio={garbled_ratio:.2%}, "
                f"devanagari_ratio={devanagari_ratio:.2%})"
            ),
            char_count=total,
            devanagari_ratio=devanagari_ratio,
            garbled_ratio=garbled_ratio,
            image_count=image_count,
        )

    # Real Unicode Devanagari (or mixed Indic) text: digital.
    if devanagari_ratio >= config.DEVANAGARI_VALID_RATIO:
        return PageClassification(
            page_number=page_number,
            mode=ExtractionMode.DIGITAL_TEXT,
            reason=f"valid Unicode Indic text (devanagari_ratio={devanagari_ratio:.2%})",
            char_count=total,
            devanagari_ratio=devanagari_ratio,
            garbled_ratio=garbled_ratio,
            image_count=image_count,
        )

    # Very high punctuation/symbol noise with no real Devanagari is a strong signal of
    # legacy non-Unicode font text (common in Kruti Dev / Shree-Lipi Marathi PDFs).
    if punctuation_ratio > config.MAX_PUNCTUATION_RATIO and devanagari_ratio < config.DEVANAGARI_VALID_RATIO:
        # Clean digital tables have lots of '|' and ':' but their words are plausible.
        # Garbled legacy-font pages have high punctuation AND implausible ASCII words.
        if token_count < 5 or token_ratio < 0.70:
            return PageClassification(
                page_number=page_number,
                mode=ExtractionMode.SCANNED_IMAGE,
                reason=(
                    "high punctuation/symbol noise; likely legacy non-Unicode font encoding "
                    f"(punctuation_ratio={punctuation_ratio:.2%}, token_ratio={token_ratio:.2%})"
                ),
                char_count=total,
                devanagari_ratio=devanagari_ratio,
                garbled_ratio=garbled_ratio,
                image_count=image_count,
            )

    # ASCII-heavy page: decide between clean English and legacy-font garbled Marathi.
    if ascii_ratio >= 0.45:
        # Clean English digital text tends to have many plausible words.
        if token_count >= 5 and token_ratio >= config.CLEAN_ASCII_TOKEN_RATIO:
            return PageClassification(
                page_number=page_number,
                mode=ExtractionMode.DIGITAL_TEXT,
                reason=(
                    f"clean digital ASCII/English text (token_ratio={token_ratio:.2%}, "
                    f"tokens={token_count})"
                ),
                char_count=total,
                devanagari_ratio=devanagari_ratio,
                garbled_ratio=garbled_ratio,
                image_count=image_count,
            )
        # Lots of ASCII letters but they don't form plausible English words: likely
        # legacy font encoding where Devanagari glyphs were mapped to ASCII codepoints.
        return PageClassification(
            page_number=page_number,
            mode=ExtractionMode.SCANNED_IMAGE,
            reason=(
                "ASCII-heavy but non-word text; likely legacy non-Unicode font encoding "
                f"(token_ratio={token_ratio:.2%}, ascii_ratio={ascii_ratio:.2%})"
            ),
            char_count=total,
            devanagari_ratio=devanagari_ratio,
            garbled_ratio=garbled_ratio,
            image_count=image_count,
        )

    # Fallback: if there is a reasonable amount of text and no garbled markers, treat as digital.
    # This covers digits/symbol-heavy pages (tables with numbers, etc.).
    if total >= config.MIN_DIGITAL_CHAR_COUNT:
        return PageClassification(
            page_number=page_number,
            mode=ExtractionMode.DIGITAL_TEXT,
            reason=f"digital text without garbled markers (char_count={total})",
            char_count=total,
            devanagari_ratio=devanagari_ratio,
            garbled_ratio=garbled_ratio,
            image_count=image_count,
        )

    return PageClassification(
        page_number=page_number,
        mode=ExtractionMode.SCANNED_IMAGE,
        reason="unrecognized text pattern; defaulting to OCR",
        char_count=total,
        devanagari_ratio=devanagari_ratio,
        garbled_ratio=garbled_ratio,
        image_count=image_count,
    )
