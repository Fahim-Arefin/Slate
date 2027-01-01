import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Clock, Minus, Plus, X } from 'lucide-react';
import { computeDropdownPosition } from '../../../utils/selectUtils';
import { formatHHMM12Hour } from '../prayerTimes';

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTE_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function parseHHMM(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) {
    return null;
  }
  const [hStr, mStr] = String(hhmm).trim().split(':');
  const h24 = Number(hStr);
  const minute = Number(mStr);
  if (Number.isNaN(h24) || Number.isNaN(minute) || h24 < 0 || h24 > 23 || minute < 0 || minute > 59) {
    return null;
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

function toHHMM(hour12, minute, period) {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${String(Math.max(0, Math.min(59, minute))).padStart(2, '0')}`;
}

export default function TimePickerInput({
  id,
  value = '',
  onChange,
  placeholder = 'Select time…',
  ariaLabel,
  presets = [],
  allowClear = false,
  className = '',
  defaultHour12 = 1,
  defaultPeriod = 'PM',
}) {
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);

  const parsed = parseHHMM(value);
  const draftHour12 = parsed ? parsed.hour12 : defaultHour12;
  const draftMinute = parsed ? parsed.minute : 0;
  const draftPeriod = parsed ? parsed.period : defaultPeriod;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const pos = computeDropdownPosition(
      rect,
      { innerWidth: window.innerWidth, innerHeight: window.innerHeight },
      280,
      360,
    );
    setMenuStyle({
      position: 'fixed',
      top: pos.top !== undefined ? `${pos.top}px` : 'auto',
      bottom: pos.bottom !== undefined ? `${pos.bottom}px` : 'auto',
      left: `${pos.left}px`,
      width: '286px',
      maxWidth: `calc(100vw - 16px)`,
    });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handlePointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || popoverRef.current?.contains(e.target)) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const commit = (h12, min, period) => {
    onChange?.(toHHMM(h12, min, period));
  };

  const nudgeMinute = (delta) => {
    let total = ((draftHour12 % 12) + (draftPeriod === 'PM' ? 12 : 0)) * 60 + draftMinute + delta;
    total = ((total % 1440) + 1440) % 1440;
    const h24 = Math.floor(total / 60);
    const min = total % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
    commit(hour12, min, period);
  };

  const displayLabel = parsed ? formatHHMM12Hour(value) : '';

  return (
    <div className={`time-picker-wrap${className ? ` ${className}` : ''}`}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className={`time-picker-trigger${open ? ' is-open' : ''}${parsed ? ' has-value' : ''}`}
        aria-label={ariaLabel || placeholder}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Clock size={13} className="time-picker-icon" aria-hidden="true" />
        <span className={`time-picker-value${parsed ? '' : ' is-placeholder'}`}>
          {displayLabel || placeholder}
        </span>
        <span className="time-picker-right">
          {allowClear && parsed && (
            <span
              role="button"
              tabIndex={-1}
              className="time-picker-inline-clear"
              aria-label="Clear time"
              title="Clear time"
              onClick={(e) => {
                e.stopPropagation();
                onChange?.('');
              }}
            >
              <X size={12} aria-hidden="true" />
            </span>
          )}
          <ChevronDown
            size={14}
            className={`time-picker-chevron${open ? ' is-open' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {open &&
        menuStyle &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            role="dialog"
            aria-label={ariaLabel || 'Choose time'}
            className="time-picker-popover"
            style={menuStyle}
          >
            <div className="time-picker-head">
              <strong className="time-picker-preview">
                {parsed ? formatHHMM12Hour(value) : `${draftHour12}:00 ${draftPeriod}`}
              </strong>
              <div className="time-picker-period-seg" role="group" aria-label="AM or PM">
                {['AM', 'PM'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`time-picker-period-btn${draftPeriod === p ? ' is-active' : ''}`}
                    aria-pressed={draftPeriod === p}
                    onClick={() => commit(draftHour12, draftMinute, p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {presets.length > 0 && (
              <div className="time-picker-presets">
                <span className="time-picker-section-label">Quick Presets</span>
                <div className="time-picker-preset-chips">
                  {presets.map((presetHHMM) => (
                    <button
                      key={presetHHMM}
                      type="button"
                      className={`time-picker-preset-chip${
                        value === presetHHMM ? ' is-active' : ''
                      }`}
                      onClick={() => {
                        onChange?.(presetHHMM);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                    >
                      {formatHHMM12Hour(presetHHMM)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="time-picker-section">
              <span className="time-picker-section-label">Hour</span>
              <div className="time-picker-grid">
                {HOURS_12.map((h) => (
                  <button
                    key={h}
                    type="button"
                    className={`time-picker-cell${
                      parsed && draftHour12 === h ? ' is-selected' : ''
                    }`}
                    onClick={() => commit(h, draftMinute, draftPeriod)}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            <div className="time-picker-section">
              <div className="time-picker-section-head">
                <span className="time-picker-section-label">Minute</span>
                <div className="time-picker-finetune">
                  <button
                    type="button"
                    className="time-picker-nudge-btn"
                    aria-label="Subtract 1 minute"
                    onClick={() => nudgeMinute(-1)}
                  >
                    <Minus size={11} aria-hidden="true" />
                  </button>
                  <span className="time-picker-min-readout">
                    :{String(draftMinute).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    className="time-picker-nudge-btn"
                    aria-label="Add 1 minute"
                    onClick={() => nudgeMinute(1)}
                  >
                    <Plus size={11} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="time-picker-grid">
                {MINUTE_STEPS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`time-picker-cell${
                      parsed && draftMinute === m ? ' is-selected' : ''
                    }`}
                    onClick={() => commit(draftHour12, m, draftPeriod)}
                  >
                    :{String(m).padStart(2, '0')}
                  </button>
                ))}
              </div>
            </div>

            <div className="time-picker-footer">
              {allowClear && parsed ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    onChange?.('');
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  Clear
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                className="btn rel-btn-primary btn-sm"
                onClick={() => {
                  if (!parsed) {
                    commit(draftHour12, draftMinute, draftPeriod);
                  }
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                Done
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
