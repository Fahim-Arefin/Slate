import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Loader2,
  Mail,
  RotateCcw,
  Search,
  Send,
} from 'lucide-react';
import {
  adminRetryEmail,
  adminSendTestEmail,
  fetchAdminEmailsExport,
  fetchAdminEmailsQuery,
  logClientActivity,
} from '../../services/adminApi.js';
import {
  downloadTextFile,
  EMAIL_KIND_META,
  serializeCsv,
} from '../../utils/adminTelemetry.js';
import CustomSelect from '../CustomSelect';
import { formatDateTime, QuotaSkeletonCard, SectionErrorCard, TableSkeleton } from './adminShared.jsx';

function resolveEmailDateBounds(preset, from, to) {
  const today = new Date();
  const fmt = (d) => d.toISOString().slice(0, 10);
  if (preset === 'today') return { dateFrom: fmt(today), dateTo: fmt(today) };
  if (preset === '7d') return { dateFrom: fmt(new Date(today.getTime() - 6 * 86_400_000)), dateTo: fmt(today) };
  if (preset === '30d') return { dateFrom: fmt(new Date(today.getTime() - 29 * 86_400_000)), dateTo: fmt(today) };
  if (preset === 'custom') return { dateFrom: from || '', dateTo: to || '' };
  return { dateFrom: '', dateTo: '' };
}

