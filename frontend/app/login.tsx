import { useState } from "react";

import {

  ActivityIndicator,

  KeyboardAvoidingView,

  Platform,

  Pressable,

  ScrollView,

  StyleSheet,

  Text,

  TextInput,

  View,

} from "react-native";

import { useRouter } from "expo-router";



import { ActionButton, colors, Icon, LanguageButton, Pill, SectionCard } from "@/components/farmer-ui";

import { ScreenContainer } from "@/components/screen-container";

import { localizeUiText } from "@/constants/localization";

import { useApp } from "@/lib/app-context";

import { trpc } from "@/lib/trpc";



export default function RoleLoginAndRegisterScreen() {

  const router = useRouter();

  const { language, loginAsFarmer, loginAsAdmin, registerNewFarmer } = useApp();

  const ui = (text: string) => localizeUiText(text, language);



  const [roleTab, setRoleTab] = useState<"farmer" | "admin">("farmer");

  const [farmerMode, setFarmerMode] = useState<"register" | "signin">("register");



  // New farmer registration fields

  const [fullName, setFullName] = useState("");

  const [mobileNumber, setMobileNumber] = useState("");

  const [district, setDistrict] = useState("Pune");

  const [stateName, setStateName] = useState("Maharashtra");

  const [taluka, setTaluka] = useState("Baramati");

  const [primaryCrop, setPrimaryCrop] = useState("Soybean");

  const [areaHa, setAreaHa] = useState("1.5");

  const [casteCategory, setCasteCategory] = useState<"general" | "obc" | "sc" | "st">("general");

  const [gender, setGender] = useState<"male" | "female">("male");

  const [irrigation, setIrrigation] = useState<"well" | "canal" | "rainfed" | "drip">("well");



  // Existing farmer sign-in

  const [identifier, setIdentifier] = useState("");



  // Admin sign-in

  const [adminPasscode, setAdminPasscode] = useState("admin123");



  const [error, setError] = useState("");

  const [busy, setBusy] = useState(false);



  const farmersListQuery = trpc.farmers.list.useQuery(undefined, {

    staleTime: 3000,

  });

  const loginAdminMut = (trpc.farmers as any).loginAdmin.useMutation();

  const loginFarmerMut = trpc.farmers.loginByCodeOrMobile.useMutation();



  const handleRegisterFarmer = async () => {

    if (busy) return;

    if (!fullName.trim() || !mobileNumber.trim() || !district.trim()) {

      setError(ui("Enter full name, mobile number, and district to register."));

      return;

    }

    setBusy(true);

    setError("");

    try {

      const parsedArea = Number.parseFloat(areaHa);

      const safeArea = Number.isNaN(parsedArea) ? 1.5 : Math.max(0.1, parsedArea);

      const newId = await registerNewFarmer({

        fullName: fullName.trim(),

        mobileNumber: mobileNumber.trim(),

        district: district.trim(),

        state: stateName.trim() || "Maharashtra",

        taluka: taluka.trim(),

        crops: [primaryCrop.trim() || "Soybean"],

        landBand: safeArea <= 1 ? "<1 ha" : safeArea <= 2 ? "1-2 ha" : ">2 ha",

        totalAreaHa: safeArea,

        irrigation,

        gender,

        casteCategory,

        farmerCategory: safeArea <= 1 ? "marginal" : safeArea <= 2 ? "small" : "other",

        annualIncomeInr: 120000,

        hasPermanentWaterSource: irrigation !== "rainfed",

      });

      if (newId) {

        router.replace("/(tabs)" as any);

      } else {

        setError(ui("Registration could not be completed. Please try again."));

      }

    } catch {

      setError(ui("Database connection error while registering farmer."));

    } finally {

      setBusy(false);

    }

  };



  const handleFarmerSignIn = async (directId?: number) => {

    if (busy) return;

    setBusy(true);

    setError("");

    try {

      if (directId) {

        await loginAsFarmer(directId);

        router.replace("/(tabs)" as any);

        return;

      }

      if (!identifier.trim()) {

        setError(ui("Enter your mobile number, full name, or farmer code (e.g. FRM-MH-001)."));

        setBusy(false);

        return;

      }

      const res = await loginFarmerMut.mutateAsync({ identifier: identifier.trim() });

      if (!res.ok || !res.farmer) {

        setError(ui(res.message || "Farmer not found. Try registering as a new farmer."));

        return;

      }

      await loginAsFarmer(res.farmer.id);

      router.replace("/(tabs)" as any);

    } catch {

      setError(ui("Unable to verify farmer account right now."));

    } finally {

      setBusy(false);

    }

  };



  const handleAdminSignIn = async () => {

    if (busy) return;

    setBusy(true);

    setError("");

    try {

      const res = await loginAdminMut.mutateAsync({ passcode: adminPasscode });

      if (!res.ok) {

        setError(ui(res.message || "Invalid admin passcode."));

        return;

      }

      await loginAsAdmin();

      router.replace("/(tabs)/database" as any);

    } catch {

      setError(ui("Admin authentication service unavailable."));

    } finally {

      setBusy(false);

    }

  };



  return (

    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">

      <KeyboardAvoidingView

        style={styles.flex}

        behavior={Platform.OS === "ios" ? "padding" : undefined}

      >

        <ScrollView

          keyboardShouldPersistTaps="handled"

          showsVerticalScrollIndicator={false}

          contentContainerStyle={styles.content}

        >

          <View style={styles.brandRow}>

            <View style={styles.brandLeft}>

              <View style={styles.brandIcon}>

                <Icon name="agriculture" size={23} color={colors.paper} />

              </View>

              <View>

                <Text style={styles.brandText}>{ui("FARMSAHAYAK · SUPABASE LIVE")}</Text>

                <Text style={styles.brandSub}>{ui("Maharashtra & Central Scheme Portal")}</Text>

              </View>

            </View>

            <LanguageButton />

          </View>



          <Text style={styles.eyebrow}>{ui("CHOOSE USER TYPE")}</Text>

          <Text style={styles.title}>{ui("Welcome to FarmSahayak")}</Text>

          <Text style={styles.body}>

            {ui("Sign in as a Farmer to get personalized schemes, AI doubt help & autofill, or as an Admin to monitor the live Farmers & Schemes databases.")}

          </Text>



          <View style={styles.roleSwitch}>

            <Pressable

              onPress={() => {

                setRoleTab("farmer");

                setError("");

              }}

              style={[styles.roleTab, roleTab === "farmer" && styles.roleTabActive]}

            >

              <Icon

                name="person"

                size={19}

                color={roleTab === "farmer" ? colors.paper : colors.leaf}

              />

              <Text style={[styles.roleText, roleTab === "farmer" && styles.roleTextActive]}>

                {ui("Farmer")}

              </Text>

            </Pressable>

            <Pressable

              onPress={() => {

                setRoleTab("admin");

                setError("");

              }}

              style={[styles.roleTab, roleTab === "admin" && styles.roleTabActive]}

            >

              <Icon

                name="admin-panel-settings"

                size={19}

                color={roleTab === "admin" ? colors.paper : colors.leaf}

              />

              <Text style={[styles.roleText, roleTab === "admin" && styles.roleTextActive]}>

                {ui("Admin (DB Only)")}

              </Text>

            </Pressable>

          </View>



          {roleTab === "farmer" ? (

            <SectionCard style={{ gap: 12 }}>

              <View style={styles.subTabs}>

                <Pressable

                  onPress={() => {

                    setFarmerMode("register");

                    setError("");

                  }}

                  style={[styles.subTab, farmerMode === "register" && styles.subTabActive]}

                >

                  <Text

                    style={[styles.subTabText, farmerMode === "register" && styles.subTabTextActive]}

                  >

                    {ui("+ Register New Farmer")}

                  </Text>

                </Pressable>

                <Pressable

                  onPress={() => {

                    setFarmerMode("signin");

                    setError("");

                  }}

                  style={[styles.subTab, farmerMode === "signin" && styles.subTabActive]}

                >

                  <Text

                    style={[styles.subTabText, farmerMode === "signin" && styles.subTabTextActive]}

                  >

                    {ui("Existing Farmer Sign In")}

                  </Text>

                </Pressable>

              </View>



              {farmerMode === "register" ? (

                <View style={{ gap: 10 }}>

                  <Text style={styles.helperText}>

                    {ui("Your registration saves directly to Supabase Postgres and appears live in the Admin database.")}

                  </Text>

                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Full Name *")}</Text>

                    <TextInput

                      value={fullName}

                      onChangeText={setFullName}

                      placeholder={ui("e.g. Suresh Kulkarni")}

                      placeholderTextColor={colors.muted}

                      style={styles.input}

                    />

                  </View>

                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Mobile Number *")}</Text>

                    <TextInput

                      value={mobileNumber}

                      onChangeText={setMobileNumber}

                      placeholder={ui("10-digit mobile number")}

                      placeholderTextColor={colors.muted}

                      keyboardType="phone-pad"

                      style={styles.input}

                    />

                  </View>

                  <View style={styles.twoCols}>

                    <View style={[styles.col, styles.field]}>

                      <Text style={styles.label}>{ui("District *")}</Text>

                      <TextInput

                        value={district}

                        onChangeText={setDistrict}

                        placeholder={ui("Pune / Nashik / Wardha")}

                        placeholderTextColor={colors.muted}

                        style={styles.input}

                      />

                    </View>

                    <View style={[styles.col, styles.field]}>

                      <Text style={styles.label}>{ui("Taluka")}</Text>

                      <TextInput

                        value={taluka}

                        onChangeText={setTaluka}

                        placeholder={ui("Taluka")}

                        placeholderTextColor={colors.muted}

                        style={styles.input}

                      />

                    </View>

                  </View>

                  <View style={styles.twoCols}>

                    <View style={[styles.col, styles.field]}>

                      <Text style={styles.label}>{ui("State")}</Text>

                      <TextInput

                        value={stateName}

                        onChangeText={setStateName}

                        placeholder={ui("Maharashtra")}

                        placeholderTextColor={colors.muted}

                        style={styles.input}

                      />

                    </View>

                    <View style={[styles.col, styles.field]}>

                      <Text style={styles.label}>{ui("Land Area (Ha)")}</Text>

                      <TextInput

                        value={areaHa}

                        onChangeText={setAreaHa}

                        placeholder="1.5"

                        placeholderTextColor={colors.muted}

                        keyboardType="decimal-pad"

                        style={styles.input}

                      />

                    </View>

                  </View>

                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Primary Crop")}</Text>

                    <TextInput

                      value={primaryCrop}

                      onChangeText={setPrimaryCrop}

                      placeholder={ui("Soybean / Onion / Cotton / Grapes")}

                      placeholderTextColor={colors.muted}

                      style={styles.input}

                    />

                  </View>



                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Gender")}</Text>

                    <View style={styles.chipRow}>

                      {(["male", "female"] as const).map((g) => (

                        <Pressable

                          key={g}

                          onPress={() => setGender(g)}

                          style={[styles.chip, gender === g && styles.chipActive]}

                        >

                          <Text style={[styles.chipText, gender === g && styles.chipTextActive]}>

                            {ui(g)}

                          </Text>

                        </Pressable>

                      ))}

                    </View>

                  </View>



                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Category")}</Text>

                    <View style={styles.chipRow}>

                      {(["general", "obc", "sc", "st"] as const).map((c) => (

                        <Pressable

                          key={c}

                          onPress={() => setCasteCategory(c)}

                          style={[styles.chip, casteCategory === c && styles.chipActive]}

                        >

                          <Text

                            style={[styles.chipText, casteCategory === c && styles.chipTextActive]}

                          >

                            {ui(c)}

                          </Text>

                        </Pressable>

                      ))}

                    </View>

                  </View>



                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Irrigation Source")}</Text>

                    <View style={styles.chipRow}>

                      {(["well", "canal", "drip", "rainfed"] as const).map((src) => (

                        <Pressable

                          key={src}

                          onPress={() => setIrrigation(src)}

                          style={[styles.chip, irrigation === src && styles.chipActive]}

                        >

                          <Text

                            style={[styles.chipText, irrigation === src && styles.chipTextActive]}

                          >

                            {ui(src)}

                          </Text>

                        </Pressable>

                      ))}

                    </View>

                  </View>



                  {error ? <Text style={styles.error}>{error}</Text> : null}



                  <ActionButton

                    title={busy ? ui("Registering in Supabase…") : ui("Register & Check My Schemes")}

                    icon="how-to-reg"

                    onPress={() => void handleRegisterFarmer()}

                  />

                </View>

              ) : (

                <View style={{ gap: 10 }}>

                  <Text style={styles.helperText}>

                    {ui("Enter your registered Mobile Number, Farmer Code, or Full Name, or tap a farmer account below.")}

                  </Text>

                  <View style={styles.field}>

                    <Text style={styles.label}>{ui("Mobile Number / Farmer Code / Name")}</Text>

                    <TextInput

                      value={identifier}

                      onChangeText={setIdentifier}

                      placeholder={ui("e.g. 9823011223 or FRM-MH-001")}

                      placeholderTextColor={colors.muted}

                      style={styles.input}

                    />

                  </View>

                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <ActionButton

                    title={busy ? ui("Signing in…") : ui("Sign In as Farmer")}

                    icon="login"

                    onPress={() => void handleFarmerSignIn()}

                  />



                  <Text style={[styles.label, { marginTop: 6 }]}>

                    {ui("Quick Demo Switch ({count} live in DB):").replace("{count}", String(farmersListQuery.data?.length ?? 0))}

                  </Text>

                  {farmersListQuery.isLoading ? (

                    <ActivityIndicator color={colors.leaf} />

                  ) : (

                    <View style={{ gap: 7 }}>

                      {(farmersListQuery.data ?? []).slice(0, 6).map((f) => (

                        <Pressable

                          key={f.id}

                          onPress={() => void handleFarmerSignIn(f.id)}

                          style={styles.quickFarmerRow}

                        >

                          <View style={{ flex: 1 }}>

                            <Text style={styles.quickFarmerName}>{f.fullName}</Text>

                            <Text style={styles.quickFarmerMeta}>

                              {f.farmerCode} · {f.district} · {f.crops.map((c) => c.cropName).join(", ")}

                            </Text>

                          </View>

                          <Pill tone="green">{ui("Sign In")}</Pill>

                        </Pressable>

                      ))}

                    </View>

                  )}

                </View>

              )}

            </SectionCard>

          ) : (

            <SectionCard style={{ gap: 12 }}>

              <View style={styles.adminBanner}>

                <Icon name="storage" size={22} color={colors.leaf} />

                <View style={{ flex: 1 }}>

                  <Text style={styles.adminBannerTitle}>{ui("Admin Database Console Only")}</Text>

                  <Text style={styles.adminBannerBody}>

                    {ui("Admins exclusively view and manage the live Supabase Farmers Database and Schemes Database (new farmer registrations appear here automatically).")}

                  </Text>

                </View>

              </View>



              <View style={styles.field}>

                <Text style={styles.label}>{ui("Admin Passcode")}</Text>

                <TextInput

                  value={adminPasscode}

                  onChangeText={setAdminPasscode}

                  placeholder={ui("Enter admin passcode (demo: admin123)")}

                  placeholderTextColor={colors.muted}

                  secureTextEntry

                  style={styles.input}

                />

                <Text style={styles.helperText}>{ui("Default demo admin passcode: admin123")}</Text>

              </View>



              {error ? <Text style={styles.error}>{error}</Text> : null}



              <ActionButton

                title={busy ? ui("Verifying…") : ui("Sign In as Admin")}

                icon="admin-panel-settings"

                onPress={() => void handleAdminSignIn()}

              />

            </SectionCard>

          )}

        </ScrollView>

      </KeyboardAvoidingView>

    </ScreenContainer>

  );

}



