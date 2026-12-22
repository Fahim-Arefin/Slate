import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toISO(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseISO(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
  return { year, month, day };
}

function formatDisplayDate(iso) {
  const parsed = parseISO(iso);
  if (!parsed) return '';
  const d = new Date(parsed.year, parsed.month, parsed.day);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getTodayISO() {
  const now = new Date();
  return toISO(now.getFullYear(), now.getMonth(), now.getDate());
}

export default function DatePicker({
  id,
  value = '',
  min = '',
  onChange,
  disabled = false,
  placeholder = 'Select date…',
  ariaLabel,
}) {
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState(null);

  const todayISO = useMemo(() => getTodayISO(), []);
  const initialDate = useMemo(() => {
    const parsed = parseISO(value) || parseISO(min) || parseISO(todayISO);
    return parsed || { year: new Date().getFullYear(), month: new Date().getMonth(), day: 1 };
  }, [value, min, todayISO]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (open) {
      const target = parseISO(value) || parseISO(min) || parseISO(todayISO);
      if (target) {
        setViewYear(target.year);
        setViewMonth(target.month);
      }
    }
  }, [open, value, min, todayISO]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popWidth = 286;
    const popHeight = 318;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const left = Math.max(8, Math.min(rect.left, vw - popWidth - 8));
    const spaceBelow = vh - rect.bottom;
    const placeAbove = spaceBelow < popHeight + 12 && rect.top > spaceBelow;

    if (placeAbove) {
      setPopoverStyle({
        position: 'fixed',
        bottom: `${Math.round(vh - rect.top + 6)}px`,
        top: 'auto',
        left: `${Math.round(left)}px`,
        width: `${popWidth}px`,
      });
    } else {
      setPopoverStyle({
        position: 'fixed',
        top: `${Math.round(rect.bottom + 6)}px`,
        bottom: 'auto',
        left: `${Math.round(left)}px`,
        width: `${popWidth}px`,
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!open || disabled) {
      setPopoverStyle(null);
      return;
    }
    updatePosition();
  }, [open, disabled, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(event.target);
      const inPopover = popoverRef.current && popoverRef.current.contains(event.target);
      if (!inWrap && !inPopover) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    const handleResize = () => setOpen(false);
    const handleScroll = (event) => {
      if (popoverRef.current && popoverRef.current.contains(event.target)) return;
      setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { capture: true });

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells = [];
    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const d = daysInPrevMonth - i;
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ iso: toISO(prevYear, prevMonth, d), day: d, outside: true });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ iso: toISO(viewYear, viewMonth, d), day: d, outside: false });
    }
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= trailing; d += 1) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ iso: toISO(nextYear, nextMonth, d), day: d, outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDate = (iso) => {
    if (disabled) return;
    if (min && iso < min) return;
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const handleClear = (event) => {
    event.stopPropagation();
    if (disabled) return;
    onChange('');
    setOpen(false);
  };

  const displayLabel = formatDisplayDate(value);
  const portalTarget = triggerRef.current?.closest('dialog') || document.body;

  return (
    <div ref={wrapRef} className={`date-picker-wrap${open ? ' is-open' : ''}${disabled ? ' is-disabled' : ''}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`date-picker-trigger${open ? ' is-open' : ''}`}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
      >
        <span className="date-picker-trigger-main">
          <Calendar size={14} className="date-picker-icon" aria-hidden="true" />
          <span className={`date-picker-value${displayLabel ? '' : ' is-placeholder'}`}>
            {displayLabel || placeholder}
          </span>
        </span>
        {value && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            className="date-picker-clear-inline"
            aria-label="Clear date"
            title="Clear date"
            onClick={handleClear}
          >
            <X size={13} aria-hidden="true" />
          </span>
        )}
      </button>

      {open &&
        !disabled &&
        createPortal(
          <div
            ref={popoverRef}
            className="date-picker-popover"
            style={popoverStyle || undefined}
            role="dialog"
            aria-label="Choose date"
          >
            <div className="date-picker-header">
              <button
                type="button"
                className="date-picker-nav-btn"
                onClick={goPrevMonth}
                aria-label="Previous month"
              >
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <span className="date-picker-month-label">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                className="date-picker-nav-btn"
                onClick={goNextMonth}
                aria-label="Next month"
              >
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="date-picker-weekdays" aria-hidden="true">
              {WEEKDAYS.map((wd) => (
                <span key={wd} className="date-picker-weekday">
                  {wd}
                </span>
              ))}
            </div>

            <div className="date-picker-grid">
              {calendarDays.map((cell) => {
                const isSelected = value === cell.iso;
                const isToday = todayISO === cell.iso;
                const isDisabled = Boolean(min && cell.iso < min);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isDisabled}
                    className={`date-picker-day${cell.outside ? ' is-outside' : ''}${
                      isToday ? ' is-today' : ''
                    }${isSelected ? ' is-selected' : ''}`}
                    onClick={() => handleSelectDate(cell.iso)}
                    aria-pressed={isSelected}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="date-picker-footer">
              <button
                type="button"
                className="date-picker-footer-btn"
                disabled={Boolean(min && todayISO < min)}
                onClick={() => handleSelectDate(todayISO)}
              >
                Today
              </button>
              {value && (
                <button
                  type="button"
                  className="date-picker-footer-btn date-picker-footer-btn--muted"
                  onClick={handleClear}
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          portalTarget,
        )}
    </div>
  );
}
