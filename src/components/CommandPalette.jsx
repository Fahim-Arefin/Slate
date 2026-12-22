import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  CornerDownLeft,
  FileStack,
  Folder,
  Kanban,
  List,
  Plus,
  Search,
  Target,
  Users,
  X,
} from 'lucide-react';

export default function CommandPalette({
  isOpen,
  onClose,
  projects = [],
  collabProjects = [],
  tasks = [],
  templates = [],
  onSelectProject,
  onSwitchView,
  onOpenNewTask,
  onSelectTask,
  onApplyTemplate,
}) {
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      if (!dialog.open) {
        dialog.showModal();
      }
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (...fields) => {
      if (!q) return true;
      return fields.some((f) => typeof f === 'string' && f.toLowerCase().includes(q));
    };

    const quickActions = [
      {
        id: 'action-new-task',
        label: 'New Task',
        hint: 'Create a task',
        icon: Plus,
        keywords: 'create add task new',
        onSelect: () => onOpenNewTask?.(),
      },
      {
        id: 'action-view-board',
        label: 'Switch to Board View',
        hint: 'Kanban',
        icon: Kanban,
        keywords: 'board kanban view columns',
        onSelect: () => onSwitchView?.('board'),
      },
      {
        id: 'action-view-list',
        label: 'Switch to List View',
        hint: 'Table',
        icon: List,
        keywords: 'list table view rows',
        onSelect: () => onSwitchView?.('list'),
      },
      {
        id: 'action-view-calendar',
        label: 'Switch to Calendar View',
        hint: 'Monthly',
        icon: Calendar,
        keywords: 'calendar month dates schedule',
        onSelect: () => onSwitchView?.('calendar'),
      },
      {
        id: 'action-view-focus',
        label: 'Switch to My Focus',
        hint: 'Priority',
        icon: Target,
        keywords: 'focus overdue today blocked priority',
        onSelect: () => onSwitchView?.('focus'),
      },
      {
        id: 'action-view-delegated',
        label: 'Switch to Delegated',
        hint: 'Team',
        icon: Users,
        keywords: 'delegated team assignees workload',
        onSelect: () => onSwitchView?.('delegated'),
      },
    ].filter((item) => matches(item.label, item.hint, item.keywords));

    const projectItems = projects
      .filter((p) => matches(p?.name))
      .map((project) => ({
        id: `project-${project.id}`,
        label: project.name,
        hint: 'Project',
        icon: Folder,
        onSelect: () => onSelectProject?.(project.id),
      }));

    const collabItems = collabProjects
      .filter((p) => matches(p?.name, p?.ownerEmail))
      .map((project) => ({
        id: `collab-${project.id}`,
        label: project.name,
        hint: project.ownerEmail ? `Shared by ${project.ownerEmail}` : 'Collaboration',
        icon: Users,
        onSelect: () => onSelectProject?.(project.id),
      }));

    const templateItems = templates
      .filter((tpl) =>
        matches(
          tpl?.name,
          tpl?.title,
          Array.isArray(tpl?.tags) ? tpl.tags.join(' ') : ''
        )
      )
      .map((tpl) => ({
        id: `template-${tpl.id}`,
        label: tpl.name || tpl.title,
        hint: tpl.title !== tpl.name ? tpl.title : 'Template',
        icon: FileStack,
        onSelect: () => onApplyTemplate?.(tpl),
      }));

    const maxTasks = q ? 12 : 6;
    const taskItems = tasks
      .filter((task) =>
        matches(
          task?.title,
          task?.notes,
          task?.assigneeName,
          task?.assigneeEmail,
          Array.isArray(task?.tags) ? task.tags.join(' ') : ''
        )
      )
      .slice(0, maxTasks)
      .map((task) => ({
        id: `task-${task.id}`,
        label: task.title,
        hint: task.assigneeName || task.assigneeEmail || task.status?.replace('_', ' ') || '',
        icon: CheckSquare,
        onSelect: () => onSelectTask?.(task),
      }));

    return [
      { key: 'actions', heading: 'Quick Actions', items: quickActions },
      { key: 'projects', heading: 'Projects', items: projectItems },
      { key: 'collabs', heading: 'Collaborations', items: collabItems },
      { key: 'templates', heading: 'Task Templates', items: templateItems },
      { key: 'tasks', heading: 'Tasks', items: taskItems },
    ].filter((g) => g.items.length > 0);
  }, [
    query,
    projects,
    collabProjects,
    templates,
    tasks,
    onOpenNewTask,
    onSwitchView,
    onSelectProject,
    onApplyTemplate,
    onSelectTask,
  ]);

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector('[data-cmdk-active="true"]');
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const runItem = (item) => {
    if (!item) return;
    onClose?.();
    item.onSelect?.();
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (flatItems[activeIndex]) {
        runItem(flatItems[activeIndex]);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose?.();
    }
  };

  let runningIndex = -1;

  return (
    <dialog
      ref={dialogRef}
      className="v2-cmdk-dialog"
      aria-label="Command palette"
      closedby="any"
      onClose={() => onClose?.()}
    >
      <div className="v2-cmdk-shell" onKeyDown={handleKeyDown}>
        <div className="v2-cmdk-input-wrap">
          <Search size={17} className="v2-cmdk-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="v2-cmdk-input"
            placeholder="Search tasks, projects, templates, or run an action…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search commands"
            autoComplete="off"
          />
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => onClose?.()}
            aria-label="Close command palette"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div ref={listRef} className="v2-cmdk-results" role="listbox">
          {flatItems.length === 0 ? (
            <div className="v2-cmdk-empty">No matching actions, projects, templates, or tasks.</div>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="v2-cmdk-group">
                <div className="v2-cmdk-group-heading">{group.heading}</div>
                {group.items.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isActive = idx === activeIndex;
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-cmdk-active={isActive ? 'true' : 'false'}
                      className={`v2-cmdk-item${isActive ? ' is-active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => runItem(item)}
                    >
                      <Icon size={15} className="v2-cmdk-item-icon" aria-hidden="true" />
                      <span className="v2-cmdk-item-label">{item.label}</span>
                      {item.hint && <span className="v2-cmdk-item-hint">{item.hint}</span>}
                      {isActive && (
                        <CornerDownLeft size={13} className="v2-cmdk-enter-icon" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="v2-cmdk-footer" aria-hidden="true">
          <span>↑↓ Navigate</span>
          <span>↵ Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </dialog>
  );
}
