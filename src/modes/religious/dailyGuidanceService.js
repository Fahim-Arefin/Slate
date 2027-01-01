import {
  CURATED_HADITH_REFS,
  CURATED_QURAN_AYAH_NUMBERS,
  FALLBACK_QURAN_AYAHS,
  FALLBACK_SAHIH_HADITHS,
  TRANSLATION_LANGUAGES_BY_CODE,
  findCatalogAyah,
  findCatalogHadith,
} from './guidanceCatalog';
import { translateTextFree } from './guideTranslationService';
import { upsertDailyGuidanceLog } from './religiousApi';

const FETCH_TIMEOUT_MS = 4500;

function hashString(str) {
  let hash = 2166136261;
  const input = String(str || '');
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function pickCandidate(pool, excludeSet, keyFn, seedStr) {
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const fresh = pool.filter((item) => !excludeSet.has(keyFn(item)));
  const candidates = fresh.length > 0 ? fresh : pool;
  const index = hashString(seedStr) % candidates.length;
  return candidates[index];
}

async function fetchJsonWithTimeout(url, timeoutMs = FETCH_TIMEOUT_MS) {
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

function isValidScriptText(text, langCode) {
  const cleaned = String(text || '').trim();
  if (!cleaned || cleaned.length < 3) return false;
  const meta = TRANSLATION_LANGUAGES_BY_CODE[langCode];
  if (!meta?.scriptRegex) return true;
  return meta.scriptRegex.test(cleaned);
}

/**
 * Strips untranslated Arabic chapter/Quranic commentary preambles that occasionally
 * appear at the start of CDN Hadith translations (e.g. ben-bukhari #6114) and tidies
 * excessively repetitive bracketed book references.
 */
export function sanitizeHadithTranslation(text, langCode = 'en') {
  let cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';

  if (langCode === 'bn') {
    const firstBanglaIdx = cleaned.search(/[\u0980-\u09FF]/);
    if (firstBanglaIdx > 12) {
      const prefix = cleaned.slice(0, firstBanglaIdx);
      if (/[\u0600-\u06FF]/.test(prefix)) {
        cleaned = cleaned.slice(firstBanglaIdx).trim();
      }
    }
    cleaned = cleaned.replace(/^[\s:;.,।—–\-)\]]+/, '').trim();
    cleaned = cleaned.replace(/(?:[\u0600-\u06FF\u064B-\u065F\u0670\s:;,.()«»ـ]{45,})/g, ' ').replace(/\s+/g, ' ').trim();
    // If Tawheed/IFB chapter Quranic commentary precedes the numbered Hadith (e.g. "মহান আল্লাহর বাণীঃ ... ৬১১৪. আবূ হুরাইরাহ..."), jump straight to the Hadith itself
    if (/^(?:মহান\s+)?আল্লাহর\s+বাণী/.test(cleaned)) {
      const numMatch = cleaned.match(/[\u09E6-\u09EF]+\.\s+(?=[\u0980-\u09FF])/);
      if (numMatch && typeof numMatch.index === 'number' && numMatch.index > 30) {
        cleaned = cleaned.slice(numMatch.index).trim();
      }
    }
    // Remove repetitive Tawheed/IFB publisher/edition tails in [] or ()
    cleaned = cleaned
      .replace(/\s*[\[(]\s*আধুনিক\s+প্রকাশনী[^\])]*[\])]\s*/g, ' ')
      .replace(/\s*[\[(]\s*ইসলামিক\s+ফাউন্ডেশন[^\])]*[\])]\s*/g, ' ')
      .trim();
  }

  return cleaned;
}

