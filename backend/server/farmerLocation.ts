import { dataStore } from "./dataStore";
import { getSupabaseRealtimeConfig } from "./supabaseRealtime";

export interface FarmerWeatherLocation {
  farmerId: number;
  farmerName: string | null;
  district: string;
  state: string;
  /** Crops sown by the farmer (Supabase `farmers.crops`), main crop first. */
  crops: string[];
  /** Where the district/state came from, so the UI can show it. */
  source: "supabase" | "local" | "client" | "default";
}

interface RemoteFarmerRow {
  id: number;
  full_name: string | null;
  district: string | null;
  state: string | null;
  crops: unknown;
}

/**
 * Flatten `farmers.crops` (jsonb rows like `{cropName, areaHa}`, plain
 * strings, or comma-joined labels such as "Soybean,Sugarcane") into crop
 * names ordered by area sown, so the first entry is the farmer's main crop.
 */
function normalizeCrops(raw: unknown): string[] {
  if (!raw) return [];
  const entries: Array<{ name: string; areaHa: number }> = [];
  const push = (value: unknown, areaHa = 0) => {
    if (typeof value !== "string") return;
    for (const part of value.split(",")) {
      const name = part.trim();
      if (name) entries.push({ name, areaHa });
    }
  };
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item === "object") {
        const row = item as { cropName?: unknown; areaHa?: unknown };
        push(row.cropName, typeof row.areaHa === "number" ? row.areaHa : 0);
      } else {
        push(item);
      }
    }
  } else {
    push(raw);
  }
  const seen = new Set<string>();
  const names: string[] = [];
  for (const entry of entries.sort((a, b) => b.areaHa - a.areaHa)) {
    const key = entry.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(entry.name);
  }
  return names;
}

/**
 * Fetch the active farmer's district/state directly from the Supabase
 * `farmers` table using the service-role REST key. Falls back to the local
 * store (which is mirrored to Supabase) when Supabase is unreachable or has
 * no district saved.
 */
export async function getFarmerWeatherLocation(
  farmerId?: number,
): Promise<FarmerWeatherLocation> {
  const config = getSupabaseRealtimeConfig();
  if (config) {
    try {
      const url = farmerId
        ? `${config.url}/rest/v1/farmers?select=id,full_name,district,state,crops&id=eq.${encodeURIComponent(String(farmerId))}&limit=1`
        : `${config.url}/rest/v1/farmers?select=id,full_name,district,state,crops&order=id.asc&limit=1`;
      const res = await fetch(url, {
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          Accept: "application/json",
        },
      });
      if (res.ok) {
        const rows = (await res.json()) as RemoteFarmerRow[];
        const remote = Array.isArray(rows) ? (rows[0] ?? null) : null;
        if (remote?.district?.trim()) {
          return {
            farmerId: remote.id ?? farmerId ?? 1,
            farmerName: remote.full_name ?? null,
            district: remote.district.trim(),
            state: remote.state?.trim() || "Maharashtra",
            crops: normalizeCrops(remote.crops),
            source: "supabase",
          };
        }
      } else {
        console.warn(`[FarmerLocation] Supabase farmers lookup failed (${res.status})`);
      }
    } catch (err) {
      console.warn("[FarmerLocation] Supabase farmers lookup error:", err);
    }
  }

  let local: Awaited<ReturnType<typeof dataStore.getFarmer>> | null = null;
  try {
    local = await dataStore.getFarmer(farmerId);
  } catch (err) {
    console.warn("[FarmerLocation] local farmer lookup failed:", err);
  }

  if (local?.district?.trim()) {
    return {
      farmerId: local.id ?? farmerId ?? 1,
      farmerName: local.fullName ?? null,
      district: local.district.trim(),
      state: local.state?.trim() || "Maharashtra",
      crops: normalizeCrops((local as { crops?: unknown }).crops),
      source: "local",
    };
  }

  return {
    farmerId: farmerId ?? 1,
    farmerName: null,
    district: "Nashik",
    state: "Maharashtra",
    crops: [],
    source: "default",
  };
}
