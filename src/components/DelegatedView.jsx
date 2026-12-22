import { useMemo } from 'react';
import {
  AlertCircle,
  Ban,
  Calendar,
  CheckCircle2,
  Folder,
  PlayCircle,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatShortDate, getTaskDeadlineState, getTodayISO } from '../utils/dates';

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

function sortDelegatedTasks(tasks, todayISO) {
  return [...tasks].sort((a, b) => {
    const aDone = a.status === 'done' ? 1 : 0;
    const bDone = b.status === 'done' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aBlocked = a.isBlocked ? 0 : 1;
    const bBlocked = b.isBlocked ? 0 : 1;
    if (aBlocked !== bBlocked) return aBlocked - bBlocked;

    const aOverdue = getTaskDeadlineState(a, todayISO) === 'overdue' ? 0 : 1;
    const bOverdue = getTaskDeadlineState(b, todayISO) === 'overdue' ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;

    const aEnd = a.endDate || '9999-12-31';
    const bEnd = b.endDate || '9999-12-31';
    if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);

    return (a.title || '').localeCompare(b.title || '');
  });
}

export default function DelegatedView({
  allTasks = [],
  projectsById = {},
  profilesByEmail = {},
  currentUserId,
  todayISO: todayISOProp,
  onEditTask,
  onSelectProject,
}) {
  const todayISO = todayISOProp || getTodayISO();

  const groups = useMemo(() => {
    const byEmail = new Map();

    for (const task of allTasks) {
      if (!task || !currentUserId || task.userId !== currentUserId) continue;
      const email = typeof task.assigneeEmail === 'string' ? task.assigneeEmail.trim().toLowerCase() : '';
      if (!email) continue;

      if (!byEmail.has(email)) {
        byEmail.set(email, {
          email,
          name: task.assigneeName?.trim() || '',
          tasks: [],
          openCount: 0,
          inProgressCount: 0,
          doneCount: 0,
          overdueCount: 0,
          blockedCount: 0,
        });
      }

      const group = byEmail.get(email);
      if (!group.name && task.assigneeName?.trim()) {
        group.name = task.assigneeName.trim();
      }
      group.tasks.push(task);

      if (task.status === 'done') {
        group.doneCount += 1;
      } else {
        group.openCount += 1;
        if (task.status === 'in_progress') group.inProgressCount += 1;
        if (task.isBlocked) group.blockedCount += 1;
        if (getTaskDeadlineState(task, todayISO) === 'overdue') {
          group.overdueCount += 1;
        }
      }
    }

    return [...byEmail.values()]
      .map((group) => ({
        ...group,
        displayName: group.name || group.email.split('@')[0],
        tasks: sortDelegatedTasks(group.tasks, todayISO),
      }))
      .sort((a, b) => {
        if (b.overdueCount !== a.overdueCount) return b.overdueCount - a.overdueCount;
        if (b.openCount !== a.openCount) return b.openCount - a.openCount;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [allTasks, currentUserId, todayISO]);

  return (
    <section className="v2-delegated-view" aria-label="Delegated workload view">
      <div className="project-context-bar" role="region" aria-label="Delegated tasks summary">
        <div className="project-context-title">
          <UserCheck size={16} aria-hidden="true" />
          <h1 className="project-context-name">Delegated</h1>
          <span className="project-role-pill">
            {groups.length} {groups.length === 1 ? 'collaborator' : 'collaborators'}
          </span>
        </div>
        <span className="project-context-owner">
          Track workload and progress across tasks you&apos;ve assigned to collaborators
        </span>
      </div>

      <div className="v2-unified-panel">
        {groups.length === 0 ? (
          <div className="v2-empty-state">
            <Users size={28} className="v2-empty-icon" aria-hidden="true" />
            <p className="v2-empty-title">No delegated tasks yet</p>
            <p className="v2-empty-desc">
              Assign tasks in your projects to collaborators to monitor their workload here.
            </p>
          </div>
        ) : (
          <div className="v2-delegated-grid">
            {groups.map((group) => {
              const avatarUrl = profilesByEmail[group.email] || '';
              const initial = (group.displayName?.trim()?.[0] || group.email?.[0] || '?').toUpperCase();
              return (
              <article key={group.email} className="v2-delegated-card">
                <header className="v2-delegated-card-header">
                  <div className="v2-delegated-person">
                    <span className="v2-delegated-avatar" aria-hidden="true">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="" className="header-avatar-img" />
                      ) : (
                        <span className="v2-mini-avatar-fallback">{initial}</span>
                      )}
                    </span>
                    <div className="v2-delegated-identity">
                      <h3 className="v2-delegated-name">{group.displayName}</h3>
                      <p className="v2-delegated-email">{group.email}</p>
                    </div>
                  </div>

                <div className="v2-delegated-stats">
                  <span className="v2-stat-chip" title="Open tasks">
                    Open <strong>{group.openCount}</strong>
                  </span>
                  <span className="v2-stat-chip v2-stat-chip--progress" title="In Progress">
                    <PlayCircle size={11} aria-hidden="true" />
                    <strong>{group.inProgressCount}</strong>
                  </span>
                  <span className="v2-stat-chip v2-stat-chip--done" title="Completed">
                    <CheckCircle2 size={11} aria-hidden="true" />
                    <strong>{group.doneCount}</strong>
                  </span>
                  {group.overdueCount > 0 && (
                    <span className="v2-stat-chip v2-stat-chip--overdue" title="Overdue">
                      <AlertCircle size={11} aria-hidden="true" />
                      <strong>{group.overdueCount}</strong>
                    </span>
                  )}
                  {group.blockedCount > 0 && (
                    <span className="v2-stat-chip v2-stat-chip--blocked" title="Blocked">
                      <Ban size={11} aria-hidden="true" />
                      <strong>{group.blockedCount}</strong>
                    </span>
                  )}
                </div>
              </header>

              <ul className="v2-delegated-task-list">
                {group.tasks.map((task) => {
                  const project = task.projectId ? projectsById[task.projectId] : null;
                  const projectName = project?.name || 'General';
                  const isDone = task.status === 'done';
                  const deadlineState = getTaskDeadlineState(task, todayISO);
                  const endLabel = formatShortDate(task.endDate, todayISO);

                  return (
                    <li
                      key={task.id}
                      className={`v2-delegated-task-row${isDone ? ' is-done' : ''}${
                        task.isBlocked && !isDone ? ' is-blocked' : ''
                      }`}
                      onClick={(event) => {
                        if (event.target.closest('button')) return;
                        onEditTask?.(task);
                      }}
                    >
                      <div className="v2-delegated-task-main">
                        <button
                          type="button"
                          className="v2-delegated-task-title"
                          onClick={() => onEditTask?.(task)}
                        >
                          {task.title}
                        </button>

                        <div className="v2-delegated-task-pills">
                          <button
                            type="button"
                            className="v2-project-pill v2-project-pill--clickable"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (task.projectId) {
                                onSelectProject?.(task.projectId);
                              }
                            }}
                            title={`Jump to project ${projectName}`}
                          >
                            <Folder size={11} aria-hidden="true" />
                            <span>{projectName}</span>
                          </button>

                          <span
                            className={`v2-status-badge v2-status-badge--${task.status || 'todo'}`}
                          >
                            <span className="v2-status-dot" aria-hidden="true" />
                            {STATUS_LABELS[task.status] ?? 'To Do'}
                          </span>

                          {task.isBlocked && !isDone && (
                            <span
                              className="v2-badge-blocked"
                              title={task.blockedReason || 'Blocked'}
                            >
                              <Ban size={11} aria-hidden="true" />
                              Blocked
                            </span>
                          )}
                        </div>
                      </div>

                      {endLabel && (
                        <span
                          className={`v2-delegated-due${
                            deadlineState === 'overdue'
                              ? ' is-overdue'
                              : deadlineState === 'due_today'
                                ? ' is-due-today'
                                : ''
                          }`}
                        >
                          <Calendar size={12} aria-hidden="true" />
                          <span>{endLabel}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
