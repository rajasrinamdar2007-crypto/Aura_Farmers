import { afterEach, describe, expect, it, vi } from "vitest";

import {
  evaluateWeatherAdvisories,
  fetchWeatherAdvisory,
  type ForecastDay,
} from "../server/crop-advisory";
import { getFarmerGreeting } from "../constants/app-data";
import { describeWeatherCode, resolveWeatherCoordinates } from "../lib/weather";
import { localizeWeatherAdvisory } from "../lib/weather-advisory-localization";
import {
  localizeAutofillValue,
  localizeCanonicalField,
  localizeMappingSource,
  localizeSchemeName,
  localizeSchemeTag,
  localizeUiText,
} from "../constants/localization";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("localized farmer and weather text", () => {
  it("uses the active farmer's name in the selected language", () => {
    expect(getFarmerGreeting("हिंदी", "Asha Devi")).toBe("नमस्ते, Asha");
    expect(getFarmerGreeting("मराठी", "   ")).toBe("नमस्कार, शेतकरी");
    expect(getFarmerGreeting("हिंदी", "Farmer")).toBe("नमस्ते, किसान");
  });

  it("translates weather conditions and advisory details", () => {
    expect(describeWeatherCode(95, "हिंदी")).toBe("आंधी-तूफ़ान");
    expect(describeWeatherCode(63, "मराठी")).toBe("पाऊस");

    const advisory = localizeWeatherAdvisory(
      {
        id: "weather_heavy_rain",
        category: "Rain & drainage",
        priority: "high" as const,
        action: "Check drainage",
        message: "Heavy rain is forecast.",
        reason: "Forecast rainfall >= 30 mm.",
        forecastDates: ["2026-12-18"],
      },
      "हिंदी",
    );

    expect(advisory.category).toBe("बारिश और जल निकासी");
    expect(advisory.message).toContain("भारी बारिश");
    expect(advisory.forecastDates).toEqual(["2026-12-18"]);
  });

  it("translates autofill labels, status hints, and seeded scheme details", () => {
    expect(localizeSchemeTag("Farmer ID", "हिंदी")).toBe("किसान पहचान-पत्र");
    expect(localizeUiText("Review profile before Autofill", "मराठी")).toBe(
      "ऑटोफिलपूर्वी प्रोफाइल तपासा",
    );
    expect(localizeUiText("Sign In as Farmer", "हिंदी")).toBe(
      "किसान के रूप में साइन इन",
    );
    expect(
      localizeSchemeName(
        "मृदा आरोग्य पत्रिका (Soil Health Card) योजना",
        "मराठी",
      ),
    ).toBe("मृदा आरोग्य पत्रिका (मृदा आरोग्य कार्ड) योजना");
    expect(
      localizeCanonicalField("personal.full_name", "मराठी"),
    ).toBe("अर्जदार / शेतकऱ्याचे पूर्ण नाव");
    expect(localizeMappingSource("label_alias", "हिंदी")).toBe(
      "फ़ील्ड नाम से मिलान",
    );
    expect(localizeAutofillValue("personal.gender", "male", "मराठी")).toBe(
      "पुरुष",
    );
  });
});

function forecastDay(overrides: Partial<ForecastDay> = {}): ForecastDay {
  return {
    date: "2026-12-18",
    weatherCode: 0,
    minTempC: 20,
    maxTempC: 30,
    rainMm: 0,
    maxWindKmph: 5,
    maxHumidityPercent: 50,
    ...overrides,
  };
}

