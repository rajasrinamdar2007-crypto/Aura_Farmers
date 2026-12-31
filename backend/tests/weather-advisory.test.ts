import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

/**
 * Weather advisory checks:
 *  - the location always comes from the farmer's Supabase `farmers.district`
 *  - that location is what actually drives the Open-Meteo forecast request
 *  - fallbacks (local mirror -> client district) and geocoding still work
 *  - the forecast cache never leaks one crop's payload into another crop
 *  - stale forecasts are served instead of failing the screen
 */

vi.mock("openmeteo", () => ({ fetchWeatherApi: vi.fn() }));
vi.mock("../server/dataStore", () => ({ dataStore: { getFarmer: vi.fn() } }));

type Caller = ReturnType<
  (typeof import("../server/routers"))["appRouter"]["createCaller"]
>;

async function loadModules() {
  vi.resetModules();
  const { appRouter } = await import("../server/routers");
  const { fetchWeatherApi } = await import("openmeteo");
  const { dataStore } = await import("../server/dataStore");
  (fetchWeatherApi as unknown as Mock).mockReset();
  return {
    caller: appRouter.createCaller({ req: {} as any, res: {} as any, user: null }) as Caller,
    fetchWeatherApi: fetchWeatherApi as unknown as Mock,
    getFarmer: dataStore.getFarmer as unknown as Mock,
  };
}

const supabaseFarmer = (overrides: Record<string, unknown> = {}) => ({
  id: 7,
  full_name: "Suresh Patilkulkarni",
  district: "Yavatmal",
  state: "Maharashtra",
  ...overrides,
});

function stubFetch(
  opts: { farmers?: unknown[]; geocode?: { results?: unknown[] } } = {},
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/rest/v1/farmers")) return Response.json(opts.farmers ?? []);
    if (url.includes("geocoding-api.open-meteo.com")) {
      return Response.json(opts.geocode ?? { results: [] });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Shape returned by openmeteo's fetchWeatherApi (values read positionally). */
function makeForecastResponse(currentValues = [28, 65, 30, 0.2, 0.2, 2, 8, 12]) {
  const utcOffsetSeconds = 19800; // Asia/Kolkata
  const hourlyStart = 1767139200;
  const dailyStart = 1767139200;
  const hourlyValues = Array.from({ length: 10 }, (_, v) =>
    Array.from({ length: 48 }, (_, i) => 20 + v + i * 0.01),
  );
  const dailyValues = Array.from({ length: 7 }, (_, v) =>
    Array.from({ length: 7 }, (_, i) => 20 + v + i),
  );

  return {
    utcOffsetSeconds: () => utcOffsetSeconds,
    current: () => ({
      variables: (i: number) => ({ value: () => currentValues[i] }),
    }),
    hourly: () => ({
      time: () => BigInt(hourlyStart),
      timeEnd: () => BigInt(hourlyStart + 3600 * 48),
      interval: () => 3600,
      variables: (i: number) => ({ valuesArray: () => hourlyValues[i] }),
    }),
    daily: () => ({
      time: () => BigInt(dailyStart),
      timeEnd: () => BigInt(dailyStart + 86400 * 7),
      interval: () => 86400,
      variables: (i: number) => ({ valuesArray: () => dailyValues[i] }),
    }),
  };
}

function forecastParams(mock: Mock) {
  return mock.mock.calls[0]?.[1] as {
    latitude: number;
    longitude: number;
    forecast_days: number;
    timezone: string;
  };
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test-key");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("weather.location — farmer district from Supabase", () => {
  it("returns the district/state stored on the Supabase farmer row", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller } = await loadModules();

    const location = await caller.weather.location({ farmerId: 7 });

    expect(location).toMatchObject({
      farmerId: 7,
      farmerName: "Suresh Patilkulkarni",
      district: "Yavatmal",
      state: "Maharashtra",
      source: "supabase",
    });
  });

  it("queries Supabase with the requested farmer id", async () => {
    const fetchMock = stubFetch({ farmers: [supabaseFarmer()] });
    const { caller } = await loadModules();

    await caller.weather.location({ farmerId: 7 });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      "https://example.supabase.co/rest/v1/farmers?select=id,full_name,district,state,crops&id=eq.7&limit=1",
    );
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe("sb_secret_test-key");
    expect(headers.Authorization).toBe("Bearer sb_secret_test-key");
  });

  it("falls back to the local mirror when Supabase has no row", async () => {
    stubFetch({ farmers: [] });
    const { caller, getFarmer } = await loadModules();
    getFarmer.mockResolvedValue({
      id: 4,
      fullName: "Local Farmer",
      district: "Pune",
      state: "Maharashtra",
    });

    const location = await caller.weather.location({ farmerId: 4 });

    expect(location).toMatchObject({ district: "Pune", state: "Maharashtra", source: "local" });
  });

  it("uses the client district only when Supabase and local both have none", async () => {
    stubFetch({ farmers: [] });
    const { caller, fetchWeatherApi, getFarmer } = await loadModules();
    getFarmer.mockResolvedValue({ id: 5, fullName: "No District", district: "", state: "Maharashtra" });
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({
      crop: "onion",
      farmerId: 5,
      district: "Kolhapur",
      state: "Maharashtra",
    });

    expect(result.location).toMatchObject({ district: "Kolhapur", source: "client" });
    // Kolhapur is in the built-in district table, so no geocoding call is needed.
    expect(forecastParams(fetchWeatherApi).latitude).toBeCloseTo(16.705, 3);
    expect(result.isDefaultLocation).toBe(false);
  });
});

