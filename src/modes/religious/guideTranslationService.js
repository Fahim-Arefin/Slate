// Free cached translation service for Daily Guidance fallback & Prayer Guides multi-language support.
// Primary: Google Translate GTX endpoint (CORS: *). Fallback: MyMemory API (CORS: *).
// Local cache persists under 'slate-rel-trans-v1' (capped at ~1500 entries).
import { useEffect, useState } from 'react';
import { TRANSLATION_LANGUAGES_BY_CODE } from './languages.js';

const CACHE_KEY = 'slate-rel-trans-v1';
const MAX_CACHE_ENTRIES = 1500;
const BATCH_DELAY_MS = 60;
const BATCH_MAX_CHARS = 1600;
const BATCH_SEP = '\n|||\n';

let memoryCache = null;
const failedKeys = new Set();
const listeners = new Set();
const pendingByLang = new Map();
const inFlightKeys = new Set();
let flushTimer = null;
let persistTimer = null;

function loadCache() {
  if (memoryCache) return memoryCache;
  memoryCache = new Map();
  if (typeof window === 'undefined') return memoryCache;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return memoryCache;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'string' && v) {
          memoryCache.set(k, v);
        }
      }
    }
  } catch {
    // Ignore storage read errors.
  }
  return memoryCache;
}

function schedulePersist() {
  if (typeof window === 'undefined' || persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const cache = loadCache();
      while (cache.size > MAX_CACHE_ENTRIES) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
      }
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(cache.entries())));
    } catch {
      // Ignore quota errors.
    }
  }, 400);
}

function cacheKey(langCode, text) {
  return `${langCode}::${String(text || '').trim()}`;
}

function setCached(langCode, text, translated) {
  const cleanText = String(text || '').trim();
  const cleanTranslated = String(translated || '').trim();
  if (!cleanText || !cleanTranslated) return;
  const cache = loadCache();
  const key = cacheKey(langCode, cleanText);
  if (cache.has(key)) cache.delete(key);
  cache.set(key, cleanTranslated);
  schedulePersist();
}

function notifyListeners() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore listener errors.
    }
  }
}

export function subscribeGuideTranslations(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function fetchJsonWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchGtx(text, googleCode, timeoutMs = 5000) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(googleCode)}&dt=t&q=${encodeURIComponent(text)}`;
  const json = await fetchJsonWithTimeout(url, timeoutMs);
  const parts = Array.isArray(json?.[0]) ? json[0] : null;
  if (!parts) return null;
  const combined = parts
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  return combined || null;
}

async function fetchMyMemory(text, googleCode, timeoutMs = 5000) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${encodeURIComponent(googleCode)}`;
  const json = await fetchJsonWithTimeout(url, timeoutMs);
  const translated = String(json?.responseData?.translatedText || '').trim();
  if (!translated || /MYMEMORY WARNING/i.test(translated)) return null;
  return translated;
}

export async function translateTextFree(text, targetLangCode, timeoutMs = 5000) {
  const clean = String(text || '').trim();
  if (!clean || !targetLangCode || targetLangCode === 'en') return clean || null;

  const meta = TRANSLATION_LANGUAGES_BY_CODE[targetLangCode];
  const googleCode = meta?.googleCode || targetLangCode;

  const cache = loadCache();
  const key = cacheKey(targetLangCode, clean);
  if (cache.has(key)) return cache.get(key);
  if (typeof fetch !== 'function') return null;

  try {
    const gtxResult = await fetchGtx(clean, googleCode, timeoutMs);
    if (gtxResult) {
      setCached(targetLangCode, clean, gtxResult);
      return gtxResult;
    }
  } catch {
    // Fall through to MyMemory.
  }

  try {
    const mmResult = await fetchMyMemory(clean, googleCode, timeoutMs);
    if (mmResult) {
      setCached(targetLangCode, clean, mmResult);
      return mmResult;
    }
  } catch {
    // Both providers unavailable.
  }

  return null;
}

export function getCachedGuideTranslation(enText, langCode) {
  const clean = String(enText || '').trim();
  if (!clean || !langCode || langCode === 'en') return clean;
  if (langCode === 'bn') return null; // Curated BN handled directly.
  const cache = loadCache();
  return cache.get(cacheKey(langCode, clean)) || null;
}

