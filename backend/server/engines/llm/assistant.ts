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

  if (language === "हिंदी" || language === "hi") {

    return "Respond ONLY in natural, simple, respectful Hindi (Devanagari script: हिंदी) suitable for an Indian farmer. Do not reply in English.";

  }

  if (language === "मराठी" || language === "mr") {

    return "Respond ONLY in natural, simple, respectful Marathi (Devanagari script: मराठी) suitable for a Maharashtra farmer. Do not reply in English.";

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

    if (/drip|सिंच|ठिबक|water|पाणी|पानी|irrigation|borewell|well/.test(q) && s.categories.includes("irrigation")) hits += 5;

    if (/solar|सौर|pump|पंप|bijli|electricity|वीज|बिजली/.test(q) && (s.schemeCode.includes("KUSUM") || s.schemeCode.includes("SAUR") || s.schemeCode.includes("BALIRAJA"))) hits += 6;

    if (/loan|credit|कर्ज|ब्याज|व्याज|interest|kcc/.test(q) && (s.schemeCode === "KCC" || s.schemeCode === "PANJABRAO-INTEREST-REBATE")) hits += 6;

    if (/insurance|विमा|बीमा|crop loss|नुकसान|pmfby/.test(q) && s.categories.includes("insurance")) hits += 5;

    if (/income|पैसा|सन्मान|निधी|निधि|kisan|pm-kisan/.test(q) && s.categories.includes("income")) hits += 4;
    if (/pm.?kisan|सम्मान निधि|सन्मान निधी/.test(q) && s.schemeCode === "PM-KISAN") hits += 12;

    if (/tractor|machine|equipment|अवजारे|उपकरण|drone|ड्रोन/.test(q) && s.categories.includes("equipment")) hits += 5;

    if (/organic|सेंद्रिय|जैविक/.test(q) && s.categories.includes("organic")) hits += 5;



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

      language === "हिंदी"

        ? s.schemeNameHi || s.schemeNameEn

        : language === "मराठी"

          ? s.schemeNameMr || s.schemeNameEn

          : s.schemeNameEn,

    )

    .join(", ");



  if (language === "हिंदी") {

    return `${farmer.fullName} (${farmer.district}) की प्रोफ़ाइल के आधार पर सबसे उपयुक्त योजनाएँ हैं: ${names}। ${

      top ? `${top.schemeNameHi || top.schemeNameEn}: ${top.explanationHi}` : ""

    }`;

  }

  if (language === "मराठी") {

    return `${farmer.fullName} (${farmer.district}) यांच्या प्रोफाइलनुसार सर्वात योग्य योजना आहेत: ${names}. ${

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

    "Always give a helpful, specific 2-4 sentence answer citing the scheme name, benefit amount, eligibility status, document readiness %, and exact next action grounded ONLY in the verified data below. Never reply with a single-phrase yes/no.",

    `Farmer Profile: ${params.farmer.fullName}, ${params.farmer.district}, ${params.farmer.state}, Area: ${params.farmer.totalAreaHa} ha, Category: ${params.farmer.casteCategory}, Income: ₹${params.farmer.annualIncomeInr}, Irrigation: ${params.farmer.irrigationSource}, Crops: ${params.farmer.crops.map((c) => c.cropName).join(", ")}.`,

    `Top Relevant & Ranked Schemes:\n${schemeContext}`,

  ].join("\n\n");



  const citedSchemes = relevant.slice(0, 3).map((s) => ({

    schemeCode: s.schemeCode,

    slug: s.slug,

    name:

      params.language === "हिंदी"

        ? s.schemeNameHi || s.schemeNameEn

        : params.language === "मराठी"

          ? s.schemeNameMr || s.schemeNameEn

          : s.schemeNameEn,

    eligibilityStatus: s.eligibilityStatus,

    rankScore: s.rankScore,

  }));



  // 1. Try Gemini API across configured keys
  const geminiKeys = Array.from(new Set([process.env.GEMINI_API_KEY_LLM, process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY2].filter((k): k is string => Boolean(k))));
  const model = process.env.GEMINI_MODEL || process.env.GEMINI_MODEL2 || "gemini-3.5-flash-lite";
  for (const geminiKey of geminiKeys) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: params.query }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 1400 },
          }),
        },
      );
      clearTimeout(timeout);
      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return { answer: text, language: params.language, provider: "gemini", model, citedSchemes };
        }
      } else {
        console.warn(`[Assistant] Gemini HTTP ${resp.status} for ${model}`);
      }
    } catch (err) {
      console.warn("[Assistant] Gemini call failed, trying next key/fallback:", err instanceof Error ? err.message : String(err));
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

