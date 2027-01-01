import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  BookOpen,
  BookOpenCheck,
  Calendar,
  Check,
  Clock,
  Droplets,
  FileStack,
  Folder,
  GripVertical,
  Layers,
  ListChecks,
  MoonStar,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  Target,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import ModeSwitcher from '../modes/ModeSwitcher';
import { MAX_OWNED_PROJECTS } from '../services/projectsApi';
import CustomSelect from './CustomSelect';

const RELIGIOUS_NAV_GROUPS = [
  {
    id: 'prayers',
    heading: 'Prayers',
    ariaLabel: 'Prayers navigation',
    items: [
      { id: 'today', label: "Today's Prayers", icon: MoonStar },
      { id: 'timings', label: 'Prayer Timings', icon: Clock },
      { id: 'history', label: 'Monthly History', icon: Calendar },
      { id: 'qada', label: 'Qada Queue', icon: ListChecks },
    ],
  },
  {
    id: 'guidance',
    heading: 'Guidance',
    ariaLabel: 'Daily guidance navigation',
    items: [
      { id: 'guidance', label: 'Daily Guidance', icon: BookOpen },
      { id: 'vault', label: 'Guidance Vault', icon: Archive },
    ],
  },
  {
    id: 'guides',
    heading: 'Prayer Guides',
    ariaLabel: 'Prayer guides navigation',
    items: [
      { id: 'before_prayer', label: 'Before Prayer', icon: Droplets },
      { id: 'how_to_pray', label: 'How to Pray', icon: BookOpenCheck },
      { id: 'after_prayer', label: 'After Prayer', icon: Sparkles },
    ],
  },
  {
    id: 'preferences',
    heading: 'Preferences',
    ariaLabel: 'Prayer preferences navigation',
    items: [{ id: 'settings', label: 'Prayer Settings', icon: Settings }],
  },
];

