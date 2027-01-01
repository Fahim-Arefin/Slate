import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { addDaysISO } from '../../utils/dates';
import {
  ensureTodayGuidance,
  fetchExtraTranslationForLog,
  maybeFireBrowserNotification,
} from './dailyGuidanceService';
import {
  DEFAULT_PRAYER_SETTINGS,
  PRAYER_LIST,
  fetchAladhanTimings,
  formatFriendlyDate,
  getDailyPrayerSchedule,
  getLocalDateISO,
  getMidnightCountdown,
  getTotalRakats,
  isFridayISO,
  isPrayerMarkable,
  normalizeRakats,
  pickMotivationalReminder,
  sanitizePrayerSettings,
  sanitizeTranslationLanguages,
} from './prayerTimes';
import {
  deletePrayerLog,
  fetchDailyGuidanceLogs,
  fetchGuidanceLogsForMonth,
  fetchPrayerLogs,
  fetchPrayerSettings,
  markAllGuidanceRead,
  updateGuidanceEntry,
  upsertPrayerLog,
  upsertPrayerSettings,
} from './religiousApi';

const ALERTS_STORAGE_PREFIX = 'slate-prayer-alerts-';
const GUIDANCE_PAGE_SIZE = 45;
const MAX_CONCURRENT_TRANSLATION_FETCHES = 2;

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
          witr: row.rakat_witr,
        }),
        inJamaat: Boolean(row.in_jamaat),
      },
    };
  }
  return map;
}

function mergeGuidanceRows(prevRows, incomingRows) {
  const byId = new Map();
  for (const r of prevRows || []) {
    if (r?.id) byId.set(r.id, r);
    else if (r?.log_date) byId.set(`date:${r.log_date}`, r);
  }
  for (const r of incomingRows || []) {
    if (!r) continue;
    if (r.id) byId.set(r.id, r);
    else if (r.log_date) byId.set(`date:${r.log_date}`, r);
  }
  return Array.from(byId.values()).sort((a, b) =>
    String(b.log_date || '').localeCompare(String(a.log_date || '')),
  );
}

