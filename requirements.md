# Farmer Assistant — Product Requirements

## Product goal

Create a warm, low-friction mobile companion for Indian farmers that helps them understand verified agricultural advisories, discover schemes they may be eligible for, prepare required documents, and move into official application portals with less repeated typing.

## User-facing requirements

- Home should surface a concise weather/advisory card, an eligibility summary, next actions, and a language control.
- Scheme discovery should support categories, Central vs Maharashtra scope, eligibility status, benefits, required documents, official portal link, and an offline form pathway.
- The first launch should include an interactive tutorial that explains the main app areas in plain language, like a game walkthrough.
- The app should support English, Hindi, and Marathi for the core navigation and sample content, with a clear language switcher.
- Autofill should show a guided workflow: choose a scheme, open its official portal in an in-app browser surface, and use saved farmer profile/document flags to prefill fields where integrations permit.
- Offline-center mode should let a farmer scan or photograph a form and receive step-by-step field guidance in their preferred language.
- The document vault should track whether a farmer has an Aadhaar card, land record, bank passbook, mobile number, caste certificate, and other supporting items without storing identity numbers in the UI.
- Voice entry should be represented as a first-class action for advisory questions and autofill fields.
- Privacy messaging should make clear that the app stores document availability flags rather than Aadhaar, ration-card, or survey numbers.

## Architecture boundaries for this build

- This milestone is a polished React Native / Expo UI prototype with local sample data from the supplied scheme compendium.
- It should not claim live eligibility decisions, production OCR, real browser autofill, Bhashini ASR/NMT, or verified government portal APIs until those services are connected.
- All scheme claims in the prototype use the supplied compendium as their source and show the official portal as the next step.
- The persistent backend, curated retrieval validator, farmer database, and document storage are planned seams for the next milestone.

## Success criteria

- A farmer can understand the home screen at a glance.
- A farmer can open a scheme detail sheet and see benefit, eligibility, required documents, and apply/offline actions.
- A farmer can move through the autofill workflow without losing context.
- A farmer can see the document readiness percentage for a selected scheme.
- The UI feels distinctly agricultural through crop-line motifs, a seedling/field palette, soft motion, and a friendly but trustworthy voice.
