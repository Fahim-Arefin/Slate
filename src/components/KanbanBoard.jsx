import { useState } from 'react';
import { Plus } from 'lucide-react';
import { sortColumnTasks } from '../utils/dates';
import BoardToolbar from './BoardToolbar';
import TaskCard from './TaskCard';

const COLUMNS = [
  { id: 'todo', title: 'To Do', emptyText: 'No upcoming tasks here.' },
  { id: 'in_progress', title: 'In Progress', emptyText: 'Drag a task here to start working.' },
  { id: 'done', title: 'Done', emptyText: 'Completed tasks appear here.' },
];

export default function KanbanBoard({
  tasks,
  currentUserId,
  todayISO,
  searchQuery = '',
  onSearchChange,
  sortBy = 'smart',
  onSortChange,
  totalVisible,
  totalTasks,
  doneCount = 0,
  onClearDone,
  onMoveTask,
  onEditTask,
  onDeleteTask,
  onAddTaskInColumn,
}) {
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);

  const handleDragStart = (event, taskId) => {
    setDraggingId(taskId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (event, columnId) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== columnId) {
      setDragOverColumn(columnId);
    }
  };

  const handleDragLeave = (event, columnId) => {
    if (!event.currentTarget.contains(event.relatedTarget) && dragOverColumn === columnId) {
      setDragOverColumn(null);
    }
  };

  const handleDrop = (event, columnId) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverColumn(null);
    if (taskId) {
      onMoveTask(taskId, columnId);
    }
  };

  const hasSearch = searchQuery.trim().length > 0;

  return (
    <main className="board-container" aria-label="Task board">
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
          const columnTasks = sortColumnTasks(
            tasks.filter((task) => task.status === column.id),
            column.id,
            todayISO,
            sortBy,
          );
          const isOver = dragOverColumn === column.id;

          return (
            <section
              key={column.id}
              className={`kanban-column kanban-column--${column.id} ${isOver ? 'is-drag-over' : ''}`}
              aria-labelledby={`col-heading-${column.id}`}
              onDragOver={(event) => handleDragOver(event, column.id)}
              onDragLeave={(event) => handleDragLeave(event, column.id)}
              onDrop={(event) => handleDrop(event, column.id)}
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
                  {column.id === 'done' && doneCount > 0 && (
                    <button
                      type="button"
                      className="column-clear-btn"
                      onClick={onClearDone}
                      aria-label="Clear all completed tasks"
                      title="Clear all completed tasks"
                    >
                      Clear All
                    </button>
                  )}

                  <button
                    type="button"
                    className="column-add-btn"
                    onClick={() => onAddTaskInColumn(column.id)}
                    aria-label={`Add task to ${column.title}`}
                    title={`Add task to ${column.title}`}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="column-body">
                {columnTasks.length === 0 ? (
                  <div className="column-empty">
                    <p>{hasSearch ? 'No matching tasks' : column.emptyText}</p>
                  </div>
                ) : (
                  columnTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      currentUserId={currentUserId}
                      todayISO={todayISO}
                      isDragging={draggingId === task.id}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onEdit={onEditTask}
                      onDelete={onDeleteTask}
                      onStatusChange={onMoveTask}
                    />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
