import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileEdit,
  FileText,
  Image as ImageIcon,
  Link2,
  List,
  MessageSquare,
  Pencil,
  Repeat,
  Trash2,
} from 'lucide-react';
import { formatShortDate, getTaskDeadlineState } from '../utils/dates';

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const RECURRENCE_LABELS = {
  daily: 'Repeats daily',
  weekdays: 'Repeats weekdays',
  weekly: 'Repeats weekly',
  monthly: 'Repeats monthly',
};

const STATUS_OPTIONS = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
];

export default function TaskCard({
  task,
  subtasks = [],
  commentCount = 0,
  profilesByEmail = {},
  hasDraft = false,
  currentUserId,
  todayISO,
  isDragging,
  dropPosition = null,
  onDragStart,
  onDragEnd,
  onEdit,
  onDelete,
  onStatusChange,
}) {
  const isOwner = !currentUserId || !task.userId || task.userId === currentUserId;
  const assigneeDisplay = task.assigneeName || task.assigneeEmail;
  const assigneeEmailKey = (task.assigneeEmail || '').trim().toLowerCase();
  const assigneeAvatarUrl = assigneeEmailKey ? profilesByEmail[assigneeEmailKey] || '' : '';
  const assigneeInitial = (assigneeDisplay?.trim()?.[0] || '?').toUpperCase();
  const deadlineState = getTaskDeadlineState(task, todayISO);
  const hasNotes = Boolean(task.notes && task.notes.trim());
  const hasCollabNote = Boolean(task.collaboratorNote && task.collaboratorNote.trim());
  const isDone = task.status === 'done';
  const isBlocked = Boolean(task.isBlocked && !isDone);
  const tags = Array.isArray(task.tags) ? task.tags : [];
  const visibleTags = tags.slice(0, 3);
  const extraTagCount = Math.max(0, tags.length - visibleTags.length);
  const completedSubtasks = subtasks.filter((s) => s.isCompleted).length;
  const bulletCount = Array.isArray(task.bulletPoints) ? task.bulletPoints.length : 0;
  const imageCount = Array.isArray(task.images) ? task.images.length : 0;
  const linkCount = Array.isArray(task.links) ? task.links.length : 0;
  const recurrenceLabel = RECURRENCE_LABELS[task.recurrenceRule] || '';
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

  const cardStateClass = isBlocked
    ? 'is-blocked'
    : deadlineState === 'overdue'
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
      data-task-id={task.id}
      draggable
      onDragStart={(event) => onDragStart(event, task.id)}
      onDragEnd={onDragEnd}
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

          {isBlocked && (
            <span
              className="badge v2-badge-blocked"
              title={task.blockedReason ? `Blocked: ${task.blockedReason}` : 'Task is blocked'}
            >
              <Ban size={11} aria-hidden="true" />
              Blocked
            </span>
          )}

          {hasDraft && (
            <span
              className="badge badge-draft"
              title="You have unsaved draft changes on this task"
            >
              <FileEdit size={11} aria-hidden="true" />
              Draft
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
              {assigneeAvatarUrl ? (
                <img src={assigneeAvatarUrl} alt="" className="v2-mini-avatar" />
              ) : (
                <span className="v2-mini-avatar-fallback" aria-hidden="true">
                  {assigneeInitial}
                </span>
              )}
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

      {visibleTags.length > 0 && (
        <div className="v2-tag-list" aria-label="Task tags">
          {visibleTags.map((tag) => (
            <span key={tag} className="v2-tag-pill">
              #{tag}
            </span>
          ))}
          {extraTagCount > 0 && (
            <span className="v2-tag-pill v2-tag-pill--more" title={tags.slice(3).map((t) => `#${t}`).join(', ')}>
              +{extraTagCount}
            </span>
          )}
        </div>
      )}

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

          {subtasks.length > 0 && (
            <span
              className={`v2-checklist-pill${
                completedSubtasks === subtasks.length ? ' is-complete' : ''
              }`}
              title={`${completedSubtasks} of ${subtasks.length} subtasks completed`}
            >
              <CheckSquare size={11} aria-hidden="true" />
              <span>
                {completedSubtasks}/{subtasks.length}
              </span>
            </span>
          )}

          {bulletCount > 0 && (
            <span
              className="note-indicator v2-meta-chip"
              title={`${bulletCount} bullet ${bulletCount === 1 ? 'point' : 'points'}`}
              aria-label={`${bulletCount} bullet points`}
            >
              <List size={12} aria-hidden="true" />
              <span>{bulletCount}</span>
            </span>
          )}

          {imageCount > 0 && (
            <span
              className="note-indicator v2-meta-chip"
              title={`${imageCount} ${imageCount === 1 ? 'image' : 'images'} attached`}
              aria-label={`${imageCount} attached images`}
            >
              <ImageIcon size={12} aria-hidden="true" />
              <span>{imageCount}</span>
            </span>
          )}

          {linkCount > 0 && (
            <span
              className="note-indicator v2-meta-chip"
              title={`${linkCount} reference ${linkCount === 1 ? 'link' : 'links'}`}
              aria-label={`${linkCount} reference links`}
            >
              <Link2 size={12} aria-hidden="true" />
              <span>{linkCount}</span>
            </span>
          )}

          {recurrenceLabel && (
            <span
              className="note-indicator v2-meta-chip"
              title={recurrenceLabel}
              aria-label={recurrenceLabel}
            >
              <Repeat size={12} aria-hidden="true" />
            </span>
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

          {commentCount > 0 && (
            <span
              className="note-indicator v2-meta-chip"
              title={`${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`}
              aria-label={`${commentCount} comments`}
            >
              <MessageSquare size={12} aria-hidden="true" />
              <span>{commentCount}</span>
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
          className="status-select status-select--touch-only"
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
