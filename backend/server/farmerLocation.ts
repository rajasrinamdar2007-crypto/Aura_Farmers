import { dataStore } from "./dataStore";
import { getSupabaseRealtimeConfig } from "./supabaseRealtime";

export interface FarmerWeatherLocation {
  farmerId: number;
  farmerName: string | null;
  district: string;
  state: string;
  /** Where the district/state came from, so the UI can show it. */
  source: "supabase" | "local" | "default";
}

interface RemoteFarmerRow {
  id: number;
  full_name: string | null;
  district: string | null;
  state: string | null;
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
        ? `${config.url}/rest/v1/farmers?select=id,full_name,district,state&id=eq.${encodeURIComponent(String(farmerId))}&limit=1`
        : `${config.url}/rest/v1/farmers?select=id,full_name,district,state&order=id.asc&limit=1`;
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
      source: "local",
    };
  }

  return {
    farmerId: farmerId ?? 1,
    farmerName: null,
    district: "Nashik",
    state: "Maharashtra",
    source: "default",
  };
}
