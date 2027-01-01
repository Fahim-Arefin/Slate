// Authentic Bilingual (EN / BN) Before Prayer, Wudu & Adhan Reference Data
// Sources: Holy Quran, Sahih al-Bukhari, Sahih Muslim, and authenticated Sunan narrations.

export const PRE_PRAYER_CHECKLIST = [
  {
    id: 'wudu',
    title: { en: 'Fresh Wudu (Ablution)', bn: 'পবিত্র ওযু' },
    detail: {
      en: 'Ensure you are in a state of ritual purity before standing for Salah.',
      bn: 'সালাতের জন্য দাঁড়ানোর আগে পবিত্র অবস্থায় (ওযু সহ) থাকা নিশ্চিত করুন।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
      { label: 'Bukhari 135', url: 'https://sunnah.com/bukhari:135' },
    ],
  },
  {
    id: 'clothes',
    title: { en: 'Clean Body & Clothes', bn: 'পবিত্র শরীর ও পোশাক' },
    detail: {
      en: 'Remove any visible impurity (najasah) from your body and garments.',
      bn: 'শরীর ও পোশাকে কোনো দৃশ্যমান অপবিত্রতা (নাজাসাত) থাকলে তা পরিষ্কার করুন।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 74:4', url: 'https://quran.com/74/4' }],
  },
  {
    id: 'awrah',
    title: { en: 'Proper Covering (Satr / Awrah)', bn: 'সতর ঢাকা (শালীন পোশাক)' },
    detail: {
      en: 'Wear modest, opaque clothing covering the required Awrah for Salah.',
      bn: 'নামাযের জন্য নির্ধারিত সতর ঢেকে শালীন ও অপারদর্শী পোশাক পরিধান করুন।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 7:31', url: 'https://quran.com/7/31' }],
  },
  {
    id: 'spot',
    title: { en: 'Clean Prayer Spot', bn: 'পবিত্র নামাযের স্থান' },
    detail: {
      en: 'Pray on a clean mat or surface free from impurities and distractions.',
      bn: 'অপবিত্রতা ও মনোযোগ বিঘ্নকারী বিষয় থেকে মুক্ত পবিত্র স্থানে দাঁড়ান।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Bukhari 221', url: 'https://sunnah.com/bukhari:221' }],
  },
  {
    id: 'qiblah',
    title: { en: 'Facing the Qiblah', bn: 'কিবলামুখী হওয়া' },
    detail: {
      en: "Align toward the direction of the Ka'bah in Makkah.",
      bn: 'পবিত্র মক্কার কা‘বা শরীফের দিক (কিবলা) বরাবর মুখ করে দাঁড়ান।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 2:144', url: 'https://quran.com/2/144' }],
  },
  {
    id: 'time',
    title: { en: 'Prayer Time (Waqt) & Calm Mind', bn: 'ওয়াক্ত প্রবেশ ও শান্ত মন' },
    detail: {
      en: 'Confirm the waqt has started, silence your phone, and pause briefly to collect your heart.',
      bn: 'নামাযের ওয়াক্ত হয়েছে কি না নিশ্চিত করুন, ফোন সাইলেন্ট করুন এবং অন্তরকে স্থির করুন।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 4:103', url: 'https://quran.com/4/103' }],
  },
];

