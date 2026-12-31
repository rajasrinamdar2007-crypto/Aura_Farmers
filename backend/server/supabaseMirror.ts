import "dotenv/config";

import fs from "node:fs";
import path from "node:path";

import { getSupabaseRealtimeConfig } from "./supabaseRealtime";

/**
 * Full-field mirror between the local relational snapshot and Supabase via
 * PostgREST (service-role key). No DDL / direct Postgres password required.
 * Upserts are non-destructive: existing remote-only rows are never deleted.
 */
export type LocalCollection =
  | "categories"
  | "documentTypes"
  | "portals"
  | "schemes"
  | "farmers"
  | "farmerDocuments"
  | "matches"
  | "applications";

export interface LocalSnapshot {
  nextIds?: Record<string, number>;
  categories: Record<string, unknown>[];
  documentTypes: Record<string, unknown>[];
  portals: Record<string, unknown>[];
  schemes: Record<string, unknown>[];
  farmers: Record<string, unknown>[];
  farmerDocuments: Record<string, unknown>[];
  matches: Record<string, unknown>[];
  applications: Record<string, unknown>[];
}

interface TableMirrorSpec {
  collection: LocalCollection;
  table: string;
  conflict: string;
  /** Complete local field -> Supabase column mapping (all persisted fields). */
  fields: Record<string, string>;
}

