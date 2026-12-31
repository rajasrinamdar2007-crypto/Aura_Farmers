import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { colors } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

const CACHE_CROPS_KEY = "kb_cache_crops_v1";
const CACHE_ISSUES_KEY = "kb_cache_issues_v1";
const REGIONS = ["All", "Vidarbha", "Marathwada", "Western Maharashtra", "Konkan", "Khandesh"];

export default function AdvisoryScreen() {
  const router = useRouter();
  const { language } = useApp();
  const [tab, setTab] = useState<"crops" | "issues" | "advisor">("crops");
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("All");
  const [issueType, setIssueType] = useState<"all" | "pest" | "disease">("all");
  const [question, setQuestion] = useState("");
  const [cachedCrops, setCachedCrops] = useState<any[]>([]);
  const [cachedIssues, setCachedIssues] = useState<any[]>([]);

  const cropsQuery = trpc.kb.listCrops.useQuery({
    search: search || undefined,
    region: region === "All" ? undefined : region,
  });
  const issuesQuery = trpc.kb.listIssues.useQuery({
    type: issueType === "all" ? undefined : issueType,
    search: search || undefined,
  });
  const advisorMutation = trpc.kb.askAdvisor.useMutation();

  useEffect(() => {
    AsyncStorage.getItem(CACHE_CROPS_KEY).then((raw) => {
      if (!raw) return;
      try { setCachedCrops(JSON.parse(raw)); } catch { /* ignore corrupt cache */ }
    });
    AsyncStorage.getItem(CACHE_ISSUES_KEY).then((raw) => {
      if (!raw) return;
      try { setCachedIssues(JSON.parse(raw)); } catch { /* ignore corrupt cache */ }
    });
  }, []);

  useEffect(() => {
    if (cropsQuery.data && !search) {
      AsyncStorage.setItem(CACHE_CROPS_KEY, JSON.stringify(cropsQuery.data)).catch(() => {});
    }
  }, [cropsQuery.data, search]);

  useEffect(() => {
    if (issuesQuery.data && !search && issueType === "all") {
      AsyncStorage.setItem(CACHE_ISSUES_KEY, JSON.stringify(issuesQuery.data)).catch(() => {});
    }
  }, [issuesQuery.data, search, issueType]);

  const crops = cropsQuery.data ?? cachedCrops;
  const issues = issuesQuery.data ?? cachedIssues;
  const langCode: "en" | "mr" | "hi" = language === "English" ? "en" : (language === "हिंदी" || String(language).includes("हिं") ? "hi" : "mr");

  const handleAsk = () => {
    const q = question.trim();
    if (q.length < 2) return;
    advisorMutation.mutate({
      query: q,
      language: langCode,
      region: region === "All" ? undefined : region,
    });
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Crop & Pest Advisory</Text>
        <Text style={styles.subtitle}>49 crops · 49 pests & diseases · AI Advisor</Text>

        <View style={styles.segmentRow}>
          {(["crops", "issues", "advisor"] as const).map((item) => (
            <Pressable
              key={item}
              onPress={() => setTab(item)}
              style={[styles.segmentBtn, tab === item && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, tab === item && styles.segmentTextActive]}>
                {item === "crops" ? "Crops" : item === "issues" ? "Pests & Diseases" : "AI Advisor"}
              </Text>
            </Pressable>
          ))}
        </View>

        {tab !== "advisor" && (
          <View style={styles.searchBox}>
            <MaterialIcons name="search" size={20} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={tab === "crops" ? "Search crops (e.g. Soybean, Onion)..." : "Search pests or diseases..."}
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
            />
          </View>
        )}

        {tab === "crops" && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {REGIONS.map((r) => (
              <Pressable key={r} onPress={() => setRegion(r)} style={[styles.pill, region === r && styles.pillActive]}>
                <Text style={[styles.pillText, region === r && styles.pillTextActive]}>{r}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {tab !== "advisor" && ((tab === "crops" && cropsQuery.error && crops.length > 0) || (tab === "issues" && issuesQuery.error && issues.length > 0)) && (
          <Text style={styles.offlineBanner}>Showing saved offline data. Some info may be outdated.</Text>
        )}

        {tab === "crops" && (
          <View style={styles.list}>
            {cropsQuery.isLoading && crops.length === 0 && <ActivityIndicator color={colors.leaf} />}
            {crops.map((crop: any) => (
              <Pressable
                key={crop.crop_id}
                onPress={() => router.push(`/crop/${crop.crop_id}` as any)}
                style={styles.card}
              >
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{crop.crop_name_en}</Text>
                    <Text style={styles.cardMeta}>
                      {crop.tipCount} advisories · {crop.regions?.slice(0, 2).join(", ") || "Maharashtra"}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {tab === "issues" && (
          <View style={styles.list}>
            <View style={styles.filterRow}>
              {(["all", "pest", "disease"] as const).map((f) => (
                <Pressable
                  key={f}
                  onPress={() => setIssueType(f)}
                  style={[styles.pill, issueType === f && styles.pillActive]}
                >
                  <Text style={[styles.pillText, issueType === f && styles.pillTextActive]}>
                    {f === "all" ? "All" : f === "pest" ? "Pests" : "Diseases"}
                  </Text>
                </Pressable>
              ))}
            </View>
            {issuesQuery.isLoading && issues.length === 0 && <ActivityIndicator color={colors.leaf} />}
            {issues.map((issue: any) => (
              <Pressable
                key={issue.issue_id}
                onPress={() => router.push(`/issue/${issue.issue_id}` as any)}
                style={styles.card}
              >
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{issue.name_en}</Text>
                    <Text style={styles.cardMeta}>
                      {issue.type.toUpperCase()} · {issue.affected_crops?.slice(0, 4).join(", ")}
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color={colors.muted} />
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {tab === "advisor" && (
          <View style={styles.list}>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder="Ask about a crop, fertilizer dose, or pest (e.g. Soybean seed treatment)..."
              placeholderTextColor={colors.muted}
              multiline
              style={styles.questionInput}
            />
            <Pressable
              onPress={handleAsk}
              disabled={advisorMutation.isPending}
              style={styles.askBtn}
            >
              <Text style={styles.askBtnText}>
                {advisorMutation.isPending ? "Searching Knowledge Base..." : "Ask AI Advisor"}
              </Text>
            </Pressable>

            {advisorMutation.error && (
              <Text style={styles.errorText}>{advisorMutation.error.message}. {crops.length > 0 ? "You can still browse cached crops/issues offline." : "Check your connection."}</Text>
            )}

            {advisorMutation.data && (
              <View style={styles.answerCard}>
                {advisorMutation.data.cropName && (
                  <Text style={styles.badge}>Crop: {advisorMutation.data.cropName}</Text>
                )}
                <Text style={styles.answerText}>{advisorMutation.data.answerMarkdown}</Text>
                {advisorMutation.data.helpline && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${advisorMutation.data.helpline.kvkName}`}
                    onPress={() => void Linking.openURL(`tel:${advisorMutation.data.helpline?.number}`)}
                    style={styles.helplineButton}
                  >
                    <MaterialIcons name="phone" size={16} color={colors.paper} />
                    <Text style={styles.helplineButtonText}>
                      {advisorMutation.data.helpline.kvkName} · {advisorMutation.data.helpline.number}
                      {advisorMutation.data.helpline.demo ? " (demo)" : ""}
                    </Text>
                  </Pressable>
                )}
                {advisorMutation.data.citations.length > 0 && (
                  <Text style={styles.citationText}>
                    Sources: {advisorMutation.data.citations.map((c: any) => c.source_title).join(", ")}
                  </Text>
                )}
                <Text style={styles.safetyText}>{advisorMutation.data.safetyNote}</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink },
  subtitle: { fontSize: 13, color: colors.muted },
  segmentRow: { flexDirection: "row", gap: 8 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.paper, alignItems: "center", borderWidth: 1, borderColor: colors.line },
  segmentBtnActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  segmentText: { fontSize: 12, fontWeight: "700", color: colors.ink },
  segmentTextActive: { color: "#fff" },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.paper, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: colors.line },
  searchInput: { flex: 1, fontSize: 14, color: colors.ink },
  filterRow: { flexDirection: "row", gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },
  pillActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  pillText: { fontSize: 12, fontWeight: "600", color: colors.ink },
  pillTextActive: { color: "#fff" },
  list: { gap: 10 },
  card: { backgroundColor: colors.paper, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.line },
  cardRow: { flexDirection: "row", alignItems: "center" },
  cardTitle: { fontSize: 15, fontWeight: "700", color: colors.ink },
  cardMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  questionInput: { backgroundColor: colors.paper, borderRadius: 12, padding: 12, minHeight: 88, borderWidth: 1, borderColor: colors.line, color: colors.ink, textAlignVertical: "top" },
  askBtn: { backgroundColor: colors.leaf, borderRadius: 12, paddingVertical: 13, alignItems: "center" },
  askBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  errorText: { color: "#b91c1c", fontSize: 13 },
  answerCard: { backgroundColor: colors.paper, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.line, gap: 8 },
  badge: { fontSize: 12, fontWeight: "700", color: colors.leaf },
  answerText: { fontSize: 14, lineHeight: 20, color: colors.ink },
  helplineButton: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.leaf, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12 },
  helplineButtonText: { color: colors.paper, fontSize: 12, fontWeight: "700" },
  citationText: { fontSize: 12, color: colors.muted, fontStyle: "italic" },
  safetyText: { fontSize: 12, color: "#92400e", backgroundColor: "#fef3c7", padding: 8, borderRadius: 8 },
  offlineBanner: { fontSize: 12, color: "#92400e", backgroundColor: "#fef3c7", padding: 8, borderRadius: 8 },
});
