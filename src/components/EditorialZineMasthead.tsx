import React from 'react';
import { EditorialTitleStyle } from '../types';
import { toEditorialTitleCase } from '../utils/zineLogic';

export interface EditorialTitleStyleOption {
  id: EditorialTitleStyle;
  label: string;
  shortLabel: string;
  description: string;
}

export const EDITORIAL_TITLE_STYLE_OPTIONS: EditorialTitleStyleOption[] = [
  {
    id: 'masthead',
    label: 'Monograph Masthead',
    shortLabel: 'Masthead',
    description: 'Stepped leading article with sweeping display italic serif',
  },
  {
    id: 'broadsheet',
    label: 'Broadsheet Folio',
    shortLabel: 'Broadsheet',
    description: 'Commanding upright literary Roman framed by hairline rules',
  },
  {
    id: 'avant-garde',
    label: 'Avant-Garde Split',
    shortLabel: 'Avant-Garde',
    description: 'Staggered optical tension pairing Roman and italic emphasis',
  },
  {
    id: 'poster',
    label: 'Exhibition Poster',
    shortLabel: 'Poster',
    description: 'Monumental tight-set display headline built for cover impact',
  },
];

const LEADING_ARTICLES = new Set([
  'the',
  'a',
  'an',
  'on',
  'of',
  'in',
  'for',
  'to',
  'after',
  'against',
  'towards',
  'toward',
  'notes',
]);

export function resolveEditorialTitleStyle(
  explicitStyle?: EditorialTitleStyle | null,
  tone?: string | null
): EditorialTitleStyle {
  if (
    explicitStyle === 'masthead' ||
    explicitStyle === 'broadsheet' ||
    explicitStyle === 'avant-garde' ||
    explicitStyle === 'poster'
  ) {
    return explicitStyle;
  }

  const normalizedTone = String(tone || '').trim().toLowerCase();
  if (
    normalizedTone.includes('cryptic') ||
    normalizedTone.includes('unhinged') ||
    normalizedTone.includes('brutalist')
  ) {
    return 'avant-garde';
  }
  if (
    normalizedTone.includes('academic') ||
    normalizedTone.includes('corporate') ||
    normalizedTone.includes('archival')
  ) {
    return 'broadsheet';
  }
  if (
    normalizedTone.includes('tumblr') ||
    normalizedTone.includes('2014') ||
    normalizedTone.includes('zine')
  ) {
    return 'poster';
  }
  return 'masthead';
}

export function splitEditorialDisplayTitle(rawTitle: string): {
  leadingArticle: string | null;
  primary: string;
  accentWord: string | null;
  restWords: string[];
  words: string[];
} {
  const formatted = toEditorialTitleCase(rawTitle || 'Untitled Edition').trim();
  const words = formatted.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return {
      leadingArticle: null,
      primary: 'Untitled Edition',
      accentWord: null,
      restWords: [],
      words: ['Untitled', 'Edition'],
    };
  }

  // Handle colon or em-dash subtitle split if present in title
  const firstLower = words[0].replace(/[^a-z]/gi, '').toLowerCase();
  const hasLeadingArticle = words.length >= 2 && LEADING_ARTICLES.has(firstLower);
  const leadingArticle = hasLeadingArticle ? words[0] : null;
  const remainingWords = hasLeadingArticle ? words.slice(1) : words;

  return {
    leadingArticle,
    primary: remainingWords.join(' '),
    accentWord: remainingWords.length >= 2 ? remainingWords[remainingWords.length - 1] : null,
    restWords: remainingWords.length >= 2 ? remainingWords.slice(0, -1) : remainingWords,
    words,
  };
}

interface EditorialZineMastheadProps {
  title: string;
  subtitle?: string | null;
  style?: EditorialTitleStyle | null;
  tone?: string | null;
  issueNumber?: string | null;
  variant?: 'hero' | 'compact' | 'cover-poster';
  align?: 'left' | 'center';
  as?: 'h1' | 'h2';
  className?: string;
}

