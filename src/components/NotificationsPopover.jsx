import { useMemo, useState } from 'react';
import {
  Ban,
  Bell,
  BookOpen,
  Building2,
  CheckCheck,
  CheckCircle2,
  CheckSquare,
  Clock,
  MessageSquare,
  Pencil,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { useEffect, useRef } from 'react';

function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return '';

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;

  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(
    new Date(ts)
  );
}

const TYPE_META = {
  task_assigned: { icon: UserPlus, tone: 'assigned' },
  task_completed: { icon: CheckCircle2, tone: 'completed' },
  comment_added: { icon: MessageSquare, tone: 'comment' },
  task_blocked: { icon: Ban, tone: 'blocked' },
  task_unblocked: { icon: Unlock, tone: 'unblocked' },
  task_updated: { icon: Pencil, tone: 'updated' },
  subtask_updated: { icon: CheckSquare, tone: 'checklist' },
  daily_guidance: { icon: BookOpen, tone: 'guidance' },
  waqt_started: { icon: Clock, tone: 'waqt' },
  masjid_reminder: { icon: Building2, tone: 'masjid' },
};

const RELIGIOUS_TYPES = new Set(['daily_guidance', 'waqt_started', 'masjid_reminder']);

export default function NotificationsPopover({
  notifications = [],
  unreadCount = 0,
  onMarkRead,
  onMarkAllRead,
  onOpenTask,
  onOpenGuidance,
}) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const wrapRef = useRef(null);

  const religiousCount = useMemo(
    () => notifications.filter((n) => RELIGIOUS_TYPES.has(n.type)).length,
    [notifications],
  );
  const religiousUnread = useMemo(
    () => notifications.filter((n) => RELIGIOUS_TYPES.has(n.type) && !n.read_at).length,
    [notifications],
  );
  const taskUnread = useMemo(
    () => notifications.filter((n) => !RELIGIOUS_TYPES.has(n.type) && !n.read_at).length,
    [notifications],
  );
  const filteredNotifications = useMemo(() => {
    if (activeTab === 'religious') {
      return notifications.filter((n) => RELIGIOUS_TYPES.has(n.type));
    }
    if (activeTab === 'tasks') {
      return notifications.filter((n) => !RELIGIOUS_TYPES.has(n.type));
    }
    return notifications;
  }, [notifications, activeTab]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleNotificationClick = (notification) => {
    if (!notification.read_at) {
      onMarkRead?.(notification.id);
    }
    if (
      notification.type === 'daily_guidance' ||
      notification.type === 'waqt_started' ||
      notification.type === 'masjid_reminder'
    ) {
      onOpenGuidance?.(notification);
    } else if (notification.task_id) {
      onOpenTask?.(notification);
    }
    setOpen(false);
  };

  const badgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  return (
    <div ref={wrapRef} className="v2-notif-wrap">
      <button
        type="button"
        className={`card-icon-btn v2-notif-btn${open ? ' is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        title="Notifications"
      >
        <Bell size={17} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="v2-notif-badge" aria-hidden="true">
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div className="v2-notif-popover" role="dialog" aria-label="Notifications">
          <div className="v2-notif-header">
            <h3 className="v2-notif-title">Notifications</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                className="v2-notif-mark-all"
                onClick={() => onMarkAllRead?.()}
              >
                <CheckCheck size={14} aria-hidden="true" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {religiousCount > 0 && (
            <div className="v2-notif-tabs" role="tablist" aria-label="Filter notifications">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'all'}
                className={`v2-notif-tab${activeTab === 'all' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                All{unreadCount > 0 ? ` (${unreadCount})` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'religious'}
                className={`v2-notif-tab${activeTab === 'religious' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('religious')}
              >
                Prayers &amp; Guidance{religiousUnread > 0 ? ` (${religiousUnread})` : ''}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tasks'}
                className={`v2-notif-tab${activeTab === 'tasks' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('tasks')}
              >
                Tasks{taskUnread > 0 ? ` (${taskUnread})` : ''}
              </button>
            </div>
          )}

          <div className="v2-notif-list">
            {filteredNotifications.length === 0 ? (
              <div className="v2-notif-empty">
                <Bell size={20} aria-hidden="true" />
                <p>No notifications in this tab.</p>
              </div>
            ) : (
              filteredNotifications.map((n) => {
                const isUnread = !n.read_at;
                const meta = TYPE_META[n.type] || { icon: Bell, tone: 'default' };
                const Icon = meta.icon;

                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`v2-notif-item${isUnread ? ' is-unread' : ''}`}
                    onClick={() => handleNotificationClick(n)}
                  >
                    <span className={`v2-notif-icon v2-notif-icon--${meta.tone}`} aria-hidden="true">
                      <Icon size={14} />
                    </span>

                    <div className="v2-notif-content">
                      <p className="v2-notif-message">{n.message}</p>
                      <div className="v2-notif-meta">
                        {n.actor_email && <span className="v2-notif-actor">{n.actor_email}</span>}
                        <span className="v2-notif-time">{formatRelativeTime(n.created_at)}</span>
                        {n.type === 'daily_guidance' && (
                          <span className="v2-notif-vault-tag">
                            {n.isToday ? "Open Today's Guidance" : 'View in Vault'}
                          </span>
                        )}
                        {(n.type === 'waqt_started' || n.type === 'masjid_reminder') && (
                          <span className="v2-notif-vault-tag">Open Prayers</span>
                        )}
                      </div>
                    </div>

                    {isUnread && <span className="v2-notif-dot" aria-label="Unread" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
