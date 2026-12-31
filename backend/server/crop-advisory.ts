import { fetchWeatherApi } from "openmeteo";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { getFarmerWeatherLocation, type FarmerWeatherLocation } from "./farmerLocation";

/** Turn upstream Open-Meteo failures into a message the UI can show. */
function toWeatherError(err: unknown): TRPCError {
  const message = String((err as Error)?.message ?? err);
  if (/limit exceeded|rate limit|\b429\b/i.test(message)) {
    return new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "The weather service is rate-limited right now. Please try again in a few minutes.",
      cause: err,
    });
  }
  return new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: `Weather lookup failed: ${message}`,
    cause: err,
  });
}



/**
 * Weather rules that turn a forecast into farmer-facing actions.
 * Prototype guidance (see the disclaimer returned with every advisory);
 * production would load these from the knowledge base instead of a constant.
 * A rule fires when EVERY field in `when` matches a forecast day.
 */
const cropRulesJson = {
  crops: {
    onion: {
      name: "Onion",
      stages: [
        { id: "sowing", label: "Sowing" },
        { id: "vegetative", label: "Vegetative" },
        { id: "flowering", label: "Bulbing" },
        { id: "maturity", label: "Maturity" },
      ],
      rules: [
        {
          id: "onion-bulbing-dry-window",
          stages: ["flowering"],
          when: { rain_mm_max_next3days: 3 },
          advice: {
            category: "Irrigation",
            priority: "medium",
            action: "Keep bulbing onions on a light, drying cycle",
            message: "Hold back heavy irrigation while bulbs are sizing and let the topsoil dry between irrigations.",
            reason: "Continuous moisture during bulbing promotes rot, splits bulbs and lowers storage quality.",
          },
        },
        {
          id: "onion-maturity-harvest-window",
          stages: ["maturity"],
          when: { rain_mm_max_next3days: 2 },
          advice: {
            category: "Harvest",
            priority: "high",
            action: "Use the dry window to harvest and cure onions",
            message: "Plan lifting and field curing during the next rain-free days.",
            reason: "Rain during harvest causes sprouting and storage rots; curing needs dry, airy conditions.",
          },
        },
        {
          id: "onion-heavy-rain",
          stages: ["vegetative", "flowering"],
          when: { rain_mm_min: 20 },
          advice: {
            category: "Water management",
            priority: "high",
            action: "Clear drainage and keep beds free of standing water",
            message: "Check field drains after the heavy rain and remove ponding from the beds.",
            reason: "Waterlogging stalls onion roots and opens the door to basal rot.",
          },
        },
        {
          id: "onion-heat-sowing",
          stages: ["sowing"],
          when: { tmax_min: 36 },
          advice: {
            category: "Sowing",
            priority: "medium",
            action: "Sow into moisture and shade the seedbed",
            message: "Sow only into moist soil, irrigate lightly after sowing and use light shade if available.",
            reason: "High surface temperatures crust the seedbed and reduce emergence.",
          },
        },
      ],
    },
    grape: {
      name: "Grape",
      stages: [
        { id: "sowing", label: "Sowing" },
        { id: "vegetative", label: "Vegetative" },
        { id: "flowering", label: "Flowering" },
        { id: "maturity", label: "Maturity" },
      ],
      rules: [
        {
          id: "grape-flowering-rain",
          stages: ["flowering"],
          when: { rain_mm_min: 10 },
          advice: {
            category: "Disease management",
            priority: "high",
            action: "Protect flowering bunches from rain-driven infection",
            message: "Keep the protective spray programme intact and avoid working in wet canopy.",
            reason: "Rain and high humidity at flowering sharply raise downy mildew and flower-bud infection risk.",
          },
        },
        {
          id: "grape-heat-irrigation",
          stages: ["vegetative"],
          when: { tmax_min: 37 },
          advice: {
            category: "Irrigation",
            priority: "medium",
            action: "Irrigate early morning or late evening",
            message: "Water the vineyard in the cool part of the day and mulch around the root zone.",
            reason: "Midday irrigation is mostly lost to evaporation and heat stress slows shoot growth.",
          },
        },
        {
          id: "grape-maturity-harvest",
          stages: ["maturity"],
          when: { rain_mm_max_next3days: 2 },
          advice: {
            category: "Harvest",
            priority: "medium",
            action: "Schedule harvesting in the dry window",
            message: "Pick and pack in the coming rain-free days rather than after a shower.",
            reason: "Rain before harvest dilutes berries, splits skins and encourages bunch rot.",
          },
        },
        {
          id: "grape-wind-bunch",
          stages: ["flowering", "maturity"],
          when: { wind_kmph_min: 20 },
          advice: {
            category: "Canopy management",
            priority: "medium",
            action: "Tie down loose canopies and protect bunches",
            message: "Secure nets and loose shoots before the windy period.",
            reason: "Strong winds rub berries against shoots and tear leaves, causing sunburn and scarring.",
          },
        },
      ],
    },
    rice: {
      name: "Rice",
      stages: [
        { id: "sowing", label: "Sowing" },
        { id: "vegetative", label: "Vegetative" },
        { id: "flowering", label: "Flowering" },
        { id: "maturity", label: "Maturity" },
      ],
      rules: [
        {
          id: "rice-flowering-heavy-rain",
          stages: ["flowering", "maturity"],
          when: { rain_mm_min: 25 },
          advice: {
            category: "Water management",
            priority: "high",
            action: "Check field drainage after the heavy rain",
            message: "Open outlets if water is standing deep over the crop and record the depth.",
            reason: "Deep standing water at flowering increases lodging and grain-filling losses.",
          },
        },
        {
          id: "rice-vegetative-heat",
          stages: ["vegetative"],
          when: { tmax_min: 36 },
          advice: {
            category: "Irrigation",
            priority: "medium",
            action: "Maintain a shallow standing water layer",
            message: "Keep a light layer of water in the field through the hot days.",
            reason: "Shallow water buffers canopy temperature and reduces evaporation losses.",
          },
        },
        {
          id: "rice-weed-dry-window",
          stages: ["vegetative"],
          when: { rain_mm_max_next3days: 3 },
          advice: {
            category: "Weed management",
            priority: "medium",
            action: "Weed now before the canopy closes",
            message: "Use the rain-free days for weeding while the crop is still small.",
            reason: "Weeds compete hardest in the first 30-40 days and dry days make field work easier.",
          },
        },
        {
          id: "rice-sowing-dry-window",
          stages: ["sowing"],
          when: { rain_mm_max_next3days: 5 },
          advice: {
            category: "Sowing",
            priority: "low",
            action: "Prepare and puddle the field ahead of the next rain",
            message: "Use the dry spell to finish land preparation so transplanting can catch the next wet spell.",
            reason: "Land preparation done in dry weather is faster and gives better puddling.",
          },
        },
      ],
    },
    cotton: {
      name: "Cotton",
      stages: [
        { id: "sowing", label: "Sowing" },
        { id: "vegetative", label: "Vegetative" },
        { id: "flowering", label: "Flowering" },
        { id: "maturity", label: "Boll development" },
      ],
      rules: [
        {
          id: "cotton-bollworm-window",
          stages: ["flowering", "maturity"],
          when: { rain_mm_max_next3days: 3 },
          advice: {
            category: "Pest management",
            priority: "high",
            action: "Scout for bollworm and spray in the dry window if needed",
            message: "Check squares and bolls for bollworm damage and treat only if the local threshold is crossed.",
            reason: "Rain washes off contact sprays, so treatment done in dry weather is far more effective.",
          },
        },
        {
          id: "cotton-vegetative-nitrogen",
          stages: ["vegetative"],
          when: { rain_mm_max_next3days: 2 },
          advice: {
            category: "Nutrient management",
            priority: "medium",
            action: "Apply the next nitrogen split before the next rain",
            message: "Topdress the outstanding nitrogen now so it is carried into the root zone by the coming rain.",
            reason: "Nutrient applied ahead of rain is used efficiently and avoids runoff after the rain starts.",
          },
        },
        {
          id: "cotton-flowering-drought",
          stages: ["flowering"],
          when: { tmax_min: 38 },
          advice: {
            category: "Irrigation",
            priority: "high",
            action: "Irrigate the flowering crop immediately",
            message: "Water the crop on priority during the heat spell.",
            reason: "Moisture stress at flowering causes square and boll shedding and cuts the yield badly.",
          },
        },
        {
          id: "cotton-sowing-crust",
          stages: ["sowing"],
          when: { tmax_min: 35 },
          advice: {
            category: "Sowing",
            priority: "medium",
            action: "Protect the seedbed from crusting",
            message: "Irrigate lightly after sowing and keep the surface from hardening.",
            reason: "A hard surface crust stops cotton seedlings from emerging evenly.",
          },
        },
      ],
    },
  },
  weather_rules: [
    {
      id: "no-spray-in-rain",
      when: { rain_mm_min: 10 },
      advice: {
        category: "Spraying",
        priority: "high",
        action: "Hold pesticide and foliar sprays until the crop dries",
        message: "Do not spray during or right after rain; wait for a dry, calm period.",
        reason: "Rain washes the product off the canopy and spreads fungal spores across the plot.",
      },
    },
    {
      id: "no-spray-in-wind",
      when: { wind_kmph_min: 15 },
      advice: {
        category: "Spraying",
        priority: "high",
        action: "Avoid spraying in windy conditions",
        message: "Postpone spraying until the wind drops and spray only with a low-drift nozzle.",
        reason: "Drift moves the chemical onto neighbouring crops and away from the target pest.",
      },
    },
    {
      id: "humidity-disease-watch",
      when: { humidity_min: 85 },
      advice: {
        category: "Disease management",
        priority: "medium",
        action: "Inspect the crop for fungal disease today",
        message: "Walk the field and check lower leaves and stored produce for blight, mildew and leaf spot.",
        reason: "Prolonged high humidity is when fungal diseases establish fastest.",
      },
    },
    {
      id: "heat-irrigation",
      when: { tmax_min: 38 },
      advice: {
        category: "Irrigation",
        priority: "medium",
        action: "Water early morning or late evening",
        message: "Shift irrigation to the cool hours and mulch where possible.",
        reason: "Midday watering is mostly lost to evaporation and heat raises crop stress.",
      },
    },
    {
      id: "dry-window-work",
      when: { rain_mm_max_next3days: 2 },
      advice: {
        category: "Field work",
        priority: "low",
        action: "Use the rain-free window for field operations",
        message: "The next three days look dry — good for weeding, harvesting and nutrient application.",
        reason: "Field work done ahead of rain is finished on time and the rain then carries nutrients in.",
      },
    },
    {
      id: "cool-spell-growth",
      when: { tmax_max: 18 },
      advice: {
        category: "Crop care",
        priority: "low",
        action: "Expect slower growth during the cool spell",
        message: "Delay any nitrogen topdress until temperatures rise again.",
        reason: "Cool days slow root activity, so nutrients applied now are used inefficiently.",
      },
    },
  ],
};

