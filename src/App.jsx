import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AuthScreen from './components/AuthScreen';
import CollaboratorsModal from './components/CollaboratorsModal';
import Header from './components/Header';
import KanbanBoard from './components/KanbanBoard';
import Sidebar from './components/Sidebar';
import TaskModal from './components/TaskModal';
import UndoToast from './components/UndoToast';
import useKeyboardShortcuts from './hooks/useKeyboardShortcuts';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  addCollaborator,
  deleteCollaborator,
  fetchCollaborators,
} from './services/collaboratorsApi';
import {
  createProject,
  deleteProject,
  fetchProjects,
  mapProjectRow,
  renameProject,
} from './services/projectsApi';
import {
  clearDoneTasks,
  createTask,
  deleteTask,
  fetchTasks,
  getNotificationPrefs,
  mapTaskRow,
  notifyTaskAssigned,
  notifyTaskCompleted,
  replaceAllTasks,
  restoreTasks,
  setEmailNotificationsEnabled,
  syncUserTimezone,
  updateTask,
} from './services/tasksApi';
import { getTaskDeadlineState, getTodayISO } from './utils/dates';
import {
  STORAGE_KEY,
  createTaskId,
  exportTasksToJson,
  parseImportedTasks,
} from './utils/storage';

const THEME_STORAGE_KEY = 'slate-color-scheme';
const ACTIVE_PROJECT_STORAGE_KEY = 'slate-active-project';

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

function readLocalImportTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = parseImportedTasks(raw);
    return parsed.ok && parsed.tasks.length > 0 ? parsed.tasks : [];
  } catch {
    return [];
  }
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
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [authLoading, setAuthLoading] = useState(() => isSupabaseConfigured);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksLoadedOnce, setTasksLoadedOnce] = useState(false);
  const [pendingSyncs, setPendingSyncs] = useState(0);
  const [localImportTasks, setLocalImportTasks] = useState(() => readLocalImportTasks());
  const [importingLocal, setImportingLocal] = useState(false);
  const [emailRemindersEnabled, setEmailRemindersEnabled] = useState(true);
  const [userTimezone, setUserTimezone] = useState(() => getBrowserTimezone() || 'Asia/Dhaka');
  const [collaborators, setCollaborators] = useState([]);
  const [isCollaboratorsOpen, setIsCollaboratorsOpen] = useState(false);

  const [viewFilter, setViewFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('smart');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultStatus, setDefaultStatus] = useState('todo');
  const [toast, setToast] = useState(null);
  const [todayISO, setTodayISO] = useState(() => getTodayISO());
  const [pendingDeepLinkTaskId, setPendingDeepLinkTaskId] = useState(() =>
    getInitialDeepLinkTaskId(),
  );

  const pendingDeletesRef = useRef(new Map());
  const lastFocusRefreshRef = useRef(0);
  const projectIdsRef = useRef(new Set());

  const userId = session?.user?.id ?? null;
  const userEmail = (session?.user?.email || '').trim().toLowerCase();
  const syncing = tasksLoading || pendingSyncs > 0;

  useEffect(() => {
    projectIdsRef.current = new Set(projects.map((p) => p.id));
  }, [projects]);

  useEffect(() => {
    if (!activeProjectId) return;
    try {
      localStorage.setItem(ACTIVE_PROJECT_STORAGE_KEY, activeProjectId);
    } catch {
      // Ignore blocked storage.
    }
  }, [activeProjectId]);

  const showToast = useCallback((nextToast) => {
    setToast({ id: Date.now() + Math.random(), ...nextToast });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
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

  // Initial load + auto-detect timezone sync + ensure default project
  useEffect(() => {
    if (!userId) {
      setTasks([]);
      setProjects([]);
      setCollaborators([]);
      setTasksLoading(false);
      setTasksLoadedOnce(false);
      return undefined;
    }

    let cancelled = false;
    setTasksLoading(true);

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

    return () => {
      cancelled = true;
    };
  }, [userId, userEmail, showToast]);

  // Live Sync: Supabase Realtime (tasks + projects) + visibility/focus refresh
  useEffect(() => {
    if (!userId || !supabase) return undefined;

    const channel = supabase
      .channel(`slate-workspace-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id;
            if (deletedId) {
              setTasks((prev) => prev.filter((task) => task.id !== deletedId));
            }
            return;
          }

          const rawRow = payload.new;
          if (!rawRow || !rawRow.id) return;
          const mapped = mapTaskRow(rawRow);
          const isVisibleToMe =
            mapped.userId === userId ||
            (userEmail && mapped.assigneeEmail && mapped.assigneeEmail.toLowerCase() === userEmail);

          if (isVisibleToMe && mapped.projectId && !projectIdsRef.current.has(mapped.projectId)) {
            fetchProjects()
              .then((rows) => setProjects(rows))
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
      .subscribe();

    const refreshOnResume = () => {
      if (document.visibilityState === 'hidden') return;
      const nowMs = Date.now();
      if (nowMs - lastFocusRefreshRef.current < 5000) return;
      lastFocusRefreshRef.current = nowMs;
      Promise.all([fetchTasks(), fetchProjects()])
        .then(([taskRows, projectRows]) => {
          setTasks(taskRows);
          setProjects(projectRows);
        })
        .catch(() => {
          // Silent background refresh.
        });
    };

    window.addEventListener('focus', refreshOnResume);
    document.addEventListener('visibilitychange', refreshOnResume);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('focus', refreshOnResume);
      document.removeEventListener('visibilitychange', refreshOnResume);
    };
  }, [userId, userEmail]);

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
    () => projects.filter((p) => p.ownerId === userId),
    [projects, userId],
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
      if (!isViewingCollabProject && assigneeFilter !== 'all') {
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
        if (!inTitle && !inNotes && !inCollabNote) {
          return false;
        }
      }
      return true;
    });
  }, [
    projectTasks,
    priorityFilter,
    viewFilter,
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
    if (error) return { error };
    return { ok: true };
  }, []);

  const handleSignUp = useCallback(async (email, password) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error };
    if (!data.session) {
      return {
        needsEmailConfirmation: true,
        message: 'Account created! Check your email to confirm, then sign in.',
      };
    }
    return { ok: true };
  }, []);

  const handleResetPassword = useCallback(async (email) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) return { error };
    return { ok: true };
  }, []);

  const handleSendMagicLink = useCallback(async (email) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.href },
    });
    if (error) return { error };
    return { ok: true };
  }, []);

  const handleUpdatePassword = useCallback(async (newPassword) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error };
    return { ok: true };
  }, []);

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setTasks([]);
    setProjects([]);
    setCollaborators([]);
    setIsModalOpen(false);
    setIsCollaboratorsOpen(false);
    setEditingTask(null);
    setIsPasswordRecovery(false);
    setToast(null);
  }, []);

  const handleSelectProject = useCallback((projectId) => {
    setActiveProjectId(projectId);
    setAssigneeFilter('all');
  }, []);

  const handleCreateProject = useCallback(
    async (name) => {
      if (!userId) return;
      try {
        const created = await runSync(() => createProject(userId, userEmail, name));
        setProjects((prev) => [...prev, created]);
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

  const handleDeleteProject = useCallback(
    async (project) => {
      if (ownedProjects.length <= 1) {
        showToast({ message: 'You must keep at least 1 project.', variant: 'error' });
        return;
      }
      try {
        await runSync(() => deleteProject(project.id));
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

  const handleOpenNewTask = useCallback((status = 'todo') => {
    setEditingTask(null);
    setDefaultStatus(status);
    setIsModalOpen(true);
  }, []);

  const handleOpenEditTask = useCallback((task) => {
    setEditingTask(task);
    setDefaultStatus(task.status);
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setEditingTask(null);
  }, []);

  const triggerCompletionEmailIfNeeded = useCallback(
    (previousTask, savedTask) => {
      const isCollaborator = Boolean(previousTask.userId && previousTask.userId !== userId);
      const justCompleted = previousTask.status !== 'done' && savedTask.status === 'done';
      if (isCollaborator && justCompleted) {
        notifyTaskCompleted(savedTask.id).catch(() => {
          // Non-blocking: task status is already saved.
        });
      }
    },
    [userId],
  );

  const handleSaveTask = useCallback(
    (payload) => {
      if (!userId) return;
      const now = new Date().toISOString();

      if (payload.id) {
        const previousTask = tasks.find((task) => task.id === payload.id);
        if (!previousTask) return;

        // Option B: Collaborator only updates status + collaboratorNote
        if (payload.isCollaboratorUpdate) {
          const collabPatch = {
            status: payload.status,
            collaboratorNote: payload.collaboratorNote ?? '',
            updatedAt: now,
          };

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
          updatedAt: now,
        };

        const prevAssignee = (previousTask.assigneeEmail || '').trim().toLowerCase();
        const nextAssignee = (payload.assigneeEmail || '').trim().toLowerCase();
        const isOwner = !previousTask.userId || previousTask.userId === userId;
        const assignmentChanged = isOwner && Boolean(nextAssignee) && nextAssignee !== prevAssignee;
        const shouldSendEmail = assignmentChanged && payload.sendEmail !== false;

        setTasks((prev) =>
          prev.map((task) => (task.id === payload.id ? { ...task, ...patch } : task)),
        );
        handleCloseModal();
        showToast({ message: `Updated "${payload.title}"` });

        const apiPatch = {
          ...patch,
          resetStartNotification:
            payload.startDate !== previousTask.startDate || assignmentChanged,
          resetOverdueNotification:
            payload.endDate !== previousTask.endDate || assignmentChanged,
          resetAssignedNotification: assignmentChanged,
        };

        runSync(() => updateTask(payload.id, apiPatch))
          .then((saved) => {
            setTasks((prev) => prev.map((task) => (task.id === saved.id ? saved : task)));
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
          status: payload.status,
          assigneeName: payload.assigneeName || '',
          assigneeEmail: payload.assigneeEmail || '',
          createdAt: now,
          updatedAt: now,
        };

        const shouldSendEmail = Boolean(newTask.assigneeEmail) && payload.sendEmail !== false;

        setTasks((prev) => [newTask, ...prev]);
        handleCloseModal();
        showToast({ message: `Created "${newTask.title}"` });

        runSync(() => createTask(userId, newTask))
          .then((saved) => {
            setTasks((prev) => prev.map((task) => (task.id === newTask.id ? saved : task)));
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
    (taskId, nextStatus) => {
      if (!userId) return;
      const previousTask = tasks.find((task) => task.id === taskId);
      if (!previousTask || previousTask.status === nextStatus) return;

      const now = new Date().toISOString();
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, status: nextStatus, updatedAt: now } : task,
        ),
      );

      runSync(() => updateTask(taskId, { status: nextStatus, updatedAt: now }))
        .then((saved) => {
          setTasks((prev) => prev.map((task) => (task.id === saved.id ? saved : task)));
          triggerCompletionEmailIfNeeded(previousTask, saved);
        })
        .catch((err) => {
          setTasks((prev) =>
            prev.map((task) => (task.id === previousTask.id ? previousTask : task)),
          );
          showToast({
            message: err?.message || 'Failed to move task.',
            variant: 'error',
          });
        });
    },
    [userId, tasks, runSync, showToast, triggerCompletionEmailIfNeeded],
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

    const clearPromise = runSync(() => clearDoneTasks(userId, effectiveProjectId));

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

  const handleExport = useCallback(() => {
    const exportList = projectTasks.filter((task) => !task.userId || task.userId === userId);
    exportTasksToJson(exportList);
    showToast({
      message: `Exported ${exportList.length} ${exportList.length === 1 ? 'task' : 'tasks'} from "${
        activeProject?.name || 'Project'
      }"`,
    });
  }, [projectTasks, userId, activeProject, showToast]);

  const handleImportFile = useCallback(
    async (file) => {
      if (!userId || isViewingCollabProject || !effectiveProjectId) return;
      try {
        const text = await file.text();
        const result = parseImportedTasks(text);
        if (!result.ok) {
          showToast({ message: result.error, variant: 'error' });
          return;
        }
        const otherTasks = tasks.filter(
          (task) => task.userId !== userId || task.projectId !== effectiveProjectId,
        );
        const previousProjectTasks = tasks.filter(
          (task) => task.userId === userId && task.projectId === effectiveProjectId,
        );
        const importedWithOwner = result.tasks.map((task) => ({
          ...task,
          userId,
          projectId: effectiveProjectId,
        }));

        setTasks([...importedWithOwner, ...otherTasks]);
        setViewFilter('all');
        setPriorityFilter('all');
        setAssigneeFilter('all');
        setSearchQuery('');

        const importPromise = runSync(() =>
          replaceAllTasks(userId, importedWithOwner, effectiveProjectId),
        );

        importPromise
          .then((saved) => {
            setTasks([...saved, ...otherTasks]);
          })
          .catch((err) => {
            setTasks([...previousProjectTasks, ...otherTasks]);
            showToast({
              message: err?.message || 'Failed to import tasks to cloud.',
              variant: 'error',
            });
          });

        showToast({
          message: `Imported ${result.tasks.length} ${
            result.tasks.length === 1 ? 'task' : 'tasks'
          } into "${activeProject?.name || 'Project'}"`,
          undoLabel: 'Undo',
          onUndo: () => {
            setTasks([...previousProjectTasks, ...otherTasks]);
            importPromise
              .catch(() => {})
              .then(() =>
                runSync(() => replaceAllTasks(userId, previousProjectTasks, effectiveProjectId)),
              )
              .then((restored) => {
                setTasks([...restored, ...otherTasks]);
              })
              .catch((err) => {
                setTasks([...importedWithOwner, ...otherTasks]);
                showToast({
                  message: err?.message || 'Failed to undo import.',
                  variant: 'error',
                });
              });
          },
        });
      } catch {
        showToast({ message: 'Could not read that file.', variant: 'error' });
      }
    },
    [userId, isViewingCollabProject, effectiveProjectId, activeProject, tasks, showToast, runSync],
  );

  const handleImportLocalTasks = useCallback(async () => {
    if (!userId || localImportTasks.length === 0 || importingLocal) return;
    setImportingLocal(true);
    try {
      const localWithProject = localImportTasks.map((t) => ({
        ...t,
        projectId: defaultOwnedProjectId,
      }));
      const imported = await runSync(() => restoreTasks(userId, localWithProject));
      setTasks((prev) => {
        const byId = new Map(prev.map((task) => [task.id, task]));
        for (const task of imported) {
          byId.set(task.id, task);
        }
        return Array.from(byId.values());
      });
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore blocked storage.
      }
      setLocalImportTasks([]);
      showToast({
        message: `Imported ${imported.length} local ${
          imported.length === 1 ? 'task' : 'tasks'
        } to Cloud`,
      });
    } catch (err) {
      showToast({
        message: err?.message || 'Failed to import local tasks.',
        variant: 'error',
      });
    } finally {
      setImportingLocal(false);
    }
  }, [userId, localImportTasks, importingLocal, runSync, showToast]);

  const handleDismissLocalImport = useCallback(() => {
    setLocalImportTasks([]);
  }, []);

  const handleResetFilters = useCallback(() => {
    setViewFilter('all');
    setPriorityFilter('all');
    setAssigneeFilter('all');
    setSearchQuery('');
  }, []);

  const handleShortcutNewTask = useCallback(() => {
    if (isViewingCollabProject) return;
    handleOpenNewTask('todo');
  }, [isViewingCollabProject, handleOpenNewTask]);

  const handleFocusSearch = useCallback(() => {
    document.getElementById('slate-search-input')?.focus();
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  useKeyboardShortcuts({
    isModalOpen: isModalOpen || isCollaboratorsOpen || !session || isPasswordRecovery,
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
        onResetPassword={handleResetPassword}
        onSendMagicLink={handleSendMagicLink}
        onUpdatePassword={handleUpdatePassword}
        isPasswordRecovery={isPasswordRecovery}
        onExitRecovery={() => setIsPasswordRecovery(false)}
      />
    );
  }

  return (
    <div className="app-shell">
      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNewTask={() => handleOpenNewTask('todo')}
        onExport={handleExport}
        onImportFile={handleImportFile}
        userEmail={session.user.email}
        syncing={syncing}
        collaboratorCount={collaborators.length}
        onOpenCollaborators={() => setIsCollaboratorsOpen(true)}
        emailRemindersEnabled={emailRemindersEnabled}
        userTimezone={userTimezone}
        onToggleEmailReminders={handleToggleEmailReminders}
        onSignOut={handleSignOut}
        isViewingCollabProject={isViewingCollabProject}
      />

      {localImportTasks.length > 0 && (
        <div className="import-banner" role="region" aria-label="Import local tasks">
          <span className="import-banner-text">
            Found {localImportTasks.length} local{' '}
            {localImportTasks.length === 1 ? 'task' : 'tasks'} in this browser — Import to Cloud
          </span>
          <div className="import-banner-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleImportLocalTasks}
              disabled={importingLocal}
            >
              {importingLocal ? 'Importing…' : 'Import'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleDismissLocalImport}
              disabled={importingLocal}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="app-workspace">
        <Sidebar
          ownedProjects={ownedProjects}
          collabProjects={collabProjects}
          activeProjectId={effectiveProjectId}
          isViewingCollabProject={isViewingCollabProject}
          projectOpenCounts={projectOpenCounts}
          projectTotalCounts={projectTotalCounts}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
          stats={stats}
          viewFilter={viewFilter}
          priorityFilter={priorityFilter}
          assigneeFilter={assigneeFilter}
          collaborators={collaborators}
          onChangeViewFilter={setViewFilter}
          onChangePriorityFilter={setPriorityFilter}
          onChangeAssigneeFilter={setAssigneeFilter}
          onResetFilters={handleResetFilters}
        />

        <KanbanBoard
          activeProject={activeProject}
          isViewingCollabProject={isViewingCollabProject}
          tasks={filteredTasks}
          currentUserId={userId}
          todayISO={todayISO}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          totalVisible={filteredTasks.length}
          totalTasks={projectTasks.length}
          ownedDoneCount={stats.ownedDone}
          onClearDone={handleClearDone}
          onMoveTask={handleMoveTask}
          onEditTask={handleOpenEditTask}
          onDeleteTask={handleDeleteTask}
          onAddTaskInColumn={handleOpenNewTask}
          onQuickAddTask={handleQuickAddTask}
        />
      </div>

      <TaskModal
        isOpen={isModalOpen}
        editingTask={editingTask}
        defaultStatus={defaultStatus}
        defaultProjectId={!isViewingCollabProject ? effectiveProjectId : defaultOwnedProjectId}
        ownedProjects={ownedProjects}
        collaborators={collaborators}
        isOwner={!editingTask || !editingTask.userId || editingTask.userId === userId}
        onClose={handleCloseModal}
        onSave={handleSaveTask}
      />

      <CollaboratorsModal
        isOpen={isCollaboratorsOpen}
        collaborators={collaborators}
        currentUserEmail={session.user.email}
        onClose={() => setIsCollaboratorsOpen(false)}
        onAdd={handleAddCollaborator}
        onRemove={handleRemoveCollaborator}
      />

      <UndoToast
        toast={toast}
        suppressed={isModalOpen || isCollaboratorsOpen}
        onUndo={() => {
          toast?.onUndo?.();
          dismissToast();
        }}
        onDismiss={dismissToast}
      />
    </div>
  );
}
