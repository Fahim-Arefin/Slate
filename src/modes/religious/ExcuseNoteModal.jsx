import { useEffect, useRef, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { EXCUSE_QUICK_REASON_GROUPS } from './prayerTimes';

export default function ExcuseNoteModal({
  isOpen,
  prayerLabel = '',
  dateISO = '',
  initialNote = '',
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const [note, setNote] = useState(initialNote);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setNote(initialNote || '');
      setError('');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, initialNote]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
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

  const handleSubmit = (event) => {
    event.preventDefault();
    const cleaned = note.trim();
    if (cleaned.length < 3) {
      setError('Please write a short reason (at least 3 characters) before marking as Excused.');
      return;
    }
    onConfirm?.(cleaned);
  };

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="excuse-note-title"
      closedby="any"
      onClose={() => onCancel?.()}
    >
      <form className="modes-dialog-shell" onSubmit={handleSubmit}>
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h1 id="excuse-note-title" className="modes-dialog-title rel-modal-title-row">
              <ShieldAlert size={18} className="religious-accent-icon" aria-hidden="true" />
              <span>Mark {prayerLabel} as Excused</span>
            </h1>
            <p className="modes-dialog-subtitle">
              {dateISO ? `Date: ${dateISO} · ` : ''}A short note is required to record why this
              prayer was excused.
            </p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close Excuse Note dialog"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="modes-dialog-body">
          <div className="rel-reason-groups" aria-label="Quick reason suggestions">
            {EXCUSE_QUICK_REASON_GROUPS.map((group) => (
              <div key={group.id} className="rel-reason-group">
                <span className="rel-reason-group-label">{group.label}</span>
                <div className="rel-quick-chips">
                  {group.reasons.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      className={`rel-quick-chip${note.trim() === reason ? ' is-active' : ''}`}
                      onClick={() => {
                        setNote(reason);
                        setError('');
                      }}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="settings-field">
            <label htmlFor="excuse-note-textarea">Reason / Note (Required)</label>
            <textarea
              id="excuse-note-textarea"
              className={`field-textarea${error ? ' is-invalid' : ''}`}
              rows={3}
              maxLength={500}
              autoFocus
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (error && e.target.value.trim().length >= 3) {
                  setError('');
                }
              }}
              placeholder="Write briefly why this waqt was excused (kept strictly private to your account)…"
            />
            {error && <p className="form-error">{error}</p>}
            <span className="rel-char-hint">{note.length}/500 characters</span>
          </div>
        </div>

        <footer className="modes-dialog-footer">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            Save as Excused
          </button>
        </footer>
      </form>
    </dialog>
  );
}
