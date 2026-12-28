import { supabase } from '../lib/supabase';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

function toDbDate(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function sanitizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of tags) {
    const clean = String(raw || '').trim().replace(/^#/, '').slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

function sanitizeLinks(links) {
  if (!Array.isArray(links)) return [];
  const out = [];
  for (const item of links) {
    if (!item || typeof item !== 'object') continue;
    const url = String(item.url || '').trim();
    if (!/^https?:\/\//i.test(url)) continue;
    const title = String(item.title || '').trim().slice(0, 80) || url.replace(/^https?:\/\//i, '').slice(0, 60);
    out.push({ title, url: url.slice(0, 500) });
    if (out.length >= 5) break;
  }
  return out;
}

function sanitizeImages(images) {
  if (!Array.isArray(images)) return [];
  const out = [];
  for (const item of images) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ path: item.trim(), name: 'image', size: 0 });
    } else if (item && typeof item === 'object' && typeof item.path === 'string' && item.path.trim()) {
      out.push({
        path: item.path.trim(),
        name: String(item.name || 'image').slice(0, 120),
        size: Number.isFinite(Number(item.size)) ? Number(item.size) : 0,
      });
    }
    if (out.length >= 3) break;
  }
  return out;
}

function sanitizeBulletPoints(bulletPoints) {
  if (!Array.isArray(bulletPoints)) return [];
  const out = [];
  for (const item of bulletPoints) {
    if (!item || typeof item !== 'object') continue;
    const title = String(item.title || '').trim().slice(0, 200);
    if (!title) continue;
    const details = String(item.details || '').trim().slice(0, 2000);
    const rawId = typeof item.id === 'string' ? item.id.trim() : '';
    const id = rawId ? rawId.slice(0, 64) : generateUuid();
    out.push({ id, title, details });
    if (out.length >= 30) break;
  }
  return out;
}

const VALID_RECURRENCE_RULES = new Set(['daily', 'weekdays', 'weekly', 'monthly']);

function sanitizeRecurrenceRule(rule) {
  if (typeof rule !== 'string') return null;
  const normalized = rule.trim().toLowerCase();
  return VALID_RECURRENCE_RULES.has(normalized) ? normalized : null;
}

