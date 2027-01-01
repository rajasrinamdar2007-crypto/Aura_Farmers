/**
 * OCR extraction for Indian agricultural government scheme forms.
 *
 * Uses Gemini vision directly when GEMINI_API_KEY (or GEMINI_API_KEY_LLM /
 * GEMINI_API_KEY2) is configured, and falls back to the generic forge LLM
 * gateway otherwise.
 */
import { configuredModels } from "../../_core/gemini";
import { invokeLLM, type JsonSchema } from "../../_core/llm";

export type ExtractedOcrForm = {
  schemeName: string;
  schemeDescription: string;
  fields: { label: string; value: string }[];
  requiredDocuments: string[];
};

const SYSTEM_PROMPT =
  "You are an OCR extraction engine for Indian agricultural government scheme forms. " +
  "Extract the scheme name, a short description, all form fields/entries (label and " +
  "value if filled, otherwise empty string), and any required documents mentioned. " +
  "Only transcribe text that is actually visible in the document. " +
  "Return ONLY valid JSON.";

const JSON_SCHEMA_NAME = "extracted_scheme_form";
const JSON_SCHEMA: JsonSchema = {
  name: JSON_SCHEMA_NAME,
  strict: true,
  schema: {
    type: "object",
    properties: {
      schemeName: { type: "string" },
      schemeDescription: { type: "string" },
      fields: {
        type: "array",
        items: {
          type: "object",
          properties: {
            label: { type: "string" },
            value: { type: "string" },
          },
          required: ["label", "value"],
          additionalProperties: false,
        },
      },
      requiredDocuments: {
        type: "array",
        items: { type: "string" },
      },
    },
    required: ["schemeName", "schemeDescription", "fields", "requiredDocuments"],
    additionalProperties: false,
  },
};

// Gemini's `responseFormat.text.schema` accepts additionalProperties: false,
// while the legacy `responseSchema` field rejects it with HTTP 400.
const GEMINI_RESPONSE_FORMAT = {
  text: {
    mimeType: "APPLICATION_JSON",
    schema: JSON_SCHEMA.schema,
  },
};

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_DATA_URL_BYTES = 15 * 1024 * 1024;

class GeminiOcrError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

class OcrFatalError extends Error {}

function cleanModelText(text: string): string {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function parseDataUrl(dataUrl: string, fallbackMimeType: string): { mimeType: string; data: string } {
  if (Buffer.byteLength(dataUrl, "utf8") > MAX_DATA_URL_BYTES) {
    throw new Error("Document is too large to scan. Please use a file under 12 MB.");
  }
  const match = /^data:([^;,]+)?(?:;[^,]*)?,(.*)$/s.exec(dataUrl);
  if (!match) {
    throw new Error("Invalid document data URL");
  }
  const rawData = match[2];
  const data = rawData.includes("%") ? safeDecodeUriComponent(rawData) : rawData;
  return {
    mimeType: match[1] || fallbackMimeType || "image/jpeg",
    data,
  };
}

function safeDecodeUriComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseExtractedForm(text: string): ExtractedOcrForm {
  const cleaned = cleanModelText(text);
  if (!cleaned) {
    throw new Error("OCR returned an empty response.");
  }
  let parsed: Partial<ExtractedOcrForm>;
  try {
    parsed = JSON.parse(cleaned) as Partial<ExtractedOcrForm>;
  } catch {
    throw new Error("OCR returned invalid JSON. Please try a clearer image.");
  }
  return {
    schemeName: typeof parsed.schemeName === "string" ? parsed.schemeName : "",
    schemeDescription: typeof parsed.schemeDescription === "string" ? parsed.schemeDescription : "",
    fields: Array.isArray(parsed.fields)
      ? parsed.fields
          .filter((f): f is { label: string; value: string } => Boolean(f && typeof f.label === "string"))
          .map((f) => ({
            label: f.label.trim().replace(/[:\s]+$/, ""),
            value: (typeof f.value === "string" ? f.value : "").trim(),
          }))
      : [],
    requiredDocuments: Array.isArray(parsed.requiredDocuments)
      ? parsed.requiredDocuments.filter((doc): doc is string => typeof doc === "string")
      : [],
  };
}

function ocrModels(): string[] {
  const requested = process.env.GEMINI_OCR_MODEL?.trim();
  const candidates = [
    ...(requested ? [requested] : []),
    configuredModels()[0],
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
  ];
  return [...new Set(candidates)];
}

function geminiApiKey(): string | undefined {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_LLM ||
    process.env.GEMINI_API_KEY2
  );
}

