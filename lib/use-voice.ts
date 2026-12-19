import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import {
  createAudioPlayer,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type AudioPlayer,
} from "expo-audio";
import { File } from "expo-file-system";

import type { Language } from "@/constants/app-data";
import { trpc } from "@/lib/trpc";

function toBcp47(language: Language): string {
  if (language === "हिंदी") return "hi-IN";
  if (language === "मराठी") return "mr-IN";
  return "en-IN";
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let result = "";
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    result +=
      chars[(n >> 18) & 63] +
      chars[(n >> 12) & 63] +
      chars[(n >> 6) & 63] +
      chars[n & 63];
  }
  const rem = bytes.length - i;
  if (rem === 1) {
    const n = bytes[i];
    result += chars[(n >> 2) & 63] + chars[(n << 4) & 63] + "==";
  } else if (rem === 2) {
    const n = (bytes[i] << 8) | bytes[i + 1];
    result += chars[(n >> 10) & 63] + chars[(n >> 4) & 63] + chars[(n << 2) & 63] + "=";
  }
  return result;
}

export function useVoice(language: Language) {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const playerRef = useRef<AudioPlayer | null>(null);
  const webRecognitionRef = useRef<{ stop?: () => void } | null>(null);
  const webTranscriptRef = useRef<string>("");

  const statusQuery = trpc.voice.status.useQuery(undefined, { staleTime: 60_000 });
  const transcribeMut = trpc.voice.transcribe.useMutation();
  const ttsMut = trpc.voice.tts.useMutation();

  const bhashiniConfigured = Boolean(statusQuery.data?.bhashiniConfigured);

  useEffect(() => {
    return () => {
      try {
        playerRef.current?.remove();
      } catch {
        // ignore cleanup error
      }
      try {
        webRecognitionRef.current?.stop?.();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const startListening = useCallback(
    async (onInterimText?: (text: string) => void): Promise<boolean> => {
      setVoiceNote(null);

      // Web Speech API when Bhashini server keys aren't configured
      if (Platform.OS === "web" && !bhashiniConfigured) {
        const win = globalThis as unknown as {
          SpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: ((e: { error?: string }) => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
            onerror: ((e: { error?: string }) => void) | null;
            onend: (() => void) | null;
            start: () => void;
            stop: () => void;
          };
        };
        const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (!Recognition) {
          setVoiceNote(
            "Configure BHASHINI_USER_ID & BHASHINI_API_KEY on the server or use Chrome Speech Recognition; type your doubt below anytime.",
          );
          return false;
        }
        const rec = new Recognition();
        rec.lang = toBcp47(language);
        rec.interimResults = true;
        rec.continuous = false;
        webTranscriptRef.current = "";
        rec.onresult = (event) => {
          let full = "";
          for (let i = 0; i < event.results.length; i++) {
            full += event.results[i][0]?.transcript || "";
          }
          webTranscriptRef.current = full.trim();
          onInterimText?.(webTranscriptRef.current);
        };
        rec.onerror = () => {
          setIsRecording(false);
        };
        rec.onend = () => {
          setIsRecording(false);
        };
        webRecognitionRef.current = rec;
        rec.start();
        setIsRecording(true);
        return true;
      }

      // Native (or Web with Bhashini ASR enabled): record via expo-audio
      try {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) {
          setVoiceNote("Microphone permission denied. Please allow mic access or type below.");
          return false;
        }
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await recorder.prepareToRecordAsync();
        recorder.record();
        setIsRecording(true);
        return true;
      } catch {
        setVoiceNote("Could not access microphone on this device.");
        setIsRecording(false);
        return false;
      }
    },
    [bhashiniConfigured, language, recorder],
  );

  const stopListening = useCallback(async (): Promise<string> => {
    setIsRecording(false);

    if (Platform.OS === "web" && !bhashiniConfigured) {
      try {
        webRecognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      return webTranscriptRef.current;
    }

    setIsTranscribing(true);
    try {
      await recorder.stop();
      const uri = recorder.uri;
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!uri) {
        setVoiceNote("No audio captured.");
        return "";
      }

      let audioBase64 = "";
      if (Platform.OS === "web") {
        const resp = await fetch(uri);
        const buf = await resp.arrayBuffer();
        audioBase64 = uint8ToBase64(new Uint8Array(buf));
      } else {
        const buf = await new File(uri).arrayBuffer();
        audioBase64 = uint8ToBase64(new Uint8Array(buf));
      }

      const res = await transcribeMut.mutateAsync({
        audioBase64,
        language,
        audioFormat: Platform.OS === "web" ? "webm" : "m4a",
      });

      if (res.provider === "unavailable") {
        setVoiceNote(
          res.message ||
            "Bhashini API keys not configured yet on server — type your question in English, हिंदी, or मराठी.",
        );
        return "";
      }
      return res.text;
    } catch {
      setVoiceNote("Voice transcription failed. You can type your question directly below.");
      return "";
    } finally {
      setIsTranscribing(false);
    }
  }, [bhashiniConfigured, language, recorder, transcribeMut]);

  const stopSpeaking = useCallback(() => {
    setIsSpeaking(false);
    try {
      playerRef.current?.pause();
      playerRef.current?.remove();
      playerRef.current = null;
    } catch {
      // ignore
    }
    if (Platform.OS === "web" && "speechSynthesis" in globalThis) {
      try {
        globalThis.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const speakText = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      stopSpeaking();
      setIsSpeaking(true);

      try {
        const res = await ttsMut.mutateAsync({ text: clean, language });
        if (res.provider === "bhashini" && res.audioBase64) {
          const dataUri = `data:audio/wav;base64,${res.audioBase64}`;
          const player = createAudioPlayer(dataUri);
          playerRef.current = player;
          player.addListener("playbackStatusUpdate", (st) => {
            if (st.didJustFinish || !st.playing) {
              setIsSpeaking(false);
            }
          });
          player.play();
          return;
        }
      } catch {
        // Fall through to device/web TTS
      }

      if (Platform.OS === "web" && "speechSynthesis" in globalThis) {
        try {
          const utter = new SpeechSynthesisUtterance(clean);
          utter.lang = toBcp47(language);
          utter.onend = () => setIsSpeaking(false);
          utter.onerror = () => setIsSpeaking(false);
          globalThis.speechSynthesis.speak(utter);
          return;
        } catch {
          // ignore
        }
      }

      setIsSpeaking(false);
    },
    [language, stopSpeaking, ttsMut],
  );

  return {
    isRecording,
    isTranscribing,
    isSpeaking,
    bhashiniConfigured,
    voiceNote,
    setVoiceNote,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