export const MIRROR_SPECS: TableMirrorSpec[] = [
  {
    collection: "categories",
    table: "scheme_categories",
    conflict: "id",
    fields: {
      id: "id",
      code: "code",
      nameEn: "name_en",
      nameHi: "name_hi",
      nameMr: "name_mr",
    },
  },
  {
    collection: "documentTypes",
    table: "document_types",
    conflict: "id",
    fields: {
      id: "id",
      code: "code",
      nameEn: "name_en",
      nameHi: "name_hi",
      nameMr: "name_mr",
      hasExpiry: "has_expiry",
      issuingAuthority: "issuing_authority",
      howToObtainEn: "how_to_obtain_en",
      howToObtainHi: "how_to_obtain_hi",
      howToObtainMr: "how_to_obtain_mr",
    },
  },
  {
    collection: "portals",
    table: "supported_portals",
    conflict: "id",
    fields: {
      id: "id",
      portalCode: "portal_code",
      portalName: "portal_name",
      baseUrl: "base_url",
      hostPatterns: "host_patterns",
      supportedSchemes: "supported_schemes",
      loginNotes: "login_notes",
      manualStepsNotice: "manual_steps_notice",
      fieldAliases: "field_aliases",
      liveTested: "live_tested",
      isActive: "is_active",
    },
  },
  {
    collection: "schemes",
    table: "schemes",
    conflict: "id",
    fields: {
      id: "id",
      schemeCode: "scheme_code",
      slug: "slug",
      nameEn: "name_en",
      nameHi: "name_hi",
      nameMr: "name_mr",
      jurisdiction: "jurisdiction",
      stateName: "state_name",
      departmentName: "department_name",
      primaryPortalUrl: "primary_portal_url",
      categories: "categories",
      summaryEn: "summary_en",
      summaryHi: "summary_hi",
      summaryMr: "summary_mr",
      howToApply: "how_to_apply",
      eligibilitySummary: "eligibility_summary",
      helpLine: "help_line",
      helpLineNote: "help_line_note",
      accent: "accent",
      tag: "tag",
      benefitType: "benefit_type",
      amountMinInr: "amount_min_inr",
      amountMaxInr: "amount_max_inr",
      subsidyPercentage: "subsidy_percentage",
      installmentsPerYear: "installments_per_year",
      benefitDescriptionEn: "benefit_description_en",
      verificationStatus: "verification_status",
      versionNumber: "version_number",
      isActive: "is_active",
      applicationWindowStatus: "application_window_status",
      isPerpetualWindow: "is_perpetual_window",
      requiredDocs: "required_docs",
      ruleTree: "rule_tree",
      formInfo: "form_info",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
  {
    collection: "farmers",
    table: "farmers",
    conflict: "id",
    fields: {
      id: "id",
      farmerCode: "farmer_code",
      onboardingStatus: "onboarding_status",
      fullName: "full_name",
      email: "email",
      mobileNumber: "mobile_number",
      dateOfBirth: "date_of_birth",
      age: "age",
      gender: "gender",
      farmerCategory: "farmer_category",
      casteCategory: "caste_category",
      annualIncomeInr: "annual_income_inr",
      bplFlag: "bpl_flag",
      hasAadhaar: "has_aadhaar",
      aadhaarVerified: "aadhaar_verified",
      aadhaarNumber: "aadhaar_number",
      farmerIdCode: "farmer_id_code",
      isPmKisanBeneficiary: "is_pm_kisan_beneficiary",
      pmKisanEkycDone: "pm_kisan_ekyc_done",
      isIncomeTaxPayer: "is_income_tax_payer",
      isGovtEmployee: "is_govt_employee",
      isInstitutionalLandholder: "is_institutional_landholder",
      isShgMember: "is_shg_member",
      hasMsedclAgriConnection: "has_msedcl_agri_connection",
      msedclPumpHp: "msedcl_pump_hp",
      preferredLanguage: "preferred_language",
      verificationStatus: "verification_status",
      profileCompletenessPct: "profile_completeness_pct",
      state: "state",
      district: "district",
      taluka: "taluka",
      village: "village",
      pinCode: "pin_code",
      isPocraVillage: "is_pocra_village",
      isForestBufferVillage: "is_forest_buffer_village",
      hasLandRecord: "has_land_record",
      ownershipStatus: "ownership_status",
      surveyNumber: "survey_number",
      gatNumber: "gat_number",
      totalAreaHa: "total_area_ha",
      cultivableAreaHa: "cultivable_area_ha",
      landSizeBand: "land_size_band",
      soilType: "soil_type",
      irrigationSource: "irrigation_source",
      hasPermanentWaterSource: "has_permanent_water_source",
      hasElectricPump: "has_electric_pump",
      isKonkanDivision: "is_konkan_division",
      crops: "crops",
      bankName: "bank_name",
      bankAccountNumber: "bank_account_number",
      ifscCode: "ifsc_code",
      isAadhaarSeeded: "is_aadhaar_seeded",
      isNpciDbtMapped: "is_npci_dbt_mapped",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
  {
    collection: "farmerDocuments",
    table: "farmer_documents",
    conflict: "id",
    fields: {
      id: "id",
      farmerId: "farmer_id",
      documentTypeCode: "document_type_code",
      availabilityStatus: "availability_status",
      verificationStatus: "verification_status",
      fileName: "file_name",
      fileUri: "file_uri",
      mimeType: "mime_type",
      fileSize: "file_size",
      expiryDate: "expiry_date",
      isFlagOnly: "is_flag_only",
      updatedAt: "updated_at",
    },
  },
  {
    collection: "matches",
    table: "farmer_scheme_matches",
    conflict: "farmer_id,scheme_id",
    fields: {
      farmerId: "farmer_id",
      schemeId: "scheme_id",
      schemeCode: "scheme_code",
      eligibilityStatus: "eligibility_status",
      confidenceScore: "confidence_score",
      rankScore: "rank_score",
      rankPosition: "rank_position",
      documentReadinessPct: "document_readiness_pct",
      scoreBreakdown: "score_breakdown",
      passedRules: "passed_rules",
      failedRules: "failed_rules",
      unknownRules: "unknown_rules",
      missingInfo: "missing_info",
      missingDocuments: "missing_documents",
      documentChecklist: "document_checklist",
      verificationWarnings: "verification_warnings",
      explanationEn: "explanation_en",
      explanationHi: "explanation_hi",
      explanationMr: "explanation_mr",
      evaluatedAt: "evaluated_at",
    },
  },
  {
    collection: "applications",
    table: "scheme_applications",
    conflict: "id",
    fields: {
      id: "id",
      farmerId: "farmer_id",
      schemeId: "scheme_id",
      schemeCode: "scheme_code",
      applicationMode: "application_mode",
      status: "status",
      confirmedFieldKeys: "confirmed_field_keys",
      fieldMappings: "field_mappings",
      portalUrl: "portal_url",
      referenceNumber: "reference_number",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
];

export interface SupabaseMirrorResult {
  syncedTables: string[];
  rowCounts: Record<string, number>;
  errors: string[];
  durationMs: number;
}

/** Fallback when the (farmer_id, scheme_id) unique index has not been applied yet. */
async function replaceMatchesByFarmer(
  config: { url: string; key: string },
  rows: Record<string, unknown>[],
): Promise<number> {
  const byFarmer = new Map<string, Record<string, unknown>[]>();
  for (const row of rows) {
    const key = String(row.farmer_id);
    byFarmer.set(key, [...(byFarmer.get(key) ?? []), row]);
  }
  let written = 0;
  for (const [farmerId, farmerRows] of byFarmer.entries()) {
    const del = await fetch(`${config.url}/rest/v1/farmer_scheme_matches?farmer_id=eq.${encodeURIComponent(farmerId)}`, {
      method: "DELETE",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Prefer: "return=minimal",
      },
    });
    if (!del.ok) throw new Error(`farmer_scheme_matches delete for farmer ${farmerId} failed (${del.status}): ${await del.text()}`);
    const ins = await fetch(`${config.url}/rest/v1/farmer_scheme_matches`, {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(farmerRows),
    });
    if (!ins.ok) throw new Error(`farmer_scheme_matches insert for farmer ${farmerId} failed (${ins.status}): ${await ins.text()}`);
    written += farmerRows.length;
  }
  return written;
}

export function mapSupabaseRowToLocal(row: Record<string, unknown>, spec: TableMirrorSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [localKey, column] of Object.entries(spec.fields)) {
    if (Object.prototype.hasOwnProperty.call(row, column)) {
      out[localKey] = row[column];
    }
  }
  return out;
}

export async function pullSnapshotFromSupabase(
  onlyTables?: string[],
): Promise<Partial<Record<LocalCollection, Record<string, unknown>[]>>> {
  const config = getSupabaseRealtimeConfig();
  if (!config) return {};
  const out: Partial<Record<LocalCollection, Record<string, unknown>[]>> = {};
  const targetSpecs = onlyTables?.length
    ? MIRROR_SPECS.filter((s) => onlyTables.includes(s.table))
    : MIRROR_SPECS.filter((s) => s.collection !== "matches");

  for (const spec of targetSpecs) {
    const orderCol = spec.conflict.includes(",") ? "" : `&order=${spec.conflict}.asc`;
    const res = await fetch(`${config.url}/rest/v1/${spec.table}?select=*${orderCol}&limit=1000`, {
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) continue;
    const rows = (await res.json()) as Record<string, unknown>[];
    if (Array.isArray(rows)) {
      out[spec.collection] = rows.map((r) => mapSupabaseRowToLocal(r, spec));
    }
  }
  return out;
}

export function mapRowToSupabase(row: Record<string, unknown>, spec: TableMirrorSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [localKey, column] of Object.entries(spec.fields)) {
    if (Object.prototype.hasOwnProperty.call(row, localKey)) {
      out[column] = row[localKey];
    }
  }
  return out;
}

export function isSupabaseMirrorEnabled(): boolean {
  return Boolean(getSupabaseRealtimeConfig()) && process.env.MIRROR_TO_SUPABASE !== "0";
}

export async function syncSnapshotToSupabase(
  snapshot: LocalSnapshot,
  options: { batchSize?: number; continueOnError?: boolean } = {},
): Promise<SupabaseMirrorResult> {
  const config = getSupabaseRealtimeConfig();
  if (!config) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

  const batchSize = options.batchSize ?? 100;
  const started = Date.now();
  const rowCounts: Record<string, number> = {};
  const errors: string[] = [];
  let matchesConflictSupported = true;

  for (const spec of MIRROR_SPECS) {
    const rows = Array.isArray(snapshot[spec.collection]) ? snapshot[spec.collection] : [];
    if (rows.length === 0) continue;

    const mapped = rows.map((row) => mapRowToSupabase(row, spec));
    if (spec.collection === "matches" && !matchesConflictSupported) {
      rowCounts[spec.table] = (rowCounts[spec.table] ?? 0) + (await replaceMatchesByFarmer(config, mapped));
      continue;
    }
    for (let i = 0; i < mapped.length; i += batchSize) {
      const batch = mapped.slice(i, i + batchSize);
      const url = `${config.url}/rest/v1/${spec.table}?on_conflict=${spec.conflict}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(batch),
      });
      if (!res.ok) {
        const detail = await res.text();
        // Migration 003 adds the (farmer_id, scheme_id) unique index. Before it is
        // applied, replace only the affected farmers' match rows without touching
        // any other farmer's data.
        if (
          spec.collection === "matches" &&
          matchesConflictSupported &&
          res.status === 400 &&
          detail.includes("42P10")
        ) {
          matchesConflictSupported = false;
          rowCounts[spec.table] =
            (rowCounts[spec.table] ?? 0) +
            (await replaceMatchesByFarmer(config, mapped));
          break;
        }
        const message = `${spec.table} batch ${i / batchSize + 1} failed (${res.status}): ${detail}`;
        if (!options.continueOnError) throw new Error(message);
        errors.push(message);
        continue;
      }
      rowCounts[spec.table] = (rowCounts[spec.table] ?? 0) + batch.length;
    }
  }

  return {
    syncedTables: Object.keys(rowCounts),
    rowCounts,
    errors,
    durationMs: Date.now() - started,
  };
}

export function loadLocalSnapshot(filePath = path.resolve(process.cwd(), ".data", "aura-farmers-db.json")): LocalSnapshot {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as LocalSnapshot;
}

export interface SupabaseMirrorStatus {
  enabled: boolean;
  lastSyncAt: number | null;
  lastError: string | null;
  lastRowCounts: Record<string, number>;
  pending: boolean;
}

let lastSyncAt: number | null = null;
let lastError: string | null = null;
let lastRowCounts: Record<string, number> = {};
let pending = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let syncQueue: Promise<void> = Promise.resolve();

export function getSupabaseMirrorStatus(): SupabaseMirrorStatus {
  return { enabled: isSupabaseMirrorEnabled(), lastSyncAt, lastError, lastRowCounts, pending };
}

/**
 * Called after every local persistence. Debounced and serialized so bursts of
 * farmer/admin mutations produce ordered full-field upserts into Supabase.
 */
export function scheduleSupabaseMirrorSync(snapshot: LocalSnapshot): void {
  if (!isSupabaseMirrorEnabled()) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  pending = true;
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    syncQueue = syncQueue
      .then(async () => {
        lastSyncAt = Date.now();
        const result = await syncSnapshotToSupabase(snapshot, { continueOnError: true });
        lastSyncAt = Date.now();
        lastRowCounts = result.rowCounts;
        lastError = result.errors.length > 0 ? result.errors.join(" | ") : null;
        if (lastError) console.warn("[SupabaseMirror]", lastError);
      })
      .catch((err) => {
        lastError = err instanceof Error ? err.message : String(err);
        console.warn("[SupabaseMirror]", lastError);
      })
      .finally(() => {
        pending = false;
      });
  }, 250);
}

export function wasRecentlyMirroredLocally(windowMs = 1800): boolean {
  return lastSyncAt !== null && Date.now() - lastSyncAt < windowMs;
}
