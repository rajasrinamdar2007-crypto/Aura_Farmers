import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { appRouter } from "../server/routers";
import { dataStore } from "../server/dataStore";
import type { TrpcContext } from "../server/_core/context";

function createPublicCaller() {
  const ctx: TrpcContext = {
    user: null,
    req: { protocol: "http", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
  return appRouter.createCaller(ctx);
}

describe("Schemes DB, Farmers DB, Eligibility Engine, Ranking & Autofill", () => {
  beforeEach(() => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aura-farmers-test-"));
    dataStore.setDbFilePathForTests(path.join(tmpDir, "test-db.json"));
  });

  it("seeds all 30 schemes (16 central + 14 state), 17 doc types, 5 portals, and 4 farmers", async () => {
    const caller = createPublicCaller();
    const overview = await caller.database.overview();

    expect(overview.counts.schemes).toBe(30);
    expect(overview.counts.centralSchemes).toBe(16);
    expect(overview.counts.stateSchemes).toBe(14);
    expect(overview.counts.farmers).toBe(4);
    expect(overview.counts.documentTypes).toBe(17);
    expect(overview.counts.portals).toBe(5);
  });

  it("evaluates and ranks schemes deterministically for Ramesh (SC, Pune, 1.5ha, water+pump)", async () => {
    const caller = createPublicCaller();
    const res = await caller.eligibility.evaluate({ farmerId: 1 });

    expect(res.farmer.farmerCode).toBe("MH-DEMO-001");
    expect(res.results).toHaveLength(30);

    // Ranked descending by rankScore
    for (let i = 1; i < res.results.length; i++) {
      expect(res.results[i - 1].rankScore).toBeGreaterThanOrEqual(res.results[i].rankScore);
      expect(res.results[i].rankPosition).toBe(i + 1);
    }

    const byCode = new Map(res.results.map((r) => [r.schemeCode, r]));
    expect(byCode.get("PM-KISAN")?.eligibilityStatus).toBe("LIKELY_ELIGIBLE");
    expect(byCode.get("NSMNY")?.eligibilityStatus).toBe("LIKELY_ELIGIBLE");
    expect(byCode.get("BALIRAJA-MOFAT-VIJ")?.eligibilityStatus).toBe("DOCUMENTS_INCOMPLETE");
    expect(byCode.get("BIRSA-MUNDA")?.eligibilityStatus).toBe("NOT_ELIGIBLE");
    expect(byCode.get("NAMO-DRONE-DIDI")?.eligibilityStatus).toBe("NOT_ELIGIBLE");
  });

  it("evaluates Konkan vs Rest-of-MH nested rules and PoCRA/ST rules accurately", async () => {
    const caller = createPublicCaller();

    // Sunita: ST, Yavatmal, PoCRA + Forest buffer, 0.85 ha
    const sunitaEval = await caller.eligibility.evaluate({ farmerId: 2 });
    const sunitaMap = new Map(sunitaEval.results.map((r) => [r.schemeCode, r]));
    expect(sunitaMap.get("POCRA")?.eligibilityStatus).toBe("DOCUMENTS_INCOMPLETE");
    expect(sunitaMap.get("JAN-VAN-VIKAS")?.eligibilityStatus).toBe("DOCUMENTS_INCOMPLETE");
    expect(sunitaMap.get("BAKSY")?.eligibilityStatus).toBe("NOT_ELIGIBLE");

    // Mangesh: Ratnagiri (Konkan), 7.5 ha -> passes Bhausaheb Fundkar Konkan 0.10-10.00 ha branch
    const mangeshEval = await caller.eligibility.evaluate({ farmerId: 3 });
    const mangeshMap = new Map(mangeshEval.results.map((r) => [r.schemeCode, r]));
    expect(mangeshMap.get("BHAUSAHEB-FUNDKAR")?.eligibilityStatus).toBe("LIKELY_ELIGIBLE");
    expect(mangeshMap.get("NSMNY")?.eligibilityStatus).toBe("NOT_ELIGIBLE");
    expect(mangeshMap.get("PM-KMY")?.eligibilityStatus).toBe("NOT_ELIGIBLE");
  });

  it("updates eligibility & ranking in real time when a Vault document is toggled", async () => {
    const caller = createPublicCaller();

    const before = await caller.eligibility.evaluate({ farmerId: 1 });
    const balirajaBefore = before.results.find((r) => r.schemeCode === "BALIRAJA-MOFAT-VIJ");
    expect(balirajaBefore?.eligibilityStatus).toBe("DOCUMENTS_INCOMPLETE");

    // Mark ELECTRICITY_BILL available in Vault
    await caller.vault.setDocument({
      farmerId: 1,
      documentTypeCode: "ELECTRICITY_BILL",
      availabilityStatus: "AVAILABLE",
      verificationStatus: "verified",
    });

    const after = await caller.eligibility.evaluate({ farmerId: 1 });
    const balirajaAfter = after.results.find((r) => r.schemeCode === "BALIRAJA-MOFAT-VIJ");
    expect(balirajaAfter?.eligibilityStatus).toBe("LIKELY_ELIGIBLE");
    expect(balirajaAfter!.rankScore).toBeGreaterThan(balirajaBefore!.rankScore);
  });

  it("maps portal fields with EN/HI/MR synonyms, masks sensitive previews, and saves approved autofill drafts", async () => {
    const caller = createPublicCaller();

    const bundle = await caller.autofill.getBundle({ farmerId: 1, schemeIdOrSlug: "pm-kisan" });
    expect(bundle.portal?.portalCode).toBe("PMKISAN");
    expect(bundle.mappedFields.length).toBeGreaterThan(8);

    const villageField = bundle.mappedFields.find((f) => f.fieldKey === "village");
    expect(villageField?.universalProfileField).toBe("address.village");
    expect(villageField?.valueToFill).toBe("Malegaon Bk");

    const accountField = bundle.mappedFields.find((f) => f.universalProfileField === "financial.account_number");
    expect(accountField?.isSensitive).toBe(true);
    expect(accountField?.maskedPreview).toContain("****");

    // Custom Marathi label mapping check
    const custom = await caller.autofill.mapCustomFields({
      farmerId: 1,
      schemeIdOrSlug: "pmksy-pdmc-maharashtra",
      fields: [
        { fieldKey: "mr_name", labelText: "शेतकऱ्याचे नाव", isRequired: true },
        { fieldKey: "mr_district", labelText: "जिल्हा", isRequired: true },
        { fieldKey: "otp_field", labelText: "Enter OTP", isRequired: true },
      ],
    });
    expect(custom.mappedFields[0].universalProfileField).toBe("personal.full_name");
    expect(custom.mappedFields[0].valueToFill).toBe("Ramesh Tukaram Patil");
    expect(custom.mappedFields[1].valueToFill).toBe("Pune");
    expect(custom.mappedFields[2].status).toBe("unmapped");

    const draft = await caller.autofill.saveDraft({
      farmerId: 1,
      schemeId: bundle.scheme.id,
      confirmedFieldKeys: ["applicant_name", "mobile_no", "state", "district"],
      status: "ready_for_review",
    });
    expect(draft.confirmedFieldKeys).toHaveLength(4);
    expect(draft.status).toBe("ready_for_review");
  });

  it("persists newly created farmers and schemes in the database and re-evaluates immediately", async () => {
    const caller = createPublicCaller();

    const newFarmer = await caller.farmers.upsert({
      fullName: "Kavita Deshmukh",
      state: "Maharashtra",
      district: "Nagpur",
      gender: "female",
      casteCategory: "st",
      annualIncomeInr: 80000,
      totalAreaHa: 1.2,
      isShgMember: true,
      hasPermanentWaterSource: true,
      crops: [{ cropName: "Cotton", season: "kharif", areaHa: 1.2, isHorticulture: false, isOrganic: false }],
    });
    expect(newFarmer.id).toBe(5);

    const evalRes = await caller.eligibility.evaluate({ farmerId: newFarmer.id });
    expect(evalRes.results).toHaveLength(30);

    const createdScheme = await caller.schemes.upsert({
      schemeCode: "MH-CUSTOM-TEST",
      nameEn: "Maharashtra Custom Drip Bonus",
      jurisdiction: "state",
      summaryEn: "Bonus support for Maharashtra farmers.",
      categories: ["irrigation"],
    });
    expect(createdScheme.schemeCode).toBe("MH-CUSTOM-TEST");

    const afterScheme = await caller.eligibility.evaluate({ farmerId: newFarmer.id });
    expect(afterScheme.results).toHaveLength(31);
  });
});
