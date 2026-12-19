import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import { colors, Icon, Pill } from "@/components/farmer-ui";
import type { Language } from "@/constants/app-data";
import { localizeUiText } from "@/constants/localization";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";
import { useVoice } from "@/lib/use-voice";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  language: Language;
  provider?: string;
  model?: string;
  citedSchemes?: Array<{
    schemeCode: string;
    slug: string;
    name: string;
    eligibilityStatus: string;
    rankScore: number;
  }>;
}

const MODAL_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    quickPrompts: string[];
    holdSpeak: string;
    stopSpeak: string;
    listen: string;
    stopAudio: string;
    welcome: string;
  }
> = {
  English: {
    title: "Ask AI Scheme Assistant",
    subtitle: "Type or speak your doubt · Replies in English",
    placeholder: "Ask about eligibility, documents, solar pump, loan, PM-KISAN…",
    quickPrompts: [
      "Which schemes am I eligible for right now?",
      "Am I eligible for PM-KUSUM solar pump?",
      "What documents are needed for Crop Insurance?",
    ],
    holdSpeak: "Speak",
    stopSpeak: "Stop",
    listen: "Listen",
    stopAudio: "Stop audio",
    welcome:
      "Namaste! Ask me any doubt about government schemes, subsidy amounts, required documents, or autofill — in English, हिंदी, or मराठी.",
  },
  हिंदी: {
    title: "AI योजना सहायक से पूछें",
    subtitle: "लिखें या बोलें · उत्तर हिंदी में मिलेगा",
    placeholder: "पात्रता, दस्तावेज़, सोलर पंप, फसल बीमा या लोन के बारे में पूछें…",
    quickPrompts: [
      "मैं अभी किन योजनाओं के लिए पात्र हूँ?",
      "क्या मुझे सोलर पंप सब्सिडी मिल सकती है?",
      "पीएम फसल बीमा के लिए कौन से दस्तावेज़ चाहिए?",
    ],
    holdSpeak: "बोलें",
    stopSpeak: "रुकें",
    listen: "सुनें",
    stopAudio: "रोकें",
    welcome:
      "नमस्ते! सरकारी योजनाओं, सब्सिडी, दस्तावेज़ या ऑटोफ़िल से जुड़ा कोई भी सवाल टाइप करें या माइक से बोलें।",
  },
  मराठी: {
    title: "AI योजना सहाय्यकाला विचारा",
    subtitle: "लिहा किंवा बोला · उत्तर मराठीत मिळेल",
    placeholder: "पात्रता, कागदपत्रे, सौर पंप, पीक विमा किंवा कर्जाबाबत विचारा…",
    quickPrompts: [
      "मी सध्या कोणत्या योजनांसाठी पात्र आहे?",
      "मला सौर पंप अनुदान मिळू शकते का?",
      "पीक विम्यासाठी कोणती कागदपत्रे लागतात?",
    ],
    holdSpeak: "बोला",
    stopSpeak: "थांबा",
    listen: "ऐका",
    stopAudio: "थांबवा",
    welcome:
      "नमस्कार! सरकारी योजना, अनुदान, आवश्यक कागदपत्रे किंवा ऑटोफिलबद्दल तुमची कोणतीही शंका टाइप करा किंवा बोलून विचारा.",
  },
};

