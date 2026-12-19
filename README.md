# Aura Farmers — Crop Advisory Prototype

A farm advisory app. The home screen shows live Open-Meteo conditions, and the detailed advisory screen combines a three-day forecast with rule-based weather and crop-stage guidance.

> Weather source is **Open-Meteo**, not official IMD data/warnings.

## Weather data flow

```
Home screen (app/(tabs)/index.tsx)
  -> fetchLiveWeather(profileLocation)  (lib/weather.ts)
      -> Open-Meteo geocoding API (match district + state in India)
      -> Open-Meteo /v1/forecast?current=temperature_2m,weather_code
      -> { tempC, label, source }
  -> weather badge (previously hardcoded 28° / warm)

Detailed advisory screen (app/advisory.tsx)
  -> tRPC weather.advisory (server/crop-advisory.ts, includes profile location)
      -> Open-Meteo geocoding API
      -> Open-Meteo current + 3-day forecast
      -> data/crop_rules.json weather and crop-stage rules
      -> weather summary + matched advisory actions
```

Weather uses the district and state saved in the farmer profile. Both the home badge and detailed advisory resolve that location through Open-Meteo geocoding, then fetch conditions for the matched Indian district. Changing the saved district or state triggers a new lookup; if no matching location is found or the request fails, the home badge shows the weather as unavailable rather than displaying another region's conditions.

The home-screen badge displays the current temperature and condition. Tap it to open the detailed screen, which displays current and three-day temperatures and conditions alongside rule-based field actions. General weather rules apply to all selected crops; crop-stage-specific rules currently exist for rice and cotton, and require selecting a stage. Open-Meteo is a forecast provider, not an official IMD warning service.

Weather conditions, crop and stage labels, and rule-based field actions follow the selected English, Hindi, or Marathi language. The language preview greets the active farmer by the name saved in their profile.

## Run

```bash
pnpm install
pnpm dev
```

Web: http://localhost:8081 · API: http://localhost:3000

For Android, run `pnpm dev:server` in one terminal and `pnpm android:emulator` in another. The emulator script uses localhost for Metro and points the app at the host API on port 3000.

## Weather and advisory files

- `lib/weather.ts` — Open-Meteo district/state geocoding, current-conditions client, and weather-code labels for the home badge.
- `lib/weather-advisory-localization.ts` — Hindi and Marathi translations for rule-based field actions.
- `server/crop-advisory.ts` — profile-based backend forecast fetch, forecast normalization, and rule evaluation.
- `app/advisory.tsx` — current and three-day temperatures, crop/stage selection, and matching field actions.
- `data/crop_rules.json` — general weather rules and crop-stage rules. Crop-stage rules currently cover rice and cotton.
- `app/(tabs)/index.tsx` — opens the detailed screen from the home weather badge.

## Notes

- Open-Meteo is free and keyless; its forecast is not an official India weather warning. The advisory screen labels this clearly.
- The engine currently applies general weather actions to all selected crops. The stage-specific rules in the prototype cover rice and cotton only.
