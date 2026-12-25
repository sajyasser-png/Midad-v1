import "dotenv/config";
import { GoogleGenAI, Modality, ThinkingLevel } from "@google/genai";
import express from "express";
import fs from "fs";
import path from "path";
import cors from "cors";
import dns from "node:dns/promises";
import net from "node:net";

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

const PROVIDER_BASE_URLS: Record<string, string> = {
  kilo: "https://ai-gateway.kilo.ai/api/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
  mistral: "https://api.mistral.ai/v1",
  routeway: "https://api.routeway.ai/v1",
  deepseek: "https://api.deepseek.com/v1",
  huggingface: "https://router.huggingface.co/v1",
  pollinations_text: "https://text.pollinations.ai/openai",
};

const ALLOWED_PROXY_ENDPOINTS = new Set([
  "/chat/completions",
  "/completions",
  "/images/generations",
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "image/avif",
]);

function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.trim().toLowerCase();
  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 192 && b === 0) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(cleanIp)) {
    if (cleanIp === "::" || cleanIp === "::1") return true;
    if (cleanIp.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(cleanIp.slice(7));
    }
    const firstHex = parseInt(cleanIp.split(":")[0] || "0", 16);
    if ((firstHex & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
    if ((firstHex & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if (cleanIp.startsWith("ff")) return true; // multicast
    return false;
  }
  return true;
}

async function validateExternalHttpsUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.length > 2048) {
    throw new Error("Invalid external URL");
  }
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "https:") {
    throw new Error("Only HTTPS URLs are allowed");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URL credentials are not allowed");
  }
  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.startsWith("[") && rawHost.endsWith("]") ? rawHost.slice(1, -1) : rawHost;
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa")
  ) {
    throw new Error("Blocked internal hostname");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Blocked private IP address");
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error("Hostname resolution failed");
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("Hostname resolves to private or reserved IP");
    }
  }
  return parsed;
}

export interface LiveDateTimeSnapshot {
  timeZone: string;
  weekdayAr: string;
  gregorianDateAr: string;
  gregorianIsoDate: string;
  hijriDateAr: string;
  time12Ar: string;
  time24: string;
  utcIso: string;
  epochMs: number;
}

function resolveSafeTimeZone(rawTimeZone?: string): string {
  const candidate = typeof rawTimeZone === "string" ? rawTimeZone.trim() : "";
  if (candidate && candidate.length <= 80 && /^[A-Za-z0-9_+\-/]+$/.test(candidate)) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: candidate });
      return candidate;
    } catch {
      // fall through to default
    }
  }
  return "UTC";
}

function getLiveDateTimeSnapshot(rawTimeZone?: string): LiveDateTimeSnapshot {
  const now = new Date();
  const timeZone = resolveSafeTimeZone(rawTimeZone);

  const weekdayAr = new Intl.DateTimeFormat("ar-SA", {
    timeZone,
    weekday: "long",
  }).format(now);

  const gregorianDateAr = new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const hijriDateAr = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const isoParts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = isoParts.find((p) => p.type === "year")?.value || "";
  const m = isoParts.find((p) => p.type === "month")?.value || "";
  const d = isoParts.find((p) => p.type === "day")?.value || "";
  const gregorianIsoDate = `${y}-${m}-${d}`;

  const timeParts24 = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hh24 = timeParts24.find((p) => p.type === "hour")?.value || "00";
  const mm24 = timeParts24.find((p) => p.type === "minute")?.value || "00";
  const ss24 = timeParts24.find((p) => p.type === "second")?.value || "00";
  const normalizedHh24 = hh24 === "24" ? "00" : hh24;
  const time24 = `${normalizedHh24}:${mm24}:${ss24}`;

  const hNum = Number(normalizedHh24);
  const ampmAr = hNum >= 12 ? "م" : "ص";
  const h12 = String(hNum % 12 || 12).padStart(2, "0");
  const time12Ar = `${h12}:${mm24}:${ss24} ${ampmAr}`;

  return {
    timeZone,
    weekdayAr,
    gregorianDateAr,
    gregorianIsoDate,
    hijriDateAr,
    time12Ar,
    time24,
    utcIso: now.toISOString(),
    epochMs: now.getTime(),
  };
}

function appendLiveDateTimeContext(systemInstruction: string | undefined, rawTimeZone?: string): string {
  const snap = getLiveDateTimeSnapshot(rawTimeZone);
  const base = systemInstruction ? `${systemInstruction.trim()}\n\n` : "";
  return (
    `${base}=== الوقت والتاريخ اللحظي الموثق (Live Authoritative Date & Time) ===\n` +
    `- اليوم: ${snap.weekdayAr}\n` +
    `- التاريخ الميلادي: ${snap.gregorianDateAr} (${snap.gregorianIsoDate})\n` +
    `- التاريخ الهجري (أم القرى): ${snap.hijriDateAr}\n` +
    `- الوقت الحالي (${snap.timeZone}): ${snap.time12Ar} (${snap.time24})\n` +
    `- التوقيت العالمي (UTC): ${snap.utcIso}\n` +
    `تعليمات إلزامية للوقت والتاريخ:\n` +
    `- اعتمد هذه البيانات اللحظية الموثقة دائماً عند سؤالك عن تاريخ اليوم أو الوقت الحالي أو التاريخ الهجري والميلادي.\n` +
    `- يُمنع منعاً باتاً تخمين أو اختلاق تواريخ قديمة (مثل عام 2024).\n` +
    `- عند تنسيق إجابتك، افصل بين الفقرات بسطر فارغ واضح لتكون مريحة وسهلة القراءة بالعربية.`
  );
}

function isSafePublicHttpUrlString(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function extractUrlsFromText(text: string, limit: number = 3): string[] {
  if (!text || typeof text !== "string") return [];
  const matches = text.match(/https?:\/\/[^\s<>"')\]،؛]+/gi) || [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?)]+$/, "").trim();
    if (!isSafePublicHttpUrlString(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    urls.push(cleaned);
    if (urls.length >= limit) break;
  }
  return urls;
}

async function validateExternalWebUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== "string" || rawUrl.length > 2048) {
    throw new Error("Invalid external URL");
  }
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP/HTTPS URLs are allowed");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URL credentials are not allowed");
  }
  const rawHost = parsed.hostname.toLowerCase();
  const host = rawHost.startsWith("[") && rawHost.endsWith("]") ? rawHost.slice(1, -1) : rawHost;
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".arpa") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("Blocked internal hostname");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Blocked private IP address");
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error("Hostname resolution failed");
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("Hostname resolves to private or reserved IP");
    }
  }
  return parsed;
}

export interface FetchedWebPage {
  url: string;
  title: string;
  excerpt: string;
}

function extractReadableTextFromHtml(html: string, maxChars: number = 3000): { title: string; excerpt: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtmlTags(titleMatch[1]).slice(0, 180) : "";

  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["'][^>]*>/i);
  const metaDesc = metaDescMatch ? decodeHtmlEntities(metaDescMatch[1]).trim() : "";

  const cleaned = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>/gi, "\n")
    .replace(/<[^>]*>/g, " ");

  const bodyText = decodeHtmlEntities(cleaned)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

  const combined = metaDesc && !bodyText.startsWith(metaDesc) ? `${metaDesc}\n${bodyText}` : bodyText;
  return {
    title,
    excerpt: combined.slice(0, maxChars).trim(),
  };
}

async function fetchSafeWebPageText(
  rawUrl: string,
  maxBytes: number = 512 * 1024,
  maxChars: number = 3000
): Promise<FetchedWebPage> {
  let currentUrl = await validateExternalWebUrl(rawUrl);
  let response: Response | null = null;

  for (let redirects = 0; redirects < 3; redirects++) {
    const res = await fetch(currentUrl.toString(), {
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MidadAlRahman-WebFetch/1.0)",
        "Accept": "text/html,application/xhtml+xml,text/plain,application/json;q=0.9",
        "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("Invalid redirect response");
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalWebUrl(nextUrl);
      continue;
    }

    response = res;
    break;
  }

  if (!response) throw new Error("Too many redirects");
  if (!response.ok) throw new Error(`Upstream status ${response.status}`);

  const rawType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const isAllowedText =
    rawType.startsWith("text/") ||
    rawType === "application/xhtml+xml" ||
    rawType === "application/json" ||
    rawType === "application/xml" ||
    rawType === "";
  if (!isAllowedText) {
    throw new Error("Unsupported content type for web fetch");
  }

  const contentLengthHeader = Number(response.headers.get("content-length") || 0);
  if (contentLengthHeader > maxBytes) {
    throw new Error("Page exceeds size limit");
  }

  const reader = response.body?.getReader();
  let rawText = "";
  if (!reader) {
    const arr = await response.arrayBuffer();
    if (arr.byteLength > maxBytes) throw new Error("Page exceeds size limit");
    rawText = Buffer.from(arr).toString("utf-8");
  } else {
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          break;
        }
        chunks.push(value);
      }
    }
    rawText = Buffer.concat(chunks).toString("utf-8");
  }

  if (rawType === "text/plain" || rawType === "application/json") {
    return {
      url: currentUrl.toString(),
      title: currentUrl.hostname,
      excerpt: rawText.trim().slice(0, maxChars),
    };
  }

  const extracted = extractReadableTextFromHtml(rawText, maxChars);
  return {
    url: currentUrl.toString(),
    title: extracted.title || currentUrl.hostname,
    excerpt: extracted.excerpt,
  };
}

function normalizeTurnOrder(messages: Array<{ role: string; content: any }>): Array<{ role: "user" | "assistant"; content: string }> {
  const cleaned: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const m of messages) {
    if (!m || m.role === "system") continue;
    const role: "user" | "assistant" = m.role === "assistant" || m.role === "model" ? "assistant" : "user";
    const text = (typeof m.content === "string" ? m.content : JSON.stringify(m.content || "")).trim();
    if (!text) continue;
    if (cleaned.length === 0 && role === "assistant") {
      // Skip leading assistant welcome message before the first user turn
      continue;
    }
    if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === role) {
      cleaned[cleaned.length - 1].content += `\n\n${text}`;
    } else {
      cleaned.push({ role, content: text });
    }
  }
  if (cleaned.length === 0) {
    cleaned.push({ role: "user", content: "مرحباً" });
  }
  return cleaned;
}

async function fetchSafeExternalMedia(
  rawUrl: string,
  kind: "image" | "audio",
  maxBytes: number
): Promise<{ buffer: Buffer; contentType: string }> {
  let currentUrl = await validateExternalHttpsUrl(rawUrl);
  let response: Response | null = null;

  for (let redirects = 0; redirects < 3; redirects++) {
    const res = await fetch(currentUrl.toString(), {
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": "MidadAlRahman-MediaProxy/1.0" },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) {
        throw new Error("Invalid redirect response");
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalHttpsUrl(nextUrl);
      continue;
    }

    response = res;
    break;
  }

  if (!response) {
    throw new Error("Too many redirects");
  }
  if (!response.ok) {
    throw new Error(`Upstream status ${response.status}`);
  }

  const contentLengthHeader = Number(response.headers.get("content-length") || 0);
  if (contentLengthHeader > maxBytes) {
    throw new Error("Media file exceeds size limit");
  }

  const rawType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (kind === "image") {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(rawType)) {
      throw new Error("Disallowed image MIME type");
    }
  } else {
    const isAudio = rawType.startsWith("audio/") || rawType === "application/octet-stream" || rawType === "";
    if (!isAudio) {
      throw new Error("Disallowed audio MIME type");
    }
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const arr = await response.arrayBuffer();
    if (arr.byteLength > maxBytes) throw new Error("Media file exceeds size limit");
    return { buffer: Buffer.from(arr), contentType: rawType || (kind === "image" ? "image/jpeg" : "audio/mpeg") };
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error("Media file exceeds size limit");
      }
      chunks.push(value);
    }
  }

  return {
    buffer: Buffer.concat(chunks),
    contentType: rawType === "image/jpg" ? "image/jpeg" : rawType || (kind === "image" ? "image/jpeg" : "audio/mpeg"),
  };
}

const DEPRECATED_GEMINI_MODELS = new Set([
  "imagen-3.0-generate-001",
  "imagen-3.0-generate-002",
  "imagen-3.0-fast-generate-001",
  "gemini-4-helium",
  "gemini-3-flash",
]);

function getGeminiFallbackModel(requiresWebSearch: boolean = false): string {
  return requiresWebSearch ? "gemini-3.1-flash-lite" : "gemini-3-flash-preview";
}

const ACTIVE_GEMINI_TEXT_MODELS = [
  "gemini-3-flash-preview",
  "gemini-4-hydrogen",
  "gemini-4-argon",
  "gemini-4-carbon",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemma-4-31b-it",
];
const ACTIVE_GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
];
const ACTIVE_GEMINI_IMAGE_MODELS = ["gemini-2.5-flash-image", "gemini-3.1-flash-image"];