export default function AdminEmailsTab({
  emailsSlice,
  emailStats,
  emailKindBreakdown,
  emailQuotaTone,
  emailUsagePct,
  usersList,
  currentUser,
  isReadOnly,
  refreshNonce,
  initialFilters,
  onInspectUser,
  onRetrySlice,
  onAfterEmailAction,
  showToast,
}) {
  const [breakdownWindow, setBreakdownWindow] = useState('d7');
  const [testRecipient, setTestRecipient] = useState(currentUser?.email || '');
  const [sendingTest, setSendingTest] = useState(false);

  // Server-side filters & pagination
  const [recipientFilter, setRecipientFilter] = useState(initialFilters?.user || 'all');
  const [kindFilter, setKindFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [retryingId, setRetryingId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const seqRef = useRef(0);

  useEffect(() => {
    if (!testRecipient && currentUser?.email) setTestRecipient(currentUser.email);
  }, [currentUser?.email, testRecipient]);

  useEffect(() => {
    if (initialFilters?.user) {
      setRecipientFilter(initialFilters.user);
      setPage(1);
    }
  }, [initialFilters?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { dateFrom, dateTo } = useMemo(
    () => resolveEmailDateBounds(datePreset, customFrom, customTo),
    [datePreset, customFrom, customTo],
  );

  const currentFilters = useMemo(
    () => ({
      recipient: recipientFilter,
      kind: kindFilter,
      status: statusFilter,
      dateFrom,
      dateTo,
      search: debouncedSearch,
    }),
    [recipientFilter, kindFilter, statusFilter, dateFrom, dateTo, debouncedSearch],
  );

  const loadLogs = useCallback(async () => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await fetchAdminEmailsQuery({ ...currentFilters, page, pageSize });
      if (seq !== seqRef.current) return;
      setRows(res.rows);
      setTotal(res.total);
    } catch (err) {
      if (seq !== seqRef.current) return;
      setError(err?.message || 'Failed to load email logs.');
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, [currentFilters, page, pageSize]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs, refreshNonce]);

  const breakdownRows = useMemo(() => {
    const list = emailKindBreakdown?.[breakdownWindow] || [];
    return Array.isArray(list) ? list : [];
  }, [emailKindBreakdown, breakdownWindow]);

  const breakdownTotals = useMemo(() => {
    let sent = 0;
    let failed = 0;
    for (const r of breakdownRows) {
      sent += Number(r.sent || 0);
      failed += Number(r.failed || 0);
    }
    const all = sent + failed;
    return {
      sent,
      failed,
      total: all,
      failRate: all > 0 ? Math.round((failed / all) * 1000) / 10 : 0,
    };
  }, [breakdownRows]);

  const recipientOptions = useMemo(() => {
    const emails = Array.from(new Set(usersList.map((u) => u.email).filter(Boolean))).sort();
    return [{ value: 'all', label: 'All Recipients' }, ...emails.map((e) => ({ value: e, label: e }))];
  }, [usersList]);

  const activeFilterCount =
    (recipientFilter !== 'all' ? 1 : 0) +
    (kindFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (datePreset !== 'all' ? 1 : 0) +
    (debouncedSearch ? 1 : 0);

  const resetFilters = () => {
    setRecipientFilter('all');
    setKindFilter('all');
    setStatusFilter('all');
    setDatePreset('all');
    setCustomFrom('');
    setCustomTo('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    if (sendingTest || isReadOnly) return;
    setSendingTest(true);
    try {
      await adminSendTestEmail(testRecipient.trim());
      showToast?.({ message: `Test email sent to ${testRecipient.trim()}.` });
      onAfterEmailAction?.();
      loadLogs();
    } catch (err) {
      showToast?.({ message: err?.message || 'Could not send test email.', variant: 'error' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleRetryEmail = async (log) => {
    if (retryingId || isReadOnly) return;
    setRetryingId(log.id);
    try {
      await adminRetryEmail(log.id);
      showToast?.({ message: `Retried email to ${log.recipient_email}.` });
      onAfterEmailAction?.();
      loadLogs();
    } catch (err) {
      showToast?.({ message: err?.message || 'Retry failed.', variant: 'error' });
    } finally {
      setRetryingId(null);
    }
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const data = await fetchAdminEmailsExport(currentFilters);
      const columns = [
        { label: 'Sent At', key: 'created_at' },
        { label: 'Type', value: (r) => EMAIL_KIND_META[r.kind]?.label || r.kind },
        { label: 'Recipient', key: 'recipient_email' },
        { label: 'Subject', key: 'subject' },
        { label: 'Status', key: 'status' },
        { label: 'Error', value: (r) => r.error_message || '' },
      ];
      downloadTextFile(
        `slate-emails-${new Date().toISOString().slice(0, 10)}.csv`,
        serializeCsv(columns, data),
        'text/csv;charset=utf-8',
      );
      logClientActivity('admin_data_exported', 'email_logs', null, {
        dataset: 'emails',
        format: 'csv',
        count: data.length,
      });
      showToast?.({ message: `Exported ${data.length} email log(s).` });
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
      <p className="visually-hidden" role="status">
        {emailsSlice.loading ? 'Loading Brevo email quota and logs…' : ''}
      </p>

      {emailsSlice.data ? (
        <>
          {/* Quota Card + Send Test Email */}
          <section className="admin-card" aria-label="Brevo daily email quota">
            <div className="admin-card-header admin-card-header--split">
              <div>
                <h2 className="admin-card-title">
                  <Mail size={16} aria-hidden="true" />
                  <span>Brevo Daily Free-Tier Quota</span>
                </h2>
                <p className="admin-card-sub">
                  Resets daily at {emailStats?.resetsAt || '00:00 UTC'} (6:00 AM Asia/Dhaka).
                </p>
              </div>
              <span className={`admin-email-source-pill${emailStats?.source === 'brevo_live' ? ' is-live' : ''}`}>
                <span className="admin-email-source-dot" aria-hidden="true" />
                {emailStats?.source === 'brevo_live' ? 'Live from Brevo' : 'Tracked by Slate'}
              </span>
            </div>

            <div className="admin-email-quota-grid">
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Sent Today</span>
                <strong className="admin-quota-stat-val">{emailStats?.sentToday ?? 0}</strong>
                <span className="admin-kpi-meta">{emailStats?.slateSentToday ?? 0} via Slate functions</span>
              </div>
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Remaining Today</span>
                <strong className={`admin-quota-stat-val admin-quota-stat-val--${emailQuotaTone}`}>
                  {emailStats?.remainingToday ?? 300}
                </strong>
                <span className="admin-kpi-meta">{100 - emailUsagePct}% available</span>
              </div>
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Daily Free Limit</span>
                <strong className="admin-quota-stat-val">{emailStats?.dailyLimit ?? 300}</strong>
                <span className="admin-kpi-meta">Plan: {emailStats?.planType || 'free'}</span>
              </div>
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Failed Today</span>
                <strong className={`admin-quota-stat-val${(emailStats?.failedToday ?? 0) > 0 ? ' admin-quota-stat-val--danger' : ''}`}>
                  {emailStats?.failedToday ?? 0}
                </strong>
                <span className="admin-kpi-meta">Delivery errors logged</span>
              </div>
            </div>

            <div className="admin-quota-bar-wrap">
              <div
                className="admin-quota-bar"
                role="progressbar"
                aria-label="Brevo daily free-tier email quota used"
                aria-valuenow={emailUsagePct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`admin-quota-fill admin-quota-fill--${emailQuotaTone}`}
                  style={{ width: `${emailUsagePct}%` }}
                />
              </div>
              <div className="admin-quota-bar-caption">
                <span>{emailUsagePct}% of daily free limit used</span>
                <span>{emailStats?.sentToday ?? 0} / {emailStats?.dailyLimit ?? 300} emails</span>
              </div>
            </div>

            {!isReadOnly && (
              <form className="admin-inline-action-bar" onSubmit={handleSendTest}>
                <span className="admin-global-limit-label">Send test email:</span>
                <input
                  type="email"
                  className="field-input admin-inline-email-input"
                  placeholder="recipient@example.com"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  required
                  disabled={sendingTest}
                />
                <button type="submit" className="btn btn-secondary btn-sm" disabled={sendingTest || !testRecipient.trim()}>
                  {sendingTest ? <Loader2 size={13} className="auth-spinner" /> : <Send size={13} aria-hidden="true" />}
                  <span>{sendingTest ? 'Sending…' : 'Send Test'}</span>
                </button>
              </form>
            )}
          </section>

          {/* 7d / 30d Delivery Breakdown by Kind */}
          <section className="admin-card" aria-label="Delivery breakdown">
            <div className="admin-card-header admin-card-header--split">
              <div>
                <h2 className="admin-card-title">Delivery &amp; Failure Rate by Type</h2>
                <p className="admin-card-sub">
                  {breakdownTotals.sent} sent · {breakdownTotals.failed} failed ·{' '}
                  <strong>{breakdownTotals.failRate}%</strong> failure rate
                </p>
              </div>
              <div className="admin-filter-pills" role="group" aria-label="Breakdown period">
                <button
                  type="button"
                  className={`admin-filter-pill${breakdownWindow === 'd7' ? ' is-active' : ''}`}
                  onClick={() => setBreakdownWindow('d7')}
                >
                  Last 7d
                </button>
                <button
                  type="button"
                  className={`admin-filter-pill${breakdownWindow === 'd30' ? ' is-active' : ''}`}
                  onClick={() => setBreakdownWindow('d30')}
                >
                  Last 30d
                </button>
              </div>
            </div>

            {breakdownRows.length === 0 ? (
              <p className="admin-empty-state">No emails recorded in this window.</p>
            ) : (
              <div className="admin-breakdown-list">
                {breakdownRows.map((row) => {
                  const meta = EMAIL_KIND_META[row.kind] || { label: row.kind, tone: 'neutral' };
                  const sum = (row.sent || 0) + (row.failed || 0);
                  const sentPct = sum > 0 ? Math.round((row.sent / sum) * 100) : 0;
                  const failPct = sum > 0 ? Math.round((row.failed / sum) * 1000) / 10 : 0;
                  return (
                    <div key={row.kind} className="admin-breakdown-row">
                      <span className={`activity-badge activity-badge--${meta.tone}`}>{meta.label}</span>
                      <div className="admin-leader-bar">
                        <div className="admin-leader-fill" style={{ width: `${sentPct}%`, background: '#22c55e' }} />
                      </div>
                      <span className="admin-breakdown-stats">
                        {row.sent} sent · <span className={row.failed > 0 ? 'is-overdue' : ''}>{row.failed} failed ({failPct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : emailsSlice.error ? (
        <SectionErrorCard
          title="Could not load Brevo email telemetry"
          message={emailsSlice.error}
          onRetry={() => onRetrySlice('emails')}
        />
      ) : (
        <QuotaSkeletonCard />
      )}

      {/* Server-side Paginated Delivery Logs */}
      <section className="admin-card" aria-label="Email delivery logs">
        <div className="admin-card-header admin-card-header--split">
          <div>
            <h2 className="admin-card-title">Email Deliveries ({total})</h2>
            <p className="admin-card-sub">
              Showing {startIdx}–{endIdx} of {total} delivery logs. Click a failed row for full error details.
            </p>
          </div>
          <div className="admin-filter-row">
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
              disabled={exporting || total === 0}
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
              placeholder="Search recipient or subject…"
              aria-label="Search email deliveries"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="admin-filter-select-slot admin-filter-select-slot--wide">
            <CustomSelect
              ariaLabel="Filter by recipient"
              value={recipientFilter}
              onChange={(val) => {
                setRecipientFilter(val);
                setPage(1);
              }}
              options={recipientOptions}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by type"
              value={kindFilter}
              onChange={(val) => {
                setKindFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Types' },
                { value: 'task_assigned', label: 'Task Assigned' },
                { value: 'task_completed', label: 'Task Completed' },
                { value: 'daily_digest', label: 'Daily Digest' },
                { value: 'user_banned', label: 'Account Restricted' },
                { value: 'test_email', label: 'Test Email' },
              ]}
            />
          </div>
          <div className="admin-filter-select-slot">
            <CustomSelect
              ariaLabel="Filter by status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'sent', label: 'Sent' },
                { value: 'failed', label: 'Failed' },
              ]}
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
                value={customTo}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          )}
        </div>

        {loading && rows.length === 0 ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <SectionErrorCard title="Could not load email logs" message={error} onRetry={loadLogs} />
        ) : rows.length === 0 ? (
          <p className="admin-empty-state">No email deliveries match these filters.</p>
        ) : (
          <div className="admin-table-wrap" tabIndex={0} role="region" aria-label="Email delivery logs">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Recipient</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Sent At</th>
                  <th className="admin-th-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((log) => {
                  const kindMeta = EMAIL_KIND_META[log.kind] || { label: log.kind || 'Email', tone: 'neutral' };
                  const isFailed = log.status === 'failed';
                  const isExpanded = expandedId === log.id;
                  return (
                    <Fragment key={log.id}>
                      <tr>
                        <td>
                          <span className={`activity-badge activity-badge--${kindMeta.tone}`}>
                            {kindMeta.label}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="admin-email-link"
                            onClick={() => onInspectUser?.(log.recipient_email)}
                          >
                            {log.recipient_email}
                          </button>
                        </td>
                        <td>{log.subject || '—'}</td>
                        <td>
                          <span className={`activity-badge ${isFailed ? 'activity-badge--danger' : 'activity-badge--success'}`}>
                            {isFailed ? 'Failed' : 'Sent'}
                          </span>
                          {isFailed && log.error_message && (
                            <button
                              type="button"
                              className="admin-error-expand-btn"
                              onClick={() => setExpandedId(isExpanded ? null : log.id)}
                            >
                              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                              <span>Details</span>
                            </button>
                          )}
                        </td>
                        <td className="admin-muted-cell">{formatDateTime(log.created_at)}</td>
                        <td className="admin-actions-cell">
                          {isFailed && !isReadOnly && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={retryingId === log.id}
                              onClick={() => handleRetryEmail(log)}
                            >
                              {retryingId === log.id ? 'Retrying…' : 'Retry'}
                            </button>
                          )}
                        </td>
                      </tr>
                      {isExpanded && log.error_message && (
                        <tr className="admin-expanded-table-row">
                          <td colSpan={6}>
                            <div className="admin-email-error-box">
                              <strong>Delivery Error:</strong>
                              <pre>{log.error_message}</pre>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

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
            <span className="admin-muted-cell">Page <strong>{page}</strong> of <strong>{totalPages}</strong></span>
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
