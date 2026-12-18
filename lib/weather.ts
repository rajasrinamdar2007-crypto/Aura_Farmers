export type LiveWeather = {
  tempC: number;
  label: string;
  source: string;
};

// Nashik, Maharashtra — matches the demo farmer profile location in constants/app-data.ts
const NASHIK = { lat: 19.9975, lon: 73.7898 };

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

function describeWeatherCode(code: number): string {
  return weatherLabels[code] ?? "live";
}

/**
 * Fetch current weather from Open-Meteo (free, no API key).
 * Returns live temperature + a short condition label for the UI badge.
 */
export async function fetchLiveWeather(lat = NASHIK.lat, lon = NASHIK.lon): Promise<LiveWeather> {
  const query =
    `latitude=${encodeURIComponent(String(lat))}` +
    `&longitude=${encodeURIComponent(String(lon))}` +
    `&current=temperature_2m%2Cweather_code` +
    `&timezone=auto`;

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
  if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`);

  const data = (await res.json()) as any;
  const rawTemp = Number(data?.current?.temperature_2m);
  const rawCode = Number(data?.current?.weather_code);

  return {
    tempC: Number.isFinite(rawTemp) ? Math.round(rawTemp) : 0,
    label: describeWeatherCode(Number.isFinite(rawCode) ? rawCode : -1),
    source: "Open-Meteo · live forecast",
  };
}
