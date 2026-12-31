import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { type ComponentProps, type ReactNode } from "react";

import { useApp } from "@/lib/app-context";
import type { Scheme } from "@/constants/app-data";

type IconName = ComponentProps<typeof MaterialIcons>["name"];

export function Icon({ name, size = 22, color = colors.ink, style }: { name: IconName; size?: number; color?: string; style?: any }) {
  return <MaterialIcons name={name} size={size} color={color} style={style} />;
}

export function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <View style={[styles.brandMark, small && styles.brandMarkSmall]}>
      <View style={[styles.brandSun, small && styles.brandSunSmall]} />
      <View style={[styles.brandStem, small && styles.brandStemSmall]} />
      <View style={[styles.brandLeaf, small && styles.brandLeafSmall]} />
      <View style={[styles.brandField, small && styles.brandFieldSmall]} />
    </View>
  );
}

export function CropMotif({ color = colors.mint, dense = false }: { color?: string; dense?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.cropMotif, dense && styles.cropMotifDense]}>
      <View style={[styles.cropLine, { borderColor: color }]} />
      <View style={[styles.cropLine, styles.cropLineTwo, { borderColor: color }]} />
      <View style={[styles.cropDot, { backgroundColor: color }]} />
      <View style={[styles.cropDot, styles.cropDotTwo, { backgroundColor: color }]} />
      <View style={[styles.cropDot, styles.cropDotThree, { backgroundColor: color }]} />
    </View>
  );
}

export function TopBar({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <View style={styles.topBar}>
      <View style={styles.topBarTitleWrap}>
        <Text style={styles.topBarTitle}>{title}</Text>
        {subtitle ? <Text style={styles.topBarSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function IconButton({ name, onPress, label }: { name: IconName; onPress?: () => void; label?: string }) {
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
      <Icon name={name} size={21} color={colors.ink} />
    </Pressable>
  );
}

export function SectionTitle({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionTitleRow}>
      <View>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action ? <Pressable onPress={onAction}><Text style={styles.textAction}>{action}</Text></Pressable> : null}
    </View>
  );
}

export function Pill({ children, tone = "green", icon }: { children: ReactNode; tone?: "green" | "yellow" | "terracotta" | "purple" | "blue"; icon?: IconName }) {
  const toneStyle = { green: styles.pillGreen, yellow: styles.pillYellow, terracotta: styles.pillTerracotta, purple: styles.pillPurple, blue: styles.pillBlue }[tone];
  const toneText = { green: colors.leaf, yellow: "#815A17", terracotta: colors.terracotta, purple: "#6850A1", blue: "#2B638E" }[tone];
  return (
    <View style={[styles.pill, toneStyle]}>
      {icon ? <Icon name={icon} size={13} color={toneText} /> : null}
      <Text style={[styles.pillText, { color: toneText }]}>{children}</Text>
    </View>
  );
}

export function ProgressBar({ value, color = colors.leaf }: { value: number; color?: string }) {
  const width = `${Math.min(100, Math.max(0, value))}%` as `${number}%`;
  return <View style={styles.progressTrack}><View style={[styles.progressFill, { width, backgroundColor: color }]} /></View>;
}

export function ActionButton({ title, icon, onPress, secondary = false, compact = false }: { title: string; icon?: IconName; onPress?: () => void; secondary?: boolean; compact?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.actionButton, secondary ? styles.actionButtonSecondary : styles.actionButtonPrimary, compact && styles.actionButtonCompact, pressed && styles.pressed]}>
      {icon ? <Icon name={icon} size={compact ? 17 : 19} color={secondary ? colors.leaf : colors.paper} /> : null}
      <Text style={[styles.actionButtonText, secondary ? styles.actionButtonTextSecondary : styles.actionButtonTextPrimary, compact && styles.actionButtonTextCompact]}>{title}</Text>
    </Pressable>
  );
}

export function SchemeCard({ scheme, onPress, compact = false }: { scheme: Scheme; onPress?: () => void; compact?: boolean }) {
  const { language, t } = useApp();
  const displayName = scheme.localizedName[language] ?? scheme.name;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.schemeCard, compact && styles.schemeCardCompact, pressed && styles.cardPressed]}>
      <View style={[styles.schemeAccent, { backgroundColor: scheme.accent }]} />
      <View style={styles.schemeCardContent}>
        <View style={styles.schemeCardTop}>
          <Pill tone={scheme.scope === "Maharashtra" ? "terracotta" : "green"}>{scheme.scope === "Maharashtra" ? t("maharashtra") : t("central")}</Pill>
          <Icon name="arrow-outward" size={17} color={colors.muted} />
        </View>
        <Text style={[styles.schemeCardTitle, compact && styles.schemeCardTitleCompact]} numberOfLines={2}>{displayName}</Text>
        <Text style={styles.schemeCardTag}>{scheme.tag}</Text>
        <View style={styles.schemeCardBottom}>
          <View style={styles.readyMeta}>
            <ProgressBar value={(scheme.ready / scheme.documents.length) * 100} color={scheme.accent} />
            <Text style={styles.readyText}>{scheme.ready}/{scheme.documents.length} {t("ready")}</Text>
          </View>
          <Text style={styles.categoryText}>{scheme.category}</Text>
        </View>
      </View>
    </Pressable>
  );
}

