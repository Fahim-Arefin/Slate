import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BYTES_PER_KB,
  BYTES_PER_MB,
  FREE_TIER_LIMIT_MB,
  FREE_TIER_LIMIT_BYTES,
  ADMIN_CACHE_PREFIX,
  FRESH_TTL_MS,
  ADMIN_SECTIONS,
  computeBucketUsage,
  computeStorageStats,
  formatStorageSize,
  formatStorageMbValue,
  buildAdminCacheKey,
  isCacheEntryFresh,
  getCacheEntryStatus,
  sliceOverviewPayload,
  resolveCurrentUser,
  canAccessAdminConsole,
  isReadOnlyViewer,
  canManageTargetRole,
  describeActivity,
  extractActivityDiffs,
  serializeCsv,
  parseAdminUrlState,
  buildAdminUrlSearch,
  formatRoleLabel,
} from '../src/utils/adminTelemetry.js';

// ---------- R5: 1 GB = 1,024 MB Free-Tier Storage Constants & Math ----------

test('Free-tier storage constants match 1 GB = 1,024 MB = 1,073,741,824 bytes', () => {
  assert.equal(BYTES_PER_KB, 1024);
  assert.equal(BYTES_PER_MB, 1_048_576);
  assert.equal(FREE_TIER_LIMIT_MB, 1024);
  assert.equal(FREE_TIER_LIMIT_BYTES, 1_073_741_824);
});

test('computeBucketUsage and computeStorageStats aggregate buckets and clamp over-limit usage', () => {
  const b1 = computeBucketUsage(12 * BYTES_PER_MB);
  assert.equal(b1.usedMb, 12);
  assert.equal(b1.pctOfLimit, 1.17);

  const stats = computeStorageStats({
    buckets: [
      { id: 'task-attachments', fileCount: 30, usedBytes: 12 * BYTES_PER_MB },
      { id: 'avatars', fileCount: 12, usedBytes: 3 * BYTES_PER_MB },
    ],
  });
  assert.equal(stats.limitMb, 1024);
  assert.equal(stats.limitBytes, 1_073_741_824);
  assert.equal(stats.usedBytes, 15 * BYTES_PER_MB);
  assert.equal(stats.usedMb, 15);
  assert.equal(stats.remainingMb, 1009);
  assert.equal(stats.totalBuckets, 2);
  assert.equal(stats.totalFiles, 42);
  assert.equal(stats.usagePct, 1.5);

  // Over-limit edge case: remainingBytes >= 0, usagePct <= 100
  const over = computeStorageStats({ usedBytes: 2 * FREE_TIER_LIMIT_BYTES });
  assert.equal(over.remainingBytes, 0);
  assert.equal(over.remainingMb, 0);
  assert.equal(over.usagePct, 100);
});

test('formatStorageSize and formatStorageMbValue preserve sub-1MB precision (KB/B instead of 0 MB)', () => {
  const cases = [
    [0, '0 B'],
    [512, '512 B'],
    [120 * 1024, '120 KB'],
    [5.5 * BYTES_PER_MB, '5.5 MB'],
    [15 * BYTES_PER_MB, '15.0 MB'],
    [1024 * BYTES_PER_MB, '1,024 MB'],
  ];
  for (const [bytes, expected] of cases) {
    assert.equal(formatStorageSize(bytes), expected);
  }
  assert.equal(formatStorageMbValue(120 * 1024), '0.12');
  assert.equal(formatStorageMbValue(15 * BYTES_PER_MB), '15.0');
  assert.equal(formatStorageMbValue(0), '0');
});

// ---------- R4: Cache Keys, TTL Freshness, User Isolation & Overview Slicing ----------

test('buildAdminCacheKey scopes keys to userId and section', () => {
  assert.equal(ADMIN_CACHE_PREFIX, 'slate-admin-cache:v1');
  assert.equal(FRESH_TTL_MS, 60_000);
  assert.deepEqual(ADMIN_SECTIONS, ['users_summary', 'projects', 'activities', 'emails', 'storage']);

  assert.equal(
    buildAdminCacheKey('user-1', 'storage'),
    'slate-admin-cache:v1:user-1:storage',
  );
  assert.notEqual(
    buildAdminCacheKey('user-1', 'emails'),
    buildAdminCacheKey('user-2', 'emails'),
  );
  assert.equal(buildAdminCacheKey('', 'storage'), null);
  assert.equal(buildAdminCacheKey('user-1', ''), null);
});

test('isCacheEntryFresh and getCacheEntryStatus distinguish miss, fresh, and stale', () => {
  const now = 1_000_000;
  assert.equal(getCacheEntryStatus(null, now), 'miss');
  assert.equal(getCacheEntryStatus({ data: null, updatedAt: now }, now), 'miss');
  assert.equal(getCacheEntryStatus({ data: { ok: true }, updatedAt: NaN }, now), 'miss');

  const freshEntry = { data: { ok: true }, updatedAt: now - 30_000 };
  assert.equal(isCacheEntryFresh(freshEntry, now), true);
  assert.equal(getCacheEntryStatus(freshEntry, now), 'fresh');

  const boundaryEntry = { data: { ok: true }, updatedAt: now - FRESH_TTL_MS };
  assert.equal(isCacheEntryFresh(boundaryEntry, now), true);

  const staleEntry = { data: { ok: true }, updatedAt: now - FRESH_TTL_MS - 1 };
  assert.equal(isCacheEntryFresh(staleEntry, now), false);
  assert.equal(getCacheEntryStatus(staleEntry, now), 'stale');

  // Clock-skewed future timestamp treated as non-fresh
  assert.equal(isCacheEntryFresh({ data: { ok: true }, updatedAt: now + 5000 }, now), false);
});

