import { z } from "zod";

const cropRulesJson = { crops: {}, weather_rules: [] };
const geocodingResponseSchema = z.object({
  results: z.array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), country_code: z.string(), admin1: z.string().nullish(), admin2: z.string().nullish() })).nullish(),
});
const LOCATION_ALIASES: Record<string, { latitude: number; longitude: number; admin1: string; country: string; name: string }> = {
  nashik: { latitude: 19.9975, longitude: 73.7898, admin1: "Maharashtra", country: "India", name: "Nashik" },
};
async function resolveWeatherCoordinates(input: { district?: string; state?: string; latitude?: number; longitude?: number }) {
  if (typeof input.latitude === "number" && typeof input.longitude === "number") return { latitude: input.latitude, longitude: input.longitude };
  const district = input.district?.trim();
  const state = input.state?.trim();
  const query = [district, state, "India"].filter(Boolean).join(", ");
  if (!query) return { latitude: 19.9975, longitude: 73.7898 };
  const normalized = (district||"").toLowerCase();
  const alias = LOCATION_ALIASES[normalized];
  if (alias && (!state || alias.admin1.toLowerCase()===state.toLowerCase())) return { latitude: alias.latitude, longitude: alias.longitude };
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", district || query); url.searchParams.set("count","5"); url.searchParams.set("language","en"); url.searchParams.set("format","json");
  const response = await fetch(url.toString(), { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Location lookup failed (${response.status})`);
  const payload = geocodingResponseSchema.parse(await response.json());
  const results = payload.results ?? [];
  const match = results.find((r)=>r.country_code==="IN" && (!state || (r.admin1||"").toLowerCase().includes(state.toLowerCase()) || (r.admin2||"").toLowerCase().includes(state.toLowerCase()))) || results.find((r)=>r.country_code==="IN") || results[0];
  if (!match) throw new Error(`Could not resolve location for ${query}`);
  return { latitude: match.latitude, longitude: match.longitude };
}
import { publicProcedure, router } from "./_core/trpc";

const cropSchema = z.enum(["onion", "grape", "rice", "cotton"]);
const stageSchema = z.enum(["sowing", "vegetative", "flowering", "maturity"]);

const cropRuleSchema = z.object({
  id: z.string(),
  stages: z.array(z.string()).optional(),
  when: z.object({
    rain_mm_min: z.number().optional(),
    rain_mm_max_next3days: z.number().optional(),
    tmax_min: z.number().optional(),
    tmin_min: z.number().optional(),
    tmax_max: z.number().optional(),
    humidity_min: z.number().optional(),
    wind_kmph_min: z.number().optional(),
    weather_code_any: z.array(z.number()).optional(),
    warning_contains: z.string().optional(),
  }),
  advice: z.object({
    category: z.string(),
    priority: z.enum(["high", "medium", "low"]),
    action: z.string(),
    message: z.string(),
    reason: z.string(),
  }),
});

const cropRulesSchema = z.object({
  crops: z.record(
    z.string(),
    z.object({
      name: z.string(),
      stages: z.array(z.object({ id: stageSchema, label: z.string() })),
      rules: z.array(cropRuleSchema),
    }),
  ),
  weather_rules: z.array(cropRuleSchema),
});

const cropRules = cropRulesSchema.parse(cropRulesJson);

const advisoryInputSchema = z.object({
  crop: cropSchema,
  stage: stageSchema.optional(),
  district: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
});

const openMeteoResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    weather_code: z.number(),
    relative_humidity_2m: z.number().nullable().optional(),
    precipitation: z.number(),
    wind_speed_10m: z.number(),
  }),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(z.number()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    precipitation_sum: z.array(z.number()),
    wind_speed_10m_max: z.array(z.number()),
  }),
  hourly: z.object({
    time: z.array(z.string()),
    relative_humidity_2m: z.array(z.number().nullable()),
  }),
});

export type WeatherCrop = z.infer<typeof cropSchema>;
export type CropStage = z.infer<typeof stageSchema>;
export type WeatherAdvisoryInput = z.infer<typeof advisoryInputSchema>;

export type ForecastDay = {
  date: string;
  weatherCode: number;
  minTempC: number;
  maxTempC: number;
  rainMm: number;
  maxWindKmph: number;
  maxHumidityPercent: number | null;
};

export type WeatherAdvisory = {
  id: string;
  category: string;
  priority: "high" | "medium" | "low";
  action: string;
  message: string;
  reason: string;
  forecastDates: string[];
};

type WeatherRule = z.infer<typeof cropRuleSchema>;

function ruleMatches(
  rule: WeatherRule,
  day: ForecastDay,
  forecast: ForecastDay[],
): boolean {
  const conditions = rule.when;
  const nextThreeDaysRain = forecast
    .slice(0, 3)
    .reduce((total, forecastDay) => total + forecastDay.rainMm, 0);

  if (conditions.warning_contains) return false;
  if (
    conditions.rain_mm_min !== undefined &&
    day.rainMm < conditions.rain_mm_min
  )
    return false;
  if (
    conditions.rain_mm_max_next3days !== undefined &&
    nextThreeDaysRain > conditions.rain_mm_max_next3days
  )
    return false;
  if (conditions.tmax_min !== undefined && day.maxTempC < conditions.tmax_min)
    return false;
  if (conditions.tmin_min !== undefined && day.minTempC < conditions.tmin_min)
    return false;
  if (conditions.tmax_max !== undefined && day.maxTempC > conditions.tmax_max)
    return false;
  if (
    conditions.humidity_min !== undefined &&
    (day.maxHumidityPercent === null ||
      day.maxHumidityPercent < conditions.humidity_min)
  )
    return false;
  if (
    conditions.wind_kmph_min !== undefined &&
    day.maxWindKmph < conditions.wind_kmph_min
  )
    return false;
  if (
    conditions.weather_code_any !== undefined &&
    !conditions.weather_code_any.includes(day.weatherCode)
  )
    return false;

  return true;
}

export function evaluateWeatherAdvisories(
  crop: WeatherCrop,
  stage: CropStage | undefined,
  forecast: ForecastDay[],
): WeatherAdvisory[] {
  const cropRuleSet = cropRules.crops[crop]?.rules ?? [];
  const stageRules = stage
    ? cropRuleSet.filter((rule) => rule.stages?.includes(stage))
    : [];
  const rules = [...cropRules.weather_rules, ...stageRules];
  const matched = new Map<string, WeatherAdvisory>();

  for (const rule of rules) {
    const triggeredDates = forecast
      .filter((day) => ruleMatches(rule, day, forecast))
      .map((day) => day.date);
    if (triggeredDates.length === 0) continue;

    matched.set(rule.id, {
      id: rule.id,
      ...rule.advice,
      forecastDates: triggeredDates,
    });
  }

  return [...matched.values()].sort((a, b) => {
    const priority = { high: 0, medium: 1, low: 2 };
    return priority[a.priority] - priority[b.priority];
  });
}

export async function fetchWeatherAdvisory(input: WeatherAdvisoryInput) {
  const { latitude, longitude } = await resolveWeatherCoordinates(input);
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      "temperature_2m,weather_code,relative_humidity_2m,precipitation,wind_speed_10m",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",
    hourly: "relative_humidity_2m",
    forecast_days: "3",
    timezone: "auto",
  });
  const response = await fetch(
    `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
  );
  if (!response.ok) {
    throw new Error(`Weather forecast request failed (${response.status}).`);
  }

  const data = openMeteoResponseSchema.parse(await response.json());
  const dayCount = data.daily.time.length;
  const dailyArrays = [
    data.daily.weather_code,
    data.daily.temperature_2m_max,
    data.daily.temperature_2m_min,
    data.daily.precipitation_sum,
    data.daily.wind_speed_10m_max,
  ];
  if (
    dayCount === 0 ||
    dailyArrays.some((values) => values.length !== dayCount)
  ) {
    throw new Error("Weather forecast response has inconsistent daily values.");
  }

  const humidityByDate = new Map<string, number[]>();
  data.hourly.time.forEach((time, index) => {
    const humidity = data.hourly.relative_humidity_2m[index];
    if (humidity === null || humidity === undefined) return;
    const date = time.slice(0, 10);
    humidityByDate.set(date, [...(humidityByDate.get(date) ?? []), humidity]);
  });

  const forecast: ForecastDay[] = data.daily.time.map((date, index) => {
    const humidityValues = humidityByDate.get(date) ?? [];
    return {
      date,
      weatherCode: data.daily.weather_code[index],
      minTempC: data.daily.temperature_2m_min[index],
      maxTempC: data.daily.temperature_2m_max[index],
      rainMm: data.daily.precipitation_sum[index],
      maxWindKmph: data.daily.wind_speed_10m_max[index],
      maxHumidityPercent: humidityValues.length
        ? Math.max(...humidityValues)
        : null,
    };
  });

  const cropRulesForSelection = cropRules.crops[input.crop];
  const cropStage = cropRulesForSelection?.stages.find(
    (item) => item.id === input.stage,
  );
  return {
    crop: input.crop,
    cropName:
      cropRulesForSelection?.name ??
      input.crop[0].toUpperCase() + input.crop.slice(1),
    stage: input.stage ?? null,
    stageLabel: cropStage?.label ?? null,
    cropStages: cropRulesForSelection?.stages ?? [],
    cropSpecificRulesAvailable: Boolean(cropRulesForSelection?.rules.length),
    current: {
      temperatureC: data.current.temperature_2m,
      weatherCode: data.current.weather_code,
      humidityPercent: data.current.relative_humidity_2m ?? null,
      rainMm: data.current.precipitation,
      windKmph: data.current.wind_speed_10m,
    },
    forecast,
    advisories: evaluateWeatherAdvisories(input.crop, input.stage, forecast),
    source: "Open-Meteo forecast",
    disclaimer:
      "Forecast-based prototype guidance only; this is not an official IMD warning. Confirm crop-specific actions with local agricultural guidance.",
    generatedAt: new Date().toISOString(),
  };
}

export const cropAdvisoryRouter = router({
  advisory: publicProcedure
    .input(advisoryInputSchema)
    .query(({ input }) => fetchWeatherAdvisory(input)),
});
