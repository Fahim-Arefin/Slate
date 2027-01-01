import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Building2,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Flame,
  Info,
  Languages,
  List,
  LocateFixed,
  Lock,
  MapPin,
  Moon,
  MoonStar,
  PenLine,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sunrise,
  Target,
  Users,
} from 'lucide-react';
import CustomSelect from '../../components/CustomSelect';
import { addDaysISO, formatShortDate } from '../../utils/dates';
import AfterPrayerView from './AfterPrayerView';
import BeforePrayerView from './BeforePrayerView';
import ExcuseNoteModal from './ExcuseNoteModal';
import GuidanceDetailsModal from './GuidanceDetailsModal';
import HowToPrayView from './HowToPrayView';
import NumericStepper from './NumericStepper';
import PrayerStatusPickerModal from './PrayerStatusPickerModal';
import PrayerTimingsView from './PrayerTimingsView';
import { readGuideLanguages, writeGuideLanguages } from './PrayerGuideShared';
import {
  PRONUNCIATION_LABELS,
  getGuidancePronunciation,
} from './arabicTransliteration';
import {
  TRANSLATION_LANGUAGES,
  TRANSLATION_LANGUAGES_BY_CODE,
  findCatalogAyah,
  findCatalogHadith,
} from './guidanceCatalog';
import {
  CALCULATION_METHODS,
  CITY_PRESETS,
  PRAYER_LIST,
  PRAYER_RAKAT_PRESETS,
  clampLeadMinutes,
  formatCountdown,
  formatRakatSummary,
  getCalculationMethodLabel,
  getDailyPrayerSchedule,
  getDailyPrayerTip,
  getTotalRakats,
  hasLoggedRakats,
  normalizeRakats,
} from './prayerTimes';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATUS_LABELS = {
  on_time: 'On Time',
  qada: 'Qada',
  excused: 'Excused',
  missed: 'Pending',
};

const SETTINGS_DRAFT_PREFIX = 'slate-prayer-settings-draft-';
const LEAD_MINUTE_PRESETS = [5, 10, 15, 20, 30];

