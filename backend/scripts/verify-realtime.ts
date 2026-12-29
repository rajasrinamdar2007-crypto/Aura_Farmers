import "./load-env";

import { realtimeHub, type RealtimeEventPayload } from "../server/realtime";
import {
  getSupabaseRealtimeStatus,
  startSupabaseRealtimeBridge,
  stopSupabaseRealtimeBridge,
} from "../server/supabaseRealtime";

/**
 * Verifies the full real-time chain after running
 * backend/supabase/migrations/003_realtime_all_fields.sql in the SQL Editor:
 * Supabase WAL -> Realtime websocket -> backend bridge -> /api/events hub.
 * Patches one field of one crop row and restores its original value.
 *
 * Usage: npx tsx backend/scripts/verify-realtime.ts
 */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
  const rowUrl = `${url}/rest/v1/crops_catalog?crop_id=eq.cotton&select=season`;

  startSupabaseRealtimeBridge();
  let ready = false;
  for (let i = 0; i < 30; i++) {
    const status = getSupabaseRealtimeStatus();
    // `walReady` means Supabase sent "Subscribed to PostgreSQL" — only then do
    // WAL changes start streaming (phx_reply alone arrives earlier).
    if (status.connected && status.walReady) {
      ready = true;
      break;
    }
    await sleep(300);
  }
  if (!ready) throw new Error(`Bridge did not become ready: ${JSON.stringify(getSupabaseRealtimeStatus())}`);
  console.log("[verify] connected to Supabase Realtime (12 tables, WAL ready)");

  const before = (await (await fetch(rowUrl, { headers })).json()) as Array<{ season: string[] | null }>;
  const original = before[0]?.season ?? null;
  if (before.length === 0) throw new Error("crop_id=cotton not found in crops_catalog");

  const state: { received: RealtimeEventPayload | null } = { received: null };
  const off = realtimeHub.onEvent((event) => {
    if (event.table === "crops_catalog" && event.operation === "UPDATE" && !state.received) {
      state.received = event;
    }
  });

  try {
    const probe = [...(original ?? []), "__realtime_probe__"];
    const res = await fetch(rowUrl, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ season: probe }),
    });
    if (!res.ok) throw new Error(`probe PATCH failed (${res.status}): ${await res.text()}`);

    for (let i = 0; i < 25 && !state.received; i++) await sleep(200);
    if (!state.received) {
      throw new Error(
        "No postgres_changes event received. Run backend/supabase/migrations/003_realtime_all_fields.sql in the Supabase SQL Editor.",
      );
    }
    console.log("[verify] PASS event:", {
      table: state.received.table,
      operation: state.received.operation,
      columns: state.received.columns,
      source: state.received.source,
    });
  } finally {
    off();
    await fetch(rowUrl, { method: "PATCH", headers, body: JSON.stringify({ season: original }) });
    stopSupabaseRealtimeBridge();
  }
}

main().catch((err) => {
  console.error("[verify] FAIL:", err instanceof Error ? err.message : err);
  stopSupabaseRealtimeBridge();
  process.exit(1);
});
