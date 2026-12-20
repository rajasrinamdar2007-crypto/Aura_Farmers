import { RuleEvaluator } from "./ruleEvaluator";
import type { EvaluatedRule, FarmerFactBundle, GroupEvalResult, RuleGroupSpec, RuleOutcome } from "./types";

export class LogicalGroupEvaluator {
  constructor(private readonly ruleEvaluator = new RuleEvaluator()) {}

  evaluateRoot(group: RuleGroupSpec | null | undefined, bundle: FarmerFactBundle): GroupEvalResult {
    if (!group) {
      return { outcome: "NEEDS_VERIFICATION", evaluatedRules: [] };
    }
    return this.evaluateGroup(group, bundle);
  }

  evaluateGroup(group: RuleGroupSpec, bundle: FarmerFactBundle): GroupEvalResult {
    const evaluatedRules: EvaluatedRule[] = (group.rules ?? []).map((r) =>
      this.ruleEvaluator.evaluate(r, bundle),
    );
    const childResults: GroupEvalResult[] = (group.children ?? []).map((c) =>
      this.evaluateGroup(c, bundle),
    );
    const allEvals = [...evaluatedRules, ...childResults.flatMap((cr) => cr.evaluatedRules)];

    const outcomes: RuleOutcome[] = evaluatedRules.map((er) => {
      if (!er.rule.isMandatory && (er.outcome === "FAIL" || er.outcome === "MISSING_INFO")) {
        return "PASS";
      }
      return er.outcome;
    });
    for (const cr of childResults) {
      outcomes.push(cr.outcome);
    }

    if (outcomes.length === 0) {
      return { outcome: "PASS", evaluatedRules: allEvals };
    }

    const op = group.logicalOperator.toUpperCase();
    let combined: RuleOutcome;
    if (op === "AND") combined = this.combineAnd(outcomes);
    else if (op === "OR") combined = this.combineOr(outcomes);
    else if (op === "NOT") combined = this.combineNot(outcomes);
    else combined = "NEEDS_VERIFICATION";

    return { outcome: combined, evaluatedRules: allEvals };
  }

  private combineAnd(outcomes: RuleOutcome[]): RuleOutcome {
    if (outcomes.includes("FAIL")) return "FAIL";
    if (outcomes.includes("MISSING_INFO")) return "MISSING_INFO";
    if (outcomes.includes("NEEDS_VERIFICATION")) return "NEEDS_VERIFICATION";
    return "PASS";
  }

  private combineOr(outcomes: RuleOutcome[]): RuleOutcome {
    if (outcomes.includes("PASS")) return "PASS";
    if (outcomes.includes("NEEDS_VERIFICATION")) return "NEEDS_VERIFICATION";
    if (outcomes.includes("MISSING_INFO")) return "MISSING_INFO";
    return "FAIL";
  }

  private combineNot(outcomes: RuleOutcome[]): RuleOutcome {
    const inner = this.combineAnd(outcomes);
    if (inner === "PASS") return "FAIL";
    if (inner === "FAIL") return "PASS";
    return inner;
  }
}
