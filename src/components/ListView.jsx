import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  FileEdit,
  List,
  MessageSquare,
  Pencil,
  Trash2,
} from 'lucide-react';
import { formatShortDate, getTaskDeadlineState, getTodayISO } from '../utils/dates';

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

export default function ListView({
  tasks = [],
  subtasksByTaskId = {},
  commentCountByTaskId = {},
  profilesByEmail = {},
  draftTaskIds = null,
  todayISO: todayISOProp,
  onEditTask,
  onToggleDone,
  onDeleteTask,
  currentUserId,
  readOnly = false,
}) {
  const todayISO = todayISOProp || getTodayISO();

  if (tasks.length === 0) {
    return (
      <section className="v2-list-view" aria-label="Task list view">
        <div className="v2-empty-state">
          <p className="v2-empty-title">No tasks match your current view.</p>
          <p className="v2-empty-desc">Create a new task or adjust your filters to see items here.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="v2-list-view" aria-label="Task list view">
      <div className="v2-list-table-wrap">
        <table className="v2-list-table">
          <thead>
            <tr>
              <th className="v2-list-col-check" scope="col">
                <span className="visually-hidden">Complete</span>
              </th>
              <th className="v2-list-col-title" scope="col">Task</th>
              <th className="v2-list-col-status" scope="col">Status</th>
              <th className="v2-list-col-priority" scope="col">Priority</th>
              <th className="v2-list-col-assignee" scope="col">Assignee</th>
              <th className="v2-list-col-due" scope="col">Due Date</th>
              <th className="v2-list-col-actions" scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => {
              const isOwner = !currentUserId || !task.userId || task.userId === currentUserId;
              const isDone = task.status === 'done';
              const deadlineState = getTaskDeadlineState(task, todayISO);
              const subtasks = subtasksByTaskId[task.id] || task.subtasks || [];
              const completedSubtasks = subtasks.filter((s) => s.isCompleted).length;
              const bulletCount = Array.isArray(task.bulletPoints) ? task.bulletPoints.length : 0;
              const tags = Array.isArray(task.tags) ? task.tags : [];
              const assigneeDisplay = task.assigneeName || task.assigneeEmail || '';
              const assigneeEmailKey = (task.assigneeEmail || '').trim().toLowerCase();
              const assigneeAvatarUrl = assigneeEmailKey
                ? profilesByEmail[assigneeEmailKey] || ''
                : '';
              const assigneeInitial = (assigneeDisplay.trim()[0] || '?').toUpperCase();
              const endLabel = formatShortDate(task.endDate, todayISO);
              const startLabel = formatShortDate(task.startDate, todayISO);

              let dateText = '—';
              if (endLabel) {
                dateText = endLabel;
              } else if (startLabel) {
                dateText = `Starts ${startLabel}`;
              }

              const rowClasses = [
                'v2-list-row',
                isDone ? 'is-done' : '',
                task.isBlocked && !isDone ? 'is-blocked' : '',
                deadlineState === 'overdue' ? 'is-overdue' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <tr
                  key={task.id}
                  className={rowClasses}
                  onClick={(event) => {
                    if (event.target.closest('button, a, input, select')) return;
                    onEditTask?.(task);
                  }}
                >
                  <td className="v2-list-cell-check">
                    <button
                      type="button"
                      className={`card-icon-btn card-complete-btn${isDone ? ' is-done' : ''}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleDone?.(task);
                      }}
                      disabled={readOnly}
                      aria-label={isDone ? `Reopen "${task.title}"` : `Mark "${task.title}" as Done`}
                      title={isDone ? 'Reopen task' : 'Mark as Done'}
                    >
                      <Check size={14} aria-hidden="true" />
                    </button>
                  </td>

                  <td className="v2-list-cell-title">
                    <div className="v2-list-title-main">
                      <button
                        type="button"
                        className="v2-list-title-btn"
                        onClick={() => onEditTask?.(task)}
                      >
                        {task.title}
                      </button>
                      {draftTaskIds?.has(task.id) && (
                        <span
                          className="badge badge-draft"
                          title="You have unsaved draft changes on this task"
                        >
                          <FileEdit size={11} aria-hidden="true" />
                          Draft
                        </span>
                      )}

                      <div className="v2-list-inline-pills">
                        {task.isBlocked && !isDone && (
                          <button
                            type="button"
                            className="v2-badge-blocked task-meta-chip-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEditTask?.(task, { tab: 'plan', section: 'blocked' });
                            }}
                            title={`${task.blockedReason || 'Task is blocked'} — Open People & Plan`}
                            aria-label="Task is blocked. Open People & Plan tab"
                          >
                            <Ban size={11} aria-hidden="true" />
                            Blocked
                          </button>
                        )}

                        {bulletCount > 0 && (
                          <button
                            type="button"
                            className="note-indicator v2-meta-chip task-meta-chip-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEditTask?.(task, { tab: 'bullets' });
                            }}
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
                            className={`v2-checklist-pill task-meta-chip-btn${
                              completedSubtasks === subtasks.length ? ' is-complete' : ''
                            }`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onEditTask?.(task, { tab: 'checklist' });
                            }}
                            title={`${completedSubtasks} of ${subtasks.length} subtasks completed — Open Checklist`}
                            aria-label={`${completedSubtasks} of ${subtasks.length} checklist items. Open Checklist tab`}
                          >
                            <CheckSquare size={11} aria-hidden="true" />
                            {completedSubtasks}/{subtasks.length}
                          </button>
                        )}

                        {(commentCountByTaskId[task.id] || 0) > 0 && (
                          <button
                            type="button"
                            className="note-indicator v2-meta-chip task-meta-chip-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEditTask?.(task, { tab: 'overview', openComments: true });
                            }}
                            title={`${commentCountByTaskId[task.id]} ${
                              commentCountByTaskId[task.id] === 1 ? 'comment' : 'comments'
                            } — Open Comments`}
                            aria-label={`${commentCountByTaskId[task.id]} comments. Open Comments`}
                          >
                            <MessageSquare size={12} aria-hidden="true" />
                            <span>{commentCountByTaskId[task.id]}</span>
                          </button>
                        )}

                        {tags.map((tag) => (
                          <span key={tag} className="v2-tag-pill">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </td>

                  <td className="v2-list-cell-status" data-label="Status">
                    <span className={`v2-status-badge v2-status-badge--${task.status || 'todo'}`}>
                      <span className="v2-status-dot" aria-hidden="true" />
                      {STATUS_LABELS[task.status] ?? 'To Do'}
                    </span>
                  </td>

                  <td className="v2-list-cell-priority" data-label="Priority">
                    <span className={`badge badge-priority badge-priority--${task.priority || 'medium'}`}>
                      <span className="priority-dot" aria-hidden="true" />
                      {PRIORITY_LABELS[task.priority] ?? 'Medium'}
                    </span>
                  </td>

                  <td className="v2-list-cell-assignee" data-label="Assignee">
                    {assigneeDisplay ? (
                      <span
                        className="v2-list-assignee"
                        title={task.assigneeEmail ? `${assigneeDisplay} (${task.assigneeEmail})` : assigneeDisplay}
                      >
                        {assigneeAvatarUrl ? (
                          <img src={assigneeAvatarUrl} alt="" className="v2-mini-avatar" />
                        ) : (
                          <span className="v2-mini-avatar-fallback" aria-hidden="true">
                            {assigneeInitial}
                          </span>
                        )}
                        <span>{assigneeDisplay}</span>
                      </span>
                    ) : (
                      <span className="v2-text-muted">—</span>
                    )}
                  </td>

                  <td className="v2-list-cell-due" data-label="Due Date">
                    <span
                      className={`v2-list-due ${
                        deadlineState === 'overdue'
                          ? 'is-overdue'
                          : deadlineState === 'due_today'
                            ? 'is-due-today'
                            : dateText === '—'
                              ? 'is-muted'
                              : ''
                      }`}
                    >
                      {deadlineState === 'overdue' ? (
                        <AlertCircle size={12} aria-hidden="true" />
                      ) : deadlineState === 'due_today' ? (
                        <Clock size={12} aria-hidden="true" />
                      ) : dateText !== '—' ? (
                        <Calendar size={12} aria-hidden="true" />
                      ) : null}
                      <span>{dateText}</span>
                    </span>
                  </td>

                  <td className="v2-list-cell-actions">
                    <div className="v2-list-actions">
                      <button
                        type="button"
                        className="card-icon-btn"
                        onClick={() => onEditTask?.(task)}
                        aria-label={isOwner ? `Edit "${task.title}"` : `View "${task.title}"`}
                        title={isOwner ? 'Edit task' : 'View task'}
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </button>

                      {!readOnly && isOwner && (
                        <button
                          type="button"
                          className="card-icon-btn card-icon-btn--danger"
                          onClick={() => onDeleteTask?.(task)}
                          aria-label={`Delete "${task.title}"`}
                          title="Delete task"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
