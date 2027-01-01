import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  BookOpenCheck,
  Calendar,
  CheckSquare,
  Clock,
  CornerDownLeft,
  Droplets,
  FileStack,
  Folder,
  Kanban,
  List,
  ListChecks,
  MoonStar,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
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
  enabledModes = ['core'],
  activeMode = 'core',
  onSelectMode,
  onOpenManageModes,
  onSelectReligiousSubView,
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

    const modeItems = [
      {
        id: 'mode-core',
        label: 'Core Tasks Mode',
        hint: 'Mode',
        icon: CheckSquare,
        keywords: 'mode core tasks default slate projects',
        onSelect: () => onSelectMode?.('core'),
      },
      ...(enabledModes.includes('religious')
        ? [
            {
              id: 'mode-religious-today',
              label: "Religious Mode: Today's Prayers",
              hint: 'Prayers',
              icon: MoonStar,
              keywords: 'mode religious namaz prayer salah tracker today',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('today');
              },
            },
            {
              id: 'mode-religious-timings',
              label: 'Religious Mode: Prayer Timings',
              hint: 'Prayers',
              icon: Clock,
              keywords: 'prayer timings schedule official masjid waqt adhan time',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('timings');
              },
            },
            {
              id: 'mode-religious-history',
              label: 'Religious Mode: Monthly History',
              hint: 'Prayers',
              icon: Calendar,
              keywords: 'monthly history streak calendar matrix prayer log',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('history');
              },
            },
            {
              id: 'mode-religious-qada',
              label: 'Religious Mode: Qada Make-Up Queue',
              hint: 'Prayers',
              icon: ListChecks,
              keywords: 'qada queue missed owed make up prayer backlog',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('qada');
              },
            },
            {
              id: 'mode-religious-guidance',
              label: 'Religious Mode: Daily Guidance',
              hint: 'Guidance',
              icon: BookOpen,
              keywords: 'quran ayah hadith sahih daily guidance',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('guidance');
              },
            },
            {
              id: 'mode-religious-vault',
              label: 'Religious Mode: Guidance Vault',
              hint: 'Guidance',
              icon: Archive,
              keywords: 'guidance vault archive history bookmark reflection',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('vault');
              },
            },
            {
              id: 'mode-religious-before-prayer',
              label: 'Religious Mode: Before Prayer',
              hint: 'Guide',
              icon: Droplets,
              keywords: 'before prayer wudu ablution adhan prep checklist purification',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('before_prayer');
              },
            },
            {
              id: 'mode-religious-how-to-pray',
              label: 'Religious Mode: How to Pray',
              hint: 'Guide',
              icon: BookOpenCheck,
              keywords: 'how to pray salah namaz guide steps rakat fatihah ruku sujud',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('how_to_pray');
              },
            },
            {
              id: 'mode-religious-after-prayer',
              label: 'Religious Mode: After Prayer',
              hint: 'Guide',
              icon: Sparkles,
              keywords: 'after prayer dhikr azkar tasbih dua ayat kursi quls',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('after_prayer');
              },
            },
            {
              id: 'mode-religious-settings',
              label: 'Religious Mode: Prayer Settings',
              hint: 'Preferences',
              icon: Settings,
              keywords: 'prayer settings location calculation method madhab masjid offset alert',
              onSelect: () => {
                onSelectMode?.('religious');
                onSelectReligiousSubView?.('settings');
              },
            },
          ]
        : []),
      {
        id: 'mode-manage',
        label: 'Manage Modes…',
        hint: 'Settings',
        icon: SlidersHorizontal,
        keywords: 'manage enable toggle modes religious coming soon',
        onSelect: () => onOpenManageModes?.(),
      },
    ].filter((item) => matches(item.label, item.hint, item.keywords));

    return (
      activeMode === 'religious'
        ? [
            { key: 'modes', heading: 'Religious Mode & Modes', items: modeItems },
            { key: 'actions', heading: 'Quick Actions', items: quickActions },
            { key: 'projects', heading: 'Projects', items: projectItems },
            { key: 'collabs', heading: 'Collaborations', items: collabItems },
            { key: 'templates', heading: 'Task Templates', items: templateItems },
            { key: 'tasks', heading: 'Tasks', items: taskItems },
          ]
        : [
            { key: 'actions', heading: 'Quick Actions', items: quickActions },
            { key: 'modes', heading: 'Modes', items: modeItems },
            { key: 'projects', heading: 'Projects', items: projectItems },
            { key: 'collabs', heading: 'Collaborations', items: collabItems },
            { key: 'templates', heading: 'Task Templates', items: templateItems },
            { key: 'tasks', heading: 'Tasks', items: taskItems },
          ]
    ).filter((g) => g.items.length > 0);
  }, [
    query,
    activeMode,
    projects,
    collabProjects,
    templates,
    tasks,
    enabledModes,
    onOpenNewTask,
    onSwitchView,
    onSelectProject,
    onApplyTemplate,
    onSelectTask,
    onSelectMode,
    onOpenManageModes,
    onSelectReligiousSubView,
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
