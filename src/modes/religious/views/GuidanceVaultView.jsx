import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Languages,
  List,
  Search,
} from 'lucide-react';
import CustomSelect from '../../../components/CustomSelect';
import GuidanceEntryCard from '../components/GuidanceEntryCard';
import { TRANSLATION_LANGUAGES } from '../guidanceCatalog';
import { formatFriendlyDate } from '../prayerTimes';
import {
  MONTH_NAMES,
  WEEKDAY_SHORT,
  downloadTextFile,
  formatDateHeading,
  getDaysInMonth,
} from '../utils/formatters';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'ayah', label: 'Quran Ayahs' },
  { id: 'hadith', label: 'Hadiths' },
  { id: 'bookmarked', label: 'Bookmarked' },
  { id: 'reflections', label: 'With Notes' },
];

export default function GuidanceVaultView({
  guidanceLogs = [],
  todayISO,
  selectedLangs = ['en'],
  onChangeLangs,
  highlightedDate,
  onClearHighlightedDate,
  hasMoreGuidance = false,
  loadingMoreGuidance = false,
  onLoadMoreGuidance,
  onLoadGuidanceMonth,
  onToggleBookmark,
  onSaveReflection,
  onOpenDetails,
  onEnsureTranslations,
  showToast,
}) {
  const [viewMode, setViewMode] = useState('calendar');
  const [filterKind, setFilterKind] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [listYearFilter, setListYearFilter] = useState('all');
  const [listMonthFilter, setListMonthFilter] = useState('all');
  const [showPronunciation, setShowPronunciation] = useState(false);

  const [ty, tm] = (todayISO || '').split('-').map(Number);
  const [calYear, setCalYear] = useState(ty || new Date().getFullYear());
  const [calMonth, setCalMonth] = useState((tm || new Date().getMonth() + 1) - 1);

  useEffect(() => {
    if (highlightedDate) {
      setSelectedDate(highlightedDate);
      const [y, m] = highlightedDate.split('-').map(Number);
      if (y && m) {
        setCalYear(y);
        setCalMonth(m - 1);
      }
      onClearHighlightedDate?.();
    }
  }, [highlightedDate, onClearHighlightedDate]);

  useEffect(() => {
    onLoadGuidanceMonth?.(calYear, calMonth);
  }, [calYear, calMonth, onLoadGuidanceMonth]);

  const logsByDate = useMemo(() => {
    const map = {};
    for (const row of guidanceLogs) {
      if (row?.log_date) map[row.log_date] = row;
    }
    return map;
  }, [guidanceLogs]);

  const stats = useMemo(() => {
    let bookmarked = 0;
    let reflections = 0;
    for (const r of guidanceLogs) {
      if (r.ayah_bookmarked) bookmarked += 1;
      if (r.hadith_bookmarked) bookmarked += 1;
      if (r.ayah_reflection?.trim()) reflections += 1;
      if (r.hadith_reflection?.trim()) reflections += 1;
    }
    return { totalDays: guidanceLogs.length, bookmarked, reflections };
  }, [guidanceLogs]);

  const availableYears = useMemo(() => {
    const base = new Date().getFullYear();
    const years = new Set([base - 1, base, base + 1, calYear]);
    for (const r of guidanceLogs) {
      const y = Number(r.log_date?.slice(0, 4));
      if (y) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [guidanceLogs, calYear]);

  const monthOptions = MONTH_NAMES.map((name, idx) => ({
    value: idx,
    label: name,
  }));

  const yearOptions = availableYears.map((y) => ({
    value: y,
    label: String(y),
  }));

  const calendarCells = useMemo(() => {
    const days = getDaysInMonth(calYear, calMonth);
    const leadingBlanks = new Date(calYear, calMonth, 1).getDay();
    const cells = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      cells.push({ empty: true, key: `blank-${i}` });
    }
    for (const iso of days) {
      cells.push({ empty: false, key: iso, iso, log: logsByDate[iso] || null });
    }
    return cells;
  }, [calYear, calMonth, logsByDate]);

  const shiftCalMonth = (delta) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const activeCalLog = logsByDate[selectedDate] || null;

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const results = [];
    for (const log of guidanceLogs) {
      if (listYearFilter !== 'all' && log.log_date?.slice(0, 4) !== String(listYearFilter)) {
        continue;
      }
      if (listMonthFilter !== 'all' && log.log_date?.slice(5, 7) !== listMonthFilter) {
        continue;
      }

      const ayahAllowed =
        filterKind === 'all' ||
        filterKind === 'ayah' ||
        (filterKind === 'bookmarked' && Boolean(log.ayah_bookmarked)) ||
        (filterKind === 'reflections' && Boolean(log.ayah_reflection?.trim()));
      const hadithAllowed =
        filterKind === 'all' ||
        filterKind === 'hadith' ||
        (filterKind === 'bookmarked' && Boolean(log.hadith_bookmarked)) ||
        (filterKind === 'reflections' && Boolean(log.hadith_reflection?.trim()));

      if (!ayahAllowed && !hadithAllowed) continue;

      let showAyah = ayahAllowed;
      let showHadith = hadithAllowed;

      if (q) {
        const ayahText = [
          log.log_date,
          formatFriendlyDate(log.log_date),
          log.ayah_arabic,
          log.ayah_english,
          log.ayah_surah,
          log.ayah_ref,
          log.ayah_reflection,
          ...Object.values(log.ayah_translations || {}),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const hadithText = [
          log.log_date,
          formatFriendlyDate(log.log_date),
          log.hadith_arabic,
          log.hadith_english,
          log.hadith_collection,
          log.hadith_ref,
          log.hadith_reflection,
          ...Object.values(log.hadith_translations || {}),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        showAyah = ayahAllowed && ayahText.includes(q);
        showHadith = hadithAllowed && hadithText.includes(q);
        if (!showAyah && !showHadith) continue;
      }

      results.push({ log, showAyah, showHadith });
    }
    return results;
  }, [guidanceLogs, listYearFilter, listMonthFilter, filterKind, search]);

  const handleExportReflections = () => {
    const lines = ['# Guidance Vault — Reflections & Bookmarks', ''];
    for (const row of guidanceLogs) {
      if (
        !row.ayah_bookmarked &&
        !row.hadith_bookmarked &&
        !row.ayah_reflection?.trim() &&
        !row.hadith_reflection?.trim()
      ) {
        continue;
      }
      lines.push(`## ${formatFriendlyDate(row.log_date)}`);
      if (row.ayah_bookmarked || row.ayah_reflection?.trim()) {
        lines.push(`- **Quran Ayah** — Surah ${row.ayah_surah} (${row.ayah_ref})`);
        lines.push(`  > ${row.ayah_english}`);
        if (row.ayah_reflection?.trim()) {
          lines.push(`  - *Reflection:* ${row.ayah_reflection.trim()}`);
        }
      }
      if (row.hadith_bookmarked || row.hadith_reflection?.trim()) {
        lines.push(`- **Sahih Hadith** — ${row.hadith_collection} #${row.hadith_ref}`);
        lines.push(`  > ${row.hadith_english}`);
        if (row.hadith_reflection?.trim()) {
          lines.push(`  - *Reflection:* ${row.hadith_reflection.trim()}`);
        }
      }
      lines.push('');
    }
    if (lines.length <= 2) {
      showToast?.({ message: 'No bookmarks or reflections to export yet.' });
      return;
    }
    downloadTextFile(
      `slate-guidance-vault-${todayISO}.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8',
    );
    showToast?.({ message: 'Exported Guidance Vault notes (.md)' });
  };

  const lang1 = selectedLangs[0] || 'en';
  const lang2 = selectedLangs[1] || 'none';
  const lang1Options = TRANSLATION_LANGUAGES.map((l) => ({
    value: l.code,
    label: `${l.label} (${l.nativeLabel})`,
    meta: l.quranSource,
    searchTerms: `${l.label} ${l.nativeLabel} ${l.code}`,
  }));
  const lang2Options = [
    { value: 'none', label: 'Off (1 language)', searchTerms: 'off none single' },
    ...TRANSLATION_LANGUAGES.filter((l) => l.code !== lang1).map((l) => ({
      value: l.code,
      label: `${l.label} (${l.nativeLabel})`,
      meta: l.quranSource,
      searchTerms: `${l.label} ${l.nativeLabel} ${l.code}`,
    })),
  ];

  const handleTabKeyDown = (e) => {
    const idx = FILTER_TABS.findIndex((t) => t.id === filterKind);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setFilterKind(FILTER_TABS[(idx + 1) % FILTER_TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setFilterKind(FILTER_TABS[(idx - 1 + FILTER_TABS.length) % FILTER_TABS.length].id);
    }
  };

  const handleCalDayKeyDown = (e, iso) => {
    const dayBtns = Array.from(
      e.currentTarget.closest('.vault-cal-grid')?.querySelectorAll('button.vault-cal-day') || [],
    );
    const idx = dayBtns.indexOf(e.currentTarget);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = Math.min(dayBtns.length - 1, idx + 1);
    else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, idx - 1);
    else if (e.key === 'ArrowDown') nextIdx = Math.min(dayBtns.length - 1, idx + 7);
    else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - 7);
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = dayBtns.length - 1;
    if (nextIdx !== -1 && nextIdx !== idx) {
      e.preventDefault();
      dayBtns[nextIdx]?.focus();
      const nextIso = dayBtns[nextIdx]?.dataset?.iso;
      if (nextIso) setSelectedDate(nextIso);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setSelectedDate(iso);
    }
  };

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
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleExportReflections}
            title="Download bookmarks and reflections as Markdown"
          >
            <Download size={13} aria-hidden="true" />
            <span>Export .md</span>
          </button>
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

      {/* Original 3 KPI Strip */}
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

      {/* Language + Pronunciation Bar (Kept by user request) */}
      <div className="guidance-lang-bar">
        <div className="guidance-lang-left">
          <Languages size={15} className="religious-accent-icon" aria-hidden="true" />
          <span className="guidance-lang-label">Reading View</span>
        </div>
        <div className="guidance-lang-selects">
          <div className="guidance-lang-select-wrap">
            <span className="guidance-lang-slot">1st</span>
            <CustomSelect
              value={lang1}
              options={lang1Options}
              onChange={(code) => {
                if (code === lang1) return;
                if (code === lang2) onChangeLangs?.([code, lang1]);
                else if (lang2 === 'none') onChangeLangs?.([code]);
                else onChangeLangs?.([code, lang2]);
              }}
              ariaLabel="Primary vault translation language"
              searchable
              searchPlaceholder="Search 60+ languages…"
              maxMenuHeight={320}
            />
          </div>
          <div className="guidance-lang-select-wrap">
            <span className="guidance-lang-slot">+2nd</span>
            <CustomSelect
              value={lang2}
              options={lang2Options}
              onChange={(code) => {
                if (code === 'none') onChangeLangs?.([lang1]);
                else onChangeLangs?.([lang1, code]);
              }}
              ariaLabel="Optional second vault translation language"
              searchable
              searchPlaceholder="Search 60+ languages…"
              maxMenuHeight={320}
            />
          </div>
          <button
            type="button"
            className={`guide-second-lang-chip${showPronunciation ? ' is-active' : ''}`}
            aria-pressed={showPronunciation}
            onClick={() => setShowPronunciation((p) => !p)}
          >
            {showPronunciation ? 'Pronunciation: On' : 'Pronunciation: Off'}
          </button>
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
                    data-iso={cell.iso}
                    className={`vault-cal-day${hasLog ? ' has-entry' : ''}${
                      isSelected ? ' is-selected' : ''
                    }${isToday ? ' is-today' : ''}`}
                    onClick={() => setSelectedDate(cell.iso)}
                    onKeyDown={(e) => handleCalDayKeyDown(e, cell.iso)}
                    aria-pressed={isSelected}
                    title={
                      hasLog
                        ? `${formatFriendlyDate(cell.iso)}: ${cell.log.ayah_surah} & ${cell.log.hadith_collection}`
                        : `${formatFriendlyDate(cell.iso)}: No archived guidance`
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
              <span className="vault-day-raw">{formatFriendlyDate(selectedDate)}</span>
            </div>

            {activeCalLog ? (
              <div className="guidance-dual-grid">
                <GuidanceEntryCard
                  kind="ayah"
                  log={activeCalLog}
                  selectedLangs={selectedLangs}
                  showPronunciation={showPronunciation}
                  onToggleBookmark={onToggleBookmark}
                  onSaveReflection={onSaveReflection}
                  onOpenDetails={onOpenDetails}
                  onEnsureTranslations={onEnsureTranslations}
                  showToast={showToast}
                  compact
                />
                <GuidanceEntryCard
                  kind="hadith"
                  log={activeCalLog}
                  selectedLangs={selectedLangs}
                  showPronunciation={showPronunciation}
                  onToggleBookmark={onToggleBookmark}
                  onSaveReflection={onSaveReflection}
                  onOpenDetails={onOpenDetails}
                  onEnsureTranslations={onEnsureTranslations}
                  showToast={showToast}
                  compact
                />
              </div>
            ) : (
              <div className="religious-panel religious-loading-card">
                <Archive size={22} className="religious-accent-icon" aria-hidden="true" />
                <p className="religious-empty-copy">
                  No daily guidance archived for {formatFriendlyDate(selectedDate)}. Select any
                  highlighted date on the calendar to read its Ayah, Hadith &amp; reflection notes.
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
                id="vault-search-input"
                type="search"
                className="field-input vault-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search surah, translation text, hadith collection, or reflection note…"
                aria-label="Search Guidance Vault"
              />
            </div>

            <div
              className="vault-filter-pills"
              role="tablist"
              aria-label="Filter archive entries"
              onKeyDown={handleTabKeyDown}
            >
              {FILTER_TABS.map((opt) => (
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
                      <span className="vault-day-raw">{formatFriendlyDate(log.log_date)}</span>
                    </div>
                    <div className={`guidance-dual-grid${showAyah && showHadith ? '' : ' is-single'}`}>
                      {showAyah && (
                        <GuidanceEntryCard
                          kind="ayah"
                          log={log}
                          selectedLangs={selectedLangs}
                          showPronunciation={showPronunciation}
                          onToggleBookmark={onToggleBookmark}
                          onSaveReflection={onSaveReflection}
                          onOpenDetails={onOpenDetails}
                          onEnsureTranslations={onEnsureTranslations}
                          showToast={showToast}
                          compact
                        />
                      )}
                      {showHadith && (
                        <GuidanceEntryCard
                          kind="hadith"
                          log={log}
                          selectedLangs={selectedLangs}
                          showPronunciation={showPronunciation}
                          onToggleBookmark={onToggleBookmark}
                          onSaveReflection={onSaveReflection}
                          onOpenDetails={onOpenDetails}
                          onEnsureTranslations={onEnsureTranslations}
                          showToast={showToast}
                          compact
                        />
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {hasMoreGuidance && (
            <div className="vault-load-more-wrap">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={loadingMoreGuidance}
                onClick={onLoadMoreGuidance}
              >
                {loadingMoreGuidance ? 'Loading older entries…' : 'Load Older Entries'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
