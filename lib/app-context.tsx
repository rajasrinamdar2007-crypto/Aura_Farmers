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
import type { RankedSchemeEvaluation } from "@/shared/farmerTypes";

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
    schemeNameHi: s.localizedName["हिंदी"] ?? null,
    schemeNameMr: s.localizedName["मराठी"] ?? null,
    jurisdiction: s.scope === "Maharashtra" ? "state" : "central",
    categories: [s.category.toLowerCase()],
    tag: s.tag,
    accent: s.accent,
    primaryPortalUrl: s.url,
    helpLine: s.helpLine,
    helpLineNote: s.helpLineNote,
    howToApply: s.routeNote,
    benefitDescriptionEn: s.benefit,
    eligibilitySummary: s.eligibility,
    eligibilityStatus: idx < 3 ? "LIKELY_ELIGIBLE" : "DOCUMENTS_INCOMPLETE",
    confidenceScore: 0.85,
    rankScore: Math.max(40, 92 - idx * 2),
    rankPosition: idx + 1,
    documentReadinessPct: Math.round((s.ready / Math.max(1, s.documents.length)) * 100),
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
    explanationEn: s.eligibility,
    explanationHi: s.eligibility,
    explanationMr: s.eligibility,
    evaluatedAt: new Date().toISOString(),
  }));
}

