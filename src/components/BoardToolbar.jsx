import { useRef } from 'react';
import { ArrowUpDown, RotateCcw, Search, X } from 'lucide-react';
import '../styles/toolbar.css';

export const SORT_OPTIONS = [
  { value: 'manual', label: 'Manual (Custom Order)' },
  { value: 'smart', label: 'Smart (Urgency)' },
  { value: 'due_date', label: 'Due Date' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title (A–Z)' },
];

const PRIORITY_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export default function BoardToolbar({
  searchQuery = '',
  onSearchChange,
  searchInputRef,
  priorityFilter = 'all',
  onPriorityChange,
  assigneeFilter = 'all',
  onAssigneeChange,
  assignees = [],
  sortBy = 'smart',
  onSortChange,
  showSort = true,
  activeFilterCount = 0,
  onResetFilters,
  autoResetOnSwitch = true,
  onToggleAutoReset,
}) {
  const internalRef = useRef(null);
  const resolvedRef = searchInputRef || internalRef;
  const hasSearch = Boolean(searchQuery);
  const hasActiveFilters = activeFilterCount > 0;

  const handleClear = () => {
    onSearchChange?.('');
    resolvedRef.current?.focus();
  };

  return (
    <div className="board-toolbar" role="region" aria-label="Filter and sort tasks">
      <div className="toolbar-left">
        {/* Compact Search */}
        <div className="toolbar-search">
          <label htmlFor="slate-search-input" className="visually-hidden">
            Search tasks
          </label>
          <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
          <input
            ref={resolvedRef}
            id="slate-search-input"
            type="search"
            className="toolbar-search-input"
            value={searchQuery}
            onChange={(event) => onSearchChange?.(event.target.value)}
            placeholder="Search tasks…"
            autoComplete="off"
            spellCheck="false"
          />
          {hasSearch && (
            <button
              type="button"
              className="toolbar-clear-btn"
              onClick={handleClear}
              aria-label="Clear search"
              title="Clear search"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Inline Priority Segmented Chips */}
        {onPriorityChange && (
          <div
            className="toolbar-priority-group"
            role="group"
            aria-label="Filter by priority"
          >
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
                  onClick={() => onPriorityChange(id)}
                >
                  {id !== 'all' && <span className="priority-dot" aria-hidden="true" />}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Assignee Select (when assignees exist) */}
        {assignees.length > 0 && onAssigneeChange && (
          <select
            className="toolbar-sort-select toolbar-assignee-select"
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(event) => onAssigneeChange(event.target.value)}
          >
            <option value="all">Everyone</option>
            <option value="me">My Tasks (Unassigned)</option>
            {assignees.map((assignee) => {
              if (typeof assignee === 'string') {
                return (
                  <option key={assignee} value={assignee}>
                    {assignee}
                  </option>
                );
              }
              const value = assignee.value ?? assignee.email ?? assignee.id;
              const label = assignee.label ?? assignee.name ?? assignee.email;
              return (
                <option key={assignee.id ?? value} value={value}>
                  {label}
                </option>
              );
            })}
          </select>
        )}

        {/* Sort Select (hidden in Calendar view) */}
        {showSort && onSortChange && (
          <div className="toolbar-sort">
            <label htmlFor="slate-sort-select" className="toolbar-sort-label">
              <ArrowUpDown size={14} aria-hidden="true" />
              <span>Sort</span>
            </label>
            <select
              id="slate-sort-select"
              className="toolbar-sort-select"
              value={sortBy}
              onChange={(event) => onSortChange(event.target.value)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="toolbar-right">
        {/* Subtle Auto-reset Checkbox Pill */}
        {onToggleAutoReset && (
          <label
            className="auto-reset-toggle toolbar-auto-reset"
            title="Auto-reset filters when switching projects"
          >
            <input
              type="checkbox"
              checked={autoResetOnSwitch}
              onChange={(event) => onToggleAutoReset(event.target.checked)}
            />
            <span>Auto-reset</span>
          </label>
        )}

        {/* Always-mounted Reset Slot so toggling filters NEVER shifts the toolbar */}
        {onResetFilters && (
          <button
            type="button"
            className={`reset-filters-btn reset-filters-btn--highlighted toolbar-reset-btn${
              hasActiveFilters ? '' : ' is-hidden'
            }`}
            onClick={onResetFilters}
            disabled={!hasActiveFilters}
            tabIndex={hasActiveFilters ? 0 : -1}
            aria-hidden={!hasActiveFilters || undefined}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
            <span className="reset-filters-count">{activeFilterCount}</span>
          </button>
        )}
      </div>
    </div>
  );
}
