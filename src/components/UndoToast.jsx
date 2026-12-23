import { useCallback, useEffect, useRef } from 'react';
import { Undo2, X } from 'lucide-react';

const TOAST_DURATION_MS = 5000;

function ToastItem({ toast, onUndo, onDismiss }) {
  const timerRef = useRef(null);
  const pausedRef = useRef(false);
  const settledRef = useRef(false);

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
    }, toast.durationMs || TOAST_DURATION_MS);
  }, [clearTimer, expireAndDismiss, toast.durationMs]);

  useEffect(() => {
    startTimer();
    return clearTimer;
  }, [startTimer, clearTimer]);

  const handlePause = () => {
    pausedRef.current = true;
    clearTimer();
  };

  const handleResume = (event) => {
    if (event.type === 'blur' && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    pausedRef.current = false;
    startTimer();
  };

  return (
    <div
      className={`toast-stack-item${toast.variant === 'error' ? ' toast--error' : ''}`}
      role={toast.variant === 'error' ? 'alert' : 'status'}
      onPointerEnter={handlePause}
      onPointerLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
    >
      <span className="toast-message">{toast.message}</span>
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
        {latest ? latest.message : ''}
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
