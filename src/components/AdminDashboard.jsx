import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Crown,
  Eye,
  Folder,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  adminBanUser,
  adminCreateUser,
  adminDeleteStorageFiles,
  adminDeleteUser,
  adminPruneActivities,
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
  logClientActivity,
} from '../services/adminApi';
import {
  buildAdminUrlSearch,
  formatRelativeTime,
  formatRoleLabel,
  formatStorageSize,
  isReadOnlyViewer,
  parseAdminUrlState,
  resolveCurrentUser,
} from '../utils/adminTelemetry.js';
import ConfirmModal from './ConfirmModal';
import AdminDashboardTab from './admin/AdminDashboardTab.jsx';
import AdminUsersTab from './admin/AdminUsersTab.jsx';
import AdminProjectsTab from './admin/AdminProjectsTab.jsx';
import AdminActivitiesTab from './admin/AdminActivitiesTab.jsx';
import AdminEmailsTab from './admin/AdminEmailsTab.jsx';
import AdminStorageTab from './admin/AdminStorageTab.jsx';
import AdminSecurityTab from './admin/AdminSecurityTab.jsx';
import AdminUserDrawer from './admin/AdminUserDrawer.jsx';
import AdminQuickJumpModal from './admin/AdminQuickJumpModal.jsx';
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
      <path d="M16 4.7L25.6 10.05L16 15.4L6.4 10.05L16 4.7Z" fill="white" fillOpacity="0.14" />
    </svg>
  );
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, sub: 'Executive overview, trends & health alerts', group: 'Overview' },
  { id: 'users', label: 'Users & Roles', icon: Users, sub: 'Directory, roles, limits & workload', group: 'Operations' },
  { id: 'projects', label: 'Projects', icon: Folder, sub: 'Workspace projects, collaborators & health', group: 'Operations' },
  { id: 'activities', label: 'Activities', icon: Activity, sub: 'Full audit footprint, diffs & filters', group: 'Monitoring' },
  { id: 'emails', label: 'Emails', icon: Mail, sub: 'Brevo quota, delivery rates & logs', group: 'Monitoring' },
  { id: 'storage', label: 'Bucket Storage', icon: HardDrive, sub: 'Free-tier quota, file browser & orphan cleanup', group: 'Monitoring' },
  { id: 'security', label: 'Security', icon: ShieldCheck, sub: 'Password, sessions, permissions & audit', group: 'Account' },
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
  return { data: null, loading: true, refreshing: false, error: '', updatedAt: null };
}

