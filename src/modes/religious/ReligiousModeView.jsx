import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import GuidanceDetailsModal from './GuidanceDetailsModal';
import { readGuideLanguages, writeGuideLanguages } from './PrayerGuideShared';
import './religious.css';

const TodayPrayersView = lazy(() => import('./views/TodayPrayersView'));
const DailyGuidanceView = lazy(() => import('./views/DailyGuidanceView'));
const GuidanceVaultView = lazy(() => import('./views/GuidanceVaultView'));
const MonthlyHistoryView = lazy(() => import('./views/MonthlyHistoryView'));
const QadaQueueView = lazy(() => import('./views/QadaQueueView'));
const PrayerSettingsView = lazy(() => import('./views/PrayerSettingsView'));
const PrayerTimingsView = lazy(() => import('./PrayerTimingsView'));
const BeforePrayerView = lazy(() => import('./BeforePrayerView'));
const HowToPrayView = lazy(() => import('./HowToPrayView'));
const AfterPrayerView = lazy(() => import('./AfterPrayerView'));

function ViewFallback() {
  return (
    <div className="religious-panel religious-loading-card">
      <p className="religious-empty-copy">Loading…</p>
    </div>
  );
}

export default function ReligiousModeView({
  userId,
  subView = 'today',
  onChangeSubView,
  religious,
  todayISO,
  highlightedGuidanceDate,
  onClearHighlightedDate,
  onSettingsGuardRef,
  showToast,
}) {
  const [detailsEntry, setDetailsEntry] = useState(null);
  const [settingsFocusSection, setSettingsFocusSection] = useState(null);
  const settingsFocusSectionRef = useRef(null);
  const primaryLang = religious?.settings?.translationLanguages?.[0] || 'en';
  const [guideLangs, setGuideLangs] = useState(() => readGuideLanguages(userId, primaryLang));

  useEffect(() => {
    setGuideLangs(readGuideLanguages(userId, primaryLang));
  }, [userId, primaryLang]);

  // Always scroll cleanly to the top when switching between Religious Mode sub-views
  // (but never snap back to top when deep-linking to a Prayer Settings section).
  useEffect(() => {
    if (subView === 'settings' && settingsFocusSectionRef.current) return;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    const board = typeof document !== 'undefined' ? document.querySelector('.board-container') : null;
    if (board && board.scrollTop > 0) {
      board.scrollTop = 0;
    }
  }, [subView]);

  const handleChangeGuideLangs = (nextLangs) => {
    setGuideLangs(nextLangs);
    writeGuideLanguages(nextLangs, userId);
  };

  const handleCopyText = async (text, msg = 'Copied to clipboard') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast?.({ message: msg });
    } catch {
      showToast?.({ message: 'Could not copy text.', variant: 'error' });
    }
  };

  const handleNavigate = (nextSubView, opts = {}) => {
    const section = opts?.section || null;
    settingsFocusSectionRef.current = section;
    setSettingsFocusSection(section);
    onChangeSubView?.(nextSubView);
  };

  const handleClearFocusSection = useCallback(() => {
    settingsFocusSectionRef.current = null;
    setSettingsFocusSection(null);
  }, []);

  const selectedLangs = religious.settings.translationLanguages || ['en'];

  return (
    <section className="religious-shell" aria-label="Religious Mode workspace">
      <Suspense fallback={<ViewFallback />}>
        {subView === 'today' && (
          <TodayPrayersView
            userId={userId}
            schedule={religious.schedule}
            todayISO={todayISO}
            todayLogs={religious.todayLogs}
            prayerLogsByDate={religious.prayerLogsByDate}
            missedBacklog={religious.missedBacklog}
            completedCount={religious.completedCount}
            onTimeCount={religious.onTimeCount}
            todayTotalRakats={religious.todayTotalRakats}
            todayJamaatCount={religious.todayJamaatCount}
            midnightCountdown={religious.midnightCountdown}
            timingsLoading={religious.timingsLoading}
            todayGuidance={religious.todayGuidance}
            onSetPrayerStatus={religious.handleSetPrayerStatus}
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}

        {subView === 'guidance' && (
          <DailyGuidanceView
            schedule={religious.schedule}
            midnightCountdown={religious.midnightCountdown}
            todayGuidance={religious.todayGuidance}
            loading={religious.loading}
            selectedLangs={selectedLangs}
            onChangeLangs={religious.handleUpdateTranslationLanguages}
            onToggleBookmark={religious.handleToggleBookmark}
            onSaveReflection={religious.handleSaveReflection}
            onOpenDetails={setDetailsEntry}
            onEnsureTranslations={religious.handleEnsureTranslationsForLog}
            onOpenVault={() => handleNavigate('vault')}
            showToast={showToast}
          />
        )}

        {subView === 'vault' && (
          <GuidanceVaultView
            guidanceLogs={religious.guidanceLogs}
            todayISO={todayISO}
            selectedLangs={selectedLangs}
            onChangeLangs={religious.handleUpdateTranslationLanguages}
            highlightedDate={highlightedGuidanceDate}
            onClearHighlightedDate={onClearHighlightedDate}
            hasMoreGuidance={religious.hasMoreGuidance}
            loadingMoreGuidance={religious.loadingMoreGuidance}
            onLoadMoreGuidance={religious.loadMoreGuidance}
            onLoadGuidanceMonth={religious.loadGuidanceMonth}
            onToggleBookmark={religious.handleToggleBookmark}
            onSaveReflection={religious.handleSaveReflection}
            onOpenDetails={setDetailsEntry}
            onEnsureTranslations={religious.handleEnsureTranslationsForLog}
            showToast={showToast}
          />
        )}

        {subView === 'timings' && (
          <PrayerTimingsView
            schedule={religious.schedule}
            settings={religious.settings}
            timingsLoading={religious.timingsLoading}
            onNavigate={handleNavigate}
          />
        )}

        {subView === 'before_prayer' && (
          <BeforePrayerView
            userId={userId}
            todayISO={todayISO}
            currentPrayerId={religious.schedule?.currentPrayerId || ''}
            guideLangs={guideLangs}
            onChangeGuideLangs={handleChangeGuideLangs}
            onCopy={handleCopyText}
            onNavigate={handleNavigate}
          />
        )}

        {subView === 'how_to_pray' && (
          <HowToPrayView
            guideLangs={guideLangs}
            onChangeGuideLangs={handleChangeGuideLangs}
            onCopy={handleCopyText}
            onNavigate={handleNavigate}
          />
        )}

        {subView === 'after_prayer' && (
          <AfterPrayerView
            userId={userId}
            todayISO={todayISO}
            currentPrayerId={religious.schedule?.currentPrayerId || ''}
            guideLangs={guideLangs}
            onChangeGuideLangs={handleChangeGuideLangs}
            onCopy={handleCopyText}
            onNavigate={handleNavigate}
          />
        )}

        {subView === 'history' && (
          <MonthlyHistoryView
            prayerLogsByDate={religious.prayerLogsByDate}
            schedule={religious.schedule}
            todayISO={todayISO}
            monthLoading={religious.monthLoading}
            onLoadMonthLogs={religious.loadMonthLogs}
            onSetPrayerStatus={religious.handleSetPrayerStatus}
            showToast={showToast}
          />
        )}

        {subView === 'qada' && (
          <QadaQueueView
            missedBacklog={religious.missedBacklog}
            prayerLogsByDate={religious.prayerLogsByDate}
            todayISO={todayISO}
            madhab={religious.settings?.madhab || 'hanafi'}
            onSetPrayerStatus={religious.handleSetPrayerStatus}
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}

        {subView === 'settings' && (
          <PrayerSettingsView
            userId={userId}
            settings={religious.settings}
            schedule={religious.schedule}
            timingsLoading={religious.timingsLoading}
            onSaveSettings={religious.handleSaveSettings}
            onSettingsGuardRef={onSettingsGuardRef}
            focusSection={settingsFocusSection}
            onClearFocusSection={handleClearFocusSection}
            showToast={showToast}
          />
        )}
      </Suspense>

      <GuidanceDetailsModal
        isOpen={Boolean(detailsEntry)}
        entry={detailsEntry}
        selectedLangs={selectedLangs}
        onClose={() => setDetailsEntry(null)}
      />
    </section>
  );
}
