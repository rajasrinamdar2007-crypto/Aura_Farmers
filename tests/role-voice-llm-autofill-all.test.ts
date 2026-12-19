import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

import { dataStore } from "../server/dataStore";
import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";

function createPublicCaller() {
  const ctx: TrpcContext = {
    user: null,
    req: { protocol: "http", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
  return appRouter.createCaller(ctx);
}

describe("30-Scheme Autofill Mapping, Admin/Farmer Roles, Bhashini Voice & Multilingual LLM", () => {
  const tmpFile = path.join(os.tmpdir(), `farmassist-suite-${Date.now()}.json`);

  beforeAll(async () => {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    dataStore.setDbFilePathForTests(tmpFile);
    await dataStore.ensureInitialized();
  });

  it("maps all 30 scheme forms cleanly without field collisions", async () => {
    const caller = createPublicCaller();
    const schemes = await caller.schemes.list();
    expect(schemes).toHaveLength(30);

    for (const scheme of schemes) {
      const bundle = await caller.autofill.getBundle({
        farmerId: 1,
        schemeIdOrSlug: scheme.slug,
      });

      expect(bundle.mappedFields.length).toBeGreaterThanOrEqual(11);

      const filled = bundle.mappedFields.filter((f) => f.approved && Boolean(f.valueToFill));
      expect(filled.length).toBeGreaterThanOrEqual(10);

      const pinCode = bundle.mappedFields.find((f) => f.fieldKey === "pin_code");
      expect(pinCode?.universalProfileField).toBe("address.pin_code");

      const landArea = bundle.mappedFields.find((f) => f.fieldKey === "land_area");
      expect(landArea?.universalProfileField).toBe("land.total_area_ha");

      // Verify village doesn't collide with age
      const village = bundle.mappedFields.find((f) => f.fieldKey === "village");
      expect(village?.universalProfileField).toBe("address.village");
      expect(village?.valueToFill).toBe("Malegaon Bk");

      // Verify crop season doesn't collide with crop name
      const season = bundle.mappedFields.find((f) => f.fieldKey === "crop_season");
      if (season) {
        expect(season.universalProfileField).toBe("agriculture.primary_season");
        expect(season.valueToFill.toLowerCase()).toBe("kharif");
      }

      // Verify account number stays sensitive-masked in preview
      const acc = bundle.mappedFields.find((f) => f.fieldKey === "account_no");
      expect(acc?.isSensitive).toBe(true);
      expect(acc?.maskedPreview).toContain("****");

      // Save autofill draft cleanly for every scheme
      const savedDraft = await caller.autofill.saveDraft({
        farmerId: 1,
        schemeId: scheme.id,
        confirmedFieldKeys: filled.map((f) => f.fieldKey),
        status: "autofilled",
      });
      expect(savedDraft.status).toBe("autofilled");
      expect(savedDraft.confirmedFieldKeys.length).toBe(filled.length);
    }

    const savedApps = await caller.autofill.listApplications({ farmerId: 1 });
    expect(savedApps).toHaveLength(30);
  });

  it("authenticates admin passcode and supports live farmer registration + sign-in", async () => {
    const caller = createPublicCaller();

    const badAdmin = await caller.auth.loginAdmin({ passcode: "wrong-pass" });
    expect(badAdmin.ok).toBe(false);
    expect(badAdmin.role).toBeNull();

    const goodAdmin = await caller.auth.loginAdmin({ passcode: "admin123" });
    expect(goodAdmin.ok).toBe(true);
    expect(goodAdmin.role).toBe("admin");

    const reg = await caller.farmers.upsert({
      fullName: "Snehalata Kulkarni",
      mobileNumber: "9890123456",
      state: "Maharashtra",
      district: "Satara",
      taluka: "Karad",
      gender: "female",
      casteCategory: "general",
      totalAreaHa: 1.8,
      crops: [{ cropName: "Sugarcane", season: "kharif", areaHa: 1.8, isHorticulture: false, isOrganic: false }],
    });

    const signIn = await caller.farmers.loginByCodeOrMobile({ identifier: "9890123456" });
    expect(signIn.ok).toBe(true);
    expect(signIn.farmer?.id).toBe(reg.id);

    // Appears live in Admin database overview
    const overview = await caller.database.overview();
    expect(overview.farmers.some((f) => f.fullName === "Snehalata Kulkarni")).toBe(true);
  });

  it("handles Bhashini voice endpoints and multilingual LLM answers across EN / HI / MR", async () => {
    const caller = createPublicCaller();

    const voiceStatus = await caller.voice.status();
    expect(voiceStatus.supportedLanguages).toEqual(["English", "हिंदी", "मराठी"]);

    const ttsRes = await caller.voice.tts({ text: "Namaste farmer", language: "English" });
    expect(["bhashini", "device_tts"]).toContain(ttsRes.provider);

    const enAns = await caller.assistant.ask({
      farmerId: 1,
      query: "Am I eligible for PM-KISAN and drip irrigation?",
      language: "English",
    });
    expect(enAns.answer.length).toBeGreaterThan(20);
    expect(enAns.citedSchemes.length).toBeGreaterThan(0);

    const hiAns = await caller.assistant.ask({
      farmerId: 1,
      query: "मुझे कौन सी योजना मिल सकती है?",
      language: "हिंदी",
    });
    expect(hiAns.answer.length).toBeGreaterThan(20);
    expect(/[\u0900-\u097F]/.test(hiAns.answer)).toBe(true);

    const mrAns = await caller.assistant.ask({
      farmerId: 1,
      query: "मला कोणत्या योजना मिळू शकतात?",
      language: "मराठी",
    });
    expect(mrAns.answer.length).toBeGreaterThan(20);
    expect(/[\u0900-\u097F]/.test(mrAns.answer)).toBe(true);
  }, 60_000);
});
