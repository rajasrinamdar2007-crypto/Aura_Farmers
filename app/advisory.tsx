import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";

import { ScreenContainer } from "@/components/screen-container";
import { colors, Icon, SectionCard, TopBar } from "@/components/farmer-ui";
import { useApp } from "@/lib/app-context";
import { describeWeatherCode } from "@/lib/weather";
import { localizeWeatherAdvisory } from "@/lib/weather-advisory-localization";
import { trpc } from "@/lib/trpc";

const cropOptions = [
  { id: "onion" },
  { id: "grape" },
  { id: "rice" },
  { id: "cotton" },
] as const;

type WeatherCrop = (typeof cropOptions)[number]["id"];
type CropStage = "sowing" | "vegetative" | "flowering" | "maturity";
type AdvisoryLanguage = "English" | "हिंदी" | "मराठी";

const cropLabels: Record<AdvisoryLanguage, Record<WeatherCrop, string>> = {
  English: { onion: "Onion", grape: "Grape", rice: "Rice", cotton: "Cotton" },
  "हिंदी": { onion: "प्याज़", grape: "अंगूर", rice: "धान", cotton: "कपास" },
  "मराठी": { onion: "कांदा", grape: "द्राक्ष", rice: "भात", cotton: "कापूस" },
};

const stageLabels: Record<AdvisoryLanguage, Record<CropStage, string>> = {
  English: {
    sowing: "Sowing / Nursery",
    vegetative: "Vegetative / Tillering",
    flowering: "Flowering / Panicle",
    maturity: "Grain Fill / Maturity / Harvest",
  },
  "हिंदी": {
    sowing: "बुवाई / नर्सरी",
    vegetative: "विकास / कल्ले निकलना",
    flowering: "फूल आना / बालियाँ",
    maturity: "दाना भरना / पकना / कटाई",
  },
  "मराठी": {
    sowing: "पेरणी / रोपवाटिका",
    vegetative: "वाढ / फुटवे येणे",
    flowering: "फुलोरा / ओंबी",
    maturity: "दाणे भरणे / पक्वता / कापणी",
  },
};

const labels = {
  English: {
    back: "Back",
    title: "Weather & crop advice",
    current: "Current temperature",
    forecast: "Next 3 days",
    actions: "Field actions",
    crop: "Choose crop",
    stage: "Crop stage",
    chooseStage: "Choose a stage to enable crop-specific rules.",
    generalOnly:
      "Crop-stage rules are not configured for this crop. Showing general weather actions.",
    noActions: "No rule-based action was triggered by this forecast.",
    loading: "Loading forecast and advisory rules…",
    retry: "Retry",
    error: "Weather advice is temporarily unavailable. Check your connection and try again.",
    low: "Low",
    high: "High",
    source: "Source",
    disclaimer: "Forecast-based guidance only; this is not an official IMD warning. Confirm crop-specific actions with local agricultural guidance.",
    refreshing: "Updating…",
    priorityHigh: "HIGH",
    priorityMedium: "MEDIUM",
    priorityLow: "LOW",
  },
  हिंदी: {
    back: "वापस",
    title: "मौसम और फसल सलाह",
    current: "अभी का तापमान",
    forecast: "अगले 3 दिन",
    actions: "खेत के लिए सुझाव",
    crop: "फसल चुनें",
    stage: "फसल की अवस्था",
    chooseStage: "फसल-विशिष्ट नियम देखने के लिए अवस्था चुनें।",
    generalOnly:
      "इस फसल के लिए अवस्था-विशिष्ट नियम उपलब्ध नहीं हैं। सामान्य मौसम सुझाव दिखाए जा रहे हैं।",
    noActions: "इस पूर्वानुमान से कोई नियम-आधारित सुझाव नहीं मिला।",
    loading: "पूर्वानुमान और सलाह के नियम लोड हो रहे हैं…",
    retry: "फिर कोशिश करें",
    error: "मौसम सलाह अभी उपलब्ध नहीं है। इंटरनेट जाँचें और फिर कोशिश करें।",
    low: "न्यूनतम",
    high: "अधिकतम",
    source: "स्रोत",
    disclaimer: "यह केवल पूर्वानुमान पर आधारित जानकारी है, आधिकारिक IMD चेतावनी नहीं। फसल से जुड़े कदमों के लिए स्थानीय कृषि सलाह लें।",
    refreshing: "अपडेट हो रहा है…",
    priorityHigh: "ज़्यादा",
    priorityMedium: "मध्यम",
    priorityLow: "कम",
  },
  मराठी: {
    back: "मागे",
    title: "हवामान आणि पीक सल्ला",
    current: "सध्याचे तापमान",
    forecast: "पुढील 3 दिवस",
    actions: "शेतासाठी कृती",
    crop: "पीक निवडा",
    stage: "पिकाची अवस्था",
    chooseStage: "पीक-विशिष्ट नियम पाहण्यासाठी अवस्था निवडा.",
    generalOnly:
      "या पिकासाठी अवस्था-विशिष्ट नियम नाहीत. सामान्य हवामान सूचना दाखवत आहोत.",
    noActions: "या अंदाजावरून कोणतीही नियम-आधारित सूचना मिळाली नाही.",
    loading: "हवामान अंदाज आणि सल्ल्याचे नियम लोड होत आहेत…",
    retry: "पुन्हा प्रयत्न करा",
    error: "हवामान सल्ला सध्या उपलब्ध नाही. इंटरनेट तपासून पुन्हा प्रयत्न करा.",
    low: "किमान",
    high: "कमाल",
    source: "स्रोत",
    disclaimer: "ही केवळ अंदाजावर आधारित माहिती आहे; अधिकृत IMD सूचना नाही. पिकासंबंधी कृतीसाठी स्थानिक कृषी सल्ला घ्या.",
    refreshing: "अपडेट होत आहे…",
    priorityHigh: "जास्त",
    priorityMedium: "मध्यम",
    priorityLow: "कमी",
  },
} as const;

