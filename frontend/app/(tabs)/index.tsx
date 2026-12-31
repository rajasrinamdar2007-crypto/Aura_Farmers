import { useRouter } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { rankedToSchemeCard, schemes, tutorialSteps } from "@/constants/app-data";
import { ActionButton, AnimatedEntrance, BrandMark, colors, Icon, IconButton, LanguageButton, ProgressBar, SchemeCard, SectionCard, SectionTitle, TopBar } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";
import { describeWeatherCode } from "@/lib/weather";

export default function HomeScreen() {
  const { t, tutorialVisible, dismissTutorial, language, activeFarmerId, rankedSchemes, evaluationSummary } = useApp();
  const router = useRouter();
  const [tutorialStep, setTutorialStep] = useState(0);
  const langCode: "en" | "mr" | "hi" = language === "English" ? "en" : (String(language).includes("हिं") ? "hi" : "mr");
  const matchedSchemes = rankedSchemes.length > 0 ? rankedSchemes.slice(0, 3).map(rankedToSchemeCard) : schemes.slice(0, 3);

  // Live weather is resolved from the farmer's district stored in Supabase
  // (weather.location -> open-meteo), so it follows the active farmer record.
  const weatherQuery = trpc.weather.current.useQuery(
    { farmerId: typeof activeFarmerId === "number" && activeFarmerId > 0 ? activeFarmerId : undefined },
    { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: true, retry: 1 },
  );

  const weather = weatherQuery.data
    ? {
        tempC: Math.round(weatherQuery.data.tempC),
        label: describeWeatherCode(weatherQuery.data.weatherCode, language),
      }
    : null;

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance>
          <TopBar
            title={t("greeting")}
            subtitle={t("location")}
            right={<View style={styles.headerActions}><LanguageButton /><IconButton name="notifications-none" label="Notifications" /></View>}
          />
        </AnimatedEntrance>

        {/* Two attractive advisory entry points: crop (speech-to-text + history) and weather. */}
        <AnimatedEntrance delay={70}>
          <View style={styles.advisoryContainer}>
            <Pressable
              onPress={() => router.push("/crop-advisory" as any)}
              style={({ pressed }) => [styles.advisoryCard, pressed && styles.advisoryCardPressed]}
            >
              <View style={styles.advisoryCardBg}>
                <View style={styles.advisoryCardIcon}>
                  <Icon name="graphic-eq" size={28} color={colors.leaf} />
                </View>
                <View style={styles.advisoryCardContent}>
                  <Text style={styles.advisoryCardTitle}>{t("cropAdvisory")}</Text>
                  <Text style={styles.advisoryCardSub}>{t("askByVoice")}</Text>
                </View>
              </View>
            </Pressable>
            <Pressable
              onPress={() => router.push("/weather-advisory" as any)}
              style={({ pressed }) => [styles.advisoryCard, pressed && styles.advisoryCardPressed]}
            >
              <View style={styles.advisoryCardBg}>
                <View style={styles.advisoryCardIcon}>
                  <Icon name="wb-sunny" size={28} color="#D88D3B" />
                </View>
                <View style={styles.advisoryCardContent}>
                  <Text style={styles.advisoryCardTitle}>{t("weatherAdvisory")}</Text>
                  <Text style={styles.advisoryCardSub}>
                    {weather ? `${weather.tempC}° · ${weather.label}` : t("currentWeather")}
                  </Text>
                </View>
              </View>
            </Pressable>
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={190}>
          <SectionCard style={styles.eligibilityCard}>
            <View style={styles.eligibilityTop}><View><Text style={styles.eyebrow}>{t("eligible")}</Text><Text style={styles.eligibilityTitle}>{t("eligibleSub")}</Text></View><View style={styles.matchCircle}><Text style={styles.matchNumber}>{String(evaluationSummary.likelyEligibleCount).padStart(2, "0")}</Text><Text style={styles.matchLabel}>matched</Text></View></View>
            <View style={styles.eligibilityProgress}><ProgressBar value={evaluationSummary.avgReadinessPct} color={colors.leaf} /><Text style={styles.progressText}>{evaluationSummary.avgReadinessPct}%</Text></View>
            <Pressable onPress={() => router.push("/schemes" as any)} style={styles.linkRow}><Text style={styles.linkText}>{t("seeSchemes")}</Text><Icon name="arrow-forward" size={18} color={colors.leaf} /></Pressable>
          </SectionCard>
        </AnimatedEntrance>

        <AnimatedEntrance delay={240}>
          <SectionTitle eyebrow={t("shortcuts")} title={t("nextStep")} />
          <View style={styles.nextStepCard}><View style={styles.stepNumber}><Text style={styles.stepNumberText}>01</Text></View><View style={styles.nextStepText}><Text style={styles.nextStepTitle}>{t("prepare")}</Text><Text style={styles.nextStepBody}>{t("nextStepBody")}</Text></View><Icon name="chevron-right" size={21} color={colors.muted} /></View>
          <View style={styles.actionRow}><ActionButton title={t("startAutofill")} icon="auto-awesome" onPress={() => router.push("/autofill" as any)} compact /><ActionButton title={t("scanForm")} icon="document-scanner" onPress={() => router.push("/autofill" as any)} secondary compact /></View>
          <View style={{ marginTop: 10 }}>
            <ActionButton
              title={langCode === "mr" ? "विमा दावा करा" : langCode === "hi" ? "बीमा दावा करें" : "Claim Insurance"}
              icon="verified-user"
              onPress={() => router.push("/insurance-claim" as any)}
            />
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={300}>
          <SectionTitle title={t("recommended")} action={t("seeSchemes")} onAction={() => router.push("/schemes" as any)} />
          <View style={styles.schemesStack}>{matchedSchemes.map((scheme) => <SchemeCard key={scheme.id} scheme={scheme} onPress={() => router.push(`/scheme/${scheme.id}` as any)} compact />)}</View>
        </AnimatedEntrance>
      </ScrollView>

      <Modal visible={tutorialVisible} transparent animationType="fade" onRequestClose={dismissTutorial}>
        <View style={styles.tutorialBackdrop}>
          <View style={styles.tutorialCard}>
            <View style={styles.tutorialTop}><BrandMark /><Pressable onPress={dismissTutorial}><Text style={styles.skipText}>{t("tutorialSkip")}</Text></Pressable></View>
            <View style={[styles.tutorialIcon, { backgroundColor: `${tutorialSteps[tutorialStep].color}22` }]}><Icon name={tutorialSteps[tutorialStep].icon} size={34} color={tutorialSteps[tutorialStep].color} /></View>
            <Text style={styles.tutorialEyebrow}>{tutorialSteps[tutorialStep].eyebrow}</Text>
            <Text style={styles.tutorialTitle}>{tutorialSteps[tutorialStep].title}</Text>
            <Text style={styles.tutorialBody}>{tutorialSteps[tutorialStep].body}</Text>
            <View style={styles.tutorialDots}>{tutorialSteps.map((_, index) => <View key={index} style={[styles.tutorialDot, index === tutorialStep && styles.tutorialDotActive]} />)}</View>
            <Pressable onPress={() => tutorialStep === tutorialSteps.length - 1 ? dismissTutorial() : setTutorialStep((value) => value + 1)} style={styles.tutorialButton}><Text style={styles.tutorialButtonText}>{tutorialStep === tutorialSteps.length - 1 ? t("tutorialDone") : t("tutorialNext")}</Text><Icon name="arrow-forward" size={19} color={colors.paper} /></Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 18 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroCard: { minHeight: 240, backgroundColor: colors.leaf, borderRadius: 28, padding: 20, overflow: "hidden", position: "relative" },
  heroCopy: { maxWidth: "78%" },
  brandLine: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 12 },
  brandWordmark: { color: colors.mint, fontSize: 11, fontWeight: "800", letterSpacing: 0.3 },
  heroKicker: { color: colors.turmeric, fontSize: 11, fontWeight: "900", letterSpacing: 1.1, textTransform: "uppercase" },
  heroTitle: { color: colors.paper, fontSize: 28, lineHeight: 30, fontWeight: "900", letterSpacing: -0.7, marginTop: 8 },
  heroBody: { color: "#D8EEE0", fontSize: 13, lineHeight: 19, marginTop: 10 },
  heroMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 16 },
  heroSource: { color: "#B7D4C2", fontSize: 10, fontWeight: "700" },
  sunBadge: { position: "absolute", right: 18, top: 20, width: 70, height: 80, borderRadius: 24, backgroundColor: "#D88D3B", alignItems: "center", justifyContent: "center", transform: [{ rotate: "4deg" }] },
  sunTemp: { color: colors.paper, fontSize: 16, fontWeight: "900", marginTop: 2 },
  sunLabel: { color: "#FFE9B3", fontSize: 10, fontWeight: "700", textTransform: "capitalize" },

  advisoryContainer: { flexDirection: "row", justifyContent: "space-around", marginTop: 24, paddingHorizontal: 12 },

  advisoryCard: { width: "48%", borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: colors.line },

  advisoryCardBg: { padding: 20, alignItems: "center", justifyContent: "center" },

  advisoryCardIcon: { marginBottom: 12 },
  advisoryCardContent: { alignItems: "center" },

  advisoryCardTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", marginBottom: 4 },

  advisoryCardSub: { color: colors.muted, fontSize: 12 },

  advisoryCardPressed: { borderColor: colors.leaf, transform: [{ scale: 0.96 }] },
  questionCard: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 12, shadowColor: colors.deepLeaf, shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  questionIcon: { width: 40, height: 40, backgroundColor: colors.mist, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  questionCopy: { flex: 1 },
  questionTitle: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  questionHint: { color: colors.muted, fontSize: 11, lineHeight: 15, marginTop: 3 },
  micButton: { width: 43, height: 43, borderRadius: 15, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center" },
  micRecording: { backgroundColor: colors.terracotta },
  micPressed: { opacity: 0.72, transform: [{ scale: 0.95 }] },
  voiceStatus: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.mist, borderRadius: 12 },
  recordingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.terracotta },
  voiceStatusText: { color: colors.leaf, fontSize: 11, fontWeight: "800" },
  voiceError: { flexDirection: "row", alignItems: "flex-start", gap: 7, backgroundColor: "#FCECE7", borderRadius: 12, padding: 10 },
  voiceErrorText: { flex: 1, color: "#9A3C25", fontSize: 11, lineHeight: 16, fontWeight: "700" },
  eligibilityCard: { padding: 18 },
  eligibilityTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  eyebrow: { color: colors.terracotta, fontSize: 10, fontWeight: "900", letterSpacing: 1.1, textTransform: "uppercase" },
  eligibilityTitle: { color: colors.ink, fontSize: 17, fontWeight: "800", marginTop: 5 },
  matchCircle: { width: 57, height: 57, borderRadius: 20, backgroundColor: colors.paleYellow, alignItems: "center", justifyContent: "center", transform: [{ rotate: "-5deg" }] },
  matchNumber: { color: "#805E20", fontSize: 20, fontWeight: "900", lineHeight: 22 },
  matchLabel: { color: "#9B7B3C", fontSize: 9, fontWeight: "800" },
  eligibilityProgress: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 17 },
  progressText: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  linkRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 15, paddingTop: 13, borderTopWidth: 1, borderTopColor: colors.line },
  linkText: { color: colors.leaf, fontSize: 13, fontWeight: "900" },
  nextStepCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.paleYellow, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: "#F5DFAB" },
  stepNumber: { width: 38, height: 38, borderRadius: 14, backgroundColor: colors.turmeric, alignItems: "center", justifyContent: "center" },
  stepNumberText: { color: "#75520F", fontSize: 12, fontWeight: "900" },
  nextStepText: { flex: 1 },
  nextStepTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  nextStepBody: { color: "#816E45", fontSize: 11, lineHeight: 16, marginTop: 3 },
  actionRow: { flexDirection: "row", gap: 9, marginTop: 10 },
  schemesStack: { gap: 10 },
  tutorialBackdrop: { flex: 1, backgroundColor: "rgba(16, 49, 35, 0.56)", justifyContent: "flex-end" },
  tutorialCard: { backgroundColor: colors.paper, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 24, paddingBottom: 32, minHeight: 535 },
  tutorialTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  skipText: { color: colors.muted, fontSize: 12, fontWeight: "800" },
  tutorialIcon: { width: 76, height: 76, borderRadius: 28, alignItems: "center", justifyContent: "center", marginTop: 28, marginBottom: 24 },
  tutorialEyebrow: { color: colors.terracotta, fontSize: 11, fontWeight: "900", letterSpacing: 1.2 },
  tutorialTitle: { color: colors.ink, fontSize: 28, lineHeight: 32, fontWeight: "900", letterSpacing: -0.7, marginTop: 9 },
  tutorialBody: { color: colors.muted, fontSize: 15, lineHeight: 23, marginTop: 12, maxWidth: 330 },
  tutorialDots: { flexDirection: "row", gap: 6, marginTop: 34 },
  tutorialDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  tutorialDotActive: { width: 26, backgroundColor: colors.leaf },
  tutorialButton: { minHeight: 52, borderRadius: 18, backgroundColor: colors.leaf, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, marginTop: 25 },
  tutorialButtonText: { color: colors.paper, fontSize: 15, fontWeight: "900" },
});

