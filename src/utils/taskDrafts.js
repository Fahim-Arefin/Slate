const EDIT_DRAFT_PREFIX = 'slate-draft-edit-';
const NEW_DRAFT_PREFIX = 'slate-draft-new-';
export const DRAFTS_CHANGED_EVENT = 'slate-drafts-changed';

export function getDraftStorageKey(editingTaskId, projectId) {
  return editingTaskId
    ? `${EDIT_DRAFT_PREFIX}${editingTaskId}`
    : `${NEW_DRAFT_PREFIX}${projectId || 'default'}`;
}

export function readModalDraft(key) {
  if (!key || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.form) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeModalDraft(key, payload) {
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(DRAFTS_CHANGED_EVENT));
  } catch {
    // Ignore storage quota errors.
  }
}

export function clearModalDraft(key) {
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
    window.dispatchEvent(new CustomEvent(DRAFTS_CHANGED_EVENT));
  } catch {
    // Ignore storage errors.
  }
}

export function scanSavedDrafts(activeProjectId = null) {
  const editTaskIds = new Set();
  let hasNewTaskDraft = false;
  if (typeof window === 'undefined') {
    return { editTaskIds, hasNewTaskDraft };
  }
  const activeNewKey = getDraftStorageKey(null, activeProjectId);
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(EDIT_DRAFT_PREFIX)) {
        const taskId = key.slice(EDIT_DRAFT_PREFIX.length);
        if (taskId) editTaskIds.add(taskId);
      } else if (key === activeNewKey) {
        hasNewTaskDraft = true;
      }
    }
  } catch {
    // Ignore blocked storage.
  }
  return { editTaskIds, hasNewTaskDraft };
}
