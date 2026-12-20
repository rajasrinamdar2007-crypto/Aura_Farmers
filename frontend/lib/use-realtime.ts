import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { getApiBaseUrl } from "@/constants/oauth";

export type RealtimeStatus = "connecting" | "live" | "polling";

export function useRealtimeSync(onEvent: (event: { type: string; farmerId?: number; schemeId?: number; timestamp: number }) => void) {
  const [status, setStatus] = useState<RealtimeStatus>("connecting");
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);

  useEffect(() => {
    const baseUrl = getApiBaseUrl();
    const eventsUrl = `${baseUrl}/api/events`;

    if (Platform.OS === "web" && typeof EventSource !== "undefined") {
      let closed = false;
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
        if (!closed) setStatus("polling");
      };

      return () => {
        closed = true;
        source.close();
      };
    }

    setStatus("polling");
    const timer = setInterval(() => {
      onEvent({ type: "poll", timestamp: Date.now() });
    }, 5000);
    return () => clearInterval(timer);
  }, [onEvent]);

  return { status, lastEventAt };
}
