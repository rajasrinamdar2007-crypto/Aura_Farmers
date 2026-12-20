import type { DocumentCheckItem } from "../../../shared/farmerTypes";
import type { DocCheckResult, FarmerFactBundle } from "./types";

export interface DocumentTypeRecord {
  code: string;
  nameEn: string;
  nameHi: string;
  nameMr: string;
  howToObtainEn: string;
  howToObtainHi: string;
  howToObtainMr: string;
}

export class DocumentEligibilityChecker {
  check(
    requiredDocs: Array<{ code: string; isMandatory: boolean; requiresVerification: boolean }>,
    docTypeMap: Map<string, DocumentTypeRecord>,
    bundle: FarmerFactBundle,
  ): DocCheckResult {
    const items: DocumentCheckItem[] = [];
    let hasMissingOrExpired = false;
    let hasUnverified = false;

    for (const req of requiredDocs) {
      const dt = docTypeMap.get(req.code);
      if (!dt) continue;

      const docInfo = bundle.documentStatus.get(dt.code);
      let status: DocumentCheckItem["status"];

      if (!docInfo || docInfo.availabilityStatus === "MISSING") {
        status = "MISSING";
        if (req.isMandatory) hasMissingOrExpired = true;
      } else if (docInfo.isExpired || docInfo.availabilityStatus === "EXPIRED") {
        status = "EXPIRED";
        if (req.isMandatory) hasMissingOrExpired = true;
      } else if (
        (req.requiresVerification && !docInfo.isVerified) ||
        docInfo.availabilityStatus === "NEEDS_VERIFICATION"
      ) {
        status = "NEEDS_VERIFICATION";
        if (req.isMandatory) hasUnverified = true;
      } else {
        status = "AVAILABLE";
      }

      items.push({
        documentTypeCode: dt.code,
        nameEn: dt.nameEn,
        nameHi: dt.nameHi,
        nameMr: dt.nameMr,
        status,
        isMandatory: req.isMandatory,
        requiresVerification: req.requiresVerification,
        howToObtainEn: dt.howToObtainEn,
        howToObtainHi: dt.howToObtainHi,
        howToObtainMr: dt.howToObtainMr,
      });
    }

    return {
      allMandatorySatisfied: !hasMissingOrExpired && !hasUnverified,
      hasMissingOrExpired,
      hasUnverified,
      items,
    };
  }
}
