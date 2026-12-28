import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileJson,
  Radio,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  fetchAdminActivitiesExport,
  fetchAdminActivitiesQuery,
  fetchAdminActivityStats,
  logClientActivity,
} from '../../services/adminApi.js';
import {
  ACTION_META,
  ACTIVITY_CATEGORIES,
  describeActivity,
  downloadTextFile,
  extractActivityDiffs,
  formatRoleLabel,
  serializeCsv,
} from '../../utils/adminTelemetry.js';
import CustomSelect from '../CustomSelect';
import { formatDateTime, SectionErrorCard, TableSkeleton } from './adminShared.jsx';

function resolveDateRangeBounds(preset, customFrom, customTo) {
  const today = new Date();
  const toIsoDate = (d) => d.toISOString().slice(0, 10);
  if (preset === 'today') {
    const t = toIsoDate(today);
    return { dateFrom: t, dateTo: t };
  }
  if (preset === '7d') {
    const start = new Date(today.getTime() - 6 * 86_400_000);
    return { dateFrom: toIsoDate(start), dateTo: toIsoDate(today) };
  }
  if (preset === '30d') {
    const start = new Date(today.getTime() - 29 * 86_400_000);
    return { dateFrom: toIsoDate(start), dateTo: toIsoDate(today) };
  }
  if (preset === 'custom') {
    return { dateFrom: customFrom || '', dateTo: customTo || '' };
  }
  return { dateFrom: '', dateTo: '' };
}

