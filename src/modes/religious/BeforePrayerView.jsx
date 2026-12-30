import { useState } from 'react';
import {
  BookOpenCheck,
  CheckCircle2,
  Copy,
  Droplets,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ADHAN_RESPONSE,
  PRE_PRAYER_CHECKLIST,
  PURIFICATION_NOTES,
  WUDU_DUAS,
  WUDU_NULLIFIERS,
  WUDU_STEPS,
} from './prayerGuidesData';

export default function BeforePrayerView({ onCopy, onNavigate }) {
  const [checkedPrepIds, setCheckedPrepIds] = useState(() => new Set());

  const togglePrepItem = (id) => {
    setCheckedPrepIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyEntry = (title, arabic, transliteration, translation, source) => {
    const text = [title, arabic, transliteration, translation, source ? `— ${source}` : '']
      .filter(Boolean)
      .join('\n\n');
    onCopy?.(text, `Copied ${title}`);
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Droplets size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Before Prayer</h1>
        </div>
        <div className="timings-header-right">
          <span className="project-context-owner">
            Readiness checklist, Wudu (ablution) &amp; Adhan preparation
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

      {/* 1. Pre-Prayer Readiness Checklist */}
      <section className="religious-panel" aria-labelledby="prep-checklist-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="prep-checklist-heading" className="religious-card-title">
              <CheckCircle2 size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Pre-Prayer Readiness Checklist</span>
            </h2>
            <p className="religious-card-hint">
              Quick check before standing for Salah (resets each session).
            </p>
          </div>
          <div className="settings-panel-badges">
            <span className="mode-pill mode-pill--free">
              {checkedPrepIds.size}/{PRE_PRAYER_CHECKLIST.length} ready
            </span>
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
        </div>

        <div className="guide-checklist-grid">
          {PRE_PRAYER_CHECKLIST.map((item) => {
            const checked = checkedPrepIds.has(item.id);
            return (
              <label
                key={item.id}
                className={`guide-check-card${checked ? ' is-checked' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePrepItem(item.id)}
                />
                <span className="guide-check-copy">
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* 2. Step-by-Step Wudu (Ablution) */}
      <section className="religious-panel" aria-labelledby="wudu-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="wudu-heading" className="religious-card-title">
              <Droplets size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Step-by-Step Wudu (Ablution)</span>
            </h2>
            <p className="religious-card-hint">
              Follow in order from hands to feet using clean water without waste.
            </p>
          </div>
        </div>

        <div className="guide-bismillah-banner">
          <div>
            <span className="guide-banner-label">{WUDU_DUAS.before.title}</span>
            <p className="arabic-text guide-arabic-md" dir="rtl" lang="ar">
              {WUDU_DUAS.before.arabic}
            </p>
            <span className="guide-banner-translit">
              {WUDU_DUAS.before.transliteration} — {WUDU_DUAS.before.translation}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              copyEntry(
                WUDU_DUAS.before.title,
                WUDU_DUAS.before.arabic,
                WUDU_DUAS.before.transliteration,
                WUDU_DUAS.before.translation,
                WUDU_DUAS.before.source,
              )
            }
          >
            <Copy size={12} aria-hidden="true" />
            <span>Copy</span>
          </button>
        </div>

        <div className="wudu-steps-grid">
          {WUDU_STEPS.map((step) => (
            <article key={step.id} className="wudu-step-card">
              <div className="wudu-step-head">
                <span className="guide-step-num">{step.step}</span>
                <div className="wudu-step-title-col">
                  <h3 className="wudu-step-title">{step.title}</h3>
                  <span className="arabic-text wudu-step-ar" dir="rtl" lang="ar">
                    {step.arabicTitle}
                  </span>
                </div>
                <div className="wudu-step-badges">
                  <span className="guide-repeat-chip">{step.count}</span>
                  <span
                    className={`guide-ruling-badge ${
                      step.ruling === 'Fard' ? 'is-fard' : 'is-sunnah'
                    }`}
                  >
                    {step.ruling}
                  </span>
                </div>
              </div>
              <p className="wudu-step-desc">{step.description}</p>
            </article>
          ))}
        </div>

        <div className="guide-recitation-box guide-after-wudu-box">
          <div className="guide-recitation-head">
            <strong className="guide-box-title">{WUDU_DUAS.after.title}</strong>
            <button
              type="button"
              className="btn btn-ghost btn-sm guide-copy-btn"
              onClick={() =>
                copyEntry(
                  WUDU_DUAS.after.title,
                  WUDU_DUAS.after.arabic,
                  WUDU_DUAS.after.transliteration,
                  WUDU_DUAS.after.translation,
                  WUDU_DUAS.after.source,
                )
              }
            >
              <Copy size={12} aria-hidden="true" />
              <span>Copy</span>
            </button>
          </div>
          <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
            {WUDU_DUAS.after.arabic}
          </p>
          <p className="guide-translit">{WUDU_DUAS.after.transliteration}</p>
          <p className="guide-translation">{WUDU_DUAS.after.translation}</p>
          <span className="guide-source-meta">{WUDU_DUAS.after.source}</span>
        </div>
      </section>

      {/* 3. Adhan Response & Purification Reference */}
      <section className="religious-panel" aria-labelledby="adhan-ref-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="adhan-ref-heading" className="religious-card-title">
              <Sparkles size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>{ADHAN_RESPONSE.title}</span>
            </h2>
            <p className="religious-card-hint">{ADHAN_RESPONSE.instruction}</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              copyEntry(
                ADHAN_RESPONSE.title,
                ADHAN_RESPONSE.arabic,
                ADHAN_RESPONSE.transliteration,
                ADHAN_RESPONSE.translation,
                ADHAN_RESPONSE.source,
              )
            }
          >
            <Copy size={12} aria-hidden="true" />
            <span>Copy</span>
          </button>
        </div>

        <div className="guide-recitation-box">
          <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
            {ADHAN_RESPONSE.arabic}
          </p>
          <p className="guide-translit">{ADHAN_RESPONSE.transliteration}</p>
          <p className="guide-translation">{ADHAN_RESPONSE.translation}</p>
          <span className="guide-source-meta">{ADHAN_RESPONSE.source}</span>
        </div>

        <div className="guide-accordion guide-sub-accordion">
          <details className="guide-step-item">
            <summary className="guide-step-summary">
              <span className="guide-step-title-text">What Breaks Wudu (Nullifiers)</span>
              <span className="guide-ruling-badge is-prereq">Quick Ref</span>
            </summary>
            <div className="guide-step-body">
              <ul className="guide-essential-list">
                {WUDU_NULLIFIERS.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </details>

          <details className="guide-step-item">
            <summary className="guide-step-summary">
              <span className="guide-step-title-text">Ghusl &amp; Tayammum Quick Note</span>
              <span className="guide-ruling-badge is-sunnah">Purification</span>
            </summary>
            <div className="guide-step-body">
              <div className="guide-two-notes">
                {PURIFICATION_NOTES.map((note) => (
                  <div key={note.title} className="guide-note-subcard">
                    <strong>{note.title}</strong>
                    <p>{note.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
