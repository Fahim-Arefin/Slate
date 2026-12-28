import { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Crown,
  Download,
  Eye,
  EyeOff,
  Folder,
  KeyRound,
  Loader2,
  Mail,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  canManageTargetRole,
  downloadTextFile,
  formatRoleLabel,
  formatStorageSize,
  serializeCsv,
} from '../../utils/adminTelemetry.js';
import { logClientActivity } from '../../services/adminApi.js';
import CustomSelect from '../CustomSelect';
import {
  formatDateTime,
  SectionErrorCard,
  SortableTh,
  TableSkeleton,
  UserAvatarButton,
} from './adminShared.jsx';

export default function AdminUsersTab({
  usersSlice,
  usersList,
  defaultProjectLimit,
  currentUser,
  effectiveRole,
  isSuperAdmin,
  isReadOnly,
  busyUserId,
  initialFilters,
  onCreateUser,
  onRoleChange,
  onProjectLimitChange,
  onResetPassword,
  onBanUser,
  onUnbanUser,
  onDeleteUser,
  onInspectUser,
  onJumpToUserActivities,
  onJumpToUserProjects,
  onJumpToUserEmails,
  onPreviewAvatar,
  onRetry,
}) {
  // Create form state
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState('user');
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [creating, setCreating] = useState(false);

  // Filters
  const [userSearch, setUserSearch] = useState(initialFilters?.q || '');
  const [userRoleFilter, setUserRoleFilter] = useState(initialFilters?.role || 'all');
  const [userStatusFilter, setUserStatusFilter] = useState(initialFilters?.status || 'all');
  const [engagementFilter, setEngagementFilter] = useState('all');
  const [overdueFilter, setOverdueFilter] = useState('all');
  const [limitFilter, setLimitFilter] = useState(initialFilters?.limit || 'all');
  const [sort, setSort] = useState({ key: 'createdAt', dir: 'desc' });

  // Inline password reset & ban bars
  const [resetTargetUser, setResetTargetUser] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [banTargetUser, setBanTargetUser] = useState(null);
  const [banReasonVal, setBanReasonVal] = useState('');

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' },
    );
  };

  const activeFilterCount =
    (userSearch.trim() ? 1 : 0) +
    (userRoleFilter !== 'all' ? 1 : 0) +
    (userStatusFilter !== 'all' ? 1 : 0) +
    (engagementFilter !== 'all' ? 1 : 0) +
    (overdueFilter !== 'all' ? 1 : 0) +
    (limitFilter !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setUserSearch('');
    setUserRoleFilter('all');
    setUserStatusFilter('all');
    setEngagementFilter('all');
    setOverdueFilter('all');
    setLimitFilter('all');
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const now = Date.now();
    const dayMs = 86_400_000;

    const list = usersList.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (userStatusFilter === 'banned' && !u.isBanned) return false;
      if (userStatusFilter === 'active' && u.isBanned) return false;
      if (userStatusFilter === 'unverified' && u.emailConfirmed) return false;

      if (engagementFilter !== 'all') {
        const ts = u.lastSignInAt ? Date.parse(u.lastSignInAt) : 0;
        if (engagementFilter === 'never' && ts > 0) return false;
        if (engagementFilter === 'active_7d' && (!ts || now - ts > 7 * dayMs)) return false;
        if (engagementFilter === 'active_30d' && (!ts || now - ts > 30 * dayMs)) return false;
        if (engagementFilter === 'inactive_30d' && ts && now - ts <= 30 * dayMs) return false;
      }

      if (overdueFilter === 'has_overdue' && !(u.tasksOverdue > 0)) return false;

      if (limitFilter === 'at_limit' && u.projectsCount < (u.effectiveProjectLimit ?? defaultProjectLimit)) {
        return false;
      }
      if (limitFilter === 'custom_override' && (u.projectLimit === null || u.projectLimit === undefined)) {
        return false;
      }

      if (q && !u.email.toLowerCase().includes(q) && !(u.banReason || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case 'email':
          return a.email.localeCompare(b.email) * dir;
        case 'role':
          return a.role.localeCompare(b.role) * dir;
        case 'projects':
          return (a.projectsCount - b.projectsCount) * dir;
        case 'collaborators':
          return ((a.collaboratorsCount || 0) - (b.collaboratorsCount || 0)) * dir;
        case 'tasks':
          return (a.tasksOwned + a.tasksAssigned - (b.tasksOwned + b.tasksAssigned)) * dir;
        case 'storage':
          return ((a.storageBytes || 0) - (b.storageBytes || 0)) * dir;
        case 'lastSignInAt': {
          const at = a.lastSignInAt ? Date.parse(a.lastSignInAt) : 0;
          const bt = b.lastSignInAt ? Date.parse(b.lastSignInAt) : 0;
          return (at - bt) * dir;
        }
        case 'createdAt':
        default: {
          const at = a.createdAt ? Date.parse(a.createdAt) : 0;
          const bt = b.createdAt ? Date.parse(b.createdAt) : 0;
          return (at - bt) * dir;
        }
      }
    });
  }, [
    usersList,
    userSearch,
    userRoleFilter,
    userStatusFilter,
    engagementFilter,
    overdueFilter,
    limitFilter,
    defaultProjectLimit,
    sort,
  ]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (creating || isReadOnly) return;
    setCreating(true);
    try {
      const ok = await onCreateUser({
        email: newEmail.trim().toLowerCase(),
        password: newPassword,
        role: newRole,
        autoConfirm,
      });
      if (ok) {
        setNewEmail('');
        setNewPassword('');
        setNewRole('user');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleExportCsv = () => {
    const columns = [
      { label: 'Email', key: 'email' },
      { label: 'Role', value: (u) => formatRoleLabel(u.role) },
      { label: 'Verified', value: (u) => (u.emailConfirmed ? 'Yes' : 'No') },
      { label: 'Status', value: (u) => (u.isBanned ? 'Banned' : 'Active') },
      { label: 'Ban Reason', key: 'banReason' },
      { label: 'Projects Used', key: 'projectsCount' },
      { label: 'Project Limit', value: (u) => u.effectiveProjectLimit ?? defaultProjectLimit },
      { label: 'Custom Limit Override', value: (u) => u.projectLimit ?? '' },
      { label: 'Collaborators Owned', value: (u) => u.collaboratorsCount ?? 0 },
      { label: 'Collab Projects', value: (u) => u.collaboratingProjectsCount ?? 0 },
      { label: 'Tasks Owned', key: 'tasksOwned' },
      { label: 'Tasks Assigned', key: 'tasksAssigned' },
      { label: 'Tasks Done', key: 'tasksDone' },
      { label: 'Tasks Blocked', value: (u) => u.tasksBlocked ?? 0 },
      { label: 'Tasks Overdue', key: 'tasksOverdue' },
      { label: 'Storage (Bytes)', value: (u) => u.storageBytes ?? 0 },
      { label: 'Joined', key: 'createdAt' },
      { label: 'Last Sign In', value: (u) => u.lastSignInAt || '' },
    ];
    const csv = serializeCsv(columns, filteredUsers);
    downloadTextFile(`slate-users-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
    logClientActivity('admin_data_exported', 'users', null, {
      dataset: 'users',
      format: 'csv',
      count: filteredUsers.length,
    });
  };

  const handleResetPwdSubmit = async (e) => {
    e.preventDefault();
    if (!resetTargetUser || resetPasswordVal.length < 6) return;
    const ok = await onResetPassword(resetTargetUser, resetPasswordVal);
    if (ok) {
      setResetTargetUser(null);
      setResetPasswordVal('');
      setShowResetPassword(false);
    }
  };

  const handleBanSubmit = async (e) => {
    e.preventDefault();
    if (!banTargetUser) return;
    const ok = await onBanUser(banTargetUser, banReasonVal.trim());
    if (ok) {
      setBanTargetUser(null);
      setBanReasonVal('');
    }
  };

  return (
    <div className="admin-panel-stack">
      <p className="visually-hidden" role="status">
        {usersSlice.loading ? 'Loading users directory…' : ''}
      </p>

      {!isReadOnly && (
        <section className="admin-card" aria-label="Create new user">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <UserPlus size={16} aria-hidden="true" />
              <span>Create New User</span>
            </h2>
            <p className="admin-card-sub">
              Create accounts inline with auto-confirmation — bypasses email rate limits.
            </p>
          </div>

          <form className="admin-create-form" onSubmit={handleCreateSubmit}>
            <div className="field">
              <label className="field-label" htmlFor="admin-new-email">Email</label>
              <input
                id="admin-new-email"
                type="email"
                className="field-input"
                placeholder="teammate@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                required
                disabled={creating}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="admin-new-password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="admin-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  className="field-input password-field-input"
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={6}
                  required
                  disabled={creating}
                />
                <button
                  type="button"
                  className="password-eye-btn"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                >
                  {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="admin-new-role">Role</label>
              <CustomSelect
                id="admin-new-role"
                value={newRole}
                onChange={setNewRole}
                disabled={creating}
                ariaLabel="Role"
                options={[
                  { value: 'user', label: 'User' },
                  { value: 'viewer', label: 'Viewer (Read-Only)' },
                  ...(isSuperAdmin
                    ? [
                        { value: 'admin', label: 'Admin' },
                        { value: 'super_admin', label: 'Super Admin' },
                      ]
                    : []),
                ]}
              />
            </div>

            <div className="admin-create-submit-col">
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? <Loader2 size={15} className="auth-spinner" /> : <UserPlus size={15} />}
                <span>{creating ? 'Creating…' : 'Create User'}</span>
              </button>
            </div>
          </form>

          <label className="auto-reset-toggle admin-autoconfirm-toggle">
            <input
              type="checkbox"
              checked={autoConfirm}
              onChange={(e) => setAutoConfirm(e.target.checked)}
            />
            <span>Auto-confirm email so the user can sign in immediately</span>
          </label>
        </section>
      )}

      <section className="admin-card" aria-label="User directory">
        <div className="admin-card-header admin-card-header--split">
          <div>
            <h2 className="admin-card-title">
              All Users ({usersSlice.data ? filteredUsers.length : '—'})
            </h2>
            <p className="admin-card-sub">
              {isReadOnly
                ? 'Read-only directory view. Click any user to inspect details or jump to their activity.'
                : 'Assign roles, project limits, inspect workload & storage, or manage access.'}
            </p>
          </div>
          <div className="admin-filter-row">
            {activeFilterCount > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset ({activeFilterCount})</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
              disabled={!usersSlice.data || filteredUsers.length === 0}
            >
              <Download size={13} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="admin-filter-bar">
          <div className="admin-search-box">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search email or ban reason…"
              aria-label="Search users"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by role"
              value={userRoleFilter}
              onChange={setUserRoleFilter}
              options={[
                { value: 'all', label: 'All Roles' },
                { value: 'super_admin', label: 'Super Admin' },
                { value: 'admin', label: 'Admin' },
                { value: 'viewer', label: 'Viewer' },
                { value: 'user', label: 'User' },
              ]}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by status"
              value={userStatusFilter}
              onChange={setUserStatusFilter}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'active', label: 'Active' },
                { value: 'banned', label: 'Banned / Restricted' },
                { value: 'unverified', label: 'Unverified' },
              ]}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by engagement"
              value={engagementFilter}
              onChange={setEngagementFilter}
              options={[
                { value: 'all', label: 'Any Sign-In' },
                { value: 'active_7d', label: 'Active (7d)' },
                { value: 'active_30d', label: 'Active (30d)' },
                { value: 'inactive_30d', label: 'Inactive (30d+)' },
                { value: 'never', label: 'Never Signed In' },
              ]}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by overdue tasks"
              value={overdueFilter}
              onChange={setOverdueFilter}
              options={[
                { value: 'all', label: 'All Tasks' },
                { value: 'has_overdue', label: 'Has Overdue' },
              ]}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by project limit"
              value={limitFilter}
              onChange={setLimitFilter}
              options={[
                { value: 'all', label: 'Any Limit' },
                { value: 'at_limit', label: 'At Project Limit' },
                { value: 'custom_override', label: 'Custom Limit' },
              ]}
            />
          </div>
        </div>

        {resetTargetUser && !isReadOnly && (
          <form className="admin-reset-pwd-bar" onSubmit={handleResetPwdSubmit}>
            <span>Set new password for <strong>{resetTargetUser.email}</strong>:</span>
            <div className="password-input-wrap admin-reset-pwd-input">
              <input
                type={showResetPassword ? 'text' : 'password'}
                className="field-input password-field-input"
                placeholder="New password (min 6 chars)"
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                minLength={6}
                required
                autoFocus
              />
              <button
                type="button"
                className="password-eye-btn"
                onClick={() => setShowResetPassword((v) => !v)}
                aria-label={showResetPassword ? 'Hide password' : 'Show password'}
              >
                {showResetPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busyUserId === resetTargetUser.id}>
              Save Password
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setResetTargetUser(null);
                setResetPasswordVal('');
              }}
            >
              Cancel
            </button>
          </form>
        )}

        {banTargetUser && !isReadOnly && (
          <form className="admin-reset-pwd-bar admin-ban-bar" onSubmit={handleBanSubmit}>
            <span>Restrict &amp; ban <strong>{banTargetUser.email}</strong> (sends immediate email):</span>
            <input
              type="text"
              className="field-input admin-reset-pwd-input"
              placeholder="Reason (optional, e.g. Policy violation)"
              maxLength={300}
              value={banReasonVal}
              onChange={(e) => setBanReasonVal(e.target.value)}
              autoFocus
            />
            <button type="submit" className="btn btn-danger btn-sm" disabled={busyUserId === banTargetUser.id}>
              Confirm Ban &amp; Email
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setBanTargetUser(null);
                setBanReasonVal('');
              }}
            >
              Cancel
            </button>
          </form>
        )}

        {usersSlice.data ? (
          filteredUsers.length === 0 ? (
            <p className="admin-empty-state">No users match these filters.</p>
          ) : (
            <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Users table">
              <table className="admin-table">
                <thead>
                  <tr>
                    <SortableTh label="User" sortKey="email" currentSort={sort} onSort={handleSort} />
                    <SortableTh label="Role" sortKey="role" currentSort={sort} onSort={handleSort} />
                    <SortableTh label="Projects" sortKey="projects" currentSort={sort} onSort={handleSort} />
                    <SortableTh label="Collabs" sortKey="collaborators" currentSort={sort} onSort={handleSort} />
                    <SortableTh label="Tasks" sortKey="tasks" currentSort={sort} onSort={handleSort} />
                    <SortableTh label="Storage" sortKey="storage" currentSort={sort} onSort={handleSort} />
                    <SortableTh label="Last Sign In" sortKey="lastSignInAt" currentSort={sort} onSort={handleSort} />
                    <th className="admin-th-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const canManage = !isReadOnly && !isSelf && canManageTargetRole(effectiveRole, u.role);
                    const completionPct =
                      u.tasksOwned > 0 ? Math.round((u.tasksDone / u.tasksOwned) * 100) : 0;

                    return (
                      <tr key={u.id}>
                        <td>
                          <div className="admin-user-identity">
                            <UserAvatarButton user={u} onPreview={onPreviewAvatar} />
                            <div className="admin-user-cell">
                              <span className="admin-user-email">
                                <button
                                  type="button"
                                  className="admin-email-link"
                                  onClick={() => onInspectUser?.(u.email)}
                                >
                                  {u.email}
                                </button>
                                {isSelf && <span className="admin-you-tag">YOU</span>}
                                {u.isBanned && <span className="admin-banned-tag">BANNED</span>}
                              </span>
                              <span className="admin-user-meta">
                                {u.emailConfirmed ? 'Verified' : 'Unconfirmed'} · Joined {formatDateTime(u.createdAt)}
                              </span>
                              {u.isBanned && u.banReason && (
                                <span className="admin-ban-reason-inline" title={u.banReason}>
                                  Reason: {u.banReason}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          {canManage ? (
                            <div className="admin-role-select-slot">
                              <CustomSelect
                                value={u.role}
                                disabled={busyUserId === u.id}
                                onChange={(next) => onRoleChange(u, next)}
                                ariaLabel={`Role for ${u.email}`}
                                options={[
                                  { value: 'user', label: 'User' },
                                  { value: 'viewer', label: 'Viewer' },
                                  ...(isSuperAdmin
                                    ? [
                                        { value: 'admin', label: 'Admin' },
                                        { value: 'super_admin', label: 'Super Admin' },
                                      ]
                                    : []),
                                ]}
                              />
                            </div>
                          ) : (
                            <span className={`role-pill role-pill--${u.role}`}>
                              {u.role === 'super_admin' && <Crown size={11} aria-hidden="true" />}
                              <span>{formatRoleLabel(u.role)}</span>
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="admin-project-limit-cell">
                            <span className="admin-num-pill">
                              {u.projectsCount} / {u.effectiveProjectLimit ?? defaultProjectLimit}
                            </span>
                            {!isReadOnly && (isSelf || canManageTargetRole(effectiveRole, u.role)) && (
                              <div className="admin-limit-select-slot">
                                <CustomSelect
                                  value={
                                    u.projectLimit === null || u.projectLimit === undefined
                                      ? 'default'
                                      : String(u.projectLimit)
                                  }
                                  disabled={busyUserId === u.id}
                                  onChange={(val) => onProjectLimitChange(u, val)}
                                  ariaLabel={`Project limit for ${u.email}`}
                                  options={[
                                    { value: 'default', label: `Default (${defaultProjectLimit})` },
                                    { value: '1', label: '1 project' },
                                    { value: '2', label: '2 projects' },
                                    { value: '3', label: '3 projects' },
                                    { value: '5', label: '5 projects' },
                                    { value: '10', label: '10 projects' },
                                    { value: '15', label: '15 projects' },
                                    { value: '25', label: '25 projects' },
                                    { value: '50', label: '50 projects' },
                                  ]}
                                />
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="admin-muted-cell">
                          <div>{u.collaboratorsCount ?? 0} contacts</div>
                          <div className="admin-user-meta">{u.collaboratingProjectsCount ?? 0} shared proj</div>
                        </td>
                        <td>
                          <div className="admin-task-metrics">
                            <span>{u.tasksOwned} own</span>
                            <span>·</span>
                            <span>{u.tasksAssigned} asg</span>
                            <span>·</span>
                            <span className="is-done">{u.tasksDone} done ({completionPct}%)</span>
                            {(u.tasksBlocked || 0) > 0 && (
                              <>
                                <span>·</span>
                                <span className="is-overdue">{u.tasksBlocked} blk</span>
                              </>
                            )}
                            {u.tasksOverdue > 0 && (
                              <>
                                <span>·</span>
                                <span className="is-overdue">{u.tasksOverdue} ovd</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="admin-storage-size-cell">
                          {formatStorageSize(u.storageBytes || 0)}
                        </td>
                        <td className="admin-muted-cell">{formatDateTime(u.lastSignInAt)}</td>
                        <td className="admin-actions-cell">
                          <button
                            type="button"
                            className="card-icon-btn"
                            onClick={() => onJumpToUserActivities?.(u.email)}
                            title={`View ${u.email}'s activities`}
                            aria-label={`View ${u.email}'s activities`}
                          >
                            <Activity size={13} />
                          </button>
                          <button
                            type="button"
                            className="card-icon-btn"
                            onClick={() => onJumpToUserProjects?.(u.email)}
                            title={`View ${u.email}'s projects`}
                            aria-label={`View ${u.email}'s projects`}
                          >
                            <Folder size={13} />
                          </button>
                          <button
                            type="button"
                            className="card-icon-btn"
                            onClick={() => onJumpToUserEmails?.(u.email)}
                            title={`View emails sent to ${u.email}`}
                            aria-label={`View emails sent to ${u.email}`}
                          >
                            <Mail size={13} />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                className="card-icon-btn"
                                onClick={() => {
                                  setBanTargetUser(null);
                                  setResetTargetUser(u);
                                  setResetPasswordVal('');
                                }}
                                title={`Set password for ${u.email}`}
                                aria-label={`Set password for ${u.email}`}
                              >
                                <KeyRound size={13} />
                              </button>
                              {u.isBanned ? (
                                <button
                                  type="button"
                                  className="card-icon-btn"
                                  onClick={() => onUnbanUser(u)}
                                  disabled={busyUserId === u.id}
                                  title={`Unban ${u.email}`}
                                  aria-label={`Unban ${u.email}`}
                                >
                                  <CheckCircle2 size={13} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="card-icon-btn card-icon-btn--danger"
                                  onClick={() => {
                                    setResetTargetUser(null);
                                    setBanTargetUser(u);
                                    setBanReasonVal('');
                                  }}
                                  disabled={busyUserId === u.id}
                                  title={`Ban / restrict ${u.email}`}
                                  aria-label={`Ban / restrict ${u.email}`}
                                >
                                  <Ban size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                className="card-icon-btn card-icon-btn--danger"
                                onClick={() => onDeleteUser(u)}
                                disabled={busyUserId === u.id}
                                title={`Delete ${u.email}`}
                                aria-label={`Delete ${u.email}`}
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : usersSlice.error ? (
          <SectionErrorCard
            title="Could not load users directory"
            message={usersSlice.error}
            onRetry={onRetry}
          />
        ) : (
          <TableSkeleton rows={6} />
        )}
      </section>
    </div>
  );
}