function readStoredAlerts(userId, dateISO) {
  if (!userId || !dateISO || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${ALERTS_STORAGE_PREFIX}${userId}-${dateISO}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredAlerts(userId, dateISO, alerts) {
  if (!userId || !dateISO || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${ALERTS_STORAGE_PREFIX}${userId}-${dateISO}`,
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

export function useReligiousData({ userId, isEnabled, showToast }) {
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_PRAYER_SETTINGS,
    offsets: {
      ...DEFAULT_PRAYER_SETTINGS.offsets,
      masjidModes: { ...DEFAULT_PRAYER_SETTINGS.offsets.masjidModes },
      fixedTimes: { ...DEFAULT_PRAYER_SETTINGS.offsets.fixedTimes },
    },
    translationLanguages: [...DEFAULT_PRAYER_SETTINGS.translationLanguages],
  }));
  const [prayerLogsByDate, setPrayerLogsByDate] = useState({});
  const [guidanceLogs, setGuidanceLogs] = useState([]);
  const [hasMoreGuidance, setHasMoreGuidance] = useState(false);
  const [loadingMoreGuidance, setLoadingMoreGuidance] = useState(false);
  const [onlineTimings, setOnlineTimings] = useState(null);
  const [timingsLoading, setTimingsLoading] = useState(false);
  const [livePrayerAlerts, setLivePrayerAlerts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [monthLoading, setMonthLoading] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Single source of truth for "today" across prayer logs, guidance, and alert storage keys
  const effectiveTodayISO = getLocalDateISO(now);

  const ensuringDateRef = useRef('');
  const loadedMonthsRef = useRef(new Set());
  const loadedGuidanceMonthsRef = useRef(new Set());
  const settingsRef = useRef(settings);
  const prayerLogsRef = useRef(prayerLogsByDate);
  const guidanceLogsRef = useRef(guidanceLogs);
  const onlineTimingsRef = useRef(onlineTimings);
  const scheduleRef = useRef(null);
  const translationQueueRef = useRef([]);
  const translationInFlightRef = useRef(new Set());
  const translationActiveCountRef = useRef(0);
  const initialBootDoneRef = useRef('');

  settingsRef.current = settings;
  prayerLogsRef.current = prayerLogsByDate;
  guidanceLogsRef.current = guidanceLogs;
  onlineTimingsRef.current = onlineTimings;

  // Live 30s ticker for prayer countdowns (isolated inside ReligiousProvider)
  useEffect(() => {
    if (!userId || !isEnabled) return undefined;
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, [userId, isEnabled]);

  // Load persisted live alerts for current day
  useEffect(() => {
    if (!userId || !isEnabled) {
      setLivePrayerAlerts([]);
      return;
    }
    setLivePrayerAlerts(readStoredAlerts(userId, effectiveTodayISO));
  }, [userId, isEnabled, effectiveTodayISO]);

  // Initial load: uses Promise.allSettled so transient errors NEVER wipe real state with defaults
  useEffect(() => {
    if (!userId || !isEnabled) {
      setLoaded(false);
      ensuringDateRef.current = '';
      loadedMonthsRef.current.clear();
      loadedGuidanceMonthsRef.current.clear();
      initialBootDoneRef.current = '';
      return undefined;
    }

    let cancelled = false;
    const isInitialForUser = initialBootDoneRef.current !== userId;
    if (isInitialForUser) setLoading(true);
    const startISO = addDaysISO(effectiveTodayISO, -95);

    Promise.allSettled([
      fetchPrayerSettings(userId),
      fetchPrayerLogs(userId, startISO, effectiveTodayISO),
      fetchDailyGuidanceLogs(userId, GUIDANCE_PAGE_SIZE),
    ])
      .then(async ([settingsRes, logsRes, guidanceRes]) => {
        if (cancelled) return;

        let activeSettings = settingsRef.current;
        if (settingsRes.status === 'fulfilled' && settingsRes.value) {
          activeSettings = sanitizePrayerSettings(settingsRes.value);
          setSettings(activeSettings);
        }

        if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value)) {
          // Merge into existing map so previously loaded older months are never wiped on midnight rollover
          setPrayerLogsByDate((prev) => groupLogsByDate(logsRes.value, prev));
          loadedMonthsRef.current.add(effectiveTodayISO.slice(0, 7));
        }

        let activeGuidance = guidanceLogsRef.current;
        if (guidanceRes.status === 'fulfilled' && Array.isArray(guidanceRes.value)) {
          const rows = guidanceRes.value;
          activeGuidance = mergeGuidanceRows(isInitialForUser ? [] : guidanceLogsRef.current, rows);
          setGuidanceLogs(activeGuidance);
          if (isInitialForUser) {
            setHasMoreGuidance(rows.length >= GUIDANCE_PAGE_SIZE);
          }
          loadedGuidanceMonthsRef.current.add(effectiveTodayISO.slice(0, 7));
        }

        if (isInitialForUser) {
          initialBootDoneRef.current = userId;
        }
        setLoaded(true);
        setLoading(false);

        if (ensuringDateRef.current === effectiveTodayISO) return;
        // Only auto-create today's guidance if the guidance fetch actually succeeded
        if (guidanceRes.status !== 'fulfilled') return;
        ensuringDateRef.current = effectiveTodayISO;

        try {
          const { row, isNewlyCreated } = await ensureTodayGuidance(
            userId,
            effectiveTodayISO,
            activeGuidance,
            activeSettings.translationLanguages,
          );
          if (cancelled || !row) return;
          setGuidanceLogs((prev) => mergeGuidanceRows(prev, [row]));
          if (isNewlyCreated) {
            maybeFireBrowserNotification(row, activeSettings.browserNotifEnabled, userId);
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
  }, [userId, isEnabled, effectiveTodayISO]);

  // Supabase Realtime sync for multi-device consistency (prayer_logs, settings, guidance)
  useEffect(() => {
    if (!userId || !isEnabled || !supabase) return undefined;

    const channel = supabase
      .channel(`religious-sync-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'prayer_logs', filter: `user_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old;
            if (!oldRow?.log_date || !oldRow?.prayer_name) return;
            setPrayerLogsByDate((prev) => {
              const day = prev[oldRow.log_date];
              if (!day || !(oldRow.prayer_name in day)) return prev;
              const nextDay = { ...day };
              delete nextDay[oldRow.prayer_name];
              return { ...prev, [oldRow.log_date]: nextDay };
            });
          } else if (payload.new?.log_date && payload.new?.prayer_name) {
            setPrayerLogsByDate((prev) => groupLogsByDate([payload.new], prev));
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_prayer_settings', filter: `user_id=eq.${userId}` },
        (payload) => {
          if (payload.new) {
            setSettings(sanitizePrayerSettings(payload.new));
          }
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'daily_guidance_logs', filter: `user_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === 'DELETE' && payload.old?.id) {
            setGuidanceLogs((prev) => prev.filter((item) => item.id !== payload.old.id));
          } else if (payload.new?.id) {
            setGuidanceLogs((prev) => mergeGuidanceRows(prev, [payload.new]));
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, isEnabled]);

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

  const schedule = useMemo(
    () => (isEnabled ? getDailyPrayerSchedule(settings, now, onlineTimings) : null),
    [isEnabled, settings, now, onlineTimings],
  );
  scheduleRef.current = schedule;

  // Exact setTimeout trigger for the next upcoming waqt-start or masjid alert (zero 30s drift)
  useEffect(() => {
    if (!userId || !isEnabled || !loaded || !schedule) return undefined;
    const nowMs = Date.now();
    let soonestMs = Infinity;

    for (const p of schedule.prayers) {
      if (settings.waqtStartNotifEnabled) {
        const sMs = p.startTime.getTime();
        if (sMs > nowMs && sMs < soonestMs) soonestMs = sMs;
      }
      if (settings.masjidNotifEnabled) {
        const aMs = p.masjidAlertTime.getTime();
        if (aMs > nowMs && aMs < soonestMs) soonestMs = aMs;
      }
    }

    if (!Number.isFinite(soonestMs)) return undefined;
    const delay = Math.min(Math.max(1000, soonestMs - nowMs + 500), 60 * 60 * 1000);
    const id = setTimeout(() => setNow(new Date()), delay);
    return () => clearTimeout(id);
  }, [userId, isEnabled, loaded, schedule, settings.waqtStartNotifEnabled, settings.masjidNotifEnabled]);

  // Live notification engine: Waqt-start + custom lead-minute Local Masjid alerts
  useEffect(() => {
    if (!userId || !isEnabled || !loaded || !schedule) return;

    const nowMs = now.getTime();
    const addedAlerts = [];

    for (const prayer of schedule.prayers) {
      if (settings.waqtStartNotifEnabled) {
        const startMs = prayer.startTime.getTime();
        const alertKey = `waqt_started-${effectiveTodayISO}-${prayer.id}`;
        const storageKey = `slate-waqt-fired-${userId}-${effectiveTodayISO}-${prayer.id}`;
        const alreadyFired =
          typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === '1';

        if (!alreadyFired && nowMs >= startMs && nowMs - startMs <= 25 * 60 * 1000) {
          const reminder = pickMotivationalReminder(`${effectiveTodayISO}-${prayer.id}`);
          const displayLabel = prayer.displayLabel || prayer.label;
          const msg = `${displayLabel} has started (${prayer.formattedStart} – ${prayer.formattedEnd}${prayer.isNextDayEnd ? ' next day' : ''}). Please perform your prayer.`;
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
                new window.Notification(`${displayLabel} Waqt Started — Slate`, {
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

      if (settings.masjidNotifEnabled) {
        const lead = Number(prayer.masjidAlertLeadMinutes || settings.masjidAlertLeadMinutes || 10);
        const alertMs = prayer.masjidAlertTime.getTime();
        const masjidMs = prayer.masjidTime.getTime();
        const alertKey = `masjid_reminder-${effectiveTodayISO}-${prayer.id}`;
        const storageKey = `slate-masjid-fired-${userId}-${effectiveTodayISO}-${prayer.id}`;
        const alreadyFired =
          typeof window !== 'undefined' && window.localStorage.getItem(storageKey) === '1';

        if (!alreadyFired && nowMs >= alertMs && nowMs < masjidMs) {
          const displayLabel = prayer.displayLabel || prayer.label;
          const msg = `${displayLabel} at your local masjid starts in ${lead} ${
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
                new window.Notification(`Local Masjid: ${displayLabel} in ${lead} min`, {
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
        writeStoredAlerts(userId, effectiveTodayISO, next);
        return next;
      });
    }
  }, [
    userId,
    isEnabled,
    loaded,
    schedule,
    now,
    effectiveTodayISO,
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

  const loadMoreGuidance = useCallback(async () => {
    if (!userId || !isEnabled || loadingMoreGuidance || !hasMoreGuidance) return;
    const current = guidanceLogsRef.current;
    const oldest = current[current.length - 1];
    if (!oldest?.log_date) return;

    setLoadingMoreGuidance(true);
    try {
      const older = await fetchDailyGuidanceLogs(userId, GUIDANCE_PAGE_SIZE, oldest.log_date);
      setGuidanceLogs((prev) => mergeGuidanceRows(prev, older));
      setHasMoreGuidance(older.length >= GUIDANCE_PAGE_SIZE);
    } catch {
      showToast?.({ message: 'Could not load older entries.', variant: 'error' });
    } finally {
      setLoadingMoreGuidance(false);
    }
  }, [userId, isEnabled, loadingMoreGuidance, hasMoreGuidance, showToast]);

  const loadGuidanceMonth = useCallback(
    async (year, monthIndexZero) => {
      if (!userId || !isEnabled) return;
      const key = `${year}-${String(monthIndexZero + 1).padStart(2, '0')}`;
      if (loadedGuidanceMonthsRef.current.has(key)) return;
      try {
        const rows = await fetchGuidanceLogsForMonth(userId, year, monthIndexZero);
        loadedGuidanceMonthsRef.current.add(key);
        if (rows.length > 0) {
          setGuidanceLogs((prev) => mergeGuidanceRows(prev, rows));
        }
      } catch {
        // Non-blocking.
      }
    },
    [userId, isEnabled],
  );

  const handleSetPrayerStatus = useCallback(
    async (dateISO, prayerName, statusOrNull, excuseNote = '', rakatsArg = undefined, inJamaatArg = undefined) => {
      if (!userId || !dateISO || !prayerName) return false;

      const nextStatus = statusOrNull || null;
      if (
        nextStatus !== null &&
        !isPrayerMarkable(dateISO, prayerName, effectiveTodayISO, scheduleRef.current)
      ) {
        showToast?.({
          message: 'You can only mark a prayer once its waqt has started.',
        });
        return false;
      }

      // Always read from latest ref to prevent stale-closure clobbering/rollbacks
      const prevEntry = prayerLogsRef.current[dateISO]?.[prayerName] || null;
      const prevRakats =
        prevEntry && typeof prevEntry === 'object' ? normalizeRakats(prevEntry.rakats) : normalizeRakats(null);
      const prevInJamaat = Boolean(prevEntry && typeof prevEntry === 'object' ? prevEntry.inJamaat : false);
      const cleanNote = nextStatus === 'excused' ? String(excuseNote || '').trim().slice(0, 500) : '';
      const allowDetails = nextStatus === 'on_time' || nextStatus === 'qada';
      const nextRakats = allowDetails
        ? rakatsArg === undefined
          ? prevRakats
          : normalizeRakats(rakatsArg)
        : { fard: null, sunnah: null, nafl: null, witr: null };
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
    [userId, effectiveTodayISO, showToast],
  );

  // Returns boolean so callers only clear drafts / leave view when save succeeds!
  const handleSaveSettings = useCallback(
    async (patch, successMessage = 'Prayer settings saved') => {
      if (!userId) return false;
      const prevOffsets = settingsRef.current.offsets || {};
      const patchOffsets = patch?.offsets || {};
      const merged = sanitizePrayerSettings({
        ...settingsRef.current,
        ...patch,
        offsets: {
          ...prevOffsets,
          ...patchOffsets,
          masjidModes: {
            ...(prevOffsets.masjidModes || {}),
            ...(patchOffsets.masjidModes || {}),
          },
          fixedTimes: {
            ...(prevOffsets.fixedTimes || {}),
            ...(patchOffsets.fixedTimes || {}),
          },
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
        return true;
      } catch (err) {
        setSettings(prev);
        showToast?.({
          message: err?.message || 'Could not save prayer settings.',
          variant: 'error',
        });
        return false;
      }
    },
    [userId, effectiveTodayISO, showToast],
  );

  const pumpTranslationQueue = useCallback(() => {
    while (
      translationActiveCountRef.current < MAX_CONCURRENT_TRANSLATION_FETCHES &&
      translationQueueRef.current.length > 0
    ) {
      const task = translationQueueRef.current.shift();
      translationActiveCountRef.current += 1;
      task()
        .catch(() => {})
        .finally(() => {
          translationActiveCountRef.current -= 1;
          pumpTranslationQueue();
        });
    }
  }, []);

  const handleEnsureTranslationsForLog = useCallback(
    (log, langCodes = []) => {
      if (!log?.id) return;
      const valid = sanitizeTranslationLanguages(langCodes);
      const missing = valid.filter(
        (code) => !log.ayah_translations?.[code] || !log.hadith_translations?.[code],
      );
      if (missing.length === 0) return;

      const jobKey = `${log.id}:${missing.sort().join(',')}`;
      if (translationInFlightRef.current.has(jobKey)) return;
      translationInFlightRef.current.add(jobKey);

      translationQueueRef.current.push(async () => {
        try {
          const latest = guidanceLogsRef.current.find((g) => g.id === log.id) || log;
          const nextAyahTrans = { ...(latest.ayah_translations || {}) };
          const nextHadithTrans = { ...(latest.hadith_translations || {}) };
          let changed = false;

          for (const code of missing) {
            if (nextAyahTrans[code] && nextHadithTrans[code]) continue;
            const fetched = await fetchExtraTranslationForLog(latest, code);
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

          await updateGuidanceEntry(log.id, {
            ayah_translations: nextAyahTrans,
            hadith_translations: nextHadithTrans,
          });
        } catch {
          // Keep cached in state for current view.
        } finally {
          translationInFlightRef.current.delete(jobKey);
        }
      });

      pumpTranslationQueue();
    },
    [pumpTranslationQueue],
  );

  const handleUpdateTranslationLanguages = useCallback(
    async (nextLangs) => {
      const clean = sanitizeTranslationLanguages(nextLangs);
      await handleSaveSettings({ translationLanguages: clean }, 'Translation languages updated');
      const todayRow = guidanceLogsRef.current.find((g) => g.log_date === effectiveTodayISO);
      if (todayRow) {
        handleEnsureTranslationsForLog(todayRow, clean);
      }
    },
    [handleSaveSettings, effectiveTodayISO, handleEnsureTranslationsForLog],
  );

  const handleToggleBookmark = useCallback(
    async (logId, kind) => {
      const field = kind === 'ayah' ? 'ayah_bookmarked' : 'hadith_bookmarked';
      const target = guidanceLogsRef.current.find((g) => g.id === logId);
      if (!target) return;
      const prevVal = Boolean(target[field]);
      const nextVal = !prevVal;

      setGuidanceLogs((prev) =>
        prev.map((item) => (item.id === logId ? { ...item, [field]: nextVal } : item)),
      );
      try {
        const updated = await updateGuidanceEntry(logId, { [field]: nextVal });
        setGuidanceLogs((prev) => prev.map((item) => (item.id === logId ? updated : item)));
      } catch (err) {
        setGuidanceLogs((prev) =>
          prev.map((item) => (item.id === logId ? { ...item, [field]: prevVal } : item)),
        );
        showToast?.({
          message: err?.message || 'Could not update bookmark.',
          variant: 'error',
        });
      }
    },
    [showToast],
  );

  const handleSaveReflection = useCallback(
    async (logId, kind, text) => {
      const field = kind === 'ayah' ? 'ayah_reflection' : 'hadith_reflection';
      const cleanText = String(text || '').trim().slice(0, 2000);
      const target = guidanceLogsRef.current.find((g) => g.id === logId);
      if (!target) return;
      const prevText = target[field] || '';

      setGuidanceLogs((prev) =>
        prev.map((item) => (item.id === logId ? { ...item, [field]: cleanText } : item)),
      );
      try {
        const updated = await updateGuidanceEntry(logId, { [field]: cleanText });
        setGuidanceLogs((prev) => prev.map((item) => (item.id === logId ? updated : item)));
        showToast?.({ message: 'Reflection note saved to Guidance Vault' });
      } catch (err) {
        setGuidanceLogs((prev) =>
          prev.map((item) => (item.id === logId ? { ...item, [field]: prevText } : item)),
        );
        showToast?.({
          message: err?.message || 'Could not save reflection.',
          variant: 'error',
        });
      }
    },
    [showToast],
  );

  const handleMarkGuidanceRead = useCallback(
    async (idOrLogId) => {
      if (!idOrLogId) return;
      const nowIso = new Date().toISOString();
      if (idOrLogId.startsWith('waqt_started-') || idOrLogId.startsWith('masjid_reminder-')) {
        setLivePrayerAlerts((prev) => {
          const next = prev.map((a) => (a.id === idOrLogId ? { ...a, read_at: a.read_at || nowIso } : a));
          writeStoredAlerts(userId, effectiveTodayISO, next);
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
    [userId, effectiveTodayISO],
  );

  const handleMarkAllGuidanceRead = useCallback(async () => {
    if (!userId || !isEnabled) return;
    const nowIso = new Date().toISOString();
    setLivePrayerAlerts((prev) => {
      const next = prev.map((a) => ({ ...a, read_at: a.read_at || nowIso }));
      writeStoredAlerts(userId, effectiveTodayISO, next);
      return next;
    });
    setGuidanceLogs((prev) => prev.map((item) => ({ ...item, read_at: item.read_at || nowIso })));
    try {
      await markAllGuidanceRead(userId);
    } catch {
      // Non-blocking.
    }
  }, [userId, isEnabled, effectiveTodayISO]);

  const midnightCountdown = useMemo(
    () => (isEnabled ? getMidnightCountdown(now) : ''),
    [isEnabled, now],
  );

  const todayLogs = useMemo(
    () => prayerLogsByDate[effectiveTodayISO] || {},
    [prayerLogsByDate, effectiveTodayISO],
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

  // Qada Make-Up Queue: all prayers explicitly marked 'missed' across ALL loaded dates
  const missedBacklog = useMemo(() => {
    if (!isEnabled || !loaded) return [];
    const items = [];
    const dates = Object.keys(prayerLogsByDate || {})
      .filter((d) => d <= effectiveTodayISO)
      .sort((a, b) => b.localeCompare(a));
    for (const d of dates) {
      const dayLogs = prayerLogsByDate[d] || {};
      const friday = isFridayISO(d);
      for (const p of PRAYER_LIST) {
        const entry = dayLogs[p.id];
        const status = typeof entry === 'string' ? entry : entry?.status || null;
        if (status === 'missed') {
          const isJumuah = friday && p.id === 'dhuhr';
          items.push({
            dateISO: d,
            prayerId: p.id,
            isJumuah,
            label: isJumuah ? "Jumu'ah" : p.label,
            arabic: isJumuah ? 'الجمعة' : p.arabic,
            status: 'missed',
          });
        }
      }
    }
    return items;
  }, [isEnabled, loaded, prayerLogsByDate, effectiveTodayISO]);

  const todayGuidance = useMemo(
    () => guidanceLogs.find((g) => g.log_date === effectiveTodayISO) || null,
    [guidanceLogs, effectiveTodayISO],
  );

  const guidanceNotifications = useMemo(() => {
    if (!isEnabled) return [];
    const guidanceItems = settings.dailyGuidanceNotif
      ? guidanceLogs.slice(0, 7).map((row) => ({
          id: `guidance-${row.id}`,
          guidanceLogId: row.id,
          log_date: row.log_date,
          isToday: row.log_date === effectiveTodayISO,
          type: 'daily_guidance',
          message: `Daily Guidance: ${row.ayah_surah || 'Quranic Ayah'} & ${row.hadith_collection || 'Sahih Hadith'}`,
          actor_email:
            row.log_date === effectiveTodayISO
              ? "Today's Ayah & Sahih Hadith"
              : formatFriendlyDate(row.log_date),
          created_at: row.notified_at || row.created_at,
          read_at: row.read_at,
        }))
      : [];
    return [...livePrayerAlerts, ...guidanceItems].sort(
      (a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0),
    );
  }, [isEnabled, settings.dailyGuidanceNotif, guidanceLogs, livePrayerAlerts, effectiveTodayISO]);

  const summary = useMemo(
    () =>
      isEnabled
        ? {
            completedCount,
            onTimeCount,
            todayTotalRakats,
            todayJamaatCount,
            currentPrayer: schedule?.currentPrayer || null,
            nextPrayer: schedule?.nextPrayer || null,
            countdownText: schedule?.countdownText || '',
            hijriDate: schedule?.hijriDate || '',
            vaultCount: guidanceLogs.length,
            missedCount: missedBacklog.length,
            hasUnreadGuidance: Boolean(todayGuidance && !todayGuidance.read_at),
          }
        : null,
    [
      isEnabled,
      completedCount,
      onTimeCount,
      todayTotalRakats,
      todayJamaatCount,
      schedule,
      guidanceLogs.length,
      missedBacklog.length,
      todayGuidance,
    ],
  );

  return {
    userId,
    todayISO: effectiveTodayISO,
    loading,
    loaded,
    timingsLoading,
    monthLoading,
    settings,
    prayerLogsByDate,
    guidanceLogs,
    hasMoreGuidance,
    loadingMoreGuidance,
    missedBacklog,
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
    loadMoreGuidance,
    loadGuidanceMonth,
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
