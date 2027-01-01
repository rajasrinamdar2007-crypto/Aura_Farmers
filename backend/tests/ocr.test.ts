import { afterEach, describe, expect, it, vi } from "vitest";
import express from "express";
import { createServer, type Server } from "node:http";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { createCorsMiddleware } from "../server/_core/cors";
import { extractSchemeFormFromDataUrl } from "../server/engines/ocr/extractor";
import { appRouter } from "../server/routers";

const nativeFetch = globalThis.fetch;

const PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const SAMPLE_FORM = {
  schemeName: "PM-KISAN Scheme",
  schemeDescription: "Income support application",
  fields: [
    { label: "Farmer Name", value: "Ramesh Patil" },
    { label: "Village", value: "Pimpalgaon" },
  ],
  requiredDocuments: ["Aadhaar Card", "Land Records"],
};

function mockGeminiResponses(
  ...responses: Array<{ status?: number; json?: unknown; text?: string }>
) {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    const next = responses.shift() ?? { status: 200, json: { candidates: [] } };
    return new Response(next.text ?? JSON.stringify(next.json ?? {}), {
      status: next.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

let server: Server | null = null;

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server?.close((error) => (error ? reject(error) : resolve()));
  });
  server = null;
});

describe("OCR form extraction", () => {
  it("uses the configured Gemini model and responseFormat.text.schema", async () => {
    vi.stubEnv("GEMINI_API_KEY_LLM", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    const fetchMock = mockGeminiResponses({
      json: { candidates: [{ content: { parts: [{ text: JSON.stringify(SAMPLE_FORM) }] } }] },
    });

    const result = await extractSchemeFormFromDataUrl({
      dataUrl: PNG_DATA_URL,
      mimeType: "image/png",
      fileName: "form.png",
    });

    expect(result).toEqual(SAMPLE_FORM);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/models/gemini-3.5-flash-lite:generateContent");
    const body = JSON.parse(String(init.body));
    expect(body.generationConfig.responseFormat.text.mimeType).toBe("APPLICATION_JSON");
    expect(body.generationConfig.responseSchema).toBeUndefined();
    expect(body.contents[0].parts[1].inline_data.data).toBe(PNG_DATA_URL.split(",")[1]);
    expect((init.signal as AbortSignal).reason?.name).toBeUndefined();
  });

  it("falls back to the next configured model on 404", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    vi.stubEnv("GEMINI_MODEL", "gemini-3.5-flash-lite");
    const fetchMock = mockGeminiResponses(
      { status: 404, text: '{"error":{"message":"model unavailable"}}' },
      { json: { candidates: [{ content: { parts: [{ text: JSON.stringify(SAMPLE_FORM) }] } }] } },
    );

    const result = await extractSchemeFormFromDataUrl({
      dataUrl: PNG_DATA_URL,
      mimeType: "image/png",
      fileName: "form.png",
    });

    expect(result).toEqual(SAMPLE_FORM);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain("gemini-3.1-flash-lite");
  });

  it("does not retry a 400 request error", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = mockGeminiResponses({ status: 400, text: '{"error":{"message":"bad schema"}}' });

    await expect(
      extractSchemeFormFromDataUrl({
        dataUrl: PNG_DATA_URL,
        mimeType: "image/png",
        fileName: "form.png",
      }),
    ).rejects.toThrow(/400.*bad schema/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid data URLs before calling the provider", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = mockGeminiResponses();

    await expect(
      extractSchemeFormFromDataUrl({ dataUrl: "not-a-data-url", mimeType: "image/png", fileName: "x.png" }),
    ).rejects.toThrow("Invalid document data URL");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces provider blocking with an actionable message", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    mockGeminiResponses({ json: { promptFeedback: { blockReason: "SAFETY" } } });

    await expect(
      extractSchemeFormFromDataUrl({ dataUrl: PNG_DATA_URL, mimeType: "image/png", fileName: "x.png" }),
    ).rejects.toThrow("OCR blocked by provider: SAFETY");
  });

  it("normalizes trailing colons and whitespace in extracted field labels", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    mockGeminiResponses({
      json: {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    ...SAMPLE_FORM,
                    fields: [
                      { label: "Registration Date:  ", value: "  01/01/2027  " },
                      { label: "Farmer Name*", value: "Ramesh Patil" },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      },
    });

    const result = await extractSchemeFormFromDataUrl({
      dataUrl: PNG_DATA_URL,
      mimeType: "image/png",
      fileName: "form.png",
    });

    expect(result.fields).toEqual([
      { label: "Registration Date", value: "01/01/2027" },
      { label: "Farmer Name*", value: "Ramesh Patil" },
    ]);
  });

  it("exposes ocr.extractForm over tRPC with default mimeType and fileName", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = mockGeminiResponses({
      json: { candidates: [{ content: { parts: [{ text: JSON.stringify(SAMPLE_FORM) }] } }] },
    });
    const caller = appRouter.createCaller({ req: {} as any, res: {} as any, user: null });

    const result = await caller.ocr.extractForm({ dataUrl: PNG_DATA_URL });

    expect(result).toEqual(SAMPLE_FORM);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).contents[0].parts[0].text).toContain("document.jpg");
  });

  it("serves ocr.extractForm over HTTP with the real CORS, JSON limit, and superjson stack", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
    const fetchMock = mockGeminiResponses({
      json: { candidates: [{ content: { parts: [{ text: JSON.stringify(SAMPLE_FORM) }] } }] },
    });

    const app = express();
    app.use(createCorsMiddleware());
    app.use(express.json({ limit: "50mb" }));
    app.use(
      "/api/trpc",
      createExpressMiddleware({
        router: appRouter,
        createContext: () => ({ req: {} as any, res: {} as any, user: null }),
      }),
    );
    server = app.listen(0);
    await new Promise<void>((resolve) => server?.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("missing test port");

    // The client uses the real fetch to reach the local test server while
    // the backend's Gemini call stays intercepted by mockGeminiResponses.
    const client = createTRPCClient<typeof appRouter>({
      links: [
        httpBatchLink({
          url: `http://127.0.0.1:${address.port}/api/trpc`,
          transformer: superjson,
          headers: () => ({ Origin: "http://localhost:8081" }),
          fetch: (url, options) => nativeFetch(url, options),
        }),
      ],
    });

    const result = await client.ocr.extractForm.mutate({
      dataUrl: PNG_DATA_URL,
      mimeType: "image/png",
      fileName: "form.png",
    });

    expect(result).toEqual(SAMPLE_FORM);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
