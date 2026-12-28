import { useEffect, useMemo } from 'react';
import { Activity, Crown, Folder, Mail, Users, X } from 'lucide-react';
import {
  ACTION_META,
  describeActivity,
  EMAIL_KIND_META,
  formatRoleLabel,
  formatStorageSize,
} from '../../utils/adminTelemetry.js';
import { formatDateTime, UserAvatarButton } from './adminShared.jsx';

export default function AdminUserDrawer({
  targetEmail,
  usersList,
  projectsList,
  activityLogs,
  emailLogs,
  defaultProjectLimit,
  onClose,
  onJumpToUsersFilter,
  onJumpToUserActivities,
  onJumpToUserProjects,
  onJumpToUserEmails,
  onPreviewAvatar,
}) {
  const cleanEmail = (targetEmail || '').trim().toLowerCase();

  useEffect(() => {
    if (!cleanEmail) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cleanEmail, onClose]);

  const user = useMemo(
    () => usersList.find((u) => u.email === cleanEmail) || null,
    [usersList, cleanEmail],
  );

  const ownedProjects = useMemo(
    () => projectsList.filter((p) => p.ownerEmail === cleanEmail),
    [projectsList, cleanEmail],
  );

  const collabProjects = useMemo(
    () =>
      projectsList.filter((p) =>
        (p.collaborators || []).some((c) => c.email === cleanEmail),
      ),
    [projectsList, cleanEmail],
  );

  const userActivities = useMemo(
    () =>
      activityLogs
        .filter(
          (l) =>
            (l.actor_email || '').toLowerCase() === cleanEmail ||
            (l.target_email || '').toLowerCase() === cleanEmail,
        )
        .slice(0, 8),
    [activityLogs, cleanEmail],
  );

  const userEmails = useMemo(
    () =>
      emailLogs
        .filter((e) => (e.recipient_email || '').toLowerCase() === cleanEmail)
        .slice(0, 5),
    [emailLogs, cleanEmail],
  );

  if (!cleanEmail) return null;

  return (
    <div className="admin-drawer-backdrop" onClick={onClose} role="presentation">
      <aside
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`User inspector for ${cleanEmail}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="admin-drawer-header">
          <div className="admin-user-identity">
            <UserAvatarButton
              email={cleanEmail}
              avatarUrl={user?.avatarUrl}
              onPreview={onPreviewAvatar}
            />
            <div className="admin-user-cell">
              <strong className="admin-drawer-title">{cleanEmail}</strong>
              <div className="admin-drawer-badges">
                {user && (
                  <span className={`role-pill role-pill--${user.role}`}>
                    {user.role === 'super_admin' && <Crown size={10} aria-hidden="true" />}
                    <span>{formatRoleLabel(user.role)}</span>
                  </span>
                )}
                {user && (
                  <span className={`activity-badge ${user.emailConfirmed ? 'activity-badge--success' : 'activity-badge--warn'}`}>
                    {user.emailConfirmed ? 'Verified' : 'Unverified'}
                  </span>
                )}
                {user?.isBanned && <span className="admin-banned-tag">BANNED</span>}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={onClose}
            aria-label="Close user inspector"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="admin-drawer-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onClose?.();
              onJumpToUsersFilter?.({ q: cleanEmail });
            }}
          >
            <Users size={13} aria-hidden="true" />
            <span>Users</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onClose?.();
              onJumpToUserActivities?.(cleanEmail);
            }}
          >
            <Activity size={13} aria-hidden="true" />
            <span>Activities</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onClose?.();
              onJumpToUserProjects?.(cleanEmail);
            }}
          >
            <Folder size={13} aria-hidden="true" />
            <span>Projects</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onClose?.();
              onJumpToUserEmails?.(cleanEmail);
            }}
          >
            <Mail size={13} aria-hidden="true" />
            <span>Emails</span>
          </button>
        </div>

        <div className="admin-drawer-body">
          {user?.isBanned && user?.banReason && (
            <div className="admin-drawer-alert">
              <strong>Ban Reason:</strong> {user.banReason}
            </div>
          )}

          {user && (
            <section className="admin-drawer-section">
              <h3>Overview</h3>
              <div className="admin-drawer-stats-grid">
                <div className="admin-drawer-stat">
                  <span className="admin-kpi-label">Projects</span>
                  <strong>{user.projectsCount} / {user.effectiveProjectLimit ?? defaultProjectLimit}</strong>
                </div>
                <div className="admin-drawer-stat">
                  <span className="admin-kpi-label">Storage</span>
                  <strong>{formatStorageSize(user.storageBytes || 0)}</strong>
                </div>
                <div className="admin-drawer-stat">
                  <span className="admin-kpi-label">Tasks Owned</span>
                  <strong>{user.tasksOwned} ({user.tasksDone} done)</strong>
                </div>
                <div className="admin-drawer-stat">
                  <span className="admin-kpi-label">Assigned</span>
                  <strong>{user.tasksAssigned}</strong>
                </div>
                <div className="admin-drawer-stat">
                  <span className="admin-kpi-label">Overdue</span>
                  <strong className={user.tasksOverdue > 0 ? 'is-overdue' : ''}>{user.tasksOverdue}</strong>
                </div>
                <div className="admin-drawer-stat">
                  <span className="admin-kpi-label">Blocked</span>
                  <strong className={(user.tasksBlocked || 0) > 0 ? 'is-overdue' : ''}>{user.tasksBlocked || 0}</strong>
                </div>
              </div>
              <p className="admin-user-meta">
                Joined {formatDateTime(user.createdAt)} · Last sign-in {formatDateTime(user.lastSignInAt)}
              </p>
            </section>
          )}

          <section className="admin-drawer-section">
            <h3>Owned Projects ({ownedProjects.length})</h3>
            {ownedProjects.length === 0 ? (
              <p className="admin-user-meta">No owned projects.</p>
            ) : (
              <ul className="admin-drawer-list">
                {ownedProjects.map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span className="admin-user-meta">{p.doneCount}/{p.tasksCount} done</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="admin-drawer-section">
            <h3>Collaborating On ({collabProjects.length})</h3>
            {collabProjects.length === 0 ? (
              <p className="admin-user-meta">Not assigned to any shared projects.</p>
            ) : (
              <ul className="admin-drawer-list">
                {collabProjects.map((p) => (
                  <li key={p.id}>
                    <span>{p.name}</span>
                    <span className="admin-user-meta">owner: {p.ownerEmail}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="admin-drawer-section">
            <h3>Recent Activity ({userActivities.length})</h3>
            {userActivities.length === 0 ? (
              <p className="admin-user-meta">No recent activity found in loaded window.</p>
            ) : (
              <ul className="admin-drawer-list admin-drawer-list--stacked">
                {userActivities.map((l) => {
                  const meta = ACTION_META[l.action] || { label: l.action, tone: 'neutral' };
                  return (
                    <li key={l.id}>
                      <div className="admin-drawer-activity-top">
                        <span className={`activity-badge activity-badge--${meta.tone}`}>{meta.label}</span>
                        <time className="admin-user-meta">{formatDateTime(l.created_at)}</time>
                      </div>
                      <span className="admin-drawer-activity-desc">{describeActivity(l)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="admin-drawer-section">
            <h3>Recent Emails ({userEmails.length})</h3>
            {userEmails.length === 0 ? (
              <p className="admin-user-meta">No recent emails found in loaded window.</p>
            ) : (
              <ul className="admin-drawer-list admin-drawer-list--stacked">
                {userEmails.map((em) => {
                  const meta = EMAIL_KIND_META[em.kind] || { label: em.kind, tone: 'neutral' };
                  return (
                    <li key={em.id}>
                      <div className="admin-drawer-activity-top">
                        <span className={`activity-badge activity-badge--${meta.tone}`}>{meta.label}</span>
                        <span className={`activity-badge ${em.status === 'failed' ? 'activity-badge--danger' : 'activity-badge--success'}`}>
                          {em.status}
                        </span>
                      </div>
                      <span className="admin-drawer-activity-desc">{em.subject || '—'}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
