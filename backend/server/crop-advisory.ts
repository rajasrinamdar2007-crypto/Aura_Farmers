import { z } from "zod";



const cropRulesJson = {
  crops: {
    onion: {
      name: "Onion",
      stages: [
        { id: "sowing", label: "Transplanting / Nursery" },
        { id: "vegetative", label: "Vegetative Growth" },
        { id: "flowering", label: "Bulb Development" },
        { id: "maturity", label: "Harvest & Curing" },
      ],
      rules: [
        {
          id: "onion_purple_blotch_humidity",
          stages: ["vegetative", "flowering"],
          when: { humidity_min: 75, tmax_min: 20 },
          advice: {
            category: "Disease Prevention",
            priority: "high",
            action: "Monitor onion foliage for Purple Blotch & Stemphylium blight",
            message: "High humidity (>75%) and warm temperatures accelerate Purple Blotch on onion leaves. Ensure field drainage and inspect tips for water-soaked lesions.",
            reason: "Relative humidity reaches >=75% in the 3-day forecast.",
          },
        },
        {
          id: "onion_harvest_rain",
          stages: ["maturity"],
          when: { rain_mm_min: 4 },
          advice: {
            category: "Harvest Protection",
            priority: "high",
            action: "Delay onion uprooting or cover harvested bulbs",
            message: "Rain during bulb maturity/curing increases neck rot and storage losses. Harvest only during dry windows and keep bulbs under ventilated shade.",
            reason: "Rain >=4mm forecast during maturity stage.",
          },
        },
      ],
    },
    grape: {
      name: "Grape",
      stages: [
        { id: "sowing", label: "Pruning" },
        { id: "vegetative", label: "Shoot & Canopy Growth" },
        { id: "flowering", label: "Flowering & Berry Set" },
        { id: "maturity", label: "Ripening & Harvest" },
      ],
      rules: [
        {
          id: "grape_downy_mildew",
          stages: ["vegetative", "flowering"],
          when: { humidity_min: 72 },
          advice: {
            category: "Fungal Advisory",
            priority: "high",
            action: "Inspect grapevine leaves for Downy & Powdery Mildew",
            message: "Morning humidity above 72% promotes downy mildew sporulation on tender shoots and bunches. Open canopy air-flow and follow KVK spray schedule.",
            reason: "Forecast humidity >=72% in vineyard microclimate.",
          },
        },
      ],
    },
    rice: {
      name: "Rice",
      stages: [
        { id: "sowing", label: "Nursery / Transplanting" },
        { id: "vegetative", label: "Tillering" },
        { id: "flowering", label: "Panicle / Flowering" },
        { id: "maturity", label: "Grain Filling / Harvest" },
      ],
      rules: [
        {
          id: "rice_dry_spell_irrigation",
          stages: ["sowing", "vegetative", "flowering"],
          when: { rain_mm_max_next3days: 3, tmax_min: 28 },
          advice: {
            category: "Irrigation",
            priority: "medium",
            action: "Maintain 2-5 cm standing water in paddy bunds",
            message: "Low rainfall (<3mm over 3 days) with warm daytime highs can stress tillering or panicle initiation. Schedule shallow protective irrigation.",
            reason: "Cumulative 3-day rain <=3mm and max temp >=28C.",
          },
        },
      ],
    },
    cotton: {
      name: "Cotton",
      stages: [
        { id: "sowing", label: "Sowing & Emergence" },
        { id: "vegetative", label: "Vegetative & Squaring" },
        { id: "flowering", label: "Flowering & Boll Formation" },
        { id: "maturity", label: "Boll Opening & Picking" },
      ],
      rules: [
        {
          id: "cotton_sucking_pest_warm",
          stages: ["vegetative", "flowering"],
          when: { humidity_min: 65, tmax_min: 26 },
          advice: {
            category: "Pest Watch",
            priority: "medium",
            action: "Scout undersides of cotton leaves for aphids, jassids & whitefly",
            message: "Warm humid spells encourage sucking pests. Install yellow sticky traps before considering chemical sprays.",
            reason: "Humidity >=65% and max temp >=26C.",
          },
        },
      ],
    },
  },
  weather_rules: [
    {
      id: "general_heavy_rain_drainage",
      when: { rain_mm_min: 15 },
      advice: {
        category: "Waterlogging Alert",
        priority: "high",
        action: "Clear field drainage channels and pause pesticide spraying",
        message: "Moderate to heavy rain (>=15mm) can wash away foliar sprays and waterlog root zones. Postpone spraying until foliage dries.",
        reason: "Daily rainfall >=15mm in forecast.",
      },
    },
    {
      id: "general_high_wind_no_spray",
      when: { wind_kmph_min: 18 },
      advice: {
        category: "Spray Drift Warning",
        priority: "medium",
        action: "Avoid daytime spraying when winds exceed 18 km/h",
        message: "Strong wind gusts cause uneven chemical drift and wasted spray. Spray early morning when winds are calm.",
        reason: "Peak wind speed >=18 km/h forecast.",
      },
    },
    {
      id: "general_heat_moisture_stress",
      when: { tmax_min: 35, rain_mm_max_next3days: 2 },
      advice: {
        category: "Heat & Moisture Stress",
        priority: "medium",
        action: "Irrigate during cool morning/evening hours and apply mulch",
        message: "High temperatures (>=35C) with dry weather increase evapotranspiration. Avoid midday flood irrigation.",
        reason: "Max temperature >=35C with dry 3-day outlook.",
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

const WEATHER_CACHE_TTL_MS = 20 * 60 * 1000;
const weatherForecastCache = new Map<string, { data: any; timestamp: number; lastUpdated: string }>();

async function resolveWeatherCoordinates(input: { district?: string; state?: string; latitude?: number; longitude?: number }): Promise<{ latitude: number; longitude: number; isDefaultLocation: boolean }> {
  if (typeof input.latitude === "number" && typeof input.longitude === "number") {
    return { latitude: input.latitude, longitude: input.longitude, isDefaultLocation: false };
  }
  const district = input.district?.trim();
  const state = input.state?.trim();
  const query = [district, state, "India"].filter(Boolean).join(", ");
  if (!query) return { latitude: 19.9975, longitude: 73.7898, isDefaultLocation: true };
  const normalized = (district || "").toLowerCase();
  const staticMatch = MAHARASHTRA_DISTRICT_COORDS[normalized];
  if (staticMatch) {
    return { ...staticMatch, isDefaultLocation: false };
  }
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", district || query);
  url.searchParams.set("count", "5");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");
  const response = await fetch(url.toString(), { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Location lookup failed (${response.status})`);
  const payload = geocodingResponseSchema.parse(await response.json());
  const results = payload.results ?? [];
  const match = results.find((r)=>r.country_code==="IN" && (!state || (r.admin1||"").toLowerCase().includes(state.toLowerCase()) || (r.admin2||"").toLowerCase().includes(state.toLowerCase()))) || results.find((r)=>r.country_code==="IN") || results[0];
  if (!match) throw new Error(`Could not resolve location for ${query}`);
  return { latitude: match.latitude, longitude: match.longitude, isDefaultLocation: false };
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

    : cropRuleSet;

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

  const { latitude, longitude, isDefaultLocation } = await resolveWeatherCoordinates(input);
  const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}:${input.crop}:${input.stage ?? "all"}`;
  const cachedEntry = weatherForecastCache.get(cacheKey);
  if (cachedEntry && Date.now() - cachedEntry.timestamp < WEATHER_CACHE_TTL_MS) {
    return { ...cachedEntry.data, isDefaultLocation, isStale: false, lastUpdated: cachedEntry.lastUpdated };
  }

  const params = new URLSearchParams({

    latitude: String(latitude),

    longitude: String(longitude),

    current:

      "temperature_2m,weather_code,relative_humidity_2m,precipitation,wind_speed_10m",

    daily:

      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max",

    hourly: "relative_humidity_2m,precipitation_probability,precipitation,soil_moisture_0_to_7cm",

    forecast_days: "3",

    timezone: "Asia/Kolkata",

  });

  let response: Response;
  try {
    response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
    if (!response.ok) throw new Error(`Weather forecast request failed (${response.status}).`);
  } catch (err) {
    if (cachedEntry) {
      return { ...cachedEntry.data, isDefaultLocation, isStale: true, lastUpdated: cachedEntry.lastUpdated };
    }
    throw err;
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
    isDefaultLocation,
    isStale: false,
    lastUpdated: new Date().toISOString(),

    disclaimer:

      "Forecast-based prototype guidance only; this is not an official IMD warning. Confirm crop-specific actions with local agricultural guidance.",

    generatedAt: new Date().toISOString(),

  };

}



async function fetchFarmerLocationFromSupabase(farmerId?: number): Promise<{ district?: string; state?: string }> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return {};
  const filter = typeof farmerId === "number" ? `id=eq.${farmerId}&` : "";
  try {
    const res = await fetch(`${url}/rest/v1/farmers?${filter}select=district,state&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
    if (!res.ok) return {};
    const rows = (await res.json()) as Array<{ district?: string | null; state?: string | null }>;
    return { district: rows[0]?.district ?? undefined, state: rows[0]?.state ?? undefined };
  } catch { return {}; }
}

export const cropAdvisoryRouter = router({
  advisory: publicProcedure
    .input(advisoryInputSchema.extend({ farmerId: z.number().optional() }))
    .query(async ({ input }) => {
      let { district, state } = input;
      if (input.farmerId || !district) {
        const sbLoc = await fetchFarmerLocationFromSupabase(input.farmerId);
        district = sbLoc.district || district;
        state = sbLoc.state || state;
      }
      return fetchWeatherAdvisory({ ...input, district, state });
    }),
});

