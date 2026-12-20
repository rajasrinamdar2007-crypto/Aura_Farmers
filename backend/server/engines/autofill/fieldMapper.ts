import type { AutofillFieldItem, PortalFieldPreview } from "../../../shared/farmerTypes";
import { SUPPORTED_PORTALS_SEED, type PortalSeedItem } from "../../seed-data/farmersSeed";
import { calculateAge, type FarmerRecordForEngine } from "../eligibility/profileResolver";

export const CANONICAL_FIELD_DEFINITIONS: Record<
  string,
  { labelEn: string; isSensitive: boolean }
> = {
  "personal.full_name": { labelEn: "Applicant / Farmer Full Name", isSensitive: false },
  "personal.gender": { labelEn: "Gender", isSensitive: false },
  "personal.age": { labelEn: "Age (Years)", isSensitive: false },
  "personal.farmer_category": { labelEn: "Farmer Category", isSensitive: false },
  "personal.caste_category": { labelEn: "Social / Caste Category", isSensitive: true },
  "personal.annual_income_inr": { labelEn: "Annual Family Income (INR)", isSensitive: true },
  "personal.mobile": { labelEn: "Mobile Number", isSensitive: true },
  "address.state": { labelEn: "State", isSensitive: false },
  "address.district": { labelEn: "District", isSensitive: false },
  "address.taluka": { labelEn: "Taluka / Block", isSensitive: false },
  "address.village": { labelEn: "Village", isSensitive: false },
  "address.pin_code": { labelEn: "PIN Code", isSensitive: false },
  "land.survey_number": { labelEn: "Survey / Gat Number", isSensitive: true },
  "land.total_area_ha": { labelEn: "Total Cultivable Land Area (Ha)", isSensitive: false },
  "land.ownership_status": { labelEn: "Land Ownership Status", isSensitive: false },
  "land.irrigation_source": { labelEn: "Irrigation Source", isSensitive: false },
  "agriculture.primary_crop": { labelEn: "Primary Crop", isSensitive: false },
  "agriculture.primary_season": { labelEn: "Crop Season", isSensitive: false },
  "financial.bank_name": { labelEn: "Bank Name", isSensitive: false },
  "financial.ifsc": { labelEn: "Bank IFSC Code", isSensitive: false },
  "financial.account_number": { labelEn: "Bank Account Number", isSensitive: true },
};

