/**
 * Gemini query classification and metadata extraction.
 *
 * Only the English translation is sent. The response is constrained with a
 * JSON schema so the Home screen always receives the same shape.
 */
import { z } from "zod";

import {
  voiceClassificationSchema,
  type VoiceClassification,
  type VoiceMetadata,
} from "../../shared/voice";

// The Lite tier is the least in demand and cheapest. 3.1 Flash-Lite is the
// smallest stable model available to this key, so it is the primary choice.
const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";

const SYSTEM_PROMPT = `You classify a farmer's spoken query and extract metadata.
Categories:
- FARMER_SCHEME: government schemes, PM-KISAN, subsidies, insurance, eligibility, loans, documents, application status.
- CROP_ADVISORY: crop diseases, pests, fertilizers, irrigation, soil, crop growth, farming practices.
- OTHER: anything unrelated to farming schemes or crop advice.
Extract only facts explicitly present in the query. Use null for every missing detail. Never invent details.
Set clarification.required to true only when a detail essential for a useful answer is missing, and write one short clarification question.
classificationConfidence must be a number from 0 to 1.`;

const METADATA_KEYS: Array<keyof VoiceMetadata> = [
  "schemeName",
  "state",
  "district",
  "crop",
  "landHolding",
  "benefitOrSubsidy",
  "eligibility",
  "requiredDocuments",
  "applicationStatusQuery",
  "cropVariety",
  "growthStage",
  "diseaseOrPest",
  "symptoms",
  "soilType",
  "irrigation",
  "location",
  "weather",
  "specificIntent",
];

class GeminiRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function normalizeMetadata(value: unknown): VoiceMetadata {
  const source = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const metadata = {} as Record<string, unknown>;

  for (const key of METADATA_KEYS) {
    const raw = source[key];
    if (key === "applicationStatusQuery") {
      metadata[key] = typeof raw === "boolean" ? raw : null;
    } else if (key === "requiredDocuments") {
      metadata[key] = Array.isArray(raw) && raw.length > 0 ? raw.filter((item) => typeof item === "string") : null;
      if (Array.isArray(metadata[key]) && (metadata[key] as string[]).length === 0) {
        metadata[key] = null;
      }
    } else if (typeof raw === "string") {
      const trimmed = raw.trim();
      metadata[key] = trimmed.length > 0 ? trimmed : null;
    } else {
      metadata[key] = null;
    }
  }
  return metadata as VoiceMetadata;
}

function cleanModelText(text: string): string {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

export function configuredModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (!configured) return [DEFAULT_GEMINI_MODEL, ...FALLBACK_GEMINI_MODELS];
  return [configured, ...FALLBACK_GEMINI_MODELS.filter((model) => model !== configured)];
}

async function classifyWithModel(
  model: string,
  englishText: string,
  jsonSchema: Record<string, unknown>,
): Promise<VoiceClassification> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_LLM;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const response = await fetch(`${GEMINI_URL}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: englishText }] }],
      generationConfig: {
        temperature: 0,
        responseFormat: {
          text: {
            mimeType: "APPLICATION_JSON",
            schema: jsonSchema,
          },
        },
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new GeminiRequestError(
      `Gemini classification failed: ${response.status} ${body || response.statusText}`,
      response.status,
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    promptFeedback?: { blockReason?: string };
  };
  const modelText = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("");

  if (!modelText) {
    throw new GeminiRequestError(
      payload.promptFeedback?.blockReason
        ? `Gemini blocked the query: ${payload.promptFeedback.blockReason}`
        : "Gemini returned no classification",
      502,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleanModelText(modelText));
  } catch {
    throw new GeminiRequestError("Gemini returned invalid JSON", 502);
  }

  const raw = parsedJson && typeof parsedJson === "object" ? (parsedJson as Record<string, unknown>) : {};
  return voiceClassificationSchema.parse({
    category: raw.category,
    classificationConfidence: raw.classificationConfidence,
    clarification: raw.clarification,
    metadata: normalizeMetadata(raw.metadata),
  });
}

export async function classifyQueryWithGemini(
  englishText: string,
): Promise<VoiceClassification> {
  if (!(process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_LLM)) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const jsonSchema = z.toJSONSchema(voiceClassificationSchema) as Record<string, unknown>;
  delete jsonSchema.$schema;

  const models = configuredModels();
  let lastError: unknown;
  for (const [index, model] of models.entries()) {
    try {
      return await classifyWithModel(model, englishText, jsonSchema);
    } catch (error) {
      lastError = error;
      const overloaded =
        error instanceof GeminiRequestError && (error.status === 429 || error.status >= 500);
      if (!overloaded || index === models.length - 1) throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Gemini classification failed");
}
