import { supabase } from '../lib/supabase';
import {
  ADMIN_CACHE_PREFIX,
  ADMIN_SECTIONS,
  buildAdminCacheKey,
  getCacheEntryStatus,
  sliceOverviewPayload,
} from '../utils/adminTelemetry.js';

const memoryCache = new Map();
const inflightRequests = new Map();
let activeUserId = null;
let overviewPromise = null;

function getSessionStorage() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore blocked storage.
  }
  return null;
}

function normalizeUserId(userId) {
  return typeof userId === 'string' && userId.trim() ? userId.trim() : null;
}

export function getActiveAdminUserId() {
  return activeUserId;
}

export function setActiveAdminUserId(userId) {
  const nextUserId = normalizeUserId(userId);
  if (activeUserId && activeUserId !== nextUserId) {
    clearAdminCache(activeUserId);
  }
  activeUserId = nextUserId;
  return activeUserId;
}

export function clearAdminCache(userId = null) {
  const cleanUser = normalizeUserId(userId);
  const storage = getSessionStorage();

  if (cleanUser) {
    for (const section of ADMIN_SECTIONS) {
      const key = buildAdminCacheKey(cleanUser, section);
      if (!key) continue;
      memoryCache.delete(key);
      try {
        storage?.removeItem(key);
      } catch {
        // Ignore storage errors.
      }
    }
    return;
  }

  memoryCache.clear();
  if (storage) {
    try {
      const keysToRemove = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && key.startsWith(`${ADMIN_CACHE_PREFIX}:`)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    } catch {
      // Ignore storage errors.
    }
  }
}

export function invalidateAdminCache(sections = ADMIN_SECTIONS, userId = activeUserId) {
  const targetSections = Array.isArray(sections) && sections.length > 0 ? sections : ADMIN_SECTIONS;
  const cleanUser = normalizeUserId(userId);
  const storage = getSessionStorage();

  if (cleanUser) {
    for (const section of targetSections) {
      const key = buildAdminCacheKey(cleanUser, section);
      if (!key) continue;
      memoryCache.delete(key);
      try {
        storage?.removeItem(key);
      } catch {
        // Ignore storage errors.
      }
    }
    return;
  }

  for (const key of Array.from(memoryCache.keys())) {
    if (targetSections.some((section) => key.endsWith(`:${section}`))) {
      memoryCache.delete(key);
    }
  }

  if (storage) {
    try {
      const keysToRemove = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (
          key &&
          key.startsWith(`${ADMIN_CACHE_PREFIX}:`) &&
          targetSections.some((section) => key.endsWith(`:${section}`))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    } catch {
      // Ignore storage errors.
    }
  }
}

export function getCachedAdminSection(section, userId = activeUserId) {
  const resolvedUserId = normalizeUserId(userId);
  const key = buildAdminCacheKey(resolvedUserId, section);
  if (!key) return null;

  let entry = memoryCache.get(key) || null;
  if (!entry) {
    const storage = getSessionStorage();
    if (storage) {
      try {
        const raw = storage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.data && typeof parsed.updatedAt === 'number') {
            entry = parsed;
            memoryCache.set(key, entry);
          }
        }
      } catch {
        // Ignore malformed storage entries.
      }
    }
  }

  const status = getCacheEntryStatus(entry);
  if (status === 'miss') {
    memoryCache.delete(key);
    return null;
  }

  return {
    data: entry.data,
    updatedAt: entry.updatedAt,
    status,
  };
}

function writeCacheEntry(section, data, userId = activeUserId) {
  if (!data || typeof data !== 'object' || data.error) return;
  const resolvedUserId = normalizeUserId(userId);
  const key = buildAdminCacheKey(resolvedUserId, section);
  if (!key) return;

  const entry = {
    data,
    updatedAt: Date.now(),
  };
  memoryCache.set(key, entry);

  const storage = getSessionStorage();
  if (storage) {
    try {
      storage.setItem(key, JSON.stringify(entry));
    } catch {
      // Ignore quota / private-browsing storage errors.
    }
  }
}

if (typeof supabase?.auth?.onAuthStateChange === 'function') {
  supabase.auth.onAuthStateChange((event, session) => {
    const nextUserId = normalizeUserId(session?.user?.id);
    if (event === 'SIGNED_OUT' || !nextUserId) {
      clearAdminCache();
      activeUserId = null;
      overviewPromise = null;
      return;
    }
    if (activeUserId && activeUserId !== nextUserId) {
      clearAdminCache(activeUserId);
      overviewPromise = null;
    }
    activeUserId = nextUserId;
  });
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  return supabase;
}

