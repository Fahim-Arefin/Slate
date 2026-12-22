import { useEffect, useId, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';
import '../styles/shortcuts.css';

const SHORTCUTS = [
  {
    id: 'new-task',
    label: 'New Task',
    keys: ['N'],
  },
  {
    id: 'focus-search',
    label: 'Focus Search',
    keys: ['/'],
  },
  {
    id: 'command-palette',
    label: 'Command Palette',
    keys: ['⌘K', 'Ctrl+K'],
  },
  {
    id: 'close-clear',
    label: 'Close Modal / Clear Search',
    keys: ['Esc'],
  },
];

export default function ShortcutsModal({ isOpen, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();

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

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className="task-modal v2-shortcuts-dialog"
      aria-labelledby={titleId}
      closedby="any"
      onClose={handleClose}
    >
      <div className="modal-form">
        <div className="modal-header">
          <h1 id={titleId} className="modal-title v2-shortcuts-title">
            <Keyboard size={17} aria-hidden="true" />
            <span>Keyboard Shortcuts</span>
          </h1>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close keyboard shortcuts"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <ul className="v2-shortcuts-list">
            {SHORTCUTS.map((item) => (
              <li key={item.id} className="v2-shortcuts-row">
                <span className="v2-shortcuts-label">{item.label}</span>
                <span className="v2-shortcuts-keys">
                  {item.keys.map((key, index) => (
                    <span key={key} className="v2-shortcuts-key-group">
                      {index > 0 && (
                        <span className="v2-shortcuts-sep" aria-hidden="true">
                          /
                        </span>
                      )}
                      <kbd className="v2-kbd">{key}</kbd>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => dialogRef.current?.close()}
            autoFocus
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
