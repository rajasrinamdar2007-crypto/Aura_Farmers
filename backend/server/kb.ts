import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";
import { cropReferenceMatches, resolveCropAlias } from "./crop-aliases";
import { resolveKvkHelpline, type KvkHelpline } from "./kvk-helplines";

/**
 * Advisory fields extracted from a voice query. They are passed to askAdvisor
 * so KB retrieval is driven by the farmer's intent + metadata, not only raw text.
 */
const advisorHintsSchema = z.object({
  crop: z.string().nullable().optional(),
  cropVariety: z.string().nullable().optional(),
  growthStage: z.string().nullable().optional(),
  diseaseOrPest: z.string().nullable().optional(),
  symptoms: z.string().nullable().optional(),
  soilType: z.string().nullable().optional(),
  irrigation: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  weather: z.string().nullable().optional(),
  specificIntent: z.string().nullable().optional(),
});

export type AdvisorHints = z.infer<typeof advisorHintsSchema>;

/** Drop null/blank extracted fields so they never pollute retrieval or prompts. */
function cleanHints(hints: AdvisorHints | undefined): Record<string, string> {
  const cleaned: Record<string, string> = {};
  if (!hints) return cleaned;
  for (const [key, value] of Object.entries(hints)) {
    if (typeof value === "string" && value.trim()) cleaned[key] = value.trim();
  }
  return cleaned;
}

const getSupabaseConfig = () => {
  const url = process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY) are required");
  }
  return { url: url.replace(/\/$/, ""), key };
};

