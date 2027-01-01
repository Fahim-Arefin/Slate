// Arabic phonetic transliteration / pronunciation helper for Daily Guidance & Guidance Vault.
// Prioritizes curated scholarly transliterations (English & Bengali), then saved API
// transliteration (en.transliteration), and finally falls back to a clean vocalized-Arabic
// phonetic transliterator so every Ayah & Hadith has instant pronunciation in all 6 languages.
import { AYAH_TRANSLITERATIONS, HADITH_TRANSLITERATIONS } from './guidanceTransliterations.js';
import { TRANSLATION_LANGUAGES_BY_CODE } from './languages.js';

export const PRONUNCIATION_LABELS = {
  en: 'English Pronunciation',
  bn: 'বাংলা উচ্চারণ',
  ur: 'اردو تلفظ',
  ar: 'النطق العربي',
  fa: 'تلفظ فارسی',
  id: 'Pelafalan (ID)',
  ms: 'Sebutan (MS)',
  tr: 'Okunuş (TR)',
  fr: 'Prononciation (FR)',
  es: 'Pronunciación (ES)',
  de: 'Aussprache (DE)',
  hi: 'उच्चारण (HI)',
  ru: 'Произношение (RU)',
};

export function getPronunciationLabel(code) {
  if (!code) return 'Pronunciation';
  if (PRONUNCIATION_LABELS[code]) return PRONUNCIATION_LABELS[code];
  const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
  if (meta?.nativeLabel) return `${meta.nativeLabel} Pronunciation`;
  return `${String(code).toUpperCase()} Pronunciation`;
}

const FATHA = '\u064E';
const DAMMA = '\u064F';
const KASRA = '\u0650';
const FATHATAN = '\u064B';
const DAMMATAN = '\u064C';
const KASRATAN = '\u064D';
const SHADDA = '\u0651';
const SUKUN = '\u0652';
const DAGGER_ALIF = '\u0670';
const MADDAH = '\u0653';
const HAMZA_ABOVE = '\u0654';
const HAMZA_BELOW = '\u0655';

