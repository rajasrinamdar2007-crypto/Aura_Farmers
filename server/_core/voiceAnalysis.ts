/**
 * Orchestrates the voice query pipeline:
 *   audio -> Sarvam AI (transcribe + translate) -> Gemini (classify + extract)
 *
 * Set VOICE_MOCK=1 for local UI testing without provider credentials.
 */
import {
  voiceAnalyzeInputSchema,
  voiceAnalysisResultSchema,
  type VoiceAnalyzeInput,
  type VoiceAnalysisResult,
} from "../../shared/voice";
import { classifyQueryWithGemini } from "./gemini";
import { transcribeAudioWithSarvam } from "./sarvam";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;

function mockResult(): VoiceAnalysisResult {
  return voiceAnalysisResultSchema.parse({
    originalTranscription: "माझ्या टोमॅटो पिकाच्या पानांवर डाग दिसत आहेत. काय करू?",
    englishTranslation: "I see spots on the leaves of my tomato crop. What should I do?",
    detectedLanguage: "mr-IN",
    category: "CROP_ADVISORY",
    classificationConfidence: 0.92,
    clarification: {
      required: true,
      question: "Which district are you in, and what stage is the tomato crop at?",
    },
    metadata: {
      schemeName: null,
      state: null,
      district: null,
      crop: "Tomato",
      landHolding: null,
      benefitOrSubsidy: null,
      eligibility: null,
      requiredDocuments: null,
      applicationStatusQuery: null,
      cropVariety: null,
      growthStage: null,
      diseaseOrPest: null,
      symptoms: "Spots on leaves",
      soilType: null,
      irrigation: null,
      location: null,
      weather: null,
      specificIntent: "Identify the cause of leaf spots and get treatment advice",
    },
    mock: true,
  });
}

export async function analyzeVoiceQuery(
  input: VoiceAnalyzeInput,
): Promise<VoiceAnalysisResult> {
  const parsedInput = voiceAnalyzeInputSchema.parse(input);
  const audioBuffer = Buffer.from(parsedInput.audioBase64, "base64");

  if (audioBuffer.length === 0) {
    throw new Error("The recording is empty. Please speak and try again.");
  }
  if (audioBuffer.length > MAX_AUDIO_BYTES) {
    throw new Error("The recording is too large. Keep it under 30 seconds.");
  }

  if (process.env.VOICE_MOCK === "1") {
    return mockResult();
  }

  const transcription = await transcribeAudioWithSarvam({
    audioBuffer,
    mimeType: parsedInput.mimeType,
    fileName: parsedInput.fileName,
  });
  const classification = await classifyQueryWithGemini(transcription.englishTranslation);

  return voiceAnalysisResultSchema.parse({
    originalTranscription: transcription.originalTranscription,
    englishTranslation: transcription.englishTranslation,
    detectedLanguage: transcription.detectedLanguage,
    ...classification,
    mock: false,
  });
}