export const WUDU_DUAS = {
  before: {
    title: { en: 'Before Starting Wudu', bn: 'ওযু শুরুর পূর্বে' },
    arabic: 'بِسْمِ اللَّهِ',
    pronunciation: { en: 'Bismillah', bn: 'বিসমিল্লাহ' },
    translation: { en: 'In the name of Allah.', bn: 'আল্লাহর নামে (শুরু করছি)।' },
    grade: { en: 'Hasan / Sahih', bn: 'হাসান / সহীহ' },
    sources: [
      { label: 'Abi Dawud 101', url: 'https://sunnah.com/abudawud:101' },
      { label: 'Ibn Majah 397', url: 'https://sunnah.com/ibnmajah:397' },
    ],
    virtue: {
      en: 'Note: Saying Bismillah before Wudu is strongly emphasized (Sunnah in most schools; obligatory in Hanbali when remembered).',
      bn: 'নোট: ওযুর শুরুতে বিসমিল্লাহ বলা অত্যন্ত গুরুত্ববহ সুন্নাহ (হাম্বলী মাযহাবে স্মরণ থাকলে ওয়াজিব)।',
    },
  },
  after: {
    title: { en: 'Dua After Completing Wudu', bn: 'ওযু শেষ করার পরের দোয়া' },
    arabic:
      'أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ. اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ',
    pronunciation: {
      en: "Ash-hadu an la ilaha illallahu wahdahu la sharika lah, wa ash-hadu anna Muhammadan 'abduhu wa rasuluh. Allahummaj-'alni minat-tawwabina waj-'alni minal-mutatahhirin.",
      bn: 'আশহাদু আল লা ইলাহা ইল্লাল্লাহু ওয়াহদাহু লা শারীকা লাহ, ওয়া আশহাদু আন্না মুহাম্মাদান ‘আবদুহু ওয়া রাসূলুহ। আল্লাহুম্মাজ-‘আলনী মিনাত-তাওয়াবীনা ওয়াজ-‘আলনী মিনাল মুতাতাহহিরীন।',
    },
    translation: {
      en: 'I bear witness that there is no deity worthy of worship except Allah alone, with no partner, and I bear witness that Muhammad is His servant and Messenger. O Allah, make me among those who constantly repent and make me among those who purify themselves.',
      bn: 'আমি সাক্ষ্য দিচ্ছি যে আল্লাহ ছাড়া আর কোনো সত্য ইলাহ নেই, তিনি একক, তাঁর কোনো শরীক নেই। আরও সাক্ষ্য দিচ্ছি যে মুহাম্মদ (ﷺ) তাঁর বান্দা ও রাসূল। হে আল্লাহ! আমাকে তওবাকারী ও পবিত্রতা অর্জনকারীদের অন্তর্ভুক্ত করুন।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    virtue: {
      en: 'Transparency: The core Shahadah (8 gates of Paradise opened) is in Sahih Muslim 234. The closing addition (Allahummaj-‘alni...) is reported in Jami‘ at-Tirmidhi 55 (graded Sahih by Al-Albani).',
      bn: 'স্বচ্ছতা: মূল কালিমা শাহাদাত (জান্নাতের ৮টি দরজা খুলে দেওয়া) সহীহ মুসলিম ২৩৪-এ রয়েছে এবং শেষের দোয়ার অংশটি জামে তিরমিযী ৫৫-এ বর্ণিত (আলবানী কর্তৃক সহীহ)।',
    },
    sources: [
      { label: 'Muslim 234', url: 'https://sunnah.com/muslim:234' },
      { label: 'Tirmidhi 55', url: 'https://sunnah.com/tirmidhi:55' },
    ],
  },
};

