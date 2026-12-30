import { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { POST_SALAH_ADHKAR, THREE_QULS } from './prayerGuidesData';

export default function AfterPrayerView({ onCopy, onNavigate }) {
  const [dhikrCounts, setDhikrCounts] = useState({});

  const immediateAdhkar = useMemo(
    () => POST_SALAH_ADHKAR.filter((item) => item.group === 'immediate'),
    [],
  );
  const tasbihItems = useMemo(
    () => POST_SALAH_ADHKAR.filter((item) => item.group === 'tasbih' && item.id !== 'tasbih_closing'),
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

  const incrementDhikr = (id, target) => {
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
          <Sparkles size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">After Prayer</h1>
        </div>
        <div className="timings-header-right">
          <span className="project-context-owner">
            Authentic Dhikr, Tasbih &amp; protective Azkar after Salam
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

      {/* Progress Toolbar */}
      <div className="religious-panel dhikr-toolbar">
        <div className="dhikr-toolbar-copy">
          <strong>
            {completedDhikrCount} / {totalTrackableDhikr} adhkar completed
          </strong>
          <span className="religious-card-hint">
            Tap counters gently after Salam to keep track during your post-prayer moment.
          </span>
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

      {/* 1. Immediate Post-Salah Adhkar */}
      <section className="religious-panel" aria-labelledby="immediate-dhikr-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="immediate-dhikr-heading" className="religious-card-title">
              <Sparkles size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Immediate Post-Salah Adhkar</span>
            </h2>
            <p className="religious-card-hint">
              Recited calmly right after concluding prayer with Salam.
            </p>
          </div>
        </div>

        <div className="dhikr-cards-stack">
          {immediateAdhkar.map((item) => {
            const count = dhikrCounts[item.id] || 0;
            const isDone = count >= item.targetCount;
            return (
              <article
                key={item.id}
                className={`dhikr-card${isDone ? ' is-done' : ''}`}
              >
                <div className="dhikr-card-head">
                  <div>
                    <h3 className="dhikr-card-title">{item.title}</h3>
                    <span className="dhikr-timing-note">
                      {item.timingNote} · {item.source}
                    </span>
                  </div>
                  <div className="dhikr-card-actions">
                    <button
                      type="button"
                      className={`dhikr-counter-pill${isDone ? ' is-done' : ''}`}
                      onClick={() => incrementDhikr(item.id, item.targetCount)}
                      aria-label={`${item.title}: ${count} of ${item.targetCount}. Click to increment`}
                    >
                      {isDone ? (
                        <>
                          <Check size={13} aria-hidden="true" />
                          <span>Done ({item.targetCount})</span>
                        </>
                      ) : (
                        <span>
                          {count} / {item.targetCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm guide-copy-btn"
                      onClick={() =>
                        copyEntry(
                          item.title,
                          item.arabic,
                          item.transliteration,
                          item.translation,
                          item.source,
                        )
                      }
                    >
                      <Copy size={12} aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
                <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
                  {item.arabic}
                </p>
                <p className="guide-translit">{item.transliteration}</p>
                <p className="guide-translation">{item.translation}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 2. Tasbih Fatimah (33 · 33 · 33 + 1) */}
      <section className="religious-panel" aria-labelledby="tasbih-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="tasbih-heading" className="religious-card-title">
              <CheckCircle2 size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Tasbih Fatimah (33 · 33 · 33 + 1)</span>
            </h2>
            <p className="religious-card-hint">
              Tap any card below to count. Complete all 99 and close with the 100th affirmation.
            </p>
          </div>
        </div>

        <div className="tasbih-grid">
          {tasbihItems.map((item) => {
            const count = dhikrCounts[item.id] || 0;
            const isDone = count >= item.targetCount;
            const pct = Math.min(100, Math.round((count / item.targetCount) * 100));

            return (
              <div
                key={item.id}
                className={`tasbih-card${isDone ? ' is-done' : ''}`}
              >
                <button
                  type="button"
                  className="tasbih-tap-area"
                  onClick={() => incrementDhikr(item.id, item.targetCount)}
                  aria-label={`Tap to count ${item.title}: ${count} of ${item.targetCount}`}
                >
                  <span className="arabic-text tasbih-arabic" dir="rtl" lang="ar">
                    {item.arabic}
                  </span>
                  <span className="tasbih-title">{item.title}</span>
                  <span className="tasbih-meaning">{item.translation}</span>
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
                    aria-label={`Reset ${item.title} counter`}
                    title={`Reset ${item.title}`}
                    onClick={() => resetDhikr(item.id)}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {tasbihClosing && (() => {
          const count = dhikrCounts[tasbihClosing.id] || 0;
          const isDone = count >= tasbihClosing.targetCount;
          return (
            <article className={`dhikr-card tasbih-closing-card${isDone ? ' is-done' : ''}`}>
              <div className="dhikr-card-head">
                <div>
                  <h3 className="dhikr-card-title">{tasbihClosing.title}</h3>
                  <span className="dhikr-timing-note">
                    {tasbihClosing.timingNote} · {tasbihClosing.source}
                  </span>
                </div>
                <div className="dhikr-card-actions">
                  <button
                    type="button"
                    className={`dhikr-counter-pill${isDone ? ' is-done' : ''}`}
                    onClick={() => markDhikrDone(tasbihClosing.id, tasbihClosing.targetCount)}
                  >
                    {isDone ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>Done (100th)</span>
                      </>
                    ) : (
                      <span>Mark 100th Done</span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm guide-copy-btn"
                    onClick={() =>
                      copyEntry(
                        tasbihClosing.title,
                        tasbihClosing.arabic,
                        tasbihClosing.transliteration,
                        tasbihClosing.translation,
                        tasbihClosing.source,
                      )
                    }
                  >
                    <Copy size={12} aria-hidden="true" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
              <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
                {tasbihClosing.arabic}
              </p>
              <p className="guide-translit">{tasbihClosing.transliteration}</p>
              <p className="guide-translation">{tasbihClosing.translation}</p>
            </article>
          );
        })()}
      </section>

      {/* 3. Protective Surahs & Sunnah Duas */}
      <section className="religious-panel" aria-labelledby="surahs-duas-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="surahs-duas-heading" className="religious-card-title">
              <BookOpenCheck size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Protective Surahs &amp; Sunnah Duas</span>
            </h2>
            <p className="religious-card-hint">
              Recite Ayat al-Kursi, the Three Quls, and prophetic supplications after Fard
              prayers.
            </p>
          </div>
        </div>

        <div className="guide-accordion">
          {ayatKursi && (() => {
            const isDone = (dhikrCounts[ayatKursi.id] || 0) >= 1;
            return (
              <details className="guide-step-item" open>
                <summary className="guide-step-summary">
                  <span className="guide-step-title-text">{ayatKursi.title}</span>
                  <span className="guide-ruling-badge is-sunnah">
                    {isDone ? 'Done' : 'After every Fard'}
                  </span>
                </summary>
                <div className="guide-step-body">
                  <div className="guide-recitation-head">
                    <span className="dhikr-timing-note">{ayatKursi.source}</span>
                    <div className="dhikr-card-actions">
                      <button
                        type="button"
                        className={`dhikr-counter-pill${isDone ? ' is-done' : ''}`}
                        onClick={() => markDhikrDone(ayatKursi.id, 1)}
                      >
                        {isDone ? (
                          <>
                            <Check size={13} aria-hidden="true" />
                            <span>Recited</span>
                          </>
                        ) : (
                          <span>Mark Done</span>
                        )}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm guide-copy-btn"
                        onClick={() =>
                          copyEntry(
                            ayatKursi.title,
                            ayatKursi.arabic,
                            ayatKursi.transliteration,
                            ayatKursi.translation,
                            ayatKursi.source,
                          )
                        }
                      >
                        <Copy size={12} aria-hidden="true" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>
                  <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
                    {ayatKursi.arabic}
                  </p>
                  <p className="guide-translit">{ayatKursi.transliteration}</p>
                  <p className="guide-translation">{ayatKursi.translation}</p>
                </div>
              </details>
            );
          })()}

          {(() => {
            const isDone = (dhikrCounts.three_quls || 0) >= 1;
            return (
              <details className="guide-step-item">
                <summary className="guide-step-summary">
                  <span className="guide-step-title-text">
                    The Three Quls (Al-Ikhlas, Al-Falaq, An-Nas)
                  </span>
                  <span className="guide-ruling-badge is-sunnah">
                    {isDone ? 'Done' : '1× (3× Fajr & Maghrib)'}
                  </span>
                </summary>
                <div className="guide-step-body">
                  <div className="guide-recitation-head">
                    <span className="dhikr-timing-note">
                      Sunan Abi Dawud 1523 · Repeat 3× after Fajr &amp; Maghrib
                    </span>
                    <div className="dhikr-card-actions">
                      <button
                        type="button"
                        className={`dhikr-counter-pill${isDone ? ' is-done' : ''}`}
                        onClick={() => markDhikrDone('three_quls', 1)}
                      >
                        {isDone ? (
                          <>
                            <Check size={13} aria-hidden="true" />
                            <span>Recited</span>
                          </>
                        ) : (
                          <span>Mark Done</span>
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="quls-grid">
                    {THREE_QULS.map((qul) => (
                      <article key={qul.id} className="qul-card">
                        <div className="dhikr-card-head">
                          <h3 className="wudu-step-title">{qul.name}</h3>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm guide-copy-btn"
                            onClick={() =>
                              copyEntry(
                                qul.name,
                                qul.arabic,
                                qul.transliteration,
                                qul.translation,
                                'Quran',
                              )
                            }
                          >
                            <Copy size={12} aria-hidden="true" />
                            <span>Copy</span>
                          </button>
                        </div>
                        <p className="arabic-text guide-arabic-md" dir="rtl" lang="ar">
                          {qul.arabic}
                        </p>
                        <p className="guide-translit">{qul.transliteration}</p>
                        <p className="guide-translation">{qul.translation}</p>
                      </article>
                    ))}
                  </div>
                </div>
              </details>
            );
          })()}
        </div>

        <div className="dhikr-cards-stack dhikr-special-stack">
          {specialDuas.map((item) => {
            const count = dhikrCounts[item.id] || 0;
            const isDone = count >= item.targetCount;
            return (
              <article
                key={item.id}
                className={`dhikr-card${isDone ? ' is-done' : ''}`}
              >
                <div className="dhikr-card-head">
                  <div>
                    <h3 className="dhikr-card-title">{item.title}</h3>
                    <span className="dhikr-timing-note">
                      {item.timingNote} · {item.source}
                    </span>
                  </div>
                  <div className="dhikr-card-actions">
                    <button
                      type="button"
                      className={`dhikr-counter-pill${isDone ? ' is-done' : ''}`}
                      onClick={() => incrementDhikr(item.id, item.targetCount)}
                    >
                      {isDone ? (
                        <>
                          <Check size={13} aria-hidden="true" />
                          <span>Done</span>
                        </>
                      ) : item.targetCount === 1 ? (
                        <span>Mark Done</span>
                      ) : (
                        <span>
                          {count} / {item.targetCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm guide-copy-btn"
                      onClick={() =>
                        copyEntry(
                          item.title,
                          item.arabic,
                          item.transliteration,
                          item.translation,
                          item.source,
                        )
                      }
                    >
                      <Copy size={12} aria-hidden="true" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>
                <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
                  {item.arabic}
                </p>
                <p className="guide-translit">{item.transliteration}</p>
                <p className="guide-translation">{item.translation}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
