import { useRouter } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ActionButton, colors, Icon, Pill, SectionCard, TopBar } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";

const CHECKLIST_STEPS = [
  "Select Insured Crop & Survey/Gat Number",
  "Upload Crop Damage Photos",
  "Verify Policy & Eligibility",
  "Auto-fill & Submit Claim Form",
];

export default function InsuranceClaimScreen() {
  const router = useRouter();

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Icon name="arrow-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <TopBar
          title="Crop Insurance Claim"
          subtitle="PMFBY & Weather-Based Crop Insurance"
          right={<Pill tone="yellow" icon="schedule">Coming Soon</Pill>}
        />

        <SectionCard>
          <View style={styles.badgeRow}>
            <View style={styles.iconCircle}>
              <Icon name="verified-user" size={26} color={colors.leaf} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Direct Claim Filing</Text>
              <Text style={styles.cardBody}>
                Farmers will soon be able to initiate and track PMFBY / crop insurance claims,
                upload crop damage photos, and auto-fill claim details directly from the app.
              </Text>
            </View>
          </View>
        </SectionCard>

        <SectionCard>
          <Text style={styles.sectionLabel}>Claim Workflow Preview</Text>
          <View style={styles.checklist}>
            {CHECKLIST_STEPS.map((step, idx) => (
              <View key={step} style={styles.checkItem}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>{idx + 1}</Text>
                </View>
                <Text style={styles.checkText}>{step}</Text>
                <Icon name="lock-outline" size={18} color={colors.muted} />
              </View>
            ))}
          </View>
        </SectionCard>

        <View style={styles.actions}>
          <Pressable disabled style={styles.disabledBtn}>
            <Icon name="verified-user" size={18} color={colors.muted} />
            <Text style={styles.disabledBtnText}>Start Claim (Coming Soon)</Text>
          </Pressable>

          <ActionButton
            title="Back to Home"
            icon="home"
            secondary
            onPress={() => router.replace("/(tabs)" as any)}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  backRow: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  backText: { fontSize: 14, fontWeight: "700", color: colors.ink },
  badgeRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#E8F5EE",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: colors.ink, marginBottom: 4 },
  cardBody: { fontSize: 13.5, lineHeight: 20, color: colors.muted },
  sectionLabel: { fontSize: 12, fontWeight: "800", color: colors.leaf, textTransform: "uppercase", marginBottom: 10 },
  checklist: { gap: 10 },
  checkItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F8F6F0",
    borderWidth: 1,
    borderColor: colors.line,
    opacity: 0.75,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBadgeText: { fontSize: 12, fontWeight: "800", color: colors.ink },
  checkText: { flex: 1, fontSize: 13.5, fontWeight: "600", color: colors.ink },
  actions: { gap: 10, marginTop: 4 },
  disabledBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: "#ECEAE2",
    borderWidth: 1,
    borderColor: colors.line,
  },
  disabledBtnText: { fontSize: 14, fontWeight: "800", color: colors.muted },
});
