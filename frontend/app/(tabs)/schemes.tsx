import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import {
  AnimatedEntrance,
  colors,
  EmptyState,
  Icon,
  LanguageButton,
  SchemeCard,
  RealtimePill,
  SectionTitle,
  TopBar,
} from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { localizeUiText } from "@/constants/localization";
import { useApp } from "@/lib/app-context";

type Filter =
  | "All"
  | "Eligible"
  | "DocsNeeded"
  | "Central"
  | "Maharashtra"
  | "income"
  | "insurance"
  | "irrigation"
  | "equipment";

export default function SchemesScreen() {
  const { t, language, farmerProfile, rankedSchemes, evaluationSummary, realtimeStatus } = useApp();
  const ui = (text: string) => localizeUiText(text, language);
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("All");
  const [query, setQuery] = useState("");

  const filters: { key: Filter; label: string }[] = [
    { key: "All", label: `${t("all")} (${rankedSchemes.length})` },
    { key: "Eligible", label: `${ui("Eligible")} (${evaluationSummary.likelyEligibleCount})` },
    { key: "DocsNeeded", label: `${ui("Docs Needed")} (${evaluationSummary.documentsIncompleteCount})` },
    { key: "Central", label: t("central") },
    { key: "Maharashtra", label: t("maharashtra") },
    { key: "income", label: t("income") },
    { key: "insurance", label: t("insurance") },
    { key: "irrigation", label: t("irrigation") },
    { key: "equipment", label: t("equipment") },
  ];

  const filtered = useMemo(
    () =>
      rankedSchemes.filter((item) => {
        let matchesFilter = true;
        if (filter === "Eligible") matchesFilter = item.eligibilityStatus === "LIKELY_ELIGIBLE";
        else if (filter === "DocsNeeded") matchesFilter = item.eligibilityStatus === "DOCUMENTS_INCOMPLETE";
        else if (filter === "Central") matchesFilter = item.jurisdiction === "central";
        else if (filter === "Maharashtra") matchesFilter = item.jurisdiction === "state";
        else if (filter !== "All") matchesFilter = item.categories.includes(filter);

        const q = query.trim().toLowerCase();
        const matchesQuery =
          !q ||
          `${item.schemeCode} ${item.schemeNameEn} ${item.schemeNameHi ?? ""} ${item.schemeNameMr ?? ""} ${item.categories.join(" ")} ${item.tag}`
            .toLowerCase()
            .includes(q);
        return matchesFilter && matchesQuery;
      }),
    [filter, query, rankedSchemes],
  );

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance>
          <TopBar
            title={t("schemes")}
            subtitle={`${ui("Ranked for")} ${farmerProfile.fullName} ┬╖ ${farmerProfile.district}, ${farmerProfile.state}`}
            right={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <RealtimePill status={realtimeStatus} />
                <LanguageButton />
              </View>
            }
          />
        </AnimatedEntrance>

        <AnimatedEntrance delay={70}>
          <View style={styles.searchBox}>
            <Icon name="search" size={20} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={ui("Search 30 verified schemes, crops, or codes")}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
            {query ? (
              <Pressable onPress={() => setQuery("")}>
                <Icon name="close" size={18} color={colors.muted} />
              </Pressable>
            ) : (
              <Icon name="mic-none" size={19} color={colors.leaf} />
            )}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {filters.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                style={[styles.filterChip, filter === item.key && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, filter === item.key && styles.filterTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </AnimatedEntrance>

        <AnimatedEntrance delay={120}>
          <SectionTitle
            eyebrow={ui("DETERMINISTIC ELIGIBILITY + RANKING")}
            title={`${filtered.length} ${t("schemes").toLowerCase()}`}
          />
          {filtered.length === 0 ? (
            <EmptyState
              icon="search-off"
              title={ui("No schemes match this filter")}
              body={ui("Try switching to All or clearing your search query.")}
            />
          ) : (
            <View style={styles.list}>
              {filtered.map((item) => (
                <SchemeCard
                  key={item.schemeCode}
                  item={item}
                  onPress={() => router.push(`/scheme/${item.slug}`)}
                />
              ))}
            </View>
          )}
        </AnimatedEntrance>

        <View style={styles.sourceNote}>
          <Icon name="verified" size={18} color={colors.leaf} />
          <Text style={styles.sourceText}>
            {ui("Real-time ranking combines eligibility status, rule confidence, document readiness, financial benefit, and farm context. Always confirm the live window on the official portal.")}
          </Text>
        </View>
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