export const WUDU_STEPS = [
  {
    id: 'niyyah-bismillah',
    step: '01',
    title: { en: 'Intention & Bismillah', bn: 'নিয়ত ও বিসমিল্লাহ' },
    arabicTitle: 'النية والتسمية',
    ruling: 'Sunnah',
    rulingLabel: { en: 'Intention (Heart) · Sunnah', bn: 'নিয়ত (অন্তরে) · সুন্নাহ' },
    count: '×1',
    description: {
      en: 'Intend in your heart to purify yourself for prayer (no spoken wording is required), then say "Bismillah" before washing.',
      bn: 'অন্তরে পবিত্রতা অর্জনের নিয়ত করুন (মৌখিক নির্দিষ্ট বাক্য প্রয়োজন নেই), এরপর "বিসমিল্লাহ" বলে শুরু করুন।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 1', url: 'https://sunnah.com/bukhari:1' },
      { label: 'Abi Dawud 101', url: 'https://sunnah.com/abudawud:101' },
    ],
  },
  {
    id: 'hands',
    step: '02',
    title: { en: 'Wash Both Hands to Wrists', bn: 'দুই হাত কব্জি পর্যন্ত ধোয়া' },
    arabicTitle: 'غسل اليدين',
    ruling: 'Sunnah',
    rulingLabel: { en: 'Sunnah', bn: 'সুন্নাহ' },
    count: '×3',
    description: {
      en: 'Wash both hands up to and including the wrists three times, rubbing between the fingers cleanly.',
      bn: 'দুই হাত কব্জি পর্যন্ত ভালোভাবে তিনবার ধুয়ে নিন এবং আঙ্গুলের ফাঁকে খিলাল করুন।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [{ label: 'Bukhari 159', url: 'https://sunnah.com/bukhari:159' }],
  },
  {
    id: 'mouth-nose',
    step: '03',
    title: { en: 'Rinse Mouth & Nose', bn: 'কুলি করা ও নাকে পানি দেওয়া' },
    arabicTitle: 'المضمضة والاستنشاق',
    ruling: 'Sunnah',
    rulingLabel: { en: 'Sunnah (Fard in Hanbali)', bn: 'সুন্নাহ (হাম্বলীতে ফরয)' },
    count: '×3',
    description: {
      en: 'Swirl water in your mouth (Madmadah) and gently draw water into the nostrils, then clear with your left hand (Istinshaq/Istinthar).',
      bn: 'তিনবার মুখে পানি দিয়ে ভালোভাবে কুলি করুন (মাদমাদা) এবং নাকে হালকা করে পানি টেনে বাম হাত দিয়ে পরিষ্কার করুন (ইস্তিনশাক)।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 159', url: 'https://sunnah.com/bukhari:159' },
      { label: 'Muslim 226', url: 'https://sunnah.com/muslim:226' },
    ],
  },
  {
    id: 'face',
    step: '04',
    title: { en: 'Wash the Entire Face', bn: 'সমগ্র মুখমণ্ডল ধোয়া' },
    arabicTitle: 'غسل الوجه',
    ruling: 'Fard',
    rulingLabel: { en: 'Fard (Obligatory)', bn: 'ফরয (আবশ্যক)' },
    count: '×3',
    description: {
      en: 'Wash from the normal hairline to beneath the chin, and from earlobe to earlobe. Run wet fingers through a thick beard (Khilal).',
      bn: 'কপালের চুলের গোড়া থেকে থুতনির নিচ পর্যন্ত এবং এক কানের লতি থেকে অপর কানের লতি পর্যন্ত তিনবার ধৌত করুন। ঘন দাড়ি থাকলে খিলাল করুন।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
      { label: 'Bukhari 159', url: 'https://sunnah.com/bukhari:159' },
    ],
  },
  {
    id: 'arms',
    step: '05',
    title: { en: 'Wash Both Arms to Elbows', bn: 'দুই হাত কনুই পর্যন্ত ধোয়া' },
    arabicTitle: 'غسل اليدين إلى المرفقين',
    ruling: 'Fard',
    rulingLabel: { en: 'Fard (Obligatory)', bn: 'ফরয (আবশ্যক)' },
    count: '×3',
    description: {
      en: 'Wash from fingertips up to and including the elbows — right arm completely first, then left arm.',
      bn: 'আঙ্গুলের ডগা থেকে কনুইসহ তিনবার ধুয়ে নিন—প্রথমে ডান হাত, তারপর বাম হাত।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
      { label: 'Bukhari 159', url: 'https://sunnah.com/bukhari:159' },
    ],
  },
  {
    id: 'head-ears',
    step: '06',
    title: { en: 'Wipe Head & Ears (Masah)', bn: 'মাথা ও কান মাসেহ করা' },
    arabicTitle: 'مسح الرأس والأذنين',
    ruling: 'Mixed',
    rulingLabel: { en: 'Fard (Head) · Sunnah (Ears)', bn: 'ফরয (মাথা) · সুন্নাহ (কান)' },
    count: '×1',
    description: {
      en: 'Wipe wet palms over the head once (front to back, then return to front per Sunnah), then wipe the inner folds and backs of both ears with the same water.',
      bn: 'ভেজা হাত দিয়ে একবার মাথা মাসেহ করুন (সামনে থেকে পেছনে, আবার সামনে আনা সুন্নাহ); এরপর একই পানিতে দুই কানের ভেতর ও পেছন মাসেহ করুন।',
    },
    grade: { en: 'Quran & Sahih', bn: 'কুরআন ও সহীহ' },
    sources: [
      { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
      { label: 'Bukhari 185', url: 'https://sunnah.com/bukhari:185' },
      { label: 'Abi Dawud 135', url: 'https://sunnah.com/abudawud:135' },
    ],
  },
  {
    id: 'feet',
    step: '07',
    title: { en: 'Wash Both Feet to Ankles', bn: 'দুই পা টাখনু পর্যন্ত ধোয়া' },
    arabicTitle: 'غسل الرجلين إلى الكعبين',
    ruling: 'Fard',
    rulingLabel: { en: 'Fard (Obligatory)', bn: 'ফরয (আবশ্যক)' },
    count: '×3',
    description: {
      en: 'Wash right foot first, then left foot, covering the heels, ankles, and rubbing between the toes carefully.',
      bn: 'প্রথমে ডান পা, এরপর বাম পা—টাখনু ও গোড়ালিসহ ভালোভাবে তিনবার ধৌত করুন এবং আঙ্গুলের ফাঁকে খিলাল করুন।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
      { label: 'Bukhari 159', url: 'https://sunnah.com/bukhari:159' },
    ],
  },
  {
    id: 'after-wudu-dua',
    step: '08',
    title: { en: 'Recite the Dua After Wudu', bn: 'ওযু শেষে শাহাদাত ও দোয়া পড়া' },
    arabicTitle: 'الدعاء بعد الوضوء',
    ruling: 'Sunnah',
    rulingLabel: { en: 'Sunnah', bn: 'সুন্নাহ' },
    count: '×1',
    description: {
      en: 'Recite the Shahadah and prophetic dua below — the Prophet (ﷺ) taught that the eight gates of Paradise open for the one who says the Shahadah after complete Wudu.',
      bn: 'নিচের শাহাদাত ও দোয়াটি পড়ুন—নবী (ﷺ) জানিয়েছেন, পূর্ণ ওযুর পর যে এটি পড়ে তার জন্য জান্নাতের আটটি দরজাই খুলে দেওয়া হয়।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [
      { label: 'Muslim 234', url: 'https://sunnah.com/muslim:234' },
      { label: 'Tirmidhi 55', url: 'https://sunnah.com/tirmidhi:55' },
    ],
  },
];

