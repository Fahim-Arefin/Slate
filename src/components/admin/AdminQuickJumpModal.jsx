import { useEffect, useMemo, useRef, useState } from 'react';
import { Folder, Search, Users, X } from 'lucide-react';
import { formatRoleLabel } from '../../utils/adminTelemetry.js';

export default function AdminQuickJumpModal({
  isOpen,
  navItems,
  usersList,
  projectsList,
  onClose,
  onSelectNav,
  onInspectUser,
  onJumpToProjectsFilter,
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [];

    for (const nav of navItems) {
      if (!q || nav.label.toLowerCase().includes(q) || nav.sub.toLowerCase().includes(q)) {
        list.push({
          key: `tab:${nav.id}`,
          group: 'Sections',
          label: nav.label,
          sub: nav.sub,
          icon: nav.icon,
          run: () => onSelectNav(nav.id),
        });
      }
    }

    const matchingUsers = usersList
      .filter((u) => !q || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q))
      .slice(0, q ? 8 : 4);
    for (const u of matchingUsers) {
      list.push({
        key: `user:${u.id}`,
        group: 'Users',
        label: u.email,
        sub: `${formatRoleLabel(u.role)} · ${u.projectsCount} projects`,
        icon: Users,
        run: () => onInspectUser?.(u.email),
      });
    }

    const matchingProjects = projectsList
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.ownerEmail.toLowerCase().includes(q))
      .slice(0, q ? 8 : 4);
    for (const p of matchingProjects) {
      list.push({
        key: `project:${p.id}`,
        group: 'Projects',
        label: p.name,
        sub: `Owner: ${p.ownerEmail} · ${p.tasksCount} tasks`,
        icon: Folder,
        run: () => onJumpToProjectsFilter?.({ q: p.name }),
      });
    }

    return list;
  }, [query, navItems, usersList, projectsList, onSelectNav, onInspectUser, onJumpToProjectsFilter]);

  useEffect(() => {
    if (activeIdx >= results.length) setActiveIdx(0);
  }, [results.length, activeIdx]);

  if (!isOpen) return null;

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose?.();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault();
      results[activeIdx].run();
      onClose?.();
    }
  };

  return (
    <div className="admin-quickjump-backdrop" onClick={onClose} role="presentation">
      <div
        className="admin-quickjump-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Admin quick jump"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="admin-quickjump-input-row">
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Jump to section, user email, or project…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className="card-icon-btn"
            onClick={onClose}
            aria-label="Close quick jump"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <ul className="admin-quickjump-list" role="listbox">
          {results.length === 0 ? (
            <li className="admin-quickjump-empty">No matches for &ldquo;{query}&rdquo;</li>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    className={`admin-quickjump-item${idx === activeIdx ? ' is-active' : ''}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      item.run();
                      onClose?.();
                    }}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <div className="admin-quickjump-item-text">
                      <strong>{item.label}</strong>
                      <span>{item.sub}</span>
                    </div>
                    <span className="admin-quickjump-group">{item.group}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
