import type { DocumentCheckItem, EligibilityStatus, RuleOutcome } from "../../../shared/farmerTypes";
import type { RuleGroupSpec, RuleSpec } from "../../seed-data/schemesCatalog";

export interface ResolvedFact {
  path: string;
  value: unknown;
  verified: boolean;
  provenance: string;
}

export interface DocStatusEntry {
  availabilityStatus: "AVAILABLE" | "MISSING" | "EXPIRED" | "NEEDS_VERIFICATION";
  verificationStatus: "verified" | "pending" | "rejected";
  isAvailable: boolean;
  isVerified: boolean;
  isExpired: boolean;
}

export interface FarmerFactBundle {
  farmerId: number;
  facts: Map<string, ResolvedFact>;
  documentStatus: Map<string, DocStatusEntry>;
}

export interface EvaluatedRule {
  rule: RuleSpec;
  outcome: RuleOutcome;
  actualValue: unknown;
  reasonEn: string;
  reasonHi: string;
  reasonMr: string;
}

export interface GroupEvalResult {
  outcome: RuleOutcome;
  evaluatedRules: EvaluatedRule[];
}

export interface DocCheckResult {
  allMandatorySatisfied: boolean;
  hasMissingOrExpired: boolean;
  hasUnverified: boolean;
  items: DocumentCheckItem[];
}

export interface WindowCheckResult {
  isActive: boolean;
  status: "open" | "closed" | "upcoming";
  messageEn: string;
}

export type { EligibilityStatus, RuleGroupSpec, RuleOutcome, RuleSpec };
