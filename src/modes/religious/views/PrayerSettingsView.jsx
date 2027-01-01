import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Clock,
  LocateFixed,
  Lock,
  MapPin,
  Search,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import CustomSelect from '../../../components/CustomSelect';
import TimePickerInput from '../components/TimePickerInput';
import NumericStepper from '../NumericStepper';
import {
  CALCULATION_METHODS,
  CITY_PRESETS,
  PRAYER_LIST,
  clampLeadMinutes,
  formatHHMM12Hour,
  formatOffsetHuman,
  getCalculationMethodLabel,
  getDailyPrayerSchedule,
  reverseGeocodeCity,
  searchCities,
} from '../prayerTimes';
import {
  LEAD_MINUTE_PRESETS,
  clearSettingsDraft,
  formatSyncTime,
  readSettingsDraft,
  scrollIntoViewAsync,
  writeSettingsDraft,
} from '../utils/formatters';

function buildLocSnapshot(settings) {
  return {
    cityLabel: settings.cityLabel,
    latitude: settings.latitude,
    longitude: settings.longitude,
    calculationMethod: settings.calculationMethod,
    madhab: settings.madhab,
    showFocusStrip: Boolean(settings.showFocusStrip),
    dailyGuidanceNotif: Boolean(settings.dailyGuidanceNotif),
    browserNotifEnabled: Boolean(settings.browserNotifEnabled),
  };
}

function buildMasjidSnapshot(settings) {
  const o = settings.offsets || {};
  return {
    fajr: Number(o.fajr) || 0,
    dhuhr: Number(o.dhuhr) || 0,
    asr: Number(o.asr) || 0,
    maghrib: Number(o.maghrib) || 0,
    isha: Number(o.isha) || 0,
    masjidModes: {
      fajr: o.masjidModes?.fajr === 'fixed' ? 'fixed' : 'offset',
      dhuhr: o.masjidModes?.dhuhr === 'fixed' ? 'fixed' : 'offset',
      asr: o.masjidModes?.asr === 'fixed' ? 'fixed' : 'offset',
      maghrib: o.masjidModes?.maghrib === 'fixed' ? 'fixed' : 'offset',
      isha: o.masjidModes?.isha === 'fixed' ? 'fixed' : 'offset',
    },
    fixedTimes: {
      fajr: o.fixedTimes?.fajr || '',
      dhuhr: o.fixedTimes?.dhuhr || '',
      asr: o.fixedTimes?.asr || '',
      maghrib: o.fixedTimes?.maghrib || '',
      isha: o.fixedTimes?.isha || '',
    },
    jumuahTime: o.jumuahTime || '',
  };
}

