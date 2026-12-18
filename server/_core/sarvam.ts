/**
 * Sarvam AI speech-to-text adapter.
 *
 * Two REST calls are made with `saaras:v4`:
 *  - `mode=transcribe` keeps the farmer's original words.
 *  - `mode=translate` produces the English text used for classification.
 *
 * Language detection is automatic (`language_code=unknown`), so Hindi,
 * Marathi and English speech are all supported without a client-side hint.
 */
import { z } from "zod";

const SARVAM_SPEECH_TO_TEXT_URL = "https://api.sarvam.ai/speech-to-text";
const SARVAM_MODEL = "saaras:v4";

const sarvamResponseSchema = z.object({
  transcript: z.string(),
  language_code: z.string().nullable().optional(),
  language_probability: z.number().nullable().optional(),
  request_id: z.string().nullable().optional(),
});

export type SarvamTranscription = {
  originalTranscription: string;
  englishTranslation: string;
  detectedLanguage: string | null;
  detectedLanguageConfidence: number | null;
};

type SarvamAudio = {
  audioBuffer: Buffer;
  mimeType: string;
  fileName?: string;
};

const MIME_TYPES: Record<string, { mimeType: string; extension: string }> = {
  "audio/webm": { mimeType: "audio/webm", extension: "webm" },
  "audio/mp4": { mimeType: "audio/mp4", extension: "m4a" },
  "audio/m4a": { mimeType: "audio/mp4", extension: "m4a" },
  "audio/x-m4a": { mimeType: "audio/mp4", extension: "m4a" },
  "audio/wav": { mimeType: "audio/wav", extension: "wav" },
  "audio/x-wav": { mimeType: "audio/wav", extension: "wav" },
  "audio/mpeg": { mimeType: "audio/mpeg", extension: "mp3" },
  "audio/mp3": { mimeType: "audio/mpeg", extension: "mp3" },
  "audio/ogg": { mimeType: "audio/ogg", extension: "ogg" },
  "audio/flac": { mimeType: "audio/flac", extension: "flac" },
};

function normalizeAudio(audio: SarvamAudio) {
  // Browsers report types like `audio/webm;codecs=opus`. Sarvam auto-detects the
  // codec, but the MIME parameter must not be forwarded as part of the type.
  const baseMimeType = (audio.mimeType || "audio/webm").split(";")[0].trim().toLowerCase();
  const normalized = MIME_TYPES[baseMimeType] ?? {
    mimeType: baseMimeType,
    extension: "webm",
  };
  const extension = normalized.extension;
  const fileName = audio.fileName?.replace(/\?.*$/, "") || `farmer-voice.${extension}`;
  return {
    mimeType: normalized.mimeType,
    fileName: fileName.includes(".") ? fileName : `${fileName}.${extension}`,
  };
}

async function readSarvamError(response: Response): Promise<string> {
  const body = await response.text().catch(() => "");
  let message = body;
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string }; detail?: string };
    message = parsed.error?.message ?? parsed.detail ?? body;
  } catch {
    // Keep the raw body when it is not JSON.
  }

  const friendly: Record<number, string> = {
    400: "Sarvam AI could not read that audio format",
    402: "Sarvam AI credits are exhausted",
    403: "Sarvam AI rejected SARVAM_API_KEY",
    429: "Sarvam AI rate limit reached",
  };

  const providerMessage = message?.trim() || response.statusText;
  return friendly[response.status]
    ? `${friendly[response.status]} (${providerMessage})`
    : providerMessage;
}

async function callSarvam(
  apiKey: string,
  audio: SarvamAudio,
  mode: "transcribe" | "translate",
): Promise<z.infer<typeof sarvamResponseSchema>> {
  const normalized = normalizeAudio(audio);
  const form = new FormData();
  const audioBytes = new Uint8Array(audio.audioBuffer);

  form.append(
    "file",
    new Blob([audioBytes], { type: normalized.mimeType }),
    normalized.fileName,
  );
  form.append("model", SARVAM_MODEL);
  form.append("mode", mode);
  form.append("language_code", "unknown");

  const response = await fetch(SARVAM_SPEECH_TO_TEXT_URL, {
    method: "POST",
    headers: { "api-subscription-key": apiKey },
    body: form,
  });

  if (!response.ok) {
    throw new Error(`Sarvam AI ${mode} failed: ${await readSarvamError(response)}`);
  }

  const parsed = sarvamResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error(`Sarvam AI ${mode} returned an unexpected response`);
  }
  return parsed.data;
}

export async function transcribeAudioWithSarvam(
  audio: SarvamAudio,
): Promise<SarvamTranscription> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  const [original, translated] = await Promise.all([
    callSarvam(apiKey, audio, "transcribe"),
    callSarvam(apiKey, audio, "translate"),
  ]);

  const originalTranscription = original.transcript.trim();
  const englishTranslation = translated.transcript.trim();

  if (!originalTranscription || !englishTranslation) {
    throw new Error("Sarvam AI returned an empty transcription");
  }

  return {
    originalTranscription,
    englishTranslation,
    detectedLanguage: original.language_code ?? null,
    detectedLanguageConfidence: original.language_probability ?? null,
  };
}
