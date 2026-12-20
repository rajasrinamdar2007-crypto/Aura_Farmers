import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { File } from "expo-file-system";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";

import {
  copy,
  farmerProfile as demoProfile,
  schemes as fallbackSchemes,
  type FarmerDocument,
  type FarmerProfile,
  type Language,
} from "@/constants/app-data";
import { trpc } from "@/lib/trpc";
import { useRealtimeSync, type RealtimeStatus } from "@/lib/use-realtime";
import type { RankedSchemeEvaluation } from "../../backend/shared/farmerTypes";

export type ExtendedFarmerProfile = FarmerProfile & {
  id?: number;
  farmerCode?: string;
  gender?: string;
  dateOfBirth?: string | null;
  farmerCategory?: string;
  casteCategory?: string;
  annualIncomeInr?: number;
  totalAreaHa?: number;
  taluka?: string;
  village?: string;
  surveyNumber?: string;
  gatNumber?: string;
  bankName?: string;
  hasPermanentWaterSource?: boolean;
  isPmKisanBeneficiary?: boolean;
  pmKisanEkycDone?: boolean;
  isShgMember?: boolean;
  isPocraVillage?: boolean;
  isForestBufferVillage?: boolean;
  hasMsedclAgriConnection?: boolean;
  msedclPumpHp?: number | null;
  isKonkanDivision?: boolean;
};

type EvaluationSummary = {
  totalSchemes: number;
  likelyEligibleCount: number;
  documentsIncompleteCount: number;
  needsMoreInfoCount: number;
  needsVerificationCount: number;
  notEligibleCount: number;
  schemeInactiveCount: number;
  avgReadinessPct: number;
};

type AppContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: keyof (typeof copy)["English"]) => string;
  tutorialVisible: boolean;
  dismissTutorial: () => void;
  activeFarmerId: number;
  switchActiveFarmer: (farmerId: number) => Promise<void>;
  farmerProfile: ExtendedFarmerProfile;
  userRole: "farmer" | "admin" | null;
  profileLoaded: boolean;
  hasTestLogin: boolean;
  loginAsFarmer: (farmerId: number) => Promise<void>;
  loginAsAdmin: () => Promise<void>;
  logoutRole: () => Promise<void>;
  registerNewFarmer: (profile: ExtendedFarmerProfile) => Promise<number | null>;
  saveFarmerProfile: (profile: ExtendedFarmerProfile) => Promise<void>;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  assistantInitialQuery: string;
  openAssistantWithQuery: (query?: string) => void;
  farmerDocuments: FarmerDocument[];
  addFarmerDocument: (document: FarmerDocument, docTypeCode?: string) => Promise<void>;
  removeFarmerDocument: (id: string, docTypeCode?: string) => Promise<void>;
  toggleDbDocument: (
    documentTypeCode: string,
    availabilityStatus: "AVAILABLE" | "MISSING",
  ) => Promise<void>;
  rankedSchemes: RankedSchemeEvaluation[];
  evaluationSummary: EvaluationSummary;
  dbDocStatuses: Record<
    string,
    {
      availabilityStatus: "AVAILABLE" | "MISSING" | "EXPIRED" | "NEEDS_VERIFICATION";
      verificationStatus: "verified" | "pending" | "rejected";
      fileName: string | null;
    }
  >;
  realtimeStatus: RealtimeStatus;
  lastSyncedAt: number | null;
  isEvaluating: boolean;
  refreshAll: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

