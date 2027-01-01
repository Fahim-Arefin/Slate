export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_INITIAL = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const STATUS_LABELS = {
  on_time: 'On Time',
  qada: 'Qada',
  excused: 'Excused',
  missed: 'Missed',
};

export const REFLECTION_PROMPTS = [
  'Gratitude: ',
  'Patience: ',
  'Action item: ',
  'Dua: ',
];

const SETTINGS_DRAFT_PREFIX = 'slate-prayer-settings-draft-';
export const LEAD_MINUTE_PRESETS = [5, 10, 15, 20, 30];

export function isMacPlatform() {
  return (
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || '')
  );
}

export function readSettingsDraft(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${SETTINGS_DRAFT_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeSettingsDraft(userId, draft) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${SETTINGS_DRAFT_PREFIX}${userId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage errors.
  }
}

export function clearSettingsDraft(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${SETTINGS_DRAFT_PREFIX}${userId}`);
  } catch {
    // Ignore storage errors.
  }
}

export function getLogEntry(prayerLogsByDate, dateISO, prayerId) {
  const raw = prayerLogsByDate?.[dateISO]?.[prayerId];
  if (!raw) {
    return {
      status: null,
      excuseNote: '',
      rakats: { fard: null, sunnah: null, nafl: null, witr: null },
      inJamaat: false,
    };
  }
  if (typeof raw === 'string') {
    return {
      status: raw,
      excuseNote: '',
      rakats: { fard: null, sunnah: null, nafl: null, witr: null },
      inJamaat: false,
    };
  }
  return {
    status: raw.status || null,
    excuseNote: raw.excuseNote || '',
    rakats: raw.rakats || { fard: null, sunnah: null, nafl: null, witr: null },
    inJamaat: raw.status === 'on_time' && Boolean(raw.inJamaat),
  };
}

export function formatSyncTime(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function formatDateHeading(isoDate, todayISO) {
  if (!isoDate) return '';
  if (isoDate === todayISO) return 'Today';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function getDaysInMonth(year, monthIdx) {
  const count = new Date(year, monthIdx + 1, 0).getDate();
  const out = [];
  for (let d = 1; d <= count; d += 1) {
    out.push(`${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return out;
}

export function scrollIntoViewAsync(element, options, scroller = null) {
  return new Promise((resolve) => {
    if (!element) {
      resolve();
      return;
    }
    const board =
      typeof document !== 'undefined' ? document.querySelector('.board-container') : null;
    const targetScroller =
      scroller ||
      (board && board.scrollHeight > board.clientHeight ? board : window);
    let timer;
    const done = () => {
      clearTimeout(timer);
      targetScroller?.removeEventListener?.('scrollend', done);
      resolve();
    };
    targetScroller?.addEventListener?.('scrollend', done, { once: true });
    timer = setTimeout(done, 500);
    element.scrollIntoView(options);
  });
}

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
