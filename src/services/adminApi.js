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
  return fetchAdminSection('users_summary', options);
}

export function fetchAdminProjects(options = {}) {
  return fetchAdminSection('projects', options);
}

export function fetchAdminActivities(options = {}) {
  return fetchAdminSection('activities', options);
}

export function fetchAdminEmails(options = {}) {
  return fetchAdminSection('emails', options);
}

export function fetchAdminStorage(options = {}) {
  return fetchAdminSection('storage', options);
}

export function fetchAdminOverview() {
  return invokeAdmin({ action: 'overview' });
}

export async function adminCreateUser({ email, password, role = 'user', autoConfirm = true }) {
  const res = await invokeAdmin({ action: 'create_user', email, password, role, autoConfirm });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
  return res;
}

export async function adminUpdateUserRole(userId, role) {
  const res = await invokeAdmin({ action: 'update_role', userId, role });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
  return res;
}

export async function adminResetUserPassword(userId, password) {
  const res = await invokeAdmin({ action: 'reset_password', userId, password });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
  return res;
}

export async function adminDeleteUser(userId) {
  const res = await invokeAdmin({ action: 'delete_user', userId });
  invalidateAdminCache(['users_summary', 'projects', 'activities']);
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
