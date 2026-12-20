import type { RankedSchemeEvaluation } from "../../../shared/farmerTypes";
import type { StoredFarmer } from "../../dataStore";

export interface AssistantResponse {
  answer: string;
  language: string;
  provider: "gemini" | "ollama" | "deterministic";
  model: string;
  citedSchemes: Array<{
    schemeCode: string;
    slug: string;
    name: string;
    eligibilityStatus: string;
    rankScore: number;
  }>;
}

function getLanguageInstruction(language: string): string {
  if (language === "αñ╣αñ┐αñéαñªαÑÇ" || language === "hi") {
    return "Respond ONLY in natural, simple, respectful Hindi (Devanagari script: αñ╣αñ┐αñéαñªαÑÇ) suitable for an Indian farmer. Do not reply in English.";
  }
  if (language === "αñ«αñ░αñ╛αñáαÑÇ" || language === "mr") {
    return "Respond ONLY in natural, simple, respectful Marathi (Devanagari script: αñ«αñ░αñ╛αñáαÑÇ) suitable for a Maharashtra farmer. Do not reply in English.";
  }
  return "Respond ONLY in clear, warm, plain English suitable for an Indian farmer.";
}

function selectRelevantSchemes(
  query: string,
  rankedSchemes: RankedSchemeEvaluation[],
): RankedSchemeEvaluation[] {
  const q = query.toLowerCase();
  const terms = q
    .split(/[^a-z0-9\u0900-\u097f]+/)
    .filter((t) => t.length >= 2);

  const scored = rankedSchemes.map((s) => {
    const hay = `${s.schemeCode} ${s.schemeNameEn} ${s.schemeNameHi ?? ""} ${s.schemeNameMr ?? ""} ${s.categories.join(" ")} ${s.benefitDescriptionEn} ${s.tag}`.toLowerCase();
    let hits = 0;
    for (const term of terms) {
      if (hay.includes(term)) hits += 3;
    }
    // Common bilingual keyword boosts
    if (/drip|αñ╕αñ┐αñéαñÜ|αñáαñ┐αñ¼αñò|water|αñ¬αñ╛αñúαÑÇ|αñ¬αñ╛αñ¿αÑÇ|irrigation|borewell|well/.test(q) && s.categories.includes("irrigation")) hits += 5;
    if (/solar|αñ╕αÑîαñ░|pump|αñ¬αñéαñ¬|bijli|electricity|αñ╡αÑÇαñ£|αñ¼αñ┐αñ£αñ▓αÑÇ/.test(q) && (s.schemeCode.includes("KUSUM") || s.schemeCode.includes("SAUR") || s.schemeCode.includes("BALIRAJA"))) hits += 6;
    if (/loan|credit|αñòαñ░αÑìαñ£|αñ¼αÑìαñ»αñ╛αñ£|αñ╡αÑìαñ»αñ╛αñ£|interest|kcc/.test(q) && (s.schemeCode === "KCC" || s.schemeCode === "PANJABRAO-INTEREST-REBATE")) hits += 6;
    if (/insurance|αñ╡αñ┐αñ«αñ╛|αñ¼αÑÇαñ«αñ╛|crop loss|αñ¿αÑüαñòαñ╕αñ╛αñ¿|pmfby/.test(q) && s.categories.includes("insurance")) hits += 5;
    if (/income|αñ¬αÑêαñ╕αñ╛|αñ╕αñ¿αÑìαñ«αñ╛αñ¿|αñ¿αñ┐αñºαÑÇ|αñ¿αñ┐αñºαñ┐|kisan|pm-kisan/.test(q) && s.categories.includes("income")) hits += 4;
    if (/tractor|machine|equipment|αñàαñ╡αñ£αñ╛αñ░αÑç|αñëαñ¬αñòαñ░αñú|drone|αñíαÑìαñ░αÑïαñ¿/.test(q) && s.categories.includes("equipment")) hits += 5;
    if (/organic|αñ╕αÑçαñéαñªαÑìαñ░αñ┐αñ»|αñ£αÑêαñ╡αñ┐αñò/.test(q) && s.categories.includes("organic")) hits += 5;

    return { item: s, score: hits * 10 + s.rankScore };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map((x) => x.item);
}

function buildDeterministicFallback(
  language: string,
  farmer: StoredFarmer,
  cited: RankedSchemeEvaluation[],
): string {
  const top = cited[0];
  const names = cited
    .slice(0, 3)
    .map((s) =>
      language === "αñ╣αñ┐αñéαñªαÑÇ"
        ? s.schemeNameHi || s.schemeNameEn
        : language === "αñ«αñ░αñ╛αñáαÑÇ"
          ? s.schemeNameMr || s.schemeNameEn
          : s.schemeNameEn,
    )
    .join(", ");

  if (language === "αñ╣αñ┐αñéαñªαÑÇ") {
    return `${farmer.fullName} (${farmer.district}) αñòαÑÇ αñ¬αÑìαñ░αÑïαñ½αñ╝αñ╛αñçαñ▓ αñòαÑç αñåαñºαñ╛αñ░ αñ¬αñ░ αñ╕αñ¼αñ╕αÑç αñëαñ¬αñ»αÑüαñòαÑìαññ αñ»αÑïαñ£αñ¿αñ╛αñÅαñü αñ╣αÑêαñé: ${names}αÑñ ${
      top ? `${top.schemeNameHi || top.schemeNameEn}: ${top.explanationHi}` : ""
    }`;
  }
  if (language === "αñ«αñ░αñ╛αñáαÑÇ") {
    return `${farmer.fullName} (${farmer.district}) αñ»αñ╛αñéαñÜαÑìαñ»αñ╛ αñ¬αÑìαñ░αÑïαñ½αñ╛αñçαñ▓αñ¿αÑüαñ╕αñ╛αñ░ αñ╕αñ░αÑìαñ╡αñ╛αññ αñ»αÑïαñùαÑìαñ» αñ»αÑïαñ£αñ¿αñ╛ αñåαñ╣αÑçαññ: ${names}. ${
      top ? `${top.schemeNameMr || top.schemeNameEn}: ${top.explanationMr}` : ""
    }`;
  }
  return `Based on ${farmer.fullName}'s profile (${farmer.district}, ${farmer.totalAreaHa} ha), top matching schemes are: ${names}. ${
    top ? `${top.schemeNameEn}: ${top.explanationEn}` : ""
  }`;
}

export async function askFarmerAssistant(params: {
  query: string;
  language: string;
  farmer: StoredFarmer;
  rankedSchemes: RankedSchemeEvaluation[];
}): Promise<AssistantResponse> {
  const relevant = selectRelevantSchemes(params.query, params.rankedSchemes);

  const schemeContext = relevant
    .map(
      (s) =>
        `- ${s.schemeCode} (${s.schemeNameEn}): status=${s.eligibilityStatus}, rank=#${s.rankPosition}, score=${s.rankScore}, docsReady=${s.documentReadinessPct}%, benefit="${s.benefitDescriptionEn}", missingDocs=[${s.missingDocuments.map((d) => d.nameEn).join(", ")}], portal=${s.primaryPortalUrl || "N/A"}`,
    )
    .join("\n");

  const systemPrompt = [
    "You are Farmer Assistant, a helpful, honest agricultural scheme advisor for Indian farmers.",
    getLanguageInstruction(params.language),
    "Keep answers concise (3-5 short sentences or bullet points), practical, and grounded ONLY in the farmer profile and verified scheme data below. Never invent subsidy amounts or promise guaranteed approval.",
    `Farmer Profile: ${params.farmer.fullName}, ${params.farmer.district}, ${params.farmer.state}, Area: ${params.farmer.totalAreaHa} ha, Category: ${params.farmer.casteCategory}, Income: Γé╣${params.farmer.annualIncomeInr}, Irrigation: ${params.farmer.irrigationSource}, Crops: ${params.farmer.crops.map((c) => c.cropName).join(", ")}.`,
    `Top Relevant & Ranked Schemes:\n${schemeContext}`,
  ].join("\n\n");

  const citedSchemes = relevant.slice(0, 3).map((s) => ({
    schemeCode: s.schemeCode,
    slug: s.slug,
    name:
      params.language === "αñ╣αñ┐αñéαñªαÑÇ"
        ? s.schemeNameHi || s.schemeNameEn
        : params.language === "αñ«αñ░αñ╛αñáαÑÇ"
          ? s.schemeNameMr || s.schemeNameEn
          : s.schemeNameEn,
    eligibilityStatus: s.eligibilityStatus,
    rankScore: s.rankScore,
  }));

  // 1. Try Gemini API if GEMINI_API_KEY is configured
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: params.query }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
          }),
        },
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            answer: text,
            language: params.language,
            provider: "gemini",
            model,
            citedSchemes,
          };
        }
      }
    } catch {
      // Fall through to Ollama
    }
  }

  // 2. Try Local Ollama (llama3.2:latest on port 11434)
  try {
    const ollamaUrl = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
    const ollamaModel = process.env.OLLAMA_MODEL || "llama3.2:latest";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    const resp = await fetch(`${ollamaUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: ollamaModel,
        stream: false,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: params.query },
        ],
        options: { temperature: 0.3, num_predict: 380 },
      }),
    });
    clearTimeout(timeout);
    if (resp.ok) {
      const data = (await resp.json()) as { message?: { content?: string } };
      const text = data.message?.content?.trim();
      if (text) {
        return {
          answer: text,
          language: params.language,
          provider: "ollama",
          model: ollamaModel,
          citedSchemes,
        };
      }
    }
  } catch {
    // Fall through to deterministic fallback
  }

  // 3. Deterministic scheme-aware multilingual fallback
  return {
    answer: buildDeterministicFallback(params.language, params.farmer, relevant),
    language: params.language,
    provider: "deterministic",
    model: "rule-grounded-fallback",
    citedSchemes,
  };
}