export function mapTaskRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    projectId: row.project_id ?? null,
    title: row.title,
    notes: row.notes ?? '',
    collaboratorNote: row.collaborator_note ?? '',
    startDate: row.start_date ?? '',
    endDate: row.end_date ?? '',
    priority: row.priority ?? 'medium',
    status: row.status ?? 'todo',
    position: typeof row.position === 'number' ? row.position : 0,
    previousStatus:
      row.previous_status === 'todo' || row.previous_status === 'in_progress'
        ? row.previous_status
        : null,
    previousPosition:
      typeof row.previous_position === 'number' && Number.isFinite(row.previous_position)
        ? row.previous_position
        : null,
    assigneeName: row.assignee_name ?? '',
    assigneeEmail: row.assignee_email ?? '',
    tags: Array.isArray(row.tags) ? row.tags : [],
    isBlocked: Boolean(row.is_blocked),
    blockedReason: row.blocked_reason ?? '',
    links: Array.isArray(row.links) ? row.links : [],
    images: Array.isArray(row.images) ? row.images : [],
    bulletPoints: Array.isArray(row.bullet_points) ? row.bullet_points : [],
    recurrenceRule: row.recurrence_rule ?? '',
    recurrenceSpawnedAt: row.recurrence_spawned_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toInsertRow(userId, task) {
  const now = new Date().toISOString();
  const createdAt = task.createdAt || now;
  const updatedAt = task.updatedAt || createdAt;
  const assigneeEmail =
    typeof task.assigneeEmail === 'string' && task.assigneeEmail.trim()
      ? task.assigneeEmail.trim().toLowerCase()
      : null;
  const assigneeName =
    assigneeEmail && typeof task.assigneeName === 'string' && task.assigneeName.trim()
      ? task.assigneeName.trim()
      : null;

  return {
    id: isUuid(task.id) ? task.id.trim() : generateUuid(),
    user_id: userId,
    project_id: isUuid(task.projectId) ? task.projectId.trim() : null,
    title: typeof task.title === 'string' ? task.title.trim().slice(0, 200) : '',
    notes: typeof task.notes === 'string' ? task.notes.slice(0, 10000) : '',
    collaborator_note:
      typeof task.collaboratorNote === 'string' ? task.collaboratorNote.slice(0, 10000) : '',
    start_date: toDbDate(task.startDate),
    end_date: toDbDate(task.endDate),
    priority: task.priority || 'medium',
    status: task.status || 'todo',
    position: typeof task.position === 'number' && Number.isFinite(task.position) ? task.position : 0,
    previous_status:
      task.previousStatus === 'todo' || task.previousStatus === 'in_progress'
        ? task.previousStatus
        : null,
    previous_position:
      typeof task.previousPosition === 'number' && Number.isFinite(task.previousPosition)
        ? task.previousPosition
        : null,
    assignee_name: assigneeName,
    assignee_email: assigneeEmail,
    tags: sanitizeTags(task.tags),
    is_blocked: Boolean(task.isBlocked),
    blocked_reason:
      Boolean(task.isBlocked) && typeof task.blockedReason === 'string'
        ? task.blockedReason.trim().slice(0, 300)
        : '',
    links: sanitizeLinks(task.links),
    images: sanitizeImages(task.images),
    bullet_points: sanitizeBulletPoints(task.bulletPoints),
    recurrence_rule: sanitizeRecurrenceRule(task.recurrenceRule),
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

function toUpdatePatch(patch) {
  const updates = {
    updated_at: patch.updatedAt || new Date().toISOString(),
  };

  if ('title' in patch) {
    updates.title = typeof patch.title === 'string' ? patch.title.trim().slice(0, 200) : '';
  }
  if ('notes' in patch) {
    updates.notes = typeof patch.notes === 'string' ? patch.notes.slice(0, 10000) : '';
  }
  if ('collaboratorNote' in patch) {
    updates.collaborator_note =
      typeof patch.collaboratorNote === 'string' ? patch.collaboratorNote.slice(0, 10000) : '';
  }
  if ('startDate' in patch) {
    updates.start_date = toDbDate(patch.startDate);
  }
  if ('endDate' in patch) {
    updates.end_date = toDbDate(patch.endDate);
  }
  if ('priority' in patch) {
    updates.priority = patch.priority;
  }
  if ('status' in patch) {
    updates.status = patch.status;
  }
  if ('position' in patch && typeof patch.position === 'number' && Number.isFinite(patch.position)) {
    updates.position = patch.position;
  }
  if ('previousStatus' in patch) {
    updates.previous_status =
      patch.previousStatus === 'todo' || patch.previousStatus === 'in_progress'
        ? patch.previousStatus
        : null;
  }
  if ('previousPosition' in patch) {
    updates.previous_position =
      typeof patch.previousPosition === 'number' && Number.isFinite(patch.previousPosition)
        ? patch.previousPosition
        : null;
  }
  if ('projectId' in patch) {
    updates.project_id = isUuid(patch.projectId) ? patch.projectId.trim() : null;
  }
  if ('assigneeEmail' in patch) {
    const cleanEmail =
      typeof patch.assigneeEmail === 'string' && patch.assigneeEmail.trim()
        ? patch.assigneeEmail.trim().toLowerCase()
        : null;
    updates.assignee_email = cleanEmail;
    updates.assignee_name =
      cleanEmail && typeof patch.assigneeName === 'string' && patch.assigneeName.trim()
        ? patch.assigneeName.trim()
        : null;
  }
  if ('tags' in patch) {
    updates.tags = sanitizeTags(patch.tags);
  }
  if ('isBlocked' in patch) {
    updates.is_blocked = Boolean(patch.isBlocked);
    if (!patch.isBlocked && !('blockedReason' in patch)) {
      updates.blocked_reason = '';
    }
  }
  if ('blockedReason' in patch) {
    updates.blocked_reason =
      typeof patch.blockedReason === 'string' ? patch.blockedReason.trim().slice(0, 300) : '';
  }
  if ('links' in patch) {
    updates.links = sanitizeLinks(patch.links);
  }
  if ('images' in patch) {
    updates.images = sanitizeImages(patch.images);
  }
  if ('bulletPoints' in patch) {
    updates.bullet_points = sanitizeBulletPoints(patch.bulletPoints);
  }
  if ('recurrenceRule' in patch) {
    updates.recurrence_rule = sanitizeRecurrenceRule(patch.recurrenceRule);
  }

  return updates;
}

export async function fetchTasks() {
  const client = requireClient();
  const { data, error } = await client
    .from('tasks')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapTaskRow);
}

export async function createTask(userId, task) {
  const client = requireClient();
  const row = toInsertRow(userId, task);
  const { data, error } = await client
    .from('tasks')
    .insert(row)
    .select()
    .single();

  if (error) throw error;
  return mapTaskRow(data);
}

export async function updateTask(taskId, patch) {
  const client = requireClient();
  const updates = toUpdatePatch(patch);
  const { data, error } = await client
    .from('tasks')
    .update(updates)
    .eq('id', taskId)
    .select()
    .single();

  if (error) throw error;
  return mapTaskRow(data);
}

export async function deleteTask(taskId) {
  const client = requireClient();
  const { error } = await client.from('tasks').delete().eq('id', taskId);

  if (error) throw error;
}

export async function restoreTasks(userId, tasks) {
  const client = requireClient();
  if (!Array.isArray(tasks) || tasks.length === 0) return [];

  const rows = tasks.map((task) => toInsertRow(userId, task));
  const { data, error } = await client
    .from('tasks')
    .upsert(rows, { onConflict: 'id' })
    .select();

  if (error) throw error;
  return (data || []).map(mapTaskRow);
}

export async function clearDoneTasks(taskIds) {
  if (!Array.isArray(taskIds) || taskIds.length === 0) return;
  const client = requireClient();
  const validIds = taskIds.filter((id) => isUuid(id));
  if (validIds.length === 0) return;

  const { error } = await client.from('tasks').delete().in('id', validIds);
  if (error) throw error;
}

export async function replaceAllTasks(userId, tasks, projectId = null) {
  const client = requireClient();
  const rows = Array.isArray(tasks)
    ? tasks.map((task) => toInsertRow(userId, projectId ? { ...task, projectId } : task))
    : [];

  const { data, error } = await client.rpc('replace_user_tasks', {
    p_tasks: rows,
    p_project_id: projectId,
  });

  if (error) throw error;
  return (data || []).map(mapTaskRow);
}

export async function getNotificationPrefs(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('user_notification_prefs')
    .select('email_enabled, timezone')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return {
    emailEnabled: data ? data.email_enabled : true,
    timezone: data?.timezone || 'Asia/Dhaka',
    exists: Boolean(data),
  };
}

export async function syncUserTimezone(userId, timezone, existingPrefs = null) {
  if (!timezone) return null;
  const client = requireClient();
  const payload = {
    user_id: userId,
    timezone,
    updated_at: new Date().toISOString(),
  };
  if (!existingPrefs || !existingPrefs.exists) {
    payload.email_enabled = true;
  }

  const { data, error } = await client
    .from('user_notification_prefs')
    .upsert(payload, { onConflict: 'user_id' })
    .select('email_enabled, timezone')
    .single();

  if (error) throw error;
  return {
    emailEnabled: data.email_enabled,
    timezone: data.timezone,
  };
}

export async function setEmailNotificationsEnabled(userId, emailEnabled, timezone) {
  const client = requireClient();
  const payload = {
    user_id: userId,
    email_enabled: Boolean(emailEnabled),
    updated_at: new Date().toISOString(),
  };
  if (timezone) {
    payload.timezone = timezone;
  }

  const { data, error } = await client
    .from('user_notification_prefs')
    .upsert(payload, { onConflict: 'user_id' })
    .select('email_enabled, timezone')
    .single();

  if (error) throw error;
  return {
    emailEnabled: data.email_enabled,
    timezone: data.timezone,
  };
}

async function parseEdgeFunctionError(error, fallbackMessage) {
  if (!error) return new Error(fallbackMessage);
  try {
    if (error.context && typeof error.context.json === 'function') {
      const body = await error.context.json();
      const serverMsg = body?.error || body?.message;
      if (serverMsg) {
        return new Error(String(serverMsg));
      }
    }
  } catch {
    // Ignore JSON parse failures on non-JSON error responses.
  }
  return error instanceof Error ? error : new Error(error.message || fallbackMessage);
}

export async function notifyTaskAssigned(taskId) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('notify-task-assigned', {
    body: { taskId },
  });
  if (error) {
    throw await parseEdgeFunctionError(error, 'Failed to send assignment email.');
  }
  return data;
}

