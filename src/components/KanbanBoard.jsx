import { useMemo, useState } from 'react';
import { Folder, Plus, Users } from 'lucide-react';
import { sortColumnTasks } from '../utils/dates';
import BoardToolbar from './BoardToolbar';
import TaskCard from './TaskCard';

const COLUMNS = [
  { id: 'todo', title: 'To Do', emptyText: 'No upcoming tasks here.' },
  { id: 'in_progress', title: 'In Progress', emptyText: 'Drag a task here to start working.' },
  { id: 'done', title: 'Done', emptyText: 'Completed tasks appear here.' },
];

export default function KanbanBoard({
  activeProject = null,
  isViewingCollabProject = false,
  tasks,
  currentUserId,
  todayISO,
  searchQuery = '',
  onSearchChange,
  sortBy = 'smart',
  onSortChange,
  totalVisible,
  totalTasks,
  ownedDoneCount = 0,
  onClearDone,
  onMoveTask,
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

  const resetDragState = () => {
    setDraggingId(null);
    setDragOverColumn(null);
    setDropTarget(null);
  };

  const handleDragStart = (event, taskId) => {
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
    // If hovering empty column space (not a card), clear card-specific indicator
    if (!event.target.closest('.task-card') && dropTarget !== null) {
      setDropTarget(null);
    }
  };

  const handleDragLeaveColumn = (event, columnId) => {
    if (!event.currentTarget.contains(event.relatedTarget) && dragOverColumn === columnId) {
      setDragOverColumn(null);
      if (dropTarget?.columnId === columnId) {
        setDropTarget(null);
      }
    }
  };

  const handleDragOverCard = (event, targetTask) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';

    const columnId = targetTask.status;
    if (dragOverColumn !== columnId) {
      setDragOverColumn(columnId);
    }

    if (targetTask.id === draggingId) {
      if (dropTarget !== null) setDropTarget(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';

    if (
      !dropTarget ||
      dropTarget.columnId !== columnId ||
      dropTarget.targetTaskId !== targetTask.id ||
      dropTarget.position !== position
    ) {
      setDropTarget({ columnId, targetTaskId: targetTask.id, position });
    }
  };

  const handleDropOnCard = (event, targetTask) => {
    event.preventDefault();
    event.stopPropagation();
    const taskId = event.dataTransfer.getData('text/plain') || draggingId;
    const rect = event.currentTarget.getBoundingClientRect();
    const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    const columnId = targetTask.status;
    const columnTasks = sortedByColumn[columnId] || [];

    resetDragState();

    if (!taskId || taskId === targetTask.id) return;

    const withoutDragged = columnTasks.filter((t) => t.id !== taskId);
    const targetIdx = withoutDragged.findIndex((t) => t.id === targetTask.id);
    if (targetIdx === -1) return;

    const insertIndex = position === 'before' ? targetIdx : targetIdx + 1;
    if (onReorderTask) {
      onReorderTask(taskId, columnId, insertIndex, columnTasks);
    } else {
      onMoveTask(taskId, columnId);
    }
  };

  const handleDropOnColumn = (event, columnId) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData('text/plain') || draggingId;
    const columnTasks = sortedByColumn[columnId] || [];

    resetDragState();

    if (!taskId) return;

    const withoutDragged = columnTasks.filter((t) => t.id !== taskId);
    if (onReorderTask) {
      onReorderTask(taskId, columnId, withoutDragged.length, columnTasks);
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
              Owned by <strong>{activeProject.ownerEmail}</strong> · You can update status &amp;
              collaborator notes
            </span>
          )}
        </div>
      )}

      <BoardToolbar
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        sortBy={sortBy}
        onSortChange={onSortChange}
        totalVisible={totalVisible}
        totalTasks={totalTasks}
      />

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

              <div className="column-body">
                {!isViewingCollabProject && column.id === 'todo' && onQuickAddTask && (
                  <form className="quick-add-form" onSubmit={handleQuickAddSubmit}>
                    <Plus size={15} className="quick-add-icon" aria-hidden="true" />
                    <input
                      type="text"
                      className="quick-add-input"
                      value={quickTitle}
                      onChange={(event) => setQuickTitle(event.target.value)}
                      placeholder="Quick add a task… (Enter)"
                      aria-label="Quick add a task to To Do"
                    />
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
                        currentUserId={currentUserId}
                        todayISO={todayISO}
                        isDragging={draggingId === task.id}
                        dropPosition={cardDropPos}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        onDragOverCard={handleDragOverCard}
                        onDropOnCard={handleDropOnCard}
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
    </main>
  );
}
