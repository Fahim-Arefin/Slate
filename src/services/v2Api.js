import { supabase } from '../lib/supabase';
import { optimizeTaskImage } from '../utils/imageOptimize';

const ATTACHMENTS_BUCKET = 'task-attachments';
const AVATARS_BUCKET = 'avatars';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

function mapSubtaskRow(row) {
  return {
    id: row.id,
    taskId: row.task_id,
    title: row.title,
    isCompleted: Boolean(row.is_completed),
    position: typeof row.position === 'number' ? row.position : 1000,
    createdAt: row.created_at,
  };
}

function mapCommentRow(row) {
  return {
    id: row.id,
    taskId: row.task_id,
    authorId: row.author_id,
    authorEmail: row.author_email,
    body: row.body,
    createdAt: row.created_at,
  };
}

// ---------- Subtasks ----------

export async function fetchSubtasksForTasks(taskIds) {
  if (!Array.isArray(taskIds) || taskIds.length === 0) {
    return {};
  }
  const client = requireSupabase();
  const uniqueIds = [...new Set(taskIds.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const { data, error } = await client
    .from('task_subtasks')
    .select('id, task_id, title, is_completed, position, created_at')
    .in('task_id', uniqueIds)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw error;

  const grouped = {};
  for (const row of data || []) {
    const mapped = mapSubtaskRow(row);
    if (!grouped[mapped.taskId]) {
      grouped[mapped.taskId] = [];
    }
    grouped[mapped.taskId].push(mapped);
  }
  return grouped;
}

export async function createSubtask(taskId, title, position = 1000) {
  const client = requireSupabase();
  const trimmed = String(title || '').trim();
  if (!trimmed) {
    throw new Error('Subtask title cannot be empty.');
  }

  const { data, error } = await client
    .from('task_subtasks')
    .insert({
      task_id: taskId,
      title: trimmed.slice(0, 200),
      position: Number.isFinite(position) ? position : 1000,
    })
    .select('id, task_id, title, is_completed, position, created_at')
    .single();

  if (error) throw error;
  return mapSubtaskRow(data);
}

export async function toggleSubtask(id, isCompleted) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('task_subtasks')
    .update({ is_completed: Boolean(isCompleted) })
    .eq('id', id)
    .select('id, task_id, title, is_completed, position, created_at')
    .single();

  if (error) throw error;
  return mapSubtaskRow(data);
}

export async function updateSubtaskTitle(id, title) {
  const client = requireSupabase();
  const trimmed = String(title || '').trim();
  if (!trimmed) {
    throw new Error('Subtask title cannot be empty.');
  }
  const { data, error } = await client
    .from('task_subtasks')
    .update({ title: trimmed.slice(0, 200) })
    .eq('id', id)
    .select('id, task_id, title, is_completed, position, created_at')
    .single();

  if (error) throw error;
  return mapSubtaskRow(data);
}

export async function reorderSubtasks(orderedSubtasks) {
  const client = requireSupabase();
  if (!Array.isArray(orderedSubtasks) || orderedSubtasks.length === 0) return [];
  const results = await Promise.all(
    orderedSubtasks.map((sub, idx) =>
      client
        .from('task_subtasks')
        .update({ position: (idx + 1) * 1000 })
        .eq('id', sub.id)
        .select('id, task_id, title, is_completed, position, created_at')
        .single(),
    ),
  );
  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) throw firstErr;
  return results.map((r) => mapSubtaskRow(r.data));
}

export async function deleteSubtask(id) {
  const client = requireSupabase();
  const { error } = await client.from('task_subtasks').delete().eq('id', id);
  if (error) throw error;
  return true;
}

// ---------- Comments ----------

export async function fetchComments(taskId) {
  if (!taskId) return [];
  const client = requireSupabase();
  const { data, error } = await client
    .from('task_comments')
    .select('id, task_id, author_id, author_email, body, created_at')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data || []).map(mapCommentRow);
}

