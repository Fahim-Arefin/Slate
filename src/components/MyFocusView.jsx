import { useMemo } from 'react';
import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  Folder,
  PlayCircle,
  Target,
  Users,
} from 'lucide-react';
import { formatShortDate, getTodayISO } from '../utils/dates';

const PRIORITY_LABELS = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

function sortFocusTasks(list) {
  return [...list].sort((a, b) => {
    const aEnd = a.endDate || '9999-12-31';
    const bEnd = b.endDate || '9999-12-31';
    if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);

    const aPrio = PRIORITY_RANK[a.priority] ?? 1;
    const bPrio = PRIORITY_RANK[b.priority] ?? 1;
    if (aPrio !== bPrio) return aPrio - bPrio;

    return (a.title || '').localeCompare(b.title || '');
  });
}

export default function MyFocusView({
  allTasks = [],
  projectsById = {},
  subtasksByTaskId = {},
  currentUserId,
  currentUserEmail,
  todayISO: todayISOProp,
  onEditTask,
  onToggleDone,
}) {
  const todayISO = todayISOProp || getTodayISO();
  const normalizedEmail = (currentUserEmail || '').trim().toLowerCase();

  const sections = useMemo(() => {
    const relevant = allTasks.filter((task) => {
      if (!task || task.status === 'done') return false;
      const isMine = currentUserId && task.userId === currentUserId;
      const isAssignedToMe =
        normalizedEmail &&
        typeof task.assigneeEmail === 'string' &&
        task.assigneeEmail.trim().toLowerCase() === normalizedEmail;
      return Boolean(isMine || isAssignedToMe);
    });

    const blocked = [];
    const overdue = [];
    const today = [];
    const inProgress = [];

    for (const task of relevant) {
      const isOverdue = Boolean(task.endDate && task.endDate < todayISO);
      const isDueOrStartingToday =
        !isOverdue && (task.endDate === todayISO || task.startDate === todayISO);

      if (task.isBlocked) {
        blocked.push(task);
      } else if (isOverdue) {
        overdue.push(task);
      } else if (isDueOrStartingToday) {
        today.push(task);
      } else if (task.status === 'in_progress') {
        inProgress.push(task);
      }
    }

    return [
      {
        key: 'blocked',
        title: 'Blocked',
        icon: Ban,
        tone: 'blocked',
        items: sortFocusTasks(blocked),
      },
      {
        key: 'overdue',
        title: 'Overdue',
        icon: AlertCircle,
        tone: 'overdue',
        items: sortFocusTasks(overdue),
      },
      {
        key: 'today',
        title: 'Due / Starting Today',
        icon: Clock,
        tone: 'today',
        items: sortFocusTasks(today),
      },
      {
        key: 'in_progress',
        title: 'In Progress',
        icon: PlayCircle,
        tone: 'progress',
        items: sortFocusTasks(inProgress),
      },
    ];
  }, [allTasks, currentUserId, normalizedEmail, todayISO]);

  const totalCount = sections.reduce((sum, s) => sum + s.items.length, 0);

  return (
    <section className="v2-focus-view" aria-label="My Focus view">
      <div className="project-context-bar" role="region" aria-label="My Focus summary">
        <div className="project-context-title">
          <Target size={16} aria-hidden="true" />
          <h1 className="project-context-name">My Focus</h1>
          <span className="project-role-pill">
            {totalCount} {totalCount === 1 ? 'task' : 'tasks'}
          </span>
        </div>
        <span className="project-context-owner">
          Actionable tasks across your projects and collaborations
        </span>
      </div>

      <div className="v2-unified-panel">
        {totalCount === 0 ? (
          <div className="v2-empty-state">
            <CheckCircle2 size={28} className="v2-empty-icon" aria-hidden="true" />
            <p className="v2-empty-title">You&apos;re all caught up!</p>
            <p className="v2-empty-desc">
              No overdue, due today, in-progress, or blocked tasks right now.
            </p>
          </div>
        ) : (
          <div className="v2-focus-sections">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <div
                key={section.key}
                className={`v2-focus-section v2-focus-section--${section.tone}`}
              >
                <div className="v2-focus-section-header">
                  <div className="v2-focus-section-title-wrap">
                    <Icon size={16} aria-hidden="true" />
                    <h3 className="v2-focus-section-title">{section.title}</h3>
                  </div>
                  <span className="v2-focus-section-count">{section.items.length}</span>
                </div>

                {section.items.length === 0 ? (
                  <p className="v2-focus-section-empty">Nothing here right now.</p>
                ) : (
                  <ul className="v2-focus-list">
                    {section.items.map((task) => {
                      const project = task.projectId ? projectsById[task.projectId] : null;
                      const projectName = project?.name || 'General';
                      const isCollab = Boolean(
                        currentUserId && task.userId && task.userId !== currentUserId
                      );
                      const subtasks = subtasksByTaskId[task.id] || task.subtasks || [];
                      const completedSubtasks = subtasks.filter((s) => s.isCompleted).length;
                      const endLabel = formatShortDate(task.endDate, todayISO);
                      const startLabel = formatShortDate(task.startDate, todayISO);
                      const dateText = endLabel
                        ? endLabel
                        : startLabel
                          ? `Starts ${startLabel}`
                          : '';

                      return (
                        <li
                          key={`${section.key}-${task.id}`}
                          className="v2-focus-row"
                          onClick={(event) => {
                            if (event.target.closest('button')) return;
                            onEditTask?.(task);
                          }}
                        >
                          <button
                            type="button"
                            className="card-icon-btn card-complete-btn"
                            onClick={(event) => {
                              event.stopPropagation();
                              onToggleDone?.(task);
                            }}
                            aria-label={`Mark "${task.title}" as Done`}
                            title="Mark as Done"
                          >
                            <Check size={14} aria-hidden="true" />
                          </button>

                          <div className="v2-focus-row-main">
                            <div className="v2-focus-row-top">
                              <button
                                type="button"
                                className="v2-focus-row-title"
                                onClick={() => onEditTask?.(task)}
                              >
                                {task.title}
                              </button>

                              <span className="v2-project-pill">
                                <Folder size={11} aria-hidden="true" />
                                <span>{projectName}</span>
                              </span>

                              {isCollab && (
                                <span className="v2-collab-pill" title="Shared collaboration task">
                                  <Users size={11} aria-hidden="true" />
                                  <span>Collab</span>
                                </span>
                              )}
                            </div>

                            {task.isBlocked && task.blockedReason && (
                              <p className="v2-focus-blocked-reason">
                                Blocked: {task.blockedReason}
                              </p>
                            )}
                          </div>

                          <div className="v2-focus-row-meta">
                            {subtasks.length > 0 && (
                              <span
                                className={`v2-checklist-pill${
                                  completedSubtasks === subtasks.length ? ' is-complete' : ''
                                }`}
                                title={`${completedSubtasks} of ${subtasks.length} subtasks completed`}
                              >
                                <CheckSquare size={11} aria-hidden="true" />
                                {completedSubtasks}/{subtasks.length}
                              </span>
                            )}

                            <span
                              className={`badge badge-priority badge-priority--${
                                task.priority || 'medium'
                              }`}
                            >
                              <span className="priority-dot" aria-hidden="true" />
                              {PRIORITY_LABELS[task.priority] ?? 'Medium'}
                            </span>

                            {dateText && (
                              <span
                                className={`v2-focus-date${
                                  section.key === 'overdue'
                                    ? ' is-overdue'
                                    : section.key === 'today'
                                      ? ' is-due-today'
                                      : ''
                                }`}
                              >
                                <Calendar size={12} aria-hidden="true" />
                                <span>{dateText}</span>
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
          </div>
        )}
      </div>
    </section>
  );
}
