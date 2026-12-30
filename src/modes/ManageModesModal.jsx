import { useEffect, useRef } from 'react';
import { ArrowRight, Lock, Sparkles, X } from 'lucide-react';
import { MODES, getModeIcon } from './registry';

export default function ManageModesModal({
  isOpen,
  enabledModes = ['core'],
  activeMode = 'core',
  onClose,
  onToggleMode,
  onOpenMode,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Light-dismiss fallback for browsers without <dialog closedby="any"> (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog"
      aria-labelledby="manage-modes-title"
      closedby="any"
      onClose={() => onClose?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h1 id="manage-modes-title" className="modes-dialog-title">
              Manage Modes
            </h1>
            <p className="modes-dialog-subtitle">
              Enable optional workspaces tailored to your routine. Everything stays private to your
              account and 100% free.
            </p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close Manage Modes dialog"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="modes-dialog-body">
          <div className="modes-section-label">Available Now</div>
          <div className="modes-grid">
            {MODES.filter((m) => m.available).map((mode) => {
              const Icon = getModeIcon(mode.id);
              const isEnabled = mode.alwaysEnabled || enabledModes.includes(mode.id);
              const isCurrent = activeMode === mode.id;

              return (
                <article
                  key={mode.id}
                  className={`mode-card${isEnabled ? ' is-enabled' : ''}${
                    isCurrent ? ' is-current' : ''
                  }`}
                >
                  <div className="mode-card-top">
                    <span className={`mode-card-icon mode-badge--${mode.accent}`} aria-hidden="true">
                      <Icon size={18} />
                    </span>

                    <div className="mode-card-heading">
                      <div className="mode-card-name-row">
                        <h2 className="mode-card-name">{mode.name}</h2>
                        {mode.alwaysEnabled && (
                          <span className="mode-pill mode-pill--neutral">Always On</span>
                        )}
                        {!mode.alwaysEnabled && (
                          <span className="mode-pill mode-pill--free">100% Free</span>
                        )}
                      </div>
                      <p className="mode-card-desc">{mode.description}</p>
                    </div>

                    {!mode.alwaysEnabled && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isEnabled}
                        aria-label={`${isEnabled ? 'Disable' : 'Enable'} ${mode.name}`}
                        className={`mode-switch${isEnabled ? ' is-on' : ''}`}
                        onClick={() => onToggleMode?.(mode.id, !isEnabled)}
                      >
                        <span className="mode-switch-thumb" />
                      </button>
                    )}
                  </div>

                  <div className="mode-card-footer">
                    <span className="mode-card-meta">
                      {mode.alwaysEnabled ? (
                        <>
                          <Sparkles size={12} aria-hidden="true" />
                          <span>Default Slate workspace</span>
                        </>
                      ) : (
                        <>
                          <Lock size={12} aria-hidden="true" />
                          <span>Private to your account · RLS protected</span>
                        </>
                      )}
                    </span>

                    {isEnabled && !isCurrent && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm mode-card-open-btn"
                        onClick={() => {
                          onOpenMode?.(mode.id);
                          dialogRef.current?.close();
                        }}
                      >
                        <span>Open Mode</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    )}

                    {isEnabled && isCurrent && (
                      <span className="mode-pill mode-pill--active">Active</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="modes-section-label modes-section-label--spaced">Coming Soon</div>
          <div className="modes-grid modes-grid--compact">
            {MODES.filter((m) => !m.available).map((mode) => {
              const Icon = getModeIcon(mode.id);
              return (
                <article key={mode.id} className="mode-card mode-card--upcoming">
                  <div className="mode-card-top">
                    <span className="mode-card-icon mode-badge--muted" aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <div className="mode-card-heading">
                      <div className="mode-card-name-row">
                        <h2 className="mode-card-name">{mode.name}</h2>
                        <span className="mode-pill mode-pill--soon">Coming Soon</span>
                      </div>
                      <p className="mode-card-desc">{mode.subtitle}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <footer className="modes-dialog-footer">
          <span className="modes-footer-note">
            Tip: Press <kbd className="v2-kbd">⌘K</kbd> anytime to switch modes fast.
          </span>
          <form method="dialog">
            <button type="submit" className="btn btn-primary btn-sm">
              Done
            </button>
          </form>
        </footer>
      </div>
    </dialog>
  );
}