export const ADHAN_RESPONSE = {
  title: {
    en: 'Responding to the Adhan & Dua After Adhan',
    bn: 'আযানের জবাব ও আযান পরবর্তী দোয়া',
  },
  instruction: {
    en: "Quietly repeat each phrase after the Mu'adhdhin. When you hear \"Hayya 'alas-Salah\" or \"Hayya 'alal-Falah\", reply with the phrase below. After the Adhan finishes, send Salawat on the Prophet (ﷺ) and recite the Dua.",
    bn: 'মুআযযিনের সাথে প্রতিটি বাক্য নীরবে পুনরাবৃত্তি করুন। "হাইয়া আলাস-সালাহ" ও "হাইয়া আলাল-ফালাহ" শুনলে নিচের জবাবটি বলুন। আযান শেষে নবী (ﷺ)-এর ওপর দরূদ পড়ে নিচের দোয়াটি পাঠ করুন।',
  },
  hayyaReply: {
    title: {
      en: "Reply to 'Hayya 'alas-Salah' & 'Hayya 'alal-Falah'",
      bn: '“হাইয়া আলাস-সালাহ” ও “হাইয়া আলাল-ফালাহ”-এর জবাব',
    },
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    pronunciation: {
      en: 'La hawla wa la quwwata illa billah',
      bn: 'লা হাওলা ওয়া লা কুওয়াতা ইল্লা বিল্লাহ',
    },
    translation: {
      en: 'There is no power nor strength except through Allah.',
      bn: 'আল্লাহ ছাড়া কোনো ক্ষমতা ও শক্তি নেই।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 613', url: 'https://sunnah.com/bukhari:613' },
      { label: 'Muslim 385', url: 'https://sunnah.com/muslim:385' },
    ],
  },
  dua: {
    title: { en: 'Dua After the Adhan', bn: 'আযান শেষের দোয়া' },
    arabic:
      'اللَّهُمَّ رَبَّ هَٰذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ',
    pronunciation: {
      en: "Allahumma Rabba hadhihid-da'watit-tammah, was-salatil-qa'imah, ati Muhammadanil-wasilata wal-fadilah, wab-'athhu maqaman mahmudanil-ladhi wa-'adtah.",
      bn: 'আল্লাহুম্মা রাব্বা হাযিহিদ দা‘ওয়াতিৎ তাম্মাহ, ওয়াস সালাতিল ক্বায়িমাহ, আতি মুহাম্মাদানিল ওয়াসীলাতা ওয়াল ফাদীলাহ, ওয়াব‘আছহু মাক্বামাম মাহমুদানিল্লাযী ওয়া‘আদতাহ।',
    },
    translation: {
      en: 'O Allah, Lord of this perfect call and established prayer, grant Muhammad the station of intercession (al-Wasilah) and favor, and raise him to the praised station that You have promised him.',
      bn: 'হে আল্লাহ! এই পরিপূর্ণ আহ্বান ও প্রতিষ্ঠিত সালাতের রব, আপনি মুহাম্মদ (ﷺ)-কে ওয়াসীলা ও সর্বোচ্চ মর্যাদা দান করুন এবং তাঁকে সেই প্রশংসিত স্থানে পৌঁছে দিন যার ওয়াদা আপনি তাঁকে করেছেন।',
    },
    virtue: {
      en: 'Whoever says this after the Adhan receives the Prophet’s (ﷺ) intercession on the Day of Resurrection.',
      bn: 'যে ব্যক্তি আযানের পর এই দোয়া পাঠ করে, কিয়ামতের দিন তার জন্য নবী (ﷺ)-এর শাফাআত অবধারিত হয়।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Bukhari 614', url: 'https://sunnah.com/bukhari:614' }],
  },
};

