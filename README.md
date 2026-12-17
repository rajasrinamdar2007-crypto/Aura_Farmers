# Multilingual OCR & Layout-Aware PDF Parser

A free/open-source Python CLI and module that ingests Indian agricultural manuals and
government scheme circulars (Marathi, Hindi, English) and emits:

1. `<filename>.md` — cleaned Markdown with `[Page X]` markers.
2. `<filename>_chunks.jsonl` — structure-aware chunks with provenance metadata for
   Qdrant / hybrid vector ingestion.

It uses **page-level hybrid routing**:

- Clean Unicode digital pages are extracted with PyMuPDF (with table reconstruction) or
  optional Docling.
- Scanned pages, empty pages, and **garbled non-Unicode legacy-font pages** (Kruti Dev /
  Shree-Lipi style ASCII noise) are rendered at 300 DPI and OCR'd with Tesseract
  (`mar+hin+eng`), preserving table structure.

## 1. Setup

### System Tesseract + language packs

**Ubuntu / Debian:**

```bash
sudo apt-get update
sudo apt-get install -y tesseract-ocr tesseract-ocr-mar tesseract-ocr-hin
```

**macOS (Homebrew):**

```bash
brew install tesseract tesseract-lang
```

**Windows (UB Mannheim installer):**

1. Download and run: https://github.com/UB-Mannheim/tesseract/wiki
2. Install with the `Marathi`, `Hindi`, and `English` language data.
3. Add `C:\Program Files\Tesseract-OCR` to your `PATH`.
4. If the Marathi/Hindi packs live outside the default `tessdata`, set
   `TESSDATA_PREFIX` to the folder containing `mar.traineddata`, `hin.traineddata`, and
   `eng.traineddata`. You can also set `TESSERACT_CMD` to the full path of
   `tesseract.exe` if it is not on `PATH`.

Verify:

```bash
tesseract --list-langs
# should include: eng, hin, mar
```

### Python dependencies

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/macOS
source .venv/bin/activate

pip install -r requirements.txt
```

Put your PDFs directly inside `data/` (subdirectories are supported and preserved in
`output/`). No files in `data/` are modified.

### Gemini API key (for translation)

Translation uses the [Google Gemini API](https://aistudio.google.com/app/apikey)
via the `google-genai` SDK. Create a `.env` file (or `secret.env`) at the repo root:

```ini
# Get your API key from: https://aistudio.google.com/app/apikey
GEMINI_API_KEY=your-gemini-api-key-here

# Override the default model (default: gemini-2.5-flash)
# Example: GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_MODEL=gemini-2.5-flash
```

The default model is `gemini-2.5-flash`; set `GEMINI_MODEL=gemini-3.5-flash-lite`
to swap to a cheaper/lighter model. Never commit `.env` or `secret.env` (both are
in `.gitignore`).

## 2. CLI usage

Run from the repository root:

```bash
# Default: scan data/ recursively, write to output/
python -m parser.cli

# Smoke-test a large manual (e.g., MPKV Krishidarshani) on 5 pages
python -m parser.cli --max-pages 5

# First 50-page batch from page 9 (front matter 1-8 skipped)
python -m parser.cli --start-page 9 --end-page 58 --batch-size 50

# Resume interrupted batches, then merge all completed batches
python -m parser.cli --start-page 9 --resume
python -m parser.cli --merge-batches

# With provenance metadata for a scheme circular
python -m parser.cli \
  --source-url https://example.gov.in/circulars/scheme.pdf \
  --region Maharashtra \
  --doc-type scheme \
  --published-date 2026-07-25

# Explicit input/output
python -m parser.cli --input data/manuals --output output/manuals --max-pages 10

# Translate Marathi/Hindi to English via Gemini (bilingual output)
python -m parser.cli --start-page 9 --end-page 58 --batch-size 50 --translate-to-en

# Use a cheaper Gemini model via env var
GEMINI_MODEL=gemini-3.5-flash-lite python -m parser.cli --start-page 9 --end-page 58 --translate-to-en

# Regenerate text_en from stored text_original without re-running OCR
python -m parser.cli --retranslate-only --start-page 9 --end-page 58

