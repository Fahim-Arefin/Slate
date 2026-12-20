export function toLocalISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO() {
  return toLocalISO(new Date());
}

export function addDaysISO(isoDate, days) {
  const parsed = parseLocalISO(isoDate);
  if (!parsed) return '';
  parsed.setDate(parsed.getDate() + days);
  return toLocalISO(parsed);
}

export function parseLocalISO(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return null;
  }
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function getTaskDeadlineState(task, todayISO = getTodayISO()) {
  if (!task || task.status === 'done' || !task.endDate) {
    return 'none';
  }
  if (task.endDate < todayISO) {
    return 'overdue';
  }
  if (task.endDate === todayISO) {
    return 'due_today';
  }
  return 'upcoming';
}

export function formatShortDate(isoDate, todayISO = getTodayISO()) {
  const date = parseLocalISO(isoDate);
  if (!date) return '';
  const currentYear = parseLocalISO(todayISO)?.getFullYear() ?? new Date().getFullYear();
  const options =
    date.getFullYear() === currentYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

const DEADLINE_RANK = {
  overdue: 0,
  due_today: 1,
  upcoming: 2,
  none: 2,
};

const PRIORITY_RANK = {
  high: 0,
  medium: 1,
  low: 2,
};

export function sortColumnTasks(tasks, status, todayISO = getTodayISO(), sortBy = 'smart') {
  const list = [...tasks];

  if (sortBy === 'manual') {
    return list.sort((a, b) => {
      const aPos = typeof a.position === 'number' ? a.position : 0;
      const bPos = typeof b.position === 'number' ? b.position : 0;
      if (aPos !== bPos) return aPos - bPos;

      const aCreated = Date.parse(a.createdAt || '') || 0;
      const bCreated = Date.parse(b.createdAt || '') || 0;
      return bCreated - aCreated;
    });
  }

  if (sortBy === 'due_date') {
    return list.sort((a, b) => {
      const aEnd = a.endDate || '9999-12-31';
      const bEnd = b.endDate || '9999-12-31';
      if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);

      const aPriority = PRIORITY_RANK[a.priority] ?? 2;
      const bPriority = PRIORITY_RANK[b.priority] ?? 2;
      if (aPriority !== bPriority) return aPriority - bPriority;

      const aCreated = Date.parse(a.createdAt || '') || 0;
      const bCreated = Date.parse(b.createdAt || '') || 0;
      return bCreated - aCreated;
    });
  }

  if (sortBy === 'priority') {
    return list.sort((a, b) => {
      const aPriority = PRIORITY_RANK[a.priority] ?? 2;
      const bPriority = PRIORITY_RANK[b.priority] ?? 2;
      if (aPriority !== bPriority) return aPriority - bPriority;

      const aEnd = a.endDate || '9999-12-31';
      const bEnd = b.endDate || '9999-12-31';
      if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);

      const aCreated = Date.parse(a.createdAt || '') || 0;
      const bCreated = Date.parse(b.createdAt || '') || 0;
      return bCreated - aCreated;
    });
  }

  if (sortBy === 'title') {
    return list.sort((a, b) => {
      const titleCmp = (a.title || '').localeCompare(b.title || '');
      if (titleCmp !== 0) return titleCmp;

      const aCreated = Date.parse(a.createdAt || '') || 0;
      const bCreated = Date.parse(b.createdAt || '') || 0;
      return bCreated - aCreated;
    });
  }

  // Default: 'smart'
  if (status === 'done') {
    return list.sort((a, b) => {
      const aTime = Date.parse(a.updatedAt || a.createdAt || '') || 0;
      const bTime = Date.parse(b.updatedAt || b.createdAt || '') || 0;
      return bTime - aTime;
    });
  }

  return list.sort((a, b) => {
    const aDeadline = DEADLINE_RANK[getTaskDeadlineState(a, todayISO)] ?? 2;
    const bDeadline = DEADLINE_RANK[getTaskDeadlineState(b, todayISO)] ?? 2;
    if (aDeadline !== bDeadline) return aDeadline - bDeadline;

    const aPriority = PRIORITY_RANK[a.priority] ?? 2;
    const bPriority = PRIORITY_RANK[b.priority] ?? 2;
    if (aPriority !== bPriority) return aPriority - bPriority;

    const aEnd = a.endDate || '9999-12-31';
    const bEnd = b.endDate || '9999-12-31';
    if (aEnd !== bEnd) return aEnd.localeCompare(bEnd);

    const aCreated = Date.parse(a.createdAt || '') || 0;
    const bCreated = Date.parse(b.createdAt || '') || 0;
    return bCreated - aCreated;
  });
}
