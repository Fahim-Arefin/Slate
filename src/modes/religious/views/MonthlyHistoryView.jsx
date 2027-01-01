import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Flame,
  Info,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import CustomSelect from '../../../components/CustomSelect';
import { useNativeDialog } from '../../../hooks/useNativeDialog';
import { addDaysISO } from '../../../utils/dates';
import PrayerStatusPickerModal from '../PrayerStatusPickerModal';
import {
  PRAYER_LIST,
  formatFriendlyDate,
  formatRakatSummary,
  getTotalRakats,
  hasLoggedRakats,
  isFridayISO,
  isPrayerMarkable,
} from '../prayerTimes';
import {
  MONTH_NAMES,
  STATUS_LABELS,
  downloadTextFile,
  getDaysInMonth,
  getLogEntry,
} from '../utils/formatters';

const BASE_MILESTONES = [3, 7, 14, 30, 60, 90, 100, 180, 365];

function MatrixDot({ tone }) {
  return (
    <svg className={`matrix-dot is-${tone}`} viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="4.8" />
    </svg>
  );
}

function getNextStreakMilestone(streak) {
  const found = BASE_MILESTONES.find((m) => streak < m);
  if (found) return found;
  return (Math.floor(streak / 100) + 1) * 100;
}

function getStreakTier(streak) {
  if (streak >= 365) {
    return { label: 'Year-Round Devotion', Icon: Crown, tone: 'legendary' };
  }
  if (streak >= 100) {
    return { label: 'Century Guardian', Icon: Crown, tone: 'gold' };
  }
  if (streak >= 30) {
    return { label: 'Steadfast Champion', Icon: Trophy, tone: 'emerald' };
  }
  if (streak >= 7) {
    return { label: 'Consistent Flame', Icon: Flame, tone: 'bright' };
  }
  if (streak >= 1) {
    return { label: 'Building Momentum', Icon: Flame, tone: 'warm' };
  }
  return { label: 'Getting Started', Icon: Sparkles, tone: 'idle' };
}

function getMilestoneLadder(bestOrCurrent) {
  const ladder = [...BASE_MILESTONES];
  if (bestOrCurrent >= 365) {
    const top = Math.max(400, (Math.floor(bestOrCurrent / 100) + 1) * 100);
    for (let m = 400; m <= top; m += 100) {
      if (!ladder.includes(m)) ladder.push(m);
    }
  }
  return ladder;
}

