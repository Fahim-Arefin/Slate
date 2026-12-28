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
  StickyNote,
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
  isDragging = false,
  isOverlay = false,
  onPointerDown,
  onEdit,
  onDelete,
  onStatusChange,
  onToggleDone,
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

  const handleCardClick = (event) => {
    if (isOverlay) return;
    if (event.target.closest('button, select, input, a')) return;
    onEdit(task);
  };

  const handleOpenTarget = (event, options) => {
    event.stopPropagation();
    if (isOverlay) return;
    onEdit(task, options);
  };

  const handleToggleDone = (event) => {
    event.stopPropagation();
    if (isOverlay) return;
    if (onToggleDone) {
      onToggleDone(task);
    } else {
      onStatusChange(task.id, isDone ? 'todo' : 'done');
    }
  };

  const reopenTargetLabel =
    task.previousStatus === 'in_progress'
      ? 'Reopen task (back to In Progress)'
      : 'Reopen task (back to To Do)';

  return (
    <article
      className={`task-card ${cardStateClass}${isDragging ? ' is-dragging' : ''}${isOverlay ? ' task-card--overlay' : ''}`}
      data-task-id={isOverlay ? undefined : task.id}
      onPointerDown={isOverlay ? undefined : onPointerDown}
      onClick={isOverlay ? undefined : handleCardClick}
      aria-hidden={isOverlay ? 'true' : undefined}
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
            title={isDone ? reopenTargetLabel : 'Mark as Done'}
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
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="v2-tag-pill v2-tag-pill--more task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'plan', section: 'tags' })}
              title={`${tags.slice(3).map((t) => `#${t}`).join(', ')} — Open Tags`}
              aria-label={`${extraTagCount} more ${extraTagCount === 1 ? 'tag' : 'tags'}. Open Tags in People & Plan`}
            >
              +{extraTagCount}
            </button>
          )}
        </div>
      )}

      <div className="task-meta-row">
        <div className="task-date-wrap">
          {dateDisplay ? (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className={`task-dates task-meta-chip-btn ${
                deadlineState === 'overdue'
                  ? 'is-overdue'
                  : deadlineState === 'due_today'
                    ? 'is-due-today'
                    : ''
              }`}
              onClick={(event) => handleOpenTarget(event, { tab: 'overview', section: 'dates' })}
              title={`${dateDisplay} — Jump to Dates`}
              aria-label={`${dateDisplay}. Jump to Dates in Overview tab`}
            >
              <Calendar size={13} aria-hidden="true" />
              <span>{dateDisplay}</span>
            </button>
          ) : (
            <span className="task-dates is-muted">No dates</span>
          )}

          {hasNotes && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'overview', section: 'notes' })}
              title={`${task.notes.trim().slice(0, 140)} — Jump to Notes`}
              aria-label="Has instructions. Jump to Notes in Overview tab"
            >
              <FileText size={13} aria-hidden="true" />
            </button>
          )}

          {recurrenceLabel && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator v2-meta-chip task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'plan', section: 'recurrence' })}
              title={`${recurrenceLabel} — Jump to Recurrence`}
              aria-label={`${recurrenceLabel}. Jump to Recurrence in People & Plan tab`}
            >
              <Repeat size={12} aria-hidden="true" />
            </button>
          )}

          {hasCollabNote && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator note-indicator--collab task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'plan', section: 'collabNote' })}
              title={`Collaborator note: ${task.collaboratorNote.trim().slice(0, 140)} — Jump to Collaborator Note`}
              aria-label="Has collaborator note. Jump to Collaborator Note in People & Plan tab"
            >
              <StickyNote size={13} aria-hidden="true" />
            </button>
          )}

          {bulletCount > 0 && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator v2-meta-chip task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'bullets' })}
              title={`${bulletCount} bullet ${bulletCount === 1 ? 'point' : 'points'} — Open Bullet Points`}
              aria-label={`${bulletCount} bullet points. Open Bullet Points tab`}
            >
              <List size={12} aria-hidden="true" />
              <span>{bulletCount}</span>
            </button>
          )}

          {subtasks.length > 0 && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className={`v2-checklist-pill task-meta-chip-btn${
                completedSubtasks === subtasks.length ? ' is-complete' : ''
              }`}
              onClick={(event) => handleOpenTarget(event, { tab: 'checklist' })}
              title={`${completedSubtasks} of ${subtasks.length} subtasks completed — Open Checklist`}
              aria-label={`${completedSubtasks} of ${subtasks.length} checklist items. Open Checklist tab`}
            >
              <CheckSquare size={11} aria-hidden="true" />
              <span>
                {completedSubtasks}/{subtasks.length}
              </span>
            </button>
          )}

          {imageCount > 0 && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator v2-meta-chip task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'media' })}
              title={`${imageCount} ${imageCount === 1 ? 'image' : 'images'} attached — Open Media & Links`}
              aria-label={`${imageCount} attached images. Open Media & Links tab`}
            >
              <ImageIcon size={12} aria-hidden="true" />
              <span>{imageCount}</span>
            </button>
          )}

          {linkCount > 0 && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator v2-meta-chip task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'media' })}
              title={`${linkCount} reference ${linkCount === 1 ? 'link' : 'links'} — Open Media & Links`}
              aria-label={`${linkCount} reference links. Open Media & Links tab`}
            >
              <Link2 size={12} aria-hidden="true" />
              <span>{linkCount}</span>
            </button>
          )}

          {commentCount > 0 && (
            <button
              type="button"
              tabIndex={isOverlay ? -1 : undefined}
              className="note-indicator v2-meta-chip task-meta-chip-btn"
              onClick={(event) => handleOpenTarget(event, { tab: 'overview', openComments: true })}
              title={`${commentCount} ${commentCount === 1 ? 'comment' : 'comments'} — Open Comments`}
              aria-label={`${commentCount} comments. Open Comments`}
            >
              <MessageSquare size={12} aria-hidden="true" />
              <span>{commentCount}</span>
            </button>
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
