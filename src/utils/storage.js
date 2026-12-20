import { getTodayISO, parseLocalISO } from './dates';

export const STORAGE_KEY = 'slate-tasks-v1';
const VALID_PRIORITIES = new Set(['high', 'medium', 'low']);
const VALID_STATUSES = new Set(['todo', 'in_progress', 'done']);

export function createTaskId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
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
  const collaboratorNote = typeof raw.collaboratorNote === 'string' ? raw.collaboratorNote : '';
  const assigneeEmail =
    typeof raw.assigneeEmail === 'string' && raw.assigneeEmail.trim()
      ? raw.assigneeEmail.trim().toLowerCase()
      : '';
  const assigneeName =
    assigneeEmail && typeof raw.assigneeName === 'string' && raw.assigneeName.trim()
      ? raw.assigneeName.trim()
      : '';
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
    collaboratorNote,
    startDate,
    endDate,
    priority,
    status,
    assigneeName,
    assigneeEmail,
    createdAt,
    updatedAt,
  };
}

export function exportTasksToJson(tasks) {
  const payload = JSON.stringify(
    {
      app: 'Slate',
      version: 2,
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
