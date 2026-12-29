import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { BookOpen, Calendar, Folder, Kanban, List, Plus, Users } from 'lucide-react';
import { sortColumnTasks } from '../utils/dates';
import BoardToolbar from './BoardToolbar';
import CalendarView from './CalendarView';
import ListView from './ListView';
import TaskCard from './TaskCard';

const COLUMNS = [
  { id: 'todo', title: 'To Do', emptyText: 'No upcoming tasks here.' },
  { id: 'in_progress', title: 'In Progress', emptyText: 'Drag a task here to start working.' },
  { id: 'done', title: 'Done', emptyText: 'Completed tasks appear here.' },
];

const COLUMN_TITLE_BY_ID = Object.fromEntries(COLUMNS.map((c) => [c.id, c.title]));

const VIEW_MODES = [
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'list', label: 'List', icon: List },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
];

const DRAG_THRESHOLD_PX = 6;
const TOUCH_LONG_PRESS_MS = 220;
const TOUCH_CANCEL_MOVE_PX = 8;
const AUTO_SCROLL_EDGE_PX = 60;
const AUTO_SCROLL_MAX_PX_PER_SEC = 680;
const INTERACTIVE_SELECTOR = 'button, select, input, textarea, a, [role="button"]';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function KanbanBoard({
  activeProject = null,
  isViewingCollabProject = false,
  projectInfoCount = 0,
  onOpenProjectInfo,
  projectView = 'board',
  onChangeProjectView,
  tasks,
  subtasksByTaskId = {},
  commentCountByTaskId = {},
  profilesByEmail = {},
  draftTaskIds = null,
  currentUserId,
  todayISO,
  searchQuery = '',
  onSearchChange,
  priorityFilter = 'all',
  onPriorityChange,
  assigneeFilter = 'all',
  onAssigneeChange,
  listStatusFilter = 'all',
  onListStatusChange,
  listSortBy = 'smart',
  onListSortChange,
  calendarStatusFilter = 'all',
  onCalendarStatusChange,
  calendarShowUnscheduled = true,
  onToggleCalendarShowUnscheduled,
  collaborators = [],
  activeFilterCount = 0,
  onResetFilters,
  autoResetFilters = true,
  onToggleAutoResetFilters,
  sortBy = 'smart',
  onSortChange,
  totalVisible,
  totalTasks,
  ownedDoneCount = 0,
  onClearDone,
  onMoveTask,
  onToggleDone,
  onReorderTask,
  onEditTask,
  onDeleteTask,
  onAddTaskInColumn,
  onQuickAddTask,
}) {
  const [activeDrag, setActiveDrag] = useState(null);
  const [dropLocation, setDropLocation] = useState(null);
  const [announcement, setAnnouncement] = useState('');
  const [quickTitle, setQuickTitle] = useState('');

  const dragSessionRef = useRef(null);
  const dropLocationRef = useRef(null);
  const overlayRef = useRef(null);
  const columnRefs = useRef({});
  const columnBodyRefs = useRef({});
  const ghostSlotRef = useRef(null);
  const prevRectsRef = useRef(new Map());
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef(null);
  const autoScrollRafRef = useRef(null);
  const lastAutoScrollTsRef = useRef(0);
  const announceTimerRef = useRef(null);

  const sortedByColumn = useMemo(() => {
    const map = {};
    for (const col of COLUMNS) {
      map[col.id] = sortColumnTasks(
        tasks.filter((task) => task.status === col.id),
        col.id,
        todayISO,
        sortBy,
      );
    }
    return map;
  }, [tasks, todayISO, sortBy]);

  const sortedByColumnRef = useRef(sortedByColumn);
  sortedByColumnRef.current = sortedByColumn;

  const onReorderTaskRef = useRef(onReorderTask);
  onReorderTaskRef.current = onReorderTask;

  const onMoveTaskRef = useRef(onMoveTask);
  onMoveTaskRef.current = onMoveTask;

  const tasksById = useMemo(() => {
    const map = new Map();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);
  const tasksByIdRef = useRef(tasksById);
  tasksByIdRef.current = tasksById;

  const sortedListTasks = useMemo(() => {
    if (listSortBy === 'smart') {
      const active = sortColumnTasks(
        tasks.filter((task) => task.status !== 'done'),
        'todo',
        todayISO,
        'smart',
      );
      const done = sortColumnTasks(
        tasks.filter((task) => task.status === 'done'),
        'done',
        todayISO,
        'smart',
      );
      return [...active, ...done];
    }
    return sortColumnTasks(tasks, 'todo', todayISO, listSortBy);
  }, [tasks, todayISO, listSortBy]);

  const announce = useCallback((message) => {
    if (announceTimerRef.current) {
      clearTimeout(announceTimerRef.current);
      announceTimerRef.current = null;
    }
    setAnnouncement('');
    announceTimerRef.current = setTimeout(() => {
      setAnnouncement(message);
    }, 40);
  }, []);

  const positionOverlay = useCallback((clientX, clientY) => {
    const overlayEl = overlayRef.current;
    const session = dragSessionRef.current;
    if (!overlayEl || !session) return;
    const x = clientX - session.offsetX;
    const y = clientY - session.offsetY;
    overlayEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  const captureSiblingRects = useCallback((columnIds) => {
    const snapshot = new Map();
    if (prefersReducedMotion()) {
      prevRectsRef.current = snapshot;
      return;
    }
    for (const colId of columnIds) {
      const bodyEl = columnBodyRefs.current[colId];
      if (!bodyEl) continue;
      const cards = bodyEl.querySelectorAll('[data-task-id]');
      for (const el of cards) {
        const id = el.getAttribute('data-task-id');
        if (id) {
          snapshot.set(id, el.getBoundingClientRect().top);
        }
      }
    }
    prevRectsRef.current = snapshot;
  }, []);

  // FLIP animate sibling cards shifting smoothly when the Ghost Drop Slot moves
  useLayoutEffect(() => {
    if (activeDrag && dragSessionRef.current) {
      positionOverlay(dragSessionRef.current.lastClientX, dragSessionRef.current.lastClientY);
    }

    const prevRects = prevRectsRef.current;
    if (!prevRects || prevRects.size === 0 || prefersReducedMotion()) {
      prevRectsRef.current = new Map();
      return;
    }

    const animated = [];
    for (const col of COLUMNS) {
      const bodyEl = columnBodyRefs.current[col.id];
      if (!bodyEl) continue;
      const cards = bodyEl.querySelectorAll('[data-task-id]');
      for (const el of cards) {
        const id = el.getAttribute('data-task-id');
        if (!id || !prevRects.has(id)) continue;
        const prevTop = prevRects.get(id);
        const newTop = el.getBoundingClientRect().top;
        const deltaY = prevTop - newTop;
        if (Math.abs(deltaY) > 1) {
          animated.push({ el, deltaY });
        }
      }
    }

    prevRectsRef.current = new Map();

    for (const { el, deltaY } of animated) {
      el.getAnimations().forEach((anim) => anim.cancel());
      el.animate(
        [
          { transform: `translateY(${deltaY}px)` },
          { transform: 'translateY(0)' },
        ],
        {
          duration: 180,
          easing: 'cubic-bezier(0.2, 0, 0, 1)',
        },
      );
    }
  }, [activeDrag, dropLocation, positionOverlay]);

  const computePointerDropLocation = useCallback((clientX, clientY, draggedId) => {
    const colRects = [];
    let minLeft = Infinity;
    let maxRight = -Infinity;
    let minTop = Infinity;
    let maxBottom = -Infinity;

    for (const col of COLUMNS) {
      const el = columnRefs.current[col.id];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      colRects.push({ id: col.id, rect });
      if (rect.left < minLeft) minLeft = rect.left;
      if (rect.right > maxRight) maxRight = rect.right;
      if (rect.top < minTop) minTop = rect.top;
      if (rect.bottom > maxBottom) maxBottom = rect.bottom;
    }

    if (colRects.length === 0) return dropLocationRef.current;

    const currentLoc = dropLocationRef.current;
    let targetColumnId = null;

    // Generous vertical slack so overshooting top/bottom edge still resolves cleanly
    if (clientY >= minTop - 120 && clientY <= maxBottom + 120) {
      for (const { id, rect } of colRects) {
        if (clientX >= rect.left && clientX <= rect.right) {
          targetColumnId = id;
          break;
        }
      }

      // If pointer is in the horizontal gap between columns (or slightly outside), pick nearest
      if (!targetColumnId && clientX >= minLeft - 48 && clientX <= maxRight + 48) {
        let bestDist = Infinity;
        for (const { id, rect } of colRects) {
          const centerX = (rect.left + rect.right) / 2;
          const dist = Math.abs(clientX - centerX);
          if (dist < bestDist) {
            bestDist = dist;
            targetColumnId = id;
          }
        }
      }
    }

    if (!targetColumnId) {
      return currentLoc;
    }

    // Anti-oscillation: if pointer is already inside the rendered Ghost Drop Slot, keep it locked
    if (currentLoc?.columnId === targetColumnId && ghostSlotRef.current) {
      const ghostRect = ghostSlotRef.current.getBoundingClientRect();
      if (clientY >= ghostRect.top - 4 && clientY <= ghostRect.bottom + 4) {
        return currentLoc;
      }
    }

    const bodyEl = columnBodyRefs.current[targetColumnId];
    if (!bodyEl) {
      return { columnId: targetColumnId, insertIndex: 0 };
    }

    const cardEls = Array.from(bodyEl.querySelectorAll('[data-task-id]')).filter(
      (el) => el.getAttribute('data-task-id') !== draggedId,
    );

    if (cardEls.length === 0) {
      return { columnId: targetColumnId, insertIndex: 0 };
    }

    // Use layout offsets relative to scroll container so in-flight FLIP transforms never skew midpoints
    const bodyRect = bodyEl.getBoundingClientRect();
    const layoutOriginY = bodyRect.top + bodyEl.clientTop - bodyEl.scrollTop;

    for (let i = 0; i < cardEls.length; i += 1) {
      const cardEl = cardEls[i];
      const midpoint = layoutOriginY + cardEl.offsetTop + cardEl.offsetHeight / 2;
      if (clientY < midpoint) {
        return { columnId: targetColumnId, insertIndex: i };
      }
    }

    return { columnId: targetColumnId, insertIndex: cardEls.length };
  }, []);

  const updateDropLocation = useCallback(
    (clientX, clientY) => {
      const session = dragSessionRef.current;
      if (!session || !session.activated) return;

      const nextLoc = computePointerDropLocation(clientX, clientY, session.taskId);
      const prevLoc = dropLocationRef.current;
      if (!nextLoc) return;

      if (
        prevLoc?.columnId === nextLoc.columnId &&
        prevLoc?.insertIndex === nextLoc.insertIndex
      ) {
        return;
      }

      const affectedCols = new Set();
      if (prevLoc?.columnId) affectedCols.add(prevLoc.columnId);
      affectedCols.add(nextLoc.columnId);
      captureSiblingRects(affectedCols);

      dropLocationRef.current = nextLoc;
      setDropLocation(nextLoc);
    },
    [captureSiblingRects, computePointerDropLocation],
  );

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current != null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
    lastAutoScrollTsRef.current = 0;
  }, []);

  const startAutoScroll = useCallback(() => {
    stopAutoScroll();
    const step = (ts) => {
      const session = dragSessionRef.current;
      if (!session || !session.activated) {
        stopAutoScroll();
        return;
      }

      const prevTs = lastAutoScrollTsRef.current || ts;
      const dtSec = Math.min(0.05, Math.max(0.004, (ts - prevTs) / 1000));
      lastAutoScrollTsRef.current = ts;

      const currentLoc = dropLocationRef.current;
      const bodyEl = currentLoc ? columnBodyRefs.current[currentLoc.columnId] : null;
      if (bodyEl && bodyEl.scrollHeight > bodyEl.clientHeight) {
        const rect = bodyEl.getBoundingClientRect();
        const y = session.lastClientY;
        const zone = Math.min(AUTO_SCROLL_EDGE_PX, rect.height / 3);
        let speed = 0;

        if (y < rect.top + zone) {
          const factor = Math.min(1.8, (rect.top + zone - y) / zone);
          speed = -AUTO_SCROLL_MAX_PX_PER_SEC * factor;
        } else if (y > rect.bottom - zone) {
          const factor = Math.min(1.8, (y - (rect.bottom - zone)) / zone);
          speed = AUTO_SCROLL_MAX_PX_PER_SEC * factor;
        }

        if (speed !== 0) {
          const before = bodyEl.scrollTop;
          bodyEl.scrollTop = Math.max(
            0,
            Math.min(bodyEl.scrollHeight - bodyEl.clientHeight, before + speed * dtSec),
          );
          if (bodyEl.scrollTop !== before) {
            updateDropLocation(session.lastClientX, session.lastClientY);
          }
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(step);
    };

    autoScrollRafRef.current = requestAnimationFrame(step);
  }, [stopAutoScroll, updateDropLocation]);

  const clearSuppressClickSoon = useCallback(() => {
    if (suppressClickTimerRef.current) {
      clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
      suppressClickTimerRef.current = null;
    }, 180);
  }, []);

  const teardownDragListenersRef = useRef(() => {});

  const endDrag = useCallback(
    (shouldCommit) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (session.touchTimerId) {
        clearTimeout(session.touchTimerId);
        session.touchTimerId = null;
      }

      const wasActivated = session.activated;
      const draggedTaskId = session.taskId;
      const sourceColumnId = session.sourceColumnId;
      const sourceIndex = session.sourceIndex;
      const finalTarget = dropLocationRef.current;

      dragSessionRef.current = null;
      dropLocationRef.current = null;
      prevRectsRef.current = new Map();
      stopAutoScroll();
      teardownDragListenersRef.current();
      document.documentElement.classList.remove('is-board-dragging');

      if (!wasActivated) {
        return;
      }

      clearSuppressClickSoon();

      const taskObj = tasksByIdRef.current.get(draggedTaskId);
      const targetColumnTasks =
        finalTarget ? sortedByColumnRef.current[finalTarget.columnId] || [] : [];

      if (shouldCommit && finalTarget) {
        const changed =
          finalTarget.columnId !== sourceColumnId || finalTarget.insertIndex !== sourceIndex;

        // Clear drag chrome synchronously with optimistic state update — zero frame jump
        flushSync(() => {
          setActiveDrag(null);
          setDropLocation(null);
          if (onReorderTaskRef.current) {
            onReorderTaskRef.current(
              draggedTaskId,
              finalTarget.columnId,
              finalTarget.insertIndex,
              targetColumnTasks,
            );
          } else {
            onMoveTaskRef.current?.(draggedTaskId, finalTarget.columnId);
          }
        });

        if (changed && taskObj) {
          announce(
            `Moved "${taskObj.title}" to ${COLUMN_TITLE_BY_ID[finalTarget.columnId] || finalTarget.columnId}, position ${finalTarget.insertIndex + 1}.`,
          );
        }
      } else {
        setActiveDrag(null);
        setDropLocation(null);
        if (taskObj) {
          announce(`Cancelled moving "${taskObj.title}".`);
        }
      }
    },
    [announce, clearSuppressClickSoon, stopAutoScroll],
  );

  const activateDrag = useCallback(
    (session, clientX, clientY) => {
      if (!session || session.activated) return;
      session.activated = true;
      session.lastClientX = clientX;
      session.lastClientY = clientY;
      suppressClickRef.current = true;

      if (session.touchTimerId) {
        clearTimeout(session.touchTimerId);
        session.touchTimerId = null;
      }

      try {
        window.getSelection?.()?.removeAllRanges?.();
      } catch {
        // Ignore selection errors.
      }

      document.documentElement.classList.add('is-board-dragging');

      const initialLoc = {
        columnId: session.sourceColumnId,
        insertIndex: session.sourceIndex,
      };
      dropLocationRef.current = initialLoc;

      setActiveDrag({
        taskId: session.taskId,
        sourceColumnId: session.sourceColumnId,
        sourceIndex: session.sourceIndex,
        width: session.width,
        height: session.height,
      });
      setDropLocation(initialLoc);

      startAutoScroll();

      const taskObj = tasksByIdRef.current.get(session.taskId);
      if (taskObj) {
        announce(
          `Picked up "${taskObj.title}" from ${COLUMN_TITLE_BY_ID[session.sourceColumnId] || session.sourceColumnId}.`,
        );
      }
    },
    [announce, startAutoScroll],
  );

  const attachDragListeners = useCallback(() => {
    const handlePointerMove = (event) => {
      const session = dragSessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;

      session.lastClientX = event.clientX;
      session.lastClientY = event.clientY;

      if (!session.activated) {
        const dist = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
        if (session.pointerType === 'touch') {
          if (dist > TOUCH_CANCEL_MOVE_PX) {
            endDrag(false);
          }
          return;
        }
        if (dist < DRAG_THRESHOLD_PX) return;
        activateDrag(session, event.clientX, event.clientY);
        return;
      }

      positionOverlay(event.clientX, event.clientY);
      updateDropLocation(event.clientX, event.clientY);
    };

    const handleTouchMove = (event) => {
      const session = dragSessionRef.current;
      if (session && session.activated && session.pointerType === 'touch') {
        event.preventDefault();
      }
    };

    const handlePointerUp = (event) => {
      const session = dragSessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      endDrag(true);
    };

    const handlePointerCancel = (event) => {
      const session = dragSessionRef.current;
      if (!session || event.pointerId !== session.pointerId) return;
      endDrag(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && dragSessionRef.current?.activated) {
        event.preventDefault();
        event.stopPropagation();
        endDrag(false);
      }
    };

    const handleWindowBlur = () => {
      if (dragSessionRef.current) {
        endDrag(false);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('blur', handleWindowBlur);

    teardownDragListenersRef.current = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('blur', handleWindowBlur);
      teardownDragListenersRef.current = () => {};
    };
  }, [activateDrag, endDrag, positionOverlay, updateDropLocation]);

  // Capture-phase click blocker so releasing a dragged card never triggers Edit Task
  useEffect(() => {
    const handleCaptureClick = (event) => {
      if (!suppressClickRef.current) return;
      suppressClickRef.current = false;
      if (suppressClickTimerRef.current) {
        clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      event.preventDefault();
      event.stopPropagation();
    };

    window.addEventListener('click', handleCaptureClick, true);
    return () => {
      window.removeEventListener('click', handleCaptureClick, true);
      if (suppressClickTimerRef.current) {
        clearTimeout(suppressClickTimerRef.current);
      }
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
      }
      stopAutoScroll();
      teardownDragListenersRef.current();
      document.documentElement.classList.remove('is-board-dragging');
    };
  }, [stopAutoScroll]);

  const handleCardPointerDown = useCallback(
    (event, taskId, sourceColumnId, sourceIndex) => {
      if (event.button !== 0) return;
      if (dragSessionRef.current) return;
      if (event.target.closest(INTERACTIVE_SELECTOR)) return;

      const cardEl = event.currentTarget;
      const rect = cardEl.getBoundingClientRect();

      const session = {
        pointerId: event.pointerId,
        pointerType: event.pointerType || 'mouse',
        taskId,
        sourceColumnId,
        sourceIndex,
        startX: event.clientX,
        startY: event.clientY,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        width: rect.width,
        height: rect.height,
        activated: false,
        touchTimerId: null,
      };

      dragSessionRef.current = session;
      attachDragListeners();

      if (session.pointerType === 'touch') {
        session.touchTimerId = setTimeout(() => {
          const active = dragSessionRef.current;
          if (active && active.pointerId === session.pointerId && !active.activated) {
            activateDrag(active, active.lastClientX, active.lastClientY);
          }
        }, TOUCH_LONG_PRESS_MS);
      }
    },
    [activateDrag, attachDragListeners],
  );

  const handleQuickAddSubmit = (event) => {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAddTask?.(trimmed);
    setQuickTitle('');
  };

  const hasSearch = searchQuery.trim().length > 0;
  const draggedTask = activeDrag ? tasksById.get(activeDrag.taskId) || null : null;

  return (
    <main className="board-container" aria-label="Task board">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {activeProject && (
        <div
          className={`project-context-bar${isViewingCollabProject ? ' is-collab' : ''}`}
          role="region"
          aria-label="Current project"
        >
          <div className="project-context-title">
            {isViewingCollabProject ? (
              <Users size={16} aria-hidden="true" />
            ) : (
              <Folder size={16} aria-hidden="true" />
            )}
            <h1 className="project-context-name">{activeProject.name}</h1>
            <span className={`project-role-pill${isViewingCollabProject ? ' is-collab' : ''}`}>
              {isViewingCollabProject ? 'Collaboration' : 'My Project'}
            </span>
            {onOpenProjectInfo && (
              <button
                type="button"
                className="project-info-trigger-btn"
                onClick={onOpenProjectInfo}
                title="Open Project Info & Pinned Hub"
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>Project Info</span>
                {projectInfoCount > 0 && (
                  <span className="project-info-trigger-count">{projectInfoCount}</span>
                )}
              </button>
            )}
          </div>
          {isViewingCollabProject && activeProject.ownerEmail && (
            <span className="project-context-owner">
              Owned by <strong>{activeProject.ownerEmail}</strong> · You can update status,
              blockers &amp; notes
            </span>
          )}
          {onChangeProjectView && (
            <div className="v2-view-switcher" role="tablist" aria-label="Project view mode">
              {VIEW_MODES.map(({ id, label, icon: Icon }) => {
                const isActive = projectView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`v2-view-btn${isActive ? ' is-active' : ''}`}
                    onClick={() => onChangeProjectView(id)}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <BoardToolbar
        projectView={projectView}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        priorityFilter={priorityFilter}
        onPriorityChange={onPriorityChange}
        assigneeFilter={assigneeFilter}
        onAssigneeChange={onAssigneeChange}
        listStatusFilter={listStatusFilter}
        onListStatusChange={onListStatusChange}
        listSortBy={listSortBy}
        onListSortChange={onListSortChange}
        calendarStatusFilter={calendarStatusFilter}
        onCalendarStatusChange={onCalendarStatusChange}
        calendarShowUnscheduled={calendarShowUnscheduled}
        onToggleCalendarShowUnscheduled={onToggleCalendarShowUnscheduled}
        assignees={isViewingCollabProject ? [] : collaborators}
        sortBy={sortBy}
        onSortChange={onSortChange}
        showSort={projectView !== 'calendar'}
        activeFilterCount={activeFilterCount}
        onResetFilters={onResetFilters}
        autoResetOnSwitch={autoResetFilters}
        onToggleAutoReset={onToggleAutoResetFilters}
        totalVisible={totalVisible}
        totalTasks={totalTasks}
      />

      {projectView === 'list' ? (
        <ListView
          tasks={sortedListTasks}
          subtasksByTaskId={subtasksByTaskId}
          commentCountByTaskId={commentCountByTaskId}
          profilesByEmail={profilesByEmail}
          draftTaskIds={draftTaskIds}
          todayISO={todayISO}
          onEditTask={onEditTask}
          onToggleDone={onToggleDone}
          onDeleteTask={onDeleteTask}
          currentUserId={currentUserId}
        />
      ) : projectView === 'calendar' ? (
        <CalendarView
          tasks={tasks}
          todayISO={todayISO}
          showUnscheduled={calendarShowUnscheduled}
          onEditTask={onEditTask}
        />
      ) : (
        <div className="kanban-grid">
          {COLUMNS.map((column) => {
            const columnTasks = sortedByColumn[column.id] || [];
            const isOver = Boolean(activeDrag && dropLocation?.columnId === column.id);
            const isCrossColumnTarget =
              isOver && activeDrag && activeDrag.sourceColumnId !== column.id;
            const visibleCards = activeDrag
              ? columnTasks.filter((t) => t.id !== activeDrag.taskId)
              : columnTasks;
            const showGhostSlot = isOver && dropLocation;
            const ghostInsertIndex = showGhostSlot
              ? Math.min(Math.max(dropLocation.insertIndex, 0), visibleCards.length)
              : -1;

            const renderGhostSlot = () => (
              <div
                key={`ghost-slot-${column.id}`}
                ref={ghostSlotRef}
                className="kanban-drop-slot"
                style={{ minHeight: `${Math.max(76, Math.round(activeDrag.height))}px` }}
                aria-hidden="true"
              >
                <span className="kanban-drop-slot-label">
                  {isCrossColumnTarget ? `Move to ${column.title}` : 'Drop here'}
                </span>
              </div>
            );

            const renderedItems = [];
            if (visibleCards.length === 0) {
              if (showGhostSlot) {
                renderedItems.push(renderGhostSlot());
              } else {
                renderedItems.push(
                  <div key="empty" className="column-empty">
                    <p>{hasSearch ? 'No matching tasks' : column.emptyText}</p>
                  </div>,
                );
              }
            } else {
              visibleCards.forEach((task, idx) => {
                if (showGhostSlot && ghostInsertIndex === idx) {
                  renderedItems.push(renderGhostSlot());
                }
                const sourceIndex = columnTasks.findIndex((t) => t.id === task.id);
                renderedItems.push(
                  <TaskCard
                    key={task.id}
                    task={task}
                    subtasks={subtasksByTaskId[task.id] || []}
                    commentCount={commentCountByTaskId[task.id] || 0}
                    profilesByEmail={profilesByEmail}
                    hasDraft={Boolean(draftTaskIds?.has(task.id))}
                    currentUserId={currentUserId}
                    todayISO={todayISO}
                    onPointerDown={(event) =>
                      handleCardPointerDown(event, task.id, column.id, sourceIndex)
                    }
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                    onStatusChange={onMoveTask}
                    onToggleDone={onToggleDone}
                  />,
                );
              });
              if (showGhostSlot && ghostInsertIndex >= visibleCards.length) {
                renderedItems.push(renderGhostSlot());
              }
            }

            return (
              <section
                key={column.id}
                ref={(el) => {
                  columnRefs.current[column.id] = el;
                }}
                className={`kanban-column kanban-column--${column.id} ${isOver ? 'is-drag-over' : ''}`}
                aria-labelledby={`col-heading-${column.id}`}
              >
                <header className="column-header">
                  <div className="column-title-group">
                    <span className={`column-dot column-dot--${column.id}`} aria-hidden="true" />
                    <h2 id={`col-heading-${column.id}`} className="column-title">
                      {column.title}
                    </h2>
                    <span className="column-count">{columnTasks.length}</span>
                  </div>

                  <div className="column-header-actions">
                    {!isViewingCollabProject && column.id === 'done' && ownedDoneCount > 0 && (
                      <button
                        type="button"
                        className="column-clear-btn"
                        onClick={onClearDone}
                        aria-label="Clear all your completed tasks in this project"
                        title="Clear all your completed tasks in this project"
                      >
                        Clear All
                      </button>
                    )}

                    {!isViewingCollabProject && (
                      <button
                        type="button"
                        className="column-add-btn"
                        onClick={() => onAddTaskInColumn(column.id)}
                        aria-label={`Add task to ${column.title}`}
                        title={`Add task to ${column.title}`}
                      >
                        <Plus size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </header>

                <div
                  className="column-body"
                  ref={(el) => {
                    columnBodyRefs.current[column.id] = el;
                  }}
                >
                  {!isViewingCollabProject && column.id === 'todo' && onQuickAddTask && (
                    <form className="quick-add-form" onSubmit={handleQuickAddSubmit}>
                      <span className="quick-add-badge" aria-hidden="true">
                        <Plus size={14} />
                      </span>
                      <input
                        type="text"
                        className="quick-add-input"
                        value={quickTitle}
                        onChange={(event) => setQuickTitle(event.target.value)}
                        placeholder="Quick add a task… (Enter)"
                        aria-label="Quick add a task to To Do"
                      />
                      {quickTitle.trim() && (
                        <button type="submit" className="quick-add-submit">
                          Add ↵
                        </button>
                      )}
                    </form>
                  )}

                  {renderedItems}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {activeDrag &&
        draggedTask &&
        createPortal(
          <div
            ref={overlayRef}
            className="task-card-drag-overlay"
            style={{ width: `${activeDrag.width}px` }}
            aria-hidden="true"
          >
            <TaskCard
              task={draggedTask}
              subtasks={subtasksByTaskId[draggedTask.id] || []}
              commentCount={commentCountByTaskId[draggedTask.id] || 0}
              profilesByEmail={profilesByEmail}
              hasDraft={Boolean(draftTaskIds?.has(draggedTask.id))}
              currentUserId={currentUserId}
              todayISO={todayISO}
              isOverlay
            />
          </div>,
          document.body,
        )}
    </main>
  );
}
