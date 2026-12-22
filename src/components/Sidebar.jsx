import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  FileStack,
  Folder,
  FolderPlus,
  Layers,
  Pencil,
  RotateCcw,
  Target,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { MAX_OWNED_PROJECTS } from '../services/projectsApi';
import '../styles/shortcuts.css';

const VIEW_OPTIONS = [
  { id: 'all', label: 'All Tasks', icon: Layers },
  { id: 'overdue', label: 'Overdue', icon: AlertCircle },
  { id: 'due_today', label: 'Due Today', icon: Clock },
];

const PRIORITY_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export default function Sidebar({
  onStartResize,
  onResetSidebarWidth,
  mobileOpen = false,
  onCloseMobile,
  workspaceMode = 'project',
  onSelectWorkspaceMode,
  focusCount = 0,
  delegatedCount = 0,
  templateCount = 0,
  onOpenTemplates,
  ownedProjects = [],
  collabProjects = [],
  activeProjectId = null,
  isViewingCollabProject = false,
  projectOpenCounts = {},
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onRequestDeleteProject,
  stats,
  viewFilter,
  priorityFilter,
  assigneeFilter = 'all',
  searchQuery = '',
  autoResetFilters = true,
  onToggleAutoResetFilters,
  collaborators = [],
  onChangeViewFilter,
  onChangePriorityFilter,
  onChangeAssigneeFilter,
  onResetFilters,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [creatingBusy, setCreatingBusy] = useState(false);

  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const [collabOwnerFilter, setCollabOwnerFilter] = useState('all');

  const atProjectLimit = ownedProjects.length >= MAX_OWNED_PROJECTS;

  const activeFilterCount =
    (viewFilter !== 'all' ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (!isViewingCollabProject && assigneeFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const distinctCollabOwners = Array.from(
    new Set(collabProjects.map((p) => p.ownerEmail).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));

  const effectiveOwnerFilter = distinctCollabOwners.includes(collabOwnerFilter)
    ? collabOwnerFilter
    : 'all';

  const visibleCollabProjects =
    effectiveOwnerFilter === 'all'
      ? collabProjects
      : collabProjects.filter((p) => p.ownerEmail === effectiveOwnerFilter);

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    const trimmed = newProjectName.trim();
    if (!trimmed || creatingBusy) return;
    setCreatingBusy(true);
    try {
      await onCreateProject?.(trimmed);
      setNewProjectName('');
      setIsCreating(false);
    } catch {
      // Error toast is already displayed by App.
    } finally {
      setCreatingBusy(false);
    }
  };

  const handleStartRename = (event, project) => {
    event.stopPropagation();
    setRenamingId(project.id);
    setRenameValue(project.name);
  };

  const handleRenameSubmit = async (event, projectId) => {
    event.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    try {
      await onRenameProject?.(projectId, trimmed);
      setRenamingId(null);
      setRenameValue('');
    } catch {
      // Error toast is displayed by App.
    }
  };

  const handleProjectClick = (projectId) => {
    onSelectProject?.(projectId);
    onCloseMobile?.();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-mobile-backdrop"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`sidebar${mobileOpen ? ' is-mobile-open' : ''}`}
        aria-label="Projects, collaboration, and filters"
      >
        <div className="sidebar-mobile-header">
          <span className="sidebar-mobile-title">Projects &amp; Filters</span>
          <button
            type="button"
            className="card-icon-btn"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        {/* Workspace Switcher: My Focus, Delegated, Templates */}
        <section className="sidebar-section v2-sidebar-workspace" aria-label="Workspace views">
          <nav className="filter-list" aria-label="Global workspace views">
            <button
              type="button"
              className={`filter-item v2-workspace-item${workspaceMode === 'focus' ? ' is-active' : ''}`}
              aria-current={workspaceMode === 'focus' ? 'page' : undefined}
              onClick={() => {
                onSelectWorkspaceMode?.('focus');
                onCloseMobile?.();
              }}
            >
              <span className="filter-item-left">
                <Target size={15} aria-hidden="true" />
                <span>My Focus</span>
              </span>
              {focusCount > 0 && <span className="filter-count">{focusCount}</span>}
            </button>

            <button
              type="button"
              className={`filter-item v2-workspace-item${workspaceMode === 'delegated' ? ' is-active' : ''}`}
              aria-current={workspaceMode === 'delegated' ? 'page' : undefined}
              onClick={() => {
                onSelectWorkspaceMode?.('delegated');
                onCloseMobile?.();
              }}
            >
              <span className="filter-item-left">
                <UserCheck size={15} aria-hidden="true" />
                <span>Delegated</span>
              </span>
              {delegatedCount > 0 && <span className="filter-count">{delegatedCount}</span>}
            </button>

            {onOpenTemplates && (
              <button
                type="button"
                className="filter-item v2-workspace-item"
                onClick={() => {
                  onOpenTemplates();
                  onCloseMobile?.();
                }}
              >
                <span className="filter-item-left">
                  <FileStack size={15} aria-hidden="true" />
                  <span>Templates</span>
                </span>
                {templateCount > 0 && <span className="filter-count">{templateCount}</span>}
              </button>
            )}
          </nav>
        </section>

        {/* Panel 1: My Projects (max 3) */}
        <section className="sidebar-section" aria-label="My projects">
          <div className="sidebar-section-header">
            <h2 className="sidebar-heading">My Projects</h2>
            <span className="project-limit-badge" title="Each account can create up to 3 projects">
              {ownedProjects.length} / {MAX_OWNED_PROJECTS}
            </span>
          </div>

          <nav className="project-list" aria-label="Your own projects">
            {ownedProjects.map((project) => {
              const isActive = workspaceMode === 'project' && activeProjectId === project.id;
              const openCount = projectOpenCounts[project.id] || 0;

              if (renamingId === project.id) {
                return (
                  <form
                    key={project.id}
                    className="project-inline-form"
                    onSubmit={(e) => handleRenameSubmit(e, project.id)}
                  >
                    <input
                      type="text"
                      className="project-inline-input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          setRenamingId(null);
                          setRenameValue('');
                        }
                      }}
                      maxLength={60}
                      autoFocus
                      aria-label="Rename project"
                    />
                    <button
                      type="submit"
                      className="project-inline-btn"
                      aria-label="Save project name"
                      title="Save"
                    >
                      <Check size={13} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="project-inline-btn"
                      onClick={() => setRenamingId(null)}
                      aria-label="Cancel rename"
                      title="Cancel"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </form>
                );
              }

              return (
                <div
                  key={project.id}
                  className={`project-row${isActive ? ' is-active' : ''}`}
                >
                  <button
                    type="button"
                    className="project-item-btn"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleProjectClick(project.id)}
                    title={project.name}
                  >
                    <Folder size={15} className="project-item-icon" aria-hidden="true" />
                    <span className="project-item-name">{project.name}</span>
                    <span className="filter-count">{openCount}</span>
                  </button>
                  <div className="project-row-actions">
                    <button
                      type="button"
                      className="project-action-btn"
                      onClick={(e) => handleStartRename(e, project)}
                      aria-label={`Rename ${project.name}`}
                      title="Rename project"
                    >
                      <Pencil size={12} aria-hidden="true" />
                    </button>
                    {ownedProjects.length > 1 && (
                      <button
                        type="button"
                        className="project-action-btn project-action-btn--danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRequestDeleteProject?.(project);
                        }}
                        aria-label={`Delete ${project.name}`}
                        title="Delete project"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </nav>

          {isCreating ? (
            <form className="project-inline-form project-create-form" onSubmit={handleCreateSubmit}>
              <input
                type="text"
                className="project-inline-input"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setIsCreating(false);
                    setNewProjectName('');
                  }
                }}
                placeholder="Project name…"
                maxLength={60}
                autoFocus
                disabled={creatingBusy}
                aria-label="New project name"
              />
              <button
                type="submit"
                className="project-inline-btn project-inline-btn--primary"
                disabled={creatingBusy || !newProjectName.trim()}
                aria-label="Create project"
                title="Create"
              >
                <Check size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="project-inline-btn"
                onClick={() => {
                  setIsCreating(false);
                  setNewProjectName('');
                }}
                disabled={creatingBusy}
                aria-label="Cancel creating project"
                title="Cancel"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="create-project-btn"
              onClick={() => setIsCreating(true)}
              disabled={atProjectLimit}
              title={
                atProjectLimit
                  ? `Limit reached (${MAX_OWNED_PROJECTS}/${MAX_OWNED_PROJECTS} projects)`
                  : 'Create a new project'
              }
            >
              <FolderPlus size={14} aria-hidden="true" />
              <span>
                {atProjectLimit
                  ? `Max ${MAX_OWNED_PROJECTS} Projects Reached`
                  : 'Create New Project'}
              </span>
            </button>
          )}
        </section>

        {/* Panel 2: Collaboration Projects (owned by others) */}
        <section className="sidebar-section" aria-label="Collaboration projects">
          <div className="sidebar-section-header">
            <h2 className="sidebar-heading">Collaborations</h2>
            {collabProjects.length > 0 && (
              <span className="project-limit-badge">{collabProjects.length}</span>
            )}
          </div>

          {distinctCollabOwners.length > 1 && (
            <select
              className="sidebar-select collab-owner-select"
              aria-label="Filter collaborations by owner"
              value={effectiveOwnerFilter}
              onChange={(e) => setCollabOwnerFilter(e.target.value)}
            >
              <option value="all">All Collaborators ({distinctCollabOwners.length})</option>
              {distinctCollabOwners.map((ownerEmail) => (
                <option key={ownerEmail} value={ownerEmail}>
                  From {ownerEmail}
                </option>
              ))}
            </select>
          )}

          {visibleCollabProjects.length === 0 ? (
            <p className="collab-projects-empty">
              Projects others assign you to will appear here.
            </p>
          ) : (
            <nav className="project-list" aria-label="Projects you collaborate on">
              {visibleCollabProjects.map((project) => {
                const isActive = workspaceMode === 'project' && activeProjectId === project.id;
                const openCount = projectOpenCounts[project.id] || 0;
                return (
                  <button
                    key={project.id}
                    type="button"
                    className={`collab-project-btn${isActive ? ' is-active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleProjectClick(project.id)}
                    title={`${project.name} — Owned by ${project.ownerEmail || 'teammate'}`}
                  >
                    <div className="collab-project-main">
                      <Users size={14} className="collab-project-icon" aria-hidden="true" />
                      <div className="collab-project-text">
                        <span className="project-item-name">{project.name}</span>
                        {project.ownerEmail && (
                          <span className="collab-project-owner">by {project.ownerEmail}</span>
                        )}
                      </div>
                    </div>
                    <span className="filter-count">{openCount}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </section>

        <section className="sidebar-section" aria-label="Overview stats">
          <h2 className="sidebar-heading">Overview</h2>
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-value">{stats.total}</span>
              <span className="stat-label">Total</span>
            </div>
            <div className={`stat-card ${stats.overdue > 0 ? 'stat-card--overdue' : ''}`}>
              <span className="stat-value">{stats.overdue}</span>
              <span className="stat-label">Overdue</span>
            </div>
            <div className={`stat-card ${stats.dueToday > 0 ? 'stat-card--due-today' : ''}`}>
              <span className="stat-value">{stats.dueToday}</span>
              <span className="stat-label">Due Today</span>
            </div>
            <div className="stat-card stat-card--done">
              <span className="stat-value">{stats.done}</span>
              <span className="stat-label">
                <CheckCircle2 size={12} aria-hidden="true" />
                Done
              </span>
            </div>
          </div>
        </section>

        <section className="sidebar-section" aria-label="View filters">
          <h2 className="sidebar-heading">View</h2>
          <nav className="filter-list" aria-label="Deadline view">
            {VIEW_OPTIONS.map(({ id, label, icon: Icon }) => {
              const count =
                id === 'all' ? stats.total : id === 'overdue' ? stats.overdue : stats.dueToday;
              const isActive = viewFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`filter-item ${isActive ? 'is-active' : ''} ${
                    id === 'overdue' && stats.overdue > 0 ? 'is-overdue' : ''
                  } ${id === 'due_today' && stats.dueToday > 0 ? 'is-due-today' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => onChangeViewFilter(id)}
                >
                  <span className="filter-item-left">
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  <span className="filter-count">{count}</span>
                </button>
              );
            })}
          </nav>
        </section>

        <section className="sidebar-section" aria-label="Priority filters">
          <h2 className="sidebar-heading">Priority</h2>
          <div className="priority-filter-group" role="group" aria-label="Filter by priority">
            {PRIORITY_OPTIONS.map(({ id, label }) => {
              const isActive = priorityFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`priority-chip ${id !== 'all' ? `priority-chip--${id}` : ''} ${
                    isActive ? 'is-active' : ''
                  }`}
                  aria-pressed={isActive}
                  onClick={() => onChangePriorityFilter(id)}
                >
                  {id !== 'all' && <span className="priority-dot" aria-hidden="true" />}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {!isViewingCollabProject && onChangeAssigneeFilter && (
          <section className="sidebar-section" aria-label="Assignee filter">
            <h2 className="sidebar-heading">Assignee</h2>
            <select
              className="sidebar-select"
              aria-label="Filter by assignee"
              value={assigneeFilter}
              onChange={(event) => onChangeAssigneeFilter(event.target.value)}
            >
              <option value="all">Everyone</option>
              <option value="me">My Tasks (Unassigned)</option>
              {collaborators.map((collab) => (
                <option key={collab.id} value={collab.email}>
                  {collab.name}
                </option>
              ))}
            </select>
          </section>
        )}

        <div className="filter-reset-controls">
          {activeFilterCount > 0 && (
            <button
              type="button"
              className="reset-filters-btn reset-filters-btn--highlighted"
              onClick={onResetFilters}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset filters</span>
              <span className="reset-filters-count">{activeFilterCount}</span>
            </button>
          )}

          {onToggleAutoResetFilters && (
            <label
              className="auto-reset-toggle"
              title="Automatically clear active filters when switching between projects"
            >
              <input
                type="checkbox"
                checked={autoResetFilters}
                onChange={(e) => onToggleAutoResetFilters(e.target.checked)}
              />
              <span>Auto-reset filters on project switch</span>
            </label>
          )}
        </div>

        <section className="sidebar-section sidebar-shortcuts" aria-label="Keyboard shortcuts">
          <h2 className="sidebar-heading">Shortcuts</h2>
          <ul className="shortcuts-list">
            <li className="shortcut-item">
              <kbd className="shortcut-kbd">N</kbd>
              <span className="shortcut-label">New task</span>
            </li>
            <li className="shortcut-item">
              <kbd className="shortcut-kbd">/</kbd>
              <span className="shortcut-label">Search</span>
            </li>
            <li className="shortcut-item">
              <kbd className="shortcut-kbd">⌘K</kbd>
              <span className="shortcut-label">Command palette</span>
            </li>
            <li className="shortcut-item">
              <kbd className="shortcut-kbd">Esc</kbd>
              <span className="shortcut-label">Close / Clear</span>
            </li>
          </ul>
        </section>

        {onStartResize && (
          <div
            className="sidebar-resize-handle"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            title="Drag to resize sidebar (double-click to reset)"
            onPointerDown={onStartResize}
            onDoubleClick={onResetSidebarWidth}
          />
        )}
      </aside>
    </>
  );
}