export async function fetchCommentCountsForTasks(taskIds) {
  if (!Array.isArray(taskIds) || taskIds.length === 0) {
    return {};
  }
  const client = requireSupabase();
  const uniqueIds = [...new Set(taskIds.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const { data, error } = await client
    .from('task_comments')
    .select('id, task_id')
    .in('task_id', uniqueIds);

  if (error) throw error;

  const counts = {};
  for (const row of data || []) {
    if (row.task_id) {
      counts[row.task_id] = (counts[row.task_id] || 0) + 1;
    }
  }
  return counts;
}

export async function addComment(taskId, body) {
  const client = requireSupabase();
  const trimmed = String(body || '').trim();
  if (!trimmed) {
    throw new Error('Comment cannot be empty.');
  }

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData?.user) {
    throw new Error('You must be signed in to post a comment.');
  }

  const { data, error } = await client
    .from('task_comments')
    .insert({
      task_id: taskId,
      author_id: userData.user.id,
      author_email: (userData.user.email || '').toLowerCase(),
      body: trimmed.slice(0, 2000),
    })
    .select('id, task_id, author_id, author_email, body, created_at')
    .single();

  if (error) throw error;
  return mapCommentRow(data);
}

export async function deleteComment(id) {
  const client = requireSupabase();
  const { error } = await client.from('task_comments').delete().eq('id', id);
  if (error) throw error;
  return true;
}

// ---------- Notifications ----------

export async function fetchNotifications(limit = 40) {
  const client = requireSupabase();
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 40));
  const { data, error } = await client
    .from('notifications')
    .select('id, user_id, type, task_id, actor_email, message, target_tab, target_section, read_at, created_at')
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id) {
  const client = requireSupabase();
  const now = new Date().toISOString();
  const { data, error } = await client
    .from('notifications')
    .update({ read_at: now })
    .eq('id', id)
    .select('id, user_id, type, task_id, actor_email, message, target_tab, target_section, read_at, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function markAllNotificationsRead() {
  const client = requireSupabase();
  const now = new Date().toISOString();
  const { error } = await client
    .from('notifications')
    .update({ read_at: now })
    .is('read_at', null);

  if (error) throw error;
  return true;
}

// ---------- Templates ----------

export async function fetchTemplates() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('task_templates')
    .select('id, user_id, name, title, notes, priority, tags, checklist, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createTemplate(payload) {
  const client = requireSupabase();
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData?.user) {
    throw new Error('You must be signed in to create a template.');
  }

  const name = String(payload?.name || payload?.title || '').trim().slice(0, 80);
  const title = String(payload?.title || name).trim().slice(0, 200);
  if (!name || !title) {
    throw new Error('Template name and title are required.');
  }

  const priority = ['low', 'medium', 'high'].includes(payload?.priority)
    ? payload.priority
    : 'medium';

  const tags = Array.isArray(payload?.tags)
    ? payload.tags
        .map((t) => String(t || '').trim())
        .filter(Boolean)
        .slice(0, 8)
    : [];

  const checklist = Array.isArray(payload?.checklist)
    ? payload.checklist
        .map((item) => String(item || '').trim())
        .filter(Boolean)
        .slice(0, 20)
    : [];

  const notes = String(payload?.notes || '').trim().slice(0, 5000);

  const { data, error } = await client
    .from('task_templates')
    .insert({
      user_id: userData.user.id,
      name,
      title,
      notes,
      priority,
      tags,
      checklist,
    })
    .select('id, user_id, name, title, notes, priority, tags, checklist, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function deleteTemplate(id) {
  const client = requireSupabase();
  const { error } = await client.from('task_templates').delete().eq('id', id);
  if (error) throw error;
  return true;
}

// ---------- Task Images (private task-attachments bucket) ----------

export async function uploadTaskImage(taskId, file) {
  const client = requireSupabase();
  if (!taskId) {
    throw new Error('Task ID is required to upload an image.');
  }

  const optimized = await optimizeTaskImage(file);
  const ext = optimized.type === 'image/jpeg' ? 'jpg' : 'webp';
  const safeName =
    (file?.name || 'image')
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'image';

  const path = `${taskId}/${Date.now()}-${safeName}.${ext}`;

  const { error } = await client.storage.from(ATTACHMENTS_BUCKET).upload(path, optimized, {
    contentType: optimized.type,
    cacheControl: '3600',
    upsert: false,
  });

  if (error) throw error;

  return {
    path,
    name: file?.name || optimized.name,
    size: optimized.size,
  };
}

export async function getTaskImageUrls(paths) {
  const validPaths = Array.isArray(paths)
    ? [...new Set(paths.filter((p) => typeof p === 'string' && p.trim().length > 0))]
    : [];

  if (validPaths.length === 0) {
    return {};
  }

  const client = requireSupabase();
  const { data, error } = await client.storage
    .from(ATTACHMENTS_BUCKET)
    .createSignedUrls(validPaths, 3600);

  if (error) throw error;

  const urlMap = {};
  for (const item of data || []) {
    if (item?.path && item?.signedUrl && !item.error) {
      urlMap[item.path] = item.signedUrl;
    }
  }
  return urlMap;
}

export async function deleteTaskImages(paths) {
  const validPaths = Array.isArray(paths)
    ? [...new Set(paths.filter((p) => typeof p === 'string' && p.trim().length > 0))]
    : [];

  if (validPaths.length === 0) {
    return true;
  }

  const client = requireSupabase();
  const { error } = await client.storage.from(ATTACHMENTS_BUCKET).remove(validPaths);
  if (error) throw error;
  return true;
}

// ---------- User Profiles & Avatars (public avatars bucket) ----------

export async function fetchUserProfiles() {
  const client = requireSupabase();
  const { data, error } = await client
    .from('user_profiles')
    .select('user_id, email, avatar_url');

  if (error) throw error;

  const avatarMap = {};
  for (const row of data || []) {
    const emailKey = String(row?.email || '').trim().toLowerCase();
    if (emailKey && row?.avatar_url) {
      avatarMap[emailKey] = row.avatar_url;
    }
  }
  return avatarMap;
}

export async function uploadUserAvatar(userId, email, file) {
  const client = requireSupabase();
  if (!userId) {
    throw new Error('User ID is required to upload an avatar.');
  }
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error('Email is required to update user profile.');
  }

  const optimized = await optimizeTaskImage(file, { maxDim: 256, quality: 0.85 });
  const path = `${userId}/avatar.webp`;

  const { error: uploadError } = await client.storage
    .from(AVATARS_BUCKET)
    .upload(path, optimized, {
      upsert: true,
      contentType: optimized.type,
    });

  if (uploadError) throw uploadError;

  const { data: publicUrlData } = client.storage
    .from(AVATARS_BUCKET)
    .getPublicUrl(path);

  const publicUrl = publicUrlData?.publicUrl;
  if (!publicUrl) {
    throw new Error('Failed to resolve public avatar URL.');
  }

  const url = `${publicUrl}?t=${Date.now()}`;

  const { error: upsertError } = await client
    .from('user_profiles')
    .upsert(
      {
        user_id: userId,
        email: normalizedEmail,
        avatar_url: url,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

  if (upsertError) throw upsertError;
  return url;
}

export async function removeUserAvatar(userId, email) {
  const client = requireSupabase();
  if (!userId) {
    throw new Error('User ID is required to remove an avatar.');
  }

  const path = `${userId}/avatar.webp`;
  try {
    await client.storage.from(AVATARS_BUCKET).remove([path]);
  } catch {
    // Best-effort storage cleanup
  }

  const updatePayload = {
    avatar_url: null,
    updated_at: new Date().toISOString(),
  };
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (normalizedEmail) {
    updatePayload.email = normalizedEmail;
  }

  const { error } = await client
    .from('user_profiles')
    .update(updatePayload)
    .eq('user_id', userId);

  if (error) throw error;
  return true;
}