describe("evaluateWeatherAdvisories", () => {
  it("returns general weather actions for rain, wind, and heat", () => {
    const advisories = evaluateWeatherAdvisories("onion", undefined, [
      forecastDay({ rainMm: 35, maxWindKmph: 18, maxTempC: 39 }),
    ]);

    expect(advisories.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        "weather_heavy_rain",
        "weather_rain_spray",
        "weather_wind_spray",
        "weather_heat_stress",
      ]),
    );
  });

  it("only evaluates crop rules for the selected crop stage", () => {
    const forecast = [forecastDay({ rainMm: 35 })];

    const sowingAdvice = evaluateWeatherAdvisories("rice", "sowing", forecast);
    const floweringAdvice = evaluateWeatherAdvisories(
      "rice",
      "flowering",
      forecast,
    );

    expect(sowingAdvice.map(({ id }) => id)).toContain(
      "rice_heavy_rain_sowing",
    );
    expect(floweringAdvice.map(({ id }) => id)).not.toContain(
      "rice_heavy_rain_sowing",
    );
  });

  it("applies the dry-spell rule to the three-day rainfall total", () => {
    const advisories = evaluateWeatherAdvisories("cotton", "vegetative", [
      forecastDay({ date: "2026-12-18", maxTempC: 36, rainMm: 0 }),
      forecastDay({ date: "2026-12-19", maxTempC: 34, rainMm: 1 }),
      forecastDay({ date: "2026-12-20", maxTempC: 35, rainMm: 0 }),
    ]);

    expect(advisories.map(({ id }) => id)).toContain("weather_hot_dry_spell");
  });

  it("does not return crop-specific advice until a supported crop stage is selected", () => {
    const advisories = evaluateWeatherAdvisories("grape", undefined, [
      forecastDay({ rainMm: 0 }),
    ]);

    expect(advisories.map(({ id }) => id)).not.toContain(
      "rice_heavy_rain_sowing",
    );
    expect(advisories.map(({ id }) => id)).not.toContain("cotton_waterlogging");
  });

  it("resolves the requested Indian district and state", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              name: "Nearby town",
              latitude: 21.3,
              longitude: 79.1,
              country_code: "IN",
              admin1: "Maharashtra",
              admin2: "Nagpur",
            },
            {
              name: "Nagpur",
              latitude: 21.14631,
              longitude: 79.08491,
              country_code: "IN",
              admin1: "Maharashtra",
              admin2: "Nagpur",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      resolveWeatherCoordinates({
        district: "Nagpur",
        state: "Maharashtra",
      }),
    ).resolves.toEqual({ latitude: 21.14631, longitude: 79.08491 });

    const geocodingUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(geocodingUrl.searchParams.get("name")).toBe(
      "Nagpur, Maharashtra, India",
    );
    expect(geocodingUrl.searchParams.get("countryCode")).toBe("IN");
  });

  it("rejects a result from a different district instead of using it", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              name: "Pune",
              latitude: 18.51957,
              longitude: 73.85535,
              country_code: "IN",
              admin1: "Maharashtra",
              admin2: "Pune",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      resolveWeatherCoordinates({
        district: "Nashik",
        state: "Maharashtra",
      }),
    ).rejects.toThrow("Could not find weather coordinates for Nashik");
  });

  it("fetches and combines current weather with a three-day forecast", async () => {
    const geocodingPayload = {
      results: [
        {
          name: "Nashik",
          latitude: 19.99727,
          longitude: 73.79096,
          country_code: "IN",
          admin1: "Maharashtra",
          admin2: "Nashik",
        },
      ],
    };
    const payload = {
      current: {
        temperature_2m: 29.4,
        weather_code: 3,
        relative_humidity_2m: 68,
        precipitation: 0.2,
        wind_speed_10m: 8,
      },
      daily: {
        time: ["2026-12-18", "2026-12-19", "2026-12-20"],
        weather_code: [3, 95, 0],
        temperature_2m_max: [29, 31, 32],
        temperature_2m_min: [20, 21, 22],
        precipitation_sum: [0, 34, 0],
        wind_speed_10m_max: [8, 11, 6],
      },
      hourly: {
        time: ["2026-12-18T12:00", "2026-12-19T12:00", "2026-12-20T12:00"],
        relative_humidity_2m: [68, 84, 55],
      },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(geocodingPayload), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(payload), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchWeatherAdvisory({
      crop: "onion",
      district: "Nashik",
      state: "Maharashtra",
    });

    const forecastUrl = new URL(String(fetchMock.mock.calls[1][0]));
    expect(forecastUrl.searchParams.get("latitude")).toBe("19.99727");
    expect(forecastUrl.searchParams.get("longitude")).toBe("73.79096");
    expect(result.current.temperatureC).toBe(29.4);
    expect(result.forecast).toHaveLength(3);
    expect(result.forecast[1].maxHumidityPercent).toBe(84);
    expect(result.advisories.map(({ id }) => id)).toContain(
      "weather_heavy_rain",
    );
    expect(result.advisories.map(({ id }) => id)).toContain(
      "weather_thunderstorm",
    );
    expect(result.source).toBe("Open-Meteo forecast");
  });
});
