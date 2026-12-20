import type { EvaluatedRule, FarmerFactBundle, RuleSpec } from "./types";

function normalizeValue(val: unknown): unknown {
  if (typeof val === "string") return val.trim().toLowerCase();
  if (Array.isArray(val)) return val.map(normalizeValue);
  return val;
}

export class RuleEvaluator {
  evaluate(rule: RuleSpec, bundle: FarmerFactBundle): EvaluatedRule {
    if (rule.verificationStatus !== "verified") {
      return {
        rule,
        outcome: "NEEDS_VERIFICATION",
        actualValue: null,
        reasonEn: `Rule '${rule.ruleName}' is pending official verification.`,
        reasonHi: `αñ¿αñ┐αñ»αñ« '${rule.ruleName}' αñåαñºαñ┐αñòαñ╛αñ░αñ┐αñò αñ╕αññαÑìαñ»αñ╛αñ¬αñ¿ αñòαÑÇ αñ¬αÑìαñ░αññαÑÇαñòαÑìαñ╖αñ╛ αñ«αÑçαñé αñ╣αÑêαÑñ`,
        reasonMr: `αñ¿αñ┐αñ»αñ« '${rule.ruleName}' αñàαñºαñ┐αñòαÑâαññ αñ¬αñíαññαñ╛αñ│αñúαÑÇαñÜαÑìαñ»αñ╛ αñ¬αÑìαñ░αññαÑÇαñòαÑìαñ╖αÑçαññ αñåαñ╣αÑç.`,
      };
    }

    if (rule.operator === "DOCUMENT_AVAILABLE" || rule.operator === "DOCUMENT_VERIFIED") {
      const docCode = String(rule.expectedValue || rule.fieldPath.split(".")[1] || "");
      const docInfo = bundle.documentStatus.get(docCode);
      if (!docInfo) {
        return {
          rule,
          outcome: "MISSING_INFO",
          actualValue: null,
          reasonEn: `Document '${docCode}' is not yet uploaded or declared.`,
          reasonHi: `αñªαñ╕αÑìαññαñ╛αñ╡αÑçαñ£αñ╝ '${docCode}' αñàαñ¡αÑÇ αñàαñ¬αñ▓αÑïαñí αñ»αñ╛ αñÿαÑïαñ╖αñ┐αññ αñ¿αñ╣αÑÇαñé αñòαñ┐αñ»αñ╛ αñùαñ»αñ╛ αñ╣αÑêαÑñ`,
          reasonMr: `αñòαñ╛αñùαñªαñ¬αññαÑìαñ░ '${docCode}' αñàαñªαÑìαñ»αñ╛αñ¬ αñàαñ¬αñ▓αÑïαñí αñòαñ┐αñéαñ╡αñ╛ αñÿαÑïαñ╖αñ┐αññ αñòαÑçαñ▓αÑçαñ▓αÑç αñ¿αñ╛αñ╣αÑÇ.`,
        };
      }
      if (rule.operator === "DOCUMENT_AVAILABLE") {
        return this.buildBoolResult(rule, docInfo.isAvailable, docInfo);
      }
      if (!docInfo.isVerified && docInfo.isAvailable) {
        return {
          rule,
          outcome: "NEEDS_VERIFICATION",
          actualValue: docInfo.verificationStatus,
          reasonEn: `Document '${docCode}' is uploaded but requires verification.`,
          reasonHi: `αñªαñ╕αÑìαññαñ╛αñ╡αÑçαñ£αñ╝ '${docCode}' αñàαñ¬αñ▓αÑïαñí αñ╣αÑê, αñ▓αÑçαñòαñ┐αñ¿ αñ╕αññαÑìαñ»αñ╛αñ¬αñ¿ αñåαñ╡αñ╢αÑìαñ»αñò αñ╣αÑêαÑñ`,
          reasonMr: `αñòαñ╛αñùαñªαñ¬αññαÑìαñ░ '${docCode}' αñàαñ¬αñ▓αÑïαñí αñåαñ╣αÑç, αñ¬αñ░αñéαññαÑü αñ¬αñíαññαñ╛αñ│αñúαÑÇ αñåαñ╡αñ╢αÑìαñ»αñò αñåαñ╣αÑç.`,
        };
      }
      return this.buildBoolResult(rule, docInfo.isVerified, docInfo);
    }

    const fact = bundle.facts.get(rule.fieldPath);

    if (rule.operator === "EXISTS") {
      const ok =
        fact !== undefined &&
        fact.value !== null &&
        fact.value !== "" &&
        (!Array.isArray(fact.value) || fact.value.length > 0);
      return this.buildBoolResult(rule, ok, fact?.value ?? null);
    }

    if (rule.operator === "NOT_EXISTS") {
      const ok =
        fact === undefined ||
        fact.value === null ||
        fact.value === "" ||
        (Array.isArray(fact.value) && fact.value.length === 0);
      return this.buildBoolResult(rule, ok, fact?.value ?? null);
    }

    if (!fact || fact.value === null || fact.value === undefined) {
      return {
        rule,
        outcome: "MISSING_INFO",
        actualValue: null,
        reasonEn: `Missing farmer information for '${rule.ruleName}' (${rule.fieldPath}).`,
        reasonHi: `'${rule.ruleName}' (${rule.fieldPath}) αñòαÑç αñ▓αñ┐αñÅ αñòαñ┐αñ╕αñ╛αñ¿ αñòαÑÇ αñ£αñ╛αñ¿αñòαñ╛αñ░αÑÇ αñëαñ¬αñ▓αñ¼αÑìαñº αñ¿αñ╣αÑÇαñé αñ╣αÑêαÑñ`,
        reasonMr: `'${rule.ruleName}' (${rule.fieldPath}) αñ╕αñ╛αñáαÑÇ αñ╢αÑçαññαñòαñ▒αÑìαñ»αñ╛αñÜαÑÇ αñ«αñ╛αñ╣αñ┐αññαÑÇ αñëαñ¬αñ▓αñ¼αÑìαñº αñ¿αñ╛αñ╣αÑÇ.`,
      };
    }

    const actual = fact.value;
    const passed = this.compare(rule.operator, actual, rule.expectedValue);

    if (passed && !fact.verified) {
      return {
        rule,
        outcome: "NEEDS_VERIFICATION",
        actualValue: actual,
        reasonEn: `'${rule.ruleName}' appears satisfied, but '${rule.fieldPath}' requires verification.`,
        reasonHi: `'${rule.ruleName}' αñ¬αÑéαñ░αÑìαñú αñ¬αÑìαñ░αññαÑÇαññ αñ╣αÑïαññαñ╛ αñ╣αÑê, αñ▓αÑçαñòαñ┐αñ¿ '${rule.fieldPath}' αñòαñ╛ αñ╕αññαÑìαñ»αñ╛αñ¬αñ¿ αñåαñ╡αñ╢αÑìαñ»αñò αñ╣αÑêαÑñ`,
        reasonMr: `'${rule.ruleName}' αñ¬αÑéαñ░αÑìαñú αñªαñ┐αñ╕αññ αñåαñ╣αÑç, αñ¬αñ░αñéαññαÑü '${rule.fieldPath}' αñÜαÑÇ αñ¬αñíαññαñ╛αñ│αñúαÑÇ αñåαñ╡αñ╢αÑìαñ»αñò αñåαñ╣αÑç.`,
      };
    }

    return this.buildBoolResult(rule, passed, actual);
  }