# Resume interrupted batches, then merge all completed batches
python -m parser.cli --start-page 9 --resume
python -m parser.cli --merge-batches
```

Options:

| Flag | Default | Description |
| --- | --- | --- |
| `--input` | `data` | PDF file or directory (recursive `*.pdf` scan) |
| `--output` | `output` | Output directory |
| `--source-url` | — | Provenance URL |
| `--region` | — | Region / state |
| `--doc-type` | — | `scheme`, `crop_manual`, or `agromet_bulletin` |
| `--published-date` | — | Published date string |
| `--start-page` | `9` | First 1-indexed inclusive page (skips front matter 1–8) |
| `--end-page` | last page | Last 1-indexed inclusive page |
| `--batch-size` | `50` | Pages per batch (`p009_058`, `p059_108`, …) |
| `--resume` | off | Skip batches already present in the checkpoint |
| `--translate-to-en` | off | Translate Marathi/Hindi to English via Gemini while keeping original text (`--no-translate-to-en` disables) |
| `--translation-backend` | `gemini` | `gemini` (default, requires GEMINI_API_KEY) or `offline` (passthrough, no translation) |
| `--api-delay` | `4.0` | Seconds between Gemini API calls for rate-limit safety |
| `--retranslate-only` | off | Regenerate `text_en` from stored `text_original` in batch JSONL via Gemini; no OCR or PDF re-read |
| `--merge-batches` | off | Combine completed batches into `*_full.md` and `*_full_chunks.jsonl` |
| `--max-pages` | all | Limit pages per PDF (smoke tests) |
| `--verbose` | off | Debug logging |

Per-page extraction mode (`DIGITAL` / `OCR`) and average OCR confidence are logged. Pages
with OCR confidence below 70% are flagged in the JSONL `metadata.warnings` field.

Batch artifacts are written to `output/batches/`:

- `<filename>_p009_058.md` — cleaned Markdown; when `--translate-to-en` is set, includes an
  "English translation" section followed by the "Original text (Marathi/Hindi)" section.
- `<filename>_p009_058_chunks.jsonl` — structure-aware chunks with `text` (English translation
  when translation is enabled), `text_original` (original Marathi/Hindi), `text_en` (English),
  provenance metadata, and `batch_id`.
- `<filename>_checkpoint.json` — completed batch IDs and per-batch confidence summaries.

Per-page extraction mode (`DIGITAL` / `OCR`) and average OCR confidence are logged. Pages
with OCR confidence below 70% are flagged in the JSONL `metadata.warnings` field.

## Translation notes

The Gemini backend uses a strict system instruction to preserve Markdown table pipes,
`[Page X]` markers, numbers, units (`q/ha`, `kg/ha`, `ml/L`, `ppm`, `%`), dates, variety
names, and scientific/chemical names. Calls are batched (5–8 blocks or ~3,000–4,000
characters per request) with a configurable `--api-delay` (default 4s) and exponential
backoff on HTTP 429 / rate-limit errors to respect free-tier RPM/TPM limits.

## 3. Module usage

```python
from pathlib import Path
from parser.cli import parse_pdf

summary = parse_pdf(
    Path("data/manual.pdf"),
    output_dir=Path("output"),
    input_root=Path("data"),
    doc_type="crop_manual",
    region="Maharashtra",
    max_pages=5,
)
print(summary["jsonl_path"], summary["average_ocr_confidence"])
```

## 4. Tests

```bash
# Windows (venv created in setup)
.\.venv\Scripts\python.exe -m pytest -q
# Linux/macOS
pytest -q
```

## 5. Output schema (JSONL)

Each line:

```json
{
  "chunk_id": "doc-0001-<hash>",
  "text": "## Fertilizer dose ...\n| Crop | NPK | Dose |\n| --- | --- | --- |\n...",
  "text_original": "[Page 3]\n...original Marathi/Hindi...\n\n[Page 4]\n...",
  "text_en": "## Fertilizer dose ...\n| Crop | NPK | Dose |\n| --- | --- | --- |\n...",
  "page_numbers": [3, 4],
  "section_heading": "Fertilizer dose",
  "batch_id": "p009_058",
  "metadata": {
    "source_title": "manual",
    "source_url": null,
    "region": "Maharashtra",
    "doc_type": "crop_manual",
    "published_date": "2026-07-25",
    "last_verified_date": "YYYY-MM-DD",
    "sha256_hash": "<sha256>",
    "translation_engine": "gemini",
    "original_text": "[Page 3]\n...original Marathi/Hindi...",
    "warnings": ["Low OCR confidence (62.3%)"]
  },
  "warnings": ["Low OCR confidence (62.3%)"]
}
```

Quick smoke check:

```bash
python -c "from parser.translator import Translator; print(Translator(enabled=True, backend='gemini').translate_markdown('संकरित बाजरी ११५ ते १२० दिवसांत तयार होते').text)"
# Hybrid millet is produced in 115 to 120 days.
```

Markdown tables are atomic blocks: the chunker never splits inside `| ... |` tables and
keeps the preceding heading with the table.

## License

MIT — free and open source.