describe("weather.current — live weather for the Supabase district", () => {
  it("resolves coordinates from the Supabase district and returns live weather", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    // weather.current requests: temperature_2m, weather_code, humidity, precipitation, wind
    fetchWeatherApi.mockResolvedValue([makeForecastResponse([28, 2, 65, 0.2, 8])]);

    const current = await caller.weather.current({ farmerId: 7 });

    expect(current.location).toMatchObject({ district: "Yavatmal", source: "supabase" });
    expect(current.tempC).toBe(28);
    expect(current.weatherCode).toBe(2);
    expect(current.humidityPercent).toBe(65);
    expect(current.windKmph).toBe(8);
    expect(current.isStale).toBe(false);

    const params = forecastParams(fetchWeatherApi);
    expect(String(fetchWeatherApi.mock.calls[0][0])).toContain("api.open-meteo.com");
    expect(params.latitude).toBeCloseTo(20.3888, 3); // Yavatmal
    expect(params.longitude).toBeCloseTo(78.1204, 3);
    expect(params.forecast_days).toBe(1);
  });

  it("marks the payload stale and serves the cache when Open-Meteo fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T06:00:00Z"));
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse([28, 2, 65, 0.2, 8])]);

    const first = await caller.weather.current({ farmerId: 7 });
    expect(first.isStale).toBe(false);

    // The 20-minute cache expires and Open-Meteo starts failing.
    vi.setSystemTime(new Date("2026-01-01T06:25:00Z"));
    fetchWeatherApi.mockReset();
    fetchWeatherApi.mockRejectedValue(new Error("Hourly API request limit exceeded"));
    const second = await caller.weather.current({ farmerId: 7 });

    expect(second.isStale).toBe(true);
    expect(second.tempC).toBe(28);
    expect(second.lastUpdated).toBe(first.lastUpdated);
  });
});

