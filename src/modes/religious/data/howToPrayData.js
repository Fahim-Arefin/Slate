// Authentic Bilingual (EN / BN) How to Pray (Salah Guide) Reference Data
// Strictly grounded in the Holy Quran, Sahih al-Bukhari, Sahih Muslim & authenticated Sunan.
// Note: NO fabricated or non-prophetic spoken Niyyah formula is included.

export const DAILY_PRAYERS_GUIDE = [
  {
    id: 'fajr',
    name: { en: 'Fajr', bn: 'ফজর' },
    arabic: 'الفجر',
    window: {
      en: 'True dawn (Subh Sadiq) until just before sunrise',
      bn: 'সুবহে সাদিক থেকে সূর্যোদয়ের আগ পর্যন্ত',
    },
    sunnahBefore: { en: "2 Mu'akkadah", bn: '২ মুআক্কাদাহ' },
    fard: 2,
    sunnahAfter: { en: '—', bn: '—' },
    naflOrWitr: { en: '—', bn: '—' },
    recitation: { en: 'Aloud (Jahri)', bn: 'সশব্দে (জাহরী)' },
    shortSummary: {
      en: 'Dawn prayer — a short, serene opening to the day with immense spiritual reward.',
      bn: 'ভোরের সালাত — দিনের শুরুতে প্রশান্তিময় ও অত্যন্ত ফযীলতপূর্ণ নামায।',
    },
    rakahFlow: [
      {
        num: 1,
        label: { en: "1st Rak'ah", bn: '১ম রাকাত' },
        recitation: {
          en: 'Recite Sana, Surah Al-Fatihah + another Surah aloud.',
          bn: 'ছানা, সূরা ফাতিহা ও অন্য একটি সূরা সশব্দে পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand directly for the 2nd Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে সরাসরি ২য় রাকাতের জন্য দাঁড়ান।',
        },
      },
      {
        num: 2,
        label: { en: "2nd Rak'ah", bn: '২য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah + another Surah aloud.',
          bn: 'সূরা ফাতিহা ও অন্য একটি সূরা সশব্দে পড়ুন।',
        },
        ending: {
          en: 'After the 2nd Sujud, sit for Tashahhud, Durood Ibrahim, closing dua, and Salam.',
          bn: '২য় সিজদার পর বসে তাশাহহুদ, দরূদ ইবরাহীম, দোয়া পড়ে সালাম ফেরান।',
        },
      },
    ],
  },
  {
    id: 'dhuhr',
    name: { en: 'Dhuhr', bn: 'যোহর' },
    arabic: 'الظهر',
    window: {
      en: 'After the sun passes zenith until Asr begins',
      bn: 'সূর্য হেলে যাওয়ার পর থেকে আসরের ওয়াক্ত পর্যন্ত',
    },
    sunnahBefore: { en: "4 Mu'akkadah", bn: '৪ মুআক্কাদাহ' },
    fard: 4,
    sunnahAfter: { en: "2 Mu'akkadah", bn: '২ মুআক্কাদাহ' },
    naflOrWitr: { en: '2 Nafl (optional)', bn: '২ নফল (ঐচ্ছিক)' },
    recitation: { en: 'Silent (Sirri)', bn: 'নীরবে (সিররী)' },
    shortSummary: {
      en: 'Mid-day prayer — pause work and renew your intention calmly.',
      bn: 'দুপুরের সালাত — ব্যস্ততা থেকে বিরতি নিয়ে নীরবে হৃদয়কে সতেজ করুন।',
    },
    rakahFlow: [
      {
        num: 1,
        label: { en: "1st Rak'ah", bn: '১ম রাকাত' },
        recitation: {
          en: 'Recite Sana, Surah Al-Fatihah + another Surah silently.',
          bn: 'ছানা, সূরা ফাতিহা ও অন্য সূরা নীরবে পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 2nd Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ২য় রাকাতের জন্য দাঁড়ান।',
        },
      },
      {
        num: 2,
        label: { en: "2nd Rak'ah", bn: '২য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah + another Surah silently.',
          bn: 'সূরা ফাতিহা ও অন্য সূরা নীরবে পড়ুন।',
        },
        ending: {
          en: "Sit for first Tashahhud (At-Tahiyyat), then stand for the 3rd Rak'ah.",
          bn: 'বসে প্রথম তাশাহহুদ (আত্তাহিয়্যাতু) পড়ে ৩য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 3,
        label: { en: "3rd Rak'ah", bn: '৩য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently (in Fard, no extra Surah is added).',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন (ফরযে অতিরিক্ত সূরা নেই)।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 4th Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ৪র্থ রাকাতের জন্য দাঁড়ান।',
        },
      },
      {
        num: 4,
        label: { en: "4th Rak'ah", bn: '৪র্থ রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently.',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন।',
        },
        ending: {
          en: 'Sit for final Tashahhud, Durood Ibrahim, closing dua, and Salam right & left.',
          bn: 'বসে শেষ তাশাহহুদ, দরূদ ইবরাহীম ও দোয়া পড়ে ডানে-বামে সালাম ফেরান।',
        },
      },
    ],
  },
  {
    id: 'asr',
    name: { en: 'Asr', bn: 'আসর' },
    arabic: 'العصر',
    window: {
      en: 'Mid-afternoon (1× or 2× shadow by madhab) until sunset',
      bn: 'ছায়া ১ গুণ (শাফেয়ী) বা ২ গুণ (হানাফী) হওয়ার পর থেকে সূর্যাস্ত পর্যন্ত',
    },
    sunnahBefore: { en: "4 Ghayr Mu'akkadah", bn: '৪ গাইরে মুআক্কাদাহ' },
    fard: 4,
    sunnahAfter: { en: '—', bn: '—' },
    naflOrWitr: { en: '—', bn: '—' },
    recitation: { en: 'Silent (Sirri)', bn: 'নীরবে (সিররী)' },
    shortSummary: {
      en: 'Late-afternoon "middle prayer" — witnessed by angels and emphasized in the Quran.',
      bn: 'বিকেলের "মধ্যবর্তী সালাত" — ফেরেশতারা সাক্ষী থাকেন এবং কুরআনে বিশেষভাবে গুরুত্ব দেওয়া হয়েছে।',
    },
    rakahFlow: [
      {
        num: 1,
        label: { en: "1st Rak'ah", bn: '১ম রাকাত' },
        recitation: {
          en: 'Recite Sana, Surah Al-Fatihah + another Surah silently.',
          bn: 'ছানা, সূরা ফাতিহা ও অন্য সূরা নীরবে পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 2nd Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ২য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 2,
        label: { en: "2nd Rak'ah", bn: '২য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah + another Surah silently.',
          bn: 'সূরা ফাতিহা ও অন্য সূরা নীরবে পড়ুন।',
        },
        ending: {
          en: "Sit for first Tashahhud (At-Tahiyyat), then stand for the 3rd Rak'ah.",
          bn: 'প্রথম তাশাহহুদ (আত্তাহিয়্যাতু) পড়ে ৩য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 3,
        label: { en: "3rd Rak'ah", bn: '৩য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently (no extra Surah in Fard).',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 4th Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ৪র্থ রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 4,
        label: { en: "4th Rak'ah", bn: '৪র্থ রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently.',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন।',
        },
        ending: {
          en: 'Sit for final Tashahhud, Durood Ibrahim, closing dua, and Salam.',
          bn: 'শেষ তাশাহহুদ, দরূদ ও দোয়া পড়ে সালাম ফেরান।',
        },
      },
    ],
  },
  {
    id: 'maghrib',
    name: { en: 'Maghrib', bn: 'মাগরিব' },
    arabic: 'المغرب',
    window: {
      en: 'Immediately after sunset until twilight fades (Isha)',
      bn: 'সূর্যাস্তের পর থেকে সন্ধ্যার লাল আভা দূর হওয়া পর্যন্ত',
    },
    sunnahBefore: { en: '—', bn: '—' },
    fard: 3,
    sunnahAfter: { en: "2 Mu'akkadah", bn: '২ মুআক্কাদাহ' },
    naflOrWitr: { en: '2 Nafl (optional)', bn: '২ নফল (ঐচ্ছিক)' },
    recitation: { en: '1st 2 Aloud, 3rd Silent', bn: 'প্রথম ২টি সশব্দে, ৩য়টি নীরবে' },
    shortSummary: {
      en: 'Sunset prayer — three Fard rak’ahs offered promptly after sunset.',
      bn: 'সূর্যাস্তের সালাত — সূর্যাস্তের পর দ্রুত আদায়যোগ্য ৩ রাকাত ফরয।',
    },
    rakahFlow: [
      {
        num: 1,
        label: { en: "1st Rak'ah", bn: '১ম রাকাত' },
        recitation: {
          en: 'Recite Sana (silently), then Surah Al-Fatihah + another Surah aloud.',
          bn: 'ছানা (নীরবে), এরপর সূরা ফাতিহা ও অন্য সূরা সশব্দে পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 2nd Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ২য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 2,
        label: { en: "2nd Rak'ah", bn: '২য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah + another Surah aloud.',
          bn: 'সূরা ফাতিহা ও অন্য সূরা সশব্দে পড়ুন।',
        },
        ending: {
          en: "Sit for first Tashahhud (At-Tahiyyat), then stand for the 3rd Rak'ah.",
          bn: 'প্রথম তাশাহহুদ পড়ে ৩য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 3,
        label: { en: "3rd Rak'ah", bn: '৩য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently (no extra Surah in Fard).',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন।',
        },
        ending: {
          en: 'Sit for final Tashahhud, Durood Ibrahim, closing dua, and Salam.',
          bn: 'শেষ তাশাহহুদ, দরূদ ও দোয়া পড়ে সালাম ফেরান।',
        },
      },
    ],
  },
  {
    id: 'isha',
    name: { en: 'Isha', bn: 'এশা' },
    arabic: 'العشاء',
    window: {
      en: 'After twilight fades until Fajr (best before Islamic midnight)',
      bn: 'লাল আভা দূর হওয়ার পর থেকে ফজর পর্যন্ত (মধ্যরাতের আগে উত্তম)',
    },
    sunnahBefore: { en: "4 Ghayr Mu'akkadah", bn: '৪ গাইরে মুআক্কাদাহ' },
    fard: 4,
    sunnahAfter: { en: "2 Mu'akkadah", bn: '২ মুআক্কাদাহ' },
    naflOrWitr: { en: 'Witr (3 or odd) · 2 Nafl', bn: 'বিতর (৩ বা বেজোড়) · ২ নফল' },
    recitation: { en: '1st 2 Aloud, last 2 Silent', bn: 'প্রথম ২টি সশব্দে, শেষ ২টি নীরবে' },
    shortSummary: {
      en: 'Night prayer — concludes the obligatory day before Witr and restful sleep.',
      bn: 'রাতের সালাত — বিতর ও প্রশান্তির ঘুমের আগে দিনের শেষ ফরয নামায।',
    },
    rakahFlow: [
      {
        num: 1,
        label: { en: "1st Rak'ah", bn: '১ম রাকাত' },
        recitation: {
          en: 'Recite Sana (silently), then Surah Al-Fatihah + another Surah aloud.',
          bn: 'ছানা (নীরবে), এরপর সূরা ফাতিহা ও অন্য সূরা সশব্দে পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 2nd Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ২য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 2,
        label: { en: "2nd Rak'ah", bn: '২য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah + another Surah aloud.',
          bn: 'সূরা ফাতিহা ও অন্য সূরা সশব্দে পড়ুন।',
        },
        ending: {
          en: "Sit for first Tashahhud (At-Tahiyyat), then stand for the 3rd Rak'ah.",
          bn: 'প্রথম তাশাহহুদ পড়ে ৩য় রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 3,
        label: { en: "3rd Rak'ah", bn: '৩য় রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently (no extra Surah in Fard).',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন।',
        },
        ending: {
          en: "Complete Ruku' and two Sujud, then stand for the 4th Rak'ah.",
          bn: 'রুকু ও দুটি সিজদা শেষে ৪র্থ রাকাতে দাঁড়ান।',
        },
      },
      {
        num: 4,
        label: { en: "4th Rak'ah", bn: '৪র্থ রাকাত' },
        recitation: {
          en: 'Recite Surah Al-Fatihah silently.',
          bn: 'নীরবে শুধু সূরা ফাতিহা পড়ুন।',
        },
        ending: {
          en: 'Sit for final Tashahhud, Durood Ibrahim, closing dua, and Salam.',
          bn: 'শেষ তাশাহহুদ, দরূদ ও দোয়া পড়ে সালাম ফেরান।',
        },
      },
    ],
  },
];

export const DAILY_PRAYERS_SOURCES = [
  { label: 'Muslim 728 (12 Sunnahs)', url: 'https://sunnah.com/muslim:728' },
  { label: 'Bukhari 998 (Witr)', url: 'https://sunnah.com/bukhari:998' },
  { label: 'Abi Dawud 1271 (4 Asr)', url: 'https://sunnah.com/abudawud:1271' },
  { label: 'Bukhari 555 (Fajr & Asr)', url: 'https://sunnah.com/bukhari:555' },
];

export const SALAH_STEPS = [
  {
    id: 'prerequisites',
    step: '01',
    title: { en: 'Prerequisites & Niyyah (Intention)', bn: 'শর্তাবলী ও নিয়ত (সংকল্প)' },
    arabicTitle: 'الشروط والنية',
    badge: 'Prerequisite',
    badgeLabel: { en: 'Prerequisite', bn: 'পূর্বশর্ত' },
    summary: {
      en: 'Confirm prayer time has started, make Wudu, wear clean modest clothing, face the Qiblah, and make the intention in your heart.',
      bn: 'নামাযের ওয়াক্ত হয়েছে কি না নিশ্চিত করুন, ওযু করুন, পরিষ্কার ও শালীন পোশাক পরুন, কিবলামুখী হয়ে দাঁড়ান এবং অন্তরে নামাযের নিয়ত করুন।',
    },
    posture: {
      en: "Stand calmly facing the Qiblah (direction of the Ka'bah) on a clean spot with eyes gently lowered toward the place of Sujud.",
      bn: 'পবিত্র স্থানে কিবলামুখী হয়ে স্থিরভাবে দাঁড়ান এবং দৃষ্টি সিজদার স্থানে নত রাখুন।',
    },
    arabic: null, // Intention is strictly in the heart — no fabricated spoken Arabic formula
    pronunciation: null,
    translation: null,
    repeat: { en: 'In the heart before starting', bn: 'শুরুর পূর্বে অন্তরে' },
    tip: {
      en: 'Authentic Note: No fixed spoken Arabic formula (like "Nawaytu an usalli...") was taught by the Prophet (ﷺ) or Companions. Simply intend the prayer sincerely in your heart.',
      bn: 'বিশুদ্ধ তথ্য: নবী (ﷺ) বা সাহাবীদের থেকে মুখে নির্দিষ্ট আরবি বাক্যে নিয়ত বলার কোনো প্রমাণিত নির্দেশ নেই। শুধুমাত্র অন্তরে আন্তরিকভাবে নামাযের সংকল্প করাই যথেষ্ট।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 1', url: 'https://sunnah.com/bukhari:1' },
      { label: 'Quran 2:144', url: 'https://quran.com/2/144' },
      { label: 'Bukhari 135', url: 'https://sunnah.com/bukhari:135' },
    ],
  },
  {
    id: 'takbir',
    step: '02',
    title: { en: 'Takbiratul Ihram (Opening Takbir)', bn: 'তাকবীরে তাহরীমা (শুরুর তাকবীর)' },
    arabicTitle: 'تكبيرة الإحرام',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: 'Raise both hands and say "Allahu Akbar" to formally enter Salah.',
      bn: 'দুই হাত তুলে "আল্লাহু আকবার" বলে আনুষ্ঠানিকভাবে নামাযে প্রবেশ করুন।',
    },
    posture: {
      en: 'Raise both hands with palms facing the Qiblah (near ears or shoulders per your madhab), then place the right hand over the left.',
      bn: 'দুই হাতের তালু কিবলামুখী করে কান বা কাঁধ বরাবর তুলুন, এরপর ডান হাত বাম হাতের ওপর রাখুন।',
    },
    arabic: 'اللَّهُ أَكْبَرُ',
    pronunciation: { en: 'Allahu Akbar', bn: 'আল্লাহু আকবার' },
    translation: { en: 'Allah is the Greatest.', bn: 'আল্লাহ সর্বশ্রেষ্ঠ।' },
    repeat: { en: 'Once', bn: '১ বার' },
    tip: {
      en: 'Once Takbiratul Ihram is said, worldly speech, eating, and turning away from the Qiblah are paused until Salam.',
      bn: 'তাকবীরে তাহরীমা বলার পর সালাম ফেরানো পর্যন্ত দুনিয়াবি কথা, পানাহার ও কিবলা থেকে মুখ ঘোরানো নিষিদ্ধ।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 757', url: 'https://sunnah.com/bukhari:757' },
      { label: 'Abi Dawud 61', url: 'https://sunnah.com/abudawud:61' },
    ],
  },
  {
    id: 'qiyam-sana',
    step: '03',
    title: { en: 'Qiyam & Opening Dua (Sana)', bn: 'কিয়াম ও ছানা (দোয়া ইস্তিফতাহ)' },
    arabicTitle: 'دعاء الاستفتاح',
    badge: 'Sunnah',
    badgeLabel: { en: 'Sunnah', bn: 'সুন্নাহ' },
    summary: {
      en: 'Stand upright calmly and recite the opening praise silently before Surah Al-Fatihah.',
      bn: 'স্থির হয়ে দাঁড়িয়ে সূরা ফাতিহার আগে নীরবে ছানা পাঠ করুন।',
    },
    posture: {
      en: 'Keep gaze lowered toward the spot of prostration, back straight, hands folded comfortably.',
      bn: 'দৃষ্টি সিজদার স্থানে রেখে মেরুদণ্ড সোজা ও হাত স্থির অবস্থায় রাখুন।',
    },
    arabic:
      'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَىٰ جَدُّكَ، وَلَا إِلَٰهَ غَيْرُكَ',
    pronunciation: {
      en: "Subhanaka Allahumma wa bihamdika, wa tabarakasmuka, wa ta'ala jadduka, wa la ilaha ghayruk.",
      bn: 'সুবহানাকা আল্লাহুম্মা ওয়া বিহামদিকা, ওয়া তাবারাকাসমুকা, ওয়া তা‘আলা জাদ্দুকা, ওয়া লা ইলাহা গাইরুক।',
    },
    translation: {
      en: 'Glory be to You, O Allah, and praise be to You. Blessed is Your name, exalted is Your majesty, and there is no deity worthy of worship besides You.',
      bn: 'হে আল্লাহ! আমি আপনার পবিত্রতা ও প্রশংসা ঘোষণা করছি। আপনার নাম বরকতময়, আপনার মর্যাদা সুউচ্চ এবং আপনি ছাড়া সত্য কোনো ইলাহ নেই।',
    },
    repeat: { en: "Once in the 1st Rak'ah only", bn: 'শুধুমাত্র ১ম রাকাতে ১ বার' },
    tip: {
      en: "Other authentic opening duas (e.g., Allahumma ba'id bayni... in Bukhari 744) are also Sunnah. Follow Sana silently with A'udhu billah and Bismillah.",
      bn: 'অন্যান্য সহীহ ছানা (যেমন বুখারী ৭৪৪-এর "আল্লাহুম্মা বায়িদ বাইনী...") পড়াও সুন্নাহ। ছানার পর নীরবে আ‘ঊযুবিল্লাহ ও বিসমিল্লাহ পড়ুন।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [
      { label: 'Abi Dawud 775', url: 'https://sunnah.com/abudawud:775' },
      { label: 'Bukhari 744 (alt)', url: 'https://sunnah.com/bukhari:744' },
    ],
  },
  {
    id: 'fatihah',
    step: '04',
    title: { en: 'Surah Al-Fatihah & Extra Surah', bn: 'সূরা ফাতিহা ও অতিরিক্ত সূরা' },
    arabicTitle: 'الفاتحة والسورة',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: "Recite Surah Al-Fatihah in every Rak'ah, followed by another Surah (or verses) in the first two Rak'ahs of Fard (and every Rak'ah of Sunnah/Nafl).",
      bn: 'প্রতি রাকাতে সূরা ফাতিহা পড়ুন; এরপর ফরযের প্রথম দুই রাকাতে (এবং সুন্নাহ/নফলের প্রতি রাকাতে) অন্য একটি সূরা বা কয়েকটি আয়াত মিলান।',
    },
    posture: {
      en: 'Remain standing calmly with hands folded. Say "Ameen" after completing Al-Fatihah.',
      bn: 'স্থির হয়ে দাঁড়িয়ে থাকুন এবং সূরা ফাতিহা শেষে "আমীন" বলুন।',
    },
    arabic:
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ۝ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمَٰنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    pronunciation: {
      en: "Bismillahir-Rahmanir-Rahim. Al-hamdu lillahi Rabbil-'alamin. Ar-Rahmanir-Rahim. Maliki yawmid-din. Iyyaka na'budu wa iyyaka nasta'in. Ihdinas-siratal-mustaqim. Siratal-ladhina an'amta 'alayhim, ghayril-maghdubi 'alayhim wa lad-dallin.",
      bn: 'বিসমিল্লাহির রাহমানির রাহীম। আলহামদু লিল্লাহি রাব্বিল ‘আলামীন। আর-রাহমানির রাহীম। মালিকি ইয়াওমিদ্দীন। ইয়্যাকা না‘বুদু ওয়া ইয়্যাকা নাসতা‘ঈন। ইহদিনাস সিরাতাল মুস্তাকীম। সিরাতাল্লাযীনা আন‘আমতা ‘আলাইহিম, গাইরিল মাগদূবি ‘আলাইহিম ওয়ালাদ্দাল্লীন।',
    },
    translation: {
      en: 'In the name of Allah, the Entirely Merciful, the Especially Merciful. All praise is due to Allah, Lord of the worlds. The Entirely Merciful, the Especially Merciful. Sovereign of the Day of Recompense. It is You we worship and You we ask for help. Guide us to the straight path — the path of those upon whom You have bestowed favor, not of those who have evoked anger or of those who are astray.',
      bn: 'পরম করুণাময় অসীম দয়ালু আল্লাহর নামে। সকল প্রশংসা জগতসমূহের প্রতিপালক আল্লাহর জন্য। যিনি পরম করুণাময়, অসীম দয়ালু। বিচার দিনের মালিক। আমরা কেবল আপনারই ইবাদত করি এবং কেবল আপনারই সাহায্য চাই। আমাদেরকে সরল পথ প্রদর্শন করুন—তাদের পথ, যাদের প্রতি আপনি অনুগ্রহ করেছেন; তাদের নয় যারা ক্রোধে পতিত ও পথভ্রষ্ট হয়েছে।',
    },
    repeat: { en: "Every Rak'ah", bn: 'প্রতি রাকাতে' },
    tip: {
      en: 'Recite each verse with a slight pause — Allah responds to every single ayah of Al-Fatihah as you recite it (Sahih Muslim 395).',
      bn: 'প্রতিটি আয়াতে একটু থেমে শান্তভাবে পড়ুন—আল্লাহ প্রতিটি আয়াতের জবাব দেন (সহীহ মুসলিম ৩৯৫)।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 1:1–7', url: 'https://quran.com/1' },
      { label: 'Bukhari 756', url: 'https://sunnah.com/bukhari:756' },
      { label: 'Muslim 395', url: 'https://sunnah.com/muslim:395' },
    ],
  },
  {
    id: 'ruku',
    step: '05',
    title: { en: "Ruku' (Bowing)", bn: 'রুকু (মাথা নত করা)' },
    arabicTitle: 'الركوع',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: 'Say "Allahu Akbar", bow with a straight level back, grip your knees, and glorify Allah calmly.',
      bn: '"আল্লাহু আকবার" বলে পিঠ সোজা রেখে ঝুঁকে দুই হাঁটু ধরুন এবং শান্তভাবে তাসবীহ পড়ুন।',
    },
    posture: {
      en: 'Keep back and head level with each other, arms straight, fingers spread firmly over your knees.',
      bn: 'পিঠ ও মাথা সমান্তরাল রাখুন, হাত সোজা রেখে আঙ্গুলগুলো হাঁটুর ওপর ছড়িয়ে ধরুন।',
    },
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    pronunciation: { en: "Subhana Rabbiyal-'Azim", bn: 'সুবহানা রাব্বিয়াল ‘আযীম' },
    translation: { en: 'Glory be to my Lord, the Most Great.', bn: 'আমার মহান প্রতিপালকের পবিত্রতা ঘোষণা করছি।' },
    repeat: { en: 'At least 3 times (odd preferred)', bn: 'কমপক্ষে ৩ বার (বেজোড় উত্তম)' },
    tip: {
      en: "Do not rush — pause until every joint settles calmly (Tuma'ninah), which is a required pillar of Salah.",
      bn: 'তাড়াহুড়ো করবেন না—প্রতিটি অঙ্গ স্থির হওয়া (তুমআনীনা) নামাযের অন্যতম আবশ্যক রুকন।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [
      { label: 'Muslim 772', url: 'https://sunnah.com/muslim:772' },
      { label: 'Abi Dawud 870', url: 'https://sunnah.com/abudawud:870' },
    ],
  },
  {
    id: 'itidal',
    step: '06',
    title: { en: "Rising from Ruku' (I'tidal / Qawmah)", bn: 'রুকু থেকে সোজা হয়ে দাঁড়ানো (কাওমা)' },
    arabicTitle: 'الاعتدال',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: "Rise back upright while reciting Sami'Allahu liman hamidah, then praise Allah briefly.",
      bn: 'রুকু থেকে সম্পূর্ণ সোজা হয়ে দাঁড়াতে দাঁড়াতে সামিআল্লাহু লিমান হামিদাহ বলুন, এরপর রব্বানা ওয়া লাকাল হামদ বলুন।',
    },
    posture: {
      en: 'Stand completely straight and still for a moment before descending into Sujud.',
      bn: 'সিজদায় যাওয়ার আগে এক মুহূর্তের জন্য সম্পূর্ণ সোজা ও স্থির হয়ে দাঁড়ান।',
    },
    arabic: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ — رَبَّنَا وَلَكَ الْحَمْدُ',
    pronunciation: {
      en: "Sami'Allahu liman hamidah. Rabbana wa lakal-hamd.",
      bn: 'সামি‘আল্লাহু লিমান হামিদাহ। রব্বানা ওয়া লাকাল হামদ।',
    },
    translation: {
      en: 'Allah hears the one who praises Him. Our Lord, to You belongs all praise.',
      bn: 'যে তাঁর প্রশংসা করে আল্লাহ তার কথা শোনেন। হে আমাদের রব! সকল প্রশংসা আপনারই।',
    },
    repeat: {
      en: 'Once (behind an Imam, say Rabbana wa lakal-hamd)',
      bn: '১ বার (ইমামের পেছনে শুধু রব্বানা ওয়া লাকাল হামদ)',
    },
    tip: {
      en: 'Stand upright calmly before lowering into prostration.',
      bn: 'সিজদায় যাওয়ার আগে শান্তভাবে সোজা হয়ে দাঁড়ানো জরুরি।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [{ label: 'Bukhari 789', url: 'https://sunnah.com/bukhari:789' }],
  },
  {
    id: 'sujud-1',
    step: '07',
    title: { en: 'First Sujud (Prostration)', bn: 'প্রথম সিজদা' },
    arabicTitle: 'السجدة الأولى',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: 'Lower down saying "Allahu Akbar" resting 7 bones on the ground: forehead+nose, both palms, both knees, and toes of both feet.',
      bn: '"আল্লাহু আকবার" বলে ৭টি অঙ্গ মাটিতে রেখে সিজদা করুন: কপাল ও নাক, দুই হাতের তালু, দুই হাঁটু ও দুই পায়ের আঙ্গুল।',
    },
    posture: {
      en: 'Keep elbows lifted off the floor and away from your sides, palms flat near shoulders/ears, toes pointed toward the Qiblah.',
      bn: 'কনুই মাটি থেকে ও শরীরের পাশ থেকে আলাদা রাখুন, তালু কাঁধ বা কানের পাশে রাখুন এবং পায়ের আঙ্গুল কিবলামুখী রাখুন।',
    },
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَىٰ',
    pronunciation: { en: "Subhana Rabbiyal-A'la", bn: 'সুবহানা রাব্বিয়াল আ‘লা' },
    translation: { en: 'Glory be to my Lord, the Most High.', bn: 'আমার সুউচ্চ প্রতিপালকের পবিত্রতা ঘোষণা করছি।' },
    repeat: { en: 'At least 3 times', bn: 'কমপক্ষে ৩ বার' },
    tip: {
      en: 'A servant is closest to Allah while in prostration — make heartfelt personal duas in Sujud (Sahih Muslim 482).',
      bn: 'বান্দা সিজদায় থাকা অবস্থায় আল্লাহর সবচেয়ে নিকটবর্তী থাকে—সিজদায় আন্তরিকভাবে দোয়া করুন (সহীহ মুসলিম ৪৮২)।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 812', url: 'https://sunnah.com/bukhari:812' },
      { label: 'Muslim 482', url: 'https://sunnah.com/muslim:482' },
    ],
  },
  {
    id: 'jalsa',
    step: '08',
    title: { en: 'Jalsa (Sitting Between the Two Sujud)', bn: 'জালসা (দুই সিজদার মাঝে বসা)' },
    arabicTitle: 'الجلسة بين السجدتين',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: 'Rise saying "Allahu Akbar", sit upright calmly, and ask Allah for forgiveness.',
      bn: '"আল্লাহু আকবার" বলে সোজা হয়ে বসুন এবং আল্লাহর কাছে ক্ষমা প্রার্থনা করুন।',
    },
    posture: {
      en: 'Hands resting on thighs/knees (commonly resting on the left foot with right foot upright, toes toward Qiblah).',
      bn: 'হাত উরু বা হাঁটুর ওপর রাখুন (বাম পা বিছিয়ে বসে ডান পা খাড়া রাখা সুন্নাহ)।',
    },
    arabic: 'رَبِّ اغْفِرْ لِي، رَبِّ اغْفِرْ لِي',
    pronunciation: { en: 'Rabbighfir li, Rabbighfir li', bn: 'রব্বিগফির লী, রব্বিগফির লী' },
    translation: { en: 'My Lord, forgive me; my Lord, forgive me.', bn: 'হে আমার রব, আমাকে ক্ষমা করুন; আমাকে ক্ষমা করুন।' },
    repeat: { en: 'Twice (or the fuller Sunnah dua)', bn: '২ বার' },
    tip: {
      en: 'Pause fully upright before lowering into the second Sujud — rushing Jalsa is a very common error.',
      bn: 'দ্বিতীয় সিজদায় যাওয়ার আগে পিঠ সোজা করে এক মুহূর্ত স্থির হয়ে বসুন।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [
      { label: 'Abi Dawud 874', url: 'https://sunnah.com/abudawud:874' },
      { label: 'Bukhari 757', url: 'https://sunnah.com/bukhari:757' },
    ],
  },
  {
    id: 'sujud-2',
    step: '09',
    title: { en: "Second Sujud & Next Rak'ah", bn: 'দ্বিতীয় সিজদা ও পরবর্তী রাকাত' },
    arabicTitle: 'السجدة الثانية',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: "Say \"Allahu Akbar\", perform a second prostration just like the first, then rise for the next Rak'ah (or sit after the 2nd / final Rak'ah).",
      bn: '"আল্লাহু আকবার" বলে প্রথমটির মতোই দ্বিতীয় সিজদা করুন; এরপর পরবর্তী রাকাতের জন্য দাঁড়ান (বা ২য়/শেষ রাকাতে বসুন)।',
    },
    posture: {
      en: 'Same 7 bones resting calmly on the ground as in the first Sujud.',
      bn: 'প্রথম সিজদার মতোই ৭টি অঙ্গ মাটিতে স্থির রাখুন।',
    },
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَىٰ',
    pronunciation: { en: "Subhana Rabbiyal-A'la", bn: 'সুবহানা রাব্বিয়াল আ‘লা' },
    translation: { en: 'Glory be to my Lord, the Most High.', bn: 'আমার সুউচ্চ প্রতিপালকের পবিত্রতা ঘোষণা করছি।' },
    repeat: { en: 'At least 3 times', bn: 'কমপক্ষে ৩ বার' },
    tip: {
      en: "One complete Rak'ah ends here. Repeat from Step 04 (Al-Fatihah) for each remaining Rak'ah.",
      bn: 'এখানে একটি পূর্ণ রাকাত শেষ হয়। পরবর্তী রাকাতের জন্য ধাপ ০৪ থেকে পুনরাবৃত্তি করুন।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [{ label: 'Bukhari 812', url: 'https://sunnah.com/bukhari:812' }],
  },
  {
    id: 'tashahhud',
    step: '10',
    title: { en: 'Tashahhud, Durood Ibrahim & Closing Dua', bn: 'তাশাহহুদ, দরূদ ইবরাহীম ও শেষ দোয়া' },
    arabicTitle: 'التشهد والصلاة الإبراهيمية',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: "Sit after every 2nd Rak'ah to recite At-Tahiyyat. In the final sitting ONLY, add Durood Ibrahim and a Prophetic closing dua before Salam.",
      bn: 'প্রতি ২য় রাকাত শেষে বসে আত্তাহিয়্যাতু পড়ুন। শুধুমাত্র শেষ বৈঠকে এর সাথে দরূদ ইবরাহীম ও মাসনূন দোয়া পড়ে সালাম ফেরান।',
    },
    posture: {
      en: 'Hands resting on thighs/knees. Raise the right index finger during the Shahadah testimony.',
      bn: 'হাত উরু বা হাঁটুর ওপর রাখুন এবং শাহাদাত ("আশহাদু আল লা ইলাহা...") বলার সময় ডান হাতের তর্জনী তুলুন।',
    },
    arabic:
      'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَىٰ عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
    pronunciation: {
      en: "At-tahiyyatu lillahi was-salawatu wat-tayyibat. As-salamu 'alayka ayyuhan-Nabiyyu wa rahmatullahi wa barakatuh. As-salamu 'alayna wa 'ala 'ibadillahis-salihin. Ash-hadu an la ilaha illallah, wa ash-hadu anna Muhammadan 'abduhu wa rasuluh.",
      bn: 'আত্তাহিয়্যাতু লিল্লাহি ওয়াস সালাওয়াতু ওয়াত তাইয়্যিবাত। আস-সালামু ‘আলাইকা আইয়্যুহান নাবিয়্যু ওয়া রাহমাতুল্লাহি ওয়া বারাকাতুহ। আস-সালামু ‘আলাইনা ওয়া ‘আলা ‘ইবাদিল্লাহিস সালিহীন। আশহাদু আল লা ইলাহা ইল্লাল্লাহ, ওয়া আশহাদু আন্না মুহাম্মাদান ‘আবদুহু ওয়া রাসূলুহ।',
    },
    translation: {
      en: 'All compliments, prayers, and pure words are due to Allah. Peace be upon you, O Prophet, and the mercy of Allah and His blessings. Peace be upon us and upon the righteous servants of Allah. I bear witness that there is no deity worthy of worship except Allah, and I bear witness that Muhammad is His servant and Messenger.',
      bn: 'সকল মৌখিক, শারীরিক ও আর্থিক ইবাদত আল্লাহর জন্য। হে নবী! আপনার ওপর শান্তি, আল্লাহর রহমত ও বরকত বর্ষিত হোক। আমাদের ওপর এবং আল্লাহর নেক বান্দাদের ওপরও শান্তি বর্ষিত হোক। আমি সাক্ষ্য দিচ্ছি যে আল্লাহ ছাড়া আর কোনো সত্য ইলাহ নেই এবং মুহাম্মদ (ﷺ) তাঁর বান্দা ও রাসূল।',
    },
    repeat: {
      en: 'First sitting: At-Tahiyyat only · Final sitting: + Durood & Dua below',
      bn: 'প্রথম বৈঠকে: শুধু আত্তাহিয়্যাতু · শেষ বৈঠকে: নিচের দরূদ ও দোয়াসহ',
    },
    tip: {
      en: 'In the final sitting, recite the complete Durood Ibrahim and Prophetic closing dua shown right below before Salam.',
      bn: 'শেষ বৈঠকে সালামের আগে নিচে দেওয়া পূর্ণ দরূদ ইবরাহীম ও মাসনূন দোয়া পাঠ করুন।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [{ label: 'Bukhari 831', url: 'https://sunnah.com/bukhari:831' }],
    additionalRecitations: [
      {
        id: 'durood_ibrahim',
        title: { en: 'Durood Ibrahim (Final Sitting)', bn: 'দরূদ ইবরাহীম (শেষ বৈঠক)' },
        timingNote: { en: 'Right after At-Tahiyyat in the final sitting', bn: 'শেষ বৈঠকে আত্তাহিয়্যাতুর পর' },
        arabic:
          'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ. اللَّهُمَّ بَارِكْ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَىٰ إِبْرَاهِيمَ وَعَلَىٰ آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ',
        pronunciation: {
          en: "Allahumma salli 'ala Muhammadin wa 'ala ali Muhammad, kama sallayta 'ala Ibrahima wa 'ala ali Ibrahim, innaka Hamidum-Majid. Allahumma barik 'ala Muhammadin wa 'ala ali Muhammad, kama barakta 'ala Ibrahima wa 'ala ali Ibrahim, innaka Hamidum-Majid.",
          bn: 'আল্লাহুম্মা সাল্লি ‘আলা মুহাম্মাদিও ওয়া ‘আলা আলি মুহাম্মাদ, কামা সাল্লাইতা ‘আলা ইবরাহীমা ওয়া ‘আলা আলি ইবরাহীম, ইন্নাকা হামীদুম মাজীদ। আল্লাহুম্মা বারিক ‘আলা মুহাম্মাদিও ওয়া ‘আলা আলি মুহাম্মাদ, কামা বারাকতা ‘আলা ইবরাহীমা ওয়া ‘আলা আলি ইবরাহীম, ইন্নাকা হামীদুম মাজীদ।',
        },
        translation: {
          en: 'O Allah, send peace and honor upon Muhammad and the family of Muhammad, as You sent peace upon Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious. O Allah, bless Muhammad and the family of Muhammad, as You blessed Ibrahim and the family of Ibrahim; indeed, You are Praiseworthy and Glorious.',
          bn: 'হে আল্লাহ! মুহাম্মদ (ﷺ) ও তাঁর পরিবারের ওপর রহমত নাযিল করুন, যেমন আপনি ইবরাহীম (আঃ) ও তাঁর পরিবারের ওপর রহমত নাযিল করেছিলেন। নিশ্চয় আপনি প্রশংসিত ও সম্মানিত। হে আল্লাহ! মুহাম্মদ (ﷺ) ও তাঁর পরিবারের ওপর বরকত নাযিল করুন, যেমন আপনি ইবরাহীম (আঃ) ও তাঁর পরিবারের ওপর বরকত নাযিল করেছিলেন। নিশ্চয় আপনি প্রশংসিত ও সম্মানিত।',
        },
        grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
        sources: [{ label: 'Bukhari 3370', url: 'https://sunnah.com/bukhari:3370' }],
      },
      {
        id: 'closing_dua_salam',
        title: { en: 'Prophetic Closing Dua Before Salam', bn: 'সালামের পূর্বে মাসনূন দোয়া' },
        timingNote: { en: 'After Durood Ibrahim, right before Salam', bn: 'দরূদ ইবরাহীমের পর, সালামের আগে' },
        arabic:
          'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ جَهَنَّمَ، وَمِنْ عَذَابِ الْقَبْرِ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ، وَمِنْ شَرِّ فِتْنَةِ الْمَسِيحِ الدَّجَّالِ',
        pronunciation: {
          en: "Allahumma inni a'udhu bika min 'adhabi jahannam, wa min 'adhabil-qabr, wa min fitnatil-mahya wal-mamat, wa min sharri fitnatil-masihid-dajjal.",
          bn: 'আল্লাহুম্মা ইন্নী আ‘ঊযু বিকা মিন ‘আযাবি জাহান্নাম, ওয়া মিন ‘আযাবিল ক্বাবর, ওয়া মিন ফিতনাতিল মাহইয়া ওয়াল মামাত, ওয়া মিন শাররি ফিতনাতিল মাসীহিদ দাজ্জাল।',
        },
        translation: {
          en: 'O Allah, I seek refuge in You from the punishment of Hell, from the punishment of the grave, from the trials of life and death, and from the evil trial of the Dajjal.',
          bn: 'হে আল্লাহ! আমি আপনার কাছে জাহান্নামের আযাব, কবরের আযাব, জীবন ও মৃত্যুর ফিতনা এবং দাজ্জালের অনিষ্টকারিতা থেকে আশ্রয় চাই।',
        },
        virtue: {
          en: 'You may also add Abu Bakr’s dua taught by the Prophet (ﷺ): "Allahumma inni zalamtu nafsi zulman kathira..." (Bukhari 834).',
          bn: 'এছাড়া নবী (ﷺ) আবু বকর (রাঃ)-কে শেখানো দোয়াটিও পড়া যায়: "আল্লাহুম্মা ইন্নী যালামতু নাফসী যুলমান কাছীরা..." (বুখারী ৮৩৪)।',
        },
        grade: { en: 'Sahih', bn: 'সহীহ' },
        sources: [
          { label: 'Muslim 588', url: 'https://sunnah.com/muslim:588' },
          { label: 'Bukhari 834', url: 'https://sunnah.com/bukhari:834' },
        ],
      },
    ],
  },
  {
    id: 'taslim',
    step: '11',
    title: { en: 'Taslim (Closing Salam)', bn: 'তাসলীম (সালাম ফেরানো)' },
    arabicTitle: 'التسليم',
    badge: 'Pillar (Fard)',
    badgeLabel: { en: 'Pillar (Fard)', bn: 'রুকন (ফরয)' },
    summary: {
      en: 'Turn your head gently to the right and then to the left, saying the Salam each time to conclude Salah.',
      bn: 'প্রথমে ডান দিকে এবং এরপর বাম দিকে মুখ ঘুরিয়ে সালাম দিয়ে নামায সম্পন্ন করুন।',
    },
    posture: {
      en: 'Look toward your right shoulder for the first Salam, then smoothly toward your left shoulder for the second.',
      bn: 'প্রথম সালামে ডান কাঁধের দিকে এবং দ্বিতীয় সালামে বাম কাঁধের দিকে দৃষ্টি দিন।',
    },
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ',
    pronunciation: {
      en: "As-salamu 'alaykum wa rahmatullah",
      bn: 'আস-সালামু ‘আলাইকুম ওয়া রাহমাতুল্লাহ',
    },
    translation: {
      en: 'Peace and the mercy of Allah be upon you.',
      bn: 'আপনাদের ওপর শান্তি ও আল্লাহর রহমত বর্ষিত হোক।',
    },
    repeat: { en: 'Once right, once left', bn: 'ডানে ১ বার, বামে ১ বার' },
    tip: {
      en: 'Continue calmly into the authentic post-prayer adhkar in the After Prayer tab.',
      bn: 'সালামের পর শান্তভাবে "After Prayer" ট্যাবে থাকা সহীহ যিকিরসমূহ পাঠ করুন।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [
      { label: 'Muslim 582', url: 'https://sunnah.com/muslim:582' },
      { label: 'Abi Dawud 996', url: 'https://sunnah.com/abudawud:996' },
    ],
  },
];