export async function fetchDailyAyah(excludeRefs = [], seedStr = '', langs = ['en', 'bn']) {
  const excludeSet = new Set(excludeRefs.filter(Boolean));
  const fallback =
    pickCandidate(FALLBACK_QURAN_AYAHS, excludeSet, (a) => a.ref, `ayah-fb-${seedStr}`) ||
    FALLBACK_QURAN_AYAHS[0];

  const requestedLangs = Array.from(new Set(['en', 'bn', ...(Array.isArray(langs) ? langs : [])]))
    .filter((c) => TRANSLATION_LANGUAGES_BY_CODE[c]);

  const editionIds = Array.from(
    new Set([
      'quran-uthmani',
      'en.transliteration',
      ...requestedLangs
        .map((code) => TRANSLATION_LANGUAGES_BY_CODE[code].quranEdition)
        .filter(Boolean),
    ]),
  ).join(',');

  const chosenNumber =
    pickCandidate(
      CURATED_QURAN_AYAH_NUMBERS.filter((n) => n !== fallback.globalAyahNumber),
      new Set(),
      (n) => String(n),
      `ayah-api-${seedStr}`,
    ) || fallback.globalAyahNumber;

  if (!chosenNumber || typeof fetch !== 'function') {
    return fallback;
  }

  try {
    const json = await fetchJsonWithTimeout(
      `https://api.alquran.cloud/v1/ayah/${chosenNumber}/editions/${editionIds}`,
    );
    const editions = Array.isArray(json?.data) ? json.data : [];
    const ar = editions.find((e) => e?.edition?.identifier === 'quran-uthmani');
    const en = editions.find((e) => e?.edition?.identifier === 'en.sahih');
    const translitEd = editions.find((e) => e?.edition?.identifier === 'en.transliteration');
    const translitEn = String(translitEd?.text || '').trim();

    const arabic = String(ar?.text || '').trim();
    const english = String(en?.text || '').trim();
    const surahName = String(en?.surah?.englishName || ar?.surah?.englishName || '').trim();
    const surahNum = en?.surah?.number || ar?.surah?.number;
    const ayahNum = en?.numberInSurah || ar?.numberInSurah;
    const ref = surahNum && ayahNum ? `${surahNum}:${ayahNum}` : '';

    if (
      arabic &&
      english &&
      surahName &&
      ref &&
      english.length <= 750 &&
      !excludeSet.has(ref)
    ) {
      const translations = {};
      for (const code of requestedLangs) {
        const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
        if (!meta?.quranEdition) continue;
        const ed = editions.find((e) => e?.edition?.identifier === meta.quranEdition);
        const txt = String(ed?.text || '').trim();
        if (txt && isValidScriptText(txt, code)) {
          translations[code] = txt;
        }
      }

      // Free translation fallback for requested languages without a native AlQuran Cloud edition
      for (const code of requestedLangs) {
        if (code === 'en' || translations[code]) continue;
        const translated = await translateTextFree(english, code);
        if (translated) translations[code] = translated;
      }

      const catalogMatch = findCatalogAyah(ref);
      const revRaw = en?.surah?.revelationType || ar?.surah?.revelationType || '';
      const revelationType = revRaw === 'Meccan' ? 'Makki' : revRaw === 'Medinan' ? 'Madani' : revRaw;

      return {
        ref,
        surah: surahName,
        arabic,
        english,
        source: 'Sahih International',
        translations: {
          ...(catalogMatch?.translations || {}),
          ...translations,
          en: translations.en || english,
        },
        details: {
          revelationType: catalogMatch?.details?.revelationType || revelationType || 'Quranic',
          juz: catalogMatch?.details?.juz || ar?.juz || en?.juz || null,
          page: ar?.page || en?.page || null,
          globalAyahNumber: ar?.number || chosenNumber,
          surahMeaning:
            catalogMatch?.details?.surahMeaning ||
            en?.surah?.englishNameTranslation ||
            ar?.surah?.englishNameTranslation ||
            '',
          theme: catalogMatch?.details?.theme || 'Daily Reflection & Guidance',
          context:
            catalogMatch?.details?.context ||
            `Revealed in ${surahName} (${revelationType || 'Holy Quran'}). Read the surrounding verses to absorb the full flow and context of this message.`,
          importance:
            catalogMatch?.details?.importance ||
            'Pause to reflect on how this verse speaks to your intentions, patience, and daily decisions.',
          ...(translitEn ? { transliterations: { en: translitEn } } : {}),
        },
      };
    }
  } catch {
    // Graceful offline fallback.
  }

  return fallback;
}

