import { supabase } from '../lib/supabase';

export const MAX_OWNED_PROJECTS = 3;

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export function mapProjectRow(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerEmail: (row.owner_email || '').trim().toLowerCase(),
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchProjects() {
  const client = requireClient();
  const { data, error } = await client
    .from('projects')
    .select('id, owner_id, owner_email, name, created_at, updated_at')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data || []).map(mapProjectRow);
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
    .select('id, owner_id, owner_email, name, created_at, updated_at')
    .single();

  if (error) {
    if (error.code === 'P0001' || /at most 3 projects/i.test(error.message || '')) {
      throw new Error('You can create at most 3 projects.');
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
    .select('id, owner_id, owner_email, name, created_at, updated_at')
    .single();

  if (error) throw error;
  return mapProjectRow(data);
}

export async function deleteProject(projectId) {
  const client = requireClient();
  const { error } = await client.from('projects').delete().eq('id', projectId);
  if (error) throw error;
}
