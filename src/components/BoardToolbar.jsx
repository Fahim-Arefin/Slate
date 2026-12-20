import { useRef } from 'react';
import { ArrowUpDown, Search, X } from 'lucide-react';
import '../styles/toolbar.css';

export const SORT_OPTIONS = [
  { value: 'manual', label: 'Manual (Custom Order)' },
  { value: 'smart', label: 'Smart (Urgency)' },
  { value: 'due_date', label: 'Due Date' },
  { value: 'priority', label: 'Priority' },
  { value: 'title', label: 'Title (A–Z)' },
];

export default function BoardToolbar({
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  totalVisible,
  totalTasks,
}) {
  const inputRef = useRef(null);
  const hasSearch = Boolean(searchQuery);

  const handleClear = () => {
    onSearchChange('');
    inputRef.current?.focus();
  };

  return (
    <div className="board-toolbar" role="region" aria-label="Search and sort tasks">
      <div className="toolbar-search">
        <label htmlFor="slate-search-input" className="visually-hidden">
          Search tasks
        </label>
        <Search size={15} className="toolbar-search-icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id="slate-search-input"
          type="search"
          className="toolbar-search-input"
          value={searchQuery}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search tasks... (/)"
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

      <div className="toolbar-controls">
        {hasSearch && typeof totalVisible === 'number' && typeof totalTasks === 'number' && (
          <span className="toolbar-result-count" role="status" aria-live="polite">
            Showing {totalVisible} of {totalTasks}
          </span>
        )}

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
      </div>
    </div>
  );
}
