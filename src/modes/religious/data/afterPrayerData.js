// Authentic Bilingual (EN / BN) Post-Salah Adhkar, Tasbih & Protective Surahs Data
// Sources: Holy Quran, Sahih al-Bukhari, Sahih Muslim, and Sahih/Hasan-Sahih Sunan narrations.

export const POST_SALAH_ADHKAR = [
  {
    id: 'istighfar',
    group: 'immediate',
    title: { en: 'Istighfar (Seeking Forgiveness)', bn: 'ইস্তিগফার (ক্ষমা প্রার্থনা)' },
    timingNote: { en: 'Immediately after Salam · Repeat 3×', bn: 'সালামের পরপরই · ৩ বার' },
    targetCount: 3,
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    pronunciation: { en: 'Astaghfirullah', bn: 'আস্তাগফিরুল্লাহ' },
    translation: { en: 'I seek forgiveness from Allah.', bn: 'আমি আল্লাহর কাছে ক্ষমা প্রার্থনা করছি।' },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Muslim 591', url: 'https://sunnah.com/muslim:591' }],
  },
  {
    id: 'antas_salam',
    group: 'immediate',
    title: { en: 'Opening Peace Supplication', bn: 'শান্তির দোয়া' },
    timingNote: { en: 'Recite once after Istighfar (×3)', bn: '৩ বার ইস্তিগফারের পর ১ বার' },
    targetCount: 1,
    arabic: 'اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    pronunciation: {
      en: 'Allahumma Antas-Salam wa minkas-salam, tabarakta ya Dhal-Jalali wal-Ikram.',
      bn: 'আল্লাহুম্মা আনতাস সালামু ওয়া মিনকাস সালাম, তাবারাকতা ইয়া যাল-জালালি ওয়াল ইকরাম।',
    },
    translation: {
      en: 'O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of majesty and honor.',
      bn: 'হে আল্লাহ! আপনিই শান্তিময় এবং আপনার নিকট থেকেই শান্তি আসে। হে মহিমা ও সম্মানের অধিকারী, আপনি বরকতময়।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Muslim 591', url: 'https://sunnah.com/muslim:591' }],
  },
  {
    id: 'tahlil_opening',
    group: 'immediate',
    title: { en: 'Affirmation of Tawhid', bn: 'তাওহীদের সাক্ষ্য' },
    timingNote: { en: 'After Fard prayer', bn: 'ফরয নামাযের পর' },
    targetCount: 1,
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    pronunciation: {
      en: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa Huwa 'ala kulli shay'in Qadir.",
      bn: 'লা ইলাহা ইল্লাল্লাহু ওয়াহদাহু লা শারীকা লাহ, লাহুল মুলকু ওয়া লাহুল হামদু ওয়া হুওয়া ‘আলা কুল্লি শাই’ইন ক্বাদীর।',
    },
    translation: {
      en: 'There is no deity worthy of worship except Allah alone, with no partner. To Him belongs dominion and praise, and He is over all things competent.',
      bn: 'এক আল্লাহ ছাড়া সত্য কোনো ইলাহ নেই, তাঁর কোনো শরীক নেই। সার্বভৌমত্ব ও সকল প্রশংসা তাঁরই, আর তিনি সবকিছুর ওপর সর্বশক্তিমান।',
    },
    grade: { en: 'Agreed Upon', bn: 'মুত্তাফাকুন আলাইহি' },
    sources: [
      { label: 'Bukhari 844', url: 'https://sunnah.com/bukhari:844' },
      { label: 'Muslim 593', url: 'https://sunnah.com/muslim:593' },
    ],
  },
  {
    id: 'subhanallah',
    group: 'tasbih',
    title: { en: 'SubhanAllah', bn: 'সুবহানাল্লাহ' },
    timingNote: { en: 'Tasbih Fatimah (1 of 3)', bn: 'তাসবীহে ফাতেমী (১/৩)' },
    targetCount: 33,
    arabic: 'سُبْحَانَ اللَّهِ',
    pronunciation: { en: 'SubhanAllah', bn: 'সুবহানাল্লাহ' },
    translation: { en: 'Glory be to Allah.', bn: 'আল্লাহ পবিত্র।' },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Muslim 597', url: 'https://sunnah.com/muslim:597' }],
  },
  {
    id: 'alhamdulillah',
    group: 'tasbih',
    title: { en: 'Alhamdulillah', bn: 'আলহামদুলিল্লাহ' },
    timingNote: { en: 'Tasbih Fatimah (2 of 3)', bn: 'তাসবীহে ফাতেমী (২/৩)' },
    targetCount: 33,
    arabic: 'الْحَمْدُ لِلَّهِ',
    pronunciation: { en: 'Alhamdulillah', bn: 'আলহামদুলিল্লাহ' },
    translation: { en: 'All praise is due to Allah.', bn: 'সকল প্রশংসা আল্লাহর জন্য।' },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Muslim 597', url: 'https://sunnah.com/muslim:597' }],
  },
  {
    id: 'allahuakbar',
    group: 'tasbih',
    title: { en: 'Allahu Akbar', bn: 'আল্লাহু আকবার' },
    timingNote: { en: 'Tasbih Fatimah (3 of 3)', bn: 'তাসবীহে ফাতেমী (৩/৩)' },
    targetCount: 33,
    arabic: 'اللَّهُ أَكْبَرُ',
    pronunciation: { en: 'Allahu Akbar', bn: 'আল্লাহু আকবার' },
    translation: { en: 'Allah is the Greatest.', bn: 'আল্লাহ সর্বশ্রেষ্ঠ।' },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Muslim 597', url: 'https://sunnah.com/muslim:597' }],
  },
  {
    id: 'tasbih_closing',
    group: 'tasbih',
    title: { en: 'Complete the 100th', bn: '১০০তম পূর্ণকারী যিকির' },
    timingNote: { en: 'Closes 33 + 33 + 33 = 99 (+1 = 100)', bn: '৩৩+৩৩+৩৩ = ৯৯ শেষে ১ বার (= ১০০)' },
    targetCount: 1,
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    pronunciation: {
      en: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa Huwa 'ala kulli shay'in Qadir.",
      bn: 'লা ইলাহা ইল্লাল্লাহু ওয়াহদাহু লা শারীকা লাহ, লাহুল মুলকু ওয়া লাহুল হামদু ওয়া হুওয়া ‘আলা কুল্লি শাই’ইন ক্বাদীর।',
    },
    translation: {
      en: 'There is no deity except Allah alone, with no partner; His is the dominion and praise, and He has power over all things.',
      bn: 'এক আল্লাহ ছাড়া সত্য কোনো ইলাহ নেই, তাঁর কোনো শরীক নেই; সার্বভৌমত্ব ও প্রশংসা তাঁরই এবং তিনি সর্বশক্তিমান।',
    },
    virtue: {
      en: 'Sahih Muslim 597 promises forgiveness of sins even if they were like the foam of the sea.',
      bn: 'সহীহ মুসলিম ৫৯৭ অনুযায়ী এতে সমুদ্রের ফেনা সমপরিমাণ গুনাহ হলেও ক্ষমা করে দেওয়া হয়।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Muslim 597', url: 'https://sunnah.com/muslim:597' }],
  },
  {
    id: 'ayat_kursi',
    group: 'surahs',
    title: { en: 'Ayat al-Kursi (Quran 2:255)', bn: 'আয়াতুল কুরসী (সূরা বাকারা ২:২৫৫)' },
    timingNote: { en: 'After every Fard prayer', bn: 'প্রতিটি ফরয নামাযের পর' },
    targetCount: 1,
    arabic:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    pronunciation: {
      en: "Allahu la ilaha illa Huwal-Hayyul-Qayyum. La ta'khudhuhu sinatun wa la nawm. Lahu ma fis-samawati wa ma fil-ard. Man dhal-ladhi yashfa'u 'indahu illa bi-idhnih. Ya'lamu ma bayna aydihim wa ma khalfahum, wa la yuhituna bi-shay'in min 'ilmihi illa bima sha'. Wasi'a kursiyyuhus-samawati wal-ard, wa la ya'uduhu hifzhuhuma, wa Huwal-'Aliyyul-'Azim.",
      bn: 'আল্লাহু লা ইলাহা ইল্লা হুওয়াল হাইয়্যুল ক্বাইয়্যূম। লা তা’খুযুহু সিনাতুওঁ ওয়ালা নাওম। লাহু মা ফিস সামাওয়াতি ওয়া মা ফিল আরদ। মান যাল্লাযী ইয়াশফা‘উ ‘ইনদাহু ইল্লা বি-ইযনিহ। ইয়া‘লামু মা বাইনা আইদীহিম ওয়া মা খালফাহুম, ওয়ালা ইউহীতূনা বিশাই’ইম মিন ‘ইলমিহী ইল্লা বিমা শাআ। ওয়াসি‘আ কুরসিয়্যুহুস সামাওয়াতি ওয়াল আরদ, ওয়ালা ইয়াঊদুহু হিফযুহুমা, ওয়া হুওয়াল ‘আলিয়্যুল ‘আযীম।',
    },
    translation: {
      en: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission? He knows what is before them and what will be after them, and they encompass not a thing of His knowledge except for what He wills. His Kursi extends over the heavens and the earth, and their preservation tires Him not. And He is the Most High, the Most Great.',
      bn: 'আল্লাহ—তিনি ছাড়া কোনো সত্য ইলাহ নেই; তিনি চিরঞ্জীব, সবকিছুর ধারক। তাঁকে তন্দ্রা বা নিদ্রা স্পর্শ করে না। আসমান ও যমীনে যা কিছু আছে সবই তাঁর। কে আছে যে তাঁর অনুমতি ছাড়া তাঁর কাছে সুপারিশ করবে? তাদের সামনে ও পেছনে যা কিছু আছে সবই তিনি জানেন। তাঁর ইচ্ছা ছাড়া তাঁর জ্ঞানের কিছুই তারা আয়ত্ত করতে পারে না। তাঁর কুরসী আসমান ও যমীনকে পরিবেষ্টন করে আছে, এবং এগুলোর সংরক্ষণ তাঁকে ক্লান্ত করে না। তিনি সুউচ্চ, মহান।',
    },
    virtue: {
      en: 'Whoever recites Ayat al-Kursi after every obligatory prayer, nothing prevents him from entering Paradise except death.',
      bn: 'যে ব্যক্তি প্রতি ফরয নামাযের পর আয়াতুল কুরসী পাঠ করে, মৃত্যু ছাড়া তার জান্নাতে প্রবেশের মাঝে আর কোনো বাধা থাকে না।',
    },
    grade: { en: 'Quran & Sahih', bn: 'কুরআন ও সহীহ' },
    sources: [
      { label: 'Quran 2:255', url: 'https://quran.com/2/255' },
      { label: "Nasa'i (al-Kubra 9848)", url: 'https://sunnah.com/hisn:91' },
    ],
  },
  {
    id: 'allahumma_ainni',
    group: 'special',
    title: { en: 'Dua for Remembrance & Gratitude', bn: 'যিকির, শোকর ও উত্তম ইবাদতের দোয়া' },
    timingNote: { en: 'Before or right after Salam', bn: 'সালামের আগে বা পরপরই' },
    targetCount: 1,
    arabic: 'اللَّهُمَّ أَعِنِّي عَلَىٰ ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
    pronunciation: {
      en: "Allahumma a'inni 'ala dhikrika, wa shukrika, wa husni 'ibadatik.",
      bn: 'আল্লাহুম্মা আ‘ইন্নী ‘আলা যিকরিকা, ওয়া শুকরিকা, ওয়া হুসনি ‘ইবাদাতিক।',
    },
    translation: {
      en: 'O Allah, help me to remember You, to give thanks to You, and to worship You in the best manner.',
      bn: 'হে আল্লাহ! আমাকে আপনার যিকির, কৃতজ্ঞতা প্রকাশ এবং উত্তমভাবে আপনার ইবাদত করার তাওফীক দিন।',
    },
    virtue: {
      en: 'Taught personally by the Prophet (ﷺ) to Mu‘adh ibn Jabal (RA) with the counsel never to leave it at the end of any prayer.',
      bn: 'নবী (ﷺ) মুআয ইবনে জাবাল (রাঃ)-কে ভালোবেসে প্রতি নামাযের শেষে এই দোয়া কখনো না ছাড়ার উপদেশ দিয়েছিলেন।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Abi Dawud 1522', url: 'https://sunnah.com/abudawud:1522' }],
  },
  {
    id: 'fajr_beneficial',
    group: 'special',
    title: { en: 'After Fajr: Knowledge, Provision & Deeds', bn: 'ফজরের পর: উপকারী জ্ঞান, হালাল রিজিক ও কবুল আমল' },
    timingNote: { en: 'Specifically after Fajr Salam', bn: 'বিশেষভাবে ফজরের সালামের পর' },
    targetCount: 1,
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    pronunciation: {
      en: "Allahumma inni as'aluka 'ilman nafi'an, wa rizqan tayyiban, wa 'amalan mutaqabbalan.",
      bn: 'আল্লাহুম্মা ইন্নী আসআলুকা ‘ইলমান নাফি‘আন, ওয়া রিযক্বান তাইয়্যিবান, ওয়া ‘আমালান মুতাক্বাব্বালান।',
    },
    translation: {
      en: 'O Allah, I ask You for beneficial knowledge, goodly (halal) provision, and deeds that are accepted.',
      bn: 'হে আল্লাহ! আমি আপনার কাছে উপকারী জ্ঞান, পবিত্র হালাল রিজিক এবং কবুলযোগ্য নেক আমল প্রার্থনা করছি।',
    },
    grade: { en: 'Sahih', bn: 'সহীহ' },
    sources: [{ label: 'Ibn Majah 925', url: 'https://sunnah.com/ibnmajah:925' }],
  },
  {
    id: 'fajr_maghrib_10x',
    group: 'special',
    title: { en: 'After Fajr & Maghrib: Tahlil ×10', bn: 'ফজর ও মাগরিবের পর: তাহলীল ১০ বার' },
    timingNote: { en: 'Repeat 10× after Fajr & Maghrib', bn: 'ফজর ও মাগরিবের পর ১০ বার পড়ুন' },
    targetCount: 10,
    arabic:
      'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ يُحْيِي وَيُمِيتُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    pronunciation: {
      en: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu yuhyi wa yumitu wa Huwa 'ala kulli shay'in Qadir.",
      bn: 'লা ইলাহা ইল্লাল্লাহু ওয়াহদাহু লা শারীকা লাহ, লাহুল মুলকু ওয়া লাহুল হামদু ইউহ্‌য়ী ওয়া ইউমীতু ওয়া হুওয়া ‘আলা কুল্লি শাই’ইন ক্বাদীর।',
    },
    translation: {
      en: 'There is no deity except Allah alone, with no partner. To Him belongs dominion and praise; He gives life and causes death, and He is over all things competent.',
      bn: 'এক আল্লাহ ছাড়া সত্য কোনো ইলাহ নেই, তাঁর কোনো শরীক নেই; সার্বভৌমত্ব ও প্রশংসা তাঁরই; তিনি জীবন দেন ও মৃত্যু ঘটান, এবং তিনি সর্বশক্তিমান।',
    },
    grade: { en: 'Hasan Sahih', bn: 'হাসান সহীহ' },
    sources: [{ label: 'Tirmidhi 3474', url: 'https://sunnah.com/tirmidhi:3474' }],
  },
];

