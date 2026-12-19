import { useCallback, useEffect, useMemo, useState } from 'react';
import Header from './components/Header';
import KanbanBoard from './components/KanbanBoard';
import Sidebar from './components/Sidebar';
import TaskModal from './components/TaskModal';
import UndoToast from './components/UndoToast';
import useKeyboardShortcuts from './hooks/useKeyboardShortcuts';
import { getTaskDeadlineState, getTodayISO } from './utils/dates';
import {
  createTaskId,
  exportTasksToJson,
  loadTasks,
  parseImportedTasks,
  saveTasks,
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

export default function App() {
  const [tasks, setTasks] = useState(() => loadTasks());
  const [theme, setTheme] = useState(() => getInitialTheme());
  const [viewFilter, setViewFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('smart');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultStatus, setDefaultStatus] = useState('todo');
  const [toast, setToast] = useState(null);
  const [todayISO, setTodayISO] = useState(() => getTodayISO());

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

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
      if (normalizedQuery) {
        const inTitle = (task.title || '').toLowerCase().includes(normalizedQuery);
        const inNotes = (task.notes || '').toLowerCase().includes(normalizedQuery);
        if (!inTitle && !inNotes) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, priorityFilter, viewFilter, searchQuery, todayISO]);

  const showToast = useCallback((nextToast) => {
    setToast({ id: Date.now() + Math.random(), ...nextToast });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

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
      const now = new Date().toISOString();
      if (payload.id) {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === payload.id
              ? {
                  ...task,
                  title: payload.title,
                  notes: payload.notes,
                  startDate: payload.startDate,
                  endDate: payload.endDate,
                  priority: payload.priority,
                  status: payload.status,
                  updatedAt: now,
                }
              : task,
          ),
        );
        handleCloseModal();
        showToast({ message: `Updated "${payload.title}"` });
      } else {
        const newTask = {
          id: createTaskId(),
          title: payload.title,
          notes: payload.notes,
          startDate: payload.startDate,
          endDate: payload.endDate,
          priority: payload.priority,
          status: payload.status,
          createdAt: now,
          updatedAt: now,
        };
        setTasks((prev) => [newTask, ...prev]);
        handleCloseModal();
        showToast({ message: `Created "${newTask.title}"` });
      }
    },
    [handleCloseModal, showToast],
  );

  const handleMoveTask = useCallback((taskId, nextStatus) => {
    const now = new Date().toISOString();
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId && task.status !== nextStatus
          ? { ...task, status: nextStatus, updatedAt: now }
          : task,
      ),
    );
  }, []);

  const handleDeleteTask = useCallback(
    (taskId) => {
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
        },
      });
    },
    [tasks, showToast],
  );

  const handleClearDone = useCallback(() => {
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
      },
    });
  }, [tasks, showToast]);

  const handleExport = useCallback(() => {
    exportTasksToJson(tasks);
    showToast({
      message: `Exported ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'} to JSON`,
    });
  }, [tasks, showToast]);

  const handleImportFile = useCallback(
    async (file) => {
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
          },
        });
      } catch {
        showToast({ message: 'Could not read that file.', variant: 'error' });
      }
    },
    [tasks, showToast],
  );

  const handleResetFilters = useCallback(() => {
    setViewFilter('all');
    setPriorityFilter('all');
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
    isModalOpen,
    onNewTask: handleShortcutNewTask,
    onFocusSearch: handleFocusSearch,
    onClearSearch: handleClearSearch,
  });

  return (
    <div className="app-shell">
      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onNewTask={() => handleOpenNewTask('todo')}
        onExport={handleExport}
        onImportFile={handleImportFile}
      />

      <div className="app-workspace">
        <Sidebar
          stats={stats}
          viewFilter={viewFilter}
          priorityFilter={priorityFilter}
          onChangeViewFilter={setViewFilter}
          onChangePriorityFilter={setPriorityFilter}
          onResetFilters={handleResetFilters}
        />

        <KanbanBoard
          tasks={filteredTasks}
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
        onClose={handleCloseModal}
        onSave={handleSaveTask}
      />

      <UndoToast
        toast={toast}
        suppressed={isModalOpen}
        onUndo={() => {
          toast?.onUndo?.();
          dismissToast();
        }}
        onDismiss={dismissToast}
      />
    </div>
  );
}
