import { AlertTriangle } from 'lucide-react';
import { useNativeDialog } from '../../hooks/useNativeDialog';

export default function SettingsUnsavedModal({
  isOpen,
  onKeepEditing,
  onSaveAndLeave,
  onDiscard,
}) {
  const dialogRef = useNativeDialog({
    isOpen,
    onClose: () => onKeepEditing?.(),
    allowLightDismiss: false,
  });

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
            <h2 id="settings-unsaved-title" className="modes-dialog-title rel-modal-title-row">
              <AlertTriangle size={18} className="v2-discard-prompt-icon" aria-hidden="true" />
              <span>Unsaved Prayer Settings</span>
            </h2>
            <p className="modes-dialog-subtitle">
              Save your changes before leaving, or discard them?
            </p>
          </div>
        </header>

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
              className="btn btn-danger btn-sm"
              onClick={onDiscard}
            >
              Discard
            </button>
            <button
              type="button"
              className="btn rel-btn-primary btn-sm"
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
