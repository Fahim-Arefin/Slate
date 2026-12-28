import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Folder,
  HardDrive,
  Layers,
  Mail,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  ACTION_META,
  describeActivity,
  formatRoleLabel,
  formatStorageSize,
} from '../../utils/adminTelemetry.js';
import {
  formatDateTime,
  formatShortDate,
  KpiSkeletonCard,
  SectionErrorCard,
  TableSkeleton,
  UserAvatarButton,
} from './adminShared.jsx';

function MiniTrendChart({ title, subtitle, series, dataKeyA, labelA, colorA, dataKeyB, labelB, colorB }) {
  const maxVal = useMemo(() => {
    let m = 1;
    for (const d of series) {
      const a = Number(d[dataKeyA] || 0);
      const b = dataKeyB ? Number(d[dataKeyB] || 0) : 0;
      if (a > m) m = a;
      if (b > m) m = b;
    }
    return m;
  }, [series, dataKeyA, dataKeyB]);

  const totalA = useMemo(() => series.reduce((s, d) => s + Number(d[dataKeyA] || 0), 0), [series, dataKeyA]);
  const totalB = useMemo(
    () => (dataKeyB ? series.reduce((s, d) => s + Number(d[dataKeyB] || 0), 0) : 0),
    [series, dataKeyB],
  );

  return (
    <div className="admin-trend-card">
      <div className="admin-trend-head">
        <div>
          <h3 className="admin-trend-title">{title}</h3>
          <span className="admin-trend-sub">{subtitle}</span>
        </div>
        <div className="admin-trend-totals">
          <span className="admin-trend-total" style={{ color: colorA }}>
            {totalA} {labelA}
          </span>
          {dataKeyB && (
            <span className="admin-trend-total" style={{ color: colorB }}>
              {totalB} {labelB}
            </span>
          )}
        </div>
      </div>
      <div className="admin-trend-bars" role="img" aria-label={`${title} bar chart`}>
        {series.map((d) => {
          const valA = Number(d[dataKeyA] || 0);
          const valB = dataKeyB ? Number(d[dataKeyB] || 0) : 0;
          const pctA = valA > 0 ? Math.max(6, Math.round((valA / maxVal) * 100)) : 2;
          const pctB = valB > 0 ? Math.max(6, Math.round((valB / maxVal) * 100)) : 2;
          const tip = dataKeyB
            ? `${d.date}: ${valA} ${labelA}, ${valB} ${labelB}`
            : `${d.date}: ${valA} ${labelA}`;
          return (
            <div key={d.date} className="admin-trend-col" title={tip}>
              <div className="admin-trend-col-bars">
                <span
                  className="admin-trend-bar"
                  style={{ height: `${pctA}%`, background: valA > 0 ? colorA : 'var(--border)' }}
                />
                {dataKeyB && (
                  <span
                    className="admin-trend-bar"
                    style={{ height: `${pctB}%`, background: valB > 0 ? colorB : 'var(--border)' }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="admin-trend-axis">
        <span>{series.length > 0 ? formatShortDate(series[0].date) : ''}</span>
        <span>{series.length > 0 ? formatShortDate(series[series.length - 1].date) : ''}</span>
      </div>
    </div>
  );
}

export default function AdminDashboardTab({
  usersSlice,
  projectsSlice,
  activitiesSlice,
  emailsSlice,
  storageSlice,
  summary,
  usersList,
  projectsList,
  activityLogs,
  emailStats,
  storageStats,
  emailQuotaTone,
  storageQuotaTone,
  completionPct,
  onSelectNav,
  onJumpToUsersFilter,
  onJumpToProjectsFilter,
  onJumpToUserActivities,
  onInspectUser,
  onPreviewAvatar,
  onRetrySlice,
}) {
  const [trendDays, setTrendDays] = useState(14);

  const priorityBreakdown = usersSlice.data?.priorityBreakdown || null;
  const trends = usersSlice.data?.trends || [];
  const visibleTrends = useMemo(() => trends.slice(-trendDays), [trends, trendDays]);

  const topUsers = useMemo(() => {
    return [...usersList]
      .sort((a, b) => b.tasksOwned + b.tasksAssigned - (a.tasksOwned + a.tasksAssigned))
      .slice(0, 6);
  }, [usersList]);

  const projectHealth = useMemo(() => {
    return [...projectsList]
      .sort((a, b) => (b.overdueCount || 0) - (a.overdueCount || 0) || (b.blockedCount || 0) - (a.blockedCount || 0) || (b.tasksCount || 0) - (a.tasksCount || 0))
      .slice(0, 6);
  }, [projectsList]);

  const alerts = useMemo(() => {
    const list = [];
    if (summary?.blockedTasks > 0) {
      list.push({
        id: 'blocked',
        tone: 'danger',
        icon: ShieldAlert,
        text: `${summary.blockedTasks} blocked task${summary.blockedTasks === 1 ? '' : 's'}`,
        onClick: () => onJumpToProjectsFilter?.({ status: 'blocked' }),
      });
    }
    if (summary?.overdueTasks > 0) {
      list.push({
        id: 'overdue',
        tone: 'danger',
        icon: AlertCircle,
        text: `${summary.overdueTasks} overdue task${summary.overdueTasks === 1 ? '' : 's'}`,
        onClick: () => onJumpToProjectsFilter?.({ status: 'overdue' }),
      });
    }
    if (summary?.unverifiedUsers > 0) {
      list.push({
        id: 'unverified',
        tone: 'warn',
        icon: AlertTriangle,
        text: `${summary.unverifiedUsers} unverified user${summary.unverifiedUsers === 1 ? '' : 's'}`,
        onClick: () => onJumpToUsersFilter?.({ status: 'unverified' }),
      });
    }
    if (summary?.usersAtProjectLimit > 0) {
      list.push({
        id: 'proj_limit',
        tone: 'warn',
        icon: Folder,
        text: `${summary.usersAtProjectLimit} user${summary.usersAtProjectLimit === 1 ? '' : 's'} at project limit`,
        onClick: () => onJumpToUsersFilter?.({ limit: 'at_limit' }),
      });
    }
    if (emailStats && emailQuotaTone !== 'ok') {
      list.push({
        id: 'email_quota',
        tone: emailQuotaTone === 'danger' ? 'danger' : 'warn',
        icon: Mail,
        text: `Brevo quota at ${Math.round((emailStats.sentToday / Math.max(1, emailStats.dailyLimit)) * 100)}%`,
        onClick: () => onSelectNav('emails'),
      });
    }
    if (storageStats && storageQuotaTone !== 'ok') {
      list.push({
        id: 'storage_quota',
        tone: storageQuotaTone === 'danger' ? 'danger' : 'warn',
        icon: HardDrive,
        text: `Storage at ${storageStats.usagePct}% of 1 GB`,
        onClick: () => onSelectNav('storage'),
      });
    }
    if (storageStats?.orphanCount > 0) {
      list.push({
        id: 'storage_orphans',
        tone: 'accent',
        icon: HardDrive,
        text: `${storageStats.orphanCount} orphan file${storageStats.orphanCount === 1 ? '' : 's'} (${formatStorageSize(storageStats.orphanBytes)})`,
        onClick: () => onSelectNav('storage'),
      });
    }
    return list;
  }, [summary, emailStats, emailQuotaTone, storageStats, storageQuotaTone, onSelectNav, onJumpToProjectsFilter, onJumpToUsersFilter]);

  const activePriorityTotal = priorityBreakdown
    ? Math.max(1, priorityBreakdown.high + priorityBreakdown.medium + priorityBreakdown.low)
    : 1;

  return (
    <div className="admin-panel-stack">
      <p className="visually-hidden" role="status">
        {usersSlice.loading || emailsSlice.loading || storageSlice.loading
          ? 'Loading dashboard metrics…'
          : ''}
      </p>

      {/* Health & Alerts Strip */}
      {alerts.length > 0 && (
        <section className="admin-alerts-strip" aria-label="Workspace alerts">
          <span className="admin-alerts-label">Needs Attention</span>
          <div className="admin-alerts-list">
            {alerts.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.id}
                  type="button"
                  className={`admin-alert-chip admin-alert-chip--${a.tone}`}
                  onClick={a.onClick}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{a.text}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 8 Clickable KPI Cards */}
      <section className="admin-kpi-grid" aria-label="Workspace metrics">
        {usersSlice.data && summary ? (
          <>
            <button
              type="button"
              className="admin-kpi-card admin-kpi-card--clickable"
              onClick={() => onJumpToUsersFilter?.({ status: 'all', role: 'all', limit: 'all' })}
            >
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Total Users</span>
                <Users size={16} className="admin-kpi-icon admin-kpi-icon--blue" aria-hidden="true" />
              </div>
              <div className="admin-kpi-value">{summary.totalUsers}</div>
              <div className="admin-kpi-meta">
                {summary.confirmedUsers} verified · {summary.superAdmins} super · {summary.viewers || 0} viewer
              </div>
            </button>

            <button
              type="button"
              className="admin-kpi-card admin-kpi-card--clickable"
              onClick={() => onJumpToProjectsFilter?.({ status: 'all' })}
            >
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Projects</span>
                <Folder size={16} className="admin-kpi-icon admin-kpi-icon--purple" aria-hidden="true" />
              </div>
              <div className="admin-kpi-value">{summary.totalProjects}</div>
              <div className="admin-kpi-meta">
                {summary.totalCollaborators} collaborator link{summary.totalCollaborators === 1 ? '' : 's'}
              </div>
            </button>

            <button
              type="button"
              className="admin-kpi-card admin-kpi-card--clickable"
              onClick={() => onSelectNav('activities')}
            >
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Total Tasks</span>
                <Layers size={16} className="admin-kpi-icon admin-kpi-icon--blue" aria-hidden="true" />
              </div>
              <div className="admin-kpi-value">{summary.totalTasks}</div>
              <div className="admin-kpi-meta">
                {summary.todoTasks} To Do · {summary.inProgressTasks} In Progress
                {(summary.blockedTasks || 0) > 0 ? ` · ${summary.blockedTasks} Blocked` : ''}
              </div>
            </button>

            <button
              type="button"
              className="admin-kpi-card admin-kpi-card--clickable"
              onClick={() => onJumpToProjectsFilter?.({ status: 'completed' })}
            >
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Completed</span>
                <CheckCircle2 size={16} className="admin-kpi-icon admin-kpi-icon--green" aria-hidden="true" />
              </div>
              <div className="admin-kpi-value">{summary.doneTasks}</div>
              <div className="admin-kpi-meta">{completionPct}% completion rate</div>
            </button>

            <button
              type="button"
              className={`admin-kpi-card admin-kpi-card--clickable${summary.overdueTasks > 0 ? ' admin-kpi-card--danger' : ''}`}
              onClick={() => onJumpToProjectsFilter?.({ status: 'overdue' })}
            >
              <div className="admin-kpi-top">
                <span className="admin-kpi-label">Overdue</span>
                <AlertCircle size={16} className="admin-kpi-icon admin-kpi-icon--red" aria-hidden="true" />
              </div>
              <div className="admin-kpi-value">{summary.overdueTasks}</div>
              <div className="admin-kpi-meta">Across all projects · Inspect</div>
            </button>
          </>
        ) : usersSlice.error ? (
          <div className="admin-kpi-error-span">
            <SectionErrorCard
              compact
              title="Workspace metrics unavailable"
              message={usersSlice.error}
              onRetry={() => onRetrySlice('usersSummary')}
            />
          </div>
        ) : (
          <>
            <KpiSkeletonCard />
            <KpiSkeletonCard />
            <KpiSkeletonCard />
            <KpiSkeletonCard />
            <KpiSkeletonCard />
          </>
        )}

        {emailsSlice.data && emailStats ? (
          <button
            type="button"
            className={`admin-kpi-card admin-kpi-card--clickable${
              emailQuotaTone === 'danger'
                ? ' admin-kpi-card--danger'
                : emailQuotaTone === 'warn'
                  ? ' admin-kpi-card--warn'
                  : ''
            }`}
            onClick={() => onSelectNav('emails')}
          >
            <div className="admin-kpi-top">
              <span className="admin-kpi-label">Brevo Quota Today</span>
              <Mail
                size={16}
                aria-hidden="true"
                className={`admin-kpi-icon ${
                  emailQuotaTone === 'danger'
                    ? 'admin-kpi-icon--red'
                    : emailQuotaTone === 'warn'
                      ? 'admin-kpi-icon--amber'
                      : 'admin-kpi-icon--green'
                }`}
              />
            </div>
            <div className="admin-kpi-value">
              {emailStats.sentToday} / {emailStats.dailyLimit}
            </div>
            <div className="admin-kpi-meta">
              {emailStats.remainingToday} remaining · Resets {emailStats.resetsAt}
            </div>
          </button>
        ) : emailsSlice.error ? (
          <div className="admin-kpi-card admin-kpi-card--error">
            <div className="admin-kpi-top">
              <span className="admin-kpi-label">Brevo Quota Today</span>
              <AlertCircle size={16} className="admin-kpi-icon admin-kpi-icon--red" aria-hidden="true" />
            </div>
            <div className="admin-kpi-meta">{emailsSlice.error}</div>
            <div className="admin-kpi-retry-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRetrySlice('emails')}>
                Retry
              </button>
            </div>
          </div>
        ) : (
          <KpiSkeletonCard />
        )}

        {storageSlice.data && storageStats ? (
          <button
            type="button"
            className={`admin-kpi-card admin-kpi-card--clickable${
              storageQuotaTone === 'danger'
                ? ' admin-kpi-card--danger'
                : storageQuotaTone === 'warn'
                  ? ' admin-kpi-card--warn'
                  : ''
            }`}
            onClick={() => onSelectNav('storage')}
          >
            <div className="admin-kpi-top">
              <span className="admin-kpi-label">Bucket Storage</span>
              <HardDrive
                size={16}
                aria-hidden="true"
                className={`admin-kpi-icon ${
                  storageQuotaTone === 'danger'
                    ? 'admin-kpi-icon--red'
                    : storageQuotaTone === 'warn'
                      ? 'admin-kpi-icon--amber'
                      : 'admin-kpi-icon--green'
                }`}
              />
            </div>
            <div className="admin-kpi-value">{formatStorageSize(storageStats.usedBytes)}</div>
            <div className="admin-kpi-meta">
              {formatStorageSize(storageStats.remainingBytes)} remaining · {storageStats.totalBuckets} bucket
              {storageStats.totalBuckets === 1 ? '' : 's'}
            </div>
          </button>
        ) : storageSlice.error ? (
          <div className="admin-kpi-card admin-kpi-card--error">
            <div className="admin-kpi-top">
              <span className="admin-kpi-label">Bucket Storage</span>
              <AlertCircle size={16} className="admin-kpi-icon admin-kpi-icon--red" aria-hidden="true" />
            </div>
            <div className="admin-kpi-meta">{storageSlice.error}</div>
            <div className="admin-kpi-retry-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRetrySlice('storage')}>
                Retry
              </button>
            </div>
          </div>
        ) : (
          <KpiSkeletonCard />
        )}

        {usersSlice.data && summary ? (
          <button
            type="button"
            className={`admin-kpi-card admin-kpi-card--clickable${
              (summary.bannedUsers || 0) > 0 ? ' admin-kpi-card--danger' : ''
            }`}
            onClick={() => onJumpToUsersFilter?.({ status: 'banned' })}
          >
            <div className="admin-kpi-top">
              <span className="admin-kpi-label">Restricted Users</span>
              <Ban
                size={16}
                aria-hidden="true"
                className={`admin-kpi-icon ${
                  (summary.bannedUsers || 0) > 0 ? 'admin-kpi-icon--red' : 'admin-kpi-icon--green'
                }`}
              />
            </div>
            <div className="admin-kpi-value">{summary.bannedUsers || 0}</div>
            <div className="admin-kpi-meta">
              {(summary.bannedUsers || 0) > 0 ? 'Blocked from signing in · Manage' : 'All accounts active · Manage'}
            </div>
          </button>
        ) : (
          <KpiSkeletonCard />
        )}
      </section>

      {/* 7d / 30d Trends */}
      {visibleTrends.length > 0 && (
        <section className="admin-card">
          <div className="admin-card-header admin-card-header--split">
            <div>
              <h2 className="admin-card-title">
                <TrendingUp size={16} aria-hidden="true" />
                <span>Workspace Trends</span>
              </h2>
              <p className="admin-card-sub">Daily task flow, active users, and email volume.</p>
            </div>
            <div className="admin-filter-pills" role="group" aria-label="Trend time window">
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`admin-filter-pill${trendDays === d ? ' is-active' : ''}`}
                  onClick={() => setTrendDays(d)}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>
          <div className="admin-trends-grid">
            <MiniTrendChart
              title="Tasks Created vs Completed"
              subtitle={`Last ${trendDays} days`}
              series={visibleTrends}
              dataKeyA="tasksCreated"
              labelA="created"
              colorA="var(--accent)"
              dataKeyB="tasksCompleted"
              labelB="done"
              colorB="#22c55e"
            />
            <MiniTrendChart
              title="Daily Active Users"
              subtitle="Unique actors with logged activity"
              series={visibleTrends}
              dataKeyA="activeUsers"
              labelA="active"
              colorA="var(--admin-purple)"
            />
            <MiniTrendChart
              title="Emails Sent vs Failed"
              subtitle={`Last ${trendDays} days`}
              series={visibleTrends}
              dataKeyA="emailsSent"
              labelA="sent"
              colorA="#0ea5e9"
              dataKeyB="emailsFailed"
              labelB="failed"
              colorB="#ef4444"
            />
          </div>
        </section>
      )}

      <div className="admin-insights-grid">
        {/* Task Status, Priority & Blocked Distribution */}
        <section className="admin-card">
          <h2 className="admin-card-title">Task Status &amp; Priority Breakdown</h2>
          {usersSlice.data && summary ? (
            <>
              <p className="admin-card-sub">Live breakdown across {summary.totalTasks} tasks.</p>
              <div className="admin-progress-bar">
                <div
                  className="admin-progress-seg admin-progress-seg--todo"
                  style={{
                    width: `${summary.totalTasks ? (summary.todoTasks / summary.totalTasks) * 100 : 0}%`,
                  }}
                />
                <div
                  className="admin-progress-seg admin-progress-seg--progress"
                  style={{
                    width: `${summary.totalTasks ? (summary.inProgressTasks / summary.totalTasks) * 100 : 0}%`,
                  }}
                />
                <div
                  className="admin-progress-seg admin-progress-seg--done"
                  style={{
                    width: `${summary.totalTasks ? (summary.doneTasks / summary.totalTasks) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="admin-legend">
                <span><i className="dot dot--todo" /> To Do ({summary.todoTasks})</span>
                <span><i className="dot dot--progress" /> In Progress ({summary.inProgressTasks})</span>
                <span><i className="dot dot--done" /> Done ({summary.doneTasks})</span>
                {(summary.blockedTasks || 0) > 0 && (
                  <span className="is-overdue"><i className="dot dot--blocked" /> Blocked ({summary.blockedTasks})</span>
                )}
              </div>

              {priorityBreakdown && (
                <div className="admin-priority-breakdown">
                  <span className="admin-sub-heading">Open Tasks by Priority</span>
                  {[
                    { key: 'high', label: 'High', value: priorityBreakdown.high, color: '#ef4444' },
                    { key: 'medium', label: 'Medium', value: priorityBreakdown.medium, color: '#f59e0b' },
                    { key: 'low', label: 'Low', value: priorityBreakdown.low, color: '#3b82f6' },
                  ].map((item) => (
                    <div key={item.key} className="admin-priority-row">
                      <span className="admin-priority-label">{item.label}</span>
                      <div className="admin-leader-bar">
                        <div
                          className="admin-leader-fill"
                          style={{
                            width: `${Math.round((item.value / activePriorityTotal) * 100)}%`,
                            background: item.color,
                          }}
                        />
                      </div>
                      <span className="admin-leader-stat">{item.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : usersSlice.error ? (
            <SectionErrorCard
              compact
              title="Could not load task distribution"
              message={usersSlice.error}
              onRetry={() => onRetrySlice('usersSummary')}
            />
          ) : (
            <TableSkeleton rows={4} />
          )}
        </section>

        {/* Top Active Users */}
        <section className="admin-card">
          <div className="admin-card-header admin-card-header--split">
            <div>
              <h2 className="admin-card-title">Top Active Users</h2>
              <p className="admin-card-sub">Ranked by owned + assigned workload.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelectNav('users')}>
              View All
            </button>
          </div>

          {usersSlice.data ? (
            topUsers.length === 0 ? (
              <p className="admin-empty-state">No users found.</p>
            ) : (
              <ul className="admin-leaderboard">
                {topUsers.map((u) => {
                  const total = u.tasksOwned + u.tasksAssigned;
                  const pct = u.tasksOwned > 0 ? Math.round((u.tasksDone / u.tasksOwned) * 100) : 0;
                  return (
                    <li key={u.id} className="admin-leader-row">
                      <div className="admin-leader-info">
                        <UserAvatarButton user={u} onPreview={onPreviewAvatar} />
                        <button
                          type="button"
                          className="admin-email-link"
                          onClick={() => onInspectUser?.(u.email)}
                        >
                          {u.email}
                        </button>
                        <span className={`role-pill role-pill--${u.role}`}>
                          {formatRoleLabel(u.role)}
                        </span>
                      </div>
                      <div className="admin-leader-bar-wrap">
                        <div className="admin-leader-bar">
                          <div className="admin-leader-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="admin-leader-stat">
                          {total} tasks · {pct}%
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )
          ) : usersSlice.error ? (
            <SectionErrorCard
              compact
              title="Could not load user leaderboard"
              message={usersSlice.error}
              onRetry={() => onRetrySlice('usersSummary')}
            />
          ) : (
            <TableSkeleton rows={4} />
          )}
        </section>

        {/* Project Health */}
        <section className="admin-card admin-card--span2">
          <div className="admin-card-header admin-card-header--split">
            <div>
              <h2 className="admin-card-title">Project Health</h2>
              <p className="admin-card-sub">Projects prioritized by overdue, blocked, and total workload.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelectNav('projects')}>
              View All Projects
            </button>
          </div>
          {projectsSlice.data ? (
            projectHealth.length === 0 ? (
              <p className="admin-empty-state">No projects found.</p>
            ) : (
              <div className="admin-table-wrap" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Owner</th>
                      <th>Collaborators</th>
                      <th>Open / Overdue / Blocked</th>
                      <th>Progress</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectHealth.map((p) => {
                      const pct = p.tasksCount > 0 ? Math.round((p.doneCount / p.tasksCount) * 100) : 0;
                      const collabCount = Array.isArray(p.collaborators) ? p.collaborators.length : 0;
                      return (
                        <tr key={p.id}>
                          <td>
                            <button
                              type="button"
                              className="admin-email-link"
                              onClick={() => onJumpToProjectsFilter?.({ q: p.name })}
                            >
                              {p.name}
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="admin-email-link admin-muted-cell"
                              onClick={() => onInspectUser?.(p.ownerEmail)}
                            >
                              {p.ownerEmail || '—'}
                            </button>
                          </td>
                          <td className="admin-muted-cell">
                            {collabCount > 0 ? `${collabCount} shared` : 'Solo'}
                          </td>
                          <td>
                            <div className="admin-task-metrics">
                              <span>{p.tasksCount - p.doneCount} open</span>
                              {p.overdueCount > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="is-overdue">{p.overdueCount} overdue</span>
                                </>
                              )}
                              {(p.blockedCount || 0) > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="is-overdue">{p.blockedCount} blocked</span>
                                </>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="admin-leader-bar-wrap">
                              <div className="admin-leader-bar">
                                <div className="admin-leader-fill" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="admin-leader-stat">{pct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : projectsSlice.error ? (
            <SectionErrorCard
              compact
              title="Could not load project health"
              message={projectsSlice.error}
              onRetry={() => onRetrySlice('projects')}
            />
          ) : (
            <TableSkeleton rows={4} />
          )}
        </section>

        {/* Recent Activity */}
        <section className="admin-card admin-card--span2">
          <div className="admin-card-header admin-card-header--split">
            <div>
              <h2 className="admin-card-title">Recent Activity</h2>
              <p className="admin-card-sub">Latest actions across your workspace.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelectNav('activities')}>
              View All Activity
            </button>
          </div>

          {activitiesSlice.data ? (
            activityLogs.length === 0 ? (
              <p className="admin-empty-state">No activity recorded yet.</p>
            ) : (
              <ul className="admin-activity-list">
                {activityLogs.slice(0, 8).map((log) => {
                  const meta = ACTION_META[log.action] || { label: log.action, tone: 'neutral' };
                  return (
                    <li key={log.id} className="admin-activity-row">
                      <span className={`activity-badge activity-badge--${meta.tone}`}>{meta.label}</span>
                      <div className="admin-activity-body">
                        <span className="admin-activity-desc">{describeActivity(log)}</span>
                        <span className="admin-activity-actor">
                          by{' '}
                          <button
                            type="button"
                            className="admin-email-link"
                            onClick={() => onJumpToUserActivities?.(log.actor_email)}
                          >
                            <strong>{log.actor_email || 'system'}</strong>
                          </button>
                          <span className={`role-pill role-pill--${log.actor_role || 'user'}`}>
                            {formatRoleLabel(log.actor_role || 'user')}
                          </span>
                        </span>
                      </div>
                      <time className="admin-activity-time" dateTime={log.created_at}>
                        {formatDateTime(log.created_at)}
                      </time>
                    </li>
                  );
                })}
              </ul>
            )
          ) : activitiesSlice.error ? (
            <SectionErrorCard
              compact
              title="Could not load recent activity"
              message={activitiesSlice.error}
              onRetry={() => onRetrySlice('activities')}
            />
          ) : (
            <TableSkeleton rows={4} />
          )}
        </section>
      </div>
    </div>
  );
}