export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIcon}><Icon name={icon} size={26} color={colors.leaf} /></View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
    </View>
  );
}

export function SectionCard({ children, style }: { children: ReactNode; style?: any }) {
  return <View style={[styles.sectionCard, style]}>{children}</View>;
}

export function AnimatedEntrance({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: any }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(12));
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 360, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 420, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [delay, opacity, translateY]);
  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

export function LanguageButton() {
  const { language } = useApp();
  const router = useRouter();
  return <Pressable onPress={() => router.push("/language" as any)} style={({ pressed }) => [styles.languageButton, pressed && styles.pressed]}><Text style={styles.languageButtonText}>{language}</Text><Icon name="keyboard-arrow-down" size={16} color={colors.leaf} /></Pressable>;
}

export const colors = {
  leaf: "#1E6B4A",
  deepLeaf: "#154C37",
  ink: "#1D2A24",
  muted: "#708078",
  mist: "#E8F3ED",
  mint: "#BBDCC8",
  surface: "#FFFFFF",
  paper: "#FFFDF7",
  line: "#DFEAE2",
  turmeric: "#F2B84B",
  terracotta: "#C7684B",
  paleYellow: "#FFF4D9",
  paleBlue: "#E9F3FA",
  palePurple: "#F0ECFB",
};

export const radii = { sm: 12, md: 18, lg: 26, pill: 999 };
export const spacing = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 };
export const shadow = { shadowColor: "#173F2D", shadowOpacity: 0.08, shadowRadius: 15, shadowOffset: { width: 0, height: 7 }, elevation: 3 };

