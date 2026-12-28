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

export const VALID_ADMIN_TABS = [
  'dashboard',
  'users',
  'projects',
  'activities',
  'emails',
  'storage',
  'security',
];

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  viewer: 'Viewer',
  user: 'User',
};

export function formatRoleLabel(role) {
  if (!role) return '';
  return ROLE_LABELS[role] || String(role).replace(/_/g, ' ');
}

export function canAccessAdminConsole(role) {
  return role === 'super_admin' || role === 'admin' || role === 'viewer';
}

export function isReadOnlyViewer(role) {
  return role === 'viewer';
}

export function canManageTargetRole(callerRole, targetRole) {
  if (callerRole === 'super_admin') return true;
  if (callerRole === 'admin') {
    return targetRole === 'user' || targetRole === 'viewer';
  }
  return false;
}

export const ACTIVITY_CATEGORIES = [
  { value: 'all', label: 'All Categories' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'checklists', label: 'Checklists' },
  { value: 'comments', label: 'Comments' },
  { value: 'projects', label: 'Projects' },
  { value: 'collaborators', label: 'Collaborators' },
  { value: 'templates', label: 'Templates' },
  { value: 'profile', label: 'Profile & Prefs' },
  { value: 'auth', label: 'Auth & Sessions' },
  { value: 'admin', label: 'Admin & Console' },
];

export const ACTION_META = {
  // Admin actions
  admin_user_created: { label: 'User Created', tone: 'accent', category: 'admin' },
  admin_user_deleted: { label: 'User Deleted', tone: 'danger', category: 'admin' },
  admin_role_updated: { label: 'Role Updated', tone: 'purple', category: 'admin' },
  admin_password_reset: { label: 'Password Reset', tone: 'warn', category: 'admin' },
  admin_user_banned: { label: 'User Banned', tone: 'danger', category: 'admin' },
  admin_user_unbanned: { label: 'User Unbanned', tone: 'success', category: 'admin' },
  admin_project_limit_updated: { label: 'Project Limit', tone: 'accent', category: 'admin' },
  admin_activities_pruned: { label: 'Logs Pruned', tone: 'warn', category: 'admin' },
  admin_storage_cleaned: { label: 'Storage Cleaned', tone: 'warn', category: 'admin' },
  admin_test_email_sent: { label: 'Test Email', tone: 'accent', category: 'admin' },
  admin_email_retried: { label: 'Email Retried', tone: 'accent', category: 'admin' },
  admin_console_opened: { label: 'Console Opened', tone: 'neutral', category: 'admin' },
  admin_data_exported: { label: 'Data Exported', tone: 'purple', category: 'admin' },
  // Auth / Tier 2 actions
  auth_signed_in: { label: 'Signed In', tone: 'success', category: 'auth' },
  auth_signed_out: { label: 'Signed Out', tone: 'neutral', category: 'auth' },
  auth_signed_up: { label: 'Signed Up', tone: 'accent', category: 'auth' },
  auth_password_changed: { label: 'Password Changed', tone: 'warn', category: 'auth' },
  // Task actions
  task_created: { label: 'Task Created', tone: 'accent', category: 'tasks' },
  task_completed: { label: 'Task Completed', tone: 'success', category: 'tasks' },
  task_reopened: { label: 'Task Reopened', tone: 'warn', category: 'tasks' },
  task_status_changed: { label: 'Status Changed', tone: 'neutral', category: 'tasks' },
  task_blocked: { label: 'Task Blocked', tone: 'danger', category: 'tasks' },
  task_unblocked: { label: 'Task Unblocked', tone: 'success', category: 'tasks' },
  task_assigned: { label: 'Task Assigned', tone: 'purple', category: 'tasks' },
  task_unassigned: { label: 'Task Unassigned', tone: 'warn', category: 'tasks' },
  task_moved_project: { label: 'Moved Project', tone: 'purple', category: 'tasks' },
  task_updated: { label: 'Task Updated', tone: 'neutral', category: 'tasks' },
  task_deleted: { label: 'Task Deleted', tone: 'danger', category: 'tasks' },
  collaborator_note_updated: { label: 'Collab Note', tone: 'accent', category: 'tasks' },
  // Checklist / Subtask actions
  subtask_created: { label: 'Checklist Added', tone: 'accent', category: 'checklists' },
  subtask_completed: { label: 'Checklist Done', tone: 'success', category: 'checklists' },
  subtask_reopened: { label: 'Checklist Reopened', tone: 'warn', category: 'checklists' },
  subtask_updated: { label: 'Checklist Edited', tone: 'neutral', category: 'checklists' },
  subtask_deleted: { label: 'Checklist Deleted', tone: 'danger', category: 'checklists' },
  // Comments
  comment_added: { label: 'Comment Added', tone: 'accent', category: 'comments' },
  comment_deleted: { label: 'Comment Deleted', tone: 'danger', category: 'comments' },
  // Projects
  project_created: { label: 'Project Created', tone: 'accent', category: 'projects' },
  project_renamed: { label: 'Project Renamed', tone: 'neutral', category: 'projects' },
  project_reordered: { label: 'Project Reordered', tone: 'neutral', category: 'projects' },
  project_deleted: { label: 'Project Deleted', tone: 'danger', category: 'projects' },
  // Collaborators
  collaborator_added: { label: 'Collab Added', tone: 'success', category: 'collaborators' },
  collaborator_updated: { label: 'Collab Updated', tone: 'neutral', category: 'collaborators' },
  collaborator_removed: { label: 'Collab Removed', tone: 'warn', category: 'collaborators' },
  // Templates
  template_created: { label: 'Template Created', tone: 'accent', category: 'templates' },
  template_updated: { label: 'Template Updated', tone: 'neutral', category: 'templates' },
  template_deleted: { label: 'Template Deleted', tone: 'danger', category: 'templates' },
  // Profile & Prefs
  profile_avatar_updated: { label: 'Avatar Updated', tone: 'accent', category: 'profile' },
  profile_avatar_removed: { label: 'Avatar Removed', tone: 'neutral', category: 'profile' },
  notification_prefs_updated: { label: 'Prefs Updated', tone: 'neutral', category: 'profile' },
};

