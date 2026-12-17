import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { schemes } from "@/constants/app-data";
import { ActionButton, AnimatedEntrance, colors, Icon, Pill, ProgressBar, SectionCard } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";

export default function SchemeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useApp();
  const router = useRouter();
  const [doneDocs, setDoneDocs] = useState<string[]>([]);
  const scheme = useMemo(() => schemes.find((item) => item.id === id) ?? schemes[0], [id]);
  const displayName = scheme.localizedName[language] ?? scheme.name;
  const toggle = (doc: string) => setDoneDocs((current) => current.includes(doc) ? current.filter((item) => item !== doc) : [...current, doc]);
  const callHelpLine = () => { void Linking.openURL(`tel:${scheme.helpLine}`).catch(() => undefined); };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance><View style={styles.header}><Pressable onPress={() => router.back()} style={styles.backButton}><Icon name="arrow-back" size={21} color={colors.ink} /></Pressable><Text style={styles.headerTitle}>Scheme details</Text><Pressable style={styles.shareButton}><Icon name="ios-share" size={20} color={colors.ink} /></Pressable></View></AnimatedEntrance>
        <AnimatedEntrance delay={60}><View style={[styles.hero, { backgroundColor: `${scheme.accent}18`, borderColor: `${scheme.accent}44` }]}><View style={[styles.heroIcon, { backgroundColor: scheme.accent }]}><Icon name={scheme.category === "Insurance" ? "shield" : scheme.category === "Irrigation" ? "water-drop" : scheme.category === "Equipment" ? "agriculture" : "payments"} size={26} color={colors.paper} /></View><Pill tone={scheme.scope === "Maharashtra" ? "terracotta" : "green"}>{scheme.scope === "Maharashtra" ? t("maharashtra") : t("central")}</Pill><Text style={styles.heroTitle}>{displayName}</Text><Text style={[styles.heroTag, { color: scheme.accent }]}>{scheme.tag}</Text></View></AnimatedEntrance>
        <AnimatedEntrance delay={120}><SectionCard><Text style={styles.sectionLabel}>{t("benefit")}</Text><Text style={styles.sectionBody}>{scheme.benefit}</Text><View style={styles.divider} /><Text style={styles.sectionLabel}>{t("eligibility")}</Text><Text style={styles.sectionBody}>{scheme.eligibility}</Text></SectionCard></AnimatedEntrance>
        <AnimatedEntrance delay={180}><SectionCard><View style={styles.checklistHeader}><View><Text style={styles.sectionLabel}>{t("required")}</Text><Text style={styles.checklistSub}>{doneDocs.length} / {scheme.documents.length} checked for this session</Text></View><Text style={styles.checklistPercent}>{Math.round((doneDocs.length / scheme.documents.length) * 100)}%</Text></View><View style={styles.checkProgress}><ProgressBar value={(doneDocs.length / scheme.documents.length) * 100} color={scheme.accent} /></View><View style={styles.docList}>{scheme.documents.map((doc) => { const done = doneDocs.includes(doc); return <Pressable key={doc} onPress={() => toggle(doc)} style={styles.docRow}><Icon name={done ? "check-circle" : "radio-button-unchecked"} size={19} color={done ? colors.leaf : colors.muted} /><Text style={[styles.docText, done && styles.docTextDone]}>{doc}</Text><Icon name="mic-none" size={16} color={colors.leaf} /></Pressable>; })}</View></SectionCard></AnimatedEntrance>
        <AnimatedEntrance delay={240}><View style={styles.offlineCard}><Icon name="storefront" size={23} color={colors.terracotta} /><View style={styles.offlineCopy}><Text style={styles.offlineTitle}>How to apply</Text><Text style={styles.offlineBody}>{scheme.routeNote}</Text></View></View><View style={styles.actionStack}><ActionButton title={t("openPortal")} icon="open-in-new" onPress={() => router.push({ pathname: "/portal/[id]", params: { id: scheme.id } })} /><ActionButton title={t("guideForm")} icon="auto-awesome" secondary onPress={() => router.push("/autofill")} /></View><View style={styles.helpCard}><View style={styles.helpCopy}><Text style={styles.helpTitle}>Need help with this scheme?</Text><Text style={styles.helpNote}>{scheme.helpLineNote}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Call ${scheme.helpLine}`} onPress={callHelpLine} style={styles.helpButton}><Icon name="phone" size={18} color={colors.paper} /><Text style={styles.helpButtonText}>{scheme.helpLine}</Text></Pressable></View></AnimatedEntrance>
        <View style={styles.source}><Icon name="verified" size={16} color={colors.leaf} /><Text style={styles.sourceText}>Source: supplied Farmer Schemes Categorized Guide · Always confirm current dates, state windows, and local instructions on the official portal.</Text></View>
      </ScrollView>
    </ScreenContainer>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 38, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  backButton: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  shareButton: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: colors.ink, fontSize: 15, fontWeight: "900" },
  hero: { borderRadius: 25, borderWidth: 1, padding: 20, minHeight: 190 },
  heroIcon: { width: 55, height: 55, borderRadius: 19, alignItems: "center", justifyContent: "center", marginBottom: 15 },
  heroTitle: { color: colors.ink, fontSize: 25, lineHeight: 29, fontWeight: "900", marginTop: 14, letterSpacing: -0.6 },
  heroTag: { fontSize: 13, fontWeight: "900", marginTop: 8 },
  sectionLabel: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  sectionBody: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 8 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 17 },
  checklistHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  checklistSub: { color: colors.muted, fontSize: 10, marginTop: 4, fontWeight: "700" },
  checklistPercent: { color: colors.leaf, fontSize: 18, fontWeight: "900" },
  checkProgress: { marginTop: 14 },
  docList: { gap: 13, marginTop: 17 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  docText: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: "700" },
  docTextDone: { color: colors.leaf, textDecorationLine: "line-through" },
  offlineCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#FBEAE4", borderRadius: 17, padding: 13 },
  offlineCopy: { flex: 1 },
  offlineTitle: { color: colors.terracotta, fontSize: 13, fontWeight: "900" },
  offlineBody: { color: "#8D675B", fontSize: 11, lineHeight: 16, marginTop: 3 },
  actionStack: { gap: 9 },
  helpCard: { marginTop: 12, padding: 13, backgroundColor: colors.mist, borderRadius: 16, gap: 9 },
  helpCopy: { gap: 3 },
  helpTitle: { color: colors.leaf, fontSize: 12, fontWeight: "900" },
  helpNote: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  helpButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 7, borderRadius: 12, backgroundColor: colors.leaf, paddingHorizontal: 12, paddingVertical: 9 },
  helpButtonText: { color: colors.paper, fontSize: 12, fontWeight: "900" },
  source: { flexDirection: "row", gap: 7, alignItems: "flex-start", paddingHorizontal: 4 },
  sourceText: { flex: 1, color: colors.muted, fontSize: 10, lineHeight: 15, fontWeight: "600" },
});
