import { supabase } from '../lib/supabase';

export const MAX_OWNED_PROJECTS = 3;

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export const PROJECT_STATUS_VALUES = [
  'active',
  'building',
  'maintenance',
  'learning',
  'on_hold',
  'completed',
];

export function mapProjectRow(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerEmail: (row.owner_email || '').trim().toLowerCase(),
    name: row.name,
    description: typeof row.description === 'string' ? row.description : '',
    projectStatus: PROJECT_STATUS_VALUES.includes(row.project_status)
      ? row.project_status
      : 'active',
    position: typeof row.position === 'number' ? row.position : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const PROJECT_SELECT_COLUMNS =
  'id, owner_id, owner_email, name, description, project_status, position, created_at, updated_at';

export async function fetchProjects() {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .select(PROJECT_SELECT_COLUMNS)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data || []).map(mapProjectRow);
}

export async function fetchEffectiveProjectLimit(userId) {
  const client = requireClient();
  const [{ data: roleRow }, { data: settingRow }] = await Promise.all([
    userId
      ? client.from('user_roles').select('project_limit').eq('user_id', userId).maybeSingle()
      : Promise.resolve({ data: null }),
    client.from('app_settings').select('value').eq('key', 'default_project_limit').maybeSingle(),
  ]);

  const userLimit = Number(roleRow?.project_limit);
  if (Number.isInteger(userLimit) && userLimit >= 1) {
    return userLimit;
  }
  const globalLimit = Number(settingRow?.value);
  if (Number.isInteger(globalLimit) && globalLimit >= 1) {
    return globalLimit;
  }
  return MAX_OWNED_PROJECTS;
}

export async function reorderProjects(orderedProjectIds) {
  const client = requireClient();
  if (!Array.isArray(orderedProjectIds) || orderedProjectIds.length === 0) return;
  const now = new Date().toISOString();
  const results = await Promise.all(
    orderedProjectIds.map((id, idx) =>
      client.from('projects').update({ position: idx, updated_at: now }).eq('id', id),
    ),
  );
  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) throw firstErr;
}

export async function createProject(ownerId, ownerEmail, name) {
  const client = requireClient();
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName) {
    throw new Error('Please enter a project name.');
  }

  const { data, error } = await client
    .from('projects')
    .insert({
      owner_id: ownerId,
      owner_email: (ownerEmail || '').trim().toLowerCase(),
      name: cleanName,
    })
    .select(PROJECT_SELECT_COLUMNS)
    .single();

  if (error) {
    if (error.code === 'P0001' || /at most \d+ projects/i.test(error.message || '')) {
      throw new Error(error.message || 'Project limit reached.');
    }
    throw error;
  }
  return mapProjectRow(data);
}

export async function renameProject(projectId, name) {
  const client = requireClient();
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName) {
    throw new Error('Project name cannot be empty.');
  }

  const { data, error } = await client
    .from('projects')
    .update({
      name: cleanName,
      updated_at: new Date().toISOString(),
    })
    .eq('id', projectId)
    .select(PROJECT_SELECT_COLUMNS)
    .single();

  if (error) throw error;
  return mapProjectRow(data);
}

export async function updateProjectSummary(projectId, { description, projectStatus }) {
  const client = requireClient();
  const patch = { updated_at: new Date().toISOString() };
  if (description !== undefined) {
    patch.description = String(description || '').trim().slice(0, 500);
  }
  if (projectStatus !== undefined && PROJECT_STATUS_VALUES.includes(projectStatus)) {
    patch.project_status = projectStatus;
  }

  const { data, error } = await client
    .from('projects')
    .update(patch)
    .eq('id', projectId)
    .select(PROJECT_SELECT_COLUMNS)
    .single();

  if (error) throw error;
  return mapProjectRow(data);
}

export async function deleteProject(projectId) {
  const client = requireClient();
  const { error } = await client.from('projects').delete().eq('id', projectId);
  if (error) throw error;
}
