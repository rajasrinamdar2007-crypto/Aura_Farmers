import { TRPCError } from "@trpc/server";

import {
  getSessionCookieName,
  getSessionCookieOptions,
} from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { analyzeVoiceQuery } from "./_core/voiceAnalysis";
import { voiceAnalyzeInputSchema } from "../shared/voice";
import { kbRouter } from "./kb";

export const appRouter = router({
  // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  kb: kbRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return {
        success: true,
      } as const;
    }),
  }),

  voice: router({
    analyze: publicProcedure
      .input(voiceAnalyzeInputSchema)
      .mutation(async ({ input }) => {
        try {
          return await analyzeVoiceQuery(input);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Voice analysis failed";
          const badRequest = /empty|too large|invalid|unexpected response|could not read/i.test(message);
          throw new TRPCError({
            code: badRequest ? "BAD_REQUEST" : "SERVICE_UNAVAILABLE",
            message,
          });
        }
      }),
  }),

  // TODO: add feature routers here, e.g.
  // todo: router({
  //   list: protectedProcedure.query(({ ctx }) =>
  //     db.getUserTodos(ctx.user.id)
  //   ),
  // }),
});

export type AppRouter = typeof appRouter;
