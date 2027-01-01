import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ChevronsDownUp,
  ChevronsUpDown,
  Droplets,
  Info,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DAILY_PRAYERS_GUIDE,
  DAILY_PRAYERS_SOURCES,
  MADHAB_TRANSPARENCY_NOTE,
  PRAYER_ESSENTIALS,
  SALAH_STEPS,
} from './data/howToPrayData';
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
    id: 'five-prayers',
    number: '01',
    shortTitle: { en: '5 Prayers', bn: '৫ ওয়াক্ত' },
    title: { en: 'How the 5 Daily Prayers Work', bn: '৫ ওয়াক্ত নামাযের কাঠামো ও নিয়ম' },
  },
  {
    id: 'salah-steps',
    number: '02',
    shortTitle: { en: '11 Steps', bn: '১১ ধাপ' },
    title: { en: 'Step-by-Step Salah Guide (11 Steps)', bn: 'ধাপে ধাপে নামাযের নিয়ম (১১টি ধাপ)' },
  },
  {
    id: 'essentials',
    number: '03',
    shortTitle: { en: 'Essentials', bn: 'মৌলিক বিষয়' },
    title: { en: 'Prayer Essentials & 4 Madhabs', bn: 'মৌলিক বিষয়াবলী ও ৪ মাযহাবের নোট' },
  },
];

