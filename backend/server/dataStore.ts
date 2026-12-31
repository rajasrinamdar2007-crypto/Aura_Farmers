import fs from "node:fs";

import path from "node:path";

import { eq } from "drizzle-orm";

import {

  documentTypes,

  farmers,

  farmerDocuments,

  farmerSchemeMatches,

  schemeApplications,

  schemeCategories,

  schemes,

  supportedPortals,

} from "../drizzle/schema";

import {

  pgDocumentTypes,

  pgFarmerDocuments,

  pgFarmers,

  pgFarmerSchemeMatches,

  pgSchemeApplications,

  pgSchemeCategories,

  pgSchemes,

  pgSupportedPortals,

} from "../drizzle/pgSchema";

import type {

  AutofillFieldItem,

  PortalFieldPreview,

  RankedSchemeEvaluation,

} from "../shared/farmerTypes";

import { getDb } from "./db";

import {

  buildCanonicalAutofillFields,

  detectPortalForSchemeOrUrl,

  getSchemeSpecificFormFields,

  mapFormFieldsToFarmerProfile,

  type PortalFormFieldInput,

} from "./engines/autofill/fieldMapper";

import type { DocumentTypeRecord } from "./engines/eligibility/documentChecker";

import { EligibilityEngine, type SchemeRecordForEngine } from "./engines/eligibility/engine";

import { calculateAge, KONKAN_DISTRICTS, type FarmerRecordForEngine } from "./engines/eligibility/profileResolver";

import { realtimeHub } from "./realtime";

import {

  FARMERS_SEED,

  SUPPORTED_PORTALS_SEED,

  type FarmerSeedItem,

  type PortalSeedItem,

} from "./seed-data/farmersSeed";

import {

  DOCUMENT_TYPES_SEED,

  SCHEME_CATEGORIES_SEED,

  SCHEMES_CATALOG_SEED,

  type RuleGroupSpec,

} from "./seed-data/schemesCatalog";

import { ensureSupabaseSchema, getSupabaseDb } from "./supabaseDb";
import { getSupabaseMirrorStatus, isSupabaseMirrorEnabled, pullSnapshotFromSupabase, scheduleSupabaseMirrorSync, wasRecentlyMirroredLocally, type LocalSnapshot } from "./supabaseMirror";



export interface StoredCategory {

  id: number;

  code: string;

  nameEn: string;

  nameHi: string;

  nameMr: string;

}



export interface StoredDocumentType extends DocumentTypeRecord {

  id: number;

  hasExpiry: boolean;

  issuingAuthority: string;

}



export interface StoredScheme extends SchemeRecordForEngine {

  summaryHi: string | null;

  summaryMr: string | null;

  formInfo: {

    formType: string;

    formName: string;

    portalUrl: string;

    offlinePdfPath: string;

  };

  createdAt: string;

  updatedAt: string;

}



export interface StoredFarmerDocument {

  id: number;

  farmerId: number;

  documentTypeCode: string;

  availabilityStatus: "AVAILABLE" | "MISSING" | "EXPIRED" | "NEEDS_VERIFICATION";

  verificationStatus: "verified" | "pending" | "rejected";

  fileName: string | null;

  fileUri: string | null;

  mimeType: string | null;

  fileSize: number | null;

  expiryDate: string | null;

  isFlagOnly: boolean;

  updatedAt: string;

}



export interface StoredFarmer extends FarmerRecordForEngine {

  onboardingStatus: "in_progress" | "completed";

  email: string | null;

  aadhaarNumber: string | null;

  farmerIdCode: string | null;

  preferredLanguage: "English" | "हिंदी" | "मराठी";

  profileCompletenessPct: number;

  createdAt: string;

  updatedAt: string;

  documents: StoredFarmerDocument[];

}



export interface StoredPortal extends PortalSeedItem {

  id: number;

}



export interface StoredApplication {

  id: number;

  farmerId: number;

  schemeId: number;

  schemeCode: string;

  applicationMode: "online_portal" | "offline_pdf";

  status: "draft" | "ready_for_review" | "autofilled" | "submitted";

  confirmedFieldKeys: string[];

  fieldMappings: PortalFieldPreview[];

  portalUrl: string | null;

  referenceNumber: string | null;

  createdAt: string;

  updatedAt: string;

}



interface LocalDatabaseSnapshot {

  nextIds: {

    categories: number;

    documentTypes: number;

    schemes: number;

    portals: number;

    farmers: number;

    farmerDocuments: number;

    matches: number;

    applications: number;

  };

  categories: StoredCategory[];

  documentTypes: StoredDocumentType[];

  schemes: StoredScheme[];

  portals: StoredPortal[];

  farmers: Omit<StoredFarmer, "documents">[];

  farmerDocuments: StoredFarmerDocument[];

  matches: RankedSchemeEvaluation[];

  applications: StoredApplication[];

}



const DEFAULT_DB_FILE = path.resolve(process.cwd(), ".data", "aura-farmers-db.json");

const engine = new EligibilityEngine();

const LEGACY_PKVY_PORTAL_URL = "https://www.jaivikkheti.in/";

const PGS_INDIA_REGISTRATION_URL = "https://pgsindia-ncof.gov.in/PGSI/user/register";

const PKVY_HOW_TO_APPLY =

  "Use the PGS-India portal for organic farmer certification; confirm current PKVY cluster enrollment with the district Agriculture Office or cluster lead.";



function migrateLegacyPkvyPortal(snapshot: LocalDatabaseSnapshot): boolean {

  const scheme = snapshot.schemes.find((item) => item.slug === "pkvy");

  if (!scheme) return false;



  let changed = false;

  if (scheme.primaryPortalUrl === LEGACY_PKVY_PORTAL_URL) {

    scheme.primaryPortalUrl = PGS_INDIA_REGISTRATION_URL;

    changed = true;

  }

  if (scheme.formInfo.portalUrl === LEGACY_PKVY_PORTAL_URL) {

    scheme.formInfo.portalUrl = PGS_INDIA_REGISTRATION_URL;

    changed = true;

  }

  if (

    scheme.howToApply ===

    "Cluster formation via State Agriculture Department / PGS-India Regional Councils & jaivikkheti.in."

  ) {

    scheme.howToApply = PKVY_HOW_TO_APPLY;

    changed = true;

  }

  if (changed) scheme.updatedAt = new Date().toISOString();

  return changed;

}



function computeCompleteness(farmer: {

  fullName?: string | null;

  district?: string | null;

  state?: string | null;

  mobileNumber?: string | null;

  hasLandRecord?: boolean | null;

  totalAreaHa?: number | null;

  crops?: unknown[] | null;

  bankAccountNumber?: string | null;

  ifscCode?: string | null;

  hasAadhaar?: boolean | null;

}): number {

  let score = 20;

  if (farmer.fullName) score += 15;

  if (farmer.district && farmer.state) score += 10;

  if (farmer.mobileNumber) score += 10;

  if (farmer.hasLandRecord && (farmer.totalAreaHa ?? 0) > 0) score += 15;

  if (farmer.crops && farmer.crops.length > 0) score += 10;

  if (farmer.bankAccountNumber || farmer.ifscCode) score += 10;

  if (farmer.hasAadhaar) score += 10;

  return Math.min(100, score);

}



class FarmerSchemesDataStore {

  private localDb: LocalDatabaseSnapshot | null = null;

  private initialized = false;

  private initPromise: Promise<void> | null = null;

  private dbFilePath = DEFAULT_DB_FILE;

  private forceLocalOnly = false;

  private storageMode: "supabase_postgres" | "mysql" | "local_json" = "local_json";



  setDbFilePathForTests(filePath: string) {

    this.dbFilePath = filePath;

    this.forceLocalOnly = true;

    this.localDb = null;

    this.initialized = false;

    this.initPromise = null;

  }



  getStorageInfo() {

    return {

      mode: this.storageMode,

      dbFilePath: this.storageMode === "local_json" ? this.dbFilePath : null,

      provider:

        this.storageMode === "supabase_postgres"

          ? "Supabase PostgreSQL (bom1)"

          : this.storageMode === "mysql"

            ? "MySQL"

            : isSupabaseMirrorEnabled() && !this.forceLocalOnly
              ? "Supabase REST · Live Realtime"
              : "Local JSON",

      supabaseMirror: getSupabaseMirrorStatus(),

    };

  }



  async ensureInitialized(): Promise<void> {

    if (this.initialized) return;

    if (this.initPromise) return this.initPromise;

    this.initPromise = this._init();

    await this.initPromise;

  }



  private async _init(): Promise<void> {

    if (!this.forceLocalOnly) {

      // 1. Supabase Postgres (Primary Cloud Hosting)

      try {

        const supa = await getSupabaseDb();

        if (supa) {

          await ensureSupabaseSchema(supa.pool);

          this.storageMode = "supabase_postgres";

          const existingSchemes = await supa.db.select().from(pgSchemes).limit(1);

          if (existingSchemes.length === 0) {

            await this.seedSupabase(supa.db);

          }

          this.initialized = true;

          return;

        }

      } catch (err) {

        console.warn(

          "[DataStore] Supabase Postgres unreachable, trying next store:",

          err instanceof Error ? err.message : "",

        );

      }



      // 2. MySQL Fallback (when mysql:// DATABASE_URL is configured)

      const db = await getDb();

      if (db) {

        try {

          const existingSchemes = await db.select().from(schemes).limit(1);

          this.storageMode = "mysql";

          if (existingSchemes.length === 0) {

            await this.seedMysql(db);

          }

          this.initialized = true;

          return;

        } catch (err) {

          console.warn(

            "[DataStore] MySQL unreachable; falling back to local relational store.",

            err instanceof Error ? err.message : "",

          );

        }

      }

    }



    this.storageMode = "local_json";

    this.loadOrSeedLocal();
    if (!this.forceLocalOnly && isSupabaseMirrorEnabled()) {
      try {
        await this.pullFromSupabaseRest();
      } catch (err) {
        console.warn("[DataStore] Initial Supabase REST pull skipped:", err instanceof Error ? err.message : "");
      }
    }
    this.initialized = true;

  }



  // ==========================================================================

  // SUPABASE POSTGRES IMPLEMENTATION

  // ==========================================================================



