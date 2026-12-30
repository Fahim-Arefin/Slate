import { ArrowRight, Check, MoonStar } from 'lucide-react';
import { PRAYER_LIST } from './prayerTimes';

export default function MyFocusPrayerStrip({
  schedule,
  todayLogs = {},
  todayISO,
  onSetPrayerStatus,
  onOpenReligiousMode,
}) {
  if (!schedule) return null;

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
          const entry = todayLogs[prayer.id];
          const status = typeof entry === 'string' ? entry : entry?.status || null;
          const isLogged = status === 'on_time' || status === 'qada' || status === 'excused';
          const isCurrent = schedule.currentPrayerId === prayer.id;
          const nextStatus = status ? null : 'on_time';

          return (
            <button
              key={prayer.id}
              type="button"
              className={`focus-prayer-pill${status ? ` is-${status}` : ''}${
                isCurrent && !status ? ' is-current' : ''
              }`}
              aria-pressed={isLogged}
              onClick={() => onSetPrayerStatus?.(todayISO, prayer.id, nextStatus)}
              title={
                status
                  ? `${prayer.label}: ${status.replace('_', ' ')} (click to clear)`
                  : `Mark ${prayer.label} as On Time`
              }
            >
              <span className="focus-prayer-dot" aria-hidden="true">
                {status === 'on_time' ? <Check size={9} strokeWidth={3} /> : null}
              </span>
              <span>{prayer.label}</span>
            </button>
          );
        })}
      </div>

      <div className="focus-prayer-strip-right">
        {schedule.nextPrayer && (
          <span className="focus-prayer-next">
            Next: <strong>{schedule.nextPrayer.label}</strong> in {schedule.countdownText}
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
    </div>
  );
}
