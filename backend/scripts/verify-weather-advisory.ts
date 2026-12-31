import "./load-env";

import {
  fetchCurrentWeatherForFarmer,
  fetchWeatherAdvisory,
  matchWeatherCrops,
  resolveWeatherCoordinates,
} from "../server/crop-advisory";
import { getFarmerWeatherLocation } from "../server/farmerLocation";

/**
 * End-to-end weather advisory checks against live Supabase + Open-Meteo:
 *  1. every Supabase `farmers` row exposes a district
 *  2. that district resolves to coordinates inside Maharashtra
 *  3. live current weather is fetched for those coordinates
 *  4. the 7-day advisory is built from the same Supabase location
 *  5. geocoding still resolves districts outside the built-in table
 *
 * Usage: npx tsx backend/scripts/verify-weather-advisory.ts
 */

const MAHARASHTRA_BBOX = { minLat: 15.5, maxLat: 22.2, minLon: 72.5, maxLon: 80.9 };

let failures = 0;

const pass = (message: string) => console.log(`[verify] PASS ${message}`);
const fail = (message: string) => {
  failures += 1;
  console.error(`[verify] FAIL ${message}`);
};
const warn = (message: string) => console.warn(`[verify] WARN ${message}`);

type SupabaseFarmerRow = {
  id: number;
  full_name: string | null;
  district: string | null;
  state: string | null;
};

async function listSupabaseFarmers(): Promise<SupabaseFarmerRow[]> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

  const res = await fetch(`${url}/rest/v1/farmers?select=id,full_name,district,state&order=id.asc`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Supabase farmers query failed (${res.status})`);
  return (await res.json()) as SupabaseFarmerRow[];
}

const isRateLimited = (err: unknown) =>
  /limit exceeded|rate limit|status 429|\(429\)/i.test(String((err as Error)?.message ?? err));

async function main() {
  const farmers = await listSupabaseFarmers();
  if (farmers.length === 0) throw new Error("No rows found in Supabase `farmers`");
  console.log(`[verify] ${farmers.length} farmer row(s) in Supabase`);

  let rateLimited = false;

  for (const farmer of farmers) {
    const tag = `farmer #${farmer.id} (${farmer.full_name ?? "unknown"})`;

    // 1. Location straight from Supabase `farmers.district`.
    const location = await getFarmerWeatherLocation(farmer.id);
    const expectedDistrict = (farmer.district ?? "").trim();
    if (location.source !== "supabase") {
      fail(`${tag}: expected source=supabase, got "${location.source}"`);
    } else if (!expectedDistrict) {
      fail(`${tag}: Supabase row has no district, weather would fall back to a default`);
    } else if (location.district !== expectedDistrict) {
      fail(`${tag}: resolved "${location.district}" != Supabase "${expectedDistrict}"`);
    } else {
      const sown = location.crops.join(", ") || "none";
      const weatherCrops = matchWeatherCrops(location.crops).join(", ") || "all (fallback)";
      pass(`${tag}: Supabase location "${location.district}, ${location.state}" — sown: ${sown} → advisory options: ${weatherCrops}`);
    }

    // 2. That district must resolve to coordinates (not the default fallback).
    try {
      const coords = await resolveWeatherCoordinates({
        district: location.district,
        state: location.state,
      });
      const insideMaharashtra =
        coords.latitude >= MAHARASHTRA_BBOX.minLat &&
        coords.latitude <= MAHARASHTRA_BBOX.maxLat &&
        coords.longitude >= MAHARASHTRA_BBOX.minLon &&
        coords.longitude <= MAHARASHTRA_BBOX.maxLon;
      if (coords.isDefaultLocation) {
        fail(`${tag}: fell back to the default location`);
      } else if (!insideMaharashtra) {
        fail(
          `${tag}: coordinates ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)} are outside Maharashtra`,
        );
      } else {
        pass(`${tag}: coordinates ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`);
      }
    } catch (err) {
      fail(`${tag}: coordinate resolution failed — ${err}`);
    }

    // 3. Live current weather for that location.
    try {
      const current = await fetchCurrentWeatherForFarmer(farmer.id);
      if (current.location.district !== location.district) {
        fail(`${tag}: current weather used "${current.location.district}" instead of "${location.district}"`);
      } else if (current.isStale) {
        warn(`${tag}: current weather served from cache (Open-Meteo unreachable)`);
      } else if (!(current.tempC > -10 && current.tempC < 55)) {
        fail(`${tag}: implausible temperature ${current.tempC}°C`);
      } else if (!(current.weatherCode >= 0 && current.weatherCode <= 99)) {
        fail(`${tag}: implausible weather code ${current.weatherCode}`);
      } else {
        pass(
          `${tag}: live ${Math.round(current.tempC)}°C, code ${current.weatherCode}, humidity ${current.humidityPercent}%, wind ${Math.round(current.windKmph)} km/h`,
        );
      }
    } catch (err) {
      if (isRateLimited(err)) {
        rateLimited = true;
        warn(`${tag}: Open-Meteo rate limited — ${err}`);
      } else {
        fail(`${tag}: current weather failed — ${err}`);
      }
    }

    // 4. 7-day advisory built from the same Supabase location.
    try {
      const advisory = await fetchWeatherAdvisory({
        crop: "rice",
        stage: "vegetative",
        farmerId: farmer.id,
      });
      if (advisory.location.district !== location.district) {
        fail(
          `${tag}: advisory used "${advisory.location.district}" instead of "${location.district}"`,
        );
      } else if (advisory.isDefaultLocation) {
        fail(`${tag}: advisory fell back to the default location`);
      } else if (advisory.forecast7Days.length !== 7 || advisory.forecast.length !== 7) {
        fail(`${tag}: expected 7 forecast days, got ${advisory.forecast.length}`);
      } else if (!Array.isArray(advisory.alerts) || !Array.isArray(advisory.advisories)) {
        fail(`${tag}: advisory payload is missing alerts/advisories arrays`);
      } else {
        pass(
          `${tag}: 7-day advisory for "${advisory.location.district}, ${advisory.location.state}" ` +
            `(${advisory.alerts.length} alert(s), ${advisory.advisories.length} action(s), stale=${advisory.isStale})`,
        );
      }
    } catch (err) {
      if (isRateLimited(err)) {
        rateLimited = true;
        warn(`${tag}: Open-Meteo rate limited — ${err}`);
      } else {
        fail(`${tag}: advisory failed — ${err}`);
      }
    }
  }

  // 5. Geocoding path for a district that is not in the built-in table.
  try {
    const coords = await resolveWeatherCoordinates({
      district: "Chikkamagaluru",
      state: "Karnataka",
    });
    if (coords.isDefaultLocation || Math.abs(coords.latitude - 13.3152) > 0.5) {
      fail(`geocoding returned unexpected coordinates ${coords.latitude}, ${coords.longitude}`);
    } else {
      pass(`geocoding fallback resolves Chikkamagaluru -> ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`);
    }
  } catch (err) {
    fail(`geocoding fallback failed — ${err}`);
  }

  if (failures > 0) {
    console.error(`[verify] ${failures} check(s) failed`);
    process.exit(1);
  }
  console.log(
    rateLimited
      ? "[verify] PASS all location checks (live fetches skipped: Open-Meteo rate limited)"
      : "[verify] PASS all weather advisory checks",
  );
}

main().catch((err) => {
  console.error("[verify] ERROR", err);
  process.exit(1);
});
