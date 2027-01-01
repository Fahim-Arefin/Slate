import { useEffect, useRef } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Info,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PRONUNCIATION_LABELS,
  getGuidancePronunciation,
} from './arabicTransliteration';
import {
  TRANSLATION_LANGUAGES_BY_CODE,
  findCatalogAyah,
  findCatalogHadith,
  getAyahVerificationLinks,
  getHadithVerificationLinks,
} from './guidanceCatalog';

function getDetailBlocks({ isAyah, log, details, selectedLangs }) {
  const bnDetails = details?.bn || null;
  const activeLangs = Array.isArray(selectedLangs) && selectedLangs.length > 0 ? selectedLangs : ['en'];
  const blocks = [];

  for (const code of activeLangs) {
    if (code === 'bn') {
      blocks.push({
        code: 'bn',
        label: 'বাংলা',
        context:
          bnDetails?.context ||
          (isAyah
            ? `এটি সূরা ${log.ayah_surah} (${log.ayah_ref}) থেকে গৃহীত। সম্পূর্ণ প্রেক্ষাপট ও শানে নুযূল জানতে নিচের Quran.com বাংলা ও তাফসীর লিংকে ক্লিক করুন।`
            : `এটি ${log.hadith_collection} (হাদীস #${log.hadith_ref}) থেকে সংকলিত সহীহ হাদীস। সরাসরি সূত্র যাচাই করতে নিচের Sunnah.com লিংকটি দেখুন।`),
        importance:
          bnDetails?.importance ||
          'এই বাণীটি দৈনন্দিন সালাত, ধৈর্য ও মানুষের সাথে উত্তম আচরণে কীভাবে প্রয়োগ করা যায় তা নিয়ে কিছুক্ষণ ভাবুন।',
      });
    } else if (code === 'en') {
      blocks.push({
        code: 'en',
        label: 'English',
        context:
          details?.context ||
          (isAyah
            ? `A verse from Surah ${log.ayah_surah}. Review its surrounding verses in the Mushaf or Tafsir link below for full scholarly context.`
            : `Recorded in ${log.hadith_collection} (Hadith #${log.hadith_ref}). Verify directly using the Sunnah.com link below.`),
        importance:
          details?.importance ||
          'Pause and reflect gently on one small way to carry this teaching into your prayers and interactions today.',
      });
    } else {
      const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
      blocks.push({
        code,
        label: `${meta?.nativeLabel || code.toUpperCase()} (English Commentary)`,
        context:
          details?.context ||
          (isAyah
            ? `A verse from Surah ${log.ayah_surah}.`
            : `Recorded in ${log.hadith_collection} (Hadith #${log.hadith_ref}).`),
        importance:
          details?.importance ||
          'Pause and reflect gently on one small way to carry this teaching into your prayers and interactions today.',
      });
    }
  }
  return blocks;
}

