import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

function fromRow(row) {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

export async function fetchCollaborators() {
  const client = requireClient();
  const { data, error } = await client
    .from('collaborators')
    .select('id, owner_id, name, email, created_at')
    .order('name', { ascending: true });

  if (error) throw error;
  return (data || []).map(fromRow);
}

export async function addCollaborator(ownerId, { name, email }) {
  const client = requireClient();
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  const { data, error } = await client
    .from('collaborators')
    .insert({
      owner_id: ownerId,
      name: cleanName,
      email: cleanEmail,
    })
    .select('id, owner_id, name, email, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('A collaborator with that email is already added.');
    }
    throw error;
  }
  return fromRow(data);
}

export async function deleteCollaborator(id) {
  const client = requireClient();
  const { error } = await client.from('collaborators').delete().eq('id', id);
  if (error) throw error;
}
