export interface PortalSeedItem {
  portalCode: string;
  portalName: string;
  baseUrl: string;
  hostPatterns: string[];
  supportedSchemes: string[];
  loginNotes: string;
  manualStepsNotice: string[];
  fieldAliases: Record<string, string[]>;
  liveTested: boolean;
  isActive: boolean;
}

export interface FarmerSeedItem {
  farmerCode: string;
  onboardingStatus: "in_progress" | "completed";
  fullName: string;
  email: string;
  mobileNumber: string;
  dateOfBirth: string;
  gender: string;
  farmerCategory: string;
  casteCategory: string;
  annualIncomeInr: number;
  bplFlag: boolean;
  hasAadhaar: boolean;
  aadhaarVerified: boolean;
  aadhaarNumber: string;
  farmerIdCode: string;
  isPmKisanBeneficiary: boolean;
  pmKisanEkycDone: boolean;
  isIncomeTaxPayer: boolean;
  isGovtEmployee: boolean;
  isInstitutionalLandholder: boolean;
  isShgMember: boolean;
  hasMsedclAgriConnection: boolean;
  msedclPumpHp: number | null;
  preferredLanguage: "English" | "αñ╣αñ┐αñéαñªαÑÇ" | "αñ«αñ░αñ╛αñáαÑÇ";
  verificationStatus: string;
  profileCompletenessPct: number;
  state: string;
  district: string;
  taluka: string;
  village: string;
  pinCode: string;
  isPocraVillage: boolean;
  isForestBufferVillage: boolean;
  hasLandRecord: boolean;
  ownershipStatus: string;
  surveyNumber: string;
  gatNumber: string;
  totalAreaHa: number;
  cultivableAreaHa: number;
  landSizeBand: string;
  soilType: string;
  irrigationSource: string;
  hasPermanentWaterSource: boolean;
  hasElectricPump: boolean;
  isKonkanDivision: boolean;
  crops: Array<{
    cropName: string;
    season: string;
    areaHa: number;
    isHorticulture: boolean;
    isOrganic: boolean;
  }>;
  bankName: string;
  bankAccountNumber: string;
  ifscCode: string;
  isAadhaarSeeded: boolean;
  isNpciDbtMapped: boolean;
  documents: Array<{
    documentTypeCode: string;
    availabilityStatus: "AVAILABLE" | "MISSING" | "EXPIRED" | "NEEDS_VERIFICATION";
    verificationStatus: "verified" | "pending" | "rejected";
  }>;
}

