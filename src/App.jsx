import { useCallback, useEffect, useMemo, useState } from 'react';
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
  clearDoneTasks,
  createTask,
  deleteTask,
  fetchTasks,
  getNotificationPrefs,
  notifyTaskAssigned,
  replaceAllTasks,
  restoreTasks,
  setEmailNotificationsEnabled,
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
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => isSupabaseConfigured);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [pendingSyncs, setPendingSyncs] = useState(0);
  const [localImportTasks, setLocalImportTasks] = useState(() => readLocalImportTasks());
  const [importingLocal, setImportingLocal] = useState(false);
  const [emailRemindersEnabled, setEmailRemindersEnabled] = useState(true);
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

  const userId = session?.user?.id ?? null;
  const syncing = tasksLoading || pendingSyncs > 0;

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
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setTasks([]);
      setCollaborators([]);
      setTasksLoading(false);
      return undefined;
    }

    let cancelled = false;
    setTasksLoading(true);

    fetchTasks()
      .then((rows) => {
        if (!cancelled) {
          setTasks(rows);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showToast({
            message: err?.message || 'Failed to load tasks from cloud.',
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
        if (!cancelled) {
          setEmailRemindersEnabled(prefs.emailEnabled);
        }
      })
      .catch(() => {
        // Keep default true if prefs cannot be read yet.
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
  }, [userId, showToast]);

  const stats = useMemo(() => {
    let overdue = 0;
    let dueToday = 0;
    let done = 0;

    for (const task of tasks) {
      if (task.status === 'done') {
        done += 1;
        continue;
      }
      const state = getTaskDeadlineState(task, todayISO);
      if (state === 'overdue') overdue += 1;
      else if (state === 'due_today') dueToday += 1;
    }

    return {
      total: tasks.length,
      overdue,
      dueToday,
      done,
    };
  }, [tasks, todayISO]);

  const filteredTasks = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const myEmail = (session?.user?.email || '').trim().toLowerCase();
    return tasks.filter((task) => {
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }
      if (viewFilter === 'overdue' && getTaskDeadlineState(task, todayISO) !== 'overdue') {
        return false;
      }
      if (viewFilter === 'due_today' && getTaskDeadlineState(task, todayISO) !== 'due_today') {
        return false;
      }
      if (assigneeFilter !== 'all') {
        const taskAssignee = (task.assigneeEmail || '').trim().toLowerCase();
        if (assigneeFilter === 'me') {
          if (taskAssignee || (task.userId && task.userId !== userId)) return false;
        } else if (assigneeFilter === 'assigned_to_me') {
          if (!myEmail || taskAssignee !== myEmail) return false;
        } else if (taskAssignee !== assigneeFilter.toLowerCase()) {
          return false;
        }
      }
      if (normalizedQuery) {
        const inTitle = (task.title || '').toLowerCase().includes(normalizedQuery);
        const inNotes = (task.notes || '').toLowerCase().includes(normalizedQuery);
        if (!inTitle && !inNotes) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, priorityFilter, viewFilter, assigneeFilter, searchQuery, todayISO, session, userId]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleToggleEmailReminders = useCallback(() => {
    if (!userId) return;
    const previous = emailRemindersEnabled;
    const next = !previous;
    setEmailRemindersEnabled(next);

    runSync(() => setEmailNotificationsEnabled(userId, next))
      .then(() => {
        showToast({
          message: next
            ? 'Daily email reminders enabled (8:00 AM).'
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
  }, [userId, emailRemindersEnabled, runSync, showToast]);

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

  const handleSignOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setTasks([]);
    setCollaborators([]);
    setIsModalOpen(false);
    setIsCollaboratorsOpen(false);
    setEditingTask(null);
    setToast(null);
  }, []);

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

  const handleSaveTask = useCallback(
    (payload) => {
      if (!userId) return;
      const now = new Date().toISOString();

      if (payload.id) {
        const previousTask = tasks.find((task) => task.id === payload.id);
        if (!previousTask) return;

        const patch = {
          title: payload.title,
          notes: payload.notes,
          startDate: payload.startDate,
          endDate: payload.endDate,
          priority: payload.priority,
          status: payload.status,
          assigneeName: payload.assigneeName || '',
          assigneeEmail: payload.assigneeEmail || '',
          updatedAt: now,
        };

        const prevAssignee = (previousTask.assigneeEmail || '').trim().toLowerCase();
        const nextAssignee = (payload.assigneeEmail || '').trim().toLowerCase();
        const isOwner = !previousTask.userId || previousTask.userId === userId;
        const assignmentChanged = isOwner && Boolean(nextAssignee) && nextAssignee !== prevAssignee;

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
        };

        runSync(() => updateTask(payload.id, apiPatch))
          .then((saved) => {
            setTasks((prev) => prev.map((task) => (task.id === saved.id ? saved : task)));
            if (assignmentChanged) {
              notifyTaskAssigned(saved.id)
                .then(() => {
                  showToast({
                    message: `Assigned "${saved.title}" to ${saved.assigneeName || saved.assigneeEmail} (email sent)`,
                  });
                })
                .catch(() => {
                  showToast({
                    message: `Assigned "${saved.title}" to ${saved.assigneeName || saved.assigneeEmail} (email pending provider activation)`,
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
        const newTask = {
          id: createTaskId(),
          userId,
          title: payload.title,
          notes: payload.notes,
          startDate: payload.startDate,
          endDate: payload.endDate,
          priority: payload.priority,
          status: payload.status,
          assigneeName: payload.assigneeName || '',
          assigneeEmail: payload.assigneeEmail || '',
          createdAt: now,
          updatedAt: now,
        };

        const hasAssignee = Boolean(newTask.assigneeEmail);

        setTasks((prev) => [newTask, ...prev]);
        handleCloseModal();
        showToast({ message: `Created "${newTask.title}"` });

        runSync(() => createTask(userId, newTask))
          .then((saved) => {
            setTasks((prev) => prev.map((task) => (task.id === newTask.id ? saved : task)));
            if (hasAssignee) {
              notifyTaskAssigned(saved.id)
                .then(() => {
                  showToast({
                    message: `Assigned "${saved.title}" to ${saved.assigneeName || saved.assigneeEmail} (email sent)`,
                  });
                })
                .catch(() => {
                  showToast({
                    message: `Assigned "${saved.title}" to ${saved.assigneeName || saved.assigneeEmail} (email pending provider activation)`,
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
    [userId, tasks, handleCloseModal, showToast, runSync],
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
    [userId, tasks, runSync, showToast],
  );

  const handleDeleteTask = useCallback(
    (taskId) => {
      if (!userId) return;
      const index = tasks.findIndex((task) => task.id === taskId);
      if (index === -1) return;
      const removed = tasks[index];

      setTasks((prev) => prev.filter((task) => task.id !== taskId));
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

          runSync(() => restoreTasks(userId, [removed])).catch((err) => {
            setTasks((prev) => prev.filter((task) => task.id !== removed.id));
            showToast({
              message: err?.message || `Failed to restore "${removed.title}".`,
              variant: 'error',
            });
          });
        },
      });

      runSync(() => deleteTask(taskId)).catch((err) => {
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
      });
    },
    [userId, tasks, showToast, runSync],
  );

  const handleClearDone = useCallback(() => {
    if (!userId) return;
    const clearedTasks = tasks.filter((task) => task.status === 'done');
    if (clearedTasks.length === 0) return;

    setTasks((prev) => prev.filter((task) => task.status !== 'done'));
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

        runSync(() => restoreTasks(userId, clearedTasks)).catch((err) => {
          const restoredIds = new Set(clearedTasks.map((task) => task.id));
          setTasks((prev) => prev.filter((task) => !restoredIds.has(task.id)));
          showToast({
            message: err?.message || 'Failed to restore cleared tasks.',
            variant: 'error',
          });
        });
      },
    });

    runSync(() => clearDoneTasks(userId)).catch((err) => {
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
  }, [userId, tasks, showToast, runSync]);

  const handleExport = useCallback(() => {
    exportTasksToJson(tasks);
    showToast({
      message: `Exported ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} to JSON`,
    });
  }, [tasks, showToast]);

  const handleImportFile = useCallback(
    async (file) => {
      if (!userId) return;
      try {
        const text = await file.text();
        const result = parseImportedTasks(text);
        if (!result.ok) {
          showToast({ message: result.error, variant: 'error' });
          return;
        }
        const previousTasks = tasks;
        setTasks(result.tasks);
        setViewFilter('all');
        setPriorityFilter('all');
        setSearchQuery('');
        showToast({
          message: `Imported ${result.tasks.length} ${
            result.tasks.length === 1 ? 'task' : 'tasks'
          }`,
          undoLabel: 'Undo',
          onUndo: () => {
            setTasks(previousTasks);
            runSync(() => replaceAllTasks(userId, previousTasks))
              .then((restored) => {
                setTasks(restored);
              })
              .catch((err) => {
                setTasks(result.tasks);
                showToast({
                  message: err?.message || 'Failed to undo import.',
                  variant: 'error',
                });
              });
          },
        });

        runSync(() => replaceAllTasks(userId, result.tasks))
          .then((saved) => {
            setTasks(saved);
          })
          .catch((err) => {
            setTasks(previousTasks);
            showToast({
              message: err?.message || 'Failed to import tasks to cloud.',
              variant: 'error',
            });
          });
      } catch {
        showToast({ message: 'Could not read that file.', variant: 'error' });
      }
    },
    [userId, tasks, showToast, runSync],
  );

  const handleImportLocalTasks = useCallback(async () => {
    if (!userId || localImportTasks.length === 0 || importingLocal) return;
    setImportingLocal(true);
    try {
      const imported = await runSync(() => restoreTasks(userId, localImportTasks));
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
    handleOpenNewTask('todo');
  }, [handleOpenNewTask]);

  const handleFocusSearch = useCallback(() => {
    document.getElementById('slate-search-input')?.focus();
  }, []);

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  useKeyboardShortcuts({
    isModalOpen: isModalOpen || isCollaboratorsOpen || !session,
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

  if (!session) {
    return (
      <AuthScreen
        isConfigured={true}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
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
        onToggleEmailReminders={handleToggleEmailReminders}
        onSignOut={handleSignOut}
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
          tasks={filteredTasks}
          currentUserId={userId}
          todayISO={todayISO}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortBy={sortBy}
          onSortChange={setSortBy}
          totalVisible={filteredTasks.length}
          totalTasks={tasks.length}
          doneCount={stats.done}
          onClearDone={handleClearDone}
          onMoveTask={handleMoveTask}
          onEditTask={handleOpenEditTask}
          onDeleteTask={handleDeleteTask}
          onAddTaskInColumn={handleOpenNewTask}
        />
      </div>

      <TaskModal
        isOpen={isModalOpen}
        editingTask={editingTask}
        defaultStatus={defaultStatus}
        collaborators={collaborators}
        canEditAssignee={!editingTask || !editingTask.userId || editingTask.userId === userId}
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
