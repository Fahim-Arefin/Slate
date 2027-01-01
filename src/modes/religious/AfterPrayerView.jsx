import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Copy,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  POST_SALAH_ADHKAR,
  THREE_QULS,
  THREE_QULS_SOURCES,
} from './data/afterPrayerData';
import { getPronunciationLabel, transliterateArabic } from './arabicTransliteration';
import { TRANSLATION_LANGUAGES_BY_CODE } from './languages';
import {
  AuthenticRecitationCard,
  AuthenticityTrustStrip,
  BilingualText,
  CollapsibleGuideSection,
  GuideControlsBar,
  SourceVerificationChips,
  pickGuideText,
} from './PrayerGuideShared';

const SECTIONS = [
  {
    id: 'immediate-adhkar',
    number: '01',
    shortTitle: { en: 'Immediate', bn: 'সালামের পর' },
    title: { en: 'Immediate Post-Salah Adhkar', bn: 'সালাম ফেরানোর পরপরই যিকিরসমূহ' },
  },
  {
    id: 'tasbih-fatimah',
    number: '02',
    shortTitle: { en: 'Tasbih 33·33·33', bn: 'তাসবীহ' },
    title: { en: 'Tasbih Fatimah (33 · 33 · 33 + 1)', bn: 'তাসবীহে ফাতেমী (৩৩ · ৩৩ · ৩৩ + ১)' },
  },
  {
    id: 'protective-surahs',
    number: '03',
    shortTitle: { en: 'Protective Surahs', bn: 'সুরক্ষামূলক সূরা' },
    title: {
      en: 'Protective Surahs (Ayat al-Kursi & Three Quls)',
      bn: 'সুরক্ষামূলক আয়াত ও সূরা (আয়াতুল কুরসী ও তিন কুল)',
    },
  },
  {
    id: 'special-duas',
    number: '04',
    shortTitle: { en: 'Special Duas', bn: 'বিশেষ দোয়া' },
    title: {
      en: 'Special Prophetic Duas (General, Fajr & Maghrib)',
      bn: 'বিশেষ মাসনূন দোয়া (সাধারণ, ফজর ও মাগরিব)',
    },
  },
];

