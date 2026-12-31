import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { dataStore } from "../dataStore";
import { realtimeHub } from "../realtime";
import { getSupabaseRealtimeStatus, setRemoteDbSyncHook, startSupabaseRealtimeBridge } from "../supabaseRealtime";

async function startServer() {
  await dataStore.ensureInitialized().catch((err) => {
    console.warn("[DataStore] init failed, continuing with fallback where possible:", err);
  });

  setRemoteDbSyncHook(async (table) => {
    await dataStore.pullFromSupabaseRest(table ? [table] : undefined, true);
  });
  startSupabaseRealtimeBridge();

  const app = express();
  const server = createServer(app);

  // Enable CORS for all origins
  app.use(createCorsMiddleware());

  // Enable JSON parsing with larger limit for voice audio payloads.
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerOAuthRoutes(app);

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      storage: dataStore.getStorageInfo(),
      realtime: {
        ...getSupabaseRealtimeStatus(),
        hub: realtimeHub.getStats(),
      },
      timestamp: Date.now(),
    });
  });

  app.get("/api/realtime/status", (_req, res) => {
    res.json({
      supabase: getSupabaseRealtimeStatus(),
      mirror: dataStore.getStorageInfo().supabaseMirror,
      hub: realtimeHub.getStats(),
      timestamp: Date.now(),
    });
  });

  app.get("/api/events", (req, res) => {
    const unsubscribe = realtimeHub.subscribe(res);
    const ping = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        // ignore
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(ping);
      unsubscribe();
    });
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  const port = parseInt(process.env.PORT || "3000");

  server.listen(port, () => {
    console.log(`[api] server listening on port ${port}`);
  });
}

startServer().catch(console.error);
