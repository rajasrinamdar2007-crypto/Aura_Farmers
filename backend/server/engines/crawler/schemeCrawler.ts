import { dataStore, type StoredScheme } from "../../dataStore";

export interface SchemeCrawlAudit {
  schemeId: number;
  schemeCode: string;
  nameEn: string;
  targetUrl: string | null;
  resolvedUrl: string | null;
  httpStatus: number | null;
  reachable: boolean;
  pageTitle: string | null;
  metaDescription: string | null;
  keywordMatchScore: number;
  verificationVerdict: "verified" | "reachable_js_or_auth_wall" | "unreachable";
  extractedHelplines: string[];
  extractedPdfUrls: string[];
  extractedAmounts: string[];
  enrichedFields: string[];
  missingBefore: string[];
  remainingMissing: string[];
  lastCrawledAt: string;
  error: string | null;
}

export interface CrawlAllReport {
  totalSchemes: number;
  verifiedCount: number;
  jsOrAuthWallCount: number;
  unreachableCount: number;
  enrichedSchemeCount: number;
  durationMs: number;
  audits: SchemeCrawlAudit[];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, " ")
    .trim();
}

export function extractHtmlFacts(html: string, baseUrl: string) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : null;

  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i);
  const metaDescription = metaDescMatch ? decodeHtmlEntities(metaDescMatch[1]) : null;

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(?:title|h[1-6]|p|li|td|th|div|section|tr)>/gi, ". ")
    .replace(/<br\s*\/?>/gi, ". ")
    .replace(/<[^>]+>/g, " ");
  const visibleText = decodeHtmlEntities(stripped).slice(0, 12000);

  const headings: string[] = [];
  for (const hm of html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)) {
    const h = decodeHtmlEntities(hm[1].replace(/<[^>]+>/g, " "));
    if (h.length >= 4 && h.length <= 160 && !headings.includes(h)) {
      headings.push(h);
      if (headings.length >= 8) break;
    }
  }

  const helplines = new Set<string>();
  for (const pm of visibleText.matchAll(/\b(1800[-\s]?\d{3}[-\s]?\d{4}|1800[-\s]?\d{6,8}|1551|1967|14447|14555)\b/g)) {
    helplines.add(pm[1].replace(/\s+/g, "-"));
  }

  const pdfUrls = new Set<string>();
  for (const am of html.matchAll(/href=["']([^"']+\.pdf(?:\?[^"']*)?)["']/gi)) {
    try {
      pdfUrls.add(new URL(am[1], baseUrl).toString());
    } catch {
      // ignore malformed URL
    }
    if (pdfUrls.size >= 6) break;
  }

  const amounts = new Set<string>();
  for (const amt of visibleText.matchAll(/(?:₹|Rs\.?|INR)\s?[\d,]+(?:\.\d+)?(?:\s?(?:lakh|crore|thousand|per\s*(?:year|annum|ha|hectare)))?|\b\d{1,3}%\s*(?:subsidy|interest|rebate|grant)/gi)) {
    amounts.add(amt[0].trim());
    if (amounts.size >= 6) break;
  }

  // Extract concise how-to-apply or eligibility sentences if present in visible HTML text
  const sentences = visibleText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 280);

  const applySnippet =
    sentences.find((s) => /\b(apply|registration|register|ekyc|farmer corner|how to apply)\b/i.test(s)) ??
    sentences.find((s) => /\b(mahadbt|portal|beneficiary)\b/i.test(s)) ??
    null;
  const eligibilitySnippet =
    sentences.find((s) => /\b(eligib|landholder|farmer|marginal|small|hectare|maharashtra|beneficiar)\b/i.test(s)) ??
    null;

  return {
    pageTitle,
    metaDescription,
    visibleText,
    headings,
    extractedHelplines: Array.from(helplines).slice(0, 4),
    extractedPdfUrls: Array.from(pdfUrls).slice(0, 5),
    extractedAmounts: Array.from(amounts).slice(0, 5),
    applySnippet,
    eligibilitySnippet,
  };
}

