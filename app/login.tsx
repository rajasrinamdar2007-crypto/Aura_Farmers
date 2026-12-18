import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import { ActionButton, colors, Icon } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { farmerProfile as initialProfile, type FarmerProfile } from "@/constants/app-data";
import { useApp } from "@/lib/app-context";

type ProfileField = keyof Omit<FarmerProfile, "crops">;

export default function TestLoginScreen() {
  const router = useRouter();
  const { farmerProfile, saveFarmerProfile } = useApp();
  const [values, setValues] = useState<FarmerProfile>({ ...initialProfile, ...farmerProfile });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (field: ProfileField, value: string) => setValues((current) => ({ ...current, [field]: value }));
  const save = async () => {
    if (!values.fullName.trim() || !values.district.trim() || !values.state.trim()) {
      setError("Add your name, district, and state to continue.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const profile: FarmerProfile = {
        ...values,
        fullName: values.fullName.trim(),
        mobileNumber: values.mobileNumber.replace(/\s+/g, "").trim(),
        district: values.district.trim(),
        state: values.state.trim(),
        crops: typeof values.crops === "string" ? (values.crops as unknown as string).split(",").map((crop) => crop.trim()).filter(Boolean) : values.crops,
        aadhaarNumber: values.aadhaarNumber?.replace(/\s+/g, "").trim(),
        farmerId: values.farmerId?.trim(),
        bankAccountNumber: values.bankAccountNumber?.replace(/\s+/g, "").trim(),
        ifscCode: values.ifscCode?.replace(/\s+/g, "").toUpperCase(),
      };
      await saveFarmerProfile(profile);
      router.replace("/(tabs)");
    } catch {
      setError("Could not save this test profile on the device. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const field = (key: ProfileField, label: string, placeholder: string, options: { keyboardType?: "default" | "phone-pad"; autoCapitalize?: "none" | "sentences" } = {}) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={values[key]}
        onChangeText={(value) => update(key, value)}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={options.keyboardType ?? "default"}
        autoCapitalize={options.autoCapitalize ?? "words"}
        style={styles.input}
      />
    </View>
  );

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.brand}><View style={styles.brandIcon}><Icon name="agriculture" size={25} color={colors.paper} /></View><Text style={styles.brandText}>FARMASSIST</Text></View>
          <Text style={styles.eyebrow}>TEST PROFILE</Text>
          <Text style={styles.title}>Your details, ready for Autofill</Text>
          <Text style={styles.body}>Enter the farmer details you want to test on official scheme forms. You can change them later from Profile.</Text>
          <View style={styles.localNote}><Icon name="phone-android" size={19} color={colors.leaf} /><Text style={styles.localNoteText}>Test mode: saved only on this device. This screen does not verify an account or contact a database.</Text></View>

          <View style={styles.form}>
            {field("fullName", "Full name", "Farmer name")}
            {field("mobileNumber", "Mobile number (optional)", "Used for matching blank phone fields", { keyboardType: "phone-pad" })}
            <View style={styles.twoColumns}>
              <View style={styles.column}>{field("district", "District", "District")}</View>
              <View style={styles.column}>{field("state", "State", "State")}</View>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Crops (comma-separated)</Text>
              <TextInput value={(values.crops as unknown as string[] | string).toString().replaceAll(",", ", ")} onChangeText={(value) => setValues((current) => ({ ...current, crops: value.split(",").map((crop) => crop.trim()).filter(Boolean) }))} placeholder="Onion, Grape" placeholderTextColor={colors.muted} autoCapitalize="words" style={styles.input} />
            </View>
            {field("landBand", "Landholding", "e.g. 1–2 hectares")}
            {field("irrigation", "Irrigation / water source", "e.g. Borewell available")}
            <View style={styles.secureNote}><Icon name="lock" size={16} color={colors.leaf} /><Text style={styles.secureNoteText}>Optional ID and bank details are saved in the device’s secure storage. Add only what you want to test.</Text></View>
            {field("aadhaarNumber", "Aadhaar number (optional)", "12-digit number", { keyboardType: "phone-pad", autoCapitalize: "none" })}
            {field("farmerId", "Farmer ID (optional)", "AgriStack / state Farmer ID", { autoCapitalize: "none" })}
            {field("bankAccountNumber", "Bank account number (optional)", "Account number", { keyboardType: "phone-pad", autoCapitalize: "none" })}
            {field("ifscCode", "IFSC code (optional)", "e.g. ABCD0123456", { autoCapitalize: "none" })}
          </View>

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={saving} onPress={() => void save()} style={({ pressed }) => [styles.continueButton, pressed && styles.pressed, saving && styles.disabled]}>
            <Text style={styles.continueText}>{saving ? "Saving…" : "Save details and continue"}</Text>
            <Icon name="arrow-forward" size={20} color={colors.paper} />
          </Pressable>
          <ActionButton title="Use the demo profile" secondary onPress={() => setValues({ ...initialProfile })} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 35, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  brandIcon: { width: 39, height: 39, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.leaf },
  brandText: { color: colors.leaf, fontSize: 12, letterSpacing: 1.3, fontWeight: "900" },
  eyebrow: { color: colors.terracotta, fontSize: 11, letterSpacing: 1.4, fontWeight: "900" },
  title: { color: colors.ink, fontSize: 28, lineHeight: 33, fontWeight: "900", maxWidth: 340 },
  body: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  localNote: { flexDirection: "row", gap: 9, alignItems: "center", backgroundColor: colors.mist, borderRadius: 15, padding: 12 },
  localNoteText: { flex: 1, color: colors.leaf, fontSize: 11, lineHeight: 16, fontWeight: "700" },
  form: { gap: 11, marginTop: 4 },
  twoColumns: { flexDirection: "row", gap: 10 },
  column: { flex: 1 },
  field: { gap: 5 },
  label: { color: colors.ink, fontSize: 11, fontWeight: "800" },
  input: { minHeight: 46, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, color: colors.ink, fontSize: 13 },
  error: { color: "#B64232", fontSize: 12, lineHeight: 16, fontWeight: "700" },
  continueButton: { minHeight: 52, backgroundColor: colors.leaf, borderRadius: 15, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  continueText: { color: colors.paper, fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.7 },
  secureNote: { flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: colors.mist, borderRadius: 12, padding: 10, marginTop: 5 },
  secureNoteText: { flex: 1, color: colors.leaf, fontSize: 10, lineHeight: 14, fontWeight: "700" },
});
