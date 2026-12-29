import { afterEach, describe, expect, it, vi } from "vitest";

import { realtimeHub, type RealtimeEventPayload } from "../server/realtime";
import {
  buildRealtimeWebSocketUrl,
  mapPostgresChangeToEvent,
  mapTableToEventType,
  normalizePostgresChange,
  REALTIME_TABLES,
  stopSupabaseRealtimeBridge,
  supabaseRealtimeBridge,
} from "../server/supabaseRealtime";

afterEach(() => {
  stopSupabaseRealtimeBridge();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((msg: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  readyState = 1;
  sent: string[] = [];
  closed = false;

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.closed = true;
    this.onclose?.({ code: 1000 });
  }
}

describe("supabase realtime full-field bridge", () => {
  it("maps every app table to a realtime event type", () => {
    expect(mapTableToEventType("farmers")).toBe("farmer_updated");
    expect(mapTableToEventType("farmer_documents")).toBe("document_updated");
    expect(mapTableToEventType("schemes")).toBe("scheme_updated");
    expect(mapTableToEventType("farmer_scheme_matches")).toBe("evaluation_completed");
    expect(mapTableToEventType("scheme_applications")).toBe("application_updated");
    expect(mapTableToEventType("crops_catalog")).toBe("db_changed");
    expect(REALTIME_TABLES).toContain("crops_catalog");
    expect(REALTIME_TABLES).toContain("diseases_pests_catalog");
  });

  it("builds wss URL with the service-role API key", () => {
    const url = buildRealtimeWebSocketUrl("https://demo.supabase.co/", "sb_secret_test");
    expect(url).toBe("wss://demo.supabase.co/realtime/v1/websocket?apikey=sb_secret_test&vsn=1.0.0");
  });

  it("publishes all changed field names without leaking any column values", () => {
    const event = mapPostgresChangeToEvent({
      schema: "public",
      table: "farmers",
      eventType: "UPDATE",
      old: { id: 7, full_name: "Old Name", aadhaar_number: "111122223333", district: "Nashik" },
      new: { id: 7, full_name: "New Name", aadhaar_number: "111122223333", district: "Pune", crops: [] },
    });

    expect(event).not.toBeNull();
    expect(event?.type).toBe("farmer_updated");
    expect(event?.source).toBe("supabase");
    expect(event?.operation).toBe("UPDATE");
    expect(event?.table).toBe("farmers");
    expect(event?.farmerId).toBe(7);
    expect(event?.columns).toEqual(["aadhaar_number", "crops", "district", "full_name", "id"]);
    expect(JSON.stringify(event)).not.toContain("111122223333");
    expect(JSON.stringify(event)).not.toContain("New Name");
  });

  it("subscribes to all tables and broadcasts postgres_changes over the hub", () => {
    vi.stubEnv("SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");
    vi.stubGlobal("WebSocket", MockWebSocket);
    MockWebSocket.instances = [];

    const received: RealtimeEventPayload[] = [];
    const off = realtimeHub.onEvent((event) => received.push(event));

    supabaseRealtimeBridge.start();
    const socket = MockWebSocket.instances[0];
    expect(socket).toBeTruthy();
    expect(socket.url).toContain("apikey=sb_secret_test");

    socket.onopen?.();
    const join = JSON.parse(socket.sent[0]) as {
      event: string;
      payload: { config: { postgres_changes: Array<{ table: string; event: string }> } };
    };
    expect(join.event).toBe("phx_join");
    expect(join.payload.config.postgres_changes.map((c) => c.table)).toEqual([...REALTIME_TABLES]);
    expect(join.payload.config.postgres_changes.every((c) => c.event === "*")).toBe(true);

    socket.onmessage?.({
      data: JSON.stringify({
        topic: "realtime:aura_all_fields",
        event: "phx_reply",
        payload: { status: "ok", response: { postgres_changes: [{ id: 1 }] } },
      }),
    });

    expect(supabaseRealtimeBridge.getStatus().connected).toBe(true);
    expect(supabaseRealtimeBridge.getStatus().walReady).toBe(false);
    expect(supabaseRealtimeBridge.getStatus().subscribedTables).toEqual([...REALTIME_TABLES]);

    socket.onmessage?.({
      data: JSON.stringify({
        topic: "realtime:aura_all_fields",
        event: "system",
        payload: { status: "ok", extension: "postgres_changes", message: "Subscribed to PostgreSQL" },
      }),
    });
    expect(supabaseRealtimeBridge.getStatus().walReady).toBe(true);

    // Supabase raw frame shape: payload.data.{type,table,record,old_record}
    socket.onmessage?.({
      data: JSON.stringify({
        topic: "realtime:aura_all_fields",
        event: "postgres_changes",
        payload: {
          ids: [1],
          data: {
            schema: "public",
            table: "crops_catalog",
            type: "UPDATE",
            old_record: { crop_id: "cotton", season: ["kharif"] },
            record: { crop_id: "cotton", season: ["kharif", "rabi"], regions: ["Nashik"] },
          },
        },
      }),
    });

    expect(received).toHaveLength(1);
    expect(received[0].table).toBe("crops_catalog");
    expect(received[0].operation).toBe("UPDATE");
    expect(received[0].columns).toEqual(["crop_id", "regions", "season"]);
    expect(JSON.stringify(received[0])).not.toContain("Nashik");
    off();
  });

  it("normalizes both supabase-js and raw websocket postgres_changes payloads", () => {
    expect(
      normalizePostgresChange({
        data: {
          table: "farmers",
          type: "INSERT",
          record: { id: 9, aadhaar_number: "999999999999" },
        },
      }),
    ).toEqual({
      schema: "public",
      table: "farmers",
      eventType: "INSERT",
      new: { id: 9, aadhaar_number: "999999999999" },
      old: undefined,
    });
    expect(
      normalizePostgresChange({ schema: "public", table: "schemes", eventType: "DELETE", old: { id: 2 } }),
    ).toEqual({
      schema: "public",
      table: "schemes",
      eventType: "DELETE",
      new: undefined,
      old: { id: 2 },
    });
  });
});
