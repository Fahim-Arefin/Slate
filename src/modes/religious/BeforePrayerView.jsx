import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Droplets,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  ADHAN_RESPONSE,
  PRE_PRAYER_CHECKLIST,
  PURIFICATION_NOTES,
  WUDU_DUAS,
  WUDU_NULLIFIERS_GROUPED,
  WUDU_STEPS,
} from './data/beforePrayerData';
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
    id: 'prep-checklist',
    number: '01',
    shortTitle: { en: 'Checklist', bn: 'প্রস্তুতি' },
    title: { en: 'Pre-Prayer Readiness Checklist', bn: 'নামাযের পূর্বপ্রস্তুতি চেকলিস্ট' },
  },
  {
    id: 'wudu-steps',
    number: '02',
    shortTitle: { en: 'Wudu', bn: 'ওযু' },
    title: { en: 'Step-by-Step Wudu (Ablution)', bn: 'ধাপে ধাপে ওযুর নিয়ম' },
  },
  {
    id: 'adhan-response',
    number: '03',
    shortTitle: { en: 'Adhan', bn: 'আযান' },
    title: { en: 'Adhan Response & Prophetic Dua', bn: 'আযানের জবাব ও মাসনূন দোয়া' },
  },
  {
    id: 'nullifiers-ghusl',
    number: '04',
    shortTitle: { en: 'Nullifiers & Ghusl', bn: 'ওযু ভঙ্গ ও গোসল' },
    title: {
      en: 'What Breaks Wudu, Ghusl & Tayammum',
      bn: 'ওযু ভঙ্গের কারণ, গোসল ও তায়াম্মুম',
    },
  },
];

