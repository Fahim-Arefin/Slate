import { CalculationMethod, Coordinates, Madhab, Prayer, PrayerTimes } from 'adhan';

export const PRAYER_LIST = [
  { id: 'fajr', label: 'Fajr', arabic: 'الفجر' },
  { id: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { id: 'asr', label: 'Asr', arabic: 'العصر' },
  { id: 'maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { id: 'isha', label: 'Isha', arabic: 'العشاء' },
];

export const VALID_TRANSLATION_CODES = ['en', 'bn', 'ur', 'id', 'tr', 'fr'];

export const CALCULATION_METHODS = [
  { value: 'Karachi', label: 'University of Islamic Sciences, Karachi' },
  { value: 'MuslimWorldLeague', label: 'Muslim World League (MWL)' },
  { value: 'NorthAmerica', label: 'ISNA (North America)' },
  { value: 'UmmAlQura', label: 'Umm al-Qura University, Makkah' },
  { value: 'Egyptian', label: 'Egyptian General Authority of Survey' },
  { value: 'Dubai', label: 'Dubai (Gulf Region)' },
  { value: 'Qatar', label: 'Qatar' },
  { value: 'Kuwait', label: 'Kuwait' },
  { value: 'Singapore', label: 'MUIS (Singapore / SE Asia)' },
  { value: 'Turkey', label: 'Diyanet (Turkey)' },
  { value: 'Tehran', label: 'Institute of Geophysics, Tehran' },
  { value: 'MoonsightingCommittee', label: 'Moonsighting Committee Worldwide' },
];

export const ALADHAN_METHOD_IDS = {
  Karachi: 1,
  NorthAmerica: 2,
  MuslimWorldLeague: 3,
  UmmAlQura: 4,
  Egyptian: 5,
  Tehran: 7,
  Kuwait: 9,
  Qatar: 10,
  Singapore: 11,
  Turkey: 13,
  MoonsightingCommittee: 15,
  Dubai: 16,
};

export const EXCUSE_QUICK_REASON_GROUPS = [
  {
    id: 'common',
    label: "Common & Shar'i Reasons",
    reasons: [
      'Illness / Health',
      'Travel (Safar)',
      "Valid Shar'i Excuse",
      'Medical / Emergency',
      'Menstruation / Postnatal (Hayd / Nifas)',
      'Overslept (Unintentional)',
      'Forgot / Lost Track of Time',
      'Stuck in Traffic / Commute',
      'Work / Exam / Urgent Meeting',
      'No Suitable Place / Wudu Access',
    ],
  },
  {
    id: 'struggles',
    label: 'Personal Struggles (Honest Self-Check)',
    reasons: [
      'Laziness / Low Motivation',
      "Shaytan's Waswasa / Distraction",
      'Exhaustion / Burnout',
      'Procrastination / Phone Distraction',
    ],
  },
];

export const EXCUSE_QUICK_REASONS = EXCUSE_QUICK_REASON_GROUPS.flatMap((group) => group.reasons);

export const PRAYER_DAILY_TIPS = {
  fajr: [
    {
      sunnah: '2 Sunnah before · 2 Fard',
      tip: 'Praying Fajr on time places you under Allah’s protection for the entire day. The two Sunnah rak’ahs before Fajr are better than the world and everything in it.',
      source: 'Sahih Muslim 657 & 725',
    },
    {
      sunnah: 'Light recitation & calm presence',
      tip: 'The Prophet ﷺ kept the two Sunnah rak’ahs of Fajr light and focused, often reciting Surah Al-Kafirun and Surah Al-Ikhlas to begin the day with pure tawhid.',
      source: 'Sahih Muslim 726',
    },
    {
      sunnah: 'Morning witness of angels',
      tip: 'The angels of the night and day gather together at Fajr prayer. Offering it within its waqt ensures your name is witnessed in good standing.',
      source: 'Sahih al-Bukhari 555 · Quran 17:78',
    },
    {
      sunnah: 'Morning protection (Sayyid al-Istighfar)',
      tip: 'After Fajr, recite morning adhkar and Sayyid al-Istighfar while the world is still quiet—it shields your heart and work throughout the morning.',
      source: 'Sahih al-Bukhari 6306',
    },
    {
      sunnah: 'Two brief Sunnahs before stepping out',
      tip: 'Even when rushed, guard the two Sunnah rak’ahs before Fajr—the Prophet ﷺ was never more consistent with any voluntary prayer than these two.',
      source: 'Sahih al-Bukhari 1169',
    },
    {
      sunnah: 'Brief rest / transition after Sunnah',
      tip: 'Take a calm breath between the Sunnah and Fard of Fajr to settle your heart and renew your intention solely for Allah.',
      source: 'Sahih al-Bukhari 1161',
    },
    {
      sunnah: 'First light of the believer',
      tip: 'Praying Fajr in congregation is equivalent to standing half the night—and beginning your morning with Salah sets a barakah-filled rhythm for every task.',
      source: 'Sahih Muslim 656',
    },
  ],
  dhuhr: [
    {
      sunnah: '4 Sunnah before · 4 Fard · 2 Sunnah after',
      tip: 'Dhuhr is a peaceful mid-day reset when the gates of heaven are opened. Step away from screens for a few minutes to renew your intention.',
      source: 'Sunan at-Tirmidhi 478 (Sahih)',
    },
    {
      sunnah: 'Guard the 4 Sunnah before Dhuhr',
      tip: 'The Prophet ﷺ encouraged offering four Sunnah rak’ahs before Dhuhr—a quiet pause between morning demands and afternoon focus.',
      source: 'Sahih al-Bukhari 1182',
    },
    {
      sunnah: 'Mid-day dua before work resumes',
      tip: 'Because the gates of heaven open after the sun passes zenith, pause right after Dhuhr for a sincere dua asking for barakah in your afternoon.',
      source: 'Sunan at-Tirmidhi 478',
    },
    {
      sunnah: 'Silent recitation for inward reflection',
      tip: 'Dhuhr is prayed silently—use its calm stillness to listen to your own recitation of Al-Fatihah and slow down your breathing.',
      source: 'Sahih al-Bukhari 759',
    },
    {
      sunnah: '2 Sunnah after Fard',
      tip: 'Completing the two Sunnah rak’ahs after Dhuhr seals your mid-day prayer and builds consistency toward the twelve daily Sunnahs.',
      source: 'Sahih Muslim 728',
    },
    {
      sunnah: 'Refreshed wudu & clarity',
      tip: 'Cool water during mid-day wudu washes away fatigue and resets mental tension before returning to study, family, or work.',
      source: 'Sahih Muslim 244',
    },
    {
      sunnah: 'Consistency during busy hours',
      tip: 'The dearest deed to Allah is prayer at its early time. Protecting Dhuhr amid meetings keeps your whole day anchored to Allah.',
      source: 'Sahih al-Bukhari 527',
    },
  ],
  asr: [
    {
      sunnah: '4 optional Sunnah before · 4 Fard',
      tip: 'Guard the middle prayer (Asr) with extra care. Praying Asr on time brings the witnessing of angels and safeguards your deeds.',
      source: 'Quran 2:238 · Sahih al-Bukhari 555',
    },
    {
      sunnah: 'Afternoon shift of angels',
      tip: 'Just like Fajr, the angels of day and night exchange shifts during Asr. Let them ascend while finding you standing in prayer.',
      source: 'Sahih al-Bukhari 555',
    },
    {
      sunnah: 'Mercy upon the 4 Sunnah before Asr',
      tip: 'The Prophet ﷺ made a special dua of mercy for the one who prays four voluntary rak’ahs before Asr—even two calm rak’ahs is a beautiful start.',
      source: 'Sunan Abi Dawud 1271 (Hasan)',
    },
    {
      sunnah: 'Early Asr before the sun turns yellow',
      tip: 'Try not to push Asr to the final minutes before sunset. Offering it early brings calm energy and honors its special rank.',
      source: 'Sahih Muslim 622',
    },
    {
      sunnah: 'Evening transition & gratitude',
      tip: 'Asr is a natural checkpoint to thank Allah for the progress you made today and ask for strength to finish the day well.',
      source: 'Quran 14:7 · Sunnah Practice',
    },
    {
      sunnah: 'A promise of Paradise',
      tip: 'Whoever faithfully prays the two cool prayers—Fajr and Asr—is promised entry into Paradise by the mercy of Allah.',
      source: 'Sahih al-Bukhari 574',
    },
    {
      sunnah: 'Keep a brief Tasbih after Salam',
      tip: 'Pause for a quick SubhanAllah (33), Alhamdulillah (33), and Allahu Akbar (34) after Asr to unwind afternoon stress.',
      source: 'Sahih Muslim 597',
    },
  ],
  maghrib: [
    {
      sunnah: '3 Fard · 2 Sunnah after',
      tip: 'Maghrib marks the close of the day and a golden window for evening adhkar and quiet dua as night begins.',
      source: 'Sunnah Practice',
    },
    {
      sunnah: 'Offer Maghrib promptly at sunset',
      tip: 'The Maghrib window is shorter than other prayers. Offering it early after sunset honors the Prophetic habit and protects your evening.',
      source: 'Sahih Muslim 613',
    },
    {
      sunnah: 'Evening adhkar & Three Quls',
      tip: 'Recite Surah Al-Ikhlas, Al-Falaq, and An-Nas three times after Maghrib for Allah’s protection throughout the coming night.',
      source: 'Sunan Abi Dawud 5082 (Sahih)',
    },
    {
      sunnah: '2 Sunnah Mu’akkadah after Fard',
      tip: 'Stay a couple of calm minutes for the two Sunnah rak’ahs after Maghrib—they are among the Prophet’s ﷺ most consistently practiced Sunnahs.',
      source: 'Sahih al-Bukhari 1172',
    },
    {
      sunnah: 'First two rak’ahs recited aloud',
      tip: 'In Maghrib, savor the audible recitation of Al-Fatihah and a short Surah—let the words soften your heart after a long day.',
      source: 'Sahih al-Bukhari 763',
    },
    {
      sunnah: 'Keep the family close at sunset',
      tip: 'The Prophet ﷺ advised gathering children indoors briefly as night falls and remembering Allah’s name—bringing calm and protection to the home.',
      source: 'Sahih al-Bukhari 5623',
    },
    {
      sunnah: 'Dua between Maghrib and Isha',
      tip: 'Use the peaceful interval between Maghrib and Isha to make personal duas, read a few lines of Quran, or reflect on your day’s blessings.',
      source: 'Sunnah Habit',
    },
  ],
  isha: [
    {
      sunnah: '4 Fard · 2 Sunnah after · Witr',
      tip: 'Praying Isha in congregation carries immense reward—like standing half the night in prayer. End your evening with Witr and gratitude.',
      source: 'Sahih Muslim 656',
    },
    {
      sunnah: 'Seal the night with Witr',
      tip: 'The Prophet ﷺ said: “Make Witr your last prayer at night.” Even a single rak’ah of Witr completes your daily worship beautifully.',
      source: 'Sahih al-Bukhari 998',
    },
    {
      sunnah: 'Last two verses of Surah Al-Baqarah',
      tip: 'After Isha or before sleep, recite Ayat al-Kursi and the last two verses of Al-Baqarah (2:285–286)—they will suffice you through the night.',
      source: 'Sahih al-Bukhari 5009',
    },
    {
      sunnah: 'Rest earlier with a clean heart',
      tip: 'The Prophet ﷺ disliked idle conversation after Isha so believers could sleep calmly and wake refreshed for Fajr.',
      source: 'Sahih al-Bukhari 568',
    },
    {
      sunnah: '2 Sunnah Mu’akkadah after Fard',
      tip: 'Take two peaceful minutes for the Sunnah after Isha—completing the 12 daily rawatib Sunnahs earns a house in Paradise.',
      source: 'Sahih Muslim 728',
    },
    {
      sunnah: 'Nightly forgiveness & release',
      tip: 'After Isha, let go of today’s worries and forgive anyone who hurt you—sleeping with a light heart invites peaceful rest and mercy.',
      source: 'Sunnah Character',
    },
    {
      sunnah: 'Prepare for Fajr tonight',
      tip: 'Right after Isha, set your alarm and make a quiet intention to wake for Fajr. Allah rewards sincere intentions even before dawn breaks.',
      source: 'Sahih al-Bukhari 1 · Muslim 746',
    },
  ],
};

export const PRAYER_WAQT_DETAILS = Object.fromEntries(
  Object.entries(PRAYER_DAILY_TIPS).map(([prayerId, tips]) => [prayerId, tips[0]]),
);

export function getDailyPrayerTip(prayerId, dateISO = '') {
  const pool = PRAYER_DAILY_TIPS[prayerId];
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const dayKey = dateISO || new Date().toISOString().slice(0, 10);
  const match = String(dayKey).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dayIndex = match
    ? Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86400000)
    : Math.floor(Date.now() / 86400000);
  const prayerOffsets = { fajr: 0, dhuhr: 2, asr: 4, maghrib: 5, isha: 3 };
  const offset = prayerOffsets[prayerId] ?? 0;
  return pool[Math.abs(dayIndex + offset) % pool.length];
}

export const WAQT_MOTIVATIONAL_REMINDERS = [
  {
    text: '“Indeed, prayer prohibits immorality and wrongdoing.”',
    ref: 'Surah Al-Ankabut 29:45',
  },
  {
    text: '“The dearest deed to Allah is offering prayer at its early stated time.”',
    ref: 'Sahih al-Bukhari 527',
  },
  {
    text: '“Seek help through patience and prayer. Indeed, Allah is with the patient.”',
    ref: 'Surah Al-Baqarah 2:153',
  },
  {
    text: '“The first matter a servant will be asked about is his prayer.”',
    ref: 'Sunan at-Tirmidhi (Sahih)',
  },
  {
    text: '“Pause your tasks for five minutes—the One who gave you time is calling you to success.”',
    ref: 'Daily Reminder',
  },
  {
    text: '“By the remembrance of Allah hearts are assured.”',
    ref: 'Surah Ar-Ra’d 13:28',
  },
  {
    text: '“The most beloved deeds to Allah are those that are most consistent, even if small.”',
    ref: 'Sahih al-Bukhari 6464',
  },
];

export function pickMotivationalReminder(seed = '') {
  if (!seed) {
    const idx = Math.floor(Math.random() * WAQT_MOTIVATIONAL_REMINDERS.length);
    return WAQT_MOTIVATIONAL_REMINDERS[idx];
  }
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return WAQT_MOTIVATIONAL_REMINDERS[Math.abs(h) % WAQT_MOTIVATIONAL_REMINDERS.length];
}

export const CITY_PRESETS = [
  { label: 'Dhaka, Bangladesh', latitude: 23.8103, longitude: 90.4125, method: 'Karachi', madhab: 'hanafi' },
  { label: 'Chittagong, Bangladesh', latitude: 22.3569, longitude: 91.7832, method: 'Karachi', madhab: 'hanafi' },
  { label: 'Sylhet, Bangladesh', latitude: 24.8949, longitude: 91.8687, method: 'Karachi', madhab: 'hanafi' },
  { label: 'Makkah, Saudi Arabia', latitude: 21.3891, longitude: 39.8579, method: 'UmmAlQura', madhab: 'shafi' },
  { label: 'Madinah, Saudi Arabia', latitude: 24.4672, longitude: 39.6024, method: 'UmmAlQura', madhab: 'shafi' },
  { label: 'Dubai, UAE', latitude: 25.2048, longitude: 55.2708, method: 'Dubai', madhab: 'shafi' },
  { label: 'Riyadh, Saudi Arabia', latitude: 24.7136, longitude: 46.6753, method: 'UmmAlQura', madhab: 'shafi' },
  { label: 'Istanbul, Turkey', latitude: 41.0082, longitude: 28.9784, method: 'Turkey', madhab: 'hanafi' },
  { label: 'Cairo, Egypt', latitude: 30.0444, longitude: 31.2357, method: 'Egyptian', madhab: 'shafi' },
  { label: 'Karachi, Pakistan', latitude: 24.8607, longitude: 67.0011, method: 'Karachi', madhab: 'hanafi' },
  { label: 'Lahore, Pakistan', latitude: 31.5204, longitude: 74.3587, method: 'Karachi', madhab: 'hanafi' },
  { label: 'New Delhi, India', latitude: 28.6139, longitude: 77.209, method: 'Karachi', madhab: 'hanafi' },
  { label: 'Kuala Lumpur, Malaysia', latitude: 3.139, longitude: 101.6869, method: 'Singapore', madhab: 'shafi' },
  { label: 'Jakarta, Indonesia', latitude: -6.2088, longitude: 106.8456, method: 'Singapore', madhab: 'shafi' },
  { label: 'London, UK', latitude: 51.5072, longitude: -0.1276, method: 'MuslimWorldLeague', madhab: 'hanafi' },
  { label: 'New York, USA', latitude: 40.7128, longitude: -74.006, method: 'NorthAmerica', madhab: 'hanafi' },
  { label: 'Toronto, Canada', latitude: 43.6532, longitude: -79.3832, method: 'NorthAmerica', madhab: 'hanafi' },
  { label: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093, method: 'MuslimWorldLeague', madhab: 'shafi' },
];

export const DEFAULT_OFFSETS = {
  fajr: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
};

export const DEFAULT_PRAYER_SETTINGS = {
  cityLabel: 'Dhaka, Bangladesh',
  latitude: 23.8103,
  longitude: 90.4125,
  calculationMethod: 'Karachi',
  madhab: 'hanafi',
  offsets: { ...DEFAULT_OFFSETS },
  showFocusStrip: true,
  dailyGuidanceNotif: true,
  browserNotifEnabled: false,
  masjidNotifEnabled: true,
  masjidAlertLeadMinutes: 10,
  masjidEmailEnabled: false,
  waqtStartNotifEnabled: true,
  translationLanguages: ['en', 'bn'],
};

export const PRAYER_RAKAT_PRESETS = {
  fajr: { fard: 2, sunnah: 2, nafl: 0, label: '2 Fard · 2 Sunnah' },
  dhuhr: { fard: 4, sunnah: 6, nafl: 2, label: '4 Fard · 6 Sunnah · 2 Nafl' },
  asr: { fard: 4, sunnah: 4, nafl: 0, label: '4 Fard · 4 Sunnah' },
  maghrib: { fard: 3, sunnah: 2, nafl: 2, label: '3 Fard · 2 Sunnah · 2 Nafl' },
  isha: { fard: 4, sunnah: 2, nafl: 2, label: '4 Fard · 2 Sunnah · 2 Nafl' },
};

export function clampRakatCount(value, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(max, Math.round(n)));
}