export async function fetchMyRole(userId) {
  setActiveAdminUserId(userId);
  const client = requireClient();
  const { data, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) return 'user';
  return data?.role || 'user';
}

export async function logClientActivity(action, entityType = 'auth', entityId = null, details = {}) {
  try {
    if (!supabase) return;
    await supabase.rpc('log_client_activity', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId,
      p_details: details && typeof details === 'object' ? details : {},
    });
  } catch {
    // Non-blocking audit logging — never break user flows.
  }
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

async function fetchOverviewFallbackSlice(section, resolvedUserId) {
  if (!overviewPromise) {
    overviewPromise = invokeAdmin({ action: 'overview' }).finally(() => {
      overviewPromise = null;
    });
  }
  const overview = await overviewPromise;
  const sliced = sliceOverviewPayload(overview);
  const cacheUserId = resolvedUserId || normalizeUserId(overview?.currentUser?.id) || activeUserId;
  if (cacheUserId) {
    if (!activeUserId) activeUserId = cacheUserId;
    for (const [sliceKey, slicePayload] of Object.entries(sliced)) {
      writeCacheEntry(sliceKey, slicePayload, cacheUserId);
    }
  }
  if (!sliced[section]) {
    throw new Error(`Telemetry section "${section}" was missing from overview response.`);
  }
  return sliced[section];
}

async function fetchRpcWithFallback(section, rpcName, fallbackFn, { force = false, userId } = {}) {
  const resolvedUserId = normalizeUserId(userId) || activeUserId;
  if (!force) {
    const cached = getCachedAdminSection(section, resolvedUserId);
    if (cached?.status === 'fresh') {
      return cached.data;
    }
  }

  const inflightKey = `${resolvedUserId || 'anon'}:${section}`;
  if (!force && inflightRequests.has(inflightKey)) {
    return inflightRequests.get(inflightKey);
  }

  const requestPromise = (async () => {
    const client = requireClient();
    const { data, error } = await client.rpc(rpcName);
    let payload = null;
    if (!error && data && typeof data === 'object' && !data.error) {
      payload = data;
    } else if (fallbackFn) {
      payload = await fallbackFn();
    } else {
      throw new Error(error?.message || `Failed to load ${section}.`);
    }

    const cacheUserId = resolvedUserId || normalizeUserId(payload?.currentUser?.id) || activeUserId;
    if (cacheUserId) {
      if (!activeUserId) activeUserId = cacheUserId;
      writeCacheEntry(section, payload, cacheUserId);
    }
    return payload;
  })().finally(() => {
    if (inflightRequests.get(inflightKey) === requestPromise) {
      inflightRequests.delete(inflightKey);
    }
  });

  inflightRequests.set(inflightKey, requestPromise);
  return requestPromise;
}

async function fetchEmailsDirectFallback() {
  const client = requireClient();
  const todayStartUTC = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
  const [{ data: logs, error: logsErr }, { data: todayRows, error: todayErr }] = await Promise.all([
    client
      .from('email_logs')
      .select('id, provider, kind, recipient_email, subject, status, error_message, created_at')
      .order('created_at', { ascending: false })
      .limit(80),
    client
      .from('email_logs')
      .select('id, status')
      .gte('created_at', todayStartUTC),
  ]);

  if (logsErr || todayErr) {
    throw new Error(logsErr?.message || todayErr?.message || 'Failed to load email telemetry.');
  }

  const sentToday = (todayRows || []).filter((r) => r.status === 'sent').length;
  const failedToday = (todayRows || []).filter((r) => r.status === 'failed').length;
  const dailyLimit = 300;
  return {
    currentUser: null,
    emailStats: {
      provider: 'brevo',
      planType: 'free',
      source: 'slate_logs',
      dailyLimit,
      sentToday,
      remainingToday: Math.max(0, dailyLimit - sentToday),
      slateSentToday: sentToday,
      failedToday,
      resetsAt: '00:00 UTC',
    },
    emailLogs: logs || [],
  };
}