function readSettingsDraft(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${SETTINGS_DRAFT_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSettingsDraft(userId, draft) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${SETTINGS_DRAFT_PREFIX}${userId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage errors.
  }
}

function clearSettingsDraft(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${SETTINGS_DRAFT_PREFIX}${userId}`);
  } catch {
    // Ignore storage errors.
  }
}

const REFLECTION_PROMPTS = [
  'Gratitude: ',
  'Patience: ',
  'Action item: ',
  'Dua: ',
];

function getLogEntry(prayerLogsByDate, dateISO, prayerId) {
  const raw = prayerLogsByDate?.[dateISO]?.[prayerId];
  if (!raw) {
    return {
      status: null,
      excuseNote: '',
      rakats: { fard: null, sunnah: null, nafl: null },
      inJamaat: false,
    };
  }
  if (typeof raw === 'string') {
    return {
      status: raw,
      excuseNote: '',
      rakats: { fard: null, sunnah: null, nafl: null },
      inJamaat: false,
    };
  }
  return {
    status: raw.status || null,
    excuseNote: raw.excuseNote || '',
    rakats: normalizeRakats(raw.rakats),
    inJamaat: Boolean(raw.inJamaat),
  };
}

function formatSyncTime(iso) {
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

function formatDateHeading(isoDate, todayISO) {
  if (!isoDate) return '';
  if (isoDate === todayISO) return `Today · ${formatShortDate(isoDate, todayISO)}`;
  if (isoDate === addDaysISO(todayISO, -1)) return `Yesterday · ${formatShortDate(isoDate, todayISO)}`;
  return formatShortDate(isoDate, todayISO);
}

function formatOffsetLabel(min) {
  const n = Number(min) || 0;
  if (n === 0) return 'Same as waqt';
  return n > 0 ? `+${n} min` : `${n} min`;
}

function scrollIntoViewAsync(element, options, scroller = window) {
  const result = element.scrollIntoView(options);
  if (result instanceof Promise) {
    return result;
  }
  return new Promise((resolve) => {
    let timeoutId;
    const finish = () => {
      clearTimeout(timeoutId);
      scroller.removeEventListener('scrollend', finish);
      scroller.removeEventListener('scroll', onScroll);
      resolve();
    };
    const onScroll = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(finish, 100);
    };
    scroller.addEventListener('scrollend', finish, { once: true });
    scroller.addEventListener('scroll', onScroll, { passive: true });
    timeoutId = setTimeout(finish, 100);
  });
}

function getDaysInMonth(year, monthIdx) {
  const count = new Date(year, monthIdx + 1, 0).getDate();
  const list = [];
  for (let d = 1; d <= count; d += 1) {
    list.push(`${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return list;
}

/* ==========================================================================
   Reusable Guidance Entry Card (Arabic + 1–2 Authentic Translations + Details)
   ========================================================================== */
function GuidanceEntryCard({
  kind,
  log,
  selectedLangs = ['en', 'bn'],
  onToggleBookmark,
  onSaveReflection,
  onCopy,
  onOpenDetails,
  onEnsureTranslations,
  compact = false,
}) {
  const isAyah = kind === 'ayah';
  const catalogMatch = useMemo(
    () =>
      isAyah
        ? findCatalogAyah(log.ayah_ref)
        : findCatalogHadith(log.hadith_collection, log.hadith_ref),
    [isAyah, log.ayah_ref, log.hadith_collection, log.hadith_ref],
  );

  const arabic = isAyah ? log.ayah_arabic : log.hadith_arabic;
  const title = isAyah ? log.ayah_surah : log.hadith_collection;
  const refLabel = isAyah ? log.ayah_ref : `#${log.hadith_ref}`;
  const citation = isAyah
    ? `Surah ${log.ayah_surah} (${log.ayah_ref})`
    : `${log.hadith_collection} · Hadith ${log.hadith_ref}`;
  const bookmarked = isAyah ? Boolean(log.ayah_bookmarked) : Boolean(log.hadith_bookmarked);
  const reflection = isAyah ? log.ayah_reflection || '' : log.hadith_reflection || '';

  const savedTrans = (isAyah ? log.ayah_translations : log.hadith_translations) || {};
  const fallbackTrans = catalogMatch?.translations || {};
  const ayahMeta = isAyah
    ? { ...(catalogMatch?.details || {}), ...(log.ayah_details || {}) }
    : null;
  const hadithMeta = !isAyah
    ? { ...(catalogMatch?.details || {}), ...(log.hadith_details || {}) }
    : null;

  const pronunciationBlocks = useMemo(
    () =>
      selectedLangs
        .map((code) => {
          const text = getGuidancePronunciation({ kind, log, catalogMatch, langCode: code });
          if (!text) return null;
          return {
            code,
            label: PRONUNCIATION_LABELS[code] || `${code.toUpperCase()} Pronunciation`,
            text,
          };
        })
        .filter(Boolean),
    [selectedLangs, kind, log, catalogMatch],
  );

  const translationBlocks = useMemo(
    () =>
      selectedLangs.map((code) => {
        const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
        const text =
          savedTrans[code] ||
          fallbackTrans[code] ||
          (code === 'en' ? (isAyah ? log.ayah_english : log.hadith_english) : '');
        return {
          code,
          label: meta?.nativeLabel || meta?.label || code.toUpperCase(),
          source: isAyah ? meta?.quranSource : meta?.hadithSource,
          text,
        };
      }),
    [selectedLangs, savedTrans, fallbackTrans, isAyah, log.ayah_english, log.hadith_english],
  );

  // Trigger on-demand authentic API fetch if a selected language is not yet cached on this entry
  useEffect(() => {
    const missing = selectedLangs.filter((code) => {
      if (code === 'en' && (isAyah ? log.ayah_english : log.hadith_english)) return false;
      return !savedTrans[code] && !fallbackTrans[code];
    });
    if (missing.length > 0) {
      onEnsureTranslations?.(log, missing);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log.id, selectedLangs.join(',')]);

  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(reflection);

  useEffect(() => {
    setNoteDraft(reflection);
  }, [reflection, log.id]);

  const handleCopy = () => {
    const proText = pronunciationBlocks
      .map((b) => `[${b.label}] ${b.text}`)
      .join('\n');
    const transText = translationBlocks
      .filter((b) => b.text)
      .map((b) => `[${b.label}] ${b.text}`)
      .join('\n\n');
    const text = [arabic, proText, transText, `— ${citation}`].filter(Boolean).join('\n\n');
    onCopy?.(text, isAyah ? 'Ayah copied with pronunciation & translations' : 'Hadith copied with pronunciation & translations');
  };

  const handleSaveNote = (event) => {
    event.preventDefault();
    onSaveReflection?.(log.id, kind, noteDraft);
    setEditingNote(false);
  };

  return (
    <article className={`guidance-card guidance-card--${kind}${compact ? ' is-compact' : ''}`}>
      <div className={`guidance-spotlight-header guidance-spotlight-header--${kind}`}>
        <div className="guidance-spotlight-main">
          <span className={`guidance-spotlight-icon guidance-spotlight-icon--${kind}`} aria-hidden="true">
            {isAyah ? <BookOpen size={17} /> : <ShieldCheck size={17} />}
          </span>
          <div className="guidance-spotlight-copy">
            <div className="guidance-card-badges">
              <span className={`guidance-type-pill guidance-type-pill--${kind}`}>
                {isAyah ? 'Quranic Ayah' : 'Authentic Sunnah / Hadith'}
              </span>
              {!isAyah ? (
                <span className="guidance-grade-pill">
                  <CheckCircle2 size={11} aria-hidden="true" />
                  <span>{log.hadith_grade || 'Sahih'}</span>
                </span>
              ) : (
                ayahMeta?.revelationType && (
                  <span className="guidance-meta-chip">
                    {ayahMeta.revelationType}
                    {ayahMeta.juz ? ` · Juz ${ayahMeta.juz}` : ''}
                  </span>
                )
              )}
            </div>
            <h3 className="guidance-spotlight-title">
              <span>{isAyah ? `Surah ${title}` : title}</span>
              <span className={`guidance-ref-highlight-pill is-${kind}`}>
                {isAyah ? `Ayah ${refLabel}` : `Hadith ${refLabel}`}
              </span>
            </h3>
            {isAyah && (ayahMeta?.surahMeaning || ayahMeta?.theme) && (
              <span className="guidance-spotlight-sub">
                {[ayahMeta.surahMeaning, ayahMeta.theme].filter(Boolean).join(' · ')}
              </span>
            )}
            {!isAyah && hadithMeta?.narrator && (
              <span className="guidance-spotlight-sub">
                Narrated by {hadithMeta.narrator}
              </span>
            )}
          </div>
        </div>

        <div className="guidance-card-actions">
          <button
            type="button"
            className="guidance-details-btn"
            onClick={() => onOpenDetails?.({ kind, log })}
            title={`View revelation background & full explanation`}
          >
            <Info size={13} aria-hidden="true" />
            <span>More Details</span>
          </button>
          <button
            type="button"
            className={`guidance-icon-btn${bookmarked ? ' is-bookmarked' : ''}`}
            aria-pressed={bookmarked}
            aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark entry'}
            title={bookmarked ? 'Bookmarked in Vault' : 'Bookmark'}
            onClick={() => onToggleBookmark?.(log.id, kind)}
          >
            <Bookmark size={14} fill={bookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="guidance-icon-btn"
            aria-label={`Copy ${isAyah ? 'ayah' : 'hadith'}`}
            title="Copy text with citation"
            onClick={handleCopy}
          >
            <Copy size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {arabic && (
        <div className={`guidance-arabic-panel guidance-arabic-panel--${kind}`}>
          <p className="arabic-text guidance-arabic" dir="rtl" lang="ar">
            {arabic}
          </p>
        </div>
      )}

      {pronunciationBlocks.length > 0 && (
        <div className="guidance-pronunciation-box" aria-label="Pronunciation and transliteration">
          <div className="guidance-pronunciation-head">
            <Languages size={12} aria-hidden="true" />
            <span>Pronunciation / Transliteration</span>
          </div>
          <div className="guidance-pronunciation-list">
            {pronunciationBlocks.map((block) => (
              <div key={block.code} className="guidance-pronunciation-item">
                <span className="guidance-pronunciation-lang">{block.label}</span>
                <p className="guidance-pronunciation-text">{block.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="guidance-translations-stack">
        {translationBlocks.map((block) => (
          <div key={block.code} className="guidance-trans-block">
            <div className="rel-trans-label-row">
              <span className="rel-trans-lang-pill">{block.label}</span>
              {block.source && <span className="rel-trans-source">{block.source}</span>}
            </div>
            {block.text ? (
              <blockquote className="guidance-english">
                &ldquo;{block.text}&rdquo;
              </blockquote>
            ) : (
              <p className="guidance-trans-loading">
                Loading verified {block.label} translation…
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="guidance-citation">{citation}</div>

      <div className="guidance-reflection-section">
        <div className="guidance-reflection-label-row">
          <span className="guidance-reflection-title">
            <PenLine size={12} aria-hidden="true" />
            <span>My Reflection Note</span>
          </span>
          {!editingNote && (
            <button
              type="button"
              className="guidance-note-btn"
              onClick={() => setEditingNote(true)}
            >
              <span>{reflection ? 'Edit note' : 'Write reflection'}</span>
            </button>
          )}
        </div>

        {!editingNote ? (
          reflection ? (
            <p className="guidance-reflection-text">{reflection}</p>
          ) : (
            <span className="guidance-reflection-placeholder">
              Add a personal takeaway, action item, or dua inspired by this{' '}
              {isAyah ? 'ayah' : 'hadith'}.
            </span>
          )
        ) : (
          <form className="guidance-reflection-form" onSubmit={handleSaveNote}>
            <div className="rel-prompt-chips">
              {REFLECTION_PROMPTS.map((prefix) => (
                <button
                  key={prefix}
                  type="button"
                  className="rel-quick-chip"
                  onClick={() =>
                    setNoteDraft((prev) => (prev.startsWith(prefix) ? prev : `${prefix}${prev}`))
                  }
                >
                  + {prefix.replace(': ', '')}
                </button>
              ))}
            </div>
            <textarea
              className="field-textarea"
              rows={2}
              maxLength={2000}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write your personal takeaway or reflection — saved privately inside your Guidance Vault…"
              autoFocus
            />
            <div className="guidance-reflection-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setNoteDraft(reflection);
                  setEditingNote(false);
                }}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Save Reflection
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}

/* ==========================================================================
   Sub-view 1: Today's Prayers (Note 4)
   ========================================================================== */
function TodayPrayersView({
  schedule,
  todayISO,
  prayerLogsByDate,
  completedCount,
  onTimeCount,
  todayTotalRakats = 0,
  todayJamaatCount = 0,
  todayGuidance,
  onSetPrayerStatus,
  onRequestExcuse,
  onNavigate,
  showToast,
}) {
  const [editingRakatPrayerId, setEditingRakatPrayerId] = useState(null);
  const [rakatDraft, setRakatDraft] = useState({ fard: 0, sunnah: 0, nafl: 0 });

  const recent14Days = useMemo(() => {
    const days = [];
    for (let i = 13; i >= 0; i -= 1) {
      days.push(addDaysISO(todayISO, -i));
    }
    return days;
  }, [todayISO]);

  const progressPct = Math.round((completedCount / 5) * 100);
  const currentPrayer = schedule.currentPrayer;
  const currentEntry = currentPrayer
    ? getLogEntry(prayerLogsByDate, todayISO, currentPrayer.id)
    : null;
  const isCurrentLogged = Boolean(currentEntry?.status);
  const showCurrentFocus = Boolean(currentPrayer && !isCurrentLogged && completedCount < 5);
  const heroMode = showCurrentFocus ? 'current' : 'next';
  const featuredWaqt = showCurrentFocus ? currentPrayer : schedule.nextPrayer;
  const dailyTip = featuredWaqt ? getDailyPrayerTip(featuredWaqt.id, todayISO) : null;

  const earlierPending = schedule.prayers.filter(
    (p) => p.hasPassed && !p.isCurrent && !getLogEntry(prayerLogsByDate, todayISO, p.id).status,
  );
  const earlierPendingNames =
    earlierPending.length <= 1
      ? earlierPending.map((p) => p.label).join('')
      : `${earlierPending.slice(0, -1).map((p) => p.label).join(', ')} & ${
          earlierPending[earlierPending.length - 1].label
        }`;

  const currentMasjidUpcoming =
    showCurrentFocus &&
    currentPrayer?.masjidTime instanceof Date &&
    Date.now() < currentPrayer.masjidTime.getTime();
  const currentMasjidCountdown = currentMasjidUpcoming
    ? formatCountdown(currentPrayer.masjidTime, new Date())
    : '';

  const openRakatEditor = (prayerId, currentRakats) => {
    const preset = PRAYER_RAKAT_PRESETS[prayerId] || { fard: 2, sunnah: 2, nafl: 0 };
    if (hasLoggedRakats(currentRakats)) {
      setRakatDraft({
        fard: currentRakats.fard ?? 0,
        sunnah: currentRakats.sunnah ?? 0,
        nafl: currentRakats.nafl ?? 0,
      });
    } else {
      setRakatDraft({ fard: preset.fard, sunnah: preset.sunnah, nafl: preset.nafl });
    }
    setEditingRakatPrayerId(prayerId);
  };

  const handleSaveRakats = async (prayer, status) => {
    const clean = normalizeRakats(rakatDraft);
    const ok = await onSetPrayerStatus(todayISO, prayer.id, status, '', clean);
    if (ok) {
      showToast?.({
        message: `${prayer.label} rakats saved: ${formatRakatSummary(clean)}.`,
      });
      setEditingRakatPrayerId(null);
    }
  };

  const handleQuickFillRakats = async (prayer, status) => {
    const preset = PRAYER_RAKAT_PRESETS[prayer.id];
    if (!preset) return;
    const nextRakats = { fard: preset.fard, sunnah: preset.sunnah, nafl: preset.nafl };
    const ok = await onSetPrayerStatus(todayISO, prayer.id, status, '', nextRakats);
    if (ok) {
      showToast?.({
        message: `${prayer.label} rakats saved: ${formatRakatSummary(nextRakats)}.`,
      });
      setEditingRakatPrayerId(null);
    }
  };

  const handleClearRakats = async (prayer, status) => {
    const ok = await onSetPrayerStatus(todayISO, prayer.id, status, '', {
      fard: null,
      sunnah: null,
      nafl: null,
    });
    if (ok) {
      showToast?.({ message: `${prayer.label} rakats cleared.` });
      setEditingRakatPrayerId(null);
    }
  };

  const handleToggleJamaat = async (prayer, status, entry) => {
    if (status !== 'on_time') return;
    const nextJamaat = !entry.inJamaat;
    const ok = await onSetPrayerStatus(todayISO, prayer.id, status, '', entry.rakats, nextJamaat);
    if (ok) {
      showToast?.({
        message: nextJamaat
          ? `${prayer.label} marked as prayed in Jama'at.`
          : `${prayer.label} updated to individual prayer.`,
      });
    }
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <MoonStar size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Today&apos;s Prayers</h1>
          <span className="religious-hijri-pill">{schedule.hijriDate}</span>
        </div>
        <div className="religious-context-right">
          <span className="project-context-owner">{schedule.gregorianDate}</span>
          <button
            type="button"
            className="religious-location-pill"
            onClick={() => onNavigate('settings')}
            title="Configure location, online timings & local masjid board"
          >
            <MapPin size={12} aria-hidden="true" />
            <span>{schedule.settings.cityLabel}</span>
            <span className="religious-dot-sep">·</span>
            <span>{schedule.settings.madhab === 'hanafi' ? 'Hanafi' : 'Shafi'}</span>
          </button>
        </div>
      </div>

      {/* Enriched Current / Next Prayer Hero Card */}
      <section
        className={`prayer-hero-card${heroMode === 'current' ? ' is-current-focus' : ''}`}
        aria-label={
          heroMode === 'current'
            ? 'Current prayer reminder and waqt details'
            : 'Next prayer countdown and waqt details'
        }
      >
        <div className="prayer-hero-top-row">
          <div className="prayer-hero-main">
            <div className="prayer-hero-eyebrow">
              {heroMode === 'current' ? (
                <>
                  <span className="prayer-live-dot" aria-hidden="true" />
                  <span>Current Prayer</span>
                  <span className="tc-inline-tag is-active">Running Now</span>
                </>
              ) : (
                <>
                  <Clock size={13} aria-hidden="true" />
                  <span>
                    Next Prayer{featuredWaqt?.isTomorrow ? ' (Tomorrow)' : ''}
                  </span>
                </>
              )}
              {schedule.timingSource === 'aladhan' && (
                <span className="rel-source-pill">Online API</span>
              )}
            </div>
            <div className="prayer-hero-title-row">
              <h2 className="prayer-hero-name">{featuredWaqt?.label}</h2>
              <span className="arabic-text prayer-hero-arabic" dir="rtl" lang="ar">
                {featuredWaqt?.arabic}
              </span>
              <span className="prayer-hero-window">
                {featuredWaqt?.formattedStart} – {featuredWaqt?.formattedEnd}
              </span>
            </div>
            <div className="prayer-hero-meta">
              {heroMode === 'current' ? (
                <>
                  <span className="prayer-hero-countdown is-current">
                    Waqt ends in {featuredWaqt?.remainingText}
                  </span>
                  <span className="religious-dot-sep">·</span>
                  <span className="prayer-hero-masjid-badge">
                    <Building2 size={12} aria-hidden="true" />
                    {currentMasjidUpcoming ? (
                      <>
                        Masjid: <strong>{featuredWaqt?.formattedMasjidTime}</strong> (in{' '}
                        {currentMasjidCountdown}, alert {featuredWaqt?.formattedMasjidAlertTime})
                      </>
                    ) : (
                      <>
                        Masjid Jama&apos;at: <strong>{featuredWaqt?.formattedMasjidTime}</strong> ·
                        Waqt open until {featuredWaqt?.formattedEnd}
                      </>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span className="prayer-hero-countdown">Waqt in {schedule.countdownText}</span>
                  <span className="religious-dot-sep">·</span>
                  <span className="prayer-hero-masjid-badge">
                    <Building2 size={12} aria-hidden="true" />
                    Masjid: <strong>{featuredWaqt?.formattedMasjidTime}</strong> (alert{' '}
                    {featuredWaqt?.masjidAlertLeadMinutes ||
                      schedule.settings.masjidAlertLeadMinutes}
                    m before at {featuredWaqt?.formattedMasjidAlertTime})
                  </span>
                </>
              )}
            </div>
            <div className="prayer-hero-submeta">
              {heroMode === 'next' && completedCount === 5 ? (
                <span className="prayer-all-done-chip">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>Alhamdulillah · All 5 prayers logged today</span>
                </span>
              ) : heroMode === 'next' && currentPrayer && isCurrentLogged ? (
                <span className="prayer-current-chip is-done">
                  <Check size={11} aria-hidden="true" />
                  <span>
                    {currentPrayer.label} logged ({STATUS_LABELS[currentEntry.status]}) · ends in{' '}
                    {currentPrayer.remainingText}
                  </span>
                </span>
              ) : null}
              <span className="prayer-hero-sunrise">
                <Sunrise size={13} aria-hidden="true" />
                Sunrise {schedule.sunriseFormatted}
              </span>
              <span className="prayer-hero-sunrise">
                <Moon size={13} aria-hidden="true" />
                Midnight {schedule.midnightFormatted}
              </span>
            </div>
          </div>

          <div className="prayer-hero-progress">
            <div className="prayer-hero-progress-top">
              <span className="prayer-hero-progress-label">Daily Progress</span>
              <span className="prayer-hero-progress-value">{completedCount}/5 logged</span>
            </div>
            <div className="prayer-progress-track" aria-hidden="true">
              <div className="prayer-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="prayer-hero-progress-sub">
              {onTimeCount} on time · {5 - completedCount} remaining
              {todayTotalRakats > 0 ? ` · ${todayTotalRakats} rakats` : ''}
              {todayJamaatCount > 0 ? ` · ${todayJamaatCount} in Jama'at` : ''}
            </span>
          </div>
        </div>

        {heroMode === 'current' && featuredWaqt && (
          <div className="prayer-hero-active-reminder" role="status">
            <div className="prayer-hero-reminder-copy">
              <Clock size={14} aria-hidden="true" />
              <span>
                Time is open — pause for a few calm minutes to offer{' '}
                <strong>{featuredWaqt.label}</strong> before {featuredWaqt.formattedEnd}.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSetPrayerStatus(todayISO, featuredWaqt.id, 'on_time')}
            >
              <Check size={13} aria-hidden="true" />
              <span>Mark {featuredWaqt.label} On Time</span>
            </button>
          </div>
        )}

        {earlierPending.length > 0 && (
          <div className="prayer-hero-pending-strip" role="note">
            <Info size={14} aria-hidden="true" />
            <span>
              <strong>Gentle reminder:</strong> {earlierPendingNames} from earlier today{' '}
              {earlierPending.length === 1 ? 'is' : 'are'} still unlogged.{' '}
              {heroMode === 'current' ? (
                <>
                  Focus on <strong>{featuredWaqt?.label}</strong> first, then offer Qada or update{' '}
                  {earlierPending.length === 1 ? 'its' : 'their'} status below whenever you can.
                </>
              ) : (
                <>
                  Offer Qada with ease or update {earlierPending.length === 1 ? 'its' : 'their'}{' '}
                  status below — every sincere step counts.
                </>
              )}
            </span>
          </div>
        )}

        {dailyTip && featuredWaqt && (
          <div className="prayer-hero-tip-strip">
            <Sparkles size={14} className="religious-accent-icon" aria-hidden="true" />
            <div className="prayer-hero-tip-copy">
              <strong>
                {featuredWaqt.label} Daily Tip &amp; Sunnah ({dailyTip.sunnah}):
              </strong>{' '}
              <span>{dailyTip.tip}</span>{' '}
              <span className="prayer-hero-tip-source">— {dailyTip.source}</span>
            </div>
          </div>
        )}
      </section>

      {/* 5-row checkoff card */}
      <section className="prayer-list-card" aria-label="Five daily prayers">
        <div className="prayer-list-header">
          <h2 className="religious-card-title">Daily Prayers</h2>
          <span className="religious-card-hint">
            Official Start–End window · Local Masjid alert fires{' '}
            {schedule.settings.masjidAlertLeadMinutes || 10} min before Masjid time
          </span>
        </div>

        <div className="prayer-rows">
          {schedule.prayers.map((prayer) => {
            const entry = getLogEntry(prayerLogsByDate, todayISO, prayer.id);
            const status = entry.status;
            const isLogged = status === 'on_time' || status === 'qada' || status === 'excused';
            const stateBadge = status
              ? STATUS_LABELS[status]
              : prayer.isCurrent
                ? 'Current'
                : prayer.hasPassed
                  ? 'Pending'
                  : 'Upcoming';

            return (
              <div
                key={prayer.id}
                className={`prayer-row-wrap${status ? ` is-${status}` : ''}${
                  prayer.isCurrent ? ' is-current' : ''
                }`}
              >
                <div className="prayer-row-main">
                  <button
                    type="button"
                    className={`prayer-check-circle${status ? ` is-${status}` : ''}`}
                    aria-pressed={isLogged}
                    aria-label={
                      status === 'on_time'
                        ? `Clear ${prayer.label} log`
                        : `Mark ${prayer.label} as On Time`
                    }
                    onClick={() =>
                      onSetPrayerStatus(todayISO, prayer.id, status === 'on_time' ? null : 'on_time')
                    }
                  >
                    {status === 'on_time' && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
                    {status === 'qada' && <span className="prayer-circle-letter">Q</span>}
                    {status === 'excused' && <span className="prayer-circle-letter">E</span>}
                  </button>

                  <div className="prayer-row-info">
                    <div className="prayer-row-name-line">
                      <span className="prayer-row-name">{prayer.label}</span>
                      <span className="arabic-text prayer-row-arabic" dir="rtl" lang="ar">
                        {prayer.arabic}
                      </span>
                      <span
                        className={`prayer-state-badge${
                          status
                            ? ` is-${status}`
                            : prayer.isCurrent
                              ? ' is-current'
                              : prayer.hasPassed
                                ? ' is-pending'
                                : ''
                        }`}
                      >
                        {stateBadge}
                      </span>
                      {status === 'on_time' && entry.inJamaat && (
                        <span className="prayer-jamaat-badge" title="Prayed in Jama'at">
                          <Users size={10} aria-hidden="true" />
                          <span>Jama&apos;at</span>
                        </span>
                      )}
                    </div>

                    <div className="prayer-row-times">
                      <span className="prayer-window-text">
                        {prayer.formattedStart} – {prayer.formattedEnd}
                      </span>
                      <span
                        className="prayer-masjid-pill"
                        title={`Alert ${prayer.masjidAlertLeadMinutes || 10}m before at ${prayer.formattedMasjidAlertTime}`}
                      >
                        <Building2 size={11} aria-hidden="true" />
                        <span>Masjid {prayer.formattedMasjidTime}</span>
                      </span>
                    </div>
                  </div>

                  <div className="prayer-status-actions" role="group" aria-label={`${prayer.label} status`}>
                    {[
                      { id: 'on_time', label: 'On Time' },
                      { id: 'qada', label: 'Qada' },
                      { id: 'excused', label: 'Excused' },
                    ].map((opt) => {
                      const active = status === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`prayer-status-btn${active ? ` is-active is-${opt.id}` : ''}`}
                          aria-pressed={active}
                          onClick={() => {
                            if (opt.id === 'excused' && !active) {
                              onRequestExcuse(todayISO, prayer.id, prayer.label, entry.excuseNote);
                              return;
                            }
                            onSetPrayerStatus(todayISO, prayer.id, active ? null : opt.id);
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {status === 'excused' && entry.excuseNote && (
                  <div className="prayer-excuse-note-bar">
                    <span>
                      <strong>Excuse note:</strong> {entry.excuseNote}
                    </span>
                    <button
                      type="button"
                      className="religious-link-btn"
                      onClick={() =>
                        onRequestExcuse(todayISO, prayer.id, prayer.label, entry.excuseNote)
                      }
                    >
                      Edit note
                    </button>
                  </div>
                )}

                {(status === 'on_time' || status === 'qada') && (() => {
                  const isQada = status === 'qada';
                  const jamaatActive = status === 'on_time' && entry.inJamaat;
                  return (
                  <div className="prayer-rakat-bar">
                    <div className="prayer-subcontrols-row">
                      <button
                        type="button"
                        role="switch"
                        disabled={isQada}
                        aria-checked={jamaatActive}
                        className={`jamaat-toggle-btn${jamaatActive ? ' is-active' : ''}`}
                        onClick={() => handleToggleJamaat(prayer, status, entry)}
                        title={
                          isQada
                            ? "Qada prayers are prayed solo (Jama'at disabled)"
                            : jamaatActive
                              ? "Prayed in Jama'at — click to switch to solo"
                              : "Mark as prayed in Jama'at (mosque or group congregation)"
                        }
                      >
                        <Users size={12} aria-hidden="true" />
                        <span>
                          {isQada ? 'Solo (Qada)' : jamaatActive ? "In Jama'at" : "Jama'at"}
                        </span>
                      </button>

                      {editingRakatPrayerId !== prayer.id && hasLoggedRakats(entry.rakats) ? (
                        <div className="prayer-rakat-summary-row">
                          <div className="prayer-rakat-pills">
                            {typeof entry.rakats.fard === 'number' && (
                              <span className="rakat-pill rakat-pill--fard">
                                {entry.rakats.fard} Fard
                              </span>
                            )}
                            {typeof entry.rakats.sunnah === 'number' && (
                              <span className="rakat-pill rakat-pill--sunnah">
                                {entry.rakats.sunnah} Sunnah
                              </span>
                            )}
                            {typeof entry.rakats.nafl === 'number' && (
                              <span className="rakat-pill rakat-pill--nafl">
                                {entry.rakats.nafl} Nafl
                              </span>
                            )}
                            <span className="rakat-pill-total">
                              Total: {getTotalRakats(entry.rakats)} rakats
                            </span>
                          </div>
                          <button
                            type="button"
                            className="religious-link-btn"
                            onClick={() => openRakatEditor(prayer.id, entry.rakats)}
                          >
                            Edit Rakats
                          </button>
                        </div>
                      ) : editingRakatPrayerId !== prayer.id ? (
                        <div className="prayer-rakat-summary-row">
                          <button
                            type="button"
                            className="guidance-note-btn"
                            onClick={() => openRakatEditor(prayer.id, entry.rakats)}
                          >
                            <span>+ Log Rakats (optional)</span>
                          </button>
                          {PRAYER_RAKAT_PRESETS[prayer.id] && (
                            <button
                              type="button"
                              className="rel-quick-chip"
                              onClick={() => handleQuickFillRakats(prayer, status)}
                            >
                              Quick fill: {PRAYER_RAKAT_PRESETS[prayer.id].label}
                            </button>
                          )}
                        </div>
                      ) : null}
                    </div>

                    {editingRakatPrayerId === prayer.id && (
                      <div className="prayer-rakat-editor">
                        <div className="rakat-editor-grid">
                          <div className="rakat-editor-field">
                            <label htmlFor={`rakat-${prayer.id}-fard`}>Fard</label>
                            <NumericStepper
                              id={`rakat-${prayer.id}-fard`}
                              value={rakatDraft.fard}
                              min={0}
                              max={20}
                              compact
                              ariaLabel={`${prayer.label} Fard rakats`}
                              onChange={(val) => setRakatDraft((prev) => ({ ...prev, fard: val }))}
                            />
                          </div>
                          <div className="rakat-editor-field">
                            <label htmlFor={`rakat-${prayer.id}-sunnah`}>Sunnah</label>
                            <NumericStepper
                              id={`rakat-${prayer.id}-sunnah`}
                              value={rakatDraft.sunnah}
                              min={0}
                              max={30}
                              compact
                              ariaLabel={`${prayer.label} Sunnah rakats`}
                              onChange={(val) => setRakatDraft((prev) => ({ ...prev, sunnah: val }))}
                            />
                          </div>
                          <div className="rakat-editor-field">
                            <label htmlFor={`rakat-${prayer.id}-nafl`}>Nafl</label>
                            <NumericStepper
                              id={`rakat-${prayer.id}-nafl`}
                              value={rakatDraft.nafl}
                              min={0}
                              max={50}
                              compact
                              ariaLabel={`${prayer.label} Nafl rakats`}
                              onChange={(val) => setRakatDraft((prev) => ({ ...prev, nafl: val }))}
                            />
                          </div>
                        </div>

                        <div className="rakat-editor-actions">
                          {PRAYER_RAKAT_PRESETS[prayer.id] && (
                            <button
                              type="button"
                              className="rel-quick-chip"
                              onClick={() => {
                                const p = PRAYER_RAKAT_PRESETS[prayer.id];
                                setRakatDraft({ fard: p.fard, sunnah: p.sunnah, nafl: p.nafl });
                              }}
                            >
                              Use Standard ({PRAYER_RAKAT_PRESETS[prayer.id].label})
                            </button>
                          )}
                          <div className="rakat-editor-right">
                            {hasLoggedRakats(entry.rakats) && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleClearRakats(prayer, status)}
                              >
                                Clear Rakats
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingRakatPrayerId(null)}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSaveRakats(prayer, status)}
                            >
                              Save Rakats
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-column summary */}
      <div className="religious-two-col">
        <section className="religious-panel" aria-label="Today's guidance preview">
          <div className="religious-panel-header">
            <h2 className="religious-card-title">
              <Sparkles size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Today&apos;s Guidance</span>
            </h2>
            <button
              type="button"
              className="religious-link-btn"
              onClick={() => onNavigate('guidance')}
            >
              <span>Open Daily Guidance</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
          {todayGuidance ? (
            <div className="guidance-preview-stack">
              <div className="guidance-preview-item">
                <span className="guidance-type-pill guidance-type-pill--ayah">
                  Quran · {todayGuidance.ayah_ref}
                </span>
                <p className="guidance-preview-text">
                  &ldquo;{todayGuidance.ayah_english}&rdquo;
                </p>
              </div>
              <div className="guidance-preview-item">
                <span className="guidance-type-pill guidance-type-pill--hadith">
                  {todayGuidance.hadith_collection} · Sahih
                </span>
                <p className="guidance-preview-text">
                  &ldquo;{todayGuidance.hadith_english.slice(0, 150)}
                  {todayGuidance.hadith_english.length > 150 ? '…' : ''}&rdquo;
                </p>
              </div>
            </div>
          ) : (
            <p className="religious-empty-copy">Preparing today&apos;s Ayah and Sahih Hadith…</p>
          )}
        </section>

        <section className="religious-panel" aria-label="14-day prayer consistency">
          <div className="religious-panel-header">
            <h2 className="religious-card-title">
              <Calendar size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>Recent 14 Days</span>
            </h2>
            <button
              type="button"
              className="religious-link-btn"
              onClick={() => onNavigate('history')}
            >
              <span>Monthly History</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
          <div className="mini-matrix-wrap">
            {PRAYER_LIST.map((prayer) => (
              <div key={prayer.id} className="mini-matrix-row">
                <span className="mini-matrix-label">{prayer.label}</span>
                <div className="mini-matrix-cells">
                  {recent14Days.map((dateISO) => {
                    const status = getLogEntry(prayerLogsByDate, dateISO, prayer.id).status || 'none';
                    return (
                      <span
                        key={dateISO}
                        className={`matrix-dot is-${status}`}
                        title={`${dateISO} · ${prayer.label}: ${STATUS_LABELS[status] || 'Not logged'}`}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="matrix-legend">
            <span><i className="matrix-dot is-on_time" /> On Time</span>
            <span><i className="matrix-dot is-qada" /> Qada</span>
            <span><i className="matrix-dot is-excused" /> Excused</span>
            <span><i className="matrix-dot is-none" /> Unlogged</span>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ==========================================================================
   Sub-view 2: Daily Guidance (Note 5: Arabic + max 2 verified translations)
   ========================================================================== */
function DailyGuidanceView({
  schedule,
  todayGuidance,
  midnightCountdown,
  selectedLangs,
  onUpdateTranslationLanguages,
  onToggleBookmark,
  onSaveReflection,
  onCopy,
  onOpenDetails,
  onEnsureTranslations,
  onNavigate,
}) {
  const lang1 = selectedLangs[0] || 'en';
  const lang2 = selectedLangs[1] || 'none';

  const lang1Options = TRANSLATION_LANGUAGES.map((l) => ({
    value: l.code,
    label: `${l.label} (${l.nativeLabel})`,
    meta: l.quranSource,
  }));

  const lang2Options = [
    { value: 'none', label: 'None (1 translation only)', meta: 'Keep cards extra compact' },
    ...TRANSLATION_LANGUAGES.filter((l) => l.code !== lang1).map((l) => ({
      value: l.code,
      label: `${l.label} (${l.nativeLabel})`,
      meta: l.quranSource,
    })),
  ];

  const handleLang1Change = (nextCode) => {
    const next = nextCode === lang2 ? [nextCode] : lang2 === 'none' ? [nextCode] : [nextCode, lang2];
    onUpdateTranslationLanguages(next);
  };

  const handleLang2Change = (nextCode) => {
    if (nextCode === 'none') {
      onUpdateTranslationLanguages([lang1]);
    } else {
      onUpdateTranslationLanguages([lang1, nextCode]);
    }
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <BookOpen size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Daily Guidance</h1>
          <span className="religious-hijri-pill">{schedule.hijriDate}</span>
        </div>
        <div className="religious-context-right">
          <span className="religious-vault-badge">
            <Archive size={12} aria-hidden="true" />
            <span>Auto-saved to Guidance Vault</span>
          </span>
          {midnightCountdown && (
            <span className="religious-regen-pill">Next guidance in {midnightCountdown}</span>
          )}
        </div>
      </div>

      {/* Authentic Translation Selector Bar */}
      <div className="guidance-lang-bar">
        <div className="guidance-lang-left">
          <Languages size={15} className="religious-accent-icon" aria-hidden="true" />
          <span className="guidance-lang-label">Languages</span>
          <span className="guidance-arabic-pill">Arabic (Always On)</span>
          <span className="guidance-lang-hint">Select up to 2 verified translations</span>
        </div>
        <div className="guidance-lang-selects">
          <div className="guidance-lang-select-wrap">
            <span className="guidance-lang-slot">1st</span>
            <CustomSelect
              value={lang1}
              options={lang1Options}
              onChange={handleLang1Change}
              ariaLabel="First translation language"
            />
          </div>
          <div className="guidance-lang-select-wrap">
            <span className="guidance-lang-slot">2nd</span>
            <CustomSelect
              value={lang2}
              options={lang2Options}
              onChange={handleLang2Change}
              ariaLabel="Second translation language"
            />
          </div>
        </div>
      </div>

      {!todayGuidance ? (
        <div className="religious-panel religious-loading-card">
          <Sparkles size={22} className="religious-accent-icon" aria-hidden="true" />
          <p className="religious-empty-copy">
            Loading today&apos;s Quranic Ayah &amp; authentic Sahih Hadith…
          </p>
        </div>
      ) : (
        <div className="guidance-dual-grid">
          <GuidanceEntryCard
            kind="ayah"
            log={todayGuidance}
            selectedLangs={selectedLangs}
            onToggleBookmark={onToggleBookmark}
            onSaveReflection={onSaveReflection}
            onCopy={onCopy}
            onOpenDetails={onOpenDetails}
            onEnsureTranslations={onEnsureTranslations}
          />
          <GuidanceEntryCard
            kind="hadith"
            log={todayGuidance}
            selectedLangs={selectedLangs}
            onToggleBookmark={onToggleBookmark}
            onSaveReflection={onSaveReflection}
            onCopy={onCopy}
            onOpenDetails={onOpenDetails}
            onEnsureTranslations={onEnsureTranslations}
          />
        </div>
      )}

      <div className="guidance-footer-banner">
        <div className="guidance-footer-banner-copy">
          <strong>Authentic Sources Only · 100% Free &amp; Permanently Archived</strong>
          <span>
            Quran: Uthmani script, Sahih International (EN), Muhiuddin Khan (BN) &amp; AlQuran
            Cloud. Hadith: Sahih al-Bukhari &amp; Sahih Muslim via verified CDN editions.
          </span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onNavigate('vault')}
        >
          <span>Open Guidance Vault</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ==========================================================================
   Sub-view 3: Guidance Vault (Note 6: Calendar-wise + Filters + Reflections)
   ========================================================================== */
function GuidanceVaultView({
  guidanceLogs,
  todayISO,
  selectedLangs,
  highlightedDate,
  onClearHighlight,
  onToggleBookmark,
  onSaveReflection,
  onCopy,
  onOpenDetails,
  onEnsureTranslations,
}) {
  const [viewMode, setViewMode] = useState('calendar'); // calendar | list
  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState('all'); // all | ayah | hadith | bookmarked | reflections
  const [calYear, setCalYear] = useState(() => Number(todayISO.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(todayISO.slice(5, 7)) - 1);
  const [selectedDate, setSelectedDate] = useState(highlightedDate || todayISO);
  const [listYearFilter, setListYearFilter] = useState('all');
  const [listMonthFilter, setListMonthFilter] = useState('all');

  useEffect(() => {
    if (highlightedDate) {
      setSelectedDate(highlightedDate);
      setCalYear(Number(highlightedDate.slice(0, 4)));
      setCalMonth(Number(highlightedDate.slice(5, 7)) - 1);
    }
  }, [highlightedDate]);

  useEffect(() => {
    if (!highlightedDate) return undefined;
    const timer = setTimeout(() => onClearHighlight?.(), 4000);
    return () => clearTimeout(timer);
  }, [highlightedDate, onClearHighlight]);

  const logsByDate = useMemo(() => {
    const map = {};
    for (const log of guidanceLogs) {
      if (log?.log_date) map[log.log_date] = log;
    }
    return map;
  }, [guidanceLogs]);

  const availableYears = useMemo(() => {
    const set = new Set([Number(todayISO.slice(0, 4))]);
    for (const log of guidanceLogs) {
      const y = Number(String(log.log_date || '').slice(0, 4));
      if (Number.isFinite(y) && y > 2000) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [guidanceLogs, todayISO]);

  const stats = useMemo(() => {
    let reflections = 0;
    let bookmarked = 0;
    for (const log of guidanceLogs) {
      if (log.ayah_reflection?.trim()) reflections += 1;
      if (log.hadith_reflection?.trim()) reflections += 1;
      if (log.ayah_bookmarked) bookmarked += 1;
      if (log.hadith_bookmarked) bookmarked += 1;
    }
    return { totalDays: guidanceLogs.length, reflections, bookmarked };
  }, [guidanceLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guidanceLogs
      .filter((log) => {
        if (listYearFilter !== 'all' && !String(log.log_date || '').startsWith(String(listYearFilter))) {
          return false;
        }
        if (
          listMonthFilter !== 'all' &&
          String(log.log_date || '').slice(5, 7) !== String(listMonthFilter)
        ) {
          return false;
        }

        const qMatches = (fields) =>
          !q || fields.some((v) => String(v || '').toLowerCase().includes(q));

        const ayahMatch = qMatches([
          log.ayah_surah,
          log.ayah_ref,
          log.ayah_english,
          log.ayah_arabic,
          log.ayah_reflection,
          log.ayah_translations?.bn,
        ]);
        const hadithMatch = qMatches([
          log.hadith_collection,
          log.hadith_ref,
          log.hadith_english,
          log.hadith_arabic,
          log.hadith_reflection,
          log.hadith_translations?.bn,
        ]);

        const ayahAllowed =
          filterKind === 'all' ||
          filterKind === 'ayah' ||
          (filterKind === 'bookmarked' && log.ayah_bookmarked) ||
          (filterKind === 'reflections' && Boolean(log.ayah_reflection?.trim()));
        const hadithAllowed =
          filterKind === 'all' ||
          filterKind === 'hadith' ||
          (filterKind === 'bookmarked' && log.hadith_bookmarked) ||
          (filterKind === 'reflections' && Boolean(log.hadith_reflection?.trim()));

        return (ayahAllowed && ayahMatch) || (hadithAllowed && hadithMatch);
      })
      .map((log) => {
        const qMatches = (fields) =>
          !q || fields.some((v) => String(v || '').toLowerCase().includes(q));

        const showAyah =
          (filterKind === 'all' ||
            filterKind === 'ayah' ||
            (filterKind === 'bookmarked' && log.ayah_bookmarked) ||
            (filterKind === 'reflections' && Boolean(log.ayah_reflection?.trim()))) &&
          qMatches([
            log.ayah_surah,
            log.ayah_ref,
            log.ayah_english,
            log.ayah_arabic,
            log.ayah_reflection,
            log.ayah_translations?.bn,
          ]);
        const showHadith =
          (filterKind === 'all' ||
            filterKind === 'hadith' ||
            (filterKind === 'bookmarked' && log.hadith_bookmarked) ||
            (filterKind === 'reflections' && Boolean(log.hadith_reflection?.trim()))) &&
          qMatches([
            log.hadith_collection,
            log.hadith_ref,
            log.hadith_english,
            log.hadith_arabic,
            log.hadith_reflection,
            log.hadith_translations?.bn,
          ]);

        return { log, showAyah, showHadith };
      });
  }, [guidanceLogs, search, filterKind, listYearFilter, listMonthFilter]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const days = getDaysInMonth(calYear, calMonth);
    const blanks = Array.from({ length: firstWeekday }, (_, i) => ({ empty: true, key: `b-${i}` }));
    const filled = days.map((iso) => ({ empty: false, key: iso, iso, log: logsByDate[iso] || null }));
    return [...blanks, ...filled];
  }, [calYear, calMonth, logsByDate]);

  const shiftCalMonth = (delta) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const activeCalLog = logsByDate[selectedDate] || null;
  const monthOptions = MONTH_NAMES.map((name, idx) => ({
    value: idx,
    label: name,
  }));
  const yearOptions = availableYears.map((y) => ({
    value: y,
    label: String(y),
  }));

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Archive size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Guidance Vault</h1>
          <span className="project-role-pill">
            {stats.totalDays} {stats.totalDays === 1 ? 'day' : 'days'} archived
          </span>
        </div>

        <div className="religious-context-right">
          <div className="vault-view-toggle" role="group" aria-label="Vault display mode">
            <button
              type="button"
              className={`vault-view-btn${viewMode === 'calendar' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'calendar'}
              onClick={() => setViewMode('calendar')}
            >
              <CalendarDays size={13} aria-hidden="true" />
              <span>Calendar View</span>
            </button>
            <button
              type="button"
              className={`vault-view-btn${viewMode === 'list' ? ' is-active' : ''}`}
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <List size={13} aria-hidden="true" />
              <span>Timeline List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clarified KPI strip */}
      <div className="religious-kpi-grid religious-kpi-grid--3">
        <div className="religious-kpi-card">
          <span className="religious-kpi-label">Days Auto-Archived</span>
          <span className="religious-kpi-value">{stats.totalDays}</span>
          <span className="religious-kpi-sub">All daily Ayahs &amp; Hadiths saved automatically</span>
        </div>
        <div className="religious-kpi-card">
          <span className="religious-kpi-label">Bookmarked Items</span>
          <span className="religious-kpi-value">{stats.bookmarked}</span>
          <span className="religious-kpi-sub">Ayahs &amp; Hadiths starred for quick return</span>
        </div>
        <div className="religious-kpi-card">
          <span className="religious-kpi-label">Saved Reflection Notes</span>
          <span className="religious-kpi-value">{stats.reflections}</span>
          <span className="religious-kpi-sub">Your private notes &amp; takeaways written on entries</span>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <div className="vault-calendar-layout">
          <section className="religious-panel vault-calendar-card" aria-label="Guidance archive calendar">
            <div className="vault-cal-header">
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => shiftCalMonth(-1)}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <div className="vault-cal-selects">
                <CustomSelect
                  value={calMonth}
                  options={monthOptions}
                  onChange={setCalMonth}
                  ariaLabel="Vault calendar month"
                />
                <CustomSelect
                  value={calYear}
                  options={yearOptions}
                  onChange={setCalYear}
                  ariaLabel="Vault calendar year"
                />
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => shiftCalMonth(1)}
                aria-label="Next month"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="vault-cal-weekdays">
              {WEEKDAY_SHORT.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>

            <div className="vault-cal-grid">
              {calendarCells.map((cell) => {
                if (cell.empty) {
                  return <div key={cell.key} className="vault-cal-empty" />;
                }
                const hasLog = Boolean(cell.log);
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayISO;
                const hasBookmark = Boolean(
                  cell.log?.ayah_bookmarked || cell.log?.hadith_bookmarked,
                );
                const hasNote = Boolean(
                  cell.log?.ayah_reflection?.trim() || cell.log?.hadith_reflection?.trim(),
                );

                return (
                  <button
                    key={cell.key}
                    type="button"
                    className={`vault-cal-day${hasLog ? ' has-entry' : ''}${
                      isSelected ? ' is-selected' : ''
                    }${isToday ? ' is-today' : ''}`}
                    onClick={() => setSelectedDate(cell.iso)}
                    title={
                      hasLog
                        ? `${cell.iso}: ${cell.log.ayah_surah} & ${cell.log.hadith_collection}`
                        : `${cell.iso}: No archived guidance`
                    }
                  >
                    <span className="vault-cal-num">{Number(cell.iso.slice(8))}</span>
                    {hasLog && (
                      <span className="vault-cal-dots" aria-hidden="true">
                        <i className="v-dot-entry" />
                        {hasBookmark && <i className="v-dot-bookmark" />}
                        {hasNote && <i className="v-dot-note" />}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="matrix-legend">
              <span><i className="vault-legend-dot is-entry" /> Archived</span>
              <span><i className="vault-legend-dot is-bookmark" /> Bookmarked</span>
              <span><i className="vault-legend-dot is-note" /> Has Reflection Note</span>
            </div>
          </section>

          <div className="vault-selected-day-panel">
            <div className="vault-day-header">
              <span className="vault-day-date">{formatDateHeading(selectedDate, todayISO)}</span>
              <span className="vault-day-raw">{selectedDate}</span>
            </div>

            {activeCalLog ? (
              <div className="guidance-dual-grid">
                <GuidanceEntryCard
                  kind="ayah"
                  log={activeCalLog}
                  selectedLangs={selectedLangs}
                  onToggleBookmark={onToggleBookmark}
                  onSaveReflection={onSaveReflection}
                  onCopy={onCopy}
                  onOpenDetails={onOpenDetails}
                  onEnsureTranslations={onEnsureTranslations}
                  compact
                />
                <GuidanceEntryCard
                  kind="hadith"
                  log={activeCalLog}
                  selectedLangs={selectedLangs}
                  onToggleBookmark={onToggleBookmark}
                  onSaveReflection={onSaveReflection}
                  onCopy={onCopy}
                  onOpenDetails={onOpenDetails}
                  onEnsureTranslations={onEnsureTranslations}
                  compact
                />
              </div>
            ) : (
              <div className="religious-panel religious-loading-card">
                <Archive size={22} className="religious-accent-icon" aria-hidden="true" />
                <p className="religious-empty-copy">
                  No daily guidance archived for {selectedDate}. Select any highlighted date on the
                  calendar to read its Ayah, Hadith &amp; reflection notes.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="vault-toolbar">
            <div className="vault-search-wrap">
              <Search size={14} className="vault-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="field-input vault-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search surah, Bangla/English text, hadith collection, or reflection note…"
                aria-label="Search Guidance Vault"
              />
            </div>

            <div className="vault-filter-pills" role="tablist" aria-label="Filter archive entries">
              {[
                { id: 'all', label: 'All' },
                { id: 'ayah', label: 'Quran Ayahs' },
                { id: 'hadith', label: 'Hadiths' },
                { id: 'bookmarked', label: 'Bookmarked' },
                { id: 'reflections', label: 'With Notes' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={filterKind === opt.id}
                  className={`vault-filter-btn${filterKind === opt.id ? ' is-active' : ''}`}
                  onClick={() => setFilterKind(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="vault-select-filters">
              <CustomSelect
                value={listYearFilter}
                options={[
                  { value: 'all', label: 'All Years' },
                  ...availableYears.map((y) => ({ value: String(y), label: String(y) })),
                ]}
                onChange={setListYearFilter}
                ariaLabel="Filter archive by year"
              />
              <CustomSelect
                value={listMonthFilter}
                options={[
                  { value: 'all', label: 'All Months' },
                  ...MONTH_NAMES.map((name, idx) => ({
                    value: String(idx + 1).padStart(2, '0'),
                    label: name,
                  })),
                ]}
                onChange={setListMonthFilter}
                ariaLabel="Filter archive by month"
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="religious-panel religious-loading-card">
              <Archive size={22} className="religious-accent-icon" aria-hidden="true" />
              <p className="religious-empty-copy">
                No Guidance Vault entries match your search or filters.
              </p>
            </div>
          ) : (
            <div className="vault-days-list">
              {filteredLogs.map(({ log, showAyah, showHadith }) => {
                const isHighlighted = highlightedDate && log.log_date === highlightedDate;
                return (
                  <section
                    key={log.id}
                    className={`vault-day-group${isHighlighted ? ' is-highlighted' : ''}`}
                  >
                    <div className="vault-day-header">
                      <span className="vault-day-date">
                        {formatDateHeading(log.log_date, todayISO)}
                      </span>
                      <span className="vault-day-raw">{log.log_date}</span>
                    </div>
                    <div className={`guidance-dual-grid${showAyah && showHadith ? '' : ' is-single'}`}>
                      {showAyah && (
                        <GuidanceEntryCard
                          kind="ayah"
                          log={log}
                          selectedLangs={selectedLangs}
                          onToggleBookmark={onToggleBookmark}
                          onSaveReflection={onSaveReflection}
                          onCopy={onCopy}
                          onOpenDetails={onOpenDetails}
                          onEnsureTranslations={onEnsureTranslations}
                          compact
                        />
                      )}
                      {showHadith && (
                        <GuidanceEntryCard
                          kind="hadith"
                          log={log}
                          selectedLangs={selectedLangs}
                          onToggleBookmark={onToggleBookmark}
                          onSaveReflection={onSaveReflection}
                          onCopy={onCopy}
                          onOpenDetails={onOpenDetails}
                          onEnsureTranslations={onEnsureTranslations}
                          compact
                        />
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   Sub-view 4: Month-wise History (Note 3: Full-width + Streaks + Feedback)
   ========================================================================== */
function MonthlyHistoryView({
  prayerLogsByDate,
  todayISO,
  monthLoading,
  onLoadMonthLogs,
  onSetPrayerStatus,
  showToast,
}) {
  const todayYear = Number(todayISO.slice(0, 4));
  const todayMonth = Number(todayISO.slice(5, 7)) - 1;

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth, setViewMonth] = useState(todayMonth);
  const [lastFeedback, setLastFeedback] = useState(null);
  const [pickerTarget, setPickerTarget] = useState(null);

  useEffect(() => {
    onLoadMonthLogs?.(viewYear, viewMonth);
  }, [viewYear, viewMonth, onLoadMonthLogs]);

  const monthDays = useMemo(() => getDaysInMonth(viewYear, viewMonth), [viewYear, viewMonth]);

  const metrics = useMemo(() => {
    let logged = 0;
    let onTime = 0;
    let qada = 0;
    let excused = 0;
    let jamaatCount = 0;
    let perfectDays = 0;
    let activeDays = 0;
    let monthTotalRakats = 0;
    let monthFardRakats = 0;
    let monthSunnahRakats = 0;
    let monthNaflRakats = 0;
    const perPrayerStats = Object.fromEntries(
      PRAYER_LIST.map((p) => [p.id, { id: p.id, label: p.label, logged: 0, onTime: 0 }]),
    );
    const totalPossible = monthDays.length * 5;

    for (const d of monthDays) {
      let dayLogged = 0;
      for (const p of PRAYER_LIST) {
        const entry = getLogEntry(prayerLogsByDate, d, p.id);
        const s = entry.status;
        if (s === 'on_time') {
          logged += 1;
          onTime += 1;
          dayLogged += 1;
          perPrayerStats[p.id].logged += 1;
          perPrayerStats[p.id].onTime += 1;
          if (entry.inJamaat) jamaatCount += 1;
          if (typeof entry.rakats?.fard === 'number') monthFardRakats += entry.rakats.fard;
          if (typeof entry.rakats?.sunnah === 'number') monthSunnahRakats += entry.rakats.sunnah;
          if (typeof entry.rakats?.nafl === 'number') monthNaflRakats += entry.rakats.nafl;
          monthTotalRakats += getTotalRakats(entry.rakats);
        } else if (s === 'qada') {
          logged += 1;
          qada += 1;
          dayLogged += 1;
          perPrayerStats[p.id].logged += 1;
          if (typeof entry.rakats?.fard === 'number') monthFardRakats += entry.rakats.fard;
          if (typeof entry.rakats?.sunnah === 'number') monthSunnahRakats += entry.rakats.sunnah;
          if (typeof entry.rakats?.nafl === 'number') monthNaflRakats += entry.rakats.nafl;
          monthTotalRakats += getTotalRakats(entry.rakats);
        } else if (s === 'excused') {
          logged += 1;
          excused += 1;
          dayLogged += 1;
          perPrayerStats[p.id].logged += 1;
        }
      }
      if (dayLogged > 0) activeDays += 1;
      if (dayLogged === 5) perfectDays += 1;
    }

    const prayerStatsList = Object.values(perPrayerStats);
    const hasAnyLog = logged > 0;
    const strongestPrayer = hasAnyLog
      ? [...prayerStatsList].sort(
          (a, b) => b.onTime * 100 + b.logged - (a.onTime * 100 + a.logged),
        )[0]
      : null;
    const weakestPrayer = hasAnyLog
      ? [...prayerStatsList].sort(
          (a, b) => a.onTime * 100 + a.logged - (b.onTime * 100 + b.logged),
        )[0]
      : null;
    const allPrayersTied = Boolean(
      hasAnyLog &&
        strongestPrayer &&
        weakestPrayer &&
        strongestPrayer.onTime === weakestPrayer.onTime &&
        strongestPrayer.logged === weakestPrayer.logged,
    );

    // Current, best & perfect 5/5 streak computed across loaded history up to today
    const allDatesSorted = [];
    for (let i = 90; i >= 0; i -= 1) {
      allDatesSorted.push(addDaysISO(todayISO, -i));
    }

    let currentStreak = 0;
    for (let i = allDatesSorted.length - 1; i >= 0; i -= 1) {
      const d = allDatesSorted[i];
      const dayCount = PRAYER_LIST.filter((p) => {
        const s = getLogEntry(prayerLogsByDate, d, p.id).status;
        return s === 'on_time' || s === 'qada' || s === 'excused';
      }).length;
      if (dayCount > 0) currentStreak += 1;
      else if (i === allDatesSorted.length - 1) continue;
      else break;
    }

    let perfectStreak = 0;
    for (let i = allDatesSorted.length - 1; i >= 0; i -= 1) {
      const d = allDatesSorted[i];
      const dayCount = PRAYER_LIST.filter((p) => {
        const s = getLogEntry(prayerLogsByDate, d, p.id).status;
        return s === 'on_time' || s === 'qada' || s === 'excused';
      }).length;
      if (dayCount === 5) perfectStreak += 1;
      else if (i === allDatesSorted.length - 1) continue;
      else break;
    }

    let bestStreak = 0;
    let running = 0;
    for (const d of allDatesSorted) {
      const dayCount = PRAYER_LIST.filter((p) => {
        const s = getLogEntry(prayerLogsByDate, d, p.id).status;
        return s === 'on_time' || s === 'qada' || s === 'excused';
      }).length;
      if (dayCount > 0) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }

    const milestones = [3, 7, 14, 30, 60, 90];
    const nextMilestone = milestones.find((m) => m > currentStreak) || 100;
    const prevMilestone = [...milestones].reverse().find((m) => m <= currentStreak) || 0;
    const milestonePct = Math.min(
      100,
      Math.round(((currentStreak - prevMilestone) / Math.max(1, nextMilestone - prevMilestone)) * 100),
    );

    const streakMotivation =
      currentStreak === 0
        ? 'Every strong habit starts with one sincere prayer — begin your streak today.'
        : currentStreak < 3
          ? 'Great start! Keep going to unlock your 3-Day Starter badge.'
          : currentStreak < 7
            ? 'Steady momentum — your consistency is building real barakah!'
            : currentStreak < 14
              ? 'MashAllah! Over a week strong — keep protecting each waqt.'
              : currentStreak < 30
                ? 'Remarkable dedication — you are well on your way to a 30-day habit!'
                : 'SubhanAllah! A deeply rooted habit of prayer — keep shining!';

    return {
      logged,
      loggedPct: totalPossible > 0 ? Math.round((logged / totalPossible) * 100) : 0,
      totalPossible,
      onTime,
      qada,
      excused,
      jamaatCount,
      jamaatRate: onTime > 0 ? Math.round((jamaatCount / onTime) * 100) : 0,
      perfectDays,
      activeDays,
      activeDaysPct: monthDays.length > 0 ? Math.round((activeDays / monthDays.length) * 100) : 0,
      monthTotalRakats,
      monthFardRakats,
      monthSunnahRakats,
      monthNaflRakats,
      strongestPrayer,
      weakestPrayer,
      allPrayersTied,
      onTimeRate: totalPossible > 0 ? Math.round((onTime / totalPossible) * 100) : 0,
      currentStreak,
      bestStreak,
      perfectStreak,
      nextMilestone,
      milestonePct,
      streakMotivation,
    };
  }, [monthDays, prayerLogsByDate, todayISO]);

  const shiftMonth = (delta) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleCellClick = (dateISO, prayer) => {
    const entry = getLogEntry(prayerLogsByDate, dateISO, prayer.id);
    setPickerTarget({
      dateISO,
      prayerId: prayer.id,
      prayerLabel: prayer.label,
      prayerArabic: prayer.arabic,
      currentStatus: entry.status,
      currentExcuseNote: entry.excuseNote,
      currentRakats: entry.rakats,
      currentInJamaat: entry.inJamaat,
    });
  };

  const handlePickerSelect = async (nextStatus, excuseNote = '', rakats = undefined, inJamaat = undefined) => {
    if (!pickerTarget) return;
    const { dateISO, prayerId, prayerLabel } = pickerTarget;
    const ok = await onSetPrayerStatus(dateISO, prayerId, nextStatus, excuseNote, rakats, inJamaat);
    if (!ok) return;

    const jamaatSuffix =
      nextStatus === 'on_time' && inJamaat ? " · Jama'at" : '';
    const rakatSummary =
      (nextStatus === 'on_time' || nextStatus === 'qada') && hasLoggedRakats(rakats)
        ? ` (${formatRakatSummary(rakats)})`
        : '';

    if (nextStatus === 'on_time') {
      const text = `${prayerLabel} (${dateISO}) marked as On Time${jamaatSuffix}${rakatSummary}.`;
      setLastFeedback({ tone: 'on_time', text });
      showToast?.({ message: text });
    } else if (nextStatus === 'qada') {
      const text = `${prayerLabel} (${dateISO}) marked as Qada${jamaatSuffix}${rakatSummary}.`;
      setLastFeedback({ tone: 'qada', text });
      showToast?.({ message: text });
    } else if (nextStatus === 'excused') {
      const text = `${prayerLabel} (${dateISO}) marked as Excused. Note saved.`;
      setLastFeedback({ tone: 'excused', text });
      showToast?.({ message: text });
    } else {
      const text = `${prayerLabel} (${dateISO}) status cleared.`;
      setLastFeedback({ tone: 'none', text });
      showToast?.({ message: text });
    }
    setPickerTarget(null);
  };

  const monthOptions = MONTH_NAMES.map((name, idx) => ({ value: idx, label: name }));
  const yearOptions = Array.from({ length: 6 }, (_, i) => {
    const y = todayYear - i;
    return { value: y, label: String(y) };
  });

  const badges = [
    { label: '3-Day Starter', target: 3, earned: metrics.bestStreak >= 3 },
    { label: '7-Day Consistent', target: 7, earned: metrics.bestStreak >= 7 },
    { label: '14-Day Fortnight', target: 14, earned: metrics.bestStreak >= 14 },
    { label: '30-Day Habit', target: 30, earned: metrics.bestStreak >= 30 },
    { label: '60-Day Steadfast', target: 60, earned: metrics.bestStreak >= 60 },
  ];

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <Calendar size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Monthly History</h1>
          <span className="religious-hijri-pill">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
        </div>

        <div className="history-month-nav">
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <div className="history-month-selects">
            <CustomSelect
              value={viewMonth}
              options={monthOptions}
              onChange={setViewMonth}
              ariaLabel="Select history month"
            />
            <CustomSelect
              value={viewYear}
              options={yearOptions}
              onChange={setViewYear}
              ariaLabel="Select history year"
            />
          </div>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {(viewYear !== todayYear || viewMonth !== todayMonth) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setViewYear(todayYear);
                setViewMonth(todayMonth);
              }}
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Engaging Streaks & Milestones Section */}
      <div className="history-streak-banner">
        <div className="history-streak-main">
          <span
            className={`history-streak-flame${metrics.currentStreak > 0 ? ' is-active' : ''}`}
            aria-hidden="true"
          >
            <Flame size={26} />
          </span>
          <div className="history-streak-copy">
            <div className="history-streak-headline-row">
              <div className="history-streak-value">
                {metrics.currentStreak} {metrics.currentStreak === 1 ? 'Day' : 'Days'} Active Streak
              </div>
              <div className="history-streak-pills">
                <span className="history-mini-pill">
                  Best: <strong>{metrics.bestStreak}d</strong>
                </span>
                <span className="history-mini-pill is-emerald">
                  5/5 Streak: <strong>{metrics.perfectStreak}d</strong>
                </span>
              </div>
            </div>
            <div className="history-streak-sub">{metrics.streakMotivation}</div>
            <div className="history-milestone-wrap">
              <div className="prayer-progress-track history-milestone-track" aria-hidden="true">
                <div className="prayer-progress-fill" style={{ width: `${metrics.milestonePct}%` }} />
              </div>
              <span className="history-milestone-caption">
                {metrics.milestonePct}% to <strong>{metrics.nextMilestone}-day</strong> milestone (
                {Math.max(0, metrics.nextMilestone - metrics.currentStreak)}d left)
              </span>
            </div>
          </div>
        </div>

        <div className="history-badges-row" aria-label="Streak milestones">
          {badges.map((badge) => {
            const isNextTarget = !badge.earned && badge.target === metrics.nextMilestone;
            return (
              <span
                key={badge.label}
                className={`history-badge-chip${badge.earned ? ' is-earned' : ''}${
                  isNextTarget ? ' is-next-target' : ''
                }`}
                title={
                  badge.earned
                    ? 'Milestone achieved!'
                    : `Reach a ${badge.target}-day streak to unlock`
                }
              >
                <Award size={12} aria-hidden="true" />
                <span>{badge.label}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Row 1: Core Monthly Statistics */}
      <div className="religious-kpi-grid">
        <div className="religious-kpi-card is-accent-emerald">
          <span className="religious-kpi-label">
            <CheckCircle2 size={13} aria-hidden="true" />
            <span>Logged in {MONTH_NAMES[viewMonth]}</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.logged}
            <small>/{metrics.totalPossible}</small>
          </span>
          <div className="kpi-progress-track" aria-hidden="true">
            <div className="kpi-progress-fill is-emerald" style={{ width: `${metrics.loggedPct}%` }} />
          </div>
          <span className="religious-kpi-sub">
            {metrics.loggedPct}% of monthly prayers recorded
          </span>
        </div>

        <div className="religious-kpi-card is-accent-blue">
          <span className="religious-kpi-label">
            <Clock size={13} aria-hidden="true" />
            <span>On-Time Rate</span>
          </span>
          <span className="religious-kpi-value">{metrics.onTimeRate}%</span>
          <div className="kpi-progress-track" aria-hidden="true">
            <div className="kpi-progress-fill is-blue" style={{ width: `${metrics.onTimeRate}%` }} />
          </div>
          <span className="religious-kpi-sub">
            {metrics.onTime} prayers offered within their waqt
          </span>
        </div>

        <div className="religious-kpi-card is-accent-amber">
          <span className="religious-kpi-label">
            <Award size={13} aria-hidden="true" />
            <span>Perfect 5/5 Days</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.perfectDays}
            <small>/{monthDays.length}</small>
          </span>
          <span className="religious-kpi-sub">
            {metrics.perfectDays > 0
              ? 'Full days guarded — keep stacking them!'
              : 'Log all 5 prayers in a day for your first star'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-neutral">
          <span className="religious-kpi-label">
            <ShieldCheck size={13} aria-hidden="true" />
            <span>Qada / Excused</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.qada} <small>/ {metrics.excused}</small>
          </span>
          <span className="religious-kpi-sub">
            {metrics.qada === 0
              ? 'Zero Qada logged so far — MashAllah!'
              : 'Tracked honestly for accountability'}
          </span>
        </div>
      </div>

      {/* Row 2: Engagement, Jama'at & Rakat Insights */}
      <div className="religious-kpi-grid religious-kpi-grid--secondary">
        <div className="religious-kpi-card is-accent-violet">
          <span className="religious-kpi-label">
            <Users size={13} aria-hidden="true" />
            <span>Jama&apos;at Prayers</span>
          </span>
          <span className="religious-kpi-value">
            {metrics.jamaatCount}
            <small> ({metrics.jamaatRate}%)</small>
          </span>
          <div className="kpi-progress-track" aria-hidden="true">
            <div className="kpi-progress-fill is-violet" style={{ width: `${metrics.jamaatRate}%` }} />
          </div>
          <span className="religious-kpi-sub">
            {metrics.jamaatCount > 0
              ? '27× reward in congregation (Sahih Bukhari 645)'
              : 'Toggle Jama’at on any On-Time prayer'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-sky">
          <span className="religious-kpi-label">
            <Sparkles size={13} aria-hidden="true" />
            <span>Total Rakats Logged</span>
          </span>
          <span className="religious-kpi-value">{metrics.monthTotalRakats}</span>
          <span className="religious-kpi-sub">
            {metrics.monthTotalRakats > 0
              ? `${metrics.monthFardRakats} Fard · ${metrics.monthSunnahRakats} Sunnah · ${metrics.monthNaflRakats} Nafl`
              : 'Optional breakdown from logged prayers'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-emerald">
          <span className="religious-kpi-label">
            <Flame size={13} aria-hidden="true" />
            <span>Strongest Waqt</span>
          </span>
          <span className="religious-kpi-value religious-kpi-value--text">
            {metrics.strongestPrayer ? metrics.strongestPrayer.label : '—'}
          </span>
          <span className="religious-kpi-sub">
            {metrics.strongestPrayer
              ? `${metrics.strongestPrayer.onTime} on-time · ${metrics.strongestPrayer.logged}/${monthDays.length} logged`
              : 'Log prayers to reveal your strongest waqt'}
          </span>
        </div>

        <div className="religious-kpi-card is-accent-amber">
          <span className="religious-kpi-label">
            <Target size={13} aria-hidden="true" />
            <span>Weakest Waqt</span>
          </span>
          <span className="religious-kpi-value religious-kpi-value--text">
            {!metrics.logged
              ? '—'
              : metrics.allPrayersTied
                ? 'Balanced'
                : metrics.weakestPrayer?.label}
          </span>
          <span className="religious-kpi-sub">
            {!metrics.logged
              ? 'Log prayers to spot where to focus'
              : metrics.allPrayersTied
                ? 'All 5 waqts are tied — MashAllah!'
                : `${metrics.weakestPrayer.onTime} on-time · ${metrics.weakestPrayer.logged}/${monthDays.length} logged · Gentle focus`}
          </span>
        </div>
      </div>

      <section className="religious-panel" aria-label="Monthly prayer consistency matrix">
        <div className="religious-panel-header">
          <div>
            <h2 className="religious-card-title">
              {MONTH_NAMES[viewMonth]} {viewYear} Prayer Matrix
              {monthLoading && <span className="rel-loading-pill">Loading…</span>}
            </h2>
            <p className="religious-card-hint">
              Click any cell to open the direct status picker:{' '}
              <span className="cycle-emerald">On Time (✓)</span>,{' '}
              <span className="cycle-amber">Qada (Q)</span>,{' '}
              <span className="cycle-slate">Excused (E, note required)</span>, or Clear
            </p>
          </div>
          <div className="matrix-legend">
            <span><i className="matrix-dot is-on_time" /> On Time (✓)</span>
            <span><i className="matrix-dot is-qada" /> Qada (Q)</span>
            <span><i className="matrix-dot is-excused" /> Excused (E)</span>
            <span><i className="matrix-dot is-none" /> Unlogged</span>
            <span className="matrix-legend-sep" aria-hidden="true">|</span>
            <span><i className="matrix-legend-dot is-jamaat" /> Jama&apos;at</span>
            <span><i className="matrix-legend-dot is-sunnah" /> Sunnah</span>
            <span><i className="matrix-legend-dot is-nafl" /> Nafl</span>
          </div>
        </div>

        {lastFeedback && (
          <div className={`matrix-feedback-banner is-${lastFeedback.tone}`} role="status">
            <Info size={14} aria-hidden="true" />
            <span>{lastFeedback.text}</span>
          </div>
        )}

        <div className="history-matrix-scroll">
          <table className="history-matrix-table history-matrix-table--large">
            <thead>
              <tr>
                <th className="history-matrix-prayer-col">Prayer</th>
                {monthDays.map((dateISO) => (
                  <th
                    key={dateISO}
                    className={`history-matrix-day-col${dateISO === todayISO ? ' is-today' : ''}`}
                    title={dateISO}
                  >
                    {Number(dateISO.slice(8))}
                  </th>
                ))}
                <th className="history-matrix-total-col">Total</th>
              </tr>
            </thead>
            <tbody>
              {PRAYER_LIST.map((prayer) => {
                let rowTotal = 0;
                for (const d of monthDays) {
                  const s = getLogEntry(prayerLogsByDate, d, prayer.id).status;
                  if (s === 'on_time' || s === 'qada' || s === 'excused') rowTotal += 1;
                }
                return (
                  <tr key={prayer.id}>
                    <th scope="row" className="history-matrix-prayer-col">
                      <span>{prayer.label}</span>
                    </th>
                    {monthDays.map((dateISO) => {
                      const entry = getLogEntry(prayerLogsByDate, dateISO, prayer.id);
                      const status = entry.status || 'none';
                      const isJamaat = status === 'on_time' && Boolean(entry.inJamaat);
                      const hasSunnah =
                        (status === 'on_time' || status === 'qada') &&
                        typeof entry.rakats?.sunnah === 'number' &&
                        entry.rakats.sunnah > 0;
                      const hasNafl =
                        (status === 'on_time' || status === 'qada') &&
                        typeof entry.rakats?.nafl === 'number' &&
                        entry.rakats.nafl > 0;
                      const rakatLogged =
                        (status === 'on_time' || status === 'qada') && hasLoggedRakats(entry.rakats);
                      const rakatText = rakatLogged ? ` · ${formatRakatSummary(entry.rakats)}` : '';
                      const jamaatText = isJamaat ? " · Jama'at" : '';
                      const label =
                        status === 'on_time'
                          ? '✓'
                          : status === 'qada'
                            ? 'Q'
                            : status === 'excused'
                              ? 'E'
                              : '';
                      const title = `${dateISO} · ${prayer.label}: ${STATUS_LABELS[status] || 'Unlogged'}${jamaatText}${rakatText}${
                        entry.excuseNote ? ` — Note: ${entry.excuseNote}` : ''
                      } (Click to view/edit)`;

                      return (
                        <td key={dateISO}>
                          <button
                            type="button"
                            className={`matrix-cell-btn matrix-cell-btn--large is-${status}`}
                            aria-label={title}
                            title={title}
                            onClick={() => handleCellClick(dateISO, prayer)}
                          >
                            <span className="matrix-cell-symbol">{label}</span>
                            <span className="matrix-cell-dots" aria-hidden="true">
                              {isJamaat && <i className="m-dot-jamaat" />}
                              {hasSunnah && <i className="m-dot-sunnah" />}
                              {hasNafl && <i className="m-dot-nafl" />}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                    <td className="history-matrix-total-col">
                      {rowTotal}/{monthDays.length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="history-matrix-prayer-col history-day-sum-label">
                  Day
                </th>
                {monthDays.map((dateISO) => {
                  const dayCount = PRAYER_LIST.filter((p) => {
                    const s = getLogEntry(prayerLogsByDate, dateISO, p.id).status;
                    return s === 'on_time' || s === 'qada' || s === 'excused';
                  }).length;
                  return (
                    <td
                      key={dateISO}
                      className={`history-day-sum-cell${dayCount === 5 ? ' is-perfect' : ''}`}
                    >
                      {dayCount || ''}
                    </td>
                  );
                })}
                <td className="history-matrix-total-col">
                  {metrics.logged}/{metrics.totalPossible}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <PrayerStatusPickerModal
        isOpen={Boolean(pickerTarget)}
        dateISO={pickerTarget?.dateISO}
        prayerId={pickerTarget?.prayerId}
        prayerLabel={pickerTarget?.prayerLabel}
        prayerArabic={pickerTarget?.prayerArabic}
        currentStatus={pickerTarget?.currentStatus}
        currentExcuseNote={pickerTarget?.currentExcuseNote}
        currentRakats={pickerTarget?.currentRakats}
        currentInJamaat={pickerTarget?.currentInJamaat}
        onSelectStatus={handlePickerSelect}
        onCancel={() => setPickerTarget(null)}
      />
    </div>
  );
}

/* ==========================================================================
   Sub-view 5: Prayer Settings — 3 Separate Panels (Note 2)
   ========================================================================== */
function PrayerSettingsView({
  userId,
  settings,
  schedule,
  timingsLoading,
  focusSection = null,
  onClearFocusSection,
  onSaveSettings,
  onSettingsGuardRef,
  showToast,
}) {
  const masjidPanelRef = useRef(null);
  const masjidHeadingRef = useRef(null);
  const scrollTokenRef = useRef(0);
  const [highlightedPanel, setHighlightedPanel] = useState(null);

  useEffect(() => {
    if (focusSection !== 'masjid-panel') return undefined;
    const panelEl = masjidPanelRef.current;
    if (!panelEl) return undefined;

    const token = ++scrollTokenRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const scroller = panelEl.closest('.board-container') || window;

    let rafId = 0;
    let clearTimerId = 0;

    rafId = window.requestAnimationFrame(async () => {
      await scrollIntoViewAsync(
        panelEl,
        { behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' },
        scroller,
      );
      if (scrollTokenRef.current !== token) return;
      setHighlightedPanel('masjid-panel');
      masjidHeadingRef.current?.focus({ preventScroll: true });
      onClearFocusSection?.();
      clearTimerId = window.setTimeout(() => {
        if (scrollTokenRef.current === token) {
          setHighlightedPanel(null);
        }
      }, 2400);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(clearTimerId);
    };
  }, [focusSection, onClearFocusSection]);
  const buildLocSnapshot = (s) => ({
    cityLabel: s.cityLabel,
    latitude: Number(s.latitude),
    longitude: Number(s.longitude),
    calculationMethod: s.calculationMethod,
    madhab: s.madhab,
    showFocusStrip: Boolean(s.showFocusStrip),
    dailyGuidanceNotif: Boolean(s.dailyGuidanceNotif),
    browserNotifEnabled: Boolean(s.browserNotifEnabled),
  });

  const buildMasjidSnapshot = (s) => ({
    offsets: {
      fajr: Number(s.offsets?.fajr ?? 0),
      dhuhr: Number(s.offsets?.dhuhr ?? 0),
      asr: Number(s.offsets?.asr ?? 0),
      maghrib: Number(s.offsets?.maghrib ?? 0),
      isha: Number(s.offsets?.isha ?? 0),
    },
    masjidNotifEnabled: Boolean(s.masjidNotifEnabled),
    masjidAlertLeadMinutes: clampLeadMinutes(s.masjidAlertLeadMinutes ?? 10),
  });

  const initialDraft = readSettingsDraft(userId);

  // Panel 1: Location & Calculation
  const [locDraft, setLocDraft] = useState(() =>
    initialDraft?.locDraft ? initialDraft.locDraft : buildLocSnapshot(settings),
  );
  const [locating, setLocating] = useState(false);

  // Panel 2: Official Online Timings (read-only, auto-synced daily) + Waqt Start Alert
  const [waqtNotifEnabled, setWaqtNotifEnabled] = useState(() =>
    initialDraft && typeof initialDraft.waqtNotifEnabled === 'boolean'
      ? initialDraft.waqtNotifEnabled
      : Boolean(settings.waqtStartNotifEnabled),
  );

  // Panel 3: Local Masjid Offsets + Custom Lead Time + In-App Bell Alert
  const [offsetsDraft, setOffsetsDraft] = useState(() =>
    initialDraft?.offsetsDraft ? initialDraft.offsetsDraft : { ...settings.offsets },
  );
  const [masjidNotifEnabled, setMasjidNotifEnabled] = useState(() =>
    initialDraft && typeof initialDraft.masjidNotifEnabled === 'boolean'
      ? initialDraft.masjidNotifEnabled
      : Boolean(settings.masjidNotifEnabled),
  );
  const [leadMinutesDraft, setLeadMinutesDraft] = useState(() =>
    initialDraft?.leadMinutesDraft
      ? clampLeadMinutes(initialDraft.leadMinutesDraft)
      : clampLeadMinutes(settings.masjidAlertLeadMinutes ?? 10),
  );
  const [restoredFromDraft, setRestoredFromDraft] = useState(() => Boolean(initialDraft));

  // Sync from server settings ONLY when user hasn't restored an unsaved draft
  useEffect(() => {
    if (restoredFromDraft) return;
    setLocDraft(buildLocSnapshot(settings));
    setWaqtNotifEnabled(Boolean(settings.waqtStartNotifEnabled));
    setOffsetsDraft({ ...settings.offsets });
    setMasjidNotifEnabled(Boolean(settings.masjidNotifEnabled));
    setLeadMinutesDraft(clampLeadMinutes(settings.masjidAlertLeadMinutes ?? 10));
  }, [settings, restoredFromDraft]);

  const savedLocJson = useMemo(() => JSON.stringify(buildLocSnapshot(settings)), [settings]);
  const draftLocJson = useMemo(() => JSON.stringify(buildLocSnapshot(locDraft)), [locDraft]);
  const isLocDirty = savedLocJson !== draftLocJson;

  const isWaqtDirty = Boolean(waqtNotifEnabled) !== Boolean(settings.waqtStartNotifEnabled);

  const savedMasjidJson = useMemo(
    () => JSON.stringify(buildMasjidSnapshot(settings)),
    [settings],
  );
  const draftMasjidJson = useMemo(
    () =>
      JSON.stringify(
        buildMasjidSnapshot({
          offsets: offsetsDraft,
          masjidNotifEnabled,
          masjidAlertLeadMinutes: leadMinutesDraft,
        }),
      ),
    [offsetsDraft, masjidNotifEnabled, leadMinutesDraft],
  );
  const isMasjidDirty = savedMasjidJson !== draftMasjidJson;
  const anyDirty = isLocDirty || isWaqtDirty || isMasjidDirty;

  // Browser tab close/reload guard
  useEffect(() => {
    if (!anyDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [anyDirty]);

  // Expose guard methods to App.jsx for tab/mode switch interception
  useEffect(() => {
    if (!onSettingsGuardRef) return;
    onSettingsGuardRef.current = {
      isDirty: () => anyDirty,
      saveAll: async () => {
        const patch = {};
        if (isLocDirty) Object.assign(patch, buildLocSnapshot(locDraft));
        if (isWaqtDirty) patch.waqtStartNotifEnabled = Boolean(waqtNotifEnabled);
        if (isMasjidDirty) {
          Object.assign(patch, buildMasjidSnapshot({
            offsets: offsetsDraft,
            masjidNotifEnabled,
            masjidAlertLeadMinutes: leadMinutesDraft,
          }));
        }
        await onSaveSettings?.(patch, 'All prayer settings saved');
        clearSettingsDraft(userId);
        setRestoredFromDraft(false);
      },
      keepAsDraft: () => {
        writeSettingsDraft(userId, {
          locDraft,
          waqtNotifEnabled,
          offsetsDraft,
          masjidNotifEnabled,
          leadMinutesDraft,
        });
        showToast?.({ message: 'Prayer settings kept as a local draft.' });
      },
      discard: () => {
        clearSettingsDraft(userId);
        setRestoredFromDraft(false);
        setLocDraft(buildLocSnapshot(settings));
        setWaqtNotifEnabled(Boolean(settings.waqtStartNotifEnabled));
        setOffsetsDraft({ ...settings.offsets });
        setMasjidNotifEnabled(Boolean(settings.masjidNotifEnabled));
        setLeadMinutesDraft(clampLeadMinutes(settings.masjidAlertLeadMinutes ?? 10));
      },
    };
    return () => {
      onSettingsGuardRef.current = null;
    };
  }, [
    onSettingsGuardRef,
    anyDirty,
    isLocDirty,
    isWaqtDirty,
    isMasjidDirty,
    locDraft,
    waqtNotifEnabled,
    offsetsDraft,
    masjidNotifEnabled,
    leadMinutesDraft,
    settings,
    userId,
    onSaveSettings,
    showToast,
  ]);

  const masjidPreviewSchedule = useMemo(
    () =>
      getDailyPrayerSchedule(
        {
          ...settings,
          offsets: offsetsDraft,
          masjidAlertLeadMinutes: clampLeadMinutes(leadMinutesDraft),
        },
        new Date(),
        schedule?.timingSource === 'aladhan'
          ? {
              source: 'aladhan',
              timings: {
                fajr: schedule.prayers.find((p) => p.id === 'fajr').startTime,
                sunrise: schedule.sunrise,
                dhuhr: schedule.prayers.find((p) => p.id === 'dhuhr').startTime,
                asr: schedule.prayers.find((p) => p.id === 'asr').startTime,
                maghrib: schedule.prayers.find((p) => p.id === 'maghrib').startTime,
                isha: schedule.prayers.find((p) => p.id === 'isha').startTime,
              },
            }
          : null,
      ),
    [settings, offsetsDraft, leadMinutesDraft, schedule],
  );

  const cityOptions = CITY_PRESETS.map((city) => ({
    value: city.label,
    label: city.label,
    meta: `${city.method} · ${city.madhab === 'hanafi' ? 'Hanafi' : 'Shafi'}`,
  }));

  const methodOptions = CALCULATION_METHODS.map((m) => ({
    value: m.value,
    label: m.label,
  }));

  const handlePresetChange = (label) => {
    const preset = CITY_PRESETS.find((c) => c.label === label);
    if (!preset) return;
    setLocDraft((prev) => ({
      ...prev,
      cityLabel: preset.label,
      latitude: preset.latitude,
      longitude: preset.longitude,
      calculationMethod: preset.method,
      madhab: preset.madhab,
    }));
  };

  const handleDetectLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast?.({ message: 'Geolocation is not supported in this browser.', variant: 'error' });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocDraft((prev) => ({
          ...prev,
          cityLabel: `Current Location (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        }));
        setLocating(false);
        showToast?.({ message: 'Location detected — click Save Location & Calculation.' });
      },
      () => {
        setLocating(false);
        showToast?.({
          message: 'Could not read location permission. Pick a city preset instead.',
          variant: 'error',
        });
      },
      { timeout: 8000 },
    );
  };

  const handleToggleBrowserNotif = async () => {
    const nextVal = !locDraft.browserNotifEnabled;
    if (nextVal && typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'default') {
        const perm = await window.Notification.requestPermission();
        if (perm !== 'granted') {
          showToast?.({
            message: 'Browser notification permission was not granted.',
            variant: 'error',
          });
          return;
        }
      } else if (window.Notification.permission === 'denied') {
        showToast?.({
          message: 'Browser notifications are blocked in your browser site settings.',
          variant: 'error',
        });
        return;
      }
    }
    setLocDraft((prev) => ({ ...prev, browserNotifEnabled: nextVal }));
  };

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
            onClick={() => {
              clearSettingsDraft(userId);
              setRestoredFromDraft(false);
              setLocDraft(buildLocSnapshot(settings));
              setWaqtNotifEnabled(Boolean(settings.waqtStartNotifEnabled));
              setOffsetsDraft({ ...settings.offsets });
              setMasjidNotifEnabled(Boolean(settings.masjidNotifEnabled));
              setLeadMinutesDraft(clampLeadMinutes(settings.masjidAlertLeadMinutes ?? 10));
            }}
          >
            Discard Draft
          </button>
        </div>
      )}

      {/* Panel 1: Location & Calculation Settings */}
      <form
        className={`religious-panel settings-panel${isLocDirty ? ' is-dirty' : ''}`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!isLocDirty) return;
          await onSaveSettings?.(buildLocSnapshot(locDraft), 'Location & calculation settings saved');
          clearSettingsDraft(userId);
          setRestoredFromDraft(false);
        }}
      >
        <div className="settings-panel-header">
          <div>
            <h2 className="religious-card-title">
              <MapPin size={15} className="religious-accent-icon" aria-hidden="true" />
              <span>1. Location &amp; Calculation Settings</span>
            </h2>
            <p className="religious-card-hint">
              Controls your coordinates, Islamic calculation method, Asr madhab, and general display
              preferences.
            </p>
          </div>
          <div className="settings-panel-badges">
            {isLocDirty && <span className="mode-pill mode-pill--dirty">Unsaved changes</span>}
            <span className="mode-pill mode-pill--neutral">Panel 1 of 3</span>
          </div>
        </div>

        <div className="settings-two-col-wide">
          <div>
            <div className="settings-field">
              <label htmlFor="prayer-city-preset">City Preset</label>
              <div className="settings-inline-row">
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
                onChange={(val) =>
                  setLocDraft((prev) => ({ ...prev, calculationMethod: val }))
                }
                ariaLabel="Calculation method"
              />
            </div>

            <div className="settings-field">
              <span className="settings-label">Asr Madhab</span>
              <div className="settings-segmented">
                {[
                  { value: 'hanafi', label: 'Hanafi' },
                  { value: 'shafi', label: 'Shafi / Standard' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`settings-seg-btn${
                      locDraft.madhab === opt.value ? ' is-active' : ''
                    }`}
                    aria-pressed={locDraft.madhab === opt.value}
                    onClick={() => setLocDraft((prev) => ({ ...prev, madhab: opt.value }))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-field">
              <span className="settings-label">General Preferences</span>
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
          <button type="submit" className="btn btn-primary btn-sm" disabled={!isLocDirty}>
            Save Location &amp; Calculation
          </button>
        </div>
      </form>

      {/* Panel 2: Official Namaz / Prayer Timings (Online API, Read-Only) */}
      <form
        className={`religious-panel settings-panel${isWaqtDirty ? ' is-dirty' : ''}`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!isWaqtDirty) return;
          await onSaveSettings?.(
            { waqtStartNotifEnabled: waqtNotifEnabled },
            'Official waqt alert preference saved',
          );
          clearSettingsDraft(userId);
          setRestoredFromDraft(false);
        }}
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
            {isWaqtDirty && <span className="mode-pill mode-pill--dirty">Unsaved changes</span>}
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
                    <span className="ro-prayer-name">{prayer.label}</span>
                    <span className="arabic-text ro-prayer-ar" dir="rtl" lang="ar">
                      {prayer.arabic}
                    </span>
                  </td>
                  <td className="ro-time">{prayer.formattedStart}</td>
                  <td className="ro-time">{prayer.formattedEnd}</td>
                  <td>
                    <span
                      className={`prayer-state-badge${
                        prayer.isCurrent ? ' is-current' : ''
                      }`}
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
          <button type="submit" className="btn btn-primary btn-sm" disabled={!isWaqtDirty}>
            Save Waqt Alerts
          </button>
        </div>
      </form>

      {/* Panel 3: Local Masjid Prayer Time (Adjustable) */}
      <form
        id="settings-panel-masjid"
        ref={masjidPanelRef}
        className={`religious-panel settings-panel${isMasjidDirty ? ' is-dirty' : ''}${
          highlightedPanel === 'masjid-panel' ? ' is-deep-linked' : ''
        }`}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!isMasjidDirty) return;
          await onSaveSettings?.(
            buildMasjidSnapshot({
              offsets: offsetsDraft,
              masjidNotifEnabled,
              masjidAlertLeadMinutes: leadMinutesDraft,
            }),
            'Local Masjid timings & bell alert saved',
          );
          clearSettingsDraft(userId);
          setRestoredFromDraft(false);
        }}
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
              Adjust minute offsets (-30 to +90 min) right beside each live Masjid time to match
              your local masjid&apos;s Jama&apos;at board.
            </p>
          </div>
          <div className="settings-panel-badges">
            {isMasjidDirty && <span className="mode-pill mode-pill--dirty">Unsaved changes</span>}
            <span className="mode-pill mode-pill--free">
              {clampLeadMinutes(leadMinutesDraft)}-Min Bell Alert
            </span>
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
            const previewItem = masjidPreviewSchedule.prayers.find((p) => p.id === prayer.id);
            const offsetVal = Number(offsetsDraft?.[prayer.id] ?? 0);
            const isAdjusted = offsetVal !== 0;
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
                  <NumericStepper
                    id={`masjid-offset-${prayer.id}`}
                    value={offsetVal}
                    min={-30}
                    max={90}
                    step={1}
                    bigStep={5}
                    unit="m"
                    signed
                    showReset
                    resetValue={0}
                    ariaLabel={`${prayer.label} local masjid offset minutes`}
                    onChange={(val) =>
                      setOffsetsDraft((prev) => ({
                        ...prev,
                        [prayer.id]: val,
                      }))
                    }
                  />

                  <ArrowRight
                    size={15}
                    className="masjid-adjust-arrow"
                    aria-hidden="true"
                  />

                  <div className={`masjid-live-time-card${isAdjusted ? ' is-adjusted' : ''}`}>
                    <span className="masjid-preview-time">
                      Masjid <strong>{previewItem?.formattedMasjidTime}</strong>
                    </span>
                    <span className="masjid-alert-sub">
                      Bell alert {previewItem?.formattedMasjidAlertTime}
                      {isAdjusted ? ` · ${formatOffsetLabel(offsetVal)}` : ''}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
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
          <button type="submit" className="btn btn-primary btn-sm" disabled={!isMasjidDirty}>
            Save Masjid Timings
          </button>
        </div>
      </form>
    </div>
  );
}

/* ==========================================================================
   Main Exported ReligiousModeView
   ========================================================================== */
export default function ReligiousModeView({
  userId,
  subView = 'today',
  onChangeSubView,
  religious,
  todayISO,
  highlightedGuidanceDate = null,
  onClearHighlightedDate,
  onSettingsGuardRef,
  showToast,
}) {
  const [excuseDialog, setExcuseDialog] = useState(null);
  const [detailsEntry, setDetailsEntry] = useState(null);
  const [pendingSettingsSection, setPendingSettingsSection] = useState(null);
  const [guideLangs, setGuideLangs] = useState(() => readGuideLanguages());

  const handleChangeGuideLangs = (nextLangs) => {
    setGuideLangs(nextLangs);
    writeGuideLanguages(nextLangs);
  };

  const handleNavigateSubView = (nextView, options = null) => {
    if (options?.section) {
      setPendingSettingsSection(options.section);
    } else if (nextView !== 'settings') {
      setPendingSettingsSection(null);
    }
    onChangeSubView?.(nextView);
  };

  const handleCopy = async (text, successMsg) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast?.({ message: successMsg });
    } catch {
      showToast?.({ message: 'Could not copy to clipboard.', variant: 'error' });
    }
  };

  const handleRequestExcuse = (dateISO, prayerId, prayerLabel, initialNote = '', onSaved = null) => {
    setExcuseDialog({ dateISO, prayerId, prayerLabel, initialNote, onSaved });
  };

  const handleConfirmExcuse = async (note) => {
    if (!excuseDialog) return;
    const { dateISO, prayerId, prayerLabel, onSaved } = excuseDialog;
    const ok = await religious.handleSetPrayerStatus(dateISO, prayerId, 'excused', note);
    if (ok) {
      showToast?.({ message: `${prayerLabel} (${dateISO}) marked as Excused with note.` });
      onSaved?.(note);
      setExcuseDialog(null);
    }
  };

  if (!religious?.schedule) {
    return (
      <section className="religious-shell">
        <div className="religious-panel religious-loading-card">
          <MoonStar size={24} className="religious-accent-icon" aria-hidden="true" />
          <p className="religious-empty-copy">Loading Religious Mode…</p>
        </div>
      </section>
    );
  }

  const selectedLangs = religious.settings.translationLanguages || ['en', 'bn'];

  return (
    <section className="religious-shell" aria-label="Religious Mode">
      {subView === 'today' && (
        <TodayPrayersView
          schedule={religious.schedule}
          todayISO={todayISO}
          prayerLogsByDate={religious.prayerLogsByDate}
          completedCount={religious.completedCount}
          onTimeCount={religious.onTimeCount}
          todayTotalRakats={religious.todayTotalRakats}
          todayJamaatCount={religious.todayJamaatCount}
          todayGuidance={religious.todayGuidance}
          onSetPrayerStatus={religious.handleSetPrayerStatus}
          onRequestExcuse={handleRequestExcuse}
          onNavigate={handleNavigateSubView}
          showToast={showToast}
        />
      )}

      {subView === 'guidance' && (
        <DailyGuidanceView
          schedule={religious.schedule}
          todayGuidance={religious.todayGuidance}
          midnightCountdown={religious.midnightCountdown}
          selectedLangs={selectedLangs}
          onUpdateTranslationLanguages={religious.handleUpdateTranslationLanguages}
          onToggleBookmark={religious.handleToggleBookmark}
          onSaveReflection={religious.handleSaveReflection}
          onCopy={handleCopy}
          onOpenDetails={setDetailsEntry}
          onEnsureTranslations={religious.handleEnsureTranslationsForLog}
          onNavigate={handleNavigateSubView}
        />
      )}

      {subView === 'vault' && (
        <GuidanceVaultView
          guidanceLogs={religious.guidanceLogs}
          todayISO={todayISO}
          selectedLangs={selectedLangs}
          highlightedDate={highlightedGuidanceDate}
          onClearHighlight={onClearHighlightedDate}
          onToggleBookmark={religious.handleToggleBookmark}
          onSaveReflection={religious.handleSaveReflection}
          onCopy={handleCopy}
          onOpenDetails={setDetailsEntry}
          onEnsureTranslations={religious.handleEnsureTranslationsForLog}
        />
      )}

      {subView === 'timings' && (
        <PrayerTimingsView
          schedule={religious.schedule}
          settings={religious.settings}
          timingsLoading={religious.timingsLoading}
          onNavigate={handleNavigateSubView}
        />
      )}

      {subView === 'before_prayer' && (
        <BeforePrayerView
          guideLangs={guideLangs}
          onChangeGuideLangs={handleChangeGuideLangs}
          onCopy={handleCopy}
          onNavigate={handleNavigateSubView}
        />
      )}

      {subView === 'how_to_pray' && (
        <HowToPrayView
          guideLangs={guideLangs}
          onChangeGuideLangs={handleChangeGuideLangs}
          onCopy={handleCopy}
          onNavigate={handleNavigateSubView}
        />
      )}

      {subView === 'after_prayer' && (
        <AfterPrayerView
          guideLangs={guideLangs}
          onChangeGuideLangs={handleChangeGuideLangs}
          onCopy={handleCopy}
          onNavigate={handleNavigateSubView}
        />
      )}

      {subView === 'history' && (
        <MonthlyHistoryView
          prayerLogsByDate={religious.prayerLogsByDate}
          todayISO={todayISO}
          monthLoading={religious.monthLoading}
          onLoadMonthLogs={religious.loadMonthLogs}
          onSetPrayerStatus={religious.handleSetPrayerStatus}
          showToast={showToast}
        />
      )}

      {subView === 'settings' && (
        <PrayerSettingsView
          userId={userId}
          settings={religious.settings}
          schedule={religious.schedule}
          timingsLoading={religious.timingsLoading}
          focusSection={pendingSettingsSection}
          onClearFocusSection={() => setPendingSettingsSection(null)}
          onSaveSettings={religious.handleSaveSettings}
          onSettingsGuardRef={onSettingsGuardRef}
          showToast={showToast}
        />
      )}

      <ExcuseNoteModal
        isOpen={Boolean(excuseDialog)}
        prayerLabel={excuseDialog?.prayerLabel}
        dateISO={excuseDialog?.dateISO}
        initialNote={excuseDialog?.initialNote}
        onConfirm={handleConfirmExcuse}
        onCancel={() => setExcuseDialog(null)}
      />

      <GuidanceDetailsModal
        isOpen={Boolean(detailsEntry)}
        entry={detailsEntry}
        selectedLangs={selectedLangs}
        onClose={() => setDetailsEntry(null)}
      />
    </section>
  );
}
