import "./load-env";

import { loadLocalSnapshot, MIRROR_SPECS, syncSnapshotToSupabase } from "../server/supabaseMirror";

/**
 * One-time (or repeatable) non-destructive full-field sync from
 * .data/aura-farmers-db.json to Supabase using the service-role REST key.
 * After migration 003, Supabase Realtime broadcasts these changes to all users.
 *
 * Usage: npx tsx backend/scripts/sync-local-to-supabase.ts
 */
async function main() {
  const snapshot = loadLocalSnapshot();
  console.log("[mirror] local rows:", Object.fromEntries(MIRROR_SPECS.map((s) => [s.table, snapshot[s.collection]?.length ?? 0])));
  const result = await syncSnapshotToSupabase(snapshot);
  console.log("[mirror] upserted rows:", result.rowCounts);
  console.log(`[mirror] done in ${result.durationMs}ms`);
}

main().catch((err) => {
  console.error("[mirror] sync failed:", err);
  process.exit(1);
});
