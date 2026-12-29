import { z } from "zod";
import { dataStore } from "./dataStore";
import { mapFormFieldsToFarmerProfile } from "./engines/autofill/fieldMapper";
import { askFarmerAssistant } from "./engines/llm/assistant";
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
      .input(z.object({ farmerId: z.number() }))
      .query(({ input }) => dataStore.getFarmer(input.farmerId)),
    loginByCodeOrMobile: publicProcedure
      .input(z.object({ identifier: z.string().min(1) }))
      .mutation(({ input }) => dataStore.loginByCodeOrMobile(input.identifier)),
    loginAdmin: publicProcedure
      .input(z.object({ passcode: z.string().min(1) }))
      .mutation(({ input }) => {
        const expected = process.env.ADMIN_PASSCODE || "admin123";
        if (input.passcode !== expected) throw new Error("Invalid admin passcode");
        return { ok: true as const, role: "admin" as const };
      }),
    upsert: publicProcedure
      .input(
        z.object({
          id: z.number().optional(),
          fullName: z.string().min(1),
          mobileNumber: z.string().optional(),
          state: z.string().default("Maharashtra"),
          district: z.string().min(1),
          taluka: z.string().optional(),
          village: z.string().optional(),
          pinCode: z.string().optional(),
          preferredLanguage: z.string().default("mr"),
          farmerCategory: z.string().default("small"),
          casteCategory: z.string().default("open"),
          annualIncomeInr: z.number().default(0),
          totalAreaHa: z.number().default(0),
          isKonkanDivision: z.boolean().default(false),
          isPocraVillage: z.boolean().default(false),
          isForestBufferVillage: z.boolean().default(false),
          crops: z.array(cropInputSchema).default([]),
        }),
      )
      .mutation(({ input }) => dataStore.upsertFarmer(input)),
  }),

  schemes: router({
    list: publicProcedure
      .input(z.object({ q: z.string().optional(), category: z.string().optional() }).optional())
      .query(({ input }) => dataStore.listSchemes(input?.q, input?.category)),
    getBySlug: publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(({ input }) => dataStore.getSchemeBySlug(input.slug)),
    documentTypes: publicProcedure.query(() => dataStore.listDocumentTypes()),
  }),

  eligibility: router({
    evaluate: publicProcedure
      .input(z.object({ farmerId: z.number() }))
      .mutation(async ({ input }) => dataStore.evaluateFarmer(input.farmerId)),
    evaluateAll: publicProcedure.mutation(async () => dataStore.evaluateAllFarmers()),
    getMatches: publicProcedure
      .input(z.object({ farmerId: z.number() }))
      .query(async ({ input }) => dataStore.evaluateFarmer(input.farmerId)),
  }),

  vault: router({
    listDocuments: publicProcedure
      .input(z.object({ farmerId: z.number() }))
      .query(({ input }) => dataStore.listDocuments(input.farmerId)),
    setDocument: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          documentTypeCode: z.string(),
          availabilityStatus: z.enum(["AVAILABLE", "MISSING", "EXPIRED", "NEEDS_VERIFICATION"]),
          verificationStatus: z.enum(["verified", "pending", "rejected"]).optional(),
          fileName: z.string().nullable().optional(),
          fileUri: z.string().nullable().optional(),
          mimeType: z.string().nullable().optional(),
          sizeBytes: z.number().nullable().optional(),
          metadata: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .mutation(({ input }) => dataStore.setFarmerDocument(input)),
  }),

  autofill: router({
    getBundle: publicProcedure
      .input(z.object({ farmerId: z.number(), schemeId: z.number().optional(), schemeIdOrSlug: z.union([z.number(), z.string()]).optional() }))
      .query(({ input }) => dataStore.getAutofillBundle(input.farmerId, String(input.schemeId ?? input.schemeIdOrSlug ?? ""))),
    mapCustomFields: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          schemeId: z.union([z.number(), z.string()]),
          fields: z.array(
            z.object({
              fieldKey: z.string(),
              label: z.string(),
              name: z.string().nullable().optional(),
              id: z.string().nullable().optional(),
              type: z.string().nullable().optional(),
              required: z.boolean().optional(),
            }),
          ),
        }),
      )
      .query(async ({ input }) => {
        const bundle = await dataStore.getAutofillBundle(input.farmerId, String(input.schemeId));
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
    analyze: publicProcedure
      .input(
        z.object({
          audioBase64: z.string().min(1),
          language: z.enum(["en", "hi", "mr"]).optional(),
        }),
      )
      .mutation(async ({ input }) => {
        const result = await analyzeVoiceQuery({
          audioBase64: input.audioBase64,
          mimeType: "audio/webm",
          fileName: "voice.webm",
          language: input.language,
        });
        return { ...result, provider: "sarvam+gemini" as const };
      }),
  }),

  assistant: router({
    ask: publicProcedure
      .input(
        z.object({
          farmerId: z.number(),
          question: z.string().min(1),
          language: z.string().default("English"),
        }),
      )
      .mutation(async ({ input }) => {
        const [farmer, ranked] = await Promise.all([
          dataStore.getFarmer(input.farmerId),
          dataStore.getMatches(input.farmerId),
        ]);
        const answer = await askFarmerAssistant({
          query: input.question,
          language: input.language,
          farmer,
          rankedSchemes: ranked,
        });
        return { answer, provider: "gemini" as const };
      }),
  }),

  database: router({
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
          documentTypes: documentTypes.length,
          farmerDocuments: farmers.reduce((sum, f) => sum + (f.documents?.length ?? 0), 0),
        },
        storage: dataStore.getStorageInfo(),
        realtime: {
          supabase: getSupabaseRealtimeStatus(),
          hub: realtimeHub.getStats(),
        },
      };
    }),
  }),

  health: router({
    ping: publicProcedure.query(() => ({ ok: true, ts: Date.now() })),
  }),
});

export type AppRouter = typeof appRouter;
