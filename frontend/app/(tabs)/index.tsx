import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { rankedToSchemeCard, schemes, tutorialSteps } from "@/constants/app-data";
import { ActionButton, AnimatedEntrance, BrandMark, colors, CropMotif, Icon, IconButton, LanguageButton, Pill, ProgressBar, SchemeCard, SectionCard, SectionTitle, TopBar } from "@/components/farmer-ui";
import { VoiceResultCard } from "@/components/voice-result-card";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";
import { describeWeatherCode } from "@/lib/weather";
import { useVoiceQuery } from "@/lib/useVoiceQuery";
import { fetchLiveWeather } from "@/lib/weather";

export default function HomeScreen() {
  const { t, tutorialVisible, dismissTutorial, language, farmerProfile, profileLoaded, rankedSchemes, evaluationSummary } = useApp();
  const router = useRouter();
  const [tutorialStep, setTutorialStep] = useState(0);
  const [pulse] = useState(() => new Animated.Value(1));
  const [weatherResult, setWeatherResult] = useState<{
    locationKey: string;
    weather: { tempC: number; label: string } | null;
  } | null>(null);
  const langCode: "en" | "mr" | "hi" = language === "English" ? "en" : (String(language).includes("हिं") ? "hi" : "mr");
  const voice = useVoiceQuery({ language: langCode });
  const matchedSchemes = rankedSchemes.length > 0 ? rankedSchemes.slice(0, 3).map(rankedToSchemeCard) : schemes.slice(0, 3);
  const locationKey = JSON.stringify([farmerProfile.district, farmerProfile.state, language]);

  useEffect(() => {
    if (!profileLoaded) return;
    let active = true;
    fetchLiveWeather(
      { district: farmerProfile.district, state: farmerProfile.state },
      language,
    )
      .then((live) => {
        if (active) {
          setWeatherResult({
            locationKey,
            weather: { tempC: live.tempC, label: live.label },
          });
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load weather for the farmer's location.", error);
        setWeatherResult({ locationKey, weather: null });
      });
    return () => { active = false; };
  }, [farmerProfile.district, farmerProfile.state, language, locationKey, profileLoaded]);

  const weather = weatherResult?.locationKey === locationKey ? weatherResult.weather : null;

  const pulseOnce = () => {
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.06, duration: 180, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, useNativeDriver: true }),
    ]).start();
  };

  const handleMicPress = () => {
    pulseOnce();
    if (voice.status === "recording") {
      void voice.stopRecording();
      return;
    }
    void voice.startRecording();
  };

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

        <AnimatedEntrance delay={70}>
          <View style={styles.heroCard}>
            <CropMotif color="#B7DEC6" dense />
            <View style={styles.heroCopy}>
              <View style={styles.brandLine}><BrandMark small /><Text style={styles.brandWordmark}>FarmSahayak</Text></View>
              <Text style={styles.heroKicker}>{t("advisory")}</Text>
              <Text style={styles.heroTitle}>{t("advisoryTitle")}</Text>
              <Text style={styles.heroBody}>{t("advisoryBody")}</Text>
              <View style={styles.heroMeta}><Pill tone="yellow" icon="verified">{t("verified")}</Pill><Text style={styles.heroSource}>IMD · Soil & Water note</Text></View>
            </View>
            <Animated.View style={[styles.sunBadge, { transform: [{ scale: pulse }] }]}>
              <Icon name="wb-sunny" size={27} color={colors.paper} />
              <Text style={styles.sunTemp}>{weather ? `${weather.tempC}°` : "--°"}</Text>
              <Text style={styles.sunLabel}>{weather?.label ?? "live"}</Text>
            </Animated.View>
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={130}>
          <View style={styles.questionCard}>
            <View style={styles.questionIcon}><Icon name="graphic-eq" size={20} color={colors.leaf} /></View>
            <View style={styles.questionCopy}><Text style={styles.questionTitle}>{t("ask")}</Text><Text style={styles.questionHint}>{t("askHint")}</Text></View>
            <Pressable
              onPress={handleMicPress}
              disabled={voice.status === "processing"}
              style={({ pressed }) => [styles.micButton, voice.status === "recording" && styles.micRecording, pressed && styles.micPressed]}
            >
              <Icon name={voice.status === "recording" ? "stop" : "mic-none"} size={20} color={colors.paper} />
            </Pressable>
          </View>
        </AnimatedEntrance>

        {voice.status === "recording" || voice.status === "processing" ? (
          <AnimatedEntrance>
            <View style={styles.voiceStatus}>
              {voice.status === "processing" ? (
                <ActivityIndicator size="small" color={colors.leaf} />
              ) : (
                <View style={styles.recordingDot} />
              )}
              <Text style={styles.voiceStatusText}>
                {voice.status === "processing"
                  ? t("processing")
                  : `${t("recording")} · 0:${String(voice.recordingSeconds).padStart(2, "0")}`}
              </Text>
            </View>
          </AnimatedEntrance>
        ) : null}

        {voice.error ? (
          <AnimatedEntrance>
            <View style={styles.voiceError}>
              <Icon name="error-outline" size={17} color={colors.terracotta} />
              <Text style={styles.voiceErrorText}>{voice.error}</Text>
            </View>
          </AnimatedEntrance>
        ) : null}

        {voice.result ? (
          <AnimatedEntrance>
            <VoiceResultCard result={voice.result} advisor={voice.advisor} />
          </AnimatedEntrance>
        ) : null}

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

