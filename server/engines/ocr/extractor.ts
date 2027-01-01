import { invokeLLM } from "../../_core/llm";

export type ExtractedOcrForm = {
  schemeName: string;
  schemeDescription: string;
  fields: { label: string; value: string }[];
  requiredDocuments: string[];
};

/**
 * Extracts structured scheme form details and entries from an uploaded image or PDF data URL.
 */
export async function extractSchemeFormFromDataUrl(params: {
  dataUrl: string;
  mimeType: string;
  fileName: string;
}): Promise<ExtractedOcrForm> {
  const isPdf = params.mimeType === "application/pdf";

  const mediaPart = isPdf
    ? {
        type: "file_url" as const,
        file_url: {
          url: params.dataUrl,
          mime_type: "application/pdf" as const,
        },
      }
    : {
        type: "image_url" as const,
        image_url: {
          url: params.dataUrl,
          detail: "high" as const,
        },
      };

  const result = await invokeLLM({
    model: "gemini-2.5-flash",
    messages: [
      {
        role: "system",
        content:
          "You are an OCR extraction engine for Indian agricultural government scheme forms. Extract the scheme name, a short description, all form fields/entries (label and value if filled, otherwise empty string), and any required documents mentioned. Return ONLY valid JSON.",
      },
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
    responseFormat: {
      type: "json_schema",
      json_schema: {
        name: "extracted_scheme_form",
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
      },
    },
  });

  const rawContent = result.choices[0]?.message?.content;
  const text = typeof rawContent === "string" ? rawContent : "";
  if (!text) {
    throw new Error("OCR returned an empty response.");
  }

  return JSON.parse(text) as ExtractedOcrForm;
}
