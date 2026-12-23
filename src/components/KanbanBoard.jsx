import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Calendar, Folder, Kanban, List, Plus, Users } from 'lucide-react';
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

const VIEW_MODES = [
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'list', label: 'List', icon: List },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
];

export default function KanbanBoard({
  activeProject = null,
  isViewingCollabProject = false,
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
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [quickTitle, setQuickTitle] = useState('');

  const draggingIdRef = useRef(null);
  const dropTargetRef = useRef(null);
  const columnBodyRefs = useRef({});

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

  const sortedListTasks = useMemo(() => {
    if (sortBy === 'smart') {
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
    return sortColumnTasks(tasks, 'todo', todayISO, sortBy);
  }, [tasks, todayISO, sortBy]);

  const resetDragState = () => {
    draggingIdRef.current = null;
    dropTargetRef.current = null;
    setDraggingId(null);
    setDragOverColumn(null);
    setDropTarget(null);
  };

  // Gap-free drop slot calculation: measures every non-dragged card in the column
  const computeDropSlot = (columnId, clientY, activeDraggedId) => {
    const bodyEl = columnBodyRefs.current[columnId];
    const columnTasks = sortedByColumn[columnId] || [];
    const withoutDragged = columnTasks.filter((t) => t.id !== activeDraggedId);

    if (!bodyEl || withoutDragged.length === 0) {
      return { insertIndex: 0, indicator: null };
    }

    const cardEls = Array.from(bodyEl.querySelectorAll('[data-task-id]')).filter(
      (el) => el.getAttribute('data-task-id') !== activeDraggedId,
    );

    if (cardEls.length === 0) {
      return { insertIndex: 0, indicator: null };
    }

    for (let i = 0; i < cardEls.length; i += 1) {
      const rect = cardEls[i].getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      if (clientY < midpoint) {
        return {
          insertIndex: i,
          indicator: {
            columnId,
            targetTaskId: cardEls[i].getAttribute('data-task-id'),
            position: 'before',
          },
        };
      }
    }

    const lastEl = cardEls[cardEls.length - 1];
    return {
      insertIndex: cardEls.length,
      indicator: {
        columnId,
        targetTaskId: lastEl.getAttribute('data-task-id'),
        position: 'after',
      },
    };
  };

  const handleDragStart = (event, taskId) => {
    draggingIdRef.current = taskId;
    setDraggingId(taskId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragEnd = () => {
    resetDragState();
  };

  const handleDragOverColumn = (event, columnId) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';

    if (dragOverColumn !== columnId) {
      setDragOverColumn(columnId);
    }

    const activeDraggedId = draggingIdRef.current || draggingId;
    const { indicator } = computeDropSlot(columnId, event.clientY, activeDraggedId);
    dropTargetRef.current = indicator;

    setDropTarget((prev) => {
      if (
        prev?.columnId === indicator?.columnId &&
        prev?.targetTaskId === indicator?.targetTaskId &&
        prev?.position === indicator?.position
      ) {
        return prev;
      }
      return indicator;
    });
  };

  const handleDragLeaveColumn = (event, columnId) => {
    if (!event.currentTarget.contains(event.relatedTarget) && dragOverColumn === columnId) {
      setDragOverColumn(null);
      setDropTarget((prev) => (prev?.columnId === columnId ? null : prev));
    }
  };

  const handleDropOnColumn = (event, columnId) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData('text/plain') || draggingIdRef.current || draggingId;
    const columnTasks = sortedByColumn[columnId] || [];
    const withoutDragged = columnTasks.filter((t) => t.id !== taskId);
    let insertIndex;

    const lockedTarget = dropTargetRef.current;
    if (lockedTarget && lockedTarget.columnId === columnId && lockedTarget.targetTaskId) {
      const targetIdx = withoutDragged.findIndex((t) => t.id === lockedTarget.targetTaskId);
      if (targetIdx !== -1) {
        insertIndex = lockedTarget.position === 'after' ? targetIdx + 1 : targetIdx;
      }
    }
    if (insertIndex === undefined) {
      insertIndex = computeDropSlot(columnId, event.clientY, taskId).insertIndex;
    }

    // Clear drag chrome synchronously with the optimistic reorder so there is zero frame jump
    flushSync(() => {
      resetDragState();
    });

    if (!taskId) return;

    if (onReorderTask) {
      onReorderTask(taskId, columnId, insertIndex, columnTasks);
    } else {
      onMoveTask(taskId, columnId);
    }
  };

  const handleQuickAddSubmit = (event) => {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    onQuickAddTask?.(trimmed);
    setQuickTitle('');
  };

  const hasSearch = searchQuery.trim().length > 0;

  return (
    <main className="board-container" aria-label="Task board">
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
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        priorityFilter={priorityFilter}
        onPriorityChange={onPriorityChange}
        assigneeFilter={assigneeFilter}
        onAssigneeChange={onAssigneeChange}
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
        <CalendarView tasks={tasks} todayISO={todayISO} onEditTask={onEditTask} />
      ) : (
        <div className="kanban-grid">
        {COLUMNS.map((column) => {
          const columnTasks = sortedByColumn[column.id] || [];
          const isOver = dragOverColumn === column.id;

          return (
            <section
              key={column.id}
              className={`kanban-column kanban-column--${column.id} ${isOver ? 'is-drag-over' : ''}`}
              aria-labelledby={`col-heading-${column.id}`}
              onDragOver={(event) => handleDragOverColumn(event, column.id)}
              onDragLeave={(event) => handleDragLeaveColumn(event, column.id)}
              onDrop={(event) => handleDropOnColumn(event, column.id)}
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

                {columnTasks.length === 0 ? (
                  <div className="column-empty">
                    <p>{hasSearch ? 'No matching tasks' : column.emptyText}</p>
                  </div>
                ) : (
                  columnTasks.map((task) => {
                    const cardDropPos =
                      dropTarget &&
                      dropTarget.columnId === column.id &&
                      dropTarget.targetTaskId === task.id
                        ? dropTarget.position
                        : null;

                    return (
                      <TaskCard
                        key={task.id}
                        task={task}
                        subtasks={subtasksByTaskId[task.id] || []}
                        commentCount={commentCountByTaskId[task.id] || 0}
                        profilesByEmail={profilesByEmail}
                        hasDraft={Boolean(draftTaskIds?.has(task.id))}
                        currentUserId={currentUserId}
                        todayISO={todayISO}
                        isDragging={draggingId === task.id}
                        dropPosition={cardDropPos}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        onEdit={onEditTask}
                        onDelete={onDeleteTask}
                        onStatusChange={onMoveTask}
                      />
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
        </div>
      )}
    </main>
  );
}