export default function AdminDashboard({
  theme,
  session = null,
  initialRole = null,
  onToggleTheme,
  onBackToBoard,
  onSignOut,
  onUpdateOwnPassword,
  showToast,
}) {
  const [usersSlice, setUsersSlice] = useState(() => createInitialSliceState(SLICE_CONFIG.usersSummary.section));
  const [projectsSlice, setProjectsSlice] = useState(() => createInitialSliceState(SLICE_CONFIG.projects.section));
  const [activitiesSlice, setActivitiesSlice] = useState(() => createInitialSliceState(SLICE_CONFIG.activities.section));
  const [emailsSlice, setEmailsSlice] = useState(() => createInitialSliceState(SLICE_CONFIG.emails.section));
  const [storageSlice, setStorageSlice] = useState(() => createInitialSliceState(SLICE_CONFIG.storage.section));

  const initialUrlState = useMemo(
    () => (typeof window !== 'undefined' ? parseAdminUrlState(window.location.search) : { tab: 'dashboard' }),
    [],
  );
  const [activeNav, setActiveNav] = useState(initialUrlState.tab || 'dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Cross-tab jump seeds
  const [usersSeed, setUsersSeed] = useState(() => ({
    q: initialUrlState.tab === 'users' ? initialUrlState.q : '',
    status: initialUrlState.tab === 'users' ? initialUrlState.status || 'all' : 'all',
    role: initialUrlState.tab === 'users' ? initialUrlState.role || 'all' : 'all',
    limit: 'all',
    nonce: 0,
  }));
  const [projectsSeed, setProjectsSeed] = useState(() => ({
    q: initialUrlState.tab === 'projects' ? initialUrlState.q : '',
    status: initialUrlState.tab === 'projects' ? initialUrlState.status || 'all' : 'all',
    owner: 'all',
    nonce: 0,
  }));
  const [activitiesSeed, setActivitiesSeed] = useState(() => ({
    user: initialUrlState.tab === 'activities' ? initialUrlState.user || '' : '',
    project: initialUrlState.tab === 'activities' ? initialUrlState.project || 'all' : 'all',
    role: initialUrlState.tab === 'activities' ? initialUrlState.role || 'all' : 'all',
    q: initialUrlState.tab === 'activities' ? initialUrlState.q || '' : '',
    nonce: 0,
  }));
  const [emailsSeed, setEmailsSeed] = useState(() => ({
    user: initialUrlState.tab === 'emails' ? initialUrlState.user || '' : '',
    nonce: 0,
  }));

  // Global cross-cutting state
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [inspectorEmail, setInspectorEmail] = useState('');
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [previewAvatar, setPreviewAvatar] = useState(null);

  // Action busy & confirm modals
  const [busyUserId, setBusyUserId] = useState(null);
  const [pendingDeleteUser, setPendingDeleteUser] = useState(null);
  const [pendingPruneDays, setPendingPruneDays] = useState(null);
  const [pendingDeleteFiles, setPendingDeleteFiles] = useState(null);

  const isDark = theme === 'dark';
  const mountedRef = useRef(true);
  const openedLoggedRef = useRef(false);
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const seqRef = useRef({ usersSummary: 0, projects: 0, activities: 0, emails: 0, storage: 0 });

  const getSetter = useCallback((sliceKey) => {
    switch (sliceKey) {
      case 'usersSummary': return setUsersSlice;
      case 'projects': return setProjectsSlice;
      case 'activities': return setActivitiesSlice;
      case 'emails': return setEmailsSlice;
      case 'storage': return setStorageSlice;
      default: return null;
    }
  }, []);

  const loadSlice = useCallback(
    async (sliceKey, { force = false, silentToast = false } = {}) => {
      const cfg = SLICE_CONFIG[sliceKey];
      const setSlice = getSetter(sliceKey);
      if (!cfg || !setSlice) return false;

      const reqSeq = (seqRef.current[sliceKey] += 1);
      setSlice((prev) => ({
        ...prev,
        loading: !prev.data,
        refreshing: Boolean(prev.data),
        error: prev.data ? prev.error : '',
      }));

      try {
        const res = await cfg.fetcher({ force });
        if (!mountedRef.current || seqRef.current[sliceKey] !== reqSeq) return true;
        setSlice({ data: res, loading: false, refreshing: false, error: '', updatedAt: Date.now() });
        return true;
      } catch (err) {
        if (!mountedRef.current || seqRef.current[sliceKey] !== reqSeq) return false;
        const errMsg = err?.message || `Failed to load ${cfg.label.toLowerCase()}.`;
        setSlice((prev) => {
          const keepData = Boolean(prev.data);
          if (keepData && !silentToast) {
            showToastRef.current?.({ message: errMsg, variant: 'error' });
          }
          return { ...prev, loading: false, refreshing: false, error: keepData ? '' : errMsg };
        });
        return false;
      }
    },
    [getSetter],
  );

  // Initial load + one-time Tier 2 console open audit log
  useEffect(() => {
    mountedRef.current = true;
    if (!openedLoggedRef.current) {
      openedLoggedRef.current = true;
      logClientActivity('admin_console_opened', 'admin', null, { tab: initialUrlState.tab || 'dashboard' });
    }
    for (const sliceKey of Object.keys(SLICE_CONFIG)) {
      const cached = getCachedAdminSection(SLICE_CONFIG[sliceKey].section);
      if (cached?.status === 'fresh') {
        getSetter(sliceKey)?.({ data: cached.data, loading: false, refreshing: false, error: '', updatedAt: cached.updatedAt });
      } else if (cached?.status === 'stale') {
        getSetter(sliceKey)?.({ data: cached.data, loading: false, refreshing: true, error: '', updatedAt: cached.updatedAt });
        loadSlice(sliceKey, { force: true, silentToast: true });
      } else {
        loadSlice(sliceKey, { force: false, silentToast: true });
      }
    }
    return () => {
      mountedRef.current = false;
    };
  }, [getSetter, loadSlice]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep relative "Updated X ago" ticking
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  // Global Ctrl+K / Cmd+K Quick Jump + Escape for mobile drawer
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((v) => !v);
      } else if (e.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  // URL sync on popstate
  useEffect(() => {
    const onPop = () => {
      const parsed = parseAdminUrlState(window.location.search);
      setActiveNav(parsed.tab);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const syncUrl = useCallback((state) => {
    try {
      const search = buildAdminUrlSearch(state);
      const nextUrl = `/admin${search}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore history errors
    }
  }, []);

  const handleRefreshAll = useCallback(async () => {
    setRefreshNonce((n) => n + 1);
    const keys = Object.keys(SLICE_CONFIG);
    await Promise.all(keys.map((key) => loadSlice(key, { force: true, silentToast: true })));
  }, [loadSlice]);

  // Optional 30s auto-refresh
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      handleRefreshAll();
    }, 30_000);
    return () => clearInterval(id);
  }, [autoRefresh, handleRefreshAll]);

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

  const effectiveRole = currentUser?.role || initialRole || null;
  const isSuperAdmin = effectiveRole === 'super_admin';
  const isReadOnly = isReadOnlyViewer(effectiveRole);

  const summary = usersSlice.data?.summary || null;
  const defaultProjectLimit = summary?.defaultProjectLimit ?? 3;
  const usersList = usersSlice.data?.users || [];
  const projectsList = projectsSlice.data?.projects || [];
  const activityLogs = activitiesSlice.data?.activityLogs || [];
  const emailStats = emailsSlice.data?.emailStats || null;
  const emailLogs = emailsSlice.data?.emailLogs || [];
  const emailKindBreakdown = usersSlice.data?.emailKindBreakdown || null;
  const storageStats = storageSlice.data?.storageStats || null;
  const bucketsList = storageSlice.data?.buckets || [];
  const perUserStorage = storageSlice.data?.perUser || [];
  const filesList = storageSlice.data?.files || [];

  const anyRefreshing =
    usersSlice.refreshing ||
    projectsSlice.refreshing ||
    activitiesSlice.refreshing ||
    emailsSlice.refreshing ||
    storageSlice.refreshing;

  const lastUpdatedAt = useMemo(() => {
    const vals = [
      usersSlice.updatedAt,
      projectsSlice.updatedAt,
      activitiesSlice.updatedAt,
      emailsSlice.updatedAt,
      storageSlice.updatedAt,
    ].filter(Boolean);
    return vals.length ? Math.max(...vals) : null;
  }, [usersSlice.updatedAt, projectsSlice.updatedAt, activitiesSlice.updatedAt, emailsSlice.updatedAt, storageSlice.updatedAt]);

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  const emailUsagePct =
    emailStats && emailStats.dailyLimit > 0
      ? Math.min(100, Math.round((emailStats.sentToday / emailStats.dailyLimit) * 100))
      : 0;
  const emailQuotaTone = emailUsagePct >= 90 ? 'danger' : emailUsagePct >= 75 ? 'warn' : 'ok';

  const storageUsagePct = storageStats ? Math.min(100, Math.max(0, storageStats.usagePct || 0)) : 0;
  const storageQuotaTone = storageUsagePct >= 90 ? 'danger' : storageUsagePct >= 75 ? 'warn' : 'ok';

  const completionPct =
    summary && summary.totalTasks > 0 ? Math.round((summary.doneTasks / summary.totalTasks) * 100) : 0;

  const handleSelectNav = useCallback(
    (id) => {
      setActiveNav(id);
      setMobileNavOpen(false);
      syncUrl({ tab: id });
    },
    [syncUrl],
  );

  // Cross-tab jump helpers
  const jumpToUsersFilter = useCallback(
    ({ q = '', status = 'all', role = 'all', limit = 'all' } = {}) => {
      setUsersSeed((prev) => ({ q, status, role, limit, nonce: prev.nonce + 1 }));
      setActiveNav('users');
      setMobileNavOpen(false);
      syncUrl({ tab: 'users', q, status, role });
    },
    [syncUrl],
  );

  const jumpToProjectsFilter = useCallback(
    ({ q = '', status = 'all', owner = 'all' } = {}) => {
      setProjectsSeed((prev) => ({ q, status, owner, nonce: prev.nonce + 1 }));
      setActiveNav('projects');
      setMobileNavOpen(false);
      syncUrl({ tab: 'projects', q, status });
    },
    [syncUrl],
  );

  const jumpToUserActivities = useCallback(
    (email) => {
      const clean = (email || '').trim().toLowerCase();
      setActivitiesSeed((prev) => ({ user: clean, project: 'all', role: 'all', q: '', nonce: prev.nonce + 1 }));
      setActiveNav('activities');
      setMobileNavOpen(false);
      syncUrl({ tab: 'activities', user: clean });
    },
    [syncUrl],
  );

  const jumpToUserProjects = useCallback(
    (email) => {
      const clean = (email || '').trim().toLowerCase();
      jumpToProjectsFilter({ owner: clean });
    },
    [jumpToProjectsFilter],
  );

  const jumpToUserEmails = useCallback(
    (email) => {
      const clean = (email || '').trim().toLowerCase();
      setEmailsSeed((prev) => ({ user: clean, nonce: prev.nonce + 1 }));
      setActiveNav('emails');
      setMobileNavOpen(false);
      syncUrl({ tab: 'emails', user: clean });
    },
    [syncUrl],
  );

  const refreshMutationSlices = useCallback(async () => {
    setRefreshNonce((n) => n + 1);
    await Promise.allSettled([
      loadSlice('usersSummary', { force: true, silentToast: true }),
      loadSlice('projects', { force: true, silentToast: true }),
      loadSlice('activities', { force: true, silentToast: true }),
    ]);
  }, [loadSlice]);

  // Action handlers
  const handleCreateUser = async ({ email, password, role, autoConfirm }) => {
    if (!email) {
      showToast?.({ message: 'Please enter an email address.', variant: 'error' });
      return false;
    }
    if (password.length < 6) {
      showToast?.({ message: 'Password must be at least 6 characters.', variant: 'error' });
      return false;
    }
    try {
      await adminCreateUser({ email, password, role, autoConfirm });
      showToast?.({ message: `Created user ${email} (${formatRoleLabel(role)})` });
      await refreshMutationSlices();
      return true;
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not create user.', variant: 'error' });
      return false;
    }
  };

  const handleRoleChange = async (user, nextRole) => {
    if (user.role === nextRole) return;
    setBusyUserId(user.id);
    try {
      await adminUpdateUserRole(user.id, nextRole);
      showToast?.({ message: `Updated ${user.email} to ${formatRoleLabel(nextRole)}` });
      await refreshMutationSlices();
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not update role.', variant: 'error' });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleResetPassword = async (targetUser, password) => {
    setBusyUserId(targetUser.id);
    try {
      await adminResetUserPassword(targetUser.id, password);
      showToast?.({ message: `Password updated for ${targetUser.email}` });
      await refreshMutationSlices();
      return true;
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not reset password.', variant: 'error' });
      return false;
    } finally {
      setBusyUserId(null);
    }
  };

  const handleBanUser = async (target, reason) => {
    setBusyUserId(target.id);
    try {
      const res = await adminBanUser(target.id, reason);
      showToast?.({
        message: res?.emailSent
          ? `Banned ${target.email} and sent restriction email.`
          : `Banned ${target.email}.`,
      });
      await Promise.allSettled([
        refreshMutationSlices(),
        loadSlice('emails', { force: true, silentToast: true }),
      ]);
      return true;
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not ban user.', variant: 'error' });
      return false;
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

  const handleConfirmDeleteUser = async () => {
    if (!pendingDeleteUser) return;
    const target = pendingDeleteUser;
    setBusyUserId(target.id);
    try {
      await adminDeleteUser(target.id);
      setPendingDeleteUser(null);
      showToast?.({ message: `Deleted user ${target.email}` });
      await Promise.allSettled([
        refreshMutationSlices(),
        loadSlice('storage', { force: true, silentToast: true }),
      ]);
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not delete user.', variant: 'error' });
      setPendingDeleteUser(null);
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveGlobalProjectLimit = async (parsed) => {
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
      showToast?.({ message: 'Global project limit must be between 1 and 50.', variant: 'error' });
      return false;
    }
    try {
      await adminUpdateGlobalProjectLimit(parsed);
      showToast?.({ message: `Global default project limit updated to ${parsed}.` });
      await refreshMutationSlices();
      return true;
    } catch (err) {
      showToast?.({ message: err?.message || 'Failed to update global project limit.', variant: 'error' });
      return false;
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

  const handleConfirmPrune = async () => {
    if (!pendingPruneDays) return;
    try {
      const res = await adminPruneActivities(pendingPruneDays);
      showToast?.({ message: `Pruned ${res?.deletedCount ?? 0} old activity log(s).` });
      setPendingPruneDays(null);
      setRefreshNonce((n) => n + 1);
      await loadSlice('activities', { force: true, silentToast: true });
    } catch (err) {
      showToast?.({ message: err?.message || 'Failed to prune activity logs.', variant: 'error' });
      setPendingPruneDays(null);
    }
  };

  const handleConfirmDeleteFiles = async () => {
    if (!pendingDeleteFiles) return;
    const { byBucket, onSuccess } = pendingDeleteFiles;
    try {
      let totalDeleted = 0;
      for (const [bucketId, paths] of byBucket.entries()) {
        const res = await adminDeleteStorageFiles(bucketId, paths);
        totalDeleted += res?.deletedCount ?? paths.length;
      }
      showToast?.({ message: `Deleted ${totalDeleted} storage file(s).` });
      onSuccess?.();
      setPendingDeleteFiles(null);
      await Promise.allSettled([
        loadSlice('storage', { force: true, silentToast: true }),
        loadSlice('usersSummary', { force: true, silentToast: true }),
        loadSlice('activities', { force: true, silentToast: true }),
      ]);
    } catch (err) {
      showToast?.({ message: err?.message || 'Failed to delete storage files.', variant: 'error' });
      setPendingDeleteFiles(null);
    }
  };

  const getNavBadge = (id) => {
    if (id === 'users') return usersSlice.data ? usersList.length : null;
    if (id === 'projects') return projectsSlice.data ? projectsList.length : null;
    if (id === 'activities') return activitiesSlice.data ? activityLogs.length : null;
    if (id === 'emails' && emailStats) return `${emailStats.sentToday}/${emailStats.dailyLimit}`;
    if (id === 'storage' && storageStats) return formatStorageSize(storageStats.usedBytes);
    return null;
  };

  const totalPendingDeleteFiles = pendingDeleteFiles
    ? Array.from(pendingDeleteFiles.byBucket.values()).reduce((s, arr) => s + arr.length, 0)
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
            <SlateLogo />
            <div className="admin-brand-text">
              <div className="admin-brand-heading">
                <span className="admin-brand-title">Slate</span>
                <span className="admin-brand-tag">Console</span>
              </div>
              {effectiveRole && (
                <span className={`role-pill role-pill--${effectiveRole}`}>
                  {effectiveRole === 'super_admin' && <Crown size={10} aria-hidden="true" />}
                  {effectiveRole === 'viewer' && <Eye size={10} aria-hidden="true" />}
                  <span>{formatRoleLabel(effectiveRole)}</span>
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
          {(currentUser?.email || session?.user?.email) && (
            <div className="admin-signedin-box" title={currentUser?.email || session?.user?.email}>
              <span className="admin-signedin-label">Signed in as</span>
              <span className="admin-signedin-email">{currentUser?.email || session?.user?.email}</span>
            </div>
          )}

          <button type="button" className="btn btn-ghost admin-footer-btn" onClick={onBackToBoard}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Slate Board</span>
          </button>

          <div className="admin-footer-row">
            <button type="button" className="btn btn-ghost admin-footer-half" onClick={onToggleTheme}>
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
              <div className="admin-topbar-title-row">
                <h1 className="admin-page-title">{activeNavMeta.label}</h1>
                {isReadOnly && (
                  <span className="admin-readonly-pill">
                    <Eye size={11} aria-hidden="true" />
                    <span>Read-Only</span>
                  </span>
                )}
              </div>
              <p className="admin-page-sub">{activeNavMeta.sub}</p>
            </div>
          </div>

          <div className="admin-topbar-actions">
            {lastUpdatedAt && (
              <span className="admin-updated-label">
                Updated {formatRelativeTime(lastUpdatedAt, nowMs)}
              </span>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm admin-quickjump-trigger"
              onClick={() => setQuickJumpOpen(true)}
              title="Quick Jump (Ctrl/Cmd + K)"
            >
              <Search size={14} aria-hidden="true" />
              <span>Jump</span>
              <kbd>⌘K</kbd>
            </button>
            <button
              type="button"
              className={`admin-filter-pill${autoRefresh ? ' is-active is-live' : ''}`}
              onClick={() => setAutoRefresh((v) => !v)}
              title="Auto-refresh all slices every 30 seconds"
            >
              {autoRefresh ? 'Auto: 30s' : 'Auto'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleRefreshAll}
              disabled={anyRefreshing}
            >
              <RefreshCw size={15} className={anyRefreshing ? 'auth-spinner' : ''} aria-hidden="true" />
              <span>{anyRefreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>
          </div>
        </header>

        <main className="admin-main">
          {activeNav === 'dashboard' && (
            <AdminDashboardTab
              usersSlice={usersSlice}
              projectsSlice={projectsSlice}
              activitiesSlice={activitiesSlice}
              emailsSlice={emailsSlice}
              storageSlice={storageSlice}
              summary={summary}
              usersList={usersList}
              projectsList={projectsList}
              activityLogs={activityLogs}
              emailStats={emailStats}
              storageStats={storageStats}
              emailQuotaTone={emailQuotaTone}
              storageQuotaTone={storageQuotaTone}
              completionPct={completionPct}
              onSelectNav={handleSelectNav}
              onJumpToUsersFilter={jumpToUsersFilter}
              onJumpToProjectsFilter={jumpToProjectsFilter}
              onJumpToUserActivities={jumpToUserActivities}
              onInspectUser={setInspectorEmail}
              onPreviewAvatar={setPreviewAvatar}
              onRetrySlice={(key) => loadSlice(key, { force: true })}
            />
          )}

          {activeNav === 'users' && (
            <AdminUsersTab
              key={`users-${usersSeed.nonce}`}
              usersSlice={usersSlice}
              usersList={usersList}
              defaultProjectLimit={defaultProjectLimit}
              currentUser={currentUser}
              effectiveRole={effectiveRole}
              isSuperAdmin={isSuperAdmin}
              isReadOnly={isReadOnly}
              busyUserId={busyUserId}
              initialFilters={usersSeed}
              onCreateUser={handleCreateUser}
              onRoleChange={handleRoleChange}
              onProjectLimitChange={handleUserProjectLimitChange}
              onResetPassword={handleResetPassword}
              onBanUser={handleBanUser}
              onUnbanUser={handleUnbanUser}
              onDeleteUser={setPendingDeleteUser}
              onInspectUser={setInspectorEmail}
              onJumpToUserActivities={jumpToUserActivities}
              onJumpToUserProjects={jumpToUserProjects}
              onJumpToUserEmails={jumpToUserEmails}
              onPreviewAvatar={setPreviewAvatar}
              onRetry={() => loadSlice('usersSummary', { force: true })}
            />
          )}

          {activeNav === 'projects' && (
            <AdminProjectsTab
              key={`projects-${projectsSeed.nonce}`}
              projectsSlice={projectsSlice}
              projectsList={projectsList}
              defaultProjectLimit={defaultProjectLimit}
              isReadOnly={isReadOnly}
              initialFilters={projectsSeed}
              onSaveGlobalLimit={handleSaveGlobalProjectLimit}
              onInspectUser={setInspectorEmail}
              onRetry={() => loadSlice('projects', { force: true })}
            />
          )}

          {activeNav === 'activities' && (
            <AdminActivitiesTab
              currentUser={currentUser}
              usersList={usersList}
              projectsList={projectsList}
              isReadOnly={isReadOnly}
              refreshNonce={refreshNonce}
              initialFilters={activitiesSeed}
              onInspectUser={setInspectorEmail}
              onRequestPrune={setPendingPruneDays}
              showToast={showToast}
            />
          )}

          {activeNav === 'emails' && (
            <AdminEmailsTab
              emailsSlice={emailsSlice}
              emailStats={emailStats}
              emailKindBreakdown={emailKindBreakdown}
              emailQuotaTone={emailQuotaTone}
              emailUsagePct={emailUsagePct}
              usersList={usersList}
              currentUser={currentUser}
              isReadOnly={isReadOnly}
              refreshNonce={refreshNonce}
              initialFilters={emailsSeed}
              onInspectUser={setInspectorEmail}
              onRetrySlice={(key) => loadSlice(key, { force: true })}
              onAfterEmailAction={() => {
                loadSlice('emails', { force: true, silentToast: true });
                loadSlice('activities', { force: true, silentToast: true });
                loadSlice('usersSummary', { force: true, silentToast: true });
              }}
              showToast={showToast}
            />
          )}

          {activeNav === 'storage' && (
            <AdminStorageTab
              storageSlice={storageSlice}
              storageStats={storageStats}
              bucketsList={bucketsList}
              perUserStorage={perUserStorage}
              filesList={filesList}
              storageQuotaTone={storageQuotaTone}
              storageUsagePct={storageUsagePct}
              isReadOnly={isReadOnly}
              onInspectUser={setInspectorEmail}
              onPreviewAvatar={setPreviewAvatar}
              onRequestDeleteFiles={(byBucket, onSuccess) => setPendingDeleteFiles({ byBucket, onSuccess })}
              onRetry={() => loadSlice('storage', { force: true })}
              showToast={showToast}
            />
          )}

          {activeNav === 'security' && (
            <AdminSecurityTab
              currentUser={currentUser}
              session={session}
              effectiveRole={effectiveRole}
              isReadOnly={isReadOnly}
              defaultProjectLimit={defaultProjectLimit}
              usersList={usersList}
              activityLogs={activityLogs}
              busyUserId={busyUserId}
              onUpdateOwnPassword={onUpdateOwnPassword}
              onUnbanUser={handleUnbanUser}
              onInspectUser={setInspectorEmail}
              onJumpToUsersFilter={jumpToUsersFilter}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Cross-Tab User Inspector Drawer */}
      <AdminUserDrawer
        targetEmail={inspectorEmail}
        usersList={usersList}
        projectsList={projectsList}
        activityLogs={activityLogs}
        emailLogs={emailLogs}
        defaultProjectLimit={defaultProjectLimit}
        onClose={() => setInspectorEmail('')}
        onJumpToUsersFilter={jumpToUsersFilter}
        onJumpToUserActivities={jumpToUserActivities}
        onJumpToUserProjects={jumpToUserProjects}
        onJumpToUserEmails={jumpToUserEmails}
        onPreviewAvatar={setPreviewAvatar}
      />

      {/* Global Ctrl/Cmd+K Quick Jump */}
      <AdminQuickJumpModal
        isOpen={quickJumpOpen}
        navItems={NAV_ITEMS}
        usersList={usersList}
        projectsList={projectsList}
        onClose={() => setQuickJumpOpen(false)}
        onSelectNav={handleSelectNav}
        onInspectUser={setInspectorEmail}
        onJumpToProjectsFilter={jumpToProjectsFilter}
      />

      {/* Delete User Confirm */}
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

      {/* Prune Activity Logs Confirm */}
      <ConfirmModal
        isOpen={Boolean(pendingPruneDays)}
        title="Prune Old Activity Logs"
        message={
          pendingPruneDays
            ? `Permanently delete all activity logs older than ${pendingPruneDays} days? This action is itself logged.`
            : ''
        }
        confirmLabel="Prune Logs"
        variant="danger"
        onConfirm={handleConfirmPrune}
        onCancel={() => setPendingPruneDays(null)}
      />

      {/* Delete Storage Files Confirm */}
      <ConfirmModal
        isOpen={Boolean(pendingDeleteFiles)}
        title="Delete Storage Files"
        message={`Permanently delete ${totalPendingDeleteFiles} selected file(s) from Supabase Storage? This cannot be undone.`}
        confirmLabel="Delete Files"
        variant="danger"
        onConfirm={handleConfirmDeleteFiles}
        onCancel={() => setPendingDeleteFiles(null)}
      />

      {/* Avatar / Image Lightbox */}
      {previewAvatar && (
        <div
          className="admin-avatar-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview of ${previewAvatar.email}`}
          onClick={() => setPreviewAvatar(null)}
        >
          <div className="admin-avatar-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="card-icon-btn admin-avatar-lightbox-close"
              onClick={() => setPreviewAvatar(null)}
              aria-label="Close preview"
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
