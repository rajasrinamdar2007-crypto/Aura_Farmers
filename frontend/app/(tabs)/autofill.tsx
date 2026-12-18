import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { schemes } from "@/constants/app-data";
import { ActionButton, AnimatedEntrance, colors, CropMotif, Icon, LanguageButton, Pill, ProgressBar, SectionCard, SectionTitle, TopBar } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";

export default function AutofillScreen() {
  const { t, language } = useApp();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(schemes[0].id);
  const [toast, setToast] = useState<string | null>(null);
  const selected = schemes.find((scheme) => scheme.id === selectedId) ?? schemes[0];
  const displayName = selected.localizedName[language] ?? selected.name;
  const notify = (message: string) => { setToast(message); setTimeout(() => setToast(null), 2400); };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance><TopBar title={t("autofillTitle")} subtitle={t("autofillBody")} right={<LanguageButton />} /></AnimatedEntrance>
        <AnimatedEntrance delay={70}><View style={styles.processCard}><CropMotif color="#B7DEC6" dense /><View style={styles.processBadge}><Icon name="auto-awesome" size={20} color={colors.leaf} /><Text style={styles.processBadgeText}>GUIDED FLOW</Text></View><Text style={styles.processTitle}>Less typing. More confidence.</Text><Text style={styles.processBody}>Your details stay on your device until you choose to use them on an official portal.</Text><View style={styles.stepRow}>{["1", "2", "3"].map((step, index) => <View key={step} style={styles.stepItem}><View style={[styles.stepDot, index === 0 && styles.stepDotActive]}><Text style={[styles.stepDotText, index === 0 && styles.stepDotTextActive]}>{step}</Text></View><Text style={styles.stepLabel}>{[t("chooseScheme").replace("1. ", ""), t("openForm").replace("2. ", ""), t("fillFields").replace("3. ", "")][index]}</Text></View>)}</View></View></AnimatedEntrance>
        <AnimatedEntrance delay={130}><SectionTitle eyebrow={t("chooseScheme")} title={displayName} /><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.schemeRail}>{schemes.map((scheme) => <Pressable key={scheme.id} onPress={() => setSelectedId(scheme.id)} style={[styles.schemeTile, selected.id === scheme.id && styles.schemeTileActive]}><View style={[styles.schemeTileIcon, { backgroundColor: selected.id === scheme.id ? `${scheme.accent}33` : colors.mist }]}><Icon name={scheme.category === "Insurance" ? "shield" : scheme.category === "Irrigation" ? "water-drop" : scheme.category === "Equipment" ? "agriculture" : "payments"} size={21} color={selected.id === scheme.id ? scheme.accent : colors.leaf} /></View><Text style={[styles.schemeTileText, selected.id === scheme.id && styles.schemeTileTextActive]} numberOfLines={2}>{scheme.localizedName[language] ?? scheme.name}</Text></Pressable>)}</ScrollView></AnimatedEntrance>
        <AnimatedEntrance delay={190}><SectionCard><View style={styles.selectedHeader}><View style={styles.selectedIcon}><Icon name="verified-user" size={22} color={colors.leaf} /></View><View style={styles.selectedCopy}><Text style={styles.selectedTitle}>{displayName}</Text><Text style={styles.selectedSub}>{selected.tag} · {selected.ready}/{selected.documents.length} {t("ready")}</Text></View><Pill tone={selected.scope === "Maharashtra" ? "terracotta" : "green"}>{selected.scope === "Maharashtra" ? t("maharashtra") : t("central")}</Pill></View><View style={styles.readyRow}><ProgressBar value={(selected.ready / selected.documents.length) * 100} color={selected.accent} /><Text style={styles.readyPercent}>{Math.round((selected.ready / selected.documents.length) * 100)}%</Text></View><View style={styles.divider} /><Text style={styles.fieldLabel}>{t("required")}</Text><View style={styles.docList}>{selected.documents.map((document, index) => <View key={document}><View style={styles.docRow}><Icon name={index < selected.ready ? "check-circle" : "radio-button-unchecked"} size={18} color={index < selected.ready ? colors.leaf : colors.muted} /><Text style={[styles.docText, index >= selected.ready && styles.docMissing]}>{document}</Text><Pressable onPress={() => notify(t("useVoice"))}><Icon name="mic-none" size={17} color={colors.leaf} /></Pressable></View></View>)}</View><View style={styles.routeNote}><Text style={styles.routeNoteLabel}>Application route</Text><Text style={styles.routeNoteText}>{selected.routeNote}</Text></View><ActionButton title={t("openPortal")} icon="open-in-new" onPress={() => router.push({ pathname: "/portal/[id]", params: { id: selected.id } })} /><View style={styles.secondaryActions}><ActionButton title={t("guideForm")} icon="record-voice-over" compact secondary onPress={() => notify(`${t("listen")} · ${language}`)} /><ActionButton title={t("offline")} icon="document-scanner" compact secondary onPress={() => notify(t("scanTitle"))} /></View></SectionCard></AnimatedEntrance>
        <AnimatedEntrance delay={240}><View style={styles.offlineCard}><View style={styles.offlineIcon}><Icon name="document-scanner" size={25} color={colors.terracotta} /></View><View style={styles.offlineCopy}><Text style={styles.offlineTitle}>{t("scanTitle")}</Text><Text style={styles.offlineBody}>{t("scanBody")}</Text></View><Pressable onPress={() => notify("Camera scan preview ready") } style={styles.scanButton}><Text style={styles.scanButtonText}>{t("scanNow")}</Text></Pressable></View></AnimatedEntrance>
        <Pressable onPress={() => router.push(`/scheme/${selected.id}`)} style={styles.detailLink}><Text style={styles.detailLinkText}>Read the full scheme checklist</Text><Icon name="arrow-forward" size={17} color={colors.leaf} /></Pressable>
      </ScrollView>
      {toast ? <View style={styles.toast}><Icon name="check-circle" size={18} color={colors.paper} /><Text style={styles.toastText}>{toast}</Text></View> : null}
    </ScreenContainer>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 18 },
  processCard: { backgroundColor: colors.palePurple, borderRadius: 24, padding: 20, minHeight: 185, overflow: "hidden", position: "relative" },
  processBadge: { flexDirection: "row", alignItems: "center", gap: 7 },
  processBadgeText: { color: "#6850A1", fontSize: 10, fontWeight: "900", letterSpacing: 1.2 },
  processTitle: { color: colors.ink, fontSize: 24, lineHeight: 28, fontWeight: "900", marginTop: 15, maxWidth: 250 },
  processBody: { color: "#706889", fontSize: 12, lineHeight: 17, marginTop: 7, maxWidth: 285 },
  stepRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 18 },
  stepItem: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  stepDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#DCD6F0", alignItems: "center", justifyContent: "center" },
  stepDotActive: { backgroundColor: colors.leaf },
  stepDotText: { color: "#756A8F", fontSize: 11, fontWeight: "900" },
  stepDotTextActive: { color: colors.paper },
  stepLabel: { color: "#756A8F", fontSize: 9, lineHeight: 12, fontWeight: "800", flex: 1 },
  schemeRail: { gap: 9 },
  schemeTile: { width: 116, minHeight: 105, borderRadius: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 11 },
  schemeTileActive: { borderColor: colors.leaf, backgroundColor: colors.mist },
  schemeTileIcon: { width: 36, height: 36, borderRadius: 13, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  schemeTileText: { color: colors.muted, fontSize: 11, lineHeight: 14, fontWeight: "800" },
  schemeTileTextActive: { color: colors.leaf },
  selectedHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  selectedIcon: { width: 45, height: 45, borderRadius: 15, backgroundColor: colors.mist, alignItems: "center", justifyContent: "center" },
  selectedCopy: { flex: 1 },
  selectedTitle: { color: colors.ink, fontSize: 15, lineHeight: 19, fontWeight: "900" },
  selectedSub: { color: colors.muted, fontSize: 11, marginTop: 3, fontWeight: "700" },
  readyRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 17 },
  readyPercent: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  routeNote: { backgroundColor: colors.mist, borderRadius: 12, padding: 11, marginTop: 12, marginBottom: 12 },
  routeNoteLabel: { color: colors.leaf, fontSize: 10, fontWeight: "900", marginBottom: 4 },
  routeNoteText: { color: colors.ink, fontSize: 11, lineHeight: 16 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 17 },
  fieldLabel: { color: colors.ink, fontSize: 13, fontWeight: "900", marginBottom: 9 },
  docList: { gap: 10, marginBottom: 17 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  docText: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: "700" },
  docMissing: { color: colors.muted },
  secondaryActions: { flexDirection: "row", gap: 9, marginTop: 10 },
  offlineCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#FBEAE4", borderRadius: 19, padding: 13, borderWidth: 1, borderColor: "#F0D4C8" },
  offlineIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: "#F6D5C6", alignItems: "center", justifyContent: "center" },
  offlineCopy: { flex: 1 },
  offlineTitle: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  offlineBody: { color: "#8D675B", fontSize: 11, lineHeight: 15, marginTop: 3 },
  scanButton: { backgroundColor: colors.terracotta, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 9 },
  scanButtonText: { color: colors.paper, fontSize: 10, fontWeight: "900", textAlign: "center" },
  detailLink: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 4 },
  detailLinkText: { color: colors.leaf, fontSize: 12, fontWeight: "900" },
  toast: { position: "absolute", bottom: 25, left: 22, right: 22, backgroundColor: colors.deepLeaf, borderRadius: 15, padding: 13, flexDirection: "row", alignItems: "center", gap: 8 },
  toastText: { color: colors.paper, fontSize: 12, fontWeight: "800", flex: 1 },
});