const geocodingResponseSchema = z.object({
  results: z.array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), country_code: z.string(), admin1: z.string().nullish(), admin2: z.string().nullish() })).nullish(),
});
const MAHARASHTRA_DISTRICT_COORDS: Record<string, { latitude: number; longitude: number }> = {
  ahmednagar: { latitude: 19.0948, longitude: 74.748 },
  ahilyanagar: { latitude: 19.0948, longitude: 74.748 },
  akola: { latitude: 20.7002, longitude: 77.0082 },
  amravati: { latitude: 20.9374, longitude: 77.7796 },
  aurangabad: { latitude: 19.8762, longitude: 75.3433 },
  "chhatrapati sambhajinagar": { latitude: 19.8762, longitude: 75.3433 },
  beed: { latitude: 18.9891, longitude: 75.7601 },
  bid: { latitude: 18.9891, longitude: 75.7601 },
  bhandara: { latitude: 21.1667, longitude: 79.65 },
  buldhana: { latitude: 20.5292, longitude: 76.1842 },
  chandrapur: { latitude: 19.9615, longitude: 79.2961 },
  dhule: { latitude: 20.9042, longitude: 74.7749 },
  gadchiroli: { latitude: 20.1809, longitude: 80.0048 },
  gondia: { latitude: 21.4624, longitude: 80.221 },
  hingoli: { latitude: 19.7174, longitude: 77.1494 },
  jalgaon: { latitude: 21.0077, longitude: 75.5626 },
  jalna: { latitude: 19.8347, longitude: 75.8816 },
  kolhapur: { latitude: 16.705, longitude: 74.2433 },
  latur: { latitude: 18.4088, longitude: 76.5604 },
  "mumbai city": { latitude: 18.9388, longitude: 72.8354 },
  mumbai: { latitude: 19.076, longitude: 72.8777 },
  "mumbai suburban": { latitude: 19.1136, longitude: 72.8697 },
  nagpur: { latitude: 21.1458, longitude: 79.0882 },
  nanded: { latitude: 19.1383, longitude: 77.321 },
  nandurbar: { latitude: 21.3707, longitude: 74.2409 },
  nashik: { latitude: 19.9975, longitude: 73.7898 },
  osmanabad: { latitude: 18.1861, longitude: 76.0419 },
  dharashiv: { latitude: 18.1861, longitude: 76.0419 },
  palghar: { latitude: 19.6967, longitude: 72.7699 },
  parbhani: { latitude: 19.2608, longitude: 76.7748 },
  pune: { latitude: 18.5204, longitude: 73.8567 },
  raigad: { latitude: 18.5158, longitude: 73.1822 },
  ratnagiri: { latitude: 16.9902, longitude: 73.312 },
  sangli: { latitude: 16.8524, longitude: 74.5815 },
  satara: { latitude: 17.6805, longitude: 74.0183 },
  sindhudurg: { latitude: 16.3492, longitude: 73.5594 },
  solapur: { latitude: 17.6599, longitude: 75.9064 },
  thane: { latitude: 19.2183, longitude: 72.9781 },
  wardha: { latitude: 20.7453, longitude: 78.6022 },
  washim: { latitude: 20.1119, longitude: 77.133 },
  yavatmal: { latitude: 20.3888, longitude: 78.1204 },
};