export function AssistantModal() {
  const router = useRouter();
  const {
    language,
    setLanguage,
    activeFarmerId,
    assistantOpen,
    setAssistantOpen,
    assistantInitialQuery,
  } = useApp();

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const lastUserQueryRef = useRef<string>("");
  const prevLanguageRef = useRef<Language>(language);
  const scrollRef = useRef<any>(null);

  const askMut = trpc.assistant.ask.useMutation();
  const {
    isRecording,
    isTranscribing,
    isSpeaking,
    bhashiniConfigured,
    voiceNote,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useVoice(language);

  const ui = MODAL_COPY[language];
  const commonUi = (text: string) => localizeUiText(text, language);

  useEffect(() => {
    if (assistantOpen && assistantInitialQuery.trim()) {
      setInput(assistantInitialQuery.trim());
    }
  }, [assistantOpen, assistantInitialQuery]);

  const sendQuery = async (queryText: string, langOverride?: Language) => {
    const clean = queryText.trim();
    if (!clean || askMut.isPending) return;
    const targetLang = langOverride ?? language;
    lastUserQueryRef.current = clean;
    setInput("");

    if (!langOverride) {
      setMessages((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: "user",
          text: clean,
          language: targetLang,
        },
      ]);
    }

    try {
      const res = await askMut.mutateAsync({
        farmerId: activeFarmerId,
        query: clean,
        language: targetLang,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.answer,
          language: targetLang,
          provider: res.provider,
          model: res.model,
          citedSchemes: res.citedSchemes,
        },
      ]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text:
            targetLang === "हिंदी"
              ? "क्षमा करें, अभी सर्वर से उत्तर नहीं मिल पाया। कृपया दोबारा प्रयास करें।"
              : targetLang === "मराठी"
                ? "क्षमस्व, सध्या सर्व्हरवरून उत्तर मिळाले नाही. कृपया पुन्हा प्रयत्न करा."
                : "Sorry, could not reach the AI assistant right now. Please try again.",
          language: targetLang,
        },
      ]);
    }
  };

  // Automatically re-answer the latest doubt in the newly selected language when language switches!
  useEffect(() => {
    if (prevLanguageRef.current !== language) {
      prevLanguageRef.current = language;
      stopSpeaking();
      if (assistantOpen && lastUserQueryRef.current) {
        void sendQuery(lastUserQueryRef.current, language);
      }
    }
  }, [language, assistantOpen]);

  const handleMicToggle = async () => {
    if (isRecording) {
      const transcript = await stopListening();
      if (transcript.trim()) {
        setInput(transcript.trim());
        void sendQuery(transcript.trim());
      }
    } else {
      await startListening((interim) => {
        if (interim) setInput(interim);
      });
    }
  };

  return (
    <Modal
      visible={assistantOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        stopSpeaking();
        setAssistantOpen(false);
      }}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.botBadge}>
              <Icon name="auto-awesome" size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{ui.title}</Text>
              <Text style={styles.subtitle}>
                {ui.subtitle} · {commonUi(bhashiniConfigured ? "Bhashini Voice Ready" : "Voice + Text Ready")}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={commonUi("Close assistant")}
              onPress={() => {
                stopSpeaking();
                setAssistantOpen(false);
              }}
              style={styles.closeBtn}
            >
              <Icon name="close" size={20} color={colors.ink} />
            </Pressable>
          </View>

          <View style={styles.langRow}>
            {(["English", "हिंदी", "मराठी"] as const).map((lang) => {
              const active = language === lang;
              return (
                <Pressable
                  key={lang}
                  onPress={() => setLanguage(lang)}
                  style={[styles.langChip, active && styles.langChipActive]}
                >
                  <Text style={[styles.langChipText, active && styles.langChipTextActive]}>
                    {lang}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.chatArea}
          contentContainerStyle={styles.chatContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeText}>{ui.welcome}</Text>
            <View style={styles.promptWrap}>
              {ui.quickPrompts.map((p) => (
                <Pressable key={p} onPress={() => void sendQuery(p)} style={styles.promptChip}>
                  <Text style={styles.promptText}>{p}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {messages.map((m) => (
            <View
              key={m.id}
              style={[styles.msgBubble, m.role === "user" ? styles.userBubble : styles.botBubble]}
            >
              <View style={styles.msgHeader}>
                <Text
                  style={[
                    styles.msgRole,
                    m.role === "user" ? { color: "#D9EFE1" } : { color: colors.leaf },
                  ]}
                >
                  {m.role === "user"
                    ? "You"
                    : `FarmAssist AI (${m.language})${m.model ? ` · ${m.model}` : ""}`}
                </Text>
                {m.role === "assistant" ? (
                  <Pressable
                    onPress={() => (isSpeaking ? stopSpeaking() : void speakText(m.text))}
                    style={styles.speakBtn}
                  >
                    <Icon
                      name={isSpeaking ? "stop" : "volume-up"}
                      size={14}
                      color={colors.leaf}
                    />
                    <Text style={styles.speakBtnText}>
                      {isSpeaking ? ui.stopAudio : ui.listen}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <Text style={[styles.msgText, m.role === "user" && { color: "#FFFFFF" }]}>
                {m.text}
              </Text>

              {m.citedSchemes && m.citedSchemes.length > 0 ? (
                <View style={styles.citedWrap}>
                  {m.citedSchemes.slice(0, 3).map((cs) => (
                    <Pressable
                      key={cs.schemeCode}
                      onPress={() => {
                        setAssistantOpen(false);
                        router.push(`/scheme/${cs.slug}`);
                      }}
                      style={styles.citedChip}
                    >
                      <Text style={styles.citedText}>{cs.name}</Text>
                      <Pill tone={cs.eligibilityStatus === "LIKELY_ELIGIBLE" ? "green" : "yellow"}>
                        {Math.round(cs.rankScore)}%
                      </Pill>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ))}

          {askMut.isPending || isTranscribing ? (
            <View style={[styles.msgBubble, styles.botBubble, { flexDirection: "row", gap: 10, alignItems: "center" }]}>
              <ActivityIndicator color={colors.leaf} size="small" />
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "700" }}>
                {isTranscribing ? "Transcribing voice with Bhashini…" : `Thinking in ${language}…`}
              </Text>
            </View>
          ) : null}

          {voiceNote ? (
            <View style={styles.voiceNoteBox}>
              <Icon name="info" size={16} color={colors.terracotta} />
              <Text style={styles.voiceNoteText}>{voiceNote}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.composer}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleMicToggle()}
            style={[styles.micBtn, isRecording && styles.micBtnActive]}
          >
            <Icon
              name={isRecording ? "stop" : "mic"}
              size={22}
              color={isRecording ? "#FFFFFF" : colors.leaf}
            />
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={ui.placeholder}
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
            onSubmitEditing={() => void sendQuery(input)}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!input.trim() || askMut.isPending}
            onPress={() => void sendQuery(input)}
            style={[
              styles.sendBtn,
              (!input.trim() || askMut.isPending) && { opacity: 0.45 },
            ]}
          >
            <Icon name="send" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFDF7" },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 18 : 14,
    paddingBottom: 12,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 10,
  },
  headerTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  botBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.leaf,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: colors.ink, fontSize: 15, fontWeight: "900" },
  subtitle: { color: colors.muted, fontSize: 11, marginTop: 1 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  langRow: { flexDirection: "row", gap: 8 },
  langChip: {
    flex: 1,
    minHeight: 34,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  langChipActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  langChipText: { color: colors.ink, fontSize: 12, fontWeight: "800" },
  langChipTextActive: { color: "#FFFFFF" },
  chatArea: { flex: 1 },
  chatContent: { padding: 15, gap: 12, paddingBottom: 24 },
  welcomeCard: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 10,
  },
  welcomeText: { color: colors.ink, fontSize: 12, lineHeight: 18, fontWeight: "600" },
  promptWrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  promptChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  promptText: { color: colors.leaf, fontSize: 11, fontWeight: "800" },
  msgBubble: {
    padding: 13,
    borderRadius: 15,
    gap: 6,
    maxWidth: "92%",
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: colors.leaf,
  },
  botBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  msgHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  msgRole: { fontSize: 10, fontWeight: "900" },
  msgText: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  speakBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: colors.mist,
  },
  speakBtnText: { color: colors.leaf, fontSize: 10, fontWeight: "800" },
  citedWrap: { gap: 6, marginTop: 4 },
  citedChip: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  citedText: { color: colors.ink, fontSize: 11, fontWeight: "800", flex: 1 },
  voiceNoteBox: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    padding: 10,
    borderRadius: 11,
    backgroundColor: "#FBEAE4",
  },
  voiceNoteText: { color: colors.terracotta, fontSize: 11, flex: 1 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    paddingBottom: Platform.OS === "ios" ? 22 : 12,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  micBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnActive: {
    backgroundColor: colors.terracotta,
    borderColor: colors.terracotta,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontSize: 13,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.leaf,
    alignItems: "center",
    justifyContent: "center",
  },
});
