export type EligibilityStatus =
  | "LIKELY_ELIGIBLE"
  | "DOCUMENTS_INCOMPLETE"
  | "NEEDS_MORE_INFORMATION"
  | "NEEDS_VERIFICATION"
  | "SCHEME_INACTIVE"
  | "NOT_ELIGIBLE";

export type RuleOutcome = "PASS" | "FAIL" | "MISSING_INFO" | "NEEDS_VERIFICATION";

export interface RuleTraceItem {
  ruleCode: string;
  ruleName: string;
  fieldPath: string;
  operator: string;
  expectedValue: unknown;
  actualValue: unknown;
  outcome: RuleOutcome;
  isMandatory: boolean;
  messageEn: string;
  messageHi: string;
  messageMr: string;
}

export interface DocumentCheckItem {
  documentTypeCode: string;
  nameEn: string;
  nameHi: string;
  nameMr: string;
  status: "AVAILABLE" | "MISSING" | "EXPIRED" | "NEEDS_VERIFICATION";
  isMandatory: boolean;
  requiresVerification: boolean;
  howToObtainEn: string;
  howToObtainHi: string;
  howToObtainMr: string;
}

export interface ScoreBreakdown {
  eligibilityTierPts: number;
  confidenceAndRulesPts: number;
  documentReadinessPts: number;
  financialBenefitPts: number;
  farmContextAffinityPts: number;
}

export interface RankedSchemeEvaluation {
  farmerId: number;
  schemeId: number;
  schemeCode: string;
  slug: string;
  schemeNameEn: string;
  schemeNameHi: string | null;
  schemeNameMr: string | null;
  jurisdiction: "central" | "state";
  categories: string[];
  tag: string;
  accent: string;
  primaryPortalUrl: string | null;
  helpLine: string;
  helpLineNote: string | null;
  howToApply: string | null;
  benefitDescriptionEn: string;
  eligibilitySummary: string | null;
  eligibilityStatus: EligibilityStatus;
  confidenceScore: number;
  rankScore: number;
  rankPosition: number;
  documentReadinessPct: number;
  scoreBreakdown: ScoreBreakdown;
  passedRules: RuleTraceItem[];
  failedRules: RuleTraceItem[];
  unknownRules: RuleTraceItem[];
  missingInfo: RuleTraceItem[];
  missingDocuments: DocumentCheckItem[];
  documentChecklist: DocumentCheckItem[];
  verificationWarnings: string[];
  explanationEn: string;
  explanationHi: string;
  explanationMr: string;
  evaluatedAt: string;
}

export interface AutofillFieldItem {
  universalKey: string;
  labelEn: string;
  value: string | null;
  maskedPreview: string | null;
  isSensitive: boolean;
  confidence: number;
}

export interface PortalFieldPreview {
  fieldKey: string;
  governmentFieldLabel: string;
  universalProfileField: string | null;
  valueToFill: string;
  maskedPreview: string;
  isSensitive: boolean;
  confidence: number;
  mappingSource: "site_config" | "label_alias" | "token_similarity" | "unmapped";
  status: "matched" | "low_confidence" | "missing_profile_data" | "unmapped";
  approved: boolean;
  isRequired: boolean;
}
