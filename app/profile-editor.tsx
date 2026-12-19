import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import { ActionButton, colors, Icon } from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { localizeUiText } from "@/constants/localization";
import { useApp, type ExtendedFarmerProfile } from "@/lib/app-context";

export default function FarmerProfileEditorScreen() {
  const router = useRouter();
  const { farmerProfile, language, saveFarmerProfile } = useApp();
  const ui = (text: string) => localizeUiText(text, language);
  const [values, setValues] = useState<ExtendedFarmerProfile>({ ...farmerProfile });
  const [cropsText, setCropsText] = useState(farmerProfile.crops.join(", "));
  const [areaText, setAreaText] = useState(String(farmerProfile.totalAreaHa ?? 1.5));
  const [incomeText, setIncomeText] = useState(String(farmerProfile.annualIncomeInr ?? 120000));
  const [pumpHpText, setPumpHpText] = useState(
    farmerProfile.msedclPumpHp != null ? String(farmerProfile.msedclPumpHp) : "",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof ExtendedFarmerProfile>(field: K, value: ExtendedFarmerProfile[K]) =>
    setValues((current) => ({ ...current, [field]: value }));

  const save = async () => {
    if (!values.fullName.trim() || !values.district.trim() || !values.state.trim()) {
      setError(ui("Add your name, district, and state to continue."));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const parsedArea = Number.parseFloat(areaText);
      const parsedIncome = Number.parseFloat(incomeText);
      const parsedPump = Number.parseFloat(pumpHpText);
      const profile: ExtendedFarmerProfile = {
        ...values,
        fullName: values.fullName.trim(),
        mobileNumber: (values.mobileNumber || "").replace(/\s+/g, "").trim(),
        district: values.district.trim(),
        state: values.state.trim(),
        crops: cropsText
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean),
        totalAreaHa: Number.isNaN(parsedArea) ? 1.5 : parsedArea,
        annualIncomeInr: Number.isNaN(parsedIncome) ? 120000 : parsedIncome,
        msedclPumpHp: Number.isNaN(parsedPump) ? null : parsedPump,
        aadhaarNumber: values.aadhaarNumber?.replace(/\s+/g, "").trim(),
        farmerId: values.farmerId?.trim(),
        bankAccountNumber: values.bankAccountNumber?.replace(/\s+/g, "").trim(),
        ifscCode: values.ifscCode?.replace(/\s+/g, "").toUpperCase(),
      };
      await saveFarmerProfile(profile);
      router.replace("/(tabs)");
    } catch {
      setError(ui("Could not save profile to the database. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <View style={styles.brand}>
            <Pressable onPress={() => router.back()} style={styles.backBtn}>
              <Icon name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={styles.brandIcon}>
              <Icon name="agriculture" size={24} color={colors.paper} />
            </View>
            <Text style={styles.brandText}>{ui("FARMASSIST · REAL-TIME PROFILE")}</Text>
          </View>

          <Text style={styles.eyebrow}>{ui("FARMER DATABASE RECORD")}</Text>
          <Text style={styles.title}>{ui("Update details for live eligibility & autofill")}</Text>
          <Text style={styles.body}>
            {ui("Saving updates the Farmers Database and recalculates eligibility & ranking across all 30 schemes immediately.")}
          </Text>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>{ui("Full name")}</Text>
              <TextInput
                value={values.fullName}
                onChangeText={(v) => update("fullName", v)}
                placeholder={ui("Farmer full name")}
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>{ui("Mobile number")}</Text>
              <TextInput
                value={values.mobileNumber}
                onChangeText={(v) => update("mobileNumber", v)}
                placeholder={ui("10-digit mobile")}
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                style={styles.input}
              />
            </View>
            <View style={styles.twoColumns}>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("District")}</Text>
                <TextInput
                  value={values.district}
                  onChangeText={(v) => update("district", v)}
                  placeholder={ui("District")}
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("State")}</Text>
                <TextInput
                  value={values.state}
                  onChangeText={(v) => update("state", v)}
                  placeholder={ui("State")}
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.twoColumns}>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("Total Area (Hectares)")}</Text>
                <TextInput
                  value={areaText}
                  onChangeText={setAreaText}
                  keyboardType="numeric"
                  placeholder="1.5"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("Annual Income (INR)")}</Text>
                <TextInput
                  value={incomeText}
                  onChangeText={setIncomeText}
                  keyboardType="numeric"
                  placeholder="120000"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.twoColumns}>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("Caste Category (general/obc/sc/st)")}</Text>
                <TextInput
                  value={values.casteCategory ?? "general"}
                  onChangeText={(v) => update("casteCategory", v.toLowerCase())}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("Gender (male/female)")}</Text>
                <TextInput
                  value={values.gender ?? "male"}
                  onChangeText={(v) => update("gender", v.toLowerCase())}
                  autoCapitalize="none"
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>{ui("Crops (comma-separated)")}</Text>
              <TextInput
                value={cropsText}
                onChangeText={setCropsText}
                placeholder={ui("Onion, Grape")}
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>

            <View style={styles.twoColumns}>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("Irrigation Source")}</Text>
                <TextInput
                  value={values.irrigation}
                  onChangeText={(v) => update("irrigation", v)}
                  placeholder={ui("well / borewell / rainfed")}
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("MSEDCL Pump HP")}</Text>
                <TextInput
                  value={pumpHpText}
                  onChangeText={setPumpHpText}
                  keyboardType="numeric"
                  placeholder="e.g. 5"
                  placeholderTextColor={colors.muted}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.switchList}>
              {[
                { key: "hasPermanentWaterSource" as const, label: ui("Permanent Water Source (Well/Borewell)") },
                { key: "isPmKisanBeneficiary" as const, label: ui("PM-KISAN Beneficiary (e-KYC done)") },
                { key: "isPocraVillage" as const, label: ui("Notified PoCRA Project Village") },
                { key: "isForestBufferVillage" as const, label: ui("Forest Buffer Village") },
                { key: "hasMsedclAgriConnection" as const, label: ui("MSEDCL Agricultural Power Connection") },
                { key: "isShgMember" as const, label: ui("Women SHG (DAY-NRLM) Member") },
              ].map((item) => (
                <View key={item.key} style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{item.label}</Text>
                  <Switch
                    value={Boolean(values[item.key])}
                    onValueChange={(val) => {
                      update(item.key, val);
                      if (item.key === "isPmKisanBeneficiary") update("pmKisanEkycDone", val);
                    }}
                    trackColor={{ false: colors.line, true: colors.leaf }}
                  />
                </View>
              ))}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>{ui("Survey / Gat Number")}</Text>
              <TextInput
                value={values.surveyNumber ?? ""}
                onChangeText={(v) => update("surveyNumber", v)}
                placeholder="e.g. 42/104"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>
            <View style={styles.twoColumns}>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("Bank Account No")}</Text>
                <TextInput
                  value={values.bankAccountNumber ?? ""}
                  onChangeText={(v) => update("bankAccountNumber", v)}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
              </View>
              <View style={[styles.column, styles.field]}>
                <Text style={styles.label}>{ui("IFSC Code")}</Text>
                <TextInput
                  value={values.ifscCode ?? ""}
                  onChangeText={(v) => update("ifscCode", v.toUpperCase())}
                  autoCapitalize="characters"
                  style={styles.input}
                />
              </View>
            </View>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            disabled={saving}
            onPress={() => void save()}
            style={({ pressed }) => [styles.continueButton, pressed && styles.pressed, saving && styles.disabled]}
          >
            <Text style={styles.continueText}>
              {saving ? ui("Saving & Re-evaluating…") : ui("Save to DB & Recalculate Eligibility")}
            </Text>
            <Icon name="arrow-forward" size={20} color={colors.paper} />
          </Pressable>
          <ActionButton title={ui("Cancel")} secondary onPress={() => router.back()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, paddingBottom: 35, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  brandIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.leaf },
  brandText: { color: colors.leaf, fontSize: 11, letterSpacing: 1.1, fontWeight: "900" },
  eyebrow: { color: colors.terracotta, fontSize: 11, letterSpacing: 1.4, fontWeight: "900" },
  title: { color: colors.ink, fontSize: 24, lineHeight: 29, fontWeight: "900" },
  body: { color: colors.muted, fontSize: 12, lineHeight: 18, marginBottom: 4 },
  form: { gap: 11, marginTop: 4 },
  twoColumns: { flexDirection: "row", gap: 10 },
  column: { flex: 1 },
  field: { gap: 5 },
  label: { color: colors.ink, fontSize: 11, fontWeight: "800" },
  input: { minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, color: colors.ink, fontSize: 13 },
  switchList: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 8 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  switchLabel: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: "700" },
  error: { color: "#B64232", fontSize: 12, fontWeight: "700" },
  continueButton: { minHeight: 52, backgroundColor: colors.leaf, borderRadius: 15, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  continueText: { color: colors.paper, fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.7 },
});
