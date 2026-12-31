import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingStatus,
} from "expo-audio";
import { EncodingType, readAsStringAsync } from "expo-file-system/legacy";
import { Platform } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";

import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";
import type { VoiceAnalysisResult } from "@shared/voice";

export type VoiceQueryStatus = "idle" | "recording" | "processing";

/**
 * Phase of the KB advisor lookup for the current voice question:
 * "pending" while the answer is being fetched, then done/failed/skipped.
 * Consumers use it to know when a Q&A pair is final (e.g. to log history).
 */
export type AdvisorStatus = "idle" | "pending" | "done" | "failed" | "skipped";

export type AdvisorAnswer = {
  cropId: string | null;
  cropName: string | null;
  answerMarkdown: string;
  relevantTips: { category: string; text: string }[];
  citations: { source_title: string; pages?: number[] }[];
  safetyNote: string;
  helpline?: {
    kvkName: string;
    number: string;
    note: string;
    demo: boolean;
  } | null;
};

type RecordedAudio = {
  audioBase64: string;
  mimeType: string;
  fileName?: string;
};

const MAX_RECORDING_SECONDS = 30;
const WAV_SAMPLE_RATE = 16000;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return globalThis.btoa(binary);
}

function mimeTypeFromFileName(fileName: string): string {
  const extension = fileName.split(".").pop()?.toLowerCase();
  if (extension === "wav") return "audio/wav";
  if (extension === "mp3") return "audio/mpeg";
  if (extension === "m4a" || extension === "mp4") return "audio/mp4";
  if (extension === "ogg") return "audio/ogg";
  return "audio/webm";
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  for (let index = 0; index < samples.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
}

async function webRecordingToWav(blob: Blob): Promise<ArrayBuffer> {
  const AudioContextClass = globalThis.AudioContext ?? (globalThis as any).webkitAudioContext;
  const OfflineAudioContextClass = globalThis.OfflineAudioContext ?? (globalThis as any).webkitOfflineAudioContext;
  if (!AudioContextClass || !OfflineAudioContextClass) {
    throw new Error("Web audio conversion is unavailable in this browser");
  }

  const context = new AudioContextClass();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const frameCount = Math.max(1, Math.ceil(decoded.duration * WAV_SAMPLE_RATE));
    const offline = new OfflineAudioContextClass(1, frameCount, WAV_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return encodeWav(rendered.getChannelData(0), WAV_SAMPLE_RATE);
  } finally {
    await context.close?.();
  }
}

async function readRecording(uri: string): Promise<RecordedAudio> {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    if (!response.ok) throw new Error("Could not read the recording");
    const blob = await response.blob();
    try {
      return {
        audioBase64: arrayBufferToBase64(await webRecordingToWav(blob)),
        mimeType: "audio/wav",
        fileName: "farmer-voice.wav",
      };
    } catch {
      // Some browsers already return a format Sarvam accepts; keep it as a fallback.
      return {
        audioBase64: arrayBufferToBase64(await blob.arrayBuffer()),
        mimeType: blob.type || "audio/webm",
        fileName: "farmer-voice.webm",
      };
    }
  }

  const fileName = uri.split("/").pop()?.split("?")[0] || "farmer-voice.m4a";
  return {
    audioBase64: await readAsStringAsync(uri, { encoding: EncodingType.Base64 }),
    mimeType: mimeTypeFromFileName(fileName),
    fileName,
  };
}

async function ensureMicrophonePermission(): Promise<void> {
  if (Platform.OS === "web") return;
  const current = await getRecordingPermissionsAsync();
  if (current.granted) return;
  const requested = await requestRecordingPermissionsAsync();
  if (!requested.granted) {
    throw new Error("Microphone permission is required to ask a question by voice.");
  }
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Voice request failed. Please try again.";
  if (/not.?allowed|permission|denied/i.test(message)) {
    return "Microphone access was denied. Allow it in your browser or device settings.";
  }
  return message;
}

