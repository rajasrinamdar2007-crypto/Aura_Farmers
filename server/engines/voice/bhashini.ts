export type VoiceLangCode = "en" | "hi" | "mr";

export function toVoiceLangCode(language: string): VoiceLangCode {
  if (language === "हिंदी" || language === "hi") return "hi";
  if (language === "मराठी" || language === "mr") return "mr";
  return "en";
}

interface BhashiniPipelineConfig {
  callbackUrl: string;
  authHeaderName: string;
  authHeaderValue: string;
  asrServiceId?: string;
  ttsServiceId?: string;
  nmtServiceId?: string;
}

const DEFAULT_PIPELINE_ID = "64392f96daac500b55c543cd"; // MeitY Bhashini default ULCA pipeline
const pipelineCache = new Map<string, { expiresAt: number; config: BhashiniPipelineConfig }>();

export function isBhashiniConfigured(): boolean {
  return Boolean(
    process.env.BHASHINI_USER_ID &&
      (process.env.BHASHINI_API_KEY || process.env.BHASHINI_INFERENCE_API_KEY),
  );
}

async function getPipelineConfig(
  sourceLang: VoiceLangCode,
  targetLang?: VoiceLangCode,
): Promise<BhashiniPipelineConfig> {
  const cacheKey = `${sourceLang}->${targetLang ?? sourceLang}`;
  const cached = pipelineCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.config;
  }

  const userId = process.env.BHASHINI_USER_ID || "";
  const apiKey = process.env.BHASHINI_API_KEY || "";
  const inferenceKey = process.env.BHASHINI_INFERENCE_API_KEY || "";
  const pipelineId = process.env.BHASHINI_PIPELINE_ID || DEFAULT_PIPELINE_ID;

  // If explicit Dhruva inference key is already provided without ULCA lookup, use Dhruva direct endpoint
  if (!apiKey && inferenceKey) {
    const config: BhashiniPipelineConfig = {
      callbackUrl: "https://dhruva-api.bhashini.gov.in/services/inference/pipeline",
      authHeaderName: "Authorization",
      authHeaderValue: inferenceKey,
      asrServiceId:
        sourceLang === "mr"
          ? "ai4bharat/conformer-mr-gpu--t4"
          : sourceLang === "hi"
            ? "ai4bharat/conformer-hi-gpu--t4"
            : "ai4bharat/whisper-medium-en--gpu--t4",
      ttsServiceId:
        sourceLang === "en"
          ? "ai4bharat/indic-tts-coqui-misc-gpu--t4"
          : "ai4bharat/indic-tts-coqui-indo_aryan-gpu--t4",
    };
    pipelineCache.set(cacheKey, { expiresAt: Date.now() + 15 * 60_000, config });
    return config;
  }

  const tasks: Array<Record<string, unknown>> = [
    {
      taskType: "asr",
      config: { language: { sourceLanguage: sourceLang } },
    },
    {
      taskType: "tts",
      config: { language: { sourceLanguage: targetLang ?? sourceLang } },
    },
  ];

  if (targetLang && targetLang !== sourceLang) {
    tasks.push({
      taskType: "translation",
      config: {
        language: { sourceLanguage: sourceLang, targetLanguage: targetLang },
      },
    });
  }

  const resp = await fetch(
    "https://meity-auth.ulcacontrib.org/ulca/apis/v0/model/getModelsPipeline",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        userID: userId,
        ulcaApiKey: apiKey,
      },
      body: JSON.stringify({
        pipelineTasks: tasks,
        pipelineRequestConfig: { pipelineId },
      }),
    },
  );

  if (!resp.ok) {
    throw new Error(`Bhashini ULCA config failed (${resp.status})`);
  }

  const data = (await resp.json()) as {
    pipelineInferenceAPIEndPoint?: {
      callbackUrl?: string;
      inferenceApiKey?: { name?: string; value?: string };
    };
    pipelineResponseConfig?: Array<{
      taskType: string;
      config?: Array<{ serviceId?: string }>;
    }>;
  };

  const endpoint = data.pipelineInferenceAPIEndPoint;
  const asrTask = data.pipelineResponseConfig?.find((t) => t.taskType === "asr");
  const ttsTask = data.pipelineResponseConfig?.find((t) => t.taskType === "tts");
  const nmtTask = data.pipelineResponseConfig?.find((t) => t.taskType === "translation");

  const config: BhashiniPipelineConfig = {
    callbackUrl:
      endpoint?.callbackUrl || "https://dhruva-api.bhashini.gov.in/services/inference/pipeline",
    authHeaderName: endpoint?.inferenceApiKey?.name || "Authorization",
    authHeaderValue: endpoint?.inferenceApiKey?.value || inferenceKey,
    asrServiceId: asrTask?.config?.[0]?.serviceId,
    ttsServiceId: ttsTask?.config?.[0]?.serviceId,
    nmtServiceId: nmtTask?.config?.[0]?.serviceId,
  };

  pipelineCache.set(cacheKey, { expiresAt: Date.now() + 15 * 60_000, config });
  return config;
}

