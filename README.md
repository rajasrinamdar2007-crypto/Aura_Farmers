# Aura Farmers — Crop Advisory Prototype

A small, runnable prototype for IMD-weather-based crop management advice. It demonstrates the architecture discussed: weather adapter (sample data), crop-stage calculation, rule-based advisory engine, explainable advice, and a simple web UI.

> This is **not** connected to live IMD data. It uses local sample IMD-like forecasts so the full flow can be tested without API credentials.

## Run

```bash
python server.py
```

Open: http://localhost:8000

Optional: set a custom port:

```powershell
$env:PORT = 8123
python server.py
```

## What is included

- `server.py` — zero-dependency Python HTTP server + advisory API
- `index.html`, `app.js`, `styles.css` — simple web UI
- `data/crop_rules.json` — crop stages and weather-triggered rules (rice, cotton)
- `data/imd_sample.json` — sample 7-day IMD-like forecast for two locations

## API

### `GET /api/meta`

Returns available locations, crops, and data source note.

### `GET /api/advisory?location=<key>&crop=<key>&sowing_date=YYYY-MM-DD`

Returns:

- `meta` — source, location, crop, derived current crop stage, disclaimer
- `top_actions` — highest priority actions for the next 3 days
- `forecast` — day-wise weather + crop-stage-specific advisories

Example:

```text
http://localhost:8000/api/advisory?location=anantapur&crop=cotton&sowing_date=2026-05-01
```

## How the prototype works

```text
User inputs (location, crop, sowing date)
        |
Sample IMD forecast (7 days)
        |
Crop stage derived from sowing date
        |
Rule engine checks weather thresholds per crop stage
        |
Explainable advice: action + message + reason + priority + trigger values
        |
UI shows top actions and day-wise forecast/advice
```

## Production notes (not implemented here)

- Replace `data/imd_sample.json` with a real IMD adapter (district/block/grid forecast + warnings), with caching and stale-data fallback.
- Add more crops/varieties, local language templates, and agronomist-validated thresholds.
- Add authentication, farm profiles, push notifications, and feedback capture.
- Keep every advisory traceable to forecast timestamp and rule version.
- Always show source and disclaimer; avoid overconfident prescriptions for critical decisions.
