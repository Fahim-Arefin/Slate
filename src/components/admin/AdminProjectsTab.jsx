import { useMemo, useState } from 'react';
import {
  Download,
  Folder,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Search,
} from 'lucide-react';
import { downloadTextFile, serializeCsv } from '../../utils/adminTelemetry.js';
import { logClientActivity } from '../../services/adminApi.js';
import CustomSelect from '../CustomSelect';
import {
  formatDateTime,
  SectionErrorCard,
  SortableTh,
  TableSkeleton,
} from './adminShared.jsx';

export default function AdminProjectsTab({
  projectsSlice,
  projectsList,
  defaultProjectLimit,
  isReadOnly,
  initialFilters,
  onSaveGlobalLimit,
  onInspectUser,
  onRetry,
}) {
  const [globalLimitDraft, setGlobalLimitDraft] = useState('');
  const [savingGlobalLimit, setSavingGlobalLimit] = useState(false);

  const [projectSearch, setProjectSearch] = useState(initialFilters?.q || '');
  const [statusFilter, setStatusFilter] = useState(initialFilters?.status || 'all');
  const [collabFilter, setCollabFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState(initialFilters?.owner || 'all');
  const [collaboratorFilter, setCollaboratorFilter] = useState('all');
  const [sort, setSort] = useState({ key: 'lastActivityAt', dir: 'desc' });
  const [expandedCollabs, setExpandedCollabs] = useState(() => new Set());

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' },
    );
  };

  const ownerOptions = useMemo(() => {
    const emails = Array.from(new Set(projectsList.map((p) => p.ownerEmail).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All Owners' }, ...emails.map((e) => ({ value: e, label: e }))];
  }, [projectsList]);

  const collaboratorOptions = useMemo(() => {
    const set = new Map();
    for (const p of projectsList) {
      for (const c of p.collaborators || []) {
        if (c.email && !set.has(c.email)) {
          set.set(c.email, c.name ? `${c.name} (${c.email})` : c.email);
        }
      }
    }
    return [
      { value: 'all', label: 'All Collaborators' },
      ...Array.from(set.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([email, label]) => ({ value: email, label })),
    ];
  }, [projectsList]);

  const activeFilterCount =
    (projectSearch.trim() ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (collabFilter !== 'all' ? 1 : 0) +
    (ownerFilter !== 'all' ? 1 : 0) +
    (collaboratorFilter !== 'all' ? 1 : 0);

  const resetFilters = () => {
    setProjectSearch('');
    setStatusFilter('all');
    setCollabFilter('all');
    setOwnerFilter('all');
    setCollaboratorFilter('all');
  };

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    const now = Date.now();
    const dayMs = 86_400_000;

    const list = projectsList.filter((p) => {
      const collabs = Array.isArray(p.collaborators) ? p.collaborators : [];
      if (collabFilter === 'shared' && collabs.length === 0) return false;
      if (collabFilter === 'solo' && collabs.length > 0) return false;
      if (ownerFilter !== 'all' && p.ownerEmail !== ownerFilter) return false;
      if (collaboratorFilter !== 'all' && !collabs.some((c) => c.email === collaboratorFilter)) {
        return false;
      }

      const lastTs = p.lastActivityAt ? Date.parse(p.lastActivityAt) : Date.parse(p.createdAt || '');
      if (statusFilter === 'overdue' && !(p.overdueCount > 0)) return false;
      if (statusFilter === 'blocked' && !(p.blockedCount > 0)) return false;
      if (statusFilter === 'completed' && (p.tasksCount === 0 || p.doneCount < p.tasksCount)) return false;
      if (statusFilter === 'empty' && p.tasksCount > 0) return false;
      if (statusFilter === 'active' && (p.tasksCount === 0 || p.doneCount === p.tasksCount)) return false;
      if (statusFilter === 'stale_14d' && lastTs && now - lastTs <= 14 * dayMs) return false;
      if (statusFilter === 'stale_30d' && lastTs && now - lastTs <= 30 * dayMs) return false;

      if (q) {
        const collabText = collabs.map((c) => `${c.name || ''} ${c.email || ''}`).join(' ').toLowerCase();
        const match =
          (p.name || '').toLowerCase().includes(q) ||
          (p.ownerEmail || '').toLowerCase().includes(q) ||
          collabText.includes(q);
        if (!match) return false;
      }
      return true;
    });

    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case 'name':
          return (a.name || '').localeCompare(b.name || '') * dir;
        case 'ownerEmail':
          return (a.ownerEmail || '').localeCompare(b.ownerEmail || '') * dir;
        case 'collaborators':
          return ((a.collaborators?.length || 0) - (b.collaborators?.length || 0)) * dir;
        case 'tasksCount':
          return (a.tasksCount - b.tasksCount) * dir;
        case 'progress': {
          const ap = a.tasksCount > 0 ? a.doneCount / a.tasksCount : 0;
          const bp = b.tasksCount > 0 ? b.doneCount / b.tasksCount : 0;
          return (ap - bp) * dir;
        }
        case 'createdAt':
          return (Date.parse(a.createdAt || '') - Date.parse(b.createdAt || '')) * dir;
        case 'lastActivityAt':
        default: {
          const at = Date.parse(a.lastActivityAt || a.createdAt || '') || 0;
          const bt = Date.parse(b.lastActivityAt || b.createdAt || '') || 0;
          return (at - bt) * dir;
        }
      }
    });
  }, [projectsList, projectSearch, statusFilter, collabFilter, ownerFilter, collaboratorFilter, sort]);

  const handleGlobalLimitSubmit = async (e) => {
    e.preventDefault();
    if (isReadOnly) return;
    const parsed = Number(globalLimitDraft === '' ? defaultProjectLimit : globalLimitDraft);
    setSavingGlobalLimit(true);
    try {
      const ok = await onSaveGlobalLimit(parsed);
      if (ok) setGlobalLimitDraft('');
    } finally {
      setSavingGlobalLimit(false);
    }
  };

  const toggleExpandCollabs = (projectId) => {
    setExpandedCollabs((prev) => {
      const next = new Set(prev);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      return next;
    });
  };

  const handleExportCsv = () => {
    const columns = [
      { label: 'Project', key: 'name' },
      { label: 'Owner', key: 'ownerEmail' },
      {
        label: 'Collaborators',
        value: (p) => (p.collaborators || []).map((c) => `${c.name || c.email} (${c.assignedCount})`).join('; '),
      },
      { label: 'Total Tasks', key: 'tasksCount' },
      { label: 'To Do', value: (p) => p.todoCount ?? 0 },
      { label: 'In Progress', value: (p) => p.inProgressCount ?? 0 },
      { label: 'Done', key: 'doneCount' },
      { label: 'Blocked', value: (p) => p.blockedCount ?? 0 },
      { label: 'Overdue', key: 'overdueCount' },
      { label: 'Comments', value: (p) => p.commentsCount ?? 0 },
      { label: 'Attachments', value: (p) => p.attachmentsCount ?? 0 },
      { label: 'Last Activity', value: (p) => p.lastActivityAt || p.createdAt },
      { label: 'Created', key: 'createdAt' },
    ];
    const csv = serializeCsv(columns, filteredProjects);
    downloadTextFile(`slate-projects-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
    logClientActivity('admin_data_exported', 'projects', null, {
      dataset: 'projects',
      format: 'csv',
      count: filteredProjects.length,
    });
  };

  return (
    <section className="admin-card" aria-label="All workspace projects">
      <p className="visually-hidden" role="status">
        {projectsSlice.loading ? 'Loading workspace projects…' : ''}
      </p>

      <div className="admin-card-header admin-card-header--split">
        <div>
          <h2 className="admin-card-title">
            All Projects ({projectsSlice.data ? filteredProjects.length : '—'})
          </h2>
          <p className="admin-card-sub">
            Global default: <strong>{defaultProjectLimit}</strong> projects per user
            {!isReadOnly && ' (override per user in Users & Roles)'}.
          </p>
        </div>
        <div className="admin-filter-row">
          {!isReadOnly && (
            <form className="admin-global-limit-form" onSubmit={handleGlobalLimitSubmit}>
              <label htmlFor="admin-global-limit-input" className="admin-global-limit-label">
                Default limit:
              </label>
              <input
                id="admin-global-limit-input"
                type="number"
                min={1}
                max={50}
                className="admin-global-limit-input"
                value={globalLimitDraft === '' ? defaultProjectLimit : globalLimitDraft}
                onChange={(e) => setGlobalLimitDraft(e.target.value)}
                disabled={savingGlobalLimit}
              />
              <button
                type="submit"
                className="btn btn-secondary btn-sm"
                disabled={
                  savingGlobalLimit ||
                  Number(globalLimitDraft === '' ? defaultProjectLimit : globalLimitDraft) ===
                    defaultProjectLimit
                }
              >
                {savingGlobalLimit ? 'Saving…' : 'Save'}
              </button>
            </form>
          )}
          {activeFilterCount > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
              <RotateCcw size={13} aria-hidden="true" />
              <span>Reset ({activeFilterCount})</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportCsv}
            disabled={!projectsSlice.data || filteredProjects.length === 0}
          >
            <Download size={13} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="admin-filter-bar">
        <div className="admin-search-box">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search project, owner, or collaborator…"
            aria-label="Search projects"
            value={projectSearch}
            onChange={(e) => setProjectSearch(e.target.value)}
          />
        </div>
        <div className="admin-filter-select-slot">
          <CustomSelect
            ariaLabel="Filter by collaboration"
            value={collabFilter}
            onChange={setCollabFilter}
            options={[
              { value: 'all', label: 'All (Solo & Shared)' },
              { value: 'shared', label: 'Shared Only' },
              { value: 'solo', label: 'Solo Only' },
            ]}
          />
        </div>
        <div className="admin-filter-select-slot">
          <CustomSelect
            ariaLabel="Filter by owner"
            value={ownerFilter}
            onChange={setOwnerFilter}
            options={ownerOptions}
          />
        </div>
        <div className="admin-filter-select-slot">
          <CustomSelect
            ariaLabel="Filter by collaborator"
            value={collaboratorFilter}
            onChange={setCollaboratorFilter}
            options={collaboratorOptions}
          />
        </div>
        <div className="admin-filter-select-slot">
          <CustomSelect
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'overdue', label: 'Has Overdue' },
              { value: 'blocked', label: 'Has Blocked' },
              { value: 'active', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
              { value: 'empty', label: 'Empty (0 tasks)' },
              { value: 'stale_14d', label: 'Stale (14d+)' },
              { value: 'stale_30d', label: 'Stale (30d+)' },
            ]}
          />
        </div>
      </div>

      {projectsSlice.data ? (
        filteredProjects.length === 0 ? (
          <p className="admin-empty-state">No projects match these filters.</p>
        ) : (
          <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Projects table">
            <table className="admin-table">
              <thead>
                <tr>
                  <SortableTh label="Project" sortKey="name" currentSort={sort} onSort={handleSort} />
                  <SortableTh label="Owner" sortKey="ownerEmail" currentSort={sort} onSort={handleSort} />
                  <SortableTh label="Collaborators" sortKey="collaborators" currentSort={sort} onSort={handleSort} />
                  <SortableTh label="Tasks" sortKey="tasksCount" currentSort={sort} onSort={handleSort} />
                  <SortableTh label="Progress" sortKey="progress" currentSort={sort} onSort={handleSort} />
                  <th>Activity</th>
                  <SortableTh label="Last Active" sortKey="lastActivityAt" currentSort={sort} onSort={handleSort} />
                  <SortableTh label="Created" sortKey="createdAt" currentSort={sort} onSort={handleSort} />
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((p) => {
                  const pct = p.tasksCount > 0 ? Math.round((p.doneCount / p.tasksCount) * 100) : 0;
                  const collabs = Array.isArray(p.collaborators) ? p.collaborators : [];
                  const isExpanded = expandedCollabs.has(p.id);
                  const shownCollabs = isExpanded ? collabs : collabs.slice(0, 2);
                  const extraCount = collabs.length - shownCollabs.length;

                  return (
                    <tr key={p.id}>
                      <td>
                        <span className="admin-user-email">
                          <Folder size={14} className="admin-kpi-icon--blue" aria-hidden="true" />
                          {p.name}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-email-link admin-muted-cell"
                          onClick={() => onInspectUser?.(p.ownerEmail)}
                        >
                          {p.ownerEmail || '—'}
                        </button>
                      </td>
                      <td>
                        {collabs.length === 0 ? (
                          <span className="admin-solo-tag">Solo</span>
                        ) : (
                          <div className="admin-collab-chips">
                            {shownCollabs.map((c) => (
                              <button
                                key={c.email}
                                type="button"
                                className="admin-collab-chip"
                                onClick={() => onInspectUser?.(c.email)}
                                title={`${c.email} (${c.assignedCount} assigned task${c.assignedCount === 1 ? '' : 's'})`}
                              >
                                <span className="admin-collab-chip-name">{c.name || c.email}</span>
                                <span className="admin-collab-chip-count">{c.assignedCount}</span>
                              </button>
                            ))}
                            {extraCount > 0 && (
                              <button
                                type="button"
                                className="admin-collab-chip admin-collab-chip--more"
                                onClick={() => toggleExpandCollabs(p.id)}
                              >
                                +{extraCount} more
                              </button>
                            )}
                            {isExpanded && collabs.length > 2 && (
                              <button
                                type="button"
                                className="admin-collab-chip admin-collab-chip--more"
                                onClick={() => toggleExpandCollabs(p.id)}
                              >
                                Show less
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="admin-task-metrics">
                          <span>{p.todoCount ?? 0} todo</span>
                          <span>·</span>
                          <span>{p.inProgressCount ?? 0} prog</span>
                          <span>·</span>
                          <span className="is-done">{p.doneCount} done</span>
                          {(p.blockedCount || 0) > 0 && (
                            <>
                              <span>·</span>
                              <span className="is-overdue">{p.blockedCount} blk</span>
                            </>
                          )}
                          {p.overdueCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="is-overdue">{p.overdueCount} ovd</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="admin-leader-bar-wrap">
                          <div className="admin-leader-bar">
                            <div className="admin-leader-fill" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="admin-leader-stat">{pct}%</span>
                        </div>
                      </td>
                      <td className="admin-muted-cell">
                        <div className="admin-task-metrics">
                          <span title="Comments" className="admin-icon-stat">
                            <MessageSquare size={12} aria-hidden="true" />
                            {p.commentsCount ?? 0}
                          </span>
                          <span title="Attachments" className="admin-icon-stat">
                            <Paperclip size={12} aria-hidden="true" />
                            {p.attachmentsCount ?? 0}
                          </span>
                        </div>
                      </td>
                      <td className="admin-muted-cell">{formatDateTime(p.lastActivityAt || p.createdAt)}</td>
                      <td className="admin-muted-cell">{formatDateTime(p.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : projectsSlice.error ? (
        <SectionErrorCard
          title="Could not load projects"
          message={projectsSlice.error}
          onRetry={onRetry}
        />
      ) : (
        <TableSkeleton rows={6} />
      )}
    </section>
  );
}