const styles = StyleSheet.create({

  flex: { flex: 1 },

  content: { padding: 18, paddingBottom: 34, gap: 14 },

  brandRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },

  brandLeft: { flexDirection: "row", alignItems: "center", gap: 10 },

  brandIcon: {

    width: 40,

    height: 40,

    borderRadius: 13,

    backgroundColor: colors.leaf,

    alignItems: "center",

    justifyContent: "center",

  },

  brandText: { color: colors.leaf, fontSize: 11, fontWeight: "900", letterSpacing: 0.7 },

  brandSub: { color: colors.muted, fontSize: 11, marginTop: 1 },

  eyebrow: { color: colors.leaf, fontSize: 11, fontWeight: "900", letterSpacing: 0.9, marginTop: 4 },

  title: { color: colors.ink, fontSize: 23, lineHeight: 28, fontWeight: "900" },

  body: { color: colors.muted, fontSize: 12, lineHeight: 18 },

  roleSwitch: { flexDirection: "row", gap: 9 },

  roleTab: {

    flex: 1,

    minHeight: 46,

    borderRadius: 14,

    borderWidth: 1,

    borderColor: colors.line,

    backgroundColor: colors.paper,

    flexDirection: "row",

    alignItems: "center",

    justifyContent: "center",

    gap: 7,

  },

  roleTabActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },

  roleText: { color: colors.ink, fontSize: 13, fontWeight: "800" },

  roleTextActive: { color: colors.paper },

  subTabs: { flexDirection: "row", gap: 6, backgroundColor: colors.surface, padding: 4, borderRadius: 12 },

  subTab: { flex: 1, minHeight: 36, borderRadius: 9, alignItems: "center", justifyContent: "center" },

  subTabActive: { backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },

  subTabText: { color: colors.muted, fontSize: 12, fontWeight: "800" },

  subTabTextActive: { color: colors.leaf },

  helperText: { color: colors.muted, fontSize: 11, lineHeight: 16 },

  field: { gap: 5 },

  label: { color: colors.ink, fontSize: 12, fontWeight: "800" },

  input: {

    minHeight: 44,

    paddingHorizontal: 13,

    borderRadius: 12,

    backgroundColor: colors.surface,

    borderWidth: 1,

    borderColor: colors.line,

    color: colors.ink,

    fontSize: 13,

  },

  twoCols: { flexDirection: "row", gap: 10 },

  col: { flex: 1 },

  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },

  chip: {

    paddingHorizontal: 11,

    paddingVertical: 7,

    borderRadius: 10,

    backgroundColor: colors.surface,

    borderWidth: 1,

    borderColor: colors.line,

  },

  chipActive: { backgroundColor: colors.mist, borderColor: colors.leaf },

  chipText: { color: colors.muted, fontSize: 11, fontWeight: "800" },

  chipTextActive: { color: colors.leaf },

  error: { color: colors.terracotta, fontSize: 12, fontWeight: "800" },

  quickFarmerRow: {

    flexDirection: "row",

    alignItems: "center",

    gap: 10,

    padding: 10,

    borderRadius: 12,

    backgroundColor: colors.surface,

    borderWidth: 1,

    borderColor: colors.line,

  },

  quickFarmerName: { color: colors.ink, fontSize: 13, fontWeight: "800" },

  quickFarmerMeta: { color: colors.muted, fontSize: 11, marginTop: 2 },

  adminBanner: {

    flexDirection: "row",

    gap: 10,

    alignItems: "flex-start",

    padding: 12,

    borderRadius: 12,

    backgroundColor: colors.mist,

    borderWidth: 1,

    borderColor: colors.line,

  },

  adminBannerTitle: { color: colors.leaf, fontSize: 13, fontWeight: "900" },

  adminBannerBody: { color: colors.ink, fontSize: 11, lineHeight: 16, marginTop: 2 },

});

