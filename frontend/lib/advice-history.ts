import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * One saved piece of advice: the farmer's (transcribed) question and the
 * grounded answer they received. Entries are appended as questions are
 * asked — nothing here is seeded or hardcoded.
 */
export type AdviceHistoryEntry = {
  id: string;
  /** ISO timestamp of when the farmer asked. */
  askedAt: string;
  question: string;
  /** KB advisor answer; empty when no grounded answer was available. */
  answer: string;
  cropName: string | null;
  /** Voice classification category (CROP_ADVISORY / FARMER_SCHEME / OTHER). */
  category: string;
  /** Language the question was asked in (e.g. "mr"). */
  language: string;
};

/** Newest-first history is capped so storage cannot grow without bound. */
const MAX_ENTRIES = 200;

/** Per-farmer key so each profile has its own advice history. */
const storageKey = (farmerId?: number) => `advice_history_v1:${farmerId ?? "default"}`;

export async function loadAdviceHistory(farmerId?: number): Promise<AdviceHistoryEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(farmerId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AdviceHistoryEntry[]) : [];
  } catch {
    // Corrupt or unavailable storage — start from an empty history.
    return [];
  }
}

/** Prepend a newly answered question to the farmer's history (newest first). */
export async function appendAdviceHistory(
  farmerId: number | undefined,
  entry: AdviceHistoryEntry,
): Promise<AdviceHistoryEntry[]> {
  const current = await loadAdviceHistory(farmerId);
  const next = [entry, ...current.filter((existing) => existing.id !== entry.id)].slice(
    0,
    MAX_ENTRIES,
  );
  try {
    await AsyncStorage.setItem(storageKey(farmerId), JSON.stringify(next));
  } catch {
    // Keep the in-memory copy even if the device storage rejects the write.
  }
  return next;
}
