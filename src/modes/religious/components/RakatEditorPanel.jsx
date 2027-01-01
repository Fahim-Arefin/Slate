import { Sparkles, Trash2 } from 'lucide-react';
import NumericStepper from '../NumericStepper';
import {
  getPrayerRakatPresets,
  getTotalRakats,
  hasLoggedRakats,
} from '../prayerTimes';

const WITR_QUICK_COUNTS = [1, 3, 5];

function bumpWitrOdd(cur, dir) {
  if (dir > 0) {
    if (cur <= 0) return 1;
    return cur % 2 === 0 ? cur + 1 : cur + 2;
  }
  if (cur <= 1) return 0;
  return cur % 2 === 0 ? cur - 1 : cur - 2;
}

function matchesPreset(value, preset, showWitr) {
  if (!hasLoggedRakats(value)) return false;
  const f = value.fard ?? 0;
  const s = value.sunnah ?? 0;
  const n = value.nafl ?? 0;
  if (f !== (preset.fard ?? 0) || s !== (preset.sunnah ?? 0) || n !== (preset.nafl ?? 0)) {
    return false;
  }
  if (showWitr) {
    return (value.witr ?? 0) === (preset.witr ?? 0);
  }
  return true;
}

export default function RakatEditorPanel({
  prayerId,
  prayerLabel = '',
  isJumuah = false,
  value,
  onChange,
  idPrefix = 'rakat',
  compact = false,
}) {
  const showWitr = prayerId === 'isha';
  const current = {
    fard: typeof value?.fard === 'number' ? value.fard : null,
    sunnah: typeof value?.sunnah === 'number' ? value.sunnah : null,
    nafl: typeof value?.nafl === 'number' ? value.nafl : null,
    witr: typeof value?.witr === 'number' ? value.witr : null,
  };
  const logged = hasLoggedRakats(current);
  const total = getTotalRakats(current);
  const presets = getPrayerRakatPresets(prayerId, { isJumuah });
  const fardStep = prayerId === 'maghrib' ? 1 : 2;

  const updateField = (field, nextVal) => {
    const base = {
      fard: current.fard ?? 0,
      sunnah: current.sunnah ?? 0,
      nafl: current.nafl ?? 0,
      witr: showWitr ? (current.witr ?? 0) : null,
    };
    onChange?.({ ...base, [field]: nextVal });
  };

  const applyPreset = (preset) => {
    onChange?.({
      fard: preset.fard ?? 0,
      sunnah: preset.sunnah ?? 0,
      nafl: preset.nafl ?? 0,
      witr: showWitr ? (preset.witr ?? 0) : null,
    });
  };

  const handleClear = () => {
    onChange?.({ fard: null, sunnah: null, nafl: null, witr: null });
  };

  return (
    <div className={`rakat-panel${compact ? ' is-compact' : ''}`}>
      <div className="rakat-panel-head">
        <div className="rakat-panel-title-group">
          <span className="rakat-panel-title">Rakats Performed</span>
          <span className="rakat-panel-sub">(Steps by 2 · Witr odd)</span>
        </div>

        <div className="rakat-panel-head-right">
          {logged && (
            <span className="rakat-total-pill" aria-live="polite">
              Total: <strong>{total}</strong>
            </span>
          )}
          {logged && (
            <button
              type="button"
              className="rakat-clear-btn"
              onClick={handleClear}
              title="Clear logged rakats"
            >
              <Trash2 size={11} aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="rakat-presets-row" role="group" aria-label={`${prayerLabel} quick rakat presets`}>
        {presets.map((preset) => {
          const active = matchesPreset(current, preset, showWitr);
          return (
            <button
              key={preset.id}
              type="button"
              className={`rakat-preset-chip${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => applyPreset(preset)}
            >
              {active && <Sparkles size={10} aria-hidden="true" />}
              <span>{preset.label}</span>
            </button>
          );
        })}
      </div>

      <div className={`rakat-cards-grid${showWitr ? ' has-witr' : ''}`}>
        <div className="rakat-counter-card is-fard">
          <label htmlFor={`${idPrefix}-fard`} className="rakat-card-label">
            Fard
          </label>
          <NumericStepper
            id={`${idPrefix}-fard`}
            value={current.fard ?? 0}
            min={0}
            max={20}
            step={fardStep}
            compact
            ariaLabel={`${prayerLabel} Fard rakats`}
            onChange={(val) => updateField('fard', val)}
          />
        </div>

        <div className="rakat-counter-card is-sunnah">
          <label htmlFor={`${idPrefix}-sunnah`} className="rakat-card-label">
            Sunnah
          </label>
          <NumericStepper
            id={`${idPrefix}-sunnah`}
            value={current.sunnah ?? 0}
            min={0}
            max={30}
            step={2}
            compact
            ariaLabel={`${prayerLabel} Sunnah rakats`}
            onChange={(val) => updateField('sunnah', val)}
          />
        </div>

        <div className="rakat-counter-card is-nafl">
          <label htmlFor={`${idPrefix}-nafl`} className="rakat-card-label">
            Nafl
          </label>
          <NumericStepper
            id={`${idPrefix}-nafl`}
            value={current.nafl ?? 0}
            min={0}
            max={50}
            step={2}
            compact
            ariaLabel={`${prayerLabel} Nafl rakats`}
            onChange={(val) => updateField('nafl', val)}
          />
        </div>

        {showWitr && (
          <div className="rakat-counter-card is-witr">
            <label htmlFor={`${idPrefix}-witr`} className="rakat-card-label">
              Witr
            </label>
            <NumericStepper
              id={`${idPrefix}-witr`}
              value={current.witr ?? 0}
              min={0}
              max={11}
              step={1}
              customBump={bumpWitrOdd}
              compact
              ariaLabel={`${prayerLabel} Witr rakats`}
              onChange={(val) => updateField('witr', val)}
            />
            <div className="rakat-witr-quick-row" role="group" aria-label="Quick Witr rakat counts">
              {WITR_QUICK_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`rakat-witr-chip${current.witr === count ? ' is-active' : ''}`}
                  aria-pressed={current.witr === count}
                  onClick={() => updateField('witr', count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
