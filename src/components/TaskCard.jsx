import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Pencil,
  Trash2,
  User,
} from 'lucide-react';
import { formatShortDate, getTaskDeadlineState } from '../utils/dates';

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
];

export default function TaskCard({
  task,
  currentUserId,
  todayISO,
  isDragging,
  dropPosition = null,
  onDragStart,
  onDragEnd,
  onDragOverCard,
  onDropOnCard,
  onEdit,
  onDelete,
  onStatusChange,
}) {
  const isOwner = !currentUserId || !task.userId || task.userId === currentUserId;
  const assigneeDisplay = task.assigneeName || task.assigneeEmail;
  const deadlineState = getTaskDeadlineState(task, todayISO);
  const hasNotes = Boolean(task.notes && task.notes.trim());
  const hasCollabNote = Boolean(task.collaboratorNote && task.collaboratorNote.trim());
  const isDone = task.status === 'done';
  const startLabel = formatShortDate(task.startDate, todayISO);
  const endLabel = formatShortDate(task.endDate, todayISO);

  let dateDisplay = '';
  if (startLabel && endLabel) {
    dateDisplay = startLabel === endLabel ? endLabel : `${startLabel} → ${endLabel}`;
  } else if (endLabel) {
    dateDisplay = `Due ${endLabel}`;
  } else if (startLabel) {
    dateDisplay = `Starts ${startLabel}`;
  }

  const cardStateClass =
    deadlineState === 'overdue'
      ? 'card--overdue'
      : deadlineState === 'due_today'
        ? 'card--due-today'
        : isDone
          ? 'card--done'
          : '';

  const dropClass =
    dropPosition === 'before'
      ? 'is-drop-before'
      : dropPosition === 'after'
        ? 'is-drop-after'
        : '';

  const handleCardClick = (event) => {
    if (event.target.closest('button, select, input, a')) return;
    onEdit(task);
  };

  const handleToggleDone = (event) => {
    event.stopPropagation();
    onStatusChange(task.id, isDone ? 'todo' : 'done');
  };

  return (
    <article
      className={`task-card ${cardStateClass} ${isDragging ? 'is-dragging' : ''} ${dropClass}`}
      draggable
      onDragStart={(event) => onDragStart(event, task.id)}
      onDragEnd={onDragEnd}
      onDragOver={(event) => onDragOverCard?.(event, task)}
      onDrop={(event) => onDropOnCard?.(event, task)}
      onClick={handleCardClick}
    >
      <div className="task-card-top">
        <div className="task-badges">
          {isDone ? (
            <span className="badge badge-completed">
              <CheckCircle2 size={12} aria-hidden="true" />
              Completed
            </span>
          ) : (
            <span className={`badge badge-priority badge-priority--${task.priority}`}>
              <span className="priority-dot" aria-hidden="true" />
              {PRIORITY_LABELS[task.priority] ?? 'Medium'}
            </span>
          )}

          {deadlineState === 'overdue' && (
            <span className="badge badge-overdue">
              <AlertCircle size={12} aria-hidden="true" />
              Overdue
            </span>
          )}

          {deadlineState === 'due_today' && (
            <span className="badge badge-due-today">
              <Clock size={12} aria-hidden="true" />
              Due Today
            </span>
          )}

          {assigneeDisplay && (
            <span
              className={`badge ${isOwner ? 'badge-assignee' : 'badge-shared'}`}
              title={
                isOwner
                  ? `Assigned to ${assigneeDisplay} (${task.assigneeEmail})`
                  : 'Shared with you'
              }
            >
              <User size={11} aria-hidden="true" />
              <span>{isOwner ? assigneeDisplay : 'Assigned to you'}</span>
            </span>
          )}
        </div>

        <div className="task-card-actions">
          <button
            type="button"
            className={`card-icon-btn card-complete-btn${isDone ? ' is-done' : ''}`}
            onClick={handleToggleDone}
            aria-label={isDone ? `Reopen "${task.title}"` : `Mark "${task.title}" as Done`}
            title={isDone ? 'Reopen task' : 'Mark as Done'}
          >
            <Check size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => onEdit(task)}
            aria-label={isOwner ? `Edit "${task.title}"` : `View "${task.title}"`}
            title={isOwner ? 'Edit task' : 'View task & update note'}
          >
            <Pencil size={14} aria-hidden="true" />
          </button>
          {isOwner && (
            <button
              type="button"
              className="card-icon-btn card-icon-btn--danger"
              onClick={() => onDelete(task)}
              aria-label={`Delete "${task.title}"`}
              title="Delete task"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <h3 className="task-title">{task.title}</h3>

      <div className="task-meta-row">
        <div className="task-date-wrap">
          {dateDisplay ? (
            <span
              className={`task-dates ${
                deadlineState === 'overdue'
                  ? 'is-overdue'
                  : deadlineState === 'due_today'
                    ? 'is-due-today'
                    : ''
              }`}
            >
              <Calendar size={13} aria-hidden="true" />
              <span>{dateDisplay}</span>
            </span>
          ) : (
            <span className="task-dates is-muted">No dates</span>
          )}

          {hasNotes && (
            <span
              className="note-indicator"
              title={task.notes.trim().slice(0, 140)}
              aria-label="Has instructions"
            >
              <FileText size={13} aria-hidden="true" />
            </span>
          )}

          {hasCollabNote && (
            <span
              className="note-indicator note-indicator--collab"
              title={`Collaborator note: ${task.collaboratorNote.trim().slice(0, 140)}`}
              aria-label="Has collaborator note"
            >
              <MessageSquare size={13} aria-hidden="true" />
            </span>
          )}
        </div>

        <select
          className="status-select"
          value={task.status}
          aria-label={`Status for "${task.title}"`}
          onChange={(event) => onStatusChange(task.id, event.target.value)}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}
