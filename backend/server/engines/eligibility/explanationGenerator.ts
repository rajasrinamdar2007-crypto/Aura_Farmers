import type { DocCheckResult, EligibilityStatus, EvaluatedRule, WindowCheckResult } from "./types";

export class ExplanationGenerator {
  generate(
    scheme: { nameEn: string; nameHi: string | null; nameMr: string | null },
    status: EligibilityStatus,
    evaluatedRules: EvaluatedRule[],
    docCheck: DocCheckResult,
    windowCheck: WindowCheckResult,
    warnings: string[],
  ): { en: string; hi: string; mr: string } {
    const passed = evaluatedRules.filter((r) => r.outcome === "PASS");
    const failed = evaluatedRules.filter((r) => r.outcome === "FAIL");
    const missingInfo = evaluatedRules.filter((r) => r.outcome === "MISSING_INFO");
    const unverified = evaluatedRules.filter((r) => r.outcome === "NEEDS_VERIFICATION");
    const missingDocs = docCheck.items.filter(
      (d) => (d.status === "MISSING" || d.status === "EXPIRED") && d.isMandatory,
    );
    const unverifiedDocs = docCheck.items.filter(
      (d) => d.status === "NEEDS_VERIFICATION" && d.isMandatory,
    );

    const en = this.buildEn(
      scheme.nameEn,
      status,
      passed,
      failed,
      missingInfo,
      unverified,
      missingDocs,
      unverifiedDocs,
      windowCheck,
      warnings,
    );
    const hi = this.buildHi(
      scheme.nameHi || scheme.nameEn,
      status,
      passed,
      failed,
      missingInfo,
      missingDocs,
    );
    const mr = this.buildMr(
      scheme.nameMr || scheme.nameEn,
      status,
      passed,
      failed,
      missingInfo,
      missingDocs,
    );

    return { en, hi, mr };
  }

  private buildEn(
    name: string,
    status: EligibilityStatus,
    passed: EvaluatedRule[],
    failed: EvaluatedRule[],
    missingInfo: EvaluatedRule[],
    unverified: EvaluatedRule[],
    missingDocs: DocCheckResult["items"],
    unverifiedDocs: DocCheckResult["items"],
    windowCheck: WindowCheckResult,
    warnings: string[],
  ): string {
    if (status === "SCHEME_INACTIVE") {
      return `${name} is currently not open for applications (${windowCheck.messageEn}).`;
    }
    if (status === "NOT_ELIGIBLE") {
      const reasons = failed.slice(0, 3).map((r) => r.reasonEn).join("; ");
      return `You do not appear eligible for ${name} based on current profile details: ${reasons}.`;
    }
    if (status === "NEEDS_MORE_INFORMATION") {
      const missingTxt = missingInfo.slice(0, 4).map((r) => r.rule.ruleName).join(", ");
      const passedTxt = passed.length ? ` (${passed.length} criteria matched so far)` : "";
      return `More information is needed to assess ${name}${passedTxt}. Please update: ${missingTxt}.`;
    }
    if (status === "DOCUMENTS_INCOMPLETE") {
      const docsTxt = missingDocs.slice(0, 5).map((d) => d.nameEn).join(", ");
      return `You satisfy the checked eligibility criteria for ${name}, but required documents are missing or expired: ${docsTxt}.`;
    }
    if (status === "NEEDS_VERIFICATION") {
      const parts: string[] = [];
      if (unverified.length) {
        parts.push(`unverified checks (${unverified.slice(0, 3).map((r) => r.rule.ruleName).join(", ")})`);
      }
      if (unverifiedDocs.length) {
        parts.push(`documents awaiting verification (${unverifiedDocs.slice(0, 3).map((d) => d.nameEn).join(", ")})`);
      }
      if (!parts.length && warnings.length) {
        parts.push(warnings[0]);
      }
      return `Eligibility for ${name} requires verification before proceeding: ${parts.join("; ")}.`;
    }
    return `You appear likely eligible for ${name} (${passed.length} criteria passed and required documents are ready). Final sanction depends on official verification on the government portal.`;
  }