export function normalizeRakats(raw) {
  if (!raw || typeof raw !== 'object') {
    return { fard: null, sunnah: null, nafl: null };
  }
  return {
    fard: clampRakatCount(raw.fard ?? raw.rakat_fard, 20),
    sunnah: clampRakatCount(raw.sunnah ?? raw.rakat_sunnah, 30),
    nafl: clampRakatCount(raw.nafl ?? raw.rakat_nafl, 50),
  };
}

export function hasLoggedRakats(rakats) {
  if (!rakats || typeof rakats !== 'object') return false;
  return (
    typeof rakats.fard === 'number' ||
    typeof rakats.sunnah === 'number' ||
    typeof rakats.nafl === 'number'
  );
}

export function getTotalRakats(rakats) {
  if (!rakats || typeof rakats !== 'object') return 0;
  return (
    (typeof rakats.fard === 'number' ? rakats.fard : 0) +
    (typeof rakats.sunnah === 'number' ? rakats.sunnah : 0) +
    (typeof rakats.nafl === 'number' ? rakats.nafl : 0)
  );
}

export function formatRakatSummary(rakats) {
  if (!hasLoggedRakats(rakats)) return '';
  const parts = [];
  if (typeof rakats.fard === 'number' && rakats.fard > 0) parts.push(`${rakats.fard} Fard`);
  if (typeof rakats.sunnah === 'number' && rakats.sunnah > 0) parts.push(`${rakats.sunnah} Sunnah`);
  if (typeof rakats.nafl === 'number' && rakats.nafl > 0) parts.push(`${rakats.nafl} Nafl`);
  if (parts.length === 0) {
    return `${getTotalRakats(rakats)} rakats`;
  }
  return parts.join(' · ');
}

