import type { DocStatusEntry, FarmerFactBundle, ResolvedFact } from "./types";

export const KONKAN_DISTRICTS = new Set([
  "mumbai city",
  "mumbai suburban",
  "thane",
  "palghar",
  "raigad",
  "ratnagiri",
  "sindhudurg",
]);

export interface FarmerRecordForEngine {
  id: number;
  farmerCode: string;
  fullName: string;
  mobileNumber: string;
  dateOfBirth: string | null;
  age?: number | null;
  gender: string;
  farmerCategory: string;
  casteCategory: string;
  annualIncomeInr: number;
  bplFlag: boolean;
  hasAadhaar: boolean;
  aadhaarVerified: boolean;
  isPmKisanBeneficiary: boolean;
  pmKisanEkycDone: boolean;
  isIncomeTaxPayer: boolean;
  isGovtEmployee: boolean;
  isInstitutionalLandholder: boolean;
  isShgMember: boolean;
  hasMsedclAgriConnection: boolean;
  msedclPumpHp: number | null;
  verificationStatus: string;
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
    expiryDate?: string | null;
  }>;
}

export function calculateAge(dob: string | null | undefined, today = new Date()): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age;
}

export class ProfileDataResolver {
  resolve(farmer: FarmerRecordForEngine, today = new Date()): FarmerFactBundle {
    const facts = new Map<string, ResolvedFact>();
    const documentStatus = new Map<string, DocStatusEntry>();

    const put = (path: string, value: unknown, verified = true, provenance = "self_declared") => {
      if (value !== null && value !== undefined) {
        facts.set(path, { path, value, verified, provenance });
      }
    };

    const isProfileVerified = farmer.verificationStatus !== "pending" && farmer.verificationStatus !== "rejected";
    const age = farmer.age ?? calculateAge(farmer.dateOfBirth, today);

    put("personal.full_name", farmer.fullName, true);
    put("personal.gender", farmer.gender, true);
    if (age !== null) put("personal.age", age, true);
    put("personal.farmer_category", farmer.farmerCategory, true);
    put("personal.caste_category", farmer.casteCategory, isProfileVerified || Boolean(farmer.casteCategory));
    put("personal.annual_income_inr", farmer.annualIncomeInr, true);
    put("personal.bpl_flag", farmer.bplFlag, true);
    put("personal.has_aadhaar", farmer.hasAadhaar, true);
    put("personal.aadhaar_verified", farmer.aadhaarVerified, true);
    put("personal.is_pm_kisan_beneficiary", farmer.isPmKisanBeneficiary, true);
    put("personal.pm_kisan_ekyc_done", farmer.pmKisanEkycDone, true);
    put("personal.is_income_tax_payer", farmer.isIncomeTaxPayer, true);
    put("personal.is_govt_employee", farmer.isGovtEmployee, true);
    put("personal.is_institutional_landholder", farmer.isInstitutionalLandholder, true);
    put("personal.is_shg_member", farmer.isShgMember, true);
    put("personal.has_msedcl_agri_connection", farmer.hasMsedclAgriConnection, true);
    if (farmer.msedclPumpHp !== null && farmer.msedclPumpHp !== undefined) {
      put("personal.msedcl_pump_hp", farmer.msedclPumpHp, true);
    }

    put("address.state", farmer.state, true);
    put("address.district", farmer.district, true);
    put("address.taluka", farmer.taluka, true);
    put("address.village", farmer.village, true);
    put("address.is_pocra_village", farmer.isPocraVillage, true);
    put("address.is_forest_buffer_village", farmer.isForestBufferVillage, true);

    const districtLower = (farmer.district || "").trim().toLowerCase();
    const isKonkan = farmer.isKonkanDivision || KONKAN_DISTRICTS.has(districtLower);

    if (farmer.hasLandRecord) {
      put("land.has_land_record", true, isProfileVerified);
      put("land.parcel_count", 1, isProfileVerified);
      put("land.total_area_ha", Number(farmer.totalAreaHa.toFixed(4)), isProfileVerified);
      put("land.cultivable_area_ha", Number((farmer.cultivableAreaHa || farmer.totalAreaHa).toFixed(4)), isProfileVerified);
      put("land.ownership_status", farmer.ownershipStatus, isProfileVerified);
      put("land.ownership_statuses", [farmer.ownershipStatus], isProfileVerified);
      put("land.has_permanent_water_source", farmer.hasPermanentWaterSource, true);
      put("land.has_electric_pump", farmer.hasElectricPump, true);
      put("land.is_konkan_division", isKonkan, true);
      put("land.irrigation_source", farmer.irrigationSource, true);
      put("land.soil_type", farmer.soilType, true);
    } else {
      put("land.has_land_record", false, true);
      put("land.parcel_count", 0, true);
      put("land.is_konkan_division", isKonkan, true);
    }

    if (farmer.crops && farmer.crops.length > 0) {
      put(
        "agriculture.crops",
        farmer.crops.map((c) => c.cropName.toLowerCase()).sort(),
        true,
      );
      put(
        "agriculture.seasons",
        Array.from(new Set(farmer.crops.map((c) => c.season.toLowerCase()))).sort(),
        true,
      );
      put("agriculture.has_horticulture", farmer.crops.some((c) => c.isHorticulture), true);
      put("agriculture.has_organic", farmer.crops.some((c) => c.isOrganic), true);
    } else {
      put("agriculture.has_horticulture", false, true);
      put("agriculture.has_organic", false, true);
    }

    const hasBank = Boolean(farmer.bankAccountNumber || farmer.ifscCode || farmer.bankName);
    put("financial.has_bank_account", hasBank, true);
    if (hasBank) {
      put("financial.is_aadhaar_seeded", farmer.isAadhaarSeeded, true);
      put("financial.is_npci_dbt_mapped", farmer.isNpciDbtMapped, true);
    }

    const todayIso = today.toISOString().slice(0, 10);
    for (const doc of farmer.documents ?? []) {
      const isExpired = Boolean(doc.expiryDate && doc.expiryDate < todayIso);
      const avail = isExpired ? "EXPIRED" : doc.availabilityStatus;
      const isVerified = doc.verificationStatus === "verified" && !isExpired;
      const isAvailable = (avail === "AVAILABLE" || avail === "NEEDS_VERIFICATION") && !isExpired;

      const entry: DocStatusEntry = {
        availabilityStatus: avail,
        verificationStatus: doc.verificationStatus,
        isAvailable,
        isVerified,
        isExpired,
      };
      documentStatus.set(doc.documentTypeCode, entry);
      put(`documents.${doc.documentTypeCode}.available`, isAvailable, true);
      put(`documents.${doc.documentTypeCode}.verified`, isVerified, true);
    }

    return { farmerId: farmer.id, facts, documentStatus };
  }
}
