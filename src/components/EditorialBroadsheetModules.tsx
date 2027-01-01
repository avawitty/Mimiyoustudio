import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Sparkles,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type {
  ContinuumGossipDispatch,
  DollPassportCastingPlate,
  DollRecord,
  EditorialArchiveFrontispiece,
  EditorialDispatchRibbon,
  EditorialEmblemSpec,
  MonographEnclosureManifest,
  ZineMetadata,
  ZineTombstone,
} from '../types';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import { DOLL_CABINET_UPDATED_EVENT } from '../services/localArchive';
import {
  attachUploadedImageToDollPassport,
  buildAutoDollRecordFromMention,
  formatAutoDollDisplayName,
  getApprovedManifestations,
  interpolateDollCastingPrompt,
  normalizeDollMentionKey,
  resolveDollConditioningImageUrl,
} from '../utils/dollPassport';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import { buildEnclosureHandoffPayload } from '../utils/monographEnclosure';
import { createUniversalReference } from '../utils/universalReferenceCompiler';
import { sanitizeEditorialCopy } from '../utils/zineReaderHelpers';
import { normalizeEditorialSentenceCase } from '../utils/zineLogic';
import { TreatmentEmblemTrigger } from './TreatmentEmblemSystem';
import { BiofragmentCastingOffice } from './BiofragmentCastingOffice';
import {
  UseDollPassportModal,
  UseDollPassportTag,
  isOmniLoopZine,
  loadPrivatePassportCastOverrides,
  removePrivatePassportCastOverride,
  savePrivatePassportCastOverride,
} from './UseDollPassportModal';

/**
 * 1. Classic Broadsheet Dispatch Ticker (Gossip Girl × Mimi Salon Report)
 * Scoped strictly to editions carrying `dispatchRibbon` — never alters Mimi's core theme.
 */