function mapDocCategoryToCode(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("aadhaar")) return "AADHAAR";
  if (lower.includes("7/12") || lower.includes("land")) return "LAND_7_12";
  if (lower.includes("8-a") || lower.includes("8a")) return "LAND_8_A";
  if (lower.includes("bank") || lower.includes("passbook")) return "BANK_PASSBOOK";
  if (lower.includes("caste")) return "CASTE_CERTIFICATE";
  if (lower.includes("income")) return "INCOME_CERTIFICATE";
  if (lower.includes("electricity") || lower.includes("bill")) return "ELECTRICITY_BILL";
  if (lower.includes("water") || lower.includes("well")) return "WATER_SOURCE_PROOF";
  if (lower.includes("crop") || lower.includes("sowing")) return "CROP_SOWING_DECLARATION";
  if (lower.includes("vendor") || lower.includes("quotation")) return "VENDOR_QUOTATION";
  if (lower.includes("shg")) return "SHG_REGISTRATION";
  if (lower.includes("fpo")) return "FPO_REGISTRATION";
  if (lower.includes("gram sabha")) return "GRAM_SABHA_RECOMMENDATION";
  if (lower.includes("hami") || lower.includes("affidavit")) return "AFFIDAVIT_HAMI_PATRA";
  if (lower.includes("residence") || lower.includes("domicile")) return "RESIDENCE_CERTIFICATE";
  if (lower.includes("ferafar") || lower.includes("6-c")) return "FERAFAR_6C";
  if (lower.includes("accident") || lower.includes("dawa")) return "ACCIDENT_CLAIM_DAWA_ARJ";
  return category.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
}

function mapFallbackRanked(): RankedSchemeEvaluation[] {
  return fallbackSchemes.map((s, idx) => ({
    farmerId: 1,
    schemeId: idx + 1,
    schemeCode: s.id.toUpperCase(),
    slug: s.id,
    schemeNameEn: s.name,
    schemeNameHi: (s as any).localizedName?.["?????"] ?? null,
    schemeNameMr: (s as any).localizedName?.["?????"] ?? null,
    jurisdiction: (s as any).scope === "Maharashtra" ? "state" : "central",
    categories: [String((s as any).category ?? "general").toLowerCase()],
    tag: (s as any).tag ?? "",
    accent: (s as any).accent ?? "#2F7654",
    primaryPortalUrl: (s as any).url ?? "",
    helpLine: (s as any).helpLine ?? "",
    helpLineNote: (s as any).helpLineNote ?? "",
    howToApply: (s as any).routeNote ?? "",
    benefitDescriptionEn: (s as any).benefit ?? "",
    eligibilitySummary: (s as any).eligibility ?? "",
    eligibilityStatus: idx < 3 ? "LIKELY_ELIGIBLE" : "DOCUMENTS_INCOMPLETE",
    confidenceScore: 0.85,
    rankScore: Math.max(40, 92 - idx * 2),
    rankPosition: idx + 1,
    documentReadinessPct: Math.round((((s as any).ready ?? 0) / Math.max(1, ((s as any).documents?.length ?? 1))) * 100),
    scoreBreakdown: {
      eligibilityTierPts: idx < 3 ? 50 : 36,
      confidenceAndRulesPts: 12,
      documentReadinessPts: 10,
      financialBenefitPts: 7,
      farmContextAffinityPts: 7,
    },
    passedRules: [],
    failedRules: [],
    unknownRules: [],
    missingInfo: [],
    missingDocuments: [],
    documentChecklist: [],
    verificationWarnings: [],
    explanationEn: (s as any).eligibility ?? "",
    explanationHi: (s as any).eligibility ?? "",
    explanationMr: (s as any).eligibility ?? "",
    evaluatedAt: new Date().toISOString(),
  })) as RankedSchemeEvaluation[];
}

