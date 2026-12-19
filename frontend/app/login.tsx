import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { ActionButton, colors, Icon } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { farmerProfile as demoProfile } from "@/constants/app-data";
import { useApp } from "@/lib/app-context";

export default function TestLoginScreen() {
  const router = useRouter();
  const { saveFarmerProfile } = useApp();

  const continueWithDemo = async () => {
    await saveFarmerProfile({ ...demoProfile });
    router.replace("/(tabs)");
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.brand}>
          <View style={styles.brandIcon}><Icon name="agriculture" size={25} color={colors.paper} /></View>
          <Text style={styles.brandText}>FARMASSIST</Text>
        </View>

        <Text style={styles.eyebrow}>DEMO PROFILE</Text>
        <Text style={styles.title}>Welcome to Farmer Assistant</Text>
        <Text style={styles.body}>
          You are using the built-in demo farmer profile. No registration needed.
        </Text>

        <View style={styles.card}>
          <Row label="Name" value={demoProfile.fullName} />
          <Row label="Location" value={`${demoProfile.district}, ${demoProfile.state}`} />
          <Row label="Crops" value={demoProfile.crops.join(", ")} />
          <Row label="Landholding" value={demoProfile.landBand} />
          <Row label="Irrigation" value={demoProfile.irrigation} />
        </View>

        <View style={styles.localNote}>
          <Icon name="info-outline" size={19} color={colors.leaf} />
          <Text style={styles.localNoteText}>
            Demo mode: this profile stays on this device and is used for testing autofill/advisory flows.
          </Text>
        </View>

        <Pressable accessibilityRole="button" onPress={() => void continueWithDemo()} style={({ pressed }) => [styles.continueButton, pressed && styles.pressed]}>
          <Text style={styles.continueText}>Continue with demo profile</Text>
          <Icon name="arrow-forward" size={20} color={colors.paper} />
        </Pressable>

        <ActionButton title="Continue" secondary onPress={() => void continueWithDemo()} />
      </ScrollView>
    </ScreenContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 35, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  brandIcon: { width: 39, height: 39, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.leaf },
  brandText: { color: colors.leaf, fontSize: 12, letterSpacing: 1.3, fontWeight: "900" },
  eyebrow: { color: colors.terracotta, fontSize: 11, letterSpacing: 1.4, fontWeight: "900" },
  title: { color: colors.ink, fontSize: 28, lineHeight: 33, fontWeight: "900", maxWidth: 340 },
  body: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 14, gap: 10 },
  row: { gap: 2 },
  label: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  value: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  localNote: { flexDirection: "row", gap: 9, alignItems: "center", backgroundColor: colors.mist, borderRadius: 15, padding: 12 },
  localNoteText: { flex: 1, color: colors.leaf, fontSize: 11, lineHeight: 16, fontWeight: "700" },
  continueButton: { minHeight: 52, backgroundColor: colors.leaf, borderRadius: 15, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  continueText: { color: colors.paper, fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.85 },
});
