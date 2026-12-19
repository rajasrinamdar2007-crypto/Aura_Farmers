import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";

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
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004";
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
          return (
            meta.crop_id === cropId ||
            (Array.isArray(meta.affected_crops) && meta.affected_crops.includes(cropId))
          );
        })
      : rows;
    return (filtered.length > 0 ? filtered : rows).slice(0, 5);
  } catch {
    return [];
  }
}

export interface CropTip {
  category: string;
  text: string;
}

export interface CropRow {
  crop_id: string;
  crop_name_en: string;
  crop_name_mr: string | null;
  regions: string[];
  varieties: string[];
  tips_advice: CropTip[];
  stage_operations: string[];
  associated_pests: string[];
  associated_diseases: string[];
  source_refs: Array<{ source_title: string; pages: number[] }>;
}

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
}

/**
 * Score and select only the most relevant tips_advice items for a specific crop
 * and user query, rather than dumping the entire crop record.
 */
function selectRelevantTips(tips: CropTip[], query: string, maxTips = 4): CropTip[] {
  const ql = query.toLowerCase();
  const words = ql
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);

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
      if (cl.includes(cat) && kws.some((k) => ql.includes(k))) {
        score += 5;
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
): Promise<{ answerMarkdown: string; citations: Array<{ source_title: string; pages: number[] }>; safetyNote: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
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
              `- ${iss.name_en} (${iss.type}, crops: ${iss.affected_crops.slice(0, 5).join(", ")}): bio=${iss.biological_and_mechanical_controls.slice(0, 2).join("; ") || "n/a"}; chem=${iss.chemical_controls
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

  const prompt = [
    `You are an expert Indian agricultural advisor. Answer the farmer's question in ${langName}.`,
    `STRICT RULES:`,
    `- Use ONLY the CONTEXT below. Do not invent doses, products, or facts.`,
    `- Answer ONLY what the farmer asked, for the specific crop mentioned. Do NOT dump unrelated crops or unrelated sections.`,
    `- If the question is about one crop, never include advice for other crops.`,
    `- Be concise and practical. Prefer short bullet points with exact doses/units when present in context.`,
    `- If the context does not contain the answer, say clearly what is missing.`,
    ``,
    `CONTEXT:`,
    contextParts.join("\n\n") || "No matching context found.",
    ``,
    `FARMER QUESTION: ${query}`,
  ].join("\n");

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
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
        ? "?????? ???????????? ????? ?????? ???????? ?????? ????? ??????? ???? ??????????? ????? ?????."
        : language === "hi"
          ? "??????? ?? ???? ????? ?????? ???? ?? ?? ?? ?????? ?? ??????? ???? ??????? ?? ?????? ?????"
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
        "crops_catalog?select=crop_id,crop_name_en,crop_name_mr,regions,varieties,tips_advice&order=crop_name_en.asc",
      );
      const search = input?.search?.trim().toLowerCase();
      const region = input?.region?.trim().toLowerCase();

      return rows
        .filter((r) => {
          if (search && !r.crop_name_en.toLowerCase().includes(search) && !r.crop_id.includes(search)) {
            return false;
          }
          if (region && !r.regions.some((reg) => reg.toLowerCase().includes(region))) {
            return false;
          }
          return true;
        })
        .map((r) => ({
          crop_id: r.crop_id,
          crop_name_en: r.crop_name_en,
          crop_name_mr: r.crop_name_mr,
          regions: r.regions,
          varieties: r.varieties,
          tipCount: Array.isArray(r.tips_advice) ? r.tips_advice.length : 0,
        }));
    }),

  getCrop: publicProcedure
    .input(z.object({ cropId: z.string(), category: z.string().optional() }))
    .query(async ({ input }) => {
      const rows = await supabaseGet<CropRow[]>(
        `crops_catalog?crop_id=eq.${encodeURIComponent(input.cropId)}&limit=1`,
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
        "diseases_pests_catalog?select=issue_id,name_en,type,affected_crops&order=name_en.asc",
      );
      const search = input?.search?.trim().toLowerCase();
      return rows.filter((r) => {
        if (input?.type && r.type !== input.type) return false;
        if (input?.cropId && !r.affected_crops.includes(input.cropId)) return false;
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
      }),
    )
    .mutation(async ({ input }) => {
      const allCrops = await supabaseGet<CropRow[]>(
        "crops_catalog?select=crop_id,crop_name_en,crop_name_mr,regions,varieties,tips_advice,source_refs",
      );

      const ql = input.query.toLowerCase();
      const regionNorm = input.region?.trim().toLowerCase();
      const cropPool = regionNorm
        ? allCrops.filter((c) => c.regions?.some((r) => r.toLowerCase().includes(regionNorm)))
        : allCrops;
      const matchedCrop =
        (input.cropId ? allCrops.find((c) => c.crop_id === input.cropId) : undefined) ||
        (cropPool.length ? cropPool : allCrops).find(
          (c) =>
            ql.includes(c.crop_name_en.toLowerCase()) ||
            ql.includes(c.crop_id.replace(/_/g, " ")) ||
            (c.crop_name_mr && ql.includes(c.crop_name_mr.toLowerCase())),
        ) ||
        null;

      const relevantTips = matchedCrop
        ? selectRelevantTips(matchedCrop.tips_advice ?? [], input.query, 4)
        : [];

      const allIssues = await supabaseGet<IssueRow[]>(
        "diseases_pests_catalog?select=issue_id,name_en,type,affected_crops,chemical_controls,biological_and_mechanical_controls,cultural_preventive_measures,source_refs",
      );
      // Filter issues to the asked crop and/or explicitly named issue; never dump unrelated crop issues.
      const relevantIssues = allIssues.filter((iss) => {
        const nameMatch = ql.includes(iss.name_en.toLowerCase());
        const cropMatch = matchedCrop ? iss.affected_crops.includes(matchedCrop.crop_id) : false;
        if (matchedCrop) return nameMatch || (cropMatch && (ql.includes("pest") || ql.includes("disease") || ql.includes("control") || ql.includes("spray") || ql.includes("dose")));
        return nameMatch;
      });

      const chunks = await searchKbChunks(input.query, matchedCrop?.crop_id ?? null);

      const { answerMarkdown, citations, safetyNote } = await callGeminiAdvisor(
        input.query,
        input.language,
        matchedCrop,
        relevantTips,
        relevantIssues.slice(0, 4),
        chunks,
      );

      return {
        cropId: matchedCrop?.crop_id ?? null,
        cropName: matchedCrop?.crop_name_en ?? null,
        answerMarkdown,
        relevantTips,
        citations,
        safetyNote,
      };
    }),
});
