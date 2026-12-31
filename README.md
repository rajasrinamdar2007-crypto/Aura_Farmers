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

### PMFBY Maharashtra 2026 snapshot
`backend/ingest/crawl_pmfby.py` reads the public Insurance Premium Calculator endpoints to save district/crop-wise notified premiums to `backend/output/pmfby_maharashtra_2026.json` (requires `cryptography>=42.0.0`, already in `backend/requirements.txt`):

```bash
python backend/ingest/crawl_pmfby.py --year 2026 --state MAHARASHTRA
```

`.github/workflows/pmfby-maharashtra-2026.yml` runs this twice weekly (Mon & Thu, 09:30 IST) and commits changes; it can also be triggered manually via `workflow_dispatch`.

To sync the PMFBY enrichment into Supabase:
1. Run `backend/supabase/migrations/002_crops_catalog_season.sql` in the Supabase SQL editor (adds `season text[]` and updates `upsert_crop_profile`).
2. Run `python backend/ingest/update_crops_catalog_pmfby.py` to refresh `crops_catalog.json` from the snapshot.
3. Run `python backend/ingest/sync_crops_catalog_supabase.py --dry-run`, then without `--dry-run` to patch only changed existing rows.

### Real-time Supabase updates (all fields, farmer + admin)

Every field of every app table is kept live for both farmer and admin users:

1. **One-time SQL setup** — run `backend/supabase/migrations/003_realtime_all_fields.sql` in the Supabase SQL Editor. It enables `REPLICA IDENTITY FULL`, adds all 12 tables to `supabase_realtime`, adds the `(farmer_id, scheme_id)` upsert index, keeps `updated_at` fresh, and creates `pg_notify('aura_db_changes', ...)` triggers with column names (never column values/PII).
2. **Initial full-field seed** — `npx tsx backend/scripts/sync-local-to-supabase.ts` non-destructively upserts all 8 app tables from `.data/aura-farmers-db.json` using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (no DB password needed). Subsequent API writes automatically mirror every field via `backend/server/supabaseMirror.ts`.
3. **Live event flow** — `backend/server/supabaseRealtime.ts` subscribes over WebSocket to `postgres_changes` on all tables and broadcasts column/ID metadata to `/api/events` (SSE). `frontend/lib/use-realtime.ts` invalidates all tRPC queries via `utils.invalidate()` so every field refreshes for both roles. Check status at `/api/realtime/status` or `/api/health`.
4. **Verify** — after running the migration, `npx tsx backend/scripts/verify-realtime.ts` patches one field and restores it, confirming WAL → Realtime → backend → client events.

### Weather from the farmer's Supabase district

Weather always resolves against `farmers.district` stored in Supabase, so it follows whichever farmer is active:

1. **Location** — `weather.location({ farmerId })` (`backend/server/farmerLocation.ts`) reads `id, full_name, district, state, crops` from the Supabase REST API using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, falling back to the local mirror and then to a default station. The response reports `source: "supabase" | "local" | "client" | "default"` plus `crops` (the farmer's sown crops, main crop first) and `weatherCrops` (the subset with advisory rules — onion, grape, rice, cotton), so the advisory screen only offers crop options the farmer actually grows and defaults to their main crop.
2. **Forecast** — `weather.current({ farmerId })` and `weather.advisory({ crop, stage, farmerId })` geocode that district (built-in coordinates for every Maharashtra district and division names such as `Vidarbha`, otherwise Open-Meteo geocoding) and then call Open-Meteo. A place name that cannot be resolved falls back to the default station and is flagged with `isDefaultLocation: true`.
3. **Resilience** — forecasts are cached for 20 minutes per coordinate pair and replayed with `isStale: true` when Open-Meteo is unreachable; Open-Meteo rate limits surface as a `SERVICE_UNAVAILABLE` error with a readable message.
4. **Verify** — `npx tsx backend/scripts/verify-weather-advisory.ts` walks every Supabase farmer row: district → coordinates inside Maharashtra → live current weather → 7-day advisory, plus the geocoding fallback. Unit coverage lives in `backend/tests/weather-advisory.test.ts` (18 tests).

---

## License

MIT
