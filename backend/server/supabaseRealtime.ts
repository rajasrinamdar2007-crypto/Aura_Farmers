import "dotenv/config";

import { realtimeHub, type RealtimeEventPayload, type RealtimeEventType, type RealtimeOperation } from "./realtime";

/**
 * Tables in `public` that are kept in real time for both farmer and admin users.
 * Kept in sync with backend/supabase/migrations/003_realtime_all_fields.sql.
 */
export const REALTIME_TABLES = [
  "users",
  "scheme_categories",
  "document_types",
  "schemes",
  "supported_portals",
  "farmers",
  "farmer_documents",
  "farmer_scheme_matches",
  "scheme_applications",
  "crops_catalog",
  "diseases_pests_catalog",
  "kb_chunks",
] as const;

export type RealtimeTableName = (typeof REALTIME_TABLES)[number];

export interface SupabaseRealtimeStatus {
  enabled: boolean;
  connected: boolean;
  /** True once Supabase confirms the WAL subscription is ready ("Subscribed to PostgreSQL"). */
  walReady: boolean;
  subscribedTables: string[];
  lastEventAt: number | null;
  lastError: string | null;
  reconnectAttempts: number;
}

interface PostgresChangeMessage {
  schema?: string;
  table: string;
  commit_timestamp?: string;
  eventType?: RealtimeOperation;
  type?: RealtimeOperation;
  new?: Record<string, unknown>;
  old?: Record<string, unknown>;
  record?: Record<string, unknown>;
  old_record?: Record<string, unknown>;
  errors?: string[] | null;
}

interface PhoenixMessage {
  topic: string;
  event: string;
  payload: Record<string, unknown>;
  ref?: string;
}

const CHANNEL_TOPIC = "realtime:aura_all_fields";
let remoteDbSyncHook: ((table?: string) => Promise<void>) | null = null;
export function setRemoteDbSyncHook(hook: ((table?: string) => Promise<void>) | null): void {
  remoteDbSyncHook = hook;
}
const HEARTBEAT_MS = 25000;
const MAX_BACKOFF_MS = 30000;

export function getSupabaseRealtimeConfig(): { url: string; key: string } | null {
  const rawUrl = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY;
  if (!rawUrl || !key) return null;
  return { url: rawUrl.replace(/\/$/, ""), key };
}

export function buildRealtimeWebSocketUrl(url: string, key: string): string {
  const parsed = new URL(url);
  parsed.protocol = parsed.protocol === "https:" ? "wss:" : "ws:";
  parsed.pathname = "/realtime/v1/websocket";
  parsed.search = "";
  parsed.searchParams.set("apikey", key);
  parsed.searchParams.set("vsn", "1.0.0");
  return parsed.toString();
}

export function mapTableToEventType(table: string): RealtimeEventType {
  switch (table) {
    case "farmers":
      return "farmer_updated";
    case "farmer_documents":
      return "document_updated";
    case "schemes":
    case "scheme_categories":
    case "document_types":
    case "supported_portals":
      return "scheme_updated";
    case "farmer_scheme_matches":
      return "evaluation_completed";
    case "scheme_applications":
      return "application_updated";
    default:
      return "db_changed";
  }
}

function toId(value: unknown): number | string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.length > 0) return value;
  return undefined;
}

/**
 * Supabase Realtime delivers raw frames as `{ data: { type, table, record,
 * old_record } }`, while supabase-js / tests pass `{ eventType, table, new, old }`.
 * Normalize both shapes before converting to an SSE event.
 */
export function normalizePostgresChange(payload: unknown): PostgresChangeMessage | null {
  if (!payload || typeof payload !== "object") return null;
  const outer = payload as Record<string, unknown>;
  const data =
    outer.data && typeof outer.data === "object"
      ? (outer.data as Record<string, unknown>)
      : outer;
  const table = typeof data.table === "string" ? data.table : undefined;
  const operation =
    (typeof data.type === "string" ? data.type : undefined) ??
    (typeof data.eventType === "string" ? data.eventType : undefined);
  if (!table || !operation) return null;
  return {
    schema: typeof data.schema === "string" ? data.schema : "public",
    table,
    eventType: operation.toUpperCase() as RealtimeOperation,
    new: (data.record ?? data.new) as Record<string, unknown> | undefined,
    old: (data.old_record ?? data.old) as Record<string, unknown> | undefined,
  };
}

/**
 * Build a safe SSE event from a Supabase postgres_changes message.
 * Column names (all fields) are included for observability, but NEVER column
 * values, because /api/events is unauthenticated and rows contain farmer PII.
 * Clients refetch full rows over tRPC on every event.
 */
export function mapPostgresChangeToEvent(change: PostgresChangeMessage): RealtimeEventPayload | null {
  if (!change || !change.table || !change.eventType) return null;
  const next = change.new ?? change.record ?? {};
  const prev = change.old ?? change.old_record ?? {};
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const columns = [...keys].sort();
  const changedFields = [...keys]
    .filter((key) => JSON.stringify(prev[key]) !== JSON.stringify(next[key]))
    .sort();

  const record = change.eventType === "DELETE" ? prev : next;
  const recordId = toId(record.id);
  const rawFarmerId = change.table === "farmers" ? recordId : toId(record.farmer_id);
  const rawSchemeId = change.table === "schemes" ? recordId : toId(record.scheme_id);

  return {
    type: mapTableToEventType(change.table),
    table: change.table,
    operation: change.eventType,
    source: "supabase",
    recordId,
    farmerId: typeof rawFarmerId === "number" ? rawFarmerId : undefined,
    schemeId: typeof rawSchemeId === "number" ? rawSchemeId : undefined,
    columns,
    timestamp: Date.now(),
    message: `${change.table} ${change.eventType.toLowerCase()} (${changedFields.length} field(s) changed)`,
  };
}