export default function AfterPrayerView({
  userId = '',
  todayISO = '',
  currentPrayerId = '',
  guideLangs = ['en'],
  onChangeGuideLangs,
  onCopy,
  onNavigate,
}) {
  const storageKey = `slate-after-prayer-${userId || 'anon'}-${todayISO || 'today'}-${currentPrayerId || 'general'}`;
  const [dhikrCounts, setDhikrCounts] = useState(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [showPronunciation, setShowPronunciation] = useState(true);
  const [openSections, setOpenSections] = useState(() => new Set());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      setDhikrCounts(raw ? JSON.parse(raw) : {});
    } catch {
      setDhikrCounts({});
    }
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(dhikrCounts));
    } catch {
      // Ignore storage errors.
    }
  }, [storageKey, dhikrCounts]);

  const immediateAdhkar = useMemo(
    () => POST_SALAH_ADHKAR.filter((item) => item.group === 'immediate'),
    [],
  );
  const tasbihItems = useMemo(
    () =>
      POST_SALAH_ADHKAR.filter((item) => item.group === 'tasbih' && item.id !== 'tasbih_closing'),
    [],
  );
  const tasbihClosing = useMemo(
    () => POST_SALAH_ADHKAR.find((item) => item.id === 'tasbih_closing'),
    [],
  );
  const ayatKursi = useMemo(
    () => POST_SALAH_ADHKAR.find((item) => item.id === 'ayat_kursi'),
    [],
  );
  const specialDuas = useMemo(
    () => POST_SALAH_ADHKAR.filter((item) => item.group === 'special'),
    [],
  );

  const totalTrackableDhikr = POST_SALAH_ADHKAR.length + 1; // +1 for Three Quls
  const completedDhikrCount = useMemo(() => {
    let done = 0;
    for (const item of POST_SALAH_ADHKAR) {
      if ((dhikrCounts[item.id] || 0) >= item.targetCount) done += 1;
    }
    if ((dhikrCounts.three_quls || 0) >= 1) done += 1;
    return done;
  }, [dhikrCounts]);

  const progressPct = Math.round((completedDhikrCount / Math.max(1, totalTrackableDhikr)) * 100);

  const handleToggleSection = (id, isOpen) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (openSections.size === SECTIONS.length) {
      setOpenSections(new Set());
    } else {
      setOpenSections(new Set(SECTIONS.map((s) => s.id)));
    }
  };

  const handleJumpToSection = (id) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`guide-section-${id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const incrementDhikr = (id, target) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(10); } catch {}
    }
    setDhikrCounts((prev) => {
      const current = prev[id] || 0;
      const nextVal = current >= target ? 0 : current + 1;
      return { ...prev, [id]: nextVal };
    });
  };

  const markDhikrDone = (id, target) => {
    setDhikrCounts((prev) => ({
      ...prev,
      [id]: (prev[id] || 0) >= target ? 0 : target,
    }));
  };

  const resetDhikr = (id) => {
    setDhikrCounts((prev) => ({ ...prev, [id]: 0 }));
  };

  const copyQul = (qul) => {
    const title = pickGuideText(qul.name, guideLangs).primary;
    const text = [
      title,
      qul.arabic,
      guideLangs
        .map(
          (c) =>
            `[${getPronunciationLabel(c)}] ${qul.pronunciation[c] || transliterateArabic(qul.arabic, c)}`,
        )
        .join('\n'),
      guideLangs
        .map((c) => {
          const meta = TRANSLATION_LANGUAGES_BY_CODE[c];
          const lbl =
            c === 'bn'
              ? 'বাংলা অর্থ'
              : c === 'en'
                ? 'EN Meaning'
                : `${meta?.nativeLabel || c.toUpperCase()} Meaning`;
          return `[${lbl}] ${qul.translation[c] || qul.translation.en}`;
        })
        .join('\n'),
      '— Quran',
    ]
      .filter(Boolean)
      .join('\n\n');
    onCopy?.(text, `Copied ${title}`);
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Sparkles size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">After Prayer</h1>
        </div>
        <div className="timings-header-right">
          <span className="project-context-owner">
            {pickGuideText(
              {
                en: 'Authentic Dhikr, Tasbih & protective Azkar after Salam',
                bn: 'সালামের পর সহীহ যিকির, তাসবীহ ও সুরক্ষামূলক সূরা',
              },
              guideLangs,
            ).primary}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onNavigate?.('how_to_pray')}
          >
            <BookOpenCheck size={13} aria-hidden="true" />
            <span>How to Pray</span>
          </button>
        </div>
      </div>

      <GuideControlsBar
        langs={guideLangs}
        onChangeLangs={onChangeGuideLangs}
        showPronunciation={showPronunciation}
        onTogglePronunciation={() => setShowPronunciation((p) => !p)}
        sections={SECTIONS}
        openIds={openSections}
        onToggleAll={handleToggleAll}
        onJumpToSection={handleJumpToSection}
      />

      <AuthenticityTrustStrip langs={guideLangs} />

      {/* Live Progress Toolbar */}
      <div className="religious-panel dhikr-toolbar">
        <div className="dhikr-toolbar-copy">
          <div className="dhikr-toolbar-top">
            <strong>
              {completedDhikrCount} / {totalTrackableDhikr}{' '}
              {guideLangs[0] === 'bn' ? 'টি যিকির সম্পন্ন' : 'adhkar completed'}
            </strong>
            <span className="mode-pill mode-pill--free">{progressPct}%</span>
          </div>
          <div className="prayer-progress-track" aria-hidden="true">
            <div className="prayer-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={completedDhikrCount === 0 && Object.values(dhikrCounts).every((v) => !v)}
          onClick={() => setDhikrCounts({})}
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Reset All Counters</span>
        </button>
      </div>

      <div className="guide-sections-stack">
        {/* Section 01: Immediate Post-Salah Adhkar */}
        <CollapsibleGuideSection
          id="immediate-adhkar"
          number="01"
          icon={Sparkles}
          title={SECTIONS[0].title}
          subtitle={{
            en: 'Istighfar ×3, Opening Peace Supplication & Tahlil.',
            bn: 'ইস্তিগফার ৩ বার, শান্তির দোয়া ও তাওহীদের সাক্ষ্য।',
          }}
          badges={<span className="mode-pill mode-pill--free">3 Items</span>}
          open={openSections.has('immediate-adhkar')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="dhikr-cards-stack">
            {immediateAdhkar.map((item) => (
              <AuthenticRecitationCard
                key={item.id}
                title={item.title}
                timingNote={item.timingNote}
                arabic={item.arabic}
                pronunciation={item.pronunciation}
                translation={item.translation}
                virtue={item.virtue}
                grade={item.grade}
                sources={item.sources}
                count={dhikrCounts[item.id] || 0}
                targetCount={item.targetCount}
                onIncrement={() => incrementDhikr(item.id, item.targetCount)}
                onMarkDone={() => markDhikrDone(item.id, item.targetCount)}
                onCopy={onCopy}
                langs={guideLangs}
                showPronunciation={showPronunciation}
              />
            ))}
          </div>
        </CollapsibleGuideSection>

        {/* Section 02: Tasbih Fatimah */}
        <CollapsibleGuideSection
          id="tasbih-fatimah"
          number="02"
          icon={CheckCircle2}
          title={SECTIONS[1].title}
          subtitle={{
            en: 'Tap each card gently to count 33 · 33 · 33, then close with the 100th.',
            bn: 'প্রতিটি কার্ডে ট্যাপ করে ৩৩·৩৩·৩৩ গুনে ১০০তম যিকির দিয়ে শেষ করুন।',
          }}
          badges={<span className="mode-pill mode-pill--neutral">Muslim 597</span>}
          open={openSections.has('tasbih-fatimah')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="tasbih-grid">
            {tasbihItems.map((item) => {
              const count = dhikrCounts[item.id] || 0;
              const isDone = count >= item.targetCount;
              const pct = Math.min(100, Math.round((count / item.targetCount) * 100));

              return (
                <div key={item.id} className={`tasbih-card${isDone ? ' is-done' : ''}`}>
                  <button
                    type="button"
                    className="tasbih-tap-area"
                    onClick={() => incrementDhikr(item.id, item.targetCount)}
                    aria-label={`Tap to count ${pickGuideText(item.title, guideLangs).primary}: ${count} of ${item.targetCount}`}
                  >
                    <span className="arabic-text tasbih-arabic" dir="rtl" lang="ar">
                      {item.arabic}
                    </span>
                    <BilingualText
                      value={item.title}
                      langs={guideLangs}
                      as="span"
                      primaryClass="tasbih-title"
                      secondaryClass="tasbih-title-sec"
                    />
                    <BilingualText
                      value={item.translation}
                      langs={guideLangs}
                      as="span"
                      primaryClass="tasbih-meaning"
                      secondaryClass="tasbih-meaning-sec"
                    />
                    <strong className="tasbih-count">
                      {isDone ? 'Completed' : `${count} / ${item.targetCount}`}
                    </strong>
                    <div className="tasbih-progress-track" aria-hidden="true">
                      <div className="tasbih-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                  {count > 0 && (
                    <button
                      type="button"
                      className="tasbih-reset-btn"
                      aria-label={`Reset ${pickGuideText(item.title, guideLangs).primary} counter`}
                      title="Reset"
                      onClick={() => resetDhikr(item.id)}
                    >
                      <RotateCcw size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {tasbihClosing && (
            <div className="guide-spaced-block">
              <AuthenticRecitationCard
                title={tasbihClosing.title}
                timingNote={tasbihClosing.timingNote}
                arabic={tasbihClosing.arabic}
                pronunciation={tasbihClosing.pronunciation}
                translation={tasbihClosing.translation}
                virtue={tasbihClosing.virtue}
                grade={tasbihClosing.grade}
                sources={tasbihClosing.sources}
                count={dhikrCounts[tasbihClosing.id] || 0}
                targetCount={tasbihClosing.targetCount}
                onMarkDone={() => markDhikrDone(tasbihClosing.id, tasbihClosing.targetCount)}
                onCopy={onCopy}
                langs={guideLangs}
                showPronunciation={showPronunciation}
                accentTone="blue"
              />
            </div>
          )}
        </CollapsibleGuideSection>

        {/* Section 03: Protective Surahs */}
        <CollapsibleGuideSection
          id="protective-surahs"
          number="03"
          icon={BookOpenCheck}
          title={SECTIONS[2].title}
          subtitle={{
            en: 'Ayat al-Kursi after every Fard, plus Al-Ikhlas, Al-Falaq & An-Nas.',
            bn: 'প্রতি ফরযের পর আয়াতুল কুরসী এবং সূরা ইখলাস, ফালাক ও নাস।',
          }}
          badges={<span className="mode-pill mode-pill--free">Quran</span>}
          open={openSections.has('protective-surahs')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="guide-accordion">
            {ayatKursi && (
              <details className="guide-step-item">
                <summary className="guide-step-summary">
                  <span className="guide-step-title-text">
                    {pickGuideText(ayatKursi.title, guideLangs).primary}
                  </span>
                  <span className="guide-ruling-badge is-sunnah">
                    {(dhikrCounts[ayatKursi.id] || 0) >= 1 ? 'Done' : 'After every Fard'}
                  </span>
                </summary>
                <div className="guide-step-body">
                  <AuthenticRecitationCard
                    title={ayatKursi.title}
                    timingNote={ayatKursi.timingNote}
                    arabic={ayatKursi.arabic}
                    pronunciation={ayatKursi.pronunciation}
                    translation={ayatKursi.translation}
                    virtue={ayatKursi.virtue}
                    grade={ayatKursi.grade}
                    sources={ayatKursi.sources}
                    count={dhikrCounts[ayatKursi.id] || 0}
                    targetCount={1}
                    onMarkDone={() => markDhikrDone(ayatKursi.id, 1)}
                    onCopy={onCopy}
                    langs={guideLangs}
                    showPronunciation={showPronunciation}
                  />
                </div>
              </details>
            )}

            <details className="guide-step-item">
              <summary className="guide-step-summary">
                <span className="guide-step-title-text">
                  {pickGuideText(
                    {
                      en: 'The Three Quls (Al-Ikhlas, Al-Falaq, An-Nas)',
                      bn: 'তিন কুল (সূরা আল-ইখলাস, আল-ফালাক, আন-নাস)',
                    },
                    guideLangs,
                  ).primary}
                </span>
                <span className="guide-ruling-badge is-sunnah">
                  {(dhikrCounts.three_quls || 0) >= 1 ? 'Done' : '1× (3× Fajr & Maghrib)'}
                </span>
              </summary>
              <div className="guide-step-body">
                <div className="guide-section-toolbar">
                  <SourceVerificationChips
                    sources={THREE_QULS_SOURCES}
                    grade={{ en: 'Sahih', bn: 'সহীহ' }}
                    langs={guideLangs}
                  />
                  <button
                    type="button"
                    className={`dhikr-counter-pill${(dhikrCounts.three_quls || 0) >= 1 ? ' is-done' : ''}`}
                    onClick={() => markDhikrDone('three_quls', 1)}
                  >
                    {(dhikrCounts.three_quls || 0) >= 1 ? 'Recited ✓' : 'Mark All Done'}
                  </button>
                </div>

                <div className="quls-grid">
                  {THREE_QULS.map((qul) => (
                    <article key={qul.id} className="qul-card">
                      <div className="dhikr-card-head">
                        <BilingualText
                          value={qul.name}
                          langs={guideLangs}
                          as="h3"
                          primaryClass="wudu-step-title"
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm guide-copy-btn"
                          onClick={() => copyQul(qul)}
                        >
                          <Copy size={12} aria-hidden="true" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <div className="guidance-arabic-panel guidance-arabic-panel--ayah">
                        <p className="arabic-text guide-arabic-md" dir="rtl" lang="ar">
                          {qul.arabic}
                        </p>
                      </div>
                      {showPronunciation && (
                        <div className="guidance-pronunciation-box">
                          <div className="guidance-pronunciation-list">
                            {guideLangs.map((code) => {
                              const text =
                                qul.pronunciation[code] || transliterateArabic(qul.arabic, code);
                              const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
                              return (
                                <div key={code} className="guidance-pronunciation-item">
                                  <span className="guidance-pronunciation-lang">
                                    {getPronunciationLabel(code)}
                                  </span>
                                  <p
                                    className="guidance-pronunciation-text"
                                    dir={meta?.rtl ? 'rtl' : undefined}
                                  >
                                    {text}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      <div className="guide-translations-box">
                        <BilingualText
                          value={qul.translation}
                          langs={guideLangs}
                          showTags
                          primaryClass="guide-translation-copy"
                          secondaryClass="guide-translation-copy"
                        />
                      </div>
                      <SourceVerificationChips
                        sources={qul.sources}
                        grade={qul.grade}
                        langs={guideLangs}
                      />
                    </article>
                  ))}
                </div>
              </div>
            </details>
          </div>
        </CollapsibleGuideSection>

        {/* Section 04: Special Prophetic Duas */}
        <CollapsibleGuideSection
          id="special-duas"
          number="04"
          icon={Sparkles}
          title={SECTIONS[3].title}
          subtitle={{
            en: 'Remembrance & gratitude, Fajr morning dua, and Tahlil ×10 morning & evening.',
            bn: 'যিকির ও শোকর, ফজরের পরের দোয়া ও ফজর-মাগরিবের ১০ বার তাহলীল।',
          }}
          badges={
            <span className="mode-pill mode-pill--neutral">
              {currentPrayerId === 'fajr' || currentPrayerId === 'maghrib'
                ? `${currentPrayerId === 'fajr' ? 'Fajr' : 'Maghrib'} Active · 3 Duas`
                : '3 Duas'}
            </span>
          }
          open={openSections.has('special-duas')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="dhikr-cards-stack">
            {specialDuas.map((item) => (
              <AuthenticRecitationCard
                key={item.id}
                title={item.title}
                timingNote={item.timingNote}
                arabic={item.arabic}
                pronunciation={item.pronunciation}
                translation={item.translation}
                virtue={item.virtue}
                grade={item.grade}
                sources={item.sources}
                count={dhikrCounts[item.id] || 0}
                targetCount={item.targetCount}
                onIncrement={() => incrementDhikr(item.id, item.targetCount)}
                onMarkDone={() => markDhikrDone(item.id, item.targetCount)}
                onCopy={onCopy}
                langs={guideLangs}
                showPronunciation={showPronunciation}
              />
            ))}
          </div>
        </CollapsibleGuideSection>
      </div>
    </div>
  );
}
