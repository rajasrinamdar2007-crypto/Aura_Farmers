import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";

import {
  ActionButton,
  AnimatedEntrance,
  colors,
  Icon,
  LanguageButton,
  Pill,
  RealtimePill,
  SectionCard,
  SectionTitle,
  TopBar,
} from "@/components/farmer-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

type DbViewTab = "schemes" | "farmers";

export default function DatabaseExplorerScreen() {
  const router = useRouter();
  const { activeFarmerId, switchActiveFarmer, realtimeStatus, lastSyncedAt, refreshAll, logoutRole, userRole } = useApp();
  const [activeTab, setActiveTab] = useState<DbViewTab>("schemes");
  const [query, setQuery] = useState("");
  const [expandedSchemeId, setExpandedSchemeId] = useState<number | null>(null);
  const [expandedFarmerId, setExpandedFarmerId] = useState<number | null>(null);

  // Add Farmer Modal
  const [addFarmerVisible, setAddFarmerVisible] = useState(false);
  const [newFarmerName, setNewFarmerName] = useState("");
  const [newFarmerDistrict, setNewFarmerDistrict] = useState("Pune");
  const [newFarmerArea, setNewFarmerArea] = useState("1.5");
  const [newFarmerCaste, setNewFarmerCaste] = useState("general");
  const [newFarmerIncome, setNewFarmerIncome] = useState("120000");
  const [newFarmerCrop, setNewFarmerCrop] = useState("Soybean");

  // Add Scheme Modal
  const [addSchemeVisible, setAddSchemeVisible] = useState(false);
  const [newSchemeCode, setNewSchemeCode] = useState("");
  const [newSchemeName, setNewSchemeName] = useState("");
  const [newSchemeJurisdiction, setNewSchemeJurisdiction] = useState<"central" | "state">("state");
  const [newSchemeSummary, setNewSchemeSummary] = useState("");

  const overviewQuery = trpc.database.overview.useQuery(undefined, {
    refetchOnWindowFocus: true,
  });

  const upsertFarmerMut = trpc.farmers.upsert.useMutation();
  const upsertSchemeMut = trpc.schemes.upsert.useMutation();

  const data = overviewQuery.data;

  const filteredSchemes = useMemo(() => {
    const list = data?.schemes ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((s) =>
      `${s.schemeCode} ${s.nameEn} ${s.jurisdiction} ${s.categories.join(" ")} ${s.departmentName ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [data?.schemes, query]);

  const filteredFarmers = useMemo(() => {
    const list = data?.farmers ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((f) =>
      `${f.farmerCode} ${f.fullName} ${f.district} ${f.taluka} ${f.casteCategory} ${f.crops.map((c) => c.cropName).join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  }, [data?.farmers, query]);

  const handleCreateFarmer = async () => {
    if (!newFarmerName.trim()) return;
    const created = await upsertFarmerMut.mutateAsync({
      fullName: newFarmerName.trim(),
      state: "Maharashtra",
      district: newFarmerDistrict.trim() || "Pune",
      totalAreaHa: Number.parseFloat(newFarmerArea) || 1.5,
      casteCategory: newFarmerCaste.trim().toLowerCase() || "general",
      annualIncomeInr: Number.parseFloat(newFarmerIncome) || 120000,
      hasPermanentWaterSource: true,
      isPmKisanBeneficiary: true,
      pmKisanEkycDone: true,
      crops: [
        {
          cropName: newFarmerCrop.trim() || "Soybean",
          season: "kharif",
          areaHa: Number.parseFloat(newFarmerArea) || 1.5,
          isHorticulture: false,
          isOrganic: false,
        },
      ],
    });
    setAddFarmerVisible(false);
    setNewFarmerName("");
    if (created?.id) await switchActiveFarmer(created.id);
    await refreshAll();
  };

  const handleCreateScheme = async () => {
    if (!newSchemeCode.trim() || !newSchemeName.trim() || !newSchemeSummary.trim()) return;
    await upsertSchemeMut.mutateAsync({
      schemeCode: newSchemeCode.trim().toUpperCase(),
      nameEn: newSchemeName.trim(),
      jurisdiction: newSchemeJurisdiction,
      summaryEn: newSchemeSummary.trim(),
      categories: ["income"],
    });
    setAddSchemeVisible(false);
    setNewSchemeCode("");
    setNewSchemeName("");
    setNewSchemeSummary("");
    await refreshAll();
  };

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance>
          <TopBar
            title={userRole === "admin" ? "Admin · Live Databases" : "Live Databases"}
            subtitle={`${data?.storage.mode ?? "loading"} · ${data?.counts.schemes ?? 0} schemes · ${data?.counts.farmers ?? 0} farmers · All fields realtime${lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString()}` : ""}`}
            right={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <RealtimePill status={realtimeStatus} />
                <LanguageButton />
                <Pressable
                  onPress={() => {
                    void logoutRole().then(() => router.replace("/login"));
                  }}
                  style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: "#FBEAE4", borderWidth: 1, borderColor: "#E8C5B8", flexDirection: "row", alignItems: "center", gap: 4 }}
                >
                  <Icon name="logout" size={14} color={colors.terracotta} />
                  <Text style={{ color: colors.terracotta, fontSize: 11, fontWeight: "800" }}>Sign Out</Text>
                </Pressable>
              </View>
            }
          />
        </AnimatedEntrance>

        <AnimatedEntrance delay={60}>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{data?.counts.schemes ?? 30}</Text>
              <Text style={styles.statLabel}>Schemes DB</Text>
              <Text style={styles.statSub}>
                {data?.counts.centralSchemes ?? 16} Central · {data?.counts.stateSchemes ?? 14} MH
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{data?.counts.farmers ?? 4}</Text>
              <Text style={styles.statLabel}>Farmers DB</Text>
              <Text style={styles.statSub}>
                Active ID #{activeFarmerId}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{data?.counts.documentTypes ?? 17}</Text>
              <Text style={styles.statLabel}>Doc Types</Text>
              <Text style={styles.statSub}>{data?.counts.portals ?? 5} portals</Text>
            </View>
          </View>
        </AnimatedEntrance>

        <AnimatedEntrance delay={100}>
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setActiveTab("schemes")}
              style={[styles.segmentBtn, activeTab === "schemes" && styles.segmentBtnActive]}
            >
              <Icon
                name="local-florist"
                size={17}
                color={activeTab === "schemes" ? colors.paper : colors.leaf}
              />
              <Text style={[styles.segmentText, activeTab === "schemes" && styles.segmentTextActive]}>
                Schemes Database ({data?.counts.schemes ?? 0})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTab("farmers")}
              style={[styles.segmentBtn, activeTab === "farmers" && styles.segmentBtnActive]}
            >
              <Icon
                name="people"
                size={17}
                color={activeTab === "farmers" ? colors.paper : colors.leaf}
              />
              <Text style={[styles.segmentText, activeTab === "farmers" && styles.segmentTextActive]}>
                Farmers Database ({data?.counts.farmers ?? 0})
              </Text>
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <View style={[styles.searchBox, { flex: 1 }]}>
              <Icon name="search" size={19} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={
                  activeTab === "schemes"
                    ? "Filter schemes table by code, name, dept…"
                    : "Filter farmers table by name, code, district, crop…"
                }
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
              />
            </View>
            <Pressable
              onPress={() =>
                activeTab === "schemes" ? setAddSchemeVisible(true) : setAddFarmerVisible(true)
              }
              style={styles.addBtn}
            >
              <Icon name="add" size={20} color={colors.paper} />
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        </AnimatedEntrance>

        {activeTab === "schemes" ? (
          <AnimatedEntrance delay={140}>
            <SectionTitle
              eyebrow="TABLE: schemes"
              title={`${filteredSchemes.length} records`}
            />
            <View style={{ gap: 10 }}>
              {filteredSchemes.map((s) => {
                const isOpen = expandedSchemeId === s.id;
                const ruleCount = (s.ruleTree?.rules?.length ?? 0) +
                  (s.ruleTree?.children?.reduce((acc, c) => acc + (c.rules?.length ?? 0), 0) ?? 0);
                return (
                  <SectionCard key={s.id} style={styles.dbCard}>
                    <Pressable
                      onPress={() => setExpandedSchemeId(isOpen ? null : s.id)}
                      style={styles.dbHeaderRow}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <Pill tone={s.jurisdiction === "state" ? "terracotta" : "green"}>
                            #{s.id} · {s.schemeCode}
                          </Pill>
                          <Pill tone={s.verificationStatus === "verified" ? "blue" : "yellow"}>
                            {s.verificationStatus}
                          </Pill>
                        </View>
                        <Text style={styles.dbTitle}>{s.nameEn}</Text>
                        <Text style={styles.dbMeta}>
                          {s.departmentName} · {s.requiredDocs.length} docs · {ruleCount} rules
                        </Text>
                      </View>
                      <Icon name={isOpen ? "expand-less" : "expand-more"} size={22} color={colors.muted} />
                    </Pressable>

                    {isOpen ? (
                      <View style={styles.expandedBody}>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 4 }}>
                          <Pressable
                            onPress={() => {
                              void upsertSchemeMut
                                .mutateAsync({
                                  id: s.id,
                                  schemeCode: s.schemeCode,
                                  nameEn: s.nameEn,
                                  jurisdiction: s.jurisdiction,
                                  summaryEn: s.summaryEn,
                                  categories: s.categories,
                                  isActive: !s.isActive,
                                })
                                .then(() => refreshAll());
                            }}
                            style={[styles.filterChip, s.isActive && styles.filterChipActive]}
                          >
                            <Text style={[styles.filterText, s.isActive && styles.filterTextActive]}>
                              isActive: {String(s.isActive)} (tap to toggle realtime)
                            </Text>
                          </Pressable>
                        </View>
                        {Object.entries(s)
                          .filter(([k]) => !["requiredDocs", "ruleTree", "eligibilityCriteria", "exclusionCriteria"].includes(k))
                          .map(([key, val]) => (
                            <Text key={key} style={styles.codeLine}>
                              {key}: {typeof val === "object" ? JSON.stringify(val) : String(val ?? "null")}
                            </Text>
                          ))}
                        <Text style={styles.codeLine}>
                          requiredDocs ({s.requiredDocs.length}): {s.requiredDocs.map((d) => `${d.code}(${d.isMandatory ? "M" : "O"})`).join(", ")}
                        </Text>
                        <Text style={styles.codeLine}>
                          ruleTree ({s.ruleTree.logicalOperator}): {s.ruleTree.groupName}
                        </Text>
                        {(s.ruleTree.rules ?? []).map((r) => (
                          <Text key={r.ruleCode} style={styles.ruleSpecLine}>
                            • [{r.ruleCode}] {r.fieldPath} {r.operator} {JSON.stringify(r.expectedValue)}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </SectionCard>
                );
              })}
            </View>
          </AnimatedEntrance>
        ) : (
          <AnimatedEntrance delay={140}>
            <SectionTitle
              eyebrow="TABLE: farmers + farmer_documents"
              title={`${filteredFarmers.length} records`}
            />
            <View style={{ gap: 10 }}>
              {filteredFarmers.map((f) => {
                const isActive = f.id === activeFarmerId;
                const isOpen = expandedFarmerId === f.id;
                return (
                  <SectionCard
                    key={f.id}
                    style={[styles.dbCard, isActive && { borderColor: colors.leaf, borderWidth: 2 }]}
                  >
                    <Pressable
                      onPress={() => setExpandedFarmerId(isOpen ? null : f.id)}
                      style={styles.dbHeaderRow}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <Pill tone={isActive ? "green" : "yellow"}>
                            #{f.id} · {f.farmerCode}
                          </Pill>
                          {isActive ? <Pill tone="green" icon="check-circle">ACTIVE</Pill> : null}
                          <Pill tone="purple">{f.casteCategory.toUpperCase()}</Pill>
                        </View>
                        <Text style={styles.dbTitle}>{f.fullName}</Text>
                        <Text style={styles.dbMeta}>
                          {f.district}, {f.state} · {f.totalAreaHa} ha · ₹{f.annualIncomeInr.toLocaleString("en-IN")}/yr · {f.documents.length} docs
                        </Text>
                      </View>
                      <Icon name={isOpen ? "expand-less" : "expand-more"} size={22} color={colors.muted} />
                    </Pressable>

                    <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                      <View style={{ flex: 1 }}>
                        <ActionButton
                          title={isActive ? "Currently Active Farmer" : "Switch & Evaluate Live"}
                          icon={isActive ? "check-circle" : "swap-horiz"}
                          compact
                          secondary={isActive}
                          onPress={() => {
                            if (!isActive) void switchActiveFarmer(f.id);
                          }}
                        />
                      </View>
                    </View>

                    {isOpen ? (
                      <View style={styles.expandedBody}>
                        <Text style={[styles.codeLine, { fontWeight: "700", color: colors.leaf }]}>
                          Live Boolean Field Toggles (syncs Supabase Postgres immediately):
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                          {([
                            ["isPmKisanBeneficiary", "PM-KISAN"],
                            ["pmKisanEkycDone", "eKYC"],
                            ["isPocraVillage", "PoCRA"],
                            ["isForestBufferVillage", "Forest"],
                            ["isShgMember", "SHG"],
                            ["hasMsedclAgriConnection", "MSEDCL"],
                            ["hasPermanentWaterSource", "PermWater"],
                            ["bplFlag", "BPL"],
                            ["hasAadhaar", "Aadhaar"],
                            ["hasLandRecord", "7/12"],
                            ["isIncomeTaxPayer", "TaxPayer"],
                            ["isGovtEmployee", "GovtEmp"],
                          ] as const).map(([fieldKey, label]) => {
                            const active = Boolean(f[fieldKey]);
                            return (
                              <Pressable
                                key={fieldKey}
                                onPress={() => {
                                  void upsertFarmerMut
                                    .mutateAsync({
                                      id: f.id,
                                      fullName: f.fullName,
                                      state: f.state,
                                      district: f.district,
                                      [fieldKey]: !active,
                                    })
                                    .then(() => refreshAll());
                                }}
                                style={[styles.filterChip, active && styles.filterChipActive]}
                              >
                                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                                  {label}: {active ? "YES" : "NO"}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        {Object.entries(f)
                          .filter(([k]) => !["documents", "crops"].includes(k))
                          .map(([key, val]) => (
                            <Text key={key} style={styles.codeLine}>
                              {key}: {typeof val === "object" ? JSON.stringify(val) : String(val ?? "null")}
                            </Text>
                          ))}
                        <Text style={styles.codeLine}>
                          crops: {f.crops.map((c) => `${c.cropName} (${c.season}, ${c.areaHa} ha)`).join(", ")}
                        </Text>
                        <Text style={styles.codeLine}>
                          docs: {f.documents.map((d) => `${d.documentTypeCode}:${d.availabilityStatus}`).join(", ")}
                        </Text>
                      </View>
                    ) : null}
                  </SectionCard>
                );
              })}
            </View>
          </AnimatedEntrance>
        )}
      </ScrollView>

      {/* Add Farmer Modal */}
      <Modal visible={addFarmerVisible} transparent animationType="slide" onRequestClose={() => setAddFarmerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Farmer to Farmers Database</Text>
            <TextInput
              value={newFarmerName}
              onChangeText={setNewFarmerName}
              placeholder="Full Name (e.g. Suresh Kulkarni)"
              placeholderTextColor={colors.muted}
              style={styles.modalInput}
            />
            <TextInput
              value={newFarmerDistrict}
              onChangeText={setNewFarmerDistrict}
              placeholder="District (e.g. Pune, Nashik, Yavatmal, Ratnagiri)"
              placeholderTextColor={colors.muted}
              style={styles.modalInput}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={newFarmerArea}
                onChangeText={setNewFarmerArea}
                placeholder="Area (ha)"
                keyboardType="numeric"
                style={[styles.modalInput, { flex: 1 }]}
              />
              <TextInput
                value={newFarmerCaste}
                onChangeText={setNewFarmerCaste}
                placeholder="Caste (general/obc/sc/st)"
                style={[styles.modalInput, { flex: 1 }]}
              />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={newFarmerIncome}
                onChangeText={setNewFarmerIncome}
                placeholder="Income INR"
                keyboardType="numeric"
                style={[styles.modalInput, { flex: 1 }]}
              />
              <TextInput
                value={newFarmerCrop}
                onChangeText={setNewFarmerCrop}
                placeholder="Primary Crop"
                style={[styles.modalInput, { flex: 1 }]}
              />
            </View>
            <ActionButton title="Save Farmer & Switch Live" icon="check" onPress={() => void handleCreateFarmer()} />
            <ActionButton title="Cancel" secondary onPress={() => setAddFarmerVisible(false)} />
          </View>
        </View>
      </Modal>

      {/* Add Scheme Modal */}
      <Modal visible={addSchemeVisible} transparent animationType="slide" onRequestClose={() => setAddSchemeVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Scheme to Schemes Database</Text>
            <TextInput
              value={newSchemeCode}
              onChangeText={setNewSchemeCode}
              placeholder="Scheme Code (e.g. MH-DRIP-BONUS)"
              placeholderTextColor={colors.muted}
              style={styles.modalInput}
            />
            <TextInput
              value={newSchemeName}
              onChangeText={setNewSchemeName}
              placeholder="Scheme Name"
              placeholderTextColor={colors.muted}
              style={styles.modalInput}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["state", "central"] as const).map((j) => (
                <Pressable
                  key={j}
                  onPress={() => setNewSchemeJurisdiction(j)}
                  style={[styles.filterChip, newSchemeJurisdiction === j && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, newSchemeJurisdiction === j && styles.filterTextActive]}>
                    {j.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={newSchemeSummary}
              onChangeText={setNewSchemeSummary}
              placeholder="Summary & benefit description"
              placeholderTextColor={colors.muted}
              multiline
              style={[styles.modalInput, { minHeight: 74 }]}
            />
            <ActionButton title="Save Scheme to DB" icon="check" onPress={() => void handleCreateScheme()} />
            <ActionButton title="Cancel" secondary onPress={() => setAddSchemeVisible(false)} />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 16 },
  statsGrid: { flexDirection: "row", gap: 9 },
  statCard: { flex: 1, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12 },
  statValue: { color: colors.leaf, fontSize: 22, fontWeight: "900" },
  statLabel: { color: colors.ink, fontSize: 11, fontWeight: "800", marginTop: 2 },
  statSub: { color: colors.muted, fontSize: 9, marginTop: 2 },
  segmentWrap: { flexDirection: "row", gap: 8, marginBottom: 10 },
  segmentBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: colors.mist, borderWidth: 1, borderColor: colors.mint },
  segmentBtnActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  segmentText: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  segmentTextActive: { color: colors.paper },
  searchRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  searchBox: { height: 46, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 8 },
  searchInput: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: "600" },
  addBtn: { height: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.leaf, flexDirection: "row", alignItems: "center", gap: 4 },
  addBtnText: { color: colors.paper, fontSize: 12, fontWeight: "900" },
  dbCard: { padding: 14 },
  dbHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  dbTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  dbMeta: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  expandedBody: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, gap: 5 },
  codeLine: { color: colors.ink, fontSize: 11, fontFamily: "monospace", lineHeight: 16 },
  ruleSpecLine: { color: colors.leaf, fontSize: 10, fontFamily: "monospace", marginLeft: 6 },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(16, 49, 35, 0.56)", justifyContent: "center", padding: 20 },
  modalCard: { backgroundColor: colors.paper, borderRadius: 24, padding: 20, gap: 10 },
  modalTitle: { color: colors.ink, fontSize: 17, fontWeight: "900", marginBottom: 4 },
  modalInput: { minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, color: colors.ink, fontSize: 13 },
  filterChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  filterChipActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  filterText: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  filterTextActive: { color: colors.paper },
});
