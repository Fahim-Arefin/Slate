import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Languages,
  Pause,
  PenLine,
  Play,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  getGuidancePronunciation,
  getPronunciationLabel,
} from '../arabicTransliteration';
import { sanitizeHadithTranslation } from '../dailyGuidanceService';
import {
  TRANSLATION_LANGUAGES_BY_CODE,
  findCatalogAyah,
  findCatalogHadith,
} from '../guidanceCatalog';
import { REFLECTION_PROMPTS } from '../utils/formatters';

export default function GuidanceEntryCard({
  log,
  kind,
  selectedLangs = ['en'],
  showPronunciation = false,
  onToggleBookmark,
  onSaveReflection,
  onOpenDetails,
  onEnsureTranslations,
  showToast,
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

  const globalAyahNumber = isAyah
    ? log.ayah_details?.globalAyahNumber || catalogMatch?.globalAyahNumber || null
    : null;
  const audioUrl =
    isAyah && globalAyahNumber
      ? `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalAyahNumber}.mp3`
      : null;

  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(reflection);
  const [copied, setCopied] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    setNoteDraft(reflection);
  }, [reflection, log.id]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setIsPlaying(false);
      setAudioError(false);
    }
  }, [audioUrl]);

  const pronunciationBlocks = useMemo(() => {
    if (!showPronunciation) return [];
    return selectedLangs
      .map((code) => {
        const text = getGuidancePronunciation({ kind, log, catalogMatch, langCode: code });
        if (!text) return null;
        return {
          code,
          label: getPronunciationLabel(code),
          rtl: Boolean(TRANSLATION_LANGUAGES_BY_CODE[code]?.rtl),
          text,
        };
      })
      .filter(Boolean);
  }, [showPronunciation, selectedLangs, kind, log, catalogMatch]);

  const translationBlocks = useMemo(
    () =>
      selectedLangs.map((code) => {
        const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
        const rawText =
          savedTrans[code] ||
          fallbackTrans[code] ||
          (code === 'en' ? (isAyah ? log.ayah_english : log.hadith_english) : '');
        const text = isAyah ? rawText : sanitizeHadithTranslation(rawText, code);
        return {
          code,
          label: meta?.nativeLabel || meta?.label || code.toUpperCase(),
          source: isAyah ? meta?.quranSource : meta?.hadithSource,
          rtl: Boolean(meta?.rtl),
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
    if (missing.length > 0 && onEnsureTranslations) {
      onEnsureTranslations(log, missing);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log.id, selectedLangs.join(',')]);

  const handleToggleAudio = () => {
    if (!audioUrl) return;
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    setAudioError(false);
    if (!audioRef.current) {
      const a = new Audio(audioUrl);
      a.addEventListener('ended', () => setIsPlaying(false));
      a.addEventListener('error', () => {
        setIsPlaying(false);
        setAudioError(true);
      });
      audioRef.current = a;
    }
    audioRef.current
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        setAudioError(true);
      });
  };

  const handleCopy = async () => {
    const proText = pronunciationBlocks
      .map((b) => `[${b.label}] ${b.text}`)
      .join('\n');
    const transText = translationBlocks
      .filter((b) => b.text)
      .map((b) => `[${b.label}] ${b.text}`)
      .join('\n\n');
    const text = [arabic, proText, transText, `— ${citation}`].filter(Boolean).join('\n\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast?.({
        message: isAyah
          ? 'Ayah copied to clipboard'
          : 'Hadith copied to clipboard',
      });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast?.({ message: 'Could not copy text.', variant: 'error' });
    }
  };

  const handleSaveNote = async (event) => {
    event.preventDefault();
    await onSaveReflection?.(log.id, kind, noteDraft);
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
          {onOpenDetails && (
            <button
              type="button"
              className={`guidance-details-btn guidance-details-btn--${kind}`}
              onClick={() => onOpenDetails?.({ kind, log })}
              title="View revelation background & full explanation"
            >
              <Info size={13} aria-hidden="true" />
              <span>More Details</span>
            </button>
          )}
          {audioUrl && (
            <button
              type="button"
              className={`guidance-icon-btn guidance-audio-btn${isPlaying ? ' is-active' : ''}`}
              onClick={handleToggleAudio}
              title={
                audioError
                  ? 'Audio unavailable offline'
                  : isPlaying
                    ? 'Pause recitation'
                    : 'Listen to recitation'
              }
              aria-label={isPlaying ? 'Pause Quran recitation' : 'Listen to Quran recitation'}
            >
              {isPlaying ? (
                <Pause size={14} aria-hidden="true" />
              ) : audioError ? (
                <Volume2 size={14} aria-hidden="true" />
              ) : (
                <Play size={14} aria-hidden="true" />
              )}
            </button>
          )}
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
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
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

      {showPronunciation && pronunciationBlocks.length > 0 && (
        <div className="guidance-pronunciation-box" aria-label="Pronunciation and transliteration">
          <div className="guidance-pronunciation-head">
            <Languages size={12} aria-hidden="true" />
            <span>Pronunciation / Transliteration</span>
          </div>
          <div className="guidance-pronunciation-list">
            {pronunciationBlocks.map((block) => (
              <div key={block.code} className="guidance-pronunciation-item">
                <span className="guidance-pronunciation-lang">{block.label}</span>
                <p className="guidance-pronunciation-text" dir={block.rtl ? 'rtl' : undefined}>
                  {block.text}
                </p>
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
              <blockquote className="guidance-english" dir={block.rtl ? 'rtl' : undefined}>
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
              <button type="submit" className="btn rel-btn-primary btn-sm">
                Save Reflection
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
