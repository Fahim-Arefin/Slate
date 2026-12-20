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
    assigneeName: row.assignee_name ?? '',
    assigneeEmail: row.assignee_email ?? '',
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
    title: typeof task.title === 'string' ? task.title.trim() : '',
    notes: typeof task.notes === 'string' ? task.notes : '',
    collaborator_note: typeof task.collaboratorNote === 'string' ? task.collaboratorNote : '',
    start_date: toDbDate(task.startDate),
    end_date: toDbDate(task.endDate),
    priority: task.priority || 'medium',
    status: task.status || 'todo',
    position: typeof task.position === 'number' ? task.position : 0,
    assignee_name: assigneeName,
    assignee_email: assigneeEmail,
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

function toUpdatePatch(patch) {
  const updates = {
    updated_at: patch.updatedAt || new Date().toISOString(),
  };

  if ('title' in patch) {
    updates.title = typeof patch.title === 'string' ? patch.title.trim() : '';
  }
  if ('notes' in patch) {
    updates.notes = typeof patch.notes === 'string' ? patch.notes : '';
  }
  if ('collaboratorNote' in patch) {
    updates.collaborator_note =
      typeof patch.collaboratorNote === 'string' ? patch.collaboratorNote : '';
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
  if ('position' in patch && typeof patch.position === 'number') {
    updates.position = patch.position;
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
  if (patch.resetStartNotification) {
    updates.start_notified_at = null;
  }
  if (patch.resetOverdueNotification) {
    updates.overdue_notified_at = null;
    updates.overdue_notified_status = null;
  }
  if (patch.resetAssignedNotification) {
    updates.assigned_notified_at = null;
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

export async function clearDoneTasks(userId, projectId = null) {
  const client = requireClient();
  let query = client
    .from('tasks')
    .delete()
    .eq('user_id', userId)
    .eq('status', 'done');

  if (projectId) {
    query = query.eq('project_id', projectId);
  }

  const { error } = await query;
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

export async function notifyTaskAssigned(taskId) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('notify-task-assigned', {
    body: { taskId },
  });
  if (error) {
    throw error;
  }
  return data;
}

export async function notifyTaskCompleted(taskId) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('notify-task-completed', {
    body: { taskId },
  });
  if (error) {
    throw error;
  }
  return data;
}
