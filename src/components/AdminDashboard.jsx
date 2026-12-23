import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  Folder,
  HardDrive,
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
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  adminBanUser,
  adminCreateUser,
  adminDeleteUser,
  adminResetUserPassword,
  adminUnbanUser,
  adminUpdateGlobalProjectLimit,
  adminUpdateUserProjectLimit,
  adminUpdateUserRole,
  fetchAdminActivities,
  fetchAdminEmails,
  fetchAdminProjects,
  fetchAdminStorage,
  fetchAdminUsersSummary,
  getCachedAdminSection,
} from '../services/adminApi';
import {
  formatStorageMbValue,
  formatStorageSize,
  resolveCurrentUser,
} from '../utils/adminTelemetry.js';
import ConfirmModal from './ConfirmModal';
import CustomSelect from './CustomSelect';
import '../styles/admin.css';

function SlateLogo() {
  const gradId = useId();
  const topGradId = `${gradId}-top`;
  const midGradId = `${gradId}-mid`;
  const botGradId = `${gradId}-bot`;

  return (
    <svg
      className="brand-logo-svg"
      viewBox="0 0 32 32"
      width="30"
      height="30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={topGradId} x1="4" y1="3" x2="28" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={midGradId} x1="4" y1="11" x2="28" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id={botGradId} x1="4" y1="17" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
      </defs>
      <path
        d="M16 28.5L4.5 22.1C3.83 21.73 3.83 20.77 4.5 20.4L7.4 18.8L16 23.6L24.6 18.8L27.5 20.4C28.17 20.77 28.17 21.73 27.5 22.1L16 28.5Z"
        fill={`url(#${botGradId})`}
      />
      <path
        d="M16 22.2L4.5 15.8C3.83 15.43 3.83 14.47 4.5 14.1L7.4 12.5L16 17.3L24.6 12.5L27.5 14.1C28.17 14.47 28.17 15.43 27.5 15.8L16 22.2Z"
        fill={`url(#${midGradId})`}
      />
      <path
        d="M16 3.5L27.5 9.9C28.17 10.27 28.17 11.23 27.5 11.6L16 18L4.5 11.6C3.83 11.23 3.83 10.27 4.5 9.9L16 3.5Z"
        fill={`url(#${topGradId})`}
      />
      <path
        d="M16 4.7L25.6 10.05L16 15.4L6.4 10.05L16 4.7Z"
        fill="white"
        fillOpacity="0.14"
      />
    </svg>
  );
}

const ACTION_META = {
  admin_user_created: { label: 'User Created', tone: 'accent' },
  admin_user_deleted: { label: 'User Deleted', tone: 'danger' },
  admin_role_updated: { label: 'Role Updated', tone: 'purple' },
  admin_password_reset: { label: 'Password Reset', tone: 'warn' },
  admin_user_banned: { label: 'User Banned', tone: 'danger' },
  admin_user_unbanned: { label: 'User Unbanned', tone: 'success' },
  admin_project_limit_updated: { label: 'Project Limit', tone: 'accent' },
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
  user_banned: { label: 'Account Restricted', tone: 'danger' },
};

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, sub: 'Executive overview & workspace health', group: 'Overview' },
  { id: 'users', label: 'Users & Roles', icon: Users, sub: 'Create accounts, assign roles, reset passwords', group: 'Operations' },
  { id: 'projects', label: 'Projects', icon: Folder, sub: 'All workspace projects & completion status', group: 'Operations' },
  { id: 'activities', label: 'Activities', icon: Activity, sub: 'Audit feed for users, admins & super admins', group: 'Monitoring' },
  { id: 'emails', label: 'Emails', icon: Mail, sub: 'Brevo daily free quota & delivery logs', group: 'Monitoring' },
  { id: 'storage', label: 'Bucket Storage', icon: HardDrive, sub: 'Supabase free-tier storage usage & per-bucket breakdown', group: 'Monitoring' },
  { id: 'security', label: 'Security', icon: ShieldCheck, sub: 'Manage your admin password & role boundaries', group: 'Account' },
];

const NAV_GROUPS = ['Overview', 'Operations', 'Monitoring', 'Account'];

const SLICE_CONFIG = {
  usersSummary: { section: 'users_summary', fetcher: fetchAdminUsersSummary, label: 'Workspace summary & users' },
  projects: { section: 'projects', fetcher: fetchAdminProjects, label: 'Projects' },
  activities: { section: 'activities', fetcher: fetchAdminActivities, label: 'Activity logs' },
  emails: { section: 'emails', fetcher: fetchAdminEmails, label: 'Brevo email quota' },
  storage: { section: 'storage', fetcher: fetchAdminStorage, label: 'Bucket storage' },
};

function createInitialSliceState(section) {
  const cached = getCachedAdminSection(section);
  if (cached) {
    return {
      data: cached.data,
      loading: false,
      refreshing: cached.status === 'stale',
      error: '',
      updatedAt: cached.updatedAt,
    };
  }
  return {
    data: null,
    loading: true,
    refreshing: false,
    error: '',
    updatedAt: null,
  };
}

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
    case 'admin_user_banned':
      return `Banned ${d.target_email || 'user'}${d.reason ? ` (${d.reason})` : ''}`;
    case 'admin_user_unbanned':
      return `Unbanned ${d.target_email || 'user'}`;
    case 'admin_project_limit_updated':
      return d.scope === 'global'
        ? `Set global default project limit to ${d.limit}`
        : `Set project limit for ${d.target_email || 'user'} to ${d.limit ?? 'Default'}`;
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

function SectionErrorCard({ title, message, onRetry, compact = false }) {
  return (
    <div
      className={`admin-error-card${compact ? ' admin-error-card--compact' : ''}`}
      role="alert"
    >
      <AlertCircle size={compact ? 17 : 20} className="admin-error-icon" aria-hidden="true" />
      <div className="admin-error-body">
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

function KpiSkeletonCard() {
  return (
    <div className="admin-kpi-card admin-skeleton-box" aria-busy="true" aria-hidden="true" inert="">
      <div className="admin-kpi-top">
        <span className="admin-skel-bar admin-skel-bar--sm" />
        <span className="admin-skel-dot" />
      </div>
      <span className="admin-skel-bar admin-skel-bar--lg" />
      <span className="admin-skel-bar admin-skel-bar--md" />
    </div>
  );
}

function TableSkeleton({ rows = 5 }) {
  return (
    <div className="admin-skeleton-table" aria-busy="true" aria-hidden="true" inert="">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="admin-skeleton-row">
          <span className="admin-skel-bar admin-skel-bar--md" />
          <span className="admin-skel-bar admin-skel-bar--sm" />
          <span className="admin-skel-bar admin-skel-bar--md" />
          <span className="admin-skel-bar admin-skel-bar--sm" />
        </div>
      ))}
    </div>
  );
}

