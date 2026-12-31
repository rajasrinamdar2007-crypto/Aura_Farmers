import "./load-env";
import { crawlAllSchemes } from "../server/engines/crawler/schemeCrawler";
import { isSupabaseMirrorEnabled, loadLocalSnapshot, syncSnapshotToSupabase } from "../server/supabaseMirror";

async function main() {
  const schemeArg = process.argv.find((a) => a.startsWith("--scheme="))?.split("=")[1];
  const noLlm = process.argv.includes("--no-llm");
  console.log(`[crawler] Starting official portal scrape & verification${schemeArg ? ` for ${schemeArg}` : ""}...`);
  const report = await crawlAllSchemes({
    schemeCode: schemeArg,
    useLlmEnrichment: !noLlm,
    updateDatabase: true,
    concurrency: 5,
  });
  if (isSupabaseMirrorEnabled()) {
    const mirrorRes = await syncSnapshotToSupabase(loadLocalSnapshot(), { continueOnError: true });
    console.log("[crawler] Synced to Supabase tables:", mirrorRes.rowCounts);
  }
  console.log(
    JSON.stringify(
      {
        totalSchemes: report.totalSchemes,
        verifiedCount: report.verifiedCount,
        jsOrAuthWallCount: report.jsOrAuthWallCount,
        unreachableCount: report.unreachableCount,
        enrichedSchemeCount: report.enrichedSchemeCount,
        durationMs: report.durationMs,
        samples: report.audits.slice(0, 8).map((a) => ({
          schemeCode: a.schemeCode,
          httpStatus: a.httpStatus,
          verdict: a.verificationVerdict,
          match: a.keywordMatchScore,
          enrichedFields: a.enrichedFields,
          error: a.error,
        })),
      },
      null,
      2,
    ),
  );
}

main().then(() => process.exit(0)).catch((err) => {
  console.error("[crawler] failed:", err);
  process.exit(1);
});
