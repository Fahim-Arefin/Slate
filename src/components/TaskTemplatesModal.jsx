import { useEffect, useId, useRef, useState } from 'react';
import { CheckSquare, FileStack, Plus, Trash2, X } from 'lucide-react';

const MAX_TEMPLATES = 10;

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export default function TaskTemplatesModal({
  isOpen,
  onClose,
  templates = [],
  onCreateTemplate,
  onDeleteTemplate,
  onUseTemplate,
  busy = false,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');
  const [checklistInput, setChecklistInput] = useState('');
  const [formError, setFormError] = useState('');

  const atLimit = templates.length >= MAX_TEMPLATES;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setFormError('');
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
      if (pressedOutside && isOutside(event) && !busy) {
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
  }, [busy]);

  const resetForm = () => {
    setName('');
    setTitle('');
    setPriority('medium');
    setTagsInput('');
    setNotes('');
    setChecklistInput('');
    setFormError('');
  };

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const trimmedTitle = title.trim();
    const trimmedName = (name.trim() || trimmedTitle).slice(0, 80);

    if (!trimmedTitle) {
      setFormError('Task title is required.');
      return;
    }

    if (atLimit) {
      setFormError(`You can save up to ${MAX_TEMPLATES} templates.`);
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)
      .slice(0, 8);

    const checklist = checklistInput
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 20);

    try {
      await onCreateTemplate?.({
        name: trimmedName,
        title: trimmedTitle.slice(0, 200),
        notes: notes.trim().slice(0, 5000),
        priority,
        tags,
        checklist,
      });
      resetForm();
      setShowCreate(false);
    } catch (err) {
      setFormError(err?.message || 'Failed to save template.');
    }
  };

  const handleUse = (template) => {
    onUseTemplate?.(template);
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className="task-modal v2-templates-dialog"
      aria-labelledby={titleId}
      closedby={busy ? 'none' : 'any'}
      onClose={() => onClose?.()}
    >
      <div className="modal-form">
        <div className="modal-header">
          <div className="v2-templates-header-title">
            <h1 id={titleId} className="modal-title">
              <FileStack size={18} aria-hidden="true" />
              <span>Task Templates</span>
            </h1>
            <span className="v2-templates-count">
              {templates.length} / {MAX_TEMPLATES}
            </span>
          </div>

          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            disabled={busy}
            aria-label="Close templates dialog"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body v2-templates-body v2-unified-panel">
          <div className="v2-templates-toolbar">
            <p className="v2-templates-hint">
              Reuse repeatable tasks with pre-filled priority, tags, and checklists.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setFormError('');
                setShowCreate((prev) => !prev);
              }}
              disabled={busy || (!showCreate && atLimit)}
              title={atLimit ? `Maximum of ${MAX_TEMPLATES} templates reached` : 'New template'}
            >
              <Plus size={15} aria-hidden="true" />
              <span>{showCreate ? 'Cancel New' : 'New Template'}</span>
            </button>
          </div>

          {showCreate && (
            <form className="v2-template-form" onSubmit={handleCreateSubmit}>
              <div className="v2-template-form-row">
                <label className="v2-field">
                  <span className="v2-field-label">Template Name</span>
                  <input
                    type="text"
                    className="v2-input"
                    placeholder="e.g. Weekly Release"
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={busy}
                  />
                </label>

                <label className="v2-field">
                  <span className="v2-field-label">Priority</span>
                  <select
                    className="v2-input"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    disabled={busy}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
              </div>

              <label className="v2-field">
                <span className="v2-field-label">Task Title *</span>
                <input
                  type="text"
                  className="v2-input"
                  placeholder="Default title for tasks created from this template"
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={busy}
                  required
                />
              </label>

              <label className="v2-field">
                <span className="v2-field-label">Tags (comma separated)</span>
                <input
                  type="text"
                  className="v2-input"
                  placeholder="release, qa, ops"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  disabled={busy}
                />
              </label>

              <label className="v2-field">
                <span className="v2-field-label">Notes (optional)</span>
                <textarea
                  className="v2-textarea"
                  rows={2}
                  placeholder="Default instructions or context…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={busy}
                />
              </label>

              <label className="v2-field">
                <span className="v2-field-label">Checklist Items (one per line)</span>
                <textarea
                  className="v2-textarea"
                  rows={3}
                  placeholder={'Run smoke tests\nUpdate changelog\nNotify team'}
                  value={checklistInput}
                  onChange={(e) => setChecklistInput(e.target.value)}
                  disabled={busy}
                />
              </label>

              {formError && <p className="v2-form-error">{formError}</p>}

              <div className="v2-template-form-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    resetForm();
                    setShowCreate(false);
                  }}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Template'}
                </button>
              </div>
            </form>
          )}

          {templates.length === 0 ? (
            <div className="v2-empty-state v2-empty-state--compact">
              <p className="v2-empty-title">No templates yet</p>
              <p className="v2-empty-desc">
                Create a template to quickly spin up recurring workflows.
              </p>
            </div>
          ) : (
            <ul className="v2-templates-list">
              {templates.map((tpl) => {
                const tags = Array.isArray(tpl.tags) ? tpl.tags : [];
                const checklist = Array.isArray(tpl.checklist) ? tpl.checklist : [];

                return (
                  <li key={tpl.id} className="v2-template-card">
                    <div className="v2-template-card-info">
                      <div className="v2-template-card-top">
                        <strong className="v2-template-name">{tpl.name || tpl.title}</strong>
                        <span
                          className={`badge badge-priority badge-priority--${
                            tpl.priority || 'medium'
                          }`}
                        >
                          <span className="priority-dot" aria-hidden="true" />
                          {PRIORITY_LABELS[tpl.priority] ?? 'Medium'}
                        </span>
                      </div>

                      {tpl.title && tpl.title !== tpl.name && (
                        <p className="v2-template-subtitle">{tpl.title}</p>
                      )}

                      <div className="v2-template-meta">
                        {checklist.length > 0 && (
                          <span className="v2-checklist-pill">
                            <CheckSquare size={11} aria-hidden="true" />
                            {checklist.length} {checklist.length === 1 ? 'step' : 'steps'}
                          </span>
                        )}
                        {tags.map((tag) => (
                          <span key={tag} className="v2-tag-pill">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="v2-template-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary v2-template-use-btn"
                        onClick={() => handleUse(tpl)}
                        disabled={busy}
                      >
                        Use Template
                      </button>
                      <button
                        type="button"
                        className="card-icon-btn card-icon-btn--danger"
                        onClick={() => onDeleteTemplate?.(tpl.id)}
                        disabled={busy}
                        aria-label={`Delete template "${tpl.name || tpl.title}"`}
                        title="Delete template"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => dialogRef.current?.close()}
            disabled={busy}
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
