import { createClient, type RealtimeChannel } from "@supabase/supabase-js";
import { realtimeHub, type RealtimeEventType } from "./realtime";

let channel: RealtimeChannel | null = null;
let started = false;

export function getPublicSupabaseConfig() {
  const supabaseUrl =
    process.env.SUPA_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPA_SUPABASE_URL || null;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPA_SUPABASE_ANON_KEY ||
    process.env.SUPA_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPA_SUPABASE_PUBLISHABLE_KEY ||
    null;

  return {
    supabaseUrl,
    supabaseAnonKey,
    realtimeEnabled: Boolean(supabaseUrl && supabaseAnonKey),
  };
}

function mapTableToEventType(table: string): RealtimeEventType {
  switch (table) {
    case "farmers":
      return "farmer_updated";
    case "farmer_documents":
      return "document_updated";
    case "farmer_scheme_matches":
      return "evaluation_completed";
    case "scheme_applications":
      return "application_updated";
    case "schemes":
    case "scheme_categories":
    case "document_types":
    case "supported_portals":
    default:
      return "scheme_updated";
  }
}

export function startSupabaseRealtimeBridge(): void {
  if (started) return;
  const supabaseUrl =
    process.env.SUPA_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPA_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPA_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPA_SUPABASE_ANON_KEY ||
    process.env.SUPA_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return;

  started = true;
  const client = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });

  channel = client
    .channel("aura-farmers-db-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public" },
      (payload) => {
        const record = (payload.new || payload.old || {}) as Record<string, unknown>;
        const farmerId =
          typeof record.farmer_id === "number"
            ? record.farmer_id
            : payload.table === "farmers" && typeof record.id === "number"
              ? record.id
              : undefined;
        const schemeId =
          typeof record.scheme_id === "number"
            ? record.scheme_id
            : payload.table === "schemes" && typeof record.id === "number"
              ? record.id
              : undefined;

        realtimeHub.publish({
          type: mapTableToEventType(payload.table),
          farmerId,
          schemeId,
          message: `Supabase ${payload.eventType} on ${payload.table}`,
        });
      },
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        console.log("[supabase-realtime] Subscribed to all public schema tables");
      }
    });
}

export function stopSupabaseRealtimeBridge(): void {
  if (channel) {
    void channel.unsubscribe();
    channel = null;
  }
  started = false;
}
