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
import { localizeUiText } from "@/constants/localization";
import { useApp } from "@/lib/app-context";
import { trpc } from "@/lib/trpc";

type DbViewTab = "farmers" | "schemes";

function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Renders every persisted field of a row so live field edits are immediately visible. */
function FieldLines({ row, skip }: { row: Record<string, unknown>; skip?: Set<string> }) {
  const entries = Object.entries(row)
    .filter(([key]) => !skip?.has(key))
    .sort(([a], [b]) => a.localeCompare(b));
  return (
    <View style={styles.expandedBody}>
      {entries.map(([key, value]) => (
        <Text key={key} style={styles.codeLine}>
          <Text style={styles.codeKey}>{key}: </Text>
          {formatFieldValue(value)}
        </Text>
      ))}
    </View>
  );
}

export default function AdminDatabaseConsole() {
  const router = useRouter();
  const {
    activeFarmerId,
    language,
    t,
    switchActiveFarmer,
    realtimeStatus,
    refreshAll,
    logoutRole,
    userRole,
  } = useApp();
  const ui = (text: string) => localizeUiText(text, language);

  const [activeTab, setActiveTab] = useState<DbViewTab>("farmers");
  const [query, setQuery] = useState("");
  const [expandedFarmerId, setExpandedFarmerId] = useState<number | null>(null);
  const [expandedSchemeId, setExpandedSchemeId] = useState<number | null>(null);

  const [addFarmerVisible, setAddFarmerVisible] = useState(false);
  const [newFarmerName, setNewFarmerName] = useState("");
  const [newFarmerMobile, setNewFarmerMobile] = useState("");
  const [newFarmerDistrict, setNewFarmerDistrict] = useState("Pune");
  const [newFarmerArea, setNewFarmerArea] = useState("1.5");
  const [newFarmerIncome, setNewFarmerIncome] = useState("120000");
  const [newFarmerCrop, setNewFarmerCrop] = useState("Soybean");
  const [formError, setFormError] = useState("");

  const overviewQuery = trpc.database.overview.useQuery(undefined, { refetchOnWindowFocus: true });
  const farmersQuery = trpc.farmers.list.useQuery(undefined, { refetchOnWindowFocus: true });
  const schemesQuery = trpc.schemes.list.useQuery(undefined, { refetchOnWindowFocus: true });
  const upsertFarmerMut = trpc.farmers.upsert.useMutation();
  const evaluateAllMut = trpc.eligibility.evaluateAll.useMutation();
  const crawlAllMut = (trpc.schemes as any).crawlAll.useMutation();
  const syncSupaMut = (trpc.database as any).syncFromSupabase.useMutation();
  const [crawlSummary, setCrawlSummary] = useState<string | null>(null);

  const farmers = farmersQuery.data ?? [];
  const schemes = schemesQuery.data ?? [];
  const data = overviewQuery.data;

  const filteredFarmers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return farmers;
    return farmers.filter((f) =>
      `${f.farmerCode} ${f.fullName} ${f.district} ${f.taluka ?? ""} ${f.casteCategory ?? ""} ${(f.crops ?? []).map((c) => c.cropName).join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  }, [farmers, query]);

  const filteredSchemes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return schemes;
    return schemes.filter((s) =>
      `${s.schemeCode} ${s.nameEn} ${s.jurisdiction} ${(s.categories ?? []).join(" ")} ${s.departmentName ?? ""}`
        .toLowerCase()
        .includes(q),
    );
  }, [schemes, query]);

  const handleCreateFarmer = async () => {
    setFormError("");
    if (!newFarmerName.trim() || !newFarmerDistrict.trim()) {
      setFormError(ui("Enter full name and district to register."));
      return;
    }
    try {
      const area = Number.parseFloat(newFarmerArea) || 1.5;
      const created = await upsertFarmerMut.mutateAsync({
        fullName: newFarmerName.trim(),
        mobileNumber: newFarmerMobile.trim() || undefined,
        district: newFarmerDistrict.trim(),
        state: "Maharashtra",
        annualIncomeInr: Number.parseFloat(newFarmerIncome) || 120000,
        totalAreaHa: area,
        crops: [
          {
            cropName: newFarmerCrop.trim() || "Soybean",
            season: "kharif",
            areaHa: area,
            isHorticulture: false,
            isOrganic: false,
          },
        ],
      });
      setAddFarmerVisible(false);
      setNewFarmerName("");
      setNewFarmerMobile("");
      await refreshAll();
      if (created?.id) await switchActiveFarmer(created.id);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : ui("Could not save farmer."));
    }
  };

  const handleRefresh = async () => {
    await Promise.all([
      overviewQuery.refetch(),
      farmersQuery.refetch(),
      schemesQuery.refetch(),
      refreshAll(),
    ]);
  };

  const storageLabel = data?.storage.provider ?? ui("loading");
  const mirror = data?.storage.supabaseMirror;

  return (
    <ScreenContainer safeAreaClassName="bg-[#FFFDF7]" containerClassName="bg-[#FFFDF7]">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnimatedEntrance>
          <TopBar
            title={ui(userRole === "admin" ? "Admin · Live Databases" : "Live Databases")}
            subtitle={`${ui("Storage")}: ${storageLabel} · ${data?.counts.schemes ?? schemes.length} ${t("schemes")} · ${data?.counts.farmers ?? farmers.length} ${ui("farmers")}`}
            right={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <RealtimePill status={realtimeStatus} />
                <LanguageButton />
                <Pressable
                  onPress={() => {
                    void logoutRole().then(() => router.replace("/login" as any));
                  }}
                  style={styles.signOutBtn}
                >
                  <Icon name="logout" size={14} color={colors.terracotta} />
                  <Text style={styles.signOutText}>{ui("Sign Out")}</Text>
                </Pressable>
              </View>
            }
          />
        </AnimatedEntrance>

        <AnimatedEntrance delay={60}>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{data?.counts.farmers ?? farmers.length}</Text>
              <Text style={styles.statLabel}>{ui("Farmers DB")}</Text>
              <Text style={styles.statSub}>{ui("Active ID")} #{activeFarmerId}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{data?.counts.schemes ?? schemes.length}</Text>
              <Text style={styles.statLabel}>{ui("Schemes DB")}</Text>
              <Text style={styles.statSub}>
                {data?.counts.documentTypes ?? 0} {ui("doc types")}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{data?.counts.farmerDocuments ?? 0}</Text>
              <Text style={styles.statLabel}>{ui("Vault Docs")}</Text>
              <Text style={styles.statSub}>
                {data?.realtime.supabase.walReady ? "WAL Live" : data?.storage.mode}
              </Text>
            </View>
          </View>

          {mirror ? (
            <View style={styles.syncNote}>
              <Icon name="sync" size={15} color={colors.leaf} />
              <Text style={styles.syncText}>
                {ui("Supabase mirror")}: {mirror.enabled ? (mirror.lastError ? mirror.lastError : "OK") : "off"} ·{" "}
                {mirror.lastSyncAt ? new Date(mirror.lastSyncAt).toLocaleTimeString() : "idle"}
              </Text>
            </View>
          ) : null}
        </AnimatedEntrance>

        <AnimatedEntrance delay={100}>
          <View style={styles.segmentWrap}>
            <Pressable
              onPress={() => setActiveTab("farmers")}
              style={[styles.segmentBtn, activeTab === "farmers" && styles.segmentBtnActive]}
            >
              <Icon name="people" size={17} color={activeTab === "farmers" ? colors.paper : colors.leaf} />
              <Text style={[styles.segmentText, activeTab === "farmers" && styles.segmentTextActive]}>
                {ui("Farmers Database")} ({farmers.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTab("schemes")}
              style={[styles.segmentBtn, activeTab === "schemes" && styles.segmentBtnActive]}
            >
              <Icon name="local-florist" size={17} color={activeTab === "schemes" ? colors.paper : colors.leaf} />
              <Text style={[styles.segmentText, activeTab === "schemes" && styles.segmentTextActive]}>
                {ui("Schemes Database")} ({schemes.length})
              </Text>
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Icon name="search" size={19} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={
                  activeTab === "farmers"
                    ? ui("Filter farmers by name, code, district, crop…")
                    : ui("Filter schemes by code, name, dept…")
                }
                placeholderTextColor={colors.muted}
                style={styles.searchInput}
              />
            </View>
            <Pressable onPress={() => void handleRefresh()} style={styles.iconAction}>
              <Icon name="refresh" size={19} color={colors.leaf} />
            </Pressable>
            <Pressable
              onPress={() => (activeTab === "farmers" ? setAddFarmerVisible(true) : setQuery(""))}
              style={styles.addBtn}
            >
              <Icon name={activeTab === "farmers" ? "person-add" : "search"} size={19} color={colors.paper} />
              <Text style={styles.addBtnText}>{ui(activeTab === "farmers" ? "Add" : "Clear")}</Text>
            </Pressable>
          </View>

          {activeTab === "farmers" ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  title={evaluateAllMut.isPending ? ui("Re-evaluating…") : ui("Re-evaluate All Farmers Live")}
                  icon="calculate"
                  compact
                  secondary
                  onPress={() => {
                    evaluateAllMut.mutate(undefined, { onSuccess: () => void refreshAll() });
                  }}
                />
              </View>
              <ActionButton
                title={syncSupaMut.isPending ? ui("Syncing…") : ui("Pull Supabase")}
                icon="cloud-download"
                compact
                secondary
                onPress={() => {
                  syncSupaMut.mutate(undefined, { onSuccess: () => void refreshAll() });
                }}
              />
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <ActionButton
                title={
                  crawlAllMut.isPending
                    ? ui("Crawling official portals…")
                    : ui("Crawl, Verify & Enrich All Schemes")
                }
                icon="travel-explore"
                compact
                secondary
                onPress={() => {
                  setCrawlSummary(null);
                  crawlAllMut.mutate(
                    { useLlmEnrichment: true, updateDatabase: true },
                    {
                      onSuccess: (rep: any) => {
                        setCrawlSummary(
                          `Crawled ${rep.totalSchemes} schemes in ${Math.round(rep.durationMs / 1000)}s: ${rep.verifiedCount} verified, ${rep.jsOrAuthWallCount} reachable, ${rep.enrichedSchemeCount} enriched in DB.`,
                        );
                        void refreshAll();
                      },
                      onError: (err: any) => {
                        setCrawlSummary(`Crawler error: ${err?.message || "Failed"}`);
                      },
                    },
                  );
                }}
              />
              {crawlSummary ? (
                <View style={styles.syncNote}>
                  <Icon name="verified" size={15} color={colors.leaf} />
                  <Text style={styles.syncText}>{crawlSummary}</Text>
                </View>
              ) : null}
            </View>
          )}
        </AnimatedEntrance>

        {activeTab === "farmers" ? (
          <AnimatedEntrance delay={140}>
            <SectionTitle
              eyebrow={ui("TABLE: farmers + farmer_documents")}
              title={`${filteredFarmers.length} ${ui("records")}`}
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
                          {isActive ? <Pill tone="green" icon="check-circle">{ui("ACTIVE")}</Pill> : null}
                          <Pill tone="purple">{ui(String(f.casteCategory ?? "").toLowerCase())}</Pill>
                        </View>
                        <Text style={styles.dbTitle}>{f.fullName}</Text>
                        <Text style={styles.dbMeta}>
                          {f.district}, {f.state} · {f.totalAreaHa} ha · ₹{(f.annualIncomeInr ?? 0).toLocaleString("en-IN")}/yr · {f.documents?.length ?? 0} docs
                        </Text>
                      </View>
                      <Icon name={isOpen ? "expand-less" : "expand-more"} size={22} color={colors.muted} />
                    </Pressable>

                    <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                      <View style={{ flex: 1 }}>
                        <ActionButton
                          title={ui(isActive ? "Currently Active Farmer" : "Switch & Evaluate Live")}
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
                      <>
                        <FieldLines row={f as unknown as Record<string, unknown>} skip={new Set(["documents"])} />
                        <Text style={styles.codeKey}>documents:</Text>
                        {(f.documents ?? []).map((d) => (
                          <Text key={d.id} style={styles.codeLine}>
                            {"  "}
                            {formatFieldValue(d)}
                          </Text>
                        ))}
                      </>
                    ) : null}
                  </SectionCard>
                );
              })}
            </View>
          </AnimatedEntrance>
        ) : (
          <AnimatedEntrance delay={140}>
            <SectionTitle eyebrow={ui("TABLE: schemes")} title={`${filteredSchemes.length} ${ui("records")}`} />
            <View style={{ gap: 10 }}>
              {filteredSchemes.map((s) => {
                const isOpen = expandedSchemeId === s.id;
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
                            {ui(s.verificationStatus)}
                          </Pill>
                        </View>
                        <Text style={styles.dbTitle}>{s.nameEn}</Text>
                        <Text style={styles.dbMeta}>
                          {s.departmentName} · {(s.requiredDocs ?? []).length} docs
                        </Text>
                      </View>
                      <Icon name={isOpen ? "expand-less" : "expand-more"} size={22} color={colors.muted} />
                    </Pressable>

                    {isOpen ? (
                      <>
                        <FieldLines row={s as unknown as Record<string, unknown>} />
                        <ActionButton
                          title={ui("Open Scheme Detail")}
                          icon="open-in-new"
                          compact
                          onPress={() => router.push(`/scheme/${s.slug}` as any)}
                        />
                      </>
                    ) : null}
                  </SectionCard>
                );
              })}
            </View>
          </AnimatedEntrance>
        )}
      </ScrollView>

      <Modal
        visible={addFarmerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddFarmerVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{ui("Add Farmer to Farmers Database")}</Text>
            <TextInput
              value={newFarmerName}
              onChangeText={setNewFarmerName}
              placeholder={ui("Full Name (e.g. Suresh Kulkarni)")}
              placeholderTextColor={colors.muted}
              style={styles.modalInput}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={newFarmerMobile}
                onChangeText={setNewFarmerMobile}
                placeholder={ui("Mobile Number")}
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                style={[styles.modalInput, { flex: 1 }]}
              />
              <TextInput
                value={newFarmerDistrict}
                onChangeText={setNewFarmerDistrict}
                placeholder={ui("District")}
                placeholderTextColor={colors.muted}
                style={[styles.modalInput, { flex: 1 }]}
              />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={newFarmerArea}
                onChangeText={setNewFarmerArea}
                placeholder={ui("Area (ha)")}
                keyboardType="numeric"
                style={[styles.modalInput, { flex: 1 }]}
              />
              <TextInput
                value={newFarmerIncome}
                onChangeText={setNewFarmerIncome}
                placeholder={ui("Income INR")}
                keyboardType="numeric"
                style={[styles.modalInput, { flex: 1 }]}
              />
            </View>
            <TextInput
              value={newFarmerCrop}
              onChangeText={setNewFarmerCrop}
              placeholder={ui("Primary Crop")}
              placeholderTextColor={colors.muted}
              style={styles.modalInput}
            />
            {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
            <ActionButton
              title={upsertFarmerMut.isPending ? ui("Saving…") : ui("Save Farmer & Switch Live")}
              icon="check"
              onPress={() => void handleCreateFarmer()}
            />
            <ActionButton title={ui("Cancel")} secondary onPress={() => setAddFarmerVisible(false)} />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 38, gap: 14 },
  signOutBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#FBEAE4",
    borderWidth: 1,
    borderColor: "#E8C5B8",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  signOutText: { color: colors.terracotta, fontSize: 11, fontWeight: "800" },
  statsGrid: { flexDirection: "row", gap: 9 },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  statValue: { color: colors.leaf, fontSize: 22, fontWeight: "900" },
  statLabel: { color: colors.ink, fontSize: 11, fontWeight: "800", marginTop: 2 },
  statSub: { color: colors.muted, fontSize: 9, marginTop: 2 },
  syncNote: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, paddingHorizontal: 4 },
  syncText: { color: colors.muted, fontSize: 10, fontWeight: "600", flex: 1 },
  segmentWrap: { flexDirection: "row", gap: 8, marginBottom: 10 },
  segmentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.mint,
  },
  segmentBtnActive: { backgroundColor: colors.leaf, borderColor: colors.leaf },
  segmentText: { color: colors.leaf, fontSize: 11, fontWeight: "900" },
  segmentTextActive: { color: colors.paper },
  searchRow: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 8 },
  searchBox: {
    height: 46,
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: "600" },
  iconAction: {
    height: 46,
    width: 46,
    borderRadius: 14,
    backgroundColor: colors.mist,
    borderWidth: 1,
    borderColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.leaf,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addBtnText: { color: colors.paper, fontSize: 12, fontWeight: "900" },
  dbCard: { padding: 14 },
  dbHeaderRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  dbTitle: { color: colors.ink, fontSize: 14, fontWeight: "900" },
  dbMeta: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  expandedBody: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 5,
  },
  codeLine: { color: colors.ink, fontSize: 10, fontFamily: "monospace", lineHeight: 15 },
  codeKey: { color: colors.leaf, fontWeight: "800" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(16, 49, 35, 0.56)", justifyContent: "center", padding: 20 },
  modalCard: { backgroundColor: colors.paper, borderRadius: 24, padding: 20, gap: 10 },
  modalTitle: { color: colors.ink, fontSize: 17, fontWeight: "900", marginBottom: 4 },
  modalInput: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontSize: 13,
  },
  errorText: { color: colors.terracotta, fontSize: 12, fontWeight: "700" },
});