/**
 * Some records store a division/region name instead of a district
 * (e.g. "Vidarbha"). Map those onto a representative centre so weather still
 * resolves instead of failing the whole advisory screen.
 */
const MAHARASHTRA_REGION_COORDS: Record<string, { latitude: number; longitude: number }> = {
  vidarbha: { latitude: 20.9374, longitude: 77.7796 }, // Amravati
  marathwada: { latitude: 19.8762, longitude: 75.3433 }, // Chhatrapati Sambhajinagar
  konkan: { latitude: 17.5, longitude: 73.5 }, // Konkan coast mid-point
  khandesh: { latitude: 21.0077, longitude: 75.5626 }, // Jalgaon
  "western maharashtra": { latitude: 18.5204, longitude: 73.8567 }, // Pune
  "paschim maharashtra": { latitude: 18.5204, longitude: 73.8567 },
  desh: { latitude: 17.6805, longitude: 74.0183 }, // Satara
};

const WEATHER_CACHE_TTL_MS = 20 * 60 * 1000;
const weatherForecastCache = new Map<string, { data: any; timestamp: number; lastUpdated: string }>();
const currentWeatherCache = new Map<string, { data: any; timestamp: number; lastUpdated: string }>();

/** Strip noise so "Yavatmal District", "Yavatmal" and "yavatmal" all match. */
function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(district|dist|taluka|tehsil|division|region)\b/g, "")
    .replace(/[.,'’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function resolveWeatherCoordinates(input: { district?: string; state?: string; latitude?: number; longitude?: number }): Promise<{ latitude: number; longitude: number; isDefaultLocation: boolean }> {
  if (typeof input.latitude === "number" && typeof input.longitude === "number") {
    return { latitude: input.latitude, longitude: input.longitude, isDefaultLocation: false };
  }
  const district = input.district?.trim();
  const state = input.state?.trim();
  const query = [district, state, "India"].filter(Boolean).join(", ");
  if (!query) return { latitude: 19.9975, longitude: 73.7898, isDefaultLocation: true };
  const normalized = normalizePlaceName(district || "");
  const staticMatch = normalized ? MAHARASHTRA_DISTRICT_COORDS[normalized] : undefined;
  if (staticMatch) {
    return { ...staticMatch, isDefaultLocation: false };
  }
  const regionMatch = normalized ? MAHARASHTRA_REGION_COORDS[normalized] : undefined;
  if (regionMatch) {
    return { ...regionMatch, isDefaultLocation: false };
  }
  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", district || query);
    url.searchParams.set("count", "10");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");
    url.searchParams.set("countryCode", "IN");
    const response = await fetch(url.toString(), { headers: { accept: "application/json" } });
    if (!response.ok) throw new Error(`Location lookup failed (${response.status})`);
    const payload = geocodingResponseSchema.parse(await response.json());
    const results = payload.results ?? [];
    const stateKey = state ? normalizePlaceName(state) : "";
    const inCountry = results.filter((r) => (r.country_code || "").toUpperCase() === "IN");
    const inState = stateKey
      ? inCountry.filter(
          (r) =>
            normalizePlaceName(r.admin1 || "") === stateKey ||
            normalizePlaceName(r.admin2 || "") === stateKey,
        )
      : inCountry;
    const match =
      (normalized ? inState.find((r) => normalizePlaceName(r.name) === normalized) : undefined) ||
      (normalized ? inState.find((r) => normalizePlaceName(r.admin2 || "") === normalized) : undefined) ||
      (normalized ? inCountry.find((r) => normalizePlaceName(r.name) === normalized) : undefined) ||
      inState[0] ||
      inCountry[0] ||
      results[0];
    if (!match) throw new Error(`Could not resolve location for ${query}`);
    return { latitude: match.latitude, longitude: match.longitude, isDefaultLocation: false };
  } catch (err) {
    // Never let an unresolvable place name break the weather screen: fall back
    // to the default station and flag it so the UI can say "approximate".
    console.warn(`[crop-advisory] could not resolve "${query}" (${err}); using the default location`);
    return { latitude: 19.9975, longitude: 73.7898, isDefaultLocation: true };
  }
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

  district: z.string().trim().min(1).max(100).optional(),

  state: z.string().trim().min(1).max(100).optional(),

  /** Active farmer: weather resolves against their Supabase `farmers.district`. */
  farmerId: z.number().int().positive().optional(),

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

/** Aliases that map a sown-crop label onto a weather advisory crop id. */
const WEATHER_CROP_ALIASES: Record<WeatherCrop, string[]> = {
  onion: ["onion"],
  grape: ["grape", "angoor"],
  rice: ["rice", "paddy", "dhan"],
  cotton: ["cotton", "kapas"],
};

/**
 * Intersect the farmer's sown crops with the crops that have advisory rules,
 * preserving main-crop order. Returns [] when none match so callers can fall
 * back to the full option list.
 */
export function matchWeatherCrops(crops: string[]): WeatherCrop[] {
  const matched: WeatherCrop[] = [];
  for (const crop of crops) {
    const name = crop.trim().toLowerCase();
    if (!name) continue;
    const hit = (Object.keys(WEATHER_CROP_ALIASES) as WeatherCrop[]).find((id) =>
      WEATHER_CROP_ALIASES[id].some((alias) => name.includes(alias)),
    );
    if (hit && !matched.includes(hit)) matched.push(hit);
  }
  return matched;
}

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



/**
 * Supabase `farmers.district` is the source of truth for the weather
 * location. A client-supplied district/state is only used as a fallback when
 * Supabase and the local mirror both have no district saved.
 */
async function resolveAdvisoryLocation(input: {
  farmerId?: number;
  district?: string;
  state?: string;
}): Promise<FarmerWeatherLocation> {
  const remote = await getFarmerWeatherLocation(input.farmerId);
  if (remote.source !== "default") return remote;
  const district = input.district?.trim();
  if (!district) return remote;
  return {
    farmerId: input.farmerId ?? remote.farmerId,
    farmerName: null,
    district,
    state: input.state?.trim() || "Maharashtra",
    crops: [],
    source: "client",
  };
}

/** Fetch (or reuse a cached) 7-day forecast for the resolved coordinates. */
async function loadForecast(
  latitude: number,
  longitude: number,
): Promise<{ data: any; lastUpdated: string; stale: boolean }> {
  const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cachedEntry = weatherForecastCache.get(cacheKey);
  if (cachedEntry && Date.now() - cachedEntry.timestamp < WEATHER_CACHE_TTL_MS) {
    return { data: cachedEntry.data, lastUpdated: cachedEntry.lastUpdated, stale: false };
  }
  try {
    const data = await requestForecast(latitude, longitude);
    const lastUpdated = new Date().toISOString();
    weatherForecastCache.set(cacheKey, { data, timestamp: Date.now(), lastUpdated });
    return { data, lastUpdated, stale: false };
  } catch (err) {
    // Serve the last known forecast rather than failing the whole screen.
    if (cachedEntry) {
      return { data: cachedEntry.data, lastUpdated: cachedEntry.lastUpdated, stale: true };
    }
    throw err;
  }
}

async function requestForecast(latitude: number, longitude: number): Promise<any> {
  const responses = await fetchWeatherApi("https://api.open-meteo.com/v1/forecast", {
    latitude,
    longitude,
    current: ["temperature_2m", "relative_humidity_2m", "apparent_temperature", "precipitation", "rain", "weather_code", "wind_speed_10m", "wind_gusts_10m"],
    hourly: ["temperature_2m", "relative_humidity_2m", "dew_point_2m", "precipitation_probability", "precipitation", "rain", "wind_speed_10m", "et0_fao_evapotranspiration", "soil_moisture_0_to_1cm", "soil_moisture_1_to_3cm"],
    daily: ["weather_code", "temperature_2m_max", "temperature_2m_min", "precipitation_sum", "precipitation_probability_max", "et0_fao_evapotranspiration", "wind_speed_10m_max"],
    forecast_days: 7,
    timezone: "Asia/Kolkata",
  });
  const res = responses[0];
  const utcOffsetSeconds = res.utcOffsetSeconds();
  const current = res.current()!;
  const hourly = res.hourly()!;
  const daily = res.daily()!;
  const range = (start: number, stop: number, step: number) =>
    Array.from({ length: (stop - start) / step }, (_, i) => start + i * step);
  const hourlyTimes = range(Number(hourly.time()), Number(hourly.timeEnd()), hourly.interval()).map(
    (t) => new Date((t + utcOffsetSeconds) * 1000).toISOString().slice(0, 16)
  );
  const dailyTimes = range(Number(daily.time()), Number(daily.timeEnd()), daily.interval()).map(
    (t) => new Date((t + utcOffsetSeconds) * 1000).toISOString().slice(0, 10)
  );
  return {
    current: {
      temperature_2m: current.variables(0)!.value(),
      relative_humidity_2m: current.variables(1)!.value(),
      apparent_temperature: current.variables(2)!.value(),
      precipitation: current.variables(3)!.value(),
      rain: current.variables(4)!.value(),
      weather_code: current.variables(5)!.value(),
      wind_speed_10m: current.variables(6)!.value(),
      wind_gusts_10m: current.variables(7)!.value(),
    },
    hourly: {
      time: hourlyTimes,
      temperature_2m: Array.from(hourly.variables(0)!.valuesArray()!),
      relative_humidity_2m: Array.from(hourly.variables(1)!.valuesArray()!),
      dew_point_2m: Array.from(hourly.variables(2)!.valuesArray()!),
      precipitation_probability: Array.from(hourly.variables(3)!.valuesArray()!),
      precipitation: Array.from(hourly.variables(4)!.valuesArray()!),
      rain: Array.from(hourly.variables(5)!.valuesArray()!),
      wind_speed_10m: Array.from(hourly.variables(6)!.valuesArray()!),
      et0_fao_evapotranspiration: Array.from(hourly.variables(7)!.valuesArray()!),
      soil_moisture_0_to_1cm: Array.from(hourly.variables(8)!.valuesArray()!),
      soil_moisture_1_to_3cm: Array.from(hourly.variables(9)!.valuesArray()!),
    },
    daily: {
      time: dailyTimes,
      weather_code: Array.from(daily.variables(0)!.valuesArray()!),
      temperature_2m_max: Array.from(daily.variables(1)!.valuesArray()!),
      temperature_2m_min: Array.from(daily.variables(2)!.valuesArray()!),
      precipitation_sum: Array.from(daily.variables(3)!.valuesArray()!),
      precipitation_probability_max: Array.from(daily.variables(4)!.valuesArray()!),
      et0_fao_evapotranspiration: Array.from(daily.variables(5)!.valuesArray()!),
      wind_speed_10m_max: Array.from(daily.variables(6)!.valuesArray()!),
    },
  };
}

export async function fetchWeatherAdvisory(input: WeatherAdvisoryInput) {
  const location = await resolveAdvisoryLocation(input);
  const { latitude, longitude, isDefaultLocation } = await resolveWeatherCoordinates({
    district: location.district,
    state: location.state,
  });
  const { data, lastUpdated, stale } = await loadForecast(latitude, longitude);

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

  data.hourly.time.forEach((time: string, index: number) => {

    const humidity = data.hourly.relative_humidity_2m[index];

    if (humidity === null || humidity === undefined) return;

    const date = time.slice(0, 10);

    humidityByDate.set(date, [...(humidityByDate.get(date) ?? []), humidity]);

  });



  const forecast: ForecastDay[] = data.daily.time.map((date: string, index: number) => {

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
    humidity: data.current.relative_humidity_2m ?? null,
    apparentTemp: data.current.apparent_temperature ?? null,
    windSpeed: data.current.wind_speed_10m ?? null,
    windGusts: data.current.wind_gusts_10m ?? null,
    precipitation: data.current.precipitation ?? null,
    rainChanceToday: (data.daily as any).precipitation_probability_max?.[0] ?? null,
    et0Today: (data.daily as any).et0_fao_evapotranspiration?.[0] ?? null,
    soilMoistureSurface: (data.hourly as any).soil_moisture_0_to_1cm?.[0] ?? null,
    forecast7Days: data.daily.time.map((date: string, i: number) => ({
      date,
      weatherCode: data.daily.weather_code[i],
      tempMaxC: data.daily.temperature_2m_max[i],
      tempMinC: data.daily.temperature_2m_min[i],
      precipitationSumMm: data.daily.precipitation_sum[i],
      rainChancePct: (data.daily as any).precipitation_probability_max?.[i] ?? null,
    })),
    alerts: (() => {
      const list: Array<{ type: "rain" | "wind" | "disease" | "irrigation"; severity: "info" | "warning"; message: string }> = [];
      const rainProb = (data.daily as any).precipitation_probability_max?.[0] ?? 0;
      const wind = data.current.wind_speed_10m ?? 0;
      const hum = data.current.relative_humidity_2m ?? 0;
      const temp = data.current.temperature_2m ?? 0;
      const et0 = (data.daily as any).et0_fao_evapotranspiration?.[0] ?? 0;
      if (rainProb >= 60) {
        list.push({ type: "rain", severity: "warning", message: "High chance of rain today — pause pesticide spraying and check field drainage." });
      }
      if (wind > 15) {
        list.push({ type: "wind", severity: "warning", message: "Windy conditions — avoid foliar spraying to prevent chemical drift." });
      }
      if (hum > 80 && temp >= 20 && temp <= 30) {
        list.push({ type: "disease", severity: "warning", message: "High humidity — monitor crops closely for blight, mildew, or leaf spot." });
      }
      if (et0 > 5) {
        list.push({ type: "irrigation", severity: "info", message: "High water loss today — schedule drip or light irrigation." });
      }
      return list;
    })(),
    location: {
      district: location.district,
      state: location.state,
      source: location.source,
      farmerId: location.farmerId,
      farmerName: location.farmerName,
      crops: location.crops,
      weatherCrops: matchWeatherCrops(location.crops),
    },
    isDefaultLocation,
    isStale: stale,
    lastUpdated,

    disclaimer:

      "Forecast-based prototype guidance only; this is not an official IMD warning. Confirm crop-specific actions with local agricultural guidance.",

    generatedAt: new Date().toISOString(),

  };

}



/**
 * Live "now" weather for the active farmer, using the district stored in
 * Supabase (`farmers.district`) as the location.
 */
export async function fetchCurrentWeatherForFarmer(farmerId?: number) {
  const location = await getFarmerWeatherLocation(farmerId);
  const { latitude, longitude, isDefaultLocation } = await resolveWeatherCoordinates({
    district: location.district,
    state: location.state,
  });
  const cacheKey = `current:${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cachedEntry = currentWeatherCache.get(cacheKey);

  const build = (data: {
    tempC: number;
    weatherCode: number;
    humidityPercent: number | null;
    rainMm: number;
    windKmph: number;
  }, lastUpdated: string, isStale: boolean) => ({
    ...data,
    location: {
      district: location.district,
      state: location.state,
      source: location.source,
      farmerId: location.farmerId,
      farmerName: location.farmerName,
      crops: location.crops,
      weatherCrops: matchWeatherCrops(location.crops),
    },
    isDefaultLocation,
    isStale,
    lastUpdated,
    source: "Open-Meteo forecast",
    generatedAt: new Date().toISOString(),
  });

  if (cachedEntry && Date.now() - cachedEntry.timestamp < WEATHER_CACHE_TTL_MS) {
    return build(cachedEntry.data, cachedEntry.lastUpdated, false);
  }

  try {
    const responses = await fetchWeatherApi("https://api.open-meteo.com/v1/forecast", {
      latitude,
      longitude,
      current: ["temperature_2m", "weather_code", "relative_humidity_2m", "precipitation", "wind_speed_10m"],
      forecast_days: 1,
      timezone: "Asia/Kolkata",
    });
    const current = responses[0].current()!;
    const data = {
      tempC: current.variables(0)!.value(),
      weatherCode: current.variables(1)!.value(),
      humidityPercent: current.variables(2)!.value(),
      rainMm: current.variables(3)!.value(),
      windKmph: current.variables(4)!.value(),
    };
    const lastUpdated = new Date().toISOString();
    currentWeatherCache.set(cacheKey, { data, timestamp: Date.now(), lastUpdated });
    return build(data, lastUpdated, false);
  } catch (err) {
    if (cachedEntry) {
      return build(cachedEntry.data, cachedEntry.lastUpdated, true);
    }
    throw err;
  }
}

export const cropAdvisoryRouter = router({
  /** Farmer's stored location (Supabase `farmers.district`) used for weather. */
  location: publicProcedure
    .input(z.object({ farmerId: z.number().int().positive().optional() }).optional())
    .query(async ({ input }) => {
      const location = await getFarmerWeatherLocation(input?.farmerId);
      return { ...location, weatherCrops: matchWeatherCrops(location.crops) };
    }),

  /** Live current weather for the farmer's Supabase district. */
  current: publicProcedure
    .input(z.object({ farmerId: z.number().int().positive().optional() }).optional())
    .query(async ({ input }) => {
      try {
        return await fetchCurrentWeatherForFarmer(input?.farmerId);
      } catch (err) {
        throw toWeatherError(err);
      }
    }),

  advisory: publicProcedure
    .input(advisoryInputSchema)
    .query(async ({ input }) => {
      try {
        return await fetchWeatherAdvisory(input);
      } catch (err) {
        throw toWeatherError(err);
      }
    }),
});

