import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { adminSignOutOtherSessions } from '../../services/adminApi.js';
import {
  ACTION_META,
  canManageTargetRole,
  describeActivity,
  formatRoleLabel,
  SECURITY_ACTIONS,
} from '../../utils/adminTelemetry.js';
import { formatDateTime } from './adminShared.jsx';

export default function AdminSecurityTab({
  currentUser,
  session,
  effectiveRole,
  isReadOnly,
  defaultProjectLimit,
  usersList,
  activityLogs,
  busyUserId,
  onUpdateOwnPassword,
  onUnbanUser,
  onInspectUser,
  onJumpToUsersFilter,
  showToast,
}) {
  const [ownPassword, setOwnPassword] = useState('');
  const [showOwnPassword, setShowOwnPassword] = useState(false);
  const [updatingOwnPwd, setUpdatingOwnPwd] = useState(false);
  const [revokingSessions, setRevokingSessions] = useState(false);

  const privilegedUsers = useMemo(
    () =>
      usersList
        .filter((u) => u.role === 'super_admin' || u.role === 'admin' || u.role === 'viewer')
        .sort((a, b) => {
          const order = { super_admin: 0, admin: 1, viewer: 2 };
          return (order[a.role] ?? 9) - (order[b.role] ?? 9);
        }),
    [usersList],
  );

  const bannedUsers = useMemo(() => usersList.filter((u) => u.isBanned), [usersList]);
  const unverifiedCount = useMemo(
    () => usersList.filter((u) => !u.emailConfirmed).length,
    [usersList],
  );

  const securityEvents = useMemo(
    () => activityLogs.filter((l) => SECURITY_ACTIONS.includes(l.action)).slice(0, 12),
    [activityLogs],
  );

  const handleOwnPwdSubmit = async (e) => {
    e.preventDefault();
    if (ownPassword.length < 6 || updatingOwnPwd) return;
    setUpdatingOwnPwd(true);
    try {
      const res = await onUpdateOwnPassword?.(ownPassword);
      if (res?.error) {
        showToast?.({ message: res.error.message || 'Could not update password.', variant: 'error' });
      } else {
        setOwnPassword('');
        showToast?.({ message: 'Your account password has been updated.' });
      }
    } finally {
      setUpdatingOwnPwd(false);
    }
  };

  const handleRevokeOthers = async () => {
    if (revokingSessions) return;
    setRevokingSessions(true);
    try {
      await adminSignOutOtherSessions();
      showToast?.({ message: 'Signed out all other active devices.' });
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not revoke sessions.', variant: 'error' });
    } finally {
      setRevokingSessions(false);
    }
  };

  const matrixRows = [
    { cap: 'Own workspace (projects & tasks)', user: `Yes (max ${defaultProjectLimit})`, viewer: `Yes (max ${defaultProjectLimit})`, admin: `Yes (max ${defaultProjectLimit})`, super_admin: `Yes (max ${defaultProjectLimit})` },
    { cap: 'Access /admin Console', user: 'No', viewer: 'Read-Only', admin: 'Full', super_admin: 'Full' },
    { cap: 'View Users, Projects, Activities, Emails, Storage', user: 'No', viewer: 'Yes', admin: 'Yes', super_admin: 'Yes' },
    { cap: 'Export CSV / JSON Reports', user: 'No', viewer: 'Yes', admin: 'Yes', super_admin: 'Yes' },
    { cap: 'Create / Edit / Ban / Delete Users & Viewers', user: 'No', viewer: 'No', admin: 'Yes', super_admin: 'Yes' },
    { cap: 'Update Global & User Project Limits', user: 'No', viewer: 'No', admin: 'Yes', super_admin: 'Yes' },
    { cap: 'Clean Storage Orphans & Prune Old Logs', user: 'No', viewer: 'No', admin: 'Yes', super_admin: 'Yes' },
    { cap: 'Send Test Email & Retry Failed Emails', user: 'No', viewer: 'No', admin: 'Yes', super_admin: 'Yes' },
    { cap: 'Manage Admin & Super Admin Roles', user: 'No', viewer: 'No', admin: 'No', super_admin: 'Yes' },
    { cap: 'Change Own Password', user: 'Yes', viewer: 'Yes', admin: 'Yes', super_admin: 'Yes' },
  ];

  const renderCell = (val) => {
    const isNo = val === 'No';
    return (
      <span className={isNo ? 'admin-matrix-no' : 'admin-matrix-yes'}>
        {val}
      </span>
    );
  };

  return (
    <div className="admin-panel-stack">
      <div className="admin-insights-grid">
        {/* Change My Password (Enabled for ALL console roles including viewer) */}
        <section className="admin-card">
          <h2 className="admin-card-title">Change My Password</h2>
          <p className="admin-card-sub">
            Signed in as <strong>{currentUser?.email || session?.user?.email || 'your account'}</strong>.
            Update your password anytime.
          </p>
          <form className="admin-own-pwd-form" onSubmit={handleOwnPwdSubmit}>
            <div className="password-input-wrap">
              <input
                type={showOwnPassword ? 'text' : 'password'}
                className="field-input password-field-input"
                placeholder="Enter new password (min 6 chars)"
                value={ownPassword}
                onChange={(e) => setOwnPassword(e.target.value)}
                minLength={6}
                required
                disabled={updatingOwnPwd}
              />
              <button
                type="button"
                className="password-eye-btn"
                onClick={() => setShowOwnPassword((v) => !v)}
                aria-label={showOwnPassword ? 'Hide password' : 'Show password'}
              >
                {showOwnPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={updatingOwnPwd || ownPassword.length < 6}
            >
              {updatingOwnPwd ? 'Updating…' : 'Update My Password'}
            </button>
          </form>
        </section>

        {/* Current Session */}
        <section className="admin-card">
          <h2 className="admin-card-title">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Current Session</span>
          </h2>
          <p className="admin-card-sub">Active authentication context and session hygiene.</p>
          <div className="admin-session-grid">
            <div>
              <span className="admin-kpi-label">Email</span>
              <div className="admin-session-val">{currentUser?.email || session?.user?.email || '—'}</div>
            </div>
            <div>
              <span className="admin-kpi-label">Role</span>
              <div className="admin-session-val">
                <span className={`role-pill role-pill--${effectiveRole || 'user'}`}>
                  {effectiveRole === 'super_admin' && <Crown size={10} aria-hidden="true" />}
                  <span>{formatRoleLabel(effectiveRole || 'user')}</span>
                </span>
              </div>
            </div>
            <div>
              <span className="admin-kpi-label">Provider</span>
              <div className="admin-session-val">
                {session?.user?.app_metadata?.provider || 'email'}
              </div>
            </div>
            <div>
              <span className="admin-kpi-label">Last Sign In</span>
              <div className="admin-session-val">
                {formatDateTime(session?.user?.last_sign_in_at)}
              </div>
            </div>
          </div>
          <div className="admin-session-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleRevokeOthers}
              disabled={revokingSessions}
            >
              <LogOut size={13} aria-hidden="true" />
              <span>{revokingSessions ? 'Revoking…' : 'Sign Out Other Devices'}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Dynamic Role Permissions Matrix */}
      <section className="admin-card" aria-label="Role permissions matrix">
        <div className="admin-card-header">
          <h2 className="admin-card-title">Role Permissions Matrix</h2>
          <p className="admin-card-sub">
            Live permission rules across Slate. Current global default project limit:{' '}
            <strong>{defaultProjectLimit}</strong> per user.
          </p>
        </div>
        <div className="admin-table-wrap" tabIndex={0}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th>User</th>
                <th>Viewer</th>
                <th>Admin</th>
                <th>Super Admin</th>
              </tr>
            </thead>
            <tbody>
              {matrixRows.map((row) => (
                <tr key={row.cap}>
                  <td>{row.cap}</td>
                  <td>{renderCell(row.user)}</td>
                  <td>{renderCell(row.viewer)}</td>
                  <td>{renderCell(row.admin)}</td>
                  <td>{renderCell(row.super_admin)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Security Audit Snapshot */}
      <div className="admin-insights-grid">
        <section className="admin-card">
          <div className="admin-card-header admin-card-header--split">
            <div>
              <h2 className="admin-card-title">Privileged Accounts ({privilegedUsers.length})</h2>
              <p className="admin-card-sub">Accounts with access to <code>/admin</code>.</p>
            </div>
            {unverifiedCount > 0 && (
              <button
                type="button"
                className="admin-alert-chip admin-alert-chip--warn"
                onClick={() => onJumpToUsersFilter?.({ status: 'unverified' })}
              >
                {unverifiedCount} unverified
              </button>
            )}
          </div>
          <ul className="admin-security-list">
            {privilegedUsers.map((u) => (
              <li key={u.id} className="admin-security-row">
                <button
                  type="button"
                  className="admin-email-link"
                  onClick={() => onInspectUser?.(u.email)}
                >
                  {u.email}
                </button>
                <span className={`role-pill role-pill--${u.role}`}>
                  {u.role === 'super_admin' && <Crown size={10} aria-hidden="true" />}
                  <span>{formatRoleLabel(u.role)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="admin-card">
          <div className="admin-card-header">
            <h2 className="admin-card-title">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>Banned / Restricted Accounts ({bannedUsers.length})</span>
            </h2>
            <p className="admin-card-sub">Users blocked from signing in to Slate.</p>
          </div>
          {bannedUsers.length === 0 ? (
            <p className="admin-empty-state">No accounts are currently restricted.</p>
          ) : (
            <ul className="admin-security-list">
              {bannedUsers.map((u) => (
                <li key={u.id} className="admin-security-row admin-security-row--wrap">
                  <div className="admin-user-cell">
                    <button
                      type="button"
                      className="admin-email-link"
                      onClick={() => onInspectUser?.(u.email)}
                    >
                      {u.email}
                    </button>
                    {u.banReason && (
                      <span className="admin-ban-reason-inline">Reason: {u.banReason}</span>
                    )}
                  </div>
                  {!isReadOnly && canManageTargetRole(effectiveRole, u.role) && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busyUserId === u.id}
                      onClick={() => onUnbanUser?.(u)}
                    >
                      <CheckCircle2 size={13} aria-hidden="true" />
                      <span>Unban</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-card admin-card--span2">
          <div className="admin-card-header">
            <h2 className="admin-card-title">Recent Security Events</h2>
            <p className="admin-card-sub">Role updates, bans, password changes, log pruning, and storage cleanups.</p>
          </div>
          {securityEvents.length === 0 ? (
            <p className="admin-empty-state">No security events logged recently.</p>
          ) : (
            <ul className="admin-activity-list">
              {securityEvents.map((log) => {
                const meta = ACTION_META[log.action] || { label: log.action, tone: 'neutral' };
                return (
                  <li key={log.id} className="admin-activity-row">
                    <span className={`activity-badge activity-badge--${meta.tone}`}>{meta.label}</span>
                    <div className="admin-activity-body">
                      <span className="admin-activity-desc">{describeActivity(log)}</span>
                      <span className="admin-activity-actor">
                        by <strong>{log.actor_email || 'system'}</strong>
                      </span>
                    </div>
                    <time className="admin-activity-time" dateTime={log.created_at}>
                      {formatDateTime(log.created_at)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