  private compare(op: string, actual: unknown, expected: unknown): boolean {
    switch (op) {
      case "EQUALS":
        return normalizeValue(actual) === normalizeValue(expected);
      case "NOT_EQUALS":
        return normalizeValue(actual) !== normalizeValue(expected);
      case "GREATER_THAN":
        return Number(actual) > Number(expected);
      case "LESS_THAN":
        return Number(actual) < Number(expected);
      case "GREATER_THAN_OR_EQUAL":
        return Number(actual) >= Number(expected);
      case "LESS_THAN_OR_EQUAL":
        return Number(actual) <= Number(expected);
      case "BETWEEN": {
        const range = expected as [number, number];
        const val = Number(actual);
        return val >= Number(range[0]) && val <= Number(range[1]);
      }
      case "IN": {
        const normExp = new Set((expected as unknown[]).map(normalizeValue));
        if (Array.isArray(actual)) {
          return actual.some((item) => normExp.has(normalizeValue(item)));
        }
        return normExp.has(normalizeValue(actual));
      }
      case "NOT_IN": {
        const normExp = new Set((expected as unknown[]).map(normalizeValue));
        if (Array.isArray(actual)) {
          return actual.every((item) => !normExp.has(normalizeValue(item)));
        }
        return !normExp.has(normalizeValue(actual));
      }
      default:
        return false;
    }
  }

  private buildBoolResult(rule: RuleSpec, passed: boolean, actual: unknown): EvaluatedRule {
    if (passed) {
      return {
        rule,
        outcome: "PASS",
        actualValue: actual,
        reasonEn: rule.descriptionEn,
        reasonHi: rule.descriptionEn,
        reasonMr: rule.descriptionEn,
      };
    }
    return {
      rule,
      outcome: "FAIL",
      actualValue: actual,
      reasonEn: `Condition not met: ${rule.descriptionEn} (found: ${JSON.stringify(actual)})`,
      reasonHi: `αñ╢αñ░αÑìαññ αñ¬αÑéαñ░αÑÇ αñ¿αñ╣αÑÇαñé αñ╣αÑüαñê: ${rule.descriptionEn}`,
      reasonMr: `αñàαñƒ αñ¬αÑéαñ░αÑìαñú αñ¥αñ╛αñ▓αÑÇ αñ¿αñ╛αñ╣αÑÇ: ${rule.descriptionEn}`,
    };
  }
}