export async function fetchDailyHadith(excludeRefs = [], seedStr = '', langs = ['en', 'bn']) {
  const excludeSet = new Set(excludeRefs.filter(Boolean));
  const fallback =
    pickCandidate(
      FALLBACK_SAHIH_HADITHS,
      excludeSet,
      (h) => `${h.collection}:${h.ref}`,
      `hadith-fb-${seedStr}`,
    ) || FALLBACK_SAHIH_HADITHS[0];

  const requestedLangs = Array.from(new Set(['en', 'bn', ...(Array.isArray(langs) ? langs : [])]))
    .filter((c) => TRANSLATION_LANGUAGES_BY_CODE[c]);

  const picked = pickCandidate(
    CURATED_HADITH_REFS,
    excludeSet,
    (h) => `${h.collection}:${h.ref}`,
    `hadith-api-${seedStr}`,
  );

  if (!picked || typeof fetch !== 'function') {
    return fallback;
  }

  const catalogMatch = findCatalogHadith(picked.collection, picked.ref);
  try {
    const base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
    const [engJson, araJson, ...extraResults] = await Promise.all([
      fetchJsonWithTimeout(`${base}/eng-${picked.edition}/${picked.ref}.min.json`),
      fetchJsonWithTimeout(`${base}/ara-${picked.edition}/${picked.ref}.min.json`).catch(() => null),
      ...requestedLangs
        .filter((c) => c !== 'en' && TRANSLATION_LANGUAGES_BY_CODE[c]?.hadithPrefix)
        .map((code) => {
          const prefix = TRANSLATION_LANGUAGES_BY_CODE[code].hadithPrefix;
          return fetchJsonWithTimeout(`${base}/${prefix}-${picked.edition}/${picked.ref}.min.json`)
            .then((data) => ({ code, data }))
            .catch(() => ({ code, data: null }));
        }),
    ]);

    const engEntry = Array.isArray(engJson?.hadiths) ? engJson.hadiths[0] : null;
    const araEntry = Array.isArray(araJson?.hadiths) ? araJson.hadiths[0] : null;

    const english = String(engEntry?.text || '').replace(/\s+/g, ' ').trim();
    const arabic = String(araEntry?.text || '').replace(/\s+/g, ' ').trim();

    if (english && english.length >= 20 && english.length <= 950) {
      const translations = {
        ...(catalogMatch?.translations || {}),
        en: catalogMatch?.translations?.en || english,
      };

      for (const item of extraResults) {
        const entry = Array.isArray(item?.data?.hadiths) ? item.data.hadiths[0] : null;
        const txt = sanitizeHadithTranslation(entry?.text, item.code);
        if (txt && txt.length >= 15 && txt.length <= 1400 && isValidScriptText(txt, item.code)) {
          translations[item.code] = txt;
        }
      }

      // Free translation fallback for Hadith languages without a CDN edition
      for (const code of requestedLangs) {
        if (code === 'en' || translations[code]) continue;
        const translated = await translateTextFree(catalogMatch?.english || english, code);
        if (translated) translations[code] = translated;
      }

      return {
        collection: picked.collection,
        ref: String(picked.ref),
        grade: picked.grade || 'Sahih',
        arabic:
          catalogMatch?.arabic || (arabic && arabic.length <= 1000 ? arabic : ''),
        english: catalogMatch?.english || english,
        translations,
        details: catalogMatch?.details || {
          narrator: 'Recorded in authentic chain',
          bookChapter: picked.collection,
          grade: picked.grade || 'Sahih',
          edition: picked.edition,
          context: `Narrated in ${picked.collection}, Hadith #${picked.ref}.`,
          importance: 'Verified authentic prophetic guidance to reflect on and apply gently today.',
        },
      };
    }
  } catch {
    // Graceful offline fallback.
  }

  return catalogMatch || fallback;
}

