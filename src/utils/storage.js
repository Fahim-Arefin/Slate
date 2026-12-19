import { addDaysISO, getTodayISO, parseLocalISO } from './dates';

export const STORAGE_KEY = 'slate-tasks-v1';
const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);
const VALID_STATUSES = new Set(['todo', 'in_progress', 'done']);

export function createTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createSeedTasks() {
  const today = getTodayISO();
  const now = new Date().toISOString();

  return [
    {
      id: createTaskId(),
      title: 'Renew domain before expiration',
      notes: 'Check DNS records and auto-renewal settings in the registrar dashboard.',
      startDate: addDaysISO(today, -4),
      endDate: addDaysISO(today, -1),
      priority: 'high',
      status: 'todo',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: createTaskId(),
      title: 'Outline personal goals for the week',
      notes: 'Pick 3 top outcomes and block focused morning sessions on the calendar.',
      startDate: today,
      endDate: today,
      priority: 'medium',
      status: 'in_progress',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: createTaskId(),
      title: 'Set up Slate workspace locally',
      notes: 'Initial Kanban board ready with localStorage persistence and JSON backup.',
      startDate: addDaysISO(today, -2),
      endDate: addDaysISO(today, -1),
      priority: 'low',
      status: 'done',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function normalizeTask(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) return null;

  const now = new Date().toISOString();
  const startDate =
    typeof raw.startDate === 'string' && parseLocalISO(raw.startDate) ? raw.startDate : '';
  const endDate =
    typeof raw.endDate === 'string' && parseLocalISO(raw.endDate) ? raw.endDate : '';
  const priority = VALID_PRIORITIES.has(raw.priority) ? raw.priority : 'medium';
  const status = VALID_STATUSES.has(raw.status) ? raw.status : 'todo';
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : createTaskId();
  const notes = typeof raw.notes === 'string' ? raw.notes : '';
  const createdAt =
    typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : now;
  const updatedAt =
    typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
      ? raw.updatedAt
      : createdAt;

  return {
    id,
    title,
    notes,
    startDate,
    endDate,
    priority,
    status,
    createdAt,
    updatedAt,
  };
}

export function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seed = createSeedTasks();
      saveTasks(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map(normalizeTask).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota or blocked storage errors.
  }
}

export function exportTasksToJson(tasks) {
  const payload = JSON.stringify(
    {
      app: 'Slate',
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks,
    },
    null,
    2,
  );
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `slate-tasks-${getTodayISO()}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedTasks(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Could not parse contents.' };
  }

  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray(parsed.tasks)
      ? parsed.tasks
      : null;

  if (!list) {
    return {
      ok: false,
      error: 'Expected a JSON array of tasks or a Slate backup object with a "tasks" list.',
    };
  }

  const seenIds = new Set();
  const normalized = [];
  for (const item of list) {
    const task = normalizeTask(item);
    if (!task) continue;
    if (seenIds.has(task.id)) {
      task.id = createTaskId();
    }
    seenIds.add(task.id);
    normalized.push(task);
  }

  if (list.length > 0 && normalized.length === 0) {
    return { ok: false, error: 'No valid tasks were found in that JSON file.' };
  }

  return { ok: true, tasks: normalized };
}