export const SUPPORTED_PORTALS_SEED: PortalSeedItem[] = [
  {
    portalCode: "MAHADBT",
    portalName: "MahaDBT Farmer Portal (Maharashtra)",
    baseUrl: "https://mahadbt.maharashtra.gov.in/",
    hostPatterns: ["mahadbt.maharashtra.gov.in"],
    supportedSchemes: ["PMKSY-PDMC-MH", "PDMC", "PMKSY", "BHAUSAHEB-FUNDKAR", "BIRSA-MUNDA", "BAKSY", "MAGEL-TYALA-SHETTALE"],
    loginNotes: "Requires farmer Aadhaar/Password/OTP login manually before autofill.",
    manualStepsNotice: [
      "FarmerID / Aadhaar OTP login and CaptchaInputText must be entered manually.",
      "Post-login scheme form selectors vary by component and require farmer verification.",
      "Farmer must click the final portal Submit button manually.",
    ],
    fieldAliases: {
      "personal.full_name": ["Applicant Name", "Farmer Name", "Beneficiary Name", "αñ╢αÑçαññαñòαñ▒αÑìαñ»αñ╛αñÜαÑç αñ¿αñ╛αñ╡", "αñàαñ░αÑìαñ£αñªαñ╛αñ░αñ╛αñÜαÑç αñ¿αñ╛αñ╡"],
      "personal.mobile": ["Mobile Number", "Registered Mobile", "αñ«αÑïαñ¼αñ╛αñêαñ▓ αñòαÑìαñ░αñ«αñ╛αñéαñò"],
      "personal.caste_category": ["Caste Category", "Social Category", "αñ¬αÑìαñ░αñ╡αñ░αÑìαñù", "αñ£αñ╛αññ αñ¬αÑìαñ░αñ╡αñ░αÑìαñù"],
      "personal.annual_income_inr": ["Annual Income", "Family Income", "αñ╡αñ╛αñ░αÑìαñ╖αñ┐αñò αñëαññαÑìαñ¬αñ¿αÑìαñ¿"],
      "address.district": ["District", "αñ£αñ┐αñ▓αÑìαñ╣αñ╛"],
      "address.taluka": ["Taluka", "Block", "αññαñ╛αñ▓αÑüαñòαñ╛"],
      "address.village": ["Village", "αñùαñ╛αñ╡"],
      "land.survey_number": ["Survey Number", "Gat Number", "Survey / Gat No", "αñùαñƒ αñòαÑìαñ░αñ«αñ╛αñéαñò", "αñ╕αñ░αÑìαñ╡αÑìαñ╣αÑç αñòαÑìαñ░αñ«αñ╛αñéαñò"],
      "land.total_area_ha": ["Total Land Area", "Area in Hectares", "Area (Ha)", "αñòαÑìαñ╖αÑçαññαÑìαñ░ (αñ╣αÑçαñòαÑìαñƒαñ░)"],
      "land.irrigation_source": ["Irrigation Source", "Water Source", "αñ╕αñ┐αñéαñÜαñ¿αñ╛αñÜαñ╛ αñ╕αÑìαññαÑìαñ░αÑïαññ"],
      "financial.bank_name": ["Bank Name", "αñ¼αñüαñòαÑçαñÜαÑç αñ¿αñ╛αñ╡"],
      "financial.ifsc": ["IFSC Code", "αñåαñ»αñÅαñ½αñÅαñ╕αñ╕αÑÇ αñòαÑïαñí"],
      "financial.account_number": ["Bank Account Number", "Account No", "αñ¼αñüαñò αñûαñ╛αññαÑç αñòαÑìαñ░αñ«αñ╛αñéαñò"],
    },
    liveTested: false,
    isActive: true,
  },
  {
    portalCode: "PMKISAN",
    portalName: "PM-KISAN Portal",
    baseUrl: "https://pmkisan.gov.in/",
    hostPatterns: ["pmkisan.gov.in"],
    supportedSchemes: ["PM-KISAN"],
    loginNotes: "Farmer Corner -> New Farmer Registration requires manual OTP & CAPTCHA.",
    manualStepsNotice: [
      "Pre-OTP screen supports Mobile (txtMobileNo) and State (DropDownState).",
      "Aadhaar (txtsrch), Captcha (txtcaptcha), and Get OTP MUST be entered manually by the farmer.",
      "Post-OTP farmer/land fields fill after OTP verification; farmer clicks Submit manually.",
    ],
    fieldAliases: {
      "personal.mobile": ["Mobile No", "Mobile Number", "txtmobileno", "ctl00$contentplaceholder1$txtmobileno"],
      "address.state": ["State", "Select State", "DropDownState", "ctl00$contentplaceholder1$dropdownstate"],
      "personal.full_name": ["Farmer Name", "Name of Farmer", "Applicant Name"],
      "personal.gender": ["Gender", "Sex"],
      "personal.caste_category": ["Category", "Caste"],
      "address.district": ["District", "Select District"],
      "address.taluka": ["Sub-District / Block", "Taluka"],
      "address.village": ["Village"],
      "land.survey_number": ["Survey / Khata No.", "Khasra / Dag No"],
      "land.total_area_ha": ["Area (in Hectare)", "Total Area"],
      "financial.ifsc": ["IFSC Code"],
    },
    liveTested: true,
    isActive: true,
  },
  {
    portalCode: "PMFBY",
    portalName: "National Crop Insurance Portal (PMFBY)",
    baseUrl: "https://pmfby.gov.in/",
    hostPatterns: ["pmfby.gov.in"],
    supportedSchemes: ["PMFBY", "RWBCIS"],
    loginNotes: "Farmer Corner insurance application requires manual login/OTP.",
    manualStepsNotice: [
      "OTP, CAPTCHA, and premium payment confirmation must be completed manually.",
      "Farmer must verify insured crop and survey details before final submission.",
    ],
    fieldAliases: {
      "personal.full_name": ["Farmer Name", "Insured Name", "Applicant Name"],
      "personal.mobile": ["Mobile Number", "Mobile"],
      "address.state": ["State"],
      "address.district": ["District"],
      "address.taluka": ["Taluka / Tehsil", "Block"],
      "address.village": ["Village"],
      "land.survey_number": ["Survey No / Khasra No", "Gat Number"],
      "land.total_area_ha": ["Insured Area (Ha)", "Sown Area"],
      "agriculture.primary_crop": ["Crop Name", "Notified Crop"],
      "agriculture.primary_season": ["Season", "Crop Season"],
      "financial.bank_name": ["Bank Name"],
      "financial.ifsc": ["IFSC Code"],
      "financial.account_number": ["Bank Account Number"],
    },
    liveTested: false,
    isActive: true,
  },
  {
    portalCode: "AGRISTACK_MH",
    portalName: "Maharashtra AgriStack Farmer Registry",
    baseUrl: "https://mhfr.agristack.gov.in/",
    hostPatterns: ["mhfr.agristack.gov.in", "agristack.gov.in"],
    supportedSchemes: ["AGRISTACK"],
    loginNotes: "Digital e-KYC / biometric registration.",
    manualStepsNotice: [
      "Aadhaar e-KYC OTP and biometric verification must be performed by the farmer.",
    ],
    fieldAliases: {
      "personal.full_name": ["Farmer Name", "Applicant Name"],
      "personal.mobile": ["Mobile Number"],
      "address.state": ["State"],
      "address.district": ["District"],
      "address.taluka": ["Taluka"],
      "address.village": ["Village"],
      "land.survey_number": ["Survey Number", "Gat Number"],
    },
    liveTested: false,
    isActive: true,
  },
  {
    portalCode: "MAHADISCOM",
    portalName: "MSEDCL / Mahavitaran Solar & Pump Portal",
    baseUrl: "https://www.mahadiscom.in/",
    hostPatterns: ["mahadiscom.in", "offgridmtsup.mahadiscom.in"],
    supportedSchemes: ["PM-KUSUM", "MAGEL-TYALA-SAUR-PUMP", "BALIRAJA-MOFAT-VIJ"],
    loginNotes: "Requires MSEDCL consumer login / OTP.",
    manualStepsNotice: [
      "OTP and MSEDCL consumer verification must be entered manually.",
      "Verify sanctioned pump HP and land survey number before submitting.",
    ],
    fieldAliases: {
      "personal.full_name": ["Applicant Name", "Consumer Name", "Farmer Name"],
      "personal.mobile": ["Mobile Number"],
      "address.district": ["District"],
      "address.taluka": ["Taluka"],
      "address.village": ["Village"],
      "land.survey_number": ["Survey Number", "Gat Number"],
      "land.total_area_ha": ["Land Area (Ha)"],
      "land.irrigation_source": ["Water Source"],
    },
    liveTested: false,
    isActive: true,
  },
];

