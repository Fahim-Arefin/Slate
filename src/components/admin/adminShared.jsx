import { AlertCircle, ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export function formatDateTime(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function SectionErrorCard({ title, message, onRetry, compact = false }) {
  return (
    <div
      className={`admin-error-card${compact ? ' admin-error-card--compact' : ''}`}
      role="alert"
    >
      <AlertCircle size={compact ? 17 : 20} className="admin-error-icon" aria-hidden="true" />
      <div className="admin-error-body">
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function KpiSkeletonCard() {
  return (
    <div className="admin-kpi-card admin-skeleton-box" aria-busy="true" aria-hidden="true" inert="">
      <div className="admin-kpi-top">
        <span className="admin-skel-bar admin-skel-bar--sm" />
        <span className="admin-skel-dot" />
      </div>
      <span className="admin-skel-bar admin-skel-bar--lg" />
      <span className="admin-skel-bar admin-skel-bar--md" />
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="admin-skeleton-table" aria-busy="true" aria-hidden="true" inert="">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="admin-skeleton-row">
          <span className="admin-skel-bar admin-skel-bar--md" />
          <span className="admin-skel-bar admin-skel-bar--sm" />
          <span className="admin-skel-bar admin-skel-bar--md" />
          <span className="admin-skel-bar admin-skel-bar--sm" />
        </div>
      ))}
    </div>
  );
}

export function QuotaSkeletonCard() {
  return (
    <section className="admin-card admin-skeleton-box" aria-busy="true" aria-hidden="true" inert="">
      <div className="admin-card-header admin-card-header--split">
        <div className="admin-skel-stack">
          <span className="admin-skel-bar admin-skel-bar--md" />
          <span className="admin-skel-bar admin-skel-bar--lg" />
        </div>
        <span className="admin-skel-pill" />
      </div>
      <div className="admin-email-quota-grid">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="admin-quota-stat">
            <span className="admin-skel-bar admin-skel-bar--sm" />
            <span className="admin-skel-bar admin-skel-bar--lg" />
            <span className="admin-skel-bar admin-skel-bar--md" />
          </div>
        ))}
      </div>
      <div className="admin-skel-bar admin-skel-bar--full" />
    </section>
  );
}

export function SortableTh({ label, sortKey, currentSort, onSort, className = '' }) {
  const isActive = currentSort?.key === sortKey;
  const dir = isActive ? currentSort.dir : null;
  const Icon = !isActive ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      className={className}
      aria-sort={isActive ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        className={`admin-sort-btn${isActive ? ' is-active' : ''}`}
        onClick={() => onSort(sortKey)}
      >
        <span>{label}</span>
        <Icon size={12} aria-hidden="true" />
      </button>
    </th>
  );
}

export function UserAvatarButton({ user, email, avatarUrl, onPreview, size = 'md' }) {
  const cleanEmail = email || user?.email || '?';
  const cleanAvatar = avatarUrl ?? user?.avatarUrl ?? null;
  const sizeClass = size === 'sm' ? ' admin-user-avatar--sm' : '';
  if (cleanAvatar) {
    return (
      <button
        type="button"
        className="admin-avatar-btn"
        onClick={(e) => {
          e.stopPropagation();
          onPreview?.({ url: cleanAvatar, email: cleanEmail });
        }}
        title={`View ${cleanEmail}'s profile photo`}
        aria-label={`View ${cleanEmail}'s profile photo`}
      >
        <img
          src={cleanAvatar}
          alt={cleanEmail}
          className={`admin-user-avatar${sizeClass}`}
        />
      </button>
    );
  }
  return (
    <span
      className={`admin-user-avatar-fallback${size === 'sm' ? ' admin-user-avatar-fallback--sm' : ''}`}
      aria-hidden="true"
    >
      {cleanEmail.charAt(0).toUpperCase()}
    </span>
  );
}
