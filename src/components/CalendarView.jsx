import { useMemo, useState } from 'react';
import { Ban, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { getTaskDeadlineState, getTodayISO, toLocalISO } from '../utils/dates';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getMonthLabel(date) {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}

function buildCalendarDays(year, month) {
  const firstOfMonth = new Date(year, month, 1);
  const startDayOfWeek = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startDayOfWeek + daysInMonth) / 7) * 7;

  const cells = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dayOffset = i - startDayOfWeek;
    const cellDate = new Date(year, month, 1 + dayOffset);
    cells.push({
      iso: toLocalISO(cellDate),
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === month,
    });
  }
  return cells;
}

export default function CalendarView({
  tasks = [],
  todayISO: todayISOProp,
  showUnscheduled = true,
  onEditTask,
}) {
  const todayISO = todayISOProp || getTodayISO();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const monthDate = useMemo(
    () => new Date(cursor.year, cursor.month, 1),
    [cursor.year, cursor.month]
  );

  const cells = useMemo(
    () => buildCalendarDays(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const { tasksByDate, unscheduledTasks } = useMemo(() => {
    const map = new Map();
    const unscheduled = [];

    for (const task of tasks) {
      const dateKey = task.endDate || task.startDate;
      if (!dateKey) {
        unscheduled.push(task);
        continue;
      }
      if (!map.has(dateKey)) {
        map.set(dateKey, []);
      }
      map.get(dateKey).push(task);
    }

    return { tasksByDate: map, unscheduledTasks: unscheduled };
  }, [tasks]);

  const handlePrevMonth = () => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month - 1, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleNextMonth = () => {
    setCursor((prev) => {
      const d = new Date(prev.year, prev.month + 1, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleToday = () => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
  };

  const getChipTone = (task) => {
    if (task.status === 'done') return 'v2-cal-chip--done';
    if (task.isBlocked) return 'v2-cal-chip--blocked';
    const deadlineState = getTaskDeadlineState(task, todayISO);
    if (deadlineState === 'overdue') return 'v2-cal-chip--overdue';
    if (deadlineState === 'due_today') return 'v2-cal-chip--due-today';
    if (task.status === 'in_progress') return 'v2-cal-chip--in-progress';
    return 'v2-cal-chip--todo';
  };

  return (
    <section className="v2-calendar" aria-label="Monthly task calendar">
      <div className="v2-cal-header">
        <div className="v2-cal-title-wrap">
          <CalendarIcon size={18} aria-hidden="true" />
          <h2 className="v2-cal-month-title">{getMonthLabel(monthDate)}</h2>
        </div>

        <div className="v2-cal-nav">
          <button
            type="button"
            className="btn btn-ghost v2-cal-nav-btn"
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost v2-cal-nav-btn"
            onClick={handleToday}
          >
            Today
          </button>
          <button
            type="button"
            className="btn btn-ghost v2-cal-nav-btn"
            onClick={handleNextMonth}
            aria-label="Next month"
          >
            <span>Next</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="v2-cal-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <div key={day} className="v2-cal-weekday">
            {day}
          </div>
        ))}
      </div>

      <div className="v2-cal-grid" role="grid" aria-label={getMonthLabel(monthDate)}>
        {cells.map((cell) => {
          const dayTasks = tasksByDate.get(cell.iso) || [];
          const isToday = cell.iso === todayISO;

          return (
            <div
              key={cell.iso}
              role="gridcell"
              className={`v2-cal-cell${!cell.isCurrentMonth ? ' is-outside' : ''}${
                isToday ? ' is-today' : ''
              }`}
            >
              <div className="v2-cal-day-header">
                <span className="v2-cal-day-num">{cell.dayNumber}</span>
                {dayTasks.length > 0 && (
                  <span className="v2-cal-day-count" aria-label={`${dayTasks.length} tasks`}>
                    {dayTasks.length}
                  </span>
                )}
              </div>

              <div className="v2-cal-day-tasks">
                {dayTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    className={`v2-cal-chip ${getChipTone(task)}`}
                    onClick={() => onEditTask?.(task)}
                    title={`${task.title}${task.isBlocked ? ' (Blocked)' : ''}${
                      !task.endDate && task.startDate ? ' — Starts this day' : ''
                    }`}
                  >
                    {task.isBlocked && task.status !== 'done' && (
                      <Ban size={11} className="v2-cal-chip-icon" aria-hidden="true" />
                    )}
                    <span className="v2-cal-chip-text">{task.title}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {showUnscheduled && unscheduledTasks.length > 0 && (
        <div className="v2-cal-unscheduled" aria-label="Unscheduled tasks">
          <div className="v2-cal-unscheduled-header">
            <span className="v2-cal-unscheduled-title">Unscheduled</span>
            <span className="v2-cal-unscheduled-count">{unscheduledTasks.length}</span>
          </div>
          <div className="v2-cal-unscheduled-list">
            {unscheduledTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                className={`v2-cal-chip ${getChipTone(task)}`}
                onClick={() => onEditTask?.(task)}
                title={task.title}
              >
                {task.isBlocked && task.status !== 'done' && (
                  <Ban size={11} className="v2-cal-chip-icon" aria-hidden="true" />
                )}
                <span className="v2-cal-chip-text">{task.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
