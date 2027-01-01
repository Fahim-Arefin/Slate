import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Info,
  ListChecks,
  Lock,
  MapPin,
  Moon,
  MoonStar,
  Sparkles,
  Sunrise,
  User,
  Users,
  X,
} from 'lucide-react';
import { useNativeDialog } from '../../../hooks/useNativeDialog';
import { addDaysISO } from '../../../utils/dates';
import ExcuseNoteModal from '../ExcuseNoteModal';
import RakatEditorPanel from '../components/RakatEditorPanel';
import { sanitizeHadithTranslation } from '../dailyGuidanceService';
import {
  JUMUAH_RAKAT_PRESET,
  PRAYER_LIST,
  PRAYER_RAKAT_PRESETS,
  formatFriendlyDate,
  formatOffsetHuman,
  getDailyPrayerBenefit,
  getDailyPrayerTip,
  getTotalRakats,
  hasLoggedRakats,
  isPrayerMarkable,
  normalizeRakats,
} from '../prayerTimes';
import { STATUS_LABELS, getLogEntry } from '../utils/formatters';

function getAutoRakatsPref(userId) {
  if (!userId || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`slate-auto-rakats-${userId}`) === '1';
  } catch {
    return false;
  }
}

export default function TodayPrayersView({
  userId,
  schedule,
  todayISO,
  prayerLogsByDate,
  missedBacklog = [],
  completedCount,
  onTimeCount,
  todayTotalRakats = 0,
  todayJamaatCount = 0,
  timingsLoading,
  todayGuidance,
  onSetPrayerStatus,
  onNavigate,
  showToast,
}) {
  const [excuseTarget, setExcuseTarget] = useState(null);
  const [editingRakatPrayerId, setEditingRakatPrayerId] = useState(null);
  const [rakatDraft, setRakatDraft] = useState({ fard: null, sunnah: null, nafl: null, witr: null });
  const [autoFillStandardRakats, setAutoFillStandardRakats] = useState(() => getAutoRakatsPref(userId));
  const [heroInfoOpen, setHeroInfoOpen] = useState(false);

  useEffect(() => {
    setAutoFillStandardRakats(getAutoRakatsPref(userId));
  }, [userId]);

  const toggleAutoRakatsPref = () => {
    setAutoFillStandardRakats((prev) => {
      const next = !prev;
      if (userId && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(`slate-auto-rakats-${userId}`, next ? '1' : '0');
        } catch {
          // Ignore storage errors.
        }
      }
      showToast?.({
        message: next
          ? 'Standard rakats will auto-fill when you mark a prayer On Time.'
          : 'Standard rakat auto-fill turned off.',
      });
      return next;
    });
  };

  const recent14Days = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i -= 1) {
      days.push(addDaysISO(todayISO, -i));
    }
    return days;
  }, [todayISO]);

  if (!schedule) return null;

  const progressPct = Math.round((completedCount / 5) * 100);
  const currentPrayer = schedule.currentPrayer;
  const nextPrayer = schedule.nextPrayer;
  const currentPrayerDateISO =
    currentPrayer?.logDateISO ||
    (currentPrayer?.isPostMidnight ? addDaysISO(todayISO, -1) : todayISO);
  const currentEntry = currentPrayer
    ? getLogEntry(prayerLogsByDate, currentPrayerDateISO, currentPrayer.id)
    : null;
  const heroMode = currentPrayer && !currentEntry?.status ? 'current' : 'next';
  const featuredWaqt = heroMode === 'current' ? currentPrayer : nextPrayer;
  const isPostMidnightHero = heroMode === 'current' && Boolean(featuredWaqt?.isPostMidnight);
  const featuredLabel = featuredWaqt?.displayLabel || featuredWaqt?.label;
  const dailyTip = featuredWaqt ? getDailyPrayerTip(featuredWaqt.id, todayISO) : null;
  const dailyBenefit = featuredWaqt
    ? getDailyPrayerBenefit(featuredWaqt.id, todayISO, {
        isJumuah: Boolean(featuredWaqt.isJumuah),
      })
    : null;

  const earlierPending = schedule.prayers.filter((p) => {
    if (!p.hasPassed || p.isCurrent) return false;
    return !getLogEntry(prayerLogsByDate, todayISO, p.id).status;
  });
  const earlierPendingNames = earlierPending.map((p) => p.displayLabel || p.label).join(', ');

  const currentMasjidUpcoming = Boolean(
    heroMode === 'current' &&
      featuredWaqt?.masjidTime &&
      featuredWaqt.masjidTime.getTime() > Date.now(),
  );
  const currentMasjidCountdown = currentMasjidUpcoming
    ? (() => {
        const diffMin = Math.max(
          1,
          Math.ceil((featuredWaqt.masjidTime.getTime() - Date.now()) / 60000),
        );
        const h = Math.floor(diffMin / 60);
        const m = diffMin % 60;
        return h > 0 ? `${h}h ${m}m` : `${m}m`;
      })()
    : '';

  const openRakatEditor = (prayerId, existingRakats, isJumuah = false) => {
    const preset =
      isJumuah && prayerId === 'dhuhr'
        ? JUMUAH_RAKAT_PRESET
        : PRAYER_RAKAT_PRESETS[prayerId] || { fard: 2, sunnah: 2, nafl: 0, witr: null };
    if (hasLoggedRakats(existingRakats)) {
      setRakatDraft({
        fard: existingRakats.fard ?? 0,
        sunnah: existingRakats.sunnah ?? 0,
        nafl: existingRakats.nafl ?? 0,
        witr: prayerId === 'isha' ? (existingRakats.witr ?? 0) : null,
      });
    } else {
      setRakatDraft({
        fard: preset.fard,
        sunnah: preset.sunnah,
        nafl: preset.nafl,
        witr: prayerId === 'isha' ? (preset.witr ?? 3) : null,
      });
    }
    setEditingRakatPrayerId(prayerId);
  };

  const handleSaveRakats = async (prayer, status) => {
    const ok = await onSetPrayerStatus?.(
      todayISO,
      prayer.id,
      status,
      '',
      normalizeRakats(rakatDraft),
    );
    if (ok !== false) {
      setEditingRakatPrayerId(null);
      showToast?.({ message: 'Rakats saved' });
    }
  };

  const handleQuickFillRakats = async (prayer, status) => {
    const preset = prayer.isJumuah ? JUMUAH_RAKAT_PRESET : PRAYER_RAKAT_PRESETS[prayer.id];
    if (!preset) return;
    await onSetPrayerStatus?.(todayISO, prayer.id, status, '', {
      fard: preset.fard,
      sunnah: preset.sunnah,
      nafl: preset.nafl,
      witr: prayer.id === 'isha' ? (preset.witr ?? 3) : null,
    });
  };

  const handleSetJamaat = async (prayer, status, nextInJamaat) => {
    if (status !== 'on_time') return;
    await onSetPrayerStatus?.(
      todayISO,
      prayer.id,
      'on_time',
      '',
      undefined,
      Boolean(nextInJamaat),
    );
  };

  const handleStatusClick = async (prayer, nextStatus, existingEntry, targetDateISO = todayISO) => {
    if (
      targetDateISO === todayISO &&
      !isPrayerMarkable(todayISO, prayer.id, todayISO, schedule)
    ) {
      return;
    }
    const displayLabel = prayer.displayLabel || prayer.label;
    if (nextStatus === 'excused') {
      setExcuseTarget({
        dateISO: targetDateISO,
        prayerId: prayer.id,
        prayerLabel: displayLabel,
        initialNote: existingEntry.excuseNote || '',
      });
      return;
    }
    if (existingEntry.status === nextStatus) {
      await onSetPrayerStatus?.(targetDateISO, prayer.id, null);
      if (targetDateISO === todayISO && editingRakatPrayerId === prayer.id) {
        setEditingRakatPrayerId(null);
      }
      return;
    }
    const preset = prayer.isJumuah ? JUMUAH_RAKAT_PRESET : PRAYER_RAKAT_PRESETS[prayer.id];
    const shouldAutoFill =
      nextStatus === 'on_time' &&
      autoFillStandardRakats &&
      !hasLoggedRakats(existingEntry.rakats) &&
      preset;

    const ok = await onSetPrayerStatus?.(
      targetDateISO,
      prayer.id,
      nextStatus,
      '',
      shouldAutoFill
        ? {
            fard: preset.fard,
            sunnah: preset.sunnah,
            nafl: preset.nafl,
            witr: prayer.id === 'isha' ? (preset.witr ?? 3) : null,
          }
        : undefined,
    );
    if (ok !== false && targetDateISO !== todayISO && nextStatus === 'on_time') {
      showToast?.({
        message: `Marked last night's ${displayLabel} (${formatFriendlyDate(targetDateISO)}) On Time`,
      });
    }
  };

  const sanitizedPreviewHadith = todayGuidance?.hadith_english
    ? sanitizeHadithTranslation(todayGuidance.hadith_english, 'en')
    : '';

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <MoonStar size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Today&apos;s Prayers</h1>
          <span className="religious-hijri-pill">{schedule.hijriDate}</span>
          {schedule.isFriday && (
            <span className="mode-pill mode-pill--free">Jumu&apos;ah Mubarak</span>
          )}
        </div>
        <div className="religious-context-right">
          {missedBacklog.length > 0 && (
            <button
              type="button"
              className="religious-qada-pill"
              onClick={() => onNavigate?.('qada')}
              title="Open dedicated Qada Make-Up Queue"
            >
              <ListChecks size={12} aria-hidden="true" />
              <span>{missedBacklog.length} Qada owed</span>
              <ArrowRight size={11} aria-hidden="true" />
            </button>
          )}
          <span className="project-context-owner">{schedule.gregorianDate}</span>
          <button
            type="button"
            className="religious-location-pill"
            onClick={() => onNavigate?.('settings')}
            title="Configure location, online timings & local masjid board"
          >
            <MapPin size={12} aria-hidden="true" />
            <span>{schedule.settings.cityLabel}</span>
            <span className="religious-dot-sep">·</span>
            <span>{schedule.settings.madhab === 'hanafi' ? 'Hanafi' : 'Shafi'}</span>
          </button>
        </div>
      </div>

      {/* Focused Emerald-Gradient Hero Card (Prayer + Start Time + Progress + Daily Tip) */}
      <section
        className={`prayer-hero-card${heroMode === 'current' ? ' is-current-focus' : ''}`}
        aria-label={
          heroMode === 'current'
            ? 'Current prayer reminder and waqt details'
            : 'Next prayer countdown and waqt details'
        }
      >
        <div className="prayer-hero-top-row">
          <div className="prayer-hero-main">
            <div className="prayer-hero-eyebrow">
              {heroMode === 'current' ? (
                <>
                  <span className="prayer-live-dot" aria-hidden="true" />
                  <span>
                    {isPostMidnightHero
                      ? `Last Night's Prayer (${formatFriendlyDate(currentPrayerDateISO)})`
                      : 'Current Prayer'}
                  </span>
                  <span className="tc-inline-tag is-active">Running Now</span>
                </>
              ) : (
                <>
                  <Clock size={13} aria-hidden="true" />
                  <span>
                    Next Prayer{featuredWaqt?.isTomorrow ? ' (Tomorrow)' : ''}
                  </span>
                </>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm streak-info-btn hero-eyebrow-info-btn"
                onClick={() => setHeroInfoOpen(true)}
                aria-label="Full waqt and masjid timings info"
                title="View full waqt window, masjid time, sunrise, midnight & Tahajjud"
              >
                <Info size={14} aria-hidden="true" />
                <span>Info</span>
              </button>
            </div>

            <div className="prayer-hero-start-focus">
              <div className="prayer-hero-name-group">
                <h2 className="prayer-hero-name">{featuredLabel}</h2>
                <span className="arabic-text prayer-hero-arabic" dir="rtl" lang="ar">
                  {featuredWaqt?.arabic}
                </span>
              </div>
              <div className="prayer-hero-time-group">
                <span className="prayer-hero-time-label">
                  {heroMode === 'current' ? 'Ends at' : 'Starts at'}
                </span>
                <strong className="prayer-hero-time-big">
                  {heroMode === 'current'
                    ? featuredWaqt?.formattedEnd
                    : featuredWaqt?.formattedStart}
                </strong>
                <span
                  className={`prayer-hero-countdown-pill${
                    heroMode === 'current' ? ' is-current' : ''
                  }`}
                >
                  {heroMode === 'current'
                    ? `in ${featuredWaqt?.remainingText}`
                    : `in ${schedule.countdownText}`}
                </span>
              </div>
            </div>

            {heroMode === 'next' && completedCount === 5 && (
              <div className="prayer-hero-submeta">
                <span className="prayer-all-done-chip">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>Alhamdulillah · All 5 prayers logged today</span>
                </span>
              </div>
            )}
          </div>

          <div className="prayer-hero-progress">
            <div className="prayer-hero-progress-top">
              <span className="prayer-hero-progress-label">Daily Progress</span>
              <span className="prayer-hero-progress-value">{completedCount}/5 logged</span>
            </div>
            <div className="prayer-progress-track" aria-hidden="true">
              <div className="prayer-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="prayer-hero-progress-sub">
              {onTimeCount} on time · {5 - completedCount} remaining
              {todayTotalRakats > 0 ? ` · ${todayTotalRakats} rakats` : ''}
              {todayJamaatCount > 0 ? ` · ${todayJamaatCount} in Jama'at` : ''}
            </span>
          </div>
        </div>

        {heroMode === 'current' && featuredWaqt && (
          <div className="prayer-hero-active-reminder" role="status">
            <div className="prayer-hero-reminder-copy">
              <Clock size={14} aria-hidden="true" />
              <span>
                {isPostMidnightHero ? (
                  <>
                    Time is open — last night&apos;s{' '}
                    <strong>
                      {featuredLabel} ({formatFriendlyDate(currentPrayerDateISO)})
                    </strong>{' '}
                    is still open before {featuredWaqt.formattedEnd}.
                  </>
                ) : (
                  <>
                    Time is open — pause for a few calm minutes to offer{' '}
                    <strong>{featuredLabel}</strong> before {featuredWaqt.formattedEnd}.
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              className="btn rel-btn-primary btn-sm"
              onClick={() =>
                handleStatusClick(featuredWaqt, 'on_time', currentEntry, currentPrayerDateISO)
              }
            >
              <Check size={13} aria-hidden="true" />
              <span>
                {isPostMidnightHero
                  ? `Mark Last Night's ${featuredLabel} On Time`
                  : `Mark ${featuredLabel} On Time`}
              </span>
            </button>
          </div>
        )}

        {earlierPending.length > 0 && (
          <div className="prayer-hero-pending-strip" role="note">
            <Info size={14} aria-hidden="true" />
            <span>
              <strong>Gentle reminder:</strong> {earlierPendingNames} from earlier today{' '}
              {earlierPending.length === 1 ? 'is' : 'are'} still unlogged.{' '}
              {heroMode === 'current' ? (
                <>
                  Focus on <strong>{featuredLabel}</strong> first, then offer Qada or update{' '}
                  {earlierPending.length === 1 ? 'its' : 'their'} status below whenever you can.
                </>
              ) : (
                <>
                  Offer Qada with ease or update {earlierPending.length === 1 ? 'its' : 'their'}{' '}
                  status below — every sincere step counts.
                </>
              )}
            </span>
          </div>
        )}

        {schedule.isFriday && (
          <div className="religious-friday-nudge" role="note">
            <Sparkles size={13} className="religious-accent-icon" aria-hidden="true" />
            <span>
              <strong>Friday Sunnah:</strong> Read <strong>Surah Al-Kahf</strong>, send extra
              Salawat, and make dua before Maghrib.
            </span>
          </div>
        )}

        {dailyTip && featuredWaqt && (
          <div className="prayer-hero-tip-strip">
            <Sparkles size={14} className="religious-accent-icon" aria-hidden="true" />
            <div className="prayer-hero-tip-copy">
              <strong>
                {featuredLabel} Daily Tip &amp; Sunnah ({dailyTip.sunnah}):
              </strong>{' '}
              <span>{dailyTip.tip}</span>{' '}
              <span className="prayer-hero-tip-source">— {dailyTip.source}</span>
            </div>
          </div>
        )}
      </section>

      {/* 5-row checkoff card */}
      <section className="prayer-list-card" aria-label="Five daily prayers">
        <div className="prayer-list-header">
          <div>
            <h2 className="religious-card-title">Daily Prayers</h2>
            <p className="religious-card-hint">
              Official Start–End window · Local Masjid alert fires{' '}
              {schedule.settings.masjidAlertLeadMinutes || 10} min before Masjid time
            </p>
          </div>
          <div className="religious-auto-rakat-row">
            <button
              type="button"
              className={`guide-second-lang-chip${autoFillStandardRakats ? ' is-active' : ''}`}
              aria-pressed={autoFillStandardRakats}
              onClick={toggleAutoRakatsPref}
            >
              {autoFillStandardRakats ? '✓ Auto-fill standard rakats' : '+ Auto-fill standard rakats'}
            </button>
          </div>
        </div>

        <div className="prayer-rows">
          {schedule.prayers.map((prayer) => {
            const entry = getLogEntry(prayerLogsByDate, todayISO, prayer.id);
            const status = entry.status;
            const displayLabel = prayer.displayLabel || prayer.label;
            const isUpcoming = !isPrayerMarkable(todayISO, prayer.id, todayISO, schedule);
            const upcomingTitle = `${displayLabel} starts at ${prayer.formattedStart} — available once its waqt begins`;
            const stateBadge = status
              ? STATUS_LABELS[status]
              : prayer.isCurrent
                ? 'Current'
                : prayer.hasPassed
                  ? 'Pending'
                  : 'Upcoming';

            return (
              <div
                key={prayer.id}
                className={`prayer-row-wrap${status ? ` is-${status}` : ''}${
                  prayer.isCurrent ? ' is-current' : ''
                }${isUpcoming && !status ? ' is-upcoming' : ''}`}
              >
                <div className="prayer-row-main">
                  {/* Left: Non-destructive pure status indicator */}
                  <span
                    className={`prayer-status-indicator${status ? ` is-${status}` : ''}`}
                    aria-hidden="true"
                  >
                    {status === 'on_time' && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                    {status === 'qada' && <span className="prayer-circle-letter">Q</span>}
                    {status === 'excused' && <span className="prayer-circle-letter">E</span>}
                    {status === 'missed' && <span className="prayer-circle-letter">M</span>}
                  </span>

                  <div className="prayer-row-info">
                    <div className="prayer-row-name-line">
                      <span className="prayer-row-name">{displayLabel}</span>
                      <span className="arabic-text prayer-row-arabic" dir="rtl" lang="ar">
                        {prayer.arabic}
                      </span>
                      {prayer.isJumuah && (
                        <span className="tc-inline-tag is-active">Friday</span>
                      )}
                      <span
                        className={`prayer-state-badge${
                          status
                            ? ` is-${status}`
                            : prayer.isCurrent
                              ? ' is-current'
                              : prayer.hasPassed
                                ? ' is-pending'
                                : ' is-upcoming'
                        }`}
                      >
                        {!status && isUpcoming && <Lock size={10} aria-hidden="true" />}
                        {stateBadge}
                      </span>
                      {status === 'on_time' && entry.inJamaat && (
                        <span className="prayer-jamaat-badge" title="Prayed in Jama'at">
                          <Users size={10} aria-hidden="true" />
                          <span>Jama&apos;at</span>
                        </span>
                      )}
                    </div>

                    <div className="prayer-row-times">
                      <span className="prayer-window-text">
                        {prayer.formattedStart} – {prayer.formattedEnd}
                        {prayer.isNextDayEnd ? ' (next day)' : ''}
                      </span>
                      <span
                        className="prayer-masjid-pill"
                        title={`Alert ${prayer.masjidAlertLeadMinutes || 10}m before at ${prayer.formattedMasjidAlertTime}`}
                      >
                        <Building2 size={11} aria-hidden="true" />
                        <span>Masjid {prayer.formattedMasjidTime}</span>
                      </span>
                    </div>
                  </div>

                  <div className="prayer-status-actions" role="group" aria-label={`${displayLabel} status`}>
                    {[
                      { id: 'on_time', label: 'On Time' },
                      { id: 'qada', label: 'Qada' },
                      { id: 'excused', label: 'Excused' },
                      { id: 'missed', label: 'Missed' },
                    ].map((opt) => {
                      const active = status === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isUpcoming}
                          title={isUpcoming ? upcomingTitle : undefined}
                          className={`prayer-status-btn${active ? ` is-active is-${opt.id}` : ''}${
                            opt.id === 'missed' ? ' is-missed' : ''
                          }${opt.id === 'missed' && active ? ' is-selected' : ''}`}
                          aria-pressed={active}
                          onClick={() => handleStatusClick(prayer, opt.id, entry)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {status === 'excused' && entry.excuseNote && (
                  <div className="prayer-excuse-note-bar">
                    <span>
                      <strong>Shar&apos;i exemption:</strong> {entry.excuseNote}
                    </span>
                    <button
                      type="button"
                      className="religious-link-btn"
                      onClick={() =>
                        setExcuseTarget({
                          dateISO: todayISO,
                          prayerId: prayer.id,
                          prayerLabel: displayLabel,
                          initialNote: entry.excuseNote || '',
                        })
                      }
                    >
                      Change reason
                    </button>
                  </div>
                )}

                {status === 'missed' && (
                  <div className="prayer-excuse-note-bar">
                    <span>Marked as missed — offer Qada when able.</span>
                    <button
                      type="button"
                      className="prayer-row-clear-link"
                      onClick={() => onSetPrayerStatus?.(todayISO, prayer.id, null)}
                    >
                      Clear
                    </button>
                  </div>
                )}

                {(status === 'on_time' || status === 'qada') && (() => {
                  const isQada = status === 'qada';
                  const jamaatActive = status === 'on_time' && entry.inJamaat;
                  return (
                    <div className="prayer-rakat-bar">
                      <div className="prayer-subcontrols-row">
                        <div
                          className="picker-congregation-seg"
                          role="group"
                          aria-label={`${displayLabel} congregation mode`}
                        >
                          <button
                            type="button"
                            className={`picker-seg-btn${!jamaatActive ? ' is-active is-solo' : ''}`}
                            aria-pressed={!jamaatActive}
                            onClick={() => {
                              if (jamaatActive) handleSetJamaat(prayer, status, false);
                            }}
                          >
                            <User size={12} aria-hidden="true" />
                            <span>Solo</span>
                          </button>
                          <button
                            type="button"
                            disabled={isQada}
                            className={`picker-seg-btn${jamaatActive ? ' is-active is-jamaat' : ''}`}
                            aria-pressed={jamaatActive}
                            title={
                              isQada
                                ? 'Qada prayers are offered solo'
                                : "Mark as prayed in Jama'at (mosque or group congregation)"
                            }
                            onClick={() => {
                              if (!isQada && !jamaatActive) handleSetJamaat(prayer, status, true);
                            }}
                          >
                            <Users size={12} aria-hidden="true" />
                            <span>In Jama&apos;at</span>
                          </button>
                        </div>

                        {editingRakatPrayerId !== prayer.id && hasLoggedRakats(entry.rakats) ? (
                          <div className="prayer-rakat-summary-row">
                            <div className="prayer-rakat-pills">
                              {typeof entry.rakats.fard === 'number' && (
                                <span className="rakat-pill rakat-pill--fard">
                                  {entry.rakats.fard} Fard
                                </span>
                              )}
                              {typeof entry.rakats.sunnah === 'number' && (
                                <span className="rakat-pill rakat-pill--sunnah">
                                  {entry.rakats.sunnah} Sunnah
                                </span>
                              )}
                              {typeof entry.rakats.nafl === 'number' && (
                                <span className="rakat-pill rakat-pill--nafl">
                                  {entry.rakats.nafl} Nafl
                                </span>
                              )}
                              {prayer.id === 'isha' && typeof entry.rakats.witr === 'number' && entry.rakats.witr > 0 && (
                                <span className="rakat-pill rakat-pill--witr">
                                  {entry.rakats.witr} Witr
                                </span>
                              )}
                              <span className="rakat-pill-total">
                                Total: {getTotalRakats(entry.rakats)} rakats
                              </span>
                            </div>
                            <button
                              type="button"
                              className="religious-link-btn"
                              onClick={() => openRakatEditor(prayer.id, entry.rakats, prayer.isJumuah)}
                            >
                              Edit Rakats
                            </button>
                          </div>
                        ) : editingRakatPrayerId !== prayer.id ? (
                          <div className="prayer-rakat-summary-row">
                            <button
                              type="button"
                              className="guidance-note-btn"
                              onClick={() => openRakatEditor(prayer.id, entry.rakats, prayer.isJumuah)}
                            >
                              <span>+ Log Rakats (optional)</span>
                            </button>
                            {(prayer.isJumuah ? JUMUAH_RAKAT_PRESET : PRAYER_RAKAT_PRESETS[prayer.id]) && (
                              <button
                                type="button"
                                className="rel-quick-chip"
                                onClick={() => handleQuickFillRakats(prayer, status)}
                              >
                                Quick fill:{' '}
                                {(prayer.isJumuah
                                  ? JUMUAH_RAKAT_PRESET
                                  : PRAYER_RAKAT_PRESETS[prayer.id]
                                ).label}
                              </button>
                            )}
                          </div>
                        ) : null}

                        <button
                          type="button"
                          className="prayer-row-clear-link"
                          onClick={async () => {
                            const prevEntry = { ...entry };
                            await onSetPrayerStatus?.(todayISO, prayer.id, null);
                            if (editingRakatPrayerId === prayer.id) setEditingRakatPrayerId(null);
                            showToast?.({
                              message: `Cleared ${displayLabel}`,
                              onUndo: () =>
                                onSetPrayerStatus?.(
                                  todayISO,
                                  prayer.id,
                                  prevEntry.status,
                                  prevEntry.excuseNote,
                                  prevEntry.rakats,
                                  prevEntry.inJamaat,
                                ),
                            });
                          }}
                        >
                          Clear
                        </button>
                      </div>

                      {editingRakatPrayerId === prayer.id && (
                        <div className="prayer-rakat-editor-wrap">
                          <RakatEditorPanel
                            prayerId={prayer.id}
                            prayerLabel={displayLabel}
                            isJumuah={Boolean(prayer.isJumuah)}
                            value={rakatDraft}
                            onChange={setRakatDraft}
                            idPrefix={`rakat-${prayer.id}`}
                            compact
                          />
                          <div className="rakat-editor-actions">
                            <span className="religious-card-hint">
                              Changes apply after clicking Save Rakats
                            </span>
                            <div className="rakat-editor-right">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => setEditingRakatPrayerId(null)}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="btn rel-btn-primary btn-sm"
                                onClick={() => handleSaveRakats(prayer, status)}
                              >
                                Save Rakats
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </section>

      {/* Qada Queue moved to dedicated Qada Queue tab */}

      {/* Original Bottom 2-column summary */}
      <div className="religious-two-col">
        <section className="religious-panel" aria-label="Today's guidance preview">
          <div className="religious-panel-header">
            <h2 className="religious-card-title">
              <Sparkles size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Today&apos;s Guidance</span>
            </h2>
            <button
              type="button"
              className="religious-link-btn"
              onClick={() => onNavigate?.('guidance')}
            >
              <span>Open Daily Guidance</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
          {todayGuidance ? (
            <div className="guidance-preview-stack">
              <div className="guidance-preview-item">
                <span className="guidance-type-pill guidance-type-pill--ayah">
                  Quran · {todayGuidance.ayah_ref}
                </span>
                <p className="guidance-preview-text">
                  &ldquo;{todayGuidance.ayah_english}&rdquo;
                </p>
              </div>
              <div className="guidance-preview-item">
                <span className="guidance-type-pill guidance-type-pill--hadith">
                  {todayGuidance.hadith_collection} · Sahih
                </span>
                <p className="guidance-preview-text">
                  &ldquo;{sanitizedPreviewHadith.slice(0, 150)}
                  {sanitizedPreviewHadith.length > 150 ? '…' : ''}&rdquo;
                </p>
              </div>
            </div>
          ) : (
            <p className="religious-empty-copy">Preparing today&apos;s Ayah and Sahih Hadith…</p>
          )}
        </section>

        <section className="religious-panel" aria-label="14-day prayer consistency">
          <div className="religious-panel-header">
            <h2 className="religious-card-title">
              <Calendar size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Recent 14 Days</span>
            </h2>
            <button
              type="button"
              className="religious-link-btn"
              onClick={() => onNavigate?.('history')}
            >
              <span>Monthly History</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
          <div className="mini-matrix-wrap">
            {PRAYER_LIST.map((prayer) => (
              <div key={prayer.id} className="mini-matrix-row">
                <span className="mini-matrix-label">{prayer.label}</span>
                <div className="mini-matrix-cells">
                  {recent14Days.map((dateISO) => {
                    const status = getLogEntry(prayerLogsByDate, dateISO, prayer.id).status || 'none';
                    return (
                      <span
                        key={dateISO}
                        className={`matrix-dot is-${status}`}
                        title={`${formatFriendlyDate(dateISO)} · ${prayer.label}: ${STATUS_LABELS[status] || 'Not logged'}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="matrix-legend">
            <span><i className="matrix-dot is-on_time" /> On Time</span>
            <span><i className="matrix-dot is-qada" /> Qada</span>
            <span><i className="matrix-dot is-excused" /> Excused</span>
            <span><i className="matrix-dot is-missed" /> Missed</span>
            <span><i className="matrix-dot is-none" /> Unlogged</span>
          </div>
        </section>
      </div>

      <ExcuseNoteModal
        isOpen={Boolean(excuseTarget)}
        prayerLabel={excuseTarget?.prayerLabel || ''}
        dateISO={excuseTarget?.dateISO || ''}
        initialNote={excuseTarget?.initialNote || ''}
        onConfirm={async (cleanedNote) => {
          if (!excuseTarget) return;
          const ok = await onSetPrayerStatus?.(
            excuseTarget.dateISO,
            excuseTarget.prayerId,
            'excused',
            cleanedNote,
          );
          if (ok) setExcuseTarget(null);
        }}
        onCancel={() => setExcuseTarget(null)}
      />
      <HeroTimingInfoDialog
        isOpen={heroInfoOpen}
        onClose={() => setHeroInfoOpen(false)}
        schedule={schedule}
        featuredWaqt={featuredWaqt}
        dailyBenefit={dailyBenefit}
        heroMode={heroMode}
        timingsLoading={timingsLoading}
        currentMasjidUpcoming={currentMasjidUpcoming}
        currentMasjidCountdown={currentMasjidCountdown}
        onOpenTimings={() => {
          setHeroInfoOpen(false);
          onNavigate?.('timings');
        }}
      />
    </div>
  );
}

function HeroTimingInfoDialog({
  isOpen,
  onClose,
  schedule,
  featuredWaqt,
  dailyBenefit,
  heroMode,
  timingsLoading,
  currentMasjidUpcoming,
  currentMasjidCountdown,
  onOpenTimings,
}) {
  const dialogRef = useNativeDialog({
    isOpen,
    onClose: () => onClose?.(),
    allowLightDismiss: true,
  });

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="hero-info-title"
      closedby="any"
      onClose={() => onClose?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h2 id="hero-info-title" className="modes-dialog-title rel-modal-title-row">
              <Info size={18} className="religious-accent-icon" aria-hidden="true" />
              <span>{featuredWaqt?.displayLabel || featuredWaqt?.label} · Timing Details</span>
            </h2>
            <p className="modes-dialog-subtitle">
              {schedule.settings.cityLabel} · {schedule.settings.madhab === 'hanafi' ? 'Hanafi' : 'Shafi'} ·{' '}
              {timingsLoading
                ? 'Updating timings…'
                : schedule.timingSource === 'aladhan'
                  ? 'Aladhan Online API'
                  : 'Offline calculation'}
            </p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close timing details"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="modes-dialog-body">
          {dailyBenefit && (
            <div className="hero-benefit-card">
              <div className="hero-benefit-head">
                <span className="hero-benefit-eyebrow">
                  <Sparkles size={13} className="religious-accent-icon" aria-hidden="true" />
                  <span>Benefits of {featuredWaqt?.displayLabel || featuredWaqt?.label}</span>
                </span>
                {dailyBenefit.total > 1 && (
                  <span className="hero-benefit-counter">
                    Benefit {dailyBenefit.index} of {dailyBenefit.total} · Rotates daily
                  </span>
                )}
              </div>
              <strong className="hero-benefit-title">{dailyBenefit.title}</strong>
              <p className="hero-benefit-body">{dailyBenefit.body}</p>
              <span className="hero-benefit-source">— {dailyBenefit.source}</span>
            </div>
          )}
          <div className="hero-info-grid">
            <div className="rel-meta-box">
              <span className="rel-meta-label">Official Waqt Window</span>
              <strong className="rel-meta-val">
                {featuredWaqt?.formattedStart} – {featuredWaqt?.formattedEnd}
                {featuredWaqt?.isNextDayEnd ? ' (next day)' : ''}
              </strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">
                <Building2 size={11} aria-hidden="true" /> Local Masjid
              </span>
              <strong className="rel-meta-val">
                {featuredWaqt?.formattedMasjidTime}
                {featuredWaqt?.masjidMode === 'fixed'
                  ? ' (fixed)'
                  : featuredWaqt?.offsetMinutes
                    ? ` (${formatOffsetHuman(featuredWaqt.offsetMinutes)})`
                    : ''}
              </strong>
              <small className="hero-info-sub">
                {heroMode === 'current' && currentMasjidUpcoming
                  ? `In ${currentMasjidCountdown} · Alert ${featuredWaqt?.formattedMasjidAlertTime}`
                  : `Alert ${featuredWaqt?.masjidAlertLeadMinutes || schedule.settings.masjidAlertLeadMinutes || 10}m before (${featuredWaqt?.formattedMasjidAlertTime})`}
              </small>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">
                <Sunrise size={11} aria-hidden="true" /> Sunrise
              </span>
              <strong className="rel-meta-val">{schedule.sunriseFormatted}</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Ishraq</span>
              <strong className="rel-meta-val">{schedule.ishraqFormatted}</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Zawal (No Prayer)</span>
              <strong className="rel-meta-val">{schedule.zawalFormatted}</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">
                <Moon size={11} aria-hidden="true" /> Islamic Midnight
              </span>
              <strong className="rel-meta-val">{schedule.midnightFormatted}</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Last Third (Tahajjud)</span>
              <strong className="rel-meta-val">{schedule.lastThirdFormatted}</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Countdown</span>
              <strong className="rel-meta-val">
                {heroMode === 'current'
                  ? `Ends in ${featuredWaqt?.remainingText}`
                  : `Starts in ${schedule.countdownText}`}
              </strong>
            </div>
          </div>
        </div>
        <footer className="modes-dialog-footer">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenTimings}>
            Open Full Prayer Timings
          </button>
          <button type="button" className="btn rel-btn-primary btn-sm" onClick={() => dialogRef.current?.close()}>
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}
