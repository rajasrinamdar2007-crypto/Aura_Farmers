import { z } from "zod";
import { dataStore } from "./dataStore";
import { mapFormFieldsToFarmerProfile } from "./engines/autofill/fieldMapper";
import { askFarmerAssistant } from "./engines/llm/assistant";
import { extractSchemeFormFromDataUrl } from "./engines/ocr/extractor";
import {
  isBhashiniConfigured,
  synthesizeWithBhashini,
  transcribeWithBhashini,
  translateWithBhashini,
} from "./engines/voice/bhashini";
import { getSessionCookieName, getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { cropAdvisoryRouter } from "./crop-advisory";

const cropInputSchema = z.object({
  cropName: z.string().min(1),
  season: z.string().default("kharif"),
  areaHa: z.number().nonnegative().default(1.0),
  isHorticulture: z.boolean().default(false),
  isOrganic: z.boolean().default(false),
});

export const appRouter = router({
  system: systemRouter,
  weather: cropAdvisoryRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return { success: true } as const;
    }),
    loginAdmin: publicProcedure
      .input(z.object({ passcode: z.string().min(1) }))
      .mutation(({ input }) => {
        const expected = process.env.ADMIN_PASSCODE || "admin123";
        const ok = input.passcode.trim() === expected;
        return {
          ok,
          role: ok ? ("admin" as const) : null,
          message: ok ? "Admin authenticated" : "Invalid admin passcode",
        };
      }),
  }),

  schemes: router({
    list: publicProcedure.query(() => dataStore.listSchemes()),
    getById: publicProcedure
      .input(z.object({ idOrSlug: z.union([z.string(), z.number()]) }))
      .query(({ input }) => dataStore.getSchemeBySlugOrId(input.idOrSlug)),
    categories: publicProcedure.query(() => dataStore.listCategories()),
    documentTypes: publicProcedure.query(() => dataStore.listDocumentTypes()),
    portals: publicProcedure.query(() => dataStore.listPortals()),
    upsert: publicProcedure
      .input(
        z.object({
          id: z.number().optional(),
          schemeCode: z.string().min(2),
          nameEn: z.string().min(2),
          nameHi: z.string().nullable().optional(),
          nameMr: z.string().nullable().optional(),
          jurisdiction: z.enum(["central", "state"]),
          stateName: z.string().nullable().optional(),
          departmentName: z.string().nullable().optional(),
          primaryPortalUrl: z.string().nullable().optional(),
          categories: z.array(z.string()).default(["income"]),
          summaryEn: z.string().min(4),
          howToApply: z.string().nullable().optional(),
          tag: z.string().optional(),
          benefitType: z.string().optional(),
          amountMaxInr: z.number().nullable().optional(),
          subsidyPercentage: z.number().nullable().optional(),
          benefitDescriptionEn: z.string().optional(),
          isActive: z.boolean().optional(),
        }),
      )
      .mutation(({ input }) => dataStore.createOrUpdateScheme(input)),
  }),

  farmers: router({
    list: publicProcedure.query(() => dataStore.listFarmers()),
    get: publicProcedure
      .input(z.object({ farmerId: z.number().optional() }))
      .query(({ input }) => dataStore.getFarmer(input.farmerId)),
    loginByCodeOrMobile: publicProcedure
      .input(z.object({ identifier: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const q = input.identifier.trim().toLowerCase();
        const digits = q.replace(/\D/g, "");
        const farmers = await dataStore.listFarmers();
        const found = farmers.find((f) => {
          const mobDigits = (f.mobileNumber || "").replace(/\D/g, "");
          return (
            f.farmerCode.toLowerCase() === q ||
            f.fullName.toLowerCase() === q ||
            (digits.length >= 6 && mobDigits.endsWith(digits.slice(-10)))
          );
        });
        if (!found) {
          return { ok: false as const, farmer: null, message: "No matching farmer account found" };
        }
        return { ok: true as const, farmer: found, message: "Signed in" };
      }),
    upsert: publicProcedure
      .input(
        z.object({
          id: z.number().optional(),
          farmerCode: z.string().optional(),
          fullName: z.string().min(1),
          mobileNumber: z.string().default(""),
          dateOfBirth: z.string().optional(),
          gender: z.string().default("male"),
          farmerCategory: z.string().default("small"),
          casteCategory: z.string().default("general"),
          annualIncomeInr: z.number().nonnegative().default(120000),
          bplFlag: z.boolean().optional(),
          hasAadhaar: z.boolean().optional(),
          aadhaarNumber: z.string().optional(),
          farmerIdCode: z.string().optional(),
          isPmKisanBeneficiary: z.boolean().optional(),
          pmKisanEkycDone: z.boolean().optional(),
          isIncomeTaxPayer: z.boolean().optional(),
          isGovtEmployee: z.boolean().optional(),
          isInstitutionalLandholder: z.boolean().optional(),
          isShgMember: z.boolean().optional(),
          hasMsedclAgriConnection: z.boolean().optional(),
          msedclPumpHp: z.number().nullable().optional(),
          preferredLanguage: z.enum(["English", "हिंदी", "मराठी"]).optional(),
          state: z.string().min(1),
          district: z.string().min(1),
          taluka: z.string().optional(),
          village: z.string().optional(),
          pinCode: z.string().optional(),
          isPocraVillage: z.boolean().optional(),
          isForestBufferVillage: z.boolean().optional(),
          hasLandRecord: z.boolean().optional(),
          ownershipStatus: z.string().optional(),
          surveyNumber: z.string().optional(),
          gatNumber: z.string().optional(),
          totalAreaHa: z.number().nonnegative().optional(),
          cultivableAreaHa: z.number().nonnegative().optional(),
          landSizeBand: z.string().optional(),
          soilType: z.string().optional(),
          irrigationSource: z.string().optional(),
          hasPermanentWaterSource: z.boolean().optional(),
          hasElectricPump: z.boolean().optional(),
          isKonkanDivision: z.boolean().optional(),
          crops: z.array(cropInputSchema).optional(),
          bankName: z.string().optional(),
          bankAccountNumber: z.string().optional(),
          ifscCode: z.string().optional(),
          isAadhaarSeeded: z.boolean().optional(),
          isNpciDbtMapped: z.boolean().optional(),
        }),
      )
      .mutation(({ input }) => dataStore.upsertFarmer(input)),
  }),

  eligibility: router({
    evaluate: publicProcedure
      .input(z.object({ farmerId: z.number().optional() }))
      .query(({ input }) => dataStore.evaluateFarmer(input.farmerId)),
    recalculate: publicProcedure
      .input(z.object({ farmerId: z.number().optional() }))
      .mutation(({ input }) => dataStore.evaluateFarmer(input.farmerId)),
  }),

  vault: router({
    setDocument: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          documentTypeCode: z.string().min(1),
          availabilityStatus: z.enum(["AVAILABLE", "MISSING", "EXPIRED", "NEEDS_VERIFICATION"]),
          verificationStatus: z.enum(["verified", "pending", "rejected"]).optional(),
          fileName: z.string().nullable().optional(),
          fileUri: z.string().nullable().optional(),
          mimeType: z.string().nullable().optional(),
          fileSize: z.number().nullable().optional(),
        }),
      )
      .mutation(({ input }) => dataStore.setFarmerDocument(input)),
  }),

  autofill: router({
    getBundle: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          schemeIdOrSlug: z.union([z.string(), z.number()]),
        }),
      )
      .query(({ input }) => dataStore.getAutofillBundle(input.farmerId, input.schemeIdOrSlug)),
    mapCustomFields: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          schemeIdOrSlug: z.union([z.string(), z.number()]),
          fields: z.array(
            z.object({
              fieldKey: z.string(),
              labelText: z.string(),
              ariaLabel: z.string().optional(),
              placeholder: z.string().optional(),
              nameAttr: z.string().optional(),
              isRequired: z.boolean().optional(),
            }),
          ),
        }),
      )
      .mutation(async ({ input }) => {
        const bundle = await dataStore.getAutofillBundle(
          input.farmerId,
          input.schemeIdOrSlug,
          input.fields,
        );
        return {
          portal: bundle.portal,
          mappedFields: mapFormFieldsToFarmerProfile(
            input.fields,
            bundle.portal,
            bundle.canonicalFields,
          ),
        };
      }),
    saveDraft: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          schemeId: z.number(),
          confirmedFieldKeys: z.array(z.string()),
          status: z.enum(["draft", "ready_for_review", "autofilled", "submitted"]).optional(),
          referenceNumber: z.string().nullable().optional(),
        }),
      )
      .mutation(({ input }) => dataStore.saveApplicationDraft(input)),
    listApplications: publicProcedure
      .input(z.object({ farmerId: z.number() }))
      .query(({ input }) => dataStore.listApplications(input.farmerId)),
  }),

  voice: router({
    status: publicProcedure.query(() => ({
      bhashiniConfigured: isBhashiniConfigured(),
      supportedLanguages: ["English", "हिंदी", "मराठी"],
    })),
    transcribe: publicProcedure
      .input(
        z.object({
          audioBase64: z.string().min(1),
          language: z.string().default("English"),
          audioFormat: z.enum(["wav", "mp3", "webm", "m4a"]).optional(),
        }),
      )
      .mutation(({ input }) => transcribeWithBhashini(input)),
    tts: publicProcedure
      .input(
        z.object({
          text: z.string().min(1),
          language: z.string().default("English"),
        }),
      )
      .mutation(({ input }) => synthesizeWithBhashini(input)),
    translate: publicProcedure
      .input(
        z.object({
          text: z.string().min(1),
          sourceLanguage: z.string().default("English"),
          targetLanguage: z.string().default("English"),
        }),
      )
      .mutation(({ input }) => translateWithBhashini(input)),
  }),

  assistant: router({
    ask: publicProcedure
      .input(
        z.object({
          farmerId: z.number().optional(),
          query: z.string().min(1),
          language: z.enum(["English", "हिंदी", "मराठी"]).default("English"),
        }),
      )
      .mutation(async ({ input }) => {
        const evalResult = await dataStore.evaluateFarmer(input.farmerId);
        return askFarmerAssistant({
          query: input.query,
          language: input.language,
          farmer: evalResult.farmer,
          rankedSchemes: evalResult.results,
        });
      }),
  }),

  database: router({
    overview: publicProcedure.query(async () => {
      const [allSchemes, allFarmers, allDocTypes, allCategories, allPortals] = await Promise.all([
        dataStore.listSchemes(),
        dataStore.listFarmers(),
        dataStore.listDocumentTypes(),
        dataStore.listCategories(),
        dataStore.listPortals(),
      ]);
      return {
        storage: dataStore.getStorageInfo(),
        counts: {
          schemes: allSchemes.length,
          centralSchemes: allSchemes.filter((s) => s.jurisdiction === "central").length,
          stateSchemes: allSchemes.filter((s) => s.jurisdiction === "state").length,
          farmers: allFarmers.length,
          documentTypes: allDocTypes.length,
          categories: allCategories.length,
          portals: allPortals.length,
        },
        schemes: allSchemes,
        farmers: allFarmers,
        documentTypes: allDocTypes,
        categories: allCategories,
        portals: allPortals,
      };
    }),
  }),
  ocr: router({
    extractForm: publicProcedure
      .input(
        z.object({
          dataUrl: z.string().min(1),
          mimeType: z.string().default("image/jpeg"),
          fileName: z.string().default("document.jpg"),
        }),
      )
      .mutation(async ({ input }) => {
        return extractSchemeFormFromDataUrl(input);
      }),
  }),
});

export type AppRouter = typeof appRouter;
