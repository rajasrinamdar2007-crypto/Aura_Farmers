import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { appRouter } from "../server/routers";

const cottonCrop = {
  crop_id: "cotton",
  crop_name_en: "Cotton",
  crop_name_mr: "कापूस",
  regions: ["Nashik"],
  varieties: ["BT Cotton"],
  tips_advice: [
    { category: "seed_treatment", text: "Treat cotton seed with trichoderma before sowing." },
    { category: "nutrient_management", text: "Apply 40 kg N per hectare in splits for cotton." },
    { category: "weed_management", text: "Use pendimethalin for cotton weed control." },
  ],
  source_refs: [{ source_title: "Cotton Guide", pages: [4] }],
};

const aliasCrops = [
  {
    crop_id: "bajra",
    crop_name_en: "Bajra",
    crop_name_mr: "बाजरा",
    regions: ["Nashik"],
    varieties: [],
    tips_advice: [{ category: "nutrient_management", text: "Apply fertilizer for bajra." }],
    source_refs: [],
  },
  {
    crop_id: "brinjal",
    crop_name_en: "Brinjal",
    crop_name_mr: "वांगी",
    regions: ["Nashik"],
    varieties: [],
    tips_advice: [{ category: "nutrient_management", text: "Apply fertilizer for brinjal." }],
    source_refs: [],
  },
];

function createCaller() {
  return appRouter.createCaller({ req: {} as any, res: {} as any, user: null });
}

function stubFetch(crops: unknown[], onPrompt?: (prompt: string) => void) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/rest/v1/crops_catalog")) return Response.json(crops);
    if (url.includes("/rest/v1/diseases_pests_catalog")) {
      return Response.json([
        {
          issue_id: "cotton_bollworm",
          name_en: "Bollworm",
          type: "pest",
          affected_crops: ["cotton"],
          chemical_controls: [
            { active_ingredient: "Cypermethrin", formulation_or_notes: "EC", dose: "2 ml/L" },
          ],
          biological_and_mechanical_controls: [],
          cultural_preventive_measures: [],
          source_refs: [],
        },
      ]);
    }
    if (url.includes(":embedContent")) {
      return Response.json({ embedding: { values: new Array(768).fill(0.1) } });
    }
    if (url.includes("/rest/v1/rpc/hybrid_search_kb_chunks")) return Response.json([]);
    if (url.includes(":generateContent")) {
      const body = JSON.parse(String(init?.body)) as {
        contents: Array<{ parts: Array<{ text: string }> }>;
      };
      onPrompt?.(body.contents[0].parts[0].text);
      return Response.json({
        candidates: [{ content: { parts: [{ text: "Apply 40 kg N per hectare in splits." }] } }],
      });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
}

describe("kb.askAdvisor with voice intent + metadata", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-key");
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    vi.stubEnv("GEMINI_EMBEDDING_MODEL", "text-embedding-004");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("matches the extracted crop/intent to KB tips and returns a grounded answer", async () => {
    let advisorPrompt = "";
    stubFetch([cottonCrop], (prompt) => {
      advisorPrompt = prompt;
    });

    const result = await createCaller().kb.askAdvisor({
      query: "What should I do?",
      language: "en",
      metadata: {
        crop: "cotton",
        specificIntent: "nutrient management and seed treatment",
        symptoms: null,
        growthStage: null,
        diseaseOrPest: null,
      },
    });

    expect(result.cropId).toBe("cotton");
    expect(result.cropName).toBe("Cotton");
    expect(result.answerMarkdown).toContain("Apply 40 kg N per hectare in splits.");
    const categories = result.relevantTips.map((tip) => tip.category);
    expect(categories).toContain("seed_treatment");
    expect(categories).toContain("nutrient_management");
    expect(categories).not.toContain("weed_management");
    expect(advisorPrompt).toContain("specificIntent: nutrient management and seed treatment");
    expect(advisorPrompt).toContain("Treat cotton seed with trichoderma before sowing.");
    expect(advisorPrompt).not.toContain("pendimethalin");
    // A nutrient/seed query must not drag in unrelated pest advice for the same crop.
    expect(advisorPrompt).not.toContain("Bollworm");
    expect(advisorPrompt).not.toContain("Cypermethrin");
    expect(result.helpline?.kvkName).toBe("KVK Nashik (Khandesh)");
    expect(["02532551234", "02532551235", "02532551236"]).toContain(result.helpline?.number);
    expect(result.answerMarkdown).toContain("KVK Nashik");
  });

  it("uses the explicitly selected region for the KVK helpline", async () => {
    stubFetch([cottonCrop]);
    const result = await createCaller().kb.askAdvisor({
      query: "What should I do?",
      language: "en",
      region: "Vidarbha",
    });
    expect(result.helpline?.kvkName).toBe("KVK Akola (Vidarbha)");
    expect(["07242551234", "07242551235", "07242551236"]).toContain(result.helpline?.number);
  });

  it.each([
    ["millet", "bajra", "Bajra"],
    ["pearl millet", "bajra", "Bajra"],
    ["eggplant", "brinjal", "Brinjal"],
    ["bringal", "brinjal", "Brinjal"],
    ["baingan", "brinjal", "Brinjal"],
  ])("resolves alternative name %s to %s", async (alias, cropId, cropName) => {
    let advisorPrompt = "";
    stubFetch(aliasCrops, (prompt) => {
      advisorPrompt = prompt;
    });

    const result = await createCaller().kb.askAdvisor({
      query: `How should I fertilize ${alias}?`,
      language: "en",
      metadata: { crop: alias, specificIntent: "nutrient management" },
    });

    expect(result.cropId).toBe(cropId);
    expect(result.cropName).toBe(cropName);
    expect(advisorPrompt).toContain(`Crop: ${cropName}`);
    expect(advisorPrompt).not.toContain(`- crop: ${alias}`);
  });

  it("does not mistake finger millet for bajra", async () => {
    stubFetch(aliasCrops);
    const result = await createCaller().kb.askAdvisor({
      query: "How to grow finger millet?",
      language: "en",
      metadata: { crop: "finger millet", specificIntent: "nutrient management" },
    });
    expect(result.cropId).toBeNull();
  });

  it("finds canonical crops through alias search in the advisory catalog", async () => {
    stubFetch(aliasCrops);
    const caller = createCaller();
    expect((await caller.kb.listCrops({ search: "millet" })).map((crop) => crop.crop_id)).toEqual([
      "bajra",
    ]);
    expect((await caller.kb.listCrops({ search: "eggplant" })).map((crop) => crop.crop_id)).toEqual([
      "brinjal",
    ]);
    expect((await caller.kb.listCrops({ search: "bringal" })).map((crop) => crop.crop_id)).toEqual([
      "brinjal",
    ]);
  });
});