const VERIFIED_FREE_GATEWAY_MODELS = [
  "cohere/north-mini-code:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "baidu/ernie-5.5-flash-preview:free",
  "dots-studio/dots-3-note-preview:free",
  "nvidia/nemotron-3.5-lightning:free",
  "liquid/lfm-3-1.7b:free",
  "particle-ai/particle-1:free",
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  "kilo-auto/free",
  "openrouter/free",
  "nvidia/nemotron-3.5-super-vl:free",
];

const MAX_GEMINI_CACHE_SIZE = 24;
const geminiClientCache = new Map<string, GoogleGenAI>();

function createGeminiClient(apiKey: string): GoogleGenAI {
  const cleanKey = (apiKey || "").trim();
  if (!cleanKey || cleanKey.length > 256) {
    throw new Error("Invalid API key format");
  }
  let client = geminiClientCache.get(cleanKey);
  if (!client) {
    if (geminiClientCache.size >= MAX_GEMINI_CACHE_SIZE) {
      const oldestKey = geminiClientCache.keys().next().value;
      if (oldestKey !== undefined) {
        geminiClientCache.delete(oldestKey);
      }
    }
    client = new GoogleGenAI({
      apiKey: cleanKey,
      httpOptions: {
        apiVersion: "v1beta",
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    geminiClientCache.set(cleanKey, client);
  }
  return client;
}

function normalizeGeminiModel(model: string | undefined, kind: "text" | "tts" | "image" | "transcribe" = "text"): string {
  const clean = (model || "").trim();
  if (!clean || clean === "gemini-3-flash" || clean === "gemini-4-helium") {
    if (kind === "tts") return "gemini-3.8-flash-lite-tts";
    if (kind === "image") return "gemini-2.5-flash-image";
    if (kind === "transcribe") return "gemini-3-flash-preview";
    return "gemini-3-flash-preview";
  }
  return clean;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function stripHtmlTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function extractCleanSearchQuery(raw: string): string {
  const cleaned = (raw || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.length > 180 ? cleaned.slice(0, 180).trim() : cleaned;
}

function buildShortKeywordQuery(query: string): string {
  const stopWords = new Set([
    "ما", "هو", "هي", "هم", "هل", "كم", "أين", "اين", "متى", "كيف", "لماذا", "من", "في", "عن", "على",
    "إلى", "الى", "أم", "ام", "أو", "او", "وكم", "وما", "وهل", "عدد", "التي", "الذي", "الذين",
    "ماهي", "ماهو", "أبرز", "ابرز", "أهم", "اهم", "أحدث", "احدث", "آخر", "اخر", "اليوم", "الآن", "الان",
    "حاليا", "حالياً", "ممكن", "اريد", "أريد", "ابحث", "أخبرني", "اخبرني", "اعطني", "أعطني",
    "what", "is", "are", "was", "were", "the", "a", "an", "how", "many", "much", "when", "where", "who",
    "why", "which", "and", "or", "in", "on", "of", "for", "to", "about", "latest", "recent", "today",
    "now", "current", "currently", "top", "best", "tell", "me", "find", "search", "please"
  ]);
  const tokens = query
    .replace(/[؟?!.,،؛:"'()[\]{}]/g, " ")
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !stopWords.has(t.toLowerCase()));
  if (tokens.length === 0) return query.split(/\s+/).slice(0, 4).join(" ");
  return tokens.slice(0, 4).join(" ");
}

function isTimeSensitiveOrNewsQuery(query: string): boolean {
  return /أخبار|اخبار|اليوم|الآن|الان|تاريخ|التاريخ|وقت|الوقت|الساعة|ساعة|هجري|ميلادي|عاجل|أسعار|اسعار|سعر|طقس|نتيجة|مباراة|تحديث|تحديثات|جديد|news|today|date|time|hijri|gregorian|latest|breaking|price|weather|score|update|updates|2025|2026|2027/i.test(query);
}

function hasKeywordRelevance(item: WebSearchResult, shortQuery: string): boolean {
  const tokens = shortQuery
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim().replace(/^ال/, ""))
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return true;
  const hay = `${item.title} ${item.snippet}`.toLowerCase();
  return tokens.some((tok) => hay.includes(tok));
}

function unwrapSearchRedirectUrl(rawHref: string): string {
  let href = decodeHtmlEntities((rawHref || "").trim());
  if (href.startsWith("//")) {
    href = `https:${href}`;
  }
  try {
    if (href.includes("duckduckgo.com/l/") || href.includes("uddg=")) {
      const urlObj = new URL(href.startsWith("http") ? href : `https://duckduckgo.com${href}`);
      const uddg = urlObj.searchParams.get("uddg");
      if (uddg) return decodeURIComponent(uddg);
    }
    if (href.includes("bing.com/news/apiclick.aspx") || href.includes("bing.com/ck/a")) {
      const urlObj = new URL(href);
      const targetUrl = urlObj.searchParams.get("url");
      if (targetUrl) return targetUrl;
    }
    if (href.startsWith("http://") || href.startsWith("https://")) {
      return href;
    }
  } catch {
    // ignore invalid url
  }
  return "";
}

function decodeXmlContent(raw: string): string {
  return decodeHtmlEntities(
    (raw || "")
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<[^>]*>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractXmlTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeXmlContent(match[1]) : "";
}

async function searchBingNewsRss(query: string): Promise<WebSearchResult[]> {
  const results: WebSearchResult[] = [];
  try {
    const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Accept-Language": "ar,en-US;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return results;
    const xml = await res.text();
    const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(xml)) !== null && results.length < 6) {
      const block = match[1];
      const title = extractXmlTag(block, "title");
      const rawLink = extractXmlTag(block, "link");
      const urlClean = unwrapSearchRedirectUrl(rawLink) || rawLink;
      const snippet = extractXmlTag(block, "description");
      if (title && urlClean && urlClean.startsWith("http")) {
        results.push({ title, url: urlClean, snippet });
      }
    }
  } catch (err) {
    console.warn("[WebSearch-BingNews] Error:", (err as any)?.message || err);
  }
  return results;
}

async function searchDuckDuckGoInstant(query: string): Promise<WebSearchResult[]> {
  const results: WebSearchResult[] = [];
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "MidadAlRahman/1.0 (https://midad.app)" },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return results;
    const data: any = await res.json();
    if (data?.AbstractText && data?.AbstractURL) {
      results.push({
        title: data.Heading || query,
        url: data.AbstractURL,
        snippet: String(data.AbstractText).slice(0, 300),
      });
    }
    if (Array.isArray(data?.Results)) {
      for (const r of data.Results) {
        if (r?.FirstURL && r?.Text && results.length < 4) {
          results.push({ title: String(r.Text).slice(0, 100), url: r.FirstURL, snippet: String(r.Text) });
        }
      }
    }
    if (Array.isArray(data?.RelatedTopics)) {
      for (const t of data.RelatedTopics) {
        if (t?.FirstURL && t?.Text && results.length < 5) {
          results.push({ title: String(t.Text).slice(0, 100), url: t.FirstURL, snippet: String(t.Text) });
        }
      }
    }
  } catch (err) {
    console.warn("[WebSearch-DDG-API] Error:", (err as any)?.message || err);
  }
  return results;
}

async function searchWikipedia(query: string): Promise<WebSearchResult[]> {
  const results: WebSearchResult[] = [];
  const hasArabic = /[\u0600-\u06FF]/.test(query);
  const lang = hasArabic ? "ar" : "en";

  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=4&utf8=1&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": "MidadAlRahman/1.0 (https://midad.app)" },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data: any = await res.json();
      const items = data?.query?.search;
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item?.title) {
            results.push({
              title: `${item.title} - ويكيبيديا`,
              url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
              snippet: stripHtmlTags(item.snippet || ""),
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn(`[WebSearch-Wiki-${lang}] Error:`, (err as any)?.message || err);
  }
  return results;
}

async function performWebSearch(rawQuery: string): Promise<{ results: WebSearchResult[]; query: string }> {
  const query = extractCleanSearchQuery(rawQuery);
  if (!query) return { results: [], query: "" };

  const shortQuery = buildShortKeywordQuery(query);
  const isNewsOrLive = isTimeSensitiveOrNewsQuery(query);

  const [newsResults, shortNewsResults, ddgResults, wikiResults] = await Promise.all([
    searchBingNewsRss(query),
    shortQuery && shortQuery !== query ? searchBingNewsRss(shortQuery) : Promise.resolve([]),
    searchDuckDuckGoInstant(shortQuery || query),
    searchWikipedia(shortQuery || query),
  ]);

  const filteredWiki = wikiResults
    .filter((item) => hasKeywordRelevance(item, shortQuery || query))
    .slice(0, isNewsOrLive ? 1 : 2);

  const primaryNews = [...newsResults, ...shortNewsResults];
  const combined: WebSearchResult[] = isNewsOrLive
    ? [...primaryNews, ...ddgResults, ...(primaryNews.length < 3 ? filteredWiki : [])]
    : [
        ...ddgResults.slice(0, 2),
        ...filteredWiki,
        ...primaryNews.slice(0, 4),
        ...ddgResults.slice(2),
      ];

  const seenUrls = new Set<string>();
  const deduped: WebSearchResult[] = [];
  for (const item of combined) {
    if (!item.url || seenUrls.has(item.url)) continue;
    seenUrls.add(item.url);
    deduped.push({
      title: item.title || item.url,
      url: item.url,
      snippet: (item.snippet || "").slice(0, 320),
    });
    if (deduped.length >= 6) break;
  }

  return { results: deduped, query };
}

function extractThinkingAndContent(rawContent: string, nativeReasoning?: string): { thinking: string; content: string } {
  let content = rawContent || "";
  const thoughtParts: string[] = [];

  if (nativeReasoning && nativeReasoning.trim()) {
    thoughtParts.push(nativeReasoning.trim());
  }

  const thinkRegex = /<think>([\s\S]*?)<\/think>/gi;
  let match: RegExpExecArray | null;
  while ((match = thinkRegex.exec(content)) !== null) {
    if (match[1]?.trim()) {
      thoughtParts.push(match[1].trim());
    }
  }
  content = content.replace(thinkRegex, "").trim();

  // Also handle unclosed <think> tag if model truncated inside thought block
  const unclosedThink = content.match(/^<think>([\s\S]*)$/i);
  if (unclosedThink) {
    thoughtParts.push(unclosedThink[1].trim());
    content = "";
  }

  const combinedThinking = thoughtParts.join("\n\n---\n\n").trim();
  return { thinking: combinedThinking, content };
}

async function startServer() {
  const app = express();
  const isProd =
    process.env.NODE_ENV === "production" ||
    Boolean(process.argv[1] && process.argv[1].includes("server.cjs"));
  const PORT = isProd
    ? Number(process.env.PORT || process.env.DEFAULT_APP_PORT || 3000)
    : Number(process.env.DEFAULT_APP_PORT || 3000);

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security headers (preserving AI Studio iframe compatibility by NOT setting X-Frame-Options)
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), payment=(), usb=(), microphone=(self), geolocation=(self)");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    if (req.secure || req.headers["x-forwarded-proto"] === "https") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });

  const allowedOriginRegexes = [
    /^https?:\/\/localhost(:\d+)?$/i,
    /^https?:\/\/127\.0\.0\.1(:\d+)?$/i,
    /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i,
    /^https:\/\/[a-z0-9-]+\.run\.app$/i,
    /^https:\/\/([a-z0-9-]+\.)*aistudio\.google\.com$/i,
  ];
  const configuredAppUrl = (process.env.APP_URL || "").trim().replace(/\/$/, "");

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (configuredAppUrl && origin === configuredAppUrl) return callback(null, true);
        if (allowedOriginRegexes.some((re) => re.test(origin))) return callback(null, true);
        return callback(null, false);
      },
      credentials: false,
      methods: ["GET", "POST", "OPTIONS"],
    })
  );

  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ limit: "2mb", extended: false }));

  // Lightweight sliding-window rate limiter on /api/* (excluding /api/health)
  const apiRateBuckets = new Map<string, { count: number; resetAt: number }>();
  const RATE_WINDOW_MS = 60_000;
  const RATE_MAX_REQUESTS = 120;
  const rateCleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [ip, bucket] of apiRateBuckets.entries()) {
      if (now >= bucket.resetAt) {
        apiRateBuckets.delete(ip);
      }
    }
  }, RATE_WINDOW_MS);
  rateCleanupTimer.unref();

  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    if (req.path === "/health") return next();
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let bucket = apiRateBuckets.get(clientIp);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 1, resetAt: now + RATE_WINDOW_MS };
      apiRateBuckets.set(clientIp, bucket);
    } else {
      bucket.count += 1;
    }
    if (bucket.count > RATE_MAX_REQUESTS) {
      return res.status(429).json({
        error: "تم تجاوز الحد المسموح من الطلبات مؤقتاً. يرجى الانتظار دقيقة ثم المحاولة مرة أخرى.",
      });
    }
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  const getEnvKey = (val: string | undefined): string | undefined => {
    if (val && typeof val === "string" && val.trim() !== "") {
      let v = val.trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1).trim();
      }
      v = v.replace(/^Bearer\s+/i, "").replace(/^[A-Z0-9_]+_API_KEY\s*=\s*/i, "").trim();
      if (
        !v ||
        v.startsWith("YOUR_") ||
        v.startsWith("MY_") ||
        v === "undefined" ||
        v === "null" ||
        v.length < 10
      ) {
        return undefined;
      }
      return v;
    }
    return undefined;
  };

  const getFinalKey = (apiKey: string | undefined): string | undefined => {
    return getEnvKey(apiKey) || getEnvKey(process.env.GEMINI_API_KEY) || getEnvKey(process.env.API_KEY);
  };

  const extractErrorMessage = (e: any, defaultMsg: string): string => {
    try {
      const msg = e?.message || "";
      const jsonMatch = msg.match(/\{.*\}/s);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.error?.message) return parsed.error.message;
      }
      return msg || defaultMsg;
    } catch {
      return e?.message || defaultMsg;
    }
  };

  const isInvalidApiKeyError = (e: any): boolean => {
    const msg = String(e?.message || e || "").toLowerCase();
    return (
      msg.includes("api_key_invalid") ||
      msg.includes("api key not valid") ||
      msg.includes("invalid api key") ||
      msg.includes("api key expired") ||
      msg.includes("permission_denied") ||
      msg.includes("unauthenticated")
    );
  };

  const formatGeminiUserError = (e: any, usingCustomKey: boolean, defaultMsg: string): string => {
    const msg = extractErrorMessage(e, defaultMsg);
    if (isInvalidApiKeyError(e)) {
      return usingCustomKey
        ? `مفتاح Gemini الخاص بك مرفوض أو غير صالح (${msg}). تأكد من نسخ المفتاح كاملاً دون أحرف زائدة أو امسح الخانة لتفعيل المفتاح الداخلي تلقائياً.`
        : `مفتاح Gemini المدمج في البيئة غير صالح أو منتهي الصلاحية (${msg}).`;
    }
    return msg;
  };

  // Verify User API Key Endpoint
  app.post("/api/verify-key", async (req, res) => {
    const { provider, apiKey } = req.body || {};
    const cleanedKey = getEnvKey(apiKey);
    const effectiveKey = provider === "gemini" ? getFinalKey(apiKey) : cleanedKey;
    const isCustom = Boolean(cleanedKey);

    if (!provider || typeof provider !== "string") {
      return res.status(400).json({ ok: false, error: "اسم المزود غير صالح." });
    }

    if (!effectiveKey) {
      return res.status(400).json({ ok: false, error: "لم يتم إدخال مفتاح صالح (تأكد من طول المفتاح)." });
    }

    try {
      if (provider === "gemini") {
        const listRes = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models?pageSize=5",
          {
            headers: { "x-goog-api-key": effectiveKey },
            signal: AbortSignal.timeout(10000),
          }
        );
        const listJson: any = await listRes.json().catch(() => ({}));
        if (!listRes.ok || listJson.error) {
          const rawErr = listJson.error?.message || `HTTP ${listRes.status}`;
          return res.status(listRes.status || 400).json({
            ok: false,
            error: isCustom
              ? `مفتاح Gemini المدخل مرفوض (${rawErr}). تحقق من صحة المفتاح أو صلاحياته في Google AI Studio.`
              : `المفتاح المدمج غير متاح (${rawErr}).`,
          });
        }

        // Also check generation readiness on gemini-3-flash-preview / gemini-3.1-flash-lite
        const ai = createGeminiClient(effectiveKey);
        try {
          await ai.models.generateContent({
            model: "gemini-3-flash-preview",
            contents: "قل: ok",
          });
          return res.json({
            ok: true,
            isCustom,
            activeModel: "gemini-3-flash-preview",
            message: isCustom
              ? "مفتاح Gemini الخاص بك صالح ويعمل بنجاح (بما في ذلك gemini-3-flash-preview)!"
              : "المفتاح المدمج صالح ويعمل بنجاح!",
          });
        } catch (testErr: any) {
          if (isInvalidApiKeyError(testErr)) {
            return res.status(400).json({
              ok: false,
              error: formatGeminiUserError(testErr, isCustom, "فشل التحقق من المفتاح"),
            });
          }
          try {
            await ai.models.generateContent({
              model: "gemini-3.1-flash-lite",
              contents: "قل: ok",
            });
            return res.json({
              ok: true,
              isCustom,
              activeModel: "gemini-3.1-flash-lite",
              message: isCustom
                ? "مفتاحك الخاص صالح ويعمل! (نموذج gemini-3-flash-preview في حد الحصة حالياً وسيُستخدم التراجع السريع gemini-3.1-flash-lite تلقائياً عند الحاجة)."
                : "المفتاح المدمج يعمل عبر النموذج السريع gemini-3.1-flash-lite.",
            });
          } catch (liteErr: any) {
            return res.status(400).json({
              ok: false,
              error: formatGeminiUserError(liteErr, isCustom, "تعذر التوليد بهذا المفتاح"),
            });
          }
        }
      }

      const allowedBaseUrl = PROVIDER_BASE_URLS[provider];
      if (!allowedBaseUrl) {
        return res.status(400).json({ ok: false, error: "المزود غير مدعوم للتحقق من المفتاح." });
      }

      const checkURL =
        provider === "huggingface"
          ? "https://router.huggingface.co/v1/models"
          : provider === "pollinations_text"
            ? "https://text.pollinations.ai/models"
            : `${allowedBaseUrl.replace(/\/$/, "")}/models`;

      const verifyRes = await fetch(checkURL, {
        headers: { Authorization: `Bearer ${effectiveKey}` },
        signal: AbortSignal.timeout(10000),
      });

      if (!verifyRes.ok) {
        const errTxt = await verifyRes.text().catch(() => "");
        return res.status(verifyRes.status).json({
          ok: false,
          error: `رفض المزود المفتاح (${verifyRes.status}): ${errTxt.slice(0, 180) || verifyRes.statusText}`,
        });
      }

      return res.json({
        ok: true,
        isCustom: true,
        message: "تم التحقق: مفتاحك الخاص صالح ومتصل بالمزود بنجاح!",
      });
    } catch (e: any) {
      return res.status(500).json({
        ok: false,
        error: extractErrorMessage(e, "تعذر الاتصال بالخادم للتحقق من المفتاح."),
      });
    }
  });

  // Live Authoritative Date & Time Endpoint (Gregorian + Hijri Umm al-Qura)
  app.get("/api/time", (req, res) => {
    const tz = typeof req.query.tz === "string" ? req.query.tz : undefined;
    return res.json(getLiveDateTimeSnapshot(tz));
  });

  // Real Live Web Search Endpoint
  app.post("/api/search", async (req, res) => {
    const { query } = req.body || {};
    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({ error: "Search query is required" });
    }
    try {
      const searchData = await performWebSearch(query);
      return res.json(searchData);
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "Web search failed" });
    }
  });

  // Hardened SSRF-Protected Web Fetch Endpoint
  app.post("/api/fetch", async (req, res) => {
    const { url } = req.body || {};
    if (!url || typeof url !== "string" || !url.trim()) {
      return res.status(400).json({ error: "URL is required" });
    }
    try {
      const page = await fetchSafeWebPageText(url.trim(), 512 * 1024, 4000);
      return res.json(page);
    } catch (e: any) {
      const msg = e?.message || "";
      const isClientErr =
        msg.includes("Invalid") ||
        msg.includes("HTTP") ||
        msg.includes("Blocked") ||
        msg.includes("credentials") ||
        msg.includes("Unsupported");
      return res.status(isClientErr ? 400 : 502).json({
        error: isClientErr ? "Blocked or invalid URL" : "Failed to fetch web page",
      });
    }
  });

  // Helper to build Gemini config following Gemini 3/4 & grounding rules (web search + web fetch/urlContext)
  function buildGeminiConfig(
    currentModel: string,
    systemInstruction: string | undefined,
    config: any,
    useNativeGoogleSearch: boolean = false,
    includeUrlContext: boolean = true
  ) {
    const isGemini4 = currentModel.startsWith("gemini-4");
    const isGemini3Or4 = currentModel.startsWith("gemini-3") || isGemini4;
    const isHydrogen = currentModel === "gemini-4-hydrogen";
    const isGemma = currentModel.startsWith("gemma-");
    const isJsonOutput = config?.responseMimeType === "application/json";

    const geminiConfig: any = {};
    if (systemInstruction && !isGemma) geminiConfig.systemInstruction = systemInstruction;
    if (config?.responseMimeType) geminiConfig.responseMimeType = config.responseMimeType;
    if (config?.maxOutputTokens) geminiConfig.maxOutputTokens = config.maxOutputTokens;

    // Gemini 4 models reject explicit sampling params (temperature, topP, topK, thinkingBudget)
    if (!isGemini4 && config?.temperature !== undefined) {
      geminiConfig.temperature = config.temperature;
    }

    // Do NOT combine responseMimeType with googleSearch/urlContext
    if (useNativeGoogleSearch && config?.enableWebSearch && !isJsonOutput && !isGemma) {
      const tools: any[] = [{ googleSearch: {} }];
      if (includeUrlContext) {
        tools.push({ urlContext: {} });
      }
      geminiConfig.tools = tools;
    }

    if (config?.enableDeepThinking && !isJsonOutput && !isGemma && isGemini3Or4) {
      geminiConfig.thinkingConfig = {
        thinkingLevel: isHydrogen ? ThinkingLevel.XHIGH : ThinkingLevel.HIGH,
        includeThoughts: true,
      };
    }

    return geminiConfig;
  }

  function extractGeminiMetadata(response: any) {
    const candidate = response?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    let thinking = "";
    let answer = "";

    for (const part of parts) {
      if (!part?.text) continue;
      if (part.thought) {
        thinking += (thinking ? "\n" : "") + part.text;
      } else {
        answer += part.text;
      }
    }

    if (!answer && typeof response?.text === "string" && !thinking) {
      answer = response.text;
    }

    const tagExtracted = extractThinkingAndContent(answer, thinking);

    const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
    const seen = new Set<string>();
    const sources: WebSearchResult[] = [];
    for (const chunk of groundingChunks) {
      const uri = chunk?.web?.uri;
      if (uri && isSafePublicHttpUrlString(uri) && !seen.has(uri)) {
        seen.add(uri);
        sources.push({
          title: chunk?.web?.title || uri,
          url: uri,
          snippet: "",
        });
      }
    }

    const urlMetaList = candidate?.urlContextMetadata?.urlMetadata || [];
    for (const um of urlMetaList) {
      const uri = um?.retrievedUrl;
      if (uri && isSafePublicHttpUrlString(uri) && !seen.has(uri)) {
        seen.add(uri);
        sources.push({
          title: (() => {
            try {
              return new URL(uri).hostname;
            } catch {
              return uri;
            }
          })(),
          url: uri,
          snippet: "تم جلب محتوى الصفحة عبر أداة Web Fetch",
        });
      }
    }

    const searchQueries: string[] = Array.isArray(candidate?.groundingMetadata?.webSearchQueries)
      ? candidate.groundingMetadata.webSearchQueries
      : [];

    return {
      content: tagExtracted.content.trim(),
      thinking: tagExtracted.thinking.trim() || undefined,
      sources: sources.length > 0 ? sources : undefined,
      searchQueries: searchQueries.length > 0 ? searchQueries : undefined,
    };
  }

  function appendWebSearchToGeminiSystem(
    systemInstruction: string | undefined,
    searchQuery: string,
    webSources: WebSearchResult[],
    fetchedPages: FetchedWebPage[] = []
  ): string {
    const base = systemInstruction ? `${systemInstruction}\n\n` : "";
    const parts: string[] = [];

    if (webSources.length > 0) {
      const formatted = webSources
        .map((s, idx) => `[${idx + 1}] ${s.title}\nالرابط: ${s.url}\nالملخص: ${s.snippet || "—"}`)
        .join("\n\n");
      parts.push(`=== نتائج بحث الويب الحية للاستعلام: "${searchQuery}" ===\n${formatted}`);
    }

    if (fetchedPages.length > 0) {
      const formattedPages = fetchedPages
        .map((p, idx) => `[صفحة مجلوبة ${idx + 1}] ${p.title}\nالرابط: ${p.url}\nالمحتوى:\n${p.excerpt}`)
        .join("\n\n---\n\n");
      parts.push(`=== محتوى الصفحات المجلوبة (Web Fetch) ===\n${formattedPages}`);
    }

    if (parts.length > 0) {
      return (
        `${base}${parts.join("\n\n")}\n\n` +
        `=== تعليمات التوثيق ===\n` +
        `- استند إلى نتائج البحث ومحتوى الصفحات المجلوبة أعلاه ووثّق إجابتك بالروابط الفعلية بصيغة Markdown مثل [العنوان](الرابط) دون اختلاق روابط.`
      );
    }
    return `${base}[ملاحظة: أُجري بحث ويب حي عن "${searchQuery}"؛ أجب بدقة وأمانة علمية دون اختلاق مصادر.]`;
  }

  function appendNativeGoogleSearchDirective(systemInstruction: string | undefined): string {
    const base = systemInstruction ? `${systemInstruction}\n\n` : "";
    return (
      `${base}[تعليمات البحث وجلب الويب]: تم تفعيل أداتي البحث المباشر في الويب (Google Search) وقراءة الروابط (URL Context / Web Fetch) لهذا الطلب. ` +
      `استخدم Google Search للتحقق من أحدث المعلومات والأخبار والأحداث الجارية، واستخدم URL Context لجلب وقراءة أي رابط يذكره المستخدم أو تحتاج إلى تدقيق محتواه. ` +
      `وثّق إجابتك بمصادر دقيقة ومحدّثة، ولا تقل أبداً أنه لا يمكنك الوصول إلى الإنترنت أو البحث في الويب.`
    );
  }

  async function runWebSearchAndFetchBackup(userText: string): Promise<{ results: WebSearchResult[]; query: string; fetchedPages: FetchedWebPage[] }> {
    const explicitUrls = extractUrlsFromText(userText, 2);
    const searchData = await performWebSearch(userText).catch((searchErr) => {
      console.warn("[WebSearch] Backup warning:", searchErr);
      return { results: [] as WebSearchResult[], query: userText.slice(0, 100) };
    });

    const candidateUrls = Array.from(
      new Set([
        ...explicitUrls,
        ...searchData.results.slice(0, explicitUrls.length > 0 ? 1 : 2).map((r) => r.url),
      ])
    )
      .filter((u) => isSafePublicHttpUrlString(u))
      .slice(0, 2);

    const fetchedSettled = await Promise.allSettled(
      candidateUrls.map((url) => fetchSafeWebPageText(url, 512 * 1024, 2000))
    );
    const fetchedPages: FetchedWebPage[] = [];
    for (const item of fetchedSettled) {
      if (item.status === "fulfilled" && item.value.excerpt) {
        fetchedPages.push(item.value);
      }
    }

    const mergedResults = [...searchData.results];
    const seen = new Set(mergedResults.map((r) => r.url));
    for (const page of fetchedPages) {
      if (!seen.has(page.url)) {
        seen.add(page.url);
        mergedResults.unshift({
          title: page.title || page.url,
          url: page.url,
          snippet: page.excerpt.slice(0, 220),
        });
      }
    }

    return { results: mergedResults.slice(0, 6), query: searchData.query, fetchedPages };
  }

  // Gemini Text Generate Endpoint (Live Hijri/Gregorian time + native Google Search & URL Context + clean fallback)
  app.post("/api/gemini/generate", async (req, res) => {
    const { apiKey, model, messages, config, prompt, clientTimeZone } = req.body || {};
    const finalKey = getFinalKey(apiKey);

    if (!finalKey) return res.status(401).json({ error: "Gemini API key is missing" });

    const requestedModel = normalizeGeminiModel(model, "text");
    const safeMessages = Array.isArray(messages) ? messages : [{ role: "user", content: String(prompt || "") }];
    const rawSystemInstruction =
      safeMessages
        .filter((m: any) => m.role === "system")
        .map((m: any) => m.content)
        .join("\n\n") || config?.systemInstruction;

    const tz = clientTimeZone || config?.timeZone;
    const baseSystemInstruction = appendLiveDateTimeContext(rawSystemInstruction, tz);

    const normalizedTurns = normalizeTurnOrder(safeMessages);
    const baseContents = normalizedTurns.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const isWebSearchEnabled = Boolean(config?.enableWebSearch && config?.responseMimeType !== "application/json");
    const lastUserText = String(normalizedTurns[normalizedTurns.length - 1]?.content || "");
    const backupSearchPromise = isWebSearchEnabled
      ? runWebSearchAndFetchBackup(lastUserText)
      : null;

    const executeGeminiGenerate = async (
      targetModel: string,
      allowNativeSearch: boolean = true,
      includeUrlContext: boolean = true
    ) => {
      const ai = createGeminiClient(finalKey);
      const isGemma = targetModel.startsWith("gemma-");
      const canUseNativeTool = isWebSearchEnabled && allowNativeSearch && !isGemma;

      let effectiveSystemInstruction = baseSystemInstruction;
      let fallbackSearchData: { results: WebSearchResult[]; query: string; fetchedPages: FetchedWebPage[] } | null = null;

      if (isWebSearchEnabled) {
        if (canUseNativeTool) {
          effectiveSystemInstruction = appendNativeGoogleSearchDirective(baseSystemInstruction);
        } else if (backupSearchPromise) {
          fallbackSearchData = await backupSearchPromise;
          effectiveSystemInstruction = appendWebSearchToGeminiSystem(
            baseSystemInstruction,
            fallbackSearchData.query || lastUserText.slice(0, 100),
            fallbackSearchData.results,
            fallbackSearchData.fetchedPages
          );
        }
      }

      const geminiConfig = buildGeminiConfig(targetModel, effectiveSystemInstruction, config, canUseNativeTool, includeUrlContext);
      const contentsForRun =
        isGemma && effectiveSystemInstruction
          ? [
              { role: "user", parts: [{ text: `${effectiveSystemInstruction}\n\n${baseContents[0]?.parts?.[0]?.text || ""}` }] },
              ...baseContents.slice(1),
            ]
          : baseContents;

      const response = await ai.models.generateContent({
        model: targetModel,
        contents: contentsForRun,
        config: geminiConfig,
      });

      if (!response.candidates?.[0]) throw new Error("Gemini returned no results.");

      const extracted = extractGeminiMetadata(response);
      let finalSources = extracted.sources;
      let finalQueries = extracted.searchQueries;

      if (isWebSearchEnabled && (!finalSources || finalSources.length === 0) && backupSearchPromise) {
        const backup = fallbackSearchData || (await backupSearchPromise);
        if (backup.results.length > 0) {
          finalSources = backup.results;
        }
        if ((!finalQueries || finalQueries.length === 0) && backup.query) {
          finalQueries = [backup.query];
        }
      }

      return {
        content: extracted.content,
        thinking: extracted.thinking,
        sources: finalSources && finalSources.length > 0 ? finalSources : undefined,
        searchQueries: finalQueries && finalQueries.length > 0 ? finalQueries : undefined,
        model: targetModel,
      };
    };

    const usingCustomKey = Boolean(getEnvKey(apiKey));
    const fallbackModel = getGeminiFallbackModel(Boolean(config?.enableWebSearch));
    const safetyLiteModel = "gemini-3.1-flash-lite";
    try {
      const result = await executeGeminiGenerate(requestedModel, true, true);
      return res.json(result);
    } catch (e: any) {
      if (isInvalidApiKeyError(e)) {
        return res.status(401).json({ error: formatGeminiUserError(e, usingCustomKey, "Invalid Gemini API key") });
      }
      if (isWebSearchEnabled) {
        try {
          const noUrlCtxResult = await executeGeminiGenerate(requestedModel, true, false);
          return res.json(noUrlCtxResult);
        } catch {
          // continue to fallback model
        }
      }
      if (requestedModel !== fallbackModel) {
        console.warn(`[Generate] Model ${requestedModel} failed (${e?.message || e}); falling back to ${fallbackModel}`);
        try {
          const fallbackResult = await executeGeminiGenerate(fallbackModel, true, true);
          return res.json(fallbackResult);
        } catch (fallbackErr: any) {
          if (isInvalidApiKeyError(fallbackErr)) {
            return res.status(401).json({ error: formatGeminiUserError(fallbackErr, usingCustomKey, "Invalid Gemini API key") });
          }
          if (isWebSearchEnabled) {
            try {
              const injectedResult = await executeGeminiGenerate(safetyLiteModel, false, false);
              return res.json(injectedResult);
            } catch (injectedErr: any) {
              return res.status(500).json({ error: formatGeminiUserError(injectedErr, usingCustomKey, "Failed to generate content") });
            }
          }
          if (fallbackModel !== safetyLiteModel && requestedModel !== safetyLiteModel) {
            console.warn(`[Generate] Fallback ${fallbackModel} also failed (${fallbackErr?.message || fallbackErr}); trying ${safetyLiteModel}`);
            try {
              const liteResult = await executeGeminiGenerate(safetyLiteModel, true, false);
              return res.json(liteResult);
            } catch (liteErr: any) {
              return res.status(500).json({ error: formatGeminiUserError(liteErr, usingCustomKey, "Failed to generate content") });
            }
          }
          return res.status(500).json({ error: formatGeminiUserError(fallbackErr, usingCustomKey, "Failed to generate content") });
        }
      }
      if (isWebSearchEnabled) {
        console.warn(`[Generate] Native Google Search on ${requestedModel} failed (${e?.message || e}); retrying with injected live web search & fetch on ${safetyLiteModel}`);
        try {
          const injectedResult = await executeGeminiGenerate(safetyLiteModel, false, false);
          return res.json(injectedResult);
        } catch (injectedErr: any) {
          return res.status(500).json({ error: formatGeminiUserError(injectedErr, usingCustomKey, "Failed to generate content") });
        }
      }
      if (requestedModel !== safetyLiteModel) {
        console.warn(`[Generate] Model ${requestedModel} failed (${e?.message || e}); falling back to ${safetyLiteModel}`);
        try {
          const liteResult = await executeGeminiGenerate(safetyLiteModel, true, false);
          return res.json(liteResult);
        } catch (liteErr: any) {
          return res.status(500).json({ error: formatGeminiUserError(liteErr, usingCustomKey, "Failed to generate content") });
        }
      }
      return res.status(500).json({ error: formatGeminiUserError(e, usingCustomKey, "Failed to generate content") });
    }
  });

  // Gemini Text Stream Endpoint (Live Hijri/Gregorian time + native Google Search & URL Context + clean fallback)
  app.post("/api/gemini/stream", async (req, res) => {
    const { apiKey, model, messages, config, prompt, clientTimeZone } = req.body || {};
    const finalKey = getFinalKey(apiKey);
    if (!finalKey) return res.status(401).json({ error: "Gemini API key is missing" });

    const requestedModel = normalizeGeminiModel(model, "text");
    const safeMessages = Array.isArray(messages) ? messages : [{ role: "user", content: String(prompt || "") }];
    const rawSystemInstruction =
      safeMessages
        .filter((m: any) => m.role === "system")
        .map((m: any) => m.content)
        .join("\n\n") || config?.systemInstruction;

    const tz = clientTimeZone || config?.timeZone;
    const baseSystemInstruction = appendLiveDateTimeContext(rawSystemInstruction, tz);

    const normalizedTurns = normalizeTurnOrder(safeMessages);
    const baseContents = normalizedTurns.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const isWebSearchEnabled = Boolean(config?.enableWebSearch && config?.responseMimeType !== "application/json");
    const lastUserText = String(normalizedTurns[normalizedTurns.length - 1]?.content || "");
    const backupSearchPromise = isWebSearchEnabled
      ? runWebSearchAndFetchBackup(lastUserText)
      : null;

    const executeGeminiStream = async (
      targetModel: string,
      allowNativeSearch: boolean = true,
      includeUrlContext: boolean = true
    ) => {
      const ai = createGeminiClient(finalKey);
      const isGemma = targetModel.startsWith("gemma-");
      const canUseNativeTool = isWebSearchEnabled && allowNativeSearch && !isGemma;

      let effectiveSystemInstruction = baseSystemInstruction;
      let fallbackSearchData: { results: WebSearchResult[]; query: string; fetchedPages: FetchedWebPage[] } | null = null;

      if (isWebSearchEnabled) {
        if (canUseNativeTool) {
          effectiveSystemInstruction = appendNativeGoogleSearchDirective(baseSystemInstruction);
        } else if (backupSearchPromise) {
          fallbackSearchData = await backupSearchPromise;
          effectiveSystemInstruction = appendWebSearchToGeminiSystem(
            baseSystemInstruction,
            fallbackSearchData.query || lastUserText.slice(0, 100),
            fallbackSearchData.results,
            fallbackSearchData.fetchedPages
          );
        }
      }

      const geminiConfig = buildGeminiConfig(targetModel, effectiveSystemInstruction, config, canUseNativeTool, includeUrlContext);
      const contentsForRun =
        isGemma && effectiveSystemInstruction
          ? [
              { role: "user", parts: [{ text: `${effectiveSystemInstruction}\n\n${baseContents[0]?.parts?.[0]?.text || ""}` }] },
              ...baseContents.slice(1),
            ]
          : baseContents;

      const responseStream = await ai.models.generateContentStream({
        model: targetModel,
        contents: contentsForRun,
        config: geminiConfig,
      });

      const collectedSources: WebSearchResult[] = fallbackSearchData ? [...fallbackSearchData.results] : [];
      const seenSourceUrls = new Set<string>(collectedSources.map((s) => s.url));
      const collectedQueries = new Set<string>(fallbackSearchData?.query ? [fallbackSearchData.query] : []);

      for await (const chunk of responseStream) {
        if (!res.headersSent) {
          res.setHeader("Content-Type", "text/event-stream");
          res.setHeader("Cache-Control", "no-cache");
          res.setHeader("Connection", "keep-alive");
          res.write(`data: ${JSON.stringify({ model: targetModel })}\n\n`);
        }

        const candidate = chunk?.candidates?.[0];
        const parts = candidate?.content?.parts || [];

        if (parts.length > 0) {
          for (const part of parts) {
            if (!part?.text) continue;
            if (part.thought) {
              res.write(`data: ${JSON.stringify({ thinking: part.text })}\n\n`);
            } else {
              res.write(`data: ${JSON.stringify({ text: part.text })}\n\n`);
            }
          }
        } else if (chunk?.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }

        const gChunks = candidate?.groundingMetadata?.groundingChunks;
        if (Array.isArray(gChunks)) {
          for (const gc of gChunks) {
            const uri = gc?.web?.uri;
            if (uri && isSafePublicHttpUrlString(uri) && !seenSourceUrls.has(uri)) {
              seenSourceUrls.add(uri);
              collectedSources.push({ title: gc?.web?.title || uri, url: uri, snippet: "" });
            }
          }
        }

        const urlMetaList = candidate?.urlContextMetadata?.urlMetadata;
        if (Array.isArray(urlMetaList)) {
          for (const um of urlMetaList) {
            const uri = um?.retrievedUrl;
            if (uri && isSafePublicHttpUrlString(uri) && !seenSourceUrls.has(uri)) {
              seenSourceUrls.add(uri);
              collectedSources.push({
                title: (() => {
                  try {
                    return new URL(uri).hostname;
                  } catch {
                    return uri;
                  }
                })(),
                url: uri,
                snippet: "تم جلب محتوى الصفحة عبر أداة Web Fetch",
              });
            }
          }
        }

        const queries = candidate?.groundingMetadata?.webSearchQueries;
        if (Array.isArray(queries)) {
          queries.forEach((q: string) => q && collectedQueries.add(q));
        }
      }

      if (!res.headersSent) {
        throw new Error("Stream ended without receiving any chunks");
      }

      if (isWebSearchEnabled && collectedSources.length === 0 && backupSearchPromise) {
        const backup = fallbackSearchData || (await backupSearchPromise);
        for (const item of backup.results) {
          if (item.url && isSafePublicHttpUrlString(item.url) && !seenSourceUrls.has(item.url)) {
            seenSourceUrls.add(item.url);
            collectedSources.push(item);
          }
        }
        if (collectedQueries.size === 0 && backup.query) {
          collectedQueries.add(backup.query);
        }
      }

      res.write(
        `data: ${JSON.stringify({
          sources: collectedSources.length > 0 ? collectedSources : undefined,
          searchQueries: collectedQueries.size > 0 ? Array.from(collectedQueries) : undefined,
          model: targetModel,
        })}\n\n`
      );
      res.write("data: [DONE]\n\n");
      res.end();
    };

    const usingCustomKey = Boolean(getEnvKey(apiKey));
    const fallbackModel = getGeminiFallbackModel(Boolean(config?.enableWebSearch));
    const safetyLiteModel = "gemini-3.1-flash-lite";
    const sendStreamError = (err: any) => {
      const errMsg = formatGeminiUserError(err, usingCustomKey, "Stream failed");
      const status = isInvalidApiKeyError(err) ? 401 : 500;
      if (!res.headersSent) {
        return res.status(status).json({ error: errMsg });
      }
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
      }
    };

    try {
      await executeGeminiStream(requestedModel, true, true);
    } catch (e: any) {
      if (res.headersSent || isInvalidApiKeyError(e)) {
        return sendStreamError(e);
      }
      if (isWebSearchEnabled) {
        try {
          await executeGeminiStream(requestedModel, true, false);
          return;
        } catch (noUrlCtxErr: any) {
          if (res.headersSent || isInvalidApiKeyError(noUrlCtxErr)) {
            return sendStreamError(noUrlCtxErr);
          }
        }
      }
      if (requestedModel !== fallbackModel) {
        console.warn(`[Stream] Model ${requestedModel} failed (${e?.message || e}); falling back to ${fallbackModel}`);
        try {
          await executeGeminiStream(fallbackModel, true, true);
          return;
        } catch (fallbackErr: any) {
          if (res.headersSent || isInvalidApiKeyError(fallbackErr)) {
            return sendStreamError(fallbackErr);
          }
          if (isWebSearchEnabled) {
            try {
              await executeGeminiStream(safetyLiteModel, false, false);
              return;
            } catch (injectedErr: any) {
              return sendStreamError(injectedErr);
            }
          }
          if (fallbackModel !== safetyLiteModel && requestedModel !== safetyLiteModel) {
            console.warn(`[Stream] Fallback ${fallbackModel} failed (${fallbackErr?.message || fallbackErr}); trying ${safetyLiteModel}`);
            try {
              await executeGeminiStream(safetyLiteModel, true, false);
              return;
            } catch (liteErr: any) {
              return sendStreamError(liteErr);
            }
          }
          return sendStreamError(fallbackErr);
        }
      }
      if (isWebSearchEnabled) {
        console.warn(`[Stream] Native Google Search on ${requestedModel} failed (${e?.message || e}); retrying with injected live web search & fetch on ${safetyLiteModel}`);
        try {
          await executeGeminiStream(safetyLiteModel, false, false);
          return;
        } catch (injectedErr: any) {
          return sendStreamError(injectedErr);
        }
      }
      if (requestedModel !== safetyLiteModel) {
        console.warn(`[Stream] Model ${requestedModel} failed (${e?.message || e}); falling back to ${safetyLiteModel}`);
        try {
          await executeGeminiStream(safetyLiteModel, true, false);
          return;
        } catch (liteErr: any) {
          return sendStreamError(liteErr);
        }
      }
      return sendStreamError(e);
    }
  });

  // Gemini Image Generation Endpoint (Fast single-step generation)
  app.post("/api/gemini/image", async (req, res) => {
    const { apiKey, prompt, config } = req.body || {};
    const finalKey = getFinalKey(apiKey);
    const arabicSummary = typeof prompt === "string" ? prompt.substring(0, 35) : "";

    const rawPromptStr = typeof prompt === "string" ? prompt.trim() : "";
    const safetyKeywords = ", no text, no letters, no human faces, no living beings, no animals, safe peaceful spiritual islamic art representation, high quality, 4k";
    let finalVisualPrompt = rawPromptStr || "Peaceful Islamic geometric art";
    if (!finalVisualPrompt.toLowerCase().includes("no text")) {
      finalVisualPrompt += safetyKeywords;
    }
    if (finalVisualPrompt.length > 500) {
      finalVisualPrompt = finalVisualPrompt.substring(0, 500);
    }

    if (finalKey) {
      const ai = createGeminiClient(finalKey);
      const requestedImageModel =
        config?.model && !DEPRECATED_GEMINI_MODELS.has(config.model)
          ? config.model
          : "gemini-2.5-flash-image";

      try {
        const response = await ai.models.generateContent({
          model: requestedImageModel,
          contents: [{ role: "user", parts: [{ text: finalVisualPrompt }] }],
          config: {
            imageConfig: {
              aspectRatio: config?.aspectRatio || "1:1",
            },
          },
        });

        const part = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
        if (part?.inlineData?.data) {
          return res.json({
            data: `data:image/png;base64,${part.inlineData.data}`,
            enhancedPrompt: finalVisualPrompt,
            arabicSummary,
            modelUsed: requestedImageModel,
          });
        }
      } catch (err: any) {
        console.warn(`[ImageGen-Render] Model ${requestedImageModel} failed:`, err?.message || err);
      }
    }

    // Fallback to Pollinations Flux (explicitly reporting Pollinations Flux as modelUsed)
    try {
      const seed = Math.floor(Math.random() * 1000000);
      const width = config?.aspectRatio === "16:9" ? 1024 : config?.aspectRatio === "9:16" ? 576 : 1024;
      const height = config?.aspectRatio === "16:9" ? 576 : config?.aspectRatio === "9:16" ? 1024 : 1024;
      const cleanPrompt = finalVisualPrompt.replace(/[^a-zA-Z0-9\s,.-]/g, "") || "Peaceful spiritual Islamic geometric art, warm golden light";
      const encodedPrompt = encodeURIComponent(cleanPrompt);
      const pollinationUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${width}&height=${height}&model=flux&seed=${seed}&nologo=true&enhance=true`;

      return res.json({
        data: pollinationUrl,
        enhancedPrompt: finalVisualPrompt,
        arabicSummary,
        modelUsed: "flux",
      });
    } catch (fallbackErr: any) {
      return res.status(500).json({ error: fallbackErr?.message || "فشل توليد الصورة" });
    }
  });

  // Gemini TTS Speech Endpoint (Single-shot execution, no retries)
  app.post("/api/gemini/speech", async (req, res) => {
    const { apiKey, model, text, voiceName, voice } = req.body || {};
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Text is required" });
    }
    const effectiveVoice = String(voiceName || voice || "Zephyr").trim() || "Zephyr";
    const finalKey = getFinalKey(apiKey);
    if (!finalKey) return res.status(401).json({ error: "Gemini API key is missing" });

    const usingCustomKey = Boolean(getEnvKey(apiKey));
    const requestedModel = normalizeGeminiModel(model, "tts");
    const runTts = async (targetModel: string) => {
      const ai = createGeminiClient(finalKey);
      const response = await ai.models.generateContent({
        model: targetModel,
        contents: [{ parts: [{ text }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: effectiveVoice as any },
            },
          },
        },
      });
      const part = response.candidates?.[0]?.content?.parts?.[0];
      if (part?.inlineData?.data) {
        return {
          audioData: part.inlineData.data,
          mimeType: part.inlineData.mimeType,
          model: targetModel,
        };
      }
      throw new Error("No audio data received");
    };

    try {
      return res.json(await runTts(requestedModel));
    } catch (e: any) {
      if (!isInvalidApiKeyError(e) && requestedModel !== "gemini-3.8-flash-lite-tts") {
        try {
          return res.json(await runTts("gemini-3.8-flash-lite-tts"));
        } catch (fallbackErr: any) {
          return res.status(500).json({ error: formatGeminiUserError(fallbackErr, usingCustomKey, "Failed to generate speech") });
        }
      }
      return res.status(isInvalidApiKeyError(e) ? 401 : 500).json({ error: formatGeminiUserError(e, usingCustomKey, "Failed to generate speech") });
    }
  });

  // Gemini Transcribe Endpoint (Single-shot execution on v1beta)
  app.post("/api/gemini/transcribe", async (req, res) => {
    const { apiKey, base64Audio, mimeType } = req.body || {};
    if (!base64Audio || typeof base64Audio !== "string" || !mimeType || typeof mimeType !== "string") {
      return res.status(400).json({ error: "Audio payload and mimeType are required" });
    }
    const finalKey = getFinalKey(apiKey);
    if (!finalKey) return res.status(401).json({ error: "Gemini API key is missing" });

    try {
      const ai = createGeminiClient(finalKey);
      const transcribeModel = "gemini-3-flash-preview";
      const response = await ai.models.generateContent({
        model: transcribeModel,
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Audio,
                mimeType,
              },
            },
            {
              text: "قم بتفريغ هذا المقطع الصوتي إلى نص عربي بدقة. أعد النص فقط بدون أي إضافات أو تعليقات.",
            },
          ],
        },
      });
      return res.json({ text: response.text || "", model: transcribeModel });
    } catch (err: any) {
      return res.status(500).json({ error: extractErrorMessage(err, "Failed to transcribe audio") });
    }
  });

  // Hardened Proxy endpoint for fetching images (SSRF & XSS protected)
  app.get("/api/proxy/image", async (req, res) => {
    const imageUrl = typeof req.query.url === "string" ? req.query.url : "";
    if (!imageUrl) {
      return res.status(400).json({ error: "URL is required" });
    }
    try {
      const { buffer, contentType } = await fetchSafeExternalMedia(imageUrl, "image", 15 * 1024 * 1024);
      res.setHeader("Content-Type", contentType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'");
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(buffer);
    } catch (error: any) {
      const msg = error?.message || "";
      const isClientErr =
        msg.includes("Invalid") ||
        msg.includes("HTTPS") ||
        msg.includes("Blocked") ||
        msg.includes("Disallowed") ||
        msg.includes("credentials");
      return res.status(isClientErr ? 400 : 502).json({
        error: isClientErr ? "Blocked or invalid external image URL" : "Failed to fetch external image",
      });
    }
  });

  // Hardened Proxy endpoint for fetching audio (SSRF & MIME protected)
  app.get("/api/proxy/audio", async (req, res) => {
    const audioUrl = typeof req.query.url === "string" ? req.query.url : "";
    if (!audioUrl) {
      return res.status(400).json({ error: "URL is required" });
    }
    try {
      const { buffer, contentType } = await fetchSafeExternalMedia(audioUrl, "audio", 30 * 1024 * 1024);
      res.setHeader("Content-Type", contentType);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=31536000");
      return res.send(buffer);
    } catch (error: any) {
      const msg = error?.message || "";
      const isClientErr =
        msg.includes("Invalid") ||
        msg.includes("HTTPS") ||
        msg.includes("Blocked") ||
        msg.includes("Disallowed") ||
        msg.includes("credentials");
      return res.status(isClientErr ? 400 : 502).json({
        error: isClientErr ? "Blocked or invalid external audio URL" : "Failed to fetch external audio",
      });
    }
  });

  // Fetch models dynamically from provider source (preserving all models via Set)
  app.post("/api/models/:provider", async (req, res) => {
    const { provider } = req.params;
    const { apiKey } = req.body || {};

    const serverKey =
      provider === "kilo" ? getEnvKey(process.env.KILO_API_KEY) :
      provider === "groq" ? getEnvKey(process.env.GROQ_API_KEY) :
      provider === "openrouter" ? getEnvKey(process.env.OPENROUTER_API_KEY) :
      provider === "mistral" ? getEnvKey(process.env.MISTRAL_API_KEY) :
      provider === "routeway" ? getEnvKey(process.env.ROUTEWAY_API_KEY) :
      provider === "deepseek" ? getEnvKey(process.env.DEEPSEEK_API_KEY) :
      provider === "huggingface" ? getEnvKey(process.env.HF_API_KEY) :
      provider === "gemini" ? getFinalKey(undefined) : "";

    const finalKey = getEnvKey(apiKey) || serverKey;

    if (provider === "pollinations_text" || provider === "pollinations") {
      const isImage = provider === "pollinations";
      const curated = isImage
        ? ["flux", "turbo", "sana"]
        : ["openai", "openai-fast", "deepseek-reasoning", "mistral", "llama", "qwen"];
      const cacheKey = `__${provider}_models_cache`;
      const cacheStore = ((globalThis as any)[cacheKey] ||= { models: null as string[] | null, expiresAt: 0 });
      if (cacheStore.models && Date.now() < cacheStore.expiresAt) {
        return res.status(200).json({ models: cacheStore.models });
      }
      const endpoint = isImage
        ? "https://image.pollinations.ai/models"
        : "https://text.pollinations.ai/models";
      try {
        const resp = await fetch(endpoint, { signal: AbortSignal.timeout(3500) });
        if (resp.ok) {
          const data: any = await resp.json();
          const live = Array.isArray(data)
            ? data.map((m: any) => (typeof m === "string" ? m : m?.name || m?.id)).filter(Boolean)
            : data && typeof data === "object"
              ? Object.keys(data)
              : [];
          const merged = Array.from(new Set([...curated, ...live]));
          cacheStore.models = merged;
          cacheStore.expiresAt = Date.now() + 10 * 60 * 1000;
          return res.status(200).json({ models: merged });
        }
      } catch {
        // Upstream timed out or unreachable — fall back cleanly to curated models
      }
      const fallback = Array.from(new Set(curated));
      cacheStore.models = fallback;
      cacheStore.expiresAt = Date.now() + 10 * 60 * 1000;
      return res.status(200).json({ models: fallback });
    }

    const geminiCuratedAll = [
      "gemini-3-flash-preview",
      "gemini-4-hydrogen",
      "gemini-4-argon",
      "gemini-4-carbon",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
      "gemini-3.1-pro-preview",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash",
      "gemini-1.5-flash",
      "gemini-1.5-pro",
      "gemini-3.8-flash-lite-tts",
      "gemini-3.8-flash-tts",
      "gemini-3.1-flash-tts-preview",
      "gemini-3.5-transcribe",
      "gemini-3.5-flash-audio",
      "gemini-3.1-flash-live",
      "gemini-2.5-flash-image",
      "gemini-3.1-flash-image",
      "imagen-4.0-generate-001",
      "imagen-4.0-ultra-generate-001",
      "imagen-4.0-fast-generate-001",
      "veo-3.1-generate-001",
      "veo-3.1-fast-generate-001",
      "lyria-3-clip-preview",
      "lyria-3-pro-preview",
    ];

    try {
      let models: string[] = [];

      if (provider === "gemini") {
        if (!finalKey) {
          return res.status(200).json({ models: Array.from(new Set(geminiCuratedAll)) });
        }
        try {
          let apiModels: string[] = [];
          let pageToken: string | undefined = undefined;
          do {
            const url = `https://generativelanguage.googleapis.com/v1beta/models${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`;
            const response = await fetch(url, {
              headers: { "x-goog-api-key": finalKey },
              signal: AbortSignal.timeout(10000),
            });
            if (!response.ok) {
              throw new Error(`Gemini API returned status ${response.status}`);
            }
            const data: any = await response.json();
            if (Array.isArray(data.models)) {
              for (const m of data.models) {
                const name = (m.name || "").replace("models/", "");
                if (name && !name.includes("embedding")) {
                  apiModels.push(name);
                }
              }
            }
            pageToken = data.nextPageToken;
          } while (pageToken);

          models = Array.from(new Set([...geminiCuratedAll, ...apiModels]));
        } catch (fetchError: any) {
          console.warn("Falling back to curated Gemini models list:", fetchError?.message || fetchError);
          models = Array.from(new Set(geminiCuratedAll));
        }
      } else if (provider === "kilo") {
        const kiloCurated = [
          "kilo-auto/free",
          "openrouter/free",
          "nvidia/nemotron-3.5-super-vl:free",
          "baidu/ernie-5.5-flash-preview:free",
          "nvidia/nemotron-3.5-lightning:free",
          "cohere/north-mini-code:free",
          "nvidia/nemotron-3-ultra-550b-a55b:free",
          "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
          "liquid/lfm-3-1.7b:free",
          "dots-studio/dots-3-note-preview:free",
          "reflection/beam-free",
          "stealth/glyph-cluster",
        ];
        try {
          const response = await fetch("https://ai-gateway.kilo.ai/api/v1/models", {
            headers: finalKey ? { Authorization: `Bearer ${finalKey}` } : {},
            signal: AbortSignal.timeout(10000),
          });
          if (response.ok) {
            const data: any = await response.json();
            const allIds: string[] = Array.isArray(data.data)
              ? data.data.map((m: any) => m?.id).filter(Boolean)
              : [];
            const freeIds = allIds.filter((id) => id.includes("free") || id.endsWith(":free"));
            models = Array.from(new Set([...kiloCurated, ...freeIds, ...allIds]));
          } else {
            models = Array.from(new Set(kiloCurated));
          }
        } catch (err: any) {
          console.warn("Kilo models fetch fallback:", err?.message || err);
          models = Array.from(new Set(kiloCurated));
        }
      } else if (provider === "openrouter") {
        const openrouterCurated = [
          "nvidia/nemotron-3.5-super-vl:free",
          "baidu/ernie-5.5-flash-preview:free",
          "nvidia/nemotron-3.5-lightning:free",
          "cohere/north-mini-code:free",
          "nvidia/nemotron-3-ultra-550b-a55b:free",
          "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
          "liquid/lfm-3-1.7b:free",
          "dots-studio/dots-3-note-preview:free",
          "openrouter/free",
          "meta-llama/llama-3.3-70b-instruct:free",
          "deepseek/deepseek-r1:free",
          "google/gemini-2.0-flash-exp:free",
          "qwen/qwen-2.5-72b-instruct:free",
        ];
        try {
          const response = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(8000) });
          if (response.ok) {
            const data: any = await response.json();
            const allIds: string[] = Array.isArray(data.data)
              ? data.data.map((m: any) => m?.id).filter(Boolean)
              : [];
            const freeIds = allIds.filter((id) => id.endsWith(":free") || id.includes("free"));
            models = Array.from(new Set([...openrouterCurated, ...freeIds, ...allIds]));
          } else {
            models = Array.from(new Set(openrouterCurated));
          }
        } catch {
          models = Array.from(new Set(openrouterCurated));
        }
      } else if (provider === "routeway") {
        const routewayCurated = [
          "nemotron-3-nano-30b-a3b:free",
          "devstral-2512:free",
          "deepseek-r1:free",
          "llama-3.3-70b-instruct:free",
          "gpt-oss-120b:free",
          "minimax-m2:free",
          "kimi-k2-0905:free",
        ];
        try {
          const response = await fetch("https://api.routeway.ai/v1/models", {
            headers: finalKey ? { Authorization: `Bearer ${finalKey}` } : {},
            signal: AbortSignal.timeout(8000),
          });
          if (response.ok) {
            const data: any = await response.json();
            const allIds: string[] = Array.isArray(data.data)
              ? data.data.map((m: any) => m?.id).filter(Boolean)
              : [];
            const freeIds = allIds.filter((id) => id.endsWith(":free") || id.includes("free"));
            models = Array.from(new Set([...routewayCurated, ...freeIds, ...allIds]));
          } else {
            models = Array.from(new Set(routewayCurated));
          }
        } catch {
          models = Array.from(new Set(routewayCurated));
        }
      } else if (provider === "groq") {
        const groqCurated = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "mixtral-8x7b-32768", "gemma2-9b-it"];
        if (finalKey) {
          try {
            const response = await fetch("https://api.groq.com/openai/v1/models", {
              headers: { Authorization: `Bearer ${finalKey}` },
              signal: AbortSignal.timeout(8000),
            });
            if (response.ok) {
              const data: any = await response.json();
              const liveIds = Array.isArray(data.data) ? data.data.map((m: any) => m?.id).filter(Boolean) : [];
              models = Array.from(new Set([...groqCurated, ...liveIds]));
            } else {
              models = Array.from(new Set(groqCurated));
            }
          } catch {
            models = Array.from(new Set(groqCurated));
          }
        } else {
          models = Array.from(new Set(groqCurated));
        }
      } else if (provider === "mistral") {
        const mistralCurated = ["mistral-large-latest", "mistral-small-latest", "codestral-latest", "open-mistral-nemo"];
        if (finalKey) {
          try {
            const response = await fetch("https://api.mistral.ai/v1/models", {
              headers: { Authorization: `Bearer ${finalKey}` },
              signal: AbortSignal.timeout(8000),
            });
            if (response.ok) {
              const data: any = await response.json();
              const liveIds = Array.isArray(data.data) ? data.data.map((m: any) => m?.id).filter(Boolean) : [];
              models = Array.from(new Set([...mistralCurated, ...liveIds]));
            } else {
              models = Array.from(new Set(mistralCurated));
            }
          } catch {
            models = Array.from(new Set(mistralCurated));
          }
        } else {
          models = Array.from(new Set(mistralCurated));
        }
      } else if (provider === "deepseek") {
        const deepseekCurated = ["deepseek-chat", "deepseek-reasoner"];
        if (finalKey) {
          try {
            const response = await fetch("https://api.deepseek.com/v1/models", {
              headers: { Authorization: `Bearer ${finalKey}` },
              signal: AbortSignal.timeout(8000),
            });
            if (response.ok) {
              const data: any = await response.json();
              const liveIds = Array.isArray(data.data) ? data.data.map((m: any) => m?.id).filter(Boolean) : [];
              models = Array.from(new Set([...deepseekCurated, ...liveIds]));
            } else {
              models = Array.from(new Set(deepseekCurated));
            }
          } catch {
            models = Array.from(new Set(deepseekCurated));
          }
        } else {
          models = Array.from(new Set(deepseekCurated));
        }
      } else if (provider === "huggingface") {
        const curated = [
          "Qwen/Qwen2.5-72B-Instruct:free",
          "Qwen/Qwen2.5-Coder-32B-Instruct:free",
          "deepseek-ai/DeepSeek-R1-Distill-Qwen-32B:free",
          "mistralai/Mistral-7B-Instruct-v0.3:free",
          "HuggingFaceH4/zephyr-7b-beta:free",
          "google/gemma-2-9b-it:free",
          "microsoft/Phi-3.5-mini-instruct:free",
          "Qwen/Qwen3-0.6B:free",
          "Qwen/Qwen3-14B:free",
          "deepseek-ai/DeepSeek-V3.2:free",
          "cohere/north-mini-code:free",
          "nvidia/nemotron-3-ultra-550b-a55b:free",
          "baidu/ernie-5.5-flash-preview:free",
          "dots-studio/dots-3-note-preview:free",
          "nvidia/nemotron-3.5-lightning:free",
          "liquid/lfm-3-1.7b:free",
          "particle-ai/particle-1:free",
          "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
          "Qwen/Qwen2.5-72B-Instruct",
          "meta-llama/Llama-3.3-70B-Instruct",
          "deepseek-ai/DeepSeek-R1-Distill-Qwen-32B",
          "mistralai/Mistral-7B-Instruct-v0.3",
        ];
        try {
          const [routerRes, hfRes] = await Promise.allSettled([
            fetch("https://router.huggingface.co/v1/models", { signal: AbortSignal.timeout(8000) }),
            fetch("https://huggingface.co/api/models?pipeline_tag=text-generation&sort=downloads&direction=-1&limit=100", { signal: AbortSignal.timeout(8000) }),
          ]);
          const routerIds: string[] = [];
          if (routerRes.status === "fulfilled" && routerRes.value.ok) {
            const routerData: any = await routerRes.value.json();
            if (Array.isArray(routerData.data)) {
              for (const m of routerData.data) {
                if (m?.id) {
                  routerIds.push(`${m.id}:free`);
                  routerIds.push(m.id);
                }
              }
            }
          }
          const liveHf: string[] = [];
          if (hfRes.status === "fulfilled" && hfRes.value.ok) {
            const hfData: any = await hfRes.value.json();
            if (Array.isArray(hfData)) {
              for (const m of hfData) {
                if (m?.id) liveHf.push(m.id);
              }
            }
          }
          models = Array.from(new Set([...curated, ...routerIds, ...liveHf]));
        } catch {
          models = Array.from(new Set(curated));
        }
      } else {
        return res.status(400).json({ error: "المزود غير مدعوم للتحديث التلقائي" });
      }

      models = Array.from(new Set(models.filter((m) => !!m && !DEPRECATED_GEMINI_MODELS.has(m))));

      if (models.length === 0) {
        throw new Error("لم يتم العثور على أي نماذج نشطة للمزود");
      }

      res.status(200).json({ models });
    } catch (error: any) {
      console.error(`Error fetching models for ${provider}:`, error?.message || error);
      res.status(500).json({ error: "فشل جلب النماذج من المصدر" });
    }
  });

  // Helper to invoke OpenAI-compatible / Pollinations / HuggingFace chat endpoint cleanly
  async function callOpenAICompatible(
    fullURL: string,
    headers: Record<string, string>,
    payload: any,
    timeoutMs: number = 15000
  ): Promise<{ ok: boolean; status: number; data: any }> {
    const response = await fetch(fullURL, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const responseText = await response.text();
    let data: any;
    try {
      data = JSON.parse(responseText);
    } catch {
      if (response.ok && responseText.trim()) {
        data = {
          model: payload.model,
          choices: [{ message: { role: "assistant", content: responseText.trim() } }],
        };
      } else {
        return {
          ok: false,
          status: response.status || 502,
          data: {
            error: { message: `استجابة غير صالحة من المزود (Invalid JSON). الحالة: ${response.status}` },
            rawResponse: responseText.substring(0, 500),
          },
        };
      }
    }

    const hasContent =
      !!data?.choices?.[0]?.message?.content ||
      !!data?.choices?.[0]?.message?.reasoning_content ||
      !!data?.choices?.[0]?.message?.reasoning ||
      !!data?.data?.[0]?.url;

    return { ok: response.ok && !data?.error && hasContent, status: response.status, data };
  }

  // Single-shot Proxy Runner with accurate reporting of the actual model that responded
  async function callWithFreeGatewayFallback(
    provider: string,
    fullURL: string,
    headers: Record<string, string>,
    payload: any,
    hasDedicatedKey: boolean,
    requiresWebSearch: boolean = false
  ): Promise<{ ok: boolean; status: number; data: any }> {
    const requestedModel = String(payload.model || "").trim();

    // 1. If provider is pollinations_text, execute directly once and report the actual model returned
    if (provider === "pollinations_text") {
      const pollModel = requestedModel || "openai-fast";
      try {
        const pollRes = await callOpenAICompatible(
          fullURL,
          headers,
          { ...payload, model: pollModel },
          18000
        );
        if (pollRes.ok) {
          pollRes.data.model = String(pollRes.data?.model || pollModel);
          return pollRes;
        }
      } catch {
        // fall through to built-in fallback if Pollinations is slow or down
      }
    }

    // 2. If provider has a dedicated API key or is Kilo AI directly, execute the user's selected model once (no retry loop)
    if (hasDedicatedKey || provider === "kilo") {
      const effectivePayload =
        provider === "huggingface" && hasDedicatedKey && typeof payload.model === "string"
          ? { ...payload, model: payload.model.replace(/:free$/i, "") }
          : payload;
      try {
        const directRes = await callOpenAICompatible(fullURL, headers, effectivePayload, hasDedicatedKey ? 35000 : 16000);
        if (directRes.ok) {
          directRes.data.model = String(directRes.data?.model || effectivePayload.model || requestedModel);
          return directRes;
        }
        if (hasDedicatedKey) {
          return directRes;
        }
      } catch (err: any) {
        if (hasDedicatedKey) {
          return {
            ok: false,
            status: 502,
            data: { error: { message: err?.message || `فشل الاتصال بالنموذج ${requestedModel}` } },
          };
        }
      }
    }

    // 3. Verified free models on Kilo gateway when selected on OpenRouter / HF without key
    if (VERIFIED_FREE_GATEWAY_MODELS.includes(requestedModel)) {
      const gatewayHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        "HTTP-Referer": headers["HTTP-Referer"] || "https://ai.studio",
        "X-Title": "Midad Al Rahman",
      };
      const kiloEnvKey = getEnvKey(process.env.KILO_API_KEY);
      if (kiloEnvKey) {
        gatewayHeaders["Authorization"] = `Bearer ${kiloEnvKey}`;
      }
      try {
        const gwRes = await callOpenAICompatible(
          "https://ai-gateway.kilo.ai/api/v1/chat/completions",
          gatewayHeaders,
          { ...payload, model: requestedModel },
          14000
        );
        if (gwRes.ok) {
          gwRes.data.model = String(gwRes.data?.model || requestedModel);
          return gwRes;
        }
      } catch {
        // fall through to built-in fallback
      }
    }

    // 4. Single-shot fast built-in Gemini fallback when no external key is set — strictly reports the ACTUAL fallback model name
    const builtInGeminiKey = getFinalKey(undefined);
    if (builtInGeminiKey && Array.isArray(payload.messages)) {
      const sysText = payload.messages
        .filter((m: any) => m.role === "system")
        .map((m: any) => m.content)
        .join("\n\n");
      const chatMsgs = normalizeTurnOrder(payload.messages);
      const contents = chatMsgs.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

      const fallbackGeminiModel = getGeminiFallbackModel(requiresWebSearch);
      const runGeminiFallback = async (withNativeGoogleSearch: boolean, includeUrlContext: boolean = true) => {
        const ai = createGeminiClient(builtInGeminiKey);
        const fallbackConfig: any = {};
        if (sysText) {
          fallbackConfig.systemInstruction = withNativeGoogleSearch
            ? appendNativeGoogleSearchDirective(sysText)
            : sysText;
        } else if (withNativeGoogleSearch) {
          fallbackConfig.systemInstruction = appendNativeGoogleSearchDirective(undefined);
        }
        if (withNativeGoogleSearch) {
          fallbackConfig.tools = includeUrlContext
            ? [{ googleSearch: {} }, { urlContext: {} }]
            : [{ googleSearch: {} }];
        }
        const gResp = await ai.models.generateContent({
          model: fallbackGeminiModel,
          contents,
          config: Object.keys(fallbackConfig).length > 0 ? fallbackConfig : undefined,
        });
        const meta = extractGeminiMetadata(gResp);
        const replyText = meta.content || gResp.text;
        if (!replyText) return null;
        return {
          ok: true,
          status: 200,
          data: {
            model: fallbackGeminiModel,
            choices: [{ message: { role: "assistant", content: replyText } }],
            _fallbackSources: meta.sources,
            _fallbackQueries: meta.searchQueries,
          },
        };
      };

      try {
        const resWithTool = await runGeminiFallback(requiresWebSearch, true);
        if (resWithTool) return resWithTool;
      } catch (err: any) {
        if (requiresWebSearch) {
          try {
            const resSearchOnly = await runGeminiFallback(true, false);
            if (resSearchOnly) return resSearchOnly;
          } catch {
            // fall through to injected-only fallback below
          }
        }
        console.warn(`[Proxy-Fallback] Built-in ${fallbackGeminiModel} (nativeSearch=${requiresWebSearch}) failed:`, err?.message || err);
        if (requiresWebSearch) {
          try {
            // Retry same fallback model using the live web search context already injected into workingMessages
            const resInjectedOnly = await runGeminiFallback(false);
            if (resInjectedOnly) return resInjectedOnly;
          } catch (injectedErr: any) {
            console.warn(`[Proxy-Fallback] Built-in ${fallbackGeminiModel} (injected search) also failed:`, injectedErr?.message || injectedErr);
          }
        }
      }
    }

    // 5. Keyless Kilo fallback when built-in Gemini key is missing or quota-exhausted — strictly reports actual model returned
    try {
      const kiloFallbackModel = "cohere/north-mini-code:free";
      const gwRes = await callOpenAICompatible(
        "https://ai-gateway.kilo.ai/api/v1/chat/completions",
        {
          "Content-Type": "application/json",
          "HTTP-Referer": headers["HTTP-Referer"] || "https://ai.studio",
          "X-Title": "Midad Al Rahman",
        },
        { ...payload, model: kiloFallbackModel },
        15000
      );
      if (gwRes.ok) {
        gwRes.data.model = String(gwRes.data?.model || kiloFallbackModel);
        return gwRes;
      }
    } catch {
      // failed
    }

    return {
      ok: false,
      status: 502,
      data: { error: { message: `تعذر الاتصال بالنموذج ${requestedModel}` } },
    };
  }

  // Genuine Proxy endpoint with Live Hijri/Gregorian Time, Real Live Web Search + Web Fetch, Deep Thinking & Strict SSRF Allowlist
  app.post("/api/proxy/:provider", async (req, res) => {
    const { provider } = req.params;
    const { baseURL, apiKey, endpoint, enableWebSearch, enableDeepThinking, searchQuery, clientTimeZone, ...upstreamBody } = req.body || {};

    const canonicalBaseURL = PROVIDER_BASE_URLS[provider];
    if (!canonicalBaseURL) {
      return res.status(400).json({ error: { message: `المزود "${provider}" غير مدعوم أو غير مسموح به.` } });
    }

    if (baseURL !== undefined) {
      try {
        const providedOrigin = new URL(String(baseURL)).origin;
        const expectedOrigin = new URL(canonicalBaseURL).origin;
        if (providedOrigin !== expectedOrigin) {
          return res.status(400).json({ error: { message: "عنوان المزود (baseURL) غير مطابق للنطاق الموثوق للمزود." } });
        }
      } catch {
        return res.status(400).json({ error: { message: "عنوان المزود (baseURL) غير صالح." } });
      }
    }

    const serverKey =
      provider === "kilo" ? getEnvKey(process.env.KILO_API_KEY) :
      provider === "groq" ? getEnvKey(process.env.GROQ_API_KEY) :
      provider === "openrouter" ? getEnvKey(process.env.OPENROUTER_API_KEY) :
      provider === "mistral" ? getEnvKey(process.env.MISTRAL_API_KEY) :
      provider === "routeway" ? getEnvKey(process.env.ROUTEWAY_API_KEY) :
      provider === "deepseek" ? getEnvKey(process.env.DEEPSEEK_API_KEY) :
      provider === "huggingface" ? getEnvKey(process.env.HF_API_KEY) : undefined;

    const finalKey = getEnvKey(apiKey) || serverKey;
    const hasDedicatedKey = !!finalKey;

    try {
      const isImageRequest = !!upstreamBody.prompt && !upstreamBody.messages;
      const defaultEndpoint = isImageRequest ? "/images/generations" : "/chat/completions";
      const requestedEndpoint = typeof endpoint === "string" && endpoint.trim() ? endpoint.trim() : defaultEndpoint;

      if (!ALLOWED_PROXY_ENDPOINTS.has(requestedEndpoint)) {
        return res.status(400).json({ error: { message: "نقطة النهاية (endpoint) غير مسموح بها." } });
      }

      const fullURL =
        provider === "pollinations_text"
          ? canonicalBaseURL
          : `${canonicalBaseURL.replace(/\/$/, "")}${requestedEndpoint}`;

      let safeReferer = "https://ai.studio";
      const rawRefHeader = (req.headers.origin as string) || (req.headers.referer as string);
      if (rawRefHeader) {
        try {
          safeReferer = new URL(rawRefHeader).origin;
        } catch {
          safeReferer = "https://ai.studio";
        }
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "HTTP-Referer": safeReferer,
        "X-Title": "Midad Al Rahman",
      };
      if (finalKey) {
        headers["Authorization"] = `Bearer ${finalKey}`;
      }

      if (isImageRequest || !Array.isArray(upstreamBody.messages)) {
        const upstream = await callOpenAICompatible(fullURL, headers, upstreamBody);
        return res.status(upstream.status).json(upstream.data);
      }

      // Normalize turn order & inject authoritative live Gregorian + Hijri time on EVERY request
      const rawSystemParts = upstreamBody.messages
        .filter((m: any) => m?.role === "system" && typeof m.content === "string")
        .map((m: any) => m.content.trim())
        .filter(Boolean);
      const liveSystemContent = appendLiveDateTimeContext(rawSystemParts.join("\n\n"), clientTimeZone);
      const normalizedTurns = normalizeTurnOrder(upstreamBody.messages);

      const workingMessages: any[] = provider === "routeway"
        ? [
            { role: normalizedTurns[0].role, content: `${liveSystemContent}\n\n${normalizedTurns[0].content}` },
            ...normalizedTurns.slice(1).map((m) => ({ ...m })),
          ]
        : [
            { role: "system", content: liveSystemContent },
            ...normalizedTurns.map((m) => ({ ...m })),
          ];

      let webSources: WebSearchResult[] = [];
      let searchQueries: string[] = [];
      let fetchedPages: FetchedWebPage[] = [];
      let webSearchContextBlock = "";

      const lastUserMsg = [...workingMessages].reverse().find((m) => m.role === "user");
      const rawUserText = typeof lastUserMsg?.content === "string" ? lastUserMsg.content : "";

      // Step 1: Real Live Web Search + SSRF-safe Web Fetch ONLY if enableWebSearch is explicitly true
      if (enableWebSearch) {
        const queryToUse = typeof searchQuery === "string" && searchQuery.trim() ? searchQuery : rawUserText;
        console.log(`[Proxy-WebSearch+Fetch] Executing live web search & fetch for ${provider}: "${queryToUse.slice(0, 80)}"`);
        const backupOutcome = await runWebSearchAndFetchBackup(queryToUse);
        if (backupOutcome.query) searchQueries.push(backupOutcome.query);
        webSources = backupOutcome.results;
        fetchedPages = backupOutcome.fetchedPages;

        const ctxBlocks: string[] = [];
        if (webSources.length > 0) {
          const formattedSources = webSources
            .slice(0, 6)
            .map((s, idx) => `[${idx + 1}] ${s.title}\nالرابط: ${s.url}\nالملخص: ${(s.snippet || "—").slice(0, 220)}`)
            .join("\n\n");
          ctxBlocks.push(`=== نتائج بحث الويب الحية (Web Search) للاستعلام: "${backupOutcome.query}" ===\n${formattedSources}`);
        }
        if (fetchedPages.length > 0) {
          const formattedPages = fetchedPages
            .map((p, idx) => `[صفحة مجلوبة ${idx + 1}] ${p.title}\nالرابط: ${p.url}\nالمحتوى:\n${p.excerpt}`)
            .join("\n\n---\n\n");
          ctxBlocks.push(`=== محتوى الصفحات المجلوبة (Web Fetch) ===\n${formattedPages}`);
        }

        if (ctxBlocks.length > 0) {
          webSearchContextBlock =
            `\n\n${ctxBlocks.join("\n\n")}\n\n` +
            `=== تعليمات صارمة ===\n` +
            `- استخدم نتائج البحث الحية ومحتوى الصفحات المجلوبة أعلاه لتدقيق المعلومات والوقائع.\n` +
            `- وثّق إجابتك بروابط المصادر الفعلية بصيغة Markdown مثل [اسم المصدر](الرابط) ولا تخترع أي رابط غير موجود أعلاه.\n`;
        } else {
          webSearchContextBlock =
            `\n\n[ملاحظة بحث الويب: تم إجراء بحث حي عن "${backupOutcome.query}" ولم يُعثر على نتائج إضافية مطابقة؛ أجب بأمانة ودقة علمية دون اختلاق مصادر.]\n`;
        }

        const injectContext = (msg: any, addition: string) => ({
          ...msg,
          content: `${typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content)}${addition}`,
        });

        const sysIdx = workingMessages.findIndex((m) => m.role === "system");
        if (provider !== "routeway" && sysIdx !== -1) {
          workingMessages[sysIdx] = injectContext(workingMessages[sysIdx], webSearchContextBlock);
        } else {
          const lastUIdx = workingMessages.map((m) => m.role).lastIndexOf("user");
          if (lastUIdx !== -1) {
            workingMessages[lastUIdx] = injectContext(workingMessages[lastUIdx], webSearchContextBlock);
          }
        }
      }

      // Ensure generous max_tokens when deep thinking or web search is active
      const baseMaxTokens = Number(upstreamBody.max_tokens) || 0;
      if ((enableDeepThinking || enableWebSearch) && baseMaxTokens > 0 && baseMaxTokens < 2048) {
        upstreamBody.max_tokens = 2048;
      }

      // Step 2: Deep Thinking Orchestration ONLY if enableDeepThinking is explicitly true
      let thinkingTrace = "";
      if (enableDeepThinking && upstreamBody.response_format?.type !== "json_object") {
        const deepDirective =
          "\n\n[تعليمات إلزامية للتفكير العميق]: ابدأ إجابتك أولاً بوسوم <think>\n...تحليلك المنهجي المفصل وتقييمك للأدلة والمصادر خطوة بخطوة...\n</think> باللغة العربية، ثم اكتب الإجابة النهائية المنظمة بعد وسم الإغلاق </think>.";
        const lastUIdx = workingMessages.map((m) => m.role).lastIndexOf("user");
        if (lastUIdx !== -1) {
          workingMessages[lastUIdx] = {
            ...workingMessages[lastUIdx],
            content: `${workingMessages[lastUIdx].content}${deepDirective}`,
          };
        }
      }

      const finalUpstream = await callWithFreeGatewayFallback(
        provider,
        fullURL,
        headers,
        {
          ...upstreamBody,
          messages: workingMessages,
        },
        hasDedicatedKey,
        Boolean(enableWebSearch)
      );

      if (!finalUpstream.ok) {
        return res.status(finalUpstream.status || 500).json(finalUpstream.data);
      }

      // Extract any native reasoning_content, reasoning, or <think> tags from response
      const choiceMsg = finalUpstream.data?.choices?.[0]?.message;
      if (choiceMsg && typeof choiceMsg.content === "string") {
        const nativeReasoningField = choiceMsg.reasoning_content || choiceMsg.reasoning || "";
        const extractedFinal = extractThinkingAndContent(choiceMsg.content, nativeReasoningField);
        if (extractedFinal.thinking) {
          thinkingTrace = thinkingTrace
            ? `${thinkingTrace}\n\n${extractedFinal.thinking}`
            : extractedFinal.thinking;
        }
        choiceMsg.content = extractedFinal.content || choiceMsg.content;
      }

      const fallbackSources: WebSearchResult[] = Array.isArray(finalUpstream.data?._fallbackSources)
        ? finalUpstream.data._fallbackSources
        : [];
      const fallbackQueries: string[] = Array.isArray(finalUpstream.data?._fallbackQueries)
        ? finalUpstream.data._fallbackQueries
        : [];

      const mergedSources = fallbackSources.length > 0 ? fallbackSources : webSources;
      const mergedQueries = fallbackQueries.length > 0 ? fallbackQueries : searchQueries;

      const enrichedResponse = {
        ...finalUpstream.data,
        _midadMeta: {
          thinking: enableDeepThinking ? (thinkingTrace || undefined) : undefined,
          sources: enableWebSearch && mergedSources.length > 0 ? mergedSources : undefined,
          searchQueries: enableWebSearch && mergedQueries.length > 0 ? mergedQueries : undefined,
          fetchedUrls: enableWebSearch && fetchedPages.length > 0 ? fetchedPages.map((p) => p.url) : undefined,
          webSearchUsed: !!enableWebSearch,
          webFetchUsed: !!enableWebSearch && fetchedPages.length > 0,
          deepThinkingUsed: !!enableDeepThinking,
        },
      };

      res.status(finalUpstream.status || 200).json(enrichedResponse);
    } catch (error: any) {
      console.error(`Proxy error for ${provider}:`, error?.message || error);
      res.status(500).json({ error: { message: "حدث خطأ داخلي في الخادم أثناء الاتصال بالمزود." } });
    }
  });

  // Catch unknown /api/* routes with JSON 404 before static/SPA fallback
  app.all("/api/*", (req, res) => {
    console.warn(`[API 404] ${req.method} ${req.originalUrl}`);
    return res.status(404).json({ error: "API endpoint not found" });
  });

  const publicPath = path.join(process.cwd(), "public");

  // Explicit disclosure & crawler files (so dotfiles stay denied everywhere else)
  app.get("/.well-known/security.txt", (_req, res) => {
    const secFile = path.join(publicPath, ".well-known", "security.txt");
    if (fs.existsSync(secFile)) {
      return res.type("text/plain; charset=utf-8").sendFile(secFile);
    }
    return res.status(404).end();
  });

  app.get("/robots.txt", (_req, res) => {
    const robotsFile = path.join(publicPath, "robots.txt");
    if (fs.existsSync(robotsFile)) {
      return res.type("text/plain; charset=utf-8").sendFile(robotsFile);
    }
    return res.status(404).end();
  });

  if (fs.existsSync(publicPath)) {
    app.use(express.static(publicPath, { dotfiles: "deny" }));
  }

  // Vite middleware for development, static bundle for production
  if (!isProd) {
    process.env.DISABLE_HMR = "true";
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.get("/@vite/client", async (_req, res, next) => {
      try {
        const result = await vite.transformRequest("/@vite/client");
        if (!result?.code) return next();
        const patched = result.code.replace(
          /async connect\(handlers\)\s*\{[\s\S]*?send\(data\)\s*\{\s*wsTransport\.send\(data\);\s*\}/,
          "async connect() {}, async disconnect() {}, send() {}"
        );
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        return res.send(patched);
      } catch {
        return next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const candidateDist = path.join(process.cwd(), "dist");
    const distPath = fs.existsSync(path.join(candidateDist, "index.html"))
      ? candidateDist
      : process.cwd();
    app.use(
      express.static(distPath, {
        dotfiles: "deny",
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === "index.html" ||
            base === "sw.js" ||
            base === "manifest.webmanifest" ||
            base === "manifest.json" ||
            /^workbox-.*\.js$/.test(base)
          ) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          }
        },
      })
    );
    app.get("/manifest.webmanifest", (_req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      const webmanifestFile = path.join(distPath, "manifest.webmanifest");
      const jsonManifestFile = path.join(publicPath, "manifest.json");
      if (fs.existsSync(webmanifestFile)) {
        res.type("application/manifest+json").sendFile(webmanifestFile);
      } else if (fs.existsSync(jsonManifestFile)) {
        res.type("application/manifest+json").sendFile(jsonManifestFile);
      } else {
        res.status(404).end();
      }
    });
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Global error handler (returns clean JSON instead of HTML stack traces for malformed JSON / oversized bodies)
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err?.status || err?.statusCode || (err?.type === "entity.parse.failed" ? 400 : 500);
    if (status === 413 || err?.type === "entity.too.large") {
      return res.status(413).json({ error: "حجم الطلب يتجاوز الحد الأقصى المسموح به." });
    }
    if (status === 400 && (err instanceof SyntaxError || err?.type === "entity.parse.failed")) {
      return res.status(400).json({ error: "صيغة بيانات JSON غير صالحة." });
    }
    console.error("Unhandled server error:", err?.message || err);
    if (req.path.startsWith("/api")) {
      return res.status(status).json({ error: "حدث خطأ غير متوقع في الخادم." });
    }
    return res.status(status).type("text/plain; charset=utf-8").send("Internal Server Error");
  });

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