export const EMAIL_KIND_META = {
  task_assigned: { label: 'Task Assigned', tone: 'purple' },
  task_completed: { label: 'Task Completed', tone: 'success' },
  daily_digest: { label: 'Daily Digest', tone: 'accent' },
  user_banned: { label: 'Account Restricted', tone: 'danger' },
  test_email: { label: 'Test Email', tone: 'neutral' },
};

export const SECURITY_ACTIONS = [
  'admin_role_updated',
  'admin_user_banned',
  'admin_user_unbanned',
  'admin_password_reset',
  'admin_user_deleted',
  'auth_password_changed',
  'admin_activities_pruned',
  'admin_storage_cleaned',
];

const FIELD_LABELS = {
  title: 'Title',
  notes: 'Notes',
  status: 'Status',
  priority: 'Priority',
  start_date: 'Start Date',
  end_date: 'Due Date',
  assignee_email: 'Assignee',
  collaborator_note: 'Collaborator Note',
  project: 'Project',
  project_id: 'Project',
  tags: 'Tags',
  is_blocked: 'Blocked',
  blocked_reason: 'Blocked Reason',
  bullet_points: 'Bullet Points',
  links: 'Links',
  images: 'Images',
  recurrence_rule: 'Recurrence',
  is_completed: 'Completed',
  name: 'Name',
  email: 'Email',
  position: 'Order',
  role: 'Role',
  email_enabled: 'Email Notifications',
  timezone: 'Timezone',
};

function formatDiffValue(val) {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (Array.isArray(val)) return val.length ? val.join(', ') : '—';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function extractActivityDiffs(log) {
  const changes = log?.details?.changes;
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) {
    return [];
  }
  return Object.entries(changes)
    .filter(([, entry]) => entry && typeof entry === 'object' && ('from' in entry || 'to' in entry))
    .map(([field, entry]) => ({
      field,
      label: FIELD_LABELS[field] || field.replace(/_/g, ' '),
      from: formatDiffValue(entry.from),
      to: formatDiffValue(entry.to),
    }));
}

