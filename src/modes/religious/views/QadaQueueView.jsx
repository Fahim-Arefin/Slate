import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  ListChecks,
  RotateCcw,
} from 'lucide-react';
import { CollapsibleGuideSection } from '../PrayerGuideShared';
import { PRAYER_LIST, formatFriendlyDate, hasLoggedRakats } from '../prayerTimes';
import { getLogEntry } from '../utils/formatters';

function getRelativeDayLabel(dateISO, todayISO) {
  if (!dateISO || !todayISO) return '';
  if (dateISO === todayISO) return 'Today';
  const [y1, m1, d1] = todayISO.split('-').map(Number);
  const [y2, m2, d2] = dateISO.split('-').map(Number);
  const diffDays = Math.round(
    (Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000,
  );
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1) return `${diffDays} days ago`;
  return '';
}

const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'fajr', label: 'Fajr' },
  { id: 'dhuhr', label: "Dhuhr / Jumu'ah" },
  { id: 'asr', label: 'Asr' },
  { id: 'maghrib', label: 'Maghrib' },
  { id: 'isha', label: 'Isha' },
];

const QADA_RAKAT_INFO = {
  fajr: {
    fard: 2,
    label: 'Pray 2 Fard',
    note: '2 Fard (add 2 Sunnah only if prayed the same morning before Dhuhr — Sahih Muslim 681).',
  },
  dhuhr: {
    fard: 4,
    label: 'Pray 4 Fard',
    jumuahLabel: 'Pray 4 Fard (Dhuhr)',
    jumuahNote: "Missed Jumu'ah is always made up as 4 Rak'ahs of Dhuhr (consensus).",
    note: '4 Fard only (no Sunnah required for Qada).',
  },
  asr: {
    fard: 4,
    label: 'Pray 4 Fard',
    note: '4 Fard only (no Sunnah required for Qada).',
  },
  maghrib: {
    fard: 3,
    label: 'Pray 3 Fard',
    note: '3 Fard only (no Sunnah required for Qada).',
  },
  isha: {
    fard: 4,
    witrHanafi: 3,
    label: 'Pray 4 Fard',
    witrLabel: '+ 3 Witr (Hanafi Wajib)',
    note: '4 Fard (+ 3 Witr in Hanafi school; Witr is Sunnah in other schools).',
  },
};

function getItemQadaRule(item, isHanafi) {
  const base = QADA_RAKAT_INFO[item.prayerId] || { fard: 2, label: 'Pray Fard', note: '' };
  if (item.prayerId === 'dhuhr' && item.isJumuah) {
    return {
      fard: base.fard,
      witr: null,
      pill: base.jumuahLabel,
      note: base.jumuahNote,
    };
  }
  if (item.prayerId === 'isha') {
    return {
      fard: base.fard,
      witr: isHanafi ? base.witrHanafi : null,
      pill: isHanafi ? `${base.label} · ${base.witrLabel}` : base.label,
      note: base.note,
    };
  }
  return {
    fard: base.fard,
    witr: null,
    pill: base.label,
    note: base.note,
  };
}