const PRAYER_ENUM_TO_ID = {
  [Prayer.Fajr]: 'fajr',
  [Prayer.Sunrise]: 'sunrise',
  [Prayer.Dhuhr]: 'dhuhr',
  [Prayer.Asr]: 'asr',
  [Prayer.Maghrib]: 'maghrib',
  [Prayer.Isha]: 'isha',
  [Prayer.None]: null,
};

function clampOffset(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-30, Math.min(90, Math.round(n)));
}

export function clampLeadMinutes(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 10;
  return Math.max(1, Math.min(60, Math.round(n)));
}

export function sanitizeTranslationLanguages(raw) {
  const input = Array.isArray(raw) ? raw : [];
  const validSet = new Set(VALID_TRANSLATION_CODES);
  const out = [];
  for (const code of input) {
    if (typeof code === 'string' && validSet.has(code) && !out.includes(code)) {
      out.push(code);
    }
    if (out.length === 2) break;
  }
  return out.length > 0 ? out : ['en', 'bn'];
}

export function sanitizePrayerSettings(raw) {
  const methodNames = new Set(CALCULATION_METHODS.map((m) => m.value));
  const rawLat = Number(raw?.latitude);
  const rawLng = Number(raw?.longitude);
  const offsetsInput = raw?.offsets || {};

  return {
    cityLabel:
      String(raw?.cityLabel ?? raw?.city_label ?? DEFAULT_PRAYER_SETTINGS.cityLabel)
        .trim()
        .slice(0, 120) || DEFAULT_PRAYER_SETTINGS.cityLabel,
    latitude:
      Number.isFinite(rawLat) && rawLat >= -90 && rawLat <= 90
        ? rawLat
        : DEFAULT_PRAYER_SETTINGS.latitude,
    longitude:
      Number.isFinite(rawLng) && rawLng >= -180 && rawLng <= 180
        ? rawLng
        : DEFAULT_PRAYER_SETTINGS.longitude,
    calculationMethod: methodNames.has(raw?.calculationMethod ?? raw?.calculation_method)
      ? (raw?.calculationMethod ?? raw?.calculation_method)
      : DEFAULT_PRAYER_SETTINGS.calculationMethod,
    madhab:
      raw?.madhab === 'shafi' || raw?.madhab === 'hanafi'
        ? raw.madhab
        : DEFAULT_PRAYER_SETTINGS.madhab,
    offsets: {
      fajr: clampOffset(offsetsInput.fajr),
      dhuhr: clampOffset(offsetsInput.dhuhr),
      asr: clampOffset(offsetsInput.asr),
      maghrib: clampOffset(offsetsInput.maghrib),
      isha: clampOffset(offsetsInput.isha),
    },
    showFocusStrip: raw?.showFocusStrip ?? raw?.show_focus_strip ?? true,
    dailyGuidanceNotif: raw?.dailyGuidanceNotif ?? raw?.daily_guidance_notif ?? true,
    browserNotifEnabled: raw?.browserNotifEnabled ?? raw?.browser_notif_enabled ?? false,
    masjidNotifEnabled: raw?.masjidNotifEnabled ?? raw?.masjid_notif_enabled ?? true,
    masjidAlertLeadMinutes: clampLeadMinutes(
      raw?.masjidAlertLeadMinutes ?? raw?.masjid_alert_lead_minutes ?? 10,
    ),
    masjidEmailEnabled: false,
    waqtStartNotifEnabled: raw?.waqtStartNotifEnabled ?? raw?.waqt_start_notif_enabled ?? true,
    translationLanguages: sanitizeTranslationLanguages(
      raw?.translationLanguages ?? raw?.translation_languages ?? ['en', 'bn'],
    ),
  };
}

