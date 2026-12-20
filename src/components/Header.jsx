import { useRef } from 'react';
import {
  Bell,
  BellOff,
  Cloud,
  Download,
  LogOut,
  Menu,
  Moon,
  Plus,
  Shield,
  Sun,
  Upload,
  Users,
} from 'lucide-react';
import '../styles/auth.css';

export default function Header({
  theme,
  onToggleTheme,
  onNewTask,
  onExport,
  onImportFile,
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
}) {
  const fileInputRef = useRef(null);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    event.target.value = '';
  };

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

        {!isViewingCollabProject && (
          <>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onExport}
              title="Export current project tasks as JSON"
            >
              <Download size={16} aria-hidden="true" />
              <span className="btn-label">Export</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleImportClick}
              title="Import tasks into current project from JSON"
            >
              <Upload size={16} aria-hidden="true" />
              <span className="btn-label">Import</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="visually-hidden"
              aria-label="Import tasks JSON file"
              onChange={handleFileChange}
            />
          </>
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
            <span>New Task</span>
          </button>
        )}
      </div>
    </header>
  );
}