describe("weather.advisory — forecast keyed on the Supabase location", () => {
  it("ignores a client district that disagrees with Supabase", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({
      crop: "rice",
      stage: "vegetative",
      farmerId: 7,
      district: "Pune",
      state: "Maharashtra",
    });

    expect(result.location).toMatchObject({ district: "Yavatmal", source: "supabase" });
    expect(forecastParams(fetchWeatherApi).latitude).toBeCloseTo(20.3888, 3);
    expect(result.crop).toBe("rice");
    expect(result.stage).toBe("vegetative");
    expect(result.forecast).toHaveLength(7);
    expect(result.forecast7Days).toHaveLength(7);
    expect(result.current.temperatureC).toBe(28);
    expect(result.isStale).toBe(false);
    expect(result.isDefaultLocation).toBe(false);
  });

  it("normalises 'Yavatmal District' onto the built-in district coordinates", async () => {
    const fetchMock = stubFetch({
      farmers: [supabaseFarmer({ district: "Nashik District" })],
    });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    await caller.weather.advisory({ crop: "rice", farmerId: 7 });

    const params = forecastParams(fetchWeatherApi);
    expect(params.latitude).toBeCloseTo(19.9975, 3); // Nashik
    expect(params.longitude).toBeCloseTo(73.7898, 3);
    const geocodingCalls = fetchMock.mock.calls.filter(([u]) =>
      String(u).includes("geocoding-api"),
    );
    expect(geocodingCalls).toHaveLength(0);
  });

  it("geocodes districts that are not in the Maharashtra table", async () => {
    stubFetch({
      farmers: [supabaseFarmer({ district: "Chikkamagaluru", state: "Karnataka" })],
      geocode: {
        results: [
          {
            name: "Chikkamagaluru",
            latitude: 13.3152,
            longitude: 75.7754,
            country_code: "IN",
            admin1: "Karnataka",
            admin2: "Chikkamagaluru District",
          },
        ],
      },
    });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({ crop: "grape", farmerId: 7 });

    const params = forecastParams(fetchWeatherApi);
    expect(params.latitude).toBeCloseTo(13.3152, 4);
    expect(params.longitude).toBeCloseTo(75.7754, 4);
    expect(result.location.district).toBe("Chikkamagaluru");
    expect(result.isDefaultLocation).toBe(false);
  });

  it("keeps each crop's payload separate while reusing one forecast fetch", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const rice = await caller.weather.advisory({ crop: "rice", farmerId: 7 });
    const onion = await caller.weather.advisory({ crop: "onion", farmerId: 7 });

    expect(rice.crop).toBe("rice");
    expect(rice.cropName).toBe("Rice");
    expect(onion.crop).toBe("onion");
    expect(onion.cropName).toBe("Onion");
    expect(onion.current.temperatureC).toBe(28);
    expect(fetchWeatherApi).toHaveBeenCalledTimes(1);
  });

  it("falls back to the last known forecast when Open-Meteo fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-01-01T06:00:00Z"));
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const fresh = await caller.weather.advisory({ crop: "cotton", farmerId: 7 });
    expect(fresh.isStale).toBe(false);

    vi.setSystemTime(new Date("2026-01-01T06:25:00Z"));
    fetchWeatherApi.mockReset();
    fetchWeatherApi.mockRejectedValue(new Error("Hourly API request limit exceeded"));
    const stale = await caller.weather.advisory({ crop: "cotton", farmerId: 7 });

    expect(stale.isStale).toBe(true);
    expect(stale.forecast).toHaveLength(7);
    expect(stale.current.temperatureC).toBe(28);
    expect(stale.lastUpdated).toBe(fresh.lastUpdated);
  });

  it("turns the forecast into concrete farmer actions", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({
      crop: "rice",
      stage: "vegetative",
      farmerId: 7,
    });

    const ids = result.advisories.map((advisory: { id: string }) => advisory.id);
    expect(ids).toContain("no-spray-in-rain"); // fixture day has 23mm+ rain
    expect(ids).toContain("no-spray-in-wind"); // fixture day has 26 km/h wind
    expect(result.cropStages.map((stage: { id: string }) => stage.id)).toEqual([
      "sowing",
      "vegetative",
      "flowering",
      "maturity",
    ]);
    expect(result.stageLabel).toBe("Vegetative");
    expect(result.cropSpecificRulesAvailable).toBe(true);
    for (const advisory of result.advisories) {
      expect(advisory.message.length).toBeGreaterThan(10);
      expect(advisory.reason.length).toBeGreaterThan(10);
      expect(["high", "medium", "low"]).toContain(advisory.priority);
    }
    // Highest priority actions must be listed first.
    const priorities = result.advisories.map((a: { priority: string }) => a.priority);
    expect(priorities).toEqual([...priorities].sort((a, b) => ["high", "medium", "low"].indexOf(a) - ["high", "medium", "low"].indexOf(b)));
  });

  it("derives farm alerts from the forecast thresholds", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({ crop: "rice", farmerId: 7 });

    const types = result.alerts.map((alert: { type: string }) => alert.type);
    expect(types).toContain("irrigation"); // et0 > 5 mm/day in the fixture
    expect(types).not.toContain("rain"); // 24% rain chance in the fixture
  });

  it("rejects an unknown crop instead of silently fetching weather", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();

    await expect(
      caller.weather.advisory({ crop: "banana", farmerId: 7 } as never),
    ).rejects.toThrow();
    expect(fetchWeatherApi).not.toHaveBeenCalled();
  });

  it("only exposes location metadata, never the raw farmer row", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({ crop: "rice", farmerId: 7 });
    const serialized = JSON.stringify(result);

    expect(Object.keys(result.location).sort()).toEqual([
      "crops",
      "district",
      "farmerId",
      "farmerName",
      "source",
      "state",
      "weatherCrops",
    ]);
    expect(serialized).not.toMatch(/aadhaar|bank_account|mobileNumber|pinCode/i);
  });
});