  private buildHi(
    name: string,
    status: EligibilityStatus,
    passed: EvaluatedRule[],
    failed: EvaluatedRule[],
    missingInfo: EvaluatedRule[],
    missingDocs: DocCheckResult["items"],
  ): string {
    if (status === "SCHEME_INACTIVE") return `${name} αñ╡αñ░αÑìαññαñ«αñ╛αñ¿ αñ«αÑçαñé αñåαñ╡αÑçαñªαñ¿ αñòαÑç αñ▓αñ┐αñÅ αñûαÑüαñ▓αÑÇ αñ¿αñ╣αÑÇαñé αñ╣αÑêαÑñ`;
    if (status === "NOT_ELIGIBLE") {
      return `αñåαñ¬αñòαÑÇ αñ╡αñ░αÑìαññαñ«αñ╛αñ¿ αñ£αñ╛αñ¿αñòαñ╛αñ░αÑÇ αñòαÑç αñàαñ¿αÑüαñ╕αñ╛αñ░ αñåαñ¬ ${name} αñòαÑç αñ▓αñ┐αñÅ αñ¬αñ╛αññαÑìαñ░ αñ¿αñ╣αÑÇαñé αñ▓αñùαññαÑç αñ╣αÑêαñé (${failed.length} αñ╢αñ░αÑìαññαÑçαñé αñ¬αÑéαñ░αÑÇ αñ¿αñ╣αÑÇαñé αñ╣αÑüαñêαñé)αÑñ`;
    }
    if (status === "NEEDS_MORE_INFORMATION") {
      const txt = missingInfo.slice(0, 3).map((r) => r.rule.ruleName).join(", ");
      return `${name} αñòαÑÇ αñ¬αñ╛αññαÑìαñ░αññαñ╛ αñ£αñ╛αñéαñÜαñ¿αÑç αñòαÑç αñ▓αñ┐αñÅ αñàαñºαñ┐αñò αñ£αñ╛αñ¿αñòαñ╛αñ░αÑÇ αñåαñ╡αñ╢αÑìαñ»αñò αñ╣αÑê: ${txt}αÑñ`;
    }
    if (status === "DOCUMENTS_INCOMPLETE") {
      const txt = missingDocs.slice(0, 4).map((d) => d.nameHi || d.nameEn).join(", ");
      return `αñåαñ¬ ${name} αñòαÑÇ αñ¬αñ╛αññαÑìαñ░αññαñ╛ αñ╢αñ░αÑìαññαÑçαñé αñ¬αÑéαñ░αÑÇ αñòαñ░αññαÑç αñ╣αÑêαñé, αñ▓αÑçαñòαñ┐αñ¿ αñ»αÑç αñåαñ╡αñ╢αÑìαñ»αñò αñªαñ╕αÑìαññαñ╛αñ╡αÑçαñ£αñ╝ αñëαñ¬αñ▓αñ¼αÑìαñº αñ¿αñ╣αÑÇαñé αñ╣αÑêαñé: ${txt}αÑñ`;
    }
    if (status === "NEEDS_VERIFICATION") {
      return `${name} αñòαÑç αñ▓αñ┐αñÅ αñåαñùαÑç αñ¼αñóαñ╝αñ¿αÑç αñ╕αÑç αñ¬αñ╣αñ▓αÑç αñåαñ¬αñòαÑÇ αñ£αñ╛αñ¿αñòαñ╛αñ░αÑÇ αñ»αñ╛ αñªαñ╕αÑìαññαñ╛αñ╡αÑçαñ£αñ╝αÑïαñé αñòαñ╛ αñ╕αññαÑìαñ»αñ╛αñ¬αñ¿ αñåαñ╡αñ╢αÑìαñ»αñò αñ╣αÑêαÑñ`;
    }
    return `αñåαñ¬ ${name} αñòαÑç αñ▓αñ┐αñÅ αñ╕αñéαñ¡αñ╛αñ╡αñ┐αññ αñ░αÑéαñ¬ αñ╕αÑç αñ¬αñ╛αññαÑìαñ░ αñ╣αÑêαñé (${passed.length} αñ╢αñ░αÑìαññαÑçαñé αñ¬αÑéαñ░αÑìαñú)αÑñ αñàαñéαññαñ┐αñ« αñ╕αÑìαñ╡αÑÇαñòαÑâαññαñ┐ αñ╕αñ░αñòαñ╛αñ░αÑÇ αñ¬αÑïαñ░αÑìαñƒαñ▓ αñ¬αñ░ αñåαñºαñ┐αñòαñ╛αñ░αñ┐αñò αñ╕αññαÑìαñ»αñ╛αñ¬αñ¿ αñòαÑç αñàαñºαÑÇαñ¿ αñ╣αÑêαÑñ`;
  }

