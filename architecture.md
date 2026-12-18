# Farmer Assistant — Architecture & Design

## Design options considered

1. **Monsoon Field Notes** — hand-drawn crop contours, terracotta accents, and field-card surfaces that feel like a trusted notebook. Probability 0.06.
2. **Harvest Signal** — a bright, modern agri-service interface with deep green navigation, saffron utility highlights, pill-shaped status markers, and gently animated crop motifs. Probability 0.07. **Chosen.**
3. **Village Utility Grid** — compact, high-contrast utility panels with cobalt, lime, and institutional white. Probability 0.04.

## Design movement

Harvest Signal blends contemporary civic-service UI with the optimism of a fresh crop cycle. It avoids the sterile look of a government dashboard while keeping hierarchy, labels, and action states exceptionally clear.

## Core principles

- **Trust before delight:** every recommendation has a source or a clearly labelled next step.
- **One-handed clarity:** primary actions sit low, large, and close to the farmer's thumb.
- **Progress over paperwork:** show readiness, missing items, and the next small action instead of a dense form.
- **Crop energy:** use field-line curves, seedling motifs, grain dots, and sunrise gradients as a recognizable visual language.

## Color philosophy

Deep leaf green is the signature brand color: grounded, legible, and associated with healthy crops. Warm turmeric yellow is reserved for action and attention; terracotta marks offline/helpful pathways; pale rice-paper surfaces keep long reading flows calm. The palette is warm enough to feel human but restrained enough for civic information.

## Layout paradigm

The app is organized as a vertical field walk: a compact greeting and status strip at the top, a large featured crop/advisory card, then short rows of next actions. Scheme details open as a bottom sheet so the farmer never feels lost in nested navigation. Cards use slightly offset crop-line rules rather than a rigid dashboard grid.

## Signature elements

- A leaf-and-sunrise hero mark built from layered rounded shapes and a small seedling line motif.
- A curved crop baseline used as a divider and progress track.
- Readiness chips that turn document work into a visible harvest of completed steps.

## Interaction philosophy

The interface acknowledges every meaningful tap with subtle scale/opacity feedback, haptic support where available, and language that points to the next action. Tutorial cards spotlight one surface at a time and never interrupt with unexplained jargon.

## Animation

Use short ease-out entrances for cards (120–220 ms), a slow breathing pulse on the hero sun, and a gentle progress fill when a document is marked available. Avoid looping motion in dense content and keep everything comfortable for lower-end devices.

## Typography system

Use the system sans stack from Expo for reliable Devanagari/Latin fallback. Headlines are bold and compact; body copy is 14–16 px with generous line height; labels are 11–12 px in uppercase or semibold. Numbers for money and progress use a heavier weight and strong contrast.

## Brand essence

Farmer Assistant is the farmer's calm, multilingual companion for verified schemes and paperwork. Personality: grounded, encouraging, dependable.

## Brand voice

Headlines sound practical and warm: “Your next good step” and “Documents ready, confidence higher.” Buttons say what will happen: “See my schemes”, “Open official portal”, and “Guide me through the form.”

## Wordmark & logo

The mark is a rounded sun rising behind three field arcs, with a single leaf cutout at the center. The wordmark should be set beside it in a friendly bold sans, never inside a generic rounded rectangle.

## Signature brand color

**Leaf Green `#1E6B4A`** — an ownable, high-contrast green that carries the whole app identity.

## Technical architecture

The project uses the fixed Expo Router / React Native / TypeScript / NativeWind starter. Route-level tabs live in `app/(tabs)`, shared UI primitives live in `components`, and scheme/profile fixture data lives in `constants/app-data.ts` so it can later be replaced by a curated API without changing screen composition. `expo-linking` owns official portal launches. The future service seams are the curated knowledge base/retrieval validator, farmer profile flags, storage/document metadata, and speech/OCR adapters described in the supplied architecture PDFs.

The first milestone is intentionally local and honest: it demonstrates the end-to-end UI states with sample data and no identity numbers. Production work will add authenticated profile persistence, server-side eligibility checks, document storage, OCR, Bhashini language services, and a secure in-app portal bridge.