export const EditorialDispatchTicker: React.FC<{
  ribbon: EditorialDispatchRibbon;
}> = ({ ribbon }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const headlines = ribbon.headlines.filter(Boolean);

  useEffect(() => {
    if (headlines.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % headlines.length);
    }, 6800);
    return () => window.clearInterval(timer);
  }, [headlines.length]);

  if (headlines.length === 0) return null;

  const currentHeadline = headlines[activeIdx % headlines.length];

  return (
    <div
      data-testid="reader-gossip-ticker"
      aria-label={ribbon.stampLabel}
      className="no-print w-full bg-[#F4F0E8] text-[#262523] border-b border-[#D8D3CA]"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-8 flex items-center gap-3 py-1.5">
        <span className="shrink-0 font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#8B1E24] whitespace-nowrap">
          {ribbon.stampLabel}
        </span>

        <span aria-hidden="true" className="text-[#C6C0B6] shrink-0">
          ·
        </span>

        <div className="flex-1 min-w-0 overflow-hidden">
          <div className="font-serif italic text-xs sm:text-[13px] text-[#3E3B36] truncate">
            {currentHeadline}
          </div>
        </div>

        {headlines.length > 1 && (
          <button
            type="button"
            onClick={() => setActiveIdx((prev) => (prev + 1) % headlines.length)}
            aria-label="Next salon dispatch"
            className="shrink-0 pl-2 text-[#6E6A63] hover:text-[#141413] font-mono text-[9.5px] tabular-nums flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>
              {String((activeIdx % headlines.length) + 1).padStart(2, '0')}/
              {String(headlines.length).padStart(2, '0')}
            </span>
            <ChevronRight size={11} />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * 2. Image-Forward Monograph Threshold + Collapsible Accession Record + Oracular Refraction + Opening Narrative
 * Leads with atmosphere and hero artwork before museum administration.
 */
export const EditorialArchiveFrontispieceCard: React.FC<{
  title: string;
  subtitle?: string;
  publisherHeader?: string;
  issueFraction?: string;
  episodeCode?: string;
  editorialRegister?: string;
  userHandle?: string;
  statusBadgeLabel?: string;
  coverImageUrl?: string;
  emblem?: EditorialEmblemSpec;
  isTreatmentCollected?: boolean;
  enclosedSummaryLine?: string;
  hasCastingScene?: boolean;
  isSavedToPocket?: boolean;
  platesCount: number;
  tombstone?: ZineTombstone;
  oracularMirror: string;
  narrativeHeading?: string;
  expandedReflection: string;
  frontispiece: EditorialArchiveFrontispiece;
  headingFontFamily?: string;
  headingFontClass?: string;
  headingFontWeight?: number;
  headingTextTransform?: 'capitalize' | 'uppercase' | 'lowercase';
  headingLetterSpacing?: string;
  headingTextAlign?: 'left' | 'center' | 'right';
  headingColor?: string;
  headingTextShadow?: string;
  headingLineHeight?: number;
  headingVerticalRhythm?: string;
  bodyFontFamily?: string;
  bodyFontClass?: string;
  onOpenTreatmentDossier?: () => void;
  onReinterpretInStudio?: () => void;
  onSaveToPocket?: () => void;
  onJumpToCasting?: () => void;
  onInspectEnclosure?: () => void;
}> = ({
  title,
  subtitle,
  publisherHeader,
  issueFraction,
  episodeCode,
  editorialRegister,
  userHandle = 'omni_loop',
  statusBadgeLabel = 'PREVIEW EDITION',
  coverImageUrl,
  emblem,
  isTreatmentCollected = false,
  enclosedSummaryLine,
  hasCastingScene = false,
  isSavedToPocket = false,
  platesCount,
  tombstone,
  oracularMirror,
  narrativeHeading,
  expandedReflection,
  frontispiece,
  headingFontFamily,
  headingFontClass = 'font-serif italic',
  headingFontWeight,
  headingTextTransform,
  headingLetterSpacing,
  headingTextAlign = 'left',
  headingColor,
  headingTextShadow,
  headingLineHeight,
  headingVerticalRhythm,
  bodyFontFamily,
  bodyFontClass = 'font-serif',
  onOpenTreatmentDossier,
  onReinterpretInStudio,
  onSaveToPocket,
  onJumpToCasting,
  onInspectEnclosure,
}) => {
  const [accessionOpen, setAccessionOpen] = useState(false);

  const paragraphs = expandedReflection
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const handleScrollToNarrative = () => {
    const el = document.getElementById('monograph-opening-essay');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div data-testid="reader-archive-frontispiece" className="space-y-8 sm:space-y-12">
      {/* Image-Forward Monograph Threshold — Title-first on mobile, asymmetric 2-col on desktop */}
      <section
        data-testid="monograph-threshold-hero"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-10 items-stretch border-b border-neutral-200 pb-8 sm:pb-10"
      >
        {/* Left (Desktop) / Below Title (Mobile): Dominant Hero Artwork Anchor */}
        {coverImageUrl && (
          <figure className="order-2 lg:order-1 lg:col-span-5 flex flex-col justify-between gap-2">
            <div className="flex-1 overflow-hidden rounded-xl sm:rounded-none border border-neutral-200 bg-neutral-950 aspect-[5/4] sm:aspect-[4/5] lg:aspect-auto lg:min-h-[460px]">
              <img
                src={coverImageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center block"
              />
            </div>
            <figcaption className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-neutral-500 tabular-nums">
              <span>{frontispiece.accessionCode}</span>
              <span>
                {platesCount} {platesCount === 1 ? 'Plate' : 'Plates'}
              </span>
            </figcaption>
          </figure>
        )}

        {/* Right (Desktop) / First Above-the-Fold (Mobile): Editorial Title, Actions & Enclosed Instruments */}
        <div
          className={`order-1 lg:order-2 ${
            coverImageUrl ? 'lg:col-span-7' : 'lg:col-span-12'
          } flex flex-col justify-between gap-5 sm:gap-7 py-0.5 sm:py-1`}
        >
          <div className="space-y-5">
            {/* Unboxed Publisher Header & Issue Fraction */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="text-[#141413] font-semibold">
                  {publisherHeader || tombstone?.source || 'MIMI EDITORIAL PRESS'}
                </span>
                {issueFraction && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{issueFraction}</span>
                  </>
                )}
              </div>
              <span className="text-[#0D7A53] font-semibold">{statusBadgeLabel}</span>
            </div>

            {/* Monumental Display Title */}
            <div
              className={`space-y-3 ${
                headingTextAlign === 'center'
                  ? 'text-center'
                  : headingTextAlign === 'right'
                  ? 'text-right'
                  : 'text-left'
              }`}
            >
              {(episodeCode || editorialRegister) && (
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63]">
                  {episodeCode}
                  {editorialRegister ? ` · ${editorialRegister}` : ''}
                </div>
              )}
              <h1
                data-title-color={headingColor}
                data-text-shadow={headingTextShadow ? 'active' : 'none'}
                data-line-height={
                  typeof headingLineHeight === 'number'
                    ? headingLineHeight.toFixed(2)
                    : undefined
                }
                style={{
                  ...(headingFontFamily ? { fontFamily: headingFontFamily } : {}),
                  ...(typeof headingFontWeight === 'number'
                    ? { fontWeight: headingFontWeight }
                    : {}),
                  ...(headingTextTransform ? { textTransform: headingTextTransform } : {}),
                  ...(headingLetterSpacing ? { letterSpacing: headingLetterSpacing } : {}),
                  ...(headingColor ? { color: headingColor } : {}),
                  ...(headingTextShadow ? { textShadow: headingTextShadow } : {}),
                  ...(typeof headingLineHeight === 'number'
                    ? { lineHeight: headingLineHeight }
                    : {}),
                }}
                className={`${headingFontClass} text-4xl sm:text-5xl lg:text-[56px] ${
                  headingColor ? '' : 'text-[#141413]'
                } ${typeof headingLineHeight === 'number' ? '' : 'leading-[1.03]'} ${
                  headingLetterSpacing ? '' : 'tracking-tight'
                } [text-wrap:balance]`}
              >
                {title}
              </h1>
              {subtitle && (
                <p
                  style={{
                    ...(headingFontFamily ? { fontFamily: headingFontFamily } : {}),
                    ...(headingVerticalRhythm ? { marginTop: headingVerticalRhythm } : {}),
                  }}
                  className={`${headingFontClass} text-lg sm:text-xl text-[#524E48] leading-snug max-w-xl ${
                    headingTextAlign === 'center'
                      ? 'mx-auto'
                      : headingTextAlign === 'right'
                      ? 'ml-auto'
                      : ''
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>

            {/* Functional Darkroom Treatment Emblem */}
            {emblem && onOpenTreatmentDossier && (
              <div className="pt-1">
                <TreatmentEmblemTrigger
                  emblem={emblem}
                  isCollected={isTreatmentCollected}
                  onOpenDossier={onOpenTreatmentDossier}
                />
              </div>
            )}
          </div>

          {/* Primary Actions + Quiet Enclosed Instruments Strip */}
          <div className="space-y-4 pt-2 border-t border-[#E5E0D8]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="threshold-read-monograph-btn"
                onClick={handleScrollToNarrative}
                className="px-3.5 py-2.5 bg-[#141413] hover:bg-black text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Read monograph</span>
                <ArrowDown size={12} />
              </button>

              {onReinterpretInStudio && (
                <button
                  type="button"
                  data-testid="threshold-reinterpret-btn"
                  onClick={onReinterpretInStudio}
                  className="px-3.5 py-2.5 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles size={12} />
                  <span>Reinterpret in Studio</span>
                </button>
              )}

              {onSaveToPocket && (
                <button
                  type="button"
                  data-testid="threshold-collect-pocket-btn"
                  onClick={onSaveToPocket}
                  aria-pressed={isSavedToPocket}
                  className={`px-3.5 py-2.5 border font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isSavedToPocket
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413]'
                  }`}
                >
                  {isSavedToPocket ? <Check size={12} /> : <Bookmark size={12} />}
                  <span>{isSavedToPocket ? 'Saved in Pocket' : 'Save to Pocket'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6A63] tabular-nums">
              {onInspectEnclosure ? (
                <button
                  type="button"
                  data-testid="threshold-inspect-enclosure-btn"
                  onClick={onInspectEnclosure}
                  className="text-left text-[#6E6A63] hover:text-[#141413] transition-colors cursor-pointer"
                >
                  {enclosedSummaryLine ||
                    `${String(platesCount).padStart(2, '0')} Editorial plates`}
                  <span className="text-[#0D7A53] ml-1.5">· Enclosure ↓</span>
                </button>
              ) : (
                <span>
                  {enclosedSummaryLine ||
                    `${String(platesCount).padStart(2, '0')} Editorial plates`}
                </span>
              )}
              {hasCastingScene && onJumpToCasting && (
                <button
                  type="button"
                  data-testid="threshold-inhabit-edition-btn"
                  onClick={onJumpToCasting}
                  className="text-[#0D7A53] hover:text-[#141413] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Inhabit this edition</span>
                  <ArrowRight size={11} />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Museum Accession Record Drawer (Metadata Preserved, Never Dominant) */}
      <section className="border border-[#E2DDD5] bg-white">
        <button
          type="button"
          data-testid="accession-record-toggle"
          aria-expanded={accessionOpen}
          onClick={() => setAccessionOpen((prev) => !prev)}
          className="w-full px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[#FAF8F5] transition-colors cursor-pointer"
        >
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63] tabular-nums">
            <span className="text-[#141413] font-semibold">Accession Record</span>
            <span aria-hidden="true">·</span>
            <span>{frontispiece.accessionCode}</span>
            <span aria-hidden="true">·</span>
            <span>By @{userHandle}</span>
            {tombstone?.temporal_range && (
              <>
                <span aria-hidden="true" className="hidden sm:inline">
                  ·
                </span>
                <span className="hidden sm:inline">{tombstone.temporal_range}</span>
              </>
            )}
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] flex items-center gap-1 whitespace-nowrap">
            <span>{accessionOpen ? 'Hide ledger' : 'Inspect ledger'}</span>
            {accessionOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </span>
        </button>

        {accessionOpen && (
          <div
            data-testid="accession-record-panel"
            className="px-5 sm:px-6 pb-6 pt-5 border-t border-[#E8E3DB] space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
              <dl className="md:col-span-5 space-y-3.5">
                <div>
                  <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                    Date / Season
                  </dt>
                  <dd className="font-sans text-xs sm:text-sm text-[#141413] mt-0.5">
                    {tombstone?.temporal_range || 'Contemporary Archive'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                    Medium / Materials
                  </dt>
                  <dd className="font-serif italic text-sm text-[#141413] mt-0.5">
                    {tombstone?.materials || 'Digital Monograph'}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                    Source &amp; Provenance
                  </dt>
                  <dd className="font-sans text-xs sm:text-sm text-[#141413] mt-0.5">
                    {tombstone?.source || 'Omni Loop House Press'}
                    {frontispiece.provenanceLabel ? ` · ${frontispiece.provenanceLabel}` : ''}
                  </dd>
                </div>
              </dl>

              <div className="md:col-span-7 md:border-l md:border-[#E8E3DB] md:pl-8 space-y-4">
                {tombstone?.accession_note && (
                  <div className="space-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                      Accession Note
                    </span>
                    <p className="font-serif italic text-sm sm:text-base text-[#3E3B36] leading-relaxed">
                      {tombstone.accession_note}
                    </p>
                  </div>
                )}

                {frontispiece.internalLogicTrace && (
                  <div className="space-y-1 pt-2 border-t border-[#E8E3DB]">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                      Internal Logic Trace
                    </span>
                    <p className="font-sans text-xs text-[#524E48] leading-relaxed">
                      {frontispiece.internalLogicTrace}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Quiet Unboxed Vibe Index & Palette Calibration */}
            {(frontispiece.vibeIndex?.length || frontispiece.paletteSwatches?.length) && (
              <div className="pt-5 border-t border-[#E8E3DB] grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                {frontispiece.vibeIndex && frontispiece.vibeIndex.length > 0 && (
                  <div className="md:col-span-6 space-y-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                      Vibe Index
                    </span>
                    <p className="font-mono text-[11px] text-[#3E3B36] leading-relaxed">
                      {frontispiece.vibeIndex.join(' · ')}
                    </p>
                  </div>
                )}

                {frontispiece.paletteSwatches && frontispiece.paletteSwatches.length > 0 && (
                  <div className="md:col-span-6 space-y-2.5">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                      Palette Calibration
                    </span>
                    <div className="flex flex-wrap items-center gap-4">
                      {frontispiece.paletteSwatches.map((swatch) => (
                        <div
                          key={swatch.hex + swatch.label}
                          className="flex items-center gap-2"
                        >
                          <span
                            title={`${swatch.label} (${swatch.hex})`}
                            className="w-5 h-5 border border-[#D8D3CA] block shrink-0"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="font-mono text-[10px] text-[#524E48]">
                            {swatch.label}
                          </span>
                        </div>
                      ))}
                    </div>
                    {frontispiece.paletteNote && (
                      <p className="font-serif italic text-xs text-[#6E6A63] leading-relaxed">
                        {frontispiece.paletteNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Centered Oracular Refraction Epigraph */}
      <section
        id="monograph-opening-essay"
        data-testid="reader-threshold-quote"
        className="text-center max-w-2xl mx-auto py-4 border-b border-[#E5E0D8] pb-8 space-y-3 scroll-mt-24"
      >
        <span className="font-mono text-[9.5px] uppercase tracking-[0.26em] text-[#6E6A63] block">
          Oracular Refraction
        </span>
        <blockquote className="font-serif italic text-2xl sm:text-[26px] text-[#141413] leading-relaxed">
          “{normalizeEditorialSentenceCase(sanitizeEditorialCopy(oracularMirror))}”
        </blockquote>
      </section>

      {/* Book-Measure Narrative Essay */}
      <section
        data-testid="reader-narrative-essay"
        className="max-w-2xl mx-auto space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6E6A63]">
          <span>{narrativeHeading || 'Editorial Essay'}</span>
          {episodeCode && <span>{episodeCode}</span>}
        </div>
        <div className="space-y-5 pt-1">
          {paragraphs.map((paragraph, pIdx) => (
            <p
              key={pIdx}
              style={bodyFontFamily ? { fontFamily: bodyFontFamily } : undefined}
              className={`${bodyFontClass} text-base sm:text-[18px] text-[#262523] leading-[1.85] ${
                pIdx === 0
                  ? 'first-letter:text-5xl first-letter:font-serif first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-[#141413]'
                  : ''
              }`}
            >
              {sanitizeEditorialCopy(paragraph)}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
};

/**
 * 3. Interactive Doll Passport Casting Plate
 * Ready-to-use image plate that references the user's saved Doll Passport entry (or customizable tag)
 * and sends both the prompt & Concordance Doll reference straight into Mimi Studio.
 */
export const DollPassportCastingPlateCard: React.FC<{
  plate: DollPassportCastingPlate;
  uid: string;
  sourceZine?: ZineMetadata;
  enclosure?: MonographEnclosureManifest;
  onCastInStudio: () => void;
  onOpenDollPassport: () => void;
}> = (props) => {
  if (
    props.plate.castingRepertoireKey === 'biofragment_merge' ||
    props.sourceZine?.slug === 'omni-loop-001-origin-fragment'
  ) {
    return <BiofragmentCastingOffice {...props} />;
  }
  return <StandardDollPassportCastingPlateCard {...props} />;
};

const StandardDollPassportCastingPlateCard: React.FC<{
  plate: DollPassportCastingPlate;
  uid: string;
  sourceZine?: ZineMetadata;
  enclosure?: MonographEnclosureManifest;
  onCastInStudio: () => void;
  onOpenDollPassport: () => void;
}> = ({ plate, uid, sourceZine, enclosure, onCastInStudio, onOpenDollPassport }) => {
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string>('custom');
  const [customTag, setCustomTag] = useState<string>(plate.defaultDollPlaceholder || '*Mimi');
  const [editedPrompt, setEditedPrompt] = useState<string>('');
  const [hasManuallyEditedPrompt, setHasManuallyEditedPrompt] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [stagedNotice, setStagedNotice] = useState<boolean>(false);
  const [passportFeedback, setPassportFeedback] = useState<string | null>(null);
  const [isSyncingPassport, setIsSyncingPassport] = useState<boolean>(false);
  const [isFaceModalOpen, setIsFaceModalOpen] = useState<boolean>(false);
  const [castOverrideUrl, setCastOverrideUrl] = useState<string | null>(() => {
    const saved = loadPrivatePassportCastOverrides(uid)[`casting-${plate.plateCode}`];
    return saved || null;
  });
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadDolls = () => {
      void fetchCompleteDolls(uid)
        .then((records) => {
          if (cancelled) return;
          setDolls(records);
          if (records.length > 0) {
            setSelectedChoiceKey((prev) => {
              if (prev && prev !== 'custom') {
                const dollIdPart = prev.split('::')[0];
                if (records.some((r) => r.id === dollIdPart)) return prev;
              }
              const primary = records[0];
              const activeManif = primary.activeManifestationId
                ? getApprovedManifestations(primary).find(
                    (m) => m.id === primary.activeManifestationId
                  )
                : undefined;
              return activeManif ? `${primary.id}::${activeManif.id}` : primary.id;
            });
          }
        })
        .catch(() => {
          if (!cancelled) setDolls([]);
        });
    };
    loadDolls();
    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, loadDolls);
    return () => {
      cancelled = true;
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, loadDolls);
    };
  }, [uid]);

  // Reset manual edit state when switching between episodes
  useEffect(() => {
    setHasManuallyEditedPrompt(false);
    setCustomTag(plate.defaultDollPlaceholder || '*Mimi');
  }, [plate.plateCode, plate.defaultDollPlaceholder]);

  const passportOptions = useMemo(() => {
    const opts: Array<{
      key: string;
      label: string;
      doll: DollRecord;
      manifestationId?: string;
      previewUrl?: string;
    }> = [];
    for (const d of dolls) {
      const canonicalPreview = resolveDollConditioningImageUrl(d, null);
      opts.push({
        key: d.id,
        label: `${d.name} (${d.starTag || `*${d.name}`}) · Canonical Passport`,
        doll: d,
        previewUrl: canonicalPreview,
      });
      for (const m of getApprovedManifestations(d)) {
        opts.push({
          key: `${d.id}::${m.id}`,
          label: `${d.name} (${d.starTag || `*${d.name}`}) · ${m.label}`,
          doll: d,
          manifestationId: m.id,
          previewUrl: m.derivativeAssetUrl || canonicalPreview,
        });
      }
    }
    return opts;
  }, [dolls]);

  const activeOption = useMemo(
    () => passportOptions.find((o) => o.key === selectedChoiceKey) || null,
    [passportOptions, selectedChoiceKey]
  );

  const interpolated = useMemo(
    () =>
      interpolateDollCastingPrompt(plate.promptTemplate, {
        doll: activeOption?.doll || null,
        manifestationId: activeOption?.manifestationId || null,
        customTag,
        defaultPlaceholder: plate.defaultDollPlaceholder,
      }),
    [plate.promptTemplate, plate.defaultDollPlaceholder, activeOption, customTag]
  );

  const livePrompt = hasManuallyEditedPrompt ? editedPrompt : interpolated.prompt;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(livePrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const canMintAutoDollFromCustomTag = useMemo(() => {
    if (activeOption) return false;
    const clean = customTag.trim().replace(/^[*@]+/, '');
    if (clean.length < 2) return false;
    const key = normalizeDollMentionKey(clean);
    if (!key || key === 'mimi') return false;
    return !dolls.some(
      (d) =>
        normalizeDollMentionKey(d.name) === key ||
        normalizeDollMentionKey(d.starTag || '') === key ||
        (d.aliases || []).some((a) => normalizeDollMentionKey(a) === key)
    );
  }, [activeOption, customTag, dolls]);

  const handleMintAutoDoll = async () => {
    const clean = customTag.trim().replace(/^[*@]+/, '');
    if (!clean || isSyncingPassport) return;
    setIsSyncingPassport(true);
    setPassportFeedback(null);
    try {
      const newDoll = buildAutoDollRecordFromMention({
        mention: {
          rawToken: customTag.trim(),
          handle: clean,
          displayName: formatAutoDollDisplayName(clean),
          starTag: `*${clean}`,
          contextExcerpt: `${plate.title} (${plate.plateCode})`,
        },
        uid,
        editionSlug: sourceZine?.slug,
        editionTitle: sourceZine?.title || plate.title,
      });
      const updated = await saveCompleteDoll(uid, newDoll);
      setDolls(updated);
      setSelectedChoiceKey(newDoll.id);
      setHasManuallyEditedPrompt(false);
      setPassportFeedback(`Auto-Doll "${newDoll.name}" minted to your Doll Passport.`);
    } catch {
      setPassportFeedback('Could not save Auto-Doll right now.');
    } finally {
      setIsSyncingPassport(false);
    }
  };

  const handleUploadToPassport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isSyncingPassport) return;
    setIsSyncingPassport(true);
    setPassportFeedback(null);
    let normalized: Awaited<ReturnType<typeof normalizeUploadedImageFile>>;
    try {
      normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.86,
        maxBytes: 420_000,
      });
    } catch {
      setPassportFeedback('Could not read that image. Try JPG, PNG, WebP, or HEIC.');
      setIsSyncingPassport(false);
      return;
    }

    try {
      const cleanCustom = customTag.trim().replace(/^[*@]+/, '');
      const autoMention = canMintAutoDollFromCustomTag
        ? {
            rawToken: customTag.trim(),
            handle: cleanCustom,
            displayName: formatAutoDollDisplayName(cleanCustom),
            starTag: `*${cleanCustom}`,
            contextExcerpt: `${plate.title} (${plate.plateCode})`,
          }
        : undefined;
      const attached = attachUploadedImageToDollPassport({
        dataUrl: normalized.dataUrl,
        fileName: normalized.fileName || file.name,
        uid,
        targetDoll: activeOption?.doll || dolls[0] || null,
        slotLabel: plate.title,
        editionSlug: sourceZine?.slug,
        editionTitle: sourceZine?.title || plate.title,
        autoMention,
      });
      const updated = await saveCompleteDoll(uid, attached.doll);
      setDolls(updated);
      setSelectedChoiceKey(`${attached.doll.id}::${attached.manifestation.id}`);
      setHasManuallyEditedPrompt(false);
      setPassportFeedback(
        attached.createdNewDoll
          ? `Auto-Doll "${attached.doll.name}" created from upload & added to Passport.`
          : `Uploaded portrait added to ${attached.doll.name} Doll Passport.`
      );
    } catch (saveErr) {
      setPassportFeedback(
        saveErr instanceof Error && saveErr.message
          ? saveErr.message
          : 'Could not save that portrait to your Doll Passport right now.'
      );
    } finally {
      setIsSyncingPassport(false);
    }
  };

  const handleCastInStudio = () => {
    try {
      localStorage.setItem('mimi_pending_studio_prompt', livePrompt);
      if (sourceZine) {
        const handoff = buildEnclosureHandoffPayload({
          mode: 'reinterpret',
          zine: sourceZine,
          enclosure,
          preferredDollId: activeOption?.doll.id,
          preferredManifestationId: activeOption?.manifestationId,
          overridePromptSeed: livePrompt,
        });
        sessionStorage.setItem(
          'mimi_pending_enclosure_handoff',
          JSON.stringify(handoff)
        );
      } else {
        const fallbackHandoff = {
          version: 1 as const,
          mode: 'reinterpret' as const,
          sourceEditionId: plate.plateCode,
          sourceEditionSlug: plate.plateCode.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          sourceEditionTitle: plate.title,
          imprintName: 'Mimi House Press',
          enclosureUrn: `urn:mimi:casting:${plate.plateCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@v1`,
          attributionNote: `Casting scene credit preserved: ${plate.title}.`,
          createdAtIso: new Date().toISOString(),
          promptSeed: livePrompt,
          treatmentRecipeIds: plate.recommendedRecipeId ? [plate.recommendedRecipeId] : [],
          foundryPresetIds: [],
          wardrobeCues: plate.wardrobeCue
            ? [{ id: `wardrobe_${plate.plateCode}`, label: plate.wardrobeCue, materialNote: plate.lightingCue }]
            : [],
          castingScenePrompt: livePrompt,
          castingSceneTitle: plate.title,
          castingSceneImageUrl: plate.referenceImageUrl,
          preferredDollId: activeOption?.doll.id,
          preferredManifestationId: activeOption?.manifestationId,
        };
        sessionStorage.setItem(
          'mimi_pending_enclosure_handoff',
          JSON.stringify(fallbackHandoff)
        );
      }
      if (activeOption) {
        const dollRef = createUniversalReference({
          sourceType: activeOption.manifestationId ? 'doll_manifestation' : 'doll_subject',
          sourceId: activeOption.manifestationId
            ? `${activeOption.doll.id}::${activeOption.manifestationId}`
            : activeOption.doll.id,
          sourceVersion: 1,
          displayLabel: interpolated.resolvedName,
          aliasToken: interpolated.resolvedTag,
          intent: 'feature',
          fidelity: 'literal',
          authorizedFields: ['metadata', 'images', 'directives'],
          publicationPermission: false,
          bindingRole: activeOption.manifestationId
            ? 'manifestation_reference'
            : 'subject_anchor',
        });
        sessionStorage.setItem(
          'mimi_pending_studio_concordance_refs',
          JSON.stringify([dollRef])
        );
      }
      setStagedNotice(true);
      window.setTimeout(() => setStagedNotice(false), 1200);
    } catch {
      // storage unavailable; still navigate
    }
    onCastInStudio();
  };

  return (
    <section
      id="doll-passport-casting-plate"
      data-testid="reader-doll-casting-plate"
      className="rounded-[20px] border border-[#E5E0D8] bg-white shadow-[0_10px_30px_-20px_rgba(20,20,19,0.16)] overflow-hidden scroll-mt-24"
    >
      <div className="px-6 sm:px-8 py-4 bg-[#FAF8F5] border-b border-[#ECE7DF] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
        <span className="text-[#0D7A53] font-semibold">{plate.plateCode}</span>
        {plate.accountMotifTag && (
          <span className="text-[#524E48]">{plate.accountMotifTag}</span>
        )}
      </div>

      <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Visual Scene Frame + Active Doll Passport Strip */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative overflow-hidden rounded-[12px] border border-[#D8D3CA] bg-[#121214] aspect-[4/5]">
            {(castOverrideUrl || plate.referenceImageUrl?.trim()) && (
              <img
                src={castOverrideUrl || plate.referenceImageUrl!.trim()}
                alt={plate.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            )}
            {(isOmniLoopZine(sourceZine) || plate.plateCode?.startsWith('OL-')) &&
              plate.referenceImageUrl?.trim() && (
                <UseDollPassportTag
                  hasOverride={Boolean(castOverrideUrl)}
                  onClick={() => setIsFaceModalOpen(true)}
                  className="absolute top-3 left-3 z-10"
                />
              )}
          </div>
          <div className="rounded-[10px] bg-[#141413] border border-[#2A2927] p-3 flex items-center gap-3 text-[#FAF8F5]">
            {activeOption?.previewUrl ? (
              <img
                src={activeOption.previewUrl}
                alt={interpolated.resolvedName}
                className="w-10 h-10 rounded-full object-cover object-top border border-[#109E6C] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full border border-dashed border-[#A19D95] flex items-center justify-center shrink-0">
                <UserCheck size={15} className="text-[#109E6C]" />
              </div>
            )}
            <div className="min-w-0">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#109E6C] font-semibold">
                PASSPORT SLOT · {interpolated.resolvedTag}
              </div>
              <div className="font-serif italic text-sm truncate">
                {activeOption
                  ? `${interpolated.resolvedName} ready for Studio`
                  : 'Ready for your Doll Passport entry'}
              </div>
            </div>
          </div>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63]">
            Scene: {plate.sceneSetting}
          </p>
        </div>

        {/* Interactive Doll Selector + Ready-to-Cast Prompt */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-1.5">
            <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight">
              {plate.title}
            </h3>
            <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed">
              {plate.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                DOLL PASSPORT ENTRY
              </span>
              <select
                data-testid="casting-plate-doll-select"
                value={selectedChoiceKey}
                onChange={(e) => {
                  setSelectedChoiceKey(e.target.value);
                  setHasManuallyEditedPrompt(false);
                }}
                className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
              >
                {passportOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
                <option value="custom">
                  {passportOptions.length > 0
                    ? 'Custom / New Doll Tag (*Mimi)'
                    : 'No saved Doll yet — use custom tag (*Mimi)'}
                </option>
              </select>
            </label>

            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                CHARACTER TOKEN IN PROMPT
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  data-testid="casting-plate-tag-input"
                  value={activeOption ? interpolated.resolvedTag : customTag}
                  onChange={(e) => {
                    if (activeOption) {
                      setSelectedChoiceKey('custom');
                    }
                    setCustomTag(e.target.value);
                    setHasManuallyEditedPrompt(false);
                    setPassportFeedback(null);
                  }}
                  placeholder="*MimiSupermodel"
                  className="w-full px-3 py-2 border border-[#D8D3CA] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#109E6C]"
                />
                {canMintAutoDollFromCustomTag && (
                  <button
                    type="button"
                    disabled={isSyncingPassport}
                    data-testid="casting-plate-mint-auto-doll-btn"
                    onClick={() => void handleMintAutoDoll()}
                    className="min-h-[34px] px-2.5 border border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] hover:bg-[#109E6C] hover:text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <UserPlus size={11} />
                    <span>{isSyncingPassport ? 'Saving…' : 'Auto-Doll'}</span>
                  </button>
                )}
              </div>
            </label>
          </div>

          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            onChange={handleUploadToPassport}
            className="hidden"
            aria-label="Upload portrait to auto-add to Doll Passport"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={isSyncingPassport}
              data-testid="casting-plate-upload-passport-btn"
              onClick={() => uploadInputRef.current?.click()}
              className="min-h-[36px] px-3 border border-[#D8D3CA] bg-[#FAF8F5] hover:border-[#109E6C] text-[#141413] font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload size={12} />
              <span>
                {isSyncingPassport
                  ? 'Saving to Doll Passport…'
                  : 'Upload Image → Auto-Add to Doll Passport'}
              </span>
            </button>
            {passportFeedback && (
              <span className="font-mono text-[10px] text-[#0D7A53]">
                {passportFeedback}
              </span>
            )}
          </div>

          {(plate.wardrobeCue || plate.lightingCue) && (
            <div className="grid sm:grid-cols-2 gap-3 border-y border-[#E5E0D8] py-3 text-xs">
              {plate.wardrobeCue && (
                <div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#8A857D] block">
                    WARDROBE DIRECTION
                  </span>
                  <span className="font-sans text-[#262523]">{plate.wardrobeCue}</span>
                </div>
              )}
              {plate.lightingCue && (
                <div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#8A857D] block">
                    OPTICAL / LIGHTING CUE
                  </span>
                  <span className="font-sans text-[#262523]">{plate.lightingCue}</span>
                </div>
              )}
            </div>
          )}

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                READY-TO-CAST STUDIO PROMPT (EDITABLE)
              </span>
              {hasManuallyEditedPrompt && (
                <button
                  type="button"
                  onClick={() => setHasManuallyEditedPrompt(false)}
                  className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] underline cursor-pointer"
                >
                  Reset to Template
                </button>
              )}
            </div>
            <textarea
              data-testid="casting-plate-prompt-textarea"
              rows={5}
              value={livePrompt}
              onChange={(e) => {
                setEditedPrompt(e.target.value);
                setHasManuallyEditedPrompt(true);
              }}
              className="w-full p-3.5 border border-[#D8D3CA] bg-[#FAF8F5] font-serif text-sm text-[#141413] leading-relaxed focus:outline-none focus:border-[#109E6C]"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="reader-cast-in-studio-btn"
              onClick={handleCastInStudio}
              className="px-4 py-2.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles size={13} />
              <span>{stagedNotice ? 'Opening Studio…' : 'Cast in Studio'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <Check size={12} className="text-[#0D7A53]" /> : <Copy size={12} />}
              <span>{copied ? 'Prompt Copied' : 'Copy Casting Prompt'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDollPassport}
              className="px-4 py-2.5 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#3E3B36] font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer"
            >
              {dolls.length > 0 ? 'Manage Doll Passport' : 'Set Up Doll Passport'}
            </button>
          </div>
        </div>
      </div>

      <UseDollPassportModal
        isOpen={isFaceModalOpen}
        target={
          plate.referenceImageUrl?.trim()
            ? {
                plateKey: `casting-${plate.plateCode}`,
                plateCode: plate.plateCode,
                headline: plate.title,
                subhead: plate.subtitle,
                imagePrompt: livePrompt,
                baseImageUrl: plate.referenceImageUrl.trim(),
                aspectRatio: '3:4',
                editionSlug: sourceZine?.slug,
                editionTitle: sourceZine?.title || plate.title,
              }
            : null
        }
        uid={uid}
        currentOverrideUrl={castOverrideUrl || undefined}
        onClose={() => setIsFaceModalOpen(false)}
        onApplyToPlate={(url) => {
          savePrivatePassportCastOverride(uid, `casting-${plate.plateCode}`, url);
          setCastOverrideUrl(url);
        }}
        onResetPlate={() => {
          removePrivatePassportCastOverride(uid, `casting-${plate.plateCode}`);
          setCastOverrideUrl(null);
        }}
        onOpenDollPassport={onOpenDollPassport}
      />
    </section>
  );
};

/**
 * 4. Speculative Continuum Gossip Dispatches (Linked Zine Wire)
 * Connects sibling zines with in-world fictional salon rumors weaving 🕷️👻🦢 & onboarding seasons.
 */
export const ContinuumGossipDispatchesSection: React.FC<{
  dispatches: ContinuumGossipDispatch[];
  onNavigateToSlug?: (slug: string) => void;
}> = ({ dispatches, onNavigateToSlug }) => {
  if (!dispatches || dispatches.length === 0) return null;

  return (
    <section
      data-testid="reader-continuum-dispatches"
      className="pt-8 border-t border-[#D8D3CA] space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#B91C1C] font-semibold block">
            CONTINUUM DISPATCHES · SPECULATIVE SALON WIRE
          </span>
          <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
            Elsewhere in the Omni Loop Continuum
          </h3>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63]">
          Fictional Universe · Linked Monographs
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {dispatches.map((item) => (
          <article
            key={item.id}
            data-testid={`continuum-dispatch-${item.slug}`}
            className="rounded-[18px] border border-[#E5E0D8] bg-white shadow-[0_8px_24px_-18px_rgba(20,20,19,0.12)] p-6 flex flex-col justify-between gap-5 hover:border-[#141413] transition-colors"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em]">
                <span className="text-[#B91C1C] font-semibold">{item.stamp}</span>
                <span className="text-[#6E6A63]">{item.episodeCode}</span>
              </div>

              <h4 className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-snug">
                {item.headline}
              </h4>

              <p className="font-sans text-xs sm:text-sm text-[#3E3B36] leading-relaxed">
                {item.excerpt}
              </p>

              {item.motifs.length > 0 && (
                <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63] pt-1">
                  {item.motifs.join(' · ')}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5E0D8] flex items-center justify-between">
              <span className="font-mono text-[9.5px] text-[#8A857D]">/z/{item.slug}</span>
              <button
                type="button"
                onClick={() => onNavigateToSlug?.(item.slug)}
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0D7A53] hover:text-[#141413] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{item.ctaLabel || 'Open Linked Edition'}</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
