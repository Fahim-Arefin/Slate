import { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';

function clampInt(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export default function NumericStepper({
  id,
  value = 0,
  min = 0,
  max = 90,
  step = 1,
  bigStep = 0,
  unit = '',
  signed = false,
  ariaLabel,
  compact = false,
  showReset = false,
  resetValue = 0,
  customBump = null,
  onChange,
}) {
  const numericVal = Number.isFinite(Number(value)) ? Number(value) : 0;
  const formatVal = (v) => {
    const n = clampInt(v, min, max);
    if (signed) {
      return n > 0 ? `+${n}` : `${n}`;
    }
    return `${n}`;
  };

  const [text, setText] = useState(() => formatVal(numericVal));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(formatVal(numericVal));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericVal, focused, signed, min, max]);

  const commit = (raw) => {
    const trimmed = String(raw).trim();
    // Strict integer check: reject malformed strings like "1-2" or "5-" instead of clamping to min
    if (!/^-?\d+$/.test(trimmed)) {
      const fallback = clampInt(numericVal, min, max);
      setText(formatVal(fallback));
      return;
    }
    const next = clampInt(trimmed, min, max);
    setText(formatVal(next));
    if (next !== numericVal) {
      onChange?.(next);
    }
  };

  const bump = (delta) => {
    const rawNext =
      typeof customBump === 'function'
        ? customBump(numericVal, delta > 0 ? 1 : -1)
        : numericVal + delta;
    const next = clampInt(rawNext, min, max);
    setText(formatVal(next));
    if (next !== numericVal) {
      onChange?.(next);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      commit(event.currentTarget.value);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      bump(event.shiftKey && bigStep ? bigStep : step);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      bump(-(event.shiftKey && bigStep ? bigStep : step));
    }
  };

  return (
    <div className={`time-stepper${compact ? ' is-compact' : ''}`}>
      {showReset && (
        <span className="time-stepper-reset-slot">
          {numericVal !== resetValue && (
            <button
              type="button"
              className="masjid-reset-btn"
              aria-label={`Reset ${ariaLabel || 'value'} to ${resetValue}`}
              title="Reset to 0"
              onClick={() => {
                setText(formatVal(resetValue));
                onChange?.(resetValue);
              }}
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </span>
      )}

      <div className="time-stepper-control">
        {bigStep > 0 && (
          <button
            type="button"
            className="time-stepper-btn time-stepper-btn--jump"
            aria-label={`${ariaLabel || 'Value'}: subtract ${bigStep}`}
            disabled={numericVal <= min}
            onClick={() => bump(-bigStep)}
          >
            −{bigStep}
          </button>
        )}
        <button
          type="button"
          className="time-stepper-btn"
          aria-label={`${ariaLabel || 'Value'}: decrease`}
          disabled={numericVal <= min}
          onClick={() => bump(-step)}
        >
          <Minus size={compact ? 12 : 13} aria-hidden="true" />
        </button>

        <div className="time-stepper-input-wrap">
          <input
            id={id}
            type="text"
            inputMode={min < 0 ? 'text' : 'numeric'}
            className={`time-stepper-input${signed && numericVal !== 0 ? ' is-signed' : ''}`}
            aria-label={ariaLabel}
            value={text}
            onFocus={() => {
              setFocused(true);
              setText(String(clampInt(numericVal, min, max)));
            }}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
              setFocused(false);
              commit(text);
            }}
            onKeyDown={handleKeyDown}
          />
          {unit && <span className="time-stepper-unit">{unit}</span>}
        </div>

        <button
          type="button"
          className="time-stepper-btn"
          aria-label={`${ariaLabel || 'Value'}: increase`}
          disabled={numericVal >= max}
          onClick={() => bump(step)}
        >
          <Plus size={compact ? 12 : 13} aria-hidden="true" />
        </button>
        {bigStep > 0 && (
          <button
            type="button"
            className="time-stepper-btn time-stepper-btn--jump"
            aria-label={`${ariaLabel || 'Value'}: add ${bigStep}`}
            disabled={numericVal >= max}
            onClick={() => bump(bigStep)}
          >
            +{bigStep}
          </button>
        )}
      </div>
    </div>
  );
}
