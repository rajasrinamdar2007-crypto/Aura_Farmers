# Aura Farmers — Crop Advisory Prototype

A farm advisory app. The home screen shows a weather badge backed by live Open-Meteo data (free, no API key). The advisory engine from the earlier prototype is preserved in `data/crop_rules.json` for later wiring; the app UI itself is unchanged apart from replacing the hardcoded weather values.

> Weather source is **Open-Meteo**, not official IMD data/warnings.

## Weather data flow

```
Home screen (app/(tabs)/index.tsx)
  -> fetchLiveWeather()  (lib/weather.ts)
      -> Open-Meteo /v1/forecast?current=temperature_2m,weather_code
      -> { tempC, label, source }
  -> weather badge (previously hardcoded 28° / warm)
```

Location defaults to Nashik, Maharashtra (`19.9975, 73.7898`), matching the demo farmer profile. Pass `lat`/`lon` to `fetchLiveWeather` to use another location. If the fetch fails, the badge shows `--° / live` and the rest of the UI continues unchanged.

## Run

```bash
pnpm install
pnpm dev
```

Web: http://localhost:8081 · API: http://localhost:3000

## Files involved in the weather change

- `lib/weather.ts` — new Open-Meteo client + weather-code labels.
- `app/(tabs)/index.tsx` — only the weather badge values are dynamic now; layout/styles unchanged.
- `data/crop_rules.json` — crop-stage rules from the prototype (unchanged).

## Notes

- No frontend/layout changes beyond swapping the dummy `28° warm` badge for live values.
- Open-Meteo is free and keyless; for official India warnings, swap the fetch URL/adapter to IMD (requires registration, API key + JWT, static server IP).
