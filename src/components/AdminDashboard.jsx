import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  Folder,
  KeyRound,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  adminCreateUser,
  adminDeleteUser,
  adminResetUserPassword,
  adminUpdateUserRole,
  fetchAdminOverview,
} from '../services/adminApi';
import ConfirmModal from './ConfirmModal';
import '../styles/admin.css';

const ACTION_META = {
  admin_user_created: { label: 'User Created', tone: 'accent' },
  admin_user_deleted: { label: 'User Deleted', tone: 'danger' },
  admin_role_updated: { label: 'Role Updated', tone: 'purple' },
  admin_password_reset: { label: 'Password Reset', tone: 'warn' },
  task_created: { label: 'Task Created', tone: 'accent' },
  task_completed: { label: 'Task Completed', tone: 'success' },
  task_status_changed: { label: 'Status Changed', tone: 'neutral' },
  task_assigned: { label: 'Task Assigned', tone: 'purple' },
  task_updated: { label: 'Task Updated', tone: 'neutral' },
  task_deleted: { label: 'Task Deleted', tone: 'danger' },
  collaborator_note_updated: { label: 'Collab Note', tone: 'accent' },
  project_created: { label: 'Project Created', tone: 'accent' },
  project_renamed: { label: 'Project Renamed', tone: 'neutral' },
  project_deleted: { label: 'Project Deleted', tone: 'danger' },
  collaborator_added: { label: 'Collab Added', tone: 'success' },
  collaborator_removed: { label: 'Collab Removed', tone: 'warn' },
};

const EMAIL_KIND_META = {
  task_assigned: { label: 'Task Assigned', tone: 'purple' },
  task_completed: { label: 'Task Completed', tone: 'success' },
  daily_digest: { label: 'Daily Digest', tone: 'accent' },
};

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, sub: 'Executive overview & workspace health' },
  { id: 'users', label: 'Users & Roles', icon: Users, sub: 'Create accounts, assign roles, reset passwords' },
  { id: 'projects', label: 'Projects', icon: Folder, sub: 'All workspace projects & completion status' },
  { id: 'activities', label: 'Activities', icon: Activity, sub: 'Audit feed for users, admins & super admins' },
  { id: 'emails', label: 'Emails', icon: Mail, sub: 'Brevo daily free quota & delivery logs' },
  { id: 'security', label: 'Security', icon: ShieldCheck, sub: 'Manage your admin password & role boundaries' },
];

