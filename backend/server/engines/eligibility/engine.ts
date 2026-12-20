import type { RankedSchemeEvaluation, RuleTraceItem } from "../../../shared/farmerTypes";
import type { RuleGroupSpec } from "../../seed-data/schemesCatalog";
import { rankEvaluations } from "../ranking/ranker";
import { DocumentEligibilityChecker, type DocumentTypeRecord } from "./documentChecker";
import { ExplanationGenerator } from "./explanationGenerator";
import { LogicalGroupEvaluator } from "./groupEvaluator";
import { ProfileDataResolver, type FarmerRecordForEngine } from "./profileResolver";
import { ResultAggregator } from "./resultAggregator";
import { RuleEvaluator } from "./ruleEvaluator";
import type { EvaluatedRule } from "./types";
import { ApplicationWindowChecker } from "./windowChecker";

export interface SchemeRecordForEngine {
  id: number;
  schemeCode: string;
  slug: string;
  nameEn: string;
  nameHi: string | null;
  nameMr: string | null;
  jurisdiction: "central" | "state";
  stateName: string | null;
  departmentName: string | null;
  primaryPortalUrl: string | null;
  categories: string[];
  summaryEn: string;
  howToApply: string | null;
  eligibilitySummary: string | null;
  helpLine: string;
  helpLineNote: string | null;
  accent: string;
  tag: string;
  benefitType: string;
  amountMinInr: number | null;
  amountMaxInr: number | null;
  subsidyPercentage: number | null;
  installmentsPerYear: number | null;
  benefitDescriptionEn: string;
  verificationStatus: "verified" | "pending_verification" | "needs_review";
  versionNumber: number;
  isActive: boolean;
  applicationWindowStatus: "open" | "closed" | "upcoming";
  isPerpetualWindow: boolean;
  requiredDocs: Array<{ code: string; isMandatory: boolean; requiresVerification: boolean }>;
  ruleTree: RuleGroupSpec;
}

function toTraceItem(er: EvaluatedRule): RuleTraceItem {
  return {
    ruleCode: er.rule.ruleCode,
    ruleName: er.rule.ruleName,
    fieldPath: er.rule.fieldPath,
    operator: er.rule.operator,
    expectedValue: er.rule.expectedValue,
    actualValue: er.actualValue,
    outcome: er.outcome,
    isMandatory: er.rule.isMandatory,
    messageEn: er.reasonEn,
    messageHi: er.reasonHi,
    messageMr: er.reasonMr,
  };
}

export class EligibilityEngine {
  private readonly profileResolver = new ProfileDataResolver();
  private readonly ruleEvaluator = new RuleEvaluator();
  private readonly groupEvaluator = new LogicalGroupEvaluator(this.ruleEvaluator);
  private readonly docChecker = new DocumentEligibilityChecker();
  private readonly windowChecker = new ApplicationWindowChecker();
  private readonly aggregator = new ResultAggregator();
  private readonly explainer = new ExplanationGenerator();

  evaluateAllSchemes(
    farmer: FarmerRecordForEngine,
    schemes: SchemeRecordForEngine[],
    docTypeMap: Map<string, DocumentTypeRecord>,
    today = new Date(),
  ): RankedSchemeEvaluation[] {
    const bundle = this.profileResolver.resolve(farmer, today);
    const evaluatedAt = new Date().toISOString();

    const rawResults = schemes.map((scheme) => {
      const groupEval = this.groupEvaluator.evaluateRoot(scheme.ruleTree, bundle);
      const docCheck = this.docChecker.check(scheme.requiredDocs, docTypeMap, bundle);
      const windowCheck = this.windowChecker.check(scheme);
      const { status, confidenceScore, warnings } = this.aggregator.aggregate(
        scheme.verificationStatus,
        scheme.versionNumber,
        groupEval,
        docCheck,
        windowCheck,
      );
      const explanation = this.explainer.generate(
        scheme,
        status,
        groupEval.evaluatedRules,
        docCheck,
        windowCheck,
        warnings,
      );

      const passedRules = groupEval.evaluatedRules.filter((r) => r.outcome === "PASS").map(toTraceItem);
      const failedRules = groupEval.evaluatedRules.filter((r) => r.outcome === "FAIL").map(toTraceItem);
      const unknownRules = groupEval.evaluatedRules
        .filter((r) => r.outcome === "NEEDS_VERIFICATION")
        .map(toTraceItem);
      const missingInfo = groupEval.evaluatedRules
        .filter((r) => r.outcome === "MISSING_INFO")
        .map(toTraceItem);

      const missingDocuments = docCheck.items.filter((d) => d.status !== "AVAILABLE");
      const totalDocs = docCheck.items.length;
      const availableDocs = docCheck.items.filter((d) => d.status === "AVAILABLE").length;
      const documentReadinessPct =
        totalDocs > 0 ? Math.round((availableDocs / totalDocs) * 100) : 100;

      return {
        scheme,
        evaluation: {
          farmerId: farmer.id,
          schemeId: scheme.id,
          schemeCode: scheme.schemeCode,
          slug: scheme.slug,
          schemeNameEn: scheme.nameEn,
          schemeNameHi: scheme.nameHi,
          schemeNameMr: scheme.nameMr,
          jurisdiction: scheme.jurisdiction,
          categories: scheme.categories,
          tag: scheme.tag,
          accent: scheme.accent,
          primaryPortalUrl: scheme.primaryPortalUrl,
          helpLine: scheme.helpLine,
          helpLineNote: scheme.helpLineNote,
          howToApply: scheme.howToApply,
          benefitDescriptionEn: scheme.benefitDescriptionEn,
          eligibilitySummary: scheme.eligibilitySummary,
          eligibilityStatus: status,
          confidenceScore,
          rankScore: 0,
          rankPosition: 0,
          documentReadinessPct,
          scoreBreakdown: {
            eligibilityTierPts: 0,
            confidenceAndRulesPts: 0,
            documentReadinessPts: 0,
            financialBenefitPts: 0,
            farmContextAffinityPts: 0,
          },
          passedRules,
          failedRules,
          unknownRules,
          missingInfo,
          missingDocuments,
          documentChecklist: docCheck.items,
          verificationWarnings: warnings,
          explanationEn: explanation.en,
          explanationHi: explanation.hi,
          explanationMr: explanation.mr,
          evaluatedAt,
        } satisfies RankedSchemeEvaluation,
      };
    });

    return rankEvaluations(farmer, rawResults);
  }
}