export default function HowToPrayView({
  guideLangs = ['en'],
  onChangeGuideLangs,
  onCopy,
  onNavigate,
}) {
  const [selectedPrayerId, setSelectedPrayerId] = useState('fajr');
  const [showPronunciation, setShowPronunciation] = useState(true);
  const [openSections, setOpenSections] = useState(() => new Set());
  const [openStepIds, setOpenStepIds] = useState(() => new Set());

  const selectedPrayer = useMemo(
    () =>
      DAILY_PRAYERS_GUIDE.find((p) => p.id === selectedPrayerId) || DAILY_PRAYERS_GUIDE[0],
    [selectedPrayerId],
  );

  const allSectionsOpen = openSections.size === SECTIONS.length;
  const allStepsOpen = openStepIds.size === SALAH_STEPS.length;

  const handleToggleSection = (id, isOpen) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleToggleAllSections = () => {
    if (allSectionsOpen) {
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

  const handleToggleAllSteps = () => {
    if (allStepsOpen) {
      setOpenStepIds(new Set());
    } else {
      setOpenStepIds(new Set(SALAH_STEPS.map((s) => s.id)));
    }
  };

  const handleStepToggle = (stepId, isOpen) => {
    setOpenStepIds((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(stepId);
      else next.delete(stepId);
      return next;
    });
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <BookOpenCheck size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">How to Pray</h1>
        </div>
        <div className="timings-header-right">
          <span className="project-context-owner">
            {pickGuideText(
              {
                en: 'Verified step-by-step Salah guide & 5 daily prayers',
                bn: 'প্রামাণ্য ধাপে ধাপে সালাত গাইড ও ৫ ওয়াক্তের বিবরণ',
              },
              guideLangs,
            ).primary}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onNavigate?.('before_prayer')}
          >
            <Droplets size={13} aria-hidden="true" />
            <span>Before Prayer</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onNavigate?.('after_prayer')}
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>After Prayer</span>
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
        onToggleAll={handleToggleAllSections}
        onJumpToSection={handleJumpToSection}
      />

      <AuthenticityTrustStrip langs={guideLangs} />

      <div className="guide-sections-stack">
        {/* Section 01: How the 5 Daily Prayers Work */}
        <CollapsibleGuideSection
          id="five-prayers"
          number="01"
          icon={BookOpenCheck}
          title={SECTIONS[0].title}
          subtitle={{
            en: 'Select any prayer to view its window, Rak’ahs, and flow.',
            bn: 'যেকোনো ওয়াক্ত নির্বাচন করে সময়, রাকাত ও ধারাবাহিকতা দেখুন।',
          }}
          badges={<span className="mode-pill mode-pill--free">17 Fard / Day</span>}
          open={openSections.has('five-prayers')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div
            className="guide-prayer-pills"
            role="tablist"
            aria-label="Choose a daily prayer"
            onKeyDown={(e) => {
              const ids = DAILY_PRAYERS_GUIDE.map((p) => p.id);
              const idx = ids.indexOf(selectedPrayer.id);
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                setSelectedPrayerId(ids[(idx + 1) % ids.length]);
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                setSelectedPrayerId(ids[(idx - 1 + ids.length) % ids.length]);
              }
            }}
          >
            {DAILY_PRAYERS_GUIDE.map((p) => {
              const isActive = p.id === selectedPrayer.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`guide-prayer-pill${isActive ? ' is-active' : ''}`}
                  onClick={() => setSelectedPrayerId(p.id)}
                >
                  <span className="guide-prayer-pill-name">
                    {pickGuideText(p.name, guideLangs).primary}
                  </span>
                  <span className="guide-prayer-pill-meta">{p.fard} Fard</span>
                </button>
              );
            })}
          </div>

          <div
            className="guide-selected-card"
            role="tabpanel"
            aria-label={`${pickGuideText(selectedPrayer.name, guideLangs).primary} breakdown`}
          >
            <div className="guide-selected-head">
              <div>
                <div className="guide-selected-title-row">
                  <BilingualText
                    value={selectedPrayer.name}
                    langs={guideLangs}
                    as="h3"
                    inline
                    primaryClass="guide-selected-title"
                  />
                  <span className="arabic-text guide-selected-ar" dir="rtl" lang="ar">
                    {selectedPrayer.arabic}
                  </span>
                  <span
                    className="mode-pill mode-pill--neutral"
                    title="Jahri = recited aloud by Imam · Sirri = recited silently"
                  >
                    {pickGuideText(selectedPrayer.recitation, guideLangs).primary}
                  </span>
                </div>
                <BilingualText
                  value={selectedPrayer.shortSummary}
                  langs={guideLangs}
                  className="guide-selected-summary"
                />
                <div className="guide-selected-window">
                  <strong>{guideLangs[0] === 'bn' ? 'সময়:' : 'Time window:'}</strong>{' '}
                  <BilingualText value={selectedPrayer.window} langs={guideLangs} as="span" inline />
                </div>
              </div>

              <div className="guide-rakat-badges">
                <div className="guide-rakat-box" title="Mu'akkadah = strongly emphasized Sunnah practiced regularly">
                  <span>{guideLangs[0] === 'bn' ? 'আগে সুন্নাহ' : 'Sunnah Before'}</span>
                  <strong>{pickGuideText(selectedPrayer.sunnahBefore, guideLangs).primary}</strong>
                </div>
                <div className="guide-rakat-box is-fard">
                  <span>{guideLangs[0] === 'bn' ? 'ফরয' : 'Fard'}</span>
                  <strong>{selectedPrayer.fard} Rak&apos;ahs</strong>
                </div>
                <div className="guide-rakat-box">
                  <span>{guideLangs[0] === 'bn' ? 'পরে সুন্নাহ' : 'Sunnah After'}</span>
                  <strong>{pickGuideText(selectedPrayer.sunnahAfter, guideLangs).primary}</strong>
                </div>
                <div className="guide-rakat-box">
                  <span>{guideLangs[0] === 'bn' ? 'নফল / বিতর' : 'Nafl / Witr'}</span>
                  <strong>{pickGuideText(selectedPrayer.naflOrWitr, guideLangs).primary}</strong>
                </div>
              </div>
            </div>

            <div className="guide-rakah-flow">
              {selectedPrayer.rakahFlow.map((rk) => (
                <div key={rk.num} className="guide-rakah-item">
                  <span className="guide-rakah-num" aria-hidden="true">
                    {rk.num}
                  </span>
                  <div className="guide-rakah-copy">
                    <strong>{pickGuideText(rk.label, guideLangs).primary}</strong>
                    <BilingualText value={rk.recitation} langs={guideLangs} />
                    <BilingualText
                      value={rk.ending}
                      langs={guideLangs}
                      className="guide-rakah-end"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <details className="guide-step-item guide-spaced-block">
            <summary className="guide-step-summary">
              <span className="guide-step-title-text">
                {pickGuideText(
                  {
                    en: 'Full 5-Prayer Comparison Table',
                    bn: '৫ ওয়াক্ত নামাযের পূর্ণ তুলনামূলক তালিকা',
                  },
                  guideLangs,
                ).primary}
              </span>
              <span className="guide-ruling-badge is-sunnah">17 Fard · 12 Rawatib</span>
            </summary>
            <div className="guide-step-body">
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="rakat-overview-caption"
                className="timings-table-wrapper guide-overview-wrapper"
              >
                <table className="timings-compare-table guide-overview-table">
                  <caption id="rakat-overview-caption" className="sr-only">
                    Overview of rakats and recitation style for the five daily prayers
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Prayer</th>
                      <th scope="col">Sunnah Before</th>
                      <th scope="col">Fard</th>
                      <th scope="col">Sunnah After</th>
                      <th scope="col">Nafl / Witr</th>
                      <th scope="col">Recitation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DAILY_PRAYERS_GUIDE.map((p) => (
                      <tr key={p.id} className={p.id === selectedPrayer.id ? 'is-current' : ''}>
                        <th scope="row" className="tc-prayer-cell">
                          <span className="ro-prayer-name">
                            {pickGuideText(p.name, guideLangs).primary}
                          </span>{' '}
                          <span className="arabic-text ro-prayer-ar" dir="rtl" lang="ar">
                            {p.arabic}
                          </span>
                        </th>
                        <td>{pickGuideText(p.sunnahBefore, guideLangs).primary}</td>
                        <td>
                          <strong>{p.fard}</strong>
                        </td>
                        <td>{pickGuideText(p.sunnahAfter, guideLangs).primary}</td>
                        <td>{pickGuideText(p.naflOrWitr, guideLangs).primary}</td>
                        <td>{pickGuideText(p.recitation, guideLangs).primary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </details>

          <div className="guide-spaced-block">
            <SourceVerificationChips
              sources={DAILY_PRAYERS_SOURCES}
              grade={{ en: 'Sahih', bn: 'সহীহ' }}
              langs={guideLangs}
            />
          </div>
        </CollapsibleGuideSection>

        {/* Section 02: Step-by-Step Salah Guide (11 Steps) */}
        <CollapsibleGuideSection
          id="salah-steps"
          number="02"
          icon={Sparkles}
          title={SECTIONS[1].title}
          subtitle={{
            en: 'Complete authentic postures, Arabic recitations, pronunciation, meaning & sources.',
            bn: 'প্রতিটি ধাপের বিশুদ্ধ নিয়ম, আরবি, উচ্চারণ, অর্থ ও ক্লিকযোগ্য হাদীস সূত্র।',
          }}
          badges={<span className="mode-pill mode-pill--neutral">{openStepIds.size}/11 open</span>}
          open={openSections.has('salah-steps')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="guide-section-toolbar">
            <BilingualText
              value={{
                en: 'Open any steps side by side to review posture and authentic wording.',
                bn: 'একাধিক ধাপ একসাথে খুলে পাশাপাশি মিলিয়ে পড়তে পারবেন।',
              }}
              langs={guideLangs}
              className="guide-section-intro"
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-expanded={allStepsOpen}
              onClick={handleToggleAllSteps}
            >
              {allStepsOpen ? (
                <>
                  <ChevronsDownUp size={14} aria-hidden="true" />
                  <span>Collapse 11 Steps</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown size={14} aria-hidden="true" />
                  <span>Expand 11 Steps</span>
                </>
              )}
            </button>
          </div>

          <div className="guide-accordion">
            {SALAH_STEPS.map((step) => {
              const badgeClass =
                step.badge === 'Pillar (Fard)'
                  ? 'is-fard'
                  : step.badge === 'Prerequisite'
                    ? 'is-prereq'
                    : 'is-sunnah';

              return (
                <details
                  key={step.id}
                  className="guide-step-item"
                  open={openStepIds.has(step.id)}
                  onToggle={(e) => handleStepToggle(step.id, e.currentTarget.open)}
                >
                  <summary className="guide-step-summary">
                    <span className="guide-step-num">{step.step}</span>
                    <span className="guide-step-title-text">
                      {pickGuideText(step.title, guideLangs).primary}
                    </span>
                    <span className="arabic-text guide-step-ar-hint" dir="rtl" lang="ar">
                      {step.arabicTitle}
                    </span>
                    <span className={`guide-ruling-badge ${badgeClass}`}>
                      {pickGuideText(step.badgeLabel, guideLangs).primary}
                    </span>
                  </summary>

                  <div className="guide-step-body">
                    <BilingualText
                      value={step.summary}
                      langs={guideLangs}
                      className="guide-step-desc"
                    />
                    <div className="guide-step-posture-box">
                      <strong>{guideLangs[0] === 'bn' ? 'অবস্থান:' : 'Posture:'}</strong>{' '}
                      <BilingualText value={step.posture} langs={guideLangs} showTags />
                    </div>

                    {step.arabic && (
                      <div className="guide-spaced-block">
                        <AuthenticRecitationCard
                          title={{
                            en: `${step.step}. ${step.title.en}`,
                            bn: `${step.step}. ${step.title.bn}`,
                          }}
                          timingNote={step.repeat}
                          arabic={step.arabic}
                          pronunciation={step.pronunciation}
                          translation={step.translation}
                          grade={step.grade}
                          sources={step.sources}
                          onCopy={onCopy}
                          langs={guideLangs}
                          showPronunciation={showPronunciation}
                          compact
                        />
                      </div>
                    )}

                    {Array.isArray(step.additionalRecitations) &&
                      step.additionalRecitations.length > 0 && (
                        <div className="guide-additional-recitations">
                          {step.additionalRecitations.map((rec) => (
                            <AuthenticRecitationCard
                              key={rec.id}
                              title={rec.title}
                              timingNote={rec.timingNote}
                              arabic={rec.arabic}
                              pronunciation={rec.pronunciation}
                              translation={rec.translation}
                              virtue={rec.virtue}
                              grade={rec.grade}
                              sources={rec.sources}
                              onCopy={onCopy}
                              langs={guideLangs}
                              showPronunciation={showPronunciation}
                              accentTone="blue"
                              compact
                            />
                          ))}
                        </div>
                      )}

                    {step.tip && (
                      <div className="guide-tip-line">
                        <Info size={13} aria-hidden="true" />
                        <BilingualText value={step.tip} langs={guideLangs} />
                      </div>
                    )}

                    {!step.arabic && (
                      <div className="guide-spaced-block">
                        <SourceVerificationChips
                          sources={step.sources}
                          grade={step.grade}
                          langs={guideLangs}
                        />
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </CollapsibleGuideSection>

        {/* Section 03: Prayer Essentials & 4 Madhabs */}
        <CollapsibleGuideSection
          id="essentials"
          number="03"
          icon={Users}
          title={SECTIONS[2].title}
          subtitle={{
            en: 'Types of Rak’ahs, praying in Jama’at, making up Qada, and valid madhab differences.',
            bn: 'রাকাতের প্রকারভেদ, জামাতে নামায, কাযা আদায় ও চার মাযহাবের মতপার্থক্য।',
          }}
          badges={<span className="mode-pill mode-pill--neutral">3 Guides</span>}
          open={openSections.has('essentials')}
          onToggle={handleToggleSection}
          langs={guideLangs}
        >
          <div className="guide-essentials-grid">
            {PRAYER_ESSENTIALS.map((card) => (
              <article key={card.id} className="guide-essential-card">
                <h3 className="guide-essential-title">
                  <BilingualText value={card.title} langs={guideLangs} as="span" />
                </h3>
                <ul className="guide-essential-list">
                  {card.items.map((item, idx) => (
                    <li key={idx}>
                      <strong>{pickGuideText(item.term, guideLangs).primary}:</strong>{' '}
                      <BilingualText value={item.desc} langs={guideLangs} />
                    </li>
                  ))}
                </ul>
                <SourceVerificationChips
                  sources={card.sources}
                  grade={card.grade}
                  langs={guideLangs}
                />
              </article>
            ))}
          </div>

          <div className="guide-madhab-note guide-spaced-block">
            <Info size={15} aria-hidden="true" />
            <div>
              <strong className="guide-madhab-title">
                {pickGuideText(MADHAB_TRANSPARENCY_NOTE.title, guideLangs).primary}
              </strong>
              <BilingualText value={MADHAB_TRANSPARENCY_NOTE.body} langs={guideLangs} showTags />
            </div>
          </div>
        </CollapsibleGuideSection>
      </div>
    </div>
  );
}
