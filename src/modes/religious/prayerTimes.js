import { CalculationMethod, Coordinates, Madhab, Prayer, PrayerTimes } from 'adhan';
import { VALID_TRANSLATION_CODES } from './languages.js';

export { VALID_TRANSLATION_CODES };

export const PRAYER_LIST = [
  { id: 'fajr', label: 'Fajr', arabic: 'الفجر' },
  { id: 'dhuhr', label: 'Dhuhr', arabic: 'الظهر' },
  { id: 'asr', label: 'Asr', arabic: 'العصر' },
  { id: 'maghrib', label: 'Maghrib', arabic: 'المغرب' },
  { id: 'isha', label: 'Isha', arabic: 'العشاء' },
];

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

export const SHARIAH_EXCUSE_REASONS = [
  {
    id: 'hayd',
    label: 'Menstruation (Hayd)',
    detail: 'Salah is waived during monthly cycle — no Qada owed (Sahih al-Bukhari 321, Sahih Muslim 335).',
  },
  {
    id: 'nifas',
    label: 'Postnatal Bleeding (Nifas)',
    detail: 'Salah is waived after childbirth until bleeding stops — no Qada owed (scholarly consensus).',
  },
  {
    id: 'unconscious',
    label: 'Prolonged Unconsciousness / Coma',
    detail: 'Extended loss of consciousness or medical coma where prayer cannot be performed.',
  },
  {
    id: 'incapacity',
    label: 'Severe Mental Incapacity / Delirium',
    detail: 'Loss of sanity or comprehension — accountability is lifted (Sunan Abi Dawud 4403, Sahih).',
  },
];

export const EXCUSE_QUICK_REASONS = SHARIAH_EXCUSE_REASONS.map((r) => r.label);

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