async function extractWithGemini(
  apiKey: string,
  params: { dataUrl: string; mimeType: string; fileName: string },
): Promise<ExtractedOcrForm> {
  const { mimeType, data } = parseDataUrl(params.dataUrl, params.mimeType);
  const models = ocrModels();
  const url = "https://generativelanguage.googleapis.com/v1beta/models";
  let lastError: Error | null = null;

  for (const model of models) {
    try {
      const response = await fetch(`${url}/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Extract the scheme details and all form entries from this document (${params.fileName}).`,
                },
                { inline_data: { mime_type: mimeType, data } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            responseFormat: GEMINI_RESPONSE_FORMAT,
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new GeminiOcrError(
          `OCR extraction failed (${model}): ${response.status} ${body.slice(0, 300) || response.statusText}`,
          response.status,
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        promptFeedback?: { blockReason?: string };
      };
      const text = payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .filter((part) => part.length > 0)
        .join("\n");
      if (!text) {
        if (payload.promptFeedback?.blockReason) {
          throw new OcrFatalError(`OCR blocked by provider: ${payload.promptFeedback.blockReason}`);
        }
        throw new Error("OCR returned an empty response.");
      }
      return parseExtractedForm(text);
    } catch (error) {
      // A 400 or blocked response means the request/content is invalid — other models cannot fix it.
      if (error instanceof OcrFatalError) throw error;
      if (error instanceof GeminiOcrError && error.status < 500 && error.status !== 404 && error.status !== 429) {
        throw error;
      }
      if (error instanceof DOMException && error.name === "TimeoutError") {
        lastError = new Error(`OCR timed out while calling ${model}. Please try a smaller or clearer document.`);
        continue;
      }
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw lastError ?? new Error("OCR extraction failed. Please try again.");
}

async function extractWithForge(
  params: { dataUrl: string; mimeType: string; fileName: string },
): Promise<ExtractedOcrForm> {
  const { mimeType } = parseDataUrl(params.dataUrl, params.mimeType);
  const isPdf = mimeType === "application/pdf";
  const mediaPart = isPdf
    ? ({
        type: "file_url" as const,
        file_url: {
          url: params.dataUrl,
          mime_type: "application/pdf" as const,
        },
      })
    : ({
        type: "image_url" as const,
        image_url: {
          url: params.dataUrl,
          detail: "high" as const,
        },
      });

  const result = await invokeLLM({
    model: process.env.GEMINI_OCR_MODEL || "gemini-2.5-flash",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Extract the scheme details and all form entries from this document (${params.fileName}).`,
          },
          mediaPart,
        ],
      },
    ],
    responseFormat: { type: "json_schema", json_schema: JSON_SCHEMA },
  });

  const rawContent = result.choices[0]?.message?.content;
  return parseExtractedForm(typeof rawContent === "string" ? rawContent : "");
}

/**
 * Extracts structured scheme form details and entries from an uploaded image or PDF data URL.
 */
export async function extractSchemeFormFromDataUrl(params: {
  dataUrl: string;
  mimeType: string;
  fileName: string;
}): Promise<ExtractedOcrForm> {
  const apiKey = geminiApiKey();
  if (apiKey) return extractWithGemini(apiKey, params);
  return extractWithForge(params);
}
