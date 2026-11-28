import type { DictionaryMatch, WhitakerMetadata } from "./dictionary-sources";

type ProxyPayload = {
  matches?: unknown;
  error?: unknown;
};

const CACHE_PREFIX = "translation-helper-latin-words-v5:";
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MEMORY_LIMIT = 512;
const STORAGE_LIMIT = 384;
const memoryCache = new Map<string, { expiresAt: number; matches: DictionaryMatch[] }>();
const pending = new Map<string, Promise<DictionaryMatch[]>>();

function remember(word: string, matches: DictionaryMatch[], expiresAt = Date.now() + CACHE_TTL_MS) {
  memoryCache.delete(word);
  memoryCache.set(word, { expiresAt, matches });
  while (memoryCache.size > MEMORY_LIMIT) {
    const oldest = memoryCache.keys().next().value;
    if (oldest === undefined) break;
    memoryCache.delete(oldest);
  }
}

export function normalizeLatinSurface(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLocaleLowerCase()
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/[^a-z]/g, "");
}

/** Deep-link to the actual Whitaker analysis for the clicked Latin form. */
export function latinWordsEntryUrl(surface: string): string | null {
  const word = normalizeLatinSurface(surface);
  return word ? `https://latin-words.com/word/latin/${encodeURIComponent(word)}` : null;
}

function isStringArray(value: unknown) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isWhitakerMetadata(value: unknown): value is WhitakerMetadata {
  if (value === undefined) return true;
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  const stringFields = [
    "partOfSpeech",
    "dictionaryDetails",
    "code",
    "age",
    "area",
    "geography",
    "frequency",
    "dictionarySource",
    "rawEntry",
  ];
  return stringFields.every((field) => candidate[field] === undefined || typeof candidate[field] === "string")
    && (candidate.rawAnalyses === undefined || isStringArray(candidate.rawAnalyses));
}

function isDictionaryMatch(value: unknown): value is DictionaryMatch {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.headword === "string"
    && typeof candidate.definition === "string"
    && typeof candidate.source === "string"
    && (candidate.morphology === undefined || isStringArray(candidate.morphology))
    && isWhitakerMetadata(candidate.whitaker);
}

function normalizeMatches(payload: ProxyPayload) {
  if (!Array.isArray(payload.matches)) return [];
  return payload.matches.filter(isDictionaryMatch);
}

function readPersistentCache(word: string) {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${word}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { expiresAt?: unknown; matches?: unknown };
    if (typeof parsed.expiresAt !== "number" || parsed.expiresAt < Date.now() || !Array.isArray(parsed.matches)) {
      localStorage.removeItem(`${CACHE_PREFIX}${word}`);
      return null;
    }
    const matches = parsed.matches.filter(isDictionaryMatch);
    if (!matches.length) {
      localStorage.removeItem(`${CACHE_PREFIX}${word}`);
      return null;
    }
    return { matches, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function writePersistentCache(word: string, matches: DictionaryMatch[]) {
  if (typeof localStorage === "undefined" || !matches.length) return;
  try {
    // Bound storage to recent successful word lookups, not entire passages.
    const keys: { key: string; expiresAt: number }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(CACHE_PREFIX)) continue;
      try {
        const item = JSON.parse(localStorage.getItem(key) ?? "null");
        keys.push({ key, expiresAt: typeof item?.expiresAt === "number" ? item.expiresAt : 0 });
      } catch { keys.push({ key, expiresAt: 0 }); }
    }
    keys.sort((a,b) => a.expiresAt - b.expiresAt);
    const expired = keys.filter(item => item.expiresAt <= Date.now());
    for (const item of expired) localStorage.removeItem(item.key);
    const live = keys.filter(item => item.expiresAt > Date.now() && item.key !== CACHE_PREFIX + word);
    for (const item of live.slice(0, Math.max(0, live.length - STORAGE_LIMIT + 1))) localStorage.removeItem(item.key);
    localStorage.setItem(`${CACHE_PREFIX}${word}`, JSON.stringify({
      expiresAt: Date.now() + CACHE_TTL_MS,
      matches,
    }));
  } catch {
    // Storage can be unavailable in private/restricted browsing. Lookup still works.
  }
}

async function fetchJson(url: string, apiKey: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);
  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        apikey: apiKey,
      },
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
        ? `: ${payload.error}`
        : "";
      throw new Error(`HTTP ${response.status}${detail}`);
    }
    return payload;
  } finally {
    clearTimeout(timeout);
  }
}

/** Synchronous warm-cache lookup: avoid a loading flash on repeated words. */
export function peekLatinWords(surface: string): DictionaryMatch[] | null {
  const word = normalizeLatinSurface(surface);
  const memory = memoryCache.get(word);
  if (memory && memory.expiresAt > Date.now()) {
    remember(word, memory.matches, memory.expiresAt);
    return memory.matches;
  }
  memoryCache.delete(word);
  const persisted = readPersistentCache(word);
  if (!persisted) return null;
  remember(word, persisted.matches, persisted.expiresAt);
  return persisted.matches;
}

export async function lookupLatinWords(surface: string): Promise<DictionaryMatch[]> {
  const word = normalizeLatinSurface(surface);
  if (!word) return [];
  const cached = peekLatinWords(word);
  if (cached) return cached;
  const existing = pending.get(word);
  if (existing) return existing;
  const request = (async () => {
    const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "");
    const supabaseApiKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
      ?? (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);
    if (!supabaseUrl || !supabaseApiKey) throw new Error("The Whitaker's Words lookup service is not configured.");
    const payload = await fetchJson(`${supabaseUrl}/functions/v1/latin-lookup?word=${encodeURIComponent(word)}&v=5`, supabaseApiKey);
    if (!payload || typeof payload !== "object") throw new Error("Whitaker's Words returned an invalid response.");
    const proxy = payload as ProxyPayload;
    if (typeof proxy.error === "string") throw new Error(proxy.error);
    if (!Array.isArray(proxy.matches) || !proxy.matches.every(isDictionaryMatch)) throw new Error("Whitaker's Words returned an invalid analysis.");
    const matches = normalizeMatches(proxy);
    if (matches.length) {
      remember(word, matches);
      writePersistentCache(word, matches);
    }
    return matches;
  })();
  pending.set(word, request);
  try { return await request; }
  finally { if (pending.get(word) === request) pending.delete(word); }
}