function getDefaultCrop(crops: string[]): WeatherCrop {
  const normalized = crops[0]?.trim().toLowerCase();
  return cropOptions.find((option) => option.id === normalized)?.id ?? "onion";
}

function formatForecastDate(date: string, language: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(language, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export default function AdvisoryScreen() {
  const router = useRouter();
  const { farmerProfile, language } = useApp();
  const [crop, setCrop] = useState<WeatherCrop>(() =>
    getDefaultCrop(farmerProfile.crops),
  );
  const [stage, setStage] = useState<CropStage | undefined>();
  const text = labels[language];
  const query = trpc.weather.advisory.useQuery(
    {
      crop,
      stage,
      district: farmerProfile.district,
      state: farmerProfile.state,
    },
    { staleTime: 0, refetchOnMount: "always" },
  );
  useEffect(() => {
    if (query.error) {
      console.error("Could not load the crop weather advisory.", query.error);
    }
  }, [query.error]);
  const refetchAdvisory = query.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetchAdvisory();
    }, [refetchAdvisory]),
  );
  const data = query.data;
  const locale =
    language === "हिंदी" ? "hi-IN" : language === "मराठी" ? "mr-IN" : "en-IN";

  const selectCrop = (nextCrop: WeatherCrop) => {
    setCrop(nextCrop);
    setStage(undefined);
  };

  return (
    <ScreenContainer
      safeAreaClassName="bg-[#FFFDF7]"
      containerClassName="bg-[#FFFDF7]"
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <TopBar
          title={text.title}
          subtitle={`${farmerProfile.district}, ${farmerProfile.state}`}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={text.back}
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Icon name="arrow-back" size={21} color={colors.ink} />
            </Pressable>
          }
        />

        <SectionCard style={styles.selectorCard}>
          <Text style={styles.sectionTitle}>{text.crop}</Text>
          <View style={styles.chipRow}>
            {cropOptions.map((option) => (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityState={{ selected: crop === option.id }}
                onPress={() => selectCrop(option.id)}
                style={[styles.chip, crop === option.id && styles.chipSelected]}
              >
                <Text
                  style={[
                    styles.chipText,
                    crop === option.id && styles.chipTextSelected,
                  ]}
                >
                  {cropLabels[language][option.id]}
                </Text>
              </Pressable>
            ))}
          </View>
          {data?.cropStages.length ? (
            <View style={styles.stageSection}>
              <Text style={styles.sectionTitle}>{text.stage}</Text>
              <View style={styles.chipRow}>
                {data.cropStages.map((cropStage) => (
                  <Pressable
                    key={cropStage.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: stage === cropStage.id }}
                    onPress={() => setStage(cropStage.id)}
                    style={[
                      styles.chip,
                      stage === cropStage.id && styles.chipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        stage === cropStage.id && styles.chipTextSelected,
                      ]}
                    >
                      {stageLabels[language][cropStage.id]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {data && !data.cropSpecificRulesAvailable ? (
            <Text style={styles.note}>{text.generalOnly}</Text>
          ) : null}
          {data?.cropStages.length && !stage ? (
            <Text style={styles.note}>{text.chooseStage}</Text>
          ) : null}
        </SectionCard>

        {query.isLoading ? (
          <SectionCard style={styles.statusCard}>
            <ActivityIndicator color={colors.leaf} />
            <Text style={styles.statusText}>{text.loading}</Text>
          </SectionCard>
        ) : null}

        {query.isError ? (
          <SectionCard style={styles.errorCard}>
            <Text style={styles.errorText}>{text.error}</Text>
            <Pressable
              onPress={() => void query.refetch()}
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>{text.retry}</Text>
            </Pressable>
          </SectionCard>
        ) : null}

        {data ? (
          <>
            <SectionCard style={styles.currentCard}>
              <Text style={styles.sectionTitle}>{text.current}</Text>
              <Text style={styles.currentTemp}>
                {Math.round(data.current.temperatureC)}°C
              </Text>
              <Text style={styles.currentCondition}>
                {describeWeatherCode(data.current.weatherCode, language)}
              </Text>
            </SectionCard>

            <View>
              <Text style={styles.sectionTitle}>{text.forecast}</Text>
              <View style={styles.forecastList}>
                {data.forecast.map((day) => (
                  <SectionCard key={day.date} style={styles.forecastCard}>
                    <View style={styles.forecastHeader}>
                      <Text style={styles.forecastDate}>
                        {formatForecastDate(day.date, locale)}
                      </Text>
                      <Text style={styles.forecastCondition}>
                        {describeWeatherCode(day.weatherCode, language)}
                      </Text>
                    </View>
                    <View style={styles.metricRow}>
                      <Metric
                        label={text.low}
                        value={`${Math.round(day.minTempC)}°`}
                      />
                      <Metric
                        label={text.high}
                        value={`${Math.round(day.maxTempC)}°`}
                      />
                    </View>
                  </SectionCard>
                ))}
              </View>
            </View>

            <View>
              <Text style={styles.sectionTitle}>{text.actions}</Text>
              <View style={styles.advisoryList}>
                {data.advisories.length ? (
                  data.advisories.map((item) => {
                    const advisory = localizeWeatherAdvisory(item, language);
                    return (
                    <SectionCard key={advisory.id} style={styles.advisoryCard}>
                      <View style={styles.advisoryHeader}>
                        <Text style={styles.advisoryCategory}>
                          {advisory.category}
                        </Text>
                        <View
                          style={[
                            styles.priority,
                            advisory.priority === "high"
                              ? styles.highPriority
                              : styles.mediumPriority,
                          ]}
                        >
                          <Text style={styles.priorityText}>
                            {advisory.priority === "high"
                              ? text.priorityHigh
                              : advisory.priority === "medium"
                                ? text.priorityMedium
                                : text.priorityLow}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.advisoryAction}>
                        {advisory.action}
                      </Text>
                      <Text style={styles.advisoryMessage}>
                        {advisory.message}
                      </Text>
                      <Text style={styles.advisoryReason}>
                        {advisory.reason}
                      </Text>
                      <Text style={styles.advisoryDates}>
                        {advisory.forecastDates
                          .map((date) => formatForecastDate(date, locale))
                          .join(", ")}
                      </Text>
                    </SectionCard>
                    );
                  })
                ) : (
                  <SectionCard style={styles.noActionsCard}>
                    <Icon name="check-circle" size={22} color={colors.leaf} />
                    <Text style={styles.noActionsText}>{text.noActions}</Text>
                  </SectionCard>
                )}
              </View>
            </View>

            <Text style={styles.disclaimer}>
              {text.source}: {data.source}. {text.disclaimer}
            </Text>
            {query.isFetching ? (
              <Text style={styles.refreshing}>{text.refreshing}</Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 38,
    gap: 18,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  selectorCard: { padding: 16 },
  sectionTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  chipSelected: { backgroundColor: colors.mist, borderColor: colors.leaf },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  chipTextSelected: { color: colors.leaf },
  stageSection: { marginTop: 18 },
  note: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 12 },
  statusCard: { alignItems: "center", gap: 10, padding: 20 },
  statusText: { color: colors.muted, fontSize: 13, textAlign: "center" },
  errorCard: { borderWidth: 1, borderColor: "#E6B9AA", padding: 16 },
  errorText: { color: colors.terracotta, fontSize: 13, lineHeight: 19 },
  retryButton: { alignSelf: "flex-start", marginTop: 12, paddingVertical: 6 },
  retryText: { color: colors.leaf, fontSize: 13, fontWeight: "800" },
  currentCard: { padding: 18 },
  currentTemp: { color: colors.ink, fontSize: 38, fontWeight: "900" },
  currentCondition: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 2,
    textTransform: "capitalize",
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 15,
  },
  metric: { flex: 1 },
  metricValue: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  metricLabel: { color: colors.muted, fontSize: 10, marginTop: 3 },
  forecastList: { gap: 9 },
  forecastCard: { padding: 14 },
  forecastHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  forecastDate: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  forecastCondition: {
    color: colors.muted,
    fontSize: 12,
    textTransform: "capitalize",
  },
  advisoryList: { gap: 9 },
  advisoryCard: { padding: 15 },
  advisoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  advisoryCategory: {
    color: colors.terracotta,
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  priority: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  highPriority: { backgroundColor: "#FBEAE4" },
  mediumPriority: { backgroundColor: colors.paleYellow },
  priorityText: { color: colors.ink, fontSize: 9, fontWeight: "900" },
  advisoryAction: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 11,
  },
  advisoryMessage: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  advisoryReason: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  advisoryDates: {
    color: colors.leaf,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 8,
  },
  noActionsCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 15,
  },
  noActionsText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
  disclaimer: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    paddingHorizontal: 2,
  },
  refreshing: { color: colors.muted, fontSize: 11, textAlign: "center" },
});
