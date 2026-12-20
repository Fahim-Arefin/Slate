import { AlertCircle, CheckCircle2, Clock, Layers, RotateCcw } from 'lucide-react';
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
  stats,
  viewFilter,
  priorityFilter,
  assigneeFilter = 'all',
  collaborators = [],
  onChangeViewFilter,
  onChangePriorityFilter,
  onChangeAssigneeFilter,
  onResetFilters,
}) {
  const hasActiveFilter =
    viewFilter !== 'all' || priorityFilter !== 'all' || assigneeFilter !== 'all';

  return (
    <aside className="sidebar" aria-label="Board summary and filters">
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

      {onChangeAssigneeFilter && (
        <section className="sidebar-section" aria-label="Assignee filter">
          <h2 className="sidebar-heading">Assignee</h2>
          <select
            className="sidebar-select"
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(event) => onChangeAssigneeFilter(event.target.value)}
          >
            <option value="all">Everyone</option>
            <option value="my_work">My Work (Mine + Assigned)</option>
            <option value="me">My Tasks (Unassigned)</option>
            <option value="assigned_to_me">Assigned to Me</option>
            {collaborators.map((collab) => (
              <option key={collab.id} value={collab.email}>
                {collab.name}
              </option>
            ))}
          </select>
        </section>
      )}

      {hasActiveFilter && (
        <button type="button" className="reset-filters-btn" onClick={onResetFilters}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>Reset filters</span>
        </button>
      )}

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
            <kbd className="shortcut-kbd">Esc</kbd>
            <span className="shortcut-label">Close / Clear</span>
          </li>
        </ul>
      </section>
    </aside>
  );
}
