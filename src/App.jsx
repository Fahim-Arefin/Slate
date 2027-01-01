import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Shield } from 'lucide-react';
import AuthScreen from './components/AuthScreen';
import CollaboratorsModal from './components/CollaboratorsModal';
import CommandPalette from './components/CommandPalette';
import ConfirmModal from './components/ConfirmModal';
import DelegatedView from './components/DelegatedView';
import Header from './components/Header';
import KanbanBoard from './components/KanbanBoard';
import MyFocusView from './components/MyFocusView';
import ProjectInfoDrawer from './components/ProjectInfoDrawer';
import ShortcutsModal from './components/ShortcutsModal';
import Sidebar from './components/Sidebar';
import TaskModal from './components/TaskModal';
import TaskTemplatesModal from './components/TaskTemplatesModal';
import UndoToast from './components/UndoToast';
import ManageModesModal from './modes/ManageModesModal';
import {
  fetchUserModePreferences,
  readCachedModePreferences,
  saveUserModePreferences,
} from './modes/modesApi';
import { ReligiousProvider, useReligious } from './modes/religious/ReligiousContext';
import SettingsUnsavedModal from './modes/religious/SettingsUnsavedModal';
import useKeyboardShortcuts from './hooks/useKeyboardShortcuts';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { fetchMyRole, logClientActivity } from './services/adminApi';
import {
  addCollaborator,
  deleteCollaborator,
  fetchCollaborators,
} from './services/collaboratorsApi';
import {
  createProject,
  deleteProject,
  fetchEffectiveProjectLimit,
  fetchProjects,
  mapProjectRow,
  MAX_OWNED_PROJECTS,
  renameProject,
  reorderProjects,
  updateProjectSummary,
} from './services/projectsApi';
import {
  createProjectInfoItem,
  deleteProjectInfoItem,
  fetchProjectInfoItems,
  mapProjectInfoRow,
  reorderProjectInfoItems,
  sortProjectInfoItems,
  updateProjectInfoItem,
} from './services/projectInfoApi';
import {
  clearDoneTasks,
  createTask,
  deleteTask,
  fetchTasks,
  getNotificationPrefs,
  mapTaskRow,
  notifyTaskAssigned,
  notifyTaskCompleted,
  restoreTasks,
  setEmailNotificationsEnabled,
  spawnRecurringTask,
  syncUserTimezone,
  updateTask,
} from './services/tasksApi';
import {
  createSubtask,
  createTemplate,
  deleteTaskImages,
  deleteTemplate,
  fetchCommentCountsForTasks,
  fetchNotifications,
  fetchSubtasksForTasks,
  fetchTemplates,
  fetchUserProfiles,
  markAllNotificationsRead,
  markNotificationRead,
  removeUserAvatar,
  uploadTaskImage,
  uploadUserAvatar,
} from './services/v2Api';
import { formatShortDate, getTaskDeadlineState, getTodayISO, sortColumnTasks } from './utils/dates';
import { DRAFTS_CHANGED_EVENT, scanSavedDrafts } from './utils/taskDrafts';
import { createTaskId } from './utils/storage';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const ReligiousModeView = lazy(() => import('./modes/religious/ReligiousModeView'));

const THEME_STORAGE_KEY = 'slate-color-scheme';
const ACTIVE_PROJECT_STORAGE_KEY = 'slate-active-project';
const PROJECT_VIEW_STORAGE_KEY = 'slate-project-view';
const SIDEBAR_WIDTH_STORAGE_KEY = 'slate-sidebar-width';
const AUTO_RESET_FILTERS_STORAGE_KEY = 'slate-auto-reset-filters';
const SORT_STORAGE_KEY = 'slate-board-sort-v1';
const VALID_SORT_MODES = new Set(['manual', 'smart', 'due_date', 'priority', 'title']);
const BOARD_COLUMN_IDS = ['todo', 'in_progress', 'done'];
const RECURRENCE_NOUNS = {
  daily: 'daily',
  weekdays: 'weekday',
  weekly: 'weekly',
  monthly: 'monthly',
};

function isFinitePos(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function computeCapturedPosition(task, allTasks, fallbackProjectId, currentSortBy, currentTodayISO) {
  if (!task || task.status === 'done') return null;
  if (currentSortBy === 'manual' && isFinitePos(task.position)) {
    return task.position;
  }
  const taskProj = task.projectId || fallbackProjectId;
  const colTasks = allTasks.filter(
    (t) => t.status === task.status && (t.projectId || fallbackProjectId) === taskProj,
  );
  const sorted = sortColumnTasks(colTasks, task.status, currentTodayISO, currentSortBy);
  const idx = sorted.findIndex((t) => t.id === task.id);
  if (idx === -1) {
    return isFinitePos(task.position) ? task.position : 1000;
  }
  const prev = idx > 0 ? sorted[idx - 1] : null;
  const next = idx < sorted.length - 1 ? sorted[idx + 1] : null;
  const prevPos = prev && isFinitePos(prev.position) ? prev.position : null;
  const nextPos = next && isFinitePos(next.position) ? next.position : null;
  if (prevPos !== null && nextPos !== null && nextPos - prevPos > 0.001) {
    return (prevPos + nextPos) / 2;
  }
  if (nextPos !== null && prevPos === null) {
    return nextPos - 1000;
  }
  if (prevPos !== null && nextPos === null) {
    return prevPos + 1000;
  }
  return isFinitePos(task.position) ? task.position : (idx + 1) * 1000;
}
const DEFAULT_SIDEBAR_WIDTH = 270;
const MIN_SIDEBAR_WIDTH = 220;
const MAX_SIDEBAR_WIDTH = 440;

function getInitialSortBy() {
  try {
    const stored = localStorage.getItem(SORT_STORAGE_KEY);
    if (stored && VALID_SORT_MODES.has(stored)) {
      return stored;
    }
  } catch {
    // Ignore blocked storage.
  }
  return 'smart';
}

function getInitialProjectView() {
  try {
    const stored = localStorage.getItem(PROJECT_VIEW_STORAGE_KEY);
    if (stored === 'board' || stored === 'list' || stored === 'calendar') {
      return stored;
    }
  } catch {
    // Ignore blocked storage.
  }
  return 'board';
}

function getAuthRedirectUrl(preservePath = false) {
  const configured = (import.meta.env.VITE_APP_URL || '').trim().replace(/\/+$/, '');
  const origin = configured || window.location.origin;
  if (preservePath) {
    return `${origin}${window.location.pathname}${window.location.search}`;
  }
  return origin;
}

function getInitialSidebarWidth() {
  try {
    const raw = Number(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= MIN_SIDEBAR_WIDTH && raw <= MAX_SIDEBAR_WIDTH) {
      return raw;
    }
  } catch {
    // Ignore blocked storage.
  }
  return DEFAULT_SIDEBAR_WIDTH;
}

function getInitialAutoResetFilters() {
  try {
    const stored = localStorage.getItem(AUTO_RESET_FILTERS_STORAGE_KEY);
    if (stored === 'false') return false;
    if (stored === 'true') return true;
  } catch {
    // Ignore blocked storage.
  }
  return true;
}

function getInitialTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore blocked storage.
  }
  return 'dark';
}

function getBrowserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

function getInitialDeepLinkTaskId() {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('task') || '').trim() || null;
  } catch {
    return null;
  }
}

function clearDeepLinkParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('task')) {
      url.searchParams.delete('task');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history API errors.
  }
}

function applyThemeMeta(theme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', theme);
  }
}

const VALID_RELIGIOUS_SUBVIEWS = new Set([
  'today',
  'guidance',
  'vault',
  'timings',
  'before_prayer',
  'how_to_pray',
  'after_prayer',
  'history',
  'qada',
  'settings',
]);

function getInitialReligiousSubView() {
  if (typeof window === 'undefined') return 'today';
  try {
    const view = new URLSearchParams(window.location.search).get('view');
    return view && VALID_RELIGIOUS_SUBVIEWS.has(view) ? view : 'today';
  } catch {
    return 'today';
  }
}

function ReligiousHeaderBridge({
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  ...rest
}) {
  const religious = useReligious();
  const mergedNotifications = useMemo(() => {
    const combined = [...(religious?.guidanceNotifications || []), ...(notifications || [])];
    return combined.sort(
      (a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0),
    );
  }, [religious?.guidanceNotifications, notifications]);
  const unreadCount = useMemo(
    () => mergedNotifications.filter((n) => !n.read_at).length,
    [mergedNotifications],
  );

  const handleMarkRead = useCallback(
    async (id) => {
      if (
        typeof id === 'string' &&
        (id.startsWith('guidance-') ||
          id.startsWith('waqt_started-') ||
          id.startsWith('masjid_reminder-'))
      ) {
        const targetId = id.startsWith('guidance-') ? id.slice('guidance-'.length) : id;
        await religious?.handleMarkGuidanceRead(targetId);
        return;
      }
      await onMarkNotificationRead?.(id);
    },
    [religious, onMarkNotificationRead],
  );

  const handleMarkAll = useCallback(async () => {
    await onMarkAllNotificationsRead?.();
    if (religious?.handleMarkAllGuidanceRead) {
      await religious.handleMarkAllGuidanceRead();
    }
  }, [religious, onMarkAllNotificationsRead]);

  return (
    <Header
      {...rest}
      notifications={mergedNotifications}
      unreadNotificationCount={unreadCount}
      onMarkNotificationRead={handleMarkRead}
      onMarkAllNotificationsRead={handleMarkAll}
      religiousSummary={religious?.summary || null}
    />
  );
}

function ReligiousSidebarBridge(props) {
  const religious = useReligious();
  return <Sidebar {...props} religiousSummary={religious?.summary || null} />;
}

function ReligiousFocusStripBridge({ onOpenReligiousMode, showToast }) {
  const religious = useReligious();
  if (!religious?.settings?.showFocusStrip) return null;
  return (
    <ReligiousFocusStripInner
      schedule={religious.schedule}
      todayLogs={religious.todayLogs}
      todayISO={religious.todayISO}
      onSetPrayerStatus={religious.handleSetPrayerStatus}
      onOpenReligiousMode={onOpenReligiousMode}
      showToast={showToast}
    />
  );
}

const ReligiousFocusStripInner = lazy(() => import('./modes/religious/MyFocusPrayerStrip'));

