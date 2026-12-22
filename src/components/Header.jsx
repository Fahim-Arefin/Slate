import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  LogOut,
  Mail,
  MailX,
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
  onOpenShortcuts,
  notifications = [],
  unreadNotificationCount = 0,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenNotificationTask,
}) {
  const isDark = theme === 'dark';
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountWrapRef = useRef(null);

  const userInitial = (userEmail?.trim()?.[0] || '?').toUpperCase();
  const hasTeamAdminGroup = Boolean(
    userEmail && (onOpenCollaborators || (isAdmin && onOpenAdmin)),
  );
  const hasAlertsHelpGroup = Boolean(
    userEmail || onOpenShortcuts,
  );

  useEffect(() => {
    if (!accountMenuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (accountWrapRef.current && !accountWrapRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setAccountMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  return (
    <header className="app-header">
      {/* Zone 1: Brand & Mobile Nav */}
      <div className="header-left">
        <div className="brand">
          {onToggleMobileSidebar && (
            <button
              type="button"
              className="btn btn-icon mobile-sidebar-toggle"
              onClick={onToggleMobileSidebar}
              aria-label="Open projects and filters menu"
              title="Projects & Navigation"
            >
              <Menu size={18} aria-hidden="true" />
            </button>
          )}
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-mark-bar" />
            <span className="brand-mark-bar" />
            <span className="brand-mark-bar" />
          </span>
          <span className="brand-title">Slate</span>
        </div>
      </div>

      {/* Zone 2: Centered Command Palette Trigger */}
      <div className="header-center">
        {userEmail && onOpenCommandPalette && (
          <button
            type="button"
            className="btn btn-ghost v2-cmdk-trigger"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette (Cmd+K)"
            title="Search or jump… (Cmd/Ctrl+K)"
          >
            <Search size={15} aria-hidden="true" />
            <span className="v2-cmdk-placeholder">Search or jump…</span>
            <kbd className="v2-kbd">⌘K</kbd>
          </button>
        )}
      </div>

      {/* Zone 3: Grouped Actions & Primary CTA */}
      <div className="header-actions">
        {/* Group 1: Team / Admin */}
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

        {hasTeamAdminGroup && hasAlertsHelpGroup && (
          <span className="header-divider" aria-hidden="true" />
        )}

        {/* Group 2: Alerts & Help */}
        {userEmail && (
          <NotificationsPopover
            notifications={notifications}
            unreadCount={unreadNotificationCount}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllNotificationsRead}
            onOpenTask={onOpenNotificationTask}
          />
        )}

        {userEmail && onToggleEmailReminders && (
          <button
            type="button"
            className={`btn btn-icon${emailRemindersEnabled ? ' is-reminders-on' : ''}`}
            onClick={onToggleEmailReminders}
            aria-pressed={emailRemindersEnabled}
            aria-label={
              emailRemindersEnabled
                ? 'Daily email digest reminders are on. Click to pause.'
                : 'Daily email digest reminders are paused. Click to enable.'
            }
            title={
              emailRemindersEnabled
                ? `Email digest reminders: ON${userTimezone ? ` (${userTimezone})` : ''} — click to pause`
                : 'Email digest reminders: PAUSED — click to enable'
            }
          >
            {emailRemindersEnabled ? (
              <Mail size={16} aria-hidden="true" />
            ) : (
              <MailX size={16} aria-hidden="true" />
            )}
          </button>
        )}

        {onOpenShortcuts && (
          <button
            type="button"
            className="btn btn-icon"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts"
          >
            <Keyboard size={16} aria-hidden="true" />
          </button>
        )}

        {hasAlertsHelpGroup && (
          <span className="header-divider" aria-hidden="true" />
        )}

        {/* Group 3: Preferences & Account */}
        <button
          type="button"
          className="btn btn-icon"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>

        {userEmail && (
          <div className="header-account-wrap" ref={accountWrapRef}>
            <button
              type="button"
              className={`header-avatar-btn${syncing ? ' is-syncing' : ''}`}
              onClick={() => setAccountMenuOpen((open) => !open)}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              aria-label={`Account menu for ${userEmail}`}
              title={syncing ? `${userEmail} (Syncing…)` : `${userEmail} (Synced)`}
            >
              <span className="header-avatar-initial" aria-hidden="true">
                {userInitial}
              </span>
              <span className="sync-dot" aria-hidden="true" />
            </button>

            {accountMenuOpen && (
              <div className="header-account-menu" role="menu">
                <div className="header-account-info">
                  <span className="header-account-email" title={userEmail}>
                    {userEmail}
                  </span>
                  <span className={`header-account-sync${syncing ? ' is-syncing' : ''}`}>
                    <span className="sync-dot" aria-hidden="true" />
                    <span>{syncing ? 'Syncing…' : 'Synced'}</span>
                  </span>
                </div>
                {onSignOut && (
                  <button
                    type="button"
                    className="header-account-signout"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSignOut();
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Primary CTA */}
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