export function useVoiceQuery(options?: { language?: "en" | "mr" | "hi" }) {
  const [status, setStatus] = useState<VoiceQueryStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VoiceAnalysisResult | null>(null);
  const [advisor, setAdvisor] = useState<AdvisorAnswer | null>(null);
  const [advisorStatus, setAdvisorStatus] = useState<AdvisorStatus>("idle");
  const stoppingRef = useRef(false);
  const finalizeRef = useRef<(uri: string) => void>(() => {});
  const { activeFarmerId, language: appLanguage } = useApp();
  const analyzeMutation = trpc.voice.analyze.useMutation();
  const advisorMutation = trpc.kb.askAdvisor.useMutation();
  const schemeAssistantMutation = trpc.assistant.ask.useMutation();
  const language = options?.language ?? "en";

  const handleRecorderStatus = useCallback((recordingStatus: RecordingStatus) => {
    if (recordingStatus.hasError) {
      stoppingRef.current = false;
      setStatus("idle");
      setError(recordingStatus.error ?? "Recording failed. Please try again.");
      return;
    }
    if (recordingStatus.isFinished && recordingStatus.url) {
      finalizeRef.current(recordingStatus.url);
    }
  }, []);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, handleRecorderStatus);
  const recorderState = useAudioRecorderState(recorder, 250);

  const finalize = useCallback(
    (uri: string) => {
      if (stoppingRef.current) return;
      stoppingRef.current = true;
      setStatus("processing");
      setError(null);

      void (async () => {
        try {
          const audio = await readRecording(uri);
          const response = await analyzeMutation.mutateAsync(audio);
          setResult(response);

          const queryText = (response.englishTranslation || response.originalTranscription || "").trim();
          const isAdvisory = response.category === "CROP_ADVISORY" || response.category === "OTHER";
          if (response.category === "FARMER_SCHEME" && queryText.length >= 2) {
            setAdvisorStatus("pending");
            try {
              const schemeAns = await schemeAssistantMutation.mutateAsync({
                farmerId: activeFarmerId,
                query: queryText,
                language: appLanguage,
              });
              setAdvisor({
                cropId: null,
                cropName: response.metadata.schemeName || "Scheme Eligibility",
                answerMarkdown: schemeAns.answer,
                relevantTips: [],
                citations: (schemeAns.citedSchemes || []).map((cs) => ({
                  source_title: `${cs.name} (${cs.eligibilityStatus} · ${Math.round(cs.rankScore)}%)`,
                })),
                safetyNote: "Eligibility shown is evaluated live against your farmer profile & document vault.",
                helpline: null,
              });
              setAdvisorStatus("done");
            } catch {
              setAdvisorStatus("failed");
            }
          } else if (isAdvisory && queryText.length >= 2) {
            setAdvisorStatus("pending");
            try {
              const ans = await advisorMutation.mutateAsync({
                query: queryText,
                language,
                region: response.metadata.district || response.metadata.location || undefined,
                metadata: response.metadata,
              });
              setAdvisor(ans);
              setAdvisorStatus("done");
            } catch {
              // Keep the voice classification result visible even if advisor lookup fails.
              setAdvisorStatus("failed");
            }
          } else {
            setAdvisorStatus("skipped");
          }
        } catch (caught) {
          setError(friendlyError(caught));
        } finally {
          stoppingRef.current = false;
          setStatus("idle");
        }
      })();
    },
    [activeFarmerId, advisorMutation, analyzeMutation, appLanguage, language, schemeAssistantMutation],
  );
  useEffect(() => {
    finalizeRef.current = finalize;
  }, [finalize]);

  const startRecording = useCallback(async () => {
    if (status !== "idle") return;
    setError(null);
    setResult(null);
    // Clear the previous answer so a stale reply never shows next to a new question.
    setAdvisor(null);
    setAdvisorStatus("idle");
    stoppingRef.current = false;
    try {
      await ensureMicrophonePermission();
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: MAX_RECORDING_SECONDS });
      setStatus("recording");
    } catch (caught) {
      setError(friendlyError(caught));
      setStatus("idle");
    }
  }, [recorder, status]);

  const stopRecording = useCallback(async () => {
    if (status !== "recording") return;
    try {
      await recorder.stop();
      if (recorder.uri) finalize(recorder.uri);
    } catch (caught) {
      setError(friendlyError(caught));
      setStatus("idle");
    }
  }, [finalize, recorder, status]);

  const reset = useCallback(() => {
    setResult(null);
    setAdvisor(null);
    setAdvisorStatus("idle");
    setError(null);
    setStatus("idle");
  }, []);

  return {
    status,
    error,
    result,
    advisor,
    advisorStatus,
    recordingSeconds: Math.floor(recorderState.durationMillis / 1000),
    startRecording,
    stopRecording,
    reset,
  };
}
