import type { EligibilityStatus, RankedSchemeEvaluation, ScoreBreakdown } from "../../../shared/farmerTypes";
import type { SchemeRecordForEngine } from "../eligibility/engine";
import type { FarmerRecordForEngine } from "../eligibility/profileResolver";

const ELIGIBILITY_TIER_POINTS: Record<EligibilityStatus, number> = {
  LIKELY_ELIGIBLE: 50,
  DOCUMENTS_INCOMPLETE: 36,
  NEEDS_MORE_INFORMATION: 24,
  NEEDS_VERIFICATION: 18,
  SCHEME_INACTIVE: 8,
  NOT_ELIGIBLE: 0,
};

function computeFinancialBenefitPoints(scheme: SchemeRecordForEngine): number {
  let pts = 0;
  if (scheme.amountMaxInr && scheme.amountMaxInr > 0) {
    // Scale log-linearly up to 10 points (e.g., 6k -> ~5.5 pts, 75k -> ~8 pts, 300k+ -> 10 pts)
    const normalized = Math.min(1, Math.log10(Math.max(1000, scheme.amountMaxInr)) / Math.log10(300000));
    pts = Math.max(pts, Number((normalized * 10).toFixed(2)));
  }
  if (scheme.subsidyPercentage && scheme.subsidyPercentage > 0) {
    pts = Math.max(pts, Number(((Math.min(100, scheme.subsidyPercentage) / 100) * 10).toFixed(2)));
  }
  if (pts === 0) {
    if (scheme.benefitType === "cash_dbt" || scheme.benefitType === "subsidy") pts = 6.5;
    else if (scheme.benefitType === "insurance_cover" || scheme.benefitType === "interest_subvention") pts = 6.0;
    else if (scheme.benefitType === "free_electricity") pts = 7.5;
    else pts = 4.0;
  }
  return Math.min(10, pts);
}

function computeFarmContextAffinity(
  farmer: FarmerRecordForEngine,
  scheme: SchemeRecordForEngine,
  status: EligibilityStatus,
): number {
  if (status === "NOT_ELIGIBLE") return 0;

  let pts = 2.0; // Base relevance for active farmer
  const cats = new Set(scheme.categories);
  const stateLower = (farmer.state || "").trim().toLowerCase();

  // State match boost (e.g. Maharashtra scheme for Maharashtra farmer)
  if (scheme.jurisdiction === "state" && scheme.stateName?.toLowerCase() === stateLower) {
    pts += 2.0;
  } else if (scheme.jurisdiction === "central") {
    pts += 1.0;
  }

  // Farm water & irrigation alignment
  if (cats.has("irrigation")) {
    if (farmer.hasPermanentWaterSource || farmer.irrigationSource === "borewell" || farmer.irrigationSource === "well") {
      pts += 2.0;
    } else if (scheme.schemeCode === "MAGEL-TYALA-SHETTALE" || scheme.schemeCode === "PMKSY") {
      pts += 1.5; // Water harvesting helps rainfed farms
    }
  }

  // Crop alignment (horticulture / organic / seasonal crops)
  const hasHorticulture = farmer.crops.some((c) => c.isHorticulture);
  const hasOrganic = farmer.crops.some((c) => c.isOrganic);
  if (hasHorticulture && (scheme.schemeCode === "BHAUSAHEB-FUNDKAR" || cats.has("insurance") || cats.has("irrigation"))) {
    pts += 1.5;
  }
  if (hasOrganic && cats.has("organic")) {
    pts += 2.0;
  }

  // Pump / electricity alignment
  if (farmer.hasMsedclAgriConnection && (scheme.schemeCode === "BALIRAJA-MOFAT-VIJ" || scheme.schemeCode === "PM-KUSUM")) {
    pts += 1.5;
  }

  // Demographic / regional target affinity
  if (farmer.isPocraVillage && scheme.schemeCode === "POCRA") pts += 2.0;
  if (farmer.isForestBufferVillage && scheme.schemeCode === "JAN-VAN-VIKAS") pts += 2.0;
  if (farmer.gender === "female" && farmer.isShgMember && scheme.schemeCode === "NAMO-DRONE-DIDI") pts += 2.0;
  if ((farmer.casteCategory === "sc" || farmer.casteCategory === "neo_buddhist") && scheme.schemeCode === "BAKSY") pts += 2.0;
  if (farmer.casteCategory === "st" && scheme.schemeCode === "BIRSA-MUNDA") pts += 2.0;
  if ((farmer.farmerCategory === "small" || farmer.farmerCategory === "marginal") && cats.has("income")) {
    pts += 1.0;
  }

  return Math.min(10, Number(pts.toFixed(2)));
}

export function rankEvaluations(
  farmer: FarmerRecordForEngine,
  items: Array<{ scheme: SchemeRecordForEngine; evaluation: RankedSchemeEvaluation }>,
): RankedSchemeEvaluation[] {
  const scored = items.map(({ scheme, evaluation }) => {
    const eligibilityTierPts = ELIGIBILITY_TIER_POINTS[evaluation.eligibilityStatus] ?? 0;

    const totalRules =
      evaluation.passedRules.length +
      evaluation.failedRules.length +
      evaluation.unknownRules.length +
      evaluation.missingInfo.length;
    const passRatio = totalRules > 0 ? evaluation.passedRules.length / totalRules : 0.5;
    const confidenceAndRulesPts = Number(
      (evaluation.confidenceScore * 8 + passRatio * 7).toFixed(2),
    );

    const documentReadinessPts = Number(((evaluation.documentReadinessPct / 100) * 15).toFixed(2));
    const financialBenefitPts = computeFinancialBenefitPoints(scheme);
    const farmContextAffinityPts = computeFarmContextAffinity(
      farmer,
      scheme,
      evaluation.eligibilityStatus,
    );

    const breakdown: ScoreBreakdown = {
      eligibilityTierPts,
      confidenceAndRulesPts,
      documentReadinessPts,
      financialBenefitPts,
      farmContextAffinityPts,
    };

    const rawTotal =
      eligibilityTierPts +
      confidenceAndRulesPts +
      documentReadinessPts +
      financialBenefitPts +
      farmContextAffinityPts;

    const rankScore = Math.min(100, Number(rawTotal.toFixed(2)));

    return {
      ...evaluation,
      rankScore,
      scoreBreakdown: breakdown,
    };
  });

  scored.sort((a, b) => {
    if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
    if (b.documentReadinessPct !== a.documentReadinessPct) {
      return b.documentReadinessPct - a.documentReadinessPct;
    }
    return a.schemeCode.localeCompare(b.schemeCode);
  });

  return scored.map((item, idx) => ({
    ...item,
    rankPosition: idx + 1,
  }));
}