describe("location resolution edge cases", () => {
  it("maps a division name (Vidarbha) onto a representative centre", async () => {
    const fetchMock = stubFetch({ farmers: [supabaseFarmer({ district: "Vidarbha" })] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({ crop: "rice", farmerId: 7 });

    const params = forecastParams(fetchWeatherApi);
    expect(params.latitude).toBeCloseTo(20.9374, 3); // Amravati, Vidarbha
    expect(params.longitude).toBeCloseTo(77.7796, 3);
    expect(result.isDefaultLocation).toBe(false);
    expect(result.location.district).toBe("Vidarbha");
    expect(
      fetchMock.mock.calls.filter(([u]) => String(u).includes("geocoding")),
    ).toHaveLength(0);
  });

  it("falls back to the default station instead of failing when nothing resolves", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    stubFetch({
      farmers: [supabaseFarmer({ district: "Atlantis", state: "Maharashtra" })],
      geocode: { results: [] },
    });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({ crop: "rice", farmerId: 7 });

    expect(result.isDefaultLocation).toBe(true);
    expect(result.location.district).toBe("Atlantis");
    expect(forecastParams(fetchWeatherApi).latitude).toBeCloseTo(19.9975, 3);
    expect(result.forecast).toHaveLength(7);
  });

  it("turns Open-Meteo rate limits into an actionable error message", async () => {
    stubFetch({ farmers: [supabaseFarmer()] });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockRejectedValue(
      new Error("Hourly API request limit exceeded. Please try again in the next hour."),
    );

    await expect(caller.weather.current({ farmerId: 7 })).rejects.toThrow(/rate-limited/i);
    await expect(caller.weather.advisory({ crop: "rice", farmerId: 7 })).rejects.toThrow(
      /rate-limited/i,
    );
    await expect(caller.weather.current({ farmerId: 7 })).rejects.toThrow(
      /try again in a few minutes/i,
    );
  });
});

describe("weather crop options — only crops the farmer grows", () => {
  it("orders the farmer's crops by area sown (main crop first)", async () => {
    stubFetch({
      farmers: [
        supabaseFarmer({
          crops: [
            { cropName: "Grape", areaHa: 0.6, season: "perennial" },
            { cropName: "Onion", areaHa: 1.2, season: "rabi" },
          ],
        }),
      ],
    });
    const { caller } = await loadModules();

    const location = await caller.weather.location({ farmerId: 7 });

    expect(location.crops).toEqual(["Onion", "Grape"]);
    expect(location.weatherCrops).toEqual(["onion", "grape"]);
  });

  it("maps crop aliases like 'Paddy/Rice' onto the advisory crop id", async () => {
    stubFetch({
      farmers: [supabaseFarmer({ crops: [{ cropName: "Paddy/Rice", areaHa: 0.5 }] })],
    });
    const { caller } = await loadModules();

    const location = await caller.weather.location({ farmerId: 7 });

    expect(location.crops).toEqual(["Paddy/Rice"]);
    expect(location.weatherCrops).toEqual(["rice"]);
  });

  it("splits comma-joined names and reports crops that have no advisory rules", async () => {
    stubFetch({
      farmers: [supabaseFarmer({ crops: [{ cropName: "Soybean,Sugarcane", areaHa: 0.5 }] })],
    });
    const { caller } = await loadModules();

    const location = await caller.weather.location({ farmerId: 7 });

    expect(location.crops).toEqual(["Soybean", "Sugarcane"]);
    expect(location.weatherCrops).toEqual([]); // UI falls back to the full list
  });

  it("exposes the sown crops on the advisory payload", async () => {
    stubFetch({
      farmers: [supabaseFarmer({ crops: [{ cropName: "Cotton", areaHa: 0.85, season: "kharif" }] })],
    });
    const { caller, fetchWeatherApi } = await loadModules();
    fetchWeatherApi.mockResolvedValue([makeForecastResponse()]);

    const result = await caller.weather.advisory({ crop: "cotton", farmerId: 7 });

    expect(result.location.crops).toEqual(["Cotton"]);
    expect(result.location.weatherCrops).toEqual(["cotton"]);
  });

  it("returns no crops for the default location fallback", async () => {
    stubFetch({ farmers: [] });
    const { caller, getFarmer } = await loadModules();
    getFarmer.mockResolvedValue(null);

    const location = await caller.weather.location({ farmerId: 99 });

    expect(location.source).toBe("default");
    expect(location.crops).toEqual([]);
    expect(location.weatherCrops).toEqual([]);
  });
});
