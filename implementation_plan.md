# Aura Farmers — Frontend & Backend Integration Plan

This document outlines the step-by-step plan to connect the **Expo / React Native frontend** (`frontend/`) with the **Node/tRPC backend** (`backend/server/`) and **Supabase knowledge base** (`crops_catalog`, `diseases_pests_catalog`, `kb_chunks`).

---

## Current State

- **Knowledge Base (Supabase + `backend/output/`)**:
  - `crops_catalog`: **49 crops**, **260** clean, categorized `tips_advice` entries (`seed_treatment`, `nutrient_management`, `pest_management`, `disease_management`, `variety_and_sowing`, `irrigation_management`, `kharif_advisory_<region>`, etc.) + `source_refs`.
  - `diseases_pests_catalog`: **49** entries (**26** pests, **23** diseases) with `affected_crops`, `chemical_controls`, `biological_and_mechanical_controls`, and `cultural_preventive_measures`.
  - `kb_chunks`: Chunked bilingual text with `tsvector` FTS and `vector(768)` HNSW index, queried via `hybrid_search_kb_chunks`.
- **Backend (`backend/server/`)**:
  - Express + tRPC server (`routers.ts`) with `auth`, `system`, and `voice.analyze` (`_core/voiceAnalysis.ts`, `_core/gemini.ts`, `_core/sarvam.ts`).
- **Frontend (`frontend/`)**:
  - Expo Router tabs (`app/(tabs)/_layout.tsx`): `index`, `schemes`, `autofill`, `vault`, `profile`.
  - tRPC + React Query client (`lib/trpc.ts`), language context (`lib/app-context.tsx`), voice hook (`lib/useVoiceQuery.ts`), and `AsyncStorage`.

---

## Phase 1: Fix Workspace Paths (`package.json`, `tsconfig.json`, Babel/Metro)

After splitting into `frontend/` and `backend/`, update root configuration so scripts and imports resolve cleanly:

1. **Root `package.json` scripts**:
   - `dev:server`: `cross-env PORT=3000 NODE_ENV=development tsx watch backend/server/_core/index.ts`
   - `dev:metro`: `cross-env EXPO_USE_METRO_WORKSPACE_ROOT=1 EXPO_PORT=8081 npx expo start --web --port 8081` (pointing Expo root/entry to `frontend/`)
   - `build`: `esbuild backend/server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist`
   - `db:push`: `drizzle-kit generate --config=backend/drizzle.config.ts && drizzle-kit migrate --config=backend/drizzle.config.ts`
   - `android` / `ios`: run against `frontend/`.
2. **Path aliases (`tsconfig.json` & `frontend/babel.config.js`)**:
   - Map `@/*` → `./frontend/*`
   - Map `@shared/*` → `./backend/shared/*`

---

## Phase 2: Backend Knowledge-Base & RAG tRPC Router (`backend/server/`)