  private async seedSupabase(

    db: NonNullable<Awaited<ReturnType<typeof getSupabaseDb>>>["db"],

  ): Promise<void> {

    for (const c of SCHEME_CATEGORIES_SEED) {

      await db

        .insert(pgSchemeCategories)

        .values(c)

        .onConflictDoUpdate({ target: pgSchemeCategories.code, set: { nameEn: c.nameEn } });

    }

    for (const d of DOCUMENT_TYPES_SEED) {

      await db

        .insert(pgDocumentTypes)

        .values(d)

        .onConflictDoUpdate({ target: pgDocumentTypes.code, set: { nameEn: d.nameEn } });

    }

    for (const p of SUPPORTED_PORTALS_SEED) {

      await db

        .insert(pgSupportedPortals)

        .values(p)

        .onConflictDoUpdate({

          target: pgSupportedPortals.portalCode,

          set: { portalName: p.portalName },

        });

    }

    for (const s of SCHEMES_CATALOG_SEED) {

      await db

        .insert(pgSchemes)

        .values({

          schemeCode: s.schemeCode,

          slug: s.slug,

          nameEn: s.nameEn,

          nameHi: s.nameHi,

          nameMr: s.nameMr,

          jurisdiction: s.jurisdiction,

          stateName: s.stateName,

          departmentName: s.departmentName,

          primaryPortalUrl: s.primaryPortalUrl,

          categories: s.categories,

          summaryEn: s.summaryEn,

          summaryHi: s.summaryHi,

          summaryMr: s.summaryMr,

          howToApply: s.howToApply,

          eligibilitySummary: s.eligibilitySummary,

          helpLine: s.helpLine,

          helpLineNote: s.helpLineNote,

          accent: s.accent,

          tag: s.tag,

          benefitType: s.benefitType,

          amountMinInr: s.amountMinInr,

          amountMaxInr: s.amountMaxInr,

          subsidyPercentage: s.subsidyPercentage,

          installmentsPerYear: s.installmentsPerYear,

          benefitDescriptionEn: s.benefitDescriptionEn,

          verificationStatus: s.verificationStatus,

          versionNumber: s.versionNumber,

          isActive: s.isActive,

          applicationWindowStatus: s.applicationWindowStatus,

          isPerpetualWindow: s.isPerpetualWindow,

          requiredDocs: s.requiredDocs,

          ruleTree: s.ruleTree as unknown as Record<string, unknown>,

          formInfo: s.formInfo,

        })

        .onConflictDoUpdate({ target: pgSchemes.schemeCode, set: { nameEn: s.nameEn } });

    }



    for (const f of FARMERS_SEED) {

      const existing = await db

        .select()

        .from(pgFarmers)

        .where(eq(pgFarmers.farmerCode, f.farmerCode))

        .limit(1);

      if (existing.length > 0) continue;



      const [inserted] = await db

        .insert(pgFarmers)

        .values({

          farmerCode: f.farmerCode,

          onboardingStatus: f.onboardingStatus,

          fullName: f.fullName,

          email: f.email,

          mobileNumber: f.mobileNumber,

          dateOfBirth: f.dateOfBirth,

          age: calculateAge(f.dateOfBirth),

          gender: f.gender,

          farmerCategory: f.farmerCategory,

          casteCategory: f.casteCategory,

          annualIncomeInr: f.annualIncomeInr,

          bplFlag: f.bplFlag,

          hasAadhaar: f.hasAadhaar,

          aadhaarVerified: f.aadhaarVerified,

          aadhaarNumber: f.aadhaarNumber,

          farmerIdCode: f.farmerIdCode,

          isPmKisanBeneficiary: f.isPmKisanBeneficiary,

          pmKisanEkycDone: f.pmKisanEkycDone,

          isIncomeTaxPayer: f.isIncomeTaxPayer,

          isGovtEmployee: f.isGovtEmployee,

          isInstitutionalLandholder: f.isInstitutionalLandholder,

          isShgMember: f.isShgMember,

          hasMsedclAgriConnection: f.hasMsedclAgriConnection,

          msedclPumpHp: f.msedclPumpHp,

          preferredLanguage: f.preferredLanguage,

          verificationStatus: f.verificationStatus,

          profileCompletenessPct: f.profileCompletenessPct,

          state: f.state,

          district: f.district,

          taluka: f.taluka,

          village: f.village,

          pinCode: f.pinCode,

          isPocraVillage: f.isPocraVillage,

          isForestBufferVillage: f.isForestBufferVillage,

          hasLandRecord: f.hasLandRecord,

          ownershipStatus: f.ownershipStatus,

          surveyNumber: f.surveyNumber,

          gatNumber: f.gatNumber,

          totalAreaHa: f.totalAreaHa,

          cultivableAreaHa: f.cultivableAreaHa,

          landSizeBand: f.landSizeBand,

          soilType: f.soilType,

          irrigationSource: f.irrigationSource,

          hasPermanentWaterSource: f.hasPermanentWaterSource,

          hasElectricPump: f.hasElectricPump,

          isKonkanDivision: f.isKonkanDivision,

          crops: f.crops,

          bankName: f.bankName,

          bankAccountNumber: f.bankAccountNumber,

          ifscCode: f.ifscCode,

          isAadhaarSeeded: f.isAadhaarSeeded,

          isNpciDbtMapped: f.isNpciDbtMapped,

        })

        .returning({ id: pgFarmers.id });



      const farmerId = inserted.id;

      for (const doc of f.documents) {

        await db.insert(pgFarmerDocuments).values({

          farmerId,

          documentTypeCode: doc.documentTypeCode,

          availabilityStatus: doc.availabilityStatus,

          verificationStatus: doc.verificationStatus,

          fileName: `${doc.documentTypeCode.toLowerCase()}.pdf`,

          isFlagOnly: true,

        });

      }

      await this.evaluateFarmerSupabase(db, farmerId);

    }

  }



  private async evaluateFarmerSupabase(

    db: NonNullable<Awaited<ReturnType<typeof getSupabaseDb>>>["db"],

    farmerId: number,

  ): Promise<RankedSchemeEvaluation[]> {

    const farmer = await this.getFarmerSupabase(db, farmerId);

    if (!farmer) return [];

    const allSchemes = await this.listSchemesSupabase(db);

    const docTypes = await this.listDocumentTypesSupabase(db);

    const docTypeMap = new Map<string, DocumentTypeRecord>(docTypes.map((d) => [d.code, d]));



    const ranked = engine.evaluateAllSchemes(farmer, allSchemes, docTypeMap);

    await db.delete(pgFarmerSchemeMatches).where(eq(pgFarmerSchemeMatches.farmerId, farmerId));

    if (ranked.length > 0) {

      await db.insert(pgFarmerSchemeMatches).values(

        ranked.map((item) => ({

          farmerId: item.farmerId,

          schemeId: item.schemeId,

          schemeCode: item.schemeCode,

          eligibilityStatus: item.eligibilityStatus,

          confidenceScore: item.confidenceScore,

          rankScore: item.rankScore,

          rankPosition: item.rankPosition,

          documentReadinessPct: item.documentReadinessPct,

          scoreBreakdown: item.scoreBreakdown as unknown as Record<string, number>,

          passedRules: item.passedRules as unknown as Array<Record<string, unknown>>,

          failedRules: item.failedRules as unknown as Array<Record<string, unknown>>,

          unknownRules: item.unknownRules as unknown as Array<Record<string, unknown>>,

          missingInfo: item.missingInfo as unknown as Array<Record<string, unknown>>,

          missingDocuments: item.missingDocuments as unknown as Array<Record<string, unknown>>,

          documentChecklist: item.documentChecklist as unknown as Array<Record<string, unknown>>,

          verificationWarnings: item.verificationWarnings,

          explanationEn: item.explanationEn,

          explanationHi: item.explanationHi,

          explanationMr: item.explanationMr,

        })),

      );

    }

    return ranked;

  }



  private async listSchemesSupabase(

    db: NonNullable<Awaited<ReturnType<typeof getSupabaseDb>>>["db"],

  ): Promise<StoredScheme[]> {

    const rows = await db.select().from(pgSchemes).orderBy(pgSchemes.id);

    return rows.map((r) => ({

      id: r.id,

      schemeCode: r.schemeCode,

      slug: r.slug,

      nameEn: r.nameEn,

      nameHi: r.nameHi,

      nameMr: r.nameMr,

      jurisdiction: r.jurisdiction as "central" | "state",

      stateName: r.stateName,

      departmentName: r.departmentName,

      primaryPortalUrl: r.primaryPortalUrl,

      categories: r.categories,

      summaryEn: r.summaryEn,

      summaryHi: r.summaryHi,

      summaryMr: r.summaryMr,

      howToApply: r.howToApply,

      eligibilitySummary: r.eligibilitySummary,

      helpLine: r.helpLine,

      helpLineNote: r.helpLineNote,

      accent: r.accent,

      tag: r.tag,

      benefitType: r.benefitType,

      amountMinInr: r.amountMinInr,

      amountMaxInr: r.amountMaxInr,

      subsidyPercentage: r.subsidyPercentage,

      installmentsPerYear: r.installmentsPerYear,

      benefitDescriptionEn: r.benefitDescriptionEn,

      verificationStatus: r.verificationStatus as StoredScheme["verificationStatus"],

      versionNumber: r.versionNumber,

      isActive: r.isActive,

      applicationWindowStatus: r.applicationWindowStatus as StoredScheme["applicationWindowStatus"],

      isPerpetualWindow: r.isPerpetualWindow,

      requiredDocs: r.requiredDocs,

      ruleTree: r.ruleTree as unknown as RuleGroupSpec,

      formInfo: r.formInfo,

      createdAt: r.createdAt.toISOString(),

      updatedAt: r.updatedAt.toISOString(),

    }));

  }



  private async listDocumentTypesSupabase(

    db: NonNullable<Awaited<ReturnType<typeof getSupabaseDb>>>["db"],

  ): Promise<StoredDocumentType[]> {

    const rows = await db.select().from(pgDocumentTypes).orderBy(pgDocumentTypes.id);

    return rows.map((r) => ({ ...r }));

  }



  private async getFarmerSupabase(

    db: NonNullable<Awaited<ReturnType<typeof getSupabaseDb>>>["db"],

    farmerId: number,

  ): Promise<StoredFarmer | null> {

    const rows = await db.select().from(pgFarmers).where(eq(pgFarmers.id, farmerId)).limit(1);

    if (rows.length === 0) return null;

    const f = rows[0];

    const docs = await db.select().from(pgFarmerDocuments).where(eq(pgFarmerDocuments.farmerId, farmerId));

    return {

      ...f,

      onboardingStatus: f.onboardingStatus as StoredFarmer["onboardingStatus"],

      email: f.email ?? null,

      aadhaarNumber: f.aadhaarNumber ?? null,

      farmerIdCode: f.farmerIdCode ?? null,

      preferredLanguage: (f.preferredLanguage as StoredFarmer["preferredLanguage"]) || "English",

      msedclPumpHp: f.msedclPumpHp ?? null,

      dateOfBirth: f.dateOfBirth ?? null,

      createdAt: f.createdAt.toISOString(),

      updatedAt: f.updatedAt.toISOString(),

      documents: docs.map((d) => ({

        id: d.id,

        farmerId: d.farmerId,

        documentTypeCode: d.documentTypeCode,

        availabilityStatus: d.availabilityStatus as StoredFarmerDocument["availabilityStatus"],

        verificationStatus: d.verificationStatus as StoredFarmerDocument["verificationStatus"],

        fileName: d.fileName ?? null,

        fileUri: d.fileUri ?? null,

        mimeType: d.mimeType ?? null,

        fileSize: d.fileSize ?? null,

        expiryDate: d.expiryDate ?? null,

        isFlagOnly: d.isFlagOnly,

        updatedAt: d.updatedAt.toISOString(),

      })),

    };

  }



