import {
  Bell,
  BellOff,
  Cloud,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  Users,
} from 'lucide-react';
import NotificationsPopover from './NotificationsPopover';
import '../styles/auth.css';

export default function Header({
  theme,
  onToggleTheme,
  onNewTask,
  userEmail,
  syncing = false,
  collaboratorCount = 0,
  onOpenCollaborators,
  emailRemindersEnabled = true,
  userTimezone = '',
  onToggleEmailReminders,
  onSignOut,
  isViewingCollabProject = false,
  onToggleMobileSidebar,
  isAdmin = false,
  onOpenAdmin,
  onOpenCommandPalette,
  notifications = [],
  unreadNotificationCount = 0,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenNotificationTask,
}) {
  const isDark = theme === 'dark';

  return (
    <header className="app-header">
      <div className="brand">
        {onToggleMobileSidebar && (
          <button
            type="button"
            className="btn btn-icon mobile-sidebar-toggle"
            onClick={onToggleMobileSidebar}
            aria-label="Open projects and filters menu"
            title="Projects & Filters"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
        )}
        <span className="brand-mark" aria-hidden="true">
          <span className="brand-mark-bar" />
          <span className="brand-mark-bar" />
          <span className="brand-mark-bar" />
        </span>
        <div className="brand-text">
          <span className="brand-title">Slate</span>
          <span className="brand-subtitle">Personal Task Board</span>
        </div>
      </div>

      <div className="header-actions">
        {userEmail && onOpenCommandPalette && (
          <button
            type="button"
            className="btn btn-ghost v2-cmdk-trigger"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette (Cmd+K)"
            title="Quick Search & Commands (Cmd/Ctrl+K)"
          >
            <Search size={15} aria-hidden="true" />
            <span className="btn-label">Search</span>
            <kbd className="v2-cmdk-kbd">⌘K</kbd>
          </button>
        )}

        {userEmail && (
          <div
            className={`user-pill${syncing ? ' is-syncing' : ''}`}
            title={syncing ? `${userEmail} (Syncing…)` : `${userEmail} (Synced)`}
          >
            <Cloud size={14} className="user-pill-icon" aria-hidden="true" />
            <span className="user-pill-email">{userEmail}</span>
            <span className="sync-dot" aria-hidden="true" />
          </div>
        )}

        {userEmail && (
          <NotificationsPopover
            notifications={notifications}
            unreadCount={unreadNotificationCount}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllNotificationsRead}
            onOpenTask={onOpenNotificationTask}
          />
        )}

        {userEmail && isAdmin && onOpenAdmin && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onOpenAdmin}
            title="Open Admin Dashboard (/admin)"
          >
            <Shield size={16} aria-hidden="true" />
            <span className="btn-label">Admin</span>
          </button>
        )}

        {userEmail && onOpenCollaborators && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onOpenCollaborators}
            title="Manage collaborators"
          >
            <Users size={16} aria-hidden="true" />
            <span className="btn-label">Collaborators</span>
            {collaboratorCount > 0 && (
              <span className="header-count-pill">{collaboratorCount}</span>
            )}
          </button>
        )}

        {userEmail && onToggleEmailReminders && (
          <button
            type="button"
            className={`btn btn-icon${emailRemindersEnabled ? ' is-reminders-on' : ''}`}
            onClick={onToggleEmailReminders}
            aria-pressed={emailRemindersEnabled}
            aria-label={
              emailRemindersEnabled
                ? 'Daily email reminders are on. Click to pause.'
                : 'Daily email reminders are paused. Click to enable.'
            }
            title={
              emailRemindersEnabled
                ? `Daily email reminders: ON${userTimezone ? ` (${userTimezone})` : ''} — click to pause`
                : 'Daily email reminders: PAUSED — click to enable'
            }
          >
            {emailRemindersEnabled ? (
              <Bell size={16} aria-hidden="true" />
            ) : (
              <BellOff size={16} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          className="btn btn-icon"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>

        {userEmail && onSignOut && (
          <button
            type="button"
            className="btn btn-ghost header-signout-btn"
            onClick={onSignOut}
            title="Sign out"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="btn-label">Sign Out</span>
          </button>
        )}

        {!isViewingCollabProject && (
          <button type="button" className="btn btn-primary" onClick={onNewTask}>
            <Plus size={17} aria-hidden="true" />
            <span className="btn-label">New Task</span>
          </button>
        )}
      </div>
    </header>
  );
}
