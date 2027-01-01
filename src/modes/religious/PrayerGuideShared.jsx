import {
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  ExternalLink,
  Languages,
  ShieldCheck,
} from 'lucide-react';
import CustomSelect from '../../components/CustomSelect';
import { getPronunciationLabel, transliterateArabic } from './arabicTransliteration';
import { useGuideTranslation } from './guideTranslationService';
import { TRANSLATION_LANGUAGES, TRANSLATION_LANGUAGES_BY_CODE } from './languages';

const GUIDE_LANG_STORAGE_KEY = 'slate-prayer-guide-langs-v2';

export const GUIDE_LANGUAGES = TRANSLATION_LANGUAGES;
const GUIDE_LANG_BY_CODE = TRANSLATION_LANGUAGES_BY_CODE;

export const DEFAULT_GUIDE_LANGS = ['en', 'bn'];

export function sanitizeGuideLanguages(raw) {
  const valid = new Set(GUIDE_LANGUAGES.map((l) => l.code));
  const out = [];
  if (Array.isArray(raw)) {
    for (const code of raw) {
      if (typeof code === 'string' && valid.has(code) && !out.includes(code)) {
        out.push(code);
      }
      if (out.length === 2) break;
    }
  }
  return out.length > 0 ? out : [...DEFAULT_GUIDE_LANGS];
}

export function readGuideLanguages(userId = '', fallbackPrimary = 'en') {
  const defaultLangs =
    fallbackPrimary === 'bn'
      ? ['bn', 'en']
      : fallbackPrimary && fallbackPrimary !== 'en'
        ? sanitizeGuideLanguages([fallbackPrimary, 'bn'])
        : [...DEFAULT_GUIDE_LANGS];
  if (typeof window === 'undefined') return defaultLangs;
  try {
    const key = userId ? `${GUIDE_LANG_STORAGE_KEY}-${userId}` : GUIDE_LANG_STORAGE_KEY;
    const raw = window.localStorage.getItem(key);
    if (!raw) return defaultLangs;
    return sanitizeGuideLanguages(JSON.parse(raw));
  } catch {
    return defaultLangs;
  }
}

export function writeGuideLanguages(langs, userId = '') {
  if (typeof window === 'undefined') return;
  try {
    const key = userId ? `${GUIDE_LANG_STORAGE_KEY}-${userId}` : GUIDE_LANG_STORAGE_KEY;
    window.localStorage.setItem(
      key,
      JSON.stringify(sanitizeGuideLanguages(langs)),
    );
  } catch {
    // Ignore storage errors.
  }
}

export const AUTHENTICITY_POLICY = {
  title: {
    en: 'How we verify authenticity (100% Authentic Sources)',
    bn: 'আমরা কীভাবে বিশুদ্ধতা যাচাই করি (১০০% সহীহ ও প্রামাণ্য সূত্র)',
  },
  summary: {
    en: 'Every ruling, step, and dua cites the Quran or authenticated Hadith (Sahih / Hasan Sahih) with clickable verification links.',
    bn: 'প্রতিটি বিধান, ধাপ ও দোয়ায় কুরআন বা সহীহ/হাসান-সহীহ হাদীসের সরাসরি ক্লিকযোগ্য যাচাইকরণ লিংক যুক্ত আছে।',
  },
  points: [
    {
      en: 'Only the Holy Quran, Sahih al-Bukhari, Sahih Muslim (Agreed Upon), and authenticated narrations from Sunan Abi Dawud, Tirmidhi, Nasa’i, and Ibn Majah are included.',
      bn: 'শুধুমাত্র পবিত্র কুরআন, সহীহ বুখারী, সহীহ মুসলিম (মুত্তাফাকুন আলাইহি) এবং সুনান গ্রন্থগুলোর সহীহ/হাসান-সহীহ হিসেবে প্রমাণিত হাদীস যুক্ত করা হয়েছে।',
    },
    {
      en: 'No weak (Da’if), fabricated (Mawdu’), or unverified spoken formulas (such as a fixed spoken Niyyah) are presented as Sunnah.',
      bn: 'কোনো যঈফ (দুর্বল), জাল বা অপ্রমাণিত প্রচলিত বাক্য (যেমন নির্দিষ্ট মৌখিক নিয়ত) সুন্নাহ হিসেবে দেখানো হয়নি।',
    },
    {
      en: 'Every item displays its explicit authenticity grade and clickable links to Quran.com or Sunnah.com so you can inspect the original Arabic and grading yourself.',
      bn: 'প্রতিটি বিষয়ের সাথে স্পষ্ট বিশুদ্ধতার মান এবং Quran.com বা Sunnah.com-এর সরাসরি লিংক আছে—নিজেই মূল আরবি ও সূত্র যাচাই করতে পারবেন।',
    },
    {
      en: 'Where the four Sunni madhabs (Hanafi, Shafi’i, Maliki, Hanbali) hold valid differences, we label them transparently instead of presenting one view as the only truth.',
      bn: 'যেখানে চার মাযহাবের (হানাফী, শাফেয়ী, মালিকী, হাম্বলী) মধ্যে গ্রহণযোগ্য মতপার্থক্য আছে, সেখানে তা স্বচ্ছভাবে উল্লেখ করা হয়েছে।',
    },
  ],
};

