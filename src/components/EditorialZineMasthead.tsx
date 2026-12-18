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
  align?: 'left' | 'center' | 'right';
  as?: 'h1' | 'h2';
  fontFamilyStyle?: 'serif' | 'sans' | 'mono';
  headingFontFamily?: string;
  bodyFontFamily?: string;
  fontWeight?: number;
  textTransform?: 'capitalize' | 'uppercase' | 'lowercase';
  letterSpacing?: string;
  color?: string;
  textShadow?: string;
  lineHeight?: number;
  verticalRhythm?: string;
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
  fontFamilyStyle = 'serif',
  headingFontFamily,
  bodyFontFamily,
  fontWeight,
  textTransform,
  letterSpacing,
  color,
  textShadow,
  lineHeight,
  verticalRhythm,
  className = '',
}) => {
  const resolvedStyle = resolveEditorialTitleStyle(style, tone);
  const parts = splitEditorialDisplayTitle(title);
  const wordCount = parts.words.length;
  const charCount = parts.words.join(' ').length;
  const HeadingTag = as;

  const isCentered = align === 'center';
  const isRight = align === 'right';
  const alignClass = isCentered
    ? 'text-center items-center'
    : isRight
    ? 'text-right items-end'
    : 'text-left items-start';
  const hasExplicitWeight = typeof fontWeight === 'number' && Number.isFinite(fontWeight);
  const hasExplicitTransform = Boolean(textTransform);
  const hasExplicitTracking = Boolean(letterSpacing);
  const hasExplicitColor = Boolean(color);
  const hasExplicitShadow = Boolean(textShadow);
  const hasExplicitLineHeight =
    typeof lineHeight === 'number' && Number.isFinite(lineHeight);
  const hasExplicitHeadingFont = Boolean(headingFontFamily);
  const hasExplicitBodyFont = Boolean(bodyFontFamily);
  const titleTypographyStyle: React.CSSProperties | undefined =
    hasExplicitHeadingFont ||
    hasExplicitWeight ||
    hasExplicitTransform ||
    hasExplicitTracking ||
    hasExplicitColor ||
    hasExplicitShadow ||
    hasExplicitLineHeight
      ? {
          ...(hasExplicitHeadingFont ? { fontFamily: headingFontFamily } : {}),
          ...(hasExplicitWeight ? { fontWeight } : {}),
          ...(hasExplicitTransform ? { textTransform } : {}),
          ...(hasExplicitTracking ? { letterSpacing } : {}),
          ...(hasExplicitColor ? { color } : {}),
          ...(hasExplicitShadow ? { textShadow } : {}),
          ...(hasExplicitLineHeight ? { lineHeight } : {}),
        }
      : undefined;
  const subtitleRhythmStyle: React.CSSProperties | undefined =
    verticalRhythm || hasExplicitBodyFont
      ? {
          ...(verticalRhythm ? { marginTop: verticalRhythm } : {}),
          ...(hasExplicitBodyFont ? { fontFamily: bodyFontFamily } : {}),
        }
      : undefined;

  const familyClass =
    fontFamilyStyle === 'sans'
      ? 'font-sans'
      : fontFamilyStyle === 'mono'
      ? 'font-mono'
      : 'font-serif';
  const accentStyleClass =
    fontFamilyStyle === 'serif'
      ? hasExplicitWeight
        ? 'italic'
        : 'italic font-light'
      : fontFamilyStyle === 'sans'
      ? hasExplicitWeight
        ? 'not-italic'
        : 'not-italic font-semibold'
      : hasExplicitWeight
      ? 'not-italic'
      : 'not-italic font-normal';
  const subtitleFamilyClass =
    fontFamilyStyle === 'sans'
      ? 'font-sans not-italic'
      : fontFamilyStyle === 'mono'
      ? 'font-mono not-italic tracking-tight'
      : 'font-serif italic';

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
    // Hero scale — crisp mobile monograph sizing above the fold, monumental on desktop
    if (charCount <= 16) {
      return 'text-[clamp(2.35rem,10.5vw,7rem)] leading-[0.9] sm:leading-[0.84]';
    }
    if (charCount <= 28) {
      return 'text-[clamp(2.1rem,9vw,6rem)] leading-[0.93] sm:leading-[0.87]';
    }
    if (charCount <= 44) {
      return 'text-[clamp(1.85rem,7.6vw,5rem)] leading-[0.96] sm:leading-[0.9]';
    }
    return 'text-[clamp(1.65rem,6.4vw,4.2rem)] leading-[1.0] sm:leading-[0.94]';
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
          data-font-style={fontFamilyStyle}
          data-font-weight={hasExplicitWeight ? fontWeight : undefined}
          data-text-transform={textTransform}
          data-letter-spacing={letterSpacing}
          data-text-align={align}
          data-title-color={color}
          data-text-shadow={hasExplicitShadow ? 'active' : 'none'}
          data-line-height={hasExplicitLineHeight ? lineHeight.toFixed(2) : undefined}
          style={titleTypographyStyle}
          className={`${familyClass} ${
            hasExplicitWeight
              ? ''
              : fontFamilyStyle === 'sans'
              ? 'font-semibold'
              : fontFamilyStyle === 'mono'
              ? 'font-medium'
              : 'font-normal'
          } not-italic ${scaleClass} ${hasExplicitTracking ? '' : 'tracking-[-0.028em]'} text-current break-words [text-wrap:balance] w-full`}
        >
          {parts.leadingArticle ? (
            <>
              <span className={`${accentStyleClass} opacity-80 mr-[0.14em]`}>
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
            style={subtitleRhythmStyle}
            className={`${verticalRhythm ? '' : 'mt-3'} ${
              fontFamilyStyle === 'mono' ? 'font-mono' : 'font-sans'
            } uppercase tracking-[0.22em] opacity-70 ${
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
          data-font-style={fontFamilyStyle}
          data-font-weight={hasExplicitWeight ? fontWeight : undefined}
          data-text-transform={textTransform}
          data-letter-spacing={letterSpacing}
          data-text-align={align}
          data-title-color={color}
          data-text-shadow={hasExplicitShadow ? 'active' : 'none'}
          data-line-height={hasExplicitLineHeight ? lineHeight.toFixed(2) : undefined}
          style={titleTypographyStyle}
          className={`${familyClass} ${scaleClass} ${hasExplicitTracking ? '' : 'tracking-[-0.032em]'} text-current break-words [text-wrap:balance] w-full`}
        >
          {upperLine ? (
            <span className="flex flex-col gap-[0.04em]">
              <span className={`${hasExplicitWeight ? '' : 'font-light'} not-italic ${hasExplicitTracking ? '' : 'tracking-[-0.035em]'} block`}>
                {upperLine}
              </span>
              <span
                className={`${
                  fontFamilyStyle === 'serif'
                    ? hasExplicitWeight
                      ? 'italic'
                      : 'italic font-medium'
                    : hasExplicitWeight
                    ? 'not-italic'
                    : 'not-italic font-semibold'
                } block ${
                  isCentered || isRight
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
            <span
              className={
                fontFamilyStyle === 'serif'
                  ? hasExplicitWeight
                    ? 'italic'
                    : 'italic font-medium'
                  : hasExplicitWeight
                  ? 'not-italic'
                  : 'not-italic font-semibold'
              }
            >
              {lowerLine}
            </span>
          )}
        </HeadingTag>
        {subtitle && (
          <p
            style={subtitleRhythmStyle}
            className={`${verticalRhythm ? '' : 'mt-3'} ${subtitleFamilyClass} opacity-75 ${
              variant === 'cover-poster'
                ? 'text-sm leading-snug'
                : 'text-lg sm:text-xl leading-snug'
            } max-w-2xl ${!isCentered && !isRight && upperLine && variant !== 'cover-poster' ? 'sm:pl-14 md:pl-20' : ''}`}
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
          data-font-style={fontFamilyStyle}
          data-font-weight={hasExplicitWeight ? fontWeight : undefined}
          data-text-transform={textTransform}
          data-letter-spacing={letterSpacing}
          data-text-align={align}
          data-title-color={color}
          data-text-shadow={hasExplicitShadow ? 'active' : 'none'}
          data-line-height={hasExplicitLineHeight ? lineHeight.toFixed(2) : undefined}
          style={titleTypographyStyle}
          className={`${familyClass} ${hasExplicitWeight ? '' : 'font-semibold'} not-italic ${hasExplicitTransform ? '' : 'uppercase'} ${scaleClass} ${hasExplicitTracking ? '' : 'tracking-[-0.03em]'} text-current break-words [text-wrap:balance] w-full`}
        >
          {parts.words.join(' ')}
        </HeadingTag>
        <div
          style={subtitleRhythmStyle}
          className={`w-full flex items-center gap-3 ${verticalRhythm ? '' : 'mt-3'} ${
            isCentered ? 'justify-center' : isRight ? 'justify-end' : 'justify-start'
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

  // 4. MONOGRAPH MASTHEAD (Default) — Stepped leading article + sweeping editorial display
  return (
    <div className={`flex flex-col ${alignClass} w-full ${className}`}>
      {parts.leadingArticle && wordCount >= 2 && (
        <span
          aria-hidden="true"
          style={titleTypographyStyle}
          className={`${familyClass} ${accentStyleClass} ${hasExplicitTracking ? '' : 'tracking-[0.08em]'} opacity-70 mb-1 ${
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
        data-font-style={fontFamilyStyle}
        data-font-weight={hasExplicitWeight ? fontWeight : undefined}
        data-text-transform={textTransform}
        data-letter-spacing={letterSpacing}
        data-text-align={align}
        data-title-color={color}
        data-text-shadow={hasExplicitShadow ? 'active' : 'none'}
        data-line-height={hasExplicitLineHeight ? lineHeight.toFixed(2) : undefined}
        style={titleTypographyStyle}
        className={`${familyClass} ${accentStyleClass} ${scaleClass} ${hasExplicitTracking ? '' : 'tracking-[-0.03em]'} text-current break-words [text-wrap:balance] w-full`}
      >
        {parts.leadingArticle && wordCount >= 2 ? (
          <>
            <span className="sr-only">{parts.leadingArticle} </span>
            {parts.accentWord && parts.restWords.length >= 1 ? (
              <>
                <span className={`not-italic ${hasExplicitWeight ? '' : 'font-normal'}`}>
                  {parts.restWords.join(' ')}
                </span>{' '}
                <span className={accentStyleClass}>{parts.accentWord}</span>
              </>
            ) : (
              parts.primary
            )}
          </>
        ) : parts.accentWord && parts.restWords.length >= 1 ? (
          <>
            <span className={`not-italic ${hasExplicitWeight ? '' : 'font-normal'}`}>
              {parts.restWords.join(' ')}
            </span>{' '}
            <span className={accentStyleClass}>{parts.accentWord}</span>
          </>
        ) : (
          parts.primary
        )}
      </HeadingTag>
      {subtitle && (
        <p
          style={subtitleRhythmStyle}
          className={`${verticalRhythm ? '' : 'mt-3'} ${subtitleFamilyClass} opacity-75 ${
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
