import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ScreenContainer } from "@/components/screen-container";
import { colors, Icon, SectionCard, TopBar } from "@/components/farmer-ui";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";
import { describeWeatherCode } from "@/lib/weather";
import { localizeWeatherAdvisory } from "@/lib/weather-advisory-localization";

const cropOptions = [
  { id: "onion", label: "Onion" },
  { id: "grape", label: "Grape" },
  { id: "rice", label: "Rice" },
  { id: "cotton", label: "Cotton" },
] as const;
type WeatherCrop = (typeof cropOptions)[number]["id"];
type CropStage = "sowing" | "vegetative" | "flowering" | "maturity";
const defaultStages: { id: CropStage; label: string }[] = [
  { id: "sowing", label: "Sowing" },
  { id: "vegetative", label: "Vegetative" },
  { id: "flowering", label: "Flowering" },
  { id: "maturity", label: "Maturity" },
];

export default function WeatherAdvisoryScreen() {
  const router = useRouter();
  const { farmerProfile, activeFarmerId, language } = useApp();
  const [crop, setCrop] = useState<WeatherCrop>("rice");
  const [stage, setStage] = useState<CropStage>("vegetative");
  const query = trpc.weather.advisory.useQuery({
    crop,
    stage,
    farmerId: typeof activeFarmerId === "number" ? activeFarmerId : undefined,
    district: farmerProfile.district?.trim() || undefined,
    state: farmerProfile.state?.trim() || undefined,
  }, { staleTime: 10 * 60 * 1000, gcTime: 30 * 60 * 1000 });

  const data = query.data;
  // Only offer advisory options for crops the farmer actually grows (main
  // crop first, from Supabase `farmers.crops`). Falls back to the full list
  // when nothing matches so the screen stays usable.
  const weatherCrops = data?.location.weatherCrops ?? [];
  const cropList = (
    weatherCrops.length > 0
      ? weatherCrops.map((id: WeatherCrop) => cropOptions.find((o) => o.id === id)).filter((o) => o !== undefined)
      : [...cropOptions]
  ) as (typeof cropOptions)[number][];
  useEffect(() => {
    if (cropList.length > 0 && !cropList.some((c) => c.id === crop)) setCrop(cropList[0].id);
  }, [cropList, crop]);
  const stageList = (data?.cropStages?.length ? data.cropStages : defaultStages) as { id: CropStage; label: string }[];
  const resolvedLocation = data?.location;
  const locationLabel = resolvedLocation
    ? `${resolvedLocation.district}, ${resolvedLocation.state}`
    : `${farmerProfile.district}, ${farmerProfile.state}`;
  const locationSourceLabel =
    resolvedLocation?.source === "supabase"
      ? "Supabase"
      : resolvedLocation?.source === "local"
        ? "local mirror"
        : resolvedLocation?.source === "client"
          ? "device"
          : "default";
  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TopBar title="Weather advisory" subtitle={locationLabel} right={<Pressable onPress={() => router.back()} style={styles.backBtn}><Icon name="arrow-back" size={18} color={colors.leaf} /><Text style={styles.backText}>Back</Text></Pressable>} />
        <SectionCard style={styles.card}>
          <Text style={styles.label}>Crop</Text>
          <View style={styles.row}>{cropList.map((c) => (
            <Pressable key={c.id} onPress={() => setCrop(c.id)} style={[styles.chip, crop===c.id && styles.chipActive]}><Text style={[styles.chipText, crop===c.id && styles.chipTextActive]}>{c.label}</Text></Pressable>
          ))}</View>
          <Text style={[styles.label,{marginTop:12}]}>Stage</Text>
          <View style={styles.row}>{stageList.map((s) => (
            <Pressable key={s.id} onPress={() => setStage(s.id)} style={[styles.chip, stage===s.id && styles.chipActive]}><Text style={[styles.chipText, stage===s.id && styles.chipTextActive]}>{s.label}</Text></Pressable>
          ))}</View>
        </SectionCard>

        {query.isLoading ? <View style={styles.center}><ActivityIndicator color={colors.leaf} /><Text style={styles.muted}>Loading weather...</Text></View> : null}
        {query.error ? <View style={styles.errorBox}><Text style={styles.errorText}>Could not load weather advisory. {query.error.message}</Text></View> : null}

        {data ? (
          <>
            <SectionCard style={styles.card}>
              <Text style={styles.sectionTitle}>Current weather</Text>
              <Text style={styles.temp}>{Math.round(data.current.temperatureC)}°C</Text>
              <Text style={styles.muted}>{describeWeatherCode(data.current.weatherCode, language)} · Humidity {(data.current.humidityPercent ?? 0)}% · Wind {Math.round(data.current.windKmph)} km/h</Text>
              <Text style={styles.muted}>Location: {locationLabel} · {locationSourceLabel}{data.isDefaultLocation ? " · approximate" : ""}</Text>
              {data.isStale ? <Text style={styles.muted}>Live forecast unavailable — showing the last known data ({new Date(data.lastUpdated).toLocaleString()}).</Text> : null}
            </SectionCard>

            <SectionCard style={styles.card}>
              <Text style={styles.label}>Farm Weather Metrics</Text>
              <View style={styles.row}>
                <View style={styles.chip}><Text style={styles.chipText}>Rain: {data.rainChanceToday ?? "--"}%</Text></View>
                <View style={styles.chip}><Text style={styles.chipText}>Humidity: {data.humidity ?? "--"}%</Text></View>
                <View style={styles.chip}><Text style={styles.chipText}>Wind: {data.windSpeed != null ? Math.round(data.windSpeed) : "--"} / {data.windGusts != null ? Math.round(data.windGusts) : "--"} km/h</Text></View>
                <View style={styles.chip}><Text style={styles.chipText}>Feels Like: {data.apparentTemp != null ? Math.round(data.apparentTemp) : "--"}°C</Text></View>
                <View style={styles.chip}><Text style={styles.chipText}>ET₀ Loss: {data.et0Today != null ? data.et0Today.toFixed(1) : "--"} mm/day</Text></View>
                <View style={styles.chip}><Text style={styles.chipText}>Soil Moisture: {data.soilMoistureSurface != null ? data.soilMoistureSurface.toFixed(2) : "--"}</Text></View>
              </View>
            </SectionCard>

            {data.alerts?.length ? (
              <>
                <Text style={styles.sectionTitle}>Farm Alerts</Text>
                {data.alerts.map((al: any, idx: number) => (
                  <SectionCard key={idx} style={[styles.card, { borderLeftWidth: 4, borderLeftColor: al.severity === "warning" ? "#D97706" : colors.leaf }]}>
                    <Text style={[styles.category, { color: al.severity === "warning" ? "#B45309" : colors.leaf }]}>{al.type.toUpperCase()} · {al.severity.toUpperCase()}</Text>
                    <Text style={styles.body}>{al.message}</Text>
                  </SectionCard>
                ))}
              </>
            ) : null}

            <Text style={styles.sectionTitle}>Actions</Text>
            {data.advisories.length === 0 ? <SectionCard style={styles.card}><Text style={styles.muted}>No specific alert for this crop/stage right now.</Text></SectionCard> : null}
            {data.advisories.map((item) => {
              const a = localizeWeatherAdvisory(item as any, language);
              return (
                <SectionCard key={item.id} style={styles.card}>
                  <View style={styles.advisoryTop}><Text style={styles.category}>{a.category}</Text><Text style={[styles.priority, item.priority==='high'?styles.pHigh:item.priority==='medium'?styles.pMed:styles.pLow]}>{item.priority.toUpperCase()}</Text></View>
                  <Text style={styles.action}>{a.action}</Text>
                  <Text style={styles.body}>{a.message}</Text>
                  <Text style={styles.reason}>{a.reason}</Text>
                </SectionCard>
              );
            })}

            <Text style={styles.sectionTitle}>7-Day Forecast</Text>
            {(data.forecast7Days ?? data.forecast).map((day: any) => (
              <SectionCard key={day.date} style={styles.card}>
                <Text style={styles.action}>{day.date}</Text>
                <Text style={styles.muted}>
                  {describeWeatherCode(day.weatherCode, language)} · {Math.round(day.tempMinC ?? day.minTempC)}° / {Math.round(day.tempMaxC ?? day.maxTempC)}°C · Rain {day.rainChancePct ?? "--"}% ({day.precipitationSumMm ?? day.rainMm}mm)
                </Text>
              </SectionCard>
            ))}
            <Text style={styles.disclaimer}>Forecast-based guidance only. Confirm with local agricultural guidance / IMD warnings.</Text>
          </>
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 18, gap: 12, paddingBottom: 40 },
  card: { padding: 14 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  backText: { color: colors.leaf, fontWeight: "800" },
  label: { color: colors.muted, fontSize: 12, fontWeight: "800", marginBottom: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.mist },
  chipActive: { backgroundColor: colors.leaf },
  chipText: { color: colors.leaf, fontWeight: "700", fontSize: 12, textTransform: "capitalize" },
  chipTextActive: { color: "#fff" },
  center: { alignItems: "center", gap: 8, padding: 20 },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  errorBox: { backgroundColor: "#FDEBE7", padding: 12, borderRadius: 12 },
  errorText: { color: colors.terracotta, fontSize: 12 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "900", marginTop: 4 },
  temp: { color: colors.ink, fontSize: 34, fontWeight: "900" },
  advisoryTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  category: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  priority: { fontSize: 10, fontWeight: "900", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  pHigh: { color: "#B54B32", backgroundColor: "#FDEBE7" },
  pMed: { color: "#815A17", backgroundColor: colors.paleYellow },
  pLow: { color: colors.leaf, backgroundColor: colors.mist },
  action: { color: colors.ink, fontSize: 14, fontWeight: "900", marginTop: 6 },
  body: { color: colors.ink, fontSize: 13, lineHeight: 19, marginTop: 6 },
  reason: { color: colors.muted, fontSize: 11, marginTop: 8 },
  disclaimer: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 },
});
