import { useEffect, useId, useRef, useState } from 'react';
import { Mail, Trash2, UserPlus, Users, X } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import '../styles/collaborators.css';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CollaboratorsModal({
  isOpen,
  collaborators,
  profilesByEmail = {},
  currentUserEmail,
  onClose,
  onAdd,
  onRemove,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const nameInputId = useId();
  const emailInputId = useId();
  const errorId = useId();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [pendingRemove, setPendingRemove] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setName('');
      setEmail('');
      setError('');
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

  const handleDialogClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setError('Please enter the collaborator’s name.');
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (currentUserEmail && cleanEmail === currentUserEmail.trim().toLowerCase()) {
      setError('You don’t need to add your own email—unassigned tasks already belong to you.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onAdd({ name: cleanName, email: cleanEmail });
      setName('');
      setEmail('');
    } catch (err) {
      setError(err?.message || 'Could not add collaborator.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!pendingRemove) return;
    const collab = pendingRemove;
    setRemovingId(collab.id);
    setError('');
    try {
      await onRemove(collab);
      setPendingRemove(null);
    } catch (err) {
      setError(err?.message || 'Could not remove collaborator.');
      setPendingRemove(null);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        className="task-modal collab-modal"
        aria-labelledby={titleId}
        closedby="any"
        onClose={handleDialogClose}
      >
      <div className="modal-form">
        <div className="modal-header">
          <h1 id={titleId} className="modal-title collab-modal-title">
            <Users size={18} aria-hidden="true" />
            <span>Collaborators</span>
          </h1>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close collaborators modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <p className="collab-intro">
            Add teammates by name and email. Assigned tasks notify them by email and appear on
            their Slate board if they sign in with that email.
          </p>

          <form className="collab-add-form" onSubmit={handleSubmit} noValidate>
            <div className="field-row">
              <div className="field">
                <label htmlFor={nameInputId} className="field-label">
                  Name <span className="required-mark">*</span>
                </label>
                <input
                  id={nameInputId}
                  type="text"
                  className="field-input"
                  placeholder="e.g., Alex Rivera"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={submitting}
                  autoFocus
                />
              </div>

              <div className="field">
                <label htmlFor={emailInputId} className="field-label">
                  Email <span className="required-mark">*</span>
                </label>
                <input
                  id={emailInputId}
                  type="email"
                  className="field-input"
                  placeholder="alex@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={submitting}
                  aria-describedby={error ? errorId : undefined}
                />
              </div>
            </div>

            {error && (
              <p id={errorId} className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary collab-add-btn" disabled={submitting}>
              <UserPlus size={15} aria-hidden="true" />
              <span>{submitting ? 'Adding…' : 'Add Collaborator'}</span>
            </button>
          </form>

          <div className="collab-list-section">
            <h2 className="collab-list-heading">
              Added Collaborators ({collaborators.length})
            </h2>

            {collaborators.length === 0 ? (
              <div className="collab-empty">
                No collaborators yet. Add someone above to start assigning tasks.
              </div>
            ) : (
              <ul className="collab-list">
                {collaborators.map((collab) => {
                  const cleanEmail = (collab.email || '').trim().toLowerCase();
                  const avatarUrl = profilesByEmail[cleanEmail] || null;
                  const initial = (collab.name || cleanEmail || '?').charAt(0).toUpperCase();
                  return (
                    <li key={collab.id} className="collab-row">
                      <div className="collab-row-identity">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={collab.name} className="v2-mini-avatar collab-row-avatar" />
                        ) : (
                          <span className="v2-mini-avatar-fallback collab-row-avatar" aria-hidden="true">
                            {initial}
                          </span>
                        )}
                        <div className="collab-row-info">
                          <span className="collab-row-name">{collab.name}</span>
                          <span className="collab-row-email">
                            <Mail size={12} aria-hidden="true" />
                            <span>{collab.email}</span>
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="card-icon-btn card-icon-btn--danger"
                        onClick={() => setPendingRemove(collab)}
                        disabled={removingId === collab.id}
                        aria-label={`Remove ${collab.name}`}
                        title={`Remove ${collab.name}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => dialogRef.current?.close()}
          >
            Done
          </button>
        </div>
      </div>
      </dialog>
      <ConfirmModal
        isOpen={Boolean(pendingRemove)}
        title="Remove Collaborator"
        message={
          pendingRemove
            ? `Remove ${pendingRemove.name} (${pendingRemove.email}) from your collaborators directory? Removing a collaborator automatically unassigns all of their tasks and revokes their access.`
            : ''
        }
        confirmLabel="Remove"
        variant="danger"
        busy={Boolean(removingId)}
        onConfirm={handleConfirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </>
  );
}