  // ==========================================================================

  // LOCAL JSON & MYSQL HELPERS

  // ==========================================================================



  private loadOrSeedLocal(): void {

    if (fs.existsSync(this.dbFilePath)) {

      try {

        const raw = fs.readFileSync(this.dbFilePath, "utf-8");

        this.localDb = JSON.parse(raw) as LocalDatabaseSnapshot;

        if (this.localDb?.schemes?.length > 0 && this.localDb?.farmers?.length > 0) {

          if (migrateLegacyPkvyPortal(this.localDb)) this.persistLocal();

          return;

        }

      } catch {

        // Fall through and re-seed

      }

    }



    const now = new Date().toISOString();

    const snapshot: LocalDatabaseSnapshot = {

      nextIds: {

        categories: 1,

        documentTypes: 1,

        schemes: 1,

        portals: 1,

        farmers: 1,

        farmerDocuments: 1,

        matches: 1,

        applications: 1,

      },

      categories: [],

      documentTypes: [],

      schemes: [],

      portals: [],

      farmers: [],

      farmerDocuments: [],

      matches: [],

      applications: [],

    };



    for (const c of SCHEME_CATEGORIES_SEED) {

      snapshot.categories.push({ id: snapshot.nextIds.categories++, ...c });

    }

    for (const d of DOCUMENT_TYPES_SEED) {

      snapshot.documentTypes.push({ id: snapshot.nextIds.documentTypes++, ...d });

    }

    for (const p of SUPPORTED_PORTALS_SEED) {

      snapshot.portals.push({ id: snapshot.nextIds.portals++, ...p });

    }

    for (const s of SCHEMES_CATALOG_SEED) {

      snapshot.schemes.push({

        id: snapshot.nextIds.schemes++,

        ...s,

        createdAt: now,

        updatedAt: now,

      });

    }

    for (const f of FARMERS_SEED) {

      const farmerId = snapshot.nextIds.farmers++;

      const { documents, ...rest } = f;

      snapshot.farmers.push({

        id: farmerId,

        ...rest,

        age: calculateAge(f.dateOfBirth),

        createdAt: now,

        updatedAt: now,

      });

      for (const doc of documents) {

        snapshot.farmerDocuments.push({

          id: snapshot.nextIds.farmerDocuments++,

          farmerId,

          documentTypeCode: doc.documentTypeCode,

          availabilityStatus: doc.availabilityStatus,

          verificationStatus: doc.verificationStatus,

          fileName: `${doc.documentTypeCode.toLowerCase()}.pdf`,

          fileUri: null,

          mimeType: "application/pdf",

          fileSize: null,

          expiryDate: null,

          isFlagOnly: true,

          updatedAt: now,

        });

      }

    }



    this.localDb = snapshot;

    this.recomputeAllLocalMatches();

    this.persistLocal();

  }



  private persistLocal(): void {

    if (!this.localDb) return;

    fs.mkdirSync(path.dirname(this.dbFilePath), { recursive: true });

    fs.writeFileSync(this.dbFilePath, JSON.stringify(this.localDb, null, 2), "utf-8");

    // Keep every field of Supabase in real time even when this instance runs on
    // the local JSON store (Supabase Realtime then broadcasts to all users).
    scheduleSupabaseMirrorSync(this.localDb as unknown as LocalSnapshot);

  }



  private recomputeAllLocalMatches(onlyFarmerId?: number): void {

    if (!this.localDb) return;

    const docTypeMap = new Map<string, DocumentTypeRecord>(

      this.localDb.documentTypes.map((d) => [d.code, d]),

    );

    const targetFarmers = onlyFarmerId

      ? this.localDb.farmers.filter((f) => f.id === onlyFarmerId)

      : this.localDb.farmers;



    for (const f of targetFarmers) {

      const docs = this.localDb.farmerDocuments.filter((d) => d.farmerId === f.id);

      const bundle: StoredFarmer = { ...f, documents: docs };

      const ranked = engine.evaluateAllSchemes(bundle, this.localDb.schemes, docTypeMap);

      this.localDb.matches = [

        ...this.localDb.matches.filter((m) => m.farmerId !== f.id),

        ...ranked,

      ];

    }

  }



  private async seedMysql(db: NonNullable<Awaited<ReturnType<typeof getDb>>>): Promise<void> {

    for (const c of SCHEME_CATEGORIES_SEED) {

      await db.insert(schemeCategories).values(c).onDuplicateKeyUpdate({ set: { nameEn: c.nameEn } });

    }

    for (const d of DOCUMENT_TYPES_SEED) {

      await db.insert(documentTypes).values(d).onDuplicateKeyUpdate({ set: { nameEn: d.nameEn } });

    }

    for (const p of SUPPORTED_PORTALS_SEED) {

      await db

        .insert(supportedPortals)

        .values(p)

        .onDuplicateKeyUpdate({ set: { portalName: p.portalName } });

    }

    for (const s of SCHEMES_CATALOG_SEED) {

      await db

        .insert(schemes)

        .values({

          schemeCode: s.schemeCode,

          slug: s.slug,

          nameEn: s.nameEn,

          nameHi: s.nameHi,

          nameMr: s.nameMr,

          jurisdiction: s.jurisdiction,

          stateName: s.stateName,

          departmentName: s.departmentName,

          primaryPortalUrl: s.primaryPortalUrl,

          categories: s.categories,

          summaryEn: s.summaryEn,

          summaryHi: s.summaryHi,

          summaryMr: s.summaryMr,

          howToApply: s.howToApply,

          eligibilitySummary: s.eligibilitySummary,

          helpLine: s.helpLine,

          helpLineNote: s.helpLineNote,

          accent: s.accent,

          tag: s.tag,

          benefitType: s.benefitType,

          amountMinInr: s.amountMinInr,

          amountMaxInr: s.amountMaxInr,

          subsidyPercentage: s.subsidyPercentage,

          installmentsPerYear: s.installmentsPerYear,

          benefitDescriptionEn: s.benefitDescriptionEn,

          verificationStatus: s.verificationStatus,

          versionNumber: s.versionNumber,

          isActive: s.isActive,

          applicationWindowStatus: s.applicationWindowStatus,

          isPerpetualWindow: s.isPerpetualWindow,

          requiredDocs: s.requiredDocs,

          ruleTree: s.ruleTree as unknown as Record<string, unknown>,

          formInfo: s.formInfo,

        })

        .onDuplicateKeyUpdate({ set: { nameEn: s.nameEn } });

    }



    for (const f of FARMERS_SEED) {

      const existing = await db.select().from(farmers).where(eq(farmers.farmerCode, f.farmerCode)).limit(1);

      if (existing.length > 0) continue;

      const inserted = await db.insert(farmers).values({

        farmerCode: f.farmerCode,

        onboardingStatus: f.onboardingStatus,

        fullName: f.fullName,

        email: f.email,

        mobileNumber: f.mobileNumber,

        dateOfBirth: f.dateOfBirth,

        age: calculateAge(f.dateOfBirth),

        gender: f.gender,

        farmerCategory: f.farmerCategory,

        casteCategory: f.casteCategory,

        annualIncomeInr: f.annualIncomeInr,

        bplFlag: f.bplFlag,

        hasAadhaar: f.hasAadhaar,

        aadhaarVerified: f.aadhaarVerified,

        aadhaarNumber: f.aadhaarNumber,

        farmerIdCode: f.farmerIdCode,

        isPmKisanBeneficiary: f.isPmKisanBeneficiary,

        pmKisanEkycDone: f.pmKisanEkycDone,

        isIncomeTaxPayer: f.isIncomeTaxPayer,

        isGovtEmployee: f.isGovtEmployee,

        isInstitutionalLandholder: f.isInstitutionalLandholder,

        isShgMember: f.isShgMember,

        hasMsedclAgriConnection: f.hasMsedclAgriConnection,

        msedclPumpHp: f.msedclPumpHp,

        preferredLanguage: f.preferredLanguage,

        verificationStatus: f.verificationStatus,

        profileCompletenessPct: f.profileCompletenessPct,

        state: f.state,

        district: f.district,

        taluka: f.taluka,

        village: f.village,

        pinCode: f.pinCode,

        isPocraVillage: f.isPocraVillage,

        isForestBufferVillage: f.isForestBufferVillage,

        hasLandRecord: f.hasLandRecord,

        ownershipStatus: f.ownershipStatus,

        surveyNumber: f.surveyNumber,

        gatNumber: f.gatNumber,

        totalAreaHa: f.totalAreaHa,

        cultivableAreaHa: f.cultivableAreaHa,

        landSizeBand: f.landSizeBand,

        soilType: f.soilType,

        irrigationSource: f.irrigationSource,

        hasPermanentWaterSource: f.hasPermanentWaterSource,

        hasElectricPump: f.hasElectricPump,

        isKonkanDivision: f.isKonkanDivision,

        crops: f.crops,

        bankName: f.bankName,

        bankAccountNumber: f.bankAccountNumber,

        ifscCode: f.ifscCode,

        isAadhaarSeeded: f.isAadhaarSeeded,

        isNpciDbtMapped: f.isNpciDbtMapped,

      });

      const farmerId = Number(inserted[0].insertId);

      for (const doc of f.documents) {

        await db.insert(farmerDocuments).values({

          farmerId,

          documentTypeCode: doc.documentTypeCode,

          availabilityStatus: doc.availabilityStatus,

          verificationStatus: doc.verificationStatus,

          fileName: `${doc.documentTypeCode.toLowerCase()}.pdf`,

          isFlagOnly: true,

        });

      }

      await this.evaluateFarmerMysql(db, farmerId);

    }

  }