export const PRAYER_WAQT_BENEFITS = {
  fajr: [
    {
      title: 'Under Allah’s Protection All Day',
      body: 'Whoever offers the dawn prayer (Fajr) enters the direct protection of Allah for the entire day. Starting your morning in prayer guards your heart, mind, and efforts from harm.',
      source: 'Sahih Muslim 657',
    },
    {
      title: 'Two Sunnahs Better Than the World',
      body: 'The two Sunnah rak’ahs before Fajr are better than the entire world and everything within it. Even on your busiest morning, these two quiet rak’ahs bring immense lasting value.',
      source: 'Sahih Muslim 725',
    },
    {
      title: 'Witnessed by Angels of Night & Day',
      body: 'The angels of the night and day gather together during Fajr prayer and record who stands in remembrance. Your recitation at dawn is directly witnessed in the heavens.',
      source: 'Quran 17:78 · Sahih al-Bukhari 555',
    },
    {
      title: 'Reward of Standing Half the Night',
      body: 'Whoever prays Isha in congregation is as though he stood half the night, and whoever prays Fajr in congregation is as though he prayed the entire night through.',
      source: 'Sahih Muslim 656',
    },
    {
      title: 'Complete Light on the Day of Judgment',
      body: 'The Prophet ﷺ gave glad tidings to those who walk in the darkness to Fajr and Isha: they will be granted complete, radiant light on the Day of Judgment.',
      source: 'Sunan Abi Dawud 561 (Sahih)',
    },
    {
      title: 'Promise of Paradise',
      body: 'Whoever faithfully guards the two cool prayers — Fajr and Asr — is promised entry into Paradise by the mercy of Allah.',
      source: 'Sahih al-Bukhari 574',
    },
  ],
  dhuhr: [
    {
      title: 'Gates of Heaven Are Opened',
      body: 'After the sun passes its zenith (Zawal), the gates of heaven are opened until Asr. Offering Dhuhr and its four Sunnahs invites mercy and acceptance for your afternoon.',
      source: 'Sunan at-Tirmidhi 478 (Sahih)',
    },
    {
      title: 'Protected From the Fire',
      body: 'Whoever consistently prays four rak’ahs before Dhuhr and four after it, Allah makes his body forbidden to the Hellfire. Even starting with the Fard + two Sunnahs brings huge reward.',
      source: 'Sunan Abi Dawud 1269 (Sahih)',
    },
    {
      title: 'A Sacred Mid-Day Reset',
      body: 'Stepping away from screens, meetings, and noise for five minutes at Dhuhr re-centers your heart, renews your wudu, and restores barakah to the rest of your day.',
      source: 'Sahih al-Bukhari 527',
    },
    {
      title: 'Part of the 12 Daily Sunnahs',
      body: 'Praying the four Sunnahs before Dhuhr and two after it completes half of the twelve daily rawatib Sunnahs that earn a house built in Paradise.',
      source: 'Sahih Muslim 728',
    },
  ],
  jumuah: [
    {
      title: 'Best Day the Sun Rises Upon',
      body: 'Friday is the master of days — on it Adam was created, entered Paradise, and the Hour will occur. Gathering for Jumu’ah brings angels recording every attendee at the mosque door.',
      source: 'Sahih Muslim 854 · Sahih al-Bukhari 929',
    },
    {
      title: 'Forgiveness Between Two Fridays',
      body: 'Whoever attends Jumu’ah attentively after purifying himself and listening silently to the khutbah has his minor sins forgiven between that Friday and the next, plus three more days.',
      source: 'Sahih Muslim 857',
    },
    {
      title: 'Hour of Accepted Dua',
      body: 'On Friday there is a blessed hour in which a believer asks Allah for anything good and He grants it — especially during the final moments before Maghrib.',
      source: 'Sahih al-Bukhari 935',
    },
  ],
  asr: [
    {
      title: 'The Middle Prayer Guarded Above Others',
      body: 'Allah specifically commands believers to guard the middle prayer (Asr) and stand devoutly before Him. Protecting Asr amid late-afternoon fatigue carries immense honor.',
      source: 'Quran 2:238 · Sahih Muslim 627',
    },
    {
      title: 'Angels Exchange Shifts at Asr',
      body: 'The angels of the day and night meet during Asr prayer. When Allah asks how they left His servants, they reply: “We found them praying and we left them praying.”',
      source: 'Sahih al-Bukhari 555',
    },
    {
      title: 'Promise of Paradise With Fajr',
      body: 'Whoever guards the two cool prayers — Fajr and Asr — will enter Paradise. Consistency at both ends of daylight is a powerful sign of sincere faith.',
      source: 'Sahih al-Bukhari 574',
    },
    {
      title: 'Mercy for the Optional 4 Sunnahs',
      body: 'The Prophet ﷺ made a special supplication: “May Allah have mercy on a person who prays four rak’ahs before Asr.”',
      source: 'Sunan Abi Dawud 1271 (Hasan)',
    },
  ],
  maghrib: [
    {
      title: 'Closing the Day in Gratitude',
      body: 'Maghrib marks the arrival of the night and a brief, precious window right after sunset. Offering it promptly locks in your day with remembrance and peace.',
      source: 'Sahih Muslim 613',
    },
    {
      title: 'Guarding the Two Sunnahs After Fard',
      body: 'The two Sunnah rak’ahs after Maghrib are strongly emphasized (Mu’akkadah) and part of the twelve daily prayers that earn a house in Paradise.',
      source: 'Sahih Muslim 728',
    },
    {
      title: 'Golden Window for Evening Adhkar',
      body: 'Reciting the Three Quls (Al-Ikhlas, Al-Falaq, An-Nas) three times after Maghrib suffices as protection against harm through the entire night.',
      source: 'Sunan Abi Dawud 5082 (Sahih)',
    },
    {
      title: 'A Peaceful Pause Before Night Duties',
      body: 'Before dinner, errands, or family time accelerate, Maghrib anchors your home in calm reflection and audible Quran recitation.',
      source: 'Sahih al-Bukhari 763',
    },
  ],
  isha: [
    {
      title: 'Reward of Half the Night in Worship',
      body: 'Praying Isha in congregation is equivalent in reward to standing half the entire night in voluntary prayer, even when you go straight to restful sleep afterward.',
      source: 'Sahih Muslim 656',
    },
    {
      title: 'Radiant Light on the Day of Judgment',
      body: 'Making the effort to pray Isha despite evening exhaustion earns complete light on the Day of Judgment, illuminating your path when light is most needed.',
      source: 'Sunan Abi Dawud 561 (Sahih)',
    },
    {
      title: 'Seal the Night With Witr',
      body: 'The Prophet ﷺ said: “Make Witr your last prayer at night.” Closing your day with even one or three rak’ahs of Witr brings serenity and gratitude before sleep.',
      source: 'Sahih al-Bukhari 998',
    },
    {
      title: 'Night-Long Sufficiency From Quran',
      body: 'Reciting Ayat al-Kursi and the last two verses of Surah Al-Baqarah (2:285–286) after Isha or before bed suffices and protects you throughout the night.',
      source: 'Sahih al-Bukhari 5009',
    },
    {
      title: 'Rest Earlier With a Light Heart',
      body: 'The Prophet ﷺ preferred sleeping calmly after Isha so believers wake refreshed for Fajr. Release the day’s worries and forgive others before closing your eyes.',
      source: 'Sahih al-Bukhari 568',
    },
  ],
};

