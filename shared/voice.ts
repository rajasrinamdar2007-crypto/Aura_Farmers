import { z } from "zod";

const nullableText = z.string().nullable();
const nullableBoolean = z.boolean().nullable();

const confidence = z.preprocess(
  (value) => (typeof value === "number" && value > 1 ? value / 100 : value),
  z.number().min(0).max(1),
);

export const voiceCategorySchema = z.enum(["FARMER_SCHEME", "CROP_ADVISORY", "OTHER"]);

export const voiceMetadataSchema = z.object({
  // Scheme fields
  schemeName: nullableText,
  state: nullableText,
  district: nullableText,
  crop: nullableText,
  landHolding: nullableText,
  benefitOrSubsidy: nullableText,
  eligibility: nullableText,
  requiredDocuments: z.array(z.string()).nullable(),
  applicationStatusQuery: nullableBoolean,

  // Advisory fields
  cropVariety: nullableText,
  growthStage: nullableText,
  diseaseOrPest: nullableText,
  symptoms: nullableText,
  soilType: nullableText,
  irrigation: nullableText,
  location: nullableText,
  weather: nullableText,

  specificIntent: nullableText,
});

export const clarificationSchema = z.object({
  required: z.boolean(),
  question: nullableText,
});

export const voiceClassificationSchema = z.object({
  category: voiceCategorySchema,
  classificationConfidence: confidence,
  clarification: clarificationSchema,
  metadata: voiceMetadataSchema,
});

export const voiceAnalysisResultSchema = voiceClassificationSchema.extend({
  originalTranscription: z.string(),
  englishTranslation: z.string(),
  detectedLanguage: nullableText,
  mock: z.boolean().optional(),
});

export const voiceAnalyzeInputSchema = z.object({
  audioBase64: z.string().min(1),
  mimeType: z.string().min(1),
  fileName: z.string().optional(),
});

export type VoiceCategory = z.infer<typeof voiceCategorySchema>;
export type VoiceMetadata = z.infer<typeof voiceMetadataSchema>;
export type VoiceClarification = z.infer<typeof clarificationSchema>;
export type VoiceClassification = z.infer<typeof voiceClassificationSchema>;
export type VoiceAnalysisResult = z.infer<typeof voiceAnalysisResultSchema>;
export type VoiceAnalyzeInput = z.infer<typeof voiceAnalyzeInputSchema>;