  private async evaluateFarmerMysql(

    db: NonNullable<Awaited<ReturnType<typeof getDb>>>,

    farmerId: number,

  ): Promise<RankedSchemeEvaluation[]> {

    const farmer = await this.getFarmerMysql(db, farmerId);

    if (!farmer) return [];

    const allSchemes = await this.listSchemesMysql(db);

    const docTypes = await this.listDocumentTypesMysql(db);

    const docTypeMap = new Map<string, DocumentTypeRecord>(docTypes.map((d) => [d.code, d]));



    const ranked = engine.evaluateAllSchemes(farmer, allSchemes, docTypeMap);

    await db.delete(farmerSchemeMatches).where(eq(farmerSchemeMatches.farmerId, farmerId));

    for (const item of ranked) {

      await db.insert(farmerSchemeMatches).values({

        farmerId: item.farmerId,

        schemeId: item.schemeId,

        schemeCode: item.schemeCode,

        eligibilityStatus: item.eligibilityStatus,

        confidenceScore: item.confidenceScore,

        rankScore: item.rankScore,

        rankPosition: item.rankPosition,

        documentReadinessPct: item.documentReadinessPct,

        scoreBreakdown: item.scoreBreakdown as unknown as Record<string, number>,

        passedRules: item.passedRules as unknown as Array<Record<string, unknown>>,

        failedRules: item.failedRules as unknown as Array<Record<string, unknown>>,

        unknownRules: item.unknownRules as unknown as Array<Record<string, unknown>>,

        missingInfo: item.missingInfo as unknown as Array<Record<string, unknown>>,

        missingDocuments: item.missingDocuments as unknown as Array<Record<string, unknown>>,

        documentChecklist: item.documentChecklist as unknown as Array<Record<string, unknown>>,

        verificationWarnings: item.verificationWarnings,

        explanationEn: item.explanationEn,

        explanationHi: item.explanationHi,

        explanationMr: item.explanationMr,

      });

    }

    return ranked;

  }



  private async listSchemesMysql(

    db: NonNullable<Awaited<ReturnType<typeof getDb>>>,

  ): Promise<StoredScheme[]> {

    const rows = await db.select().from(schemes);

    return rows.map((r) => ({

      id: r.id,

      schemeCode: r.schemeCode,

      slug: r.slug,

      nameEn: r.nameEn,

      nameHi: r.nameHi,

      nameMr: r.nameMr,

      jurisdiction: r.jurisdiction,

      stateName: r.stateName,

      departmentName: r.departmentName,

      primaryPortalUrl: r.primaryPortalUrl,

      categories: r.categories,

      summaryEn: r.summaryEn,

      summaryHi: r.summaryHi,

      summaryMr: r.summaryMr,

      howToApply: r.howToApply,

      eligibilitySummary: r.eligibilitySummary,

      helpLine: r.helpLine,

      helpLineNote: r.helpLineNote,

      accent: r.accent,

      tag: r.tag,

      benefitType: r.benefitType,

      amountMinInr: r.amountMinInr,

      amountMaxInr: r.amountMaxInr,

      subsidyPercentage: r.subsidyPercentage,

      installmentsPerYear: r.installmentsPerYear,

      benefitDescriptionEn: r.benefitDescriptionEn,

      verificationStatus: r.verificationStatus,

      versionNumber: r.versionNumber,

      isActive: r.isActive,

      applicationWindowStatus: r.applicationWindowStatus,

      isPerpetualWindow: r.isPerpetualWindow,

      requiredDocs: r.requiredDocs,

      ruleTree: r.ruleTree as unknown as RuleGroupSpec,

      formInfo: r.formInfo,

      createdAt: r.createdAt.toISOString(),

      updatedAt: r.updatedAt.toISOString(),

    }));

  }



  private async listDocumentTypesMysql(

    db: NonNullable<Awaited<ReturnType<typeof getDb>>>,

  ): Promise<StoredDocumentType[]> {

    const rows = await db.select().from(documentTypes);

    return rows.map((r) => ({ ...r }));

  }



  private async getFarmerMysql(

    db: NonNullable<Awaited<ReturnType<typeof getDb>>>,

    farmerId: number,

  ): Promise<StoredFarmer | null> {

    const rows = await db.select().from(farmers).where(eq(farmers.id, farmerId)).limit(1);

    if (rows.length === 0) return null;

    const f = rows[0];

    const docs = await db.select().from(farmerDocuments).where(eq(farmerDocuments.farmerId, farmerId));

    return {

      ...f,

      email: f.email ?? null,

      aadhaarNumber: f.aadhaarNumber ?? null,

      farmerIdCode: f.farmerIdCode ?? null,

      preferredLanguage: (f.preferredLanguage as StoredFarmer["preferredLanguage"]) || "English",

      msedclPumpHp: f.msedclPumpHp ?? null,

      dateOfBirth: f.dateOfBirth ?? null,

      createdAt: f.createdAt.toISOString(),

      updatedAt: f.updatedAt.toISOString(),

      documents: docs.map((d) => ({

        id: d.id,

        farmerId: d.farmerId,

        documentTypeCode: d.documentTypeCode,

        availabilityStatus: d.availabilityStatus,

        verificationStatus: d.verificationStatus,

        fileName: d.fileName ?? null,

        fileUri: d.fileUri ?? null,

        mimeType: d.mimeType ?? null,

        fileSize: d.fileSize ?? null,

        expiryDate: d.expiryDate ?? null,

        isFlagOnly: d.isFlagOnly,

        updatedAt: d.updatedAt.toISOString(),

      })),

    };

  }



  // ==========================================================================

  // PUBLIC READ OPERATIONS

  // ==========================================================================



  async listCategories(): Promise<StoredCategory[]> {

    await this.ensureInitialized();

    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      return supa.db.select().from(pgSchemeCategories).orderBy(pgSchemeCategories.id);

    }

    if (this.storageMode === "mysql") {

      const db = (await getDb())!;

      return db.select().from(schemeCategories);

    }

