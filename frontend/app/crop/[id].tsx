import AsyncStorage from "@react-native-async-storage/async-storage";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { trpc } from "@/lib/trpc";

export default function CropDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [cached, setCached] = useState<any>(null);

  const cropQuery = trpc.kb.getCrop.useQuery({ cropId: id || "" }, { enabled: !!id });

  useEffect(() => {
    if (!id) return;
    AsyncStorage.getItem(`kb_crop_${id}`).then((raw) => {
      if (!raw) return;
      try { setCached(JSON.parse(raw)); } catch { /* ignore corrupt cache */ }
    });
  }, [id]);

  useEffect(() => {
    if (cropQuery.data && id) {
      AsyncStorage.setItem(`kb_crop_${id}`, JSON.stringify(cropQuery.data)).catch(() => {});
    }
  }, [cropQuery.data, id]);

  const crop = cropQuery.data ?? cached;
  const tips = crop?.tips_advice ?? [];
  const categories = ["all", ...Array.from(new Set<string>(tips.map((t: any) => t.category)))];
  const filteredTips = selectedCat === "all" ? tips : tips.filter((t: any) => t.category === selectedCat);

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container}>
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {cropQuery.isLoading && !crop && <ActivityIndicator color={colors.leaf} />}
        {crop && (
          <>
            <Text style={styles.title}>{crop.crop_name_en}</Text>
            {crop.crop_name_mr ? <Text style={styles.localName}>{crop.crop_name_mr}</Text> : null}
            <Text style={styles.meta}>
              Regions: {crop.regions?.join(", ") || "Maharashtra"}
            </Text>
            {crop.varieties?.length > 0 && (
              <Text style={styles.meta}>Varieties: {crop.varieties.slice(0, 10).join(", ")}{crop.varieties.length > 10 ? "?" : ""}</Text>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
              {categories.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setSelectedCat(cat)}
                  style={[styles.pill, selectedCat === cat && styles.pillActive]}
                >
                  <Text style={[styles.pillText, selectedCat === cat && styles.pillTextActive]}>
                    {cat.replace(/_/g, " ")}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {filteredTips.map((tip: any, idx: number) => (
              <View key={idx} style={styles.card}>
                <Text style={styles.catLabel}>{tip.category.replace(/_/g, " ")}</Text>
                <Text style={styles.tipText}>{tip.text}</Text>
              </View>
            ))}

            {crop.source_refs?.length > 0 && (
              <Text style={styles.sources}>
                Sources: {crop.source_refs.map((s: any) => s.source_title).join(" · ")}
              </Text>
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
  localName: { fontSize: 16, fontWeight: "700", color: colors.leaf, marginTop: -4 },
  meta: { fontSize: 13, color: colors.muted },
  pillRow: { gap: 8, paddingVertical: 4 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },
  pillActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  pillText: { fontSize: 12, fontWeight: "600", color: colors.ink, textTransform: "capitalize" },
  pillTextActive: { color: "#fff" },
  card: { backgroundColor: colors.paper, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.line, gap: 6 },
  catLabel: { fontSize: 11, fontWeight: "800", color: colors.leaf, textTransform: "uppercase" },
  tipText: { fontSize: 14, lineHeight: 20, color: colors.ink },
  sources: { fontSize: 12, color: colors.muted, fontStyle: "italic", marginTop: 4 },
});
