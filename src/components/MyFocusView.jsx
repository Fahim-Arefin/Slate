import { useEffect, useMemo, useState } from 'react';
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
import CustomSelect from './CustomSelect';

const FOCUS_PROJECT_FILTER_KEY = 'slate-focus-project-filter';
const GENERAL_PROJECT_KEY = '__general__';

function readStoredFocusProjectFilter() {
  if (typeof window === 'undefined') return 'all';
  try {
    const val = window.localStorage.getItem(FOCUS_PROJECT_FILTER_KEY);
    return val && val.trim() ? val.trim() : 'all';
  } catch {
    return 'all';
  }
}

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
  ownedProjects = [],
  collabProjects = [],
  defaultOwnedProjectId = null,
  projectsById = {},
  subtasksByTaskId = {},
  currentUserId,
  currentUserEmail,
  todayISO: todayISOProp,
  onEditTask,
  onToggleDone,
  prayerStrip = null,
}) {
  const todayISO = todayISOProp || getTodayISO();
  const normalizedEmail = (currentUserEmail || '').trim().toLowerCase();
  const [selectedProjectId, setSelectedProjectId] = useState(readStoredFocusProjectFilter);

  const resolveTaskProjectId = (task) => {
    if (task?.projectId) return task.projectId;
    if (currentUserId && task?.userId === currentUserId && defaultOwnedProjectId) {
      return defaultOwnedProjectId;
    }
    return GENERAL_PROJECT_KEY;
  };

  const allFocusItems = useMemo(() => {
    const items = [];
    for (const task of allTasks) {
      if (!task || task.status === 'done') continue;
      const isMine = currentUserId && task.userId === currentUserId;
      const isAssignedToMe =
        normalizedEmail &&
        typeof task.assigneeEmail === 'string' &&
        task.assigneeEmail.trim().toLowerCase() === normalizedEmail;
      if (!isMine && !isAssignedToMe) continue;

      const isOverdue = Boolean(task.endDate && task.endDate < todayISO);
      const isDueOrStartingToday =
        !isOverdue && (task.endDate === todayISO || task.startDate === todayISO);

      let bucket = null;
      if (task.isBlocked) {
        bucket = 'blocked';
      } else if (isOverdue) {
        bucket = 'overdue';
      } else if (isDueOrStartingToday) {
        bucket = 'today';
      } else if (task.status === 'in_progress') {
        bucket = 'in_progress';
      }

      if (bucket) {
        items.push({ task, bucket });
      }
    }
    return items;
  }, [allTasks, currentUserId, normalizedEmail, todayISO]);

  const projectOptions = useMemo(() => {
    const countByProject = {};
    for (const { task } of allFocusItems) {
      const pid = resolveTaskProjectId(task);
      countByProject[pid] = (countByProject[pid] || 0) + 1;
    }

    const formatCount = (n) => `${n} ${n === 1 ? 'task' : 'tasks'}`;
    const options = [
      {
        value: 'all',
        label: 'All Projects',
        meta: formatCount(allFocusItems.length),
      },
    ];
    const seen = new Set(['all']);

    for (const p of ownedProjects) {
      if (!p?.id || seen.has(p.id)) continue;
      seen.add(p.id);
      options.push({
        value: p.id,
        label: p.name,
        meta: formatCount(countByProject[p.id] || 0),
      });
    }

    for (const p of collabProjects) {
      if (!p?.id || seen.has(p.id)) continue;
      seen.add(p.id);
      options.push({
        value: p.id,
        label: p.name,
        meta: `Shared · ${formatCount(countByProject[p.id] || 0)}`,
      });
    }

    for (const [pid, count] of Object.entries(countByProject)) {
      if (seen.has(pid)) continue;
      seen.add(pid);
      const label =
        pid === GENERAL_PROJECT_KEY ? 'General' : projectsById[pid]?.name || 'Other Project';
      options.push({
        value: pid,
        label,
        meta: formatCount(count),
      });
    }

    return options;
  }, [allFocusItems, ownedProjects, collabProjects, projectsById, currentUserId, defaultOwnedProjectId]);

  const hasLoadedProjects = ownedProjects.length > 0 || collabProjects.length > 0;

  useEffect(() => {
    if (
      selectedProjectId !== 'all' &&
      hasLoadedProjects &&
      !projectOptions.some((opt) => opt.value === selectedProjectId)
    ) {
      setSelectedProjectId('all');
    }
  }, [selectedProjectId, hasLoadedProjects, projectOptions]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(FOCUS_PROJECT_FILTER_KEY, selectedProjectId);
    } catch {
      // Ignore storage errors.
    }
  }, [selectedProjectId]);

  const activeFilterValue = projectOptions.some((opt) => opt.value === selectedProjectId)
    ? selectedProjectId
    : 'all';
  const selectedProjectLabel =
    projectOptions.find((opt) => opt.value === activeFilterValue)?.label || 'All Projects';

  const sections = useMemo(() => {
    const blocked = [];
    const overdue = [];
    const today = [];
    const inProgress = [];

    for (const { task, bucket } of allFocusItems) {
      if (activeFilterValue !== 'all' && resolveTaskProjectId(task) !== activeFilterValue) {
        continue;
      }
      if (bucket === 'blocked') blocked.push(task);
      else if (bucket === 'overdue') overdue.push(task);
      else if (bucket === 'today') today.push(task);
      else if (bucket === 'in_progress') inProgress.push(task);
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
  }, [allFocusItems, activeFilterValue, currentUserId, defaultOwnedProjectId]);

  const totalCount = sections.reduce((sum, s) => sum + s.items.length, 0);

  return (
    <section className="v2-focus-view" aria-label="My Focus view">
      <div
        className="project-context-bar v2-focus-context-bar"
        role="region"
        aria-label="My Focus summary"
      >
        <div className="project-context-title">
          <Target size={16} aria-hidden="true" />
          <h1 className="project-context-name">My Focus</h1>
          <span className="project-role-pill">
            {totalCount} {totalCount === 1 ? 'task' : 'tasks'}
          </span>
        </div>

        <div className="v2-focus-header-right">
          <span className="project-context-owner">
            {activeFilterValue === 'all'
              ? 'Actionable tasks across your projects and collaborations'
              : `Filtered to ${selectedProjectLabel}`}
          </span>
          <div className="v2-focus-filter-wrap">
            <Folder size={14} className="v2-focus-filter-icon" aria-hidden="true" />
            <CustomSelect
              value={activeFilterValue}
              options={projectOptions}
              onChange={setSelectedProjectId}
              ariaLabel="Filter My Focus by project"
              className="v2-focus-project-select"
            />
          </div>
        </div>
      </div>

      {prayerStrip}

      <div className="v2-unified-panel">
        {totalCount === 0 ? (
          <div className="v2-empty-state">
            <CheckCircle2 size={28} className="v2-empty-icon" aria-hidden="true" />
            {activeFilterValue !== 'all' ? (
              <>
                <p className="v2-empty-title">No focus tasks in &ldquo;{selectedProjectLabel}&rdquo;</p>
                <p className="v2-empty-desc">
                  No overdue, due today, in-progress, or blocked tasks in this project right now.
                </p>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm v2-focus-reset-btn"
                  onClick={() => setSelectedProjectId('all')}
                >
                  Show All Projects
                </button>
              </>
            ) : (
              <>
                <p className="v2-empty-title">You&apos;re all caught up!</p>
                <p className="v2-empty-desc">
                  No overdue, due today, in-progress, or blocked tasks right now.
                </p>
              </>
            )}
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
