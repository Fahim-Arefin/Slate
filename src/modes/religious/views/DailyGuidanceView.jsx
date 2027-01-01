import { useState } from 'react';
import { Archive, ArrowRight, BookOpen, Languages, Sparkles } from 'lucide-react';
import CustomSelect from '../../../components/CustomSelect';
import GuidanceEntryCard from '../components/GuidanceEntryCard';
import { TRANSLATION_LANGUAGES } from '../guidanceCatalog';

export default function DailyGuidanceView({
  schedule,
  midnightCountdown,
  todayGuidance,
  loading,
  selectedLangs = ['en'],
  onChangeLangs,
  onToggleBookmark,
  onSaveReflection,
  onOpenDetails,
  onEnsureTranslations,
  onOpenVault,
  showToast,
}) {
  const [showPronunciation, setShowPronunciation] = useState(false);

  const lang1 = selectedLangs[0] || 'en';
  const lang2 = selectedLangs[1] || 'none';

  const lang1Options = TRANSLATION_LANGUAGES.map((l) => ({
    value: l.code,
    label: `${l.label} (${l.nativeLabel})`,
    meta: l.quranSource,
    searchTerms: `${l.label} ${l.nativeLabel} ${l.code}`,
  }));

  const lang2Options = [
    { value: 'none', label: 'Off (1 language)', meta: 'Keep cards extra compact', searchTerms: 'off none single' },
    ...TRANSLATION_LANGUAGES.filter((l) => l.code !== lang1).map((l) => ({
      value: l.code,
      label: `${l.label} (${l.nativeLabel})`,
      meta: l.quranSource,
      searchTerms: `${l.label} ${l.nativeLabel} ${l.code}`,
    })),
  ];

  const handleLang1Change = (nextCode) => {
    if (nextCode === lang1) return;
    if (nextCode === lang2) onChangeLangs?.([nextCode, lang1]);
    else if (lang2 === 'none') onChangeLangs?.([nextCode]);
    else onChangeLangs?.([nextCode, lang2]);
  };

  const handleLang2Change = (nextCode) => {
    if (nextCode === 'none') onChangeLangs?.([lang1]);
    else onChangeLangs?.([lang1, nextCode]);
  };

  return (
    <div className="religious-view-stack">
      <div className="project-context-bar religious-context-bar">
        <div className="project-context-title">
          <BookOpen size={16} className="religious-accent-icon" aria-hidden="true" />
          <h1 className="project-context-name">Daily Guidance</h1>
          {schedule?.hijriDate && (
            <span className="religious-hijri-pill">{schedule.hijriDate}</span>
          )}
        </div>
        <div className="religious-context-right">
          <button
            type="button"
            className="religious-vault-badge"
            onClick={onOpenVault}
            title="Open Guidance Vault"
          >
            <Archive size={12} aria-hidden="true" />
            <span>Auto-saved to Guidance Vault</span>
          </button>
          {midnightCountdown && (
            <span className="religious-regen-pill">Next guidance in {midnightCountdown}</span>
          )}
        </div>
      </div>

      {/* Authentic Translation Selector Bar */}
      <div className="guidance-lang-bar">
        <div className="guidance-lang-left">
          <Languages size={15} className="religious-accent-icon" aria-hidden="true" />
          <span className="guidance-lang-label">Reading View</span>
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
              ariaLabel="Primary translation language"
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
              onChange={handleLang2Change}
              ariaLabel="Optional second translation language"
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

      {loading && !todayGuidance ? (
        <div className="religious-panel religious-loading-card">
          <Sparkles size={22} className="religious-accent-icon" aria-hidden="true" />
          <p className="religious-empty-copy">
            Loading today&apos;s Quranic Ayah &amp; authentic Sahih Hadith…
          </p>
        </div>
      ) : todayGuidance ? (
        <div className="guidance-dual-grid">
          <GuidanceEntryCard
            kind="ayah"
            log={todayGuidance}
            selectedLangs={selectedLangs}
            showPronunciation={showPronunciation}
            onToggleBookmark={onToggleBookmark}
            onSaveReflection={onSaveReflection}
            onOpenDetails={onOpenDetails}
            onEnsureTranslations={onEnsureTranslations}
            showToast={showToast}
          />
          <GuidanceEntryCard
            kind="hadith"
            log={todayGuidance}
            selectedLangs={selectedLangs}
            showPronunciation={showPronunciation}
            onToggleBookmark={onToggleBookmark}
            onSaveReflection={onSaveReflection}
            onOpenDetails={onOpenDetails}
            onEnsureTranslations={onEnsureTranslations}
            showToast={showToast}
          />
        </div>
      ) : (
        <div className="religious-panel religious-loading-card">
          <p className="religious-empty-copy">
            Today&apos;s guidance is unavailable right now. Please check your connection and try again.
          </p>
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
          onClick={onOpenVault}
        >
          <span>Open Guidance Vault</span>
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