export const WUDU_NULLIFIERS_GROUPED = {
  agreed: {
    title: {
      en: 'Agreed Upon Across All 4 Madhabs',
      bn: 'চার মাযহাবেই সর্বসম্মতভাবে ওযু ভঙ্গের কারণ',
    },
    items: [
      {
        text: {
          en: 'Passing urine, stool, or wind (gas).',
          bn: 'প্রস্রাব, পায়খানা বা বায়ু ত্যাগ করা।',
        },
        grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
        sources: [
          { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
          { label: 'Bukhari 135', url: 'https://sunnah.com/bukhari:135' },
        ],
      },
      {
        text: {
          en: 'Deep sleep where awareness is lost (light dozing while seated firmly differs slightly by school).',
          bn: 'গভীর ঘুম যাতে চেতনা হারিয়ে যায় (বসে হালকা তন্দ্রা নিয়ে মাযহাবে সামান্য পার্থক্য আছে)।',
        },
        grade: { en: 'Hasan / Sahih', bn: 'হাসান / সহীহ' },
        sources: [{ label: 'Abi Dawud 203', url: 'https://sunnah.com/abudawud:203' }],
      },
      {
        text: {
          en: 'Loss of consciousness (fainting, anesthesia, or intoxication).',
          bn: 'জ্ঞান হারানো (অজ্ঞান হওয়া বা চেতনা লোপ পাওয়া)।',
        },
        grade: { en: 'Scholarly Consensus', bn: 'ইজমা (সর্বসম্মত)' },
        sources: [{ label: 'Bukhari 687', url: 'https://sunnah.com/bukhari:687' }],
      },
    ],
  },
  madhabSpecific: {
    title: {
      en: 'Differences Across Madhabs (Transparent View)',
      bn: 'মাযহাবভেদে ভিন্ন মত (স্বচ্ছ তথ্য)',
    },
    items: [
      {
        text: {
          en: 'Flowing blood, pus, or a mouthful of vomit (breaks Wudu in Hanafi school; not in Shafi’i / Maliki).',
          bn: 'শরীর থেকে রক্ত বা পুঁজ গড়িয়ে পড়া কিংবা মুখভরে বমি হওয়া (হানাফী মাযহাবে ওযু ভাঙে; শাফেয়ী/মালিকীতে ভাঙে না)।',
        },
        grade: { en: 'Madhab Difference', bn: 'মাযহাবভেদ' },
        sources: [{ label: 'Bukhari 179 (context)', url: 'https://sunnah.com/bukhari:179' }],
      },
      {
        text: {
          en: 'Touching private parts directly without a barrier (breaks Wudu in Shafi’i / Hanbali; not in Hanafi).',
          bn: 'আবরণ ছাড়া সরাসরি লজ্জাস্থান স্পর্শ করা (শাফেয়ী/হাম্বলী মাযহাবে ওযু ভাঙে; হানাফীতে ভাঙে না)।',
        },
        grade: { en: 'Sahih (Diff. Applied)', bn: 'সহীহ (ভিন্ন ব্যাখ্যা)' },
        sources: [{ label: 'Abi Dawud 181', url: 'https://sunnah.com/abudawud:181' }],
      },
      {
        text: {
          en: 'Eating camel meat (breaks Wudu in Hanbali school based on explicit command).',
          bn: 'উটের গোশত খাওয়া (হাম্বলী মাযহাবে সহীহ হাদীসের ভিত্তিতে ওযু ভাঙে)।',
        },
        grade: { en: 'Sahih', bn: 'সহীহ' },
        sources: [{ label: 'Muslim 360', url: 'https://sunnah.com/muslim:360' }],
      },
    ],
  },
};

export const PURIFICATION_NOTES = [
  {
    id: 'ghusl',
    title: { en: 'Ghusl (Full Ritual Bath)', bn: 'গোসল (ফরয পবিত্রতা)' },
    detail: {
      en: 'Required after major impurity (Janabah), completion of menstruation (Hayd), or post-natal bleeding (Nifas). Essential Fard steps: wash the entire body thoroughly so water reaches every spot (in Hanafi: also rinse mouth and nose).',
      bn: 'জানাবাত (বড় অপবিত্রতা), হায়েয বা নিফাস শেষে গোসল ফরয। ফরয কাজ: সমগ্র শরীরে পানি পৌঁছানো যাতে কোনো অংশ শুকনো না থাকে (হানাফী মাযহাবে কুলি ও নাকে পানি দেওয়াও ফরয)।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 5:6', url: 'https://quran.com/5/6' },
      { label: 'Bukhari 248', url: 'https://sunnah.com/bukhari:248' },
    ],
  },
  {
    id: 'tayammum',
    title: { en: 'Tayammum (Dry Purification)', bn: 'তায়াম্মুম (পানির বিকল্প পবিত্রতা)' },
    detail: {
      en: 'Permitted when water is unavailable or using water would cause real harm/illness. Intend purification in the heart, strike clean earth/dust lightly once with both palms, blow off excess, wipe the face, then wipe both hands.',
      bn: 'পানি না পাওয়া গেলে বা পানি ব্যবহারে বাস্তব ক্ষতির আশঙ্কা থাকলে তায়াম্মুম বৈধ। নিয়ত করে পবিত্র মাটিতে দুই হাত একবার আলতো মেরে অতিরিক্ত ধুলা ঝেড়ে মুখমণ্ডল ও দুই হাত মাসেহ করুন।',
    },
    grade: { en: 'Quran & Agreed Upon', bn: 'কুরআন ও মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Quran 4:43', url: 'https://quran.com/4/43' },
      { label: 'Bukhari 338', url: 'https://sunnah.com/bukhari:338' },
    ],
  },
];
