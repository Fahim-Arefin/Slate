import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';

const TOAST_DURATION_MS = 5000;

export default function UndoToast({ toast, suppressed, onUndo, onDismiss }) {
  const toastRef = useRef(null);
  const timerRef = useRef(null);
  const isPausedRef = useRef(false);
  const [liveMessage, setLiveMessage] = useState('');
  const toastId = useId();

  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
      import('@oddbird/popover-polyfill');
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    if (!toast || suppressed || isPausedRef.current) return;
    timerRef.current = window.setTimeout(() => {
      onDismiss();
    }, TOAST_DURATION_MS);
  }, [toast, suppressed, clearTimer, onDismiss]);

  useEffect(() => {
    const el = toastRef.current;
    if (!el) return undefined;

    if (toast && !suppressed) {
      isPausedRef.current = false;
      try {
        if (typeof el.showPopover === 'function' && !el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Fallback if popover API is unavailable before polyfill finishes loading.
      }

      const announcement = toast.onUndo ? `${toast.message}. Actions available.` : toast.message;
      if (typeof document !== 'undefined' && typeof document.ariaNotify === 'function') {
        document.ariaNotify(announcement);
      } else {
        setLiveMessage(announcement);
      }

      startTimer();
    } else {
      clearTimer();
      try {
        if (typeof el.hidePopover === 'function' && el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already closed.
      }
      if (!toast) {
        setLiveMessage('');
      }
    }

    return clearTimer;
  }, [toast, suppressed, startTimer, clearTimer]);

  const handlePause = () => {
    isPausedRef.current = true;
    clearTimer();
  };

  const handleResume = (event) => {
    if (event.type === 'blur' && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    isPausedRef.current = false;
    startTimer();
  };

  const handleCloseClick = () => {
    clearTimer();
    onDismiss();
  };

  const handleUndoClick = () => {
    clearTimer();
    onUndo();
  };

  return (
    <div role="region" aria-label="Notifications" className="toast-region">
      <p className="visually-hidden">Screen reader announcements</p>
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <div
        ref={toastRef}
        id={toastId}
        popover="manual"
        className={`toast ${toast?.variant === 'error' ? 'toast--error' : ''} ${
          toast && !suppressed ? 'is-visible' : ''
        }`}
        onPointerEnter={handlePause}
        onPointerLeave={handleResume}
        onFocus={handlePause}
        onBlur={handleResume}
      >
        {toast && (
          <>
            <span className="toast-message">{toast.message}</span>
            <div className="toast-actions">
              {toast.onUndo && (
                <button type="button" className="toast-undo-btn" onClick={handleUndoClick}>
                  <Undo2 size={14} aria-hidden="true" />
                  <span>{toast.undoLabel || 'Undo'}</span>
                </button>
              )}
              <button
                type="button"
                className="toast-close-btn"
                popoverTarget={toastId}
                popoverTargetAction="hide"
                aria-label="Dismiss notification"
                onClick={handleCloseClick}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