export function pickGuideText(value, langs = DEFAULT_GUIDE_LANGS) {
  if (typeof value === 'string') {
    return { primary: value, secondary: '', primaryLang: langs[0] || 'en', secondaryLang: null };
  }
  if (!value || typeof value !== 'object') {
    return { primary: '', secondary: '', primaryLang: langs[0] || 'en', secondaryLang: null };
  }
  const cleanLangs = sanitizeGuideLanguages(langs);
  const l1 = cleanLangs[0];
  const l2 = cleanLangs[1] || null;
  const primary = value[l1] || value.en || value.bn || '';
  const secondary = l2 && value[l2] && value[l2] !== primary ? value[l2] : '';
  return {
    primary,
    secondary,
    primaryLang: l1,
    secondaryLang: secondary ? l2 : null,
  };
}

function useTranslatedValueSlot(value, langCode) {
  const isObj = Boolean(value && typeof value === 'object');
  const direct = isObj ? value[langCode] : typeof value === 'string' && langCode === 'en' ? value : '';
  const enFallback = isObj ? value.en || '' : typeof value === 'string' ? value : '';
  const shouldAuto = Boolean(langCode && !direct && enFallback && langCode !== 'en' && langCode !== 'bn');
  const translated = useGuideTranslation(shouldAuto ? enFallback : '', langCode);
  return direct || translated || enFallback || '';
}

export function BilingualText({
  value,
  langs = DEFAULT_GUIDE_LANGS,
  as = 'div',
  className = '',
  primaryClass = '',
  secondaryClass = '',
  showTags = false,
  inline = false,
}) {
  const cleanLangs = sanitizeGuideLanguages(langs);
  const l1 = cleanLangs[0];
  const l2 = cleanLangs[1] || null;
  const rawPrimary = useTranslatedValueSlot(value, l1);
  const rawSecondary = useTranslatedValueSlot(value, l2 || '');
  const primary = rawPrimary;
  const secondary = l2 && rawSecondary && rawSecondary !== primary ? rawSecondary : '';

  if (!primary && !secondary) return null;

  const Wrapper = as;
  const l1Meta = GUIDE_LANG_BY_CODE[l1];
  const l2Meta = l2 ? GUIDE_LANG_BY_CODE[l2] : null;

  if (inline) {
    return (
      <Wrapper className={`guide-bilingual-inline ${className}`.trim()}>
        <span
          className={`guide-text-primary ${primaryClass}`.trim()}
          dir={l1Meta?.rtl ? 'rtl' : undefined}
        >
          {primary}
        </span>
        {secondary && (
          <span
            className={`guide-text-secondary-inline ${secondaryClass}`.trim()}
            dir={l2Meta?.rtl ? 'rtl' : undefined}
          >
            {' · '}
            {secondary}
          </span>
        )}
      </Wrapper>
    );
  }

  return (
    <Wrapper className={`guide-bilingual-stack ${className}`.trim()}>
      <span
        className={`guide-text-primary ${primaryClass}`.trim()}
        dir={l1Meta?.rtl ? 'rtl' : undefined}
      >
        {showTags && l1Meta && (
          <span className="guide-lang-micro-tag">{l1Meta.shortLabel}</span>
        )}
        <span>{primary}</span>
      </span>
      {secondary && (
        <span
          className={`guide-text-secondary ${secondaryClass}`.trim()}
          dir={l2Meta?.rtl ? 'rtl' : undefined}
        >
          {showTags && l2Meta && (
            <span className="guide-lang-micro-tag is-secondary">{l2Meta.shortLabel}</span>
          )}
          <span>{secondary}</span>
        </span>
      )}
    </Wrapper>
  );
}