function MilestoneInfoDialog({ isOpen, onClose, metrics, badges }) {
  const dialogRef = useNativeDialog({
    isOpen,
    onClose: () => onClose?.(),
    allowLightDismiss: true,
  });
  const tier = getStreakTier(metrics.currentStreak);
  const TierIcon = tier.Icon;
  const daysLeft = Math.max(0, metrics.nextMilestone - metrics.currentStreak);

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="streak-info-title"
      closedby="any"
      onClose={() => onClose?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h2 id="streak-info-title" className="modes-dialog-title rel-modal-title-row">
              <TierIcon size={18} className={`history-streak-tier-glyph is-${tier.tone}`} aria-hidden="true" />
              <span>Streak Details &amp; Milestones</span>
            </h2>
            <p className="modes-dialog-subtitle">{tier.label} · Streaks continue forever with no cap</p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close streak details"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="modes-dialog-body">
          <div className="rel-streak-stats-grid">
            <div className="rel-meta-box">
              <span className="rel-meta-label">Active Streak</span>
              <strong className="rel-meta-val">{metrics.currentStreak}d</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Best Streak</span>
              <strong className="rel-meta-val">{metrics.bestStreak}d</strong>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">5/5 Perfect Streak</span>
              <strong className="rel-meta-val">{metrics.perfectStreak}d</strong>
            </div>
          </div>

          <div className="rel-streak-info-progress">
            <div className="rel-streak-info-progress-head">
              <strong>Next Milestone: {metrics.nextMilestone}-Day</strong>
              <span>
                {metrics.currentStreak} / {metrics.nextMilestone} days ({metrics.milestonePct}%) · {daysLeft}{' '}
                {daysLeft === 1 ? 'day' : 'days'} left
              </span>
            </div>
            <div
              className="prayer-progress-track"
              role="progressbar"
              aria-valuenow={metrics.milestonePct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Progress toward ${metrics.nextMilestone}-day milestone`}
            >
              <div className="prayer-progress-fill" style={{ width: `${metrics.milestonePct}%` }} />
            </div>
          </div>

          <p className="rel-streak-howto">
            Active Streak counts consecutive days with at least 1 prayed Salah (On Time or Qada). 5/5 Perfect Streak counts consecutive days with all 5 prayed.
          </p>

          <p className="rel-info-motivation">{metrics.streakMotivation}</p>

          <div className="rel-milestone-grid" aria-label="Unlimited streak milestones">
            {badges.map((badge) => {
              const remaining = Math.max(0, badge.target - metrics.currentStreak);
              return (
                <div
                  key={badge.target}
                  className={`rel-milestone-item${badge.earned ? ' is-earned' : ''}${
                    badge.isNext ? ' is-next-target' : ''
                  }`}
                >
                  <Award size={14} aria-hidden="true" />
                  <div>
                    <strong>{badge.target}-Day Milestone</strong>
                    <small>
                      {badge.earned
                        ? 'Achieved ✓'
                        : badge.isNext
                          ? `${metrics.currentStreak}/${badge.target}d · ${remaining}d left`
                          : `${remaining}d away`}
                    </small>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <footer className="modes-dialog-footer">
          <span className="modes-footer-note">After 365 days, milestones keep climbing every 100 days.</span>
          <button type="button" className="btn rel-btn-primary btn-sm" onClick={() => dialogRef.current?.close()}>
            Done
          </button>
        </footer>
      </div>
    </dialog>
  );
}

function MatrixGuideDialog({ isOpen, onClose }) {
  const dialogRef = useNativeDialog({
    isOpen,
    onClose: () => onClose?.(),
    allowLightDismiss: true,
  });

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="matrix-guide-title"
      closedby="any"
      onClose={() => onClose?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h2 id="matrix-guide-title" className="modes-dialog-title rel-modal-title-row">
              <Info size={18} className="religious-accent-icon" aria-hidden="true" />
              <span>Prayer Matrix Color &amp; Dot Guide</span>
            </h2>
            <p className="modes-dialog-subtitle">Quick reference for statuses, micro-dots, and Friday Jumu&apos;ah</p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close matrix guide"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="modes-dialog-body rel-guide-body">
          <div>
            <h3 className="rel-guide-subheading">Prayer Status Colors</h3>
            <ul className="rel-info-list">
              <li className="rel-info-row">
                <i className="matrix-status-swatch is-on_time" />
                <div><strong>On Time (✓)</strong> — Offered within its waqt. Counts toward streaks and on-time rate.</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-status-swatch is-qada" />
                <div><strong>Qada (Q)</strong> — Missed its waqt, and already made up later. Clears from the Qada Queue.</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-status-swatch is-excused" />
                <div><strong>Excused (E)</strong> — Valid Shar&apos;i exemption (e.g. Hayd, Nifas). No Qada owed; excluded from rate penalty.</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-status-swatch is-missed" />
                <div><strong>Missed (M)</strong> — Not prayed yet and still owed. Added to your Qada Queue until made up.</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-status-swatch is-none" />
                <div><strong>Unlogged</strong> — Not yet recorded (upcoming prayers remain locked until their waqt starts).</div>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="rel-guide-subheading">Cell Micro-Dots</h3>
            <ul className="rel-info-list">
              <li className="rel-info-row">
                <i className="matrix-legend-dot is-jamaat" />
                <div><strong>Jama&apos;at (Coral Orange)</strong> — Offered in congregation (mosque or group).</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-legend-dot is-sunnah" />
                <div><strong>Sunnah (Royal Blue)</strong> — Optional Sunnah rakats recorded.</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-legend-dot is-nafl" />
                <div><strong>Nafl (Bright Gold)</strong> — Voluntary Nafl rakats recorded.</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-legend-dot is-witr" />
                <div><strong>Witr (Vivid Magenta)</strong> — Night Witr rakats recorded on Isha (1, 3, 5…).</div>
              </li>
              <li className="rel-info-row">
                <i className="matrix-legend-dot is-note" />
                <div><strong>Has Exemption Note (Rose)</strong> — Saved Shar&apos;i exemption reason on this cell.</div>
              </li>
            </ul>
          </div>

          <div className="rel-guide-fri-box">
            <strong>Today &amp; Friday (Jumu&apos;ah):</strong> <strong>Today</strong> is marked with a solid Teal date badge in the column header. Every <strong>Friday</strong> column uses a distinct <strong>Indigo Fri</strong> date pill. Clicking the <strong>Dhuhr</strong> row on a Friday opens it as <strong>Jumu&apos;ah (الجمعة)</strong> with authentic 2-Fard Jumu&apos;ah rakat presets.
          </div>
        </div>
        <footer className="modes-dialog-footer">
          <span className="modes-footer-note">Click any unlocked cell to view or edit</span>
          <button type="button" className="btn rel-btn-primary btn-sm" onClick={() => dialogRef.current?.close()}>
            Got it
          </button>
        </footer>
      </div>
    </dialog>
  );
}

export default function MonthlyHistoryView({
  prayerLogsByDate,
  schedule = null,
  todayISO,
  monthLoading,
  onLoadMonthLogs,
  onSetPrayerStatus,
  showToast,
}) {
  const todayParts = todayISO.split('-').map(Number);
  const todayYear = todayParts[0] || new Date().getFullYear();
  const todayMonth = (todayParts[1] || 1) - 1;

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth);
  const [pickerTarget, setPickerTarget] = useState(null);
  const [streakInfoOpen, setStreakInfoOpen] = useState(false);
  const [matrixGuideOpen, setMatrixGuideOpen] = useState(false);

  useEffect(() => {
    onLoadMonthLogs?.(viewYear, viewMonth);
  }, [viewYear, viewMonth, onLoadMonthLogs]);

  const monthDays = useMemo(() => getDaysInMonth(viewYear, viewMonth), [viewYear, viewMonth]);

  const isCurrentMonth = viewYear === todayYear && viewMonth === todayMonth;
  const isFutureMonth =
    viewYear > todayYear || (viewYear === todayYear && viewMonth > todayMonth);

  const metrics = useMemo(() => {
    let onTime = 0;
    let qada = 0;
    let excused = 0;
    let missed = 0;
    let jamaatCount = 0;
    let monthTotalRakats = 0;
    let monthFardRakats = 0;
    let monthSunnahRakats = 0;
    let monthNaflRakats = 0;
    let monthWitrRakats = 0;
    let perfectDays = 0;
    let loggedAllDays = 0;
    let elapsedDaysCount = 0;

    const byPrayer = Object.fromEntries(
      PRAYER_LIST.map((p) => [
        p.id,
        {
          id: p.id,
          label: p.label,
          onTime: 0,
          qada: 0,
          excused: 0,
          missed: 0,
          logged: 0,
          nonExcusedElapsed: 0,
        },
      ]),
    );

    for (const dateISO of monthDays) {
      const isElapsed = !isFutureMonth && (!isCurrentMonth || dateISO <= todayISO);
      if (isElapsed) elapsedDaysCount += 1;

      let dayOnTime = 0;
      let dayAccounted = 0;

      for (const p of PRAYER_LIST) {
        const entry = getLogEntry(prayerLogsByDate, dateISO, p.id);
        const s = entry.status;
        if (s === 'on_time') {
          onTime += 1;
          dayOnTime += 1;
          dayAccounted += 1;
          byPrayer[p.id].onTime += 1;
          byPrayer[p.id].logged += 1;
          if (entry.inJamaat) jamaatCount += 1;
          if (hasLoggedRakats(entry.rakats)) {
            monthTotalRakats += getTotalRakats(entry.rakats);
            monthFardRakats += entry.rakats.fard ?? 0;
            monthSunnahRakats += entry.rakats.sunnah ?? 0;
            monthNaflRakats += entry.rakats.nafl ?? 0;
            monthWitrRakats += entry.rakats.witr ?? 0;
          }
        } else if (s === 'qada') {
          qada += 1;
          dayAccounted += 1;
          byPrayer[p.id].qada += 1;
          byPrayer[p.id].logged += 1;
          if (hasLoggedRakats(entry.rakats)) {
            monthTotalRakats += getTotalRakats(entry.rakats);
            monthFardRakats += entry.rakats.fard ?? 0;
            monthSunnahRakats += entry.rakats.sunnah ?? 0;
            monthNaflRakats += entry.rakats.nafl ?? 0;
            monthWitrRakats += entry.rakats.witr ?? 0;
          }
        } else if (s === 'excused') {
          excused += 1;
          dayAccounted += 1;
          byPrayer[p.id].excused += 1;
          byPrayer[p.id].logged += 1;
        } else if (s === 'missed') {
          missed += 1;
          byPrayer[p.id].missed += 1;
        }

        if (isElapsed && s !== 'excused') {
          byPrayer[p.id].nonExcusedElapsed += 1;
        }
      }

      if (dayOnTime === 5) perfectDays += 1;
      if (dayAccounted === 5) loggedAllDays += 1;
    }

    const logged = onTime + qada + excused;
    // Honest elapsed-days denominators (never penalizing future days or excused prayers)
    const elapsedTotalSlots = elapsedDaysCount * 5;
    const elapsedPossible = Math.max(0, elapsedTotalSlots - excused);
    const loggedPct =
      elapsedTotalSlots > 0 ? Math.min(100, Math.round((logged / elapsedTotalSlots) * 100)) : 0;
    const onTimeRate =
      elapsedPossible > 0 ? Math.min(100, Math.round((onTime / elapsedPossible) * 100)) : 0;
    const jamaatRate = onTime > 0 ? Math.round((jamaatCount / onTime) * 100) : 0;

    // Strongest & Weakest waqt exclude purely excused prayers
    const ranked = Object.values(byPrayer).map((item) => {
      const denom = item.nonExcusedElapsed || 0;
      const rate = denom > 0 ? item.onTime / denom : 0;
      return { ...item, rate, denom };
    });
    const strongestPrayer =
      [...ranked]
        .filter((x) => x.onTime > 0)
        .sort((a, b) => b.onTime - a.onTime || b.rate - a.rate)[0] || null;
    const weakestPrayer =
      [...ranked]
        .filter((x) => x.denom > 0 && x.onTime < x.denom && x.id !== strongestPrayer?.id)
        .sort((a, b) => a.rate - b.rate || a.onTime - b.onTime)[0] || null;
    const allPrayersTied = logged > 0 && !weakestPrayer;

    // Unlimited streak calculation across ALL loaded dates (up to 730 days span)
    const loadedDates = Object.keys(prayerLogsByDate || {})
      .filter((d) => d <= todayISO)
      .sort();
    const earliestDate = loadedDates.length > 0 ? loadedDates[0] : todayISO;
    const totalSpanDays = Math.max(
      1,
      Math.min(
        730,
        Math.round(
          (new Date(`${todayISO}T12:00:00`).getTime() -
            new Date(`${earliestDate}T12:00:00`).getTime()) /
            86400000,
        ) + 1,
      ),
    );

    const dayHasStreak = (dateISO) => {
      let accounted = 0;
      let prayed = 0;
      for (const p of PRAYER_LIST) {
        const s = getLogEntry(prayerLogsByDate, dateISO, p.id).status;
        if (s === 'on_time' || s === 'qada' || s === 'excused') accounted += 1;
        if (s === 'on_time' || s === 'qada') prayed += 1;
      }
      return {
        isActiveDay: accounted > 0 && prayed > 0,
        isPerfect: accounted === 5 && prayed === 5,
      };
    };

    let currentStreak = 0;
    for (let i = 0; i < totalSpanDays; i += 1) {
      const d = addDaysISO(todayISO, -i);
      const { isActiveDay } = dayHasStreak(d);
      if (isActiveDay) currentStreak += 1;
      else if (i === 0) continue;
      else break;
    }

    let perfectStreak = 0;
    for (let i = 0; i < totalSpanDays; i += 1) {
      const d = addDaysISO(todayISO, -i);
      const { isPerfect } = dayHasStreak(d);
      if (isPerfect) perfectStreak += 1;
      else if (i === 0) continue;
      else break;
    }

    let bestStreak = 0;
    let running = 0;
    for (let i = totalSpanDays - 1; i >= 0; i -= 1) {
      const d = addDaysISO(todayISO, -i);
      const { isActiveDay } = dayHasStreak(d);
      if (isActiveDay) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }

    // Cumulative milestone progression toward the next target (3, 7, 14, 30, 60, 90, 100, 180, 365, 400...)
    const nextMilestone = getNextStreakMilestone(currentStreak);
    const milestonePct = Math.min(100, Math.round((currentStreak / nextMilestone) * 100));

    const streakMotivation =
      currentStreak >= 365
        ? 'SubhanAllah — a full year of steadfast prayer!'
        : currentStreak >= 100
          ? 'MashAllah — over 100 days guarded! Keep climbing.'
          : currentStreak >= 60
            ? 'Two full months strong — this habit is part of you.'
            : currentStreak >= 30
              ? 'MashAllah — steadfast month of remembrance.'
              : currentStreak >= 14
                ? 'Two weeks strong — this habit is taking root.'
                : currentStreak >= 7
                  ? 'One full week guarded — keep protecting every waqt!'
                  : currentStreak >= 3
                    ? 'Strong start! Guard today to build toward 7 days.'
                    : 'Every prayer logged builds your momentum — begin gently today.';

    return {
      onTime,
      qada,
      excused,
      missed,
      logged,
      elapsedDaysCount,
      elapsedTotalSlots,
      elapsedPossible,
      loggedPct,
      onTimeRate,
      jamaatCount,
      jamaatRate,
      monthTotalRakats,
      monthFardRakats,
      monthSunnahRakats,
      monthNaflRakats,
      monthWitrRakats,
      perfectDays,
      loggedAllDays,
      strongestPrayer,
      weakestPrayer,
      allPrayersTied,
      currentStreak,
      perfectStreak,
      bestStreak,
      nextMilestone,
      milestonePct,
      streakMotivation,
    };
  }, [monthDays, prayerLogsByDate, todayISO, isCurrentMonth, isFutureMonth]);

  const maxStreakSeen = Math.max(metrics.bestStreak, metrics.currentStreak);
  const badges = getMilestoneLadder(maxStreakSeen).map((target) => ({
    target,
    earned: maxStreakSeen >= target,
    isNext: target === metrics.nextMilestone && maxStreakSeen < target,
  }));
  const streakTier = getStreakTier(metrics.currentStreak);
  const StreakTierIcon = streakTier.Icon;

  const monthOptions = MONTH_NAMES.map((name, idx) => ({
    value: idx,
    label: name,
  }));
  const yearOptions = useMemo(() => {
    const set = new Set([todayYear - 2, todayYear - 1, todayYear, todayYear + 1, viewYear]);
    return Array.from(set)
      .sort((a, b) => b - a)
      .map((y) => ({ value: y, label: String(y) }));
  }, [todayYear, viewYear]);

  const shiftMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Prayer', 'Status', 'In Jamaat', 'Fard', 'Sunnah', 'Nafl', 'Witr', 'Excuse Note'];
    const rows = [headers.join(',')];
    for (const dateISO of monthDays) {
      for (const p of PRAYER_LIST) {
        const e = getLogEntry(prayerLogsByDate, dateISO, p.id);
        if (!e.status) continue;
        rows.push(
          [
            dateISO,
            p.id === 'dhuhr' && isFridayISO(dateISO) ? "Jumu'ah" : p.label,
            e.status,
            e.inJamaat ? 'Yes' : 'No',
            e.rakats?.fard ?? '',
            e.rakats?.sunnah ?? '',
            e.rakats?.nafl ?? '',
            e.rakats?.witr ?? '',
            `"${String(e.excuseNote || '').replace(/"/g, '""')}"`,
          ].join(','),
        );
      }
    }
    if (rows.length === 1) {
      showToast?.({ message: `No prayer logs recorded in ${MONTH_NAMES[viewMonth]} ${viewYear} yet.` });
      return;
    }
    downloadTextFile(
      `slate-prayers-${viewYear}-${String(viewMonth + 1).padStart(2, '0')}.csv`,
      rows.join('\n'),
      'text/csv;charset=utf-8',
    );
    showToast?.({ message: `Exported ${MONTH_NAMES[viewMonth]} ${viewYear} prayer log (CSV)` });
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Calendar size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Monthly History</h1>
          <span className="religious-hijri-pill">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
        </div>

        <div className="history-month-nav">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleExportCSV}
            title="Download this month's prayer logs as CSV"
          >
            <Download size={13} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <div className="history-month-selects">
            <CustomSelect
              value={viewMonth}
              options={monthOptions}
              onChange={setViewMonth}
              ariaLabel="Select history month"
            />
            <CustomSelect
              value={viewYear}
              options={yearOptions}
              onChange={setViewYear}
              ariaLabel="Select history year"
            />
          </div>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {!isCurrentMonth && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setViewYear(todayYear);
                setViewMonth(todayMonth);
              }}
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Clean Unlimited Streak Banner */}
      <div className="history-streak-banner history-streak-banner--clean">
        <div className="history-streak-main">
          <span
            className={`history-streak-tier-icon is-${streakTier.tone}`}
            aria-hidden="true"
            title={streakTier.label}
          >
            <StreakTierIcon size={24} />
          </span>
          <div className="history-streak-copy">
            <div className="history-streak-headline-row">
              <div className="history-streak-value">
                {metrics.currentStreak} {metrics.currentStreak === 1 ? 'Day' : 'Days'} Active Streak
              </div>
              <span className={`history-tier-pill is-${streakTier.tone}`}>
                {streakTier.label}
              </span>
            </div>
            <div className="history-milestone-wrap">
              <div
                className="prayer-progress-track history-milestone-track"
                role="progressbar"
                aria-valuenow={metrics.milestonePct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progress toward next streak milestone"
              >
                <div className="prayer-progress-fill" style={{ width: `${metrics.milestonePct}%` }} />
              </div>
              <span className="history-milestone-caption">
                {metrics.currentStreak} / {metrics.nextMilestone} days ({metrics.milestonePct}%) ·{' '}
                {Math.max(0, metrics.nextMilestone - metrics.currentStreak)}{' '}
                {Math.max(0, metrics.nextMilestone - metrics.currentStreak) === 1 ? 'day' : 'days'} to{' '}
                <strong>{metrics.nextMilestone}-day</strong> milestone
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm streak-info-btn"
          onClick={() => setStreakInfoOpen(true)}
          aria-label="Streak details & milestones"
          title="View best streak, 5/5 streak & milestones"
        >
          <Info size={14} aria-hidden="true" />
          <span>Info</span>
        </button>
      </div>

      {/* Original Colored Top-Border KPI Cards — Row 1 (Honest Math!) */}
      <div className="religious-kpi-grid">
        <div className="religious-kpi-card is-accent-emerald">
          <span className="religious-kpi-label">
            <CheckCircle2 size={13} aria-hidden="true" />
            <span>Logged in {MONTH_NAMES[viewMonth]}</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.logged}
            <small>/{metrics.elapsedTotalSlots}</small>
          </span>
          <div className="kpi-progress-track" aria-hidden="true">
            <div className="kpi-progress-fill is-emerald" style={{ width: `${metrics.loggedPct}%` }} />
          </div>
          <span className="religious-kpi-sub">
            {isCurrentMonth
              ? `${metrics.loggedPct}% across ${metrics.elapsedDaysCount} day${metrics.elapsedDaysCount === 1 ? '' : 's'} so far`
              : `${metrics.loggedPct}% of monthly prayers recorded`}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-blue">
          <span className="religious-kpi-label">
            <Clock size={13} aria-hidden="true" />
            <span>On-Time Rate</span>
          </span>
          <span className="religious-kpi-value">{metrics.onTimeRate}%</span>
          <div className="kpi-progress-track" aria-hidden="true">
            <div className="kpi-progress-fill is-blue" style={{ width: `${metrics.onTimeRate}%` }} />
          </div>
          <span className="religious-kpi-sub">
            {metrics.onTime} of {metrics.elapsedPossible} due (excused excluded)
          </span>
        </div>

        <div className="religious-kpi-card is-accent-amber">
          <span className="religious-kpi-label">
            <Award size={13} aria-hidden="true" />
            <span>Perfect 5/5 Days</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.perfectDays}
            <small>/{metrics.elapsedDaysCount}</small>
          </span>
          <span className="religious-kpi-sub">
            {metrics.perfectDays > 0
              ? `${metrics.loggedAllDays} total days fully logged — keep stacking!`
              : `${metrics.loggedAllDays} fully logged · aim for 5/5 on time`}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-neutral">
          <span className="religious-kpi-label">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Qada / Excused / Owed</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.qada} <small>/ {metrics.excused} / {metrics.missed}</small>
          </span>
          <span className="religious-kpi-sub">
            {metrics.qada === 0 && metrics.missed === 0
              ? 'Zero Qada or owed so far — MashAllah!'
              : 'Tracked honestly for accountability'}
          </span>
        </div>
      </div>

      {/* Original Colored Top-Border KPI Cards — Row 2 */}
      <div className="religious-kpi-grid religious-kpi-grid--secondary">
        <div className="religious-kpi-card is-accent-jamaat">
          <span className="religious-kpi-label">
            <Users size={13} aria-hidden="true" />
            <span>Jama&apos;at Prayers</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.jamaatCount}
            <small> ({metrics.jamaatRate}%)</small>
          </span>
          <div className="kpi-progress-track" aria-hidden="true">
            <div className="kpi-progress-fill is-jamaat" style={{ width: `${metrics.jamaatRate}%` }} />
          </div>
          <span className="religious-kpi-sub">
            {metrics.jamaatCount > 0
              ? '27× reward in congregation (Sahih Bukhari 645)'
              : 'Toggle Jama’at on any On-Time prayer'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-sky">
          <span className="religious-kpi-label">
            <Sparkles size={13} aria-hidden="true" />
            <span>Total Rakats Logged</span>
          </span>
          <span className="religious-kpi-value">{metrics.monthTotalRakats}</span>
          <span className="religious-kpi-sub">
            {metrics.monthTotalRakats > 0
              ? `${metrics.monthFardRakats} Fard · ${metrics.monthSunnahRakats} Sunnah · ${metrics.monthNaflRakats} Nafl${metrics.monthWitrRakats > 0 ? ` · ${metrics.monthWitrRakats} Witr` : ''}`
              : 'Optional breakdown from logged prayers'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-emerald">
          <span className="religious-kpi-label">
            <Flame size={13} aria-hidden="true" />
            <span>Strongest Waqt</span>
          </span>
          <span className="religious-kpi-value religious-kpi-value--text">
            {metrics.strongestPrayer ? metrics.strongestPrayer.label : '—'}
          </span>
          <span className="religious-kpi-sub">
            {metrics.strongestPrayer
              ? `${metrics.strongestPrayer.onTime} on-time · ${metrics.strongestPrayer.logged}/${metrics.elapsedDaysCount} logged`
              : 'Log prayers to reveal your strongest waqt'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-amber">
          <span className="religious-kpi-label">
            <Target size={13} aria-hidden="true" />
            <span>Gentle Focus</span>
          </span>
          <span className="religious-kpi-value religious-kpi-value--text">
            {!metrics.logged
              ? '—'
              : metrics.allPrayersTied
                ? 'Balanced'
                : metrics.weakestPrayer?.label}
          </span>
          <span className="religious-kpi-sub">
            {!metrics.logged
              ? 'Log prayers to spot where to focus'
              : metrics.allPrayersTied
                ? 'All non-excused waqts are on track!'
                : `${metrics.weakestPrayer.onTime}/${metrics.weakestPrayer.denom} non-excused on time`}
          </span>
        </div>
      </div>

      {/* Restored Original Roomy Prayer Matrix with New Status Fill Colors + Micro-Dots */}
      <section className="religious-panel" aria-labelledby="prayer-matrix-heading">
        <div className="religious-panel-header">
          <div>
            <h2 id="prayer-matrix-heading" className="religious-card-title">
              <span>{MONTH_NAMES[viewMonth]} {viewYear} Prayer Matrix</span>
              {monthLoading && <span className="rel-loading-pill">Loading…</span>}
            </h2>
            <p className="religious-card-hint">
              Click any cell to open the direct status picker:{' '}
              <span className="cycle-emerald">On Time (✓)</span>,{' '}
              <span className="cycle-blue">Qada (Q)</span>,{' '}
              <span className="cycle-violet">Excused (E, Shar&apos;i exemption)</span>,{' '}
              <span className="cycle-amber">Missed (M)</span>, or Clear
            </p>
          </div>
          <div className="history-matrix-head-right">
            <div className="matrix-legend history-matrix-legend" aria-label="Matrix legend">
              <span><i className="matrix-status-swatch is-on_time" /> On Time (✓)</span>
              <span><i className="matrix-status-swatch is-qada" /> Qada (Q)</span>
              <span><i className="matrix-status-swatch is-excused" /> Excused (E)</span>
              <span><i className="matrix-status-swatch is-missed" /> Missed (M)</span>
              <span><i className="matrix-status-swatch is-none" /> Unlogged</span>
              <span className="matrix-legend-sep" aria-hidden="true">|</span>
              <span><i className="matrix-legend-dot is-jamaat" /> Jama&apos;at</span>
              <span><i className="matrix-legend-dot is-sunnah" /> Sunnah</span>
              <span><i className="matrix-legend-dot is-nafl" /> Nafl</span>
              <span><i className="matrix-legend-dot is-witr" /> Witr</span>
              <span><i className="matrix-legend-dot is-note" /> Has Note</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm matrix-guide-btn"
              onClick={() => setMatrixGuideOpen(true)}
              aria-label="Open Prayer Matrix color and dot guide"
              title="What colors, statuses & dots mean"
            >
              <Info size={14} aria-hidden="true" />
              <span>Info</span>
            </button>
          </div>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-labelledby="prayer-matrix-heading"
          className="history-matrix-scroll"
        >
          <table className="history-matrix-table history-matrix-table--large">
            <thead>
              <tr>
                <th scope="col" className="history-matrix-prayer-col">Prayer</th>
                {monthDays.map((dateISO) => {
                  const isFri = isFridayISO(dateISO);
                  const isToday = dateISO === todayISO;
                  const title = isToday
                    ? isFri
                      ? `Today · Friday (Jumu'ah) · ${formatFriendlyDate(dateISO)}`
                      : `Today · ${formatFriendlyDate(dateISO)}`
                    : isFri
                      ? `Friday (Jumu'ah) · ${formatFriendlyDate(dateISO)}`
                      : formatFriendlyDate(dateISO);
                  return (
                    <th
                      key={dateISO}
                      scope="col"
                      className={`history-matrix-day-col${isToday ? ' is-today' : ''}`}
                      title={title}
                    >
                      <span
                        className={`matrix-day-pill${isFri ? ' is-friday' : ''}${isToday ? ' is-today' : ''}`}
                      >
                        <span className="matrix-day-num">{Number(dateISO.slice(8))}</span>
                        {isFri ? (
                          <span className="matrix-fri-tag">Fri</span>
                        ) : isToday ? (
                          <span className="matrix-today-dot" aria-hidden="true" />
                        ) : null}
                      </span>
                    </th>
                  );
                })}
                <th scope="col" className="history-matrix-total-col">Total</th>
              </tr>
            </thead>
            <tbody>
              {PRAYER_LIST.map((prayer) => {
                let rowTotal = 0;
                for (const d of monthDays) {
                  const s = getLogEntry(prayerLogsByDate, d, prayer.id).status;
                  if (s === 'on_time' || s === 'qada' || s === 'excused') rowTotal += 1;
                }
                return (
                  <tr key={prayer.id}>
                    <th scope="row" className="history-matrix-prayer-col">
                      <span>{prayer.id === 'dhuhr' ? "Dhuhr / Jumu'ah" : prayer.label}</span>
                    </th>
                    {monthDays.map((dateISO) => {
                      const entry = getLogEntry(prayerLogsByDate, dateISO, prayer.id);
                      const status = entry.status || 'none';
                      const isFri = isFridayISO(dateISO);
                      const isJumuahCell = isFri && prayer.id === 'dhuhr';
                      const cellLabel = isJumuahCell ? "Jumu'ah" : prayer.label;
                      const cellArabic = isJumuahCell ? 'الجمعة' : prayer.arabic;
                      const isMarkable = isPrayerMarkable(dateISO, prayer.id, todayISO, schedule);
                      const isFutureDay = dateISO > todayISO;
                      const isUpcomingToday = dateISO === todayISO && !isMarkable;
                      const isLocked = !isMarkable;
                      const schedPrayer =
                        dateISO === todayISO
                          ? schedule?.prayers?.find((p) => p.id === prayer.id)
                          : null;
                      const isJamaat = status === 'on_time' && Boolean(entry.inJamaat);
                      const hasSunnah =
                        (status === 'on_time' || status === 'qada') &&
                        typeof entry.rakats?.sunnah === 'number' &&
                        entry.rakats.sunnah > 0;
                      const hasNafl =
                        (status === 'on_time' || status === 'qada') &&
                        typeof entry.rakats?.nafl === 'number' &&
                        entry.rakats.nafl > 0;
                      const hasWitr =
                        prayer.id === 'isha' &&
                        (status === 'on_time' || status === 'qada') &&
                        typeof entry.rakats?.witr === 'number' &&
                        entry.rakats.witr > 0;
                      const hasNote = Boolean(entry.excuseNote?.trim());
                      const rakatLogged =
                        (status === 'on_time' || status === 'qada') && hasLoggedRakats(entry.rakats);
                      const rakatText = rakatLogged ? ` · ${formatRakatSummary(entry.rakats)}` : '';
                      const jamaatText = isJamaat ? " · Jama'at" : '';
                      const label =
                        status === 'on_time'
                          ? '✓'
                          : status === 'qada'
                            ? 'Q'
                            : status === 'excused'
                              ? 'E'
                              : status === 'missed'
                                ? 'M'
                                : '';
                      const title = isUpcomingToday
                        ? `Today · ${cellLabel}: Upcoming${
                            schedPrayer?.formattedStart ? ` (${schedPrayer.formattedStart})` : ''
                          } — available once its waqt begins`
                        : `${isJumuahCell ? 'Friday · Jumu’ah (Dhuhr) · ' : ''}${formatFriendlyDate(dateISO)} · ${cellLabel}: ${
                            STATUS_LABELS[status] || 'Unlogged'
                          }${jamaatText}${rakatText}${
                            hasNote ? ` — Note: ${entry.excuseNote.trim()}` : ''
                          }${isFutureDay ? '' : ' (Click to view/edit)'}`;

                      return (
                        <td key={dateISO}>
                          <button
                            type="button"
                            className={`matrix-cell-btn matrix-cell-btn--large is-${status}${
                              isUpcomingToday ? ' is-upcoming-today' : ''
                            }`}
                            disabled={isLocked}
                            aria-label={title}
                            title={title}
                            onClick={() => {
                              if (isLocked) return;
                              setPickerTarget({
                                dateISO,
                                prayerId: prayer.id,
                                prayerLabel: cellLabel,
                                prayerArabic: cellArabic,
                                isJumuah: isJumuahCell,
                                entry,
                              });
                            }}
                          >
                            <span className="matrix-cell-symbol">{label}</span>
                            <span className="matrix-cell-dots" aria-hidden="true">
                              {isJamaat && <MatrixDot tone="jamaat" />}
                              {hasSunnah && <MatrixDot tone="sunnah" />}
                              {hasNafl && <MatrixDot tone="nafl" />}
                              {hasWitr && <MatrixDot tone="witr" />}
                              {hasNote && <MatrixDot tone="note" />}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                    <td className="history-matrix-total-col">
                      {rowTotal}/{monthDays.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="history-matrix-prayer-col history-day-sum-label">
                  Day
                </th>
                {monthDays.map((dateISO) => {
                  const dayCount = PRAYER_LIST.filter((p) => {
                    const s = getLogEntry(prayerLogsByDate, dateISO, p.id).status;
                    return s === 'on_time' || s === 'qada' || s === 'excused';
                  }).length;
                  return (
                    <td
                      key={dateISO}
                      className={`history-day-sum-cell${dayCount === 5 ? ' is-perfect' : ''}`}
                    >
                      {dayCount || ''}
                    </td>
                  );
                })}
                <td className="history-matrix-total-col">
                  {metrics.logged}/{metrics.elapsedTotalSlots}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <PrayerStatusPickerModal
        isOpen={Boolean(pickerTarget)}
        dateISO={pickerTarget?.dateISO || ''}
        prayerId={pickerTarget?.prayerId || ''}
        prayerLabel={pickerTarget?.prayerLabel || ''}
        prayerArabic={pickerTarget?.prayerArabic || ''}
        isJumuah={Boolean(pickerTarget?.isJumuah)}
        currentStatus={pickerTarget?.entry?.status || null}
        currentExcuseNote={pickerTarget?.entry?.excuseNote || ''}
        currentRakats={pickerTarget?.entry?.rakats || null}
        currentInJamaat={Boolean(pickerTarget?.entry?.inJamaat)}
        onSelectStatus={async (nextStatus, excuseNote, rakats, inJamaat) => {
          if (!pickerTarget) return;
          const ok = await onSetPrayerStatus?.(
            pickerTarget.dateISO,
            pickerTarget.prayerId,
            nextStatus,
            excuseNote,
            rakats,
            inJamaat,
          );
          if (ok !== false) setPickerTarget(null);
        }}
        onCancel={() => setPickerTarget(null)}
        onClose={() => setPickerTarget(null)}
      />

      <MilestoneInfoDialog
        isOpen={streakInfoOpen}
        onClose={() => setStreakInfoOpen(false)}
        metrics={metrics}
        badges={badges}
      />

      <MatrixGuideDialog
        isOpen={matrixGuideOpen}
        onClose={() => setMatrixGuideOpen(false)}
      />
    </div>
  );
}
