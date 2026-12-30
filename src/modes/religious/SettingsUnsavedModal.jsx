import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

export default function SettingsUnsavedModal({
  isOpen,
  onKeepEditing,
  onKeepAsDraft,
  onSaveAndLeave,
  onDiscard,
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

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-modal-dialog"
      aria-labelledby="settings-unsaved-title"
      closedby="none"
      onCancel={(event) => {
        event.preventDefault();
        onKeepEditing?.();
      }}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h1 id="settings-unsaved-title" className="modes-dialog-title rel-modal-title-row">
              <AlertTriangle size={18} className="v2-discard-prompt-icon" aria-hidden="true" />
              <span>Unsaved Prayer Settings</span>
            </h1>
            <p className="modes-dialog-subtitle">
              You have unsaved changes in Prayer Settings. What would you like to do?
            </p>
          </div>
        </header>

        <div className="modes-dialog-body">
          <div className="v2-discard-prompt settings-unsaved-inline" role="alertdialog" aria-label="Unsaved changes">
            <div className="v2-discard-prompt-copy">
              <AlertTriangle size={15} className="v2-discard-prompt-icon" aria-hidden="true" />
              <span className="v2-discard-prompt-text">
                Keep editing, save your changes now, keep a local draft for later, or discard?
              </span>
            </div>
          </div>
        </div>

        <footer className="modes-dialog-footer settings-unsaved-footer">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            autoFocus
            onClick={onKeepEditing}
          >
            Keep Editing
          </button>
          <div className="settings-unsaved-right-actions">
            <button
              type="button"
              className="btn btn-sm v2-discard-draft-btn"
              onClick={onKeepAsDraft}
            >
              Keep as Draft
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={onDiscard}
            >
              Discard
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onSaveAndLeave}
            >
              Save &amp; Leave
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
