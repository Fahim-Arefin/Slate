import { supabase } from '../lib/supabase';

export const INFO_ITEM_TYPES = [
  'link',
  'credential',
  'kv',
  'command',
  'contact',
  'debug',
  'note',
];

export function sortProjectInfoItems(list = []) {
  return [...list].sort((a, b) => {
    if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
    if ((a.sortOrder ?? 0) !== (b.sortOrder ?? 0)) {
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    }
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

const INFO_SELECT_COLUMNS =
  'id, project_id, owner_id, item_type, category, title, value, secret_value, extra_note, is_shared, is_pinned, sort_order, created_at, updated_at';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export function mapProjectInfoRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    ownerId: row.owner_id,
    itemType: INFO_ITEM_TYPES.includes(row.item_type) ? row.item_type : 'kv',
    category: (row.category || 'General').trim() || 'General',
    title: row.title || '',
    value: row.value || '',
    secretValue: row.secret_value || '',
    extraNote: row.extra_note || '',
    isShared: Boolean(row.is_shared),
    isPinned: Boolean(row.is_pinned),
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchProjectInfoItems(projectId) {
  if (!projectId) return [];
  const client = requireClient();
  const { data, error } = await client
    .from('project_info_items')
    .select(INFO_SELECT_COLUMNS)
    .eq('project_id', projectId)
    .order('is_pinned', { ascending: false })
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(mapProjectInfoRow);
}

export async function fetchProjectInfoCount(projectId) {
  if (!projectId) return 0;
  const client = requireClient();
  const { count, error } = await client
    .from('project_info_items')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', projectId);

  if (error) throw error;
  return typeof count === 'number' ? count : 0;
}

export async function createProjectInfoItem({
  projectId,
  ownerId,
  itemType = 'kv',
  category = 'General',
  title,
  value = '',
  secretValue = '',
  extraNote = '',
  isShared,
  isPinned = false,
  sortOrder = 0,
}) {
  const client = requireClient();
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) {
    throw new Error('Title is required.');
  }

  const normalizedType = INFO_ITEM_TYPES.includes(itemType) ? itemType : 'kv';
  const cleanCategory = String(category || '').trim().slice(0, 40) || 'General';
  const resolvedShared =
    typeof isShared === 'boolean' ? isShared : normalizedType !== 'credential';

  const { data, error } = await client
    .from('project_info_items')
    .insert({
      project_id: projectId,
      owner_id: ownerId,
      item_type: normalizedType,
      category: cleanCategory,
      title: cleanTitle.slice(0, 120),
      value: String(value || '').slice(0, 5000),
      secret_value:
        normalizedType === 'credential' ? String(secretValue || '').slice(0, 500) : '',
      extra_note: String(extraNote || '').trim().slice(0, 500),
      is_shared: resolvedShared,
      is_pinned: Boolean(isPinned),
      sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
    })
    .select(INFO_SELECT_COLUMNS)
    .single();

  if (error) throw error;
  return mapProjectInfoRow(data);
}

export async function updateProjectInfoItem(id, patch = {}) {
  const client = requireClient();
  const dbPatch = {};

  if (patch.itemType !== undefined && INFO_ITEM_TYPES.includes(patch.itemType)) {
    dbPatch.item_type = patch.itemType;
  }
  if (patch.category !== undefined) {
    dbPatch.category = String(patch.category || '').trim().slice(0, 40) || 'General';
  }
  if (patch.title !== undefined) {
    const cleanTitle = String(patch.title || '').trim();
    if (!cleanTitle) throw new Error('Title is required.');
    dbPatch.title = cleanTitle.slice(0, 120);
  }
  if (patch.value !== undefined) {
    dbPatch.value = String(patch.value || '').slice(0, 5000);
  }
  if (patch.secretValue !== undefined) {
    dbPatch.secret_value = String(patch.secretValue || '').slice(0, 500);
  }
  if (patch.extraNote !== undefined) {
    dbPatch.extra_note = String(patch.extraNote || '').trim().slice(0, 500);
  }
  if (patch.isShared !== undefined) {
    dbPatch.is_shared = Boolean(patch.isShared);
  }
  if (patch.isPinned !== undefined) {
    dbPatch.is_pinned = Boolean(patch.isPinned);
  }
  if (patch.sortOrder !== undefined && Number.isFinite(patch.sortOrder)) {
    dbPatch.sort_order = patch.sortOrder;
  }

  const { data, error } = await client
    .from('project_info_items')
    .update(dbPatch)
    .eq('id', id)
    .select(INFO_SELECT_COLUMNS)
    .single();

  if (error) throw error;
  return mapProjectInfoRow(data);
}

export async function deleteProjectInfoItem(id) {
  const client = requireClient();
  const { error } = await client.from('project_info_items').delete().eq('id', id);
  if (error) throw error;
}

export async function reorderProjectInfoItems(projectId, orderedIds) {
  if (!projectId || !Array.isArray(orderedIds) || orderedIds.length === 0) return;
  const client = requireClient();
  const { error } = await client.rpc('reorder_project_info_items', {
    p_project_id: projectId,
    p_ordered_ids: orderedIds,
  });
  if (error) throw error;
}