async function supabaseGet<T>(path: string): Promise<T> {
  const { url, key } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/${path}`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase GET ${path} failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function supabaseRpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const { url, key } = getSupabaseConfig();
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Supabase RPC ${fn} failed (${res.status}): ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function embedQuery(text: string): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_LLM || process.env.GEMINI_API_KEY2;
  if (!apiKey) return null;
  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: { parts: [{ text }] },
          outputDimensionality: 768,
        }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { embedding?: { values?: number[] } };
    const values = data.embedding?.values;
    return Array.isArray(values) && values.length === 768 ? values : null;
  } catch {
    return null;
  }
}

type ChunkMatch = { id: string; content: string; metadata: Record<string, unknown> | null; similarity?: number };

async function searchKbChunks(query: string, cropId: string | null): Promise<ChunkMatch[]> {
  const embedding = await embedQuery(query);
  if (!embedding) return [];
  try {
    const rows = await supabaseRpc<ChunkMatch[]>("hybrid_search_kb_chunks", {
      query_text: query,
      query_embedding: embedding,
      match_threshold: 0.2,
      match_count: 8,
    });
    if (!Array.isArray(rows)) return [];
    const filtered = cropId
      ? rows.filter((r) => {
          const meta = r.metadata ?? {};
          const references = [meta.crop_id, meta.affected_crops, meta.crops];
          return references.some((reference) =>
            Array.isArray(reference)
              ? reference.some((value) =>
                  cropReferenceMatches(typeof value === "string" ? value : null, cropId),
                )
              : cropReferenceMatches(typeof reference === "string" ? reference : null, cropId),
          );
        })
      : rows;
    return (filtered.length > 0 ? filtered : rows).slice(0, 5);
  } catch {
    try {
      const rawRows = await supabaseGet<Array<{
        chunk_id: string;
        source_title?: string;
        crops?: string[];
        issues?: string[];
        page_numbers?: number[];
        text_en?: string;
        text_original?: string;
      }>>("kb_chunks?select=chunk_id,source_title,crops,issues,page_numbers,text_en,text_original&limit=160");
      const terms = query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
      const scored = rawRows.map((row) => {
        const txt = `${row.text_en ?? ""} ${row.text_original ?? ""} ${(row.crops ?? []).join(" ")} ${(row.issues ?? []).join(" ")}`.toLowerCase();
        let score = 0;
        if (cropId && (row.crops ?? []).some((c) => cropReferenceMatches(c, cropId))) score += 10;
        for (const t of terms) {
          if (txt.includes(t)) score += 2;
        }
        return {
          score,
          match: {
            id: row.chunk_id,
            content: (row.text_en || row.text_original || "").trim(),
            metadata: { source_title: row.source_title ?? "Knowledge Base", pages: row.page_numbers ?? [], crop_id: row.crops?.[0] ?? null },
          } as ChunkMatch,
        };
      }).filter((x) => x.score > 0 && x.match.content.length > 15);
      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, 5).map((x) => x.match);
    } catch {
      return [];
    }
  }
}

export interface CropTip {
  category: string;
  text: string;
}

/** All columns of public.crops_catalog, so any field change is visible immediately. */
export interface CropRow {
  crop_id: string;
  crop_name_en: string;
  crop_name_mr: string | null;
  regions: string[];
  season: string[] | null;
  varieties: string[];
  tips_advice: CropTip[];
  stage_operations: string[];
  associated_pests: string[];
  associated_diseases: string[];
  source_refs: Array<{ source_title: string; pages: number[] }>;
  updated_at?: string | null;
  [field: string]: unknown;
}

/** All columns of public.diseases_pests_catalog, so any field change is visible immediately. */
export interface IssueRow {
  issue_id: string;
  name_en: string;
  type: "pest" | "disease";
  affected_crops: string[];
  chemical_controls: Array<{
    active_ingredient: string;
    formulation_or_notes: string;
    dose: string;
  }>;
  biological_and_mechanical_controls: string[];
  cultural_preventive_measures: string[];
  source_refs: Array<{ source_title: string; pages: number[] }>;
  updated_at?: string | null;
  [field: string]: unknown;
}

/**
 * Score and select only the most relevant tips_advice items for a specific crop
 * and user query, rather than dumping the entire crop record.
 */
function selectRelevantTips(tips: CropTip[], query: string, maxTips = 4): CropTip[] {
  const ql = query.toLowerCase();
  // Generic terms appear in almost every category name; counting them would
  // pull unrelated tips (e.g. "weed management" for "nutrient management").
  const genericWords = new Set(["management", "treatment", "control", "practice", "practices", "advice", "care", "should", "about"]);
  const words = ql
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !genericWords.has(w));

  const topicBoost: Record<string, string[]> = {
    seed_treatment: ["seed", "treat", "sow", "germination", "rhizobium", "trichoderma", "psb"],
    nutrient_management: ["fertilizer", "npk", "urea", "nitrogen", "phosphorus", "potash", "manure", "fym", "nutrient", "zinc", "boron"],
    pest_management: ["pest", "insect", "borer", "thrips", "mite", "aphid", "fly", "caterpillar", "spray", "control"],
    disease_management: ["disease", "blight", "wilt", "rot", "mildew", "rust", "fungus", "virus", "spot", "fungicide"],
    weed_management: ["weed", "herbicide", "pendimethalin", "weeding"],
    irrigation_management: ["water", "irrigat", "drip", "sprinkler", "moisture", "rain"],
    variety_and_sowing: ["variety", "varieties", "spacing", "seed rate", "sowing", "hybrid"],
  };

  const scored = tips.map((tip) => {
    const tl = tip.text.toLowerCase();
    const cl = tip.category.toLowerCase();
    let score = 0;

    for (const w of words) {
      if (tl.includes(w)) score += 3;
      if (cl.includes(w)) score += 4;
    }
    for (const [cat, kws] of Object.entries(topicBoost)) {
      if (cl.includes(cat)) {
        // The intent named this exact topic: strongest signal.
        if (ql.includes(cat) || ql.includes(cat.replace(/_/g, " "))) score += 8;
        else if (kws.some((k) => ql.includes(k))) score += 5;
      }
    }
    return { tip, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((s) => s.score > 0).slice(0, maxTips).map((s) => s.tip);
  return top.length > 0 ? top : tips.slice(0, Math.min(2, tips.length));
}

async function callGeminiAdvisor(
  query: string,
  language: "en" | "mr" | "hi",
  crop: CropRow | null,
  relevantTips: CropTip[],
  issues: IssueRow[],
  chunks: ChunkMatch[],
  hints: Record<string, string>,
): Promise<{ answerMarkdown: string; citations: Array<{ source_title: string; pages: number[] }>; safetyNote: string }> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_LLM || process.env.GEMINI_API_KEY2;
  const langName = language === "mr" ? "Marathi" : language === "hi" ? "Hindi" : "English";

  const chunkCitations = chunks
    .map((c) => {
      const meta = c.metadata ?? {};
      const title = typeof meta.source_title === "string" ? meta.source_title : "Knowledge Base";
      const pages = Array.isArray(meta.pages) ? meta.pages.filter((p): p is number => typeof p === "number") : [];
      return { source_title: title, pages };
    })
    .filter((c, i, arr) => arr.findIndex((x) => x.source_title === c.source_title && String(x.pages) === String(c.pages)) === i)
    .slice(0, 5);

  const mergedCitations = [...(crop?.source_refs ?? []), ...chunkCitations]
    .filter((c, i, arr) => arr.findIndex((x) => x.source_title === c.source_title) === i)
    .slice(0, 4);

  if (!apiKey) {
    const lines = relevantTips.map((t) => `- **${t.category.replace(/_/g, " ")}**: ${t.text}`);
    const chunkLines = chunks.slice(0, 2).map((c) => `- ${c.content.slice(0, 280).trim()}`);
    const body = lines.length > 0 ? lines : chunkLines;
    return {
      answerMarkdown:
        body.length > 0
          ? `Relevant guidance for **${crop?.crop_name_en ?? "your query"}**:\n\n${body.join("\n")}`
          : "No matching crop advisory found in the knowledge base for this question.",
      citations: mergedCitations,
      safetyNote: "Always verify chemical dosages on the product label or with your local Krishi Vigyan Kendra before spraying.",
    };
  }

  const contextParts: string[] = [];
  if (crop) {
    contextParts.push(`Crop: ${crop.crop_name_en} (${crop.crop_id})`);
    if (crop.regions?.length) contextParts.push(`Regions: ${crop.regions.join(", ")}`);
    if (crop.varieties?.length) contextParts.push(`Varieties: ${crop.varieties.slice(0, 12).join(", ")}`);
    if (relevantTips.length) {
      contextParts.push(
        "Relevant tips (use only what answers the question):\n" +
          relevantTips.map((t, i) => `${i + 1}. [${t.category}] ${t.text}`).join("\n"),
      );
    }
  }
  if (issues.length) {
    contextParts.push(
      "Relevant pests/diseases:\n" +
        issues
          .slice(0, 3)
          .map(
            (iss) =>
              `- ${iss.name_en} (${iss.type}, foliar/crop disease affecting ${crop?.crop_name_en ?? iss.affected_crops.slice(0, 4).join(", ")}): cultural=${iss.cultural_preventive_measures.slice(0, 2).join("; ") || "n/a"}; bio=${iss.biological_and_mechanical_controls.slice(0, 2).join("; ") || "n/a"}; chem=${iss.chemical_controls
                .slice(0, 3)
                .map((c) => `${c.active_ingredient} ${c.dose || c.formulation_or_notes}`)
                .join(", ") || "n/a"}`,
          )
          .join("\n"),
    );
  }
  if (chunks.length) {
    contextParts.push(
      "Retrieved knowledge chunks (ground truth):\n" +
        chunks
          .slice(0, 5)
          .map((c, i) => {
            const meta = c.metadata ?? {};
            const src = typeof meta.source_title === "string" ? meta.source_title : "KB";
            return `${i + 1}. [${src}] ${c.content.slice(0, 700).trim()}`;
          })
          .join("\n"),
    );
  }
  if (Object.keys(hints).length > 0) {
    contextParts.push(
      "Farmer's stated details (use these to stay on the asked intent):\n" +
        Object.entries(hints)
          .map(([key, value]) => `- ${key}: ${value}`)
          .join("\n"),
    );
  }

  const prompt = [
    `You are an expert Indian agricultural advisor. Answer the farmer's question in ${langName}.`,
    `STRICT RULES:`,
    `- Use ONLY the CONTEXT below. Do not invent doses, products, or facts.`,
    `- Answer ONLY what the farmer asked, for the specific crop mentioned. Do NOT dump unrelated crops or unrelated sections.`,
    `- If the question is about one crop, never include advice for other crops.`,
    `- Match the farmer's stated intent (for example "nutrient management") to the corresponding KB tip category and answer that only.`,
    `- Treat alternative crop names in the question as the canonical crop given in context (e.g. millet/pearl millet = bajra; eggplant/bringal/baingan = brinjal).`,
    `- Be concise and practical. Prefer short bullet points with exact doses/units when present in context.`,
    `- If the context does not contain the answer, say clearly what is missing.`,
    ``,
    `CONTEXT:`,
    contextParts.join("\n\n") || "No matching context found.",
    ``,
    `FARMER QUESTION: ${query}`,
  ].join("\n");

  const model = process.env.GEMINI_MODEL || process.env.GEMINI_MODEL2 || "gemini-3.5-flash-lite";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1400 },
      }),
    },
  );

  if (!res.ok) {
    const lines = relevantTips.map((t) => `- **${t.category.replace(/_/g, " ")}**: ${t.text}`);
    return {
      answerMarkdown:
        lines.length > 0
          ? `Relevant guidance for **${crop?.crop_name_en ?? "your query"}**:\n\n${lines.join("\n")}`
          : "Unable to reach AI service right now. Showing no KB match.",
      citations: mergedCitations,
      safetyNote: "Verify chemical dosages on the product label or with your local agricultural officer.",
    };
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const answerMarkdown =
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
    "No response generated.";

  return {
    answerMarkdown,
    citations: mergedCitations,
    safetyNote:
      language === "mr"
        ? "कोणतीही फवारणी करण्यापूर्वी औषधाच्या लेबलवरील प्रमाण तपासा किंवा जवळच्या कृषी विज्ञान केंद्राचा सल्ला घ्या."
        : language === "hi"
          ? "किसी भी छिड़काव से पहले दवा के लेबल पर सही मात्रा जांचें या अपने नजदीकी कृषि विज्ञान केंद्र से सलाह लें।"
          : "Always verify chemical dosages on the product label or with your local Krishi Vigyan Kendra before spraying.",
  };
}