Create `backend/server/kb.ts` (using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env` — never exposed to the client) and register it as `kb` in `backend/server/routers.ts`:

### 1. `kb.listCrops` (Query)
- **Input**: `{ search?: string; region?: string }`
- **Behavior**: Queries `crops_catalog` from Supabase, optionally filtering by `region` or `crop_name_en` / `crop_name_mr`.
- **Output**: Array of `{ crop_id, crop_name_en, crop_name_mr, regions, varieties, tipCount }`.

### 2. `kb.getCrop` (Query)
- **Input**: `{ cropId: string; category?: string }`
- **Behavior**: Fetches the full row from `crops_catalog` by `crop_id`, optionally filtering `tips_advice` by `category`.
- **Output**: Full crop profile (`tips_advice`, `varieties`, `associated_pests`, `associated_diseases`, `source_refs`).

### 3. `kb.listIssues` & `kb.getIssue` (Query)
- **Input**: `{ type?: "pest" | "disease"; cropId?: string; search?: string }` / `{ issueId: string }`
- **Behavior**: Queries `diseases_pests_catalog` from Supabase.

### 4. `kb.askAdvisor` (Mutation — RAG + LLM)
- **Input**: `{ query: string; cropId?: string; region?: string; language: "en" | "mr" | "hi" }`
- **Behavior**:
  1. Generate a 768-dim query embedding (Gemini embedding model) and call Supabase RPC `hybrid_search_kb_chunks(query_text, query_embedding, match_threshold, match_count)`.
  2. If `cropId` is provided (or detected in `query`), fetch the matching `crops_catalog` row and relevant `diseases_pests_catalog` rows.
  3. Call Gemini (`backend/server/_core/gemini.ts`) with a strict grounding system prompt:
     - Answer in the farmer's selected `language` (`en`, `mr`, or `hi`).
     - Use only the retrieved Supabase context; do not invent chemical doses.
     - Return structured JSON: `{ answerMarkdown, citations: [{ source_title, pages }], safetyNote }`.

---

## Phase 3: Frontend Screens, Hooks & Offline Cache (`frontend/`)

### 1. Crops & Pests Explorer
- Add a **Crops & Pests** screen (or integrate into `frontend/app/(tabs)/index.tsx` / `schemes.tsx` or a new tab in `app/(tabs)/_layout.tsx`):
  - Search bar + toggle between **Crops (49)** and **Pests & Diseases (49)**.
  - Region filter chips (`Vidarbha`, `Marathwada`, `Western Maharashtra`, `Konkan`, `Khandesh`).

### 2. Crop Detail Screen (`frontend/app/crop/[id].tsx`)
- Displays crop header (`crop_name_en`, `crop_name_mr`, `regions`, `varieties`).
- Category filter pills (`seed_treatment`, `nutrient_management`, `pest_management`, `disease_management`, `variety_and_sowing`, `irrigation_management`, `kharif_advisory_*`).
- Renders each `tips_advice` item as a clean card + `source_refs` footer.

### 3. Pest / Disease Detail Screen (`frontend/app/issue/[id].tsx`)
- Displays `name_en`, `type` (`pest` / `disease`), `affected_crops`, `biological_and_mechanical_controls`, `cultural_preventive_measures`, and `chemical_controls`.
- **Important**: For `chemical_controls` entries that only have `formulation_or_notes` (empty `dose`), show a prompt/button **"Ask AI Advisor for exact spray dose"** that calls `kb.askAdvisor` to retrieve the exact dosage from `kb_chunks`.

### 4. AI Advisor & Voice Integration
- Wire `frontend/lib/useVoiceQuery.ts` and `frontend/components/voice-result-card.tsx` to `trpc.kb.askAdvisor`:
  - Support both **voice input** (via `voice.analyze` → transcript → `kb.askAdvisor`) and **text input**.
  - Render `answerMarkdown`, clickable `citations` (`source_title` + `pages`), and a **chemical-safety disclaimer**.
  - Add optional Text-to-Speech (TTS) playback for Marathi/Hindi/English responses.

### 5. Offline-First Caching (`AsyncStorage`)
- Cache `kb.listCrops` and `kb.listIssues` (and visited `kb.getCrop` profiles) in `AsyncStorage` with a version/timestamp key.
- In zero-network field conditions, serve cached crop/pest data seamlessly and display a clear offline banner for `kb.askAdvisor`.

---

## Phase 4: Verification

1. **Typecheck & Tests**:
   - Run `pnpm check` (`tsc --noEmit`) to verify all `@/*` and `@shared/*` imports after the folder move.
   - Run `pnpm test` (`vitest run`) for server tests and `.venv\Scripts\python.exe -m pytest -q` for Python tests.
2. **End-to-End Smoke Test**:
   - Start both servers with `pnpm dev`.
   - Verify `kb.listCrops` returns 49 crops, `kb.getCrop("pomegranate")` returns 26 tips, and `kb.askAdvisor` returns grounded Marathi/English answers with `source_refs` citations.