export default function BeforePrayerView({
  userId = '',
  todayISO = '',
  currentPrayerId = '',
  guideLangs = ['en'],
  onChangeGuideLangs,
  onCopy,
  onNavigate,
}) {
  const storageKey = `slate-before-prayer-${userId || 'anon'}-${todayISO || 'today'}-${currentPrayerId || 'general'}`;
  const [checkedPrepIds, setCheckedPrepIds] = useState(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [showPronunciation, setShowPronunciation] = useState(true);
  const [openSections, setOpenSections] = useState(() => new Set());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      setCheckedPrepIds(raw ? new Set(JSON.parse(raw)) : new Set());
    } catch {
      setCheckedPrepIds(new Set());
    }
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(Array.from(checkedPrepIds)));
    } catch {
      // Ignore storage errors.
    }
  }, [storageKey, checkedPrepIds]);

  const togglePrepItem = (id) => {
    setCheckedPrepIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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

  const allReady = checkedPrepIds.size === PRE_PRAYER_CHECKLIST.length;

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Droplets size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Before Prayer</h1>
        </div>
        <div className="timings-header-right">
          <span className="project-context-owner">
            {pickGuideText(
              {
                en: 'Readiness checklist, Wudu & Adhan preparation',
                bn: 'পূর্বপ্রস্তুতি চেকলিস্ট, ওযু ও আযানের জবাব',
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

      <div className="guide-sections-stack">
        {/* Section 01: Pre-Prayer Readiness Checklist */}
        <CollapsibleGuideSection
          id="prep-checklist"
          number="01"
          icon={CheckCircle2}
          title={SECTIONS[0].title}
          subtitle={{
            en: 'Quick verification before standing for Salah (saved while you browse today).',
            bn: 'সালাতের জন্য দাঁড়ানোর পূর্বে দ্রুত যাচাই করে নিন।',
          }}
          badges={
            <span className={`mode-pill ${allReady ? 'mode-pill--free' : 'mode-pill--neutral'}`}>
              {checkedPrepIds.size}/{PRE_PRAYER_CHECKLIST.length} ready
            </span>
          }
          open={openSections.has('prep-checklist')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="guide-section-toolbar">
            <BilingualText
              value={{
                en: 'Tick each prerequisite calmly before beginning your prayer.',
                bn: 'নামায শুরুর আগে প্রতিটি শর্ত শান্তভাবে মিলিয়ে নিন।',
              }}
              langs={guideLangs}
              className="guide-section-intro"
            />
            {checkedPrepIds.size > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setCheckedPrepIds(new Set())}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="guide-checklist-grid">
            {PRE_PRAYER_CHECKLIST.map((item) => {
              const checked = checkedPrepIds.has(item.id);
              return (
                <article
                  key={item.id}
                  className={`guide-check-card-wrap${checked ? ' is-checked' : ''}`}
                >
                  <label className="guide-check-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePrepItem(item.id)}
                    />
                    <span className="guide-check-copy">
                      <BilingualText
                        value={item.title}
                        langs={guideLangs}
                        as="span"
                        primaryClass="guide-check-title"
                        secondaryClass="guide-check-title-sec"
                      />
                      <BilingualText
                        value={item.detail}
                        langs={guideLangs}
                        as="span"
                        primaryClass="guide-check-detail"
                        secondaryClass="guide-check-detail-sec"
                      />
                    </span>
                  </label>
                  <SourceVerificationChips
                    sources={item.sources}
                    grade={item.grade}
                    langs={guideLangs}
                  />
                </article>
              );
            })}
          </div>
        </CollapsibleGuideSection>

        {/* Section 02: Step-by-Step Wudu */}
        <CollapsibleGuideSection
          id="wudu-steps"
          number="02"
          icon={Droplets}
          title={SECTIONS[1].title}
          subtitle={{
            en: '8 ordered steps from intention & Bismillah to the closing Shahadah.',
            bn: 'নিয়ত ও বিসমিল্লাহ থেকে শুরু করে শেষ শাহাদাত পর্যন্ত ৮টি ধারাবাহিক ধাপ।',
          }}
          badges={<span className="mode-pill mode-pill--free">8 Steps</span>}
          open={openSections.has('wudu-steps')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <AuthenticRecitationCard
            title={WUDU_DUAS.before.title}
            arabic={WUDU_DUAS.before.arabic}
            pronunciation={WUDU_DUAS.before.pronunciation}
            translation={WUDU_DUAS.before.translation}
            virtue={WUDU_DUAS.before.virtue}
            grade={WUDU_DUAS.before.grade}
            sources={WUDU_DUAS.before.sources}
            onCopy={onCopy}
            langs={guideLangs}
            showPronunciation={showPronunciation}
            compact
          />

          <div className="wudu-steps-grid guide-spaced-block">
            {WUDU_STEPS.map((step) => {
              const badgeTone =
                step.ruling === 'Fard'
                  ? 'is-fard'
                  : step.ruling === 'Mixed'
                    ? 'is-prereq'
                    : 'is-sunnah';
              return (
                <article key={step.id} className="wudu-step-card">
                  <div className="wudu-step-head">
                    <span className="guide-step-num">{step.step}</span>
                    <div className="wudu-step-title-col">
                      <BilingualText
                        value={step.title}
                        langs={guideLangs}
                        as="h3"
                        primaryClass="wudu-step-title"
                        secondaryClass="wudu-step-title-sec"
                      />
                      <span className="arabic-text wudu-step-ar" dir="rtl" lang="ar">
                        {step.arabicTitle}
                      </span>
                    </div>
                    <div className="wudu-step-badges">
                      <span className="guide-repeat-chip">{step.count}</span>
                      <span className={`guide-ruling-badge ${badgeTone}`}>
                        {pickGuideText(step.rulingLabel, guideLangs).primary}
                      </span>
                    </div>
                  </div>
                  <BilingualText
                    value={step.description}
                    langs={guideLangs}
                    primaryClass="wudu-step-desc"
                    secondaryClass="wudu-step-desc-sec"
                  />
                  <SourceVerificationChips
                    sources={step.sources}
                    grade={step.grade}
                    langs={guideLangs}
                  />
                </article>
              );
            })}
          </div>

          <div className="guide-spaced-block">
            <AuthenticRecitationCard
              title={WUDU_DUAS.after.title}
              arabic={WUDU_DUAS.after.arabic}
              pronunciation={WUDU_DUAS.after.pronunciation}
              translation={WUDU_DUAS.after.translation}
              virtue={WUDU_DUAS.after.virtue}
              grade={WUDU_DUAS.after.grade}
              sources={WUDU_DUAS.after.sources}
              onCopy={onCopy}
              langs={guideLangs}
              showPronunciation={showPronunciation}
            />
          </div>
        </CollapsibleGuideSection>

        {/* Section 03: Adhan Response */}
        <CollapsibleGuideSection
          id="adhan-response"
          number="03"
          icon={Sparkles}
          title={SECTIONS[2].title}
          subtitle={{
            en: 'Repeat after the Mu’adhdhin and recite the Sunnah dua after Adhan.',
            bn: 'মুআযযিনের সাথে জবাব দিন ও আযান শেষে সহীহ দোয়াটি পাঠ করুন।',
          }}
          badges={<span className="mode-pill mode-pill--neutral">Bukhari 614</span>}
          open={openSections.has('adhan-response')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="guide-info-callout">
            <BilingualText value={ADHAN_RESPONSE.instruction} langs={guideLangs} showTags />
          </div>

          <div className="guide-spaced-block">
            <AuthenticRecitationCard
              title={ADHAN_RESPONSE.hayyaReply.title}
              arabic={ADHAN_RESPONSE.hayyaReply.arabic}
              pronunciation={ADHAN_RESPONSE.hayyaReply.pronunciation}
              translation={ADHAN_RESPONSE.hayyaReply.translation}
              grade={ADHAN_RESPONSE.hayyaReply.grade}
              sources={ADHAN_RESPONSE.hayyaReply.sources}
              onCopy={onCopy}
              langs={guideLangs}
              showPronunciation={showPronunciation}
              accentTone="blue"
              compact
            />
          </div>

          <div className="guide-spaced-block">
            <AuthenticRecitationCard
              title={ADHAN_RESPONSE.dua.title}
              arabic={ADHAN_RESPONSE.dua.arabic}
              pronunciation={ADHAN_RESPONSE.dua.pronunciation}
              translation={ADHAN_RESPONSE.dua.translation}
              virtue={ADHAN_RESPONSE.dua.virtue}
              grade={ADHAN_RESPONSE.dua.grade}
              sources={ADHAN_RESPONSE.dua.sources}
              onCopy={onCopy}
              langs={guideLangs}
              showPronunciation={showPronunciation}
            />
          </div>
        </CollapsibleGuideSection>

        {/* Section 04: Nullifiers, Ghusl & Tayammum */}
        <CollapsibleGuideSection
          id="nullifiers-ghusl"
          number="04"
          icon={ShieldAlert}
          title={SECTIONS[3].title}
          subtitle={{
            en: 'Agreed-upon vs. madhab-specific nullifiers, plus Ghusl & Tayammum.',
            bn: 'সর্বসম্মত বনাম মাযহাবভেদে ওযু ভঙ্গের কারণ, গোসল ও তায়াম্মুম।',
          }}
          badges={<span className="mode-pill mode-pill--neutral">Quick Reference</span>}
          open={openSections.has('nullifiers-ghusl')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="guide-nullifier-split">
            <article className="guide-essential-card">
              <h3 className="guide-essential-title">
                <BilingualText
                  value={WUDU_NULLIFIERS_GROUPED.agreed.title}
                  langs={guideLangs}
                  as="span"
                />
              </h3>
              <ul className="guide-verified-list">
                {WUDU_NULLIFIERS_GROUPED.agreed.items.map((item, idx) => (
                  <li key={idx} className="guide-verified-list-item">
                    <BilingualText value={item.text} langs={guideLangs} />
                    <SourceVerificationChips
                      sources={item.sources}
                      grade={item.grade}
                      langs={guideLangs}
                    />
                  </li>
                ))}
              </ul>
            </article>

            <article className="guide-essential-card is-amber">
              <h3 className="guide-essential-title">
                <BilingualText
                  value={WUDU_NULLIFIERS_GROUPED.madhabSpecific.title}
                  langs={guideLangs}
                  as="span"
                />
              </h3>
              <ul className="guide-verified-list">
                {WUDU_NULLIFIERS_GROUPED.madhabSpecific.items.map((item, idx) => (
                  <li key={idx} className="guide-verified-list-item">
                    <BilingualText value={item.text} langs={guideLangs} />
                    <SourceVerificationChips
                      sources={item.sources}
                      grade={item.grade}
                      langs={guideLangs}
                    />
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <div className="guide-two-notes guide-spaced-block">
            {PURIFICATION_NOTES.map((note) => (
              <article key={note.id} className="guide-note-subcard">
                <BilingualText
                  value={note.title}
                  langs={guideLangs}
                  as="h3"
                  primaryClass="guide-note-subcard-title"
                />
                <BilingualText value={note.detail} langs={guideLangs} />
                <SourceVerificationChips
                  sources={note.sources}
                  grade={note.grade}
                  langs={guideLangs}
                />
              </article>
            ))}
          </div>
        </CollapsibleGuideSection>
      </div>
    </div>
  );
}