export default function QadaQueueView({
  missedBacklog = [],
  prayerLogsByDate = {},
  todayISO,
  madhab = 'hanafi',
  onSetPrayerStatus,
  onNavigate,
  showToast,
}) {
  const isHanafi = madhab !== 'shafi';
  const [guideOpen, setGuideOpen] = useState(false);
  const [prayerFilter, setPrayerFilter] = useState('all');
  const [recentActions, setRecentActions] = useState([]);

  const countsByPrayer = useMemo(() => {
    const counts = Object.fromEntries(PRAYER_LIST.map((p) => [p.id, 0]));
    for (const item of missedBacklog) {
      if (item.prayerId in counts) counts[item.prayerId] += 1;
    }
    return counts;
  }, [missedBacklog]);

  const totalFardOwed = useMemo(
    () =>
      missedBacklog.reduce(
        (sum, item) => sum + (QADA_RAKAT_INFO[item.prayerId]?.fard || 0),
        0,
      ),
    [missedBacklog],
  );

  const totalWitrOwed = useMemo(
    () =>
      isHanafi
        ? missedBacklog.reduce(
            (sum, item) => sum + (item.prayerId === 'isha' ? 3 : 0),
            0,
          )
        : 0,
    [missedBacklog, isHanafi],
  );

  const filteredMissed = useMemo(() => {
    if (prayerFilter === 'all') return missedBacklog;
    return missedBacklog.filter((item) => item.prayerId === prayerFilter);
  }, [missedBacklog, prayerFilter]);

  const madeUpCount = recentActions.length;
  const madeUpFardRakats = recentActions.reduce((sum, r) => sum + (r.loggedFard || 0), 0);
  const sessionTotal = madeUpCount + missedBacklog.length;
  const sessionPct =
    sessionTotal > 0 ? Math.min(100, Math.round((madeUpCount / sessionTotal) * 100)) : 0;

  const restoreItem = async (resolvedItem) => {
    const ok = await onSetPrayerStatus?.(
      resolvedItem.dateISO,
      resolvedItem.prayerId,
      resolvedItem.prevEntry?.status || 'missed',
      resolvedItem.prevEntry?.excuseNote || '',
      resolvedItem.prevEntry?.rakats,
      resolvedItem.prevEntry?.inJamaat,
    );
    if (ok !== false) {
      setRecentActions((prev) => prev.filter((r) => r.key !== resolvedItem.key));
      showToast?.({
        message: `Restored ${resolvedItem.label} (${formatFriendlyDate(resolvedItem.dateISO)}) back to Missed`,
      });
    }
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <ListChecks size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Qada Make-Up Queue</h1>
          {missedBacklog.length > 0 ? (
            <span className="prayer-state-badge is-missed">{missedBacklog.length} owed</span>
          ) : (
            <span className="prayer-state-badge is-on_time">All caught up</span>
          )}
          {madeUpCount > 0 && (
            <span className="prayer-state-badge is-qada">{madeUpCount} made up</span>
          )}
        </div>
        <div className="religious-context-right">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onNavigate?.('history')}
          >
            <Calendar size={13} aria-hidden="true" />
            <span>Monthly History</span>
          </button>
        </div>
      </div>

      {/* Informative Guide AT THE TOP — matches Before / How to Pray / After sections & always starts collapsed */}
      <div className="guide-sections-stack">
        <CollapsibleGuideSection
          id="qada-guide"
          number="01"
          icon={BookOpen}
          title={{
            en: "How to Offer Qada — Required Rak'ahs & Authentic Hadith",
          }}
          subtitle={{
            en: "Fard rak'ah counts, Sahih Hadith on order (Tartib), and the 1-for-1 catch-up method.",
          }}
          badges={
            <span className="mode-pill mode-pill--neutral">
              {isHanafi ? 'Hanafi Guidance' : 'Shafi / Standard'}
            </span>
          }
          open={guideOpen}
          onToggle={(_, isOpen) => setGuideOpen(isOpen)}
          langs={['en']}
        >
          <div className="qada-fiqh-body">
            <div>
              <h2 className="rel-guide-subheading">1. How Many Rak&apos;ahs to Pray (Fard Only)</h2>
              <div className="qada-rakat-ref-grid">
                <div className="qada-ref-card">
                  <span className="qada-ref-name">Fajr</span>
                  <strong className="qada-ref-count">2 Fard</strong>
                  <small>Add 2 Sunnah only if prayed same morning before Dhuhr.</small>
                </div>
                <div className="qada-ref-card">
                  <span className="qada-ref-name">Dhuhr / Missed Jumu&apos;ah</span>
                  <strong className="qada-ref-count">4 Fard</strong>
                  <small>Missed Jumu&apos;ah is always prayed as 4 Fard Dhuhr.</small>
                </div>
                <div className="qada-ref-card">
                  <span className="qada-ref-name">Asr</span>
                  <strong className="qada-ref-count">4 Fard</strong>
                  <small>Fard only — no Sunnah required.</small>
                </div>
                <div className="qada-ref-card">
                  <span className="qada-ref-name">Maghrib</span>
                  <strong className="qada-ref-count">3 Fard</strong>
                  <small>Fard only — no Sunnah required.</small>
                </div>
                <div className="qada-ref-card">
                  <span className="qada-ref-name">Isha</span>
                  <strong className="qada-ref-count">
                    {isHanafi ? '4 Fard + 3 Witr' : '4 Fard'}
                  </strong>
                  <small>
                    {isHanafi
                      ? 'In Hanafi fiqh, 3 Witr is Wajib and also made up.'
                      : 'Witr is Sunnah Mu’akkadah (recommended if possible).'}
                  </small>
                </div>
              </div>
            </div>

            <div>
              <h2 className="rel-guide-subheading">2. Authentic Hadith on Qada</h2>
              <div className="qada-hadith-cards">
                <article className="qada-hadith-card">
                  <strong className="qada-hadith-title">Offer Qada as Soon as You Remember</strong>
                  <p className="qada-hadith-quote">
                    &ldquo;Whoever forgets a prayer, let him offer it as soon as he remembers it;
                    there is no expiation for it except that.&rdquo;
                  </p>
                  <div className="guide-source-bar">
                    <a
                      href="https://sunnah.com/bukhari:597"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="guide-verify-link"
                    >
                      <span>Sahih al-Bukhari 597</span>
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                    <a
                      href="https://sunnah.com/muslim:684"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="guide-verify-link"
                    >
                      <span>Sahih Muslim 684</span>
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                  </div>
                </article>

                <article className="qada-hadith-card">
                  <strong className="qada-hadith-title">
                    Multiple Missed Prayers — Chronological Order (Tartib)
                  </strong>
                  <p className="qada-hadith-quote">
                    During the Battle of the Trench (Khandaq), the Prophet ﷺ offered the missed
                    prayers in exact order (Dhuhr, Asr, Maghrib, then Isha) as soon as he was able.
                  </p>
                  <div className="guide-source-bar">
                    <a
                      href="https://sunnah.com/bukhari:596"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="guide-verify-link"
                    >
                      <span>Sahih al-Bukhari 596</span>
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                    <a
                      href="https://sunnah.com/muslim:631"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="guide-verify-link"
                    >
                      <span>Sahih Muslim 631</span>
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              </div>
            </div>

            <div>
              <h2 className="rel-guide-subheading">3. If Many Qada Prayers Have Accumulated</h2>
              <ul className="qada-tips-list">
                <li>
                  <Clock size={13} className="religious-accent-icon" aria-hidden="true" />
                  <span>
                    <strong>1-for-1 Catch-Up Plan:</strong> Pray one Qada prayer alongside each
                    daily prayer (e.g., 1 Qada Fajr with Fajr, 1 Qada Dhuhr with Dhuhr) — clears a
                    full missed day every single day without burnout.
                  </span>
                </li>
                <li>
                  <Clock size={13} className="religious-accent-icon" aria-hidden="true" />
                  <span>
                    <strong>Valid Times:</strong> Qada can be prayed at any time (even after Fajr or
                    Asr). Only avoid the 3 brief forbidden moments: exact sunrise, exact zenith
                    (Zawal), and exact sunset (
                    <a
                      href="https://sunnah.com/muslim:831"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="religious-link-btn"
                    >
                      Sahih Muslim 831
                    </a>
                    ).
                  </span>
                </li>
                <li>
                  <Clock size={13} className="religious-accent-icon" aria-hidden="true" />
                  <span>
                    <strong>Intention &amp; Solo:</strong> Make a simple intention in the heart
                    (e.g., &ldquo;oldest missed Fajr&rdquo; — no spoken wording needed) and pray
                    individually (solo).
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </CollapsibleGuideSection>
      </div>

      {/* Summary & Unified Filter Panel */}
      <section className="religious-panel qada-summary-panel" aria-label="Qada queue summary">
        <div className="qada-metrics-row">
          <div className={`qada-metric-card${missedBacklog.length > 0 ? ' is-owed' : ' is-clear'}`}>
            <span className="qada-metric-label">Missed Prayers Owed</span>
            <div className="qada-metric-value-row">
              <strong className="qada-metric-value">{missedBacklog.length}</strong>
              <span className="qada-metric-unit">
                {missedBacklog.length === 1 ? 'prayer' : 'prayers'}
              </span>
            </div>
            <span className="qada-metric-sub">
              {missedBacklog.length === 0 ? 'All caught up' : 'Stays in queue until prayed'}
            </span>
          </div>

          <div className="qada-metric-card">
            <span className="qada-metric-label">Total Rak&apos;ahs to Pray</span>
            <div className="qada-metric-value-row">
              <strong className="qada-metric-value">{totalFardOwed}</strong>
              <span className="qada-metric-unit">
                Fard{totalWitrOwed > 0 ? ` + ${totalWitrOwed} Witr` : ''}
              </span>
            </div>
            <span className="qada-metric-sub">
              {missedBacklog.length === 0
                ? "No rak'ahs pending"
                : totalWitrOwed > 0
                  ? 'Fard + Wajib Witr (Hanafi) · no Sunnah needed'
                  : 'Fard only · Sunnah not required for Qada'}
            </span>
          </div>
        </div>

        {madeUpCount > 0 && (
          <div className="qada-session-banner" role="status">
            <div className="qada-session-top">
              <span className="qada-session-label">
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>
                  Made up this session: <strong>{madeUpCount}</strong> prayer
                  {madeUpCount === 1 ? '' : 's'} · <strong>{madeUpFardRakats}</strong> Fard
                  rak&apos;ah{madeUpFardRakats === 1 ? '' : 's'} logged
                </span>
              </span>
              <span className="qada-session-rem">
                {missedBacklog.length === 0
                  ? 'All owed prayers cleared!'
                  : `${missedBacklog.length} remaining`}
              </span>
            </div>
            <div className="prayer-progress-track" aria-hidden="true">
              <div className="prayer-progress-fill" style={{ width: `${sessionPct}%` }} />
            </div>
          </div>
        )}

        <div className="qada-filter-bar">
          <div className="qada-filter-head">
            <span className="qada-filter-title">Filter by Prayer</span>
            <span className="qada-filter-meta">
              {prayerFilter !== 'all'
                ? `Showing ${filteredMissed.length} of ${missedBacklog.length} owed`
                : 'Tap a prayer to narrow your queue'}
            </span>
          </div>
          <div className="qada-filter-row" role="group" aria-label="Filter missed prayers">
            {FILTER_OPTIONS.map((opt) => {
              const count = opt.id === 'all' ? missedBacklog.length : countsByPrayer[opt.id] || 0;
              const active = prayerFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`vault-filter-btn qada-filter-pill${active ? ' is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setPrayerFilter(opt.id)}
                >
                  <span className="qada-filter-label">{opt.label}</span>
                  <span className={`qada-filter-count${count > 0 ? ' has-owed' : ''}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Queue List BELOW — owed prayers stay here until actually prayed & marked Made Up */}
      <section className="religious-panel" aria-label="Missed prayers list">
        <div className="qada-list-head">
          <h2 className="religious-card-title">Owed Prayers</h2>
          <p className="religious-card-hint">
            Owed prayers remain here until offered — tap &ldquo;Mark Made Up (Qada)&rdquo; once prayed.
          </p>
        </div>

        {filteredMissed.length === 0 && recentActions.length === 0 ? (
          <div className="qada-empty-state">
            <CheckCircle2 size={30} className="religious-accent-icon" aria-hidden="true" />
            <h2>
              {missedBacklog.length === 0
                ? 'Alhamdulillah — no missed prayers owed'
                : 'No missed prayers match this filter'}
            </h2>
            <p className="religious-empty-copy">
              {missedBacklog.length === 0
                ? 'Any prayer you mark as Missed (Owed) on Today’s Prayers or Monthly History will appear here with exact rak’ah guidance until you offer it as Qada.'
                : 'Try switching back to All to view your remaining owed prayers.'}
            </p>
            <div className="qada-empty-actions">
              {prayerFilter !== 'all' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setPrayerFilter('all')}
                >
                  Show All Owed
                </button>
              )}
              <button
                type="button"
                className="btn rel-btn-primary btn-sm"
                onClick={() => onNavigate?.('history')}
              >
                <span>Open Monthly History</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="qada-queue-list qada-queue-list--page">
            {filteredMissed.map((item) => {
              const key = `${item.dateISO}-${item.prayerId}`;
              const prevEntry = getLogEntry(prayerLogsByDate, item.dateISO, item.prayerId);
              const relLabel = getRelativeDayLabel(item.dateISO, todayISO);
              const rule = getItemQadaRule(item, isHanafi);

              return (
                <div key={key} className="qada-queue-row qada-queue-row--rich">
                  <div className="qada-queue-main-col">
                    <div className="qada-queue-item-copy">
                      <strong>{item.label}</strong>
                      {item.arabic && (
                        <span className="arabic-text prayer-row-arabic" dir="rtl" lang="ar">
                          {item.arabic}
                        </span>
                      )}
                      {item.isJumuah && (
                        <span className="tc-inline-tag is-active">Friday</span>
                      )}
                      <span className="qada-queue-date">
                        {formatFriendlyDate(item.dateISO)}
                        {relLabel ? ` · ${relLabel}` : ''}
                      </span>
                      <span className="prayer-state-badge is-missed">Missed</span>
                      <span className="qada-rakat-guide-pill">{rule.pill}</span>
                    </div>
                    {rule.note && <p className="qada-row-note">{rule.note}</p>}
                  </div>

                  <div className="qada-queue-actions">
                    <button
                      type="button"
                      className="btn rel-btn-primary btn-sm"
                      onClick={async () => {
                        const rakatsToLog = hasLoggedRakats(prevEntry.rakats)
                          ? prevEntry.rakats
                          : {
                              fard: rule.fard,
                              sunnah: 0,
                              nafl: 0,
                              witr: rule.witr,
                            };
                        const loggedSummary = rule.witr
                          ? `${rule.fard} Fard + ${rule.witr} Witr logged`
                          : `${rule.fard} Fard logged`;
                        const ok = await onSetPrayerStatus?.(
                          item.dateISO,
                          item.prayerId,
                          'qada',
                          '',
                          rakatsToLog,
                          false,
                        );
                        if (ok !== false) {
                          const record = {
                            key,
                            dateISO: item.dateISO,
                            prayerId: item.prayerId,
                            label: item.label,
                            arabic: item.arabic,
                            isJumuah: item.isJumuah,
                            loggedFard: rule.fard,
                            loggedSummary,
                            prevEntry,
                          };
                          setRecentActions((prev) => [
                            record,
                            ...prev.filter((r) => r.key !== key),
                          ]);
                          showToast?.({
                            message: `Marked ${item.label} (${formatFriendlyDate(item.dateISO)}) Made Up — ${loggedSummary}`,
                            onUndo: () => restoreItem(record),
                          });
                        }
                      }}
                    >
                      <Check size={13} aria-hidden="true" />
                      <span>Mark Made Up (Qada)</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {recentActions.length > 0 && (
              <div className="qada-resolved-section">
                <div className="qada-resolved-head">
                  <span>Made Up This Session ({recentActions.length})</span>
                  <button
                    type="button"
                    className="religious-link-btn"
                    onClick={() => setRecentActions([])}
                  >
                    Dismiss resolved
                  </button>
                </div>
                {recentActions.map((resolved) => (
                  <div key={`resolved-${resolved.key}`} className="qada-queue-row is-made-up">
                    <div className="qada-queue-item-copy">
                      <strong>{resolved.label}</strong>
                      <span>{formatFriendlyDate(resolved.dateISO)}</span>
                      <span className="prayer-state-badge is-qada">
                        <Check size={10} aria-hidden="true" /> Made Up (Qada)
                      </span>
                      {resolved.loggedSummary && (
                        <span className="qada-logged-summary">{resolved.loggedSummary}</span>
                      )}
                    </div>
                    <div className="qada-queue-actions">
                      <span className="qada-queue-status-hint">Updated in Monthly History</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => restoreItem(resolved)}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        <span>Undo</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