function ReligiousModeViewBridge(props) {
  const religious = useReligious();
  if (!religious) return null;
  return (
    <ReligiousModeView
      {...props}
      religious={religious}
      todayISO={religious.todayISO}
    />
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [session, setSession] = useState(null);
  const [userRole, setUserRole] = useState('user');
  const [roleLoading, setRoleLoading] = useState(false);
  const [isAdminRoute, setIsAdminRoute] = useState(
    () => typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'),
  );
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authLoading, setAuthLoading] = useState(() => isSupabaseConfigured);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksLoadedOnce, setTasksLoadedOnce] = useState(false);
  const [pendingSyncs, setPendingSyncs] = useState(0);
  const [emailRemindersEnabled, setEmailRemindersEnabled] = useState(true);
  const [userTimezone, setUserTimezone] = useState(() => getBrowserTimezone() || 'Asia/Dhaka');
  const [collaborators, setCollaborators] = useState([]);
  const [isCollaboratorsOpen, setIsCollaboratorsOpen] = useState(false);

  // Project Info Hub drawer state
  const [isProjectInfoOpen, setIsProjectInfoOpen] = useState(false);
  const [projectInfoItems, setProjectInfoItems] = useState([]);
  const [projectInfoLoading, setProjectInfoLoading] = useState(false);
  const projectInfoChannelSeqRef = useRef(0);

  // V2 state: workspace views, subtasks, notifications, templates, command palette
  const [workspaceMode, setWorkspaceMode] = useState('project');
  const [projectView, setProjectView] = useState(() => getInitialProjectView());
  const [subtasksByTaskId, setSubtasksByTaskId] = useState({});
  const [commentCountByTaskId, setCommentCountByTaskId] = useState({});
  const [notifications, setNotifications] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [activeMode, setActiveMode] = useState('core');
  const [enabledModes, setEnabledModes] = useState(['core']);
  const [isManageModesOpen, setIsManageModesOpen] = useState(false);
  const [religiousSubView, setReligiousSubView] = useState(() => getInitialReligiousSubView());
  const [highlightedGuidanceDate, setHighlightedGuidanceDate] = useState(null);
  const [pendingSettingsNav, setPendingSettingsNav] = useState(null);
  const settingsGuardRef = useRef(null);
  const [templatesBusy, setTemplatesBusy] = useState(false);
  const [templateDraft, setTemplateDraft] = useState(null);
  const [profilesByEmail, setProfilesByEmail] = useState({});
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [projectLimit, setProjectLimit] = useState(MAX_OWNED_PROJECTS);
  const [draftState, setDraftState] = useState(() => scanSavedDrafts(null));

  const [viewFilter, setViewFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [listStatusFilter, setListStatusFilter] = useState('all');
  const [listSortBy, setListSortBy] = useState('smart');
  const [calendarStatusFilter, setCalendarStatusFilter] = useState('all');
  const [calendarShowUnscheduled, setCalendarShowUnscheduled] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState(() => getInitialSortBy());
  const [autoResetFilters, setAutoResetFilters] = useState(() => getInitialAutoResetFilters());
  const [sidebarWidth, setSidebarWidth] = useState(() => getInitialSidebarWidth());
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [modalInitialTab, setModalInitialTab] = useState('overview');
  const [modalInitialOpenComments, setModalInitialOpenComments] = useState(false);
  const [modalInitialSection, setModalInitialSection] = useState(null);
  const [modalOpenNonce, setModalOpenNonce] = useState(0);
  const [defaultStatus, setDefaultStatus] = useState('todo');
  const [toasts, setToasts] = useState([]);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [todayISO, setTodayISO] = useState(() => getTodayISO());
  const [pendingDeepLinkTaskId, setPendingDeepLinkTaskId] = useState(() =>
    getInitialDeepLinkTaskId(),
  );

  const workspaceRef = useRef(null);
  const sidebarResizeCleanupRef = useRef(null);
  const pendingDeletesRef = useRef(new Map());
  const pendingLocalMutationsRef = useRef(new Map());
  const inFlightMutationCountsRef = useRef(new Map());
  const taskMutationSeqRef = useRef(new Map());
  const spawnedRecurrenceIdsRef = useRef(new Set());
  const lastFocusRefreshRef = useRef(0);
  const projectIdsRef = useRef(new Set());
  const taskIdsRef = useRef([]);
  const realtimeChannelSeqRef = useRef(0);
  const seenNotificationIdsRef = useRef(new Set());
  const recentToastsRef = useRef(new Map());

  const markLocalMutation = useCallback((ids, ttlMs = 4000) => {
    const expiresAt = Date.now() + ttlMs;
    for (const id of ids) {
      pendingLocalMutationsRef.current.set(id, expiresAt);
    }
  }, []);

  const isLocallyMuted = useCallback((id) => {
    if ((inFlightMutationCountsRef.current.get(id) || 0) > 0) return true;
    const muteUntil = pendingLocalMutationsRef.current.get(id);
    return Boolean(muteUntil && muteUntil > Date.now());
  }, []);

  const beginLocalMutation = useCallback((ids, safetyTtlMs = 15000) => {
    const expiresAt = Date.now() + safetyTtlMs;
    for (const id of ids) {
      inFlightMutationCountsRef.current.set(id, (inFlightMutationCountsRef.current.get(id) || 0) + 1);
      pendingLocalMutationsRef.current.set(id, expiresAt);
    }
  }, []);

  const endLocalMutation = useCallback((ids, postMuteMs = 4000) => {
    const expiresAt = Date.now() + postMuteMs;
    for (const id of ids) {
      const nextCount = (inFlightMutationCountsRef.current.get(id) || 0) - 1;
      if (nextCount <= 0) {
        inFlightMutationCountsRef.current.delete(id);
      } else {
        inFlightMutationCountsRef.current.set(id, nextCount);
      }
      pendingLocalMutationsRef.current.set(id, expiresAt);
    }
  }, []);

  const userId = session?.user?.id ?? null;
  const userEmail = (session?.user?.email || '').trim().toLowerCase();
  const userAvatarUrl = userEmail ? profilesByEmail[userEmail] || '' : '';
  const isAdmin = userRole === 'super_admin' || userRole === 'admin' || userRole === 'viewer';
  const syncing = tasksLoading || pendingSyncs > 0;

  const navigateTo = useCallback((path) => {
    try {
      window.history.pushState({}, '', path);
    } catch {
      // Ignore history API errors.
    }
    setIsAdminRoute(path.startsWith('/admin'));
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setIsAdminRoute(window.location.pathname.startsWith('/admin'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    projectIdsRef.current = new Set(projects.map((p) => p.id));
  }, [projects]);

  useEffect(() => {
    taskIdsRef.current = tasks.map((t) => t.id).filter(Boolean);
  }, [tasks]);

  useEffect(() => {
    if (!activeProjectId) return;
    try {
      localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, activeProjectId);
    } catch {
      // Ignore blocked storage.
    }
  }, [activeProjectId]);

  const showToast = useCallback((nextToast) => {
    if (!nextToast) return;
    const nowMs = Date.now();
    for (const [key, expiresAt] of recentToastsRef.current.entries()) {
      if (expiresAt <= nowMs) {
        recentToastsRef.current.delete(key);
      }
    }

    const dedupeKey =
      nextToast.dedupeKey ||
      (!nextToast.onUndo && nextToast.message
        ? `${nextToast.variant || 'default'}|${nextToast.message}|${nextToast.detail || ''}`
        : null);

    if (dedupeKey) {
      const seenUntil = recentToastsRef.current.get(dedupeKey);
      if (seenUntil && seenUntil > nowMs) {
        return;
      }
      recentToastsRef.current.set(dedupeKey, nowMs + 2000);
    }

    const item = { id: nowMs + Math.random(), ...nextToast };
    setToasts((prev) => {
      if (
        dedupeKey &&
        prev.some((existing) => {
          const existingKey =
            existing.dedupeKey ||
            (!existing.onUndo && existing.message
              ? `${existing.variant || 'default'}|${existing.message}|${existing.detail || ''}`
              : null);
          return existingKey === dedupeKey;
        })
      ) {
        return prev;
      }
      if (prev.length >= 4) {
        const evicted = prev.slice(0, prev.length - 3);
        evicted.forEach((old) => {
          try {
            old.onExpire?.();
          } catch {
            // Non-blocking cleanup.
          }
        });
      }
      return [...prev.slice(-3), item];
    });
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleToggleAutoResetFilters = useCallback((enabled) => {
    setAutoResetFilters(Boolean(enabled));
    try {
      localStorage.setItem(AUTO_RESET_FILTERS_STORAGE_KEY, String(Boolean(enabled)));
    } catch {
      // Ignore blocked storage.
    }
  }, []);

  const handleChangeProjectView = useCallback((nextView) => {
    setProjectView(nextView);
    try {
      localStorage.setItem(PROJECT_VIEW_STORAGE_KEY, nextView);
    } catch {
      // Ignore blocked storage.
    }
  }, []);

  const handleStartSidebarResize = useCallback(
    (event) => {
      event.preventDefault();
      sidebarResizeCleanupRef.current?.();
      const startX = event.clientX;
      const startWidth = sidebarWidth;
      let latestWidth = startWidth;
      document.body.classList.add('is-resizing-sidebar');

      const handleMove = (moveEvent) => {
        const delta = moveEvent.clientX - startX;
        latestWidth = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, startWidth + delta));
        if (workspaceRef.current) {
          workspaceRef.current.style.setProperty('--sidebar-width', `${latestWidth}px`);
        }
      };

      const cleanup = () => {
        document.body.classList.remove('is-resizing-sidebar');
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleUp);
        sidebarResizeCleanupRef.current = null;
      };

      const handleUp = (upEvent) => {
        const finalWidth = Number.isFinite(upEvent?.clientX)
          ? Math.min(
              MAX_SIDEBAR_WIDTH,
              Math.max(MIN_SIDEBAR_WIDTH, startWidth + (upEvent.clientX - startX)),
            )
          : latestWidth;
        cleanup();
        setSidebarWidth(finalWidth);
        try {
          localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(Math.round(finalWidth)));
        } catch {
          // Ignore blocked storage.
        }
      };

      sidebarResizeCleanupRef.current = cleanup;
      window.addEventListener('pointermove', handleMove);
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleUp);
    },
    [sidebarWidth],
  );

  useEffect(() => {
    return () => {
      sidebarResizeCleanupRef.current?.();
    };
  }, []);

  const handleResetSidebarWidth = useCallback(() => {
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    try {
      localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(DEFAULT_SIDEBAR_WIDTH));
    } catch {
      // Ignore blocked storage.
    }
  }, []);

  const runSync = useCallback(async (operation) => {
    setPendingSyncs((count) => count + 1);
    try {
      return await operation();
    } finally {
      setPendingSyncs((count) => Math.max(0, count - 1));
    }
  }, []);

  useEffect(() => {
    applyThemeMeta(theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore blocked storage.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SORT_STORAGE_KEY, sortBy);
    } catch {
      // Ignore blocked storage.
    }
  }, [sortBy]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        setTheme(event.newValue === 'light' ? 'light' : 'dark');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const current = getTodayISO();
      setTodayISO((prev) => (prev === current ? prev : current));
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(nextSession ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Initial load + auto-detect timezone sync + ensure default project + role check + V2 data
  useEffect(() => {
    if (!userId) {
      setTasks([]);
      setProjects([]);
      setCollaborators([]);
      setSubtasksByTaskId({});
      setCommentCountByTaskId({});
      setNotifications([]);
      seenNotificationIdsRef.current.clear();
      recentToastsRef.current.clear();
      setTemplates([]);
      setProfilesByEmail({});
      setUserRole('user');
      setRoleLoading(false);
      setTasksLoading(false);
      setTasksLoadedOnce(false);
      return undefined;
    }

    let cancelled = false;
    setTasksLoading(true);
    setRoleLoading(true);

    fetchMyRole(userId)
      .then((role) => {
        if (!cancelled) setUserRole(role);
      })
      .catch(() => {
        if (!cancelled) setUserRole('user');
      })
      .finally(() => {
        if (!cancelled) setRoleLoading(false);
      });

    Promise.all([fetchTasks(), fetchProjects()])
      .then(async ([taskRows, projectRows]) => {
        if (cancelled) return;
        let resolvedProjects = projectRows;
        const hasOwned = projectRows.some((p) => p.ownerId === userId);
        if (!hasOwned) {
          try {
            const created = await createProject(userId, userEmail, 'Personal');
            if (!cancelled) {
              resolvedProjects = [created, ...projectRows];
            }
          } catch {
            // Non-blocking if default project creation fails.
          }
        }
        if (cancelled) return;
        setProjects(resolvedProjects);
        setTasks(taskRows);
        setActiveProjectId((prev) => {
          if (prev && resolvedProjects.some((p) => p.id === prev)) return prev;
          const firstOwned = resolvedProjects.find((p) => p.ownerId === userId);
          return firstOwned?.id || resolvedProjects[0]?.id || null;
        });
        setTasksLoadedOnce(true);

        if (taskRows.length > 0) {
          const ids = taskRows.map((t) => t.id);
          fetchSubtasksForTasks(ids)
            .then((grouped) => {
              if (!cancelled) setSubtasksByTaskId(grouped);
            })
            .catch(() => {});
          fetchCommentCountsForTasks(ids)
            .then((counts) => {
              if (!cancelled) setCommentCountByTaskId(counts);
            })
            .catch(() => {});
        } else {
          setSubtasksByTaskId({});
          setCommentCountByTaskId({});
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast({
            message: err?.message || 'Failed to load workspace from cloud.',
            variant: 'error',
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTasksLoading(false);
        }
      });

    getNotificationPrefs(userId)
      .then((prefs) => {
        if (cancelled) return;
        setEmailRemindersEnabled(prefs.emailEnabled);
        const detectedTz = getBrowserTimezone();
        if (detectedTz && (!prefs.exists || prefs.timezone !== detectedTz)) {
          setUserTimezone(detectedTz);
          syncUserTimezone(userId, detectedTz, prefs).catch(() => {
            // Non-blocking if timezone sync fails.
          });
        } else {
          setUserTimezone(prefs.timezone || detectedTz || 'Asia/Dhaka');
        }
      })
      .catch(() => {
        // Keep defaults if prefs cannot be read yet.
      });

    fetchCollaborators()
      .then((list) => {
        if (!cancelled) {
          setCollaborators(list);
        }
      })
      .catch(() => {
        // Non-blocking if collaborators list fails to load.
      });

    fetchNotifications(40)
      .then((list) => {
        if (!cancelled) {
          for (const n of list || []) {
            if (n?.id) seenNotificationIdsRef.current.add(n.id);
          }
          setNotifications(list);
        }
      })
      .catch(() => {});

    fetchTemplates()
      .then((list) => {
        if (!cancelled) setTemplates(list);
      })
      .catch(() => {});

    fetchUserProfiles()
      .then((map) => {
        if (!cancelled) setProfilesByEmail(map || {});
      })
      .catch(() => {});

    fetchEffectiveProjectLimit(userId)
      .then((limit) => {
        if (!cancelled && Number.isInteger(limit) && limit >= 1) {
          setProjectLimit(limit);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [userId, userEmail, showToast]);

  // Live Sync: Supabase Realtime (tasks, projects, task_subtasks, notifications) + visibility/focus refresh
  useEffect(() => {
    if (!userId || !supabase) return undefined;

    let cancelled = false;

    const channelTopic = `slate-workspace-${userId}-${++realtimeChannelSeqRef.current}`;
    const channel = supabase
      .channel(channelTopic)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks' },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setTasks((prev) => prev.filter((task) => task.id !== deletedId));
            }
            return;
          }

          const rawRow = payload.new;
          if (!rawRow || !rawRow.id) return;

          // Ignore our own in-flight or recent optimistic mutation echoes so drag-and-drop never flickers
          if (isLocallyMuted(rawRow.id)) {
            return;
          }

          const mapped = mapTaskRow(rawRow);
          const isVisibleToMe =
            mapped.userId === userId ||
            (userEmail && mapped.assigneeEmail && mapped.assigneeEmail.toLowerCase() === userEmail);

          if (isVisibleToMe && mapped.projectId && !projectIdsRef.current.has(mapped.projectId)) {
            fetchProjects()
              .then((rows) => {
                if (!cancelled) setProjects(rows);
              })
              .catch(() => {});
          }

          setTasks((prev) => {
            const exists = prev.some((task) => task.id === mapped.id);
            if (!isVisibleToMe) {
              return exists ? prev.filter((task) => task.id !== mapped.id) : prev;
            }
            if (exists) {
              return prev.map((task) => (task.id === mapped.id ? mapped : task));
            }
            return [mapped, ...prev];
          });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects' },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setProjects((prev) => prev.filter((p) => p.id !== deletedId));
            }
            return;
          }
          const rawProj = payload.new;
          if (!rawProj || !rawProj.id) return;
          const mapped = mapProjectRow(rawProj);
          setProjects((prev) => {
            const exists = prev.some((p) => p.id === mapped.id);
            return exists
              ? prev.map((p) => (p.id === mapped.id ? mapped : p))
              : [...prev, mapped];
          });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'task_subtasks' },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (!deletedId) return;
            setSubtasksByTaskId((prev) => {
              let changed = false;
              const next = {};
              for (const [tid, list] of Object.entries(prev)) {
                const filtered = list.filter((s) => s.id !== deletedId);
                if (filtered.length !== list.length) changed = true;
                next[tid] = filtered;
              }
              return changed ? next : prev;
            });
            return;
          }
          const row = payload.new;
          if (!row?.id || !row?.task_id) return;
          const mapped = {
            id: row.id,
            taskId: row.task_id,
            title: row.title,
            isCompleted: Boolean(row.is_completed),
            position: typeof row.position === 'number' ? row.position : 1000,
            createdAt: row.created_at,
          };
          setSubtasksByTaskId((prev) => {
            const existing = prev[mapped.taskId] || [];
            const exists = existing.some((s) => s.id === mapped.id);
            const updated = exists
              ? existing.map((s) => (s.id === mapped.id ? mapped : s))
              : [...existing, mapped].sort((a, b) => a.position - b.position);
            return { ...prev, [mapped.taskId]: updated };
          });
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'task_comments' },
        () => {
          if (cancelled) return;
          const ids = taskIdsRef.current;
          if (!ids || ids.length === 0) return;
          fetchCommentCountsForTasks(ids)
            .then((counts) => {
              if (!cancelled) setCommentCountByTaskId(counts);
            })
            .catch(() => {});
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              seenNotificationIdsRef.current.delete(deletedId);
              setNotifications((prev) => prev.filter((n) => n.id !== deletedId));
            }
            return;
          }
          const row = payload.new;
          if (!row?.id) return;
          const alreadySeen = seenNotificationIdsRef.current.has(row.id);
          if (payload.eventType === 'INSERT' && !alreadySeen) {
            seenNotificationIdsRef.current.add(row.id);
          }
          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === row.id);
            if (exists) {
              return prev.map((n) => (n.id === row.id ? row : n));
            }
            return [row, ...prev].slice(0, 40);
          });
          if (payload.eventType === 'INSERT' && !alreadySeen && row.message) {
            showToast({ message: row.message, dedupeKey: `notif:${row.id}` });
          }
        },
      )
      .subscribe();

    const refreshOnResume = () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      const nowMs = Date.now();
      for (const [id, expiresAt] of pendingLocalMutationsRef.current.entries()) {
        if (expiresAt <= nowMs) {
          pendingLocalMutationsRef.current.delete(id);
        }
      }
      if (
        inFlightMutationCountsRef.current.size > 0 ||
        pendingLocalMutationsRef.current.size > 0 ||
        pendingDeletesRef.current.size > 0
      ) {
        return;
      }
      if (nowMs - lastFocusRefreshRef.current < 5000) return;
      lastFocusRefreshRef.current = nowMs;
      Promise.all([fetchTasks(), fetchProjects()])
        .then(([taskRows, projectRows]) => {
          if (cancelled) return;
          setTasks(taskRows);
          setProjects(projectRows);
          if (taskRows.length > 0) {
            const ids = taskRows.map((t) => t.id);
            fetchSubtasksForTasks(ids)
              .then((grouped) => {
                if (!cancelled) setSubtasksByTaskId(grouped);
              })
              .catch(() => {});
            fetchCommentCountsForTasks(ids)
              .then((counts) => {
                if (!cancelled) setCommentCountByTaskId(counts);
              })
              .catch(() => {});
          } else {
            setCommentCountByTaskId({});
          }
        })
        .catch(() => {
          // Silent background refresh.
        });
    };

    window.addEventListener('focus', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      window.removeEventListener('focus', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, [userId, userEmail, isLocallyMuted, showToast]);

  // Deep-link ?task=<id> auto-open after tasks load (switches to that task's project)
  useEffect(() => {
    if (!pendingDeepLinkTaskId || !userId || !tasksLoadedOnce) return;
    const match = tasks.find((task) => task.id === pendingDeepLinkTaskId);
    if (match) {
      if (match.projectId) {
        setActiveProjectId(match.projectId);
      }
      setEditingTask(match);
      setDefaultStatus(match.status);
      setIsModalOpen(true);
    }
    setPendingDeepLinkTaskId(null);
    clearDeepLinkParam();
  }, [pendingDeepLinkTaskId, userId, tasksLoadedOnce, tasks]);

  const ownedProjects = useMemo(
    () =>
      projects
        .filter((p) => p.ownerId === userId)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    [projects, userId],
  );

  const projectsById = useMemo(() => {
    const map = {};
    for (const p of projects) {
      map[p.id] = p;
    }
    return map;
  }, [projects]);

  const { focusCount, delegatedCount } = useMemo(() => {
    let focus = 0;
    let delegated = 0;
    for (const task of tasks) {
      if (!task || task.status === 'done') continue;
      const isMine = userId && task.userId === userId;
      const isAssignedToMe =
        userEmail &&
        typeof task.assigneeEmail === 'string' &&
        task.assigneeEmail.trim().toLowerCase() === userEmail;
      if (isMine || isAssignedToMe) {
        const isBlocked = Boolean(task.isBlocked);
        const isOverdue = Boolean(task.endDate && task.endDate < todayISO);
        const isToday = !isOverdue && (task.endDate === todayISO || task.startDate === todayISO);
        if (isBlocked || isOverdue || isToday) focus += 1;
      }
      if (isMine && task.assigneeEmail && task.assigneeEmail.trim()) {
        delegated += 1;
      }
    }
    return { focusCount: focus, delegatedCount: delegated };
  }, [tasks, userId, userEmail, todayISO]);

  const religiousEnabled = Boolean(userId && enabledModes.includes('religious'));

  // Sync ?mode=religious&view=<subView> cleanly in URL without touching other params
  useEffect(() => {
    if (typeof window === 'undefined' || !userId) return;
    try {
      const url = new URL(window.location.href);
      if (activeMode === 'religious') {
        url.searchParams.set('mode', 'religious');
        url.searchParams.set('view', religiousSubView);
      } else {
        url.searchParams.delete('mode');
        url.searchParams.delete('view');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors.
    }
  }, [userId, activeMode, religiousSubView]);

  useEffect(() => {
    if (!userId) {
      setActiveMode('core');
      setEnabledModes(['core']);
      return undefined;
    }

    const cached = readCachedModePreferences(userId);
    let initialMode = cached.activeMode;
    try {
      const urlMode = new URLSearchParams(window.location.search).get('mode');
      if (urlMode === 'religious' && cached.enabledModes.includes('religious')) {
        initialMode = 'religious';
      }
    } catch {
      // Ignore URL errors.
    }
    setActiveMode(initialMode);
    setEnabledModes(cached.enabledModes);

    let cancelled = false;
    fetchUserModePreferences(userId)
      .then((prefs) => {
        if (cancelled) return;
        let resolvedActive = prefs.activeMode;
        try {
          const urlMode = new URLSearchParams(window.location.search).get('mode');
          if (urlMode === 'religious' && prefs.enabledModes.includes('religious')) {
            resolvedActive = 'religious';
          }
        } catch {
          // Ignore URL errors.
        }
        setActiveMode(resolvedActive);
        setEnabledModes(prefs.enabledModes);
      })
      .catch(() => {
        // Non-blocking fallback to cached mode prefs.
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const executeModeSwitch = useCallback(
    (nextMode) => {
      if (nextMode !== 'core' && !enabledModes.includes(nextMode)) {
        setIsManageModesOpen(true);
        return;
      }
      setActiveMode(nextMode);
      if (userId) {
        saveUserModePreferences(userId, { activeMode: nextMode, enabledModes }).catch(() => {
          // Cached locally even if offline.
        });
      }
    },
    [userId, enabledModes],
  );

  const runWithSettingsGuard = useCallback(
    (action) => {
      if (
        activeMode === 'religious' &&
        religiousSubView === 'settings' &&
        settingsGuardRef.current?.isDirty?.()
      ) {
        setPendingSettingsNav(() => action);
        return;
      }
      action();
    },
    [activeMode, religiousSubView],
  );

  const handleSelectMode = useCallback(
    (nextMode) => {
      if (nextMode === activeMode) return;
      runWithSettingsGuard(() => executeModeSwitch(nextMode));
    },
    [activeMode, runWithSettingsGuard, executeModeSwitch],
  );

  const handleSafeSelectReligiousSubView = useCallback(
    (nextSubView) => {
      if (activeMode === 'religious' && nextSubView === religiousSubView) return;
      runWithSettingsGuard(() => {
        if (activeMode !== 'religious') {
          executeModeSwitch('religious');
        }
        setReligiousSubView(nextSubView);
      });
    },
    [activeMode, religiousSubView, runWithSettingsGuard, executeModeSwitch],
  );

  const handleToggleMode = useCallback(
    async (modeId, shouldEnable) => {
      if (modeId === 'core') return;
      const prevEnabled = enabledModes;
      const prevActive = activeMode;
      const nextEnabled = shouldEnable
        ? Array.from(new Set([...enabledModes, modeId]))
        : enabledModes.filter((id) => id !== modeId);
      if (!nextEnabled.includes('core')) nextEnabled.unshift('core');
      const nextActive = !shouldEnable && activeMode === modeId ? 'core' : activeMode;

      setEnabledModes(nextEnabled);
      setActiveMode(nextActive);

      try {
        await saveUserModePreferences(userId, {
          activeMode: nextActive,
          enabledModes: nextEnabled,
        });
        showToast({
          message: shouldEnable
            ? 'Religious Mode enabled — open it anytime from the sidebar switcher.'
            : 'Religious Mode hidden. Your private data remains safely saved.',
        });
      } catch (err) {
        setEnabledModes(prevEnabled);
        setActiveMode(prevActive);
        if (userId) {
          try {
            window.localStorage.setItem(
              `slate-mode-prefs-${userId}`,
              JSON.stringify({ activeMode: prevActive, enabledModes: prevEnabled }),
            );
          } catch {
            // Ignore storage errors.
          }
        }
        showToast({
          message: err?.message || 'Could not save mode preferences.',
          variant: 'error',
        });
      }
    },
    [userId, enabledModes, activeMode, showToast],
  );

  const defaultOwnedProjectId = ownedProjects[0]?.id ?? null;

  const { projectOpenCounts, projectTotalCounts } = useMemo(() => {
    const openCounts = {};
    const totalCounts = {};
    for (const task of tasks) {
      const pid = task.projectId || (task.userId === userId ? defaultOwnedProjectId : null);
      if (!pid) continue;
      totalCounts[pid] = (totalCounts[pid] || 0) + 1;
      if (task.status !== 'done') {
        openCounts[pid] = (openCounts[pid] || 0) + 1;
      }
    }
    return { projectOpenCounts: openCounts, projectTotalCounts: totalCounts };
  }, [tasks, userId, defaultOwnedProjectId]);

  const collabProjects = useMemo(
    () =>
      projects.filter(
        (p) => p.ownerId !== userId && (projectTotalCounts[p.id] || 0) > 0,
      ),
    [projects, userId, projectTotalCounts],
  );

  const activeProject = useMemo(() => {
    if (!activeProjectId) return ownedProjects[0] || collabProjects[0] || null;
    return (
      ownedProjects.find((p) => p.id === activeProjectId) ||
      collabProjects.find((p) => p.id === activeProjectId) ||
      ownedProjects[0] ||
      collabProjects[0] ||
      null
    );
  }, [activeProjectId, ownedProjects, collabProjects]);

  const effectiveProjectId = activeProject?.id ?? null;
  const isViewingCollabProject = Boolean(activeProject && activeProject.ownerId !== userId);

  const projectTasks = useMemo(() => {
    if (!effectiveProjectId) return tasks;
    return tasks.filter((task) => {
      if (task.projectId) return task.projectId === effectiveProjectId;
      return !isViewingCollabProject && effectiveProjectId === defaultOwnedProjectId && task.userId === userId;
    });
  }, [tasks, effectiveProjectId, isViewingCollabProject, defaultOwnedProjectId, userId]);

  const stats = useMemo(() => {
    let overdue = 0;
    let dueToday = 0;
    let done = 0;
    let ownedDone = 0;

    for (const task of projectTasks) {
      if (task.status === 'done') {
        done += 1;
        if (!task.userId || task.userId === userId) {
          ownedDone += 1;
        }
        continue;
      }
      const state = getTaskDeadlineState(task, todayISO);
      if (state === 'overdue') overdue += 1;
      else if (state === 'due_today') dueToday += 1;
    }

    return {
      total: projectTasks.length,
      overdue,
      dueToday,
      done,
      ownedDone,
    };
  }, [projectTasks, todayISO, userId]);

  const filteredTasks = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return projectTasks.filter((task) => {
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }
      if (viewFilter === 'overdue' && getTaskDeadlineState(task, todayISO) !== 'overdue') {
        return false;
      }
      if (viewFilter === 'due_today' && getTaskDeadlineState(task, todayISO) !== 'due_today') {
        return false;
      }
      if (projectView === 'list') {
        if (listStatusFilter === 'active' && task.status === 'done') return false;
        if (
          (listStatusFilter === 'todo' ||
            listStatusFilter === 'in_progress' ||
            listStatusFilter === 'done') &&
          task.status !== listStatusFilter
        ) {
          return false;
        }
      } else if (projectView === 'calendar') {
        if (calendarStatusFilter === 'open' && task.status === 'done') return false;
        if (calendarStatusFilter === 'done' && task.status !== 'done') return false;
      }
      if (projectView !== 'calendar' && !isViewingCollabProject && assigneeFilter !== 'all') {
        const taskAssignee = (task.assigneeEmail || '').trim().toLowerCase();
        if (assigneeFilter === 'me') {
          if (taskAssignee || (task.userId && task.userId !== userId)) return false;
        } else if (taskAssignee !== assigneeFilter.toLowerCase()) {
          return false;
        }
      }
      if (normalizedQuery) {
        const inTitle = (task.title || '').toLowerCase().includes(normalizedQuery);
        const inNotes = (task.notes || '').toLowerCase().includes(normalizedQuery);
        const inCollabNote = (task.collaboratorNote || '')
          .toLowerCase()
          .includes(normalizedQuery);
        const inTags = Array.isArray(task.tags)
          ? task.tags.some((t) => t.toLowerCase().includes(normalizedQuery.replace(/^#/, '')))
          : false;
        const inBullets = Array.isArray(task.bulletPoints)
          ? task.bulletPoints.some(
              (b) =>
                String(b?.title || '').toLowerCase().includes(normalizedQuery) ||
                String(b?.details || '').toLowerCase().includes(normalizedQuery),
            )
          : false;
        if (!inTitle && !inNotes && !inCollabNote && !inTags && !inBullets) {
          return false;
        }
      }
      return true;
    });
  }, [
    projectTasks,
    projectView,
    priorityFilter,
    viewFilter,
    listStatusFilter,
    calendarStatusFilter,
    isViewingCollabProject,
    assigneeFilter,
    searchQuery,
    todayISO,
    userId,
  ]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleToggleEmailReminders = useCallback(() => {
    if (!userId) return;
    const previous = emailRemindersEnabled;
    const next = !previous;
    setEmailRemindersEnabled(next);

    runSync(() => setEmailNotificationsEnabled(userId, next, userTimezone))
      .then(() => {
        showToast({
          message: next
            ? `Daily email reminders enabled (${userTimezone}).`
            : 'Daily email reminders paused.',
        });
      })
      .catch((err) => {
        setEmailRemindersEnabled(previous);
        showToast({
          message: err?.message || 'Could not update email reminder setting.',
          variant: 'error',
        });
      });
  }, [userId, emailRemindersEnabled, userTimezone, runSync, showToast]);

  const handleSignIn = useCallback(async (email, password) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (/banned/i.test(error.message || '')) {
        return {
          error: new Error(
            'Your account has been restricted by an administrator due to a policy violation. You cannot sign in to Slate. Please check your email for details or contact your workspace admin.',
          ),
        };
      }
      return { error };
    }
    logClientActivity('auth_signed_in', 'auth', null, { method: 'password' });
    return { ok: true };
  }, []);

  const handleSignUp = useCallback(async (email, password) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: getAuthRedirectUrl() },
    });
    if (error) return { error };
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return {
        alreadyRegistered: true,
        message:
          'An account with this email already exists. Try signing in, resetting your password, or resending your confirmation email below.',
      };
    }
    if (!data.session) {
      return {
        needsEmailConfirmation: true,
        message: 'Account created! Check your email to confirm, then sign in.',
      };
    }
    logClientActivity('auth_signed_up', 'auth', null, {});
    return { ok: true };
  }, []);

  const handleResendConfirmation = useCallback(async (email) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: getAuthRedirectUrl() },
    });
    if (error) return { error };
    return { ok: true };
  }, []);

  const handleResetPassword = useCallback(async (email) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthRedirectUrl(),
    });
    if (error) return { error };
    return { ok: true };
  }, []);

  const handleUpdatePassword = useCallback(async (newPassword) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error };
    logClientActivity('auth_password_changed', 'auth', null, {});
    return { ok: true };
  }, []);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await logClientActivity('auth_signed_out', 'auth', null, {});
    await supabase.auth.signOut();
    setTasks([]);
    setProjects([]);
    setCollaborators([]);
    setSubtasksByTaskId({});
    setNotifications([]);
    seenNotificationIdsRef.current.clear();
    recentToastsRef.current.clear();
    setTemplates([]);
    setWorkspaceMode('project');
    setActiveMode('core');
    setEnabledModes(['core']);
    setIsManageModesOpen(false);
    setReligiousSubView('today');
    setHighlightedGuidanceDate(null);
    setIsModalOpen(false);
    setIsCollaboratorsOpen(false);
    setIsCommandPaletteOpen(false);
    setIsTemplatesOpen(false);
    setShortcutsOpen(false);
    setEditingTask(null);
    setTemplateDraft(null);
    setIsPasswordRecovery(false);
    setConfirmDialog(null);
    setToasts([]);
  }, []);

  const handleSelectProject = useCallback(
    (projectId) => {
      setActiveMode('core');
      setWorkspaceMode('project');
      setActiveProjectId(projectId);
      if (autoResetFilters) {
        setViewFilter('all');
        setPriorityFilter('all');
        setAssigneeFilter('all');
        setListStatusFilter('all');
        setCalendarStatusFilter('all');
        setCalendarShowUnscheduled(true);
        setSearchQuery('');
      } else {
        setAssigneeFilter('all');
      }
    },
    [autoResetFilters],
  );

  const handleCreateProject = useCallback(
    async (name) => {
      if (!userId) return;
      try {
        const created = await runSync(() => createProject(userId, userEmail, name));
        setProjects((prev) =>
          prev.some((p) => p.id === created.id)
            ? prev.map((p) => (p.id === created.id ? created : p))
            : [...prev, created],
        );
        setWorkspaceMode('project');
        setActiveProjectId(created.id);
        setAssigneeFilter('all');
        showToast({ message: `Created project "${created.name}"` });
      } catch (err) {
        showToast({
          message: err?.message || 'Could not create project.',
          variant: 'error',
        });
        throw err;
      }
    },
    [userId, userEmail, runSync, showToast],
  );

  const handleRenameProject = useCallback(
    async (projectId, name) => {
      try {
        const updated = await runSync(() => renameProject(projectId, name));
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        showToast({ message: `Renamed project to "${updated.name}"` });
      } catch (err) {
        showToast({
          message: err?.message || 'Could not rename project.',
          variant: 'error',
        });
        throw err;
      }
    },
    [runSync, showToast],
  );

  const handleReorderProjects = useCallback(
    (orderedIds) => {
      if (!Array.isArray(orderedIds) || orderedIds.length === 0) return;
      const posById = new Map(orderedIds.map((id, idx) => [id, idx]));
      const prevProjects = projects;
      setProjects((prev) =>
        prev.map((p) => (posById.has(p.id) ? { ...p, position: posById.get(p.id) } : p)),
      );
      runSync(() => reorderProjects(orderedIds)).catch((err) => {
        setProjects(prevProjects);
        showToast({
          message: err?.message || 'Could not reorder projects.',
          variant: 'error',
        });
      });
    },
    [projects, runSync, showToast],
  );

  // Load & subscribe to Project Info items for the active project
  useEffect(() => {
    if (!userId || !effectiveProjectId) {
      setProjectInfoItems([]);
      setProjectInfoLoading(false);
      return undefined;
    }

    let cancelled = false;
    setProjectInfoLoading(true);

    fetchProjectInfoItems(effectiveProjectId)
      .then((rows) => {
        if (!cancelled) setProjectInfoItems(sortProjectInfoItems(rows));
      })
      .catch(() => {
        if (!cancelled) setProjectInfoItems([]);
      })
      .finally(() => {
        if (!cancelled) setProjectInfoLoading(false);
      });

    if (!supabase) {
      return () => {
        cancelled = true;
      };
    }

    const topic = `project-info-${effectiveProjectId}-${++projectInfoChannelSeqRef.current}`;
    const channel = supabase
      .channel(topic)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_info_items',
          filter: `project_id=eq.${effectiveProjectId}`,
        },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setProjectInfoItems((prev) => prev.filter((item) => item.id !== deletedId));
            }
            return;
          }
          const mapped = mapProjectInfoRow(payload.new);
          if (!mapped) return;
          // If collaborator and item became private, remove it from local view
          if (mapped.ownerId !== userId && !mapped.isShared) {
            setProjectInfoItems((prev) => prev.filter((item) => item.id !== mapped.id));
            return;
          }
          setProjectInfoItems((prev) => {
            const exists = prev.some((item) => item.id === mapped.id);
            const next = exists
              ? prev.map((item) => (item.id === mapped.id ? mapped : item))
              : [mapped, ...prev];
            return sortProjectInfoItems(next);
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [userId, effectiveProjectId]);

  const handleUpdateProjectSummary = useCallback(
    async ({ description, projectStatus }) => {
      if (!effectiveProjectId) return;
      try {
        const updated = await runSync(() =>
          updateProjectSummary(effectiveProjectId, { description, projectStatus }),
        );
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        showToast({ message: 'Updated project summary' });
      } catch (err) {
        showToast({
          message: err?.message || 'Could not update project summary.',
          variant: 'error',
        });
        throw err;
      }
    },
    [effectiveProjectId, runSync, showToast],
  );

  const handleCreateProjectInfoItem = useCallback(
    async (payload) => {
      if (!effectiveProjectId || !userId) return;
      const nextSortOrder =
        projectInfoItems.reduce((max, item) => Math.max(max, item.sortOrder ?? 0), -1) + 1;
      const created = await runSync(() =>
        createProjectInfoItem({
          ...payload,
          projectId: effectiveProjectId,
          ownerId: userId,
          sortOrder:
            typeof payload?.sortOrder === 'number' ? payload.sortOrder : nextSortOrder,
        }),
      );
      setProjectInfoItems((prev) => {
        if (prev.some((i) => i.id === created.id)) return prev;
        return sortProjectInfoItems([...prev, created]);
      });
      showToast({ message: `Added "${created.title}" to Project Info` });
    },
    [effectiveProjectId, userId, projectInfoItems, runSync, showToast],
  );

  const handleUpdateProjectInfoItem = useCallback(
    async (id, patch) => {
      const updated = await runSync(() => updateProjectInfoItem(id, patch));
      setProjectInfoItems((prev) =>
        sortProjectInfoItems(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
    },
    [runSync],
  );

  const handleDeleteProjectInfoItem = useCallback(
    async (id) => {
      await runSync(() => deleteProjectInfoItem(id));
      setProjectInfoItems((prev) => prev.filter((item) => item.id !== id));
      showToast({ message: 'Deleted Project Info item' });
    },
    [runSync, showToast],
  );

  const handleReorderProjectInfoItems = useCallback(
    async (orderedIds) => {
      if (!effectiveProjectId || !Array.isArray(orderedIds) || orderedIds.length === 0) return;
      let previousItems = null;
      const orderIndex = new Map(orderedIds.map((id, idx) => [id, idx]));

      setProjectInfoItems((prev) => {
        previousItems = prev;
        const next = prev.map((item) =>
          orderIndex.has(item.id)
            ? { ...item, sortOrder: orderIndex.get(item.id) }
            : item,
        );
        return sortProjectInfoItems(next);
      });

      try {
        await runSync(() => reorderProjectInfoItems(effectiveProjectId, orderedIds));
      } catch (err) {
        if (previousItems) {
          setProjectInfoItems(previousItems);
        }
        showToast({
          message: err?.message || 'Could not reorder project info items.',
          variant: 'error',
        });
      }
    },
    [effectiveProjectId, runSync, showToast],
  );

  const handleDeleteProject = useCallback(
    async (project) => {
      if (ownedProjects.length <= 1) {
        showToast({ message: 'You must keep at least 1 project.', variant: 'error' });
        return;
      }
      try {
        const projectImagePaths = tasks
          .filter((t) => t.projectId === project.id)
          .flatMap((t) =>
            Array.isArray(t.images)
              ? t.images.map((img) => (typeof img === 'string' ? img : img?.path)).filter(Boolean)
              : [],
          );
        await runSync(() => deleteProject(project.id));
        if (projectImagePaths.length > 0) {
          deleteTaskImages(projectImagePaths).catch(() => {
            // Non-blocking storage cleanup.
          });
        }
        const remainingOwned = ownedProjects.filter((p) => p.id !== project.id);
        setProjects((prev) => prev.filter((p) => p.id !== project.id));
        setTasks((prev) => prev.filter((t) => t.projectId !== project.id));
        if (effectiveProjectId === project.id) {
          setActiveProjectId(remainingOwned[0]?.id || null);
        }
        showToast({ message: `Deleted project "${project.name}"` });
      } catch (err) {
        showToast({
          message: err?.message || 'Could not delete project.',
          variant: 'error',
        });
      }
    },
    [ownedProjects, effectiveProjectId, runSync, showToast],
  );

  const handleRequestDeleteProject = useCallback(
    (project) => {
      if (ownedProjects.length <= 1) {
        showToast({ message: 'You must keep at least 1 project.', variant: 'error' });
        return;
      }
      const count = projectTotalCounts[project.id] || 0;
      const message =
        count > 0
          ? `Delete "${project.name}" and its ${count} ${count === 1 ? 'task' : 'tasks'}? This action cannot be undone.`
          : `Delete project "${project.name}"?`;

      setConfirmDialog({
        title: 'Delete Project',
        message,
        confirmLabel: 'Delete Project',
        variant: 'danger',
        onConfirm: () => handleDeleteProject(project),
      });
    },
    [ownedProjects.length, projectTotalCounts, handleDeleteProject, showToast],
  );

  const handleAddCollaborator = useCallback(
    async ({ name, email }) => {
      if (!userId) return;
      const created = await runSync(() => addCollaborator(userId, { name, email }));
      setCollaborators((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      showToast({ message: `Added collaborator ${created.name}` });
    },
    [userId, runSync, showToast],
  );

  const handleRemoveCollaborator = useCallback(
    async (collab) => {
      await runSync(() => deleteCollaborator(collab.id));
      setCollaborators((prev) => prev.filter((item) => item.id !== collab.id));
      if (assigneeFilter.toLowerCase() === collab.email.toLowerCase()) {
        setAssigneeFilter('all');
      }
      showToast({ message: `Removed collaborator ${collab.name}` });
    },
    [assigneeFilter, runSync, showToast],
  );

  const handleOpenNewTask = useCallback((status = 'todo', draft = null) => {
    setEditingTask(null);
    setTemplateDraft(draft);
    setDefaultStatus(status);
    setModalInitialTab('overview');
    setModalInitialOpenComments(false);
    setModalInitialSection(null);
    setModalOpenNonce((n) => n + 1);
    setIsModalOpen(true);
  }, []);

  const handleOpenEditTask = useCallback((task, options = {}) => {
    setTemplateDraft(null);
    setEditingTask(task);
    setDefaultStatus(task.status);
    setModalInitialTab(options?.tab || 'overview');
    setModalInitialOpenComments(Boolean(options?.openComments));
    setModalInitialSection(options?.section || null);
    setModalOpenNonce((n) => n + 1);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setEditingTask(null);
    setTemplateDraft(null);
    setModalInitialTab('overview');
    setModalInitialOpenComments(false);
    setModalInitialSection(null);
  }, []);

  const handleSubtasksChanged = useCallback((taskId, nextList) => {
    setSubtasksByTaskId((prev) => ({ ...prev, [taskId]: nextList }));
  }, []);

  const handleCommentCountChange = useCallback((taskId, count) => {
    if (!taskId) return;
    setCommentCountByTaskId((prev) => ({ ...prev, [taskId]: count }));
  }, []);

  const maybeSpawnNextRecurrence = useCallback(
    (previousTask, savedTask) => {
      if (!userId || !savedTask) return;
      const justCompleted = previousTask.status !== 'done' && savedTask.status === 'done';
      if (!justCompleted || !savedTask.recurrenceRule || savedTask.recurrenceSpawnedAt) return;
      if (savedTask.userId && savedTask.userId !== userId) return;
      if (spawnedRecurrenceIdsRef.current.has(savedTask.id)) return;

      spawnedRecurrenceIdsRef.current.add(savedTask.id);
      spawnRecurringTask(userId, savedTask, tasks)
        .then((nextTask) => {
          if (!nextTask) return;
          setTasks((prev) =>
            prev.some((t) => t.id === nextTask.id) ? prev : [nextTask, ...prev],
          );
          const ruleLabel = RECURRENCE_NOUNS[savedTask.recurrenceRule] || 'recurring';
          const dateLabel = formatShortDate(nextTask.endDate || nextTask.startDate, todayISO);
          const dateSuffix = dateLabel
            ? nextTask.endDate
              ? ` (due ${dateLabel})`
              : ` (starts ${dateLabel})`
            : '';
          showToast({
            variant: 'recurrence',
            durationMs: 7500,
            message: `Completed "${savedTask.title}"`,
            detail: `A new ${ruleLabel} copy was created in To Do${dateSuffix}.`,
          });
        })
        .catch(() => {
          spawnedRecurrenceIdsRef.current.delete(savedTask.id);
        });
    },
    [userId, tasks, todayISO, showToast],
  );

  const triggerCompletionEmailIfNeeded = useCallback(
    (previousTask, savedTask) => {
      const isCollaborator = Boolean(previousTask.userId && previousTask.userId !== userId);
      const justCompleted = previousTask.status !== 'done' && savedTask.status === 'done';
      if (isCollaborator && justCompleted) {
        notifyTaskCompleted(savedTask.id).catch(() => {
          // Non-blocking: task status is already saved.
        });
      }
      maybeSpawnNextRecurrence(previousTask, savedTask);
    },
    [userId, maybeSpawnNextRecurrence],
  );

  const handleSaveTask = useCallback(
    (payload) => {
      if (!userId) return;
      const now = new Date().toISOString();

      if (payload.id) {
        const previousTask = tasks.find((task) => task.id === payload.id);
        if (!previousTask) {
          handleCloseModal();
          showToast({
            message: 'This task is no longer available (it may have been deleted or unassigned).',
            variant: 'error',
          });
          return;
        }

        // Option B: Collaborator updates status, collaboratorNote, isBlocked, blockedReason
        if (payload.isCollaboratorUpdate) {
          const collabPatch = {
            status: payload.status,
            collaboratorNote: payload.collaboratorNote ?? '',
            isBlocked: Boolean(payload.isBlocked),
            blockedReason: payload.isBlocked ? payload.blockedReason ?? '' : '',
            updatedAt: now,
          };
          if (previousTask.status !== 'done' && payload.status === 'done') {
            collabPatch.previousStatus = previousTask.status;
            collabPatch.previousPosition = computeCapturedPosition(
              previousTask,
              tasks,
              defaultOwnedProjectId,
              sortBy,
              todayISO,
            );
          } else if (previousTask.status === 'done' && payload.status !== 'done') {
            collabPatch.previousStatus = null;
            collabPatch.previousPosition = null;
          }

          markLocalMutation([payload.id]);
          setTasks((prev) =>
            prev.map((task) => (task.id === payload.id ? { ...task, ...collabPatch } : task)),
          );
          handleCloseModal();
          showToast({ message: `Updated progress on "${previousTask.title}"` });

          runSync(() => updateTask(payload.id, collabPatch))
            .then((saved) => {
              setTasks((prev) => prev.map((task) => (task.id === saved.id ? saved : task)));
              triggerCompletionEmailIfNeeded(previousTask, saved);
            })
            .catch((err) => {
              setTasks((prev) =>
                prev.map((task) => (task.id === previousTask.id ? previousTask : task)),
              );
              showToast({
                message: err?.message || `Failed to update "${previousTask.title}".`,
                variant: 'error',
              });
            });
          return;
        }

        const patch = {
          title: payload.title,
          notes: payload.notes,
          startDate: payload.startDate,
          endDate: payload.endDate,
          priority: payload.priority,
          status: payload.status,
          projectId: payload.projectId || previousTask.projectId || defaultOwnedProjectId,
          assigneeName: payload.assigneeName || '',
          assigneeEmail: payload.assigneeEmail || '',
          tags: Array.isArray(payload.tags) ? payload.tags : previousTask.tags || [],
          isBlocked: Boolean(payload.isBlocked),
          blockedReason: payload.isBlocked ? payload.blockedReason || '' : '',
          recurrenceRule: payload.recurrenceRule || '',
          links: Array.isArray(payload.links) ? payload.links : previousTask.links || [],
          images: Array.isArray(payload.images) ? payload.images : previousTask.images || [],
          bulletPoints: Array.isArray(payload.bulletPoints)
            ? payload.bulletPoints
            : previousTask.bulletPoints || [],
          updatedAt: now,
        };
        if (previousTask.status !== 'done' && payload.status === 'done') {
          patch.previousStatus = previousTask.status;
          patch.previousPosition = computeCapturedPosition(
            previousTask,
            tasks,
            defaultOwnedProjectId,
            sortBy,
            todayISO,
          );
        } else if (previousTask.status === 'done' && payload.status !== 'done') {
          patch.previousStatus = null;
          patch.previousPosition = null;
        }

        const prevAssignee = (previousTask.assigneeEmail || '').trim().toLowerCase();
        const nextAssignee = (payload.assigneeEmail || '').trim().toLowerCase();
        const isOwner = !previousTask.userId || previousTask.userId === userId;
        const assignmentChanged = isOwner && Boolean(nextAssignee) && nextAssignee !== prevAssignee;
        const shouldSendEmail = assignmentChanged && payload.sendEmail !== false;

        markLocalMutation([payload.id]);
        setTasks((prev) =>
          prev.map((task) => (task.id === payload.id ? { ...task, ...patch } : task)),
        );
        handleCloseModal();
        showToast({ message: `Updated "${payload.title}"` });

        runSync(() => updateTask(payload.id, patch))
          .then((saved) => {
            setTasks((prev) => prev.map((task) => (task.id === saved.id ? saved : task)));
            triggerCompletionEmailIfNeeded(previousTask, saved);
            if (shouldSendEmail) {
              notifyTaskAssigned(saved.id)
                .then((res) => {
                  if (res?.skipped) return;
                  showToast({
                    message: `Assigned "${saved.title}" to ${saved.assigneeName || saved.assigneeEmail} (email sent)`,
                  });
                })
                .catch((err) => {
                  showToast({
                    message: `Saved "${saved.title}", but assignment email failed: ${err?.message || 'provider error'}`,
                    variant: 'error',
                  });
                });
            }
          })
          .catch((err) => {
            setTasks((prev) =>
              prev.map((task) => (task.id === previousTask.id ? previousTask : task)),
            );
            showToast({
              message: err?.message || `Failed to update "${payload.title}".`,
              variant: 'error',
            });
          });
      } else {
        const targetProjectId =
          payload.projectId ||
          (!isViewingCollabProject ? effectiveProjectId : defaultOwnedProjectId);
        const targetStatus = payload.status || 'todo';
        const sameColumnTasks = tasks.filter(
          (t) =>
            (t.projectId || defaultOwnedProjectId) === targetProjectId &&
            t.status === targetStatus,
        );
        const minPos = sameColumnTasks.reduce(
          (min, t) => (typeof t.position === 'number' && t.position < min ? t.position : min),
          1000,
        );
        const newTask = {
          id: createTaskId(),
          userId,
          projectId: targetProjectId,
          title: payload.title,
          notes: payload.notes,
          collaboratorNote: '',
          startDate: payload.startDate,
          endDate: payload.endDate,
          priority: payload.priority,
          status: targetStatus,
          position: sameColumnTasks.length > 0 ? minPos - 1000 : 1000,
          assigneeName: payload.assigneeName || '',
          assigneeEmail: payload.assigneeEmail || '',
          tags: Array.isArray(payload.tags) ? payload.tags : [],
          isBlocked: Boolean(payload.isBlocked),
          blockedReason: payload.isBlocked ? payload.blockedReason || '' : '',
          recurrenceRule: payload.recurrenceRule || '',
          links: Array.isArray(payload.links) ? payload.links : [],
          images: Array.isArray(payload.images) ? payload.images : [],
          bulletPoints: Array.isArray(payload.bulletPoints) ? payload.bulletPoints : [],
          createdAt: now,
          updatedAt: now,
        };

        const initialSubtasks = Array.isArray(payload.initialSubtasks)
          ? payload.initialSubtasks
          : [];
        const pendingImageFiles = Array.isArray(payload.pendingImageFiles)
          ? payload.pendingImageFiles
          : [];
        const shouldSendEmail = Boolean(newTask.assigneeEmail) && payload.sendEmail !== false;

        markLocalMutation([newTask.id]);
        setTasks((prev) => [newTask, ...prev]);
        handleCloseModal();
        showToast({ message: `Created "${newTask.title}"` });

        runSync(() => createTask(userId, newTask))
          .then(async (saved) => {
            setTasks((prev) => prev.map((task) => (task.id === newTask.id ? saved : task)));

            if (initialSubtasks.length > 0) {
              try {
                const createdSubs = [];
                for (let i = 0; i < initialSubtasks.length; i += 1) {
                  const sub = await createSubtask(saved.id, initialSubtasks[i], (i + 1) * 1000);
                  createdSubs.push(sub);
                }
                setSubtasksByTaskId((prev) => ({ ...prev, [saved.id]: createdSubs }));
              } catch {
                // Non-blocking if subtasks fail.
              }
            }

            if (pendingImageFiles.length > 0) {
              try {
                const uploaded = [];
                for (const file of pendingImageFiles.slice(0, 3)) {
                  const meta = await uploadTaskImage(saved.id, file);
                  uploaded.push(meta);
                }
                if (uploaded.length > 0) {
                  const withImages = await updateTask(saved.id, { images: uploaded });
                  setTasks((prev) =>
                    prev.map((task) => (task.id === withImages.id ? withImages : task)),
                  );
                }
              } catch (imgErr) {
                showToast({
                  message: `Created "${saved.title}", but image upload failed: ${imgErr?.message || 'upload error'}`,
                  variant: 'error',
                });
              }
            }

            if (shouldSendEmail) {
              notifyTaskAssigned(saved.id)
                .then((res) => {
                  if (res?.skipped) return;
                  showToast({
                    message: `Assigned "${saved.title}" to ${saved.assigneeName || saved.assigneeEmail} (email sent)`,
                  });
                })
                .catch((err) => {
                  showToast({
                    message: `Created "${saved.title}", but assignment email failed: ${err?.message || 'provider error'}`,
                    variant: 'error',
                  });
                });
            }
          })
          .catch((err) => {
            setTasks((prev) => prev.filter((task) => task.id !== newTask.id));
            showToast({
              message: err?.message || `Failed to create "${newTask.title}".`,
              variant: 'error',
            });
          });
      }
    },
    [
      userId,
      tasks,
      defaultOwnedProjectId,
      effectiveProjectId,
      isViewingCollabProject,
      sortBy,
      todayISO,
      markLocalMutation,
      handleCloseModal,
      showToast,
      runSync,
      triggerCompletionEmailIfNeeded,
    ],
  );

  const handleQuickAddTask = useCallback(
    (title) => {
      if (!userId || !title.trim() || isViewingCollabProject) return;
      handleSaveTask({
        title: title.trim(),
        notes: '',
        startDate: getTodayISO(),
        endDate: '',
        priority: 'medium',
        status: 'todo',
        projectId: effectiveProjectId || defaultOwnedProjectId,
        assigneeName: '',
        assigneeEmail: '',
        sendEmail: false,
      });
    },
    [userId, isViewingCollabProject, effectiveProjectId, defaultOwnedProjectId, handleSaveTask],
  );

  const handleMoveTask = useCallback(
    (taskId, nextStatus, options = {}) => {
      if (!userId) return;
      const previousTask = tasks.find((task) => task.id === taskId);
      if (!previousTask || previousTask.status === nextStatus) return;

      const now = new Date().toISOString();
      const targetColumnTasks = tasks.filter(
        (t) =>
          t.id !== taskId &&
          t.projectId === previousTask.projectId &&
          t.status === nextStatus,
      );
      const minPos = targetColumnTasks.reduce(
        (min, t) => (typeof t.position === 'number' && t.position < min ? t.position : min),
        1000,
      );
      let nextPosition = targetColumnTasks.length > 0 ? minPos - 1000 : 1000;
      const patch = {
        status: nextStatus,
        position: nextPosition,
        updatedAt: now,
      };

      if (previousTask.status !== 'done' && nextStatus === 'done') {
        patch.previousStatus = previousTask.status;
        patch.previousPosition = computeCapturedPosition(
          previousTask,
          tasks,
          defaultOwnedProjectId,
          sortBy,
          todayISO,
        );
      } else if (previousTask.status === 'done' && nextStatus !== 'done') {
        if (
          options.restorePosition &&
          nextStatus === previousTask.previousStatus &&
          isFinitePos(previousTask.previousPosition)
        ) {
          nextPosition = previousTask.previousPosition;
          patch.position = nextPosition;
        }
        patch.previousStatus = null;
        patch.previousPosition = null;
      }

      const moveSeq = (taskMutationSeqRef.current.get(taskId) || 0) + 1;
      taskMutationSeqRef.current.set(taskId, moveSeq);
      beginLocalMutation([taskId]);
      flushSync(() => {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, ...patch } : task,
          ),
        );
      });

      runSync(() => updateTask(taskId, patch))
        .then((saved) => {
          triggerCompletionEmailIfNeeded(previousTask, saved);
        })
        .catch((err) => {
          if (taskMutationSeqRef.current.get(taskId) === moveSeq) {
            setTasks((prev) =>
              prev.map((task) => (task.id === previousTask.id ? previousTask : task)),
            );
          }
          showToast({
            message: err?.message || 'Failed to move task.',
            variant: 'error',
          });
        })
        .finally(() => {
          endLocalMutation([taskId], 4000);
        });
    },
    [
      userId,
      tasks,
      defaultOwnedProjectId,
      sortBy,
      todayISO,
      beginLocalMutation,
      endLocalMutation,
      runSync,
      showToast,
      triggerCompletionEmailIfNeeded,
    ],
  );

  const handleToggleDone = useCallback(
    (task) => {
      if (!task) return;
      if (task.status === 'done') {
        const targetStatus =
          task.previousStatus === 'in_progress' || task.previousStatus === 'todo'
            ? task.previousStatus
            : 'todo';
        handleMoveTask(task.id, targetStatus, { restorePosition: true });
        showToast({
          message: `Reopened "${task.title}" back to ${
            targetStatus === 'in_progress' ? 'In Progress' : 'To Do'
          }`,
        });
        return;
      }
      handleMoveTask(task.id, 'done');
    },
    [handleMoveTask, showToast],
  );

  const handleReorderTask = useCallback(
    (taskId, targetColumnId, insertIndex, visibleColumnTasks = []) => {
      if (!userId) return;
      const previousTask = tasks.find((task) => task.id === taskId);
      if (!previousTask) return;

      // Compute reorder/reindex against the FULL unfiltered column so hidden tasks are never clobbered
      const fullColumnSorted = sortColumnTasks(
        projectTasks.filter((t) => t.status === targetColumnId),
        targetColumnId,
        todayISO,
        sortBy,
      );
      const fullWithoutDragged = fullColumnSorted.filter((t) => t.id !== taskId);

      const visibleWithoutDragged = visibleColumnTasks.filter((t) => t.id !== taskId);
      const clampedVisibleIndex = Math.min(Math.max(insertIndex, 0), visibleWithoutDragged.length);
      const sameColumn = previousTask.status === targetColumnId;

      if (sameColumn) {
        const currentVisibleIndex = visibleColumnTasks.findIndex((t) => t.id === taskId);
        if (currentVisibleIndex === clampedVisibleIndex) return;
      }

      // Map visible neighbor IDs into the full unfiltered column
      let fullInsertIndex = fullWithoutDragged.length;
      if (visibleWithoutDragged.length === 0) {
        fullInsertIndex = 0;
      } else if (clampedVisibleIndex < visibleWithoutDragged.length) {
        const nextVisibleId = visibleWithoutDragged[clampedVisibleIndex].id;
        const foundIdx = fullWithoutDragged.findIndex((t) => t.id === nextVisibleId);
        fullInsertIndex = foundIdx === -1 ? fullWithoutDragged.length : foundIdx;
      } else {
        const prevVisibleId = visibleWithoutDragged[visibleWithoutDragged.length - 1].id;
        const foundIdx = fullWithoutDragged.findIndex((t) => t.id === prevVisibleId);
        fullInsertIndex = foundIdx === -1 ? fullWithoutDragged.length : foundIdx + 1;
      }

      const now = new Date().toISOString();
      const switchedToManual = sortBy !== 'manual';

      const reorderedColumn = [...fullWithoutDragged];
      reorderedColumn.splice(fullInsertIndex, 0, previousTask);

      const positionUpdates = new Map();
      let needBulkReindex = switchedToManual;

      const canEditTask = (item) =>
        item.id === taskId ||
        !item.userId ||
        item.userId === userId ||
        Boolean(userEmail && item.assigneeEmail && item.assigneeEmail.trim().toLowerCase() === userEmail);

      if (!needBulkReindex) {
        const prevNeighbor = fullInsertIndex > 0 ? fullWithoutDragged[fullInsertIndex - 1] : null;
        const nextNeighbor =
          fullInsertIndex < fullWithoutDragged.length
            ? fullWithoutDragged[fullInsertIndex]
            : null;
        const prevPos = prevNeighbor ? prevNeighbor.position ?? 0 : null;
        const nextPos = nextNeighbor ? nextNeighbor.position ?? 0 : null;

        let computedPos;
        if (prevPos === null && nextPos === null) {
          computedPos = 1000;
        } else if (prevPos === null) {
          computedPos = nextPos - 1000;
        } else if (nextPos === null) {
          computedPos = prevPos + 1000;
        } else if (nextPos - prevPos > 0.001) {
          computedPos = (prevPos + nextPos) / 2;
        } else {
          needBulkReindex = true;
        }

        if (!needBulkReindex) {
          positionUpdates.set(taskId, computedPos);
        }
      }

      if (needBulkReindex) {
        // When switching into Manual mode, freeze the exact visual order across ALL 3 columns
        const columnsToReindex = switchedToManual ? BOARD_COLUMN_IDS : [targetColumnId];
        for (const colId of columnsToReindex) {
          const orderedList =
            colId === targetColumnId
              ? reorderedColumn
              : sortColumnTasks(
                  projectTasks.filter((t) => t.status === colId && t.id !== taskId),
                  colId,
                  todayISO,
                  sortBy,
                );
          orderedList.forEach((item, idx) => {
            const nextPos = (idx + 1) * 1000;
            if (canEditTask(item) && (item.id === taskId || item.position !== nextPos)) {
              positionUpdates.set(item.id, nextPos);
            }
          });
        }
      }

      const draggedPos = positionUpdates.get(taskId);
      const draggedExtraPatch = {};
      if (previousTask.status !== 'done' && targetColumnId === 'done') {
        draggedExtraPatch.previousStatus = previousTask.status;
        if (switchedToManual) {
          const preDragSorted = sortColumnTasks(
            projectTasks.filter((t) => t.status === previousTask.status),
            previousTask.status,
            todayISO,
            sortBy,
          );
          const origIdx = preDragSorted.findIndex((t) => t.id === taskId);
          draggedExtraPatch.previousPosition = origIdx <= 0 ? 500 : origIdx * 1000 + 500;
        } else {
          draggedExtraPatch.previousPosition = isFinitePos(previousTask.position)
            ? previousTask.position
            : 1000;
        }
      } else if (previousTask.status === 'done' && targetColumnId !== 'done') {
        draggedExtraPatch.previousStatus = null;
        draggedExtraPatch.previousPosition = null;
      }

      const mutatedIds = Array.from(positionUpdates.keys());
      const neighborEntries = Array.from(positionUpdates.entries()).filter(([id]) => id !== taskId);

      // Track per-task sequence so stale failures never roll back a newer drag
      const seqById = new Map();
      for (const id of mutatedIds) {
        const nextSeq = (taskMutationSeqRef.current.get(id) || 0) + 1;
        taskMutationSeqRef.current.set(id, nextSeq);
        seqById.set(id, nextSeq);
      }
      const dragSeq = seqById.get(taskId);

      beginLocalMutation(mutatedIds);

      // Synchronous optimistic paint inside the drop tick — zero frame flicker or jump-back
      flushSync(() => {
        if (switchedToManual) {
          setSortBy('manual');
        }
        setTasks((prev) =>
          prev.map((task) => {
            if (task.id === taskId) {
              return {
                ...task,
                status: targetColumnId,
                position: draggedPos,
                ...draggedExtraPatch,
                updatedAt: now,
              };
            }
            if (positionUpdates.has(task.id)) {
              return {
                ...task,
                position: positionUpdates.get(task.id),
                updatedAt: now,
              };
            }
            return task;
          }),
        );
      });

      if (switchedToManual) {
        showToast({ message: 'Switched sort to Manual (Custom Order)' });
      }

      // Persist the dragged task FIRST, then neighbor position updates in small chunks of 4
      runSync(async () => {
        const savedDragged = await updateTask(taskId, {
          status: targetColumnId,
          position: draggedPos,
          ...draggedExtraPatch,
          updatedAt: now,
        });

        const CHUNK_SIZE = 4;
        for (let i = 0; i < neighborEntries.length; i += CHUNK_SIZE) {
          const chunk = neighborEntries.slice(i, i + CHUNK_SIZE);
          await Promise.allSettled(
            chunk.map(([id, pos]) => updateTask(id, { position: pos, updatedAt: now })),
          );
        }

        return savedDragged;
      })
        .then((savedDragged) => {
          if (savedDragged) {
            triggerCompletionEmailIfNeeded(previousTask, savedDragged);
          }
        })
        .catch((err) => {
          // Only roll back the dragged task if its own update failed and wasn't superseded
          if (taskMutationSeqRef.current.get(taskId) === dragSeq) {
            setTasks((prev) =>
              prev.map((task) => (task.id === previousTask.id ? previousTask : task)),
            );
            showToast({
              message: err?.message || 'Failed to save new task order.',
              variant: 'error',
            });
          }
        })
        .finally(() => {
          endLocalMutation(mutatedIds, 4000);
        });
    },
    [
      userId,
      userEmail,
      tasks,
      projectTasks,
      todayISO,
      sortBy,
      beginLocalMutation,
      endLocalMutation,
      runSync,
      showToast,
      triggerCompletionEmailIfNeeded,
    ],
  );

  const handleDeleteTask = useCallback(
    (taskId) => {
      if (!userId) return;
      const index = tasks.findIndex((task) => task.id === taskId);
      if (index === -1) return;
      const removed = tasks[index];

      setTasks((prev) => prev.filter((task) => task.id !== taskId));

      const deletePromise = runSync(() => deleteTask(taskId));
      pendingDeletesRef.current.set(taskId, deletePromise);

      const imagePaths = Array.isArray(removed.images)
        ? removed.images.map((img) => (typeof img === 'string' ? img : img?.path)).filter(Boolean)
        : [];

      deletePromise
        .catch((err) => {
          setTasks((prev) => {
            if (prev.some((task) => task.id === removed.id)) return prev;
            const next = [...prev];
            const insertAt = Math.min(Math.max(index, 0), next.length);
            next.splice(insertAt, 0, removed);
            return next;
          });
          showToast({
            message: err?.message || `Failed to delete "${removed.title}".`,
            variant: 'error',
          });
        })
        .finally(() => {
          if (pendingDeletesRef.current.get(taskId) === deletePromise) {
            pendingDeletesRef.current.delete(taskId);
          }
        });

      showToast({
        message: `Deleted "${removed.title}"`,
        undoLabel: 'Undo',
        onExpire: () => {
          if (imagePaths.length === 0) return;
          deletePromise
            .then(() => deleteTaskImages(imagePaths))
            .catch(() => {
              // Non-blocking storage cleanup.
            });
        },
        onUndo: () => {
          setTasks((prev) => {
            if (prev.some((task) => task.id === removed.id)) return prev;
            const next = [...prev];
            const insertAt = Math.min(Math.max(index, 0), next.length);
            next.splice(insertAt, 0, removed);
            return next;
          });

          const inFlightDelete = pendingDeletesRef.current.get(taskId);
          Promise.resolve(inFlightDelete)
            .catch(() => {
              // Ignore failed delete before restoring.
            })
            .then(() => runSync(() => restoreTasks(userId, [removed])))
            .catch((err) => {
              setTasks((prev) => prev.filter((task) => task.id !== removed.id));
              showToast({
                message: err?.message || `Failed to restore "${removed.title}".`,
                variant: 'error',
              });
            });
        },
      });
    },
    [userId, tasks, showToast, runSync],
  );

  const handleClearDone = useCallback(() => {
    if (!userId || isViewingCollabProject || !effectiveProjectId) return;
    const clearedTasks = projectTasks.filter(
      (task) => task.status === 'done' && (!task.userId || task.userId === userId),
    );
    if (clearedTasks.length === 0) return;

    const clearedIds = new Set(clearedTasks.map((task) => task.id));
    setTasks((prev) => prev.filter((task) => !clearedIds.has(task.id)));

    const clearPromise = runSync(() => clearDoneTasks(Array.from(clearedIds)));

    const clearedImagePaths = clearedTasks.flatMap((t) =>
      Array.isArray(t.images)
        ? t.images.map((img) => (typeof img === 'string' ? img : img?.path)).filter(Boolean)
        : [],
    );

    clearPromise.catch((err) => {
      setTasks((prev) => {
        const existingIds = new Set(prev.map((task) => task.id));
        const toRestore = clearedTasks.filter((task) => !existingIds.has(task.id));
        return toRestore.length > 0 ? [...prev, ...toRestore] : prev;
      });
      showToast({
        message: err?.message || 'Failed to clear completed tasks.',
        variant: 'error',
      });
    });

    showToast({
      message: `Cleared ${clearedTasks.length} completed ${
        clearedTasks.length === 1 ? 'task' : 'tasks'
      }`,
      undoLabel: 'Undo',
      onExpire: () => {
        if (clearedImagePaths.length === 0) return;
        clearPromise
          .then(() => deleteTaskImages(clearedImagePaths))
          .catch(() => {
            // Non-blocking storage cleanup.
          });
      },
      onUndo: () => {
        setTasks((prev) => {
          const existingIds = new Set(prev.map((task) => task.id));
          const toRestore = clearedTasks.filter((task) => !existingIds.has(task.id));
          return toRestore.length > 0 ? [...prev, ...toRestore] : prev;
        });

        clearPromise
          .catch(() => {})
          .then(() => runSync(() => restoreTasks(userId, clearedTasks)))
          .catch((err) => {
            setTasks((prev) => prev.filter((task) => !clearedIds.has(task.id)));
            showToast({
              message: err?.message || 'Failed to restore cleared tasks.',
              variant: 'error',
            });
          });
      },
    });
  }, [userId, isViewingCollabProject, effectiveProjectId, projectTasks, showToast, runSync]);

  const handleResetFilters = useCallback(() => {
    setViewFilter('all');
    setPriorityFilter('all');
    setAssigneeFilter('all');
    setListStatusFilter('all');
    setCalendarStatusFilter('all');
    setCalendarShowUnscheduled(true);
    setSearchQuery('');
  }, []);

  const handleShortcutNewTask = useCallback(() => {
    if (activeMode === 'religious' || isViewingCollabProject) return;
    handleOpenNewTask('todo');
  }, [activeMode, isViewingCollabProject, handleOpenNewTask]);

  const handleFocusSearch = useCallback(() => {
    if (activeMode === 'religious') {
      const vaultSearch = document.getElementById('vault-search-input');
      if (vaultSearch) {
        vaultSearch.focus();
      } else {
        setIsCommandPaletteOpen(true);
      }
      return;
    }
    document.getElementById('slate-search-input')?.focus();
  }, [activeMode]);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  const handleRequestDeleteTask = useCallback(
    (task) => {
      if (!task) return;
      setConfirmDialog({
        title: 'Delete Task',
        message: `Are you sure you want to delete "${task.title}"? You can still undo immediately afterward.`,
        confirmLabel: 'Delete Task',
        variant: 'danger',
        onConfirm: () => handleDeleteTask(task.id),
      });
    },
    [handleDeleteTask],
  );

  const handleRequestClearDone = useCallback(() => {
    const ownedDone = projectTasks.filter(
      (task) => task.status === 'done' && (!task.userId || task.userId === userId),
    );
    if (ownedDone.length === 0) return;
    setConfirmDialog({
      title: 'Clear Completed Tasks',
      message: `Clear ${ownedDone.length} completed ${
        ownedDone.length === 1 ? 'task' : 'tasks'
      } from "${activeProject?.name || 'this project'}"? You can still undo immediately afterward.`,
      confirmLabel: 'Clear All',
      variant: 'danger',
      onConfirm: () => handleClearDone(),
    });
  }, [projectTasks, userId, activeProject, handleClearDone]);

  const handleConfirmDialogAction = useCallback(async () => {
    if (!confirmDialog?.onConfirm || confirmBusy) return;
    setConfirmBusy(true);
    try {
      await confirmDialog.onConfirm();
    } finally {
      setConfirmBusy(false);
      setConfirmDialog(null);
    }
  }, [confirmDialog, confirmBusy]);

  const handleMarkNotificationRead = useCallback(async (id) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, read_at: n.read_at || new Date().toISOString() } : n,
      ),
    );
    try {
      await markNotificationRead(id);
    } catch {
      // Non-blocking.
    }
  }, []);

  const handleMarkAllNotificationsRead = useCallback(async () => {
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || now })));
    try {
      await markAllNotificationsRead();
    } catch {
      // Non-blocking.
    }
  }, []);

  const handleOpenNotificationGuidance = useCallback(
    (notification) => {
      if (!enabledModes.includes('religious')) return;
      runWithSettingsGuard(() => {
        if (activeMode !== 'religious') {
          executeModeSwitch('religious');
        }
        if (
          notification?.type === 'waqt_started' ||
          notification?.type === 'masjid_reminder'
        ) {
          setReligiousSubView('today');
          return;
        }
        if (notification?.isToday || notification?.log_date === todayISO) {
          setReligiousSubView('guidance');
          return;
        }
        setReligiousSubView('vault');
        if (notification?.log_date) {
          setHighlightedGuidanceDate(notification.log_date);
        }
      });
    },
    [enabledModes, activeMode, todayISO, runWithSettingsGuard, executeModeSwitch],
  );

  const handleOpenNotificationTask = useCallback(
    (notificationOrTaskId) => {
      const isObj =
        Boolean(notificationOrTaskId) && typeof notificationOrTaskId === 'object';
      const taskId = isObj ? notificationOrTaskId.task_id : notificationOrTaskId;
      const match = tasks.find((t) => t.id === taskId);
      if (!match) {
        showToast({ message: 'That task is no longer available.', variant: 'error' });
        return;
      }

      runWithSettingsGuard(() => {
        if (match.projectId) {
          setActiveMode('core');
          setWorkspaceMode('project');
          setActiveProjectId(match.projectId);
        }

        const type = isObj ? notificationOrTaskId.type : '';
        const targetTab = isObj ? notificationOrTaskId.target_tab : '';
        const targetSection = isObj ? notificationOrTaskId.target_section : '';
        const validTabs = new Set(['overview', 'plan', 'bullets', 'checklist', 'media']);

        let options;
        if (type === 'comment_added' || targetTab === 'comments') {
          options = { tab: 'overview', openComments: true, section: null };
        } else if (validTabs.has(targetTab)) {
          options = {
            tab: targetTab,
            section: targetSection || null,
            openComments: false,
          };
        } else if (type === 'task_blocked' || type === 'task_unblocked') {
          options = { tab: 'plan', section: 'blocked', openComments: false };
        } else if (type === 'subtask_updated') {
          options = { tab: 'checklist', section: 'checklist', openComments: false };
        } else if (type === 'task_completed') {
          options = { tab: 'overview', section: 'status', openComments: false };
        } else if (type === 'task_assigned') {
          options = { tab: 'overview', section: 'title', openComments: false };
        } else {
          options = { tab: 'overview', section: null, openComments: false };
        }

        handleOpenEditTask(match, options);
      });
    },
    [tasks, handleOpenEditTask, showToast, runWithSettingsGuard],
  );

  const handleCreateTemplate = useCallback(
    async (payload) => {
      setTemplatesBusy(true);
      try {
        const created = await runSync(() => createTemplate(payload));
        setTemplates((prev) => [created, ...prev]);
        showToast({ message: `Saved template "${created.name}"` });
      } finally {
        setTemplatesBusy(false);
      }
    },
    [runSync, showToast],
  );

  const handleDeleteTemplate = useCallback(
    async (id) => {
      setTemplatesBusy(true);
      try {
        await runSync(() => deleteTemplate(id));
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        showToast({ message: 'Deleted template' });
      } catch (err) {
        showToast({ message: err?.message || 'Failed to delete template.', variant: 'error' });
      } finally {
        setTemplatesBusy(false);
      }
    },
    [runSync, showToast],
  );

  const handleUseTemplate = useCallback(
    (template) => {
      if (!template) return;
      if (isViewingCollabProject && defaultOwnedProjectId) {
        setWorkspaceMode('project');
        setActiveProjectId(defaultOwnedProjectId);
      }
      handleOpenNewTask('todo', template);
    },
    [isViewingCollabProject, defaultOwnedProjectId, handleOpenNewTask],
  );

  const handleCommandSwitchView = useCallback(
    (view) => {
      if (view === 'focus' || view === 'delegated') {
        setWorkspaceMode(view);
      } else {
        setWorkspaceMode('project');
        handleChangeProjectView(view);
      }
    },
    [handleChangeProjectView],
  );

  const handleUploadAvatar = useCallback(
    async (file) => {
      if (!userId || !userEmail || !file || avatarUploading) return;
      setAvatarUploading(true);
      try {
        const url = await uploadUserAvatar(userId, userEmail, file);
        setProfilesByEmail((prev) => ({ ...prev, [userEmail]: url }));
        showToast({ message: 'Profile photo updated' });
      } catch (err) {
        showToast({
          message: err?.message || 'Failed to upload profile photo.',
          variant: 'error',
        });
      } finally {
        setAvatarUploading(false);
      }
    },
    [userId, userEmail, avatarUploading, showToast],
  );

  const handleRemoveAvatar = useCallback(() => {
    if (!userId || !userEmail || avatarUploading) return;
    setConfirmDialog({
      title: 'Remove profile photo?',
      message:
        'Your profile picture will be removed and replaced with your initials across boards and comments.',
      confirmLabel: 'Remove Photo',
      tone: 'danger',
      onConfirm: async () => {
        setAvatarUploading(true);
        try {
          await removeUserAvatar(userId, userEmail);
          setProfilesByEmail((prev) => {
            const next = { ...prev };
            delete next[userEmail];
            return next;
          });
          showToast({ message: 'Profile photo removed' });
        } catch (err) {
          showToast({
            message: err?.message || 'Failed to remove profile photo.',
            variant: 'error',
          });
        } finally {
          setAvatarUploading(false);
        }
      },
    });
  }, [userId, userEmail, avatarUploading, showToast]);

  useEffect(() => {
    const syncDrafts = () => setDraftState(scanSavedDrafts(effectiveProjectId));
    syncDrafts();
    window.addEventListener(DRAFTS_CHANGED_EVENT, syncDrafts);
    window.addEventListener('storage', syncDrafts);
    return () => {
      window.removeEventListener(DRAFTS_CHANGED_EVENT, syncDrafts);
      window.removeEventListener('storage', syncDrafts);
    };
  }, [effectiveProjectId]);

  useKeyboardShortcuts({
    isModalOpen:
      isModalOpen ||
      isCollaboratorsOpen ||
      isCommandPaletteOpen ||
      isTemplatesOpen ||
      isManageModesOpen ||
      Boolean(pendingSettingsNav) ||
      shortcutsOpen ||
      Boolean(confirmDialog) ||
      isAdminRoute ||
      !session ||
      isPasswordRecovery,
    mobileSidebarOpen,
    isCommandPaletteOpen,
    onCloseMobileSidebar: () => setMobileSidebarOpen(false),
    onToggleCommandPalette: () => setIsCommandPaletteOpen((open) => !open),
    onNewTask: handleShortcutNewTask,
    onFocusSearch: handleFocusSearch,
    onClearSearch: handleClearSearch,
  });

  if (!isSupabaseConfigured) {
    return (
      <AuthScreen
        isConfigured={false}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (authLoading) {
    return (
      <main className="auth-loading" role="status" aria-live="polite">
        <div className="auth-loading-inner">
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-mark-bar" />
            <span className="brand-mark-bar" />
            <span className="brand-mark-bar" />
          </span>
          <span className="auth-loading-text">Loading Slate…</span>
        </div>
      </main>
    );
  }

  if (!session || isPasswordRecovery) {
    return (
      <AuthScreen
        isConfigured={true}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onResendConfirmation={handleResendConfirmation}
        onResetPassword={handleResetPassword}
        onUpdatePassword={handleUpdatePassword}
        isPasswordRecovery={isPasswordRecovery}
        onExitRecovery={() => setIsPasswordRecovery(false)}
      />
    );
  }

  if (isAdminRoute) {
    if (roleLoading) {
      return (
        <main className="auth-loading" role="status" aria-live="polite">
          <div className="auth-loading-inner">
            <span className="auth-loading-text">Checking admin access…</span>
          </div>
        </main>
      );
    }

    if (!isAdmin) {
      return (
        <main className="access-denied-page">
          <section className="access-denied-card" aria-labelledby="access-denied-heading">
            <span className="access-denied-icon" aria-hidden="true">
              <Shield size={22} />
            </span>
            <h1 id="access-denied-heading" className="access-denied-title">
              Admin access denied
            </h1>
            <p className="access-denied-desc">
              You don&apos;t have permission to view this area. If you believe this is a mistake,
              please contact your workspace administrator.
            </p>
            <div className="access-denied-actions">
              <button type="button" className="btn btn-primary" onClick={() => navigateTo('/')}>
                Return to Slate
              </button>
            </div>
          </section>
        </main>
      );
    }

    return (
      <>
        <Suspense
          fallback={
            <main className="auth-loading" role="status" aria-live="polite">
              <div className="auth-loading-inner">
                <span className="auth-loading-text">Loading Admin Dashboard…</span>
              </div>
            </main>
          }
        >
          <AdminDashboard
            theme={theme}
            session={session}
            initialRole={userRole}
            onToggleTheme={handleToggleTheme}
            onBackToBoard={() => navigateTo('/')}
            onSignOut={handleSignOut}
            onUpdateOwnPassword={handleUpdatePassword}
            showToast={showToast}
          />
        </Suspense>
        <UndoToast
          toasts={toasts}
          onUndo={(toastItem) => {
            toastItem?.onUndo?.();
            dismissToast(toastItem.id);
          }}
          onDismiss={dismissToast}
        />
      </>
    );
  }

  const activeFilterCount =
    projectView === 'list'
      ? (viewFilter !== 'all' ? 1 : 0) +
        (listStatusFilter !== 'all' ? 1 : 0) +
        (priorityFilter !== 'all' ? 1 : 0) +
        (!isViewingCollabProject && assigneeFilter !== 'all' ? 1 : 0) +
        (searchQuery.trim() ? 1 : 0)
      : projectView === 'calendar'
        ? (viewFilter !== 'all' ? 1 : 0) +
          (calendarStatusFilter !== 'all' ? 1 : 0) +
          (priorityFilter !== 'all' ? 1 : 0) +
          (!calendarShowUnscheduled ? 1 : 0) +
          (searchQuery.trim() ? 1 : 0)
        : (viewFilter !== 'all' ? 1 : 0) +
          (priorityFilter !== 'all' ? 1 : 0) +
          (!isViewingCollabProject && assigneeFilter !== 'all' ? 1 : 0) +
          (searchQuery.trim() ? 1 : 0);

  return (
    <ReligiousProvider userId={userId} isEnabled={religiousEnabled} showToast={showToast}>
    <div className="app-shell">
      <ReligiousHeaderBridge
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNewTask={() => handleOpenNewTask('todo')}
        hasNewTaskDraft={draftState.hasNewTaskDraft}
        userEmail={session.user.email}
        userAvatarUrl={userAvatarUrl}
        avatarUploading={avatarUploading}
        onUploadAvatar={handleUploadAvatar}
        onRemoveAvatar={handleRemoveAvatar}
        syncing={syncing}
        collaboratorCount={collaborators.length}
        onOpenCollaborators={() => setIsCollaboratorsOpen(true)}
        emailRemindersEnabled={emailRemindersEnabled}
        userTimezone={userTimezone}
        onToggleEmailReminders={handleToggleEmailReminders}
        onSignOut={handleSignOut}
        isViewingCollabProject={workspaceMode === 'project' && isViewingCollabProject}
        onToggleMobileSidebar={() => setMobileSidebarOpen((open) => !open)}
        isAdmin={isAdmin}
        onOpenAdmin={() => navigateTo('/admin')}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        onOpenNotificationTask={handleOpenNotificationTask}
        onOpenNotificationGuidance={handleOpenNotificationGuidance}
        activeMode={activeMode}
        religiousSubView={religiousSubView}
        onSelectReligiousSubView={handleSafeSelectReligiousSubView}
      />

      <div
        ref={workspaceRef}
        className="app-workspace"
        style={{ '--sidebar-width': `${sidebarWidth}px` }}
      >
        <ReligiousSidebarBridge
          onStartResize={handleStartSidebarResize}
          onResetSidebarWidth={handleResetSidebarWidth}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          workspaceMode={workspaceMode}
          onSelectWorkspaceMode={setWorkspaceMode}
          focusCount={focusCount}
          delegatedCount={delegatedCount}
          templateCount={templates.length}
          onOpenTemplates={() => setIsTemplatesOpen(true)}
          ownedProjects={ownedProjects}
          collabProjects={collabProjects}
          profilesByEmail={profilesByEmail}
          projectLimit={projectLimit}
          activeProjectId={effectiveProjectId}
          isViewingCollabProject={isViewingCollabProject}
          projectOpenCounts={projectOpenCounts}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onRenameProject={handleRenameProject}
          onReorderProjects={handleReorderProjects}
          onRequestDeleteProject={handleRequestDeleteProject}
          stats={stats}
          viewFilter={viewFilter}
          onChangeViewFilter={setViewFilter}
          activeMode={activeMode}
          enabledModes={enabledModes}
          onSelectMode={handleSelectMode}
          onOpenManageModes={() => setIsManageModesOpen(true)}
          religiousSubView={religiousSubView}
          onSelectReligiousSubView={handleSafeSelectReligiousSubView}
        />

        {activeMode === 'religious' ? (
          <main className="board-container" aria-label="Religious Mode">
            <Suspense
              fallback={
                <section className="religious-shell">
                  <div className="religious-panel religious-loading-card">
                    <p className="religious-empty-copy">Loading Religious Mode…</p>
                  </div>
                </section>
              }
            >
              <ReligiousModeViewBridge
                userId={userId}
                userEmail={userEmail}
                subView={religiousSubView}
                onChangeSubView={handleSafeSelectReligiousSubView}
                highlightedGuidanceDate={highlightedGuidanceDate}
                onClearHighlightedDate={() => setHighlightedGuidanceDate(null)}
                onSettingsGuardRef={settingsGuardRef}
                showToast={showToast}
              />
            </Suspense>
          </main>
        ) : workspaceMode === 'focus' ? (
          <main className="board-container" aria-label="My Focus">
            <MyFocusView
              allTasks={tasks}
              ownedProjects={ownedProjects}
              collabProjects={collabProjects}
              defaultOwnedProjectId={defaultOwnedProjectId}
              projectsById={projectsById}
              subtasksByTaskId={subtasksByTaskId}
              profilesByEmail={profilesByEmail}
              currentUserId={userId}
              currentUserEmail={userEmail}
              todayISO={todayISO}
              onEditTask={handleOpenEditTask}
              onToggleDone={handleToggleDone}
              prayerStrip={
                religiousEnabled ? (
                  <Suspense fallback={null}>
                    <ReligiousFocusStripBridge
                      onOpenReligiousMode={(sub = 'today') => {
                        handleSelectMode('religious');
                        setReligiousSubView(sub);
                      }}
                      showToast={showToast}
                    />
                  </Suspense>
                ) : null
              }
            />
          </main>
        ) : workspaceMode === 'delegated' ? (
          <main className="board-container" aria-label="Delegated tasks">
            <DelegatedView
              allTasks={tasks}
              projectsById={projectsById}
              profilesByEmail={profilesByEmail}
              currentUserId={userId}
              todayISO={todayISO}
              onEditTask={handleOpenEditTask}
              onSelectProject={handleSelectProject}
            />
          </main>
        ) : (
          <KanbanBoard
            activeProject={activeProject}
            isViewingCollabProject={isViewingCollabProject}
            projectInfoCount={projectInfoItems.length}
            onOpenProjectInfo={() => setIsProjectInfoOpen(true)}
            projectView={projectView}
            onChangeProjectView={handleChangeProjectView}
            tasks={filteredTasks}
            subtasksByTaskId={subtasksByTaskId}
            commentCountByTaskId={commentCountByTaskId}
            profilesByEmail={profilesByEmail}
            draftTaskIds={draftState.editTaskIds}
            currentUserId={userId}
            todayISO={todayISO}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            priorityFilter={priorityFilter}
            onPriorityChange={setPriorityFilter}
            assigneeFilter={assigneeFilter}
            onAssigneeChange={setAssigneeFilter}
            listStatusFilter={listStatusFilter}
            onListStatusChange={setListStatusFilter}
            listSortBy={listSortBy}
            onListSortChange={setListSortBy}
            calendarStatusFilter={calendarStatusFilter}
            onCalendarStatusChange={setCalendarStatusFilter}
            calendarShowUnscheduled={calendarShowUnscheduled}
            onToggleCalendarShowUnscheduled={setCalendarShowUnscheduled}
            collaborators={collaborators}
            activeFilterCount={activeFilterCount}
            onResetFilters={handleResetFilters}
            autoResetFilters={autoResetFilters}
            onToggleAutoResetFilters={handleToggleAutoResetFilters}
            sortBy={sortBy}
            onSortChange={setSortBy}
            totalVisible={filteredTasks.length}
            totalTasks={projectTasks.length}
            ownedDoneCount={stats.ownedDone}
            onClearDone={handleRequestClearDone}
            onMoveTask={handleMoveTask}
            onToggleDone={handleToggleDone}
            onReorderTask={handleReorderTask}
            onEditTask={handleOpenEditTask}
            onDeleteTask={handleRequestDeleteTask}
            onAddTaskInColumn={handleOpenNewTask}
            onQuickAddTask={handleQuickAddTask}
          />
        )}
      </div>

      <TaskModal
        isOpen={isModalOpen}
        editingTask={editingTask}
        templateDraft={templateDraft}
        initialTab={modalInitialTab}
        initialOpenComments={modalInitialOpenComments}
        initialSection={modalInitialSection}
        openNonce={modalOpenNonce}
        defaultStatus={defaultStatus}
        defaultProjectId={!isViewingCollabProject ? effectiveProjectId : defaultOwnedProjectId}
        ownedProjects={ownedProjects}
        collaborators={collaborators}
        profilesByEmail={profilesByEmail}
        isOwner={!editingTask || !editingTask.userId || editingTask.userId === userId}
        currentUserId={userId}
        subtasks={editingTask ? subtasksByTaskId[editingTask.id] || [] : []}
        onSubtasksChanged={handleSubtasksChanged}
        onCommentCountChange={handleCommentCountChange}
        onClose={handleCloseModal}
        onSave={handleSaveTask}
      />

      <CollaboratorsModal
        isOpen={isCollaboratorsOpen}
        collaborators={collaborators}
        profilesByEmail={profilesByEmail}
        currentUserEmail={session.user.email}
        onClose={() => setIsCollaboratorsOpen(false)}
        onAdd={handleAddCollaborator}
        onRemove={handleRemoveCollaborator}
      />

      <ProjectInfoDrawer
        isOpen={isProjectInfoOpen}
        project={activeProject}
        isOwner={!isViewingCollabProject}
        items={projectInfoItems}
        loading={projectInfoLoading}
        onClose={() => setIsProjectInfoOpen(false)}
        onUpdateSummary={handleUpdateProjectSummary}
        onCreateItem={handleCreateProjectInfoItem}
        onUpdateItem={handleUpdateProjectInfoItem}
        onDeleteItem={handleDeleteProjectInfoItem}
        onReorderItems={handleReorderProjectInfoItems}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        projects={ownedProjects}
        collabProjects={collabProjects}
        tasks={tasks}
        templates={templates}
        onSelectProject={handleSelectProject}
        onSwitchView={handleCommandSwitchView}
        onOpenNewTask={() => handleOpenNewTask('todo')}
        onSelectTask={handleOpenEditTask}
        onApplyTemplate={handleUseTemplate}
        enabledModes={enabledModes}
        activeMode={activeMode}
        onSelectMode={handleSelectMode}
        onOpenManageModes={() => setIsManageModesOpen(true)}
        onSelectReligiousSubView={handleSafeSelectReligiousSubView}
      />

      <ManageModesModal
        isOpen={isManageModesOpen}
        enabledModes={enabledModes}
        activeMode={activeMode}
        onClose={() => setIsManageModesOpen(false)}
        onToggleMode={handleToggleMode}
        onOpenMode={handleSelectMode}
      />

      <SettingsUnsavedModal
        isOpen={Boolean(pendingSettingsNav)}
        onKeepEditing={() => setPendingSettingsNav(null)}
        onDiscard={() => {
          settingsGuardRef.current?.discard?.();
          const action = pendingSettingsNav;
          setPendingSettingsNav(null);
          action?.();
        }}
        onSaveAndLeave={async () => {
          const ok = await settingsGuardRef.current?.saveAll?.();
          if (ok === false) {
            // Stay on Settings and keep drafts if saving failed!
            setPendingSettingsNav(null);
            return;
          }
          const action = pendingSettingsNav;
          setPendingSettingsNav(null);
          action?.();
        }}
      />

      <TaskTemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        templates={templates}
        onCreateTemplate={handleCreateTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onUseTemplate={handleUseTemplate}
        busy={templatesBusy}
      />

      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ConfirmModal
        isOpen={Boolean(confirmDialog)}
        title={confirmDialog?.title}
        message={confirmDialog?.message}
        confirmLabel={confirmDialog?.confirmLabel}
        variant={confirmDialog?.variant || 'danger'}
        busy={confirmBusy}
        onConfirm={handleConfirmDialogAction}
        onCancel={() => {
          if (!confirmBusy) setConfirmDialog(null);
        }}
      />

      <UndoToast
        toasts={toasts}
        onUndo={(toastItem) => {
          toastItem?.onUndo?.();
          dismissToast(toastItem.id);
        }}
        onDismiss={dismissToast}
      />
    </div>
    </ReligiousProvider>
  );
}