export function getDailyPrayerBenefit(prayerId, dateISO = '', { isJumuah = false } = {}) {
  const poolKey = prayerId === 'dhuhr' && isJumuah ? 'jumuah' : prayerId;
  const pool = PRAYER_WAQT_BENEFITS[poolKey] || PRAYER_WAQT_BENEFITS.fajr;
  if (!Array.isArray(pool) || pool.length === 0) return null;
  const dayKey = dateISO || new Date().toISOString().slice(0, 10);
  const match = String(dayKey).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dayIndex = match
    ? Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86400000)
    : Math.floor(Date.now() / 86400000);
  const idx = Math.abs(dayIndex) % pool.length;
  return {
    ...pool[idx],
    index: idx + 1,
    total: pool.length,
  };
}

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
  masjidModes: { fajr: 'offset', dhuhr: 'offset', asr: 'offset', maghrib: 'offset', isha: 'offset' },
  fixedTimes: { fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '' },
  jumuahTime: '',
};

export const DEFAULT_PRAYER_SETTINGS = {
  cityLabel: 'Dhaka, Bangladesh',
  latitude: 23.8103,
  longitude: 90.4125,
  calculationMethod: 'Karachi',
  madhab: 'hanafi',
  offsets: {
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
    masjidModes: { fajr: 'offset', dhuhr: 'offset', asr: 'offset', maghrib: 'offset', isha: 'offset' },
    fixedTimes: { fajr: '', dhuhr: '', asr: '', maghrib: '', isha: '' },
    jumuahTime: '',
  },
  showFocusStrip: true,
  dailyGuidanceNotif: true,
  browserNotifEnabled: false,
  masjidNotifEnabled: true,
  masjidAlertLeadMinutes: 10,
  masjidEmailEnabled: false,
  waqtStartNotifEnabled: true,
  translationLanguages: ['en'],
};

export const PRAYER_RAKAT_PRESETS = {
  fajr: { fard: 2, sunnah: 2, nafl: 0, witr: null, label: '2 Fard · 2 Sunnah' },
  dhuhr: { fard: 4, sunnah: 6, nafl: 2, witr: null, label: '4 Fard · 6 Sunnah · 2 Nafl' },
  asr: { fard: 4, sunnah: 4, nafl: 0, witr: null, label: '4 Fard · 4 Sunnah' },
  maghrib: { fard: 3, sunnah: 2, nafl: 2, witr: null, label: '3 Fard · 2 Sunnah · 2 Nafl' },
  isha: { fard: 4, sunnah: 2, nafl: 2, witr: 3, label: '4 Fard · 2 Sunnah · 2 Nafl · 3 Witr' },
};

export const JUMUAH_RAKAT_PRESET = {
  fard: 2,
  sunnah: 8,
  nafl: 2,
  witr: null,
  label: '2 Fard · 8 Sunnah · 2 Nafl',
};

export function isFridayISO(dateISO) {
  if (!dateISO || typeof dateISO !== 'string') return false;
  const m = dateISO.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return false;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  return dt.getDay() === 5;
}

