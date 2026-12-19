import { StyleSheet, Text, View } from "react-native";

import { colors, Icon } from "@/components/farmer-ui";
import { useApp } from "@/lib/app-context";
import type { AdvisorAnswer } from "@/lib/useVoiceQuery";
import type { VoiceAnalysisResult, VoiceCategory } from "@shared/voice";

const CATEGORY_LABELS: Record<VoiceCategory, string> = {
  FARMER_SCHEME: "Farmer scheme",
  CROP_ADVISORY: "Crop advisory",
  OTHER: "Other",
};

export function VoiceResultCard({ result, advisor }: { result: VoiceAnalysisResult; advisor?: AdvisorAnswer | null }) {
  const { t } = useApp();

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name="graphic-eq" size={18} color={colors.leaf} />
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{CATEGORY_LABELS[result.category]}</Text>
          <Text style={styles.subtitle}>
            {t("confidence")}: {Math.round(result.classificationConfidence * 100)}%
            {result.mock ? " · demo" : ""}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>{t("originalSpeech")}</Text>
        <Text style={styles.value}>{result.originalTranscription}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.label}>{t("englishText")}</Text>
        <Text style={styles.value}>{result.englishTranslation}</Text>
      </View>

      {result.clarification.required && result.clarification.question ? (
        <View style={styles.clarification}>
          <Icon name="help-outline" size={16} color="#805E20" />
          <Text style={styles.clarificationText}>
            {t("clarify")}: {result.clarification.question}
          </Text>
        </View>
      ) : null}

      <Text style={styles.label}>{t("extractedDetails")}</Text>
      <View style={styles.jsonBox}>
        <Text style={styles.jsonText} selectable>
          {JSON.stringify(result.metadata, null, 2)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    padding: 14,
    gap: 11,
  },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.mist,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: { flex: 1 },
  title: { color: colors.ink, fontSize: 15, fontWeight: "900" },
  subtitle: { color: colors.muted, fontSize: 11, marginTop: 2 },
  row: { gap: 3 },
  label: { color: colors.terracotta, fontSize: 10, fontWeight: "900", letterSpacing: 0.8, textTransform: "uppercase" },
  value: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  clarification: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    backgroundColor: colors.paleYellow,
    borderRadius: 12,
    padding: 10,
  },
  clarificationText: { flex: 1, color: "#75520F", fontSize: 12, lineHeight: 17 },
  jsonBox: {
    backgroundColor: colors.ink,
    borderRadius: 12,
    padding: 12,
    maxHeight: 260,
  },
  jsonText: { color: "#D8EEE0", fontSize: 10, lineHeight: 14, fontFamily: "monospace" },
});