export function AppProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<Language>("English");
  const [tutorialVisible, setTutorialVisible] = useState(true);
  const [activeFarmerId, setActiveFarmerId] = useState<number>(1);
  const [localProfile, setLocalProfile] = useState<ExtendedFarmerProfile>(demoProfile);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [hasTestLogin, setHasTestLogin] = useState(false);
  const [userRole, setUserRole] = useState<"farmer" | "admin" | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInitialQuery, setAssistantInitialQuery] = useState("");
  const [farmerDocuments, setFarmerDocuments] = useState<FarmerDocument[]>([]);

  const utils = trpc.useUtils();

  const evalQuery = trpc.eligibility.evaluate.useQuery(
    { farmerId: activeFarmerId },
    { refetchOnWindowFocus: true, staleTime: 2000 },
  );

  const upsertFarmerMut = trpc.farmers.upsert.useMutation();
  const setDocMut = trpc.vault.setDocument.useMutation();

  const refreshAll = useCallback(async () => {
    await Promise.all([
      utils.eligibility.evaluate.invalidate(),
      utils.farmers.list.invalidate(),
      utils.schemes.list.invalidate(),
      utils.database.overview.invalidate(),
      utils.autofill.getBundle.invalidate(),
      utils.autofill.listApplications.invalidate(),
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
      "farmer-assistant-role",
    ])
      .then(
        async ([
          languageEntry,
          tutorialEntry,
          profileEntry,
          loginEntry,
          documentsEntry,
          activeIdEntry,
          roleEntry,
        ]) => {
          const savedLanguage = languageEntry[1] as Language | null;
          if (savedLanguage && savedLanguage in copy) setLanguageState(savedLanguage);
          if (tutorialEntry[1] === "done") setTutorialVisible(false);
          if (activeIdEntry[1]) {
            const parsedId = Number(activeIdEntry[1]);
            if (!Number.isNaN(parsedId) && parsedId > 0) setActiveFarmerId(parsedId);
          }
          if (profileEntry[1]) {
            try {
              const storedProfile = JSON.parse(profileEntry[1]) as ExtendedFarmerProfile;
              let secureObj: Partial<ExtendedFarmerProfile> = {};
              try {
                const secureValues = await SecureStore.getItemAsync(
                  "farmer-assistant-sensitive-profile",
                );
                if (secureValues) secureObj = JSON.parse(secureValues) as Partial<ExtendedFarmerProfile>;
              } catch {
                // SecureStore unavailable on web; ignore cleanly
              }
              setLocalProfile({ ...demoProfile, ...storedProfile, ...secureObj });
            } catch {
              setLocalProfile(demoProfile);
            }
          }
          if (documentsEntry[1]) {
            try {
              setFarmerDocuments(JSON.parse(documentsEntry[1]) as FarmerDocument[]);
            } catch {
              setFarmerDocuments([]);
            }
          }
          const savedRole = roleEntry?.[1];
          if (savedRole === "admin" || savedRole === "farmer") {
            setUserRole(savedRole);
            setHasTestLogin(true);
          } else if (loginEntry[1] === "done") {
            setUserRole("farmer");
            setHasTestLogin(true);
          }
        },
      )
      .catch(() => {
        setLocalProfile(demoProfile);
      })
      .finally(() => {
        setProfileLoaded(true);
      });
  }, []);

  const dbFarmer = evalQuery.data?.farmer;

  const farmerProfile: ExtendedFarmerProfile = useMemo(() => {
    if (!dbFarmer) return localProfile;
    return {
      id: dbFarmer.id,
      farmerCode: dbFarmer.farmerCode,
      fullName: dbFarmer.fullName,
      mobileNumber: dbFarmer.mobileNumber || "",
      district: dbFarmer.district,
      state: dbFarmer.state,
      taluka: dbFarmer.taluka,
      village: dbFarmer.village,
      crops: dbFarmer.crops.map((c) => c.cropName),
      landBand: dbFarmer.landSizeBand || `${dbFarmer.totalAreaHa} ha`,
      irrigation: dbFarmer.irrigationSource,
      aadhaarNumber: dbFarmer.aadhaarNumber || undefined,
      farmerId: dbFarmer.farmerIdCode || dbFarmer.farmerCode,
      bankAccountNumber: dbFarmer.bankAccountNumber || undefined,
      ifscCode: dbFarmer.ifscCode || undefined,
      bankName: dbFarmer.bankName,
      gender: dbFarmer.gender,
      dateOfBirth: dbFarmer.dateOfBirth,
      farmerCategory: dbFarmer.farmerCategory,
      casteCategory: dbFarmer.casteCategory,
      annualIncomeInr: dbFarmer.annualIncomeInr,
      totalAreaHa: dbFarmer.totalAreaHa,
      surveyNumber: dbFarmer.surveyNumber,
      gatNumber: dbFarmer.gatNumber,
      hasPermanentWaterSource: dbFarmer.hasPermanentWaterSource,
      isPmKisanBeneficiary: dbFarmer.isPmKisanBeneficiary,
      pmKisanEkycDone: dbFarmer.pmKisanEkycDone,
      isShgMember: dbFarmer.isShgMember,
      isPocraVillage: dbFarmer.isPocraVillage,
      isForestBufferVillage: dbFarmer.isForestBufferVillage,
      hasMsedclAgriConnection: dbFarmer.hasMsedclAgriConnection,
      msedclPumpHp: dbFarmer.msedclPumpHp,
      isKonkanDivision: dbFarmer.isKonkanDivision,
    };
  }, [dbFarmer, localProfile]);

  const dbDocStatuses = useMemo(() => {
    const map: AppContextValue["dbDocStatuses"] = {};
    for (const d of dbFarmer?.documents ?? []) {
      map[d.documentTypeCode] = {
        availabilityStatus: d.availabilityStatus,
        verificationStatus: d.verificationStatus,
        fileName: d.fileName,
      };
    }
    return map;
  }, [dbFarmer]);

  const setLanguage = (nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    void AsyncStorage.setItem("farmer-assistant-language", nextLanguage);
  };

  const dismissTutorial = () => {
    setTutorialVisible(false);
    void AsyncStorage.setItem("farmer-assistant-tutorial", "done");
  };

  const switchActiveFarmer = async (farmerId: number) => {
    setActiveFarmerId(farmerId);
    await AsyncStorage.setItem("farmer-assistant-active-farmer-id", String(farmerId));
    await refreshAll();
  };

  const loginAsFarmer = async (farmerId: number) => {
    setActiveFarmerId(farmerId);
    setUserRole("farmer");
    setHasTestLogin(true);
    await AsyncStorage.multiSet([
      ["farmer-assistant-active-farmer-id", String(farmerId)],
      ["farmer-assistant-role", "farmer"],
      ["farmer-assistant-test-login", "done"],
    ]);
    await refreshAll();
  };

  const loginAsAdmin = async () => {
    setUserRole("admin");
    setHasTestLogin(true);
    await AsyncStorage.multiSet([
      ["farmer-assistant-role", "admin"],
      ["farmer-assistant-test-login", "done"],
    ]);
    await refreshAll();
  };

  const logoutRole = async () => {
    setUserRole(null);
    setHasTestLogin(false);
    setAssistantOpen(false);
    await AsyncStorage.multiRemove(["farmer-assistant-role", "farmer-assistant-test-login"]);
  };

  const openAssistantWithQuery = (query?: string) => {
    setAssistantInitialQuery(query ?? "");
    setAssistantOpen(true);
  };

  const registerNewFarmer = async (profile: ExtendedFarmerProfile): Promise<number | null> => {
    const saved = await upsertFarmerMut.mutateAsync({
      fullName: profile.fullName,
      mobileNumber: profile.mobileNumber || "",
      state: profile.state || "Maharashtra",
      district: profile.district || "Pune",
      taluka: profile.taluka ?? "",
      village: profile.village ?? "",
      gender: profile.gender ?? "male",
      dateOfBirth: profile.dateOfBirth ?? undefined,
      farmerCategory: profile.farmerCategory ?? "small",
      casteCategory: profile.casteCategory ?? "general",
      annualIncomeInr: profile.annualIncomeInr ?? 120000,
      totalAreaHa: profile.totalAreaHa ?? 1.5,
      cultivableAreaHa: profile.totalAreaHa ?? 1.5,
      landSizeBand: profile.landBand || (Number(profile.totalAreaHa ?? 1.5) <= 2 ? "1-2 ha" : ">2 ha"),
      irrigationSource: profile.irrigation || "well",
      hasPermanentWaterSource:
        profile.hasPermanentWaterSource ?? !(profile.irrigation || "").toLowerCase().includes("rainfed"),
      hasMsedclAgriConnection: profile.hasMsedclAgriConnection ?? false,
      msedclPumpHp: profile.msedclPumpHp ?? null,
      isPocraVillage: profile.isPocraVillage ?? false,
      isForestBufferVillage: profile.isForestBufferVillage ?? false,
      isShgMember: profile.isShgMember ?? false,
      isPmKisanBeneficiary: profile.isPmKisanBeneficiary ?? false,
      pmKisanEkycDone: profile.pmKisanEkycDone ?? false,
      surveyNumber: profile.surveyNumber ?? "",
      gatNumber: profile.gatNumber ?? "",
      bankName: profile.bankName ?? "Bank of Maharashtra",
      aadhaarNumber: profile.aadhaarNumber ?? "",
      farmerIdCode: profile.farmerId ?? "",
      bankAccountNumber: profile.bankAccountNumber ?? "",
      ifscCode: profile.ifscCode ?? "",
      crops: (profile.crops?.length ? profile.crops : ["Soybean"]).map((cropName) => ({
        cropName,
        season: "kharif",
        areaHa: profile.totalAreaHa ?? 1.5,
        isHorticulture: /onion|grape|mango|banana|pomegranate|orange|fruit/i.test(cropName),
        isOrganic: /organic/i.test(cropName),
      })),
    });
    if (saved?.id) {
      await loginAsFarmer(saved.id);
      return saved.id;
    }
    return null;
  };

  const saveFarmerProfile = async (profile: ExtendedFarmerProfile) => {
    const { mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode, ...nonSensitiveProfile } =
      profile;
    await AsyncStorage.multiSet([
      ["farmer-assistant-profile", JSON.stringify(nonSensitiveProfile)],
      ["farmer-assistant-test-login", "done"],
    ]);
    try {
      await SecureStore.setItemAsync(
        "farmer-assistant-sensitive-profile",
        JSON.stringify({ mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode }),
      );
    } catch {
      // Ignore on web
    }
    setLocalProfile(profile);
    setHasTestLogin(true);

    try {
      const saved = await upsertFarmerMut.mutateAsync({
        id: profile.id ?? activeFarmerId,
        fullName: profile.fullName,
        mobileNumber: profile.mobileNumber || "",
        state: profile.state,
        district: profile.district,
        taluka: profile.taluka ?? "",
        village: profile.village ?? "",
        gender: profile.gender ?? "male",
        dateOfBirth: profile.dateOfBirth ?? undefined,
        farmerCategory: profile.farmerCategory ?? "small",
        casteCategory: profile.casteCategory ?? "general",
        annualIncomeInr: profile.annualIncomeInr ?? 120000,
        totalAreaHa: profile.totalAreaHa ?? 1.5,
        cultivableAreaHa: profile.totalAreaHa ?? 1.5,
        landSizeBand: profile.landBand,
        irrigationSource: profile.irrigation || "well",
        hasPermanentWaterSource:
          profile.hasPermanentWaterSource ??
          !profile.irrigation.toLowerCase().includes("rainfed"),
        hasMsedclAgriConnection: profile.hasMsedclAgriConnection ?? false,
        msedclPumpHp: profile.msedclPumpHp ?? null,
        isPocraVillage: profile.isPocraVillage ?? false,
        isForestBufferVillage: profile.isForestBufferVillage ?? false,
        isShgMember: profile.isShgMember ?? false,
        isPmKisanBeneficiary: profile.isPmKisanBeneficiary ?? true,
        pmKisanEkycDone: profile.pmKisanEkycDone ?? true,
        surveyNumber: profile.surveyNumber ?? "",
        gatNumber: profile.gatNumber ?? "",
        bankName: profile.bankName ?? "Bank of Maharashtra",
        aadhaarNumber: profile.aadhaarNumber ?? "",
        farmerIdCode: profile.farmerId ?? "",
        bankAccountNumber: profile.bankAccountNumber ?? "",
        ifscCode: profile.ifscCode ?? "",
        crops: (profile.crops.length ? profile.crops : ["Onion"]).map((cropName) => ({
          cropName,
          season: "kharif",
          areaHa: profile.totalAreaHa ?? 1.5,
          isHorticulture: /onion|grape|mango|banana|pomegranate|orange|fruit/i.test(cropName),
          isOrganic: /organic/i.test(cropName),
        })),
      });
      if (saved?.id) {
        setActiveFarmerId(saved.id);
        await AsyncStorage.setItem("farmer-assistant-active-farmer-id", String(saved.id));
      }
      await refreshAll();
    } catch (err) {
      console.warn("[AppContext] Failed to persist farmer to server DB", err);
    }
  };

  const addFarmerDocument = async (document: FarmerDocument, docTypeCode?: string) => {
    const next = [...farmerDocuments.filter((d) => d.category !== document.category), document];
    await AsyncStorage.setItem("farmer-assistant-documents", JSON.stringify(next));
    setFarmerDocuments(next);

    const code = docTypeCode ?? mapDocCategoryToCode(document.category);
    try {
      await setDocMut.mutateAsync({
        farmerId: activeFarmerId,
        documentTypeCode: code,
        availabilityStatus: "AVAILABLE",
        verificationStatus: "verified",
        fileName: document.name,
        fileUri: document.uri,
        mimeType: document.mimeType,
        fileSize: document.size,
      });
      await refreshAll();
    } catch (err) {
      console.warn("[AppContext] Failed to sync uploaded doc to server DB", err);
    }
  };

  const removeFarmerDocument = async (id: string, docTypeCode?: string) => {
    const removed = farmerDocuments.find((item) => item.id === id);
    const next = farmerDocuments.filter((item) => item.id !== id);
    await AsyncStorage.setItem("farmer-assistant-documents", JSON.stringify(next));
    if (removed) {
      try {
        new File(removed.uri).delete();
      } catch {
        // Ignore on web/cache cleared
      }
      const code = docTypeCode ?? mapDocCategoryToCode(removed.category);
      try {
        await setDocMut.mutateAsync({
          farmerId: activeFarmerId,
          documentTypeCode: code,
          availabilityStatus: "MISSING",
        });
        await refreshAll();
      } catch {
        // Ignore
      }
    }
    setFarmerDocuments(next);
  };

  const toggleDbDocument = async (
    documentTypeCode: string,
    availabilityStatus: "AVAILABLE" | "MISSING",
  ) => {
    await setDocMut.mutateAsync({
      farmerId: activeFarmerId,
      documentTypeCode,
      availabilityStatus,
      verificationStatus: availabilityStatus === "AVAILABLE" ? "verified" : "pending",
    });
    await refreshAll();
  };

  const rankedSchemes = useMemo(
    () => evalQuery.data?.results ?? mapFallbackRanked(),
    [evalQuery.data],
  );

  const evaluationSummary: EvaluationSummary = useMemo(() => {
    if (evalQuery.data?.summary) return evalQuery.data.summary;
    return {
      totalSchemes: rankedSchemes.length,
      likelyEligibleCount: rankedSchemes.filter((s) => s.eligibilityStatus === "LIKELY_ELIGIBLE").length,
      documentsIncompleteCount: rankedSchemes.filter(
        (s) => s.eligibilityStatus === "DOCUMENTS_INCOMPLETE",
      ).length,
      needsMoreInfoCount: 0,
      needsVerificationCount: 0,
      notEligibleCount: 0,
      schemeInactiveCount: 0,
      avgReadinessPct: 72,
    };
  }, [evalQuery.data, rankedSchemes]);

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => copy[language][key],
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
      language,
      tutorialVisible,
      activeFarmerId,
      farmerProfile,
      userRole,
      profileLoaded,
      hasTestLogin,
      farmerDocuments,
      assistantOpen,
      assistantInitialQuery,
      rankedSchemes,
      evaluationSummary,
      dbDocStatuses,
      realtimeStatus,
      lastEventAt,
      evalQuery.isFetching,
      refreshAll,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