export async function notifyTaskCompleted(taskId) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('notify-task-completed', {
    body: { taskId },
  });
  if (error) {
    throw await parseEdgeFunctionError(error, 'Failed to send completion email.');
  }
  return data;
}

function advanceIsoDate(isoDate, rule) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (rule === 'daily') {
    date.setDate(date.getDate() + 1);
  } else if (rule === 'weekdays') {
    date.setDate(date.getDate() + 1);
    while (date.getDay() === 0 || date.getDay() === 6) {
      date.setDate(date.getDate() + 1);
    }
  } else if (rule === 'weekly') {
    date.setDate(date.getDate() + 7);
  } else if (rule === 'monthly') {
    const targetMonth = date.getMonth() + 1;
    const origDay = date.getDate();
    date.setDate(1);
    date.setMonth(targetMonth);
    const maxDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(origDay, maxDay));
  } else {
    return '';
  }
  const ny = date.getFullYear();
  const nm = String(date.getMonth() + 1).padStart(2, '0');
  const nd = String(date.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function computeNextRecurrenceDates(task) {
  const rule = sanitizeRecurrenceRule(task?.recurrenceRule);
  if (!rule) return null;

  const today = new Date();
  const todayISO = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  if (task.endDate) {
    const nextEnd = advanceIsoDate(task.endDate, rule);
    const nextStart = task.startDate ? advanceIsoDate(task.startDate, rule) : '';
    return {
      startDate: nextStart && nextStart <= nextEnd ? nextStart : nextStart ? nextEnd : '',
      endDate: nextEnd,
    };
  }
  if (task.startDate) {
    return {
      startDate: advanceIsoDate(task.startDate, rule),
      endDate: '',
    };
  }
  return {
    startDate: advanceIsoDate(todayISO, rule),
    endDate: '',
  };
}

export async function spawnRecurringTask(userId, task, existingTasks = []) {
  const rule = sanitizeRecurrenceRule(task?.recurrenceRule);
  if (!userId || !rule || task.recurrenceSpawnedAt) return null;
  if (task.userId && task.userId !== userId) return null;

  const nextDates = computeNextRecurrenceDates(task);
  if (!nextDates) return null;

  const normalizedTitle = (task.title || '').trim().toLowerCase();
  const alreadyExists = existingTasks.some(
    (t) =>
      t.id !== task.id &&
      t.status !== 'done' &&
      (t.projectId || null) === (task.projectId || null) &&
      (t.title || '').trim().toLowerCase() === normalizedTitle &&
      (t.endDate || '') === (nextDates.endDate || '') &&
      (t.startDate || '') === (nextDates.startDate || ''),
  );

  if (alreadyExists) {
    return null;
  }

  return createTask(userId, {
    projectId: task.projectId,
    title: task.title,
    notes: task.notes || '',
    collaboratorNote: '',
    startDate: nextDates.startDate,
    endDate: nextDates.endDate,
    priority: task.priority || 'medium',
    status: 'todo',
    position: typeof task.position === 'number' ? task.position - 500 : 1000,
    assigneeName: task.assigneeName || '',
    assigneeEmail: task.assigneeEmail || '',
    tags: Array.isArray(task.tags) ? task.tags : [],
    links: Array.isArray(task.links) ? task.links : [],
    images: [],
    bulletPoints: Array.isArray(task.bulletPoints) ? task.bulletPoints : [],
    isBlocked: false,
    blockedReason: '',
    recurrenceRule: rule,
  });
}