export const PRAYER_ESSENTIALS = [
  {
    id: 'types',
    title: { en: 'Types of Rakats', bn: 'রাকাতের প্রকারভেদ' },
    items: [
      {
        term: { en: 'Fard (Obligatory)', bn: 'ফরয (আবশ্যক)' },
        desc: {
          en: 'Must be performed every day (17 total across Fajr, Dhuhr, Asr, Maghrib, Isha). Missing intentionally is a serious sin.',
          bn: 'প্রতিদিন ৫ ওয়াক্তে মোট ১৭ রাকাত ফরয আদায় করা অবশ্যকর্তব্য। ইচ্ছাকৃতভাবে ত্যাগ করা বড় গুনাহ।',
        },
      },
      {
        term: { en: "Sunnah Mu'akkadah", bn: 'সুন্নাতে মুআক্কাদাহ' },
        desc: {
          en: 'Emphasized prophetic prayers (12 daily Rawatib). Guarding them earns a house in Paradise (Sahih Muslim 728).',
          bn: 'নবী (ﷺ)-এর নিয়মিত আদায়কৃত ১২ রাকাত সুন্নাহ—যা আদায় করলে জান্নাতে একটি ঘর তৈরি হয় (মুসলিম ৭২৮)।',
        },
      },
      {
        term: { en: 'Nafl & Voluntary', bn: 'নফল ও ঐচ্ছিক' },
        desc: {
          en: 'Extra prayers for closeness to Allah (e.g., Duha, Tahajjud, 2 before/after Fard).',
          bn: 'আল্লাহর নৈকট্য অর্জনের জন্য অতিরিক্ত সালাত (যেমন: চাশত/দুহা, তাহাজ্জুদ ইত্যাদি)।',
        },
      },
      {
        term: { en: 'Witr', bn: 'বিতর' },
        desc: {
          en: 'Odd-numbered closing night prayer after Isha (3 rak’ahs Wajib in Hanafi; 1, 3, or odd Sunnah Mu’akkadah in other schools).',
          bn: 'এশার পর রাতের শেষ বেজোড় সালাত (হানাফীতে ৩ রাকাত ওয়াজিব; অন্য মাযহাবে ১, ৩ বা বেজোড় সুন্নাতে মুআক্কাদাহ)।',
        },
      },
    ],
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [
      { label: 'Muslim 728', url: 'https://sunnah.com/muslim:728' },
      { label: 'Bukhari 998', url: 'https://sunnah.com/bukhari:998' },
    ],
  },
  {
    id: 'jamaat',
    title: { en: "Praying in Jama'at (Congregation)", bn: 'জামাতে সালাত আদায়' },
    items: [
      {
        term: { en: '27× Reward', bn: '২৭ গুণ সওয়াব' },
        desc: {
          en: 'Prayer in congregation carries 27 times the reward of praying alone (Sahih al-Bukhari 645).',
          bn: 'একাকী নামাযের চেয়ে জামাতে নামাযের সওয়াব ২৭ গুণ বেশি (বুখারী ৬৪৫)।',
        },
      },
      {
        term: { en: 'Straight Rows', bn: 'কাতার সোজা রাখা' },
        desc: {
          en: 'Stand shoulder-to-shoulder calmly without gaps or rushing.',
          bn: 'ফাঁকা না রেখে কাঁধে কাঁধ মিলিয়ে সোজা হয়ে দাঁড়ান।',
        },
      },
      {
        term: { en: 'Follow the Imam', bn: 'ইমামের অনুসরণ' },
        desc: {
          en: "Never precede the Imam in Takbir, Ruku', or Sujud — move right after him.",
          bn: 'তাকবীর, রুকু বা সিজদায় ইমামের আগে যাবেন না—তাঁর পরপরই অনুসরণ করুন।',
        },
      },
      {
        term: { en: 'Joining Late (Masbuq)', bn: 'দেরিতে যুক্ত হওয়া (মাসবূক)' },
        desc: {
          en: 'Join immediately in whichever posture the Imam is in. After he finishes Salam, stand and complete missed rak’ahs.',
          bn: 'ইমাম যে অবস্থায় আছেন তাতেই যুক্ত হন; তিনি সালাম ফেরালে দাঁড়িয়ে বাকি রাকাতগুলো আদায় করুন।',
        },
      },
    ],
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 645', url: 'https://sunnah.com/bukhari:645' },
      { label: 'Bukhari 723', url: 'https://sunnah.com/bukhari:723' },
    ],
  },
  {
    id: 'qada',
    title: { en: 'Making Up Missed Prayers (Qada)', bn: 'কাযা নামায আদায়' },
    items: [
      {
        term: { en: 'Pray When You Remember', bn: 'স্মরণ হওয়ামাত্র আদায়' },
        desc: {
          en: 'Whoever forgets a prayer or sleeps through it should offer it as soon as they remember (Bukhari 597 & Muslim 684).',
          bn: 'কেউ ভুলে গেলে বা ঘুমিয়ে থাকলে স্মরণ হওয়ামাত্র তা আদায় করে নেবে (বুখারী ৫৯৭ ও মুসলিম ৬৮৪)।',
        },
      },
      {
        term: { en: 'Which Rakats', bn: 'কোন রাকাতগুলো' },
        desc: {
          en: 'Missed Fard prayers (plus Witr in Hanafi) require Qada — regular Sunnah/Nafl do not.',
          bn: 'শুধুমাত্র ফরয (এবং হানাফীতে বিতর) নামাযের কাযা ওয়াজিব—সাধারণ সুন্নাহ/নফল নয়।',
        },
      },
      {
        term: { en: 'Prayed Solo', bn: 'একাকী আদায়' },
        desc: {
          en: 'Missed daily prayers are made up individually (Solo), not in regular mosque congregation.',
          bn: 'ব্যক্তিগত কাযা নামায একাকী আদায় করতে হয়।',
        },
      },
      {
        term: { en: 'Tawbah & Steadiness', bn: 'তাওবা ও ধারাবাহিকতা' },
        desc: {
          en: 'Never despair over past gaps — seek Allah’s forgiveness sincerely and make steady progress.',
          bn: 'অতীতের ভুল নিয়ে হতাশ হবেন না—আন্তরিক তাওবা করে ধীরে ধীরে নিয়মিত হন।',
        },
      },
    ],
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 597', url: 'https://sunnah.com/bukhari:597' },
      { label: 'Muslim 684', url: 'https://sunnah.com/muslim:684' },
    ],
  },
];

export const MADHAB_TRANSPARENCY_NOTE = {
  title: {
    en: 'Note on the Four Sunni Madhabs (Valid Differences)',
    bn: 'চার মাযহাবের গ্রহণযোগ্য মতপার্থক্য সম্পর্কে স্বচ্ছ নোট',
  },
  body: {
    en: "Minor differences exist in hand placement, raising hands (Raf' al-Yadayn), Witr count, and Asr shadow timing across the Hanafi, Shafi'i, Maliki, and Hanbali schools. All four are rooted in authentic prophetic evidence — follow the trusted guidance of your local scholar consistently and peacefully.",
    bn: 'হাত বাঁধার স্থান, রফউল ইয়াদাইন, বিতরের রাকাত সংখ্যা ও আসরের ছায়ার সময় নিয়ে হানাফী, শাফেয়ী, মালিকী ও হাম্বলী মাযহাবের মধ্যে সামান্য পার্থক্য রয়েছে। চারটি মতই প্রামাণ্য দলিলভিত্তিক—তাই আপনার বিশ্বস্ত আলেম বা মাযহাব অনুযায়ী শান্ত ও ধারাবাহিকভাবে আমল করুন।',
  },
};