const VIEW_OPTIONS = [
  { id: 'all', label: 'All Tasks', icon: Layers },
  { id: 'overdue', label: 'Overdue', icon: AlertCircle },
  { id: 'due_today', label: 'Due Today', icon: Clock },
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
  profilesByEmail = {},
  projectLimit = MAX_OWNED_PROJECTS,
  activeProjectId = null,
  projectOpenCounts = {},
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onReorderProjects,
  onRequestDeleteProject,
  stats = { total: 0, overdue: 0, dueToday: 0, done: 0 },
  viewFilter = 'all',
  onChangeViewFilter,
  activeMode = 'core',
  enabledModes = ['core'],
  onSelectMode,
  onOpenManageModes,
  religiousSubView = 'today',
  onSelectReligiousSubView,
  religiousSummary = null,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [creatingBusy, setCreatingBusy] = useState(false);

  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  const [collabOwnerFilter, setCollabOwnerFilter] = useState('all');
  const [draggedProjectId, setDraggedProjectId] = useState(null);
  const [dragOverProjectId, setDragOverProjectId] = useState(null);

  const effectiveLimit = Number.isInteger(projectLimit) && projectLimit >= 1 ? projectLimit : MAX_OWNED_PROJECTS;
  const atProjectLimit = ownedProjects.length >= effectiveLimit;

  const distinctCollabOwners = useMemo(
    () =>
      Array.from(new Set(collabProjects.map((p) => p.ownerEmail).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b),
      ),
    [collabProjects],
  );

  const collabOwnerOptions = useMemo(() => {
    const opts = [
      { value: 'all', label: `All Collaborators (${distinctCollabOwners.length})` },
    ];
    for (const ownerEmail of distinctCollabOwners) {
      const cleanEmail = ownerEmail.trim().toLowerCase();
      opts.push({
        value: ownerEmail,
        label: ownerEmail,
        meta: 'Collaborator',
        avatarUrl: profilesByEmail[cleanEmail] || null,
        avatarInitial: (cleanEmail[0] || '?').toUpperCase(),
      });
    }
    return opts;
  }, [distinctCollabOwners, profilesByEmail]);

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
        className={`sidebar${mobileOpen ? ' is-mobile-open' : ''}${activeMode === 'religious' ? ' is-religious-mode' : ''}`}
        aria-label="Workspace navigation and projects"
      >
        <div className="sidebar-mobile-header">
          <span className="sidebar-mobile-title">Navigation</span>
          <button
            type="button"
            className="card-icon-btn"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <ModeSwitcher
          activeMode={activeMode}
          enabledModes={enabledModes}
          onSelectMode={(modeId) => {
            onSelectMode?.(modeId);
            onCloseMobile?.();
          }}
          onOpenManageModes={() => {
            onOpenManageModes?.();
            onCloseMobile?.();
          }}
          religiousSummary={religiousSummary}
        />

        {activeMode === 'religious' ? (
          <>
            {RELIGIOUS_NAV_GROUPS.map((group) => (
              <section
                key={group.id}
                className="sidebar-section"
                aria-label={group.ariaLabel}
              >
                <h2 className="sidebar-heading">{group.heading}</h2>
                <nav className="filter-list" aria-label={group.heading}>
                  {group.items.map(({ id, label, icon: Icon }) => {
                    const isActive = religiousSubView === id;
                    const count =
                      id === 'today' && religiousSummary
                        ? `${religiousSummary.completedCount}/5`
                        : id === 'qada' && religiousSummary?.missedCount > 0
                          ? `${religiousSummary.missedCount} owed`
                          : id === 'vault' && religiousSummary?.vaultCount
                            ? religiousSummary.vaultCount
                            : id === 'guidance' && religiousSummary?.hasUnreadGuidance
                              ? 'New'
                              : null;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`filter-item v2-workspace-item${isActive ? ' is-active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => {
                          onSelectReligiousSubView?.(id);
                          onCloseMobile?.();
                        }}
                      >
                        <span className="filter-item-left">
                          <Icon size={15} aria-hidden="true" />
                          <span>{label}</span>
                        </span>
                        {count && <span className="filter-count">{count}</span>}
                      </button>
                    );
                  })}
                </nav>
              </section>
            ))}

            {religiousSummary && (
              <div className="religious-sidebar-summary" aria-label="Prayer summary">
                <span className="religious-sidebar-summary-hijri">
                  {religiousSummary.hijriDate}
                </span>
                {religiousSummary.nextPrayer && (
                  <span className="religious-sidebar-summary-next">
                    Next:{' '}
                    <strong>
                      {religiousSummary.nextPrayer.displayLabel ||
                        religiousSummary.nextPrayer.label}
                    </strong>{' '}
                    in {religiousSummary.countdownText}
                  </span>
                )}
                <span className="religious-sidebar-summary-progress">
                  {religiousSummary.completedCount}/5 logged today
                </span>
              </div>
            )}
          </>
        ) : (
        <>
        {/* Section 1: Workspace */}
        <section className="sidebar-section v2-sidebar-workspace" aria-label="Workspace views">
          <h2 className="sidebar-heading">Workspace</h2>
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

        {/* Section 2: My Projects (max 3) */}
        <section className="sidebar-section" aria-label="My projects">
          <div className="sidebar-section-header">
            <h2 className="sidebar-heading">My Projects</h2>
            <div className="sidebar-section-header-right">
              <span
                className="project-limit-badge"
                title={`Your account can create up to ${effectiveLimit} projects`}
              >
                {ownedProjects.length}/{effectiveLimit}
              </span>
              <button
                type="button"
                className="sidebar-add-icon-btn"
                onClick={() => setIsCreating(true)}
                disabled={atProjectLimit || isCreating}
                aria-label="Create new project"
                title={
                  atProjectLimit
                    ? `Limit reached (${effectiveLimit}/${effectiveLimit} projects)`
                    : 'Create a new project'
                }
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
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

              const isDraggingProj = draggedProjectId === project.id;
              const isDragOverProj = dragOverProjectId === project.id && draggedProjectId && draggedProjectId !== project.id;
              const canDragProj = ownedProjects.length > 1 && Boolean(onReorderProjects);

              return (
                <div
                  key={project.id}
                  className={`project-row project-row--owned${isActive ? ' is-active' : ''}${
                    isDraggingProj ? ' is-dragging' : ''
                  }${isDragOverProj ? ' is-drag-over' : ''}`}
                  draggable={canDragProj}
                  onDragStart={(e) => {
                    if (!canDragProj) return;
                    setDraggedProjectId(project.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', project.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggedProjectId || draggedProjectId === project.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverProjectId !== project.id) setDragOverProjectId(project.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverProjectId === project.id) setDragOverProjectId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const sourceId = draggedProjectId || e.dataTransfer.getData('text/plain');
                    setDraggedProjectId(null);
                    setDragOverProjectId(null);
                    if (!sourceId || sourceId === project.id) return;
                    const ids = ownedProjects.map((p) => p.id);
                    const fromIdx = ids.indexOf(sourceId);
                    const toIdx = ids.indexOf(project.id);
                    if (fromIdx === -1 || toIdx === -1) return;
                    ids.splice(fromIdx, 1);
                    ids.splice(toIdx, 0, sourceId);
                    onReorderProjects?.(ids);
                  }}
                  onDragEnd={() => {
                    setDraggedProjectId(null);
                    setDragOverProjectId(null);
                  }}
                >
                  {canDragProj && (
                    <span className="project-drag-handle" aria-hidden="true" title="Drag to reorder">
                      <GripVertical size={13} />
                    </span>
                  )}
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

          {isCreating && (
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
          )}
        </section>

        {/* Section 3: Collaborations */}
        <section className="sidebar-section" aria-label="Collaboration projects">
          <div className="sidebar-section-header">
            <h2 className="sidebar-heading">Collaborations</h2>
            {collabProjects.length > 0 && (
              <span className="project-limit-badge">{collabProjects.length}</span>
            )}
          </div>

          {distinctCollabOwners.length > 1 && (
            <div className="collab-owner-filter-wrap">
              <CustomSelect
                ariaLabel="Filter collaborations by owner"
                className="sidebar-collab-select"
                value={effectiveOwnerFilter}
                options={collabOwnerOptions}
                onChange={(nextVal) => setCollabOwnerFilter(nextVal)}
              />
            </div>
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
                    <div className="collab-project-header">
                      <span className="collab-project-title-row">
                        <Users size={15} className="collab-project-icon" aria-hidden="true" />
                        <span className="project-item-name">{project.name}</span>
                      </span>
                      <span className="filter-count">{openCount}</span>
                    </div>
                    {project.ownerEmail && (
                      <span className="collab-project-owner">by {project.ownerEmail}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </section>

        {/* Section 4: Quick Views (only when viewing a project) */}
        {workspaceMode === 'project' && (
          <section className="sidebar-section" aria-label="Quick views">
            <h2 className="sidebar-heading">Quick Views</h2>
            <nav className="filter-list" aria-label="Deadline quick views">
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
                    onClick={() => {
                      onChangeViewFilter?.(id);
                      onCloseMobile?.();
                    }}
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
        )}
        </>
        )}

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