function computeKeywordMatch(scheme: StoredScheme, combinedText: string): number {
  const hay = combinedText.toLowerCase();
  const rawTokens = `${scheme.schemeCode} ${scheme.nameEn} ${scheme.departmentName ?? ""}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !["for", "and", "the", "scheme", "yojana", "mission", "govt"].includes(w));
  const uniqueTokens = Array.from(new Set(rawTokens));
  if (uniqueTokens.length === 0) return 50;
  let hits = 0;
  for (const tok of uniqueTokens) {
    if (hay.includes(tok)) hits += 1;
  }
  const agriBoost = /\b(farmer|kisan|krishi|agri|crop|maharashtra|irrigation|subsidy|insurance|portal|govt)\b/i.test(hay) ? 20 : 0;
  return Math.min(100, Math.round((hits / uniqueTokens.length) * 80) + agriBoost);
}

async function fetchPortalPage(url: string): Promise<{ status: number; resolvedUrl: string; html: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9500);
  try {
    const resp = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 FarmSahayakVerifier/1.0",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9,hi;q=0.8,mr;q=0.8",
      },
    });
    const html = (await resp.text()).slice(0, 220_000);
    return { status: resp.status, resolvedUrl: resp.url || url, html };
  } finally {
    clearTimeout(timer);
  }
}

async function enrichMissingWithGemini(
  scheme: StoredScheme,
  scrapedContext: string,
  missingFields: string[],
): Promise<{
  howToApply?: string;
  eligibilitySummary?: string;
  benefitDescriptionEn?: string;
  summaryHi?: string;
  summaryMr?: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_LLM || process.env.GEMINI_API_KEY2;
  if (!apiKey || missingFields.length === 0 || scrapedContext.trim().length < 60) {
    return {};
  }
  const model = process.env.GEMINI_MODEL || process.env.GEMINI_MODEL2 || "gemini-3.5-flash-lite";
  const prompt = [
    `You verify Indian agricultural scheme database entries strictly using ONLY the fetched official web context + existing scheme record below.`,
    `Scheme: ${scheme.schemeCode} — ${scheme.nameEn} (${scheme.jurisdiction}, Portal: ${scheme.primaryPortalUrl})`,
    `Existing Summary: ${scheme.summaryEn}`,
    `Missing/thin fields needed: ${missingFields.join(", ")}`,
    `Scraped Official Page Content:\n${scrapedContext.slice(0, 4000)}`,
    `Return strict JSON with ONLY keys from ["howToApply","eligibilitySummary","benefitDescriptionEn","summaryHi","summaryMr"] for concise verified entries.`,
  ].join("\n\n");

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 900, responseMimeType: "application/json" },
        }),
      },
    );
    if (!resp.ok) return {};
    const payload = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export async function crawlAndVerifyScheme(
  scheme: StoredScheme,
  options: { useLlmEnrichment?: boolean; updateDatabase?: boolean } = {},
): Promise<SchemeCrawlAudit> {
  const { useLlmEnrichment = true, updateDatabase = true } = options;
  const now = new Date().toISOString();
  const targetUrl = scheme.primaryPortalUrl || scheme.formInfo?.portalUrl || null;

  const missingBefore: string[] = [];
  if (!scheme.howToApply || scheme.howToApply.trim().length < 25) missingBefore.push("howToApply");
  if (!scheme.eligibilitySummary || scheme.eligibilitySummary.trim().length < 25) missingBefore.push("eligibilitySummary");
  if (!scheme.benefitDescriptionEn || scheme.benefitDescriptionEn.trim().length < 20) missingBefore.push("benefitDescriptionEn");
  if (!scheme.helpLineNote || scheme.helpLineNote.trim().length < 10) missingBefore.push("helpLineNote");
  if (!scheme.summaryHi || scheme.summaryHi.trim().length < 12) missingBefore.push("summaryHi");
  if (!scheme.summaryMr || scheme.summaryMr.trim().length < 12) missingBefore.push("summaryMr");

  if (!targetUrl) {
    return {
      schemeId: scheme.id,
      schemeCode: scheme.schemeCode,
      nameEn: scheme.nameEn,
      targetUrl: null,
      resolvedUrl: null,
      httpStatus: null,
      reachable: false,
      pageTitle: null,
      metaDescription: null,
      keywordMatchScore: 0,
      verificationVerdict: "unreachable",
      extractedHelplines: [],
      extractedPdfUrls: [],
      extractedAmounts: [],
      enrichedFields: [],
      missingBefore,
      remainingMissing: missingBefore,
      lastCrawledAt: now,
      error: "No portal URL configured for this scheme.",
    };
  }

  let httpStatus: number | null = null;
  let resolvedUrl: string | null = null;
  let pageTitle: string | null = null;
  let metaDescription: string | null = null;
  let extractedHelplines: string[] = [];
  let extractedPdfUrls: string[] = [];
  let extractedAmounts: string[] = [];
  let keywordMatchScore = 0;
  let verdict: SchemeCrawlAudit["verificationVerdict"] = "unreachable";
  let reachable = false;
  let errMsg: string | null = null;
  let scrapedText = "";
  let applySnippet: string | null = null;
  let eligibilitySnippet: string | null = null;

  try {
    const fetched = await fetchPortalPage(targetUrl);
    httpStatus = fetched.status;
    resolvedUrl = fetched.resolvedUrl;
    reachable = fetched.status >= 200 && fetched.status < 400;

    const facts = extractHtmlFacts(fetched.html, resolvedUrl);
    pageTitle = facts.pageTitle;
    metaDescription = facts.metaDescription;
    extractedHelplines = facts.extractedHelplines;
    extractedPdfUrls = facts.extractedPdfUrls;
    extractedAmounts = facts.extractedAmounts;
    applySnippet = facts.applySnippet;
    eligibilitySnippet = facts.eligibilitySnippet;
    scrapedText = [pageTitle, metaDescription, facts.headings.join(" | "), facts.visibleText]
      .filter(Boolean)
      .join("\n");

    keywordMatchScore = computeKeywordMatch(scheme, scrapedText);
    if (reachable && keywordMatchScore >= 35) {
      verdict = "verified";
    } else if (reachable) {
      verdict = "reachable_js_or_auth_wall";
    } else {
      verdict = "unreachable";
      errMsg = `HTTP ${fetched.status}`;
    }
  } catch (err) {
    errMsg = err instanceof Error ? err.message : String(err);
    verdict = "unreachable";
  }

  const enrichedFields: string[] = [];
  const patch: Parameters<typeof dataStore.createOrUpdateScheme>[0] = {
    id: scheme.id,
    schemeCode: scheme.schemeCode,
    nameEn: scheme.nameEn,
    nameHi: scheme.nameHi,
    nameMr: scheme.nameMr,
    jurisdiction: scheme.jurisdiction,
    stateName: scheme.stateName,
    departmentName: scheme.departmentName,
    primaryPortalUrl: scheme.primaryPortalUrl,
    categories: scheme.categories,
    summaryEn: scheme.summaryEn,
    isActive: scheme.isActive,
  };

  if (missingBefore.includes("howToApply") && applySnippet) {
    patch.howToApply = applySnippet;
    enrichedFields.push("howToApply");
  }
  if (missingBefore.includes("eligibilitySummary") && eligibilitySnippet) {
    patch.eligibilitySummary = eligibilitySnippet;
    enrichedFields.push("eligibilitySummary");
  }
  if (missingBefore.includes("helpLineNote") && extractedHelplines.length > 0) {
    patch.helpLine = extractedHelplines[0];
    patch.helpLineNote = `Verified helpline scraped from ${new URL(resolvedUrl || targetUrl).hostname}`;
    enrichedFields.push("helpLineNote");
  }
  if (missingBefore.includes("benefitDescriptionEn") && (metaDescription || extractedAmounts.length > 0)) {
    patch.benefitDescriptionEn = metaDescription || `Detected official figures: ${extractedAmounts.join("; ")}`;
    enrichedFields.push("benefitDescriptionEn");
  }

  if (useLlmEnrichment && missingBefore.some((f) => !enrichedFields.includes(f))) {
    const contextForLlm =
      scrapedText.trim().length >= 80
        ? scrapedText
        : `Title: ${scheme.nameEn}\nSummary: ${scheme.summaryEn}\nBenefit: ${scheme.benefitDescriptionEn}\nPortal: ${targetUrl}`;
    const llmOut = await enrichMissingWithGemini(
      scheme,
      contextForLlm,
      missingBefore.filter((f) => !enrichedFields.includes(f)),
    );
    if (missingBefore.includes("howToApply") && !patch.howToApply && llmOut.howToApply) {
      patch.howToApply = llmOut.howToApply;
      enrichedFields.push("howToApply");
    }
    if (missingBefore.includes("eligibilitySummary") && !patch.eligibilitySummary && llmOut.eligibilitySummary) {
      patch.eligibilitySummary = llmOut.eligibilitySummary;
      enrichedFields.push("eligibilitySummary");
    }
    if (missingBefore.includes("benefitDescriptionEn") && !patch.benefitDescriptionEn && llmOut.benefitDescriptionEn) {
      patch.benefitDescriptionEn = llmOut.benefitDescriptionEn;
      enrichedFields.push("benefitDescriptionEn");
    }
    if (missingBefore.includes("summaryHi") && llmOut.summaryHi) {
      patch.summaryHi = llmOut.summaryHi;
      enrichedFields.push("summaryHi");
    }
    if (missingBefore.includes("summaryMr") && llmOut.summaryMr) {
      patch.summaryMr = llmOut.summaryMr;
      enrichedFields.push("summaryMr");
    }
  }

  patch.verificationStatus = verdict === "unreachable" ? "needs_review" : "verified";
  patch.formInfo = {
    ...scheme.formInfo,
    crawlerAudit: {
      lastCrawledAt: now,
      targetUrl,
      resolvedUrl,
      httpStatus,
      reachable,
      pageTitle,
      keywordMatchScore,
      verificationVerdict: verdict,
      extractedHelplines,
      extractedPdfUrls,
      extractedAmounts,
      enrichedFields,
      error: errMsg,
    },
  };

  if (updateDatabase) {
    await dataStore.createOrUpdateScheme(patch);
  }

  const remainingMissing = missingBefore.filter((f) => !enrichedFields.includes(f));
  return {
    schemeId: scheme.id,
    schemeCode: scheme.schemeCode,
    nameEn: scheme.nameEn,
    targetUrl,
    resolvedUrl,
    httpStatus,
    reachable,
    pageTitle,
    metaDescription,
    keywordMatchScore,
    verificationVerdict: verdict,
    extractedHelplines,
    extractedPdfUrls,
    extractedAmounts,
    enrichedFields,
    missingBefore,
    remainingMissing,
    lastCrawledAt: now,
    error: errMsg,
  };
}

export async function crawlAllSchemes(
  options: { useLlmEnrichment?: boolean; updateDatabase?: boolean; schemeCode?: string; concurrency?: number } = {},
): Promise<CrawlAllReport> {
  const started = Date.now();
  const allSchemes = await dataStore.listSchemes();
  const targets = options.schemeCode
    ? allSchemes.filter((s) => s.schemeCode.toLowerCase() === options.schemeCode!.toLowerCase() || s.slug === options.schemeCode)
    : allSchemes;

  const concurrency = Math.max(1, Math.min(options.concurrency ?? 4, 8));
  const audits: SchemeCrawlAudit[] = new Array(targets.length);
  let cursor = 0;

  async function worker() {
    while (cursor < targets.length) {
      const idx = cursor++;
      audits[idx] = await crawlAndVerifyScheme(targets[idx], options);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length || 1) }, () => worker()));

  return {
    totalSchemes: targets.length,
    verifiedCount: audits.filter((a) => a.verificationVerdict === "verified").length,
    jsOrAuthWallCount: audits.filter((a) => a.verificationVerdict === "reachable_js_or_auth_wall").length,
    unreachableCount: audits.filter((a) => a.verificationVerdict === "unreachable").length,
    enrichedSchemeCount: audits.filter((a) => a.enrichedFields.length > 0).length,
    durationMs: Date.now() - started,
    audits,
  };
}