function formatDateTime(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function describeActivity(log) {
  const d = log.details || {};
  switch (log.action) {
    case 'admin_user_created':
      return `Created ${d.target_email || 'user'} as ${d.role || 'user'}`;
    case 'admin_user_deleted':
      return `Deleted account ${d.target_email || log.entity_id || ''}`;
    case 'admin_role_updated':
      return `Changed ${d.target_email || 'user'} role: ${d.from_role || 'user'} → ${d.to_role || 'user'}`;
    case 'admin_password_reset':
      return `Reset password for ${d.target_email || 'user'}`;
    case 'task_created':
      return `Created "${d.title || 'task'}"${d.assignee_email ? ` (assigned to ${d.assignee_email})` : ''}`;
    case 'task_completed':
      return `Completed "${d.title || 'task'}"`;
    case 'task_status_changed':
      return `Moved "${d.title || 'task'}" (${d.from_status} → ${d.to_status})`;
    case 'task_assigned':
      return `Assigned "${d.title || 'task'}" to ${d.assignee_email || 'unassigned'}`;
    case 'task_updated':
      return `Edited "${d.title || 'task'}"`;
    case 'task_deleted':
      return `Deleted "${d.title || 'task'}"`;
    case 'collaborator_note_updated':
      return `Updated collaborator note on "${d.title || 'task'}"`;
    case 'project_created':
      return `Created project "${d.name || ''}"`;
    case 'project_renamed':
      return `Renamed project "${d.from || ''}" → "${d.to || ''}"`;
    case 'project_deleted':
      return `Deleted project "${d.name || ''}"`;
    case 'collaborator_added':
      return `Added collaborator ${d.name || ''} (${d.email || ''})`;
    case 'collaborator_removed':
      return `Removed collaborator ${d.name || ''} (${d.email || ''})`;
    default:
      return `${log.action} (${log.entity_type})`;
  }
}

export default function AdminDashboard({
  theme,
  onToggleTheme,
  onBackToBoard,
  onSignOut,
  onUpdateOwnPassword,
  showToast,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [activeNav, setActiveNav] = useState('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Create user form (inline on Users page)
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState('user');
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [creating, setCreating] = useState(false);

  // Search & actions
  const [userSearch, setUserSearch] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [busyUserId, setBusyUserId] = useState(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState(null);
  const [resetTargetUser, setResetTargetUser] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  // Activity & Email filters
  const [activityFilter, setActivityFilter] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [emailSearch, setEmailSearch] = useState('');

  // Own password change
  const [ownPassword, setOwnPassword] = useState('');
  const [showOwnPassword, setShowOwnPassword] = useState(false);
  const [updatingOwnPwd, setUpdatingOwnPwd] = useState(false);

  const isDark = theme === 'dark';

  const hasDataRef = useRef(false);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const loadOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    if (!isManual || !hasDataRef.current) {
      setError('');
    }
    try {
      const res = await fetchAdminOverview();
      hasDataRef.current = true;
      setData(res);
      setError('');
    } catch (err) {
      if (isManual && hasDataRef.current) {
        showToastRef.current?.({ message: err?.message || 'Refresh failed.', variant: 'error' });
      } else {
        setError(err?.message || 'Failed to load admin dashboard.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  const currentUser = data?.currentUser || null;
  const isSuperAdmin = currentUser?.role === 'super_admin';
  const summary = data?.summary || null;
  const emailStats = data?.emailStats || null;
  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  const emailUsagePct =
    emailStats && emailStats.dailyLimit > 0
      ? Math.min(100, Math.round((emailStats.sentToday / emailStats.dailyLimit) * 100))
      : 0;
  const emailQuotaTone =
    emailUsagePct >= 90 ? 'danger' : emailUsagePct >= 75 ? 'warn' : 'ok';

  const filteredEmailLogs = useMemo(() => {
    const list = data?.emailLogs || [];
    const q = emailSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((log) => {
      const kindLabel = EMAIL_KIND_META[log.kind]?.label || log.kind || '';
      const text = `${log.recipient_email || ''} ${log.subject || ''} ${kindLabel} ${log.status || ''}`.toLowerCase();
      return text.includes(q);
    });
  }, [data?.emailLogs, emailSearch]);

  const filteredUsers = useMemo(() => {
    const list = data?.users || [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) => u.email.includes(q) || u.role.replace('_', ' ').includes(q));
  }, [data?.users, userSearch]);

  const filteredProjects = useMemo(() => {
    const list = data?.projects || [];
    const q = projectSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || p.ownerEmail.toLowerCase().includes(q),
    );
  }, [data?.projects, projectSearch]);

  const filteredLogs = useMemo(() => {
    const list = data?.activityLogs || [];
    const q = activitySearch.trim().toLowerCase();
    return list.filter((log) => {
      if (activityFilter === 'my' && log.actor_id !== currentUser?.id) return false;
      if (activityFilter === 'super_admin' && log.actor_role !== 'super_admin') return false;
      if (activityFilter === 'users' && log.actor_role !== 'user') return false;
      if (q) {
        const text = `${log.actor_email} ${log.action} ${describeActivity(log)}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [data?.activityLogs, activityFilter, activitySearch, currentUser?.id]);

  const topUsers = useMemo(() => {
    return [...(data?.users || [])]
      .sort((a, b) => b.tasksOwned + b.tasksAssigned - (a.tasksOwned + a.tasksAssigned))
      .slice(0, 6);
  }, [data?.users]);

  const handleSelectNav = (id) => {
    setActiveNav(id);
    setMobileNavOpen(false);
  };

  const handleCreateUser = async (event) => {
    event.preventDefault();
    if (creating) return;
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail) {
      showToast?.({ message: 'Please enter an email address.', variant: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      showToast?.({ message: 'Password must be at least 6 characters.', variant: 'error' });
      return;
    }

    setCreating(true);
    try {
      await adminCreateUser({
        email: cleanEmail,
        password: newPassword,
        role: newRole,
        autoConfirm,
      });
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      showToast?.({ message: `Created user ${cleanEmail} (ready to sign in immediately)` });
      await loadOverview(true);
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not create user.', variant: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    if (user.role === nextRole) return;
    setBusyUserId(user.id);
    try {
      await adminUpdateUserRole(user.id, nextRole);
      showToast?.({ message: `Updated ${user.email} to ${nextRole.replace('_', ' ')}` });
      await loadOverview(true);
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not update role.', variant: 'error' });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!pendingDeleteUser) return;
    const target = pendingDeleteUser;
    setBusyUserId(target.id);
    try {
      await adminDeleteUser(target.id);
      setPendingDeleteUser(null);
      showToast?.({ message: `Deleted user ${target.email}` });
      await loadOverview(true);
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not delete user.', variant: 'error' });
      setPendingDeleteUser(null);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleResetPasswordSubmit = async (event) => {
    event.preventDefault();
    if (!resetTargetUser || resetPasswordVal.length < 6) return;
    setBusyUserId(resetTargetUser.id);
    try {
      await adminResetUserPassword(resetTargetUser.id, resetPasswordVal);
      showToast?.({ message: `Password updated for ${resetTargetUser.email}` });
      setResetTargetUser(null);
      setResetPasswordVal('');
      setShowResetPassword(false);
      await loadOverview(true);
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not reset password.', variant: 'error' });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleOwnPasswordSubmit = async (event) => {
    event.preventDefault();
    if (ownPassword.length < 6 || updatingOwnPwd) return;
    setUpdatingOwnPwd(true);
    try {
      const res = await onUpdateOwnPassword?.(ownPassword);
      if (res?.error) {
        showToast?.({ message: res.error.message || 'Could not update password.', variant: 'error' });
      } else {
        setOwnPassword('');
        setShowOwnPassword(false);
        showToast?.({ message: 'Your admin password has been updated.' });
      }
    } finally {
      setUpdatingOwnPwd(false);
    }
  };

  const completionPct =
    summary && summary.totalTasks > 0
      ? Math.round((summary.doneTasks / summary.totalTasks) * 100)
      : 0;

  return (
    <div className="admin-layout">
      {mobileNavOpen && (
        <div
          className="sidebar-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside className={`admin-sidebar${mobileNavOpen ? ' is-open' : ''}`} aria-label="Admin navigation">
        <div className="admin-sidebar-top">
          <div className="admin-brand">
            <span className="admin-brand-icon" aria-hidden="true">
              <Shield size={17} />
            </span>
            <div className="admin-brand-text">
              <span className="admin-brand-title">Slate Admin</span>
              {currentUser?.role && (
                <span className={`role-pill role-pill--${currentUser.role}`}>
                  {currentUser.role === 'super_admin' && <Crown size={10} aria-hidden="true" />}
                  <span>{currentUser.role.replace('_', ' ')}</span>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className="card-icon-btn admin-mobile-close"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close admin menu"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <nav className="admin-nav">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const badge =
              id === 'users'
                ? data?.users?.length
                : id === 'projects'
                  ? data?.projects?.length
                  : id === 'activities'
                    ? data?.activityLogs?.length
                    : id === 'emails' && emailStats
                      ? `${emailStats.sentToday}/${emailStats.dailyLimit}`
                      : null;
            return (
              <button
                key={id}
                type="button"
                className={`admin-nav-item${activeNav === id ? ' is-active' : ''}`}
                onClick={() => handleSelectNav(id)}
                aria-current={activeNav === id ? 'page' : undefined}
              >
                <span className="admin-nav-item-left">
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {badge !== null && badge !== undefined && (
                  <span className="admin-nav-count">{badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          {currentUser?.email && (
            <div className="admin-signedin-box" title={currentUser.email}>
              <span className="admin-signedin-label">Signed in as</span>
              <span className="admin-signedin-email">{currentUser.email}</span>
            </div>
          )}

          <button type="button" className="btn btn-ghost admin-footer-btn" onClick={onBackToBoard}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Slate Board</span>
          </button>

          <div className="admin-footer-row">
            <button
              type="button"
              className="btn btn-ghost admin-footer-half"
              onClick={onToggleTheme}
            >
              {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost header-signout-btn admin-footer-half"
              onClick={onSignOut}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Right Main Content */}
      <div className="admin-content-shell">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="btn btn-icon admin-mobile-menu-btn"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div>
              <h1 className="admin-page-title">{activeNavMeta.label}</h1>
              <p className="admin-page-sub">{activeNavMeta.sub}</p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => loadOverview(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'auth-spinner' : ''} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </header>

        <main className="admin-main">
          {loading ? (
            <div className="admin-loading">
              <Loader2 size={24} className="auth-spinner" aria-hidden="true" />
              <span>Loading admin telemetry…</span>
            </div>
          ) : error ? (
            <div className="admin-error-card" role="alert">
              <AlertCircle size={20} aria-hidden="true" />
              <div>
                <strong>Could not load Admin Dashboard</strong>
                <p>{error}</p>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => loadOverview(false)}>
                Retry
              </button>
            </div>
          ) : (
            <>
              {/* VIEW 1: DASHBOARD OVERVIEW */}
              {activeNav === 'dashboard' && (
                <div className="admin-panel-stack">
                  <section className="admin-kpi-grid" aria-label="Workspace metrics">
                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Total Users</span>
                        <Users size={16} className="admin-kpi-icon admin-kpi-icon--blue" />
                      </div>
                      <div className="admin-kpi-value">{summary.totalUsers}</div>
                      <div className="admin-kpi-meta">
                        {summary.confirmedUsers} verified · {summary.superAdmins} super admin
                      </div>
                    </div>

                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Projects</span>
                        <Folder size={16} className="admin-kpi-icon admin-kpi-icon--purple" />
                      </div>
                      <div className="admin-kpi-value">{summary.totalProjects}</div>
                      <div className="admin-kpi-meta">
                        {summary.totalCollaborators} collaborator link
                        {summary.totalCollaborators === 1 ? '' : 's'}
                      </div>
                    </div>

                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Total Tasks</span>
                        <Layers size={16} className="admin-kpi-icon admin-kpi-icon--blue" />
                      </div>
                      <div className="admin-kpi-value">{summary.totalTasks}</div>
                      <div className="admin-kpi-meta">
                        {summary.todoTasks} To Do · {summary.inProgressTasks} In Progress
                      </div>
                    </div>

                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Completed</span>
                        <CheckCircle2 size={16} className="admin-kpi-icon admin-kpi-icon--green" />
                      </div>
                      <div className="admin-kpi-value">{summary.doneTasks}</div>
                      <div className="admin-kpi-meta">{completionPct}% completion rate</div>
                    </div>

                    <div
                      className={`admin-kpi-card${summary.overdueTasks > 0 ? ' admin-kpi-card--danger' : ''}`}
                    >
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Overdue</span>
                        <AlertCircle size={16} className="admin-kpi-icon admin-kpi-icon--red" />
                      </div>
                      <div className="admin-kpi-value">{summary.overdueTasks}</div>
                      <div className="admin-kpi-meta">Across all projects</div>
                    </div>

                    <button
                      type="button"
                      className={`admin-kpi-card admin-kpi-card--clickable${
                        emailQuotaTone === 'danger'
                          ? ' admin-kpi-card--danger'
                          : emailQuotaTone === 'warn'
                            ? ' admin-kpi-card--warn'
                            : ''
                      }`}
                      onClick={() => handleSelectNav('emails')}
                    >
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Brevo Quota Today</span>
                        <Mail
                          size={16}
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
                        {emailStats ? `${emailStats.sentToday} / ${emailStats.dailyLimit}` : '—'}
                      </div>
                      <div className="admin-kpi-meta">
                        {emailStats
                          ? `${emailStats.remainingToday} remaining · Resets ${emailStats.resetsAt}`
                          : 'Loading quota…'}
                      </div>
                    </button>
                  </section>

                  <div className="admin-insights-grid">
                    <section className="admin-card">
                      <h2 className="admin-card-title">Task Status Distribution</h2>
                      <p className="admin-card-sub">
                        Live breakdown across {summary.totalTasks} tasks.
                      </p>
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
                        <span>
                          <i className="dot dot--todo" /> To Do ({summary.todoTasks})
                        </span>
                        <span>
                          <i className="dot dot--progress" /> In Progress ({summary.inProgressTasks})
                        </span>
                        <span>
                          <i className="dot dot--done" /> Done ({summary.doneTasks})
                        </span>
                      </div>
                    </section>

                    <section className="admin-card">
                      <h2 className="admin-card-title">Top Active Users</h2>
                      <p className="admin-card-sub">Ranked by owned + assigned workload.</p>
                      <ul className="admin-leaderboard">
                        {topUsers.map((u) => {
                          const total = u.tasksOwned + u.tasksAssigned;
                          const pct =
                            u.tasksOwned > 0 ? Math.round((u.tasksDone / u.tasksOwned) * 100) : 0;
                          return (
                            <li key={u.id} className="admin-leader-row">
                              <div className="admin-leader-info">
                                <span className="admin-user-email">{u.email}</span>
                                <span className={`role-pill role-pill--${u.role}`}>
                                  {u.role.replace('_', ' ')}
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
                    </section>

                    <section className="admin-card admin-card--span2">
                      <div className="admin-card-header admin-card-header--split">
                        <div>
                          <h2 className="admin-card-title">Recent Activity</h2>
                          <p className="admin-card-sub">Latest actions across your workspace.</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleSelectNav('activities')}
                        >
                          View All Activity
                        </button>
                      </div>
                      {(data?.activityLogs || []).length === 0 ? (
                        <p className="admin-empty-state">No activity recorded yet.</p>
                      ) : (
                        <ul className="admin-activity-list">
                          {(data?.activityLogs || []).slice(0, 6).map((log) => {
                            const meta = ACTION_META[log.action] || {
                              label: log.action,
                              tone: 'neutral',
                            };
                            return (
                              <li key={log.id} className="admin-activity-row">
                                <span className={`activity-badge activity-badge--${meta.tone}`}>
                                  {meta.label}
                                </span>
                                <div className="admin-activity-body">
                                  <span className="admin-activity-desc">{describeActivity(log)}</span>
                                  <span className="admin-activity-actor">
                                    by <strong>{log.actor_email || 'system'}</strong>
                                    <span className={`role-pill role-pill--${log.actor_role || 'user'}`}>
                                      {(log.actor_role || 'user').replace('_', ' ')}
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
                      )}
                    </section>
                  </div>
                </div>
              )}

              {/* VIEW 2: USERS & ROLES (inline Create New User — no pop-up modal) */}
              {activeNav === 'users' && (
                <div className="admin-panel-stack">
                  <section className="admin-card" aria-label="Create new user">
                    <div className="admin-card-header">
                      <h2 className="admin-card-title">
                        <UserPlus size={16} aria-hidden="true" />
                        <span>Create New User</span>
                      </h2>
                      <p className="admin-card-sub">
                        Create accounts inline with auto-confirmation — bypasses email rate limits.
                      </p>
                    </div>

                    <form className="admin-create-form" onSubmit={handleCreateUser}>
                      <div className="field">
                        <label className="field-label" htmlFor="admin-new-email">
                          Email
                        </label>
                        <input
                          id="admin-new-email"
                          type="email"
                          className="field-input"
                          placeholder="teammate@example.com"
                          value={newEmail}
                          onChange={(e) => setNewEmail(e.target.value)}
                          required
                          disabled={creating}
                        />
                      </div>

                      <div className="field">
                        <label className="field-label" htmlFor="admin-new-password">
                          Password
                        </label>
                        <div className="password-input-wrap">
                          <input
                            id="admin-new-password"
                            type={showNewPassword ? 'text' : 'password'}
                            className="field-input password-field-input"
                            placeholder="Min 6 characters"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            minLength={6}
                            required
                            disabled={creating}
                          />
                          <button
                            type="button"
                            className="password-eye-btn"
                            onClick={() => setShowNewPassword((v) => !v)}
                            aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          >
                            {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>

                      <div className="field">
                        <label className="field-label" htmlFor="admin-new-role">
                          Role
                        </label>
                        <select
                          id="admin-new-role"
                          className="field-select"
                          value={newRole}
                          onChange={(e) => setNewRole(e.target.value)}
                          disabled={creating}
                        >
                          <option value="user">User</option>
                          {isSuperAdmin && <option value="admin">Admin</option>}
                          {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                        </select>
                      </div>

                      <div className="admin-create-submit-col">
                        <button type="submit" className="btn btn-primary" disabled={creating}>
                          {creating ? (
                            <Loader2 size={15} className="auth-spinner" />
                          ) : (
                            <UserPlus size={15} />
                          )}
                          <span>{creating ? 'Creating…' : 'Create User'}</span>
                        </button>
                      </div>
                    </form>

                    <label className="auto-reset-toggle admin-autoconfirm-toggle">
                      <input
                        type="checkbox"
                        checked={autoConfirm}
                        onChange={(e) => setAutoConfirm(e.target.checked)}
                      />
                      <span>Auto-confirm email so the user can sign in immediately</span>
                    </label>
                  </section>

                  <section className="admin-card" aria-label="User directory">
                    <div className="admin-card-header admin-card-header--split">
                      <div>
                        <h2 className="admin-card-title">All Users ({filteredUsers.length})</h2>
                        <p className="admin-card-sub">
                          Assign roles, set passwords, inspect workload, or remove accounts.
                        </p>
                      </div>
                      <div className="admin-search-box">
                        <Search size={14} aria-hidden="true" />
                        <input
                          type="search"
                          placeholder="Search by email or role…"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                        />
                      </div>
                    </div>

                    {resetTargetUser && (
                      <form className="admin-reset-pwd-bar" onSubmit={handleResetPasswordSubmit}>
                        <span>
                          Set new password for <strong>{resetTargetUser.email}</strong>:
                        </span>
                        <div className="password-input-wrap admin-reset-pwd-input">
                          <input
                            type={showResetPassword ? 'text' : 'password'}
                            className="field-input password-field-input"
                            placeholder="New password (min 6 chars)"
                            value={resetPasswordVal}
                            onChange={(e) => setResetPasswordVal(e.target.value)}
                            minLength={6}
                            required
                            autoFocus
                          />
                          <button
                            type="button"
                            className="password-eye-btn"
                            onClick={() => setShowResetPassword((v) => !v)}
                            aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                          >
                            {showResetPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={busyUserId === resetTargetUser.id}
                        >
                          Save Password
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setResetTargetUser(null);
                            setResetPasswordVal('');
                          }}
                        >
                          Cancel
                        </button>
                      </form>
                    )}

                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>User</th>
                            <th>Role</th>
                            <th>Projects</th>
                            <th>Tasks</th>
                            <th>Last Sign In</th>
                            <th className="admin-th-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredUsers.map((u) => {
                            const isSelf = u.id === currentUser?.id;
                            const canChangeRole = isSuperAdmin && !isSelf;
                            const canResetPwd = !isSelf && (isSuperAdmin || u.role === 'user');
                            const canDelete = !isSelf && (isSuperAdmin || u.role === 'user');

                            return (
                              <tr key={u.id}>
                                <td>
                                  <div className="admin-user-cell">
                                    <span className="admin-user-email">
                                      {u.email}
                                      {isSelf && <span className="admin-you-tag">YOU</span>}
                                    </span>
                                    <span className="admin-user-meta">
                                      {u.emailConfirmed ? 'Verified' : 'Unconfirmed'} · Joined{' '}
                                      {formatDateTime(u.createdAt)}
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  {canChangeRole ? (
                                    <select
                                      className="admin-role-select"
                                      value={u.role}
                                      disabled={busyUserId === u.id}
                                      onChange={(e) => handleRoleChange(u, e.target.value)}
                                      aria-label={`Role for ${u.email}`}
                                    >
                                      <option value="user">User</option>
                                      <option value="admin">Admin</option>
                                      {isSuperAdmin && (
                                        <option value="super_admin">Super Admin</option>
                                      )}
                                    </select>
                                  ) : (
                                    <span className={`role-pill role-pill--${u.role}`}>
                                      {u.role === 'super_admin' && <Crown size={11} />}
                                      <span>{u.role.replace('_', ' ')}</span>
                                    </span>
                                  )}
                                </td>
                                <td>
                                  <span className="admin-num-pill">{u.projectsCount} / 3</span>
                                </td>
                                <td>
                                  <div className="admin-task-metrics">
                                    <span>{u.tasksOwned} owned</span>
                                    <span>·</span>
                                    <span>{u.tasksAssigned} assigned</span>
                                    <span>·</span>
                                    <span className="is-done">{u.tasksDone} done</span>
                                    {u.tasksOverdue > 0 && (
                                      <>
                                        <span>·</span>
                                        <span className="is-overdue">{u.tasksOverdue} overdue</span>
                                      </>
                                    )}
                                  </div>
                                </td>
                                <td className="admin-muted-cell">
                                  {formatDateTime(u.lastSignInAt)}
                                </td>
                                <td className="admin-actions-cell">
                                  {canResetPwd && (
                                    <button
                                      type="button"
                                      className="card-icon-btn"
                                      onClick={() => {
                                        setResetTargetUser(u);
                                        setResetPasswordVal('');
                                      }}
                                      title={`Set password for ${u.email}`}
                                      aria-label={`Set password for ${u.email}`}
                                    >
                                      <KeyRound size={14} />
                                    </button>
                                  )}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      className="card-icon-btn card-icon-btn--danger"
                                      onClick={() => setPendingDeleteUser(u)}
                                      disabled={busyUserId === u.id}
                                      title={`Delete ${u.email}`}
                                      aria-label={`Delete ${u.email}`}
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* VIEW 3: PROJECTS */}
              {activeNav === 'projects' && (
                <section className="admin-card" aria-label="All workspace projects">
                  <div className="admin-card-header admin-card-header--split">
                    <div>
                      <h2 className="admin-card-title">
                        All Projects ({filteredProjects.length})
                      </h2>
                      <p className="admin-card-sub">
                        Every user can own up to 3 projects and collaborate on others.
                      </p>
                    </div>
                    <div className="admin-search-box">
                      <Search size={14} aria-hidden="true" />
                      <input
                        type="search"
                        placeholder="Search project or owner…"
                        value={projectSearch}
                        onChange={(e) => setProjectSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Project</th>
                          <th>Owner</th>
                          <th>Tasks</th>
                          <th>Progress</th>
                          <th>Created</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProjects.map((p) => {
                          const pct =
                            p.tasksCount > 0 ? Math.round((p.doneCount / p.tasksCount) * 100) : 0;
                          return (
                            <tr key={p.id}>
                              <td>
                                <span className="admin-user-email">
                                  <Folder size={14} className="admin-kpi-icon--blue" />
                                  {p.name}
                                </span>
                              </td>
                              <td className="admin-muted-cell">{p.ownerEmail || '—'}</td>
                              <td>
                                <div className="admin-task-metrics">
                                  <span>{p.tasksCount} total</span>
                                  <span>·</span>
                                  <span className="is-done">{p.doneCount} done</span>
                                  {p.overdueCount > 0 && (
                                    <>
                                      <span>·</span>
                                      <span className="is-overdue">{p.overdueCount} overdue</span>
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
                              <td className="admin-muted-cell">{formatDateTime(p.createdAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* VIEW 4: ACTIVITIES */}
              {activeNav === 'activities' && (
                <section className="admin-card" aria-label="Activity audit log">
                  <div className="admin-card-header admin-card-header--split">
                    <div className="admin-filter-pills" role="group" aria-label="Filter activity">
                      {[
                        { id: 'all', label: 'All Activity' },
                        { id: 'my', label: 'My Activity' },
                        { id: 'super_admin', label: 'Super Admin Activity' },
                        { id: 'users', label: 'Users Activity' },
                      ].map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          className={`admin-filter-pill${activityFilter === pill.id ? ' is-active' : ''}`}
                          onClick={() => setActivityFilter(pill.id)}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>

                    <div className="admin-search-box">
                      <Search size={14} aria-hidden="true" />
                      <input
                        type="search"
                        placeholder="Filter by email or action…"
                        value={activitySearch}
                        onChange={(e) => setActivitySearch(e.target.value)}
                      />
                    </div>
                  </div>

                  {filteredLogs.length === 0 ? (
                    <p className="admin-empty-state">
                      No activity recorded for this filter yet.
                    </p>
                  ) : (
                    <ul className="admin-activity-list">
                      {filteredLogs.map((log) => {
                        const meta = ACTION_META[log.action] || {
                          label: log.action,
                          tone: 'neutral',
                        };
                        return (
                          <li key={log.id} className="admin-activity-row">
                            <span className={`activity-badge activity-badge--${meta.tone}`}>
                              {meta.label}
                            </span>
                            <div className="admin-activity-body">
                              <span className="admin-activity-desc">{describeActivity(log)}</span>
                              <span className="admin-activity-actor">
                                by <strong>{log.actor_email || 'system'}</strong>
                                <span className={`role-pill role-pill--${log.actor_role || 'user'}`}>
                                  {(log.actor_role || 'user').replace('_', ' ')}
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
                  )}
                </section>
              )}

              {/* VIEW 5: EMAILS (BREVO DAILY QUOTA & LOGS) */}
              {activeNav === 'emails' && (
                <div className="admin-panel-stack">
                  <section className="admin-card" aria-label="Brevo daily email quota">
                    <div className="admin-card-header admin-card-header--split">
                      <div>
                        <h2 className="admin-card-title">
                          <Mail size={16} aria-hidden="true" />
                          <span>Brevo Daily Free-Tier Quota</span>
                        </h2>
                        <p className="admin-card-sub">
                          Resets daily at {emailStats?.resetsAt || '00:00 UTC'} (6:00 AM Asia/Dhaka).
                          Tracks all Brevo emails including Slate notifications &amp; Auth emails.
                        </p>
                      </div>
                      <span
                        className={`admin-email-source-pill${
                          emailStats?.source === 'brevo_live' ? ' is-live' : ''
                        }`}
                      >
                        <span className="admin-email-source-dot" aria-hidden="true" />
                        {emailStats?.source === 'brevo_live' ? 'Live from Brevo' : 'Tracked by Slate'}
                      </span>
                    </div>

                    <div className="admin-email-quota-grid">
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Sent Today</span>
                        <strong className="admin-quota-stat-val">
                          {emailStats?.sentToday ?? 0}
                        </strong>
                        <span className="admin-kpi-meta">
                          {emailStats?.slateSentToday ?? 0} via Slate functions
                        </span>
                      </div>
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Remaining Today</span>
                        <strong
                          className={`admin-quota-stat-val admin-quota-stat-val--${emailQuotaTone}`}
                        >
                          {emailStats?.remainingToday ?? 300}
                        </strong>
                        <span className="admin-kpi-meta">
                          {100 - emailUsagePct}% available
                        </span>
                      </div>
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Daily Free Limit</span>
                        <strong className="admin-quota-stat-val">
                          {emailStats?.dailyLimit ?? 300}
                        </strong>
                        <span className="admin-kpi-meta">
                          Plan: {emailStats?.planType || 'free'}
                        </span>
                      </div>
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Failed Today</span>
                        <strong
                          className={`admin-quota-stat-val${
                            (emailStats?.failedToday ?? 0) > 0 ? ' admin-quota-stat-val--danger' : ''
                          }`}
                        >
                          {emailStats?.failedToday ?? 0}
                        </strong>
                        <span className="admin-kpi-meta">Delivery errors logged</span>
                      </div>
                    </div>

                    <div className="admin-quota-bar-wrap">
                      <div className="admin-quota-bar" role="progressbar" aria-valuenow={emailUsagePct} aria-valuemin={0} aria-valuemax={100}>
                        <div
                          className={`admin-quota-fill admin-quota-fill--${emailQuotaTone}`}
                          style={{ width: `${emailUsagePct}%` }}
                        />
                      </div>
                      <div className="admin-quota-bar-caption">
                        <span>{emailUsagePct}% of daily free limit used</span>
                        <span>
                          {emailStats?.sentToday ?? 0} / {emailStats?.dailyLimit ?? 300} emails
                        </span>
                      </div>
                    </div>
                  </section>

                  <section className="admin-card" aria-label="Recent email delivery logs">
                    <div className="admin-card-header admin-card-header--split">
                      <div>
                        <h2 className="admin-card-title">
                          Recent Email Deliveries ({filteredEmailLogs.length})
                        </h2>
                        <p className="admin-card-sub">
                          Latest transactional emails sent by Slate (Task Assigned, Task Completed, Daily Digest).
                        </p>
                      </div>
                      <div className="admin-search-box">
                        <Search size={14} aria-hidden="true" />
                        <input
                          type="search"
                          placeholder="Search recipient, subject, or type…"
                          value={emailSearch}
                          onChange={(e) => setEmailSearch(e.target.value)}
                        />
                      </div>
                    </div>

                    {filteredEmailLogs.length === 0 ? (
                      <p className="admin-empty-state">
                        No email deliveries logged yet. New Task Assigned, Task Completed, and Daily Digest emails will appear here automatically.
                      </p>
                    ) : (
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Type</th>
                              <th>Recipient</th>
                              <th>Subject</th>
                              <th>Status</th>
                              <th>Sent At</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredEmailLogs.map((log) => {
                              const kindMeta = EMAIL_KIND_META[log.kind] || {
                                label: log.kind || 'Email',
                                tone: 'neutral',
                              };
                              const isFailed = log.status === 'failed';
                              return (
                                <tr key={log.id}>
                                  <td>
                                    <span className={`activity-badge activity-badge--${kindMeta.tone}`}>
                                      {kindMeta.label}
                                    </span>
                                  </td>
                                  <td>
                                    <span className="admin-user-email">{log.recipient_email}</span>
                                  </td>
                                  <td>{log.subject || '—'}</td>
                                  <td>
                                    <span
                                      className={`activity-badge ${
                                        isFailed ? 'activity-badge--danger' : 'activity-badge--success'
                                      }`}
                                    >
                                      {isFailed ? 'Failed' : 'Sent'}
                                    </span>
                                    {isFailed && log.error_message && (
                                      <div className="admin-email-error-note" title={log.error_message}>
                                        {log.error_message}
                                      </div>
                                    )}
                                  </td>
                                  <td className="admin-muted-cell">
                                    {formatDateTime(log.created_at)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* VIEW 6: SECURITY */}
              {activeNav === 'security' && (
                <div className="admin-insights-grid">
                  <section className="admin-card">
                    <h2 className="admin-card-title">Change My Password</h2>
                    <p className="admin-card-sub">
                      Signed in as <strong>{currentUser?.email}</strong>. Update your password
                      anytime.
                    </p>
                    <form className="admin-own-pwd-form" onSubmit={handleOwnPasswordSubmit}>
                      <div className="password-input-wrap">
                        <input
                          type={showOwnPassword ? 'text' : 'password'}
                          className="field-input password-field-input"
                          placeholder="Enter new password (min 6 chars)"
                          value={ownPassword}
                          onChange={(e) => setOwnPassword(e.target.value)}
                          minLength={6}
                          required
                          disabled={updatingOwnPwd}
                        />
                        <button
                          type="button"
                          className="password-eye-btn"
                          onClick={() => setShowOwnPassword((v) => !v)}
                          aria-label={showOwnPassword ? 'Hide password' : 'Show password'}
                        >
                          {showOwnPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={updatingOwnPwd || ownPassword.length < 6}
                      >
                        {updatingOwnPwd ? 'Updating…' : 'Update My Password'}
                      </button>
                    </form>
                  </section>

                  <section className="admin-card">
                    <h2 className="admin-card-title">Role Boundaries</h2>
                    <p className="admin-card-sub">
                      How permissions work across Slate.
                    </p>
                    <ul className="admin-role-guide">
                      <li>
                        <span className="role-pill role-pill--user">User</span>
                        <span>
                          Full control over their own projects (max 3), tasks, and collaborators.
                          Restricted to Status + Collaborator Notes only on others&apos; shared
                          projects. No access to <code>/admin</code>.
                        </span>
                      </li>
                      <li>
                        <span className="role-pill role-pill--admin">Admin</span>
                        <span>
                          Full workspace controls plus <code>/admin</code> access to create users,
                          reset user passwords, and view analytics &amp; activity logs.
                        </span>
                      </li>
                      <li>
                        <span className="role-pill role-pill--super_admin">Super Admin</span>
                        <span>
                          Ultimate control — can promote/demote Admins &amp; Super Admins and delete
                          any account.
                        </span>
                      </li>
                    </ul>
                  </section>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingDeleteUser)}
        title="Delete User Account"
        message={
          pendingDeleteUser
            ? `Permanently delete ${pendingDeleteUser.email} along with all of their projects and tasks? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete User"
        variant="danger"
        busy={Boolean(busyUserId)}
        onConfirm={handleConfirmDeleteUser}
        onCancel={() => setPendingDeleteUser(null)}
      />
    </div>
  );
}
