export const BYTES_PER_KB = 1024;
export const BYTES_PER_MB = 1_048_576; // 1024 * 1024
export const FREE_TIER_LIMIT_MB = 1024; // 1 GB = 1,024 MB
export const FREE_TIER_LIMIT_BYTES = 1_073_741_824; // 1024 * 1024 * 1024

export const ADMIN_CACHE_PREFIX = 'slate-admin-cache:v1';
export const FRESH_TTL_MS = 60_000;
export const ADMIN_SECTIONS = [
  'users_summary',
  'projects',
  'activities',
  'emails',
  'storage',
];

function toFiniteNonNegative(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

export function computeBucketUsage(usedBytes) {
  const cleanBytes = toFiniteNonNegative(usedBytes);
  const usedMb = cleanBytes / BYTES_PER_MB;
  const pctOfLimit = Math.min(
    100,
    Math.round((cleanBytes / FREE_TIER_LIMIT_BYTES) * 10000) / 100,
  );
  return {
    usedBytes: cleanBytes,
    usedMb,
    pctOfLimit,
  };
}

export function computeStorageStats({
  buckets = [],
  totalBuckets,
  totalFiles,
  usedBytes,
  truncated = false,
  source = 'supabase_live',
} = {}) {
  const safeBuckets = Array.isArray(buckets) ? buckets : [];
  const computedUsedBytes =
    usedBytes !== undefined && usedBytes !== null
      ? toFiniteNonNegative(usedBytes)
      : safeBuckets.reduce((sum, b) => sum + toFiniteNonNegative(b?.usedBytes), 0);
  const computedTotalFiles =
    totalFiles !== undefined && totalFiles !== null
      ? toFiniteNonNegative(totalFiles)
      : safeBuckets.reduce((sum, b) => sum + toFiniteNonNegative(b?.fileCount), 0);
  const computedTotalBuckets =
    totalBuckets !== undefined && totalBuckets !== null
      ? toFiniteNonNegative(totalBuckets)
      : safeBuckets.length;

  const remainingBytes = Math.max(0, FREE_TIER_LIMIT_BYTES - computedUsedBytes);
  const usedMb = computedUsedBytes / BYTES_PER_MB;
  const remainingMb = remainingBytes / BYTES_PER_MB;
  const usagePct = Math.min(
    100,
    Math.round((computedUsedBytes / FREE_TIER_LIMIT_BYTES) * 1000) / 10,
  );

  return {
    source,
    limitBytes: FREE_TIER_LIMIT_BYTES,
    limitMb: FREE_TIER_LIMIT_MB,
    usedBytes: computedUsedBytes,
    usedMb,
    remainingBytes,
    remainingMb,
    usagePct,
    totalBuckets: computedTotalBuckets,
    totalFiles: computedTotalFiles,
    truncated: Boolean(truncated),
  };
}

export function formatStorageSize(bytes) {
  const cleanBytes = toFiniteNonNegative(bytes);
  if (cleanBytes === 0) return '0 B';
  if (cleanBytes < BYTES_PER_KB) {
    return `${Math.round(cleanBytes)} B`;
  }
  if (cleanBytes < BYTES_PER_MB) {
    const kb = cleanBytes / BYTES_PER_KB;
    const formatted = Number.isInteger(kb) ? String(kb) : kb.toFixed(1).replace(/\.0$/, '');
    return `${formatted} KB`;
  }
  const mb = cleanBytes / BYTES_PER_MB;
  if (mb >= 100) {
    return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(mb)} MB`;
  }
  if (mb >= 10) {
    return `${mb.toFixed(1)} MB`;
  }
  return `${mb.toFixed(2).replace(/0$/, '')} MB`;
}

export function formatStorageMbValue(bytes) {
  const cleanBytes = toFiniteNonNegative(bytes);
  if (cleanBytes === 0) return '0';
  const mb = cleanBytes / BYTES_PER_MB;
  if (mb < 1) {
    const rounded = Math.max(0.01, Math.round(mb * 100) / 100);
    return rounded.toFixed(2);
  }
  if (mb >= 100) {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(mb);
  }
  return mb.toFixed(1);
}

export function buildAdminCacheKey(userId, section) {
  const cleanUser = typeof userId === 'string' ? userId.trim() : '';
  const cleanSection = typeof section === 'string' ? section.trim() : '';
  if (!cleanUser || !cleanSection) return null;
  return `${ADMIN_CACHE_PREFIX}:${cleanUser}:${cleanSection}`;
}

export function isCacheEntryFresh(entry, now = Date.now(), ttlMs = FRESH_TTL_MS) {
  if (!entry || entry.data === null || entry.data === undefined) return false;
  if (typeof entry.updatedAt !== 'number' || !Number.isFinite(entry.updatedAt)) return false;
  const age = now - entry.updatedAt;
  return age >= 0 && age <= ttlMs;
}

export function getCacheEntryStatus(entry, now = Date.now(), ttlMs = FRESH_TTL_MS) {
  if (!entry || entry.data === null || entry.data === undefined) return 'miss';
  if (typeof entry.updatedAt !== 'number' || !Number.isFinite(entry.updatedAt)) return 'miss';
  return isCacheEntryFresh(entry, now, ttlMs) ? 'fresh' : 'stale';
}

export function sliceOverviewPayload(overview) {
  if (!overview || typeof overview !== 'object') return {};
  const currentUser = overview.currentUser || null;
  const slices = {};

  if (overview.summary || Array.isArray(overview.users)) {
    slices.users_summary = {
      currentUser,
      summary: overview.summary || null,
      users: Array.isArray(overview.users) ? overview.users : [],
    };
  }

  if (Array.isArray(overview.projects)) {
    slices.projects = {
      currentUser,
      projects: overview.projects,
    };
  }

  if (Array.isArray(overview.activityLogs)) {
    slices.activities = {
      currentUser,
      activityLogs: overview.activityLogs,
    };
  }

  if (overview.emailStats || Array.isArray(overview.emailLogs)) {
    slices.emails = {
      currentUser,
      emailStats: overview.emailStats || null,
      emailLogs: Array.isArray(overview.emailLogs) ? overview.emailLogs : [],
    };
  }

  return slices;
}

export function resolveCurrentUser(slices) {
  if (!slices || typeof slices !== 'object') return null;
  const ordered = [
    slices.usersSummary,
    slices.users_summary,
    slices.projects,
    slices.activities,
    slices.emails,
    slices.storage,
  ];
  for (const slice of ordered) {
    if (!slice || typeof slice !== 'object') continue;
    const candidate = slice.currentUser || slice.data?.currentUser || null;
    if (candidate && (candidate.id || candidate.email || candidate.role)) {
      return candidate;
    }
  }
  return null;
}
