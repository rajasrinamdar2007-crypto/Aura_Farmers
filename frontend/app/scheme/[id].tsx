import { useMemo } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import {
  ActionButton,
  AnimatedEntrance,
  colors,
  EligibilityBadge,
  Icon,
  Pill,
  ProgressBar,
  SectionCard,
} from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import {
  localizeSchemeName,
  localizeSchemeTag,
  localizeUiText,
} from "@/constants/localization";

export default function SchemeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language, rankedSchemes, toggleDbDocument } = useApp();
  const ui = (text: string) => localizeUiText(text, language);
  const router = useRouter();

  const item = useMemo(
    () =>
      rankedSchemes.find(
        (s) => s.slug === id || s.schemeCode.toLowerCase() === String(id).toLowerCase() || String(s.schemeId) === id,
      ) ?? rankedSchemes[0],
    [id, rankedSchemes],
  );

  if (!item) return null;

  const schemeName =
    language === "हिंदी"
      ? item.schemeNameHi || item.schemeNameEn
      : language === "मराठी"
        ? item.schemeNameMr || item.schemeNameEn
        : item.schemeNameEn;
  const displayName = localizeSchemeName(schemeName, language);

  const explanation =
    language === "हिंदी"
      ? item.explanationHi
      : language === "मराठी"
        ? item.explanationMr
        : item.explanationEn;

  const totalDocs = item.documentChecklist.length;
  const readyDocs = item.documentChecklist.filter((d) => d.status === "AVAILABLE").length;

  const callHelpLine = () => {
    void Linking.openURL(`tel:${item.helpLine}`).catch(() => undefined);
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance>
          <View style={styles.header}>
            <Pressable onPress={() => router.back()} style={styles.backButton}>
              <Icon name="arrow-back" size={21} color={colors.ink} />
            </Pressable>
            <Text style={styles.headerTitle}>{ui("Scheme details")} · {ui("Rank")} #{item.rankPosition}</Text>
            <View style={styles.scoreBadge}>
              <Text style={styles.scoreBadgeText}>{Math.round(item.rankScore)}/100</Text>
            </View>
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={60}>
          <View style={[styles.hero, { backgroundColor: `${item.accent}18`, borderColor: `${item.accent}44` }]}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <View style={[styles.heroIcon, { backgroundColor: item.accent }]}>
                <Icon
                  name={
                    item.categories.includes("insurance")
                      ? "shield"
                      : item.categories.includes("irrigation")
                        ? "water-drop"
                        : item.categories.includes("equipment")
                          ? "agriculture"
                          : "payments"
                  }
                  size={26}
                  color={colors.paper}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                <Pill tone={item.jurisdiction === "state" ? "terracotta" : "green"}>
                  {item.jurisdiction === "state" ? t("maharashtra") : t("central")}
                </Pill>
                <EligibilityBadge status={item.eligibilityStatus} />
              </View>
            </View>
            <Text style={styles.heroTitle}>{displayName}</Text>
            <Text style={[styles.heroTag, { color: item.accent }]}>
              {localizeSchemeTag(item.tag, language)} · {item.schemeCode}
            </Text>
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={110}>
          <SectionCard>
            <Text style={styles.sectionLabel}>{ui("Real-Time Eligibility Assessment")}</Text>
            <Text style={styles.sectionBody}>{explanation}</Text>
            <View style={styles.breakdownGrid}>
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>{ui("Eligibility Tier")}</Text>
                <Text style={styles.breakdownVal}>{item.scoreBreakdown.eligibilityTierPts}/50</Text>
              </View>
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>{ui("Rules & Conf.")}</Text>
                <Text style={styles.breakdownVal}>{item.scoreBreakdown.confidenceAndRulesPts}/15</Text>
              </View>
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>{ui("Doc Readiness")}</Text>
                <Text style={styles.breakdownVal}>{item.scoreBreakdown.documentReadinessPts}/15</Text>
              </View>
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>{ui("Benefit + Farm Fit")}</Text>
                <Text style={styles.breakdownVal}>
                  {(item.scoreBreakdown.financialBenefitPts + item.scoreBreakdown.farmContextAffinityPts).toFixed(1)}/20
                </Text>
              </View>
            </View>
          </SectionCard>
        </AnimatedEntrance>

        <AnimatedEntrance delay={140}>
          <SectionCard>
            <Text style={styles.sectionLabel}>{t("benefit")}</Text>
            <Text style={styles.sectionBody}>{item.benefitDescriptionEn}</Text>
            <View style={styles.divider} />
            <Text style={styles.sectionLabel}>{t("eligibility")} {ui("Rule Trace")}</Text>
            <View style={{ gap: 8, marginTop: 10 }}>
              {item.passedRules.map((r) => (
                <View key={r.ruleCode} style={styles.ruleRow}>
                  <Icon name="check-circle" size={17} color={colors.leaf} />
                  <Text style={styles.ruleText}>
                    <Text style={{ fontWeight: "900" }}>{r.ruleName}: </Text>
                    {r.messageEn}
                  </Text>
                </View>
              ))}
              {item.failedRules.map((r) => (
                <View key={r.ruleCode} style={styles.ruleRow}>
                  <Icon name="cancel" size={17} color={colors.terracotta} />
                  <Text style={[styles.ruleText, { color: colors.terracotta }]}>
                    <Text style={{ fontWeight: "900" }}>{r.ruleName}: </Text>
                    {r.messageEn}
                  </Text>
                </View>
              ))}
              {item.missingInfo.map((r) => (
                <View key={r.ruleCode} style={styles.ruleRow}>
                  <Icon name="help" size={17} color="#2B638E" />
                  <Text style={[styles.ruleText, { color: "#2B638E" }]}>
                    <Text style={{ fontWeight: "900" }}>{r.ruleName}: </Text>
                    {r.messageEn}
                  </Text>
                </View>
              ))}
              {item.unknownRules.map((r) => (
                <View key={r.ruleCode} style={styles.ruleRow}>
                  <Icon name="verified-user" size={17} color="#6850A1" />
                  <Text style={[styles.ruleText, { color: "#6850A1" }]}>
                    <Text style={{ fontWeight: "900" }}>{r.ruleName}: </Text>
                    {r.messageEn}
                  </Text>
                </View>
              ))}
            </View>
          </SectionCard>
        </AnimatedEntrance>

        <AnimatedEntrance delay={180}>
          <SectionCard>
            <View style={styles.checklistHeader}>
              <View>
                <Text style={styles.sectionLabel}>{t("required")} ({ui("Tap to toggle in Vault")})</Text>
                <Text style={styles.checklistSub}>
                  {readyDocs} / {totalDocs} {ui("ready in database · updates ranking live")}
                </Text>
              </View>
              <Text style={styles.checklistPercent}>{item.documentReadinessPct}%</Text>
            </View>
            <View style={styles.checkProgress}>
              <ProgressBar value={item.documentReadinessPct} color={item.accent} />
            </View>
            <View style={styles.docList}>
              {item.documentChecklist.map((doc) => {
                const done = doc.status === "AVAILABLE";
                return (
                  <Pressable
                    key={doc.documentTypeCode}
                    onPress={() =>
                      void toggleDbDocument(doc.documentTypeCode, done ? "MISSING" : "AVAILABLE")
                    }
                    style={styles.docRow}
                  >
                    <Icon
                      name={done ? "check-circle" : "radio-button-unchecked"}
                      size={20}
                      color={done ? colors.leaf : colors.muted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.docText, done && styles.docTextDone]}>
                        {language === "हिंदी"
                          ? doc.nameHi
                          : language === "मराठी"
                            ? doc.nameMr
                            : doc.nameEn}
                      </Text>
                      {!done ? (
                        <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>
                          {language === "हिंदी"
                            ? doc.howToObtainHi
                            : language === "मराठी"
                              ? doc.howToObtainMr
                              : doc.howToObtainEn}
                        </Text>
                      ) : null}
                    </View>
                    <Pill tone={done ? "green" : "yellow"}>{ui(doc.status)}</Pill>
                  </Pressable>
                );
              })}
            </View>
          </SectionCard>
        </AnimatedEntrance>

        <AnimatedEntrance delay={240}>
          <View style={styles.offlineCard}>
            <Icon name="storefront" size={23} color={colors.terracotta} />
            <View style={styles.offlineCopy}>
              <Text style={styles.offlineTitle}>{ui("How to apply")}</Text>
              <Text style={styles.offlineBody}>{item.howToApply || item.eligibilitySummary}</Text>
            </View>
          </View>
          <View style={styles.actionStack}>
            <ActionButton
              title={t("openPortal")}
              icon="open-in-new"
              onPress={() => router.push({ pathname: "/portal/[id]" as any, params: { id: item.slug } })}
            />
            <ActionButton
              title={t("guideForm")}
              icon="auto-awesome"
              secondary
              onPress={() => router.push({ pathname: "/autofill" as any, params: { scheme: item.slug } })}
            />
          </View>
          <View style={styles.helpCard}>
            <View style={styles.helpCopy}>
              <Text style={styles.helpTitle}>{ui("Need help with this scheme?")}</Text>
              <Text style={styles.helpNote}>{item.helpLineNote}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${ui("Call")} ${item.helpLine}`}
              onPress={callHelpLine}
              style={styles.helpButton}
            >
              <Icon name="phone" size={18} color={colors.paper} />
              <Text style={styles.helpButtonText}>{item.helpLine}</Text>
            </Pressable>
          </View>
        </AnimatedEntrance>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 38, gap: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  backButton: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  scoreBadge: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: colors.mist, borderWidth: 1, borderColor: colors.mint },
  scoreBadgeText: { color: colors.leaf, fontSize: 12, fontWeight: "900" },
  headerTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  hero: { borderRadius: 25, borderWidth: 1, padding: 20, minHeight: 170 },
  heroIcon: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  heroTitle: { color: colors.ink, fontSize: 23, lineHeight: 28, fontWeight: "900", marginTop: 14, letterSpacing: -0.5 },
  heroTag: { fontSize: 12, fontWeight: "900", marginTop: 8 },
  sectionLabel: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  sectionBody: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 8 },
  breakdownGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  breakdownItem: { flexGrow: 1, minWidth: "45%", backgroundColor: colors.mist, borderRadius: 12, padding: 10 },
  breakdownLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  breakdownVal: { color: colors.leaf, fontSize: 14, fontWeight: "900", marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 17 },
  ruleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  ruleText: { flex: 1, color: colors.ink, fontSize: 12, lineHeight: 17 },
  checklistHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  checklistSub: { color: colors.muted, fontSize: 10, marginTop: 4, fontWeight: "700" },
  checklistPercent: { color: colors.leaf, fontSize: 18, fontWeight: "900" },
  checkProgress: { marginTop: 14 },
  docList: { gap: 13, marginTop: 17 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  docText: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  docTextDone: { color: colors.leaf },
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
});