export function getPrayerRakatPresets(prayerId, { isJumuah = false } = {}) {
  switch (prayerId) {
    case 'fajr':
      return [
        { id: 'fard', label: 'Fard only (2)', fard: 2, sunnah: 0, nafl: 0, witr: null },
        { id: 'standard', label: 'Standard (2F · 2S)', fard: 2, sunnah: 2, nafl: 0, witr: null },
      ];
    case 'dhuhr':
      if (isJumuah) {
        return [
          { id: 'fard', label: 'Fard only (2)', fard: 2, sunnah: 0, nafl: 0, witr: null },
          { id: 'sunnah', label: 'Fard + Sunnah (2F · 4S)', fard: 2, sunnah: 4, nafl: 0, witr: null },
          { id: 'full', label: "Full Jumu'ah (2F · 8S · 2N)", fard: 2, sunnah: 8, nafl: 2, witr: null },
        ];
      }
      return [
        { id: 'fard', label: 'Fard only (4)', fard: 4, sunnah: 0, nafl: 0, witr: null },
        { id: 'sunnah', label: 'Fard + Sunnah (4F · 6S)', fard: 4, sunnah: 6, nafl: 0, witr: null },
        { id: 'full', label: 'Full (4F · 6S · 2N)', fard: 4, sunnah: 6, nafl: 2, witr: null },
      ];
    case 'asr':
      return [
        { id: 'fard', label: 'Fard only (4)', fard: 4, sunnah: 0, nafl: 0, witr: null },
        { id: 'standard', label: 'Standard (4F · 4S)', fard: 4, sunnah: 4, nafl: 0, witr: null },
      ];
    case 'maghrib':
      return [
        { id: 'fard', label: 'Fard only (3)', fard: 3, sunnah: 0, nafl: 0, witr: null },
        { id: 'sunnah', label: 'Fard + Sunnah (3F · 2S)', fard: 3, sunnah: 2, nafl: 0, witr: null },
        { id: 'full', label: 'Full (3F · 2S · 2N)', fard: 3, sunnah: 2, nafl: 2, witr: null },
      ];
    case 'isha':
      return [
        { id: 'fard', label: 'Fard only (4)', fard: 4, sunnah: 0, nafl: 0, witr: 0 },
        { id: 'fard_witr', label: 'Fard + 3 Witr', fard: 4, sunnah: 0, nafl: 0, witr: 3 },
        { id: 'standard', label: 'Standard + 3 Witr', fard: 4, sunnah: 2, nafl: 0, witr: 3 },
        { id: 'full', label: 'Full (+ Nafl & 3 Witr)', fard: 4, sunnah: 2, nafl: 2, witr: 3 },
      ];
    default:
      return [
        { id: 'fard', label: 'Fard only (2)', fard: 2, sunnah: 0, nafl: 0, witr: null },
      ];
  }
}

export function clampRakatCount(value, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(max, Math.round(n)));
}

export function normalizeRakats(raw) {
  if (!raw || typeof raw !== 'object') {
    return { fard: null, sunnah: null, nafl: null, witr: null };
  }
  return {
    fard: clampRakatCount(raw.fard ?? raw.rakat_fard, 20),
    sunnah: clampRakatCount(raw.sunnah ?? raw.rakat_sunnah, 30),
    nafl: clampRakatCount(raw.nafl ?? raw.rakat_nafl, 50),
    witr: clampRakatCount(raw.witr ?? raw.rakat_witr, 11),
  };
}

export function hasLoggedRakats(rakats) {
  if (!rakats || typeof rakats !== 'object') return false;
  return (
    typeof rakats.fard === 'number' ||
    typeof rakats.sunnah === 'number' ||
    typeof rakats.nafl === 'number' ||
    typeof rakats.witr === 'number'
  );
}

export function getTotalRakats(rakats) {
  if (!rakats || typeof rakats !== 'object') return 0;
  return (
    (typeof rakats.fard === 'number' ? rakats.fard : 0) +
    (typeof rakats.sunnah === 'number' ? rakats.sunnah : 0) +
    (typeof rakats.nafl === 'number' ? rakats.nafl : 0) +
    (typeof rakats.witr === 'number' ? rakats.witr : 0)
  );
}

export function formatRakatSummary(rakats) {
  if (!hasLoggedRakats(rakats)) return '';
  const parts = [];
  if (typeof rakats.fard === 'number' && rakats.fard > 0) parts.push(`${rakats.fard} Fard`);
  if (typeof rakats.sunnah === 'number' && rakats.sunnah > 0) parts.push(`${rakats.sunnah} Sunnah`);
  if (typeof rakats.nafl === 'number' && rakats.nafl > 0) parts.push(`${rakats.nafl} Nafl`);
  if (typeof rakats.witr === 'number' && rakats.witr > 0) parts.push(`${rakats.witr} Witr`);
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
  return Math.max(-30, Math.min(120, Math.round(n)));
}