export default function AdminActivitiesTab({
  currentUser,
  usersList,
  projectsList,
  isReadOnly,
  refreshNonce,
  initialFilters,
  onInspectUser,
  onRequestPrune,
  showToast,
}) {
  const [roleFilter, setRoleFilter] = useState(initialFilters?.role || 'all');
  const [userEmail, setUserEmail] = useState(initialFilters?.user || 'all');
  const [userScope, setUserScope] = useState('both');
  const [category, setCategory] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [projectId, setProjectId] = useState(initialFilters?.project || 'all');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [searchInput, setSearchInput] = useState(initialFilters?.q || '');
  const [debouncedSearch, setDebouncedSearch] = useState(initialFilters?.q || '');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [liveStream, setLiveStream] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState({ totalCount: 0, oldestAt: null });
  const [pruneDays, setPruneDays] = useState('90');

  const reqSeqRef = useRef(0);
  const channelSeqRef = useRef(0);

  // Sync when cross-tab jump passes new initialFilters
  useEffect(() => {
    if (initialFilters?.user !== undefined && initialFilters.user) {
      setUserEmail(initialFilters.user);
      setRoleFilter('all');
      setPage(1);
    }
    if (initialFilters?.project && initialFilters.project !== 'all') {
      setProjectId(initialFilters.project);
      setPage(1);
    }
    if (initialFilters?.q) {
      setSearchInput(initialFilters.q);
      setDebouncedSearch(initialFilters.q);
      setPage(1);
    }
  }, [initialFilters?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { dateFrom, dateTo } = useMemo(
    () => resolveDateRangeBounds(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo],
  );

  const currentFilters = useMemo(
    () => ({
      roleFilter,
      currentUserId: currentUser?.id || null,
      userEmail: userEmail === 'all' ? '' : userEmail,
      userScope,
      category,
      actionFilter,
      projectId,
      dateFrom,
      dateTo,
      search: debouncedSearch,
    }),
    [roleFilter, currentUser?.id, userEmail, userScope, category, actionFilter, projectId, dateFrom, dateTo, debouncedSearch],
  );

  const loadData = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminActivitiesQuery({ ...currentFilters, page, pageSize });
      if (seq !== reqSeqRef.current) return;
      setRows(res.rows);
      setTotal(res.total);
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setError(err?.message || 'Failed to load activity logs.');
    } finally {
      if (seq === reqSeqRef.current) setLoading(false);
    }
  }, [currentFilters, page, pageSize]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshNonce]);

  useEffect(() => {
    fetchAdminActivityStats().then(setStats).catch(() => {});
  }, [refreshNonce, total]);

  // Optional Realtime Live Stream
  useEffect(() => {
    if (!liveStream || !supabase) return undefined;
    let cancelled = false;
    const topic = `admin-activity-live-${++channelSeqRef.current}`;
    const channel = supabase
      .channel(topic)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'activity_logs' },
        () => {
          if (cancelled) return;
          if (page === 1) loadData();
        },
      )
      .subscribe();

    const interval = setInterval(() => {
      if (!cancelled && page === 1) loadData();
    }, 15_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [liveStream, page, loadData]);

  const userOptions = useMemo(() => {
    const emails = Array.from(new Set(usersList.map((u) => u.email).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All Users' }, ...emails.map((e) => ({ value: e, label: e }))];
  }, [usersList]);

  const projectOptions = useMemo(() => {
    return [
      { value: 'all', label: 'All Projects' },
      ...projectsList
        .slice()
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
        .map((p) => ({ value: p.id, label: `${p.name} (${p.ownerEmail})` })),
    ];
  }, [projectsList]);

  const actionOptions = useMemo(() => {
    const entries = Object.entries(ACTION_META).filter(
      ([, meta]) => category === 'all' || meta.category === category,
    );
    return [
      { value: 'all', label: 'All Specific Actions' },
      ...entries
        .sort((a, b) => a[1].label.localeCompare(b[1].label))
        .map(([key, meta]) => ({ value: key, label: meta.label })),
    ];
  }, [category]);

  const activeFilterCount =
    (roleFilter !== 'all' ? 1 : 0) +
    (userEmail !== 'all' ? 1 : 0) +
    (category !== 'all' ? 1 : 0) +
    (actionFilter !== 'all' ? 1 : 0) +
    (projectId !== 'all' ? 1 : 0) +
    (datePreset !== 'all' ? 1 : 0) +
    (debouncedSearch ? 1 : 0);

  const resetFilters = () => {
    setRoleFilter('all');
    setUserEmail('all');
    setUserScope('both');
    setCategory('all');
    setActionFilter('all');
    setProjectId('all');
    setDatePreset('all');
    setCustomFrom('');
    setCustomTo('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExport = async (format) => {
    if (exporting) return;
    setExporting(true);
    try {
      const data = await fetchAdminActivitiesExport(currentFilters);
      const stamp = new Date().toISOString().slice(0, 10);
      if (format === 'json') {
        downloadTextFile(
          `slate-activities-${stamp}.json`,
          JSON.stringify(data, null, 2),
          'application/json;charset=utf-8',
        );
      } else {
        const columns = [
          { label: 'Timestamp', key: 'created_at' },
          { label: 'Action', value: (r) => ACTION_META[r.action]?.label || r.action },
          { label: 'Action Key', key: 'action' },
          { label: 'Category', value: (r) => r.category || ACTION_META[r.action]?.category || '' },
          { label: 'Actor Email', key: 'actor_email' },
          { label: 'Actor Role', value: (r) => formatRoleLabel(r.actor_role) },
          { label: 'Target Email', value: (r) => r.target_email || '' },
          { label: 'Entity Type', key: 'entity_type' },
          { label: 'Entity ID', value: (r) => r.entity_id || '' },
          { label: 'Project ID', value: (r) => r.project_id || '' },
          { label: 'Description', value: (r) => describeActivity(r) },
          { label: 'Details JSON', value: (r) => JSON.stringify(r.details || {}) },
        ];
        downloadTextFile(
          `slate-activities-${stamp}.csv`,
          serializeCsv(columns, data),
          'text/csv;charset=utf-8',
        );
      }
      logClientActivity('admin_data_exported', 'activity_logs', null, {
        dataset: 'activities',
        format,
        count: data.length,
      });
      showToast?.({ message: `Exported ${data.length} activity log(s) as ${format.toUpperCase()}.` });
    } catch (err) {
      showToast?.({ message: err?.message || 'Export failed.', variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(total, page * pageSize);

  return (
    <div className="admin-panel-stack">
      <section className="admin-card" aria-label="Activity audit log">
        <div className="admin-card-header admin-card-header--split">
          <div className="admin-filter-pills" role="group" aria-label="Filter activity by role">
            {[
              { id: 'all', label: 'All' },
              { id: 'my', label: 'My Activity' },
              { id: 'super_admin', label: 'Super Admin' },
              { id: 'admin', label: 'Admin' },
              { id: 'viewer', label: 'Viewer' },
              { id: 'users', label: 'Users' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                className={`admin-filter-pill${roleFilter === pill.id ? ' is-active' : ''}`}
                onClick={() => {
                  setRoleFilter(pill.id);
                  setPage(1);
                }}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="admin-filter-row">
            <button
              type="button"
              className={`admin-filter-pill${liveStream ? ' is-active is-live' : ''}`}
              onClick={() => setLiveStream((v) => !v)}
              title="Auto-stream new activity events live"
            >
              <Radio size={12} aria-hidden="true" />
              <span>{liveStream ? 'Live On' : 'Live'}</span>
            </button>
            {activeFilterCount > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset ({activeFilterCount})</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleExport('csv')}
              disabled={exporting || total === 0}
            >
              <Download size={13} aria-hidden="true" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleExport('json')}
              disabled={exporting || total === 0}
            >
              <FileJson size={13} aria-hidden="true" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Rich multi-axis filter bar */}
        <div className="admin-filter-bar">
          <div className="admin-search-box">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search actor, target, action, entity…"
              aria-label="Search activities"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="admin-filter-select-slot admin-filter-select-slot--wide">
            <CustomSelect
              ariaLabel="Filter by user"
              value={userEmail}
              onChange={(val) => {
                setUserEmail(val);
                setPage(1);
              }}
              options={userOptions}
            />
          </div>

          {userEmail !== 'all' && (
            <div className="admin-filter-select-slot">
              <CustomSelect
                ariaLabel="User filter scope"
                value={userScope}
                onChange={(val) => {
                  setUserScope(val);
                  setPage(1);
                }}
                options={[
                  { value: 'both', label: 'Actor or Target' },
                  { value: 'actor', label: 'Actor Only' },
                ]}
              />
            </div>
          )}

          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by category"
              value={category}
              onChange={(val) => {
                setCategory(val);
                setActionFilter('all');
                setPage(1);
              }}
              options={ACTIVITY_CATEGORIES}
            />
          </div>

          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by specific action"
              value={actionFilter}
              onChange={(val) => {
                setActionFilter(val);
                setPage(1);
              }}
              options={actionOptions}
            />
          </div>

          <div className="admin-filter-select-slot admin-filter-select-slot--wide">
            <CustomSelect
              ariaLabel="Filter by project"
              value={projectId}
              onChange={(val) => {
                setProjectId(val);
                setPage(1);
              }}
              options={projectOptions}
            />
          </div>

          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by date range"
              value={datePreset}
              onChange={(val) => {
                setDatePreset(val);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Time' },
                { value: 'today', label: 'Today' },
                { value: '7d', label: 'Last 7 days' },
                { value: '30d', label: 'Last 30 days' },
                { value: 'custom', label: 'Custom Range' },
              ]}
            />
          </div>

          {datePreset === 'custom' && (
            <div className="admin-date-range-inputs">
              <input
                type="date"
                className="field-input admin-date-input"
                aria-label="Start date"
                value={customFrom}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setPage(1);
                }}
              />
              <span className="admin-muted-cell">to</span>
              <input
                type="date"
                className="field-input admin-date-input"
                aria-label="End date"
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          )}
        </div>

        {/* Summary & retention bar */}
        <div className="admin-meta-strip">
          <span className="admin-muted-cell">
            Showing <strong>{startIdx}–{endIdx}</strong> of <strong>{total}</strong> matching events
            {stats.totalCount > 0 && (
              <> · {stats.totalCount.toLocaleString()} total stored{stats.oldestAt ? ` (since ${formatDateTime(stats.oldestAt)})` : ''}</>
            )}
          </span>
          {!isReadOnly && (
            <div className="admin-prune-controls">
              <div className="admin-filter-select-slot">
                <CustomSelect
                  ariaLabel="Retention window"
                  value={pruneDays}
                  onChange={setPruneDays}
                  options={[
                    { value: '90', label: 'Older than 90d' },
                    { value: '180', label: 'Older than 180d' },
                    { value: '365', label: 'Older than 1 year' },
                  ]}
                />
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm admin-btn-danger-ghost"
                onClick={() => onRequestPrune?.(Number(pruneDays))}
              >
                <Trash2 size={13} aria-hidden="true" />
                <span>Prune</span>
              </button>
            </div>
          )}
        </div>

        {loading && rows.length === 0 ? (
          <TableSkeleton rows={8} />
        ) : error ? (
          <SectionErrorCard title="Could not load activity audit log" message={error} onRetry={loadData} />
        ) : rows.length === 0 ? (
          <p className="admin-empty-state">No activity recorded for these filters.</p>
        ) : (
          <ul className="admin-activity-list">
            {rows.map((log) => {
              const meta = ACTION_META[log.action] || { label: log.action, tone: 'neutral' };
              const diffs = extractActivityDiffs(log);
              const isExpanded = expandedIds.has(log.id);
              const projectName = log.details?.project_name || '';

              return (
                <li key={log.id} className={`admin-activity-item${isExpanded ? ' is-expanded' : ''}`}>
                  <div
                    className="admin-activity-row admin-activity-row--interactive"
                    onClick={() => toggleExpand(log.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleExpand(log.id);
                      }
                    }}
                    aria-expanded={isExpanded}
                  >
                    <span className={`activity-badge activity-badge--${meta.tone}`}>{meta.label}</span>
                    <div className="admin-activity-body">
                      <span className="admin-activity-desc">{describeActivity(log)}</span>
                      <span className="admin-activity-actor">
                        by{' '}
                        <button
                          type="button"
                          className="admin-email-link"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (log.actor_email) onInspectUser?.(log.actor_email);
                          }}
                        >
                          <strong>{log.actor_email || 'system'}</strong>
                        </button>
                        <span className={`role-pill role-pill--${log.actor_role || 'user'}`}>
                          {formatRoleLabel(log.actor_role || 'user')}
                        </span>
                        {log.target_email && (
                          <>
                            <span>→</span>
                            <button
                              type="button"
                              className="admin-email-link"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectUser?.(log.target_email);
                              }}
                            >
                              {log.target_email}
                            </button>
                          </>
                        )}
                        {projectName && <span className="admin-activity-chip">{projectName}</span>}
                        {diffs.length > 0 && (
                          <span className="admin-activity-chip admin-activity-chip--diff">
                            {diffs.length} change{diffs.length === 1 ? '' : 's'}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="admin-activity-right">
                      <time className="admin-activity-time" dateTime={log.created_at}>
                        {formatDateTime(log.created_at)}
                      </time>
                      {isExpanded ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="admin-activity-detail">
                      <div className="admin-detail-meta-grid">
                        <span><strong>Action key:</strong> <code>{log.action}</code></span>
                        <span><strong>Category:</strong> {log.category || meta.category || '—'}</span>
                        <span><strong>Entity:</strong> <code>{log.entity_type}</code>{log.entity_id ? ` · ${log.entity_id}` : ''}</span>
                        {log.actor_email && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => {
                              setUserEmail(log.actor_email.toLowerCase());
                              setRoleFilter('all');
                              setPage(1);
                            }}
                          >
                            Filter by {log.actor_email}
                          </button>
                        )}
                      </div>

                      {diffs.length > 0 && (
                        <div className="admin-diff-table-wrap">
                          <table className="admin-diff-table">
                            <thead>
                              <tr>
                                <th>Field</th>
                                <th>Before</th>
                                <th>After</th>
                              </tr>
                            </thead>
                            <tbody>
                              {diffs.map((d) => (
                                <tr key={d.field}>
                                  <td className="admin-diff-field">{d.label}</td>
                                  <td className="admin-diff-from">{d.from}</td>
                                  <td className="admin-diff-to">{d.to}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <pre className="admin-json-preview">
                        {JSON.stringify(log.details || {}, null, 2)}
                      </pre>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* Pagination footer */}
        <div className="admin-pagination-bar">
          <div className="admin-filter-row">
            <span className="admin-muted-cell">Rows per page:</span>
            <div className="admin-filter-select-slot admin-filter-select-slot--compact">
              <CustomSelect
                ariaLabel="Rows per page"
                value={String(pageSize)}
                onChange={(val) => {
                  setPageSize(Number(val));
                  setPage(1);
                }}
                options={[
                  { value: '25', label: '25' },
                  { value: '50', label: '50' },
                  { value: '100', label: '100' },
                ]}
              />
            </div>
          </div>

          <div className="admin-pagination-controls">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span className="admin-muted-cell">
              Page <strong>{page}</strong> of <strong>{totalPages}</strong>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
