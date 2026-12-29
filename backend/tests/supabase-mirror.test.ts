import { afterEach, describe, expect, it, vi } from "vitest";

import {
  loadLocalSnapshot,
  mapRowToSupabase,
  MIRROR_SPECS,
  syncSnapshotToSupabase,
} from "../server/supabaseMirror";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Display-only fields joined from `schemes` in local eligibility matches. */
const DERIVED_MATCH_FIELDS = new Set([
  "slug",
  "schemeNameEn",
  "schemeNameHi",
  "schemeNameMr",
  "jurisdiction",
  "categories",
  "tag",
  "accent",
  "primaryPortalUrl",
  "helpLine",
  "helpLineNote",
  "howToApply",
  "benefitDescriptionEn",
  "eligibilitySummary",
]);

describe("supabase full-field mirror", () => {
  it("maps every persisted field of every local collection", () => {
    const snapshot = loadLocalSnapshot();
    const missing: string[] = [];

    for (const spec of MIRROR_SPECS) {
      const rows = snapshot[spec.collection] ?? [];
      for (const row of rows) {
        for (const key of Object.keys(row)) {
          if (!(key in spec.fields) && !(spec.collection === "matches" && DERIVED_MATCH_FIELDS.has(key))) {
            missing.push(`${spec.collection}.${key}`);
          }
        }
      }
    }

    expect(missing).toEqual([]);
    expect(MIRROR_SPECS.map((s) => s.table).sort()).toEqual([
      "document_types",
      "farmer_documents",
      "farmer_scheme_matches",
      "farmers",
      "scheme_applications",
      "scheme_categories",
      "schemes",
      "supported_portals",
    ]);
  });

  it("converts camelCase fields to snake_case without dropping values", () => {
    const spec = MIRROR_SPECS.find((s) => s.table === "farmers")!;
    const mapped = mapRowToSupabase(
      { id: 1, fullName: "Test Farmer", annualIncomeInr: 90000, crops: [{ cropName: "paddy" }], extraIgnored: true },
      spec,
    );
    expect(mapped).toEqual({
      id: 1,
      full_name: "Test Farmer",
      annual_income_inr: 90000,
      crops: [{ cropName: "paddy" }],
    });
  });

  it("upserts all fields non-destructively in batches", async () => {
    vi.stubEnv("SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");

    const calls: Array<{ url: string; init: RequestInit; body: unknown[] }> = [];
    const fetchMock = vi.fn(async (url: string | URL, init: RequestInit) => {
      calls.push({ url: String(url), init, body: JSON.parse(String(init.body)) as unknown[] });
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const snapshot = loadLocalSnapshot();
    const result = await syncSnapshotToSupabase(snapshot, { batchSize: 100 });

    expect(result.errors).toEqual([]);
    expect(result.syncedTables.length).toBeGreaterThan(0);
    expect(calls.every((c) => c.url.includes("on_conflict="))).toBe(true);
    expect(calls.every((c) => (c.init.headers as Record<string, string>).Prefer === "resolution=merge-duplicates,return=minimal")).toBe(true);

    const farmerCall = calls.find((c) => c.url.includes("/rest/v1/farmers?"));
    expect(farmerCall).toBeTruthy();
    expect(farmerCall!.url).toContain("on_conflict=id");
    const mappedFarmer = farmerCall!.body[0] as Record<string, unknown>;
    expect(mappedFarmer).toHaveProperty("farmer_code");
    expect(mappedFarmer).toHaveProperty("aadhaar_number");
    expect(mappedFarmer).toHaveProperty("bank_account_number");
    expect(mappedFarmer).toHaveProperty("crops");

    const matchesCall = calls.find((c) => c.url.includes("/rest/v1/farmer_scheme_matches?"));
    expect(matchesCall!.url).toContain("on_conflict=farmer_id,scheme_id");
    expect(matchesCall!.body[0]).not.toHaveProperty("schemeNameEn");
  });

  it("preserves every match row when the unique index has not been applied yet", async () => {
    vi.stubEnv("SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");

    const calls: Array<{ url: string; method: string; body?: unknown[] }> = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, method: init.method ?? "GET", body: init.body ? (JSON.parse(String(init.body)) as unknown[]) : undefined });
      if (u.includes("/rest/v1/farmer_scheme_matches?on_conflict=")) {
        return new Response(JSON.stringify({ code: "42P10", message: "no unique constraint" }), { status: 400 });
      }
      return new Response(null, { status: 204 });
    }));

    const snapshot = loadLocalSnapshot();
    const result = await syncSnapshotToSupabase(snapshot, { batchSize: 25 });
    expect(result.errors).toEqual([]);
    expect(result.rowCounts.farmer_scheme_matches).toBe(snapshot.matches.length);

    const insertedMatches = calls
      .filter((c) => c.url.endsWith("/rest/v1/farmer_scheme_matches") && c.method === "POST")
      .flatMap((c) => c.body ?? []);
    expect(insertedMatches).toHaveLength(snapshot.matches.length);
  });
});