export const THREE_QULS_SOURCES = [
  { label: 'Abi Dawud 1523', url: 'https://sunnah.com/abudawud:1523' },
  { label: 'Abi Dawud 5082', url: 'https://sunnah.com/abudawud:5082' },
];

export const THREE_QULS = [
  {
    id: 'ikhlas',
    name: { en: 'Surah Al-Ikhlas (112)', bn: 'সূরা আল-ইখলাস (১১২)' },
    arabic:
      'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ',
    pronunciation: {
      en: 'Qul Huwallahu Ahad. Allahus-Samad. Lam yalid wa lam yulad. Wa lam yakun lahu kufuwan ahad.',
      bn: 'কুল হুওয়াল্লাহু আহাদ। আল্লাহুস সামাদ। লাম ইয়ালিদ ওয়ালাম ইউলাদ। ওয়ালাম ইয়াকুন লাহু কুফুওয়ান আহাদ।',
    },
    translation: {
      en: 'Say, "He is Allah, [who is] One, Allah, the Eternal Refuge. He neither begets nor is born, nor is there to Him any equivalent."',
      bn: 'বলুন, তিনিই আল্লাহ, একক। আল্লাহ অমুখাপেক্ষী। তিনি কাউকে জন্ম দেননি এবং কারও থেকে জন্ম নেননি। আর তাঁর সমতুল্য কেউ নেই।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 112', url: 'https://quran.com/112' }],
  },
  {
    id: 'falaq',
    name: { en: 'Surah Al-Falaq (113)', bn: 'সূরা আল-ফালাক (১১৩)' },
    arabic:
      'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ',
    pronunciation: {
      en: "Qul a'udhu bi-Rabbil-falaq. Min sharri ma khalaq. Wa min sharri ghasiqin idha waqab. Wa min sharrin-naffathati fil-'uqad. Wa min sharri hasidin idha hasad.",
      bn: 'কুল আ‘ঊযু বিরাব্বিল ফালাক্ব। মিন শাররি মা খালাক্ব। ওয়া মিন শাররি গাসিক্বিন ইযা ওয়াক্বাব। ওয়া মিন শাররিন নাফফাছাতি ফিল ‘উক্বাদ। ওয়া মিন শাররি হাসিদিন ইযা হাসাদ।',
    },
    translation: {
      en: 'Say, "I seek refuge in the Lord of daybreak from the evil of that which He created, and from the evil of darkness when it settles, and from the evil of the blowers in knots, and from the evil of an envier when he envies."',
      bn: 'বলুন, আমি আশ্রয় চাই ঊষার প্রতিপালকের, তিনি যা সৃষ্টি করেছেন তার অনিষ্ট থেকে, অন্ধকার রাতের অনিষ্ট থেকে, গিরায় ফুঁ দানকারীদের অনিষ্ট থেকে এবং হিংসুকের হিংসার অনিষ্ট থেকে।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 113', url: 'https://quran.com/113' }],
  },
  {
    id: 'nas',
    name: { en: 'Surah An-Nas (114)', bn: 'সূরা আন-নাস (১১৪)' },
    arabic:
      'قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ',
    pronunciation: {
      en: "Qul a'udhu bi-Rabbin-nas. Malikin-nas. Ilahin-nas. Min sharril-waswasil-khannas. Alladhi yuwaswisu fi sudurin-nas. Minal-jinnati wan-nas.",
      bn: 'কুল আ‘ঊযু বিরাব্বিন নাস। মালিকিন নাস। ইলাহিন নাস। মিন শাররিল ওয়াসওয়াসিল খান্নাস। আল্লাযী ইউওয়াসউইসু ফী সুদূরিন নাস। মিনাল জিন্নাতি ওয়ান নাস।',
    },
    translation: {
      en: 'Say, "I seek refuge in the Lord of mankind, the Sovereign of mankind, the God of mankind, from the evil of the retreating whisperer who whispers [evil] into the breasts of mankind, from among the jinn and mankind."',
      bn: 'বলুন, আমি আশ্রয় চাই মানুষের প্রতিপালকের, মানুষের অধিপতির, মানুষের মাবুদের, আত্মগোপনকারী কুমন্ত্রণাদাতার অনিষ্ট থেকে, যে মানুষের অন্তরে কুমন্ত্রণা দেয়, জিন ও মানুষের মধ্য থেকে।',
    },
    grade: { en: 'Quran', bn: 'কুরআন' },
    sources: [{ label: 'Quran 114', url: 'https://quran.com/114' }],
  },
];
