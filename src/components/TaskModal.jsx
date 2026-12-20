import { useEffect, useId, useRef, useState } from 'react';
import { Lock, Mail, MessageSquare, X } from 'lucide-react';
import { addDaysISO, getTodayISO } from '../utils/dates';

function createInitialForm(editingTask, defaultStatus, defaultProjectId) {
  if (editingTask) {
    return {
      title: editingTask.title || '',
      notes: editingTask.notes || '',
      collaboratorNote: editingTask.collaboratorNote || '',
      startDate: editingTask.startDate || '',
      endDate: editingTask.endDate || '',
      priority: editingTask.priority || 'medium',
      status: editingTask.status || 'todo',
      projectId: editingTask.projectId || defaultProjectId || '',
      assigneeEmail: editingTask.assigneeEmail || '',
      sendEmail: true,
    };
  }
  return {
    title: '',
    notes: '',
    collaboratorNote: '',
    startDate: getTodayISO(),
    endDate: '',
    priority: 'medium',
    status: defaultStatus || 'todo',
    projectId: defaultProjectId || '',
    assigneeEmail: '',
    sendEmail: true,
  };
}

export default function TaskModal({
  isOpen,
  editingTask,
  defaultStatus,
  defaultProjectId = '',
  ownedProjects = [],
  collaborators = [],
  isOwner = true,
  onClose,
  onSave,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const titleInputId = useId();
  const notesInputId = useId();
  const collabNoteInputId = useId();
  const startDateId = useId();
  const endDateId = useId();
  const priorityId = useId();
  const statusId = useId();
  const projectSelectId = useId();
  const assigneeId = useId();
  const sendEmailId = useId();
  const errorId = useId();

  const [form, setForm] = useState(() =>
    createInitialForm(editingTask, defaultStatus, defaultProjectId),
  );
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setForm(createInitialForm(editingTask, defaultStatus, defaultProjectId));
      setError('');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, editingTask, defaultStatus, defaultProjectId]);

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

  const handleChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const applyDueDatePreset = (offsetDays) => {
    if (!isOwner) return;
    if (offsetDays === null) {
      setForm((prev) => ({ ...prev, endDate: '' }));
      return;
    }
    const today = getTodayISO();
    const target = offsetDays === 0 ? today : addDaysISO(today, offsetDays);
    setForm((prev) => ({
      ...prev,
      endDate: target,
      startDate: prev.startDate && prev.startDate > target ? target : prev.startDate,
    }));
    if (error) setError('');
  };

  const prevAssignee = (editingTask?.assigneeEmail || '').trim().toLowerCase();
  const nextAssignee = form.assigneeEmail.trim().toLowerCase();
  const willTriggerAssignEmail =
    isOwner && Boolean(nextAssignee) && (!editingTask || nextAssignee !== prevAssignee);

  const selectedCollab = collaborators.find(
    (c) => c.email.toLowerCase() === nextAssignee,
  );
  const selectedAssigneeLabel =
    selectedCollab?.name || editingTask?.assigneeName || nextAssignee;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (!isOwner && editingTask) {
      onSave({
        id: editingTask.id,
        status: form.status,
        collaboratorNote: form.collaboratorNote.trim(),
        isCollaboratorUpdate: true,
      });
      return;
    }

    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      setError('Please enter a task title.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    const assigneeEmail = nextAssignee;
    const assigneeName = assigneeEmail ? selectedAssigneeLabel : '';

    onSave({
      id: editingTask?.id,
      title: trimmedTitle,
      notes: form.notes.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      priority: form.priority,
      status: form.status,
      projectId: form.projectId || defaultProjectId,
      assigneeName,
      assigneeEmail,
      sendEmail: Boolean(form.sendEmail),
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className="task-modal"
      aria-labelledby={titleId}
      closedby="any"
      onClose={handleDialogClose}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        <div className="modal-header">
          <h1 id={titleId} className="modal-title">
            {!editingTask ? 'New Task' : isOwner ? 'Edit Task' : 'Assigned Task'}
          </h1>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          {!isOwner && editingTask && (
            <div className="modal-role-banner" role="note">
              <Lock size={14} aria-hidden="true" />
              <span>
                Assigned to you. You can update <strong>Status</strong> and leave a{' '}
                <strong>Collaborator Note</strong>; other fields are locked by the owner.
              </span>
            </div>
          )}

          <div className="field">
            <label htmlFor={titleInputId} className="field-label">
              Title <span className="required-mark">*</span>
            </label>
            <input
              id={titleInputId}
              type="text"
              className="field-input"
              placeholder="e.g., Prepare quarterly review notes"
              value={form.title}
              onChange={handleChange('title')}
              required
              disabled={!isOwner}
              autoFocus={isOwner}
              aria-describedby={error ? errorId : undefined}
            />
          </div>

          <div className="field">
            <label htmlFor={notesInputId} className="field-label">
              {isOwner ? 'Notes' : 'Owner Instructions'}{' '}
              <span className="optional-mark">(optional)</span>
            </label>
            <textarea
              id={notesInputId}
              className="field-textarea"
              rows={3}
              placeholder={isOwner ? 'Add links, context, or details...' : 'No instructions provided.'}
              value={form.notes}
              onChange={handleChange('notes')}
              disabled={!isOwner}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor={startDateId} className="field-label">
                Start Date
              </label>
              <input
                id={startDateId}
                type="date"
                className="field-input"
                value={form.startDate}
                onChange={handleChange('startDate')}
                disabled={!isOwner}
              />
            </div>

            <div className="field">
              <label htmlFor={endDateId} className="field-label">
                End Date
              </label>
              <input
                id={endDateId}
                type="date"
                className="field-input"
                value={form.endDate}
                min={form.startDate || undefined}
                onChange={handleChange('endDate')}
                disabled={!isOwner}
              />
            </div>
          </div>

          {isOwner && (
            <div className="date-presets" role="group" aria-label="Quick due date presets">
              <span className="date-presets-label">Due:</span>
              <button
                type="button"
                className="date-preset-chip"
                onClick={() => applyDueDatePreset(0)}
              >
                Today
              </button>
              <button
                type="button"
                className="date-preset-chip"
                onClick={() => applyDueDatePreset(1)}
              >
                Tomorrow
              </button>
              <button
                type="button"
                className="date-preset-chip"
                onClick={() => applyDueDatePreset(7)}
              >
                Next Week
              </button>
              {form.endDate && (
                <button
                  type="button"
                  className="date-preset-chip date-preset-chip--clear"
                  onClick={() => applyDueDatePreset(null)}
                >
                  Clear
                </button>
              )}
            </div>
          )}

          <div className="field-row">
            <div className="field">
              <label htmlFor={priorityId} className="field-label">
                Priority
              </label>
              <select
                id={priorityId}
                className="field-select"
                value={form.priority}
                onChange={handleChange('priority')}
                disabled={!isOwner}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor={statusId} className="field-label">
                Status
              </label>
              <select
                id={statusId}
                className="field-select"
                value={form.status}
                onChange={handleChange('status')}
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
          </div>

          {isOwner && ownedProjects.length > 1 && (
            <div className="field">
              <label htmlFor={projectSelectId} className="field-label">
                Project
              </label>
              <select
                id={projectSelectId}
                className="field-select"
                value={form.projectId}
                onChange={handleChange('projectId')}
              >
                {ownedProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isOwner && (
            <div className="field">
              <label htmlFor={assigneeId} className="field-label">
                Assign To <span className="optional-mark">(optional)</span>
              </label>
              <select
                id={assigneeId}
                className="field-select"
                value={form.assigneeEmail}
                onChange={handleChange('assigneeEmail')}
              >
                <option value="">Unassigned (Me)</option>
                {collaborators.map((collab) => (
                  <option key={collab.id} value={collab.email}>
                    {collab.name} ({collab.email})
                  </option>
                ))}
                {form.assigneeEmail &&
                  !collaborators.some(
                    (c) => c.email.toLowerCase() === form.assigneeEmail.toLowerCase(),
                  ) && (
                    <option value={form.assigneeEmail}>
                      {editingTask?.assigneeName || form.assigneeEmail} ({form.assigneeEmail})
                    </option>
                  )}
              </select>

              {willTriggerAssignEmail && (
                <label htmlFor={sendEmailId} className="email-notify-toggle">
                  <input
                    id={sendEmailId}
                    type="checkbox"
                    checked={form.sendEmail}
                    onChange={handleChange('sendEmail')}
                  />
                  <Mail size={14} aria-hidden="true" />
                  <span>Send email notification to {selectedAssigneeLabel}</span>
                </label>
              )}
            </div>
          )}

          {!isOwner && editingTask && (
            <div className="field">
              <label htmlFor={collabNoteInputId} className="field-label field-label--collab">
                <MessageSquare size={13} aria-hidden="true" />
                <span>Collaborator Note</span>
                <span className="optional-mark">(visible to owner)</span>
              </label>
              <textarea
                id={collabNoteInputId}
                className="field-textarea"
                rows={3}
                placeholder="Share a quick progress update, blocker, or completion note..."
                value={form.collaboratorNote}
                onChange={handleChange('collaboratorNote')}
                autoFocus
              />
            </div>
          )}

          {isOwner && editingTask?.collaboratorNote?.trim() && (
            <div className="collab-note-readonly" role="note">
              <div className="collab-note-readonly-header">
                <MessageSquare size={13} aria-hidden="true" />
                <span>
                  Collaborator Note
                  {editingTask.assigneeName ? ` from ${editingTask.assigneeName}` : ''}
                </span>
              </div>
              <p className="collab-note-readonly-body">{editingTask.collaboratorNote.trim()}</p>
            </div>
          )}

          {error && (
            <p id={errorId} className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            {!editingTask ? 'Create Task' : isOwner ? 'Save Changes' : 'Update Progress'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
