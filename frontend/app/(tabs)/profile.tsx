import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import {
  ActionButton,
  AnimatedEntrance,
  BrandMark,
  colors,
  Icon,
  LanguageButton,
  RealtimePill,
  SectionCard,
  SectionTitle,
  TopBar,
} from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { localizeUiText } from "@/constants/localization";
import { useApp } from "@/lib/app-context";

export default function ProfileScreen() {
  const {
    t,
    language,
    farmerProfile,
    dbDocStatuses,
    evaluationSummary,
    realtimeStatus,
    logoutRole,
  } = useApp();
  const ui = (text: string) => localizeUiText(text, language);
  const router = useRouter();
  const initials = farmerProfile.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  const readyDocsCount = Object.values(dbDocStatuses).filter(
    (d) => d.availabilityStatus === "AVAILABLE",
  ).length;

  const rows = [
    {
      icon: "agriculture" as const,
      label: t("crop"),
      value: farmerProfile.crops.map((crop) => ui(crop)).join(" + ") || ui("Not added"),
      color: colors.mist,
    },
    {
      icon: "straighten" as const,
      label: t("land"),
      value: `${farmerProfile.totalAreaHa ?? 1.5} ${ui("ha")} (${ui(farmerProfile.landBand)})`,
      color: colors.paleYellow,
    },
    {
      icon: "water-drop" as const,
      label: t("irrigationStatus"),
      value: ui(farmerProfile.irrigation || "Not added"),
      color: colors.paleBlue,
    },
    {
      icon: "badge" as const,
      label: ui("Category ┬╖ Income"),
      value: `${ui((farmerProfile.casteCategory ?? "general").toLowerCase())} ┬╖ Γé╣${(
        farmerProfile.annualIncomeInr ?? 120000
      ).toLocaleString("en-IN")}`,
      color: colors.palePurple,
    },
  ];

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance>
          <TopBar
            title={t("profile")}
            subtitle={t("profileTitle")}
            right={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <RealtimePill status={realtimeStatus} />
                <LanguageButton />
              </View>
            }
          />
        </AnimatedEntrance>

        <AnimatedEntrance delay={70}>
          <View style={styles.profileHero}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || "F"}</Text>
              <View style={styles.onlineDot} />
            </View>
            <View style={styles.profileCopy}>
              <Text style={styles.name}>{farmerProfile.fullName}</Text>
              <Text style={styles.location}>
                {farmerProfile.district} ┬╖ {farmerProfile.state}
              </Text>
              <View style={styles.idRow}>
                <Icon name="verified" size={14} color={colors.turmeric} />
                <Text style={styles.idText}>
                  {farmerProfile.farmerCode ?? "FARMER"} ┬╖ {evaluationSummary.likelyEligibleCount} {ui("eligible schemes")}
                </Text>
              </View>
            </View>
            <BrandMark small />
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={120}>
          <SectionTitle eyebrow={ui("YOUR FARM AT A GLANCE")} title={t("profileTitle")} />
          <SectionCard style={styles.farmCard}>
            <View style={styles.fieldHeader}>
              <Icon name="landscape" size={21} color={colors.leaf} />
              <Text style={styles.fieldTitle}>{ui("Synced with Farmers Database")}</Text>
            </View>
            <View style={styles.infoRows}>
              {rows.map((row) => (
                <View key={row.label} style={styles.infoRow}>
                  <View style={[styles.infoIcon, { backgroundColor: row.color }]}>
                    <Icon name={row.icon} size={19} color={colors.leaf} />
                  </View>
                  <Text style={styles.infoLabel}>{row.label}</Text>
                  <Text style={styles.infoValue}>{row.value}</Text>
                </View>
              ))}
            </View>
          </SectionCard>
        </AnimatedEntrance>

        <AnimatedEntrance delay={180}>
          <View style={styles.consentCard}>
            <View style={styles.consentIcon}>
              <Icon name="shield" size={22} color={colors.leaf} />
            </View>
            <View style={styles.consentCopy}>
              <Text style={styles.consentTitle}>{t("privacy")}</Text>
              <Text style={styles.consentBody}>
                {ui("Sensitive fields are masked in Autofill previews and require your explicit approval before filling.")}
              </Text>
            </View>
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={230}>
          <View style={styles.menuList}>
            <Pressable onPress={() => router.push("/profile-editor")} style={styles.menuRow}>
              <View style={styles.menuIcon}>
                <Icon name="person" size={19} color={colors.leaf} />
              </View>
              <Text style={styles.menuLabel}>{ui("Edit farmer profile (updates eligibility live)")}</Text>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
            <Pressable onPress={() => router.push("/language")} style={styles.menuRow}>
              <View style={styles.menuIcon}>
                <Icon name="translate" size={19} color={colors.leaf} />
              </View>
              <Text style={styles.menuLabel}>{t("language")}</Text>
              <Text style={styles.menuValue}>{ui("English ┬╖ αñ╣αñ┐αñéαñªαÑÇ ┬╖ αñ«αñ░αñ╛αñáαÑÇ")}</Text>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
            <Pressable onPress={() => router.push("/vault")} style={styles.menuRow}>
              <View style={styles.menuIcon}>
                <Icon name="folder-special" size={19} color={colors.leaf} />
              </View>
              <Text style={styles.menuLabel}>{t("vault")}</Text>
              <Text style={styles.menuValue}>{readyDocsCount} / 17 {t("ready")}</Text>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
            <Pressable onPress={() => router.push("/autofill")} style={styles.menuRow}>
              <View style={styles.menuIcon}>
                <Icon name="auto-awesome" size={19} color={colors.leaf} />
              </View>
              <Text style={styles.menuLabel}>{t("autofill")}</Text>
              <Text style={styles.menuValue}>{evaluationSummary.totalSchemes} {ui("schemes")}</Text>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
          </View>
          <View style={styles.profileActions}>
            <ActionButton
              title={t("prepare")}
              icon="folder-open"
              onPress={() => router.push("/vault")}
            />
            <ActionButton
              title={ui("Switch Role / Sign Out (Farmer / Admin)")}
              icon="logout"
              secondary
              onPress={() => {
                void logoutRole().then(() => router.replace("/login"));
              }}
            />
            </View>
        </AnimatedEntrance>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 18 },
  profileHero: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: colors.leaf, borderRadius: 24, padding: 18 },
  avatar: { width: 59, height: 59, borderRadius: 21, backgroundColor: colors.turmeric, alignItems: "center", justifyContent: "center", position: "relative" },
  avatarText: { color: colors.deepLeaf, fontSize: 18, fontWeight: "900" },
  onlineDot: { position: "absolute", width: 12, height: 12, borderRadius: 6, backgroundColor: "#7ECB8F", borderWidth: 2, borderColor: colors.leaf, bottom: -1, right: -1 },
  profileCopy: { flex: 1 },
  name: { color: colors.paper, fontSize: 19, fontWeight: "900" },
  location: { color: colors.mint, fontSize: 12, fontWeight: "700", marginTop: 3 },
  idRow: { flexDirection: "row", gap: 5, alignItems: "center", marginTop: 10 },
  idText: { color: "#FFE5A4", fontSize: 10, fontWeight: "800" },
  fieldHeader: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 15 },
  fieldTitle: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  infoRows: { gap: 10 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  infoIcon: { width: 37, height: 37, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  infoLabel: { color: colors.muted, fontSize: 11, fontWeight: "700", flex: 1 },
  infoValue: { color: colors.ink, fontSize: 11, fontWeight: "900" },
  consentCard: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: colors.mist, borderRadius: 18, padding: 13 },
  consentIcon: { width: 43, height: 43, borderRadius: 15, backgroundColor: "#D2EBDD", alignItems: "center", justifyContent: "center" },
  consentCopy: { flex: 1 },
  consentTitle: { color: colors.leaf, fontSize: 13, fontWeight: "900" },
  consentBody: { color: "#4D7963", fontSize: 11, lineHeight: 16, marginTop: 3 },
  menuList: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  menuRow: { minHeight: 59, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 13, borderBottomWidth: 1, borderBottomColor: colors.line },
  menuIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.mist, alignItems: "center", justifyContent: "center" },
  menuLabel: { color: colors.ink, fontSize: 12, fontWeight: "900", flex: 1 },
  menuValue: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  profileActions: { gap: 9 },
  farmCard: { padding: 16 },
});
