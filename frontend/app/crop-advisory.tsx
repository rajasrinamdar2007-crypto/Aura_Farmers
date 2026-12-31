import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { ScreenContainer } from "@/components/screen-container";
import { colors, Icon, SectionCard, TopBar } from "@/components/farmer-ui";
import { VoiceResultCard } from "@/components/voice-result-card";
import {
  appendAdviceHistory,
  loadAdviceHistory,
  type AdviceHistoryEntry,
} from "@/lib/advice-history";
import { useApp } from "@/lib/app-context";
import { useVoiceQuery } from "@/lib/useVoiceQuery";

const CATEGORY_LABELS: Record<string, string> = {
  FARMER_SCHEME: "Farmer scheme",
  CROP_ADVISORY: "Crop advisory",
  OTHER: "Other",
};

function formatAskedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CropAdvisoryScreen() {
  const router = useRouter();
  const { t, language, activeFarmerId } = useApp();
  const langCode: "en" | "mr" | "hi" =
    language === "English" ? "en" : String(language).includes("हिं") ? "hi" : "mr";
  const farmerId =
    typeof activeFarmerId === "number" && activeFarmerId > 0 ? activeFarmerId : undefined;
  const voice = useVoiceQuery({ language: langCode });
  const [pulse] = useState(() => new Animated.Value(1));
  const [history, setHistory] = useState<AdviceHistoryEntry[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const appendedResultRef = useRef<unknown>(null);

  // Load what this farmer asked before; the list only grows from here.
  useEffect(() => {
    let cancelled = false;
    void loadAdviceHistory(farmerId).then((entries) => {
      if (!cancelled) setHistory(entries);
    });
    return () => {
      cancelled = true;
    };
  }, [farmerId]);

  // Append each Q&A once the answer has settled (never while pending), so the
  // history always stores the final grounded answer for the question asked.
  // Nothing is seeded — entries appear only as the farmer asks questions.
  useEffect(() => {
    const result = voice.result;
    const phase = voice.advisorStatus;
    if (!result || phase === "idle" || phase === "pending") return;
    if (appendedResultRef.current === result) return;
    const question = (result.englishTranslation || result.originalTranscription || "").trim();
    if (question.length < 2) return;
    appendedResultRef.current = result;
    const entry: AdviceHistoryEntry = {
      id: `adv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      askedAt: new Date().toISOString(),
      question,
      answer: voice.advisor?.answerMarkdown?.trim() || "",
      cropName: voice.advisor?.cropName ?? null,
      category: result.category,
      language: result.detectedLanguage || langCode,
    };
    void appendAdviceHistory(farmerId, entry).then(setHistory);
  }, [voice.result, voice.advisorStatus, voice.advisor, farmerId, langCode]);

  const pulseOnce = () => {
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.06, duration: 180, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, useNativeDriver: true }),
    ]).start();
  };

  const handleMicPress = () => {
    pulseOnce();
    if (voice.status === "recording") {
      void voice.stopRecording();
      return;
    }
    void voice.startRecording();
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar
          title={t("cropAdvisory")}
          subtitle={t("askByVoice")}
          right={
            <Pressable onPress={() => router.back()} style={styles.backBtn}>
              <Icon name="arrow-back" size={18} color={colors.leaf} />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          }
        />

        {/* Speech-to-text: ask a question by voice, get a grounded KB answer. */}
        <SectionCard style={styles.card}>
          <View style={styles.questionCard}>
            <View style={styles.questionIcon}>
              <Icon name="graphic-eq" size={20} color={colors.leaf} />
            </View>
            <View style={styles.questionCopy}>
              <Text style={styles.questionTitle}>{t("ask")}</Text>
              <Text style={styles.questionHint}>{t("askHint")}</Text>
            </View>
            <Animated.View style={{ transform: [{ scale: pulse }] }}>
              <Pressable
                onPress={handleMicPress}
                disabled={voice.status === "processing"}
                style={({ pressed }) => [
                  styles.micButton,
                  voice.status === "recording" && styles.micRecording,
                  pressed && styles.micPressed,
                ]}
              >
                <Icon
                  name={voice.status === "recording" ? "stop" : "mic-none"}
                  size={20}
                  color={colors.paper}
                />
              </Pressable>
            </Animated.View>
          </View>

          {voice.status === "recording" || voice.status === "processing" ? (
            <View style={styles.voiceStatus}>
              {voice.status === "processing" ? (
                <ActivityIndicator size="small" color={colors.leaf} />
              ) : (
                <View style={styles.recordingDot} />
              )}
              <Text style={styles.voiceStatusText}>
                {voice.status === "processing"
                  ? t("processing")
                  : `${t("recording")} · 0:${String(voice.recordingSeconds).padStart(2, "0")}`}
              </Text>
            </View>
          ) : null}

          {voice.error ? (
            <View style={styles.voiceError}>
              <Icon name="error-outline" size={17} color={colors.terracotta} />
              <Text style={styles.voiceErrorText}>{voice.error}</Text>
            </View>
          ) : null}

          {voice.result ? <VoiceResultCard result={voice.result} advisor={voice.advisor} /> : null}
        </SectionCard>

        {/* Advice history — appended as the farmer asks questions. */}
        <SectionCard style={styles.card}>
          <View style={styles.historyHeader}>
            <Text style={styles.sectionTitle}>{t("adviceHistory")}</Text>
            {history.length > 0 ? <Text style={styles.historyCount}>{history.length}</Text> : null}
          </View>
          {history.length === 0 ? (
            <Text style={styles.muted}>{t("noAdviceYet")}</Text>
          ) : (
            history.map((entry) => (
              <Pressable
                key={entry.id}
                onPress={() =>
                  setExpandedId((current) => (current === entry.id ? null : entry.id))
                }
                style={styles.historyItem}
              >
                <View style={styles.historyMetaRow}>
                  <Text style={styles.historyCategory}>
                    {CATEGORY_LABELS[entry.category] ?? entry.category}
                  </Text>
                  <Text style={styles.historyTime}>{formatAskedAt(entry.askedAt)}</Text>
                </View>
                <Text style={styles.historyQuestion}>{entry.question}</Text>
                {entry.answer ? (
                  <Text
                    style={styles.historyAnswer}
                    numberOfLines={expandedId === entry.id ? undefined : 3}
                  >
                    {entry.answer}
                  </Text>
                ) : (
                  <Text style={styles.historyPending}>No grounded answer saved — ask again when connected.</Text>
                )}
                {entry.cropName ? <Text style={styles.historyCrop}>Crop: {entry.cropName}</Text> : null}
              </Pressable>
            ))
          )}
        </SectionCard>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 14 },
  card: { padding: 14 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  backText: { color: colors.leaf, fontWeight: "800" },
  questionCard: { flexDirection: "row", alignItems: "center", gap: 11 },
  questionIcon: { width: 40, height: 40, backgroundColor: colors.mist, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  questionCopy: { flex: 1 },
  questionTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  questionHint: { color: colors.muted, fontSize: 11, lineHeight: 15, marginTop: 3 },
  micButton: { width: 43, height: 43, borderRadius: 15, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center" },
  micRecording: { backgroundColor: colors.terracotta },
  micPressed: { opacity: 0.72, transform: [{ scale: 0.95 }] },
  voiceStatus: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.mist, borderRadius: 12, marginTop: 12 },
  recordingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.terracotta },
  voiceStatusText: { color: colors.leaf, fontSize: 11, fontWeight: "800" },
  voiceError: { flexDirection: "row", alignItems: "flex-start", gap: 7, backgroundColor: "#FCECE7", borderRadius: 12, padding: 10, marginTop: 12 },
  voiceErrorText: { flex: 1, color: "#9A3C25", fontSize: 11, lineHeight: 16, fontWeight: "700" },
  historyHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  historyCount: { color: colors.leaf, fontSize: 12, fontWeight: "900", backgroundColor: colors.mist, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  historyItem: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, marginTop: 10, gap: 4 },
  historyMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  historyCategory: { color: colors.leaf, fontSize: 10, fontWeight: "900", letterSpacing: 0.6, textTransform: "uppercase" },
  historyTime: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  historyQuestion: { color: colors.ink, fontSize: 13, fontWeight: "800", lineHeight: 18 },
  historyAnswer: { color: colors.ink, fontSize: 12, lineHeight: 18 },
  historyPending: { color: colors.muted, fontSize: 12, fontStyle: "italic" },
  historyCrop: { color: colors.leaf, fontSize: 11, fontWeight: "700" },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
