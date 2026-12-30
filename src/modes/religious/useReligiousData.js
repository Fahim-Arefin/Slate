import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addDaysISO } from '../../utils/dates';
import {
  ensureTodayGuidance,
  fetchExtraTranslationForLog,
  maybeFireBrowserNotification,
} from './dailyGuidanceService';
import {
  DEFAULT_PRAYER_SETTINGS,
  fetchAladhanTimings,
  getDailyPrayerSchedule,
  getMidnightCountdown,
  getTotalRakats,
  normalizeRakats,
  pickMotivationalReminder,
  sanitizePrayerSettings,
  sanitizeTranslationLanguages,
} from './prayerTimes';
import {
  deletePrayerLog,
  fetchDailyGuidanceLogs,
  fetchPrayerLogs,
  fetchPrayerSettings,
  markAllGuidanceRead,
  updateGuidanceEntry,
  upsertPrayerLog,
  upsertPrayerSettings,
} from './religiousApi';

const ALERTS_STORAGE_PREFIX = 'slate-prayer-alerts-';

function getLocalDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function groupLogsByDate(rows, existing = {}) {
  const map = { ...existing };
  for (const row of rows || []) {
    if (!row?.log_date || !row?.prayer_name) continue;
    map[row.log_date] = {
      ...(map[row.log_date] || {}),
      [row.prayer_name]: {
        status: row.status,
        excuseNote: row.excuse_note || '',
        rakats: normalizeRakats({
          fard: row.rakat_fard,
          sunnah: row.rakat_sunnah,
          nafl: row.rakat_nafl,
        }),
        inJamaat: Boolean(row.in_jamaat),
      },
    };
  }
  return map;
}

