import { EventEmitter } from "node:events";
import type { Response } from "express";

export type RealtimeEventType =
  | "connected"
  | "farmer_updated"
  | "document_updated"
  | "scheme_updated"
  | "evaluation_completed"
  | "application_updated"
  | "db_changed";

export type RealtimeEventSource = "api" | "supabase" | "postgres";
export type RealtimeOperation = "INSERT" | "UPDATE" | "DELETE";

export interface RealtimeEventPayload {
  type: RealtimeEventType;
  farmerId?: number;
  schemeId?: number;
  message?: string;
  timestamp: number;
  /** Table whose fields changed (all fields are refreshed by subscribers). */
  table?: string;
  operation?: RealtimeOperation;
  source?: RealtimeEventSource;
  /** Primary key of the changed row, when available. */
  recordId?: string | number;
  /** Column names present in the change (never column values / PII). */
  columns?: string[];
}

export interface RealtimeHubStats {
  connectedClients: number;
  lastEventAt: number | null;
  lastEvent: RealtimeEventPayload | null;
  totalEvents: number;
}

class RealtimeHub {
  private emitter = new EventEmitter();
  private clients = new Set<Response>();
  private lastEvent: RealtimeEventPayload | null = null;
  private totalEvents = 0;

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  getStats(): RealtimeHubStats {
    return {
      connectedClients: this.clients.size,
      lastEventAt: this.lastEvent?.timestamp ?? null,
      lastEvent: this.lastEvent,
      totalEvents: this.totalEvents,
    };
  }

  onEvent(listener: (event: RealtimeEventPayload) => void): () => void {
    this.emitter.on("change", listener);
    return () => {
      this.emitter.off("change", listener);
    };
  }

  subscribe(res: Response): () => void {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    this.clients.add(res);
    const initial: RealtimeEventPayload = {
      type: "connected",
      message: "Subscribed to Aura Farmers real-time engine updates",
      timestamp: Date.now(),
    };
    res.write(`data: ${JSON.stringify(initial)}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        // Ignore closed socket
      }
    }, 20000);

    return () => {
      clearInterval(keepAlive);
      this.clients.delete(res);
    };
  }

  publish(event: Omit<RealtimeEventPayload, "timestamp">): void {
    const payload: RealtimeEventPayload = {
      ...event,
      timestamp: Date.now(),
    };
    this.lastEvent = payload;
    this.totalEvents += 1;
    this.emitter.emit("change", payload);
    const line = `data: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients) {
      try {
        client.write(line);
      } catch {
        this.clients.delete(client);
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