export async function transcribeWithBhashini(params: {
  audioBase64: string;
  language: string;
  audioFormat?: "wav" | "mp3" | "webm" | "m4a";
}): Promise<{
  text: string;
  languageCode: VoiceLangCode;
  provider: "bhashini" | "unavailable";
  message?: string;
}> {
  const langCode = toVoiceLangCode(params.language);

  if (!isBhashiniConfigured()) {
    return {
      text: "",
      languageCode: langCode,
      provider: "unavailable",
      message:
        "Bhashini credentials (BHASHINI_USER_ID / BHASHINI_API_KEY) are not configured on server; using device/browser speech input.",
    };
  }

  const cfg = await getPipelineConfig(langCode);
  const resp = await fetch(cfg.callbackUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      [cfg.authHeaderName]: cfg.authHeaderValue,
    },
    body: JSON.stringify({
      pipelineTasks: [
        {
          taskType: "asr",
          config: {
            language: { sourceLanguage: langCode },
            serviceId: cfg.asrServiceId,
            audioFormat: params.audioFormat || "wav",
            samplingRate: 16000,
          },
        },
      ],
      inputData: {
        audio: [{ audioContent: params.audioBase64 }],
      },
    }),
  });

  if (!resp.ok) {
    throw new Error(`Bhashini ASR request failed (${resp.status})`);
  }

  const json = (await resp.json()) as {
    pipelineResponse?: Array<{ output?: Array<{ source?: string }> }>;
  };

  const transcript = json.pipelineResponse?.[0]?.output?.[0]?.source?.trim() ?? "";
  return { text: transcript, languageCode: langCode, provider: "bhashini" };
}

export async function synthesizeWithBhashini(params: {
  text: string;
  language: string;
}): Promise<{
  audioBase64: string | null;
  languageCode: VoiceLangCode;
  provider: "bhashini" | "device_tts";
}> {
  const langCode = toVoiceLangCode(params.language);
  if (!isBhashiniConfigured() || !params.text.trim()) {
    return { audioBase64: null, languageCode: langCode, provider: "device_tts" };
  }

  try {
    const cfg = await getPipelineConfig(langCode);
    const resp = await fetch(cfg.callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [cfg.authHeaderName]: cfg.authHeaderValue,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: "tts",
            config: {
              language: { sourceLanguage: langCode },
              serviceId: cfg.ttsServiceId,
              gender: "female",
              samplingRate: 16000,
            },
          },
        ],
        inputData: {
          input: [{ source: params.text.slice(0, 800) }],
        },
      }),
    });

    if (!resp.ok) {
      return { audioBase64: null, languageCode: langCode, provider: "device_tts" };
    }

    const json = (await resp.json()) as {
      pipelineResponse?: Array<{ audio?: Array<{ audioContent?: string }> }>;
    };
    const audioContent = json.pipelineResponse?.[0]?.audio?.[0]?.audioContent ?? null;
    return {
      audioBase64: audioContent,
      languageCode: langCode,
      provider: audioContent ? "bhashini" : "device_tts",
    };
  } catch {
    return { audioBase64: null, languageCode: langCode, provider: "device_tts" };
  }
}

export async function translateWithBhashini(params: {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}): Promise<{ translatedText: string; provider: "bhashini" | "passthrough" }> {
  const src = toVoiceLangCode(params.sourceLanguage);
  const tgt = toVoiceLangCode(params.targetLanguage);
  if (src === tgt || !isBhashiniConfigured()) {
    return { translatedText: params.text, provider: "passthrough" };
  }

  try {
    const cfg = await getPipelineConfig(src, tgt);
    const resp = await fetch(cfg.callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [cfg.authHeaderName]: cfg.authHeaderValue,
      },
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: "translation",
            config: {
              language: { sourceLanguage: src, targetLanguage: tgt },
              serviceId: cfg.nmtServiceId,
            },
          },
        ],
        inputData: {
          input: [{ source: params.text }],
        },
      }),
    });

    if (!resp.ok) return { translatedText: params.text, provider: "passthrough" };
    const json = (await resp.json()) as {
      pipelineResponse?: Array<{ output?: Array<{ target?: string }> }>;
    };
    const target = json.pipelineResponse?.[0]?.output?.[0]?.target?.trim();
    return {
      translatedText: target || params.text,
      provider: target ? "bhashini" : "passthrough",
    };
  } catch {
    return { translatedText: params.text, provider: "passthrough" };
  }
}