export function describeActivity(log) {
  if (!log) return '';
  const d = log.details || {};
  const changedFields = Array.isArray(d.changed_fields) ? d.changed_fields : [];
  const fieldSummary =
    changedFields.length > 0
      ? ` (${changedFields.map((f) => FIELD_LABELS[f] || f.replace(/_/g, ' ')).join(', ')})`
      : '';

  switch (log.action) {
    case 'admin_user_created':
      return `Created ${d.target_email || 'user'} as ${formatRoleLabel(d.role || 'user')}`;
    case 'admin_user_deleted':
      return `Deleted account ${d.target_email || log.entity_id || ''}`;
    case 'admin_role_updated':
      return `Changed ${d.target_email || 'user'} role: ${formatRoleLabel(d.from_role || 'user')} → ${formatRoleLabel(d.to_role || 'user')}`;
    case 'admin_password_reset':
      return `Reset password for ${d.target_email || 'user'}`;
    case 'admin_user_banned':
      return `Banned ${d.target_email || 'user'}${d.reason ? ` (${d.reason})` : ''}`;
    case 'admin_user_unbanned':
      return `Unbanned ${d.target_email || 'user'}`;
    case 'admin_project_limit_updated':
      return d.scope === 'global'
        ? `Set global default project limit to ${d.limit}`
        : `Set project limit for ${d.target_email || 'user'} to ${d.limit ?? 'Default'}`;
    case 'admin_activities_pruned':
      return `Pruned ${d.deleted_count ?? 0} activity log(s) older than ${d.older_than_days ?? '?'} days`;
    case 'admin_storage_cleaned':
      return `Deleted ${d.deleted_count ?? 0} file(s) from bucket "${d.bucket_id || 'storage'}"`;
    case 'admin_test_email_sent':
      return `Sent Brevo test email to ${d.target_email || 'recipient'} (${d.status || 'sent'})`;
    case 'admin_email_retried':
      return `Retried ${d.original_kind || 'email'} to ${d.target_email || 'recipient'} (${d.status || 'sent'})`;
    case 'admin_console_opened':
      return 'Opened Admin Console';
    case 'admin_data_exported':
      return `Exported ${d.dataset || 'data'} (${d.count ?? 0} rows, ${String(d.format || 'csv').toUpperCase()})`;
    case 'auth_signed_in':
      return `Signed in${d.method ? ` (${d.method})` : ''}`;
    case 'auth_signed_out':
      return 'Signed out';
    case 'auth_signed_up':
      return 'Registered a new account';
    case 'auth_password_changed':
      return 'Changed own account password';
    case 'task_created':
      return `Created "${d.title || 'task'}"${d.project_name ? ` in ${d.project_name}` : ''}${d.assignee_email ? ` · assigned to ${d.assignee_email}` : ''}`;
    case 'task_completed':
      return `Completed "${d.title || 'task'}"${d.project_name ? ` in ${d.project_name}` : ''}`;
    case 'task_reopened':
      return `Reopened "${d.title || 'task'}" (${d.from_status || 'done'} → ${d.to_status || 'todo'})`;
    case 'task_status_changed':
      return `Moved "${d.title || 'task'}" (${d.from_status || '?'} → ${d.to_status || '?'})`;
    case 'task_blocked':
      return `Marked "${d.title || 'task'}" as blocked${d.blocked_reason ? `: ${d.blocked_reason}` : ''}`;
    case 'task_unblocked':
      return `Unblocked "${d.title || 'task'}"`;
    case 'task_moved_project':
      return `Moved "${d.title || 'task'}" from "${d.from_project || '?'}" → "${d.to_project || '?'}"`;
    case 'task_assigned':
      return `Assigned "${d.title || 'task'}" to ${d.assignee_email || 'collaborator'}`;
    case 'task_unassigned':
      return `Unassigned "${d.title || 'task'}"`;
    case 'task_updated':
      return `Edited "${d.title || 'task'}"${fieldSummary}`;
    case 'task_deleted':
      return `Deleted "${d.title || 'task'}"${d.project_name ? ` from ${d.project_name}` : ''}`;
    case 'collaborator_note_updated':
      return `Updated collaborator note on "${d.title || 'task'}"`;
    case 'subtask_created':
      return `Added checklist item "${d.subtask_title || ''}" on "${d.task_title || 'task'}"`;
    case 'subtask_completed':
      return `Checked off "${d.subtask_title || ''}" on "${d.task_title || 'task'}"`;
    case 'subtask_reopened':
      return `Unchecked "${d.subtask_title || ''}" on "${d.task_title || 'task'}"`;
    case 'subtask_updated':
      return `Edited checklist item "${d.subtask_title || ''}" on "${d.task_title || 'task'}"`;
    case 'subtask_deleted':
      return `Removed checklist item "${d.subtask_title || ''}" from "${d.task_title || 'task'}"`;
    case 'comment_added':
      return `Commented on "${d.task_title || 'task'}"${d.body_preview ? `: "${d.body_preview}"` : ''}`;
    case 'comment_deleted':
      return `Deleted comment on "${d.task_title || 'task'}"`;
    case 'project_created':
      return `Created project "${d.name || d.project_name || ''}"`;
    case 'project_renamed':
      return `Renamed project "${d.from || ''}" → "${d.to || ''}"`;
    case 'project_reordered':
      return `Reordered project "${d.name || d.project_name || ''}" (${d.from_position ?? '?'} → ${d.to_position ?? '?'})`;
    case 'project_deleted':
      return `Deleted project "${d.name || d.project_name || ''}"`;
    case 'collaborator_added':
      return `Added collaborator ${d.name || ''} (${d.email || ''})`;
    case 'collaborator_updated':
      return `Updated collaborator ${d.name || ''} (${d.email || ''})`;
    case 'collaborator_removed':
      return `Removed collaborator ${d.name || ''} (${d.email || ''})`;
    case 'template_created':
      return `Created template "${d.name || d.title || ''}"`;
    case 'template_updated':
      return `Updated template "${d.name || d.title || ''}"`;
    case 'template_deleted':
      return `Deleted template "${d.name || d.title || ''}"`;
    case 'profile_avatar_updated':
      return `Updated profile avatar${d.email ? ` (${d.email})` : ''}`;
    case 'profile_avatar_removed':
      return `Removed profile avatar${d.email ? ` (${d.email})` : ''}`;
    case 'notification_prefs_updated':
      return `Updated notification preferences (emails: ${d.email_enabled ? 'on' : 'off'}, tz: ${d.timezone || 'UTC'})`;
    default:
      return `${log.action} (${log.entity_type})`;
  }
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str =
    typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv(columns, rows) {
  const safeCols = Array.isArray(columns) ? columns : [];
  const safeRows = Array.isArray(rows) ? rows : [];
  const header = safeCols.map((c) => escapeCsvCell(c.label)).join(',');
  const body = safeRows.map((row) =>
    safeCols
      .map((c) => {
        const val = typeof c.value === 'function' ? c.value(row) : row?.[c.key];
        return escapeCsvCell(val);
      })
      .join(','),
  );
  return [header, ...body].join('\r\n');
}

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAdminUrlState(search = '') {
  const params = new URLSearchParams(search || '');
  const rawTab = (params.get('tab') || 'dashboard').trim().toLowerCase();
  const tab = VALID_ADMIN_TABS.includes(rawTab) ? rawTab : 'dashboard';
  return {
    tab,
    user: (params.get('user') || '').trim().toLowerCase(),
    project: (params.get('project') || '').trim(),
    status: (params.get('status') || '').trim(),
    role: (params.get('role') || '').trim(),
    q: (params.get('q') || '').trim(),
  };
}

export function buildAdminUrlSearch(state = {}) {
  const params = new URLSearchParams();
  if (state.tab && state.tab !== 'dashboard' && VALID_ADMIN_TABS.includes(state.tab)) {
    params.set('tab', state.tab);
  }
  if (state.user) params.set('user', state.user);
  if (state.project && state.project !== 'all') params.set('project', state.project);
  if (state.status && state.status !== 'all') params.set('status', state.status);
  if (state.role && state.role !== 'all') params.set('role', state.role);
  if (state.q) params.set('q', state.q);
  const out = params.toString();
  return out ? `?${out}` : '';
}

export function formatRelativeTime(timestampMs, nowMs = Date.now()) {
  if (!timestampMs || !Number.isFinite(Number(timestampMs))) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - Number(timestampMs)) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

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