export const UNIVERSAL_LABEL_SYNONYMS: Record<string, string[]> = {
  "personal.full_name": [
    "applicant name",
    "farmer name",
    "beneficiary name",
    "full name",
    "name of farmer",
    "αñ╢αÑçαññαñòαñ▒αÑìαñ»αñ╛αñÜαÑç αñ¿αñ╛αñ╡",
    "αñàαñ░αÑìαñ£αñªαñ╛αñ░αñ╛αñÜαÑç αñ¿αñ╛αñ╡",
    "αñòαñ┐αñ╕αñ╛αñ¿ αñòαñ╛ αñ¿αñ╛αñ«",
  ],
  "personal.gender": ["gender", "sex", "αñ▓αñ┐αñéαñù"],
  "personal.age": ["age", "αñ╡αñ»"],
  "personal.farmer_category": ["farmer category", "farmer type", "αñ╢αÑçαññαñòαñ░αÑÇ αñ¬αÑìαñ░αñòαñ╛αñ░"],
  "personal.caste_category": ["caste", "caste category", "social category", "αñ£αñ╛αññ", "αñ¬αÑìαñ░αñ╡αñ░αÑìαñù"],
  "personal.annual_income_inr": [
    "annual income",
    "family income",
    "yearly income",
    "αñ╡αñ╛αñ░αÑìαñ╖αñ┐αñò αñëαññαÑìαñ¬αñ¿αÑìαñ¿",
    "αñ╡αñ╛αñ░αÑìαñ╖αñ┐αñò αñåαñ»",
  ],
  "personal.mobile": [
    "mobile",
    "mobile number",
    "mobile no",
    "phone",
    "contact no",
    "αñ«αÑïαñ¼αñ╛αñêαñ▓",
    "αñ«αÑïαñ¼αñ╛αñêαñ▓ αñòαÑìαñ░αñ«αñ╛αñéαñò",
  ],
  "address.state": ["state", "αñ░αñ╛αñ£αÑìαñ»"],
  "address.district": ["district", "αñ£αñ┐αñ▓αÑìαñ╣αñ╛", "αñ£αñ┐αñ▓αñ╛"],
  "address.taluka": ["taluka", "tehsil", "sub-district", "block", "αññαñ╛αñ▓αÑüαñòαñ╛", "αññαñ╣αñ╕αÑÇαñ▓"],
  "address.village": ["village", "gram", "αñùαñ╛αñ╡", "αñùαñ╛αñéαñ╡"],
  "address.pin_code": ["pin code", "pincode", "postal code", "αñ¬αñ┐αñ¿ αñòαÑïαñí"],
  "land.survey_number": [
    "survey number",
    "survey no",
    "gat number",
    "gat no",
    "khasra",
    "khata no",
    "αñùαñƒ αñòαÑìαñ░αñ«αñ╛αñéαñò",
    "αñ╕αñ░αÑìαñ╡αÑìαñ╣αÑç αñ¿αñéαñ¼αñ░",
  ],
  "land.total_area_ha": [
    "total land area",
    "land area",
    "area in hectares",
    "area ha",
    "insured area",
    "αñòαÑìαñ╖αÑçαññαÑìαñ░",
    "αñÅαñòαÑéαñú αñòαÑìαñ╖αÑçαññαÑìαñ░",
  ],
  "land.ownership_status": ["ownership", "land ownership", "αñ«αñ╛αñ▓αñòαÑÇ αñ╣αñòαÑìαñò"],
  "land.irrigation_source": ["irrigation source", "water source", "αñ╕αñ┐αñéαñÜαñ¿ αñ╕αÑìαññαÑìαñ░αÑïαññ"],
  "agriculture.primary_crop": ["crop name", "crop", "primary crop", "αñ¬αÑÇαñò", "αñ½αñ╕αñ▓"],
  "agriculture.primary_season": ["season", "crop season", "αñ╣αñéαñùαñ╛αñ«", "αñ«αÑîαñ╕αñ«"],
  "financial.bank_name": ["bank name", "name of bank", "αñ¼αñüαñòαÑçαñÜαÑç αñ¿αñ╛αñ╡", "αñ¼αÑêαñéαñò αñòαñ╛ αñ¿αñ╛αñ«"],
  "financial.ifsc": ["ifsc", "ifsc code", "bank ifsc", "αñåαñ»αñÅαñ½αñÅαñ╕αñ╕αÑÇ"],
  "financial.account_number": [
    "bank account",
    "account number",
    "account no",
    "αñûαñ╛αññαÑç αñòαÑìαñ░αñ«αñ╛αñéαñò",
    "αñûαñ╛αññαñ╛ αñ╕αñéαñûαÑìαñ»αñ╛",
  ],
};

function maskValue(val: string | null | undefined, visibleSuffix = 4): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (trimmed.length <= visibleSuffix) return "*".repeat(trimmed.length);
  return `${"*".repeat(Math.max(4, trimmed.length - visibleSuffix))}${trimmed.slice(-visibleSuffix)}`;
}