    return this.localDb!.categories;

  }



  async listDocumentTypes(): Promise<StoredDocumentType[]> {

    await this.ensureInitialized();

    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      return this.listDocumentTypesSupabase(supa.db);

    }

    if (this.storageMode === "mysql") {

      return this.listDocumentTypesMysql((await getDb())!);

    }

    return this.localDb!.documentTypes;

  }



  async listPortals(): Promise<StoredPortal[]> {

    await this.ensureInitialized();

    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      return supa.db.select().from(pgSupportedPortals).orderBy(pgSupportedPortals.id);

    }

    if (this.storageMode === "mysql") {

      const db = (await getDb())!;

      return db.select().from(supportedPortals);

    }

    return this.localDb!.portals;

  }



  async listSchemes(q?: string, category?: string): Promise<StoredScheme[]> {

    await this.ensureInitialized();

    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      return this.listSchemesSupabase(supa.db);

    }

    if (this.storageMode === "mysql") {

      return this.listSchemesMysql((await getDb())!);

    }

    let list = this.localDb!.schemes;
    if (category && category.trim()) {
      const cLow = category.trim().toLowerCase();
      list = list.filter((s) => s.categories.some((c) => c.toLowerCase() === cLow));
    }
    if (q && q.trim()) {
      const qLow = q.trim().toLowerCase();
      list = list.filter((s) => `${s.schemeCode} ${s.nameEn} ${s.nameHi ?? ""} ${s.nameMr ?? ""} ${s.summaryEn} ${s.tag}`.toLowerCase().includes(qLow));
    }
    return list;

  }




  async pullFromSupabaseRest(onlyTables?: string[], skipIfEcho = false): Promise<void> {
    if (this.forceLocalOnly || !isSupabaseMirrorEnabled() || !this.localDb) return;
    if (skipIfEcho && wasRecentlyMirroredLocally()) return;

    const remote = await pullSnapshotFromSupabase(onlyTables);
    let updated = false;

    const mergeById = <T extends { id: number }>(localRows: T[], incoming?: Record<string, unknown>[]): T[] => {
      if (!incoming || incoming.length === 0) return localRows;
      const byId = new Map<number, T>(localRows.map((r) => [r.id, r]));
      for (const raw of incoming) {
        const id = Number(raw.id);
        if (!Number.isFinite(id)) continue;
        const prev = byId.get(id) ?? ({} as T);
        const cleaned: Record<string, unknown> = { ...prev };
        for (const [k, v] of Object.entries(raw)) {
          if (v !== undefined) cleaned[k] = v;
        }
        cleaned.id = id;
        byId.set(id, cleaned as T);
      }
      updated = true;
      return Array.from(byId.values()).sort((a, b) => a.id - b.id);
    };

    if (remote.categories) {
      this.localDb.categories = mergeById(this.localDb.categories, remote.categories);
      this.localDb.nextIds.categories = Math.max(this.localDb.nextIds.categories, ...this.localDb.categories.map((x) => x.id + 1), 1);
    }
    if (remote.documentTypes) {
      this.localDb.documentTypes = mergeById(this.localDb.documentTypes, remote.documentTypes);
      this.localDb.nextIds.documentTypes = Math.max(this.localDb.nextIds.documentTypes, ...this.localDb.documentTypes.map((x) => x.id + 1), 1);
    }
    if (remote.portals) {
      this.localDb.portals = mergeById(this.localDb.portals, remote.portals);
      this.localDb.nextIds.portals = Math.max(this.localDb.nextIds.portals, ...this.localDb.portals.map((x) => x.id + 1), 1);
    }
    if (remote.schemes) {
      this.localDb.schemes = mergeById(this.localDb.schemes, remote.schemes);
      this.localDb.nextIds.schemes = Math.max(this.localDb.nextIds.schemes, ...this.localDb.schemes.map((x) => x.id + 1), 1);
    }
    if (remote.farmers) {
      this.localDb.farmers = mergeById(this.localDb.farmers, remote.farmers);
      this.localDb.nextIds.farmers = Math.max(this.localDb.nextIds.farmers, ...this.localDb.farmers.map((x) => x.id + 1), 1);
    }
    if (remote.farmerDocuments) {
      this.localDb.farmerDocuments = mergeById(this.localDb.farmerDocuments, remote.farmerDocuments);
      this.localDb.nextIds.farmerDocuments = Math.max(this.localDb.nextIds.farmerDocuments, ...this.localDb.farmerDocuments.map((x) => x.id + 1), 1);
    }
    if (remote.applications) {
      this.localDb.applications = mergeById(this.localDb.applications, remote.applications);
      this.localDb.nextIds.applications = Math.max(this.localDb.nextIds.applications, ...this.localDb.applications.map((x) => x.id + 1), 1);
    }

    if (updated) {
      fs.mkdirSync(path.dirname(this.dbFilePath), { recursive: true });
      fs.writeFileSync(this.dbFilePath, JSON.stringify(this.localDb, null, 2), "utf-8");
    }
  }

  async getSchemeBySlug(slug: string): Promise<StoredScheme | null> {
    return this.getSchemeBySlugOrId(slug);
  }

  async loginByCodeOrMobile(identifier: string) {
    const q = identifier.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const farmersList = await this.listFarmers();
    const found = farmersList.find((f) => {
      const mobDigits = (f.mobileNumber || "").replace(/\D/g, "");
      return (
        f.farmerCode.toLowerCase() === q ||
        f.fullName.toLowerCase() === q ||
        (digits.length >= 6 && mobDigits.endsWith(digits.slice(-10)))
      );
    });
    if (!found) {
      return { ok: false as const, farmer: null, message: "No matching farmer account found" };
    }
    return { ok: true as const, farmer: found, message: "Signed in" };
  }

  async listDocuments(farmerId: number): Promise<StoredFarmerDocument[]> {
    const farmer = await this.getFarmer(farmerId);
    return farmer.documents ?? [];
  }

  async getMatches(farmerId: number): Promise<RankedSchemeEvaluation[]> {
    const evalRes = await this.evaluateFarmer(farmerId);
    return evalRes.results;
  }

  async evaluateAllFarmers() {
    const all = await this.listFarmers();
    const summaries = [];
    for (const f of all) {
      const res = await this.evaluateFarmer(f.id);
      summaries.push({ farmerId: f.id, farmerCode: f.farmerCode, fullName: f.fullName, summary: res.summary });
    }
    return summaries;
  }

  async getSchemeBySlugOrId(identifier: string | number): Promise<StoredScheme | null> {

    const all = await this.listSchemes();

    if (typeof identifier === "number") {

      return all.find((s) => s.id === identifier) ?? null;

    }

    const num = Number(identifier);

    if (!Number.isNaN(num) && Number.isInteger(num) && num > 0) {

      const byId = all.find((s) => s.id === num);

      if (byId) return byId;

    }

    const lower = identifier.toLowerCase();

    return (

      all.find((s) => s.slug.toLowerCase() === lower || s.schemeCode.toLowerCase() === lower) ??

      null

    );

  }



  async listFarmers(): Promise<StoredFarmer[]> {

    await this.ensureInitialized();

    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      const rows = await supa.db.select().from(pgFarmers).orderBy(pgFarmers.id);

      const allDocs = await supa.db.select().from(pgFarmerDocuments);

      return rows.map((f) => ({

        ...f,

        onboardingStatus: f.onboardingStatus as StoredFarmer["onboardingStatus"],

        email: f.email ?? null,

        aadhaarNumber: f.aadhaarNumber ?? null,

        farmerIdCode: f.farmerIdCode ?? null,

        preferredLanguage: (f.preferredLanguage as StoredFarmer["preferredLanguage"]) || "English",

        msedclPumpHp: f.msedclPumpHp ?? null,

        dateOfBirth: f.dateOfBirth ?? null,

        createdAt: f.createdAt.toISOString(),

        updatedAt: f.updatedAt.toISOString(),

        documents: allDocs

          .filter((d) => d.farmerId === f.id)

          .map((d) => ({

            ...d,

            availabilityStatus: d.availabilityStatus as StoredFarmerDocument["availabilityStatus"],

            verificationStatus: d.verificationStatus as StoredFarmerDocument["verificationStatus"],

            fileName: d.fileName ?? null,

            fileUri: d.fileUri ?? null,

            mimeType: d.mimeType ?? null,

            fileSize: d.fileSize ?? null,

            expiryDate: d.expiryDate ?? null,

            updatedAt: d.updatedAt.toISOString(),

          })),

      }));

    }



    if (this.storageMode === "mysql") {

      const db = (await getDb())!;

      const rows = await db.select().from(farmers);

      const allDocs = await db.select().from(farmerDocuments);

      return rows.map((f) => ({

        ...f,

        email: f.email ?? null,

        aadhaarNumber: f.aadhaarNumber ?? null,

        farmerIdCode: f.farmerIdCode ?? null,

        preferredLanguage: (f.preferredLanguage as StoredFarmer["preferredLanguage"]) || "English",

        msedclPumpHp: f.msedclPumpHp ?? null,

        dateOfBirth: f.dateOfBirth ?? null,

        createdAt: f.createdAt.toISOString(),

        updatedAt: f.updatedAt.toISOString(),

        documents: allDocs

          .filter((d) => d.farmerId === f.id)

          .map((d) => ({

            ...d,

            fileName: d.fileName ?? null,

            fileUri: d.fileUri ?? null,

            mimeType: d.mimeType ?? null,

            fileSize: d.fileSize ?? null,

            expiryDate: d.expiryDate ?? null,

            updatedAt: d.updatedAt.toISOString(),

          })),

      }));

    }



    return this.localDb!.farmers.map((f) => ({

      ...f,

      documents: this.localDb!.farmerDocuments.filter((d) => d.farmerId === f.id),

    }));

  }



  async getFarmer(farmerId?: number): Promise<StoredFarmer> {

    const all = await this.listFarmers();

    if (farmerId) {

      const found = all.find((f) => f.id === farmerId);

      if (found) return found;

    }

    return all[0];

  }



  async evaluateFarmer(farmerId?: number): Promise<{

    farmer: StoredFarmer;

    summary: {

      totalSchemes: number;

      likelyEligibleCount: number;

      documentsIncompleteCount: number;

      needsMoreInfoCount: number;

      needsVerificationCount: number;

      notEligibleCount: number;

      schemeInactiveCount: number;

      avgReadinessPct: number;

    };

    results: RankedSchemeEvaluation[];

  }> {

    await this.ensureInitialized();

    const farmer = await this.getFarmer(farmerId);

    const allSchemes = await this.listSchemes();

    const docTypes = await this.listDocumentTypes();

    const docTypeMap = new Map<string, DocumentTypeRecord>(docTypes.map((d) => [d.code, d]));



    const results = engine.evaluateAllSchemes(farmer, allSchemes, docTypeMap);



    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      await this.evaluateFarmerSupabase(supa.db, farmer.id);

    } else if (this.storageMode === "local_json" && this.localDb) {

      this.localDb.matches = [

        ...this.localDb.matches.filter((m) => m.farmerId !== farmer.id),

        ...results,

      ];

      this.persistLocal();

    } else if (this.storageMode === "mysql") {

      const db = (await getDb())!;

      await this.evaluateFarmerMysql(db, farmer.id);

    }



    const counts = {

      likelyEligibleCount: results.filter((r) => r.eligibilityStatus === "LIKELY_ELIGIBLE").length,

      documentsIncompleteCount: results.filter((r) => r.eligibilityStatus === "DOCUMENTS_INCOMPLETE").length,

      needsMoreInfoCount: results.filter((r) => r.eligibilityStatus === "NEEDS_MORE_INFORMATION").length,

      needsVerificationCount: results.filter((r) => r.eligibilityStatus === "NEEDS_VERIFICATION").length,

      notEligibleCount: results.filter((r) => r.eligibilityStatus === "NOT_ELIGIBLE").length,

      schemeInactiveCount: results.filter((r) => r.eligibilityStatus === "SCHEME_INACTIVE").length,

    };

    const avgReadinessPct =

      results.length > 0

        ? Math.round(results.reduce((acc, r) => acc + r.documentReadinessPct, 0) / results.length)

        : 0;



    return {

      farmer,

      summary: {

        totalSchemes: results.length,

        ...counts,

        avgReadinessPct,

      },

      results,

    };

  }



  // ==========================================================================

  // MUTATIONS (WITH REAL-TIME RE-EVALUATION & SSE BROADCAST)

  // ==========================================================================



  async upsertFarmer(input: Partial<FarmerSeedItem> & { id?: number }): Promise<StoredFarmer> {

    await this.ensureInitialized();

    const now = new Date().toISOString();

    const districtLower = (input.district ?? "").trim().toLowerCase();

    const isKonkan = input.isKonkanDivision ?? KONKAN_DISTRICTS.has(districtLower);



    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      const db = supa.db;

      const { documents: inputDocs, ...farmerFields } = input;



      if (input.id) {

        const existing = await this.getFarmerSupabase(db, input.id);

        if (existing) {

          const merged = { ...existing, ...farmerFields, isKonkanDivision: isKonkan };

          await db

            .update(pgFarmers)

            .set({

              fullName: merged.fullName,

              mobileNumber: merged.mobileNumber,

              district: merged.district,

              state: merged.state,

              taluka: merged.taluka,

              village: merged.village,

              gender: merged.gender,

              dateOfBirth: merged.dateOfBirth,

              age: merged.dateOfBirth ? calculateAge(merged.dateOfBirth) : merged.age,

              farmerCategory: merged.farmerCategory,

              casteCategory: merged.casteCategory,

              annualIncomeInr: merged.annualIncomeInr,

              totalAreaHa: merged.totalAreaHa,

              cultivableAreaHa: merged.cultivableAreaHa,

              landSizeBand: merged.landSizeBand,

              irrigationSource: merged.irrigationSource,

              hasPermanentWaterSource: merged.hasPermanentWaterSource,

              hasMsedclAgriConnection: merged.hasMsedclAgriConnection,

              msedclPumpHp: merged.msedclPumpHp,

              isPocraVillage: merged.isPocraVillage,

              isForestBufferVillage: merged.isForestBufferVillage,

              isShgMember: merged.isShgMember,

              isPmKisanBeneficiary: merged.isPmKisanBeneficiary,

              pmKisanEkycDone: merged.pmKisanEkycDone,

              isKonkanDivision: isKonkan,

              surveyNumber: merged.surveyNumber,

              gatNumber: merged.gatNumber,

              crops: merged.crops,

              bankName: merged.bankName,

              aadhaarNumber: merged.aadhaarNumber,

              farmerIdCode: merged.farmerIdCode,

              bankAccountNumber: merged.bankAccountNumber,

              ifscCode: merged.ifscCode,

              profileCompletenessPct: computeCompleteness(merged),

              updatedAt: new Date(),

            })

            .where(eq(pgFarmers.id, input.id));

          await this.evaluateFarmerSupabase(db, input.id);

          realtimeHub.publish({ type: "farmer_updated", farmerId: input.id });

          realtimeHub.publish({ type: "evaluation_completed", farmerId: input.id });

          return this.getFarmer(input.id);

        }

      }



      const code = input.farmerCode || `MH-FARMER-${Date.now().toString().slice(-5)}`;

      const newCrops =

        input.crops && input.crops.length > 0

          ? input.crops

          : [{ cropName: "Onion", season: "rabi", areaHa: input.totalAreaHa ?? 1.5, isHorticulture: true, isOrganic: false }];



      const [inserted] = await db

        .insert(pgFarmers)

        .values({

          farmerCode: code,

          onboardingStatus: "completed",

          fullName: input.fullName || "New Farmer",

          email: input.email || `${code.toLowerCase()}@example.in`,

          mobileNumber: input.mobileNumber || "",

          dateOfBirth: input.dateOfBirth || "1990-01-01",

          age: calculateAge(input.dateOfBirth || "1990-01-01"),

          gender: input.gender || "male",

          farmerCategory: input.farmerCategory || "small",

          casteCategory: input.casteCategory || "general",

          annualIncomeInr: input.annualIncomeInr ?? 120000,

          bplFlag: input.bplFlag ?? false,

          hasAadhaar: input.hasAadhaar ?? true,

          aadhaarVerified: input.aadhaarVerified ?? true,

          aadhaarNumber: input.aadhaarNumber || "",

          farmerIdCode: input.farmerIdCode || "",

          isPmKisanBeneficiary: input.isPmKisanBeneficiary ?? false,

          pmKisanEkycDone: input.pmKisanEkycDone ?? false,

          isIncomeTaxPayer: input.isIncomeTaxPayer ?? false,

          isGovtEmployee: input.isGovtEmployee ?? false,

          isInstitutionalLandholder: input.isInstitutionalLandholder ?? false,

          isShgMember: input.isShgMember ?? false,

          hasMsedclAgriConnection: input.hasMsedclAgriConnection ?? false,

          msedclPumpHp: input.msedclPumpHp ?? null,

          preferredLanguage: input.preferredLanguage || "English",

          verificationStatus: "verified",

          profileCompletenessPct: computeCompleteness(input),

          state: input.state || "Maharashtra",

          district: input.district || "Nashik",

          taluka: input.taluka || "",

          village: input.village || "",

          pinCode: input.pinCode || "",

          isPocraVillage: input.isPocraVillage ?? false,

          isForestBufferVillage: input.isForestBufferVillage ?? false,

          hasLandRecord: input.hasLandRecord ?? true,

          ownershipStatus: input.ownershipStatus || "owner",

          surveyNumber: input.surveyNumber || "",

          gatNumber: input.gatNumber || "",

          totalAreaHa: input.totalAreaHa ?? 1.5,

          cultivableAreaHa: input.cultivableAreaHa ?? input.totalAreaHa ?? 1.5,

          landSizeBand: input.landSizeBand || "1GÇô2 hectares",

          soilType: input.soilType || "BLACK_COTTON",

          irrigationSource: input.irrigationSource || "well",

          hasPermanentWaterSource: input.hasPermanentWaterSource ?? true,

          hasElectricPump: input.hasElectricPump ?? false,

          isKonkanDivision: isKonkan,

          crops: newCrops,

          bankName: input.bankName || "Bank of Maharashtra",

          bankAccountNumber: input.bankAccountNumber || "",

          ifscCode: input.ifscCode || "",

          isAadhaarSeeded: input.isAadhaarSeeded ?? true,

          isNpciDbtMapped: input.isNpciDbtMapped ?? true,

        })

        .returning({ id: pgFarmers.id });



      const newId = inserted.id;

      const initialDocs = inputDocs ?? [

        { documentTypeCode: "AADHAAR", availabilityStatus: "AVAILABLE" as const, verificationStatus: "verified" as const },

        { documentTypeCode: "LAND_7_12", availabilityStatus: "AVAILABLE" as const, verificationStatus: "verified" as const },

      ];

      for (const doc of initialDocs) {

        await db.insert(pgFarmerDocuments).values({

          farmerId: newId,

          documentTypeCode: doc.documentTypeCode,

          availabilityStatus: doc.availabilityStatus,

          verificationStatus: doc.verificationStatus,

          fileName: `${doc.documentTypeCode.toLowerCase()}.pdf`,

          isFlagOnly: true,

        });

      }

      await this.evaluateFarmerSupabase(db, newId);

      realtimeHub.publish({ type: "farmer_updated", farmerId: newId });

      realtimeHub.publish({ type: "evaluation_completed", farmerId: newId });

      return this.getFarmer(newId);

    }



    if (this.storageMode === "local_json" && this.localDb) {

      if (input.id) {

        const idx = this.localDb.farmers.findIndex((f) => f.id === input.id);

        if (idx >= 0) {

          const prev = this.localDb.farmers[idx];

          const { documents: _ignoredDocs, ...farmerFields } = input;

          const next: Omit<StoredFarmer, "documents"> = {

            ...prev,

            ...farmerFields,

            isKonkanDivision: isKonkan,

            age: input.dateOfBirth ? calculateAge(input.dateOfBirth) : prev.age,

            updatedAt: now,

          };

          next.profileCompletenessPct = computeCompleteness(next);

          this.localDb.farmers[idx] = next;



          const hasAadhaarDoc = this.localDb.farmerDocuments.find(

            (d) => d.farmerId === next.id && d.documentTypeCode === "AADHAAR",

          );

          if (next.hasAadhaar && !hasAadhaarDoc) {

            this.localDb.farmerDocuments.push({

              id: this.localDb.nextIds.farmerDocuments++,

              farmerId: next.id,

              documentTypeCode: "AADHAAR",

              availabilityStatus: "AVAILABLE",

              verificationStatus: "verified",

              fileName: "aadhaar.pdf",

              fileUri: null,

              mimeType: "application/pdf",

              fileSize: null,

              expiryDate: null,

              isFlagOnly: true,

              updatedAt: now,

            });

          }



          this.recomputeAllLocalMatches(next.id);

          this.persistLocal();

          realtimeHub.publish({ type: "farmer_updated", farmerId: next.id });

          realtimeHub.publish({ type: "evaluation_completed", farmerId: next.id });

          return this.getFarmer(next.id);

        }

      }



      const newId = this.localDb.nextIds.farmers++;

      const code = input.farmerCode || `MH-FARMER-${String(newId).padStart(3, "0")}`;

      const created: Omit<StoredFarmer, "documents"> = {

        id: newId,

        farmerCode: code,

        onboardingStatus: "completed",

        fullName: input.fullName || "New Farmer",

        email: input.email || `${code.toLowerCase()}@example.in`,

        mobileNumber: input.mobileNumber || "",

        dateOfBirth: input.dateOfBirth || "1990-01-01",

        age: calculateAge(input.dateOfBirth || "1990-01-01"),

        gender: input.gender || "male",

        farmerCategory: input.farmerCategory || "small",

        casteCategory: input.casteCategory || "general",

        annualIncomeInr: input.annualIncomeInr ?? 120000,

        bplFlag: input.bplFlag ?? false,

        hasAadhaar: input.hasAadhaar ?? true,

        aadhaarVerified: input.aadhaarVerified ?? true,

        aadhaarNumber: input.aadhaarNumber || "",

        farmerIdCode: input.farmerIdCode || "",

        isPmKisanBeneficiary: input.isPmKisanBeneficiary ?? false,

        pmKisanEkycDone: input.pmKisanEkycDone ?? false,

        isIncomeTaxPayer: input.isIncomeTaxPayer ?? false,

        isGovtEmployee: input.isGovtEmployee ?? false,

        isInstitutionalLandholder: input.isInstitutionalLandholder ?? false,

        isShgMember: input.isShgMember ?? false,

        hasMsedclAgriConnection: input.hasMsedclAgriConnection ?? false,

        msedclPumpHp: input.msedclPumpHp ?? null,

        preferredLanguage: input.preferredLanguage || "English",

        verificationStatus: "verified",

        profileCompletenessPct: 85,

        state: input.state || "Maharashtra",

        district: input.district || "Nashik",

        taluka: input.taluka || "",

        village: input.village || "",

        pinCode: input.pinCode || "",

        isPocraVillage: input.isPocraVillage ?? false,

        isForestBufferVillage: input.isForestBufferVillage ?? false,

        hasLandRecord: input.hasLandRecord ?? true,

        ownershipStatus: input.ownershipStatus || "owner",

        surveyNumber: input.surveyNumber || "",

        gatNumber: input.gatNumber || "",

        totalAreaHa: input.totalAreaHa ?? 1.5,

        cultivableAreaHa: input.cultivableAreaHa ?? input.totalAreaHa ?? 1.5,

        landSizeBand: input.landSizeBand || "1GÇô2 hectares",

        soilType: input.soilType || "BLACK_COTTON",

        irrigationSource: input.irrigationSource || "well",

        hasPermanentWaterSource: input.hasPermanentWaterSource ?? true,

        hasElectricPump: input.hasElectricPump ?? false,

        isKonkanDivision: isKonkan,

        crops:

          input.crops && input.crops.length > 0

            ? input.crops

            : [{ cropName: "Onion", season: "rabi", areaHa: 1.5, isHorticulture: true, isOrganic: false }],

        bankName: input.bankName || "Bank of Maharashtra",

        bankAccountNumber: input.bankAccountNumber || "",

        ifscCode: input.ifscCode || "",

        isAadhaarSeeded: input.isAadhaarSeeded ?? true,

        isNpciDbtMapped: input.isNpciDbtMapped ?? true,

        createdAt: now,

        updatedAt: now,

      };

      created.profileCompletenessPct = computeCompleteness(created);

      this.localDb.farmers.push(created);



      const initialDocs = input.documents ?? [

        { documentTypeCode: "AADHAAR", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },

        { documentTypeCode: "LAND_7_12", availabilityStatus: "AVAILABLE", verificationStatus: "verified" },

      ];

      for (const doc of initialDocs) {

        this.localDb.farmerDocuments.push({

          id: this.localDb.nextIds.farmerDocuments++,

          farmerId: newId,

          documentTypeCode: doc.documentTypeCode,

          availabilityStatus: doc.availabilityStatus,

          verificationStatus: doc.verificationStatus,

          fileName: `${doc.documentTypeCode.toLowerCase()}.pdf`,

          fileUri: null,

          mimeType: "application/pdf",

          fileSize: null,

          expiryDate: null,

          isFlagOnly: true,

          updatedAt: now,

        });

      }



      this.recomputeAllLocalMatches(newId);

      this.persistLocal();

      realtimeHub.publish({ type: "farmer_updated", farmerId: newId });

      realtimeHub.publish({ type: "evaluation_completed", farmerId: newId });

      return this.getFarmer(newId);

    }



    // MySQL path

    const db = (await getDb())!;

    const code = input.farmerCode || `MH-FARMER-${Date.now().toString().slice(-4)}`;

    const inserted = await db.insert(farmers).values({

      farmerCode: code,

      fullName: input.fullName || "New Farmer",

      mobileNumber: input.mobileNumber || "",

      state: input.state || "Maharashtra",

      district: input.district || "Nashik",

      taluka: input.taluka || "",

      village: input.village || "",

      gender: input.gender || "male",

      farmerCategory: input.farmerCategory || "small",

      casteCategory: input.casteCategory || "general",

      annualIncomeInr: input.annualIncomeInr ?? 120000,

      totalAreaHa: input.totalAreaHa ?? 1.5,

      cultivableAreaHa: input.cultivableAreaHa ?? 1.5,

      landSizeBand: input.landSizeBand || "1GÇô2 hectares",

      irrigationSource: input.irrigationSource || "well",

      hasPermanentWaterSource: input.hasPermanentWaterSource ?? true,

      isKonkanDivision: isKonkan,

      crops: input.crops ?? [{ cropName: "Onion", season: "rabi", areaHa: 1.5, isHorticulture: true, isOrganic: false }],

    });

    const newId = Number(inserted[0].insertId);

    await this.evaluateFarmerMysql(db, newId);

    realtimeHub.publish({ type: "farmer_updated", farmerId: newId });

    realtimeHub.publish({ type: "evaluation_completed", farmerId: newId });

    return this.getFarmer(newId);

  }



  async setFarmerDocument(input: {

    farmerId: number;

    documentTypeCode: string;

    availabilityStatus: "AVAILABLE" | "MISSING" | "EXPIRED" | "NEEDS_VERIFICATION";

    verificationStatus?: "verified" | "pending" | "rejected";

    fileName?: string | null;

    fileUri?: string | null;

    mimeType?: string | null;

    fileSize?: number | null;

  }): Promise<StoredFarmer> {

    await this.ensureInitialized();

    const now = new Date().toISOString();

    const verStatus =

      input.verificationStatus ?? (input.availabilityStatus === "AVAILABLE" ? "verified" : "pending");



    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      const db = supa.db;

      const existing = await db

        .select()

        .from(pgFarmerDocuments)

        .where(eq(pgFarmerDocuments.farmerId, input.farmerId));

      const match = existing.find((d) => d.documentTypeCode === input.documentTypeCode);

      if (input.availabilityStatus === "MISSING" && match) {

        await db.delete(pgFarmerDocuments).where(eq(pgFarmerDocuments.id, match.id));

      } else if (match) {

        await db

          .update(pgFarmerDocuments)

          .set({

            availabilityStatus: input.availabilityStatus,

            verificationStatus: verStatus,

            fileName: input.fileName ?? match.fileName,

            fileUri: input.fileUri ?? match.fileUri,

            mimeType: input.mimeType ?? match.mimeType,

            fileSize: input.fileSize ?? match.fileSize,

            updatedAt: new Date(),

          })

          .where(eq(pgFarmerDocuments.id, match.id));

      } else if (input.availabilityStatus !== "MISSING") {

        await db.insert(pgFarmerDocuments).values({

          farmerId: input.farmerId,

          documentTypeCode: input.documentTypeCode,

          availabilityStatus: input.availabilityStatus,

          verificationStatus: verStatus,

          fileName: input.fileName ?? `${input.documentTypeCode.toLowerCase()}.pdf`,

          fileUri: input.fileUri ?? null,

          mimeType: input.mimeType ?? "application/pdf",

          fileSize: input.fileSize ?? null,

          isFlagOnly: !input.fileUri,

        });

      }

      await this.evaluateFarmerSupabase(db, input.farmerId);

    } else if (this.storageMode === "local_json" && this.localDb) {

      const existing = this.localDb.farmerDocuments.find(

        (d) => d.farmerId === input.farmerId && d.documentTypeCode === input.documentTypeCode,

      );

      if (input.availabilityStatus === "MISSING") {

        this.localDb.farmerDocuments = this.localDb.farmerDocuments.filter(

          (d) => !(d.farmerId === input.farmerId && d.documentTypeCode === input.documentTypeCode),

        );

      } else if (existing) {

        existing.availabilityStatus = input.availabilityStatus;

        existing.verificationStatus = verStatus;

        if (input.fileName !== undefined) existing.fileName = input.fileName;

        if (input.fileUri !== undefined) existing.fileUri = input.fileUri;

        if (input.mimeType !== undefined) existing.mimeType = input.mimeType;

        if (input.fileSize !== undefined) existing.fileSize = input.fileSize;

        existing.updatedAt = now;

      } else {

        this.localDb.farmerDocuments.push({

          id: this.localDb.nextIds.farmerDocuments++,

          farmerId: input.farmerId,

          documentTypeCode: input.documentTypeCode,

          availabilityStatus: input.availabilityStatus,

          verificationStatus: verStatus,

          fileName: input.fileName ?? `${input.documentTypeCode.toLowerCase()}.pdf`,

          fileUri: input.fileUri ?? null,

          mimeType: input.mimeType ?? "application/pdf",

          fileSize: input.fileSize ?? null,

          expiryDate: null,

          isFlagOnly: !input.fileUri,

          updatedAt: now,

        });

      }



      this.recomputeAllLocalMatches(input.farmerId);

      this.persistLocal();

    } else {

      const db = (await getDb())!;

      const existing = await db

        .select()

        .from(farmerDocuments)

        .where(eq(farmerDocuments.farmerId, input.farmerId));

      const match = existing.find((d) => d.documentTypeCode === input.documentTypeCode);

      if (input.availabilityStatus === "MISSING" && match) {

        await db.delete(farmerDocuments).where(eq(farmerDocuments.id, match.id));

      } else if (match) {

        await db

          .update(farmerDocuments)

          .set({

            availabilityStatus: input.availabilityStatus,

            verificationStatus: verStatus,

            fileName: input.fileName ?? match.fileName,

            fileUri: input.fileUri ?? match.fileUri,

            mimeType: input.mimeType ?? match.mimeType,

            fileSize: input.fileSize ?? match.fileSize,

          })

          .where(eq(farmerDocuments.id, match.id));

      } else if (input.availabilityStatus !== "MISSING") {

        await db.insert(farmerDocuments).values({

          farmerId: input.farmerId,

          documentTypeCode: input.documentTypeCode,

          availabilityStatus: input.availabilityStatus,

          verificationStatus: verStatus,

          fileName: input.fileName ?? `${input.documentTypeCode.toLowerCase()}.pdf`,

          fileUri: input.fileUri ?? null,

          mimeType: input.mimeType ?? "application/pdf",

          fileSize: input.fileSize ?? null,

          isFlagOnly: !input.fileUri,

        });

      }

      await this.evaluateFarmerMysql(db, input.farmerId);

    }



    realtimeHub.publish({ type: "document_updated", farmerId: input.farmerId });

    realtimeHub.publish({ type: "evaluation_completed", farmerId: input.farmerId });

    return this.getFarmer(input.farmerId);

  }



  async createOrUpdateScheme(input: {

    id?: number;

    schemeCode: string;

    nameEn: string;

    nameHi?: string | null;

    nameMr?: string | null;

    jurisdiction: "central" | "state";

    stateName?: string | null;

    departmentName?: string | null;

    primaryPortalUrl?: string | null;

    categories: string[];

    summaryEn: string;

    howToApply?: string | null;
    eligibilitySummary?: string | null;
    helpLine?: string;
    helpLineNote?: string | null;
    summaryHi?: string | null;
    summaryMr?: string | null;
    verificationStatus?: "verified" | "pending_verification" | "needs_review";
    formInfo?: StoredScheme["formInfo"] & { crawlerAudit?: Record<string, unknown> };

    tag?: string;

    benefitType?: string;

    amountMaxInr?: number | null;

    subsidyPercentage?: number | null;

    benefitDescriptionEn?: string;

    isActive?: boolean;

  }): Promise<StoredScheme> {

    await this.ensureInitialized();

    const now = new Date().toISOString();

    const codeUpper = input.schemeCode.toUpperCase();

    const slug = input.schemeCode.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const defaultRuleTree: RuleGroupSpec = {

      logicalOperator: "AND",

      groupName: `${codeUpper} Eligibility`,

      rules: [

        {

          ruleCode: `${codeUpper}_LAND`,

          ruleName: "Cultivable Land Record",

          descriptionEn: "Farmer must hold cultivable land record",

          fieldPath: "land.has_land_record",

          operator: "EQUALS",

          expectedValue: true,

          isMandatory: true,

          verificationStatus: "verified",

        },

        ...(input.jurisdiction === "state"

          ? [

              {

                ruleCode: `${codeUpper}_STATE`,

                ruleName: "Maharashtra Resident",

                descriptionEn: "Must be a resident farmer of Maharashtra",

                fieldPath: "address.state",

                operator: "EQUALS",

                expectedValue: input.stateName || "Maharashtra",

                isMandatory: true,

                verificationStatus: "verified" as const,

              },

            ]

          : []),

      ],

      children: [],

    };

    const defaultDocs = [

      { code: "AADHAAR", isMandatory: true, requiresVerification: true },

      { code: "LAND_7_12", isMandatory: true, requiresVerification: false },

      { code: "BANK_PASSBOOK", isMandatory: true, requiresVerification: false },

    ];

    const defaultForm = {

      formType: "ONLINE_APPLICATION",

      formName: `${input.nameEn} Application`,

      portalUrl: input.primaryPortalUrl ?? "https://mahadbt.maharashtra.gov.in/",

      offlinePdfPath: "",

    };



    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      const db = supa.db;

      if (input.id) {

        await db

          .update(pgSchemes)

          .set({

            nameEn: input.nameEn,

            nameHi: input.nameHi ?? null,

            nameMr: input.nameMr ?? null,

            jurisdiction: input.jurisdiction,

            summaryEn: input.summaryEn,

            isActive: input.isActive ?? true,

            updatedAt: new Date(),

          })

          .where(eq(pgSchemes.id, input.id));

        realtimeHub.publish({ type: "scheme_updated", schemeId: input.id });

        return (await this.getSchemeBySlugOrId(input.id))!;

      }



      const [inserted] = await db

        .insert(pgSchemes)

        .values({

          schemeCode: codeUpper,

          slug,

          nameEn: input.nameEn,

          nameHi: input.nameHi ?? null,

          nameMr: input.nameMr ?? null,

          jurisdiction: input.jurisdiction,

          stateName: input.stateName ?? (input.jurisdiction === "state" ? "Maharashtra" : null),

          departmentName: input.departmentName ?? "Department of Agriculture",

          primaryPortalUrl: input.primaryPortalUrl ?? "https://mahadbt.maharashtra.gov.in/",

          categories: input.categories.length > 0 ? input.categories : ["income"],

          summaryEn: input.summaryEn,

          summaryHi: input.nameHi ?? input.summaryEn,

          summaryMr: input.nameMr ?? input.summaryEn,

          howToApply: input.howToApply ?? "Apply via official government portal.",

          eligibilitySummary: input.summaryEn,

          helpLine: "18001801551",

          helpLineNote: "Government Kisan Call Centre",

          accent: "#5FAF78",

          tag: input.tag ?? "Verified Scheme",

          benefitType: input.benefitType ?? "subsidy",

          amountMinInr: null,

          amountMaxInr: input.amountMaxInr ?? null,

          subsidyPercentage: input.subsidyPercentage ?? null,

          installmentsPerYear: null,

          benefitDescriptionEn: input.benefitDescriptionEn ?? input.summaryEn,

          verificationStatus: "verified",

          versionNumber: 1,

          isActive: input.isActive ?? true,

          applicationWindowStatus: "open",

          isPerpetualWindow: true,

          requiredDocs: defaultDocs,

          ruleTree: defaultRuleTree as unknown as Record<string, unknown>,

          formInfo: defaultForm,

        })

        .returning({ id: pgSchemes.id });



      realtimeHub.publish({ type: "scheme_updated", schemeId: inserted.id });

      return (await this.getSchemeBySlugOrId(inserted.id))!;

    }



    if (this.storageMode === "local_json" && this.localDb) {

      if (input.id) {

        const idx = this.localDb.schemes.findIndex((s) => s.id === input.id);

        if (idx >= 0) {

          const prev = this.localDb.schemes[idx];

          this.localDb.schemes[idx] = {
            ...prev,
            ...input,
            formInfo: input.formInfo ? { ...prev.formInfo, ...input.formInfo } : prev.formInfo,
            updatedAt: now,
          };

          this.recomputeAllLocalMatches();

          this.persistLocal();

          realtimeHub.publish({ type: "scheme_updated", schemeId: prev.id });

          return this.localDb.schemes[idx];

        }

      }



      const newId = this.localDb.nextIds.schemes++;

      const created: StoredScheme = {

        id: newId,

        schemeCode: codeUpper,

        slug,

        nameEn: input.nameEn,

        nameHi: input.nameHi ?? null,

        nameMr: input.nameMr ?? null,

        jurisdiction: input.jurisdiction,

        stateName: input.stateName ?? (input.jurisdiction === "state" ? "Maharashtra" : null),

        departmentName: input.departmentName ?? "Department of Agriculture",

        primaryPortalUrl: input.primaryPortalUrl ?? "https://mahadbt.maharashtra.gov.in/",

        categories: input.categories.length > 0 ? input.categories : ["income"],

        summaryEn: input.summaryEn,

        summaryHi: input.nameHi ?? input.summaryEn,

        summaryMr: input.nameMr ?? input.summaryEn,

        howToApply: input.howToApply ?? "Apply via official government portal.",

        eligibilitySummary: input.summaryEn,

        helpLine: "18001801551",

        helpLineNote: "Government Kisan Call Centre",

        accent: "#5FAF78",

        tag: input.tag ?? "Verified Scheme",

        benefitType: input.benefitType ?? "subsidy",

        amountMinInr: null,

        amountMaxInr: input.amountMaxInr ?? null,

        subsidyPercentage: input.subsidyPercentage ?? null,

        installmentsPerYear: null,

        benefitDescriptionEn: input.benefitDescriptionEn ?? input.summaryEn,

        verificationStatus: "verified",

        versionNumber: 1,

        isActive: input.isActive ?? true,

        applicationWindowStatus: "open",

        isPerpetualWindow: true,

        requiredDocs: defaultDocs,

        ruleTree: defaultRuleTree,

        formInfo: defaultForm,

        createdAt: now,

        updatedAt: now,

      };

      this.localDb.schemes.push(created);

      this.recomputeAllLocalMatches();

      this.persistLocal();

      realtimeHub.publish({ type: "scheme_updated", schemeId: newId });

      return created;

    }



    throw new Error("MySQL scheme mutation not implemented in fallback mode");

  }



  // ==========================================================================

  // AUTOFILL PAYLOAD, PORTAL FIELD MAPPING & APPLICATION WORKFLOW

  // ==========================================================================



  async getAutofillBundle(

    farmerId: number,

    schemeIdOrSlug: string | number,

    customFields?: PortalFormFieldInput[],

  ): Promise<{

    farmer: StoredFarmer;

    scheme: StoredScheme;

    portal: PortalSeedItem | null;

    canonicalFields: Record<string, AutofillFieldItem>;

    mappedFields: PortalFieldPreview[];

  }> {

    await this.ensureInitialized();

    const farmer = await this.getFarmer(farmerId);

    const scheme = (await this.getSchemeBySlugOrId(schemeIdOrSlug)) ?? (await this.listSchemes())[0];

    const portals = await this.listPortals();

    const portal = detectPortalForSchemeOrUrl(scheme.schemeCode, scheme.primaryPortalUrl, portals);

    const canonicalFields = buildCanonicalAutofillFields(farmer, true);



    const formFields = customFields ?? getSchemeSpecificFormFields(scheme.schemeCode);

    const mappedFields = mapFormFieldsToFarmerProfile(formFields, portal, canonicalFields);



    return { farmer, scheme, portal, canonicalFields, mappedFields };

  }



  async listApplications(farmerId: number): Promise<StoredApplication[]> {

    await this.ensureInitialized();

    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      const rows = await supa.db

        .select()

        .from(pgSchemeApplications)

        .where(eq(pgSchemeApplications.farmerId, farmerId));

      return rows

        .map((r) => ({

          ...r,

          applicationMode: r.applicationMode as StoredApplication["applicationMode"],

          status: r.status as StoredApplication["status"],

          fieldMappings: r.fieldMappings as unknown as PortalFieldPreview[],

          portalUrl: r.portalUrl ?? null,

          referenceNumber: r.referenceNumber ?? null,

          createdAt: r.createdAt.toISOString(),

          updatedAt: r.updatedAt.toISOString(),

        }))

        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    }

    if (this.storageMode === "mysql") {

      const db = (await getDb())!;

      const rows = await db

        .select()

        .from(schemeApplications)

        .where(eq(schemeApplications.farmerId, farmerId));

      return rows.map((r) => ({

        ...r,

        fieldMappings: r.fieldMappings as unknown as PortalFieldPreview[],

        portalUrl: r.portalUrl ?? null,

        referenceNumber: r.referenceNumber ?? null,

        createdAt: r.createdAt.toISOString(),

        updatedAt: r.updatedAt.toISOString(),

      }));

    }

    return this.localDb!.applications

      .filter((a) => a.farmerId === farmerId)

      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  }



  async saveApplicationDraft(input: {

    farmerId: number;

    schemeId: number;

    confirmedFieldKeys: string[];

    status?: StoredApplication["status"];

    referenceNumber?: string | null;

  }): Promise<StoredApplication> {

    await this.ensureInitialized();

    const bundle = await this.getAutofillBundle(input.farmerId, input.schemeId);

    const now = new Date().toISOString();

    const confirmedSet = new Set(input.confirmedFieldKeys);

    const updatedMappings = bundle.mappedFields.map((m) => ({

      ...m,

      approved: confirmedSet.has(m.fieldKey),

    }));



    if (this.storageMode === "supabase_postgres") {

      const supa = (await getSupabaseDb())!;

      const db = supa.db;

      const existingList = await db

        .select()

        .from(pgSchemeApplications)

        .where(eq(pgSchemeApplications.farmerId, input.farmerId));

      const existing = existingList.find((a) => a.schemeId === bundle.scheme.id);



      if (existing) {

        const [updated] = await db

          .update(pgSchemeApplications)

          .set({

            confirmedFieldKeys: input.confirmedFieldKeys,

            fieldMappings: updatedMappings as unknown as Array<Record<string, unknown>>,

            status: input.status ?? "ready_for_review",

            referenceNumber:

              input.referenceNumber !== undefined ? input.referenceNumber : existing.referenceNumber,

            updatedAt: new Date(),

          })

          .where(eq(pgSchemeApplications.id, existing.id))

          .returning();

        realtimeHub.publish({

          type: "application_updated",

          farmerId: input.farmerId,

          schemeId: bundle.scheme.id,

        });

        return {

          ...updated,

          applicationMode: updated.applicationMode as StoredApplication["applicationMode"],

          status: updated.status as StoredApplication["status"],

          fieldMappings: updated.fieldMappings as unknown as PortalFieldPreview[],

          portalUrl: updated.portalUrl ?? null,

          referenceNumber: updated.referenceNumber ?? null,

          createdAt: updated.createdAt.toISOString(),

          updatedAt: updated.updatedAt.toISOString(),

        };

      }



      const [inserted] = await db

        .insert(pgSchemeApplications)

        .values({

          farmerId: input.farmerId,

          schemeId: bundle.scheme.id,

          schemeCode: bundle.scheme.schemeCode,

          applicationMode: "online_portal",

          status: input.status ?? "ready_for_review",

          confirmedFieldKeys: input.confirmedFieldKeys,

          fieldMappings: updatedMappings as unknown as Array<Record<string, unknown>>,

          portalUrl: bundle.scheme.primaryPortalUrl,

          referenceNumber: input.referenceNumber ?? null,

        })

        .returning();

      realtimeHub.publish({

        type: "application_updated",

        farmerId: input.farmerId,

        schemeId: bundle.scheme.id,

      });

      return {

        ...inserted,

        applicationMode: inserted.applicationMode as StoredApplication["applicationMode"],

        status: inserted.status as StoredApplication["status"],

        fieldMappings: inserted.fieldMappings as unknown as PortalFieldPreview[],

        portalUrl: inserted.portalUrl ?? null,

        referenceNumber: inserted.referenceNumber ?? null,

        createdAt: inserted.createdAt.toISOString(),

        updatedAt: inserted.updatedAt.toISOString(),

      };

    }



    if (this.storageMode === "local_json" && this.localDb) {

      const existing = this.localDb.applications.find(

        (a) => a.farmerId === input.farmerId && a.schemeId === bundle.scheme.id,

      );

      if (existing) {

        existing.confirmedFieldKeys = input.confirmedFieldKeys;

        existing.fieldMappings = updatedMappings;

        existing.status = input.status ?? "ready_for_review";

        if (input.referenceNumber !== undefined) existing.referenceNumber = input.referenceNumber;

        existing.updatedAt = now;

        this.persistLocal();

        realtimeHub.publish({

          type: "application_updated",

          farmerId: input.farmerId,

          schemeId: bundle.scheme.id,

        });

        return existing;

      }



      const appRec: StoredApplication = {

        id: this.localDb.nextIds.applications++,

        farmerId: input.farmerId,

        schemeId: bundle.scheme.id,

        schemeCode: bundle.scheme.schemeCode,

        applicationMode: "online_portal",

        status: input.status ?? "ready_for_review",

        confirmedFieldKeys: input.confirmedFieldKeys,

        fieldMappings: updatedMappings,

        portalUrl: bundle.scheme.primaryPortalUrl,

        referenceNumber: input.referenceNumber ?? null,

        createdAt: now,

        updatedAt: now,

      };

      this.localDb.applications.push(appRec);

      this.persistLocal();

      realtimeHub.publish({

        type: "application_updated",

        farmerId: input.farmerId,

        schemeId: bundle.scheme.id,

      });

      return appRec;

    }



    const db = (await getDb())!;

    const inserted = await db.insert(schemeApplications).values({

      farmerId: input.farmerId,

      schemeId: bundle.scheme.id,

      schemeCode: bundle.scheme.schemeCode,

      applicationMode: "online_portal",

      status: input.status ?? "ready_for_review",

      confirmedFieldKeys: input.confirmedFieldKeys,

      fieldMappings: updatedMappings as unknown as Array<Record<string, unknown>>,

      portalUrl: bundle.scheme.primaryPortalUrl,

      referenceNumber: input.referenceNumber ?? null,

    });

    const rows = await db

      .select()

      .from(schemeApplications)

      .where(eq(schemeApplications.id, Number(inserted[0].insertId)))

      .limit(1);

    const r = rows[0];

    realtimeHub.publish({

      type: "application_updated",

      farmerId: input.farmerId,

      schemeId: bundle.scheme.id,

    });

    return {

      ...r,

      fieldMappings: r.fieldMappings as unknown as PortalFieldPreview[],

      portalUrl: r.portalUrl ?? null,

      referenceNumber: r.referenceNumber ?? null,

      createdAt: r.createdAt.toISOString(),

      updatedAt: r.updatedAt.toISOString(),

    };

  }

}



export const dataStore = new FarmerSchemesDataStore();