function buildOfficialAdhanParams(settings) {
  const factory = CalculationMethod[settings.calculationMethod] || CalculationMethod.Karachi;
  const params = factory();
  params.madhab = settings.madhab === 'shafi' ? Madhab.Shafi : Madhab.Hanafi;
  // Official waqt timings NEVER use local masjid offsets.
  params.adjustments = {
    fajr: 0,
    sunrise: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
  };
  return params;
}

function parseApiHHMM(hhmm, baseDate) {
  const match = String(hhmm || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  const d = new Date(baseDate);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

function getAladhanCacheKey(settings, dateISO) {
  const methodId = ALADHAN_METHOD_IDS[settings.calculationMethod] ?? 1;
  const school = settings.madhab === 'shafi' ? 0 : 1;
  return `slate-aladhan-${dateISO}-${Number(settings.latitude).toFixed(3)}-${Number(
    settings.longitude,
  ).toFixed(3)}-m${methodId}-s${school}`;
}

function toDDMMYYYY(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function hydrateOnlineTimings(rawMap, baseDate = new Date(), meta = {}) {
  if (!rawMap || typeof rawMap !== 'object') return null;
  const fajr = parseApiHHMM(rawMap.Fajr || rawMap.fajr, baseDate);
  const sunrise = parseApiHHMM(rawMap.Sunrise || rawMap.sunrise, baseDate);
  const dhuhr = parseApiHHMM(rawMap.Dhuhr || rawMap.dhuhr, baseDate);
  const asr = parseApiHHMM(rawMap.Asr || rawMap.asr, baseDate);
  const maghrib = parseApiHHMM(rawMap.Maghrib || rawMap.maghrib, baseDate);
  const isha = parseApiHHMM(rawMap.Isha || rawMap.isha, baseDate);
  const midnight = parseApiHHMM(rawMap.Midnight || rawMap.midnight, baseDate);

  if (!fajr || !sunrise || !dhuhr || !asr || !maghrib || !isha) return null;
  return {
    source: 'aladhan',
    raw: rawMap,
    syncedAt: meta?.syncedAt || null,
    dateISO: meta?.dateISO || null,
    timings: { fajr, sunrise, dhuhr, asr, maghrib, isha, midnight },
  };
}

function pruneStaleAladhanCache(currentDateISO) {
  if (typeof window === 'undefined') return;
  try {
    const keepPrefix = `slate-aladhan-${currentDateISO}-`;
    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('slate-aladhan-') && !k.startsWith(keepPrefix)) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage cleanup errors.
  }
}

export async function fetchAladhanTimings(rawSettings, date = new Date()) {
  const settings = sanitizePrayerSettings(rawSettings);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const dateISO = `${yyyy}-${mm}-${dd}`;
  const cacheKey = getAladhanCacheKey(settings, dateISO);

  pruneStaleAladhanCache(dateISO);

  // Instant read from daily local cache (supports both new wrapped and legacy raw format)
  if (typeof window !== 'undefined') {
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        const isWrapped = parsed && typeof parsed === 'object' && parsed.timings && typeof parsed.timings === 'object';
        const rawMap = isWrapped ? parsed.timings : parsed;
        const meta = isWrapped
          ? { syncedAt: parsed.syncedAt || null, dateISO: parsed.dateISO || dateISO }
          : { syncedAt: null, dateISO };
        const hydrated = hydrateOnlineTimings(rawMap, date, meta);
        if (hydrated) return hydrated;
      }
    } catch {
      // Ignore storage read errors.
    }
  }

  if (typeof fetch !== 'function') return null;

  const methodId = ALADHAN_METHOD_IDS[settings.calculationMethod] ?? 1;
  const school = settings.madhab === 'shafi' ? 0 : 1;
  const url = `https://api.aladhan.com/v1/timings/${toDDMMYYYY(
    date,
  )}?latitude=${encodeURIComponent(settings.latitude)}&longitude=${encodeURIComponent(
    settings.longitude,
  )}&method=${methodId}&school=${school}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const timingsRaw = json?.data?.timings;
    const syncedAt = new Date().toISOString();
    const hydrated = hydrateOnlineTimings(timingsRaw, date, { syncedAt, dateISO });
    if (!hydrated) return null;

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          cacheKey,
          JSON.stringify({ timings: timingsRaw, syncedAt, dateISO }),
        );
      } catch {
        // Ignore storage quota errors.
      }
    }
    return hydrated;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function formatPrayerTime(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '--:--';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatHijriDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    try {
      return new Intl.DateTimeFormat('en-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(date);
    } catch {
      return '';
    }
  }
}

export function formatGregorianLong(date = new Date()) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatCountdown(targetDate, now = new Date()) {
  if (!(targetDate instanceof Date) || Number.isNaN(targetDate.getTime())) {
    return '';
  }
  const diffMs = Math.max(0, targetDate.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return '< 1m';
}

export function getMidnightCountdown(now = new Date()) {
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  return formatCountdown(nextMidnight, now);
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

export function getDailyPrayerSchedule(rawSettings, now = new Date(), onlineTimings = null) {
  const settings = sanitizePrayerSettings(rawSettings);
  const coordinates = new Coordinates(settings.latitude, settings.longitude);
  const params = buildOfficialAdhanParams(settings);

  const offlineToday = new PrayerTimes(coordinates, now, params);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const offlineTomorrow = new PrayerTimes(coordinates, tomorrow, params);

  const useOnline = Boolean(onlineTimings?.timings?.fajr);
  const official = useOnline
    ? onlineTimings.timings
    : {
        fajr: offlineToday.fajr,
        sunrise: offlineToday.sunrise,
        dhuhr: offlineToday.dhuhr,
        asr: offlineToday.asr,
        maghrib: offlineToday.maghrib,
        isha: offlineToday.isha,
        midnight: new Date((offlineToday.maghrib.getTime() + offlineTomorrow.fajr.getTime()) / 2),
      };

  const tomorrowFajr = offlineTomorrow.fajr;
  const endTimes = {
    fajr: official.sunrise,
    dhuhr: official.asr,
    asr: official.maghrib,
    maghrib: official.isha,
    isha: tomorrowFajr,
  };

  // Determine current waqt based on official start/end windows
  let currentPrayerId = null;
  for (const p of PRAYER_LIST) {
    const start = official[p.id];
    const end = endTimes[p.id];
    if (now.getTime() >= start.getTime() && now.getTime() < end.getTime()) {
      currentPrayerId = p.id;
      break;
    }
  }
  if (!currentPrayerId) {
    const fallbackEnum = offlineToday.currentPrayer(now);
    const mapped = PRAYER_ENUM_TO_ID[fallbackEnum] || null;
    currentPrayerId = mapped === 'sunrise' ? null : mapped;
  }

  const leadMinutes = clampLeadMinutes(settings.masjidAlertLeadMinutes);
  const prayers = PRAYER_LIST.map((p) => {
    const startTime = official[p.id];
    const endTime = endTimes[p.id];
    const offsetMinutes = clampOffset(settings.offsets?.[p.id]);
    const masjidTime = addMinutes(startTime, offsetMinutes);
    const masjidAlertTime = addMinutes(masjidTime, -leadMinutes);
    const hasPassed = startTime.getTime() <= now.getTime();
    const isCurrent = currentPrayerId === p.id;

    return {
      ...p,
      time: startTime,
      startTime,
      endTime,
      formattedTime: formatPrayerTime(startTime),
      formattedStart: formatPrayerTime(startTime),
      formattedEnd: formatPrayerTime(endTime),
      offsetMinutes,
      masjidTime,
      formattedMasjidTime: formatPrayerTime(masjidTime),
      masjidAlertLeadMinutes: leadMinutes,
      masjidAlertTime,
      formattedMasjidAlertTime: formatPrayerTime(masjidAlertTime),
      hasPassed,
      isCurrent,
      details: PRAYER_WAQT_DETAILS[p.id],
    };
  });

  const currentPrayerObj = prayers.find((p) => p.id === currentPrayerId) || null;
  const currentPrayer = currentPrayerObj
    ? {
        ...currentPrayerObj,
        remainingText: formatCountdown(currentPrayerObj.endTime, now),
      }
    : null;

  // Next obligatory prayer whose official start is after now
  let nextPrayer = prayers.find((p) => p.startTime.getTime() > now.getTime()) || null;
  if (!nextPrayer) {
    const nextDay = new Date(now);
    nextDay.setDate(nextDay.getDate() + 1);
    const nextFajrOffset = clampOffset(settings.offsets?.fajr);
    const nextFajrMasjid = addMinutes(tomorrowFajr, nextFajrOffset);
    const nextFajrEnd = offlineTomorrow.sunrise;
    nextPrayer = {
      id: 'fajr',
      label: 'Fajr',
      arabic: 'الفجر',
      time: tomorrowFajr,
      startTime: tomorrowFajr,
      endTime: nextFajrEnd,
      formattedTime: formatPrayerTime(tomorrowFajr),
      formattedStart: formatPrayerTime(tomorrowFajr),
      formattedEnd: formatPrayerTime(nextFajrEnd),
      offsetMinutes: nextFajrOffset,
      masjidTime: nextFajrMasjid,
      formattedMasjidTime: formatPrayerTime(nextFajrMasjid),
      masjidAlertLeadMinutes: leadMinutes,
      masjidAlertTime: addMinutes(nextFajrMasjid, -leadMinutes),
      formattedMasjidAlertTime: formatPrayerTime(addMinutes(nextFajrMasjid, -leadMinutes)),
      isTomorrow: true,
      details: PRAYER_WAQT_DETAILS.fajr,
    };
  }

  return {
    prayers,
    sunrise: official.sunrise,
    sunriseFormatted: formatPrayerTime(official.sunrise),
    midnightFormatted: official.midnight ? formatPrayerTime(official.midnight) : '--:--',
    currentPrayerId,
    currentPrayer,
    nextPrayer,
    countdownText: formatCountdown(nextPrayer.startTime, now),
    masjidCountdownText: formatCountdown(nextPrayer.masjidTime, now),
    hijriDate: formatHijriDate(now),
    gregorianDate: formatGregorianLong(now),
    timingSource: useOnline ? 'aladhan' : 'offline',
    syncedAt: useOnline ? onlineTimings?.syncedAt || null : null,
    syncedDateISO: useOnline ? onlineTimings?.dateISO || null : null,
    settings,
  };
}

export function getCalculationMethodLabel(methodValue) {
  return (
    CALCULATION_METHODS.find((m) => m.value === methodValue)?.label ||
    methodValue ||
    'Karachi'
  );
}
