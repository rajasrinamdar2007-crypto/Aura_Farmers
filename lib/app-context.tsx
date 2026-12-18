import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { File } from "expo-file-system";
import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { Platform } from "react-native";

import { copy, farmerProfile as demoProfile, type FarmerDocument, type FarmerProfile, type Language } from "@/constants/app-data";

type AppContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: keyof (typeof copy)["English"]) => string;
  tutorialVisible: boolean;
  dismissTutorial: () => void;
  farmerProfile: FarmerProfile;
  profileLoaded: boolean;
  hasTestLogin: boolean;
  saveFarmerProfile: (profile: FarmerProfile) => Promise<void>;
  farmerDocuments: FarmerDocument[];
  addFarmerDocument: (document: FarmerDocument) => Promise<void>;
  removeFarmerDocument: (id: string) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

async function readSensitiveProfile() {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem("farmer-assistant-sensitive-profile");
  }
  try {
    return await SecureStore.getItemAsync("farmer-assistant-sensitive-profile");
  } catch {
    return AsyncStorage.getItem("farmer-assistant-sensitive-profile");
  }
}

async function saveSensitiveProfile(value: string) {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem("farmer-assistant-sensitive-profile", value);
    return;
  }
  try {
    await SecureStore.setItemAsync("farmer-assistant-sensitive-profile", value);
  } catch {
    // Fallback so profile save still completes (e.g. web/unsupported secure storage).
    await AsyncStorage.setItem("farmer-assistant-sensitive-profile", value);
  }
}

export function AppProvider({ children }: PropsWithChildren) {
  const [language, setLanguageState] = useState<Language>("English");
  const [tutorialVisible, setTutorialVisible] = useState(true);
  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile>(demoProfile);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [hasTestLogin, setHasTestLogin] = useState(false);
  const [farmerDocuments, setFarmerDocuments] = useState<FarmerDocument[]>([]);

  useEffect(() => {
    void AsyncStorage.multiGet(["farmer-assistant-language", "farmer-assistant-tutorial", "farmer-assistant-profile", "farmer-assistant-test-login", "farmer-assistant-documents"]).then(
      async ([languageEntry, tutorialEntry, profileEntry, loginEntry, documentsEntry]) => {
        const savedLanguage = languageEntry[1] as Language | null;
        if (savedLanguage && savedLanguage in copy) setLanguageState(savedLanguage);
        if (tutorialEntry[1] === "done") setTutorialVisible(false);
        if (profileEntry[1]) {
          try {
            const storedProfile = JSON.parse(profileEntry[1]) as FarmerProfile;
            const secureValues = await readSensitiveProfile();
            setFarmerProfile({ ...demoProfile, ...storedProfile, ...(secureValues ? JSON.parse(secureValues) as Partial<FarmerProfile> : { mobileNumber: storedProfile.mobileNumber ?? "" }) });
          } catch {
            setFarmerProfile(demoProfile);
          }
        }
        if (documentsEntry[1]) {
          try { setFarmerDocuments(JSON.parse(documentsEntry[1]) as FarmerDocument[]); } catch { setFarmerDocuments([]); }
        }
        setHasTestLogin(loginEntry[1] === "done");
      },
    ).catch(() => {
      setFarmerProfile(demoProfile);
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

  const saveFarmerProfile = async (profile: FarmerProfile) => {
    const { mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode, ...nonSensitiveProfile } = profile;
    await AsyncStorage.multiSet([
      ["farmer-assistant-profile", JSON.stringify(nonSensitiveProfile)],
      ["farmer-assistant-test-login", "done"],
    ]);
    await saveSensitiveProfile(JSON.stringify({ mobileNumber, aadhaarNumber, farmerId, bankAccountNumber, ifscCode }));
    setFarmerProfile(profile);
    setHasTestLogin(true);
  };

  const addFarmerDocument = async (document: FarmerDocument) => {
    const next = [...farmerDocuments, document];
    await AsyncStorage.setItem("farmer-assistant-documents", JSON.stringify(next));
    setFarmerDocuments(next);
  };

  const removeFarmerDocument = async (id: string) => {
    const removed = farmerDocuments.find((item) => item.id === id);
    const next = farmerDocuments.filter((item) => item.id !== id);
    await AsyncStorage.setItem("farmer-assistant-documents", JSON.stringify(next));
    if (removed) {
      try { new File(removed.uri).delete(); } catch { /* The cache may already have been cleared. */ }
    }
    setFarmerDocuments(next);
  };

  const value = useMemo<AppContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => copy[language][key],
      tutorialVisible,
      dismissTutorial,
      farmerProfile,
      profileLoaded,
      hasTestLogin,
      saveFarmerProfile,
      farmerDocuments,
      addFarmerDocument,
      removeFarmerDocument,
    }),
    [language, tutorialVisible, farmerProfile, profileLoaded, hasTestLogin, farmerDocuments],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
