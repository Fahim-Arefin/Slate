import { useMemo, useRef } from 'react';
import { ArrowUpDown, CalendarOff, CalendarRange, RotateCcw, Search, X } from 'lucide-react';
import CustomSelect from './CustomSelect';
import '../styles/toolbar.css';

export const SORT_OPTIONS = [
  { value: 'manual', label: 'Manual (Custom Order)' },
  { value: 'smart', label: 'Smart (Urgency)' },
  { value: 'due_date', label: 'Due Date' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title (A–Z)' },
];

export const LIST_SORT_OPTIONS = SORT_OPTIONS.filter((opt) => opt.value !== 'manual');

const LIST_STATUS_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'done', label: 'Done' },
];

const LIST_PRIORITY_SELECT_OPTIONS = [
  { value: 'all', label: 'All Priorities' },
  { value: 'high', label: 'High Priority' },
  { value: 'medium', label: 'Medium Priority' },
  { value: 'low', label: 'Low Priority' },
];

const CALENDAR_STATUS_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'done', label: 'Done' },
];

const PRIORITY_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

export default function BoardToolbar({
  projectView = 'board',
  searchQuery = '',
  onSearchChange,
  searchInputRef,
  priorityFilter = 'all',
  onPriorityChange,
  assigneeFilter = 'all',
  onAssigneeChange,
  assignees = [],
  listStatusFilter = 'all',
  onListStatusChange,
  listSortBy = 'smart',
  onListSortChange,
  calendarStatusFilter = 'all',
  onCalendarStatusChange,
  calendarShowUnscheduled = true,
  onToggleCalendarShowUnscheduled,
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

  const showAssigneeSelect = assignees.length > 0 && Boolean(onAssigneeChange);
  const showSortSelect = Boolean(showSort && onSortChange);
  const showControlsGroup = showAssigneeSelect || showSortSelect;

  const assigneeOptions = useMemo(() => {
    const opts = [
      { value: 'all', label: 'Everyone' },
      { value: 'me', label: 'My Tasks (Unassigned)' },
    ];
    for (const assignee of assignees) {
      if (typeof assignee === 'string') {
        opts.push({ value: assignee, label: assignee });
      } else if (assignee) {
        const value = assignee.value ?? assignee.email ?? assignee.id;
        const label = assignee.label ?? assignee.name ?? assignee.email;
        if (value !== undefined && value !== null) {
          opts.push({ value: String(value), label: String(label ?? value) });
        }
      }
    }
    return opts;
  }, [assignees]);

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
      </div>

      {/* View-aware middle filters & controls (Board stays 100% untouched) */}
      {projectView === 'list' ? (
        <>
          <div className="toolbar-middle">
            <div
              className="toolbar-status-group"
              role="group"
              aria-label="Filter list by status"
            >
              {LIST_STATUS_OPTIONS.map(({ id, label }) => {
                const isActive = listStatusFilter === id;
                const hasDot = id === 'todo' || id === 'in_progress' || id === 'done';
                return (
                  <button
                    key={id}
                    type="button"
                    className={`status-chip${hasDot ? ` status-chip--${id}` : ''}${
                      isActive ? ' is-active' : ''
                    }`}
                    aria-pressed={isActive}
                    onClick={() => onListStatusChange?.(id)}
                  >
                    {hasDot && (
                      <span
                        className={`status-chip-dot status-chip-dot--${id}`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="toolbar-controls-group"
            role="group"
            aria-label="List priority, assignee, and sort controls"
          >
            {onPriorityChange && (
              <CustomSelect
                ariaLabel="Filter by priority"
                className="toolbar-sort-select toolbar-priority-select"
                value={priorityFilter}
                options={LIST_PRIORITY_SELECT_OPTIONS}
                onChange={(nextValue) => onPriorityChange(nextValue)}
              />
            )}

            {showAssigneeSelect && (
              <CustomSelect
                ariaLabel="Filter by assignee"
                className="toolbar-sort-select toolbar-assignee-select"
                value={assigneeFilter}
                options={assigneeOptions}
                onChange={(nextValue) => onAssigneeChange(nextValue)}
              />
            )}

            {onListSortChange && (
              <div className="toolbar-sort">
                <label htmlFor="slate-list-sort-select" className="toolbar-sort-label">
                  <ArrowUpDown size={14} aria-hidden="true" />
                  <span>Sort</span>
                </label>
                <CustomSelect
                  id="slate-list-sort-select"
                  ariaLabel="Sort list tasks"
                  className="toolbar-sort-select"
                  value={listSortBy}
                  options={LIST_SORT_OPTIONS}
                  onChange={(nextValue) => onListSortChange(nextValue)}
                />
              </div>
            )}
          </div>
        </>
      ) : projectView === 'calendar' ? (
        <>
          <div className="toolbar-middle toolbar-calendar-filters">
            <div
              className="toolbar-status-group"
              role="group"
              aria-label="Filter calendar by status"
            >
              {CALENDAR_STATUS_OPTIONS.map(({ id, label }) => {
                const isActive = calendarStatusFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`status-chip${isActive ? ' is-active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onCalendarStatusChange?.(id)}
                  >
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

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
          </div>

          {onToggleCalendarShowUnscheduled && (
            <div
              className="toolbar-controls-group"
              role="group"
              aria-label="Calendar display controls"
            >
              <button
                type="button"
                className={`toolbar-toggle-pill${calendarShowUnscheduled ? ' is-active' : ''}`}
                aria-pressed={calendarShowUnscheduled}
                onClick={() => onToggleCalendarShowUnscheduled(!calendarShowUnscheduled)}
                title={
                  calendarShowUnscheduled
                    ? 'Showing unscheduled tasks below calendar — click to hide'
                    : 'Unscheduled tasks hidden — click to show'
                }
              >
                {calendarShowUnscheduled ? (
                  <CalendarRange size={14} aria-hidden="true" />
                ) : (
                  <CalendarOff size={14} aria-hidden="true" />
                )}
                <span>Unscheduled</span>
                <span className="toolbar-toggle-state">
                  {calendarShowUnscheduled ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Centered Middle Priority Filter Group */}
          {onPriorityChange && (
            <div className="toolbar-middle">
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
            </div>
          )}

          {/* Separate Assignee & Sort Controls Group */}
          {showControlsGroup && (
            <div
              className="toolbar-controls-group"
              role="group"
              aria-label="Assignee and sort controls"
            >
              {showAssigneeSelect && (
                <CustomSelect
                  ariaLabel="Filter by assignee"
                  className="toolbar-sort-select toolbar-assignee-select"
                  value={assigneeFilter}
                  options={assigneeOptions}
                  onChange={(nextValue) => onAssigneeChange(nextValue)}
                />
              )}

              {showSortSelect && (
                <div className="toolbar-sort">
                  <label htmlFor="slate-sort-select" className="toolbar-sort-label">
                    <ArrowUpDown size={14} aria-hidden="true" />
                    <span>Sort</span>
                  </label>
                  <CustomSelect
                    id="slate-sort-select"
                    ariaLabel="Sort"
                    className="toolbar-sort-select"
                    value={sortBy}
                    options={SORT_OPTIONS}
                    onChange={(nextValue) => onSortChange(nextValue)}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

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
