import {
  boolean,
  double,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ============================================================================
// SCHEMES DATABASE (30 Verified Schemes, Categories, Docs, Rules, Forms, Portals)
// ============================================================================

export const schemeCategories = mysqlTable("scheme_categories", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameEn: varchar("nameEn", { length: 160 }).notNull(),
  nameHi: varchar("nameHi", { length: 160 }).notNull(),
  nameMr: varchar("nameMr", { length: 160 }).notNull(),
});

export const documentTypes = mysqlTable("document_types", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameEn: varchar("nameEn", { length: 200 }).notNull(),
  nameHi: varchar("nameHi", { length: 200 }).notNull(),
  nameMr: varchar("nameMr", { length: 200 }).notNull(),
  hasExpiry: boolean("hasExpiry").default(false).notNull(),
  issuingAuthority: varchar("issuingAuthority", { length: 200 }).notNull(),
  howToObtainEn: text("howToObtainEn").notNull(),
  howToObtainHi: text("howToObtainHi").notNull(),
  howToObtainMr: text("howToObtainMr").notNull(),
});

export const schemes = mysqlTable("schemes", {
  id: int("id").autoincrement().primaryKey(),
  schemeCode: varchar("schemeCode", { length: 64 }).notNull().unique(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  nameEn: varchar("nameEn", { length: 300 }).notNull(),
  nameHi: varchar("nameHi", { length: 300 }),
  nameMr: varchar("nameMr", { length: 300 }),
  jurisdiction: mysqlEnum("jurisdiction", ["central", "state"]).notNull(),
  stateName: varchar("stateName", { length: 100 }),
  departmentName: varchar("departmentName", { length: 250 }),
  primaryPortalUrl: varchar("primaryPortalUrl", { length: 500 }),
  categories: json("categories").$type<string[]>().notNull(),
  summaryEn: text("summaryEn").notNull(),
  summaryHi: text("summaryHi"),
  summaryMr: text("summaryMr"),
  howToApply: text("howToApply"),
  eligibilitySummary: text("eligibilitySummary"),
  helpLine: varchar("helpLine", { length: 40 }).default("18001801551").notNull(),
  helpLineNote: text("helpLineNote"),
  accent: varchar("accent", { length: 20 }).default("#5FAF78").notNull(),
  tag: varchar("tag", { length: 120 }).notNull(),
  benefitType: varchar("benefitType", { length: 64 }).notNull(),
  amountMinInr: double("amountMinInr"),
  amountMaxInr: double("amountMaxInr"),
  subsidyPercentage: double("subsidyPercentage"),
  installmentsPerYear: int("installmentsPerYear"),
  benefitDescriptionEn: text("benefitDescriptionEn").notNull(),
  verificationStatus: mysqlEnum("verificationStatus", [
    "verified",
    "pending_verification",
    "needs_review",
  ])
    .default("verified")
    .notNull(),
  versionNumber: int("versionNumber").default(1).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  applicationWindowStatus: mysqlEnum("applicationWindowStatus", [
    "open",
    "closed",
    "upcoming",
  ])
    .default("open")
    .notNull(),
  isPerpetualWindow: boolean("isPerpetualWindow").default(true).notNull(),
  requiredDocs: json("requiredDocs")
    .$type<Array<{ code: string; isMandatory: boolean; requiresVerification: boolean }>>()
    .notNull(),
  ruleTree: json("ruleTree").$type<Record<string, unknown>>().notNull(),
  formInfo: json("formInfo")
    .$type<{
      formType: string;
      formName: string;
      portalUrl: string;
      offlinePdfPath: string;
    }>()
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const supportedPortals = mysqlTable("supported_portals", {
  id: int("id").autoincrement().primaryKey(),
  portalCode: varchar("portalCode", { length: 64 }).notNull().unique(),
  portalName: varchar("portalName", { length: 200 }).notNull(),
  baseUrl: varchar("baseUrl", { length: 500 }).notNull(),
  hostPatterns: json("hostPatterns").$type<string[]>().notNull(),
  supportedSchemes: json("supportedSchemes").$type<string[]>().notNull(),
  loginNotes: text("loginNotes").notNull(),
  manualStepsNotice: json("manualStepsNotice").$type<string[]>().notNull(),
  fieldAliases: json("fieldAliases").$type<Record<string, string[]>>().notNull(),
  liveTested: boolean("liveTested").default(false).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
});

// ============================================================================
// FARMERS DATABASE (Profiles, Addresses, Landholdings, Crops, Bank, Documents)
// ============================================================================

export const farmers = mysqlTable("farmers", {
  id: int("id").autoincrement().primaryKey(),
  farmerCode: varchar("farmerCode", { length: 64 }).notNull().unique(),
  onboardingStatus: mysqlEnum("onboardingStatus", ["in_progress", "completed"])
    .default("completed")
    .notNull(),
  fullName: varchar("fullName", { length: 200 }).notNull(),
  email: varchar("email", { length: 320 }),
  mobileNumber: varchar("mobileNumber", { length: 32 }).default("").notNull(),
  dateOfBirth: varchar("dateOfBirth", { length: 20 }),
  age: int("age"),
  gender: varchar("gender", { length: 32 }).default("male").notNull(),
  farmerCategory: varchar("farmerCategory", { length: 32 }).default("small").notNull(),
  casteCategory: varchar("casteCategory", { length: 32 }).default("general").notNull(),
  annualIncomeInr: double("annualIncomeInr").default(120000).notNull(),
  bplFlag: boolean("bplFlag").default(false).notNull(),
  hasAadhaar: boolean("hasAadhaar").default(true).notNull(),
  aadhaarVerified: boolean("aadhaarVerified").default(true).notNull(),
  aadhaarNumber: varchar("aadhaarNumber", { length: 32 }),
  farmerIdCode: varchar("farmerIdCode", { length: 64 }),
  isPmKisanBeneficiary: boolean("isPmKisanBeneficiary").default(false).notNull(),
  pmKisanEkycDone: boolean("pmKisanEkycDone").default(false).notNull(),
  isIncomeTaxPayer: boolean("isIncomeTaxPayer").default(false).notNull(),
  isGovtEmployee: boolean("isGovtEmployee").default(false).notNull(),
  isInstitutionalLandholder: boolean("isInstitutionalLandholder").default(false).notNull(),
  isShgMember: boolean("isShgMember").default(false).notNull(),
  hasMsedclAgriConnection: boolean("hasMsedclAgriConnection").default(false).notNull(),
  msedclPumpHp: double("msedclPumpHp"),
  preferredLanguage: varchar("preferredLanguage", { length: 20 }).default("English").notNull(),
  verificationStatus: varchar("verificationStatus", { length: 32 }).default("verified").notNull(),
  profileCompletenessPct: int("profileCompletenessPct").default(90).notNull(),
  // Primary Address
  state: varchar("state", { length: 100 }).default("Maharashtra").notNull(),
  district: varchar("district", { length: 100 }).default("Nashik").notNull(),
  taluka: varchar("taluka", { length: 100 }).default("").notNull(),
  village: varchar("village", { length: 100 }).default("").notNull(),
  pinCode: varchar("pinCode", { length: 16 }).default("").notNull(),
  isPocraVillage: boolean("isPocraVillage").default(false).notNull(),
  isForestBufferVillage: boolean("isForestBufferVillage").default(false).notNull(),
  // Primary Landholding
  hasLandRecord: boolean("hasLandRecord").default(true).notNull(),
  ownershipStatus: varchar("ownershipStatus", { length: 40 }).default("owner").notNull(),
  surveyNumber: varchar("surveyNumber", { length: 64 }).default("").notNull(),
  gatNumber: varchar("gatNumber", { length: 64 }).default("").notNull(),
  totalAreaHa: double("totalAreaHa").default(1.5).notNull(),
  cultivableAreaHa: double("cultivableAreaHa").default(1.5).notNull(),
  landSizeBand: varchar("landSizeBand", { length: 64 }).default("1–2 hectares").notNull(),
  soilType: varchar("soilType", { length: 64 }).default("BLACK_COTTON").notNull(),
  irrigationSource: varchar("irrigationSource", { length: 64 }).default("well").notNull(),
  hasPermanentWaterSource: boolean("hasPermanentWaterSource").default(true).notNull(),
  hasElectricPump: boolean("hasElectricPump").default(false).notNull(),
  isKonkanDivision: boolean("isKonkanDivision").default(false).notNull(),
  // Crops & Bank
  crops: json("crops")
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
  bankName: varchar("bankName", { length: 160 }).default("Bank of Maharashtra").notNull(),
  bankAccountNumber: varchar("bankAccountNumber", { length: 64 }).default("").notNull(),
  ifscCode: varchar("ifscCode", { length: 32 }).default("").notNull(),
  isAadhaarSeeded: boolean("isAadhaarSeeded").default(true).notNull(),
  isNpciDbtMapped: boolean("isNpciDbtMapped").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const farmerDocuments = mysqlTable("farmer_documents", {
  id: int("id").autoincrement().primaryKey(),
  farmerId: int("farmerId").notNull(),
  documentTypeCode: varchar("documentTypeCode", { length: 64 }).notNull(),
  availabilityStatus: mysqlEnum("availabilityStatus", [
    "AVAILABLE",
    "MISSING",
    "EXPIRED",
    "NEEDS_VERIFICATION",
  ])
    .default("AVAILABLE")
    .notNull(),
  verificationStatus: mysqlEnum("verificationStatus", ["verified", "pending", "rejected"])
    .default("verified")
    .notNull(),
  fileName: varchar("fileName", { length: 255 }),
  fileUri: text("fileUri"),
  mimeType: varchar("mimeType", { length: 120 }),
  fileSize: int("fileSize"),
  expiryDate: varchar("expiryDate", { length: 20 }),
  isFlagOnly: boolean("isFlagOnly").default(true).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const farmerSchemeMatches = mysqlTable("farmer_scheme_matches", {
  id: int("id").autoincrement().primaryKey(),
  farmerId: int("farmerId").notNull(),
  schemeId: int("schemeId").notNull(),
  schemeCode: varchar("schemeCode", { length: 64 }).notNull(),
  eligibilityStatus: varchar("eligibilityStatus", { length: 48 }).notNull(),
  confidenceScore: double("confidenceScore").notNull(),
  rankScore: double("rankScore").notNull(),
  rankPosition: int("rankPosition").notNull(),
  documentReadinessPct: int("documentReadinessPct").notNull(),
  scoreBreakdown: json("scoreBreakdown").$type<Record<string, number>>().notNull(),
  passedRules: json("passedRules").$type<Array<Record<string, unknown>>>().notNull(),
  failedRules: json("failedRules").$type<Array<Record<string, unknown>>>().notNull(),
  unknownRules: json("unknownRules").$type<Array<Record<string, unknown>>>().notNull(),
  missingInfo: json("missingInfo").$type<Array<Record<string, unknown>>>().notNull(),
  missingDocuments: json("missingDocuments").$type<Array<Record<string, unknown>>>().notNull(),
  documentChecklist: json("documentChecklist").$type<Array<Record<string, unknown>>>().notNull(),
  verificationWarnings: json("verificationWarnings").$type<string[]>().notNull(),
  explanationEn: text("explanationEn").notNull(),
  explanationHi: text("explanationHi").notNull(),
  explanationMr: text("explanationMr").notNull(),
  evaluatedAt: timestamp("evaluatedAt").defaultNow().notNull(),
});

export const schemeApplications = mysqlTable("scheme_applications", {
  id: int("id").autoincrement().primaryKey(),
  farmerId: int("farmerId").notNull(),
  schemeId: int("schemeId").notNull(),
  schemeCode: varchar("schemeCode", { length: 64 }).notNull(),
  applicationMode: mysqlEnum("applicationMode", ["online_portal", "offline_pdf"])
    .default("online_portal")
    .notNull(),
  status: mysqlEnum("status", [
    "draft",
    "ready_for_review",
    "autofilled",
    "submitted",
  ])
    .default("draft")
    .notNull(),
  confirmedFieldKeys: json("confirmedFieldKeys").$type<string[]>().notNull(),
  fieldMappings: json("fieldMappings").$type<Array<Record<string, unknown>>>().notNull(),
  portalUrl: varchar("portalUrl", { length: 500 }),
  referenceNumber: varchar("referenceNumber", { length: 120 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