class SupabaseRealtimeBridge {
  private socket: WebSocket | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private connected = false;
  private walReady = false;
  private subscribedTables: string[] = [];
  private lastEventAt: number | null = null;
  private lastError: string | null = null;
  private reconnectAttempts = 0;
  private webSocketFactory: (url: string) => WebSocket;

  constructor(factory?: (url: string) => WebSocket) {
    this.webSocketFactory = factory ?? ((url) => new WebSocket(url));
  }

  getStatus(): SupabaseRealtimeStatus {
    return {
      enabled: Boolean(getSupabaseRealtimeConfig()),
      connected: this.connected,
      walReady: this.walReady,
      subscribedTables: [...this.subscribedTables],
      lastEventAt: this.lastEventAt,
      lastError: this.lastError,
      reconnectAttempts: this.reconnectAttempts,
    };
  }

  start(): SupabaseRealtimeStatus {
    const config = getSupabaseRealtimeConfig();
    if (!config) {
      this.lastError = "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured";
      return this.getStatus();
    }
    if (!this.stopped && this.socket) return this.getStatus();

    this.stopped = false;
    this.connect(config.url, config.key);
    return this.getStatus();
  }

  stop(): void {
    this.stopped = true;
    this.connected = false;
    this.walReady = false;
    this.subscribedTables = [];
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    try {
      this.socket?.close();
    } catch {
      // ignore
    }
    this.socket = null;
  }

  private connect(url: string, key: string): void {
    const wsUrl = buildRealtimeWebSocketUrl(url, key);
    let socket: WebSocket;
    try {
      socket = this.webSocketFactory(wsUrl);
    } catch (err) {
      this.handleDisconnect(err instanceof Error ? err.message : String(err));
      return;
    }
    this.socket = socket;

    socket.onopen = () => {
      if (this.stopped) return;
      socket.send(
        JSON.stringify({
          topic: CHANNEL_TOPIC,
          event: "phx_join",
          payload: {
            config: {
              postgres_changes: REALTIME_TABLES.map((table) => ({
                event: "*",
                schema: "public",
                table,
              })),
            },
          },
          ref: "join_aura_all",
        }),
      );
      if (this.heartbeat) clearInterval(this.heartbeat);
      this.heartbeat = setInterval(() => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: "hb" }));
        }
      }, HEARTBEAT_MS);
    };

    socket.onmessage = (raw) => {
      if (this.stopped) return;
      let msg: PhoenixMessage;
      try {
        msg = JSON.parse(String(raw.data)) as PhoenixMessage;
      } catch {
        return;
      }
      if (msg.event === "phx_reply" && msg.topic === CHANNEL_TOPIC) {
        const payload = msg.payload as { status?: string; response?: { postgres_changes?: unknown[] }; reason?: string };
        if (payload.status === "ok") {
          this.connected = true;
          this.lastError = null;
          this.reconnectAttempts = 0;
          this.subscribedTables = [...REALTIME_TABLES];
          console.log(`[SupabaseRealtime] joined channel for ${this.subscribedTables.length} tables (all fields)`);
        } else {
          this.lastError = `Realtime join rejected: ${payload.reason ?? JSON.stringify(payload)}`;
          console.warn("[SupabaseRealtime]", this.lastError);
          this.handleDisconnect(this.lastError);
        }
        return;
      }
      if (msg.event === "system") {
        const payload = msg.payload as { status?: string; extension?: string; message?: string };
        if (payload.status === "ok" && payload.extension === "postgres_changes") {
          this.walReady = true;
          console.log(`[SupabaseRealtime] ${payload.message ?? "Subscribed to PostgreSQL"}`);
        }
        return;
      }
      if (msg.event === "postgres_changes") {
        const change = normalizePostgresChange(msg.payload);
        const event = change ? mapPostgresChangeToEvent(change) : null;
        if (!event) return;
        this.lastEventAt = event.timestamp;
        if (remoteDbSyncHook) {
          void remoteDbSyncHook(event.table).catch(() => {}).finally(() => {
            realtimeHub.publish(event);
          });
        } else {
          realtimeHub.publish(event);
        }
      }
    };

    socket.onerror = () => {
      this.lastError = "Supabase Realtime socket error";
    };

    socket.onclose = (ev) => {
      if (this.stopped) return;
      this.handleDisconnect(`socket closed (${ev.code})`);
    };
  }

  private handleDisconnect(reason: string): void {
    this.connected = false;
    this.walReady = false;
    this.subscribedTables = [];
    this.lastError = reason;
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    try {
      this.socket?.close();
    } catch {
      // ignore
    }
    this.socket = null;
    if (this.stopped) return;

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), MAX_BACKOFF_MS);
    this.reconnectAttempts += 1;
    console.warn(`[SupabaseRealtime] ${reason}; reconnecting in ${delay}ms`);
    this.reconnectTimer = setTimeout(() => {
      const config = getSupabaseRealtimeConfig();
      if (config) this.connect(config.url, config.key);
    }, delay);
  }
}

export const supabaseRealtimeBridge = new SupabaseRealtimeBridge();

export function startSupabaseRealtimeBridge(): SupabaseRealtimeStatus {
  return supabaseRealtimeBridge.start();
}

export function getSupabaseRealtimeStatus(): SupabaseRealtimeStatus {
  return supabaseRealtimeBridge.getStatus();
}

export function stopSupabaseRealtimeBridge(): void {
  supabaseRealtimeBridge.stop();
}