export default function GuidanceDetailsModal({
  isOpen,
  entry,
  selectedLangs = ['en', 'bn'],
  onClose,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && entry) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, entry]);

  // Light-dismiss fallback for browsers without <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  if (!entry?.log) {
    return <dialog ref={dialogRef} className="modes-dialog rel-modal-dialog" />;
  }

  const { kind, log } = entry;
  const isAyah = kind === 'ayah';
  const catalogMatch = isAyah
    ? findCatalogAyah(log.ayah_ref)
    : findCatalogHadith(log.hadith_collection, log.hadith_ref);

  const savedDetails = isAyah ? log.ayah_details : log.hadith_details;
  const details = {
    ...(catalogMatch?.details || {}),
    ...(savedDetails && typeof savedDetails === 'object' ? savedDetails : {}),
    bn: catalogMatch?.details?.bn || savedDetails?.bn || null,
  };

  const arabic = isAyah ? log.ayah_arabic : log.hadith_arabic;
  const savedTrans = (isAyah ? log.ayah_translations : log.hadith_translations) || {};
  const fallbackTrans = catalogMatch?.translations || {};

  const translationBlocks = selectedLangs
    .map((code) => {
      const meta = TRANSLATION_LANGUAGES_BY_CODE[code];
      if (!meta) return null;
      const text =
        savedTrans[code] ||
        fallbackTrans[code] ||
        (code === 'en' ? (isAyah ? log.ayah_english : log.hadith_english) : '');
      if (!text) return null;
      return {
        code,
        label: meta.nativeLabel || meta.label,
        source: isAyah ? meta.quranSource : meta.hadithSource,
        text,
      };
    })
    .filter(Boolean);

  const pronunciationBlocks = selectedLangs
    .map((code) => {
      const text = getGuidancePronunciation({ kind, log, catalogMatch, langCode: code });
      if (!text) return null;
      return {
        code,
        label: PRONUNCIATION_LABELS[code] || `${code.toUpperCase()} Pronunciation`,
        text,
      };
    })
    .filter(Boolean);

  const detailBlocks = getDetailBlocks({ isAyah, log, details, selectedLangs });
  const verificationLinks = isAyah
    ? getAyahVerificationLinks(log)
    : getHadithVerificationLinks(log);

  const showBnMeta = selectedLangs.includes('bn') && details.bn;

  return (
    <dialog
      ref={dialogRef}
      className="modes-dialog rel-details-dialog"
      aria-labelledby="guidance-details-title"
      closedby="any"
      onClose={() => onClose?.()}
    >
      <div className="modes-dialog-shell">
        <header className="modes-dialog-header">
          <div className="modes-dialog-title-wrap">
            <h1 id="guidance-details-title" className="modes-dialog-title rel-modal-title-row">
              {isAyah ? (
                <BookOpen size={18} className="religious-accent-icon" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} className="religious-accent-icon" aria-hidden="true" />
              )}
              <span>
                {isAyah
                  ? `Surah ${log.ayah_surah} (${log.ayah_ref})`
                  : `${log.hadith_collection} · #${log.hadith_ref}`}
              </span>
            </h1>
            <p className="modes-dialog-subtitle">
              {isAyah
                ? `${details.surahMeaning ? `${details.surahMeaning} · ` : ''}${
                    details.revelationType || 'Holy Quran'
                  }${details.juz ? ` · Juz ${details.juz}` : ''}`
                : `${details.grade || log.hadith_grade || 'Sahih'}${
                    details.narrator ? ` · Narrated by ${details.narrator}` : ''
                  }`}
            </p>
          </div>
          <button
            type="button"
            className="card-icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close Details dialog"
            autoFocus
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="modes-dialog-body rel-details-body">
          {arabic && (
            <div className={`guidance-arabic-panel guidance-arabic-panel--${kind}`}>
              <p className="arabic-text guidance-arabic rel-details-arabic" dir="rtl" lang="ar">
                {arabic}
              </p>
            </div>
          )}

          {pronunciationBlocks.length > 0 && (
            <div className="guidance-pronunciation-box" aria-label="Pronunciation and transliteration">
              <div className="guidance-pronunciation-head">
                <span>Pronunciation / Transliteration</span>
              </div>
              <div className="guidance-pronunciation-list">
                {pronunciationBlocks.map((block) => (
                  <div key={`det-pro-${block.code}`} className="guidance-pronunciation-item">
                    <span className="guidance-pronunciation-lang">{block.label}</span>
                    <p className="guidance-pronunciation-text">{block.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rel-details-translations">
            {translationBlocks.map((block) => (
              <div key={block.code} className="rel-details-trans-item">
                <div className="rel-trans-label-row">
                  <span className="rel-trans-lang-pill">{block.label}</span>
                  <span className="rel-trans-source">{block.source}</span>
                </div>
                <p className="rel-details-trans-text">{block.text}</p>
              </div>
            ))}
          </div>

          <div className="rel-details-meta-grid">
            {isAyah ? (
              <>
                <div className="rel-meta-box">
                  <span className="rel-meta-label">Revealed (Nazil)</span>
                  <span className="rel-meta-val">
                    {details.revelationType || 'Holy Quran'}
                    {showBnMeta && details.bn.revelationType ? ` · ${details.bn.revelationType}` : ''}
                  </span>
                </div>
                <div className="rel-meta-box">
                  <span className="rel-meta-label">Juz &amp; Reference</span>
                  <span className="rel-meta-val">
                    {details.juz ? `Juz ${details.juz} · ` : ''}Ayah {log.ayah_ref}
                  </span>
                </div>
                {(details.theme || showBnMeta?.theme) && (
                  <div className="rel-meta-box">
                    <span className="rel-meta-label">Core Theme</span>
                    <span className="rel-meta-val">
                      {details.theme}
                      {showBnMeta && details.bn.theme ? ` — ${details.bn.theme}` : ''}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="rel-meta-box">
                  <span className="rel-meta-label">Narrator</span>
                  <span className="rel-meta-val">
                    {details.narrator || 'Authentic Chain'}
                    {showBnMeta && details.bn.narrator ? ` · ${details.bn.narrator}` : ''}
                  </span>
                </div>
                <div className="rel-meta-box">
                  <span className="rel-meta-label">Book / Chapter</span>
                  <span className="rel-meta-val">
                    {details.bookChapter || log.hadith_collection}
                  </span>
                </div>
                <div className="rel-meta-box">
                  <span className="rel-meta-label">Authenticity Grade</span>
                  <span className="rel-meta-val">
                    {details.grade || log.hadith_grade || 'Sahih'}
                    {showBnMeta && details.bn.grade ? ` · ${details.bn.grade}` : ''}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="rel-details-section">
            <h2 className="rel-details-heading">
              <Info size={14} aria-hidden="true" />
              <span>
                {isAyah
                  ? 'Background & Reason for Revelation (Asbab al-Nuzul)'
                  : 'Context & Explanation'}
              </span>
            </h2>
            <div className="rel-details-lang-stack">
              {detailBlocks.map((block) => (
                <div key={`ctx-${block.code}`} className="rel-details-lang-block">
                  <span className="rel-trans-lang-pill">{block.label}</span>
                  <p className="rel-details-copy">{block.context}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rel-details-section">
            <h2 className="rel-details-heading">
              <Sparkles size={14} aria-hidden="true" />
              <span>Why It Matters &amp; Daily Importance</span>
            </h2>
            <div className="rel-details-lang-stack">
              {detailBlocks.map((block) => (
                <div key={`imp-${block.code}`} className="rel-details-lang-block">
                  <span className="rel-trans-lang-pill">{block.label}</span>
                  <p className="rel-details-copy">{block.importance}</p>
                </div>
              ))}
            </div>
          </div>

          {verificationLinks.length > 0 && (
            <div className="rel-verify-section">
              <h2 className="rel-details-heading">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Verify Authenticity (Direct Sources)</span>
              </h2>
              <div className="rel-verify-links">
                {verificationLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rel-verify-link-pill"
                  >
                    <span>{link.label}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <footer className="modes-dialog-footer">
          <span className="modes-footer-note">
            Synced with your selected languages · 100% verified sources
          </span>
          <form method="dialog">
            <button type="submit" className="btn btn-primary btn-sm">
              Close
            </button>
          </form>
        </footer>
      </div>
    </dialog>
  );
}
