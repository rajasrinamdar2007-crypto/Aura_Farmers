/**
 * Alternative crop names -> canonical KB crop ids (see output/crops_catalog.json).
 *
 * Voice classification often returns a colloquial name ("millet", "eggplant",
 * "bringal") that is not the crop_id stored in the knowledge base. Resolving
 * aliases before matching keeps advisory answers on the correct crop.
 */

const CROP_ALIASES: Array<{ id: string; aliases: string[] }> = [
  { id: "bajra", aliases: ["bajra", "bajri", "bazra", "millet", "pearl millet", "bulrush millet", "cattail millet", "बाजरा", "बाजरी"] },
  { id: "brinjal", aliases: ["brinjal", "bringal", "brinjol", "baingan", "eggplant", "egg plant", "aubergine", "बैंगन", "वांगी"] },
  { id: "banana", aliases: ["banana", "kela", "केळी", "केला"] },
  { id: "bitter_gourd", aliases: ["bitter gourd", "bittergourd", "karela", "कारले", "करेला"] },
  { id: "black_gram", aliases: ["black gram", "blackgram", "urad dal", "urad", "urd"] },
  { id: "capsicum", aliases: ["capsicum", "bell pepper", "sweet pepper", "shimla mirch", " ढोबळी मिरची"] },
  { id: "chickpea", aliases: ["chickpea", "chick pea", "gram", "chana", "garbanzo", "चना", "हरभरा"] },
  { id: "chilli", aliases: ["chilli", "chili", "mirchi", "मिरची", "मिर्च"] },
  { id: "cotton", aliases: ["cotton", "kapas", "कापूस", "कपास"] },
  { id: "cucumber", aliases: ["cucumber", "kakdi", "खीरा", "काकडी"] },
  { id: "custard_apple", aliases: ["custard apple", "sitaphal", "शरीफा"] },
  { id: "garlic", aliases: ["garlic", "lahsun", "लसूण"] },
  { id: "grape", aliases: ["grape", "grapes", "angur", "द्राक्ष", "द्राक्षे", "अंगूर"] },
  { id: "green_gram", aliases: ["green gram", "greengram", "moong", "mung", "मूंग"] },
  { id: "groundnut", aliases: ["groundnut", "peanut", "moongphali", "भुईमूग"] },
  { id: "jowar", aliases: ["jowar", "sorghum", "milo", "ज्वारी"] },
  { id: "maize", aliases: ["maize", "sweet corn", "corn", "makka", "मक्का"] },
  { id: "mango", aliases: ["mango", "aam", "आंबा"] },
  { id: "marigold", aliases: ["marigold", "genda", "झेंडू"] },
  { id: "mustard", aliases: ["mustard", "sarson", "rai", "मोहरी"] },
  { id: "okra", aliases: ["okra", "lady finger", "ladyfinger", "bhindi", "भेंडी", "भिंडी"] },
  { id: "onion", aliases: ["onion", "pyaaz", "kanda", "प्याज", "कांदा"] },
  { id: "paddy", aliases: ["paddy", "rice", "dhan", "धान", "तांदूळ", "भात", "चावल"] },
  { id: "pigeon_pea", aliases: ["pigeon pea", "pigeonpea", "red gram", "redgram", "arhar", "toor", "tur", "तूर", "अरहर"] },
  { id: "pomegranate", aliases: ["pomegranate", "anar", "डाळिंब"] },
  { id: "potato", aliases: ["potato", "alu", "बटाटा", "आलू"] },
  { id: "safflower", aliases: ["safflower", "kardai", "करडी"] },
  { id: "sapota", aliases: ["sapota", "chikoo", "चिकू"] },
  { id: "sesame", aliases: ["sesame", "til", "तीळ"] },
  { id: "soybean", aliases: ["soybean", "soyabean", "soy", "सोयाबीन"] },
  { id: "sponge_gourd", aliases: ["sponge gourd", "loofah", "ghia"] },
  { id: "sugarcane", aliases: ["sugarcane", "sugar cane", "ganna", "ऊस", "गन्ना"] },
  { id: "sunflower", aliases: ["sunflower", "surajmukhi", "सूर्यफूल"] },
  { id: "tomato", aliases: ["tomato", "tamatar", "टोमॅटो", "टमाटर"] },
  { id: "wheat", aliases: ["wheat", "gehu", "गहू", "गेहूं", "गेंहू"] },
  { id: "bottle_gourd", aliases: ["bottle gourd", "lauki", "दूधिया"] },
  { id: "snake_gourd", aliases: ["snake gourd", "chichinda"] },
  { id: "dolichos_bean", aliases: ["dolichos bean", "hyacinth bean", "sem"] },
  { id: "broccoli", aliases: ["broccoli"] },
  { id: "cluster_bean", aliases: ["cluster bean", "guar", "गवार"] },
  { id: "lettuce", aliases: ["lettuce"] },
  { id: "ridge_gourd", aliases: ["ridge gourd", "turia"] },
  { id: "pea", aliases: ["peas", "pea", "matar", "मटार"] },
  { id: "cherry_tomato", aliases: ["cherry tomato", "cherry tomatoes"] },
  { id: "french_bean", aliases: ["french bean", "french beans"] },
  { id: "double_bean", aliases: ["double bean", "double beans"] },
  { id: "fenugreek", aliases: ["fenugreek", "methi", "मेथी"] },
  { id: "guava", aliases: ["guava", "amrood", "पेरू"] },
  { id: "papaya", aliases: ["papaya", "papita", "पपई"] },
];

/**
 * These are distinct millets, not bajra. If one is named explicitly we must
 * not let the generic word "millet" resolve to bajra.
 */
const QUALIFIED_MILLET =
  /\b(finger|ragi|proso|foxtail|kodo|barnyard|little|italian)\s+millet\b|\bragi\b|\bnachani\b/i;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s_\-–/]+/g, " ")
    .replace(/[^a-z0-9\s\u0900-\u097f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsAlias(normalizedText: string, alias: string): boolean {
  if (/^[a-z0-9 ]+$/.test(alias)) {
    const escaped = alias.replace(/ /g, "\\s+");
    return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(normalizedText);
  }
  return normalizedText.includes(alias);
}

// Longest aliases first: "green gram" before "gram", "pigeon pea" before "pea".
const FLAT_ALIASES = CROP_ALIASES.flatMap((entry) =>
  entry.aliases.map((alias) => ({ id: entry.id, alias: normalize(alias) })),
)
  .filter((entry) => entry.alias.length > 0)
  .sort((a, b) => b.alias.length - a.alias.length);

/** Resolve any alias (or canonical id) to its canonical KB crop id. */
export function resolveCropAlias(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = normalize(value);
  if (!normalized || QUALIFIED_MILLET.test(normalized)) return null;
  for (const entry of FLAT_ALIASES) {
    if (containsAlias(normalized, entry.alias)) return entry.id;
  }
  return null;
}

/**
 * True when a query or a KB chunk's crop list refers to `cropId`, directly or
 * through an alias. Handles both `crop_id` and `crops`/`affected_crops` arrays.
 */
export function cropReferenceMatches(value: string | null | undefined, cropId: string): boolean {
  if (!value) return false;
  const normalized = normalize(value);
  return normalized === cropId || resolveCropAlias(normalized) === cropId;
}
