import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export async function fetchMyRole(userId) {
  const client = requireClient();
  const { data, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) return 'user';
  return data?.role || 'user';
}

async function invokeAdmin(body) {
  const client = requireClient();
  const { data, error } = await client.functions.invoke('admin-api', { body });
  if (error) {
    let errMsg = error.message || 'Admin request failed.';
    try {
      const errBody = await error.context?.json?.();
      if (errBody?.error) errMsg = errBody.error;
    } catch {
      /* ignore */
    }
    throw new Error(errMsg);
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

export function fetchAdminOverview() {
  return invokeAdmin({ action: 'overview' });
}

export function adminCreateUser({ email, password, role = 'user', autoConfirm = true }) {
  return invokeAdmin({ action: 'create_user', email, password, role, autoConfirm });
}

export function adminUpdateUserRole(userId, role) {
  return invokeAdmin({ action: 'update_role', userId, role });
}

export function adminResetUserPassword(userId, password) {
  return invokeAdmin({ action: 'reset_password', userId, password });
}

export function adminDeleteUser(userId) {
  return invokeAdmin({ action: 'delete_user', userId });
}
