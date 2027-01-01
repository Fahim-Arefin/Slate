import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { useNativeDialog } from '../../hooks/useNativeDialog';
import { SHARIAH_EXCUSE_REASONS, formatFriendlyDate } from './prayerTimes';

const VALID_EXCUSE_LABELS = new Set(SHARIAH_EXCUSE_REASONS.map((r) => r.label));

export default function ExcuseNoteModal({
  isOpen,
  prayerLabel = '',
  dateISO = '',
  initialNote = '',
  onConfirm,
  onCancel,
}) {
  const [selectedReason, setSelectedReason] = useState('');

  const dialogRef = useNativeDialog({
    isOpen,
    onClose: () => onCancel?.(),
    allowLightDismiss: true,
  });

  useEffect(() => {
    if (isOpen) {
      setSelectedReason(VALID_EXCUSE_LABELS.has(initialNote) ? initialNote : '');
    }
  }, [isOpen, initialNote]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedReason) return;
    onConfirm?.(selectedReason);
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
            <h2 id="excuse-note-title" className="modes-dialog-title rel-modal-title-row">
              <ShieldAlert size={18} className="shariah-excuse-icon" aria-hidden="true" />
              <span>Mark {prayerLabel} as Excused</span>
            </h2>
            <p className="modes-dialog-subtitle">
              {dateISO ? `${formatFriendlyDate(dateISO)} · ` : ''}Select a valid Shar&apos;i
              exemption where Salah is waived and no Qada is owed.
            </p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close Excused dialog"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="modes-dialog-body">
          <div className="shariah-excuse-list" role="radiogroup" aria-label="Valid Shar'i exemptions">
            {SHARIAH_EXCUSE_REASONS.map((reason) => {
              const active = selectedReason === reason.label;
              return (
                <button
                  key={reason.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`shariah-excuse-option${active ? ' is-selected' : ''}`}
                  onClick={() => setSelectedReason(reason.label)}
                >
                  <span className="shariah-excuse-radio" aria-hidden="true">
                    {active && <span className="shariah-excuse-radio-dot" />}
                  </span>
                  <span className="shariah-excuse-copy">
                    <strong>{reason.label}</strong>
                    <small>{reason.detail}</small>
                  </span>
                </button>
              );
            })}
          </div>

          <p className="shariah-excuse-note">
            Only Shar&apos;i exemptions where Salah is waived and no Qada is owed. If you
            overslept, forgot, or missed the waqt, choose <strong>Missed (Owed)</strong> or{' '}
            <strong>Qada</strong> instead.
          </p>
        </div>

        <footer className="modes-dialog-footer">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn rel-btn-primary btn-sm"
            disabled={!selectedReason}
          >
            Save as Excused
          </button>
        </footer>
      </form>
    </dialog>
  );
}