function QuotaSkeletonCard() {
  return (
    <section className="admin-card admin-skeleton-box" aria-busy="true" aria-hidden="true" inert="">
      <div className="admin-card-header admin-card-header--split">
        <div className="admin-skel-stack">
          <span className="admin-skel-bar admin-skel-bar--md" />
          <span className="admin-skel-bar admin-skel-bar--lg" />
        </div>
        <span className="admin-skel-pill" />
      </div>
      <div className="admin-email-quota-grid">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="admin-quota-stat">
            <span className="admin-skel-bar admin-skel-bar--sm" />
            <span className="admin-skel-bar admin-skel-bar--lg" />
            <span className="admin-skel-bar admin-skel-bar--md" />
          </div>
        ))}
      </div>
      <div className="admin-skel-bar admin-skel-bar--full" />
    </section>
  );
}

export default function AdminDashboard({
  theme,
  onToggleTheme,
  onBackToBoard,
  onSignOut,
  onUpdateOwnPassword,
  showToast,
}) {
  const [usersSlice, setUsersSlice] = useState(() =>
    createInitialSliceState(SLICE_CONFIG.usersSummary.section),
  );
  const [projectsSlice, setProjectsSlice] = useState(() =>
    createInitialSliceState(SLICE_CONFIG.projects.section),
  );
  const [activitiesSlice, setActivitiesSlice] = useState(() =>
    createInitialSliceState(SLICE_CONFIG.activities.section),
  );
  const [emailsSlice, setEmailsSlice] = useState(() =>
    createInitialSliceState(SLICE_CONFIG.emails.section),
  );
  const [storageSlice, setStorageSlice] = useState(() =>
    createInitialSliceState(SLICE_CONFIG.storage.section),
  );

  const [activeNav, setActiveNav] = useState('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Create user form (inline on Users page)
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState('user');
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [creating, setCreating] = useState(false);

  // Search & filters
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('all');
  const [busyUserId, setBusyUserId] = useState(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState(null);
  const [resetTargetUser, setResetTargetUser] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [banTargetUser, setBanTargetUser] = useState(null);
  const [banReasonVal, setBanReasonVal] = useState('');
  const [previewAvatar, setPreviewAvatar] = useState(null);
  const [globalLimitDraft, setGlobalLimitDraft] = useState('');
  const [savingGlobalLimit, setSavingGlobalLimit] = useState(false);

  // Activity, Email, & Storage filters
  const [activityFilter, setActivityFilter] = useState('all');
  const [activityCategoryFilter, setActivityCategoryFilter] = useState('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [emailSearch, setEmailSearch] = useState('');
  const [emailStatusFilter, setEmailStatusFilter] = useState('all');
  const [emailKindFilter, setEmailKindFilter] = useState('all');
  const [bucketSearch, setBucketSearch] = useState('');
  const [bucketVisibilityFilter, setBucketVisibilityFilter] = useState('all');

  // Own password change
  const [ownPassword, setOwnPassword] = useState('');
  const [showOwnPassword, setShowOwnPassword] = useState(false);
  const [updatingOwnPwd, setUpdatingOwnPwd] = useState(false);

  const isDark = theme === 'dark';

  const mountedRef = useRef(true);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const seqRef = useRef({
    usersSummary: 0,
    projects: 0,
    activities: 0,
    emails: 0,
    storage: 0,
  });

  const getSetter = useCallback((sliceKey) => {
    switch (sliceKey) {
      case 'usersSummary':
        return setUsersSlice;
      case 'projects':
        return setProjectsSlice;
      case 'activities':
        return setActivitiesSlice;
      case 'emails':
        return setEmailsSlice;
      case 'storage':
        return setStorageSlice;
      default:
        return null;
    }
  }, []);

  const loadSlice = useCallback(
    async (sliceKey, { force = false, silentToast = false } = {}) => {
      const cfg = SLICE_CONFIG[sliceKey];
      const setSlice = getSetter(sliceKey);
      if (!cfg || !setSlice) return false;

      const reqSeq = (seqRef.current[sliceKey] += 1);
      let hadData = false;

      setSlice((prev) => {
        hadData = Boolean(prev.data);
        return {
          ...prev,
          loading: !prev.data,
          refreshing: Boolean(prev.data),
          error: prev.data ? prev.error : '',
        };
      });

      try {
        const res = await cfg.fetcher({ force });
        if (!mountedRef.current || seqRef.current[sliceKey] !== reqSeq) return true;
        setSlice({
          data: res,
          loading: false,
          refreshing: false,
          error: '',
          updatedAt: Date.now(),
        });
        return true;
      } catch (err) {
        if (!mountedRef.current || seqRef.current[sliceKey] !== reqSeq) return false;
        const errMsg = err?.message || `Failed to load ${cfg.label.toLowerCase()}.`;
        setSlice((prev) => {
          const keepData = Boolean(prev.data);
          if (keepData && !silentToast) {
            showToastRef.current?.({ message: errMsg, variant: 'error' });
          }
          return {
            ...prev,
            loading: false,
            refreshing: false,
            error: keepData ? '' : errMsg,
          };
        });
        return false;
      }
    },
    [getSetter],
  );

  useEffect(() => {
    mountedRef.current = true;
    const keys = Object.keys(SLICE_CONFIG);
    for (const sliceKey of keys) {
      const { section } = SLICE_CONFIG[sliceKey];
      const cached = getCachedAdminSection(section);
      if (cached?.status === 'fresh') {
        const setSlice = getSetter(sliceKey);
        setSlice?.({
          data: cached.data,
          loading: false,
          refreshing: false,
          error: '',
          updatedAt: cached.updatedAt,
        });
      } else if (cached?.status === 'stale') {
        const setSlice = getSetter(sliceKey);
        setSlice?.({
          data: cached.data,
          loading: false,
          refreshing: true,
          error: '',
          updatedAt: cached.updatedAt,
        });
        loadSlice(sliceKey, { force: true, silentToast: true });
      } else {
        loadSlice(sliceKey, { force: false, silentToast: true });
      }
    }

    return () => {
      mountedRef.current = false;
    };
  }, [getSetter, loadSlice]);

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

  const handleRefreshAll = useCallback(async () => {
    const keys = Object.keys(SLICE_CONFIG);
    const results = await Promise.all(
      keys.map((key) => loadSlice(key, { force: true, silentToast: true })),
    );
    if (results.some((ok) => !ok)) {
      const anyHadCachedData = [
        usersSlice.data,
        projectsSlice.data,
        activitiesSlice.data,
        emailsSlice.data,
        storageSlice.data,
      ].some(Boolean);
      if (anyHadCachedData) {
        showToastRef.current?.({
          message: 'Some telemetry sections could not be refreshed.',
          variant: 'error',
        });
      }
    }
  }, [
    activitiesSlice.data,
    emailsSlice.data,
    loadSlice,
    projectsSlice.data,
    storageSlice.data,
    usersSlice.data,
  ]);

  const currentUser = useMemo(
    () =>
      resolveCurrentUser({
        usersSummary: usersSlice,
        projects: projectsSlice,
        activities: activitiesSlice,
        emails: emailsSlice,
        storage: storageSlice,
      }),
    [usersSlice, projectsSlice, activitiesSlice, emailsSlice, storageSlice],
  );

  const isSuperAdmin = currentUser?.role === 'super_admin';
  const summary = usersSlice.data?.summary || null;
  const defaultProjectLimit = summary?.defaultProjectLimit ?? 3;
  const usersList = usersSlice.data?.users || [];
  const projectsList = projectsSlice.data?.projects || [];
  const activityLogs = activitiesSlice.data?.activityLogs || [];
  const emailStats = emailsSlice.data?.emailStats || null;
  const emailLogs = emailsSlice.data?.emailLogs || [];
  const storageStats = storageSlice.data?.storageStats || null;
  const bucketsList = storageSlice.data?.buckets || [];

  const anyRefreshing =
    usersSlice.refreshing ||
    projectsSlice.refreshing ||
    activitiesSlice.refreshing ||
    emailsSlice.refreshing ||
    storageSlice.refreshing;

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  const emailUsagePct =
    emailStats && emailStats.dailyLimit > 0
      ? Math.min(100, Math.round((emailStats.sentToday / emailStats.dailyLimit) * 100))
      : 0;
  const emailQuotaTone =
    emailUsagePct >= 90 ? 'danger' : emailUsagePct >= 75 ? 'warn' : 'ok';

  const storageUsagePct = storageStats ? Math.min(100, Math.max(0, storageStats.usagePct || 0)) : 0;
  const storageQuotaTone =
    storageUsagePct >= 90 ? 'danger' : storageUsagePct >= 75 ? 'warn' : 'ok';

  const filteredEmailLogs = useMemo(() => {
    const q = emailSearch.trim().toLowerCase();
    return emailLogs.filter((log) => {
      if (emailStatusFilter !== 'all' && log.status !== emailStatusFilter) return false;
      if (emailKindFilter !== 'all' && log.kind !== emailKindFilter) return false;
      if (q) {
        const kindLabel = EMAIL_KIND_META[log.kind]?.label || log.kind || '';
        const text = `${log.recipient_email || ''} ${log.subject || ''} ${kindLabel} ${log.status || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [emailLogs, emailSearch, emailStatusFilter, emailKindFilter]);

  const filteredBuckets = useMemo(() => {
    const q = bucketSearch.trim().toLowerCase();
    return bucketsList.filter((b) => {
      if (bucketVisibilityFilter === 'public' && !b.public) return false;
      if (bucketVisibilityFilter === 'private' && b.public) return false;
      if (q) {
        const vis = b.public ? 'public' : 'private';
        if (!`${b.name || ''} ${b.id || ''} ${vis}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [bucketsList, bucketSearch, bucketVisibilityFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userStatusFilter === 'banned' && !u.isBanned) return false;
      if (userStatusFilter === 'active' && u.isBanned) return false;
      if (userStatusFilter === 'unverified' && u.emailConfirmed) return false;
      if (q && !u.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [usersList, userSearch, userRoleFilter, userStatusFilter]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projectsList.filter((p) => {
      if (projectStatusFilter === 'overdue' && p.overdueCount === 0) return false;
      if (projectStatusFilter === 'completed' && (p.tasksCount === 0 || p.doneCount < p.tasksCount)) return false;
      if (projectStatusFilter === 'active' && p.tasksCount > 0 && p.doneCount === p.tasksCount) return false;
      if (q) {
        if (!p.name.toLowerCase().includes(q) && !p.ownerEmail.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [projectsList, projectSearch, projectStatusFilter]);

  const filteredLogs = useMemo(() => {
    const q = activitySearch.trim().toLowerCase();
    return activityLogs.filter((log) => {
      if (activityFilter === 'my' && log.actor_id !== currentUser?.id) return false;
      if (activityFilter === 'super_admin' && log.actor_role !== 'super_admin') return false;
      if (activityFilter === 'users' && log.actor_role !== 'user') return false;
      if (activityCategoryFilter === 'tasks' && !String(log.action || '').startsWith('task_') && log.action !== 'collaborator_note_updated') return false;
      if (activityCategoryFilter === 'projects' && !String(log.action || '').startsWith('project_')) return false;
      if (activityCategoryFilter === 'collaborators' && !String(log.action || '').startsWith('collaborator_')) return false;
      if (activityCategoryFilter === 'admin' && !String(log.action || '').startsWith('admin_')) return false;
      if (q) {
        const text = `${log.actor_email} ${log.action} ${describeActivity(log)}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [activityLogs, activityFilter, activityCategoryFilter, activitySearch, currentUser?.id]);

  const topUsers = useMemo(() => {
    return [...usersList]
      .sort((a, b) => b.tasksOwned + b.tasksAssigned - (a.tasksOwned + a.tasksAssigned))
      .slice(0, 6);
  }, [usersList]);

  const handleSelectNav = (id) => {
    setActiveNav(id);
    setMobileNavOpen(false);
  };

  const refreshMutationSlices = useCallback(async () => {
    await Promise.allSettled([
      loadSlice('usersSummary', { force: true, silentToast: true }),
      loadSlice('projects', { force: true, silentToast: true }),
      loadSlice('activities', { force: true, silentToast: true }),
    ]);
  }, [loadSlice]);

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
      await refreshMutationSlices();
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not create user.', variant: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleBanUserSubmit = async (event) => {
    event.preventDefault();
    if (!banTargetUser) return;
    const target = banTargetUser;
    setBusyUserId(target.id);
    try {
      const res = await adminBanUser(target.id, banReasonVal.trim());
      setBanTargetUser(null);
      setBanReasonVal('');
      showToast?.({
        message: res?.emailSent
          ? `Banned ${target.email} and sent restriction email.`
          : `Banned ${target.email}.`,
      });
      await Promise.allSettled([
        refreshMutationSlices(),
        loadSlice('emails', { force: true, silentToast: true }),
      ]);
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not ban user.', variant: 'error' });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveGlobalProjectLimit = async (event) => {
    event.preventDefault();
    const parsed = Number(globalLimitDraft === '' ? defaultProjectLimit : globalLimitDraft);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
      showToast?.({ message: 'Global project limit must be between 1 and 50.', variant: 'error' });
      return;
    }
    setSavingGlobalLimit(true);
    try {
      await adminUpdateGlobalProjectLimit(parsed);
      showToast?.({ message: `Global default project limit updated to ${parsed}.` });
      setGlobalLimitDraft('');
      await refreshMutationSlices();
    } catch (err) {
      showToast?.({ message: err?.message || 'Failed to update global project limit.', variant: 'error' });
    } finally {
      setSavingGlobalLimit(false);
    }
  };

  const handleUserProjectLimitChange = async (targetUser, rawValue) => {
    const nextLimit = rawValue === 'default' ? null : Number(rawValue);
    setBusyUserId(targetUser.id);
    try {
      await adminUpdateUserProjectLimit(targetUser.id, nextLimit);
      showToast?.({
        message:
          nextLimit === null
            ? `Reset ${targetUser.email} to global default (${defaultProjectLimit} projects).`
            : `Updated ${targetUser.email} project limit to ${nextLimit}.`,
      });
      await refreshMutationSlices();
    } catch (err) {
      showToast?.({ message: err?.message || 'Failed to update user project limit.', variant: 'error' });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleUnbanUser = async (user) => {
    setBusyUserId(user.id);
    try {
      await adminUnbanUser(user.id);
      showToast?.({ message: `Unbanned ${user.email}. They can sign in again.` });
      await refreshMutationSlices();
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not unban user.', variant: 'error' });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    if (user.role === nextRole) return;
    setBusyUserId(user.id);
    try {
      await adminUpdateUserRole(user.id, nextRole);
      showToast?.({ message: `Updated ${user.email} to ${nextRole.replace('_', ' ')}` });
      await refreshMutationSlices();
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
      await refreshMutationSlices();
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
      await refreshMutationSlices();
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

  const getNavBadge = (id) => {
    if (id === 'users') return usersSlice.data ? usersList.length : null;
    if (id === 'projects') return projectsSlice.data ? projectsList.length : null;
    if (id === 'activities') return activitiesSlice.data ? activityLogs.length : null;
    if (id === 'emails' && emailStats) return `${emailStats.sentToday}/${emailStats.dailyLimit}`;
    if (id === 'storage' && storageStats) return formatStorageSize(storageStats.usedBytes);
    return null;
  };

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
            <SlateLogo />
            <div className="admin-brand-text">
              <div className="admin-brand-heading">
                <span className="admin-brand-title">Slate</span>
                <span className="admin-brand-tag">Admin</span>
              </div>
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
          {NAV_GROUPS.map((groupName) => {
            const items = NAV_ITEMS.filter((item) => item.group === groupName);
            return (
              <div key={groupName} className="admin-nav-group">
                <h2 className="sidebar-heading">{groupName}</h2>
                <div className="admin-nav-list">
                  {items.map(({ id, label, icon: Icon }) => {
                    const badge = getNavBadge(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`admin-nav-item${activeNav === id ? ' is-active' : ''}`}
                        onClick={() => handleSelectNav(id)}
                        aria-current={activeNav === id ? 'page' : undefined}
                      >
                        <span className="admin-nav-item-left">
                          <Icon size={15} aria-hidden="true" />
                          <span>{label}</span>
                        </span>
                        {badge !== null && badge !== undefined && (
                          <span className="admin-nav-count">{badge}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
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
            <div className="admin-topbar-titles">
              <h1 className="admin-page-title">{activeNavMeta.label}</h1>
              <p className="admin-page-sub">{activeNavMeta.sub}</p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleRefreshAll}
            disabled={anyRefreshing}
          >
            <RefreshCw size={15} className={anyRefreshing ? 'auth-spinner' : ''} aria-hidden="true" />
            <span>{anyRefreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </header>

        <main className="admin-main">
          {/* VIEW 1: DASHBOARD OVERVIEW */}
          {activeNav === 'dashboard' && (
            <div className="admin-panel-stack">
              <p className="visually-hidden" role="status">
                {usersSlice.loading || emailsSlice.loading || storageSlice.loading
                  ? 'Loading dashboard metrics…'
                  : ''}
              </p>

              <section className="admin-kpi-grid" aria-label="Workspace metrics">
                {/* Core 5 KPI Cards (usersSummary slice) */}
                {usersSlice.data && summary ? (
                  <>
                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Total Users</span>
                        <Users size={16} className="admin-kpi-icon admin-kpi-icon--blue" aria-hidden="true" />
                      </div>
                      <div className="admin-kpi-value">{summary.totalUsers}</div>
                      <div className="admin-kpi-meta">
                        {summary.confirmedUsers} verified · {summary.superAdmins} super admin
                      </div>
                    </div>

                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Projects</span>
                        <Folder size={16} className="admin-kpi-icon admin-kpi-icon--purple" aria-hidden="true" />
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
                        <Layers size={16} className="admin-kpi-icon admin-kpi-icon--blue" aria-hidden="true" />
                      </div>
                      <div className="admin-kpi-value">{summary.totalTasks}</div>
                      <div className="admin-kpi-meta">
                        {summary.todoTasks} To Do · {summary.inProgressTasks} In Progress
                      </div>
                    </div>

                    <div className="admin-kpi-card">
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Completed</span>
                        <CheckCircle2 size={16} className="admin-kpi-icon admin-kpi-icon--green" aria-hidden="true" />
                      </div>
                      <div className="admin-kpi-value">{summary.doneTasks}</div>
                      <div className="admin-kpi-meta">{completionPct}% completion rate</div>
                    </div>

                    <div
                      className={`admin-kpi-card${summary.overdueTasks > 0 ? ' admin-kpi-card--danger' : ''}`}
                    >
                      <div className="admin-kpi-top">
                        <span className="admin-kpi-label">Overdue</span>
                        <AlertCircle size={16} className="admin-kpi-icon admin-kpi-icon--red" aria-hidden="true" />
                      </div>
                      <div className="admin-kpi-value">{summary.overdueTasks}</div>
                      <div className="admin-kpi-meta">Across all projects</div>
                    </div>
                  </>
                ) : usersSlice.error ? (
                  <div className="admin-kpi-error-span">
                    <SectionErrorCard
                      compact
                      title="Workspace metrics unavailable"
                      message={usersSlice.error}
                      onRetry={() => loadSlice('usersSummary', { force: true })}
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

                {/* KPI 6: Brevo Quota Today (emails slice) */}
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
                    onClick={() => handleSelectNav('emails')}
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
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => loadSlice('emails', { force: true })}
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                ) : (
                  <KpiSkeletonCard />
                )}

                {/* KPI 7: Bucket Storage (storage slice) */}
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
                    onClick={() => handleSelectNav('storage')}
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
                    <div className="admin-kpi-value">
                      {formatStorageSize(storageStats.usedBytes)}
                    </div>
                    <div className="admin-kpi-meta">
                      {formatStorageSize(storageStats.remainingBytes)} remaining of 1,024 MB ·{' '}
                      {storageStats.totalBuckets} bucket{storageStats.totalBuckets === 1 ? '' : 's'}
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
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => loadSlice('storage', { force: true })}
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                ) : (
                  <KpiSkeletonCard />
                )}

                {/* KPI 8: Banned / Restricted Users (balances 4x2 KPI grid!) */}
                {usersSlice.data && summary ? (
                  <button
                    type="button"
                    className={`admin-kpi-card admin-kpi-card--clickable${
                      (summary.bannedUsers || 0) > 0 ? ' admin-kpi-card--danger' : ''
                    }`}
                    onClick={() => handleSelectNav('users')}
                  >
                    <div className="admin-kpi-top">
                      <span className="admin-kpi-label">Restricted Users</span>
                      <Ban
                        size={16}
                        aria-hidden="true"
                        className={`admin-kpi-icon ${
                          (summary.bannedUsers || 0) > 0
                            ? 'admin-kpi-icon--red'
                            : 'admin-kpi-icon--green'
                        }`}
                      />
                    </div>
                    <div className="admin-kpi-value">{summary.bannedUsers || 0}</div>
                    <div className="admin-kpi-meta">
                      {(summary.bannedUsers || 0) > 0
                        ? 'Blocked from signing in · Manage'
                        : 'All accounts active · Manage'}
                    </div>
                  </button>
                ) : usersSlice.error ? (
                  <div className="admin-kpi-card admin-kpi-card--error">
                    <div className="admin-kpi-top">
                      <span className="admin-kpi-label">Restricted Users</span>
                      <AlertCircle size={16} className="admin-kpi-icon admin-kpi-icon--red" aria-hidden="true" />
                    </div>
                    <div className="admin-kpi-meta">{usersSlice.error}</div>
                  </div>
                ) : (
                  <KpiSkeletonCard />
                )}
              </section>

              <div className="admin-insights-grid">
                {/* Task Status Distribution */}
                <section className="admin-card">
                  <h2 className="admin-card-title">Task Status Distribution</h2>
                  {usersSlice.data && summary ? (
                    <>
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
                    </>
                  ) : usersSlice.error ? (
                    <SectionErrorCard
                      compact
                      title="Could not load task distribution"
                      message={usersSlice.error}
                      onRetry={() => loadSlice('usersSummary', { force: true })}
                    />
                  ) : (
                    <div className="admin-skeleton-stack" aria-busy="true" aria-hidden="true" inert="">
                      <span className="admin-skel-bar admin-skel-bar--md" />
                      <span className="admin-skel-bar admin-skel-bar--full" />
                      <span className="admin-skel-bar admin-skel-bar--lg" />
                    </div>
                  )}
                </section>

                {/* Top Active Users */}
                <section className="admin-card">
                  <h2 className="admin-card-title">Top Active Users</h2>
                  <p className="admin-card-sub">Ranked by owned + assigned workload.</p>
                  {banTargetUser && (
                  <form className="admin-reset-pwd-bar admin-ban-bar" onSubmit={handleBanUserSubmit}>
                    <span>
                      Restrict &amp; ban <strong>{banTargetUser.email}</strong> (sends immediate email):
                    </span>
                    <input
                      type="text"
                      className="field-input admin-reset-pwd-input"
                      placeholder="Reason (optional, e.g. Policy violation)"
                      maxLength={300}
                      value={banReasonVal}
                      onChange={(e) => setBanReasonVal(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="btn btn-danger btn-sm"
                      disabled={busyUserId === banTargetUser.id}
                    >
                      Confirm Ban &amp; Email
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setBanTargetUser(null);
                        setBanReasonVal('');
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                )}

                {usersSlice.data ? (
                    topUsers.length === 0 ? (
                      <p className="admin-empty-state">No users found.</p>
                    ) : (
                      <ul className="admin-leaderboard">
                        {topUsers.map((u) => {
                          const total = u.tasksOwned + u.tasksAssigned;
                          const pct =
                            u.tasksOwned > 0 ? Math.round((u.tasksDone / u.tasksOwned) * 100) : 0;
                          return (
                            <li key={u.id} className="admin-leader-row">
                              <div className="admin-leader-info">
                                {u.avatarUrl ? (
                                  <button
                                    type="button"
                                    className="admin-avatar-btn"
                                    onClick={() => setPreviewAvatar({ url: u.avatarUrl, email: u.email })}
                                    title={`View ${u.email}'s profile photo`}
                                    aria-label={`View ${u.email}'s profile photo`}
                                  >
                                    <img
                                      src={u.avatarUrl}
                                      alt={u.email}
                                      className="admin-user-avatar"
                                    />
                                  </button>
                                ) : (
                                  <span className="admin-user-avatar-fallback" aria-hidden="true">
                                    {(u.email || '?').charAt(0).toUpperCase()}
                                  </span>
                                )}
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
                    )
                  ) : usersSlice.error ? (
                    <SectionErrorCard
                      compact
                      title="Could not load user leaderboard"
                      message={usersSlice.error}
                      onRetry={() => loadSlice('usersSummary', { force: true })}
                    />
                  ) : (
                    <TableSkeleton rows={4} />
                  )}
                </section>

                {/* Recent Activity (activities slice) */}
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

                  {activitiesSlice.data ? (
                    activityLogs.length === 0 ? (
                      <p className="admin-empty-state">No activity recorded yet.</p>
                    ) : (
                      <ul className="admin-activity-list">
                        {activityLogs.slice(0, 6).map((log) => {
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
                    )
                  ) : activitiesSlice.error ? (
                    <SectionErrorCard
                      compact
                      title="Could not load recent activity"
                      message={activitiesSlice.error}
                      onRetry={() => loadSlice('activities', { force: true })}
                    />
                  ) : (
                    <TableSkeleton rows={4} />
                  )}
                </section>
              </div>
            </div>
          )}

          {/* VIEW 2: USERS & ROLES */}
          {activeNav === 'users' && (
            <div className="admin-panel-stack">
              <p className="visually-hidden" role="status">
                {usersSlice.loading ? 'Loading users directory…' : ''}
              </p>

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
                    <CustomSelect
                      id="admin-new-role"
                      value={newRole}
                      onChange={setNewRole}
                      disabled={creating}
                      ariaLabel="Role"
                      options={[
                        { value: 'user', label: 'User' },
                        ...(isSuperAdmin
                          ? [
                              { value: 'admin', label: 'Admin' },
                              { value: 'super_admin', label: 'Super Admin' },
                            ]
                          : []),
                      ]}
                    />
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
                    <h2 className="admin-card-title">
                      All Users ({usersSlice.data ? filteredUsers.length : '—'})
                    </h2>
                    <p className="admin-card-sub">
                      Assign roles, set passwords, inspect workload, or remove accounts.
                    </p>
                  </div>
                  <div className="admin-filter-row">
                    <div className="admin-search-box">
                      <Search size={14} aria-hidden="true" />
                      <input
                        type="search"
                        placeholder="Search by email…"
                        aria-label="Search users by email"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                      />
                    </div>
                    <div className="admin-filter-select-slot">
                      <CustomSelect
                        ariaLabel="Filter users by role"
                        value={userRoleFilter}
                        onChange={setUserRoleFilter}
                        options={[
                          { value: 'all', label: 'All Roles' },
                          { value: 'super_admin', label: 'Super Admin' },
                          { value: 'admin', label: 'Admin' },
                          { value: 'user', label: 'User' },
                        ]}
                      />
                    </div>
                    <div className="admin-filter-select-slot">
                      <CustomSelect
                        ariaLabel="Filter users by status"
                        value={userStatusFilter}
                        onChange={setUserStatusFilter}
                        options={[
                          { value: 'all', label: 'All Status' },
                          { value: 'active', label: 'Active' },
                          { value: 'banned', label: 'Banned / Restricted' },
                          { value: 'unverified', label: 'Unverified' },
                        ]}
                      />
                    </div>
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

                {banTargetUser && (
                  <form className="admin-reset-pwd-bar admin-ban-bar" onSubmit={handleBanUserSubmit}>
                    <span>
                      Restrict &amp; ban <strong>{banTargetUser.email}</strong> (sends immediate email):
                    </span>
                    <input
                      type="text"
                      className="field-input admin-reset-pwd-input"
                      placeholder="Reason (optional, e.g. Policy violation)"
                      maxLength={300}
                      value={banReasonVal}
                      onChange={(e) => setBanReasonVal(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="btn btn-danger btn-sm"
                      disabled={busyUserId === banTargetUser.id}
                    >
                      Confirm Ban &amp; Email
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setBanTargetUser(null);
                        setBanReasonVal('');
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                )}

                {usersSlice.data ? (
                  <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Users table">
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
                                <div className="admin-user-identity">
                                  {u.avatarUrl ? (
                                    <button
                                      type="button"
                                      className="admin-avatar-btn"
                                      onClick={() => setPreviewAvatar({ url: u.avatarUrl, email: u.email })}
                                      title={`View ${u.email}'s profile photo`}
                                      aria-label={`View ${u.email}'s profile photo`}
                                    >
                                      <img
                                        src={u.avatarUrl}
                                        alt={u.email}
                                        className="admin-user-avatar"
                                      />
                                    </button>
                                  ) : (
                                    <span className="admin-user-avatar-fallback" aria-hidden="true">
                                      {(u.email || '?').charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                  <div className="admin-user-cell">
                                    <span className="admin-user-email">
                                      {u.email}
                                      {isSelf && <span className="admin-you-tag">YOU</span>}
                                      {u.isBanned && (
                                        <span
                                          className="admin-banned-tag"
                                          title={u.banReason || 'Account restricted'}
                                        >
                                          BANNED
                                        </span>
                                      )}
                                    </span>
                                    <span className="admin-user-meta">
                                      {u.emailConfirmed ? 'Verified' : 'Unconfirmed'} · Joined{' '}
                                      {formatDateTime(u.createdAt)}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                {canChangeRole ? (
                                  <div className="admin-role-select-slot">
                                    <CustomSelect
                                      value={u.role}
                                      disabled={busyUserId === u.id}
                                      onChange={(next) => handleRoleChange(u, next)}
                                      ariaLabel={`Role for ${u.email}`}
                                      options={[
                                        { value: 'user', label: 'User' },
                                        { value: 'admin', label: 'Admin' },
                                        ...(isSuperAdmin
                                          ? [{ value: 'super_admin', label: 'Super Admin' }]
                                          : []),
                                      ]}
                                    />
                                  </div>
                                ) : (
                                  <span className={`role-pill role-pill--${u.role}`}>
                                    {u.role === 'super_admin' && <Crown size={11} />}
                                    <span>{u.role.replace('_', ' ')}</span>
                                  </span>
                                )}
                              </td>
                              <td>
                                <div className="admin-project-limit-cell">
                                  <span className="admin-num-pill">
                                    {u.projectsCount} / {u.effectiveProjectLimit ?? defaultProjectLimit}
                                  </span>
                                  <div className="admin-limit-select-slot">
                                    <CustomSelect
                                      value={
                                        u.projectLimit === null || u.projectLimit === undefined
                                          ? 'default'
                                          : String(u.projectLimit)
                                      }
                                      disabled={busyUserId === u.id}
                                      onChange={(val) => handleUserProjectLimitChange(u, val)}
                                      ariaLabel={`Project limit for ${u.email}`}
                                      options={[
                                        { value: 'default', label: `Default (${defaultProjectLimit})` },
                                        { value: '1', label: '1 project' },
                                        { value: '2', label: '2 projects' },
                                        { value: '3', label: '3 projects' },
                                        { value: '5', label: '5 projects' },
                                        { value: '10', label: '10 projects' },
                                        { value: '15', label: '15 projects' },
                                        { value: '25', label: '25 projects' },
                                        { value: '50', label: '50 projects' },
                                      ]}
                                    />
                                  </div>
                                </div>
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
                                {canDelete &&
                                  (u.isBanned ? (
                                    <button
                                      type="button"
                                      className="card-icon-btn"
                                      onClick={() => handleUnbanUser(u)}
                                      disabled={busyUserId === u.id}
                                      title={`Unban ${u.email}`}
                                      aria-label={`Unban ${u.email}`}
                                    >
                                      <CheckCircle2 size={14} />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="card-icon-btn card-icon-btn--danger"
                                      onClick={() => {
                                        setResetTargetUser(null);
                                        setBanTargetUser(u);
                                        setBanReasonVal('');
                                      }}
                                      disabled={busyUserId === u.id}
                                      title={`Ban / restrict ${u.email}`}
                                      aria-label={`Ban / restrict ${u.email}`}
                                    >
                                      <Ban size={14} />
                                    </button>
                                  ))}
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
                ) : usersSlice.error ? (
                  <SectionErrorCard
                    title="Could not load users directory"
                    message={usersSlice.error}
                    onRetry={() => loadSlice('usersSummary', { force: true })}
                  />
                ) : (
                  <TableSkeleton rows={6} />
                )}
              </section>
            </div>
          )}

          {/* VIEW 3: PROJECTS */}
          {activeNav === 'projects' && (
            <section className="admin-card" aria-label="All workspace projects">
              <p className="visually-hidden" role="status">
                {projectsSlice.loading ? 'Loading workspace projects…' : ''}
              </p>
              <div className="admin-card-header admin-card-header--split">
                <div>
                  <h2 className="admin-card-title">
                    All Projects ({projectsSlice.data ? filteredProjects.length : '—'})
                  </h2>
                  <p className="admin-card-sub">
                    Global default: <strong>{defaultProjectLimit}</strong> projects per user (override per user in Users &amp; Roles).
                  </p>
                </div>
                <div className="admin-filter-row">
                  <form className="admin-global-limit-form" onSubmit={handleSaveGlobalProjectLimit}>
                    <label htmlFor="admin-global-limit-input" className="admin-global-limit-label">
                      Default limit:
                    </label>
                    <input
                      id="admin-global-limit-input"
                      type="number"
                      min={1}
                      max={50}
                      className="admin-global-limit-input"
                      value={globalLimitDraft === '' ? defaultProjectLimit : globalLimitDraft}
                      onChange={(e) => setGlobalLimitDraft(e.target.value)}
                      disabled={savingGlobalLimit}
                    />
                    <button
                      type="submit"
                      className="btn btn-secondary btn-sm"
                      disabled={
                        savingGlobalLimit ||
                        Number(globalLimitDraft === '' ? defaultProjectLimit : globalLimitDraft) ===
                          defaultProjectLimit
                      }
                    >
                      {savingGlobalLimit ? 'Saving…' : 'Save'}
                    </button>
                  </form>
                  <div className="admin-search-box">
                    <Search size={14} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search project or owner…"
                      aria-label="Search projects"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                    />
                  </div>
                  <div className="admin-filter-select-slot">
                    <CustomSelect
                      ariaLabel="Filter projects by status"
                      value={projectStatusFilter}
                      onChange={setProjectStatusFilter}
                      options={[
                        { value: 'all', label: 'All Projects' },
                        { value: 'overdue', label: 'Has Overdue' },
                        { value: 'active', label: 'In Progress' },
                        { value: 'completed', label: 'Completed' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {projectsSlice.data ? (
                <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Projects table">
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
                                <Folder size={14} className="admin-kpi-icon--blue" aria-hidden="true" />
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
              ) : projectsSlice.error ? (
                <SectionErrorCard
                  title="Could not load projects"
                  message={projectsSlice.error}
                  onRetry={() => loadSlice('projects', { force: true })}
                />
              ) : (
                <TableSkeleton rows={6} />
              )}
            </section>
          )}

          {/* VIEW 4: ACTIVITIES */}
          {activeNav === 'activities' && (
            <section className="admin-card" aria-label="Activity audit log">
              <p className="visually-hidden" role="status">
                {activitiesSlice.loading ? 'Loading activity logs…' : ''}
              </p>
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

                <div className="admin-filter-row">
                  <div className="admin-filter-select-slot">
                    <CustomSelect
                      ariaLabel="Filter activity by category"
                      value={activityCategoryFilter}
                      onChange={setActivityCategoryFilter}
                      options={[
                        { value: 'all', label: 'All Actions' },
                        { value: 'tasks', label: 'Tasks' },
                        { value: 'projects', label: 'Projects' },
                        { value: 'collaborators', label: 'Collaborators' },
                        { value: 'admin', label: 'Admin / Users' },
                      ]}
                    />
                  </div>
                  <div className="admin-search-box">
                    <Search size={14} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Filter by email or action…"
                      aria-label="Search activities"
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {activitiesSlice.data ? (
                filteredLogs.length === 0 ? (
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
                )
              ) : activitiesSlice.error ? (
                <SectionErrorCard
                  title="Could not load activity audit log"
                  message={activitiesSlice.error}
                  onRetry={() => loadSlice('activities', { force: true })}
                />
              ) : (
                <TableSkeleton rows={6} />
              )}
            </section>
          )}

          {/* VIEW 5: EMAILS (BREVO DAILY QUOTA & LOGS) */}
          {activeNav === 'emails' && (
            <div className="admin-panel-stack">
              <p className="visually-hidden" role="status">
                {emailsSlice.loading ? 'Loading Brevo email quota and logs…' : ''}
              </p>

              {emailsSlice.data ? (
                <>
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
                      <div
                        className="admin-quota-bar"
                        role="progressbar"
                        aria-label="Brevo daily free-tier email quota used"
                        aria-valuenow={emailUsagePct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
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
                      <div className="admin-filter-row">
                        <div className="admin-search-box">
                          <Search size={14} aria-hidden="true" />
                          <input
                            type="search"
                            placeholder="Search recipient or subject…"
                            aria-label="Search email deliveries"
                            value={emailSearch}
                            onChange={(e) => setEmailSearch(e.target.value)}
                          />
                        </div>
                        <div className="admin-filter-select-slot">
                          <CustomSelect
                            ariaLabel="Filter emails by type"
                            value={emailKindFilter}
                            onChange={setEmailKindFilter}
                            options={[
                              { value: 'all', label: 'All Types' },
                              { value: 'task_assigned', label: 'Task Assigned' },
                              { value: 'task_completed', label: 'Task Completed' },
                              { value: 'daily_digest', label: 'Daily Digest' },
                              { value: 'user_banned', label: 'Account Restricted' },
                            ]}
                          />
                        </div>
                        <div className="admin-filter-select-slot">
                          <CustomSelect
                            ariaLabel="Filter emails by status"
                            value={emailStatusFilter}
                            onChange={setEmailStatusFilter}
                            options={[
                              { value: 'all', label: 'All Status' },
                              { value: 'sent', label: 'Sent' },
                              { value: 'failed', label: 'Failed' },
                            ]}
                          />
                        </div>
                      </div>
                    </div>

                    {filteredEmailLogs.length === 0 ? (
                      <p className="admin-empty-state">
                        No email deliveries logged yet. New Task Assigned, Task Completed, and Daily Digest emails will appear here automatically.
                      </p>
                    ) : (
                      <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Email delivery logs">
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
                </>
              ) : emailsSlice.error ? (
                <SectionErrorCard
                  title="Could not load Brevo email telemetry"
                  message={emailsSlice.error}
                  onRetry={() => loadSlice('emails', { force: true })}
                />
              ) : (
                <>
                  <QuotaSkeletonCard />
                  <section className="admin-card">
                    <TableSkeleton rows={5} />
                  </section>
                </>
              )}
            </div>
          )}

          {/* VIEW 6: BUCKET STORAGE (SUPABASE FREE-TIER QUOTA & BREAKDOWN) */}
          {activeNav === 'storage' && (
            <div className="admin-panel-stack">
              <p className="visually-hidden" role="status">
                {storageSlice.loading ? 'Loading Supabase bucket storage usage…' : ''}
              </p>

              {storageSlice.data && storageStats ? (
                <>
                  <section className="admin-card" aria-label="Supabase free-tier storage quota">
                    <div className="admin-card-header admin-card-header--split">
                      <div>
                        <h2 className="admin-card-title">
                          <HardDrive size={16} aria-hidden="true" />
                          <span>Supabase Free-Tier Storage Quota</span>
                        </h2>
                        <p className="admin-card-sub">
                          Tracked against Supabase&apos;s 1 GB (1,024 MB) free-tier object storage limit across all buckets.
                          {storageStats.truncated ? ' (Scan cap reached — partial object count shown.)' : ''}
                        </p>
                      </div>
                      <span className="admin-email-source-pill is-live">
                        <span className="admin-email-source-dot" aria-hidden="true" />
                        Live from Supabase
                      </span>
                    </div>

                    <div className="admin-email-quota-grid">
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Used Storage</span>
                        <strong className="admin-quota-stat-val">
                          {formatStorageSize(storageStats.usedBytes)}
                        </strong>
                        <span className="admin-kpi-meta">
                          {storageUsagePct}% of 1,024 MB
                        </span>
                      </div>
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Remaining Capacity</span>
                        <strong
                          className={`admin-quota-stat-val admin-quota-stat-val--${storageQuotaTone}`}
                        >
                          {formatStorageSize(storageStats.remainingBytes)}
                        </strong>
                        <span className="admin-kpi-meta">
                          of 1,024 MB free tier
                        </span>
                      </div>
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Free-Tier Limit</span>
                        <strong className="admin-quota-stat-val">1,024 MB</strong>
                        <span className="admin-kpi-meta">1 GB Supabase Storage</span>
                      </div>
                      <div className="admin-quota-stat">
                        <span className="admin-kpi-label">Total Objects</span>
                        <strong className="admin-quota-stat-val">
                          {storageStats.totalFiles}
                        </strong>
                        <span className="admin-kpi-meta">
                          Across {storageStats.totalBuckets} bucket{storageStats.totalBuckets === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    <div className="admin-quota-bar-wrap">
                      <div
                        className="admin-quota-bar"
                        role="progressbar"
                        aria-label="Supabase free-tier storage capacity used"
                        aria-valuenow={storageUsagePct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={`admin-quota-fill admin-quota-fill--${storageQuotaTone}`}
                          style={{ width: `${storageUsagePct}%` }}
                        />
                      </div>
                      <div className="admin-quota-bar-caption">
                        <span>{storageUsagePct}% of 1 GB (1,024 MB) free-tier storage used</span>
                        <span>
                          {formatStorageMbValue(storageStats.usedBytes)} / 1,024 MB
                        </span>
                      </div>
                    </div>
                  </section>

                  <section className="admin-card" aria-label="Per-bucket storage breakdown">
                    <div className="admin-card-header admin-card-header--split">
                      <div>
                        <h2 className="admin-card-title">
                          Per-Bucket Storage Breakdown ({filteredBuckets.length})
                        </h2>
                        <p className="admin-card-sub">
                          Object counts, used capacity, visibility, and per-file upload limits per bucket.
                        </p>
                      </div>
                      <div className="admin-filter-row">
                        <div className="admin-search-box">
                          <Search size={14} aria-hidden="true" />
                          <input
                            type="search"
                            placeholder="Search bucket name…"
                            aria-label="Search storage buckets"
                            value={bucketSearch}
                            onChange={(e) => setBucketSearch(e.target.value)}
                          />
                        </div>
                        <div className="admin-filter-select-slot">
                          <CustomSelect
                            ariaLabel="Filter buckets by visibility"
                            value={bucketVisibilityFilter}
                            onChange={setBucketVisibilityFilter}
                            options={[
                              { value: 'all', label: 'All Buckets' },
                              { value: 'public', label: 'Public' },
                              { value: 'private', label: 'Private' },
                            ]}
                          />
                        </div>
                      </div>
                    </div>

                    {filteredBuckets.length === 0 ? (
                      <p className="admin-empty-state">
                        No storage buckets matched your search.
                      </p>
                    ) : (
                      <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Bucket storage breakdown">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>Bucket</th>
                              <th>Visibility</th>
                              <th>Objects</th>
                              <th>Used Space</th>
                              <th>Share of 1 GB Limit</th>
                              <th>Max File Limit</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredBuckets.map((b) => (
                              <tr key={b.id}>
                                <td>
                                  <span className="admin-user-email">
                                    <HardDrive size={14} className="admin-kpi-icon--blue" aria-hidden="true" />
                                    {b.name}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    className={`activity-badge ${
                                      b.public ? 'activity-badge--accent' : 'activity-badge--neutral'
                                    }`}
                                  >
                                    {b.public ? 'Public' : 'Private'}
                                  </span>
                                </td>
                                <td>
                                  <span className="admin-num-pill">{b.fileCount}</span>
                                </td>
                                <td className="admin-storage-size-cell">
                                  {formatStorageSize(b.usedBytes)}
                                </td>
                                <td>
                                  <div className="admin-leader-bar-wrap">
                                    <div className="admin-leader-bar">
                                      <div
                                        className="admin-leader-fill admin-leader-fill--accent"
                                        style={{ width: `${Math.min(100, b.pctOfLimit || 0)}%` }}
                                      />
                                    </div>
                                    <span className="admin-leader-stat">{b.pctOfLimit}%</span>
                                  </div>
                                </td>
                                <td className="admin-muted-cell">
                                  {b.fileSizeLimitBytes
                                    ? formatStorageSize(b.fileSizeLimitBytes)
                                    : 'No limit'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </>
              ) : storageSlice.error ? (
                <SectionErrorCard
                  title="Could not load Supabase bucket storage"
                  message={storageSlice.error}
                  onRetry={() => loadSlice('storage', { force: true })}
                />
              ) : (
                <>
                  <QuotaSkeletonCard />
                  <section className="admin-card">
                    <TableSkeleton rows={4} />
                  </section>
                </>
              )}
            </div>
          )}

          {/* VIEW 7: SECURITY */}
          {activeNav === 'security' && (
            <div className="admin-insights-grid">
              <section className="admin-card">
                <h2 className="admin-card-title">Change My Password</h2>
                <p className="admin-card-sub">
                  Signed in as <strong>{currentUser?.email || 'your admin account'}</strong>. Update
                  your password anytime.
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

      {previewAvatar && (
        <div
          className="admin-avatar-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Profile photo of ${previewAvatar.email}`}
          onClick={() => setPreviewAvatar(null)}
        >
          <div className="admin-avatar-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="card-icon-btn admin-avatar-lightbox-close"
              onClick={() => setPreviewAvatar(null)}
              aria-label="Close avatar preview"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <img
              src={previewAvatar.url}
              alt={previewAvatar.email}
              className="admin-avatar-lightbox-img"
            />
            <span className="admin-avatar-lightbox-email">{previewAvatar.email}</span>
          </div>
        </div>
      )}
    </div>
  );
}
