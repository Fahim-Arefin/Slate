import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getTodayISO } from '../utils/dates';

function createInitialForm(editingTask, defaultStatus) {
  if (editingTask) {
    return {
      title: editingTask.title || '',
      notes: editingTask.notes || '',
      startDate: editingTask.startDate || '',
      endDate: editingTask.endDate || '',
      priority: editingTask.priority || 'medium',
      status: editingTask.status || 'todo',
      assigneeEmail: editingTask.assigneeEmail || '',
    };
  }
  return {
    title: '',
    notes: '',
    startDate: getTodayISO(),
    endDate: '',
    priority: 'medium',
    status: defaultStatus || 'todo',
    assigneeEmail: '',
  };
}

export default function TaskModal({
  isOpen,
  editingTask,
  defaultStatus,
  collaborators = [],
  canEditAssignee = true,
  onClose,
  onSave,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const titleInputId = useId();
  const notesInputId = useId();
  const startDateId = useId();
  const endDateId = useId();
  const priorityId = useId();
  const statusId = useId();
  const assigneeId = useId();
  const errorId = useId();

  const [form, setForm] = useState(() => createInitialForm(editingTask, defaultStatus));
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setForm(createInitialForm(editingTask, defaultStatus));
      setError('');
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, editingTask, defaultStatus]);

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
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      setError('Please enter a task title.');
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    const selectedCollab = collaborators.find(
      (c) => c.email.toLowerCase() === form.assigneeEmail.trim().toLowerCase(),
    );
    const assigneeEmail = form.assigneeEmail.trim().toLowerCase();
    const assigneeName = assigneeEmail
      ? selectedCollab?.name || editingTask?.assigneeName || assigneeEmail
      : '';

    onSave({
      id: editingTask?.id,
      title: trimmedTitle,
      notes: form.notes.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      priority: form.priority,
      status: form.status,
      assigneeName,
      assigneeEmail,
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
            {editingTask ? 'Edit Task' : 'New Task'}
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
              autoFocus
              aria-describedby={error ? errorId : undefined}
            />
          </div>

          <div className="field">
            <label htmlFor={notesInputId} className="field-label">
              Notes <span className="optional-mark">(optional)</span>
            </label>
            <textarea
              id={notesInputId}
              className="field-textarea"
              rows={3}
              placeholder="Add links, context, or details..."
              value={form.notes}
              onChange={handleChange('notes')}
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
              />
            </div>
          </div>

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

          <div className="field">
            <label htmlFor={assigneeId} className="field-label">
              Assign To <span className="optional-mark">(optional)</span>
            </label>
            <select
              id={assigneeId}
              className="field-select"
              value={form.assigneeEmail}
              onChange={handleChange('assigneeEmail')}
              disabled={!canEditAssignee}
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
          </div>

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
            {editingTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