  private buildMr(
    name: string,
    status: EligibilityStatus,
    passed: EvaluatedRule[],
    failed: EvaluatedRule[],
    missingInfo: EvaluatedRule[],
    missingDocs: DocCheckResult["items"],
  ): string {
    if (status === "SCHEME_INACTIVE") return `${name} αñ╕αñºαÑìαñ»αñ╛ αñàαñ░αÑìαñ£αñ╛αñ╕αñ╛αñáαÑÇ αñ╕αÑüαñ░αÑé αñ¿αñ╛αñ╣αÑÇ.`;
    if (status === "NOT_ELIGIBLE") {
      return `αñ╕αñºαÑìαñ»αñ╛αñÜαÑìαñ»αñ╛ αñ¬αÑìαñ░αÑïαñ½αñ╛αñçαñ▓ αñ«αñ╛αñ╣αñ┐αññαÑÇαñ¿αÑüαñ╕αñ╛αñ░ αñåαñ¬αñú ${name} αñ»αÑïαñ£αñ¿αÑçαñ╕αñ╛αñáαÑÇ αñ¬αñ╛αññαÑìαñ░ αñªαñ┐αñ╕αññ αñ¿αñ╛αñ╣αÑÇ (${failed.length} αñàαñƒαÑÇ αñ¬αÑéαñ░αÑìαñú αñ¿αñ╛αñ╣αÑÇαññ).`;
    }
    if (status === "NEEDS_MORE_INFORMATION") {
      const txt = missingInfo.slice(0, 3).map((r) => r.rule.ruleName).join(", ");
      return `${name} αñ»αÑïαñ£αñ¿αÑçαñÜαÑÇ αñ¬αñ╛αññαÑìαñ░αññαñ╛ αññαñ¬αñ╛αñ╕αñúαÑìαñ»αñ╛αñ╕αñ╛αñáαÑÇ αñàαñºαñ┐αñò αñ«αñ╛αñ╣αñ┐αññαÑÇ αñåαñ╡αñ╢αÑìαñ»αñò αñåαñ╣αÑç: ${txt}.`;
    }
    if (status === "DOCUMENTS_INCOMPLETE") {
      const txt = missingDocs.slice(0, 4).map((d) => d.nameMr || d.nameEn).join(", ");
      return `αñåαñ¬αñú ${name} αñ»αÑïαñ£αñ¿αÑçαñÜαÑìαñ»αñ╛ αñàαñƒαÑÇ αñ¬αÑéαñ░αÑìαñú αñòαñ░αññαñ╛, αñ¬αñ░αñéαññαÑü αñ╣αÑÇ αñåαñ╡αñ╢αÑìαñ»αñò αñòαñ╛αñùαñªαñ¬αññαÑìαñ░αÑç αñàαñ¬αñ▓αÑïαñí αñòαÑçαñ▓αÑçαñ▓αÑÇ αñ¿αñ╛αñ╣αÑÇαññ: ${txt}.`;
    }
    if (status === "NEEDS_VERIFICATION") {
      return `${name} αñ»αÑïαñ£αñ¿αÑçαñ╕αñ╛αñáαÑÇ αñ¬αÑüαñóαÑç αñ£αñ╛αñúαÑìαñ»αñ╛αñ¬αÑéαñ░αÑìαñ╡αÑÇ αñåαñ¬αñ▓αÑìαñ»αñ╛ αñ«αñ╛αñ╣αñ┐αññαÑÇαñÜαÑÇ αñòαñ┐αñéαñ╡αñ╛ αñòαñ╛αñùαñªαñ¬αññαÑìαñ░αñ╛αñéαñÜαÑÇ αñ¬αñíαññαñ╛αñ│αñúαÑÇ αñåαñ╡αñ╢αÑìαñ»αñò αñåαñ╣αÑç.`;
    }
    return `αñåαñ¬αñú ${name} αñ»αÑïαñ£αñ¿αÑçαñ╕αñ╛αñáαÑÇ αñ╕αñéαñ¡αñ╛αñ╡αÑìαñ» αñ¬αñ╛αññαÑìαñ░ αñåαñ╣αñ╛αññ (${passed.length} αñàαñƒαÑÇ αñ¬αÑéαñ░αÑìαñú αñ¥αñ╛αñ▓αÑìαñ»αñ╛ αñåαñ╣αÑçαññ). αñàαñéαññαñ┐αñ« αñ«αñéαñ£αÑüαñ░αÑÇ αñ╢αñ╛αñ╕αñòαÑÇαñ» αñ¬αÑïαñ░αÑìαñƒαñ▓αñ╡αñ░αÑÇαñ▓ αñàαñºαñ┐αñòαÑâαññ αñ¬αñíαññαñ╛αñ│αñúαÑÇαñ╡αñ░ αñàαñ╡αñ▓αñéαñ¼αÑéαñ¿ αñ░αñ╛αñ╣αÑÇαñ▓.`;
  }
}
