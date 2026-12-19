import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { clearLegacySessionCookie } from "./cookies";
import { dataStore } from "../dataStore";
import { realtimeHub } from "../realtime";
import { startSupabaseRealtimeBridge } from "../supabaseRealtime";

async function startServer() {
  await dataStore.ensureInitialized();
  startSupabaseRealtimeBridge();

  const app = express();
  const server = createServer(app);

  app.use(createCorsMiddleware());
  app.use(clearLegacySessionCookie());

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerStorageProxy(app);
  registerOAuthRoutes(app);

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      storage: dataStore.getStorageInfo(),
      timestamp: Date.now(),
    });
  });

  app.get("/api/events", (req, res) => {
    const unsubscribe = realtimeHub.subscribe(res);
    req.on("close", unsubscribe);
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  const port = parseInt(process.env.PORT || "3000");
  server.listen(port, () => {
    console.log(`[api] server listening on http://localhost:${port} (storage=${dataStore.getStorageInfo().mode})`);
  });
}

startServer().catch((err) => {
  console.error("[api] server failed to start", err);
});
