import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { getFarmerGreeting, languages } from "@/constants/app-data";
import { ActionButton, AnimatedEntrance, BrandMark, colors, Icon, SectionCard } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";

export default function LanguageScreen() {
  const { language, setLanguage, t, farmerProfile } = useApp();
  const router = useRouter();
  const greeting = getFarmerGreeting(language, farmerProfile.fullName);
  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView contentContainerStyle={styles.content}>
        <AnimatedEntrance><View style={styles.top}><Pressable onPress={() => router.back()} style={styles.back}><Icon name="arrow-back" size={21} color={colors.ink} /></Pressable><BrandMark /><View style={{ width: 42 }} /></View></AnimatedEntrance>
        <AnimatedEntrance delay={70}><Text style={styles.eyebrow}>{t("languageEyebrow")}</Text><Text style={styles.title}>{t("language")}</Text><Text style={styles.body}>{t("languageBody")}</Text></AnimatedEntrance>
        <AnimatedEntrance delay={130}><View style={styles.languageList}>{languages.map((item) => <Pressable key={item} onPress={() => setLanguage(item)} style={[styles.languageRow, language === item && styles.languageRowActive]}><View style={[styles.languageIcon, language === item && styles.languageIconActive]}><Text style={[styles.languageLetter, language === item && styles.languageLetterActive]}>{item === "English" ? "A" : "अ"}</Text></View><View style={styles.languageCopy}><Text style={[styles.languageTitle, language === item && styles.languageTitleActive]}>{item}</Text><Text style={styles.languageSub}>{item === "English" ? t("languageEnglishDescription") : item === "हिंदी" ? t("languageHindiDescription") : t("languageMarathiDescription")}</Text></View>{language === item ? <Icon name="check-circle" size={22} color={colors.leaf} /> : <Icon name="radio-button-unchecked" size={22} color={colors.line} />}</Pressable>)}</View></AnimatedEntrance>
        <AnimatedEntrance delay={190}><SectionCard style={styles.preview}><View style={styles.previewTop}><Icon name="translate" size={20} color={colors.leaf} /><Text style={styles.previewLabel}>{t("livePreview")}</Text></View><Text style={styles.previewTitle}>{greeting}</Text><Text style={styles.previewBody}>{t("askHint")}</Text><View style={styles.previewLine} /><View style={styles.previewRow}><Icon name="record-voice-over" size={18} color={colors.leaf} /><Text style={styles.previewVoice}>{t("listen")}</Text></View></SectionCard></AnimatedEntrance>
        <AnimatedEntrance delay={240}><ActionButton title={t("tutorialDone")} icon="check" onPress={() => router.back()} /></AnimatedEntrance>
      </ScrollView>
    </ScreenContainer>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 36, gap: 22 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  eyebrow: { color: colors.terracotta, fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  title: { color: colors.ink, fontSize: 31, fontWeight: "900", letterSpacing: -0.8, marginTop: 7 },
  body: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8 },
  languageList: { gap: 10 },
  languageRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 13 },
  languageRowActive: { borderColor: colors.leaf, backgroundColor: colors.mist },
  languageIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: colors.paper, alignItems: "center", justifyContent: "center" },
  languageIconActive: { backgroundColor: colors.leaf },
  languageLetter: { color: colors.muted, fontSize: 20, fontWeight: "900" },
  languageLetterActive: { color: colors.paper },
  languageCopy: { flex: 1 },
  languageTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  languageTitleActive: { color: colors.leaf },
  languageSub: { color: colors.muted, fontSize: 11, marginTop: 3, fontWeight: "600" },
  preview: { padding: 17, backgroundColor: colors.paleYellow, borderColor: "#F4DEAA" },
  previewTop: { flexDirection: "row", alignItems: "center", gap: 7 },
  previewLabel: { color: "#8B6B2B", fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  previewTitle: { color: colors.ink, fontSize: 19, fontWeight: "900", marginTop: 15 },
  previewBody: { color: "#816E45", fontSize: 12, lineHeight: 17, marginTop: 5 },
  previewLine: { height: 1, backgroundColor: "#F1D89F", marginVertical: 14 },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewVoice: { color: colors.leaf, fontSize: 12, fontWeight: "900" },
});