function readStoredAlerts(userId, todayISO) {
  if (!userId || !todayISO || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${ALERTS_STORAGE_PREFIX}${userId}-${todayISO}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredAlerts(userId, todayISO, alerts) {
  if (!userId || !todayISO || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${ALERTS_STORAGE_PREFIX}${userId}-${todayISO}`,
      JSON.stringify(alerts.slice(0, 30)),
    );
  } catch {
    // Ignore storage quota errors.
  }
}

function getMonthBounds(year, monthIndexZero) {
  const start = `${year}-${String(monthIndexZero + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, monthIndexZero + 1, 0).getDate();
  const end = `${year}-${String(monthIndexZero + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { key: `${year}-${String(monthIndexZero + 1).padStart(2, '0')}`, start, end };
}

export function useReligiousData({ userId, isEnabled, todayISO, showToast }) {
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_PRAYER_SETTINGS,
    offsets: { ...DEFAULT_PRAYER_SETTINGS.offsets },
    translationLanguages: [...DEFAULT_PRAYER_SETTINGS.translationLanguages],
  }));
  const [prayerLogsByDate, setPrayerLogsByDate] = useState({});
  const [guidanceLogs, setGuidanceLogs] = useState([]);
  const [onlineTimings, setOnlineTimings] = useState(null);
  const [timingsLoading, setTimingsLoading] = useState(false);
  const [livePrayerAlerts, setLivePrayerAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [monthLoading, setMonthLoading] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const ensuringDateRef = useRef('');
  const loadedMonthsRef = useRef(new Set());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Live 30s ticker for prayer countdowns and exact waqt / masjid alerts
  useEffect(() => {
    if (!userId || !isEnabled) return undefined;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, [userId, isEnabled]);

  // Load persisted live alerts for today
  useEffect(() => {
    if (!userId || !isEnabled) {
      setLivePrayerAlerts([]);
      return;
    }
    setLivePrayerAlerts(readStoredAlerts(userId, todayISO));
  }, [userId, isEnabled, todayISO]);

  // Initial load: settings, recent 90 days of logs, full guidance vault archive
  useEffect(() => {
    if (!userId || !isEnabled) {
      setLoaded(false);
      ensuringDateRef.current = '';
      loadedMonthsRef.current.clear();
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    const startISO = addDaysISO(todayISO, -95);

    Promise.all([
      fetchPrayerSettings(userId).catch(() => DEFAULT_PRAYER_SETTINGS),
      fetchPrayerLogs(userId, startISO, todayISO).catch(() => []),
      fetchDailyGuidanceLogs(userId, 365).catch(() => []),
    ])
      .then(async ([loadedSettings, logs, guidance]) => {
        if (cancelled) return;
        const cleanSettings = sanitizePrayerSettings(loadedSettings);
        setSettings(cleanSettings);
        setPrayerLogsByDate(groupLogsByDate(logs, {}));
        setGuidanceLogs(guidance);
        setLoaded(true);
        setLoading(false);

        // Record current month as loaded
        const curKey = todayISO.slice(0, 7);
        loadedMonthsRef.current.add(curKey);

        if (ensuringDateRef.current === todayISO) return;
        ensuringDateRef.current = todayISO;

        try {
          const { row, isNewlyCreated } = await ensureTodayGuidance(
            userId,
            todayISO,
            guidance,
            cleanSettings.translationLanguages,
          );
          if (cancelled || !row) return;
          setGuidanceLogs((prev) => {
            const others = prev.filter((item) => item.log_date !== row.log_date);
            return [row, ...others].sort((a, b) => b.log_date.localeCompare(a.log_date));
          });
          if (isNewlyCreated) {
            maybeFireBrowserNotification(row, cleanSettings.browserNotifEnabled);
          }
        } catch {
          ensuringDateRef.current = '';
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, isEnabled, todayISO]);

  const liveTodayISO = getLocalDateISO(now);
  const effectiveTodayISO = liveTodayISO || todayISO;
  const onlineTimingsRef = useRef(onlineTimings);
  onlineTimingsRef.current = onlineTimings;

  // Auto-sync official timings daily from Aladhan API when date/location/method/madhab changes
  useEffect(() => {
    if (!userId || !isEnabled || !loaded) return undefined;
    let cancelled = false;
    setTimingsLoading(true);
    fetchAladhanTimings(settings, new Date())
      .then((res) => {
        if (!cancelled) {
          setOnlineTimings(res);
        }
      })
      .finally(() => {
        if (!cancelled) setTimingsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    userId,
    isEnabled,
    loaded,
    effectiveTodayISO,
    settings.latitude,
    settings.longitude,
    settings.calculationMethod,
    settings.madhab,
  ]);

  // Re-check clock and auto-sync when tab resumes focus or comes back online
  useEffect(() => {
    if (!userId || !isEnabled || !loaded) return undefined;

    const handleResumeOrOnline = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const freshNow = new Date();
      setNow(freshNow);
      const currentISO = getLocalDateISO(freshNow);
      const existing = onlineTimingsRef.current;
      if (!existing || existing.dateISO !== currentISO) {
        setTimingsLoading(true);
        fetchAladhanTimings(settingsRef.current, freshNow)
          .then((res) => {
            if (res) setOnlineTimings(res);
          })
          .finally(() => setTimingsLoading(false));
      }
    };

    window.addEventListener('focus', handleResumeOrOnline);
    window.addEventListener('online', handleResumeOrOnline);
    document.addEventListener('visibilitychange', handleResumeOrOnline);
    return () => {
      window.removeEventListener('focus', handleResumeOrOnline);
      window.removeEventListener('online', handleResumeOrOnline);
      document.removeEventListener('visibilitychange', handleResumeOrOnline);
    };
  }, [userId, isEnabled, loaded]);

  // Midnight rollover check for daily guidance
  useEffect(() => {
    if (!userId || !isEnabled || !loaded) return;
    if (ensuringDateRef.current === todayISO) return;
    if (guidanceLogs.some((g) => g.log_date === todayISO)) {
      ensuringDateRef.current = todayISO;
      return;
    }

    ensuringDateRef.current = todayISO;
    ensureTodayGuidance(userId, todayISO, guidanceLogs, settingsRef.current.translationLanguages)
      .then(({ row, isNewlyCreated }) => {
        if (!row) return;
        setGuidanceLogs((prev) => {
          const others = prev.filter((item) => item.log_date !== row.log_date);
          return [row, ...others].sort((a, b) => b.log_date.localeCompare(a.log_date));
        });
        if (isNewlyCreated) {
          maybeFireBrowserNotification(row, settingsRef.current.browserNotifEnabled);
        }
      })
      .catch(() => {
        ensuringDateRef.current = '';
      });
  }, [userId, isEnabled, loaded, todayISO, guidanceLogs]);

  const schedule = useMemo(
    () => (isEnabled ? getDailyPrayerSchedule(settings, now, onlineTimings) : null),
    [isEnabled, settings, now, onlineTimings],
  );

  // Live notification engine: Waqt-start + 10-min pre-Local-Masjid alerts
  useEffect(() => {
    if (!userId || !isEnabled || !loaded || !schedule) return;

    const nowMs = now.getTime();
    const addedAlerts = [];

    for (const prayer of schedule.prayers) {
      // 1. Official waqt started (fire within 25-minute window after start)
      if (settings.waqtStartNotifEnabled) {
        const startMs = prayer.startTime.getTime();
        const alertKey = `waqt_started-${todayISO}-${prayer.id}`;
        const storageKey = `slate-waqt-fired-${userId}-${todayISO}-${prayer.id}`;
        const alreadyFired =
          typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === '1';

        if (!alreadyFired && nowMs >= startMs && nowMs - startMs <= 25 * 60 * 1000) {
          const reminder = pickMotivationalReminder(`${todayISO}-${prayer.id}`);
          const msg = `${prayer.label} has started (${prayer.formattedStart} – ${prayer.formattedEnd}). Please perform your prayer.`;
          const fullMsg = `${msg} ${reminder.text} (${reminder.ref})`;

          addedAlerts.push({
            id: alertKey,
            type: 'waqt_started',
            prayerId: prayer.id,
            message: msg,
            actor_email: `${reminder.text} · ${reminder.ref}`,
            created_at: new Date().toISOString(),
            read_at: null,
          });

          showToast?.({ message: fullMsg });

          if (typeof window !== 'undefined') {
            try {
              window.localStorage.setItem(storageKey, '1');
              if (
                settings.browserNotifEnabled &&
                'Notification' in window &&
                window.Notification.permission === 'granted'
              ) {
                new window.Notification(`${prayer.label} Waqt Started — Slate`, {
                  body: fullMsg,
                  tag: alertKey,
                });
              }
            } catch {
              // Ignore storage/notif errors.
            }
          }
        }
      }

      // 2. Local Masjid custom lead-minute reminder (in-app bell notification only)
      if (settings.masjidNotifEnabled) {
        const lead = Number(prayer.masjidAlertLeadMinutes || settings.masjidAlertLeadMinutes || 10);
        const alertMs = prayer.masjidAlertTime.getTime();
        const masjidMs = prayer.masjidTime.getTime();
        const alertKey = `masjid_reminder-${todayISO}-${prayer.id}`;
        const storageKey = `slate-masjid-fired-${userId}-${todayISO}-${prayer.id}`;
        const alreadyFired =
          typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === '1';

        if (!alreadyFired && nowMs >= alertMs && nowMs < masjidMs) {
          const msg = `${prayer.label} at your local masjid starts in ${lead} ${
            lead === 1 ? 'minute' : 'minutes'
          } (${prayer.formattedMasjidTime}).`;

          addedAlerts.push({
            id: alertKey,
            type: 'masjid_reminder',
            prayerId: prayer.id,
            message: msg,
            actor_email: `Local Masjid Alert · ${lead}m before · ${settings.cityLabel}`,
            created_at: new Date().toISOString(),
            read_at: null,
          });

          if (typeof window !== 'undefined') {
            try {
              window.localStorage.setItem(storageKey, '1');
              if (
                settings.browserNotifEnabled &&
                'Notification' in window &&
                window.Notification.permission === 'granted'
              ) {
                new window.Notification(`Local Masjid: ${prayer.label} in ${lead} min`, {
                  body: msg,
                  tag: alertKey,
                });
              }
            } catch {
              // Ignore storage/notif errors.
            }
          }
        }
      }
    }

    if (addedAlerts.length > 0) {
      setLivePrayerAlerts((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const fresh = addedAlerts.filter((a) => !existingIds.has(a.id));
        if (fresh.length === 0) return prev;
        const next = [...fresh, ...prev].slice(0, 30);
        writeStoredAlerts(userId, todayISO, next);
        return next;
      });
    }
  }, [
    userId,
    isEnabled,
    loaded,
    schedule,
    now,
    todayISO,
    settings.waqtStartNotifEnabled,
    settings.masjidNotifEnabled,
    settings.masjidAlertLeadMinutes,
    settings.browserNotifEnabled,
    settings.cityLabel,
    showToast,
  ]);

  const loadMonthLogs = useCallback(
    async (year, monthIndexZero) => {
      if (!userId || !isEnabled) return;
      const { key, start, end } = getMonthBounds(year, monthIndexZero);
      if (loadedMonthsRef.current.has(key)) return;

      setMonthLoading(true);
      try {
        const rows = await fetchPrayerLogs(userId, start, end);
        loadedMonthsRef.current.add(key);
        setPrayerLogsByDate((prev) => groupLogsByDate(rows, prev));
      } catch {
        // Non-blocking.
      } finally {
        setMonthLoading(false);
      }
    },
    [userId, isEnabled],
  );

  const handleSetPrayerStatus = useCallback(
    async (dateISO, prayerName, statusOrNull, excuseNote = '', rakatsArg = undefined, inJamaatArg = undefined) => {
      if (!userId || !dateISO || !prayerName) return false;

      const prevEntry = prayerLogsByDate[dateISO]?.[prayerName] || null;
      const prevRakats =
        prevEntry && typeof prevEntry === 'object' ? normalizeRakats(prevEntry.rakats) : normalizeRakats(null);
      const prevInJamaat = Boolean(prevEntry && typeof prevEntry === 'object' ? prevEntry.inJamaat : false);
      const nextStatus = statusOrNull || null;
      const cleanNote = nextStatus === 'excused' ? String(excuseNote || '').trim().slice(0, 500) : '';
      const allowDetails = nextStatus === 'on_time' || nextStatus === 'qada';
      const nextRakats = allowDetails
        ? rakatsArg === undefined
          ? prevRakats
          : normalizeRakats(rakatsArg)
        : { fard: null, sunnah: null, nafl: null };
      const nextInJamaat =
        nextStatus === 'on_time'
          ? inJamaatArg === undefined
            ? prevInJamaat
            : Boolean(inJamaatArg)
          : false;

      if (nextStatus === 'excused' && cleanNote.length < 3) {
        showToast?.({
          message: 'Please write a short note explaining why this prayer was excused.',
          variant: 'error',
        });
        return false;
      }

      setPrayerLogsByDate((prev) => {
        const nextDay = { ...(prev[dateISO] || {}) };
        if (nextStatus) {
          nextDay[prayerName] = {
            status: nextStatus,
            excuseNote: cleanNote,
            rakats: nextRakats,
            inJamaat: nextInJamaat,
          };
        } else {
          delete nextDay[prayerName];
        }
        return { ...prev, [dateISO]: nextDay };
      });

      try {
        if (nextStatus) {
          await upsertPrayerLog(userId, dateISO, prayerName, nextStatus, cleanNote, nextRakats, nextInJamaat);
        } else {
          await deletePrayerLog(userId, dateISO, prayerName);
        }
        return true;
      } catch (err) {
        setPrayerLogsByDate((prev) => {
          const nextDay = { ...(prev[dateISO] || {}) };
          if (prevEntry) {
            nextDay[prayerName] = prevEntry;
          } else {
            delete nextDay[prayerName];
          }
          return { ...prev, [dateISO]: nextDay };
        });
        showToast?.({
          message: err?.message || 'Could not save prayer status.',
          variant: 'error',
        });
        return false;
      }
    },
    [userId, prayerLogsByDate, showToast],
  );

  const handleSaveSettings = useCallback(
    async (patch, successMessage = 'Prayer settings saved') => {
      if (!userId) return;
      const merged = sanitizePrayerSettings({
        ...settingsRef.current,
        ...patch,
        offsets: {
          ...settingsRef.current.offsets,
          ...(patch?.offsets || {}),
        },
        translationLanguages: patch?.translationLanguages
          ? sanitizeTranslationLanguages(patch.translationLanguages)
          : settingsRef.current.translationLanguages,
      });
      const prev = settingsRef.current;
      setSettings(merged);
      try {
        const saved = await upsertPrayerSettings(userId, merged);
        setSettings(saved);
        showToast?.({ message: successMessage });
      } catch (err) {
        setSettings(prev);
        showToast?.({
          message: err?.message || 'Could not save prayer settings.',
          variant: 'error',
        });
      }
    },
    [userId, showToast],
  );

  const handleEnsureTranslationsForLog = useCallback(async (log, langCodes = []) => {
    if (!log?.id) return;
    const valid = sanitizeTranslationLanguages(langCodes);
    const missing = valid.filter(
      (code) => !log.ayah_translations?.[code] || !log.hadith_translations?.[code],
    );
    if (missing.length === 0) return;

    const nextAyahTrans = { ...(log.ayah_translations || {}) };
    const nextHadithTrans = { ...(log.hadith_translations || {}) };
    let changed = false;

    for (const code of missing) {
      const fetched = await fetchExtraTranslationForLog(log, code);
      if (fetched.ayahText && !nextAyahTrans[code]) {
        nextAyahTrans[code] = fetched.ayahText;
        changed = true;
      }
      if (fetched.hadithText && !nextHadithTrans[code]) {
        nextHadithTrans[code] = fetched.hadithText;
        changed = true;
      }
    }

    if (!changed) return;

    setGuidanceLogs((prev) =>
      prev.map((item) =>
        item.id === log.id
          ? {
              ...item,
              ayah_translations: nextAyahTrans,
              hadith_translations: nextHadithTrans,
            }
          : item,
      ),
    );

    try {
      await updateGuidanceEntry(log.id, {
        ayah_translations: nextAyahTrans,
        hadith_translations: nextHadithTrans,
      });
    } catch {
      // Cached in state for current view.
    }
  }, []);

  const handleUpdateTranslationLanguages = useCallback(
    async (nextLangs) => {
      const clean = sanitizeTranslationLanguages(nextLangs);
      await handleSaveSettings({ translationLanguages: clean }, 'Translation languages updated');
      const todayRow = guidanceLogs.find((g) => g.log_date === todayISO);
      if (todayRow) {
        handleEnsureTranslationsForLog(todayRow, clean);
      }
    },
    [handleSaveSettings, guidanceLogs, todayISO, handleEnsureTranslationsForLog],
  );

  const handleToggleBookmark = useCallback(
    async (logId, kind) => {
      const field = kind === 'ayah' ? 'ayah_bookmarked' : 'hadith_bookmarked';
      const target = guidanceLogs.find((g) => g.id === logId);
      if (!target) return;
      const nextVal = !target[field];

      setGuidanceLogs((prev) =>
        prev.map((item) => (item.id === logId ? { ...item, [field]: nextVal } : item)),
      );
      try {
        const updated = await updateGuidanceEntry(logId, { [field]: nextVal });
        setGuidanceLogs((prev) => prev.map((item) => (item.id === logId ? updated : item)));
      } catch (err) {
        setGuidanceLogs((prev) =>
          prev.map((item) => (item.id === logId ? { ...item, [field]: !nextVal } : item)),
        );
        showToast?.({
          message: err?.message || 'Could not update bookmark.',
          variant: 'error',
        });
      }
    },
    [guidanceLogs, showToast],
  );

  const handleSaveReflection = useCallback(
    async (logId, kind, text) => {
      const field = kind === 'ayah' ? 'ayah_reflection' : 'hadith_reflection';
      const cleanText = String(text || '').trim().slice(0, 2000);
      const target = guidanceLogs.find((g) => g.id === logId);
      if (!target) return;

      setGuidanceLogs((prev) =>
        prev.map((item) => (item.id === logId ? { ...item, [field]: cleanText } : item)),
      );
      try {
        const updated = await updateGuidanceEntry(logId, { [field]: cleanText });
        setGuidanceLogs((prev) => prev.map((item) => (item.id === logId ? updated : item)));
        showToast?.({ message: 'Reflection note saved to Guidance Vault' });
      } catch (err) {
        setGuidanceLogs((prev) =>
          prev.map((item) => (item.id === logId ? { ...item, [field]: target[field] } : item)),
        );
        showToast?.({
          message: err?.message || 'Could not save reflection.',
          variant: 'error',
        });
      }
    },
    [guidanceLogs, showToast],
  );

  const handleMarkGuidanceRead = useCallback(
    async (idOrLogId) => {
      if (!idOrLogId) return;
      const nowIso = new Date().toISOString();
      if (idOrLogId.startsWith('waqt_started-') || idOrLogId.startsWith('masjid_reminder-')) {
        setLivePrayerAlerts((prev) => {
          const next = prev.map((a) => (a.id === idOrLogId ? { ...a, read_at: a.read_at || nowIso } : a));
          writeStoredAlerts(userId, todayISO, next);
          return next;
        });
        return;
      }

      setGuidanceLogs((prev) =>
        prev.map((item) =>
          item.id === idOrLogId ? { ...item, read_at: item.read_at || nowIso } : item,
        ),
      );
      try {
        await updateGuidanceEntry(idOrLogId, { read_at: nowIso });
      } catch {
        // Non-blocking.
      }
    },
    [userId, todayISO],
  );

  const handleMarkAllGuidanceRead = useCallback(async () => {
    if (!userId || !isEnabled) return;
    const nowIso = new Date().toISOString();
    setLivePrayerAlerts((prev) => {
      const next = prev.map((a) => ({ ...a, read_at: a.read_at || nowIso }));
      writeStoredAlerts(userId, todayISO, next);
      return next;
    });
    setGuidanceLogs((prev) => prev.map((item) => ({ ...item, read_at: item.read_at || nowIso })));
    try {
      await markAllGuidanceRead(userId);
    } catch {
      // Non-blocking.
    }
  }, [userId, isEnabled, todayISO]);

  const midnightCountdown = useMemo(
    () => (isEnabled ? getMidnightCountdown(now) : ''),
    [isEnabled, now],
  );

  const todayLogs = useMemo(
    () => prayerLogsByDate[todayISO] || {},
    [prayerLogsByDate, todayISO],
  );

  const { completedCount, onTimeCount, todayTotalRakats, todayJamaatCount } = useMemo(() => {
    let completed = 0;
    let onTime = 0;
    let rakatsSum = 0;
    let jamaatCount = 0;
    for (const entry of Object.values(todayLogs)) {
      const status = typeof entry === 'string' ? entry : entry?.status;
      if (status === 'on_time') {
        completed += 1;
        onTime += 1;
        rakatsSum += getTotalRakats(entry?.rakats);
        if (entry?.inJamaat) jamaatCount += 1;
      } else if (status === 'qada') {
        completed += 1;
        rakatsSum += getTotalRakats(entry?.rakats);
      } else if (status === 'excused') {
        completed += 1;
      }
    }
    return {
      completedCount: completed,
      onTimeCount: onTime,
      todayTotalRakats: rakatsSum,
      todayJamaatCount: jamaatCount,
    };
  }, [todayLogs]);

  const todayGuidance = useMemo(
    () => guidanceLogs.find((g) => g.log_date === todayISO) || null,
    [guidanceLogs, todayISO],
  );

  const guidanceNotifications = useMemo(() => {
    if (!isEnabled) return [];
    const guidanceItems = settings.dailyGuidanceNotif
      ? guidanceLogs.slice(0, 7).map((row) => ({
          id: `guidance-${row.id}`,
          guidanceLogId: row.id,
          log_date: row.log_date,
          type: 'daily_guidance',
          message: `Daily Guidance: ${row.ayah_surah || 'Quranic Ayah'} & ${row.hadith_collection || 'Sahih Hadith'}`,
          actor_email: row.log_date === todayISO ? "Today's Ayah & Sahih Hadith" : row.log_date,
          created_at: row.notified_at || row.created_at,
          read_at: row.read_at,
        }))
      : [];
    return [...livePrayerAlerts, ...guidanceItems].sort(
      (a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0),
    );
  }, [isEnabled, settings.dailyGuidanceNotif, guidanceLogs, livePrayerAlerts, todayISO]);

  const summary = useMemo(
    () =>
      isEnabled
        ? {
            completedCount,
            onTimeCount,
            todayTotalRakats,
            todayJamaatCount,
            nextPrayer: schedule?.nextPrayer || null,
            countdownText: schedule?.countdownText || '',
            hijriDate: schedule?.hijriDate || '',
            vaultCount: guidanceLogs.length,
            hasUnreadGuidance: Boolean(todayGuidance && !todayGuidance.read_at),
          }
        : null,
    [isEnabled, completedCount, onTimeCount, todayTotalRakats, todayJamaatCount, schedule, guidanceLogs.length, todayGuidance],
  );

  return {
    loading,
    loaded,
    timingsLoading,
    monthLoading,
    settings,
    prayerLogsByDate,
    guidanceLogs,
    schedule,
    midnightCountdown,
    todayLogs,
    completedCount,
    onTimeCount,
    todayTotalRakats,
    todayJamaatCount,
    todayGuidance,
    guidanceNotifications,
    religiousNotifications: guidanceNotifications,
    summary,
    loadMonthLogs,
    handleSetPrayerStatus,
    handleSaveSettings,
    handleUpdateTranslationLanguages,
    handleEnsureTranslationsForLog,
    handleToggleBookmark,
    handleSaveReflection,
    handleMarkGuidanceRead,
    handleMarkAllGuidanceRead,
  };
}