export const kbRouter = router({
  listCrops: publicProcedure
    .input(
      z
        .object({
          search: z.string().optional(),
          region: z.string().optional(),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      const rows = await supabaseGet<CropRow[]>(
        "crops_catalog?select=*&order=crop_name_en.asc",
      );
      const search = input?.search?.trim().toLowerCase();
      const resolvedSearchCrop = resolveCropAlias(search);
      const region = input?.region?.trim().toLowerCase();

      return rows
        .filter((r) => {
          if (
            search &&
            !r.crop_name_en.toLowerCase().includes(search) &&
            !r.crop_id.includes(search) &&
            r.crop_id !== resolvedSearchCrop
          ) {
            return false;
          }
          if (region && !r.regions.some((reg) => reg.toLowerCase().includes(region))) {
            return false;
          }
          return true;
        })
        .map((r) => ({
          ...r,
          tipCount: Array.isArray(r.tips_advice) ? r.tips_advice.length : 0,
        }));
    }),

  getCrop: publicProcedure
    .input(z.object({ cropId: z.string(), category: z.string().optional() }))
    .query(async ({ input }) => {
      const cropId = resolveCropAlias(input.cropId) ?? input.cropId;
      const rows = await supabaseGet<CropRow[]>(
        `crops_catalog?crop_id=eq.${encodeURIComponent(cropId)}&limit=1`,
      );
      const crop = rows[0] ?? null;
      if (!crop) return null;
      if (input.category) {
        crop.tips_advice = crop.tips_advice.filter((t) => t.category === input.category);
      }
      return crop;
    }),

  listIssues: publicProcedure
    .input(
      z
        .object({
          type: z.enum(["pest", "disease"]).optional(),
          cropId: z.string().optional(),
          search: z.string().optional(),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      const rows = await supabaseGet<IssueRow[]>(
        "diseases_pests_catalog?select=*&order=name_en.asc",
      );
      const search = input?.search?.trim().toLowerCase();
      const cropId = resolveCropAlias(input?.cropId);
      return rows.filter((r) => {
        if (input?.type && r.type !== input.type) return false;
        if (cropId && !r.affected_crops.includes(cropId)) return false;
        if (search && !r.name_en.toLowerCase().includes(search) && !r.issue_id.includes(search)) {
          return false;
        }
        return true;
      });
    }),

  getIssue: publicProcedure
    .input(z.object({ issueId: z.string() }))
    .query(async ({ input }) => {
      const rows = await supabaseGet<IssueRow[]>(
        `diseases_pests_catalog?issue_id=eq.${encodeURIComponent(input.issueId)}&limit=1`,
      );
      return rows[0] ?? null;
    }),

  askAdvisor: publicProcedure
    .input(
      z.object({
        query: z.string().min(2),
        cropId: z.string().optional(),
        region: z.string().optional(),
        language: z.enum(["en", "mr", "hi"]).default("en"),
        metadata: advisorHintsSchema.optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const allCrops = await supabaseGet<CropRow[]>("crops_catalog?select=*");

      // Intent + extracted metadata drive retrieval. Only non-null extracted fields are used.
      const hints = cleanHints(input.metadata);
      const searchQuery = [
        input.query,
        hints.specificIntent,
        hints.diseaseOrPest,
        hints.symptoms,
        hints.growthStage,
        hints.cropVariety,
        hints.soilType,
        hints.irrigation,
      ]
        .filter(Boolean)
        .join(". ");
      const searchLower = searchQuery.toLowerCase();

      const regionNorm = input.region?.trim().toLowerCase();
      const cropPool = regionNorm
        ? allCrops.filter((c) => c.regions?.some((r) => r.toLowerCase().includes(regionNorm)))
        : allCrops;
      const metaCropId = resolveCropAlias(hints.crop);
      const queryCropId = resolveCropAlias(searchQuery);
      const metaCrop = hints.crop?.toLowerCase();
      const cropNameMatches = (crop: CropRow, name: string) =>
        [crop.crop_name_en, crop.crop_name_mr, crop.crop_id]
          .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
          .map((value) => value.toLowerCase().replace(/_/g, " "))
          .some((candidate) => candidate === name || candidate.includes(name));
      const matchedCrop =
        (input.cropId ? allCrops.find((c) => c.crop_id === input.cropId) : undefined) ||
        (metaCropId ? allCrops.find((c) => c.crop_id === metaCropId) : undefined) ||
        (queryCropId ? allCrops.find((c) => c.crop_id === queryCropId) : undefined) ||
        (metaCrop ? allCrops.find((c) => cropNameMatches(c, metaCrop)) : undefined) ||
        (cropPool.length ? cropPool : allCrops).find(
          (c) =>
            searchLower.includes(c.crop_name_en.toLowerCase()) ||
            searchLower.includes(c.crop_id.replace(/_/g, " ")) ||
            (c.crop_name_mr && searchLower.includes(c.crop_name_mr.toLowerCase())),
        ) ||
        null;

      // Normalize colloquial names so the prompt and UI show the KB crop name.
      if (matchedCrop && hints.crop && resolveCropAlias(hints.crop) === matchedCrop.crop_id) {
        hints.crop = matchedCrop.crop_name_en;
      }

      const relevantTips = matchedCrop
        ? selectRelevantTips(matchedCrop.tips_advice ?? [], searchQuery, 4)
        : [];

      const allIssues = await supabaseGet<IssueRow[]>("diseases_pests_catalog?select=*");
      const issueHint = hints.diseaseOrPest?.toLowerCase();
      // Filter issues to the asked crop and/or explicitly named issue; never dump unrelated crop issues.
      const relevantIssues = allIssues.filter((iss) => {
        const issueName = iss.name_en.toLowerCase();
        const namedInQuery = searchLower.includes(issueName);
        const namedInHints =
          !!issueHint && (issueName.includes(issueHint) || issueHint.includes(issueName));
        const cropMatch = matchedCrop ? iss.affected_crops.includes(matchedCrop.crop_id) : false;
        const wantsControl =
          !!hints.diseaseOrPest ||
          /pest|disease|insect|fungus|blight|wilt|mildew|spot|spots|leaf|leaves|yellow|curl|rot|rust|dry|hole|damage|spray|dose|chemical|fungicide|insecticide|धब्ब|पत्त|डाग|रोग|किड|कीट|किडी|फवारणी|छिड़काव|पील|पिवळ|सड़|कुज|करपा|भुरी|बुरशी/.test(
            searchLower,
          );
        if (matchedCrop) return namedInQuery || namedInHints || (cropMatch && wantsControl);
        return namedInQuery || namedInHints;
      });
      const prefersDisease = /spot|spots|leaf|leaves|blight|rot|mildew|rust|yellow|wilt|fungus|धब्ब|डाग|रोग/.test(searchLower);
      relevantIssues.sort((a, b) => {
        const scoreIssue = (iss: IssueRow) => {
          let sc = 0;
          const nm = iss.name_en.toLowerCase();
          if (searchLower.includes(nm)) sc += 20;
          if (prefersDisease && iss.type === "disease") sc += 10;
          if (prefersDisease && nm.includes("blight")) sc += 6;
          return sc;
        };
        return scoreIssue(b) - scoreIssue(a);
      });

      const chunks = await searchKbChunks(searchQuery, matchedCrop?.crop_id ?? null);

      const { answerMarkdown, citations, safetyNote } = await callGeminiAdvisor(
        input.query,
        input.language,
        matchedCrop,
        relevantTips,
        relevantIssues.slice(0, 4),
        chunks,
        hints,
      );

      // Region comes from the farmer's location/district, the selected filter,
      // or the crop's known growing regions. Adds a tap-to-call KVK contact.
      const helpline: KvkHelpline | null = resolveKvkHelpline(
        input.region || hints.district || hints.location,
        matchedCrop?.regions?.[0],
      );
      const helplineLine = helpline
        ? input.language === "mr"
          ? `स्थानिक मार्गदर्शनासाठी ${helpline.kvkName} (${helpline.number}) येथे संपर्क साधा.`
          : input.language === "hi"
            ? `स्थानीय मार्गदर्शन के लिए ${helpline.kvkName} (${helpline.number}) पर संपर्क करें।`
            : `For local guidance, contact ${helpline.kvkName} on ${helpline.number}. ${helpline.note}`
        : "";
      const answerWithHelpline = helplineLine ? `${answerMarkdown}\n\n${helplineLine}` : answerMarkdown;

      return {
        cropId: matchedCrop?.crop_id ?? null,
        cropName: matchedCrop?.crop_name_en ?? null,
        answerMarkdown: answerWithHelpline,
        relevantTips,
        citations,
        safetyNote,
        helpline,
      };
    }),
});
