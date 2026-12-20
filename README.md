# FarmSahayak (Aura Farmers)

**FarmSahayak** is a multilingual agricultural assistant and government-scheme portal for Indian farmers (English, Marathi, Hindi). It combines an **Expo / React Native** mobile & web app (`frontend/`), a **Node.js + tRPC** API server (`backend/server/`), a **Python hybrid OCR & KB ingestion pipeline** (`backend/parser/`, `backend/ingest/`), and **Supabase** (`pgvector` + Postgres Full-Text Search).

---

## Project Structure

```text
Aura_Farmers/
├── frontend/                   # Expo / React Native app (FarmSahayak)
│   ├── app/                    # Expo Router screens (login, (tabs)/, crop/[id], issue/[id], insurance-claim, weather-advisory, scheme/[id], portal/[id])
│   ├── components/             # Reusable farmer UI components
│   ├── constants/              # App data, localization (en/mr/hi), theme
│   ├── hooks/                  # Auth, color scheme, theme hooks
│   └── lib/                    # tRPC client, AppProvider, voice query, offline caching
├── backend/
│   ├── parser/                 # Multilingual PDF parser (PyMuPDF + Tesseract mar+hin+eng + Gemini translation)
│   ├── ingest/                 # KB builders (build_kb.py, ingest_combined.py, ingest_icar_kharif.py, sentence_inference.py)
│   ├── data/ & input/          # Source agricultural PDFs
│   ├── output/                 # Generated Markdowns, kb_ready.jsonl, crops_catalog.json (49 crops), diseases_pests_catalog.json (49 issues)
│   ├── server/                 # Express + tRPC server (auth, voice, schemes, weather, kb)
│   ├── shared/                 # Shared TypeScript schemas & types
│   ├── drizzle/                # Drizzle ORM schema & migrations
│   ├── supabase/               # schema.sql (pgvector + FTS + hybrid_search_kb_chunks)
│   └── tests/                  # Vitest & pytest suites
├── package.json                # Node/Expo scripts (dev, test, check, build)
└── tsconfig.json               # TypeScript path aliases (@/* -> frontend/*, @shared/* -> backend/shared/*)
```

---

## Setup

### 1. Environment Variables
Create `.env` at the repository root (see `.env.example`):
- `GEMINI_API_KEY` — Google Gemini API key (translation & AI Advisor)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — Supabase project credentials
- `DATABASE_URL` — Postgres connection string (if using Drizzle/Postgres)

### 2. Frontend & Node Backend
```bash
npm install --legacy-peer-deps
npm run dev          # Starts tRPC server (port 3000) + Expo web/Metro (port 8081)
```

### 3. Python OCR & Knowledge-Base Pipeline
```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r backend/requirements.txt
```

Run from `backend/`:
```bash
# Parse a PDF
python -m parser.cli --input data/<file>.pdf --output output --start-page 1 --batch-size 50

# Format structured tips_advice into natural sentences
python -m ingest.sentence_inference
```

---

## Tests

```bash
# Node / tRPC / Vitest suite
npm test

# Python parser & ingest suite (run from backend/)
..\.venv\Scripts\python.exe -m pytest -q
```

---

## License

MIT
