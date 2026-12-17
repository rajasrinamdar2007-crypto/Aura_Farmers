"""Configuration constants for the PDF parser pipeline."""

from __future__ import annotations

from pathlib import Path

# Default directories (relative to the current working directory / repo root).
INPUT_DIR: Path = Path("data")
OUTPUT_DIR: Path = Path("output")

# OCR / rendering settings.
OCR_DPI: int = 300
OCR_LANGUAGES: str = "mar+hin+eng"  # Tesseract traineddata language codes.
SUPPORTED_LANGUAGES: tuple[str, ...] = ("mar", "hin", "eng")

# Detection thresholds.
# Minimum number of meaningful Unicode characters before a page is considered digital.
MIN_DIGITAL_CHAR_COUNT: int = 40
# If the ratio of Unicode replacement chars / suspicious control chars is above this,
# treat the page as garbled legacy-font text requiring OCR.
GARBLED_CHAR_RATIO_THRESHOLD: float = 0.01
# If Devanagari chars are present at or above this ratio of stripped chars, the text is
# considered valid Unicode Indic text (not garbled).
DEVANAGARI_VALID_RATIO: float = 0.05
# Minimum ratio of "clean alphabetic tokens" for ASCII-heavy pages to be treated as
# valid digital English text (as opposed to garbled legacy-font ASCII).
CLEAN_ASCII_TOKEN_RATIO: float = 0.55
# If punctuation/symbol noise exceeds this ratio of stripped text, treat as garbled.
# Legacy Marathi fonts decoded as ASCII produce very high punctuation ratios (~20%+).
MAX_PUNCTUATION_RATIO: float = 0.12

# OCR quality / review.
OCR_CONFIDENCE_WARNING_THRESHOLD: float = 70.0

# Chunking.
MAX_CHUNK_CHARS: int = 6000
CHUNK_OVERLAP_CHARS: int = 0  # Structural chunking; no character overlap by default.

# Batch-wise extraction (defaults for the 526-page Krishidarshani manual).
# Start at page 1 by default; pass --start-page to skip front matter when needed.
START_PAGE: int = 1  # 1-indexed, inclusive.
END_PAGE: int | None = None  # None means "last page of the PDF".
BATCH_SIZE: int = 50
BATCHES_SUBDIR: Path = Path("batches")

# File patterns.
PDF_GLOB: str = "*.pdf"

# Translation settings.
TRANSLATE_TO_EN: bool = False  # Requires GEMINI_API_KEY; opt in via --translate-to-en
TRANSLATION_BACKEND: str = "gemini"  # gemini (default) or offline
API_DELAY: float = 4.0  # Seconds between Gemini API calls (rate-limit safety)
