import {
  Bell,
  Building2,
  Clock,
  Lock,
  Moon,
  Settings,
  ShieldCheck,
  Sunrise,
} from 'lucide-react';
import { clampLeadMinutes, getCalculationMethodLabel } from './prayerTimes';

function formatOffsetLabel(min) {
  const n = Number(min) || 0;
  if (n === 0) return 'Same as waqt';
  return n > 0 ? `+${n} min` : `${n} min`;
}

function formatSyncTime(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export default function PrayerTimingsView({
  schedule,
  settings,
  timingsLoading = false,
  onNavigate,
}) {
  if (!schedule) return null;

  const leadMinutes = clampLeadMinutes(settings?.masjidAlertLeadMinutes ?? 10);
  const currentPrayer = schedule.currentPrayer;
  const nextPrayer = schedule.nextPrayer;
  const methodLabel = getCalculationMethodLabel(settings?.calculationMethod);
  const madhabLabel =
    settings?.madhab === 'hanafi' ? 'Hanafi (2× shadow)' : 'Shafi / Standard (1×)';
  const syncedTimeLabel = formatSyncTime(schedule.syncedAt);

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Clock size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Prayer Timings</h1>
        </div>
        <div className="timings-header-right">
          <span className="project-context-owner">
            {settings?.cityLabel || 'Dhaka, Bangladesh'} · {methodLabel}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onNavigate?.('settings')}
          >
            <Settings size={13} aria-hidden="true" />
            <span>Edit in Prayer Settings</span>
          </button>
        </div>
      </div>

      {/* Bento Summary Grid: Row 1 = Active Waqt, Next Official Waqt, Next Local Masjid */}
      <div className="timings-summary-grid">
        <article
          className={`religious-panel timings-stat-card timings-stat-card--active${
            currentPrayer ? ' is-live' : ''
          }`}
          aria-label="Active prayer waqt"
        >
          <span className="timings-stat-label">
            <span
              className={`prayer-live-dot${currentPrayer ? '' : ' is-idle'}`}
              aria-hidden="true"
            />
            <span>Active Waqt</span>
            {currentPrayer && <span className="tc-inline-tag is-active">Now</span>}
          </span>
          {currentPrayer ? (
            <>
              <strong className="timings-stat-value timings-stat-value--with-ar">
                <span>{currentPrayer.label}</span>
                <span className="arabic-text timings-stat-ar" dir="rtl" lang="ar">
                  {currentPrayer.arabic}
                </span>
              </strong>
              <span className="timings-stat-meta">
                {currentPrayer.formattedStart} – {currentPrayer.formattedEnd} · ends in{' '}
                <strong>{currentPrayer.remainingText}</strong>
              </span>
              <span className="timings-stat-submeta">
                <Building2 size={11} aria-hidden="true" />
                <span>Masjid: {currentPrayer.formattedMasjidTime}</span>
              </span>
            </>
          ) : (
            <>
              <strong className="timings-stat-value timings-stat-value--compact">
                Between Waqts
              </strong>
              <span className="timings-stat-meta">
                Next obligatory waqt starts at <strong>{nextPrayer?.formattedStart}</strong> (in{' '}
                {schedule.countdownText})
              </span>
            </>
          )}
        </article>

        <article className="religious-panel timings-stat-card">
          <span className="timings-stat-label">
            <ShieldCheck size={13} className="religious-accent-icon" aria-hidden="true" />
            <span>Next Official Waqt</span>
          </span>
          <strong className="timings-stat-value">
            {nextPrayer?.label}
            {nextPrayer?.isTomorrow ? ' (Tomorrow)' : ''}
          </strong>
          <span className="timings-stat-meta">
            {nextPrayer?.formattedStart} – {nextPrayer?.formattedEnd} · in{' '}
            <strong>{schedule.countdownText}</strong>
          </span>
        </article>

        <article className="religious-panel timings-stat-card timings-stat-card--masjid">
          <span className="timings-stat-label">
            <Building2 size={13} className="religious-accent-icon" aria-hidden="true" />
            <span>Next Local Masjid</span>
          </span>
          <strong className="timings-stat-value">{nextPrayer?.formattedMasjidTime}</strong>
          <span className="timings-stat-meta">
            {formatOffsetLabel(nextPrayer?.offsetMinutes)} · in{' '}
            <strong>{schedule.masjidCountdownText}</strong>
            {settings?.masjidNotifEnabled
              ? ` · Bell ${nextPrayer?.formattedMasjidAlertTime}`
              : ' · Bell paused'}
          </span>
        </article>

        <article className="religious-panel timings-stat-card">
          <span className="timings-stat-label">
            <Sunrise size={13} className="religious-accent-icon" aria-hidden="true" />
            <span>Sunrise &amp; Midnight</span>
          </span>
          <strong className="timings-stat-value">{schedule.sunriseFormatted}</strong>
          <span className="timings-stat-meta">
            <Moon size={11} aria-hidden="true" /> Islamic Midnight: {schedule.midnightFormatted}
          </span>
        </article>

        <article className="religious-panel timings-stat-card">
          <span className="timings-stat-label">
            <Lock size={13} className="religious-accent-icon" aria-hidden="true" />
            <span>Sync &amp; Calculation</span>
          </span>
          <strong className="timings-stat-value timings-stat-value--compact">
            {timingsLoading
              ? 'Syncing today…'
              : schedule.timingSource === 'aladhan'
                ? 'Aladhan API · Auto-synced'
                : 'Offline fallback'}
          </strong>
          <span className="timings-stat-meta">
            {schedule.hijriDate} · {madhabLabel}
            {syncedTimeLabel ? ` · ${syncedTimeLabel}` : ''}
          </span>
        </article>
      </div>

      {/* Main Comparison Table (Modern Web Guidance responsive-table) */}
      <section className="religious-panel" aria-labelledby="prayer-timings-heading">
        <div className="settings-panel-header">
          <div>
            <h2 id="prayer-timings-heading" className="religious-card-title">
              <Clock size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Official Waqt vs. Local Masjid Timings</span>
            </h2>
            <p className="religious-card-hint">
              Pulled live from your Prayer Settings for {schedule.gregorianDate}. Official timings
              are read-only; Local Masjid times reflect your personal minute offsets.
            </p>
          </div>
          <span className="religious-vault-badge">
            <Lock size={11} aria-hidden="true" />
            <span>Synced from Settings</span>
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="prayer-timings-table-caption"
          className="timings-table-wrapper"
        >
          <table className="timings-compare-table">
            <caption id="prayer-timings-table-caption" className="sr-only">
              Daily official prayer timings compared with adjusted local masjid timings
            </caption>
            <thead>
              <tr>
                <th scope="col">Prayer (Waqt)</th>
                <th scope="col">Official Start</th>
                <th scope="col">Official End</th>
                <th scope="col">Local Masjid</th>
                <th scope="col">Offset</th>
                <th scope="col">Bell Alert</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {schedule.prayers.map((prayer) => {
                const isNext =
                  !nextPrayer?.isTomorrow && nextPrayer?.id === prayer.id;
                const isAdjusted = Number(prayer.offsetMinutes) !== 0;

                return (
                  <tr
                    key={prayer.id}
                    className={`${prayer.isCurrent ? 'is-current' : ''}${
                      isNext ? ' is-next' : ''
                    }`.trim()}
                  >
                    <th scope="row" className="tc-prayer-cell">
                      <div className="tc-prayer-name-wrap">
                        <span className="ro-prayer-name">{prayer.label}</span>
                        <span className="arabic-text ro-prayer-ar" dir="rtl" lang="ar">
                          {prayer.arabic}
                        </span>
                        {prayer.isCurrent && (
                          <span className="tc-inline-tag is-active">Now</span>
                        )}
                        {isNext && !prayer.isCurrent && (
                          <span className="tc-inline-tag is-next">Next</span>
                        )}
                      </div>
                    </th>
                    <td className="ro-time">{prayer.formattedStart}</td>
                    <td className="ro-time ro-time--muted">{prayer.formattedEnd}</td>
                    <td className="ro-time">
                      <span
                        className={`tc-masjid-pill${isAdjusted ? ' is-adjusted' : ''}`}
                      >
                        {prayer.formattedMasjidTime}
                      </span>
                    </td>
                    <td className="tc-offset-cell">
                      <span
                        className={`tc-offset-badge${isAdjusted ? ' is-adjusted' : ''}`}
                      >
                        {formatOffsetLabel(prayer.offsetMinutes)}
                      </span>
                    </td>
                    <td className="ro-time tc-alert-cell">
                      {settings?.masjidNotifEnabled ? (
                        <span className="tc-bell-time">
                          <Bell size={12} aria-hidden="true" />
                          <span>{prayer.formattedMasjidAlertTime}</span>
                        </span>
                      ) : (
                        <span className="tc-bell-muted">Paused</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`prayer-state-badge${
                          prayer.isCurrent ? ' is-current' : ''
                        }`}
                      >
                        {prayer.isCurrent
                          ? 'Active Waqt'
                          : isNext
                            ? 'Upcoming Next'
                            : prayer.hasPassed
                              ? 'Passed'
                              : 'Upcoming'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="timings-footer-bar">
          <div className="timings-footer-notes">
            <span className="timings-footer-chip">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>
                Official waqt alerts:{' '}
                <strong>{settings?.waqtStartNotifEnabled ? 'On' : 'Off'}</strong>
              </span>
            </span>
            <span className="timings-footer-chip">
              <Bell size={13} aria-hidden="true" />
              <span>
                Local Masjid alert:{' '}
                <strong>
                  {settings?.masjidNotifEnabled
                    ? `${leadMinutes} min before (bell only)`
                    : 'Paused'}
                </strong>
              </span>
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate?.('settings', { section: 'masjid-panel' })}
          >
            Customize Timings &amp; Alerts
          </button>
        </div>
      </section>
    </div>
  );
}