export function AppProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<Language>("English");
  const [tutorialVisible, setTutorialVisible] = useState(true);
  const [activeFarmerId, setActiveFarmerId] = useState<number>(1);
  const [localProfile, setLocalProfile] = useState<ExtendedFarmerProfile>(demoProfile as ExtendedFarmerProfile);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [hasTestLogin, setHasTestLogin] = useState(false);
  const [userRole, setUserRole] = useState<"farmer" | "admin" | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInitialQuery, setAssistantInitialQuery] = useState("");
  const [farmerDocuments, setFarmerDocuments] = useState<FarmerDocument[]>([]);

  const utils = trpc.useUtils();

  const evalQuery = trpc.eligibility.getMatches.useQuery(
    { farmerId: activeFarmerId },
    { refetchOnWindowFocus: true, staleTime: 2000, retry: 0 },
  );

  const upsertFarmerMut = trpc.farmers.upsert.useMutation();
  const setDocMut = trpc.vault.setDocument.useMutation();

  const refreshAll = useCallback(async () => {
    await Promise.all([
      utils.eligibility.getMatches.invalidate().catch(() => {}),
      utils.farmers.list.invalidate().catch(() => {}),
      utils.schemes.list.invalidate().catch(() => {}),
      utils.database.overview.invalidate().catch(() => {}),
      utils.autofill.getBundle.invalidate().catch(() => {}),
      utils.autofill.listApplications.invalidate().catch(() => {}),
    ]);
  }, [utils]);

  const handleRealtimeEvent = useCallback(() => {
    void refreshAll();
  }, [refreshAll]);

  const { status: realtimeStatus, lastEventAt } = useRealtimeSync(handleRealtimeEvent);

  useEffect(() => {
    void AsyncStorage.multiGet([
      "farmer-assistant-language",
      "farmer-assistant-tutorial",
      "farmer-assistant-profile",
      "farmer-assistant-test-login",
      "farmer-assistant-documents",
      "farmer-assistant-active-farmer-id",
      "farmer-assistant-user-role",
    ]).then(async (entries) => {
      const map = new Map(entries);
      const savedLanguage = map.get("farmer-assistant-language") as Language | null;
      if (savedLanguage && savedLanguage in copy) setLanguageState(savedLanguage);
      if (map.get("farmer-assistant-tutorial") === "done") setTutorialVisible(false);
      const savedId = Number(map.get("farmer-assistant-active-farmer-id"));
      if (Number.isFinite(savedId) && savedId > 0) setActiveFarmerId(savedId);
      const savedRole = map.get("farmer-assistant-user-role");
      if (savedRole === "farmer" || savedRole === "admin") {
        setUserRole(savedRole);
        // Admin role still requires explicit login on launch
      }

      const profileRaw = map.get("farmer-assistant-profile");
      if (profileRaw) {
        try {
          const storedProfile = JSON.parse(profileRaw) as ExtendedFarmerProfile;
          const secureValues = await SecureStore.getItemAsync("farmer-assistant-sensitive-profile");
          setLocalProfile({
            ...(demoProfile as ExtendedFarmerProfile),
            ...storedProfile,
            ...(secureValues
              ? (JSON.parse(secureValues) as Partial<ExtendedFarmerProfile>)
              : { mobileNumber: storedProfile.mobileNumber ?? "" }),
          });
        } catch {
          setLocalProfile(demoProfile as ExtendedFarmerProfile);
        }
      }

      const docsRaw = map.get("farmer-assistant-documents");
      if (docsRaw) {
        try { setFarmerDocuments(JSON.parse(docsRaw) as FarmerDocument[]); } catch { setFarmerDocuments([]); }
      }
      // Require explicit login/register on app launch
    }).catch(() => {
      setLocalProfile(demoProfile as ExtendedFarmerProfile);
    }).finally(() => {
      setProfileLoaded(true);
    });
  }, []);

  const setLanguage = (nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    void AsyncStorage.setItem("farmer-assistant-language", nextLanguage);
  };

  const dismissTutorial = () => {
    setTutorialVisible(false);
    void AsyncStorage.setItem("farmer-assistant-tutorial", "done");
  };

  const openAssistantWithQuery = (query?: string) => {
    setAssistantInitialQuery(query?.trim() ?? "");
    setAssistantOpen(true);
  };

  const switchActiveFarmer = async (farmerId: number) => {
    setActiveFarmerId(farmerId);
    await AsyncStorage.setItem("farmer-assistant-active-farmer-id", String(farmerId));
    setHasTestLogin(true);
    await refreshAll();
  };

  const loginAsFarmer = async (farmerId: number) => {
    await AsyncStorage.multiSet([
      ["farmer-assistant-user-role", "farmer"],
      ["farmer-assistant-test-login", "done"],
      ["farmer-assistant-active-farmer-id", String(farmerId)],
    ]);
    setUserRole("farmer");
    setHasTestLogin(true);
    await switchActiveFarmer(farmerId);
  };

  const loginAsAdmin = async () => {
    await AsyncStorage.multiSet([
      ["farmer-assistant-user-role", "admin"],
      ["farmer-assistant-test-login", "done"],
    ]);
    setUserRole("admin");
    setHasTestLogin(true);
  };

  const logoutRole = async () => {
    await AsyncStorage.multiRemove([
      "farmer-assistant-user-role",
      "farmer-assistant-test-login",
      "farmer-assistant-active-farmer-id",
    ]);
    setUserRole(null);
    setHasTestLogin(false);
    setActiveFarmerId(1);
  };

  const saveFarmerProfile = async (profile: ExtendedFarmerProfile) => {
    const { mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode, ...nonSensitiveProfile } = profile;
    await AsyncStorage.multiSet([
      ["farmer-assistant-profile", JSON.stringify(nonSensitiveProfile)],
      ["farmer-assistant-test-login", "done"],
    ]);
    await SecureStore.setItemAsync(
      "farmer-assistant-sensitive-profile",
      JSON.stringify({ mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode }),
    );
    setLocalProfile(profile);
    setHasTestLogin(true);

    try {
      const isUuid = typeof profile.id === "string" && /^[0-9a-f]{8}-/i.test(String(profile.id));
      const result = await upsertFarmerMut.mutateAsync({
        id: isUuid ? undefined : (typeof profile.id === "number" ? profile.id : activeFarmerId),
        fullName: profile.fullName,
        mobileNumber: profile.mobileNumber,
        district: profile.district,
        state: profile.state,
        taluka: (profile as any).taluka,
        village: (profile as any).village,
        preferredLanguage: language === "हिंदी" ? "hi" : language === "मराठी" ? "mr" : "en",
        farmerCategory: (profile as any).farmerCategory ?? "small",
        casteCategory: (profile as any).casteCategory ?? "open",
        annualIncomeInr: (profile as any).annualIncomeInr ?? 0,
        totalAreaHa: (profile as any).totalAreaHa ?? (profile.landBand === "<1 acre" ? 0.3 : profile.landBand === "1-2 acres" ? 0.7 : profile.landBand === "2-5 acres" ? 1.5 : 3),
        isKonkanDivision: (profile as any).isKonkanDivision ?? false,
        isPocraVillage: (profile as any).isPocraVillage ?? false,
        isForestBufferVillage: (profile as any).isForestBufferVillage ?? false,
        crops: (profile.crops ?? []).map((name) => ({ cropName: name, season: "kharif", areaHa: 0.5, isHorticulture: false, isOrganic: false })),
      });
      if (result?.id) {
        setActiveFarmerId(result.id);
        setLocalProfile((prev) => ({ ...prev, id: result.id, farmerCode: (result as any).farmerCode }));
        await AsyncStorage.setItem("farmer-assistant-active-farmer-id", String(result.id));
      }
      await refreshAll();
    } catch (e) {
      console.warn("[app-context] DB sync failed, local profile saved:", e);
    }
  };

  const registerNewFarmer = async (profile: ExtendedFarmerProfile): Promise<number | null> => {
    const { mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode, ...nonSensitiveProfile } = profile;
    await AsyncStorage.multiSet([
      ["farmer-assistant-profile", JSON.stringify(nonSensitiveProfile)],
      ["farmer-assistant-test-login", "done"],
      ["farmer-assistant-user-role", "farmer"],
    ]);
    await SecureStore.setItemAsync(
      "farmer-assistant-sensitive-profile",
      JSON.stringify({ mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode }),
    );
    try {
      const result = await upsertFarmerMut.mutateAsync({
        fullName: profile.fullName,
        mobileNumber: profile.mobileNumber,
        district: profile.district,
        state: profile.state,
        taluka: (profile as any).taluka,
        village: (profile as any).village,
        preferredLanguage: language === "हिंदी" ? "hi" : language === "मराठी" ? "mr" : "en",
        farmerCategory: (profile as any).farmerCategory ?? "small",
        casteCategory: (profile as any).casteCategory ?? "open",
        annualIncomeInr: (profile as any).annualIncomeInr ?? 0,
        totalAreaHa: (profile as any).totalAreaHa ?? (profile.landBand === "<1 acre" ? 0.3 : profile.landBand === "1-2 acres" ? 0.7 : profile.landBand === "2-5 acres" ? 1.5 : 3),
        isKonkanDivision: (profile as any).isKonkanDivision ?? false,
        isPocraVillage: (profile as any).isPocraVillage ?? false,
        isForestBufferVillage: (profile as any).isForestBufferVillage ?? false,
        crops: (profile.crops ?? []).map((name) => ({ cropName: name, season: "kharif", areaHa: 0.5, isHorticulture: false, isOrganic: false })),
      });
      const newId = result?.id ?? null;
      if (newId) {
        setActiveFarmerId(newId);
        setLocalProfile({ ...profile, id: newId, farmerCode: (result as any).farmerCode });
        setUserRole("farmer");
        setHasTestLogin(true);
        await AsyncStorage.setItem("farmer-assistant-active-farmer-id", String(newId));
        await refreshAll();
        return newId;
      }
    } catch (e) {
      console.warn("[app-context] register failed:", e);
    }
    setLocalProfile(profile);
    setUserRole("farmer");
    setHasTestLogin(true);
    return null;
  };

  const addFarmerDocument = async (document: FarmerDocument, docTypeCode?: string) => {
    const next = [...farmerDocuments, document];
    await AsyncStorage.setItem("farmer-assistant-documents", JSON.stringify(next));
    setFarmerDocuments(next);
    const code = docTypeCode ?? mapDocCategoryToCode(document.category);
    try {
      await setDocMut.mutateAsync({
        farmerId: activeFarmerId,
        documentTypeCode: code,
        availabilityStatus: "AVAILABLE",
        verificationStatus: "pending",
        fileName: document.name,
        fileUri: document.uri,
        mimeType: document.mimeType,
        sizeBytes: document.size,
      });
      await utils.eligibility.getMatches.invalidate();
    } catch (e) {
      console.warn("[app-context] vault sync failed:", e);
    }
  };

  const removeFarmerDocument = async (id: string, docTypeCode?: string) => {
    const removed = farmerDocuments.find((item) => item.id === id);
    const next = farmerDocuments.filter((item) => item.id !== id);
    await AsyncStorage.setItem("farmer-assistant-documents", JSON.stringify(next));
    if (removed) {
      try { new File(removed.uri).delete(); } catch {}
      const code = docTypeCode ?? mapDocCategoryToCode(removed.category);
      try {
        await setDocMut.mutateAsync({
          farmerId: activeFarmerId,
          documentTypeCode: code,
          availabilityStatus: "MISSING",
          fileName: null,
          fileUri: null,
          mimeType: null,
          sizeBytes: null,
        });
        await utils.eligibility.getMatches.invalidate();
      } catch {}
    }
    setFarmerDocuments(next);
  };

  const toggleDbDocument = async (
    documentTypeCode: string,
    availabilityStatus: "AVAILABLE" | "MISSING",
  ) => {
    try {
      await setDocMut.mutateAsync({
        farmerId: activeFarmerId,
        documentTypeCode,
        availabilityStatus,
        verificationStatus: availabilityStatus === "AVAILABLE" ? "pending" : "pending",
      });
      await refreshAll();
    } catch (e) {
      console.warn("[app-context] toggle doc failed:", e);
    }
  };

  const rankedSchemes = ((evalQuery.data as any)?.results ?? (evalQuery.data as any)?.ranked ?? mapFallbackRanked()) as RankedSchemeEvaluation[];
  const evaluationSummary = (evalQuery.data?.summary as EvaluationSummary | undefined) ?? {
    totalSchemes: rankedSchemes.length,
    likelyEligibleCount: rankedSchemes.filter((s) => s.eligibilityStatus === "LIKELY_ELIGIBLE").length,
    documentsIncompleteCount: rankedSchemes.filter((s) => s.eligibilityStatus === "DOCUMENTS_INCOMPLETE").length,
    needsMoreInfoCount: rankedSchemes.filter((s) => s.eligibilityStatus === "NEEDS_MORE_INFORMATION").length,
    needsVerificationCount: rankedSchemes.filter((s) => s.eligibilityStatus === "NEEDS_VERIFICATION").length,
    notEligibleCount: rankedSchemes.filter((s) => s.eligibilityStatus === "NOT_ELIGIBLE").length,
    schemeInactiveCount: rankedSchemes.filter((s) => s.eligibilityStatus === "SCHEME_INACTIVE").length,
    avgReadinessPct: Math.round(
      rankedSchemes.reduce((sum, s) => sum + (s.documentReadinessPct || 0), 0) /
        Math.max(1, rankedSchemes.length),
    ),
  };
  const dbDocStatuses = ((evalQuery.data as any)?.docStatuses as AppContextValue["dbDocStatuses"]) ?? {};

  const farmerProfile: ExtendedFarmerProfile = useMemo(() => {
    const dbFarmer = evalQuery.data?.farmer as any;
    if (!dbFarmer) return localProfile;
    return {
      ...localProfile,
      id: dbFarmer.id,
      farmerCode: dbFarmer.farmerCode,
      fullName: dbFarmer.fullName ?? localProfile.fullName,
      mobileNumber: localProfile.mobileNumber || dbFarmer.mobileNumber || "",
      district: dbFarmer.district ?? localProfile.district,
      state: dbFarmer.state ?? localProfile.state,
      taluka: dbFarmer.taluka ?? localProfile.taluka,
      village: dbFarmer.village ?? localProfile.village,
      crops: (dbFarmer.crops ?? []).map((c: any) => c.cropName ?? c),
      landBand: localProfile.landBand,
      irrigation: localProfile.irrigation,
      totalAreaHa: dbFarmer.totalAreaHa ?? localProfile.totalAreaHa,
      farmerCategory: dbFarmer.farmerCategory ?? localProfile.farmerCategory,
      casteCategory: dbFarmer.casteCategory ?? localProfile.casteCategory,
      annualIncomeInr: dbFarmer.annualIncomeInr ?? localProfile.annualIncomeInr,
      isKonkanDivision: dbFarmer.isKonkanDivision ?? localProfile.isKonkanDivision,
      isPocraVillage: dbFarmer.isPocraVillage ?? localProfile.isPocraVillage,
      isForestBufferVillage: dbFarmer.isForestBufferVillage ?? localProfile.isForestBufferVillage,
      hasMsedclAgriConnection: dbFarmer.hasMsedclAgriConnection ?? localProfile.hasMsedclAgriConnection,
      msedclPumpHp: dbFarmer.msedclPumpHp ?? localProfile.msedclPumpHp,
    };
  }, [evalQuery.data?.farmer, localProfile]);

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => (copy[language] as any)[key] ?? (copy.English as any)[key] ?? String(key),
      tutorialVisible,
      dismissTutorial,
      activeFarmerId,
      switchActiveFarmer,
      farmerProfile,
      userRole,
      profileLoaded,
      hasTestLogin,
      loginAsFarmer,
      loginAsAdmin,
      logoutRole,
      registerNewFarmer,
      saveFarmerProfile,
      assistantOpen,
      setAssistantOpen,
      assistantInitialQuery,
      openAssistantWithQuery,
      farmerDocuments,
      addFarmerDocument,
      removeFarmerDocument,
      toggleDbDocument,
      rankedSchemes,
      evaluationSummary,
      dbDocStatuses,
      realtimeStatus,
      lastSyncedAt: lastEventAt,
      isEvaluating: evalQuery.isFetching,
      refreshAll,
    }),
    [
      language, tutorialVisible, activeFarmerId, farmerProfile, userRole, profileLoaded, hasTestLogin,
      assistantOpen, assistantInitialQuery, farmerDocuments, rankedSchemes, evaluationSummary,
      dbDocStatuses, realtimeStatus, lastEventAt, evalQuery.isFetching, refreshAll,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
