import type { DocCheckResult, EligibilityStatus, GroupEvalResult, WindowCheckResult } from "./types";

export class ResultAggregator {
  aggregate(
    verificationStatus: "verified" | "pending_verification" | "needs_review",
    versionNumber: number,
    groupEval: GroupEvalResult,
    docCheck: DocCheckResult,
    windowCheck: WindowCheckResult,
  ): { status: EligibilityStatus; confidenceScore: number; warnings: string[] } {
    const warnings: string[] = [];

    if (verificationStatus !== "verified") {
      warnings.push(
        `Scheme version v${versionNumber} status is '${verificationStatus}' and awaits full human verification.`,
      );
    }

    if (!windowCheck.isActive) {
      return {
        status: "SCHEME_INACTIVE",
        confidenceScore: 1.0,
        warnings: [...warnings, windowCheck.messageEn],
      };
    }

    if (groupEval.outcome === "FAIL") {
      return { status: "NOT_ELIGIBLE", confidenceScore: 1.0, warnings };
    }

    if (groupEval.outcome === "MISSING_INFO") {
      return { status: "NEEDS_MORE_INFORMATION", confidenceScore: 0.5, warnings };
    }

    if (groupEval.outcome === "NEEDS_VERIFICATION" || groupEval.evaluatedRules.length === 0) {
      if (groupEval.evaluatedRules.length === 0) {
        warnings.push("Detailed eligibility rules for this scheme are pending structured verification.");
      }
      return { status: "NEEDS_VERIFICATION", confidenceScore: 0.6, warnings };
    }

    if (docCheck.hasMissingOrExpired) {
      return { status: "DOCUMENTS_INCOMPLETE", confidenceScore: 0.85, warnings };
    }

    if (docCheck.hasUnverified) {
      warnings.push("One or more required documents are uploaded but require official verification.");
      return { status: "NEEDS_VERIFICATION", confidenceScore: 0.8, warnings };
    }

    if (verificationStatus !== "verified") {
      return { status: "NEEDS_VERIFICATION", confidenceScore: 0.75, warnings };
    }

    return { status: "LIKELY_ELIGIBLE", confidenceScore: 0.95, warnings };
  }
}
