import { useEffect, useId, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Keyboard,
  LogOut,
  Mail,
  MailX,
  Menu,
  Moon,
  MoonStar,
  Plus,
  Search,
  Shield,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import ImageCropperModal from './ImageCropperModal';
import NotificationsPopover from './NotificationsPopover';
import '../styles/auth.css';

function SlateLogo() {
  const gradId = useId();
  const topGradId = `${gradId}-top`;
  const midGradId = `${gradId}-mid`;
  const botGradId = `${gradId}-bot`;

  return (
    <svg
      className="brand-logo-svg"
      viewBox="0 0 32 32"
      width="30"
      height="30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={topGradId} x1="4" y1="3" x2="28" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id={midGradId} x1="4" y1="11" x2="28" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id={botGradId} x1="4" y1="17" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#312E81" />
        </linearGradient>
      </defs>
      {/* Bottom slate tile */}
      <path
        d="M16 28.5L4.5 22.1C3.83 21.73 3.83 20.77 4.5 20.4L7.4 18.8L16 23.6L24.6 18.8L27.5 20.4C28.17 20.77 28.17 21.73 27.5 22.1L16 28.5Z"
        fill={`url(#${botGradId})`}
      />
      {/* Middle slate tile */}
      <path
        d="M16 22.2L4.5 15.8C3.83 15.43 3.83 14.47 4.5 14.1L7.4 12.5L16 17.3L24.6 12.5L27.5 14.1C28.17 14.47 28.17 15.43 27.5 15.8L16 22.2Z"
        fill={`url(#${midGradId})`}
      />
      {/* Top slate tile */}
      <path
        d="M16 3.5L27.5 9.9C28.17 10.27 28.17 11.23 27.5 11.6L16 18L4.5 11.6C3.83 11.23 3.83 10.27 4.5 9.9L16 3.5Z"
        fill={`url(#${topGradId})`}
      />
      <path
        d="M16 4.7L25.6 10.05L16 15.4L6.4 10.05L16 4.7Z"
        fill="white"
        fillOpacity="0.14"
      />
    </svg>
  );
}

export default function Header({
  theme,
  onToggleTheme,
  onNewTask,
  hasNewTaskDraft = false,
  userEmail,
  userAvatarUrl = '',
  avatarUploading = false,
  onUploadAvatar,
  onRemoveAvatar,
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
  onOpenNotificationGuidance,
  activeMode = 'core',
  religiousSummary = null,
  religiousSubView = 'today',
  onSelectReligiousSubView,
}) {
  const isDark = theme === 'dark';
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState(null);
  const accountWrapRef = useRef(null);
  const avatarFileInputRef = useRef(null);

  const userInitial = (userEmail?.trim()?.[0] || '?').toUpperCase();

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

  const handleAvatarFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !onUploadAvatar) return;
    if (!file.type || !file.type.startsWith('image/')) return;
    setAccountMenuOpen(false);
    setPendingAvatarFile(file);
  };

  return (
    <>
      <header className="app-header">
      {/* Zone 1: Brand & Mobile Nav */}
      <div className="header-left">
        <div className="brand">
          {onToggleMobileSidebar && (
            <button
              type="button"
              className="btn btn-icon mobile-sidebar-toggle"
              onClick={onToggleMobileSidebar}
              aria-label={
                activeMode === 'religious'
                  ? 'Open Religious Mode menu'
                  : 'Open projects and filters menu'
              }
              title={activeMode === 'religious' ? 'Religious Mode Navigation' : 'Projects & Navigation'}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
          )}
          <SlateLogo />
          <span className="brand-title">Slate</span>
        </div>
      </div>

      {/* Zone 2: Mode-Adapted Center Zone */}
      <div className="header-center">
        {activeMode === 'religious' && userEmail ? (
          <div className="rel-header-status-bar" role="region" aria-label="Religious Mode status">
            {onSelectReligiousSubView ? (
              <button
                type="button"
                className="rel-header-seg rel-header-hijri"
                onClick={() => onSelectReligiousSubView('today')}
                title="Open Today's Prayers"
              >
                <span className="rel-header-hijri-icon" aria-hidden="true">
                  <MoonStar size={12} />
                </span>
                <span className="rel-header-hijri-text">
                  {religiousSummary?.hijriDate || 'Religious Mode'}
                </span>
              </button>
            ) : (
              <span className="rel-header-seg rel-header-hijri">
                <span className="rel-header-hijri-icon" aria-hidden="true">
                  <MoonStar size={12} />
                </span>
                <span className="rel-header-hijri-text">
                  {religiousSummary?.hijriDate || 'Religious Mode'}
                </span>
              </span>
            )}

            {religiousSummary?.nextPrayer && (
              <>
                <span className="rel-header-divider" aria-hidden="true" />
                <button
                  type="button"
                  className="rel-header-seg rel-header-next"
                  onClick={() => onSelectReligiousSubView?.('timings')}
                  title="View Prayer Timings"
                >
                  <span className="rel-header-live-dot" aria-hidden="true" />
                  <span className="rel-header-next-label">Next</span>
                  <strong className="rel-header-next-name">
                    {religiousSummary.nextPrayer.displayLabel || religiousSummary.nextPrayer.label}
                  </strong>
                  {religiousSummary.nextPrayer.formattedStart && (
                    <span className="rel-header-next-time">
                      {religiousSummary.nextPrayer.formattedStart}
                    </span>
                  )}
                  <span className="rel-header-countdown-chip">
                    in {religiousSummary.countdownText}
                  </span>
                </button>
              </>
            )}

            {onSelectReligiousSubView && (
              <>
                <span className="rel-header-divider" aria-hidden="true" />
                <button
                  type="button"
                  className={`rel-header-seg rel-header-vault-btn${
                    religiousSubView === 'vault' ? ' is-active' : ''
                  }`}
                  onClick={() => onSelectReligiousSubView('vault')}
                  title="Search Guidance Vault"
                >
                  <Search size={12} aria-hidden="true" />
                  <span>Vault</span>
                </button>
              </>
            )}
          </div>
        ) : (
          userEmail &&
          onOpenCommandPalette && (
            <button
              type="button"
              className="btn btn-ghost v2-cmdk-trigger"
              onClick={onOpenCommandPalette}
              aria-label="Open command palette"
              title="Search or jump… (Cmd/Ctrl+K)"
            >
              <Search size={15} aria-hidden="true" />
              <span className="v2-cmdk-placeholder">Search or jump…</span>
              <kbd className="v2-kbd">
                {typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '')
                  ? '⌘K'
                  : 'Ctrl+K'}
              </kbd>
            </button>
          )
        )}
      </div>

      {/* Zone 3: Mode-Adapted Right Rail */}
      <div className="header-actions">
        {activeMode === 'religious' ? (
          onSelectReligiousSubView && (
            <button
              type="button"
              className="btn rel-btn-primary rel-header-cta-btn"
              onClick={() =>
                onSelectReligiousSubView(religiousSubView === 'today' ? 'guidance' : 'today')
              }
            >
              {religiousSubView === 'today' ? (
                <>
                  <BookOpen size={15} aria-hidden="true" />
                  <span className="btn-label">Daily Guidance</span>
                </>
              ) : (
                <>
                  <MoonStar size={15} aria-hidden="true" />
                  <span className="btn-label">
                    Today&apos;s Prayers
                    {religiousSummary ? ` (${religiousSummary.completedCount}/5)` : ''}
                  </span>
                </>
              )}
            </button>
          )
        ) : (
          !isViewingCollabProject && (
            <button
              type="button"
              className="btn btn-primary header-new-task-btn"
              onClick={onNewTask}
              title={hasNewTaskDraft ? 'Resume unsaved New Task draft' : 'Create a new task (N)'}
            >
              <Plus size={17} aria-hidden="true" />
              <span className="btn-label">New Task</span>
              {hasNewTaskDraft && <span className="header-draft-pill">Draft</span>}
            </button>
          )
        )}

        {userEmail && (
          <NotificationsPopover
            notifications={notifications}
            unreadCount={unreadNotificationCount}
            onMarkRead={onMarkNotificationRead}
            onMarkAllRead={onMarkAllNotificationsRead}
            onOpenTask={onOpenNotificationTask}
            onOpenGuidance={onOpenNotificationGuidance}
          />
        )}

        {activeMode !== 'religious' && userEmail && onToggleEmailReminders && (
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
              {userAvatarUrl ? (
                <img src={userAvatarUrl} alt="" className="header-avatar-img" />
              ) : (
                <span className="header-avatar-initial" aria-hidden="true">
                  {userInitial}
                </span>
              )}
              <span className="sync-dot" aria-hidden="true" />
            </button>

            <input
              ref={avatarFileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleAvatarFileChange}
            />

            {accountMenuOpen && (
              <div className="header-account-menu" role="menu">
                <div className="header-account-profile">
                  <div className="header-account-profile-top">
                    <span className="header-account-profile-avatar" aria-hidden="true">
                      {userAvatarUrl ? (
                        <img src={userAvatarUrl} alt="" className="header-avatar-img" />
                      ) : (
                        <span className="header-avatar-initial">{userInitial}</span>
                      )}
                    </span>
                    <div className="header-account-info">
                      <span className="header-account-email" title={userEmail}>
                        {userEmail}
                      </span>
                      <span className={`header-account-sync${syncing ? ' is-syncing' : ''}`}>
                        <span className="sync-dot" aria-hidden="true" />
                        <span>{syncing ? 'Syncing…' : 'Synced'}</span>
                      </span>
                    </div>
                  </div>

                  {onUploadAvatar && (
                    <div className="header-account-photo-actions">
                      <button
                        type="button"
                        className="header-account-photo-btn"
                        disabled={avatarUploading}
                        onClick={() => avatarFileInputRef.current?.click()}
                      >
                        <Camera size={13} aria-hidden="true" />
                        <span>
                          {avatarUploading
                            ? 'Uploading…'
                            : userAvatarUrl
                              ? 'Change Photo'
                              : 'Upload Photo'}
                        </span>
                      </button>
                      {userAvatarUrl && onRemoveAvatar && (
                        <button
                          type="button"
                          className="header-account-photo-btn header-account-photo-btn--danger"
                          disabled={avatarUploading}
                          onClick={() => onRemoveAvatar()}
                          aria-label="Remove profile photo"
                          title="Remove photo"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {onOpenCollaborators && (
                  <button
                    type="button"
                    className="header-account-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onOpenCollaborators();
                    }}
                  >
                    <Users size={15} aria-hidden="true" />
                    <span>Collaborators</span>
                    {collaboratorCount > 0 && (
                      <span className="header-count-pill">{collaboratorCount}</span>
                    )}
                  </button>
                )}

                {isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    className="header-account-menu-item"
                    role="menuitem"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onOpenAdmin();
                    }}
                  >
                    <Shield size={15} aria-hidden="true" />
                    <span>Admin Console</span>
                  </button>
                )}

                {onToggleTheme && (
                  <button
                    type="button"
                    className="header-account-menu-item"
                    role="menuitem"
                    onClick={() => {
                      onToggleTheme();
                    }}
                  >
                    {isDark ? (
                      <Sun size={15} aria-hidden="true" />
                    ) : (
                      <Moon size={15} aria-hidden="true" />
                    )}
                    <span>{isDark ? 'Light Theme' : 'Dark Theme'}</span>
                  </button>
                )}

                {onSignOut && (
                  <button
                    type="button"
                    className="header-account-menu-item header-account-signout"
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
      </div>
    </header>

      <ImageCropperModal
        isOpen={Boolean(pendingAvatarFile)}
        file={pendingAvatarFile}
        mode="avatar"
        busy={avatarUploading}
        onConfirm={async (croppedFile) => {
          try {
            await onUploadAvatar?.(croppedFile);
          } finally {
            setPendingAvatarFile(null);
          }
        }}
        onCancel={() => {
          if (!avatarUploading) {
            setPendingAvatarFile(null);
          }
        }}
      />
    </>
  );
}