export function buildCanonicalAutofillFields(
  farmer: FarmerRecordForEngine,
  includeSensitiveValues = true,
): Record<string, AutofillFieldItem> {
  const age = farmer.age ?? calculateAge(farmer.dateOfBirth);
  const primaryCrop = farmer.crops?.[0];

  const rawValues: Record<string, { value: string | null; masked: string | null }> = {
    "personal.full_name": { value: farmer.fullName || null, masked: farmer.fullName || null },
    "personal.gender": { value: farmer.gender || null, masked: farmer.gender || null },
    "personal.age": { value: age !== null ? String(age) : null, masked: age !== null ? String(age) : null },
    "personal.farmer_category": {
      value: farmer.farmerCategory || null,
      masked: farmer.farmerCategory || null,
    },
    "personal.caste_category": {
      value: farmer.casteCategory || null,
      masked: farmer.casteCategory ? `${farmer.casteCategory.slice(0, 1).toUpperCase()}***` : null,
    },
    "personal.annual_income_inr": {
      value: farmer.annualIncomeInr ? String(farmer.annualIncomeInr) : null,
      masked: farmer.annualIncomeInr ? `Γé╣${Math.round(farmer.annualIncomeInr / 1000)}k band` : null,
    },
    "personal.mobile": {
      value: farmer.mobileNumber || null,
      masked: maskValue(farmer.mobileNumber, 4),
    },
    "address.state": { value: farmer.state || null, masked: farmer.state || null },
    "address.district": { value: farmer.district || null, masked: farmer.district || null },
    "address.taluka": { value: farmer.taluka || null, masked: farmer.taluka || null },
    "address.village": { value: farmer.village || null, masked: farmer.village || null },
    "address.pin_code": { value: farmer.pinCode || null, masked: farmer.pinCode || null },
    "land.survey_number": {
      value: farmer.surveyNumber || farmer.gatNumber || null,
      masked: maskValue(farmer.surveyNumber || farmer.gatNumber, 3),
    },
    "land.total_area_ha": {
      value: farmer.totalAreaHa ? String(farmer.totalAreaHa) : null,
      masked: farmer.totalAreaHa ? String(farmer.totalAreaHa) : null,
    },
    "land.ownership_status": {
      value: farmer.ownershipStatus || null,
      masked: farmer.ownershipStatus || null,
    },
    "land.irrigation_source": {
      value: farmer.irrigationSource || null,
      masked: farmer.irrigationSource || null,
    },
    "agriculture.primary_crop": {
      value: primaryCrop?.cropName || null,
      masked: primaryCrop?.cropName || null,
    },
    "agriculture.primary_season": {
      value: primaryCrop?.season || null,
      masked: primaryCrop?.season || null,
    },
    "financial.bank_name": { value: farmer.bankName || null, masked: farmer.bankName || null },
    "financial.ifsc": { value: farmer.ifscCode || null, masked: farmer.ifscCode || null },
    "financial.account_number": {
      value: farmer.bankAccountNumber || null,
      masked: maskValue(farmer.bankAccountNumber, 4),
    },
  };

  const result: Record<string, AutofillFieldItem> = {};
  for (const [key, def] of Object.entries(CANONICAL_FIELD_DEFINITIONS)) {
    const raw = rawValues[key] ?? { value: null, masked: null };
    result[key] = {
      universalKey: key,
      labelEn: def.labelEn,
      value: def.isSensitive && !includeSensitiveValues ? null : raw.value,
      maskedPreview: raw.masked,
      isSensitive: def.isSensitive,
      confidence: raw.value ? 0.96 : 0,
    };
  }
  return result;
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[*():/_\-.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function candidateMatchesAlias(candidate: string, normAlias: string): boolean {
  if (candidate === normAlias) return true;
  // Require word boundary for short ASCII tokens like "age" so "village" never matches "age"
  if (normAlias.length <= 4 && /^[a-z0-9]+$/.test(normAlias)) {
    const tokens = candidate.split(" ");
    return tokens.includes(normAlias);
  }
  return candidate.includes(normAlias);
}

function tokenJaccard(a: string, b: string): number {
  const ta = new Set(normalizeText(a).split(" ").filter((t) => t.length > 1));
  const tb = new Set(normalizeText(b).split(" ").filter((t) => t.length > 1));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) {
    if (tb.has(t)) inter++;
  }
  return inter / (ta.size + tb.size - inter);
}

export function detectPortalForSchemeOrUrl(
  schemeCode: string,
  portalUrl?: string | null,
  portals: PortalSeedItem[] = SUPPORTED_PORTALS_SEED,
): PortalSeedItem | null {
  const lowerUrl = (portalUrl || "").toLowerCase();
  const byScheme = portals.find((p) => p.supportedSchemes.includes(schemeCode));
  if (byScheme) return byScheme;
  const byUrl = portals.find((p) => p.hostPatterns.some((h) => lowerUrl.includes(h)));
  return byUrl ?? null;
}

export interface PortalFormFieldInput {
  fieldKey: string;
  labelText: string;
  ariaLabel?: string;
  placeholder?: string;
  nameAttr?: string;
  isRequired?: boolean;
}

export function mapFormFieldsToFarmerProfile(
  fields: PortalFormFieldInput[],
  portal: PortalSeedItem | null,
  canonicalFields: Record<string, AutofillFieldItem>,
): PortalFieldPreview[] {
  return fields.map((field) => {
    const searchCandidates = [
      field.labelText,
      field.ariaLabel || "",
      field.placeholder || "",
      field.nameAttr || "",
    ]
      .map(normalizeText)
      .filter(Boolean);

    let matchedKey: string | null = null;
    let confidence = 0;
    let mappingSource: PortalFieldPreview["mappingSource"] = "unmapped";

    // Pass 1: exact normalized match on portal-specific aliases
    if (portal) {
      for (const [uniKey, aliases] of Object.entries(portal.fieldAliases)) {
        for (const alias of aliases) {
          const normAlias = normalizeText(alias);
          if (searchCandidates.some((c) => c === normAlias)) {
            matchedKey = uniKey;
            confidence = 0.98;
            mappingSource = "site_config";
            break;
          }
        }
        if (matchedKey) break;
      }
    }

    // Pass 2: exact normalized match on universal synonyms (prevents "crop season" matching "crop")
    if (!matchedKey) {
      for (const [uniKey, aliases] of Object.entries(UNIVERSAL_LABEL_SYNONYMS)) {
        for (const alias of aliases) {
          const normAlias = normalizeText(alias);
          if (searchCandidates.some((c) => c === normAlias)) {
            matchedKey = uniKey;
            confidence = 0.94;
            mappingSource = "label_alias";
            break;
          }
        }
        if (matchedKey) break;
      }
    }

    // Pass 3: partial/token match on portal-specific aliases
    if (!matchedKey && portal) {
      for (const [uniKey, aliases] of Object.entries(portal.fieldAliases)) {
        for (const alias of aliases) {
          const normAlias = normalizeText(alias);
          if (searchCandidates.some((c) => candidateMatchesAlias(c, normAlias))) {
            matchedKey = uniKey;
            confidence = 0.95;
            mappingSource = "site_config";
            break;
          }
        }
        if (matchedKey) break;
      }
    }

    // Pass 4: partial/token match on universal synonyms
    if (!matchedKey) {
      for (const [uniKey, aliases] of Object.entries(UNIVERSAL_LABEL_SYNONYMS)) {
        for (const alias of aliases) {
          const normAlias = normalizeText(alias);
          if (searchCandidates.some((c) => candidateMatchesAlias(c, normAlias))) {
            matchedKey = uniKey;
            confidence = 0.9;
            mappingSource = "label_alias";
            break;
          }
        }
        if (matchedKey) break;
      }
    }

    if (!matchedKey) {
      let bestScore = 0;
      let bestKey: string | null = null;
      for (const [uniKey, aliases] of Object.entries(UNIVERSAL_LABEL_SYNONYMS)) {
        for (const alias of aliases) {
          for (const cand of searchCandidates) {
            const score = tokenJaccard(cand, alias);
            if (score > bestScore) {
              bestScore = score;
              bestKey = uniKey;
            }
          }
        }
      }
      if (bestKey && bestScore >= 0.45) {
        matchedKey = bestKey;
        confidence = Math.min(0.84, Number((0.5 + bestScore * 0.4).toFixed(2)));
        mappingSource = "token_similarity";
      }
    }

    if (!matchedKey) {
      return {
        fieldKey: field.fieldKey,
        governmentFieldLabel: field.labelText,
        universalProfileField: null,
        valueToFill: "",
        maskedPreview: "",
        isSensitive: false,
        confidence: 0,
        mappingSource: "unmapped",
        status: "unmapped",
        approved: false,
        isRequired: Boolean(field.isRequired),
      };
    }

    const profileField = canonicalFields[matchedKey];
    if (!profileField || !profileField.value) {
      return {
        fieldKey: field.fieldKey,
        governmentFieldLabel: field.labelText,
        universalProfileField: matchedKey,
        valueToFill: "",
        maskedPreview: "",
        isSensitive: profileField?.isSensitive ?? false,
        confidence,
        mappingSource,
        status: "missing_profile_data",
        approved: false,
        isRequired: Boolean(field.isRequired),
      };
    }

    const isLowConf = confidence < 0.75;
    const autoReady = !isLowConf && (!profileField.isSensitive || confidence >= 0.85);

    return {
      fieldKey: field.fieldKey,
      governmentFieldLabel: field.labelText,
      universalProfileField: matchedKey,
      valueToFill: profileField.value,
      maskedPreview: profileField.isSensitive
        ? profileField.maskedPreview || profileField.value
        : profileField.value,
      isSensitive: profileField.isSensitive,
      confidence,
      mappingSource,
      status: isLowConf ? "low_confidence" : "matched",
      approved: autoReady,
      isRequired: Boolean(field.isRequired),
    };
  });
}

export function getSchemeSpecificFormFields(schemeCode: string): PortalFormFieldInput[] {
  const code = schemeCode.toUpperCase();
  const baseFields: PortalFormFieldInput[] = [
    { fieldKey: "applicant_name", labelText: "Applicant / Farmer Full Name", isRequired: true },
    { fieldKey: "mobile_no", labelText: "Mobile Number", isRequired: true },
    { fieldKey: "state", labelText: "State", isRequired: true },
    { fieldKey: "district", labelText: "District", isRequired: true },
    { fieldKey: "pin_code", labelText: "PIN Code", isRequired: false },
    { fieldKey: "taluka", labelText: "Taluka / Block", isRequired: false },
    { fieldKey: "village", labelText: "Village", isRequired: false },
    { fieldKey: "survey_no", labelText: "Survey / Gat Number", isRequired: true },
    { fieldKey: "land_area", labelText: "Total Land Area (Ha)", isRequired: true },
  ];

  const extraByScheme: PortalFormFieldInput[] = [];

  if (["PM-KISAN", "NSMNY", "PM-KMY", "GOPINATH-MUNDE-APGHAT"].includes(code)) {
    extraByScheme.push(
      { fieldKey: "gender", labelText: "Gender", isRequired: true },
      { fieldKey: "age", labelText: "Age", isRequired: code === "PM-KMY" || code === "GOPINATH-MUNDE-APGHAT" },
      { fieldKey: "caste_category", labelText: "Caste Category", isRequired: true },
    );
  }

  if (["BAKSY", "BIRSA-MUNDA"].includes(code)) {
    extraByScheme.push(
      { fieldKey: "caste_category", labelText: "Social / Caste Category", isRequired: true },
      { fieldKey: "annual_income", labelText: "Annual Family Income", isRequired: true },
      { fieldKey: "irrigation", labelText: "Irrigation Source", isRequired: true },
    );
  }

  if (["PMFBY", "RWBCIS", "PM-AASHA", "E-NAM", "PKVY", "JAIVIK-SHETI-MH", "SHC", "RAD"].includes(code)) {
    extraByScheme.push(
      { fieldKey: "crop_name", labelText: "Crop Name", isRequired: true },
      { fieldKey: "crop_season", labelText: "Crop Season", isRequired: true },
    );
  }

  if (
    [
      "PMKSY",
      "PDMC",
      "PMKSY-PDMC-MH",
      "PM-KUSUM",
      "MAGEL-TYALA-SHETTALE",
      "MAGEL-TYALA-SAUR-PUMP",
      "BALIRAJA-MOFAT-VIJ",
      "POCRA",
      "BHAUSAHEB-FUNDKAR",
    ].includes(code)
  ) {
    extraByScheme.push(
      { fieldKey: "irrigation", labelText: "Irrigation Source", isRequired: true },
      { fieldKey: "ownership", labelText: "Land Ownership Status", isRequired: true },
    );
  }

  if (["NAMO-DRONE-DIDI", "SMAM", "AGRISTACK", "SMART-MH", "JAN-VAN-VIKAS"].includes(code)) {
    extraByScheme.push(
      { fieldKey: "farmer_category", labelText: "Farmer Category", isRequired: false },
      { fieldKey: "gender", labelText: "Gender", isRequired: code === "NAMO-DRONE-DIDI" },
    );
  }

  const bankFields: PortalFormFieldInput[] = [
    { fieldKey: "bank_name", labelText: "Bank Name", isRequired: true },
    { fieldKey: "ifsc_code", labelText: "IFSC Code", isRequired: true },
    { fieldKey: "account_no", labelText: "Bank Account Number", isRequired: true },
  ];

  // Deduplicate by fieldKey while preserving order
  const seen = new Set<string>();
  const combined: PortalFormFieldInput[] = [];
  for (const f of [...baseFields, ...extraByScheme, ...bankFields]) {
    if (!seen.has(f.fieldKey)) {
      seen.add(f.fieldKey);
      combined.push(f);
    }
  }
  return combined;
}