export const FARMERS_SEED: FarmerSeedItem[] = [
  {
    farmerCode: "MH-DEMO-001",
    onboardingStatus: "completed",
    fullName: "Ramesh Tukaram Patil",
    email: "ramesh.patil@example.in",
    mobileNumber: "9822001101",
    dateOfBirth: "1990-05-14",
    gender: "male",
    farmerCategory: "small",
    casteCategory: "sc",
    annualIncomeInr: 120000,
    bplFlag: false,
    hasAadhaar: true,
    aadhaarVerified: true,
    aadhaarNumber: "XXXX-XXXX-1101",
    farmerIdCode: "MH-AGRI-2025-001",
    isPmKisanBeneficiary: true,
    pmKisanEkycDone: true,
    isIncomeTaxPayer: false,
    isGovtEmployee: false,
    isInstitutionalLandholder: false,
    isShgMember: false,
    hasMsedclAgriConnection: true,
    msedclPumpHp: 5.0,
    preferredLanguage: "αñ«αñ░αñ╛αñáαÑÇ",
    verificationStatus: "verified",
    profileCompletenessPct: 95,
    state: "Maharashtra",
    district: "Pune",
    taluka: "Baramati",
    village: "Malegaon Bk",
    pinCode: "413115",
    isPocraVillage: false,
    isForestBufferVillage: false,
    hasLandRecord: true,
    ownershipStatus: "owner",
    surveyNumber: "42/104",
    gatNumber: "212",
    totalAreaHa: 1.5,
    cultivableAreaHa: 1.5,
    landSizeBand: "1ΓÇô2 hectares",
    soilType: "BLACK_COTTON",
    irrigationSource: "well",
    hasPermanentWaterSource: true,
    hasElectricPump: true,
    isKonkanDivision: false,
    crops: [
      { cropName: "Soybean", season: "kharif", areaHa: 1.5, isHorticulture: false, isOrganic: false },
    ],
    bankName: "Bank of Maharashtra",
    bankAccountNumber: "600123454321",
    ifscCode: "MAHB0000123",
    isAadhaarSeeded: true,
    isNpciDbtMapped: true,
    documents: [
      { documentTypeCode: "AADHAAR", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "LAND_7_12", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "LAND_8_A", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "BANK_PASSBOOK", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "CASTE_CERTIFICATE", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "INCOME_CERTIFICATE", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
    ],
  },
  {
    farmerCode: "MH-DEMO-002",
    onboardingStatus: "completed",
    fullName: "Sunita Baburao Kokane",
    email: "sunita.kokane@example.in",
    mobileNumber: "9822001102",
    dateOfBirth: "1988-08-22",
    gender: "female",
    farmerCategory: "marginal",
    casteCategory: "st",
    annualIncomeInr: 95000,
    bplFlag: true,
    hasAadhaar: true,
    aadhaarVerified: true,
    aadhaarNumber: "XXXX-XXXX-1102",
    farmerIdCode: "MH-AGRI-2025-002",
    isPmKisanBeneficiary: true,
    pmKisanEkycDone: true,
    isIncomeTaxPayer: false,
    isGovtEmployee: false,
    isInstitutionalLandholder: false,
    isShgMember: true,
    hasMsedclAgriConnection: false,
    msedclPumpHp: null,
    preferredLanguage: "αñ«αñ░αñ╛αñáαÑÇ",
    verificationStatus: "verified",
    profileCompletenessPct: 88,
    state: "Maharashtra",
    district: "Yavatmal",
    taluka: "Pandharkawada",
    village: "Zari",
    pinCode: "445302",
    isPocraVillage: true,
    isForestBufferVillage: true,
    hasLandRecord: true,
    ownershipStatus: "owner",
    surveyNumber: "19/3",
    gatNumber: "87",
    totalAreaHa: 0.85,
    cultivableAreaHa: 0.85,
    landSizeBand: "< 1 hectare (Marginal)",
    soilType: "BLACK_COTTON",
    irrigationSource: "rainfed",
    hasPermanentWaterSource: false,
    hasElectricPump: false,
    isKonkanDivision: false,
    crops: [
      { cropName: "Cotton", season: "kharif", areaHa: 0.85, isHorticulture: false, isOrganic: false },
    ],
    bankName: "Bank of Maharashtra",
    bankAccountNumber: "600123458822",
    ifscCode: "MAHB0000451",
    isAadhaarSeeded: true,
    isNpciDbtMapped: true,
    documents: [
      { documentTypeCode: "AADHAAR", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "LAND_7_12", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "CASTE_CERTIFICATE", availabilityStatus: "NEEDS_VERIFICATION", verificationStatus: "pending" },
    ],
  },
  {
    farmerCode: "MH-DEMO-003",
    onboardingStatus: "completed",
    fullName: "Mangesh Narayan Sawant",
    email: "mangesh.sawant@example.in",
    mobileNumber: "9822001103",
    dateOfBirth: "1975-02-10",
    gender: "male",
    farmerCategory: "medium",
    casteCategory: "general",
    annualIncomeInr: 450000,
    bplFlag: false,
    hasAadhaar: true,
    aadhaarVerified: true,
    aadhaarNumber: "XXXX-XXXX-1103",
    farmerIdCode: "MH-AGRI-2025-003",
    isPmKisanBeneficiary: false,
    pmKisanEkycDone: false,
    isIncomeTaxPayer: false,
    isGovtEmployee: false,
    isInstitutionalLandholder: false,
    isShgMember: false,
    hasMsedclAgriConnection: true,
    msedclPumpHp: 5.0,
    preferredLanguage: "αñ«αñ░αñ╛αñáαÑÇ",
    verificationStatus: "verified",
    profileCompletenessPct: 92,
    state: "Maharashtra",
    district: "Ratnagiri",
    taluka: "Rajapur",
    village: "Pawas",
    pinCode: "415616",
    isPocraVillage: false,
    isForestBufferVillage: false,
    hasLandRecord: true,
    ownershipStatus: "owner",
    surveyNumber: "108/2",
    gatNumber: "314",
    totalAreaHa: 7.5,
    cultivableAreaHa: 7.5,
    landSizeBand: "4ΓÇô10 hectares (Medium)",
    soilType: "RED_LATERITIC",
    irrigationSource: "well",
    hasPermanentWaterSource: true,
    hasElectricPump: true,
    isKonkanDivision: true,
    crops: [
      { cropName: "Alphonso Mango", season: "perennial", areaHa: 7.5, isHorticulture: true, isOrganic: true },
    ],
    bankName: "Bank of Maharashtra",
    bankAccountNumber: "600123451099",
    ifscCode: "MAHB0000210",
    isAadhaarSeeded: true,
    isNpciDbtMapped: true,
    documents: [
      { documentTypeCode: "AADHAAR", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "LAND_7_12", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "LAND_8_A", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "BANK_PASSBOOK", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "AFFIDAVIT_HAMI_PATRA", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
    ],
  },
  {
    farmerCode: "MH-DEMO-004",
    onboardingStatus: "completed",
    fullName: "Anita Prakash Jadhav",
    email: "anita.jadhav@example.in",
    mobileNumber: "9822001104",
    dateOfBirth: "1993-11-04",
    gender: "female",
    farmerCategory: "small",
    casteCategory: "obc",
    annualIncomeInr: 180000,
    bplFlag: false,
    hasAadhaar: true,
    aadhaarVerified: true,
    aadhaarNumber: "XXXX-XXXX-1104",
    farmerIdCode: "MH-AGRI-2025-004",
    isPmKisanBeneficiary: true,
    pmKisanEkycDone: true,
    isIncomeTaxPayer: false,
    isGovtEmployee: false,
    isInstitutionalLandholder: false,
    isShgMember: true,
    hasMsedclAgriConnection: true,
    msedclPumpHp: 3.0,
    preferredLanguage: "αñ«αñ░αñ╛αñáαÑÇ",
    verificationStatus: "verified",
    profileCompletenessPct: 90,
    state: "Maharashtra",
    district: "Nashik",
    taluka: "Niphad",
    village: "Lasalgaon",
    pinCode: "422306",
    isPocraVillage: false,
    isForestBufferVillage: false,
    hasLandRecord: true,
    ownershipStatus: "owner",
    surveyNumber: "76/5",
    gatNumber: "155",
    totalAreaHa: 1.8,
    cultivableAreaHa: 1.8,
    landSizeBand: "1ΓÇô2 hectares",
    soilType: "BLACK_COTTON",
    irrigationSource: "borewell",
    hasPermanentWaterSource: true,
    hasElectricPump: true,
    isKonkanDivision: false,
    crops: [
      { cropName: "Onion", season: "rabi", areaHa: 1.2, isHorticulture: true, isOrganic: false },
      { cropName: "Grape", season: "perennial", areaHa: 0.6, isHorticulture: true, isOrganic: false },
    ],
    bankName: "Bank of Maharashtra",
    bankAccountNumber: "600123453344",
    ifscCode: "MAHB0000338",
    isAadhaarSeeded: true,
    isNpciDbtMapped: true,
    documents: [
      { documentTypeCode: "AADHAAR", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "LAND_7_12", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
      { documentTypeCode: "BANK_PASSBOOK", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },
    ],
  },
];