export const EditorialZineMasthead: React.FC<EditorialZineMastheadProps> = ({
  title,
  subtitle,
  style,
  tone,
  issueNumber,
  variant = 'hero',
  align = 'left',
  as = 'h1',
  className = '',
}) => {
  const resolvedStyle = resolveEditorialTitleStyle(style, tone);
  const parts = splitEditorialDisplayTitle(title);
  const wordCount = parts.words.length;
  const charCount = parts.words.join(' ').length;
  const HeadingTag = as;

  const isCentered = align === 'center';
  const alignClass = isCentered ? 'text-center items-center' : 'text-left items-start';

  // Optical sizing calibrated for word length & surface so short titles feel monumental
  // and longer literary titles stay crisp and balanced without awkward wrapping.
  const getScaleClass = () => {
    if (variant === 'cover-poster') {
      if (charCount <= 16) return 'text-[clamp(2.25rem,5.4vw,3.4rem)] leading-[0.88]';
      if (charCount <= 28) return 'text-[clamp(1.9rem,4.5vw,2.75rem)] leading-[0.91]';
      return 'text-[clamp(1.6rem,3.8vw,2.25rem)] leading-[0.94]';
    }
    if (variant === 'compact') {
      if (charCount <= 18) return 'text-[clamp(2.85rem,6.5vw,4.6rem)] leading-[0.88]';
      if (charCount <= 34) return 'text-[clamp(2.45rem,5.4vw,3.9rem)] leading-[0.91]';
      return 'text-[clamp(2.1rem,4.5vw,3.25rem)] leading-[0.95]';
    }
    // Hero scale — unmistakable editorial zine masthead presence on mobile & desktop
    if (charCount <= 16) {
      return 'text-[clamp(3.6rem,13vw,7.5rem)] leading-[0.84]';
    }
    if (charCount <= 28) {
      return 'text-[clamp(3.15rem,11vw,6.4rem)] leading-[0.87]';
    }
    if (charCount <= 44) {
      return 'text-[clamp(2.75rem,9vw,5.25rem)] leading-[0.9]';
    }
    return 'text-[clamp(2.35rem,7.2vw,4.35rem)] leading-[0.94]';
  };

  const scaleClass = getScaleClass();

  // 1. BROADSHEET FOLIO — Literary upright Roman serif with double hairline framing
  if (resolvedStyle === 'broadsheet') {
    return (
      <div className={`flex flex-col ${alignClass} w-full ${className}`}>
        {variant === 'hero' && (
          <div className="w-full border-t border-b border-current/25 py-1 mb-4 flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.28em] opacity-65">
            <span>{issueNumber ? `Issue No. ${issueNumber}` : 'Broadsheet Edition'}</span>
            <span>{tone || 'Editorial'}</span>
          </div>
        )}
        <HeadingTag
          data-testid="editorial-zine-title"
          data-title-style="broadsheet"
          className={`font-serif font-normal not-italic ${scaleClass} tracking-[-0.028em] text-current break-words [text-wrap:balance] w-full`}
        >
          {parts.leadingArticle ? (
            <>
              <span className="italic font-light opacity-80 mr-[0.14em]">
                {parts.leadingArticle}
              </span>
              <span>{parts.primary}</span>
            </>
          ) : (
            parts.primary
          )}
        </HeadingTag>
        {subtitle && (
          <p
            className={`mt-3 font-sans uppercase tracking-[0.22em] opacity-70 ${
              variant === 'cover-poster' ? 'text-[10px]' : 'text-xs sm:text-[13px]'
            } max-w-2xl`}
          >
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  // 2. AVANT-GARDE SPLIT — Editorial magazine tension (staggered Roman + dramatic italic)
  if (resolvedStyle === 'avant-garde') {
    const splitIndex =
      parts.words.length >= 3
        ? Math.ceil(parts.words.length / 2)
        : parts.words.length === 2
        ? 1
        : 0;
    const upperLine = splitIndex > 0 ? parts.words.slice(0, splitIndex).join(' ') : null;
    const lowerLine = splitIndex > 0 ? parts.words.slice(splitIndex).join(' ') : parts.primary;

    return (
      <div className={`flex flex-col ${alignClass} w-full ${className}`}>
        <HeadingTag
          data-testid="editorial-zine-title"
          data-title-style="avant-garde"
          className={`font-serif ${scaleClass} tracking-[-0.032em] text-current break-words [text-wrap:balance] w-full`}
        >
          {upperLine ? (
            <span className="flex flex-col gap-[0.04em]">
              <span className="font-light not-italic tracking-[-0.035em] block">
                {upperLine}
              </span>
              <span
                className={`italic font-medium block ${
                  isCentered
                    ? ''
                    : variant === 'cover-poster'
                    ? 'pl-5 sm:pl-7'
                    : 'pl-6 sm:pl-14 md:pl-20'
                }`}
              >
                {lowerLine}
              </span>
            </span>
          ) : (
            <span className="italic font-medium">{lowerLine}</span>
          )}
        </HeadingTag>
        {subtitle && (
          <p
            className={`mt-3 font-serif italic opacity-75 ${
              variant === 'cover-poster'
                ? 'text-sm leading-snug'
                : 'text-lg sm:text-xl leading-snug'
            } max-w-2xl ${!isCentered && upperLine && variant !== 'cover-poster' ? 'sm:pl-14 md:pl-20' : ''}`}
          >
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  // 3. EXHIBITION POSTER — Monumental tight-set display headline with high editorial authority
  if (resolvedStyle === 'poster') {
    return (
      <div className={`flex flex-col ${alignClass} w-full ${className}`}>
        <HeadingTag
          data-testid="editorial-zine-title"
          data-title-style="poster"
          className={`font-serif font-semibold not-italic uppercase ${scaleClass} tracking-[-0.03em] text-current break-words [text-wrap:balance] w-full`}
        >
          {parts.words.join(' ')}
        </HeadingTag>
        <div
          className={`w-full flex items-center gap-3 mt-3 ${
            isCentered ? 'justify-center' : 'justify-start'
          }`}
        >
          <span className="h-px w-10 bg-current opacity-35 shrink-0" />
          <span className="font-mono text-[10px] uppercase tracking-[0.26em] opacity-70 truncate">
            {subtitle || (issueNumber ? `Monograph No. ${issueNumber}` : 'Editorial Edition')}
          </span>
        </div>
      </div>
    );
  }

  // 4. MONOGRAPH MASTHEAD (Default) — Stepped leading article + sweeping editorial serif display
  return (
    <div className={`flex flex-col ${alignClass} w-full ${className}`}>
      {parts.leadingArticle && wordCount >= 2 && (
        <span
          aria-hidden="true"
          className={`font-serif italic font-light tracking-[0.08em] opacity-70 mb-1 ${
            variant === 'cover-poster'
              ? 'text-base sm:text-lg'
              : variant === 'compact'
              ? 'text-xl sm:text-2xl'
              : 'text-2xl sm:text-3xl md:text-4xl'
          }`}
        >
          {parts.leadingArticle}
        </span>
      )}
      <HeadingTag
        data-testid="editorial-zine-title"
        data-title-style="masthead"
        className={`font-serif italic font-light ${scaleClass} tracking-[-0.03em] text-current break-words [text-wrap:balance] w-full`}
      >
        {parts.leadingArticle && wordCount >= 2 ? (
          <>
            <span className="sr-only">{parts.leadingArticle} </span>
            {parts.accentWord && parts.restWords.length >= 1 ? (
              <>
                <span className="not-italic font-normal">{parts.restWords.join(' ')}</span>{' '}
                <span className="italic font-light">{parts.accentWord}</span>
              </>
            ) : (
              parts.primary
            )}
          </>
        ) : parts.accentWord && parts.restWords.length >= 1 ? (
          <>
            <span className="not-italic font-normal">{parts.restWords.join(' ')}</span>{' '}
            <span className="italic font-light">{parts.accentWord}</span>
          </>
        ) : (
          parts.primary
        )}
      </HeadingTag>
      {subtitle && (
        <p
          className={`mt-3 font-serif italic opacity-75 ${
            variant === 'cover-poster'
              ? 'text-sm leading-snug'
              : 'text-lg sm:text-2xl leading-snug'
          } max-w-2xl`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
};