export default function PrayerSettingsView({
  userId,
  settings,
  schedule,
  timingsLoading = false,
  onSaveSettings,
  onSettingsGuardRef,
  focusSection = null,
  onClearFocusSection,
  showToast,
}) {
  const [locDraft, setLocDraft] = useState(() => buildLocSnapshot(settings));
  const [waqtNotifEnabled, setWaqtNotifEnabled] = useState(() => Boolean(settings.waqtStartNotifEnabled));
  const [masjidDraft, setMasjidDraft] = useState(() => buildMasjidSnapshot(settings));
  const [masjidNotifEnabled, setMasjidNotifEnabled] = useState(() => Boolean(settings.masjidNotifEnabled));
  const [leadMinutesDraft, setLeadMinutesDraft] = useState(() =>
    clampLeadMinutes(settings.masjidAlertLeadMinutes),
  );
  const [locating, setLocating] = useState(false);
  const [savingPanel, setSavingPanel] = useState(null);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);
  const [masjidHighlight, setMasjidHighlight] = useState(false);

  // City autocomplete state
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [showCityDropdown, setShowCityDropdown] = useState(false);

  const masjidPanelRef = useRef(null);
  const masjidHeadingRef = useRef(null);
  const draftHydratedRef = useRef(false);

  // Compute independent per-panel dirty flags
  const serverLoc = useMemo(() => buildLocSnapshot(settings), [settings]);
  const serverMasjid = useMemo(() => buildMasjidSnapshot(settings), [settings]);

  const isLocDirty = JSON.stringify(locDraft) !== JSON.stringify(serverLoc);
  const isOfficialDirty = waqtNotifEnabled !== Boolean(settings.waqtStartNotifEnabled);
  const isMasjidDirty =
    JSON.stringify(masjidDraft) !== JSON.stringify(serverMasjid) ||
    masjidNotifEnabled !== Boolean(settings.masjidNotifEnabled) ||
    leadMinutesDraft !== clampLeadMinutes(settings.masjidAlertLeadMinutes);

  const anyDirty = isLocDirty || isOfficialDirty || isMasjidDirty;

  // Refs for per-panel dirty check so saving Panel 3 NEVER wipes unsaved edits in Panel 1!
  const dirtyRef = useRef({ loc: false, official: false, masjid: false });
  dirtyRef.current = { loc: isLocDirty, official: isOfficialDirty, masjid: isMasjidDirty };

  // Restore local draft once on mount
  useEffect(() => {
    if (!userId || draftHydratedRef.current) return;
    draftHydratedRef.current = true;
    const saved = readSettingsDraft(userId);
    if (!saved) return;
    let restored = false;
    if (saved.locDraft) {
      setLocDraft((prev) => ({ ...prev, ...saved.locDraft }));
      restored = true;
    }
    if (typeof saved.waqtNotifEnabled === 'boolean') {
      setWaqtNotifEnabled(saved.waqtNotifEnabled);
      restored = true;
    }
    if (saved.masjidDraft) {
      setMasjidDraft((prev) => ({ ...prev, ...saved.masjidDraft }));
      restored = true;
    }
    if (typeof saved.masjidNotifEnabled === 'boolean') {
      setMasjidNotifEnabled(saved.masjidNotifEnabled);
      restored = true;
    }
    if (saved.leadMinutesDraft !== undefined) {
      setLeadMinutesDraft(clampLeadMinutes(saved.leadMinutesDraft));
      restored = true;
    }
    if (restored) setRestoredFromDraft(true);
  }, [userId]);

  // Sync ONLY clean (non-dirty) panels when server `settings` updates
  useEffect(() => {
    if (!dirtyRef.current.loc) setLocDraft(buildLocSnapshot(settings));
    if (!dirtyRef.current.official) setWaqtNotifEnabled(Boolean(settings.waqtStartNotifEnabled));
    if (!dirtyRef.current.masjid) {
      setMasjidDraft(buildMasjidSnapshot(settings));
      setMasjidNotifEnabled(Boolean(settings.masjidNotifEnabled));
      setLeadMinutesDraft(clampLeadMinutes(settings.masjidAlertLeadMinutes));
    }
  }, [settings]);

  // Auto-persist local draft only while dirty
  useEffect(() => {
    if (!userId) return;
    if (anyDirty) {
      writeSettingsDraft(userId, {
        ...(isLocDirty ? { locDraft } : {}),
        ...(isOfficialDirty ? { waqtNotifEnabled } : {}),
        ...(isMasjidDirty ? { masjidDraft, masjidNotifEnabled, leadMinutesDraft } : {}),
      });
    } else {
      clearSettingsDraft(userId);
      setRestoredFromDraft(false);
    }
  }, [
    userId,
    anyDirty,
    isLocDirty,
    isOfficialDirty,
    isMasjidDirty,
    locDraft,
    waqtNotifEnabled,
    masjidDraft,
    masjidNotifEnabled,
    leadMinutesDraft,
  ]);

  // Deep-link focus to Local Masjid section (wait 2 animation frames so lazy layout settles)
  useEffect(() => {
    if (focusSection !== 'masjid-panel') return;
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(async () => {
        if (cancelled || !masjidPanelRef.current) return;
        await scrollIntoViewAsync(masjidPanelRef.current, { behavior: 'smooth', block: 'start' });
        if (cancelled) return;
        masjidHeadingRef.current?.focus({ preventScroll: true });
        setMasjidHighlight(true);
        setTimeout(() => setMasjidHighlight(false), 2400);
        onClearFocusSection?.();
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [focusSection, onClearFocusSection]);

  // Debounced city search autocomplete
  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2) {
      setCityResults([]);
      setSearchingCity(false);
      return undefined;
    }
    const controller = new AbortController();
    setSearchingCity(true);
    const timer = setTimeout(async () => {
      const results = await searchCities(q, controller.signal);
      if (!controller.signal.aborted) {
        setCityResults(results);
        setSearchingCity(false);
        setShowCityDropdown(true);
      }
    }, 320);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery]);

  // Browser reload/tab close guard
  useEffect(() => {
    if (!anyDirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [anyDirty]);

  const handleSavePanel1 = useCallback(async (e) => {
    e?.preventDefault();
    if (!dirtyRef.current.loc) return false;
    setSavingPanel('loc');
    const ok = await onSaveSettings?.(locDraft, 'Location & calculation settings saved');
    setSavingPanel(null);
    if (ok) {
      dirtyRef.current.loc = false;
    }
    return Boolean(ok);
  }, [locDraft, onSaveSettings]);

  const handleSavePanel2 = useCallback(async (e) => {
    e?.preventDefault();
    if (!dirtyRef.current.official) return false;
    setSavingPanel('official');
    const ok = await onSaveSettings?.(
      { waqtStartNotifEnabled: waqtNotifEnabled },
      'Official waqt alert preference saved',
    );
    setSavingPanel(null);
    if (ok) {
      dirtyRef.current.official = false;
    }
    return Boolean(ok);
  }, [waqtNotifEnabled, onSaveSettings]);

  const handleSavePanel3 = useCallback(async (e) => {
    e?.preventDefault();
    if (!dirtyRef.current.masjid) return false;
    setSavingPanel('masjid');
    const ok = await onSaveSettings?.(
      {
        offsets: masjidDraft,
        masjidNotifEnabled,
        masjidAlertLeadMinutes: leadMinutesDraft,
      },
      'Local Masjid timings & bell alert saved',
    );
    setSavingPanel(null);
    if (ok) {
      dirtyRef.current.masjid = false;
    }
    return Boolean(ok);
  }, [masjidDraft, masjidNotifEnabled, leadMinutesDraft, onSaveSettings]);

  const handleSaveAll = useCallback(async () => {
    setSavingPanel('all');
    const patch = {};
    if (dirtyRef.current.loc) Object.assign(patch, locDraft);
    if (dirtyRef.current.official) patch.waqtStartNotifEnabled = waqtNotifEnabled;
    if (dirtyRef.current.masjid) {
      patch.offsets = masjidDraft;
      patch.masjidNotifEnabled = masjidNotifEnabled;
      patch.masjidAlertLeadMinutes = leadMinutesDraft;
    }
    const ok = await onSaveSettings?.(patch, 'All prayer settings saved');
    setSavingPanel(null);
    if (ok) {
      dirtyRef.current = { loc: false, official: false, masjid: false };
      clearSettingsDraft(userId);
      setRestoredFromDraft(false);
    }
    return Boolean(ok);
  }, [userId, locDraft, waqtNotifEnabled, masjidDraft, masjidNotifEnabled, leadMinutesDraft, onSaveSettings]);

  const handleDiscardAll = useCallback(() => {
    setLocDraft(buildLocSnapshot(settings));
    setWaqtNotifEnabled(Boolean(settings.waqtStartNotifEnabled));
    setMasjidDraft(buildMasjidSnapshot(settings));
    setMasjidNotifEnabled(Boolean(settings.masjidNotifEnabled));
    setLeadMinutesDraft(clampLeadMinutes(settings.masjidAlertLeadMinutes));
    clearSettingsDraft(userId);
    setRestoredFromDraft(false);
  }, [userId, settings]);

  // Expose guard methods to App.jsx
  useEffect(() => {
    if (!onSettingsGuardRef) return;
    onSettingsGuardRef.current = {
      isDirty: () => dirtyRef.current.loc || dirtyRef.current.official || dirtyRef.current.masjid,
      saveAll: handleSaveAll,
      discard: handleDiscardAll,
    };
    return () => {
      if (onSettingsGuardRef.current) onSettingsGuardRef.current = null;
    };
  }, [onSettingsGuardRef, handleSaveAll, handleDiscardAll]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      showToast?.({ message: 'Location detection is not supported in this browser.', variant: 'error' });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const place = await reverseGeocodeCity(lat, lng);
        setLocDraft((prev) => ({
          ...prev,
          cityLabel: place?.label || `My Location (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
          latitude: lat,
          longitude: lng,
          ...(place?.method ? { calculationMethod: place.method } : {}),
          ...(place?.madhab ? { madhab: place.madhab } : {}),
        }));
        setLocating(false);
        showToast?.({
          message: place?.label
            ? `Detected ${place.label} — click Save to apply.`
            : 'Location detected — click Save to apply.',
        });
      },
      () => {
        setLocating(false);
        showToast?.({ message: 'Could not detect location. Search your city instead.', variant: 'error' });
      },
      { timeout: 8000 },
    );
  };

  const handlePresetChange = (label) => {
    const match = CITY_PRESETS.find((c) => c.label === label);
    if (!match) return;
    setLocDraft((prev) => ({
      ...prev,
      cityLabel: match.label,
      latitude: match.latitude,
      longitude: match.longitude,
      calculationMethod: match.method,
      madhab: match.madhab,
    }));
  };

  const handleToggleBrowserNotif = async (e) => {
    const checked = e.target.checked;
    if (checked && typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'default') {
        const perm = await window.Notification.requestPermission();
        if (perm !== 'granted') {
          showToast?.({ message: 'Browser notifications were blocked.', variant: 'error' });
          return;
        }
      } else if (window.Notification.permission === 'denied') {
        showToast?.({ message: 'Please allow notifications in your browser settings.', variant: 'error' });
        return;
      }
    }
    setLocDraft((prev) => ({ ...prev, browserNotifEnabled: checked }));
  };

  const masjidPreviewSchedule = useMemo(
    () =>
      getDailyPrayerSchedule(
        {
          ...settings,
          ...locDraft,
          offsets: masjidDraft,
          masjidAlertLeadMinutes: leadMinutesDraft,
        },
        new Date(),
        null,
      ),
    [settings, locDraft, masjidDraft, leadMinutesDraft],
  );

  const cityOptions = CITY_PRESETS.map((c) => ({ value: c.label, label: c.label }));
  const methodOptions = CALCULATION_METHODS.map((m) => ({ value: m.value, label: m.label }));

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Settings size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Prayer Settings</h1>
        </div>
        <span className="project-context-owner">
          3 independent panels — Save buttons activate only when changes are made
        </span>
      </div>

      {restoredFromDraft && (
        <div className="settings-draft-banner" role="status">
          <span>Restored your unsaved Prayer Settings draft from this browser.</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleDiscardAll}
          >
            Discard Draft
          </button>
        </div>
      )}

      {/* Panel 1: Location & Calculation Settings */}
      <form
        className={`religious-panel settings-panel${isLocDirty ? ' is-dirty' : ''}`}
        onSubmit={handleSavePanel1}
      >
        <div className="settings-panel-header">
          <div>
            <h2 className="religious-card-title">
              <MapPin size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>1. Location &amp; Calculation Settings</span>
            </h2>
            <p className="religious-card-hint">
              Search any city worldwide, pick a preset, or configure coordinates, calculation
              method, and Asr madhab.
            </p>
          </div>
          <div className="settings-panel-badges">
            {isLocDirty && <span className="mode-pill mode-pill--dirty">Unsaved changes</span>}
            <span className="mode-pill mode-pill--neutral">Panel 1 of 3</span>
          </div>
        </div>

        <div className="settings-two-col-wide">
          <div>
            {/* City Search Autocomplete */}
            <div className="settings-city-search-wrap">
              <label htmlFor="settings-city-search">Search City</label>
              <div className="settings-city-search-row">
                <div className="vault-search-wrap">
                  <Search size={14} className="vault-search-icon" aria-hidden="true" />
                  <input
                    id="settings-city-search"
                    type="search"
                    className="field-input vault-search-input"
                    value={cityQuery}
                    onChange={(e) => setCityQuery(e.target.value)}
                    onFocus={() => cityResults.length > 0 && setShowCityDropdown(true)}
                    onBlur={() => setTimeout(() => setShowCityDropdown(false), 180)}
                    placeholder="Type any city (e.g., Dhaka, London, Makkah)…"
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleDetectLocation}
                  disabled={locating}
                >
                  <LocateFixed size={13} aria-hidden="true" />
                  <span>{locating ? 'Detecting…' : 'Detect'}</span>
                </button>
              </div>

              {showCityDropdown && (cityResults.length > 0 || searchingCity) && (
                <div className="settings-city-dropdown" role="listbox" aria-label="City matches">
                  {searchingCity && (
                    <div className="settings-city-option is-loading">Searching cities…</div>
                  )}
                  {cityResults.map((city) => (
                    <button
                      key={`${city.label}-${city.latitude}-${city.longitude}`}
                      type="button"
                      role="option"
                      className="settings-city-option"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setLocDraft((prev) => ({
                          ...prev,
                          cityLabel: city.label,
                          latitude: Number(city.latitude.toFixed(4)),
                          longitude: Number(city.longitude.toFixed(4)),
                          calculationMethod: city.method,
                          madhab: city.madhab,
                        }));
                        setCityQuery('');
                        setCityResults([]);
                        setShowCityDropdown(false);
                        showToast?.({
                          message: `Selected ${city.label} (suggested ${getCalculationMethodLabel(city.method)}).`,
                        });
                      }}
                    >
                      <strong>{city.fullLabel}</strong>
                      <span>{getCalculationMethodLabel(city.method)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="settings-field">
              <label htmlFor="prayer-city-preset">City Preset</label>
              <CustomSelect
                id="prayer-city-preset"
                value={
                  CITY_PRESETS.some((c) => c.label === locDraft.cityLabel)
                    ? locDraft.cityLabel
                    : ''
                }
                options={cityOptions}
                placeholder="Select a city preset…"
                onChange={handlePresetChange}
                ariaLabel="City preset"
              />
            </div>

            <div className="settings-field">
              <label htmlFor="prayer-city-label">Location Label</label>
              <input
                id="prayer-city-label"
                type="text"
                className="field-input"
                maxLength={120}
                value={locDraft.cityLabel}
                onChange={(e) => setLocDraft((prev) => ({ ...prev, cityLabel: e.target.value }))}
              />
            </div>

            <div className="settings-two-col">
              <div className="settings-field">
                <label htmlFor="prayer-lat">Latitude</label>
                <input
                  id="prayer-lat"
                  type="number"
                  className="field-input"
                  step="0.0001"
                  min="-90"
                  max="90"
                  value={locDraft.latitude}
                  onChange={(e) =>
                    setLocDraft((prev) => ({ ...prev, latitude: Number(e.target.value) }))
                  }
                />
              </div>
              <div className="settings-field">
                <label htmlFor="prayer-lng">Longitude</label>
                <input
                  id="prayer-lng"
                  type="number"
                  className="field-input"
                  step="0.0001"
                  min="-180"
                  max="180"
                  value={locDraft.longitude}
                  onChange={(e) =>
                    setLocDraft((prev) => ({ ...prev, longitude: Number(e.target.value) }))
                  }
                />
              </div>
            </div>
          </div>

          <div>
            <div className="settings-field">
              <label htmlFor="prayer-method">Calculation Method</label>
              <CustomSelect
                id="prayer-method"
                value={locDraft.calculationMethod}
                options={methodOptions}
                onChange={(v) => setLocDraft((prev) => ({ ...prev, calculationMethod: v }))}
                ariaLabel="Prayer calculation method"
              />
            </div>

            <div className="settings-field">
              <label>Asr Madhab</label>
              <div className="settings-seg" role="group" aria-label="Asr juristic method">
                <button
                  type="button"
                  className={`settings-seg-btn${locDraft.madhab === 'hanafi' ? ' is-active' : ''}`}
                  aria-pressed={locDraft.madhab === 'hanafi'}
                  onClick={() => setLocDraft((prev) => ({ ...prev, madhab: 'hanafi' }))}
                >
                  Hanafi
                </button>
                <button
                  type="button"
                  className={`settings-seg-btn${locDraft.madhab !== 'hanafi' ? ' is-active' : ''}`}
                  aria-pressed={locDraft.madhab !== 'hanafi'}
                  onClick={() => setLocDraft((prev) => ({ ...prev, madhab: 'shafi' }))}
                >
                  Shafi / Standard
                </button>
              </div>
            </div>

            <div className="settings-field">
              <label>General Preferences</label>
              <label className="settings-toggle-row">
                <input
                  type="checkbox"
                  checked={Boolean(locDraft.showFocusStrip)}
                  onChange={(e) =>
                    setLocDraft((prev) => ({ ...prev, showFocusStrip: e.target.checked }))
                  }
                />
                <span>Show compact &ldquo;Today&apos;s Prayers&rdquo; strip in My Focus</span>
              </label>
              <label className="settings-toggle-row">
                <input
                  type="checkbox"
                  checked={Boolean(locDraft.dailyGuidanceNotif)}
                  onChange={(e) =>
                    setLocDraft((prev) => ({ ...prev, dailyGuidanceNotif: e.target.checked }))
                  }
                />
                <span>Show daily Ayah &amp; Hadith notifications in Slate&apos;s bell</span>
              </label>
              <label className="settings-toggle-row">
                <input
                  type="checkbox"
                  checked={Boolean(locDraft.browserNotifEnabled)}
                  onChange={handleToggleBrowserNotif}
                />
                <span>Enable OS desktop browser notifications</span>
              </label>
            </div>
          </div>
        </div>

        <div className="settings-save-row">
          <span className="settings-save-hint">
            Active method: {getCalculationMethodLabel(locDraft.calculationMethod)}
          </span>
          <button
            type="submit"
            className="btn rel-btn-primary btn-sm"
            disabled={!isLocDirty || savingPanel === 'loc' || savingPanel === 'all'}
          >
            {savingPanel === 'loc' ? 'Saving…' : 'Save Location & Calculation'}
          </button>
        </div>
      </form>

      {/* Panel 2: Official Namaz / Prayer Timings (Online API, Read-Only) */}
      <form
        className={`religious-panel settings-panel${isOfficialDirty ? ' is-dirty' : ''}`}
        onSubmit={handleSavePanel2}
      >
        <div className="settings-panel-header">
          <div>
            <h2 className="religious-card-title">
              <ShieldCheck size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>2. Official Namaz / Prayer Timings (Read-Only)</span>
            </h2>
            <p className="religious-card-hint">
              Start and end windows synced from the free Aladhan online API (with automatic offline
              fallback). Cannot be edited manually.
            </p>
          </div>
          <div className="settings-panel-badges">
            {isOfficialDirty && <span className="mode-pill mode-pill--dirty">Unsaved changes</span>}
            <span className="religious-vault-badge">
              <Lock size={11} aria-hidden="true" />
              <span>
                {timingsLoading
                  ? "Syncing today's timings…"
                  : schedule.timingSource === 'aladhan'
                    ? 'Auto-synced daily'
                    : 'Offline fallback (auto-retries)'}
              </span>
            </span>
          </div>
        </div>

        <div className="readonly-timings-grid">
          <table className="readonly-timings-table">
            <thead>
              <tr>
                <th>Prayer (Waqt)</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {schedule.prayers.map((prayer) => (
                <tr key={prayer.id} className={prayer.isCurrent ? 'is-current' : ''}>
                  <td>
                    <span className="ro-prayer-name">{prayer.displayLabel || prayer.label}</span>
                    <span className="arabic-text ro-prayer-ar" dir="rtl" lang="ar">
                      {prayer.arabic}
                    </span>
                  </td>
                  <td className="ro-time">{prayer.formattedStart}</td>
                  <td className="ro-time">{prayer.formattedEnd}</td>
                  <td>
                    <span
                      className={`prayer-state-badge${prayer.isCurrent ? ' is-current' : ''}`}
                    >
                      {prayer.isCurrent ? 'Active Waqt' : prayer.hasPassed ? 'Passed' : 'Upcoming'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="readonly-extra-info">
            <div className="rel-meta-box">
              <span className="rel-meta-label">Sunrise (Fajr ends)</span>
              <span className="rel-meta-val">{schedule.sunriseFormatted}</span>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Islamic Midnight</span>
              <span className="rel-meta-val">{schedule.midnightFormatted}</span>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Asr Calculation</span>
              <span className="rel-meta-val">
                {settings.madhab === 'hanafi' ? 'Hanafi (2x shadow)' : 'Shafi / Standard (1x)'}
              </span>
            </div>
            <div className="rel-meta-box">
              <span className="rel-meta-label">Daily Auto-Sync</span>
              <span className="rel-meta-val">
                {schedule.timingSource === 'aladhan'
                  ? schedule.syncedAt
                    ? `Synced today · ${formatSyncTime(schedule.syncedAt)}`
                    : 'Synced today (Aladhan API)'
                  : 'Automatic every day'}
              </span>
            </div>
          </div>
        </div>

        <div className="settings-alert-box">
          <label className="settings-toggle-row">
            <input
              type="checkbox"
              checked={waqtNotifEnabled}
              onChange={(e) => setWaqtNotifEnabled(e.target.checked)}
            />
            <span>
              Notify me via bell + toast when each official waqt starts, with a short motivational
              Ayah/Hadith reminder
            </span>
          </label>
        </div>

        <div className="settings-save-row">
          <span className="settings-save-hint">
            Example: &ldquo;Asr has started. Please perform your prayer.&rdquo; + Ayah/Hadith line
          </span>
          <button
            type="submit"
            className="btn rel-btn-primary btn-sm"
            disabled={!isOfficialDirty || savingPanel === 'official' || savingPanel === 'all'}
          >
            {savingPanel === 'official' ? 'Saving…' : 'Save Waqt Alerts'}
          </button>
        </div>
      </form>

      {/* Panel 3: Local Masjid Prayer Time (Offset OR Fixed Time + Friday Jumu'ah) */}
      <form
        id="settings-panel-masjid"
        ref={masjidPanelRef}
        className={`religious-panel settings-panel${isMasjidDirty ? ' is-dirty' : ''}${
          masjidHighlight ? ' is-deep-linked' : ''
        }`}
        onSubmit={handleSavePanel3}
      >
        <div className="settings-panel-header">
          <div>
            <h2
              ref={masjidHeadingRef}
              tabIndex={-1}
              className="religious-card-title settings-focus-heading"
            >
              <Building2 size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>3. Local Masjid Prayer Time (Adjustable)</span>
            </h2>
            <p className="religious-card-hint">
              Choose either a <strong>minute offset</strong> from the official waqt start or a{' '}
              <strong>fixed clock time</strong> to match your local masjid&apos;s Jama&apos;at board.
            </p>
          </div>
          <div className="settings-panel-badges">
            {isMasjidDirty && <span className="mode-pill mode-pill--dirty">Unsaved changes</span>}
            <span className="mode-pill mode-pill--free">
              {clampLeadMinutes(leadMinutesDraft)}-Min Bell Alert
            </span>
            <span className="mode-pill mode-pill--neutral">Panel 3 of 3</span>
          </div>
        </div>

        <div className="masjid-lead-control">
          <div className="masjid-lead-copy">
            <label htmlFor="masjid-lead-minutes" className="settings-label">
              Reminder Lead Time (minutes before local masjid prayer)
            </label>
            <span className="religious-card-hint">
              Custom value between 1 and 60 minutes. Every prayer row below updates live.
            </span>
          </div>
          <div className="masjid-lead-inputs">
            <div className="rel-quick-chips">
              {LEAD_MINUTE_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  className={`rel-quick-chip${
                    clampLeadMinutes(leadMinutesDraft) === min ? ' is-active' : ''
                  }`}
                  onClick={() => setLeadMinutesDraft(min)}
                >
                  {min}m
                </button>
              ))}
            </div>
            <NumericStepper
              id="masjid-lead-minutes"
              value={clampLeadMinutes(leadMinutesDraft)}
              min={1}
              max={60}
              step={1}
              unit="min"
              ariaLabel="Minutes before local masjid prayer"
              onChange={(val) => setLeadMinutesDraft(clampLeadMinutes(val))}
            />
          </div>
        </div>

        <div className="masjid-offsets-grid">
          {PRAYER_LIST.map((prayer) => {
            const mode = masjidDraft.masjidModes?.[prayer.id] === 'fixed' ? 'fixed' : 'offset';
            const fixedVal = masjidDraft.fixedTimes?.[prayer.id] || '';
            const offsetVal = Number(masjidDraft[prayer.id] ?? 0);
            const previewItem = masjidPreviewSchedule.prayers.find((p) => p.id === prayer.id);
            const isAdjusted = mode === 'fixed' ? Boolean(fixedVal) : offsetVal !== 0;

            return (
              <div key={prayer.id} className="masjid-offset-row">
                <div className="masjid-offset-name-col">
                  <div className="masjid-prayer-title-line">
                    <span className="settings-offset-name">{prayer.label}</span>
                    <span className="arabic-text ro-prayer-ar" dir="rtl" lang="ar">
                      {prayer.arabic}
                    </span>
                  </div>
                  <span className="masjid-official-sub">
                    Official: {previewItem?.formattedStart}
                  </span>
                </div>

                <div className="masjid-adjust-cluster">
                  <div
                    className="masjid-mode-switch"
                    role="group"
                    aria-label={`${prayer.label} timing mode`}
                  >
                    <button
                      type="button"
                      className={`masjid-mode-btn${mode === 'offset' ? ' is-active' : ''}`}
                      aria-pressed={mode === 'offset'}
                      onClick={() =>
                        setMasjidDraft((prev) => ({
                          ...prev,
                          masjidModes: { ...prev.masjidModes, [prayer.id]: 'offset' },
                        }))
                      }
                    >
                      Offset
                    </button>
                    <button
                      type="button"
                      className={`masjid-mode-btn${mode === 'fixed' ? ' is-active' : ''}`}
                      aria-pressed={mode === 'fixed'}
                      onClick={() =>
                        setMasjidDraft((prev) => ({
                          ...prev,
                          masjidModes: { ...prev.masjidModes, [prayer.id]: 'fixed' },
                        }))
                      }
                    >
                      Fixed
                    </button>
                  </div>

                  {mode === 'offset' ? (
                    <NumericStepper
                      id={`masjid-offset-${prayer.id}`}
                      value={offsetVal}
                      min={-30}
                      max={120}
                      step={1}
                      bigStep={5}
                      unit="m"
                      signed
                      compact
                      showReset
                      resetValue={0}
                      ariaLabel={`${prayer.label} local masjid offset minutes`}
                      onChange={(val) =>
                        setMasjidDraft((prev) => ({ ...prev, [prayer.id]: val }))
                      }
                    />
                  ) : (
                    <TimePickerInput
                      id={`masjid-fixed-${prayer.id}`}
                      value={fixedVal}
                      placeholder="Set time…"
                      ariaLabel={`${prayer.label} fixed masjid time`}
                      defaultHour12={
                        prayer.id === 'fajr' ? 5 : prayer.id === 'dhuhr' ? 1 : prayer.id === 'asr' ? 4 : prayer.id === 'maghrib' ? 6 : 8
                      }
                      defaultPeriod={prayer.id === 'fajr' ? 'AM' : 'PM'}
                      onChange={(nextHHMM) =>
                        setMasjidDraft((prev) => ({
                          ...prev,
                          fixedTimes: { ...prev.fixedTimes, [prayer.id]: nextHHMM },
                        }))
                      }
                    />
                  )}

                  <div className={`masjid-live-time-card${isAdjusted ? ' is-adjusted' : ''}`}>
                    <span className="masjid-preview-time">
                      Masjid{' '}
                      <strong>
                        {mode === 'fixed' && fixedVal
                          ? formatHHMM12Hour(fixedVal)
                          : previewItem?.formattedMasjidTime}
                      </strong>
                    </span>
                    <span className="masjid-alert-sub">
                      {masjidNotifEnabled
                        ? `Bell alert ${previewItem?.formattedMasjidAlertTime}`
                        : 'Bell alert paused'}
                      {mode === 'fixed' && fixedVal
                        ? ' · Fixed daily'
                        : isAdjusted
                          ? ` · ${formatOffsetHuman(offsetVal)}`
                          : ''}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Optional Friday Jumu'ah fixed time */}
          <div className="masjid-offset-row masjid-offset-row--jumuah">
            <div className="masjid-offset-name-col">
              <div className="masjid-prayer-title-line">
                <Clock size={13} className="religious-accent-icon" aria-hidden="true" />
                <span className="settings-offset-name">Friday Jumu&apos;ah</span>
              </div>
              <span className="masjid-official-sub">
                Replaces Dhuhr masjid time on Fridays
              </span>
            </div>

            <div className="masjid-adjust-cluster">
              <TimePickerInput
                id="masjid-jumuah-time"
                value={masjidDraft.jumuahTime || ''}
                placeholder="Select Jumu'ah time…"
                ariaLabel="Friday Jumu'ah masjid time"
                presets={['12:45', '13:00', '13:15', '13:30', '13:45', '14:00']}
                allowClear
                defaultHour12={1}
                defaultPeriod="PM"
                onChange={(nextHHMM) =>
                  setMasjidDraft((prev) => ({ ...prev, jumuahTime: nextHHMM }))
                }
              />
              {masjidDraft.jumuahTime ? (
                <span className="masjid-official-sub">
                  Active on Fridays ({formatHHMM12Hour(masjidDraft.jumuahTime)})
                </span>
              ) : (
                <span className="masjid-official-sub">Optional</span>
              )}
            </div>
          </div>
        </div>

        <div className="settings-alert-box">
          <label className="settings-toggle-row">
            <input
              type="checkbox"
              checked={masjidNotifEnabled}
              onChange={(e) => setMasjidNotifEnabled(e.target.checked)}
            />
            <span>
              Notify me via the in-app notification bell{' '}
              <strong>{clampLeadMinutes(leadMinutesDraft)} minutes</strong> before each local masjid
              prayer time
            </span>
          </label>
        </div>

        <div className="settings-save-row">
          <span className="settings-save-hint">
            Independent from official waqt timings above
          </span>
          <button
            type="submit"
            className="btn rel-btn-primary btn-sm"
            disabled={!isMasjidDirty || savingPanel === 'masjid' || savingPanel === 'all'}
          >
            {savingPanel === 'masjid' ? 'Saving…' : 'Save Masjid Timings'}
          </button>
        </div>
      </form>
    </div>
  );
}
