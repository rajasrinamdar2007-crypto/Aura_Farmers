import { z } from "zod";
import { dataStore } from "./dataStore";
import { mapFormFieldsToFarmerProfile } from "./engines/autofill/fieldMapper";
import { crawlAllSchemes, crawlAndVerifyScheme } from "./engines/crawler/schemeCrawler";
import { askFarmerAssistant } from "./engines/llm/assistant";
import { extractSchemeFormFromDataUrl } from "./engines/ocr/extractor";
import { getSessionCookieName, getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { cropAdvisoryRouter } from "./crop-advisory";
import { kbRouter } from "./kb";
import { analyzeVoiceQuery } from "./_core/voiceAnalysis";
import { realtimeHub } from "./realtime";
import { getSupabaseRealtimeStatus } from "./supabaseRealtime";

const cropInputSchema = z.object({
  cropName: z.string().min(1),
  season: z.string().default("kharif"),
  areaHa: z.number().nonnegative().default(1.0),
  isHorticulture: z.boolean().default(false),
  isOrganic: z.boolean().default(false),
});

function normalizePreferredLanguage(val?: string): "English" | "हिंदी" | "मराठी" {
  const low = (val || "").trim().toLowerCase();
  if (low === "hi" || val === "हिंदी" || low === "hindi") return "हिंदी";
  if (low === "mr" || val === "मराठी" || low === "marathi") return "मराठी";
  return "English";
}

export const appRouter = router({
  system: systemRouter,
  weather: cropAdvisoryRouter,
  kb: kbRouter,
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
  }),

  farmers: router({
    list: publicProcedure.query(() => dataStore.listFarmers()),
    get: publicProcedure
      .input(z.object({ farmerId: z.number().optional() }))
      .query(({ input }) => dataStore.getFarmer(input.farmerId)),
    loginByCodeOrMobile: publicProcedure
      .input(z.object({ identifier: z.string().min(1) }))
      .mutation(({ input }) => dataStore.loginByCodeOrMobile(input.identifier)),
    loginAdmin: publicProcedure
      .input(z.object({ passcode: z.string().min(1) }))
      .mutation(({ input }) => {
        const expected = process.env.ADMIN_PASSCODE || "admin123";
        if (input.passcode.trim() !== expected) {
          throw new Error("Invalid admin passcode");
        }
        return { ok: true as const, role: "admin" as const };
      }),
    upsert: publicProcedure
      .input(
        z.object({
          id: z.number().optional(),
          farmerCode: z.string().optional(),
          fullName: z.string().min(1),
          mobileNumber: z.string().optional(),
          dateOfBirth: z.string().optional(),
          gender: z.string().default("male"),
          state: z.string().default("Maharashtra"),
          district: z.string().min(1),
          taluka: z.string().optional(),
          village: z.string().optional(),
          pinCode: z.string().optional(),
          preferredLanguage: z.string().optional(),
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
          isKonkanDivision: z.boolean().optional(),
          isPocraVillage: z.boolean().optional(),
          isForestBufferVillage: z.boolean().optional(),
          hasLandRecord: z.boolean().optional(),
          ownershipStatus: z.string().optional(),
          surveyNumber: z.string().optional(),
          gatNumber: z.string().optional(),
          totalAreaHa: z.number().nonnegative().default(1.5),
          cultivableAreaHa: z.number().nonnegative().optional(),
          landSizeBand: z.string().optional(),
          soilType: z.string().optional(),
          irrigationSource: z.string().optional(),
          hasPermanentWaterSource: z.boolean().optional(),
          hasElectricPump: z.boolean().optional(),
          bankName: z.string().optional(),
          bankAccountNumber: z.string().optional(),
          ifscCode: z.string().optional(),
          isAadhaarSeeded: z.boolean().optional(),
          isNpciDbtMapped: z.boolean().optional(),
          crops: z.array(cropInputSchema).default([]),
        }),
      )
      .mutation(({ input }) =>
        dataStore.upsertFarmer({
          ...input,
          preferredLanguage: normalizePreferredLanguage(input.preferredLanguage),
        }),
      ),
  }),

  schemes: router({
    list: publicProcedure
      .input(z.object({ q: z.string().optional(), category: z.string().optional() }).optional())
      .query(({ input }) => dataStore.listSchemes(input?.q, input?.category)),
    getBySlug: publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(({ input }) => dataStore.getSchemeBySlugOrId(input.slug)),
    getById: publicProcedure
      .input(z.object({ idOrSlug: z.union([z.string(), z.number()]) }))
      .query(({ input }) => dataStore.getSchemeBySlugOrId(input.idOrSlug)),
    documentTypes: publicProcedure.query(() => dataStore.listDocumentTypes()),
    categories: publicProcedure.query(() => dataStore.listCategories()),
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
          eligibilitySummary: z.string().nullable().optional(),
          tag: z.string().optional(),
          benefitType: z.string().optional(),
          amountMaxInr: z.number().nullable().optional(),
          subsidyPercentage: z.number().nullable().optional(),
          benefitDescriptionEn: z.string().optional(),
          isActive: z.boolean().optional(),
        }),
      )
      .mutation(({ input }) => dataStore.createOrUpdateScheme(input)),
    crawlAll: publicProcedure
      .input(
        z
          .object({
            schemeCode: z.string().optional(),
            useLlmEnrichment: z.boolean().optional(),
            updateDatabase: z.boolean().optional(),
          })
          .optional(),
      )
      .mutation(({ input }) =>
        crawlAllSchemes({
          schemeCode: input?.schemeCode,
          useLlmEnrichment: input?.useLlmEnrichment ?? true,
          updateDatabase: input?.updateDatabase ?? true,
        }),
      ),
    crawlOne: publicProcedure
      .input(
        z.object({
          schemeIdOrSlug: z.union([z.string(), z.number()]),
          useLlmEnrichment: z.boolean().optional(),
          updateDatabase: z.boolean().optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const scheme = await dataStore.getSchemeBySlugOrId(input.schemeIdOrSlug);
        if (!scheme) throw new Error(`Scheme not found: ${input.schemeIdOrSlug}`);
        return crawlAndVerifyScheme(scheme, {
          useLlmEnrichment: input.useLlmEnrichment ?? true,
          updateDatabase: input.updateDatabase ?? true,
        });
      }),
  }),

  eligibility: router({
    evaluate: publicProcedure
      .input(z.object({ farmerId: z.number().optional() }))
      .mutation(({ input }) => dataStore.evaluateFarmer(input.farmerId)),
    evaluateAll: publicProcedure.mutation(() => dataStore.evaluateAllFarmers()),
    getMatches: publicProcedure
      .input(z.object({ farmerId: z.number().optional() }))
      .query(({ input }) => dataStore.evaluateFarmer(input.farmerId)),
  }),

  vault: router({
    listDocuments: publicProcedure
      .input(z.object({ farmerId: z.number() }))
      .query(({ input }) => dataStore.listDocuments(input.farmerId)),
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
          sizeBytes: z.number().nullable().optional(),
          metadata: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .mutation(({ input }) =>
        dataStore.setFarmerDocument({
          farmerId: input.farmerId,
          documentTypeCode: input.documentTypeCode,
          availabilityStatus: input.availabilityStatus,
          verificationStatus: input.verificationStatus,
          fileName: input.fileName,
          fileUri: input.fileUri,
          mimeType: input.mimeType,
          fileSize: input.fileSize ?? input.sizeBytes ?? null,
        }),
      ),
  }),

  autofill: router({
    getBundle: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          schemeId: z.union([z.number(), z.string()]).optional(),
          schemeIdOrSlug: z.union([z.number(), z.string()]).optional(),
        }),
      )
      .query(({ input }) =>
        dataStore.getAutofillBundle(
          input.farmerId,
          input.schemeIdOrSlug ?? input.schemeId ?? "pm-kisan",
        ),
      ),
    mapCustomFields: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          schemeId: z.union([z.number(), z.string()]),
          fields: z.array(
            z.object({
              fieldKey: z.string(),
              labelText: z.string().optional(),
              label: z.string().optional(),
              ariaLabel: z.string().optional(),
              placeholder: z.string().optional(),
              nameAttr: z.string().optional(),
              name: z.string().nullable().optional(),
              isRequired: z.boolean().optional(),
              required: z.boolean().optional(),
            }),
          ),
        }),
      )
      .mutation(async ({ input }) => {
        const normalizedFields = input.fields.map((f) => ({
          fieldKey: f.fieldKey,
          labelText: f.labelText || f.label || f.fieldKey,
          ariaLabel: f.ariaLabel,
          placeholder: f.placeholder,
          nameAttr: f.nameAttr ?? f.name ?? undefined,
          isRequired: f.isRequired ?? f.required,
        }));
        const bundle = await dataStore.getAutofillBundle(
          input.farmerId,
          input.schemeId,
          normalizedFields,
        );
        return {
          portal: bundle.portal,
          mappedFields: mapFormFieldsToFarmerProfile(
            normalizedFields,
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
    analyze: publicProcedure
      .input(
        z.object({
          audioBase64: z.string().min(1),
          mimeType: z.string().min(1).default("audio/webm"),
          fileName: z.string().optional(),
          language: z.enum(["en", "hi", "mr"]).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const result = await analyzeVoiceQuery({
          audioBase64: input.audioBase64,
          mimeType: input.mimeType,
          fileName: input.fileName || "voice.webm",
        });
        return { ...result, provider: "sarvam+gemini" as const };
      }),
  }),

  assistant: router({
    ask: publicProcedure
      .input(
        z.object({
          farmerId: z.number().optional(),
          question: z.string().min(1).optional(),
          query: z.string().min(1).optional(),
          language: z.string().default("English"),
        }),
      )
      .mutation(async ({ input }) => {
        const evalRes = await dataStore.evaluateFarmer(input.farmerId);
        return askFarmerAssistant({
          query: (input.query || input.question || "").trim(),
          language: normalizePreferredLanguage(input.language),
          farmer: evalRes.farmer,
          rankedSchemes: evalRes.results,
        });
      }),
  }),

  database: router({
    syncFromSupabase: publicProcedure.mutation(async () => {
      await dataStore.pullFromSupabaseRest();
      return { ok: true as const, storage: dataStore.getStorageInfo() };
    }),
    overview: publicProcedure.query(async () => {
      const [farmers, schemes, documentTypes] = await Promise.all([
        dataStore.listFarmers(),
        dataStore.listSchemes(),
        dataStore.listDocumentTypes(),
      ]);
      return {
        ok: true as const,
        counts: {
          farmers: farmers.length,
          schemes: schemes.length,
          centralSchemes: schemes.filter((s) => s.jurisdiction === "central").length,
          stateSchemes: schemes.filter((s) => s.jurisdiction === "state").length,
          documentTypes: documentTypes.length,
          farmerDocuments: farmers.reduce((sum, f) => sum + (f.documents?.length ?? 0), 0),
        },
        farmers,
        schemes,
        documentTypes,
        storage: dataStore.getStorageInfo(),
        realtime: {
          supabase: getSupabaseRealtimeStatus(),
          hub: realtimeHub.getStats(),
        },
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
      .mutation(async ({ input }) => extractSchemeFormFromDataUrl(input)),
  }),

  health: router({
    ping: publicProcedure.query(() => ({ ok: true, ts: Date.now() })),
  }),
});

export type AppRouter = typeof appRouter;