function normalizeFixedHHMM(val) {
  const match = String(val || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return '';
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatOffsetHuman(minutes) {
  const n = Math.round(Number(minutes) || 0);
  if (n === 0) return 'Exact';
  const sign = n > 0 ? '+' : '−';
  const abs = Math.abs(n);
  if (abs < 60) return `${sign}${abs} min`;
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  return mins === 0 ? `${sign}${hrs}h` : `${sign}${hrs}h ${mins}m`;
}

export function formatFriendlyDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '';
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoDate;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function getLocalDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatHHMM12Hour(hhmm) {
  const norm = normalizeFixedHHMM(hhmm);
  if (!norm) return '';
  const [h, m] = norm.split(':').map(Number);
  const d = new Date(2025, 0, 1, h, m, 0);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function suggestCalculationMethod(countryCode = '', lat = 0, lng = 0) {
  const cc = String(countryCode || '').toUpperCase();
  if (['US', 'CA'].includes(cc)) return 'NorthAmerica';
  if (['BD', 'PK', 'IN', 'AF', 'NP', 'LK'].includes(cc)) return 'Karachi';
  if (['SA'].includes(cc)) return 'UmmAlQura';
  if (['AE'].includes(cc)) return 'Dubai';
  if (['QA'].includes(cc)) return 'Qatar';
  if (['KW'].includes(cc)) return 'Kuwait';
  if (['TR'].includes(cc)) return 'Turkey';
  if (['EG', 'SD', 'LY'].includes(cc)) return 'Egyptian';
  if (['SG', 'MY', 'ID', 'BN'].includes(cc)) return 'Singapore';
  if (['IR'].includes(cc)) return 'Tehran';
  if (['GB', 'FR', 'DE', 'IT', 'ES', 'NL', 'BE', 'SE', 'NO', 'DK', 'AU', 'NZ'].includes(cc)) {
    return 'MuslimWorldLeague';
  }
  if (lat >= 15 && lat <= 35 && lng >= 60 && lng <= 98) return 'Karachi';
  if (lat >= 24 && lat <= 72 && lng >= -170 && lng <= -50) return 'NorthAmerica';
  return 'MuslimWorldLeague';
}

export async function searchCities(query, signal) {
  const q = String(query || '').trim();
  if (q.length < 2 || typeof fetch !== 'function') return [];
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const json = await res.json();
    const list = Array.isArray(json?.results) ? json.results : [];
    return list.map((item) => {
      const parts = [item.name, item.admin1 && item.admin1 !== item.name ? item.admin1 : null, item.country].filter(Boolean);
      const label = parts.slice(0, 2).join(', ');
      const countryCode = item.country_code || '';
      const method = suggestCalculationMethod(countryCode, item.latitude, item.longitude);
      return {
        label,
        fullLabel: parts.join(', '),
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
        countryCode,
        method,
        timezone: item.timezone || null,
        madhab: ['BD', 'PK', 'IN', 'TR', 'AF'].includes(countryCode.toUpperCase()) ? 'hanafi' : 'shafi',
      };
    });
  } catch {
    return [];
  }
}

export async function reverseGeocodeCity(lat, lng) {
  if (typeof fetch !== 'function') return null;
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=en`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return null;
      const json = await res.json();
      const city = json?.city || json?.locality || json?.principalSubdivision || '';
      const country = json?.countryName || '';
      const countryCode = json?.countryCode || '';
      if (!city && !country) return null;
      return {
        label: [city, country].filter(Boolean).join(', '),
        countryCode,
        method: suggestCalculationMethod(countryCode, lat, lng),
        madhab: ['BD', 'PK', 'IN', 'TR', 'AF'].includes(countryCode.toUpperCase()) ? 'hanafi' : 'shafi',
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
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
  return out.length > 0 ? out : ['en'];
}

export function sanitizePrayerSettings(raw) {
  const methodNames = new Set(CALCULATION_METHODS.map((m) => m.value));
  const rawLat = Number(raw?.latitude);
  const rawLng = Number(raw?.longitude);
  const offsetsInput = raw?.offsets || {};
  const rawModes = offsetsInput.masjidModes || {};
  const rawFixed = offsetsInput.fixedTimes || {};

  const masjidModes = {};
  const fixedTimes = {};
  for (const p of PRAYER_LIST) {
    masjidModes[p.id] = rawModes[p.id] === 'fixed' ? 'fixed' : 'offset';
    fixedTimes[p.id] = normalizeFixedHHMM(rawFixed[p.id]);
  }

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
      masjidModes,
      fixedTimes,
      jumuahTime: normalizeFixedHHMM(offsetsInput.jumuahTime),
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
      raw?.translationLanguages ?? raw?.translation_languages ?? ['en'],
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

function getTimeZoneOffsetMs(date, timeZone) {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = dtf.formatToParts(date);
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    const h = map.hour === '24' ? '00' : map.hour;
    const asUTC = Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      Number(h),
      Number(map.minute),
      Number(map.second),
    );
    return asUTC - date.getTime();
  } catch {
    return null;
  }
}

export function zonedHHMMToDate(dateISO, hhmm, timeZone = null) {
  const match = String(hhmm || '').match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;

  const dm = String(dateISO || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!dm) return null;
  const y = Number(dm[1]);
  const mo = Number(dm[2]) - 1;
  const day = Number(dm[3]);

  if (!timeZone) {
    return new Date(y, mo, day, hours, minutes, 0, 0);
  }

  const guessUTC = new Date(Date.UTC(y, mo, day, hours, minutes, 0, 0));
  const offset1 = getTimeZoneOffsetMs(guessUTC, timeZone);
  if (offset1 === null) {
    return new Date(y, mo, day, hours, minutes, 0, 0);
  }
  const candidate = new Date(guessUTC.getTime() - offset1);
  // Second pass handles DST boundary transitions cleanly
  const offset2 = getTimeZoneOffsetMs(candidate, timeZone);
  if (offset2 !== null && offset2 !== offset1) {
    return new Date(guessUTC.getTime() - offset2);
  }
  return candidate;
}

function parseApiHHMM(hhmm, baseDate, timeZone = null, dateISO = null) {
  const iso = dateISO || getLocalDateISO(baseDate);
  return zonedHHMMToDate(iso, hhmm, timeZone);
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
  const timeZone = meta?.timeZone || null;
  const dateISO = meta?.dateISO || getLocalDateISO(baseDate);
  const fajr = parseApiHHMM(rawMap.Fajr || rawMap.fajr, baseDate, timeZone, dateISO);
  const sunrise = parseApiHHMM(rawMap.Sunrise || rawMap.sunrise, baseDate, timeZone, dateISO);
  const dhuhr = parseApiHHMM(rawMap.Dhuhr || rawMap.dhuhr, baseDate, timeZone, dateISO);
  const asr = parseApiHHMM(rawMap.Asr || rawMap.asr, baseDate, timeZone, dateISO);
  const maghrib = parseApiHHMM(rawMap.Maghrib || rawMap.maghrib, baseDate, timeZone, dateISO);
  const isha = parseApiHHMM(rawMap.Isha || rawMap.isha, baseDate, timeZone, dateISO);
  let midnight = parseApiHHMM(rawMap.Midnight || rawMap.midnight, baseDate, timeZone, dateISO);
  if (midnight && midnight.getTime() < maghrib.getTime()) {
    midnight = new Date(midnight.getTime() + 86400000);
  }

  if (!fajr || !sunrise || !dhuhr || !asr || !maghrib || !isha) return null;
  return {
    source: 'aladhan',
    raw: rawMap,
    syncedAt: meta?.syncedAt || null,
    dateISO,
    timeZone,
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
          ? {
              syncedAt: parsed.syncedAt || null,
              dateISO: parsed.dateISO || dateISO,
              timeZone: parsed.timeZone || null,
            }
          : { syncedAt: null, dateISO, timeZone: null };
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
    const timeZone = json?.data?.meta?.timezone || null;
    const syncedAt = new Date().toISOString();
    const hydrated = hydrateOnlineTimings(timingsRaw, date, { syncedAt, dateISO, timeZone });
    if (!hydrated) return null;

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          cacheKey,
          JSON.stringify({ timings: timingsRaw, syncedAt, dateISO, timeZone }),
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
  const todayISO = getLocalDateISO(now);
  const yesterday = new Date(now.getTime() - 86400000);
  const yesterdayISO = getLocalDateISO(yesterday);

  const offlineYesterday = new PrayerTimes(
    coordinates,
    yesterday,
    params,
  );
  const offlineToday = new PrayerTimes(coordinates, now, params);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const offlineTomorrow = new PrayerTimes(coordinates, tomorrow, params);

  const useOnline = Boolean(
    onlineTimings?.timings?.fajr && onlineTimings?.dateISO === todayISO,
  );
  const targetTimeZone = useOnline ? onlineTimings?.timeZone || null : null;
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
  const isPostMidnightBeforeFajr = now.getTime() < official.fajr.getTime();
  const isFriday = now.getDay() === 5;
  const displayMidnight = isPostMidnightBeforeFajr
    ? new Date((offlineYesterday.maghrib.getTime() + official.fajr.getTime()) / 2)
    : official.midnight || new Date((official.maghrib.getTime() + tomorrowFajr.getTime()) / 2);

  // Astronomical markers (Ishraq, Zawal, Last Third of Night / Tahajjud)
  const ishraqTime = addMinutes(official.sunrise, 15);
  const zawalTime = addMinutes(official.dhuhr, -10);
  const nightBaseStart = isPostMidnightBeforeFajr ? offlineYesterday.maghrib : official.maghrib;
  const nightBaseEnd = isPostMidnightBeforeFajr ? official.fajr : tomorrowFajr;
  const lastThirdStart = new Date(
    nightBaseStart.getTime() + (2 / 3) * (nightBaseEnd.getTime() - nightBaseStart.getTime()),
  );

  const endTimes = {
    fajr: official.sunrise,
    dhuhr: official.asr,
    asr: official.maghrib,
    maghrib: official.isha,
    isha: tomorrowFajr,
  };

  // Determine current waqt based on official start/end windows (including post-midnight Isha)
  let currentPrayerId = null;
  if (isPostMidnightBeforeFajr) {
    currentPrayerId = 'isha';
  } else {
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
  }

  const leadMinutes = clampLeadMinutes(settings.masjidAlertLeadMinutes);
  const masjidModes = settings.offsets?.masjidModes || {};
  const fixedTimes = settings.offsets?.fixedTimes || {};
  const jumuahFixed = normalizeFixedHHMM(settings.offsets?.jumuahTime);

  const prayers = PRAYER_LIST.map((p) => {
    const startTime = official[p.id];
    const endTime = endTimes[p.id];
    const isJumuah = isFriday && p.id === 'dhuhr';
    const useFixedMode =
      (isJumuah && Boolean(jumuahFixed)) ||
      (masjidModes[p.id] === 'fixed' && Boolean(normalizeFixedHHMM(fixedTimes[p.id])));
    const fixedHHMM =
      isJumuah && jumuahFixed ? jumuahFixed : normalizeFixedHHMM(fixedTimes[p.id]);

    let masjidTime;
    let offsetMinutes;
    if (useFixedMode && fixedHHMM) {
      masjidTime = zonedHHMMToDate(todayISO, fixedHHMM, targetTimeZone);
      offsetMinutes = Math.round((masjidTime.getTime() - startTime.getTime()) / 60000);
    } else {
      offsetMinutes = clampOffset(settings.offsets?.[p.id]);
      masjidTime = addMinutes(startTime, offsetMinutes);
    }

    const masjidAlertTime = addMinutes(masjidTime, -leadMinutes);
    const hasPassed = startTime.getTime() <= now.getTime();
    const isCurrent = !isPostMidnightBeforeFajr && currentPrayerId === p.id;

    return {
      ...p,
      displayLabel: isJumuah ? "Jumu'ah" : p.label,
      arabic: isJumuah ? 'الجمعة' : p.arabic,
      isJumuah,
      isNextDayEnd: p.id === 'isha',
      masjidMode: useFixedMode ? 'fixed' : 'offset',
      fixedTimeHHMM: fixedHHMM || '',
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
    ? isPostMidnightBeforeFajr && currentPrayerObj.id === 'isha'
      ? (() => {
          const yIshaFixed =
            masjidModes.isha === 'fixed' ? normalizeFixedHHMM(fixedTimes.isha) : '';
          const yesterdayIshaMasjid = yIshaFixed
            ? zonedHHMMToDate(yesterdayISO, yIshaFixed, targetTimeZone)
            : addMinutes(offlineYesterday.isha, currentPrayerObj.offsetMinutes);
          const yesterdayIshaMasjidAlert = addMinutes(yesterdayIshaMasjid, -leadMinutes);
          return {
            ...currentPrayerObj,
            startTime: offlineYesterday.isha,
            endTime: official.fajr,
            formattedStart: formatPrayerTime(offlineYesterday.isha),
            formattedEnd: formatPrayerTime(official.fajr),
            masjidTime: yesterdayIshaMasjid,
            formattedMasjidTime: formatPrayerTime(yesterdayIshaMasjid),
            masjidAlertTime: yesterdayIshaMasjidAlert,
            formattedMasjidAlertTime: formatPrayerTime(yesterdayIshaMasjidAlert),
            isNextDayEnd: false,
            isPostMidnight: true,
            logDateISO: yesterdayISO,
            remainingText: formatCountdown(official.fajr, now),
          };
        })()
      : {
          ...currentPrayerObj,
          logDateISO: todayISO,
          remainingText: formatCountdown(currentPrayerObj.endTime, now),
        }
    : null;

  // Next obligatory prayer whose official start is after now
  let nextPrayer = prayers.find((p) => p.startTime.getTime() > now.getTime()) || null;
  if (!nextPrayer) {
    const nextFajrOffset = clampOffset(settings.offsets?.fajr);
    const nextFajrFixed = masjidModes.fajr === 'fixed' ? normalizeFixedHHMM(fixedTimes.fajr) : '';
    const tomorrowISO = getLocalDateISO(tomorrow);
    const nextFajrMasjid = nextFajrFixed
      ? zonedHHMMToDate(tomorrowISO, nextFajrFixed, targetTimeZone)
      : addMinutes(tomorrowFajr, nextFajrOffset);
    const nextFajrEnd = offlineTomorrow.sunrise;
    nextPrayer = {
      id: 'fajr',
      label: 'Fajr',
      displayLabel: 'Fajr',
      arabic: 'الفجر',
      time: tomorrowFajr,
      startTime: tomorrowFajr,
      endTime: nextFajrEnd,
      formattedTime: formatPrayerTime(tomorrowFajr),
      formattedStart: formatPrayerTime(tomorrowFajr),
      formattedEnd: formatPrayerTime(nextFajrEnd),
      offsetMinutes: Math.round((nextFajrMasjid.getTime() - tomorrowFajr.getTime()) / 60000),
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
    isFriday,
    isPostMidnightBeforeFajr,
    sunrise: official.sunrise,
    sunriseFormatted: formatPrayerTime(official.sunrise),
    ishraqFormatted: formatPrayerTime(ishraqTime),
    zawalFormatted: formatPrayerTime(zawalTime),
    lastThirdFormatted: formatPrayerTime(lastThirdStart),
    midnightFormatted: displayMidnight ? formatPrayerTime(displayMidnight) : '--:--',
    currentPrayerId,
    currentPrayer,
    nextPrayer,
    countdownText: formatCountdown(nextPrayer.startTime, now),
    masjidCountdownText: formatCountdown(nextPrayer.masjidTime, now),
    hijriDate: formatHijriDate(now),
    gregorianDate: formatGregorianLong(now),
    timingSource: useOnline ? 'aladhan' : 'offline',
    timeZone: targetTimeZone,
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

/**
 * Shared markability guard used across Today's Prayers, Monthly History, My Focus Strip,
 * and handleSetPrayerStatus. Past days and current/passed prayers today are markable;
 * future days and upcoming same-day prayers are locked until their waqt begins.
 */
export function isPrayerMarkable(dateISO, prayerId, todayISO, schedule) {
  if (!dateISO || !todayISO) return true;
  if (dateISO > todayISO) return false;
  if (dateISO < todayISO) return true;
  const p = schedule?.prayers?.find((item) => item.id === prayerId);
  if (!p) return true;
  return Boolean(p.isCurrent || p.hasPassed);
}