function getGradeTone(grade = '') {
  const g = String(grade || '').toLowerCase();
  if (g.includes('quran') || g.includes('agreed')) return 'is-quran';
  if (g.includes('hasan')) return 'is-hasan';
  if (g.includes('madhab') || g.includes('consensus')) return 'is-neutral';
  return 'is-sahih';
}

export function SourceVerificationChips({ sources = [], grade = null, langs = DEFAULT_GUIDE_LANGS }) {
  const cleanLangs = sanitizeGuideLanguages(langs);
  const gradeLabel = useTranslatedValueSlot(grade, cleanLangs[0]);
  if (!grade && (!Array.isArray(sources) || sources.length === 0)) return null;
  const tone = getGradeTone(typeof grade === 'string' ? grade : grade?.en || '');

  return (
    <div className="guide-source-bar">
      {gradeLabel && (
        <span className={`guide-grade-badge ${tone}`}>
          <ShieldCheck size={11} aria-hidden="true" />
          <span>{gradeLabel}</span>
        </span>
      )}
      {Array.isArray(sources) &&
        sources.map((src) => (
          <a
            key={`${src.label}-${src.url}`}
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="guide-verify-link"
            title={`Verify on ${src.url}`}
          >
            <span>{src.label}</span>
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        ))}
    </div>
  );
}

export function AuthenticityTrustStrip({ langs = DEFAULT_GUIDE_LANGS }) {
  const cleanLangs = sanitizeGuideLanguages(langs);
  const titleText = useTranslatedValueSlot(AUTHENTICITY_POLICY.title, cleanLangs[0]);
  const summaryText = useTranslatedValueSlot(AUTHENTICITY_POLICY.summary, cleanLangs[0]);

  return (
    <details className="guide-trust-strip">
      <summary className="guide-trust-summary">
        <span className="guide-trust-icon" aria-hidden="true">
          <ShieldCheck size={16} />
        </span>
        <span className="guide-trust-copy">
          <span className="guide-trust-title-row">
            <span className="guide-trust-title">{titleText}</span>
            <span className="guide-verified-pill">100% Authentic Only</span>
          </span>
          <span className="guide-trust-sub">{summaryText}</span>
        </span>
        <span className="guide-trust-cta">
          {cleanLangs[0] === 'bn' ? 'কীভাবে যাচাই করি' : 'How we verify'}
        </span>
      </summary>
      <div className="guide-trust-body">
        <ul className="guide-trust-list">
          {AUTHENTICITY_POLICY.points.map((pt, idx) => (
            <li key={idx}>
              <BilingualText value={pt} langs={cleanLangs} showTags />
            </li>
          ))}
        </ul>
        <div className="guide-trust-links">
          <a
            href="https://quran.com"
            target="_blank"
            rel="noopener noreferrer"
            className="guide-verify-link"
          >
            <span>Verify Quran on Quran.com</span>
            <ExternalLink size={11} aria-hidden="true" />
          </a>
          <a
            href="https://sunnah.com"
            target="_blank"
            rel="noopener noreferrer"
            className="guide-verify-link"
          >
            <span>Verify Hadith on Sunnah.com</span>
            <ExternalLink size={11} aria-hidden="true" />
          </a>
        </div>
      </div>
    </details>
  );
}

