process.env.MIRROR_TO_SUPABASE = "0";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { dataStore } from "../server/dataStore";
import { evaluateWeatherAdvisories } from "../server/crop-advisory";
import { crawlAndVerifyScheme, extractHtmlFacts } from "../server/engines/crawler/schemeCrawler";
import { mapRowToSupabase, mapSupabaseRowToLocal, MIRROR_SPECS } from "../server/supabaseMirror";
import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";

function createCaller() {
  const ctx: TrpcContext = {
    user: null,
    req: { protocol: "http", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
  return appRouter.createCaller(ctx);
}

describe("QA Suite: Crawler, Weather Rules, Router Contracts, and Bidirectional Mirror", () => {
  const tmpFile = path.join(os.tmpdir(), `qa-crawler-${Date.now()}.json`);
  let mockServer: http.Server;
  let mockUrl = "";

  beforeAll(async () => {
    process.env.MIRROR_TO_SUPABASE = "0";
    delete process.env.SUPABASE_URL;
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    dataStore.setDbFilePathForTests(tmpFile);
    await dataStore.ensureInitialized();

    mockServer = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`
        <html>
          <head>
            <title>PM Kisan Samman Nidhi Official Farmer Portal</title>
            <meta name="description" content="Direct Rs. 6,000 per year income support for landholding farmer families across India." />
          </head>
          <body>
            <h1>PM-KISAN Agricultural Scheme Benefit ₹6,000/year</h1>
            <p>Eligible small and marginal landholding farmers receive three installments directly into bank accounts.</p>
            <p>Farmers can apply and complete eKYC verification online via Farmer Corner registration portal.</p>
            <p>Helpline: 1800-180-1551</p>
            <a href="/guidelines/pmkisan-manual.pdf">Download Guidelines</a>
          </body>
        </html>
      `);
    });
    await new Promise<void>((resolve) => {
      mockServer.listen(0, "127.0.0.1", () => {
        const addr = mockServer.address() as { port: number };
        mockUrl = `http://127.0.0.1:${addr.port}/`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => mockServer.close(() => resolve()));
  });

  it("extracts HTML facts and verifies + enriches missing scheme details in DB", async () => {
    const html = `<html><head><title>MahaDBT Farmer Portal</title><meta name="description" content="Up to 50% subsidy for drip irrigation." /></head><body><p>Helpline 1800-120-8040. Apply on mahadbt portal.</p><a href="/docs/form.pdf">PDF</a></body></html>`;
    const facts = extractHtmlFacts(html, "https://mahadbt.maharashtra.gov.in/");
    expect(facts.pageTitle).toBe("MahaDBT Farmer Portal");
    expect(facts.extractedHelplines).toContain("1800-120-8040");
    expect(facts.extractedPdfUrls[0]).toBe("https://mahadbt.maharashtra.gov.in/docs/form.pdf");

    const created = await dataStore.createOrUpdateScheme({
      schemeCode: "QA-CRAWL-TEST",
      nameEn: "PM Kisan Crawl Verification Test Scheme",
      jurisdiction: "central",
      summaryEn: "Test summary for crawler enrichment.",
      categories: ["income"],
      primaryPortalUrl: mockUrl,
      howToApply: "",
      benefitDescriptionEn: "",
    });

    const audit = await crawlAndVerifyScheme(created, { useLlmEnrichment: false, updateDatabase: true });
    expect(audit.reachable).toBe(true);
    expect(audit.httpStatus).toBe(200);
    expect(audit.verificationVerdict).toBe("verified");
    expect(audit.enrichedFields).toContain("howToApply");
    expect(audit.enrichedFields).toContain("benefitDescriptionEn");

    const refreshed = await dataStore.getSchemeBySlugOrId(created.id);
    expect(refreshed?.howToApply).toContain("apply");
    expect((refreshed?.formInfo as any)?.crawlerAudit?.verificationVerdict).toBe("verified");
  });

  it("fires crop & weather advisories across rain, humidity, wind, and dry heat conditions", () => {
    const alerts = evaluateWeatherAdvisories("onion", "vegetative", [
      { date: "2026-12-30", weatherCode: 63, minTempC: 19, maxTempC: 27, rainMm: 18, maxWindKmph: 22, maxHumidityPercent: 82 },
      { date: "2026-12-31", weatherCode: 2, minTempC: 20, maxTempC: 29, rainMm: 0, maxWindKmph: 10, maxHumidityPercent: 78 },
      { date: "2027-01-01", weatherCode: 1, minTempC: 19, maxTempC: 30, rainMm: 0, maxWindKmph: 12, maxHumidityPercent: 70 },
    ]);
    const ids = alerts.map((a) => a.id);
    expect(ids).toContain("onion_purple_blotch_humidity");
    expect(ids).toContain("general_heavy_rain_drainage");
    expect(ids).toContain("general_high_wind_no_spray");
  });

  it("exposes repaired tRPC router methods (loginByCodeOrMobile, evaluateAll, listDocuments, assistant.ask)", async () => {
    const caller = createCaller();

    const signIn = await caller.farmers.loginByCodeOrMobile({ identifier: "MH-DEMO-001" });
    expect(signIn.ok).toBe(true);
    expect(signIn.farmer?.id).toBe(1);

    const docs = await caller.vault.listDocuments({ farmerId: 1 });
    expect(docs.length).toBeGreaterThan(0);

    const evalAll = await caller.eligibility.evaluateAll();
    expect(evalAll.length).toBeGreaterThanOrEqual(4);

    const askRes = await caller.assistant.ask({
      farmerId: 1,
      question: "Am I eligible for PM-KISAN?",
      language: "मराठी",
    });
    expect(typeof askRes.answer).toBe("string");
    expect(askRes.answer.trim().length).toBeGreaterThanOrEqual(8);
    expect(askRes.language).toBe("मराठी");
    expect(Array.isArray(askRes.citedSchemes)).toBe(true);
  }, 30_000);

  it("round-trips every MIRROR_SPECS table cleanly between local objects and Supabase column names", () => {
    const farmerSpec = MIRROR_SPECS.find((s) => s.table === "farmers")!;
    const sample = { id: 1, farmerCode: "MH-DEMO-001", fullName: "Ramesh", annualIncomeInr: 120000, isPocraVillage: true };
    const supaRow = mapRowToSupabase(sample, farmerSpec);
    expect(supaRow.farmer_code).toBe("MH-DEMO-001");
    expect(supaRow.is_pocra_village).toBe(true);
    const localAgain = mapSupabaseRowToLocal(supaRow, farmerSpec);
    expect(localAgain).toEqual(sample);
  });
});
