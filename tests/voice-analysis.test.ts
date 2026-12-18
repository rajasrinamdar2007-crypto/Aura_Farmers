import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { analyzeVoiceQuery } from "../server/_core/voiceAnalysis";
import { appRouter } from "../server/routers";
import type { VoiceMetadata } from "../shared/voice";

const audioInput = {
  audioBase64: Buffer.from("fake-audio").toString("base64"),
  mimeType: "audio/webm;codecs=opus",
  fileName: "farmer-voice.webm",
};

const geminiPayload = {
  category: "CROP_ADVISORY",
  classificationConfidence: 92,
  clarification: { required: true, question: "Which district is the farm in?" },
  metadata: {
    crop: "Tomato",
    symptoms: "Spots on leaves",
    state: "",
    requiredDocuments: [],
    inventedField: "must not appear",
  },
};

function sarvamResponse(mode: string) {
  return mode === "transcribe"
    ? { transcript: "माझ्या टोमॅटो पिकाच्या पानांवर डाग आहेत", language_code: "mr-IN", language_probability: 0.98 }
    : { transcript: "There are spots on the leaves of my tomato crop", language_code: "en-IN" };
}

describe("voice query analysis", () => {
  beforeEach(() => {
    vi.stubEnv("SARVAM_API_KEY", "test-sarvam-key");
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.stubEnv("VOICE_MOCK", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("transcribes, translates, classifies, and normalizes missing metadata", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.sarvam.ai/speech-to-text") {
        const form = init?.body as FormData;
        const headers = init?.headers as Record<string, string>;
        expect(headers["api-subscription-key"]).toBe("test-sarvam-key");
        expect(form.get("model")).toBe("saaras:v4");
        expect(form.get("language_code")).toBe("unknown");
        const file = form.get("file") as File;
        expect(file.type).toBe("audio/webm");
        expect(file.name).toBe("farmer-voice.webm");
        return Response.json(sarvamResponse(String(form.get("mode"))));
      }
      if (url.includes("generativelanguage.googleapis.com")) {
        const body = JSON.parse(String(init?.body)) as {
          contents: Array<{ parts: Array<{ text: string }> }>;
          generationConfig: {
            responseFormat: { text: { mimeType: string; schema: object } };
          };
        };
        expect(body.contents[0].parts[0].text).toBe("There are spots on the leaves of my tomato crop");
        expect(body.generationConfig.responseFormat.text.mimeType).toBe("APPLICATION_JSON");
        expect(body.generationConfig.responseFormat.text.schema).toHaveProperty("properties.metadata");
        return Response.json({
          candidates: [{ content: { parts: [{ text: JSON.stringify(geminiPayload) }] } }],
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeVoiceQuery(audioInput);

    expect(result.originalTranscription).toBe("माझ्या टोमॅटो पिकाच्या पानांवर डाग आहेत");
    expect(result.englishTranslation).toBe("There are spots on the leaves of my tomato crop");
    expect(result.detectedLanguage).toBe("mr-IN");
    expect(result.category).toBe("CROP_ADVISORY");
    expect(result.classificationConfidence).toBe(0.92);
    expect(result.clarification).toEqual({ required: true, question: "Which district is the farm in?" });
    expect(result.metadata.crop).toBe("Tomato");
    expect(result.metadata.state).toBeNull();
    expect(result.metadata.requiredDocuments).toBeNull();
    expect((result.metadata as VoiceMetadata & Record<string, unknown>).inventedField).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("falls back to another Gemini model when the primary model is overloaded", async () => {
    let geminiAttempts = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.sarvam.ai/speech-to-text") {
        const form = init?.body as FormData;
        return Response.json(sarvamResponse(String(form.get("mode"))));
      }
      if (url.includes("generativelanguage.googleapis.com")) {
        geminiAttempts += 1;
        if (geminiAttempts === 1) {
          return new Response(JSON.stringify({ error: { message: "High demand" } }), { status: 503 });
        }
        return Response.json({
          candidates: [{ content: { parts: [{ text: JSON.stringify(geminiPayload) }] } }],
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeVoiceQuery(audioInput);

    expect(result.category).toBe("CROP_ADVISORY");
    expect(geminiAttempts).toBe(2);
  });

  it("returns mock structured data without calling providers when VOICE_MOCK is set", async () => {
    vi.stubEnv("VOICE_MOCK", "1");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await analyzeVoiceQuery(audioInput);

    expect(result.mock).toBe(true);
    expect(result.category).toBe("CROP_ADVISORY");
    expect(result.metadata.schemeName).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("exposes analysis through the voice tRPC router", async () => {
    vi.stubEnv("VOICE_MOCK", "1");
    const caller = appRouter.createCaller({ req: {} as any, res: {} as any, user: null });

    const result = await caller.voice.analyze(audioInput);

    expect(result.originalTranscription.length).toBeGreaterThan(0);
    expect(result.detectedLanguage).toBe("mr-IN");
  });

  it("fails clearly when Sarvam credentials are absent", async () => {
    vi.stubEnv("SARVAM_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(analyzeVoiceQuery(audioInput)).rejects.toThrow("SARVAM_API_KEY is not configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
