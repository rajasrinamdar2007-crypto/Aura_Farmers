import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { AppRouter } from "../../backend/server/routers";
import { getApiBaseUrl } from "@/constants/oauth";
import * as Auth from "@/lib/_core/auth";

/**
 * tRPC React client for type-safe API calls.
 *
 * IMPORTANT (tRPC v11): The `transformer` must be inside `httpBatchLink`,
 * NOT at the root createClient level. This ensures client and server
 * use the same serialization format (superjson).
 */
export const trpc = createTRPCReact<AppRouter>();

/**
 * Creates the tRPC client with proper configuration.
 * Call this once in your app's root layout.
 */
export function createTRPCClient() {
  return trpc.createClient({
    links: [
      httpBatchLink({
        url: `${getApiBaseUrl()}/api/trpc`,
        // tRPC v11: transformer MUST be inside httpBatchLink, not at root
        transformer: superjson,
        async headers() {
          const token = await Auth.getSessionToken();
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
        // Custom fetch to include credentials for cookie-based auth and to
        // turn a non-JSON reply into an actionable error instead of the
        // cryptic "Json parse error" React Native shows for Metro's HTML page.
        async fetch(url, options) {
          const requestUrl = String(url);
          if (!/^https?:\/\//i.test(requestUrl)) {
            throw new Error(
              "API URL is not configured for this device. Set EXPO_PUBLIC_API_BASE_URL=http://<computer-LAN-IP>:3000 in .env and restart Expo.",
            );
          }
          const response = await fetch(requestUrl, {
            ...options,
            credentials: "include",
          });
          const contentType = response.headers.get("content-type") ?? "";
          if (!contentType.toLowerCase().includes("json")) {
            const snippet = (await response.text().catch(() => "")).trim().slice(0, 180);
            throw new Error(
              `API returned a non-JSON response (${response.status}) from ${requestUrl}.` +
                (snippet ? ` Response: ${snippet}` : "") +
                " Check that the backend is running on port 3000 and that EXPO_PUBLIC_API_BASE_URL points to your computer's LAN IP (not localhost).",
            );
          }
          return response;
        },
      }),
    ],
  });
}