async function fetchAdminSection(section, { force = false, userId } = {}) {
  const resolvedUserId = normalizeUserId(userId) || activeUserId;

  if (!force) {
    const cached = getCachedAdminSection(section, resolvedUserId);
    if (cached?.status === 'fresh') {
      return cached.data;
    }
  }

  const inflightKey = `${resolvedUserId || 'anon'}:${section}`;
  if (!force && inflightRequests.has(inflightKey)) {
    return inflightRequests.get(inflightKey);
  }

  const requestPromise = (async () => {
    try {
      const data = await invokeAdmin({ action: section });
      const cacheUserId = resolvedUserId || normalizeUserId(data?.currentUser?.id) || activeUserId;
      if (cacheUserId) {
        if (!activeUserId) activeUserId = cacheUserId;
        writeCacheEntry(section, data, cacheUserId);
      }
      return data;
    } catch (err) {
      const msg = String(err?.message || '');
      if (section === 'emails') {
        try {
          const fallback = await fetchEmailsDirectFallback();
          const cacheUserId = resolvedUserId || activeUserId;
          if (cacheUserId) writeCacheEntry(section, fallback, cacheUserId);
          return fallback;
        } catch {
          throw err;
        }
      }
      if (section !== 'storage' && /unknown action/i.test(msg)) {
        return fetchOverviewFallbackSlice(section, resolvedUserId);
      }
      throw err;
    }
  })().finally(() => {
    if (inflightRequests.get(inflightKey) === requestPromise) {
      inflightRequests.delete(inflightKey);
    }
  });

  inflightRequests.set(inflightKey, requestPromise);
  return requestPromise;
}

export function fetchAdminUsersSummary(options = {}) {
  return fetchRpcWithFallback(
    'users_summary',
    'admin_get_users_enriched',
    () => invokeAdmin({ action: 'users_summary' }),
    options,
  );
}

export function fetchAdminProjects(options = {}) {
  return fetchRpcWithFallback(
    'projects',
    'admin_get_projects_enriched',
    () => invokeAdmin({ action: 'projects' }),
    options,
  );
}

export function fetchAdminStorage(options = {}) {
  return fetchRpcWithFallback(
    'storage',
    'admin_get_storage_details',
    () => invokeAdmin({ action: 'storage' }),
    options,
  );
}

export function fetchAdminActivities(options = {}) {
  return fetchAdminSection('activities', options);
}

export function fetchAdminEmails(options = {}) {
  return fetchAdminSection('emails', options);
}

export function fetchAdminOverview() {
  return invokeAdmin({ action: 'overview' });
}

function buildActivitiesFilterQuery(client, filters = {}, { selectCols, countOption } = {}) {
  const {
    roleFilter = 'all',
    currentUserId = null,
    userEmail = '',
    userScope = 'actor',
    category = 'all',
    actionFilter = 'all',
    projectId = 'all',
    dateFrom = '',
    dateTo = '',
    search = '',
  } = filters;

  let query = client
    .from('activity_logs')
    .select(
      selectCols ||
        'id, actor_id, actor_email, actor_role, action, entity_type, entity_id, project_id, target_email, category, details, created_at',
      countOption ? { count: countOption } : undefined,
    )
    .order('created_at', { ascending: false });

  if (roleFilter === 'my' && currentUserId) {
    query = query.eq('actor_id', currentUserId);
  } else if (roleFilter === 'super_admin' || roleFilter === 'admin' || roleFilter === 'viewer') {
    query = query.eq('actor_role', roleFilter);
  } else if (roleFilter === 'users') {
    query = query.eq('actor_role', 'user');
  }

  const cleanUser = String(userEmail || '').trim().toLowerCase();
  if (cleanUser && cleanUser !== 'all') {
    const escaped = cleanUser.replace(/[,()]/g, '');
    if (userScope === 'both') {
      query = query.or(`actor_email.ilike.%${escaped}%,target_email.ilike.%${escaped}%`);
    } else {
      query = query.ilike('actor_email', escaped);
    }
  }

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  if (actionFilter && actionFilter !== 'all') {
    query = query.eq('action', actionFilter);
  }

  if (projectId && projectId !== 'all') {
    query = query.eq('project_id', projectId);
  }

  if (dateFrom) {
    query = query.gte('created_at', `${dateFrom}T00:00:00.000Z`);
  }
  if (dateTo) {
    query = query.lte('created_at', `${dateTo}T23:59:59.999Z`);
  }

  const q = String(search || '').trim().replace(/[,()]/g, '');
  if (q) {
    query = query.or(
      `actor_email.ilike.%${q}%,target_email.ilike.%${q}%,action.ilike.%${q}%,entity_type.ilike.%${q}%`,
    );
  }

  return query;
}