async function processBatchChunk(langCode, items) {
  if (!items.length) return;
  const meta = TRANSLATION_LANGUAGES_BY_CODE[langCode];
  const googleCode = meta?.googleCode || langCode;

  if (items.length === 1) {
    const text = items[0];
    const key = cacheKey(langCode, text);
    const result = await translateTextFree(text, langCode);
    inFlightKeys.delete(key);
    if (!result) failedKeys.add(key);
    return;
  }

  const joined = items.join(BATCH_SEP);
  let resolved = false;

  try {
    const translatedJoined = await fetchGtx(joined, googleCode, 6000);
    if (translatedJoined) {
      const parts = translatedJoined.split(/\s*\|\|\|\s*/);
      if (parts.length === items.length) {
        items.forEach((orig, idx) => {
          const t = String(parts[idx] || '').trim();
          const k = cacheKey(langCode, orig);
          if (t) setCached(langCode, orig, t);
          else failedKeys.add(k);
          inFlightKeys.delete(k);
        });
        resolved = true;
      }
    }
  } catch {
    // Fall back to individual translations below.
  }

  if (!resolved) {
    await Promise.all(
      items.map(async (orig) => {
        const k = cacheKey(langCode, orig);
        try {
          const single = await translateTextFree(orig, langCode, 5000);
          if (!single) failedKeys.add(k);
        } catch {
          failedKeys.add(k);
        } finally {
          inFlightKeys.delete(k);
        }
      }),
    );
  }
}

async function flushPendingTranslations() {
  flushTimer = null;
  const snapshot = Array.from(pendingByLang.entries());
  pendingByLang.clear();

  for (const [langCode, setOfTexts] of snapshot) {
    const allTexts = Array.from(setOfTexts);
    const chunks = [];
    let current = [];
    let currentLen = 0;

    for (const text of allTexts) {
      const addLen = text.length + BATCH_SEP.length;
      if (current.length > 0 && currentLen + addLen > BATCH_MAX_CHARS) {
        chunks.push(current);
        current = [text];
        currentLen = text.length;
      } else {
        current.push(text);
        currentLen += addLen;
      }
    }
    if (current.length > 0) chunks.push(current);

    let anyDone = false;
    for (const chunk of chunks) {
      await processBatchChunk(langCode, chunk);
      anyDone = true;
    }
    if (anyDone) notifyListeners();
  }
}

export function requestGuideTranslation(enText, langCode) {
  const clean = String(enText || '').trim();
  if (!clean || !langCode || langCode === 'en' || langCode === 'bn') return;
  if (typeof fetch !== 'function') return;

  const key = cacheKey(langCode, clean);
  if (loadCache().has(key) || inFlightKeys.has(key) || failedKeys.has(key)) return;

  inFlightKeys.add(key);
  let bucket = pendingByLang.get(langCode);
  if (!bucket) {
    bucket = new Set();
    pendingByLang.set(langCode, bucket);
  }
  bucket.add(clean);

  if (!flushTimer) {
    flushTimer = setTimeout(flushPendingTranslations, BATCH_DELAY_MS);
  }
}

/**
 * React hook returning the cached translation for `enText` in `langCode`, or null while loading.
 * Automatically queues a batched free translation request when missing for non-en/bn languages.
 */
export function useGuideTranslation(enText, langCode) {
  const needsFetch = Boolean(
    enText &&
      langCode &&
      langCode !== 'en' &&
      langCode !== 'bn' &&
      typeof String(enText) === 'string',
  );

  const [, setTick] = useState(0);

  useEffect(() => {
    if (!needsFetch) return undefined;
    const cached = getCachedGuideTranslation(enText, langCode);
    if (cached) return undefined;

    const unsub = subscribeGuideTranslations(() => {
      setTick((n) => n + 1);
    });
    requestGuideTranslation(enText, langCode);
    return unsub;
  }, [needsFetch, enText, langCode]);

  if (!needsFetch) return null;
  return getCachedGuideTranslation(enText, langCode);
}