const QURAN_ANNOTATION_RE = /[\u06D6-\u06ED\u06DE\u06DD\u08D4-\u08FF]/g;
const SUN_LETTERS = new Set(['ت', 'ث', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ل', 'ن']);

const DIACRITICS = new Set([FATHA, DAMMA, KASRA, FATHATAN, DAMMATAN, KASRATAN, SHADDA, SUKUN, DAGGER_ALIF, MADDAH, HAMZA_ABOVE, HAMZA_BELOW]);

const LATIN_CONSONANTS = {
  'ب': 'b',
  'ت': 't',
  'ث': 'th',
  'ج': 'j',
  'ح': 'h',
  'خ': 'kh',
  'د': 'd',
  'ذ': 'dh',
  'ر': 'r',
  'ز': 'z',
  'س': 's',
  'ش': 'sh',
  'ص': 's',
  'ض': 'd',
  'ط': 't',
  'ظ': 'z',
  'ع': "'",
  'غ': 'gh',
  'ف': 'f',
  'ق': 'q',
  'ك': 'k',
  'ل': 'l',
  'م': 'm',
  'ن': 'n',
  'ه': 'h',
  'و': 'w',
  'ي': 'y',
  'ى': 'a',
  'ة': 'h',
  'ء': "'",
  'أ': "'",
  'إ': "'",
  'ؤ': "'",
  'ئ': "'",
  'ا': '',
  'ٱ': '',
};

const TR_CONSONANTS = {
  ...LATIN_CONSONANTS,
  'ج': 'c',
  'ش': 'ş',
  'ث': 's',
  'ذ': 'z',
  'و': 'v',
};

const FR_CONSONANTS = {
  ...LATIN_CONSONANTS,
  'ش': 'ch',
  'ج': 'dj',
  'ي': 'y',
  'و': 'w',
};

const BN_CONSONANTS = {
  'ب': 'ব',
  'ت': 'ত',
  'ث': 'ছ',
  'ج': 'জ',
  'ح': 'হ',
  'خ': 'খ',
  'د': 'দ',
  'ذ': 'য',
  'ر': 'র',
  'ز': 'য',
  'س': 'স',
  'ش': 'শ',
  'ص': 'স',
  'ض': 'দ',
  'ط': 'ত',
  'ظ': 'য',
  'ع': '‘',
  'غ': 'গ',
  'ف': 'ফ',
  'ق': 'ক্ব',
  'ك': 'ক',
  'ل': 'ল',
  'م': 'ম',
  'ن': 'ন',
  'ه': 'হ',
  'و': 'ও',
  'ي': 'ইয়',
  'ى': 'া',
  'ة': 'হ',
  'ء': '’',
  'أ': '',
  'إ': '',
  'ؤ': '’',
  'ئ': 'য়',
  'ا': '',
  'ٱ': '',
};

const BN_VOWELS = {
  a: 'া',
  aa: 'া',
  i: 'ি',
  ii: 'ী',
  u: 'ু',
  uu: 'ূ',
  an: 'ান',
  in: 'িন',
  un: 'ুন',
};

const BN_INDEP_VOWELS = {
  a: 'আ',
  aa: 'আ',
  i: 'ই',
  ii: 'ঈ',
  u: 'উ',
  uu: 'ঊ',
  an: 'আন',
  in: 'ইন',
  un: 'উন',
};

function cleanArabic(raw) {
  return String(raw || '')
    .replace(QURAN_ANNOTATION_RE, ' ')
    .replace(/[\u0610-\u061A]/g, '')
    .replace(/[،؛؟]/g, ' ')
    .replace(/۝/g, ' ')
    .replace(/[\u0640]/g, '')
    .replace(/[\u06E1\u06DF]/g, SUKUN) // Uthmani sukun variants
    .replace(/\s+/g, ' ')
    .trim();
}

function parseWordTokens(word) {
  const tokens = [];
  for (let i = 0; i < word.length; i += 1) {
    const ch = word[i];
    if (DIACRITICS.has(ch)) continue;
    const token = {
      ch,
      vowel: null,
      shadda: false,
      sukun: false,
      daggerAlif: false,
      maddah: false,
    };
    let j = i + 1;
    while (j < word.length && DIACRITICS.has(word[j])) {
      const mark = word[j];
      if (mark === SHADDA) token.shadda = true;
      else if (mark === SUKUN) token.sukun = true;
      else if (mark === FATHA) token.vowel = 'a';
      else if (mark === KASRA) token.vowel = 'i';
      else if (mark === DAMMA) token.vowel = 'u';
      else if (mark === FATHATAN) token.vowel = 'an';
      else if (mark === KASRATAN) token.vowel = 'in';
      else if (mark === DAMMATAN) token.vowel = 'un';
      else if (mark === DAGGER_ALIF) token.daggerAlif = true;
      else if (mark === MADDAH) token.maddah = true;
      j += 1;
    }
    tokens.push(token);
    i = j - 1;
  }
  return tokens;
}

function isBareConsonant(ch) {
  return ch && !DIACRITICS.has(ch) && ch !== 'ا' && ch !== 'ٱ';
}

function normalizeCommonWord(word, langCode) {
  const stripped = word.replace(/[\u064B-\u065F\u0670]/g, '');
  const isBn = langCode === 'bn';
  const isTr = langCode === 'tr';
  const isFr = langCode === 'fr';
  if (stripped === 'الله' || stripped === 'ٱلله' || stripped === 'اللّه') {
    return isBn ? 'আল্লাহ' : 'Allah';
  }
  if (stripped === 'لله') {
    return isBn ? 'লিল্লাহ' : 'Lillah';
  }
  if (stripped === 'بالله') {
    return isBn ? 'বিল্লাহ' : 'Billah';
  }
  if (stripped === 'والله') {
    return isBn ? 'ওয়াল্লাহ' : 'Wallah';
  }
  if (stripped === 'بسم') {
    return isBn ? 'বিসমি' : isTr ? 'bismi' : isFr ? 'bismi' : 'bismi';
  }
  return null;
}

function transliterateWordLatin(rawWord, langCode = 'en') {
  const special = normalizeCommonWord(rawWord, langCode);
  if (special) return special;

  const map = langCode === 'tr' ? TR_CONSONANTS : langCode === 'fr' ? FR_CONSONANTS : LATIN_CONSONANTS;
  const tokens = parseWordTokens(rawWord);
  if (tokens.length === 0) return '';

  let startIdx = 0;
  let prefix = '';

  // Handle definite article "ال" with sun-letter assimilation
  if (
    tokens.length >= 3 &&
    (tokens[0].ch === 'ا' || tokens[0].ch === 'ٱ') &&
    tokens[1].ch === 'ل' &&
    isBareConsonant(tokens[2].ch)
  ) {
    const third = tokens[2];
    if (SUN_LETTERS.has(third.ch) || third.shadda) {
      const sunSound = map[third.ch] || '';
      prefix = `a${sunSound}-`;
      startIdx = 2;
    } else {
      prefix = 'al-';
      startIdx = 2;
    }
  }

  let out = prefix;
  for (let i = startIdx; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const next = tokens[i + 1];

    // Special maddah alif
    if (tok.ch === 'آ' || (tok.ch === 'ا' && tok.maddah)) {
      out += langCode === 'fr' ? 'â' : 'aa';
      continue;
    }

    // Skip trailing silent alif al-wiqayah after plural waw (e.g., قُولُوا -> qulu)
    if (
      (tok.ch === 'ا' || tok.ch === 'ٱ') &&
      i === tokens.length - 1 &&
      !tok.vowel &&
      tokens[i - 1]?.ch === 'و'
    ) {
      continue;
    }

    // Long vowel alif / alif maqsura after fatha
    if ((tok.ch === 'ا' || tok.ch === 'ٱ' || tok.ch === 'ى') && i > startIdx && !tok.vowel) {
      if (!out.endsWith('a')) {
        out += 'a';
      }
      continue;
    }

    // Long vowel waw after damma
    if (tok.ch === 'و' && !tok.vowel && !tok.shadda && tokens[i - 1]?.vowel === 'u') {
      out = `${out.slice(0, -1)}${langCode === 'fr' ? 'ou' : 'u'}`;
      continue;
    }

    // Long vowel ya after kasra
    if (tok.ch === 'ي' && !tok.vowel && !tok.shadda && tokens[i - 1]?.vowel === 'i') {
      out = `${out.slice(0, -1)}i`;
      continue;
    }

    // Initial alif with vowel
    if ((tok.ch === 'ا' || tok.ch === 'ٱ') && i === startIdx) {
      out += tok.vowel || 'a';
      continue;
    }

    // Taa marbuta at word end
    if (tok.ch === 'ة') {
      if (i === tokens.length - 1 && !tok.vowel) {
        out += 'h';
      } else {
        out += 't';
        if (tok.vowel) out += tok.vowel;
      }
      continue;
    }

    const cons = map[tok.ch] ?? '';
    const skipShaddaDouble = i === startIdx && prefix !== '' && prefix !== 'al-';
    if (tok.shadda && !skipShaddaDouble && cons && cons !== "'") {
      out += cons + cons;
    } else {
      out += cons;
    }

    if (tok.daggerAlif) {
      out += 'a';
    } else if (tok.vowel) {
      // Collapse trailing tanwin alif on fathatan (e.g. يُسْرًا -> yusran)
      if (tok.vowel === 'an' && next && next.ch === 'ا' && i + 1 === tokens.length - 1) {
        out += 'an';
        i += 1;
      } else {
        out += tok.vowel;
      }
    }
  }

  return out
    .replace(/-+/g, '-')
    .replace(/'{2,}/g, "'")
    .replace(/^'$/, '')
    .trim();
}

function transliterateWordBengali(rawWord) {
  const special = normalizeCommonWord(rawWord, 'bn');
  if (special) return special;

  const tokens = parseWordTokens(rawWord);
  if (tokens.length === 0) return '';

  let startIdx = 0;
  let prefix = '';

  if (
    tokens.length >= 3 &&
    (tokens[0].ch === 'ا' || tokens[0].ch === 'ٱ') &&
    tokens[1].ch === 'ل' &&
    isBareConsonant(tokens[2].ch)
  ) {
    const third = tokens[2];
    if (SUN_LETTERS.has(third.ch) || third.shadda) {
      const sunSound = BN_CONSONANTS[third.ch] || '';
      prefix = sunSound ? `আ${sunSound}-` : 'আল-';
      startIdx = 2;
    } else {
      prefix = 'আল-';
      startIdx = 2;
    }
  }

  let out = prefix;
  for (let i = startIdx; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const next = tokens[i + 1];

    if (tok.ch === 'آ' || (tok.ch === 'ا' && tok.maddah)) {
      out += i === startIdx ? 'আ' : 'া';
      continue;
    }

    // Skip trailing silent alif al-wiqayah after plural waw (e.g., قُولُوا -> ক্বূলূ)
    if (
      (tok.ch === 'ا' || tok.ch === 'ٱ') &&
      i === tokens.length - 1 &&
      !tok.vowel &&
      tokens[i - 1]?.ch === 'و'
    ) {
      continue;
    }

    // Elongate previous vowel for alif / alif maqsura
    if ((tok.ch === 'ا' || tok.ch === 'ٱ' || tok.ch === 'ى') && i > startIdx && !tok.vowel) {
      if (out.endsWith('‘') || out.endsWith('’') || out.endsWith('-')) {
        out += 'আ';
      } else if (!out.endsWith('া') && !out.endsWith('আ')) {
        out += 'া';
      }
      continue;
    }

    // Elongate u -> uu
    if (tok.ch === 'و' && !tok.vowel && !tok.shadda && tokens[i - 1]?.vowel === 'u') {
      if (out.endsWith('ু')) out = `${out.slice(0, -1)}ূ`;
      else out += 'ূ';
      continue;
    }

    // Elongate i -> ii
    if (tok.ch === 'ي' && !tok.vowel && !tok.shadda && tokens[i - 1]?.vowel === 'i') {
      if (out.endsWith('ি')) out = `${out.slice(0, -1)}ী`;
      else out += 'ী';
      continue;
    }

    // Initial alif / hamza with vowel
    if ((tok.ch === 'ا' || tok.ch === 'ٱ' || tok.ch === 'أ' || tok.ch === 'إ') && i === startIdx) {
      const vKey = tok.vowel || 'a';
      out += BN_INDEP_VOWELS[vKey] || 'আ';
      continue;
    }

    const cons = BN_CONSONANTS[tok.ch] ?? '';
    if (!cons) {
      if (tok.vowel && !out.endsWith(BN_VOWELS[tok.vowel] || '')) {
        out += BN_VOWELS[tok.vowel] || '';
      }
      continue;
    }

    const skipShaddaDouble = i === startIdx && prefix !== '' && prefix !== 'আল-';
    if (tok.shadda && !skipShaddaDouble && cons !== '‘' && cons !== '’') {
      out += `${cons}্${cons}`;
    } else {
      out += cons;
    }

    if (tok.daggerAlif) {
      out += 'া';
    } else if (tok.vowel) {
      if (tok.vowel === 'an' && next && next.ch === 'ا' && i + 1 === tokens.length - 1) {
        out += 'ান';
        i += 1;
      } else if (tok.vowel !== 'a') {
        out += BN_VOWELS[tok.vowel] || '';
      }
    }
  }

  return out.replace(/-+/g, '-').trim();
}

const PERSO_ARABIC_LANGS = new Set(['ur', 'fa', 'ps', 'sd', 'ug', 'ku']);

export function transliterateArabic(arabicText, langCode = 'en') {
  const cleaned = cleanArabic(arabicText);
  if (!cleaned) return '';

  // For Arabic readers, return clean vocalized Arabic directly.
  if (langCode === 'ar') {
    return cleaned;
  }

  // For Urdu & Perso-Arabic script readers, clean vocalized Arabic/Perso-Arabic script is the most natural pronunciation guide.
  if (PERSO_ARABIC_LANGS.has(langCode)) {
    return cleaned
      .replace(/ٱ/g, 'ا')
      .replace(/ى/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/ة/g, 'ۃ');
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (langCode === 'bn') {
    return words.map(transliterateWordBengali).filter(Boolean).join(' ');
  }

  const joined = words.map((w) => transliterateWordLatin(w, langCode)).filter(Boolean).join(' ');
  return joined ? joined.charAt(0).toUpperCase() + joined.slice(1) : '';
}

export function getGuidancePronunciation({ kind, log, catalogMatch = null, langCode = 'en' }) {
  if (!log || !langCode) return '';
  const isAyah = kind === 'ayah';

  // 1. Curated scholarly transliteration (EN / BN)
  const curated = isAyah
    ? AYAH_TRANSLITERATIONS[log.ayah_ref]
    : HADITH_TRANSLITERATIONS[`${log.hadith_collection}:${log.hadith_ref}`];

  if (curated?.[langCode]) {
    return curated[langCode];
  }

  // 2. Saved API transliteration (e.g., AlQuran Cloud en.transliteration)
  const savedTranslit = isAyah
    ? log.ayah_details?.transliterations?.[langCode]
    : log.hadith_details?.transliterations?.[langCode];

  if (savedTranslit && typeof savedTranslit === 'string' && savedTranslit.trim()) {
    return savedTranslit.trim();
  }

  const arabicText =
    (isAyah ? log.ayah_arabic : log.hadith_arabic) || catalogMatch?.arabic || '';

  if (!arabicText) return '';

  // 3. Algorithmic phonetic fallback
  return transliterateArabic(arabicText, langCode);
}
