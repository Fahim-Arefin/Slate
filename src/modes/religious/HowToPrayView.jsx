import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Droplets,
  Info,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  DAILY_PRAYERS_GUIDE,
  PRAYER_ESSENTIALS,
  SALAH_STEPS,
} from './prayerGuidesData';

export default function HowToPrayView({ onCopy, onNavigate }) {
  const [selectedPrayerId, setSelectedPrayerId] = useState('fajr');
  const [openStepIds, setOpenStepIds] = useState(() => new Set(['prerequisites', 'takbir']));

  const selectedPrayer = useMemo(
    () =>
      DAILY_PRAYERS_GUIDE.find((p) => p.id === selectedPrayerId) || DAILY_PRAYERS_GUIDE[0],
    [selectedPrayerId],
  );

  const allExpanded = openStepIds.size === SALAH_STEPS.length;

  const handleToggleAll = () => {
    if (allExpanded) {
      setOpenStepIds(new Set());
    } else {
      setOpenStepIds(new Set(SALAH_STEPS.map((s) => s.id)));
    }
  };

  const handleStepToggle = (stepId, isOpen) => {
    setOpenStepIds((prev) => {
      const next = new Set(prev);
      if (isOpen) {
        next.add(stepId);
      } else {
        next.delete(stepId);
      }
      return next;
    });
  };

  const handleCopyStep = (step) => {
    const text = [
      `${step.step}. ${step.title}`,
      step.arabic,
      step.transliteration,
      step.translation,
    ]
      .filter(Boolean)
      .join('\n\n');
    onCopy?.(text, `Copied ${step.title}`);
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
            Step-by-step Salah guide &amp; how the 5 daily prayers work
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

      {/* Panel 1: How the 5 Daily Prayers Work */}
      <section className="religious-panel" aria-labelledby="five-prayers-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="five-prayers-heading" className="religious-card-title">
              <BookOpenCheck size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>How the 5 Daily Prayers Work</span>
            </h2>
            <p className="religious-card-hint">
              Select a prayer below to see its time window, Fard &amp; Sunnah structure,
              recitation style, and Rak&apos;ah-by-Rak&apos;ah flow.
            </p>
          </div>
          <span className="mode-pill mode-pill--free">17 Fard Rakats / Day</span>
        </div>

        <div className="guide-prayer-pills" role="tablist" aria-label="Choose a daily prayer">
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
                <span className="guide-prayer-pill-name">{p.name}</span>
                <span className="guide-prayer-pill-meta">{p.fard} Fard</span>
              </button>
            );
          })}
        </div>

        <div className="guide-selected-card" role="tabpanel" aria-label={`${selectedPrayer.name} breakdown`}>
          <div className="guide-selected-head">
            <div>
              <div className="guide-selected-title-row">
                <h3 className="guide-selected-title">{selectedPrayer.name}</h3>
                <span className="arabic-text guide-selected-ar" dir="rtl" lang="ar">
                  {selectedPrayer.arabic}
                </span>
                <span className="mode-pill mode-pill--neutral">{selectedPrayer.recitation}</span>
              </div>
              <p className="guide-selected-summary">{selectedPrayer.shortSummary}</p>
              <p className="guide-selected-window">
                <strong>Time window:</strong> {selectedPrayer.window}
              </p>
            </div>

            <div className="guide-rakat-badges">
              <div className="guide-rakat-box">
                <span>Sunnah Before</span>
                <strong>{selectedPrayer.sunnahBefore}</strong>
              </div>
              <div className="guide-rakat-box is-fard">
                <span>Fard</span>
                <strong>{selectedPrayer.fard} Rak&apos;ahs</strong>
              </div>
              <div className="guide-rakat-box">
                <span>Sunnah After</span>
                <strong>{selectedPrayer.sunnahAfter}</strong>
              </div>
              <div className="guide-rakat-box">
                <span>Nafl / Witr</span>
                <strong>{selectedPrayer.naflOrWitr}</strong>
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
                  <strong>{rk.label}</strong>
                  <p>{rk.recitation}</p>
                  <p className="guide-rakah-end">{rk.ending}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Compact Comparison Table */}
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
                    <span className="ro-prayer-name">{p.name}</span>{' '}
                    <span className="arabic-text ro-prayer-ar" dir="rtl" lang="ar">
                      {p.arabic}
                    </span>
                  </th>
                  <td>{p.sunnahBefore}</td>
                  <td>
                    <strong>{p.fard}</strong>
                  </td>
                  <td>{p.sunnahAfter}</td>
                  <td>{p.naflOrWitr}</td>
                  <td>{p.recitation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Panel 2: Step-by-Step Salah Guide (Modern Web Guidance accordion) */}
      <section className="religious-panel guide-accordion-section" aria-labelledby="salah-steps-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="salah-steps-heading" className="religious-card-title">
              <Sparkles size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Step-by-Step Salah Guide (11 Steps)</span>
            </h2>
            <p className="religious-card-hint">
              Expand any number of steps side by side to review posture, Arabic recitation,
              transliteration, and practical tips.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-expanded={allExpanded}
            onClick={handleToggleAll}
          >
            {allExpanded ? (
              <>
                <ChevronsDownUp size={14} aria-hidden="true" />
                <span>Collapse All</span>
              </>
            ) : (
              <>
                <ChevronsUpDown size={14} aria-hidden="true" />
                <span>Expand All</span>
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
                  <span className="guide-step-title-text">{step.title}</span>
                  <span className="arabic-text guide-step-ar-hint" dir="rtl" lang="ar">
                    {step.arabicTitle}
                  </span>
                  <span className={`guide-ruling-badge ${badgeClass}`}>{step.badge}</span>
                </summary>

                <div className="guide-step-body">
                  <p className="guide-step-desc">{step.summary}</p>
                  <p className="guide-step-posture">
                    <strong>Posture:</strong> {step.posture}
                  </p>

                  {step.arabic && (
                    <div className="guide-recitation-box">
                      <div className="guide-recitation-head">
                        <span className="guide-repeat-chip">{step.repeat}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm guide-copy-btn"
                          onClick={() => handleCopyStep(step)}
                        >
                          <Copy size={12} aria-hidden="true" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
                        {step.arabic}
                      </p>
                      <p className="guide-translit">{step.transliteration}</p>
                      <p className="guide-translation">{step.translation}</p>
                    </div>
                  )}

                  {step.tip && (
                    <div className="guide-tip-line">
                      <Info size={13} aria-hidden="true" />
                      <span>{step.tip}</span>
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </section>

      {/* Panel 3: Prayer Essentials */}
      <section className="religious-panel" aria-labelledby="essentials-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="essentials-heading" className="religious-card-title">
              <Users size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Prayer Essentials</span>
            </h2>
            <p className="religious-card-hint">
              Core concepts for daily consistency, praying in congregation, and making up missed
              prayers.
            </p>
          </div>
        </div>

        <div className="guide-essentials-grid">
          {PRAYER_ESSENTIALS.map((card) => (
            <article key={card.id} className="guide-essential-card">
              <h3 className="guide-essential-title">{card.title}</h3>
              <ul className="guide-essential-list">
                {card.items.map((item) => (
                  <li key={item.term}>
                    <strong>{item.term}:</strong> {item.desc}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="guide-madhab-note">
          <Info size={14} aria-hidden="true" />
          <p>
            <strong>Note on Schools of Thought (Madhabs):</strong> Small differences exist in hand
            placement, raising hands (Raf&apos; al-Yadayn), Witr count, and Asr shadow timing across
            the Hanafi, Shafi&apos;i, Maliki, and Hanbali schools. Follow the authentic guidance of
            your local scholar or madhab consistently and peacefully.
          </p>
        </div>
      </section>
    </div>
  );
}
