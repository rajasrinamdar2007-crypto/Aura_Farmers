import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";

export default function IssueDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const issueQuery = trpc.kb.getIssue.useQuery({ issueId: id || "" }, { enabled: !!id });
  const issue = issueQuery.data;

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {issueQuery.isLoading && <ActivityIndicator color={colors.leaf} />}
        {issue && (
          <>
            <Text style={styles.title}>{issue.name_en}</Text>
            <Text style={styles.meta}>
              {issue.type.toUpperCase()} · Affected crops: {issue.affected_crops?.join(", ")}
            </Text>

            {issue.biological_and_mechanical_controls?.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.section}>Biological & Mechanical Controls</Text>
                {issue.biological_and_mechanical_controls.map((item, i) => (
                  <Text key={i} style={styles.item}>• {item}</Text>
                ))}
              </View>
            )}

            {issue.cultural_preventive_measures?.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.section}>Cultural & Preventive Measures</Text>
                {issue.cultural_preventive_measures.map((item, i) => (
                  <Text key={i} style={styles.item}>• {item}</Text>
                ))}
              </View>
            )}

            {issue.chemical_controls?.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.section}>Chemical Controls</Text>
                {issue.chemical_controls.map((c, i) => (
                  <Text key={i} style={styles.item}>
                    • {c.active_ingredient}
                    {c.dose ? ` — ${c.dose}` : c.formulation_or_notes ? ` (${c.formulation_or_notes})` : ""}
                  </Text>
                ))}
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
});
