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

    if (status === "SCHEME_INACTIVE") return `${name} वर्तमान में आवेदन के लिए खुली नहीं है।`;

    if (status === "NOT_ELIGIBLE") {

      return `आपकी वर्तमान जानकारी के अनुसार आप ${name} के लिए पात्र नहीं लगते हैं (${failed.length} शर्तें पूरी नहीं हुईं)।`;

    }

    if (status === "NEEDS_MORE_INFORMATION") {

      const txt = missingInfo.slice(0, 3).map((r) => r.rule.ruleName).join(", ");

      return `${name} की पात्रता जांचने के लिए अधिक जानकारी आवश्यक है: ${txt}।`;

    }

    if (status === "DOCUMENTS_INCOMPLETE") {

      const txt = missingDocs.slice(0, 4).map((d) => d.nameHi || d.nameEn).join(", ");

      return `आप ${name} की पात्रता शर्तें पूरी करते हैं, लेकिन ये आवश्यक दस्तावेज़ उपलब्ध नहीं हैं: ${txt}।`;

    }

    if (status === "NEEDS_VERIFICATION") {

      return `${name} के लिए आगे बढ़ने से पहले आपकी जानकारी या दस्तावेज़ों का सत्यापन आवश्यक है।`;

    }

    return `आप ${name} के लिए संभावित रूप से पात्र हैं (${passed.length} शर्तें पूर्ण)। अंतिम स्वीकृति सरकारी पोर्टल पर आधिकारिक सत्यापन के अधीन है।`;

  }



  private buildMr(

    name: string,

    status: EligibilityStatus,

    passed: EvaluatedRule[],

    failed: EvaluatedRule[],

    missingInfo: EvaluatedRule[],

    missingDocs: DocCheckResult["items"],

  ): string {

    if (status === "SCHEME_INACTIVE") return `${name} सध्या अर्जासाठी सुरू नाही.`;

    if (status === "NOT_ELIGIBLE") {

      return `सध्याच्या प्रोफाइल माहितीनुसार आपण ${name} योजनेसाठी पात्र दिसत नाही (${failed.length} अटी पूर्ण नाहीत).`;

    }

    if (status === "NEEDS_MORE_INFORMATION") {

      const txt = missingInfo.slice(0, 3).map((r) => r.rule.ruleName).join(", ");

      return `${name} योजनेची पात्रता तपासण्यासाठी अधिक माहिती आवश्यक आहे: ${txt}.`;

    }

    if (status === "DOCUMENTS_INCOMPLETE") {

      const txt = missingDocs.slice(0, 4).map((d) => d.nameMr || d.nameEn).join(", ");

      return `आपण ${name} योजनेच्या अटी पूर्ण करता, परंतु ही आवश्यक कागदपत्रे अपलोड केलेली नाहीत: ${txt}.`;

    }

    if (status === "NEEDS_VERIFICATION") {

      return `${name} योजनेसाठी पुढे जाण्यापूर्वी आपल्या माहितीची किंवा कागदपत्रांची पडताळणी आवश्यक आहे.`;

    }

    return `आपण ${name} योजनेसाठी संभाव्य पात्र आहात (${passed.length} अटी पूर्ण झाल्या आहेत). अंतिम मंजुरी शासकीय पोर्टलवरील अधिकृत पडताळणीवर अवलंबून राहील.`;

  }

}

