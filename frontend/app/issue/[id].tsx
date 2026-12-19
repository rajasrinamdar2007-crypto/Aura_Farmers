import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

export default function IssueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { language } = useApp();
  const issueQuery = trpc.kb.getIssue.useQuery({ issueId: id || "" }, { enabled: !!id });
  const issue = issueQuery.data;
  const advisorMutation = trpc.kb.askAdvisor.useMutation();
  const [activeAsk, setActiveAsk] = useState<number | null>(null);

  const askDose = (activeIngredient: string, idx: number) => {
    if (!issue) return;
    const crop = issue.affected_crops?.[0];
    const q = `For ${crop ? crop.replace(/_/g, " ") : "this crop"}, what is the exact spray dose and application method for ${activeIngredient} to control ${issue.name_en}? Give only dose, dilution, and timing.`;
    setActiveAsk(idx);
    advisorMutation.mutate({
      query: q,
      cropId: crop,
      language: language === "English" ? "en" : (String(language).includes("?") ? "hi" : "mr"),
    });
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {issueQuery.isLoading && <ActivityIndicator color={colors.leaf} />}
        {issueQuery.error && !issue && (
          <Text style={styles.errorText}>Could not load this item. Check your connection and try again.</Text>
        )}
        {issue && (
          <>
            <Text style={styles.title}>{issue.name_en}</Text>
            <Text style={styles.meta}>
              {issue.type.toUpperCase()} · Affected crops: {issue.affected_crops?.join(", ")}
            </Text>

            {issue.biological_and_mechanical_controls?.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.section}>Biological & Mechanical Controls</Text>
                {issue.biological_and_mechanical_controls.map((item: string, i: number) => (
                  <Text key={i} style={styles.item}>• {item}</Text>
                ))}
              </View>
            )}

            {issue.cultural_preventive_measures?.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.section}>Cultural & Preventive Measures</Text>
                {issue.cultural_preventive_measures.map((item: string, i: number) => (
                  <Text key={i} style={styles.item}>• {item}</Text>
                ))}
              </View>
            )}

            {issue.chemical_controls?.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.section}>Chemical Controls</Text>
                {issue.chemical_controls.map((c: any, i: number) => (
                  <View key={i} style={styles.chemRow}>
                    <Text style={styles.item}>
                      ? {c.active_ingredient}
                      {c.dose ? ` ? ${c.dose}` : c.formulation_or_notes ? ` (${c.formulation_or_notes})` : ""}
                    </Text>
                    {!c.dose && (
                      <Pressable onPress={() => askDose(c.active_ingredient, i)} style={styles.askDoseBtn}>
                        <MaterialIcons name="auto-awesome" size={14} color={colors.leaf} />
                        <Text style={styles.askDoseText}>
                          {activeAsk === i && advisorMutation.isPending ? "Asking..." : "Ask AI Advisor for exact spray dose"}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))}

                {advisorMutation.data && (
                  <View style={styles.answerBox}>
                    <Text style={styles.answerTitle}>AI Advisor (exact dose)</Text>
                    <Text style={styles.answerText}>{advisorMutation.data.answerMarkdown}</Text>
                    {advisorMutation.data.citations?.length > 0 && (
                      <Text style={styles.citationText}>
                        Sources: {advisorMutation.data.citations.map((x: any) => x.source_title).join(", ")}
                      </Text>
                    )}
                    <Text style={styles.safetyText}>{advisorMutation.data.safetyNote}</Text>
                  </View>
                )}
                {advisorMutation.error && <Text style={styles.errorText}>{advisorMutation.error.message}</Text>}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  backText: { fontSize: 14, fontWeight: "700", color: colors.ink },
  title: { fontSize: 24, fontWeight: "800", color: colors.ink },
  meta: { fontSize: 13, color: colors.muted },
  card: { backgroundColor: colors.paper, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.line, gap: 6 },
  section: { fontSize: 13, fontWeight: "800", color: colors.leaf, textTransform: "uppercase" },
  item: { fontSize: 14, lineHeight: 20, color: colors.ink },
  chemRow: { gap: 6 },
  askDoseBtn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: "#ecfdf3", borderWidth: 1, borderColor: "#b7e4c7" },
  askDoseText: { fontSize: 12, fontWeight: "700", color: colors.leaf },
  answerBox: { marginTop: 8, backgroundColor: "#f8faf8", borderRadius: 10, padding: 10, gap: 6, borderWidth: 1, borderColor: colors.line },
  answerTitle: { fontSize: 12, fontWeight: "800", color: colors.leaf },
  answerText: { fontSize: 13, lineHeight: 19, color: colors.ink },
  citationText: { fontSize: 11, color: colors.muted, fontStyle: "italic" },
  safetyText: { fontSize: 11, color: "#92400e", backgroundColor: "#fef3c7", padding: 8, borderRadius: 8 },
  errorText: { color: "#b91c1c", fontSize: 12 },
});
