/**
 * Region-aware Krishi Vigyan Kendra contact hint.
 *
 * These are SAMPLE numbers for the demo app: a region picks one at random from
 * a small pool. They are labelled as demo in the response and UI so they are
 * never mistaken for verified official contacts. Replace the pools with
 * verified district KVK numbers before production use.
 */

export interface KvkHelpline {
  kvkName: string;
  number: string;
  note: string;
  demo: boolean;
}

const REGION_KVKS: Record<string, { name: string; numbers: string[] }> = {
  khandesh: {
    name: "KVK Nashik (Khandesh)",
    numbers: ["02532551234", "02532551235", "02532551236"],
  },
  western_maharashtra: {
    name: "KVK Pune (Western Maharashtra)",
    numbers: ["02026751234", "02026751235", "02026751236"],
  },
  marathwada: {
    name: "KVK Aurangabad (Marathwada)",
    numbers: ["02402401234", "02402401235", "02402401236"],
  },
  vidarbha: {
    name: "KVK Akola (Vidarbha)",
    numbers: ["07242551234", "07242551235", "07242551236"],
  },
  konkan: {
    name: "KVK Ratnagiri (Konkan)",
    numbers: ["02352221234", "02352221235", "02352221236"],
  },
};

const REGION_ALIASES: Record<string, string> = {
  "western maharashtra": "western_maharashtra",
  "west maharashtra": "western_maharashtra",
  maharashtra: "western_maharashtra",
  khandesh: "khandesh",
  vidarbha: "vidarbha",
  marathwada: "marathwada",
  konkan: "konkan",
};

const DISTRICT_REGION: Record<string, string> = {
  nashik: "khandesh",
  dhule: "khandesh",
  nandurbar: "khandesh",
  jalgaon: "khandesh",
  pune: "western_maharashtra",
  satara: "western_maharashtra",
  sangli: "western_maharashtra",
  solapur: "western_maharashtra",
  kolhapur: "western_maharashtra",
  ahmednagar: "western_maharashtra",
  aurangabad: "marathwada",
  "chhatrapati sambhajinagar": "marathwada",
  nanded: "marathwada",
  latur: "marathwada",
  osmanabad: "marathwada",
  beed: "marathwada",
  parbhani: "marathwada",
  jalna: "marathwada",
  akola: "vidarbha",
  amravati: "vidarbha",
  nagpur: "vidarbha",
  wardha: "vidarbha",
  chandrapur: "vidarbha",
  gadchiroli: "vidarbha",
  yavatmal: "vidarbha",
  buldhana: "vidarbha",
  mumbai: "konkan",
  thane: "konkan",
  raigad: "konkan",
  ratnagiri: "konkan",
  sindhudurg: "konkan",
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Pick a sample KVK helpline for the given district/region, or null if unknown. */
export function resolveKvkHelpline(
  locationHint: string | null | undefined,
  fallbackRegion?: string | null,
): KvkHelpline | null {
  const primary = normalize(locationHint ?? "");
  const fallback = normalize(fallbackRegion ?? "");
  const value = primary || fallback;
  if (!value) return null;

  let region = REGION_ALIASES[value];
  if (!region) {
    const district = Object.keys(DISTRICT_REGION).find((name) => value.includes(name));
    if (district) region = DISTRICT_REGION[district];
  }
  if (!region && fallback) {
    region = REGION_ALIASES[fallback];
  }
  const entry = region ? REGION_KVKS[region] : undefined;
  if (!entry) return null;

  const number = entry.numbers[Math.floor(Math.random() * entry.numbers.length)];
  return {
    kvkName: entry.name,
    number,
    note: "Sample KVK number for this demo. Verify locally or call the Kisan Call Centre at 1800-180-1551.",
    demo: true,
  };
}