test('sliceOverviewPayload partitions monolithic overview into independent slices without faking storage', () => {
  const overview = {
    currentUser: { id: 'u1', email: 'admin@slate.local', role: 'super_admin' },
    summary: { totalUsers: 3 },
    users: [{ id: 'u1' }],
    projects: [{ id: 'p1', name: 'Personal' }],
    activityLogs: [{ id: 'a1', action: 'task_created' }],
    emailStats: { sentToday: 5, dailyLimit: 300 },
    emailLogs: [{ id: 'e1' }],
  };

  const slices = sliceOverviewPayload(overview);
  assert.deepEqual(Object.keys(slices).sort(), ['activities', 'emails', 'projects', 'users_summary']);
  assert.equal(slices.storage, undefined);
  assert.deepEqual(slices.users_summary.currentUser, overview.currentUser);
  assert.equal(slices.projects.projects.length, 1);
  assert.equal(slices.activities.activityLogs.length, 1);
  assert.equal(slices.emails.emailStats.sentToday, 5);
});

test('resolveCurrentUser resolves from whichever slice loaded first', () => {
  const user = { id: 'u1', email: 'admin@slate.local', role: 'admin' };
  assert.deepEqual(
    resolveCurrentUser({
      usersSummary: { data: null },
      projects: { data: null },
      emails: { data: { currentUser: user } },
    }),
    user,
  );
  assert.equal(resolveCurrentUser({ usersSummary: { data: null } }), null);
});

// ---------- Admin Console v2: Viewer Role, Audit Diffs, CSV, URL Sync ----------

test('Role access and management matrix covers super_admin, admin, viewer, and user', () => {
  assert.equal(canAccessAdminConsole('super_admin'), true);
  assert.equal(canAccessAdminConsole('admin'), true);
  assert.equal(canAccessAdminConsole('viewer'), true);
  assert.equal(canAccessAdminConsole('user'), false);

  assert.equal(isReadOnlyViewer('viewer'), true);
  assert.equal(isReadOnlyViewer('admin'), false);
  assert.equal(isReadOnlyViewer('super_admin'), false);
  assert.equal(isReadOnlyViewer('user'), false);

  assert.equal(canManageTargetRole('super_admin', 'admin'), true);
  assert.equal(canManageTargetRole('super_admin', 'viewer'), true);
  assert.equal(canManageTargetRole('admin', 'user'), true);
  assert.equal(canManageTargetRole('admin', 'viewer'), true);
  assert.equal(canManageTargetRole('admin', 'admin'), false);
  assert.equal(canManageTargetRole('admin', 'super_admin'), false);
  assert.equal(canManageTargetRole('viewer', 'user'), false);
  assert.equal(canManageTargetRole('user', 'user'), false);

  assert.equal(formatRoleLabel('super_admin'), 'Super Admin');
  assert.equal(formatRoleLabel('viewer'), 'Viewer');
});

test('describeActivity and extractActivityDiffs format Tier 1 and Tier 2 audit rows', () => {
  const taskUpdate = {
    action: 'task_updated',
    entity_type: 'tasks',
    details: {
      title: 'Launch v2',
      changed_fields: ['priority', 'end_date'],
      changes: {
        priority: { from: 'low', to: 'high' },
        end_date: { from: null, to: '2026-12-31' },
      },
    },
  };
  assert.equal(describeActivity(taskUpdate), 'Edited "Launch v2" (Priority, Due Date)');
  assert.deepEqual(extractActivityDiffs(taskUpdate), [
    { field: 'priority', label: 'Priority', from: 'low', to: 'high' },
    { field: 'end_date', label: 'Due Date', from: '—', to: '2026-12-31' },
  ]);

  assert.equal(
    describeActivity({ action: 'task_unblocked', entity_type: 'tasks', details: { title: 'Fix API' } }),
    'Unblocked "Fix API"',
  );
  assert.equal(
    describeActivity({ action: 'auth_signed_in', entity_type: 'auth', details: { method: 'password' } }),
    'Signed in (password)',
  );
  assert.equal(
    describeActivity({ action: 'comment_added', entity_type: 'task_comments', details: { task_title: 'UI', body_preview: 'Looks good' } }),
    'Commented on "UI": "Looks good"',
  );
});

test('serializeCsv properly escapes commas, quotes, newlines, and null values', () => {
  const cols = [
    { label: 'Name', key: 'name' },
    { label: 'Notes', key: 'notes' },
    { label: 'Count', value: (r) => r.count },
  ];
  const rows = [
    { name: 'Alpha, Beta', notes: 'He said "hi"\nnext', count: 3 },
    { name: 'Clean', notes: null, count: undefined },
  ];
  const csv = serializeCsv(cols, rows);
  assert.equal(
    csv,
    'Name,Notes,Count\r\n"Alpha, Beta","He said ""hi""\nnext",3\r\nClean,,',
  );
});

test('parseAdminUrlState and buildAdminUrlSearch round-trip supported params cleanly', () => {
  assert.deepEqual(parseAdminUrlState('?tab=activities&user=Alice@Test.com&q=bug'), {
    tab: 'activities',
    user: 'alice@test.com',
    project: '',
    status: '',
    role: '',
    q: 'bug',
  });
  assert.equal(parseAdminUrlState('?tab=unknown').tab, 'dashboard');
  assert.equal(buildAdminUrlSearch({ tab: 'dashboard' }), '');
  assert.equal(
    buildAdminUrlSearch({ tab: 'projects', status: 'overdue', q: 'slate' }),
    '?tab=projects&status=overdue&q=slate',
  );
});
