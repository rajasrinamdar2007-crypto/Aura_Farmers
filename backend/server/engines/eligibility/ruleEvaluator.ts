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

        reasonHi: `नियम '${rule.ruleName}' आधिकारिक सत्यापन की प्रतीक्षा में है।`,

        reasonMr: `नियम '${rule.ruleName}' अधिकृत पडताळणीच्या प्रतीक्षेत आहे.`,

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

          reasonHi: `दस्तावेज़ '${docCode}' अभी अपलोड या घोषित नहीं किया गया है।`,

          reasonMr: `कागदपत्र '${docCode}' अद्याप अपलोड किंवा घोषित केलेले नाही.`,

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

          reasonHi: `दस्तावेज़ '${docCode}' अपलोड है, लेकिन सत्यापन आवश्यक है।`,

          reasonMr: `कागदपत्र '${docCode}' अपलोड आहे, परंतु पडताळणी आवश्यक आहे.`,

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

        reasonHi: `'${rule.ruleName}' (${rule.fieldPath}) के लिए किसान की जानकारी उपलब्ध नहीं है।`,

        reasonMr: `'${rule.ruleName}' (${rule.fieldPath}) साठी शेतकऱ्याची माहिती उपलब्ध नाही.`,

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

        reasonHi: `'${rule.ruleName}' पूर्ण प्रतीत होता है, लेकिन '${rule.fieldPath}' का सत्यापन आवश्यक है।`,

        reasonMr: `'${rule.ruleName}' पूर्ण दिसत आहे, परंतु '${rule.fieldPath}' ची पडताळणी आवश्यक आहे.`,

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

      reasonHi: `शर्त पूरी नहीं हुई: ${rule.descriptionEn}`,

      reasonMr: `अट पूर्ण झाली नाही: ${rule.descriptionEn}`,

    };

  }

}

