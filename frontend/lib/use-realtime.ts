import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";

import { getApiBaseUrl } from "@/constants/oauth";

export type RealtimeStatus = "connecting" | "live" | "polling";

export interface RealtimeChangeEvent {
  type: string;
  farmerId?: number;
  schemeId?: number;
  table?: string;
  operation?: string;
  source?: string;
  columns?: string[];
  timestamp: number;
}

/**
 * Keeps farmer and admin screens in sync with every field of the Supabase DB.
 * On web: EventSource SSE from /api/events (fed by backend + Supabase Realtime).
 * On native: foreground/resume refresh plus polling fallback (EventSource unavailable).
 */
export function useRealtimeSync(onEvent: (event: RealtimeChangeEvent) => void) {
  const [status, setStatus] = useState<RealtimeStatus>("connecting");
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [lastEvent, setLastEvent] = useState<RealtimeChangeEvent | null>(null);

  useEffect(() => {
    const baseUrl = getApiBaseUrl();
    const eventsUrl = `${baseUrl}/api/events`;
    let active = true;

    const handle = (event: RealtimeChangeEvent) => {
      if (!active) return;
      setStatus("live");
      setLastEventAt(event.timestamp || Date.now());
      setLastEvent(event);
      if (event.type !== "connected") {
        onEvent(event);
      }
    };

    let cleanup = () => {};

    if (Platform.OS === "web" && typeof EventSource !== "undefined") {
      const source = new EventSource(eventsUrl, { withCredentials: false });

      source.onopen = () => {
        if (active) setStatus("live");
      };

      source.onmessage = (msg) => {
        try {
          handle(JSON.parse(msg.data) as RealtimeChangeEvent);
        } catch {
          // Ignore malformed heartbeat
        }
      };

      source.onerror = () => {
        if (active) setStatus("polling");
      };

      cleanup = () => source.close();
    } else {
      setStatus("polling");
      const timer = setInterval(() => {
        if (active) onEvent({ type: "poll", timestamp: Date.now() });
      }, 3000);
      const subscription = AppState.addEventListener("change", (nextState) => {
        if (nextState === "active" && active) {
          onEvent({ type: "foreground", timestamp: Date.now() });
        }
      });
      cleanup = () => {
        clearInterval(timer);
        subscription.remove();
      };
    }

    return () => {
      active = false;
      cleanup();
    };
  }, [onEvent]);

  return { status, lastEventAt, lastEvent };
}
