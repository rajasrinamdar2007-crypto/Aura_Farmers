import { createClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { getApiBaseUrl } from "@/constants/oauth";
import { trpc } from "@/lib/trpc";

export type RealtimeStatus = "connecting" | "live" | "polling";

export function useRealtimeSync(
  onEvent: (event: {
    type: string;
    table?: string;
    farmerId?: number;
    schemeId?: number;
    timestamp: number;
  }) => void,
) {
  const [status, setStatus] = useState<RealtimeStatus>("connecting");
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);

  const cfgQuery = trpc.database.realtimeConfig.useQuery(undefined, {
    staleTime: 5 * 60_000,
    retry: 2,
  });

  const supabaseUrl = cfgQuery.data?.supabaseUrl ?? null;
  const supabaseAnonKey = cfgQuery.data?.supabaseAnonKey ?? null;

  useEffect(() => {
    let closed = false;
    let supaChannel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    let supaClient: ReturnType<typeof createClient> | null = null;

    // 1. Direct Supabase Realtime WebSocket across ALL public tables & columns (works on Android Native & Web)
    if (supabaseUrl && supabaseAnonKey) {
      supaClient = createClient(supabaseUrl, supabaseAnonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { params: { eventsPerSecond: 20 } },
      });

      supaChannel = supaClient
        .channel(`aura-farmers-all-tables-${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public" },
          (payload) => {
            if (closed) return;
            const rec = (payload.new || payload.old || {}) as Record<string, unknown>;
            const farmerId =
              typeof rec.farmer_id === "number"
                ? rec.farmer_id
                : payload.table === "farmers" && typeof rec.id === "number"
                  ? rec.id
                  : undefined;
            const schemeId =
              typeof rec.scheme_id === "number"
                ? rec.scheme_id
                : payload.table === "schemes" && typeof rec.id === "number"
                  ? rec.id
                  : undefined;
            const now = Date.now();
            setStatus("live");
            setLastEventAt(now);
            onEvent({
              type: `${payload.table}:${payload.eventType}`,
              table: payload.table,
              farmerId,
              schemeId,
              timestamp: now,
            });
          },
        )
        .subscribe((subStatus) => {
          if (closed) return;
          if (subStatus === "SUBSCRIBED") {
            setStatus("live");
          }
        });
    }

    // 2. Server SSE stream on Web (covers local/non-Supabase updates too)
    if (Platform.OS === "web" && typeof EventSource !== "undefined") {
      const eventsUrl = `${getApiBaseUrl()}/api/events`;
      const source = new EventSource(eventsUrl, { withCredentials: false });

      source.onopen = () => {
        if (!closed) setStatus("live");
      };

      source.onmessage = (msg) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(msg.data) as {
            type: string;
            farmerId?: number;
            schemeId?: number;
            timestamp: number;
          };
          setStatus("live");
          setLastEventAt(parsed.timestamp || Date.now());
          if (parsed.type !== "connected") {
            onEvent(parsed);
          }
        } catch {
          // Ignore malformed heartbeat
        }
      };

      source.onerror = () => {
        if (!closed && !supaChannel) setStatus("polling");
      };

      return () => {
        closed = true;
        source.close();
        if (supaChannel && supaClient) {
          void supaClient.removeChannel(supaChannel);
        }
      };
    }

    // Native fallback timer only if Supabase WebSocket has not connected yet
    const timer = setInterval(() => {
      if (!supaChannel) {
        onEvent({ type: "poll", timestamp: Date.now() });
      }
    }, 6000);

    return () => {
      closed = true;
      clearInterval(timer);
      if (supaChannel && supaClient) {
        void supaClient.removeChannel(supaChannel);
      }
    };
  }, [onEvent, supabaseUrl, supabaseAnonKey]);

  return { status, lastEventAt };
}