export async function fetchExtraTranslationForLog(log, langCode) {
  const meta = TRANSLATION_LANGUAGES_BY_CODE[langCode];
  if (!log || !meta) return { ayahText: null, hadithText: null };

  const results = { ayahText: null, hadithText: null };
  const catalogAyah = findCatalogAyah(log.ayah_ref);
  const catalogHadith = findCatalogHadith(log.hadith_collection, log.hadith_ref);

  // 1. Ayah translation
  if (log.ayah_translations?.[langCode]) {
    results.ayahText = log.ayah_translations[langCode];
  } else if (catalogAyah?.translations?.[langCode]) {
    results.ayahText = catalogAyah.translations[langCode];
  } else if (log.ayah_ref && meta.quranEdition) {
    const refPart = String(log.ayah_ref).split('-')[0].trim();
    const globalRef = log.ayah_details?.globalAyahNumber || catalogAyah?.globalAyahNumber || refPart;
    try {
      const json = await fetchJsonWithTimeout(
        `https://api.alquran.cloud/v1/ayah/${encodeURIComponent(globalRef)}/${meta.quranEdition}`,
      );
      const txt = String(json?.data?.text || '').trim();
      if (txt && isValidScriptText(txt, langCode)) {
        results.ayahText = txt;
      }
    } catch {
      // Fall back to free translation below.
    }
  }
  if (!results.ayahText && log.ayah_english && langCode !== 'en') {
    const translated = await translateTextFree(log.ayah_english, langCode);
    if (translated) results.ayahText = translated;
  }

  // 2. Hadith translation
  if (log.hadith_translations?.[langCode]) {
    results.hadithText = log.hadith_translations[langCode];
  } else if (catalogHadith?.translations?.[langCode]) {
    results.hadithText = catalogHadith.translations[langCode];
  } else if (log.hadith_ref && meta.hadithPrefix) {
    const edition =
      log.hadith_details?.edition ||
      (String(log.hadith_collection || '').toLowerCase().includes('muslim') ? 'muslim' : 'bukhari');
    try {
      const json = await fetchJsonWithTimeout(
        `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${meta.hadithPrefix}-${edition}/${log.hadith_ref}.min.json`,
      );
      const entry = Array.isArray(json?.hadiths) ? json.hadiths[0] : null;
      const txt = sanitizeHadithTranslation(entry?.text, langCode);
      if (txt && txt.length >= 15 && txt.length <= 1400 && isValidScriptText(txt, langCode)) {
        results.hadithText = txt;
      }
    } catch {
      // Fall back to free translation below.
    }
  }
  if (!results.hadithText && log.hadith_english && langCode !== 'en') {
    const translated = await translateTextFree(log.hadith_english, langCode);
    if (translated) results.hadithText = translated;
  }

  return results;
}

export async function ensureTodayGuidance(userId, todayISO, existingLogs = [], langs = ['en', 'bn']) {
  const existing = existingLogs.find((entry) => entry?.log_date === todayISO);
  if (existing) {
    return { row: existing, isNewlyCreated: false };
  }

  const recent = existingLogs.slice(0, 60);
  const excludeAyahRefs = recent.map((l) => l.ayah_ref).filter(Boolean);
  const excludeHadithRefs = recent
    .map((l) => (l.hadith_collection && l.hadith_ref ? `${l.hadith_collection}:${l.hadith_ref}` : ''))
    .filter(Boolean);

  const seed = `${todayISO}-${userId}`;
  const [ayah, hadith] = await Promise.all([
    fetchDailyAyah(excludeAyahRefs, seed, langs),
    fetchDailyHadith(excludeHadithRefs, seed, langs),
  ]);

  const row = await upsertDailyGuidanceLog(userId, {
    log_date: todayISO,
    ayah_arabic: ayah.arabic,
    ayah_english: ayah.english,
    ayah_surah: ayah.surah,
    ayah_ref: ayah.ref,
    ayah_source: ayah.source || 'Sahih International',
    ayah_translations: ayah.translations || { en: ayah.english },
    ayah_details: ayah.details || {},
    hadith_arabic: hadith.arabic,
    hadith_english: hadith.english,
    hadith_collection: hadith.collection,
    hadith_ref: hadith.ref,
    hadith_grade: hadith.grade || 'Sahih',
    hadith_translations: hadith.translations || { en: hadith.english },
    hadith_details: hadith.details || {},
    notified_at: new Date().toISOString(),
  });

  return { row, isNewlyCreated: true };
}

export function maybeFireBrowserNotification(row, enabled = false, userId = '') {
  if (!enabled || !row?.log_date) return false;
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (window.Notification.permission !== 'granted') return false;

  const key = `slate-guidance-notified-${userId || 'anon'}-${row.log_date}`;
  try {
    if (window.localStorage.getItem(key) === '1') {
      return false;
    }
    const body = row.ayah_english
      ? `${row.ayah_surah} (${row.ayah_ref}): "${row.ayah_english.slice(0, 120)}${
          row.ayah_english.length > 120 ? '…' : ''
        }"`
      : 'Your daily Quranic Ayah & authentic Sahih Hadith are ready in your Guidance Vault.';

    new window.Notification("Today's Daily Guidance — Slate", {
      body,
      tag: `slate-guidance-${row.log_date}`,
    });
    window.localStorage.setItem(key, '1');
    return true;
  } catch {
    return false;
  }
}