export async function fetchAdminActivitiesQuery(filters = {}) {
  const client = requireClient();
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(200, Math.max(10, Number(filters.pageSize) || 50));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await buildActivitiesFilterQuery(client, filters, {
    countOption: 'exact',
  }).range(from, to);

  if (error) {
    throw new Error(error.message || 'Failed to load activity logs.');
  }

  return {
    rows: data || [],
    total: typeof count === 'number' ? count : (data || []).length,
    page,
    pageSize,
  };
}

export async function fetchAdminActivitiesExport(filters = {}) {
  const client = requireClient();
  const { data, error } = await buildActivitiesFilterQuery(client, filters).limit(5000);
  if (error) {
    throw new Error(error.message || 'Failed to export activity logs.');
  }
  return data || [];
}

export async function fetchAdminActivityStats() {
  const client = requireClient();
  const [{ count, error: cntErr }, { data: oldestRow, error: oldErr }] = await Promise.all([
    client.from('activity_logs').select('id', { count: 'exact', head: true }),
    client
      .from('activity_logs')
      .select('created_at')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  if (cntErr || oldErr) return { totalCount: 0, oldestAt: null };
  return {
    totalCount: typeof count === 'number' ? count : 0,
    oldestAt: oldestRow?.created_at || null,
  };
}

function buildEmailsFilterQuery(client, filters = {}, { countOption } = {}) {
  const {
    recipient = 'all',
    kind = 'all',
    status = 'all',
    dateFrom = '',
    dateTo = '',
    search = '',
  } = filters;

  let query = client
    .from('email_logs')
    .select(
      'id, provider, kind, recipient_email, subject, status, error_message, created_at',
      countOption ? { count: countOption } : undefined,
    )
    .order('created_at', { ascending: false });

  const cleanRecipient = String(recipient || '').trim().toLowerCase();
  if (cleanRecipient && cleanRecipient !== 'all') {
    query = query.ilike('recipient_email', cleanRecipient);
  }
  if (kind && kind !== 'all') {
    query = query.eq('kind', kind);
  }
  if (status && status !== 'all') {
    query = query.eq('status', status);
  }
  if (dateFrom) {
    query = query.gte('created_at', `${dateFrom}T00:00:00.000Z`);
  }
  if (dateTo) {
    query = query.lte('created_at', `${dateTo}T23:59:59.999Z`);
  }
  const q = String(search || '').trim().replace(/[,()]/g, '');
  if (q) {
    query = query.or(`recipient_email.ilike.%${q}%,subject.ilike.%${q}%,kind.ilike.%${q}%`);
  }

  return query;
}

export async function fetchAdminEmailsQuery(filters = {}) {
  const client = requireClient();
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(200, Math.max(10, Number(filters.pageSize) || 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error, count } = await buildEmailsFilterQuery(client, filters, {
    countOption: 'exact',
  }).range(from, to);

  if (error) {
    throw new Error(error.message || 'Failed to load email logs.');
  }

  return {
    rows: data || [],
    total: typeof count === 'number' ? count : (data || []).length,
    page,
    pageSize,
  };
}

export async function fetchAdminEmailsExport(filters = {}) {
  const client = requireClient();
  const { data, error } = await buildEmailsFilterQuery(client, filters).limit(5000);
  if (error) {
    throw new Error(error.message || 'Failed to export email logs.');
  }
  return data || [];
}

export async function adminCreateUser({ email, password, role = 'user', autoConfirm = true }) {
  try {
    const res = await invokeAdmin({ action: 'create_user', email, password, role, autoConfirm });
    invalidateAdminCache(['users_summary', 'projects', 'activities']);
    return res;
  } catch (err) {
    const msg = String(err?.message || '');
    if (role === 'viewer' && /invalid role|super admin/i.test(msg)) {
      throw new Error(
        'Creating a Viewer account directly requires deploying the updated admin-api Edge Function. Tip: create the account as User and then switch its role to Viewer right away!',
      );
    }
    throw err;
  }
}

export async function adminUpdateUserRole(userId, role) {
  try {
    const res = await invokeAdmin({ action: 'update_role', userId, role });
    invalidateAdminCache(['users_summary', 'projects', 'activities']);
    return res;
  } catch (err) {
    const msg = String(err?.message || '');
    if (/invalid role|super admin/i.test(msg)) {
      const client = requireClient();
      const { data, error } = await client.rpc('admin_set_user_role', {
        p_target_user_id: userId,
        p_next_role: role,
      });
      if (error) throw new Error(error.message || msg);
      invalidateAdminCache(['users_summary', 'projects', 'activities']);
      return data;
    }
    throw err;
  }
}

export async function adminResetUserPassword(userId, password) {
  const res = await invokeAdmin({ action: 'reset_password', userId, password });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
  return res;
}

export async function adminDeleteUser(userId) {
  const res = await invokeAdmin({ action: 'delete_user', userId });
  invalidateAdminCache(['users_summary', 'projects', 'activities', 'storage']);
  return res;
}

export async function adminBanUser(userId, reason = '') {
  const res = await invokeAdmin({ action: 'ban_user', userId, reason });
  invalidateAdminCache(['users_summary', 'activities', 'emails']);
  return res;
}

export async function adminUnbanUser(userId) {
  const res = await invokeAdmin({ action: 'unban_user', userId });
  invalidateAdminCache(['users_summary', 'activities']);
  return res;
}

export async function adminUpdateGlobalProjectLimit(limit) {
  const res = await invokeAdmin({ action: 'update_project_limit', scope: 'global', limit });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
  return res;
}

export async function adminUpdateUserProjectLimit(userId, limit) {
  const res = await invokeAdmin({ action: 'update_project_limit', scope: 'user', userId, limit });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
  return res;
}

export async function adminPruneActivities(olderThanDays) {
  const client = requireClient();
  const { data, error } = await client.rpc('admin_prune_activity_logs', {
    p_older_than_days: Number(olderThanDays),
  });
  if (error) {
    throw new Error(error.message || 'Failed to prune activity logs.');
  }
  invalidateAdminCache(['activities']);
  return data;
}

export async function adminDeleteStorageFiles(bucketId, paths) {
  try {
    const res = await invokeAdmin({ action: 'delete_storage_files', bucketId, paths });
    invalidateAdminCache(['storage', 'users_summary', 'activities']);
    return res;
  } catch (err) {
    const msg = String(err?.message || '');
    if (/unknown action/i.test(msg)) {
      const client = requireClient();
      const { data, error } = await client.storage.from(bucketId).remove(paths);
      if (error) throw new Error(error.message || 'Failed to delete storage files.');
      invalidateAdminCache(['storage', 'users_summary']);
      return { ok: true, deletedCount: Array.isArray(data) ? data.length : paths.length };
    }
    throw err;
  }
}

export async function adminCreateSignedStorageUrl(bucketId, path) {
  const client = requireClient();
  if (bucketId === 'avatars') {
    const { data } = client.storage.from(bucketId).getPublicUrl(path);
    return data?.publicUrl || '';
  }
  const { data, error } = await client.storage.from(bucketId).createSignedUrl(path, 60);
  if (error) {
    throw new Error(error.message || 'Could not generate preview URL.');
  }
  return data?.signedUrl || '';
}

export async function adminSendTestEmail(recipientEmail) {
  try {
    const res = await invokeAdmin({ action: 'send_test_email', recipientEmail });
    invalidateAdminCache(['emails', 'activities']);
    return res;
  } catch (err) {
    const msg = String(err?.message || '');
    if (/unknown action/i.test(msg)) {
      throw new Error(
        'Test email is coded in admin-api and will activate once you deploy the Edge Function.',
      );
    }
    throw err;
  }
}

export async function adminRetryEmail(emailLogId) {
  try {
    const res = await invokeAdmin({ action: 'retry_email', emailLogId });
    invalidateAdminCache(['emails', 'activities']);
    return res;
  } catch (err) {
    const msg = String(err?.message || '');
    if (/unknown action/i.test(msg)) {
      throw new Error(
        'Retry email is coded in admin-api and will activate once you deploy the Edge Function.',
      );
    }
    throw err;
  }
}

export async function adminSignOutOtherSessions() {
  const client = requireClient();
  const { error } = await client.auth.signOut({ scope: 'others' });
  if (error) {
    throw new Error(error.message || 'Could not revoke other sessions.');
  }
  return { ok: true };
}
