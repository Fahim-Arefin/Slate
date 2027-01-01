import { useState } from 'react';
import { ArrowRight, Check, MoonStar } from 'lucide-react';
import PrayerStatusPickerModal from './PrayerStatusPickerModal';
import { PRAYER_LIST, hasLoggedRakats, isPrayerMarkable } from './prayerTimes';

export default function MyFocusPrayerStrip({
  schedule,
  todayLogs = {},
  todayISO,
  onSetPrayerStatus,
  onOpenReligiousMode,
  showToast,
}) {
  const [pickerPrayer, setPickerPrayer] = useState(null);

  if (!schedule) return null;

  const handlePillClick = async (prayer, entry, status) => {
    const hasDetails =
      entry &&
      typeof entry === 'object' &&
      (hasLoggedRakats(entry.rakats) || Boolean(entry.inJamaat) || Boolean(entry.excuseNote));

    // Protect detailed logs & Qada/Excused entries from accidental 1-click deletion
    if (hasDetails || status === 'qada' || status === 'excused') {
      setPickerPrayer({
        id: prayer.id,
        label: prayer.displayLabel || prayer.label,
        arabic: prayer.arabic,
        entry,
      });
      return;
    }

    if (status === 'on_time') {
      const ok = await onSetPrayerStatus?.(todayISO, prayer.id, null);
      if (ok !== false) {
        showToast?.({
          message: `Cleared ${prayer.displayLabel || prayer.label}`,
          onUndo: () => onSetPrayerStatus?.(todayISO, prayer.id, 'on_time'),
        });
      }
      return;
    }

    await onSetPrayerStatus?.(todayISO, prayer.id, 'on_time');
  };

  return (
    <div className="focus-prayer-strip" role="region" aria-label="Today's prayers quick check">
      <div className="focus-prayer-strip-left">
        <span className="focus-prayer-strip-icon" aria-hidden="true">
          <MoonStar size={14} />
        </span>
        <span className="focus-prayer-strip-title">Today&apos;s Prayers</span>
      </div>

      <div className="focus-prayer-strip-pills">
        {PRAYER_LIST.map((prayer) => {
          const schedPrayer = schedule.prayers?.find((p) => p.id === prayer.id);
          const displayLabel = schedPrayer?.displayLabel || prayer.label;
          const entry = todayLogs[prayer.id];
          const status = typeof entry === 'string' ? entry : entry?.status || null;
          const isLogged = status === 'on_time' || status === 'qada' || status === 'excused';
          const isCurrent = !schedule.isPostMidnightBeforeFajr && schedule.currentPrayerId === prayer.id;
          const hasDetails =
            entry &&
            typeof entry === 'object' &&
            (hasLoggedRakats(entry.rakats) || Boolean(entry.inJamaat) || Boolean(entry.excuseNote));

          const isUpcoming = !isPrayerMarkable(todayISO, prayer.id, todayISO, schedule);
          const isLocked = isUpcoming && !status;
          const titleText = isLocked
            ? `${displayLabel} starts at ${schedPrayer?.formattedStart || 'later today'} — available once its waqt begins`
            : !status
              ? `Click to mark ${displayLabel} as On Time`
              : hasDetails || status !== 'on_time'
                ? `${displayLabel}: ${status.replace('_', ' ')} (click to view or edit details)`
                : `${displayLabel}: On Time (click to clear with Undo)`;

          return (
            <button
              key={prayer.id}
              type="button"
              disabled={isLocked}
              className={`focus-prayer-pill${status ? ` is-${status}` : ''}${
                isCurrent && !status ? ' is-current' : ''
              }${isLocked ? ' is-upcoming' : ''}`}
              aria-pressed={isLogged}
              onClick={() => {
                if (isLocked) return;
                handlePillClick(prayer, entry, status);
              }}
              title={titleText}
            >
              <span className="focus-prayer-dot" aria-hidden="true">
                {status === 'on_time' ? <Check size={9} strokeWidth={3} /> : null}
              </span>
              <span>{displayLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="focus-prayer-strip-right">
        {schedule.nextPrayer && (
          <span className="focus-prayer-next">
            Next: <strong>{schedule.nextPrayer.displayLabel || schedule.nextPrayer.label}</strong>{' '}
            in {schedule.countdownText}
          </span>
        )}
        <button
          type="button"
          className="focus-prayer-open-btn"
          onClick={() => onOpenReligiousMode?.('today')}
        >
          <span>Open</span>
          <ArrowRight size={12} aria-hidden="true" />
        </button>
      </div>

      <PrayerStatusPickerModal
        isOpen={Boolean(pickerPrayer)}
        dateISO={todayISO}
        prayerId={pickerPrayer?.id || ''}
        prayerLabel={pickerPrayer?.label || ''}
        prayerArabic={pickerPrayer?.arabic || ''}
        currentStatus={
          typeof pickerPrayer?.entry === 'string'
            ? pickerPrayer.entry
            : pickerPrayer?.entry?.status || null
        }
        currentExcuseNote={pickerPrayer?.entry?.excuseNote || ''}
        currentRakats={pickerPrayer?.entry?.rakats || null}
        currentInJamaat={Boolean(pickerPrayer?.entry?.inJamaat)}
        onSelectStatus={async (nextStatus, excuseNote, rakats, inJamaat) => {
          if (!pickerPrayer) return;
          const ok = await onSetPrayerStatus?.(
            todayISO,
            pickerPrayer.id,
            nextStatus,
            excuseNote,
            rakats,
            inJamaat,
          );
          if (ok !== false) setPickerPrayer(null);
        }}
        onCancel={() => setPickerPrayer(null)}
      />
    </div>
  );
}
