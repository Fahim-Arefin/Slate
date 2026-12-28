import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Repeat, Undo2, X } from 'lucide-react';

const TOAST_DURATION_MS = 5000;

function ToastItem({ toast, onUndo, onDismiss }) {
  const timerRef = useRef(null);
  const pausedRef = useRef(false);
  const settledRef = useRef(false);
  const [isPaused, setIsPaused] = useState(false);

  const durationMs = toast.durationMs || TOAST_DURATION_MS;
  const tone =
    toast.variant === 'error'
      ? 'error'
      : toast.variant === 'recurrence'
        ? 'recurrence'
        : toast.onUndo
          ? 'undo'
          : 'success';

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const expireAndDismiss = useCallback(() => {
    if (settledRef.current) return;
    settledRef.current = true;
    clearTimer();
    try {
      toast.onExpire?.();
    } catch {
      // Non-blocking cleanup callback.
    }
    onDismiss(toast.id);
  }, [clearTimer, onDismiss, toast]);

  const startTimer = useCallback(() => {
    clearTimer();
    if (pausedRef.current || settledRef.current) return;
    timerRef.current = window.setTimeout(() => {
      expireAndDismiss();
    }, durationMs);
  }, [clearTimer, expireAndDismiss, durationMs]);

  useEffect(() => {
    startTimer();
    return clearTimer;
  }, [startTimer, clearTimer]);

  const handlePause = () => {
    pausedRef.current = true;
    setIsPaused(true);
    clearTimer();
  };

  const handleResume = (event) => {
    if (event.type === 'blur' && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    pausedRef.current = false;
    setIsPaused(false);
    startTimer();
  };

  const StatusIcon =
    tone === 'error'
      ? AlertCircle
      : tone === 'recurrence'
        ? Repeat
        : tone === 'undo'
          ? Info
          : CheckCircle2;

  return (
    <div
      className={`toast-stack-item toast--${tone}${isPaused ? ' is-paused' : ''}`}
      style={{ '--toast-duration': `${durationMs}ms` }}
      role={toast.variant === 'error' ? 'alert' : 'status'}
      onPointerEnter={handlePause}
      onPointerLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
    >
      <span className={`toast-status-icon toast-status-icon--${tone}`} aria-hidden="true">
        <StatusIcon size={16} />
      </span>
      <div className="toast-text">
        <span className="toast-message">{toast.message}</span>
        {toast.detail && <span className="toast-detail">{toast.detail}</span>}
      </div>
      <div className="toast-actions">
        {toast.onUndo && (
          <button
            type="button"
            className="toast-undo-btn"
            onClick={() => {
              if (settledRef.current) return;
              settledRef.current = true;
              clearTimer();
              onUndo(toast);
            }}
          >
            <Undo2 size={14} aria-hidden="true" />
            <span>{toast.undoLabel || 'Undo'}</span>
          </button>
        )}
        <button
          type="button"
          className="toast-close-btn"
          aria-label="Dismiss notification"
          onClick={expireAndDismiss}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="toast-countdown-track" aria-hidden="true">
        <div className="toast-countdown-bar" />
      </div>
    </div>
  );
}

export default function UndoToast({ toasts = [], onUndo, onDismiss }) {
  const stackRef = useRef(null);

  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      import('@oddbird/popover-polyfill');
    }
  }, []);

  useEffect(() => {
    const el = stackRef.current;
    if (!el) return;
    if (toasts.length > 0) {
      try {
        if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Fallback if popover API is unavailable before polyfill finishes loading.
      }
    } else {
      try {
        if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already hidden.
      }
    }
  }, [toasts.length]);

  const latest = toasts[toasts.length - 1];

  return (
    <div role="region" aria-label="Notifications" className="toast-region">
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {latest ? (latest.detail ? `${latest.message} ${latest.detail}` : latest.message) : ''}
      </div>

      <div
        ref={stackRef}
        popover="manual"
        className={`toast-stack${toasts.length > 0 ? ' is-visible' : ''}`}
      >
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onUndo={onUndo}
            onDismiss={onDismiss}
          />
        ))}
      </div>
    </div>
  );
}
