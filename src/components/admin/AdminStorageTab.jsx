import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  HardDrive,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { adminCreateSignedStorageUrl } from '../../services/adminApi.js';
import { formatStorageMbValue, formatStorageSize } from '../../utils/adminTelemetry.js';
import CustomSelect from '../CustomSelect';
import {
  formatDateTime,
  QuotaSkeletonCard,
  SectionErrorCard,
  SortableTh,
  TableSkeleton,
  UserAvatarButton,
} from './adminShared.jsx';

export default function AdminStorageTab({
  storageSlice,
  storageStats,
  bucketsList,
  perUserStorage,
  filesList,
  storageQuotaTone,
  storageUsagePct,
  isReadOnly,
  onInspectUser,
  onPreviewAvatar,
  onRequestDeleteFiles,
  onRetry,
  showToast,
}) {
  const [bucketSearch, setBucketSearch] = useState('');
  const [bucketVisFilter, setBucketVisFilter] = useState('all');

  // File browser filters
  const [fileBucketFilter, setFileBucketFilter] = useState('all');
  const [fileMimeFilter, setFileMimeFilter] = useState('all');
  const [fileOrphanFilter, setFileOrphanFilter] = useState('all');
  const [fileSearch, setFileSearch] = useState('');
  const [fileSort, setFileSort] = useState({ key: 'sizeBytes', dir: 'desc' });
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [previewingKey, setPreviewingKey] = useState(null);

  const handleFileSort = (key) => {
    setFileSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' },
    );
  };

  const filteredBuckets = useMemo(() => {
    const q = bucketSearch.trim().toLowerCase();
    return bucketsList.filter((b) => {
      if (bucketVisFilter === 'public' && !b.public) return false;
      if (bucketVisFilter === 'private' && b.public) return false;
      if (q) {
        const vis = b.public ? 'public' : 'private';
        if (!`${b.name || ''} ${b.id || ''} ${vis}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [bucketsList, bucketSearch, bucketVisFilter]);

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    const list = (filesList || []).filter((f) => {
      if (fileBucketFilter !== 'all' && f.bucketId !== fileBucketFilter) return false;
      if (fileMimeFilter === 'images' && !String(f.mimeType || '').startsWith('image/')) return false;
      if (fileMimeFilter === 'other' && String(f.mimeType || '').startsWith('image/')) return false;
      if (fileOrphanFilter === 'orphan' && !f.isOrphan) return false;
      if (fileOrphanFilter === 'linked' && f.isOrphan) return false;
      if (q) {
        const text = `${f.name || ''} ${f.uploaderEmail || ''} ${f.linkedTaskTitle || ''} ${f.mimeType || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });

    const dir = fileSort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (fileSort.key) {
        case 'name':
          return (a.name || '').localeCompare(b.name || '') * dir;
        case 'updatedAt':
          return (Date.parse(a.updatedAt || '') - Date.parse(b.updatedAt || '')) * dir;
        case 'sizeBytes':
        default:
          return ((a.sizeBytes || 0) - (b.sizeBytes || 0)) * dir;
      }
    });
  }, [filesList, fileBucketFilter, fileMimeFilter, fileOrphanFilter, fileSearch, fileSort]);

  const activeFileFilters =
    (fileBucketFilter !== 'all' ? 1 : 0) +
    (fileMimeFilter !== 'all' ? 1 : 0) +
    (fileOrphanFilter !== 'all' ? 1 : 0) +
    (fileSearch.trim() ? 1 : 0);

  const fileKey = (f) => `${f.bucketId}::${f.name}`;

  const toggleSelect = (f) => {
    const key = fileKey(f);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllOrphans = () => {
    const keys = (filesList || []).filter((f) => f.isOrphan).map(fileKey);
    if (keys.length === 0) {
      showToast?.({ message: 'No orphaned files found.' });
      return;
    }
    setFileOrphanFilter('orphan');
    setSelectedKeys(new Set(keys));
  };

  const handleBulkDelete = () => {
    if (selectedKeys.size === 0 || isReadOnly) return;
    const byBucket = new Map();
    for (const key of selectedKeys) {
      const sep = key.indexOf('::');
      const bucketId = key.slice(0, sep);
      const path = key.slice(sep + 2);
      const arr = byBucket.get(bucketId) || [];
      arr.push(path);
      byBucket.set(bucketId, arr);
    }
    onRequestDeleteFiles?.(byBucket, () => setSelectedKeys(new Set()));
  };

  const handlePreviewFile = async (f) => {
    const key = fileKey(f);
    setPreviewingKey(key);
    try {
      const url = await adminCreateSignedStorageUrl(f.bucketId, f.name);
      if (!url) throw new Error('Could not generate preview URL.');
      onPreviewAvatar?.({ url, email: f.name });
    } catch (err) {
      showToast?.({ message: err?.message || 'Preview failed.', variant: 'error' });
    } finally {
      setPreviewingKey(null);
    }
  };

  return (
    <div className="admin-panel-stack">
      <p className="visually-hidden" role="status">
        {storageSlice.loading ? 'Loading Supabase bucket storage usage…' : ''}
      </p>

      {storageSlice.data && storageStats ? (
        <>
          {/* Quota Card */}
          <section className="admin-card" aria-label="Supabase free-tier storage quota">
            <div className="admin-card-header admin-card-header--split">
              <div>
                <h2 className="admin-card-title">
                  <HardDrive size={16} aria-hidden="true" />
                  <span>Supabase Free-Tier Storage Quota</span>
                </h2>
                <p className="admin-card-sub">
                  Tracked against 1 GB (1,024 MB) free-tier storage across all buckets.
                  {storageStats.truncated ? ' (Top 500 objects listed in file browser.)' : ''}
                </p>
              </div>
              <div className="admin-filter-row">
                {(storageStats.orphanCount || 0) > 0 && (
                  <button
                    type="button"
                    className="admin-alert-chip admin-alert-chip--warn"
                    onClick={() => setFileOrphanFilter('orphan')}
                  >
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>
                      {storageStats.orphanCount} orphan{storageStats.orphanCount === 1 ? '' : 's'} ({formatStorageSize(storageStats.orphanBytes)})
                    </span>
                  </button>
                )}
                <span className="admin-email-source-pill is-live">
                  <span className="admin-email-source-dot" aria-hidden="true" />
                  Live from Supabase
                </span>
              </div>
            </div>

            <div className="admin-email-quota-grid">
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Used Storage</span>
                <strong className="admin-quota-stat-val">{formatStorageSize(storageStats.usedBytes)}</strong>
                <span className="admin-kpi-meta">{storageUsagePct}% of 1,024 MB</span>
              </div>
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Remaining Capacity</span>
                <strong className={`admin-quota-stat-val admin-quota-stat-val--${storageQuotaTone}`}>
                  {formatStorageSize(storageStats.remainingBytes)}
                </strong>
                <span className="admin-kpi-meta">of 1,024 MB free tier</span>
              </div>
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Orphaned / Reclaimable</span>
                <strong className={`admin-quota-stat-val${(storageStats.orphanCount || 0) > 0 ? ' admin-quota-stat-val--warn' : ''}`}>
                  {formatStorageSize(storageStats.orphanBytes || 0)}
                </strong>
                <span className="admin-kpi-meta">{storageStats.orphanCount || 0} unreferenced file(s)</span>
              </div>
              <div className="admin-quota-stat">
                <span className="admin-kpi-label">Total Objects</span>
                <strong className="admin-quota-stat-val">{storageStats.totalFiles}</strong>
                <span className="admin-kpi-meta">
                  Across {storageStats.totalBuckets} bucket{storageStats.totalBuckets === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            <div className="admin-quota-bar-wrap">
              <div
                className="admin-quota-bar"
                role="progressbar"
                aria-label="Supabase free-tier storage capacity used"
                aria-valuenow={storageUsagePct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={`admin-quota-fill admin-quota-fill--${storageQuotaTone}`}
                  style={{ width: `${storageUsagePct}%` }}
                />
              </div>
              <div className="admin-quota-bar-caption">
                <span>{storageUsagePct}% of 1 GB (1,024 MB) used</span>
                <span>{formatStorageMbValue(storageStats.usedBytes)} / 1,024 MB</span>
              </div>
            </div>
          </section>

          {/* Per-Bucket Breakdown */}
          <section className="admin-card" aria-label="Per-bucket storage breakdown">
            <div className="admin-card-header admin-card-header--split">
              <div>
                <h2 className="admin-card-title">Per-Bucket Breakdown ({filteredBuckets.length})</h2>
                <p className="admin-card-sub">Click a bucket row to filter the file browser below.</p>
              </div>
              <div className="admin-filter-row">
                <div className="admin-search-box">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Search bucket…"
                    value={bucketSearch}
                    onChange={(e) => setBucketSearch(e.target.value)}
                  />
                </div>
                <div className="admin-filter-select-slot">
                  <CustomSelect
                    ariaLabel="Filter buckets by visibility"
                    value={bucketVisFilter}
                    onChange={setBucketVisFilter}
                    options={[
                      { value: 'all', label: 'All Buckets' },
                      { value: 'public', label: 'Public' },
                      { value: 'private', label: 'Private' },
                    ]}
                  />
                </div>
              </div>
            </div>

            <div className="admin-table-wrap" tabIndex={0}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Bucket</th>
                    <th>Visibility</th>
                    <th>Objects</th>
                    <th>Orphans</th>
                    <th>Used Space</th>
                    <th>Share of 1 GB</th>
                    <th>Max File</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBuckets.map((b) => (
                    <tr
                      key={b.id}
                      className={`admin-row-clickable${fileBucketFilter === b.id ? ' is-selected' : ''}`}
                      onClick={() => setFileBucketFilter((prev) => (prev === b.id ? 'all' : b.id))}
                    >
                      <td>
                        <span className="admin-user-email">
                          <HardDrive size={14} className="admin-kpi-icon--blue" aria-hidden="true" />
                          {b.name}
                        </span>
                      </td>
                      <td>
                        <span className={`activity-badge ${b.public ? 'activity-badge--accent' : 'activity-badge--neutral'}`}>
                          {b.public ? 'Public' : 'Private'}
                        </span>
                      </td>
                      <td><span className="admin-num-pill">{b.fileCount}</span></td>
                      <td>
                        {(b.orphanCount || 0) > 0 ? (
                          <span className="activity-badge activity-badge--warn">
                            {b.orphanCount} ({formatStorageSize(b.orphanBytes)})
                          </span>
                        ) : (
                          <span className="admin-muted-cell">0</span>
                        )}
                      </td>
                      <td className="admin-storage-size-cell">{formatStorageSize(b.usedBytes)}</td>
                      <td>
                        <div className="admin-leader-bar-wrap">
                          <div className="admin-leader-bar">
                            <div
                              className="admin-leader-fill admin-leader-fill--accent"
                              style={{ width: `${Math.min(100, b.pctOfLimit || 0)}%` }}
                            />
                          </div>
                          <span className="admin-leader-stat">{b.pctOfLimit}%</span>
                        </div>
                      </td>
                      <td className="admin-muted-cell">
                        {b.fileSizeLimitBytes ? formatStorageSize(b.fileSizeLimitBytes) : 'No limit'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Per-User Storage Breakdown */}
          {Array.isArray(perUserStorage) && perUserStorage.length > 0 && (
            <section className="admin-card" aria-label="Per-user storage usage">
              <div className="admin-card-header">
                <h2 className="admin-card-title">Storage Usage by User ({perUserStorage.length})</h2>
                <p className="admin-card-sub">Ranked by total combined object size across attachments and avatars.</p>
              </div>
              <div className="admin-table-wrap" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Files</th>
                      <th>Task Attachments</th>
                      <th>Avatars</th>
                      <th>Total Used</th>
                      <th>Share of Used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perUserStorage.map((u) => {
                      const share =
                        storageStats.usedBytes > 0
                          ? Math.round((u.totalBytes / storageStats.usedBytes) * 1000) / 10
                          : 0;
                      return (
                        <tr key={u.userId}>
                          <td>
                            <div className="admin-user-identity">
                              <UserAvatarButton email={u.email} avatarUrl={u.avatarUrl} onPreview={onPreviewAvatar} size="sm" />
                              <button
                                type="button"
                                className="admin-email-link"
                                onClick={() => onInspectUser?.(u.email)}
                              >
                                {u.email}
                              </button>
                            </div>
                          </td>
                          <td><span className="admin-num-pill">{u.fileCount}</span></td>
                          <td className="admin-muted-cell">{formatStorageSize(u.attachmentsBytes)}</td>
                          <td className="admin-muted-cell">{formatStorageSize(u.avatarsBytes)}</td>
                          <td className="admin-storage-size-cell">{formatStorageSize(u.totalBytes)}</td>
                          <td>
                            <div className="admin-leader-bar-wrap">
                              <div className="admin-leader-bar">
                                <div className="admin-leader-fill" style={{ width: `${Math.min(100, share)}%` }} />
                              </div>
                              <span className="admin-leader-stat">{share}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* File Browser & Orphan Cleanup */}
          <section className="admin-card" aria-label="Storage file browser">
            <div className="admin-card-header admin-card-header--split">
              <div>
                <h2 className="admin-card-title">File Browser &amp; Orphan Cleanup ({filteredFiles.length})</h2>
                <p className="admin-card-sub">
                  Inspect files by size, MIME type, uploader, or task linkage. Orphans are unreferenced files safe to reclaim.
                </p>
              </div>
              <div className="admin-filter-row">
                {activeFileFilters > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setFileBucketFilter('all');
                      setFileMimeFilter('all');
                      setFileOrphanFilter('all');
                      setFileSearch('');
                    }}
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Reset ({activeFileFilters})</span>
                  </button>
                )}
                {!isReadOnly && (
                  <>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={selectAllOrphans}>
                      Select All Orphans
                    </button>
                    {selectedKeys.size > 0 && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={handleBulkDelete}>
                        <Trash2 size={13} aria-hidden="true" />
                        <span>Delete Selected ({selectedKeys.size})</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="admin-filter-bar">
              <div className="admin-search-box">
                <Search size={14} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search filename, uploader, task…"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                />
              </div>
              <div className="admin-filter-select-slot">
                <CustomSelect
                  ariaLabel="Filter files by bucket"
                  value={fileBucketFilter}
                  onChange={setFileBucketFilter}
                  options={[
                    { value: 'all', label: 'All Buckets' },
                    ...bucketsList.map((b) => ({ value: b.id, label: b.name })),
                  ]}
                />
              </div>
              <div className="admin-filter-select-slot">
                <CustomSelect
                  ariaLabel="Filter files by type"
                  value={fileMimeFilter}
                  onChange={setFileMimeFilter}
                  options={[
                    { value: 'all', label: 'All MIME Types' },
                    { value: 'images', label: 'Images' },
                    { value: 'other', label: 'Other' },
                  ]}
                />
              </div>
              <div className="admin-filter-select-slot">
                <CustomSelect
                  ariaLabel="Filter files by orphan status"
                  value={fileOrphanFilter}
                  onChange={setFileOrphanFilter}
                  options={[
                    { value: 'all', label: 'All Files' },
                    { value: 'orphan', label: 'Orphaned Only' },
                    { value: 'linked', label: 'Linked Only' },
                  ]}
                />
              </div>
            </div>

            {filteredFiles.length === 0 ? (
              <p className="admin-empty-state">No files match these filters.</p>
            ) : (
              <div className="admin-table-wrap" tabIndex={0}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      {!isReadOnly && <th className="admin-th-check" aria-label="Select" />}
                      <SortableTh label="File" sortKey="name" currentSort={fileSort} onSort={handleFileSort} />
                      <th>Bucket</th>
                      <th>Uploader</th>
                      <SortableTh label="Size" sortKey="sizeBytes" currentSort={fileSort} onSort={handleFileSort} />
                      <th>Status / Linked Task</th>
                      <SortableTh label="Updated" sortKey="updatedAt" currentSort={fileSort} onSort={handleFileSort} />
                      <th className="admin-th-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredFiles.map((f) => {
                      const key = fileKey(f);
                      const isImage = String(f.mimeType || '').startsWith('image/');
                      const checked = selectedKeys.has(key);
                      return (
                        <tr key={key}>
                          {!isReadOnly && (
                            <td className="admin-td-check">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSelect(f)}
                                aria-label={`Select ${f.name}`}
                              />
                            </td>
                          )}
                          <td>
                            <div className="admin-user-cell">
                              <span className="admin-file-name" title={f.name}>
                                {f.name.split('/').pop()}
                              </span>
                              <span className="admin-user-meta">{f.mimeType}</span>
                            </div>
                          </td>
                          <td className="admin-muted-cell">{f.bucketId}</td>
                          <td>
                            {f.uploaderEmail ? (
                              <button
                                type="button"
                                className="admin-email-link"
                                onClick={() => onInspectUser?.(f.uploaderEmail)}
                              >
                                {f.uploaderEmail}
                              </button>
                            ) : (
                              <span className="admin-muted-cell">—</span>
                            )}
                          </td>
                          <td className="admin-storage-size-cell">{formatStorageSize(f.sizeBytes)}</td>
                          <td>
                            {f.isOrphan ? (
                              <span className="activity-badge activity-badge--warn">Orphan</span>
                            ) : f.linkedTaskTitle ? (
                              <span className="admin-muted-cell" title={f.linkedTaskTitle}>
                                Task: {f.linkedTaskTitle}
                              </span>
                            ) : (
                              <span className="activity-badge activity-badge--success">Active</span>
                            )}
                          </td>
                          <td className="admin-muted-cell">{formatDateTime(f.updatedAt)}</td>
                          <td className="admin-actions-cell">
                            {isImage && (
                              <button
                                type="button"
                                className="card-icon-btn"
                                disabled={previewingKey === key}
                                onClick={() => handlePreviewFile(f)}
                                title="Preview image"
                                aria-label={`Preview ${f.name}`}
                              >
                                <Eye size={13} />
                              </button>
                            )}
                            {!isReadOnly && (
                              <button
                                type="button"
                                className="card-icon-btn card-icon-btn--danger"
                                onClick={() => {
                                  const map = new Map([[f.bucketId, [f.name]]]);
                                  onRequestDeleteFiles?.(map, () => {
                                    setSelectedKeys((prev) => {
                                      const next = new Set(prev);
                                      next.delete(key);
                                      return next;
                                    });
                                  });
                                }}
                                title="Delete file"
                                aria-label={`Delete ${f.name}`}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : storageSlice.error ? (
        <SectionErrorCard
          title="Could not load Supabase bucket storage"
          message={storageSlice.error}
          onRetry={onRetry}
        />
      ) : (
        <>
          <QuotaSkeletonCard />
          <section className="admin-card"><TableSkeleton rows={4} /></section>
        </>
      )}
    </div>
  );
}