const styles = StyleSheet.create({
  brandMark: { width: 53, height: 44, position: "relative" },
  brandMarkSmall: { width: 38, height: 31 },
  brandSun: { position: "absolute", width: 26, height: 26, borderRadius: 13, backgroundColor: colors.turmeric, left: 7, top: 1 },
  brandSunSmall: { width: 19, height: 19, borderRadius: 10, left: 5, top: 0 },
  brandStem: { position: "absolute", width: 3, height: 23, backgroundColor: colors.leaf, left: 24, top: 11, borderRadius: 2, transform: [{ rotate: "-8deg" }] },
  brandStemSmall: { width: 2, height: 16, left: 17, top: 8 },
  brandLeaf: { position: "absolute", width: 16, height: 9, borderRadius: 10, backgroundColor: colors.leaf, left: 11, top: 15, transform: [{ rotate: "-35deg" }] },
  brandLeafSmall: { width: 12, height: 7, left: 7, top: 11 },
  brandField: { position: "absolute", height: 8, width: 49, borderTopWidth: 3, borderTopColor: colors.leaf, borderRadius: 20, left: 1, bottom: 3, transform: [{ rotate: "-4deg" }] },
  brandFieldSmall: { width: 35, height: 6, borderTopWidth: 2, left: 1, bottom: 1 },
  cropMotif: { position: "absolute", right: 2, bottom: -2, width: 136, height: 54, opacity: 0.62 },
  cropMotifDense: { right: -16, bottom: -14, transform: [{ scale: 1.08 }] },
  cropLine: { position: "absolute", width: 138, height: 36, borderTopWidth: 1.5, borderRadius: 80, bottom: 9, transform: [{ rotate: "-3deg" }] },
  cropLineTwo: { width: 122, height: 34, bottom: 1, right: 6, transform: [{ rotate: "-6deg" }] },
  cropDot: { position: "absolute", width: 4, height: 4, borderRadius: 2, right: 34, bottom: 16 },
  cropDotTwo: { right: 14, bottom: 31 },
  cropDotThree: { right: 60, bottom: 30 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.lg },
  topBarTitleWrap: { flex: 1 },
  topBarTitle: { color: colors.ink, fontSize: 28, lineHeight: 32, fontWeight: "800", letterSpacing: -0.7 },
  topBarSubtitle: { color: colors.muted, fontSize: 13, marginTop: 5, fontWeight: "600" },
  iconButton: { width: 42, height: 42, backgroundColor: colors.surface, borderRadius: radii.pill, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line },
  languageButton: { flexDirection: "row", gap: 4, alignItems: "center", paddingHorizontal: 12, height: 36, backgroundColor: colors.mist, borderRadius: radii.pill },
  languageButtonText: { color: colors.leaf, fontWeight: "800", fontSize: 12 },
  sectionTitleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: spacing.md },
  eyebrow: { color: colors.terracotta, fontSize: 10, fontWeight: "900", letterSpacing: 1.3, marginBottom: 5 },
  sectionTitle: { color: colors.ink, fontSize: 21, lineHeight: 25, fontWeight: "800", letterSpacing: -0.3 },
  textAction: { color: colors.leaf, fontSize: 13, fontWeight: "800", paddingBottom: 2 },
  pill: { flexDirection: "row", gap: 4, alignSelf: "flex-start", alignItems: "center", paddingHorizontal: 9, paddingVertical: 5, borderRadius: radii.pill },
  pillGreen: { backgroundColor: colors.mist },
  pillYellow: { backgroundColor: colors.paleYellow },
  pillTerracotta: { backgroundColor: "#FBEAE4" },
  pillPurple: { backgroundColor: colors.palePurple },
  pillBlue: { backgroundColor: colors.paleBlue },
  pillText: { fontSize: 11, fontWeight: "800" },
  progressTrack: { height: 5, flex: 1, borderRadius: radii.pill, backgroundColor: colors.line, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: radii.pill },
  actionButton: { minHeight: 48, borderRadius: radii.md, paddingHorizontal: 16, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  actionButtonCompact: { minHeight: 38, paddingHorizontal: 12, borderRadius: radii.sm },
  actionButtonPrimary: { backgroundColor: colors.leaf },
  actionButtonSecondary: { backgroundColor: colors.mist, borderWidth: 1, borderColor: colors.mint },
  actionButtonText: { fontSize: 14, fontWeight: "800" },
  actionButtonTextCompact: { fontSize: 12 },
  actionButtonTextPrimary: { color: colors.paper },
  actionButtonTextSecondary: { color: colors.leaf },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  schemeCard: { position: "relative", flexDirection: "row", minHeight: 164, backgroundColor: colors.surface, borderRadius: radii.md, overflow: "hidden", borderWidth: 1, borderColor: colors.line, ...shadow },
  schemeCardCompact: { minHeight: 146 },
  cardPressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
  schemeAccent: { width: 6, height: "100%" },
  schemeCardContent: { flex: 1, padding: 15 },
  schemeCardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  schemeCardTitle: { color: colors.ink, fontSize: 17, lineHeight: 21, fontWeight: "800", marginTop: 14, maxWidth: "92%" },
  schemeCardTitleCompact: { fontSize: 15, lineHeight: 19, marginTop: 10 },
  schemeCardTag: { color: colors.leaf, fontSize: 12, fontWeight: "800", marginTop: 6 },
  schemeCardBottom: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  readyMeta: { flex: 1, gap: 5 },
  readyText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  categoryText: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  emptyState: { alignItems: "center", justifyContent: "center", padding: 30, backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 1, borderColor: colors.line },
  emptyIcon: { width: 54, height: 54, borderRadius: 20, backgroundColor: colors.mist, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "800", textAlign: "center" },
  emptyBody: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 5, maxWidth: 280 },
  sectionCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radii.md, padding: 16, ...shadow },
});


export function RealtimePill({ status }: { status: "connecting" | "live" | "polling" }) {
  const label = status === "live" ? "Live" : status === "polling" ? "Polling" : "Connecting";
  const tone = status === "live" ? colors.leaf : status === "polling" ? colors.turmeric : colors.muted;
  const bg = status === "live" ? colors.mist : status === "polling" ? colors.paleYellow : "#F3F1EC";
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tone }} /><Text style={{ color: tone, fontSize: 10, fontWeight: "900" }}>{label}</Text></View>;
}

export function EligibilityBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; bg: string; fg: string }> = {
    LIKELY_ELIGIBLE: { label: "Likely eligible", bg: colors.mist, fg: colors.leaf },
    DOCUMENTS_INCOMPLETE: { label: "Documents incomplete", bg: colors.paleYellow, fg: "#815A17" },
    NEEDS_MORE_INFORMATION: { label: "Needs info", bg: "#EEF3FF", fg: "#2B638E" },
    NEEDS_VERIFICATION: { label: "Needs verification", bg: "#F6F0FF", fg: "#6850A1" },
    SCHEME_INACTIVE: { label: "Scheme inactive", bg: "#F3F1EC", fg: colors.muted },
    NOT_ELIGIBLE: { label: "Not eligible", bg: "#FDEBE7", fg: colors.terracotta },
  };
  const v = map[status] ?? { label: status, bg: "#F3F1EC", fg: colors.muted };
  return <View style={{ backgroundColor: v.bg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 }}><Text style={{ color: v.fg, fontSize: 10, fontWeight: "900" }}>{v.label}</Text></View>;
}
