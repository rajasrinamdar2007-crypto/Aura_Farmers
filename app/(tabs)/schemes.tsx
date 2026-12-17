import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import { schemes, type Scheme } from "@/constants/app-data";
import { AnimatedEntrance, colors, Icon, LanguageButton, SchemeCard, SectionTitle, TopBar } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";

type Filter = "All" | "Recommended" | "Central" | "Maharashtra" | "Income" | "Insurance" | "Irrigation" | "Equipment";

export default function SchemesScreen() {
  const { t, farmerProfile } = useApp();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");
  // These are plausible profile matches to review, not eligibility decisions.
  const recommendedIds = useMemo(() => new Set([
    "pm-kisan", "pmfby", "pdmc", "nsmny", "kcc-miss",
    ...(farmerProfile.state.trim().toLowerCase() === "maharashtra" ? ["pmksy-mh", "magel-tyala-saur", "magel-tyala-shettale"] : []),
  ]), [farmerProfile.state]);
  const filters: { key: Filter; label: string }[] = [
    { key: "All", label: t("all") }, { key: "Recommended", label: t("recommended") }, { key: "Central", label: t("central") }, { key: "Maharashtra", label: t("maharashtra") },
    { key: "Income", label: t("income") }, { key: "Insurance", label: t("insurance") }, { key: "Irrigation", label: t("irrigation") }, { key: "Equipment", label: t("equipment") },
  ];
  const filtered = useMemo(() => schemes.filter((scheme) => {
    const matchesFilter = filter === "All" || (filter === "Recommended" ? recommendedIds.has(scheme.id) : scheme.scope === filter || scheme.category === filter);
    const matchesQuery = !query.trim() || `${scheme.name} ${scheme.category}`.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [filter, query, recommendedIds]);

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance><TopBar title={t("schemes")} subtitle="30 verified pathways · 16 central · 14 Maharashtra" right={<LanguageButton />} /></AnimatedEntrance>
        <AnimatedEntrance delay={70}>
          <View style={styles.searchBox}><Icon name="search" size={20} color={colors.muted} /><TextInput value={query} onChangeText={setQuery} placeholder="Search schemes, crops or support" placeholderTextColor={colors.muted} style={styles.searchInput} /><Icon name="mic-none" size={19} color={colors.leaf} /></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>{filters.map((item) => <Pressable key={item.key} onPress={() => setFilter(item.key)} style={[styles.filterChip, filter === item.key && styles.filterChipActive]}><Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>{item.label}</Text></Pressable>)}</ScrollView>
        </AnimatedEntrance>
        <AnimatedEntrance delay={120}><SectionTitle eyebrow={filter === "Recommended" ? t("recommended") : filter === "All" ? t("recommended") : "FILTERED VIEW"} title={`${filtered.length} ${t("schemes").toLowerCase()}`} /><View style={styles.list}>{filtered.map((scheme: Scheme) => <SchemeCard key={scheme.id} scheme={scheme} onPress={() => router.push(`/scheme/${scheme.id}`)} />)}</View></AnimatedEntrance>
        <View style={styles.sourceNote}><Icon name="verified" size={18} color={colors.leaf} /><Text style={styles.sourceText}>Scheme facts and official links are based on the supplied Farmer Schemes Categorized Guide. Always confirm the live window and local cutoff on the official portal.</Text></View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 18 },
  searchBox: { height: 48, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, flexDirection: "row", alignItems: "center", paddingHorizontal: 13, gap: 9 },
  searchInput: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: "600" },
  filterRow: { gap: 8, paddingTop: 12 },
  filterChip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  filterChipActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  filterTextActive: { color: colors.paper },
  list: { gap: 11 },
  sourceNote: { flexDirection: "row", gap: 9, backgroundColor: colors.mist, borderRadius: 15, padding: 13, alignItems: "flex-start" },
  sourceText: { flex: 1, color: colors.leaf, fontSize: 11, lineHeight: 16, fontWeight: "600" },
});
