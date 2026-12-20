import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const pgUsers = pgTable("users", {
  id: serial("id").primaryKey(),
  openId: varchar("open_id", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("login_method", { length: 64 }),
  role: varchar("role", { length: 16 }).default("user").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  lastSignedIn: timestamp("last_signed_in").defaultNow().notNull(),
});

export const pgSchemeCategories = pgTable("scheme_categories", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameEn: varchar("name_en", { length: 160 }).notNull(),
  nameHi: varchar("name_hi", { length: 160 }).notNull(),
  nameMr: varchar("name_mr", { length: 160 }).notNull(),
});

export const pgDocumentTypes = pgTable("document_types", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameEn: varchar("name_en", { length: 200 }).notNull(),
  nameHi: varchar("name_hi", { length: 200 }).notNull(),
  nameMr: varchar("name_mr", { length: 200 }).notNull(),
  hasExpiry: boolean("has_expiry").default(false).notNull(),
  issuingAuthority: varchar("issuing_authority", { length: 200 }).notNull(),
  howToObtainEn: text("how_to_obtain_en").notNull(),
  howToObtainHi: text("how_to_obtain_hi").notNull(),
  howToObtainMr: text("how_to_obtain_mr").notNull(),
});

export const pgSchemes = pgTable("schemes", {
  id: serial("id").primaryKey(),
  schemeCode: varchar("scheme_code", { length: 64 }).notNull().unique(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  nameEn: varchar("name_en", { length: 300 }).notNull(),
  nameHi: varchar("name_hi", { length: 300 }),
  nameMr: varchar("name_mr", { length: 300 }),
  jurisdiction: varchar("jurisdiction", { length: 16 }).notNull(),
  stateName: varchar("state_name", { length: 100 }),
  departmentName: varchar("department_name", { length: 250 }),
  primaryPortalUrl: varchar("primary_portal_url", { length: 500 }),
  categories: jsonb("categories").$type<string[]>().notNull(),
  summaryEn: text("summary_en").notNull(),
  summaryHi: text("summary_hi"),
  summaryMr: text("summary_mr"),
  howToApply: text("how_to_apply"),
  eligibilitySummary: text("eligibility_summary"),
  helpLine: varchar("help_line", { length: 40 }).default("18001801551").notNull(),
  helpLineNote: text("help_line_note"),
  accent: varchar("accent", { length: 20 }).default("#5FAF78").notNull(),
  tag: varchar("tag", { length: 120 }).notNull(),
  benefitType: varchar("benefit_type", { length: 64 }).notNull(),
  amountMinInr: doublePrecision("amount_min_inr"),
  amountMaxInr: doublePrecision("amount_max_inr"),
  subsidyPercentage: doublePrecision("subsidy_percentage"),
  installmentsPerYear: integer("installments_per_year"),
  benefitDescriptionEn: text("benefit_description_en").notNull(),
  verificationStatus: varchar("verification_status", { length: 32 }).default("verified").notNull(),
  versionNumber: integer("version_number").default(1).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  applicationWindowStatus: varchar("application_window_status", { length: 16 }).default("open").notNull(),
  isPerpetualWindow: boolean("is_perpetual_window").default(true).notNull(),
  requiredDocs: jsonb("required_docs")
    .$type<Array<{ code: string; isMandatory: boolean; requiresVerification: boolean }>>()
    .notNull(),
  ruleTree: jsonb("rule_tree").$type<Record<string, unknown>>().notNull(),
  formInfo: jsonb("form_info")
    .$type<{
      formType: string;
      formName: string;
      portalUrl: string;
      offlinePdfPath: string;
    }>()
    .notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pgSupportedPortals = pgTable("supported_portals", {
  id: serial("id").primaryKey(),
  portalCode: varchar("portal_code", { length: 64 }).notNull().unique(),
  portalName: varchar("portal_name", { length: 200 }).notNull(),
  baseUrl: varchar("base_url", { length: 500 }).notNull(),
  hostPatterns: jsonb("host_patterns").$type<string[]>().notNull(),
  supportedSchemes: jsonb("supported_schemes").$type<string[]>().notNull(),
  loginNotes: text("login_notes").notNull(),
  manualStepsNotice: jsonb("manual_steps_notice").$type<string[]>().notNull(),
  fieldAliases: jsonb("field_aliases").$type<Record<string, string[]>>().notNull(),
  liveTested: boolean("live_tested").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
});

export const pgFarmers = pgTable("farmers", {
  id: serial("id").primaryKey(),
  farmerCode: varchar("farmer_code", { length: 64 }).notNull().unique(),
  onboardingStatus: varchar("onboarding_status", { length: 24 }).default("completed").notNull(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  email: varchar("email", { length: 320 }),
  mobileNumber: varchar("mobile_number", { length: 32 }).default("").notNull(),
  dateOfBirth: varchar("date_of_birth", { length: 20 }),
  age: integer("age"),
  gender: varchar("gender", { length: 32 }).default("male").notNull(),
  farmerCategory: varchar("farmer_category", { length: 32 }).default("small").notNull(),
  casteCategory: varchar("caste_category", { length: 32 }).default("general").notNull(),
  annualIncomeInr: doublePrecision("annual_income_inr").default(120000).notNull(),
  bplFlag: boolean("bpl_flag").default(false).notNull(),
  hasAadhaar: boolean("has_aadhaar").default(true).notNull(),
  aadhaarVerified: boolean("aadhaar_verified").default(true).notNull(),
  aadhaarNumber: varchar("aadhaar_number", { length: 32 }),
  farmerIdCode: varchar("farmer_id_code", { length: 64 }),
  isPmKisanBeneficiary: boolean("is_pm_kisan_beneficiary").default(false).notNull(),
  pmKisanEkycDone: boolean("pm_kisan_ekyc_done").default(false).notNull(),
  isIncomeTaxPayer: boolean("is_income_tax_payer").default(false).notNull(),
  isGovtEmployee: boolean("is_govt_employee").default(false).notNull(),
  isInstitutionalLandholder: boolean("is_institutional_landholder").default(false).notNull(),
  isShgMember: boolean("is_shg_member").default(false).notNull(),
  hasMsedclAgriConnection: boolean("has_msedcl_agri_connection").default(false).notNull(),
  msedclPumpHp: doublePrecision("msedcl_pump_hp"),
  preferredLanguage: varchar("preferred_language", { length: 20 }).default("English").notNull(),
  verificationStatus: varchar("verification_status", { length: 32 }).default("verified").notNull(),
  profileCompletenessPct: integer("profile_completeness_pct").default(90).notNull(),
  state: varchar("state", { length: 100 }).default("Maharashtra").notNull(),
  district: varchar("district", { length: 100 }).default("Nashik").notNull(),
  taluka: varchar("taluka", { length: 100 }).default("").notNull(),
  village: varchar("village", { length: 100 }).default("").notNull(),
  pinCode: varchar("pin_code", { length: 16 }).default("").notNull(),
  isPocraVillage: boolean("is_pocra_village").default(false).notNull(),
  isForestBufferVillage: boolean("is_forest_buffer_village").default(false).notNull(),
  hasLandRecord: boolean("has_land_record").default(true).notNull(),
  ownershipStatus: varchar("ownership_status", { length: 40 }).default("owner").notNull(),
  surveyNumber: varchar("survey_number", { length: 64 }).default("").notNull(),
  gatNumber: varchar("gat_number", { length: 64 }).default("").notNull(),
  totalAreaHa: doublePrecision("total_area_ha").default(1.5).notNull(),
  cultivableAreaHa: doublePrecision("cultivable_area_ha").default(1.5).notNull(),
  landSizeBand: varchar("land_size_band", { length: 64 }).default("1ΓÇô2 hectares").notNull(),
  soilType: varchar("soil_type", { length: 64 }).default("BLACK_COTTON").notNull(),
  irrigationSource: varchar("irrigation_source", { length: 64 }).default("well").notNull(),
  hasPermanentWaterSource: boolean("has_permanent_water_source").default(true).notNull(),
  hasElectricPump: boolean("has_electric_pump").default(false).notNull(),
  isKonkanDivision: boolean("is_konkan_division").default(false).notNull(),
  crops: jsonb("crops")
    .$type<
      Array<{
        cropName: string;
        season: string;
        areaHa: number;
        isHorticulture: boolean;
        isOrganic: boolean;
      }>
    >()
    .notNull(),
  bankName: varchar("bank_name", { length: 160 }).default("Bank of Maharashtra").notNull(),
  bankAccountNumber: varchar("bank_account_number", { length: 64 }).default("").notNull(),
  ifscCode: varchar("ifsc_code", { length: 32 }).default("").notNull(),
  isAadhaarSeeded: boolean("is_aadhaar_seeded").default(true).notNull(),
  isNpciDbtMapped: boolean("is_npci_dbt_mapped").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pgFarmerDocuments = pgTable("farmer_documents", {
  id: serial("id").primaryKey(),
  farmerId: integer("farmer_id").notNull(),
  documentTypeCode: varchar("document_type_code", { length: 64 }).notNull(),
  availabilityStatus: varchar("availability_status", { length: 32 }).default("AVAILABLE").notNull(),
  verificationStatus: varchar("verification_status", { length: 24 }).default("verified").notNull(),
  fileName: varchar("file_name", { length: 255 }),
  fileUri: text("file_uri"),
  mimeType: varchar("mime_type", { length: 120 }),
  fileSize: integer("file_size"),
  expiryDate: varchar("expiry_date", { length: 20 }),
  isFlagOnly: boolean("is_flag_only").default(true).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const pgFarmerSchemeMatches = pgTable("farmer_scheme_matches", {
  id: serial("id").primaryKey(),
  farmerId: integer("farmer_id").notNull(),
  schemeId: integer("scheme_id").notNull(),
  schemeCode: varchar("scheme_code", { length: 64 }).notNull(),
  eligibilityStatus: varchar("eligibility_status", { length: 48 }).notNull(),
  confidenceScore: doublePrecision("confidence_score").notNull(),
  rankScore: doublePrecision("rank_score").notNull(),
  rankPosition: integer("rank_position").notNull(),
  documentReadinessPct: integer("document_readiness_pct").notNull(),
  scoreBreakdown: jsonb("score_breakdown").$type<Record<string, number>>().notNull(),
  passedRules: jsonb("passed_rules").$type<Array<Record<string, unknown>>>().notNull(),
  failedRules: jsonb("failed_rules").$type<Array<Record<string, unknown>>>().notNull(),
  unknownRules: jsonb("unknown_rules").$type<Array<Record<string, unknown>>>().notNull(),
  missingInfo: jsonb("missing_info").$type<Array<Record<string, unknown>>>().notNull(),
  missingDocuments: jsonb("missing_documents").$type<Array<Record<string, unknown>>>().notNull(),
  documentChecklist: jsonb("document_checklist").$type<Array<Record<string, unknown>>>().notNull(),
  verificationWarnings: jsonb("verification_warnings").$type<string[]>().notNull(),
  explanationEn: text("explanation_en").notNull(),
  explanationHi: text("explanation_hi").notNull(),
  explanationMr: text("explanation_mr").notNull(),
  evaluatedAt: timestamp("evaluated_at").defaultNow().notNull(),
});

export const pgSchemeApplications = pgTable("scheme_applications", {
  id: serial("id").primaryKey(),
  farmerId: integer("farmer_id").notNull(),
  schemeId: integer("scheme_id").notNull(),
  schemeCode: varchar("scheme_code", { length: 64 }).notNull(),
  applicationMode: varchar("application_mode", { length: 24 }).default("online_portal").notNull(),
  status: varchar("status", { length: 24 }).default("draft").notNull(),
  confirmedFieldKeys: jsonb("confirmed_field_keys").$type<string[]>().notNull(),
  fieldMappings: jsonb("field_mappings").$type<Array<Record<string, unknown>>>().notNull(),
  portalUrl: varchar("portal_url", { length: 500 }),
  referenceNumber: varchar("reference_number", { length: 120 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
