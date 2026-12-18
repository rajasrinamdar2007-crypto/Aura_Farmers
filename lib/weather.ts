import { z } from "zod";

export type LiveWeather = {
  tempC: number;
  label: string;
  source: string;
};

export type FarmerWeatherLocation = {
  district: string;
  state: string;
};

type WeatherCoordinates = {
  latitude: number;
  longitude: number;
};

const geocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country_code: z.string(),
        admin1: z.string().nullish(),
        admin2: z.string().nullish(),
      }),
    )
    .nullish(),
});

const liveWeatherResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    weather_code: z.number(),
  }),
});

const weatherLabels: Record<number, string> = {
  0: "clear",
  1: "mostly clear",
  2: "partly cloudy",
  3: "cloudy",
  45: "foggy",
  48: "foggy",
  51: "light drizzle",
  53: "drizzle",
  55: "heavy drizzle",
  61: "light rain",
  63: "rain",
  65: "heavy rain",
  71: "light snow",
  73: "snow",
  75: "heavy snow",
  80: "light showers",
  81: "showers",
  82: "heavy showers",
  95: "thunderstorm",
  96: "thunderstorm",
  99: "thunderstorm",
};

export function describeWeatherCode(code: number): string {
  return weatherLabels[code] ?? "live";
}

function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(district|dist)\b/g, "")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function resolveWeatherCoordinates(
  location: FarmerWeatherLocation,
): Promise<WeatherCoordinates> {
  const district = location.district.trim();
  const state = location.state.trim();
  if (!district || !state) {
    throw new Error("A farmer district and state are required for weather.");
  }

  const params = new URLSearchParams({
    name: `${district}, ${state}, India`,
    count: "10",
    language: "en",
    format: "json",
    countryCode: "IN",
  });
  const response = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Weather location lookup failed: ${response.status}`);
  }

  const data = geocodingResponseSchema.parse(await response.json());
  const requestedDistrict = normalizePlaceName(district);
  const requestedState = normalizePlaceName(state);
  const inRequestedState = data.results?.filter(
    (result) =>
      result.country_code.toUpperCase() === "IN" &&
      normalizePlaceName(result.admin1 ?? "") === requestedState,
  );
  const match =
    inRequestedState?.find(
      (result) => normalizePlaceName(result.name) === requestedDistrict,
    ) ??
    inRequestedState?.find(
      (result) => normalizePlaceName(result.admin2 ?? "") === requestedDistrict,
    );

  if (!match) {
    throw new Error(
      `Could not find weather coordinates for ${district}, ${state}, India.`,
    );
  }

  return { latitude: match.latitude, longitude: match.longitude };
}

/**
 * Fetch current weather from Open-Meteo (free, no API key).
 * Returns live temperature + a short condition label for the UI badge.
 */
export async function fetchLiveWeather(
  location: FarmerWeatherLocation,
): Promise<LiveWeather> {
  const { latitude, longitude } = await resolveWeatherCoordinates(location);
  const query =
    `latitude=${encodeURIComponent(String(latitude))}` +
    `&longitude=${encodeURIComponent(String(longitude))}` +
    `&current=temperature_2m%2Cweather_code` +
    `&timezone=auto`;

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
  if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`);

  const data = liveWeatherResponseSchema.parse(await res.json());

  return {
    tempC: Math.round(data.current.temperature_2m),
    label: describeWeatherCode(data.current.weather_code),
    source: "Open-Meteo · live forecast",
  };
}