export function GuideControlsBar({
  langs = DEFAULT_GUIDE_LANGS,
  onChangeLangs,
  showPronunciation = true,
  onTogglePronunciation,
  sections = [],
  openIds,
  onToggleAll,
  onJumpToSection,
}) {
  const cleanLangs = sanitizeGuideLanguages(langs);
  const lang1 = cleanLangs[0] || 'en';
  const lang2 = cleanLangs[1] || 'none';

  const lang1Options = GUIDE_LANGUAGES.map((l) => ({
    value: l.code,
    label: `${l.label} (${l.nativeLabel})`,
    searchTerms: `${l.label} ${l.nativeLabel} ${l.code}`,
  }));

  const lang2Options = [
    { value: 'none', label: 'Off (1 language)', searchTerms: 'off none single' },
    ...GUIDE_LANGUAGES.filter((l) => l.code !== lang1).map((l) => ({
      value: l.code,
      label: `${l.label} (${l.nativeLabel})`,
      searchTerms: `${l.label} ${l.nativeLabel} ${l.code}`,
    })),
  ];

  const handleLang1Change = (nextCode) => {
    if (nextCode === lang1) return;
    if (nextCode === lang2) {
      onChangeLangs?.([nextCode, lang1]);
    } else if (lang2 === 'none') {
      onChangeLangs?.([nextCode]);
    } else {
      onChangeLangs?.([nextCode, lang2]);
    }
  };

  const handleLang2Change = (nextCode) => {
    if (nextCode === 'none') {
      onChangeLangs?.([lang1]);
    } else {
      onChangeLangs?.([lang1, nextCode]);
    }
  };

  const openCount = sections.filter((s) => openIds?.has(s.id)).length;
  const allExpanded = sections.length > 0 && openCount === sections.length;

  return (
    <div className="guide-controls-bar" role="region" aria-label="Prayer guide language and section controls">
      <div className="guide-controls-top">
        <div className="guidance-lang-left">
          <Languages size={15} className="religious-accent-icon" aria-hidden="true" />
          <span className="guidance-lang-label">Guide Language</span>
        </div>

        <div className="guidance-lang-selects">
          <div className="guidance-lang-select-wrap guide-lang-select-compact">
            <span className="guidance-lang-slot">1st</span>
            <CustomSelect
              value={lang1}
              options={lang1Options}
              onChange={handleLang1Change}
              ariaLabel="Primary prayer guide language"
              searchable
              searchPlaceholder="Search 60+ languages…"
              maxMenuHeight={320}
            />
          </div>
          <div className="guidance-lang-select-wrap guide-lang-select-compact">
            <span className="guidance-lang-slot">+2nd</span>
            <CustomSelect
              value={lang2}
              options={lang2Options}
              onChange={handleLang2Change}
              ariaLabel="Optional second prayer guide language"
              searchable
              searchPlaceholder="Search 60+ languages…"
              maxMenuHeight={320}
            />
          </div>
          {onTogglePronunciation && (
            <button
              type="button"
              className={`guide-second-lang-chip${showPronunciation ? ' is-active' : ''}`}
              aria-pressed={showPronunciation}
              onClick={onTogglePronunciation}
            >
              {showPronunciation ? 'Pronunciation: On' : 'Pronunciation: Off'}
            </button>
          )}
        </div>
      </div>

      {sections.length > 0 && (
        <div className="guide-controls-bottom">
          <div className="guide-jump-pills" aria-label="Jump to section">
            {sections.map((sec) => {
              const isOpen = openIds?.has(sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  className={`guide-jump-pill${isOpen ? ' is-open' : ''}`}
                  onClick={() => onJumpToSection?.(sec.id)}
                >
                  <span className="guide-jump-num">{sec.number}</span>
                  <span>{pickGuideText(sec.shortTitle || sec.title, cleanLangs).primary}</span>
                </button>
              );
            })}
          </div>

          <div className="guide-controls-right">
            <span className="guide-open-count">
              {openCount}/{sections.length} open
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-expanded={allExpanded}
              onClick={onToggleAll}
            >
              {allExpanded ? (
                <>
                  <ChevronsDownUp size={14} aria-hidden="true" />
                  <span>Collapse All</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown size={14} aria-hidden="true" />
                  <span>Expand All</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function CollapsibleGuideSection({
  id,
  number,
  icon: Icon,
  title,
  subtitle,
  badges = null,
  open = false,
  onToggle,
  langs = DEFAULT_GUIDE_LANGS,
  children,
}) {
  const cleanLangs = sanitizeGuideLanguages(langs);
  const subtitleText = useTranslatedValueSlot(subtitle, cleanLangs[0]);

  return (
    <details
      id={`guide-section-${id}`}
      className="guide-section-panel"
      open={open}
      onToggle={(e) => onToggle?.(id, e.currentTarget.open)}
    >
      <summary className="guide-section-summary">
        <span className="guide-section-summary-left">
          {number && <span className="guide-section-num">{number}</span>}
          {Icon && (
            <span className="guide-section-icon" aria-hidden="true">
              <Icon size={15} />
            </span>
          )}
          <span className="guide-section-titles">
            <BilingualText
              value={title}
              langs={cleanLangs}
              as="span"
              inline
              primaryClass="guide-section-title-text"
              secondaryClass="guide-section-title-sec"
            />
            {subtitle && (
              <span className="guide-section-subtitle">{subtitleText}</span>
            )}
          </span>
        </span>
        {badges && <span className="guide-section-badges">{badges}</span>}
      </summary>
      <div className="guide-section-body">{children}</div>
    </details>
  );
}

export function AuthenticRecitationCard({
  title,
  timingNote,
  virtue,
  arabic,
  pronunciation,
  translation,
  grade,
  sources = [],
  count,
  targetCount,
  onIncrement,
  onMarkDone,
  onCopy,
  langs = DEFAULT_GUIDE_LANGS,
  showPronunciation = true,
  compact = false,
  accentTone = 'emerald',
}) {
  const cleanLangs = sanitizeGuideLanguages(langs);
  const l1 = cleanLangs[0];
  const l2 = cleanLangs[1] || null;

  const timingText = useTranslatedValueSlot(timingNote, l1);
  const transText1 = useTranslatedValueSlot(translation, l1);
  const transText2 = useTranslatedValueSlot(translation, l2 || '');

  const hasCounter = typeof targetCount === 'number' && targetCount > 0;
  const safeCount = count || 0;
  const isDone = hasCounter && safeCount >= targetCount;

  const pronunciationBlocks = cleanLangs
    .map((code) => {
      const curated =
        typeof pronunciation === 'object'
          ? pronunciation?.[code]
          : code === 'en'
            ? pronunciation
            : '';
      const txt = curated || (arabic ? transliterateArabic(arabic, code) : '');
      if (!txt) return null;
      return {
        code,
        label: getPronunciationLabel(code),
        rtl: Boolean(GUIDE_LANG_BY_CODE[code]?.rtl),
        text: txt,
      };
    })
    .filter(Boolean);

  const translationBlocks = cleanLangs
    .map((code, idx) => {
      const txt = idx === 0 ? transText1 : transText2;
      if (!txt) return null;
      const meta = GUIDE_LANG_BY_CODE[code];
      return {
        code,
        label:
          code === 'bn'
            ? 'বাংলা অর্থ'
            : code === 'en'
              ? 'English Meaning'
              : `${meta?.nativeLabel || code.toUpperCase()} Meaning`,
        rtl: Boolean(meta?.rtl),
        text: txt,
      };
    })
    .filter(Boolean);

  const handleCopy = () => {
    const titleStr = pickGuideText(title, cleanLangs).primary;
    const proStr = pronunciationBlocks.map((b) => `[${b.label}] ${b.text}`).join('\n');
    const trStr = translationBlocks.map((b) => `[${b.label}] ${b.text}`).join('\n');
    const srcStr = sources.map((s) => s.label).join(' · ');
    const text = [titleStr, arabic, proStr, trStr, srcStr ? `— ${srcStr}` : '']
      .filter(Boolean)
      .join('\n\n');
    onCopy?.(text, titleStr ? `Copied ${titleStr}` : 'Copied recitation');
  };

  return (
    <article
      className={`guide-recitation-card guide-recitation-card--${accentTone}${
        compact ? ' is-compact' : ''
      }${isDone ? ' is-done' : ''}`}
    >
      {(title || timingNote || hasCounter || onCopy) && (
        <div className="guide-rec-card-head">
          <div className="guide-rec-card-titles">
            {title && (
              <BilingualText
                value={title}
                langs={cleanLangs}
                as="h3"
                inline
                primaryClass="guide-rec-title"
                secondaryClass="guide-rec-title-sec"
              />
            )}
            {timingText && <span className="guide-rec-timing">{timingText}</span>}
          </div>
          <div className="dhikr-card-actions">
            {hasCounter && (onIncrement || onMarkDone) && (
              <button
                type="button"
                className={`dhikr-counter-pill${isDone ? ' is-done' : ''}`}
                onClick={() => {
                  if (targetCount === 1 && onMarkDone) onMarkDone();
                  else if (onIncrement) onIncrement();
                  else if (onMarkDone) onMarkDone();
                }}
              >
                {isDone ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    <span>{targetCount === 1 ? 'Done' : `Done (${targetCount})`}</span>
                  </>
                ) : targetCount === 1 ? (
                  <span>Mark Done</span>
                ) : (
                  <span>
                    {safeCount} / {targetCount}
                  </span>
                )}
              </button>
            )}
            {onCopy && (
              <button
                type="button"
                className="btn btn-ghost btn-sm guide-copy-btn"
                onClick={handleCopy}
              >
                <Copy size={12} aria-hidden="true" />
                <span>Copy</span>
              </button>
            )}
          </div>
        </div>
      )}

      {arabic && (
        <div className={`guidance-arabic-panel guidance-arabic-panel--${accentTone === 'blue' ? 'hadith' : 'ayah'}`}>
          <p className="arabic-text guide-arabic-lg" dir="rtl" lang="ar">
            {arabic}
          </p>
        </div>
      )}

      {showPronunciation && pronunciationBlocks.length > 0 && (
        <div className="guidance-pronunciation-box">
          <div className="guidance-pronunciation-head">
            <Languages size={11} aria-hidden="true" />
            <span>{cleanLangs[0] === 'bn' ? 'উচ্চারণ' : 'Pronunciation'}</span>
          </div>
          <div className="guidance-pronunciation-list">
            {pronunciationBlocks.map((b) => (
              <div key={b.code} className="guidance-pronunciation-item">
                <span className="guidance-pronunciation-lang">{b.label}</span>
                <p className="guidance-pronunciation-text" dir={b.rtl ? 'rtl' : undefined}>
                  {b.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {translationBlocks.length > 0 && (
        <div className="guide-translations-box">
          {translationBlocks.map((b) => (
            <div key={b.code} className="guide-translation-item">
              <span className="rel-trans-lang-pill">{b.label}</span>
              <p className="guide-translation-copy" dir={b.rtl ? 'rtl' : undefined}>
                {b.text}
              </p>
            </div>
          ))}
        </div>
      )}

      {virtue && (
        <div className="guide-virtue-note">
          <BilingualText value={virtue} langs={cleanLangs} showTags />
        </div>
      )}

      <SourceVerificationChips sources={sources} grade={grade} langs={cleanLangs} />
    </article>
  );
}
