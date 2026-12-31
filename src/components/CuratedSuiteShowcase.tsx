import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Frame,
  GitFork,
  Layers,
  Maximize2,
  Minimize2,
  Sparkles,
} from 'lucide-react';
import type {
  CuratedCollectionManifest,
  TreatmentPackDefinition,
  TreatmentRecipe,
  ZineMetadata,
} from '../types';
import {
  buildCollectionSuiteEnclosure,
  buildMonographEnclosureManifest,
} from '../utils/monographEnclosure';
import { SPONSORSHIP_STATUS_LABELS } from '../utils/brandEnclosureGovernance';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';
import { BrandSpaceShowcaseDrawer } from './BrandSpaceColophon';
import {
  MIMI_CANON_FILMS,
  type MimiCanonSlotDefinition,
  PROSCENIUM_FRAMING_OPTIONS,
  type ProsceniumFramingId,
  getCanonSlotByEditionSlug,
  getDefaultFramingForSlot,
  getProsceniumFramingOption,
} from '../data/mimiCanonSlots';
import {
  type MimiCanonMintRecord,
  loadCanonMintLedger,
} from '../services/canonMintLedger';
import { CanonSpinOffMintModal } from './CanonSpinOffMintModal';
import { getDirectFallbackMediaUrl, resolveCdnMediaUrl } from '../services/mediaCdn';
import {
  type ProsceniumFrameFit,
  ProsceniumPlateFrame,
} from './ProsceniumPlateFrame';
import {
  type DollPassportPlateTarget,
  UseDollPassportModal,
  UseDollPassportTag,
  isOmniLoopZine,
  loadPrivatePassportCastOverrides,
  removePrivatePassportCastOverride,
  savePrivatePassportCastOverride,
} from './UseDollPassportModal';
import { FirstTimeDollPassportPrompt } from './FirstTimeDollPassportPrompt';

interface CuratedSuiteShowcaseProps {
  collection: CuratedCollectionManifest;
  editions: ZineMetadata[];
  primaryPack?: TreatmentPackDefinition;
  packRecipes: TreatmentRecipe[];
  isSuiteAcquired: boolean;
  isHighlighted?: boolean;
  uid?: string;
  creatorHandle?: string;
  onAcquireCompleteEnclosure: () => Promise<void>;
  onOpenEdition: (edition: ZineMetadata) => void;
  onReinterpretEdition: (edition: ZineMetadata) => void;
  onForkEdition: (edition: ZineMetadata) => void;
  onSendCanonSpinOffToStudio?: (payload: {
    edition?: ZineMetadata | null;
    compiledPrompt: string;
    referenceImageUrl: string;
    slotTitle: string;
    framingId: ProsceniumFramingId;
    foundryPresetId?: 'foundry_bifocal_ivory' | 'foundry_bifocal_obsidian';
  }) => void;
  onCanonMintSuccess?: (record: MimiCanonMintRecord) => void;
  onBridgeToDarkroom?: (recipe: TreatmentRecipe) => void;
  onOpenDollPassport?: () => void;
  fallbackCoverSvg: (title: string, tone: string) => string;
}

type SuiteFramingMode = 'slot_native' | ProsceniumFramingId;

export const CuratedSuiteShowcase: React.FC<CuratedSuiteShowcaseProps> = ({
  collection,
  editions,
  primaryPack,
  packRecipes,
  isSuiteAcquired,
  isHighlighted = false,
  uid = 'ghost_user',
  creatorHandle = 'subject_01',
  onAcquireCompleteEnclosure,
  onOpenEdition,
  onReinterpretEdition,
  onForkEdition,
  onSendCanonSpinOffToStudio,
  onCanonMintSuccess,
  onBridgeToDarkroom,
  onOpenDollPassport,
  fallbackCoverSvg,
}) => {
  const [isAcquiring, setIsAcquiring] = useState(false);
  const [isBrandDrawerOpen, setIsBrandDrawerOpen] = useState(false);
  const [isFilmDrawerOpen, setIsFilmDrawerOpen] = useState(false);
  const [activeFilmKey, setActiveFilmKey] = useState<'atelierFilm' | 'manifestoReel'>('atelierFilm');

  // Proscenium Framing Mode for the onboarding showcase (defaults to each slot's native framing register)
  const [suiteFramingMode, setSuiteFramingMode] = useState<SuiteFramingMode>('slot_native');
  const [suiteFrameFit, setSuiteFrameFit] = useState<ProsceniumFrameFit>('cover');
  const [dollPassportTarget, setDollPassportTarget] = useState<DollPassportPlateTarget | null>(null);
  const [passportCoverOverrides, setPassportCoverOverrides] = useState<Record<string, string>>(() =>
    loadPrivatePassportCastOverrides(uid)
  );
  const [slotFramingOverrides, setSlotFramingOverrides] = useState<
    Record<string, ProsceniumFramingId>
  >({});

  // Per-edition active reference plate preview override
  const [activeRefBySlug, setActiveRefBySlug] = useState<Record<string, string>>({});

  // Spin-Off & Mint Workshop Modal state
  const [workshopState, setWorkshopState] = useState<{
    slot: MimiCanonSlotDefinition;
    edition: ZineMetadata;
    initialReferenceId?: string;
    initialFramingId?: ProsceniumFramingId;
    initialTab: 'build' | 'mint';
  } | null>(null);

  // Live minted canon ledger state
  const [mintLedger, setMintLedger] = useState<MimiCanonMintRecord[]>(() => loadCanonMintLedger());

  useEffect(() => {
    const syncLedger = () => setMintLedger(loadCanonMintLedger());
    window.addEventListener('mimi:canon-ledger-updated', syncLedger);
    window.addEventListener('storage', syncLedger);
    return () => {
      window.removeEventListener('mimi:canon-ledger-updated', syncLedger);
      window.removeEventListener('storage', syncLedger);
    };
  }, []);

  const suiteEnclosure = buildCollectionSuiteEnclosure({
    collection,
    editions,
    packRecipes,
  });

  const hasCanonSlots = useMemo(
    () => editions.some((ed) => Boolean(getCanonSlotByEditionSlug(ed.slug))),
    [editions]
  );

  const suiteMintRecords = useMemo(() => {
    const slugSet = new Set(editions.map((e) => e.slug).filter(Boolean));
    return mintLedger.filter((rec) => slugSet.has(rec.slotSlug));
  }, [editions, mintLedger]);

  const statusLabel =
    collection.previewClassification === 'preview_edition'
      ? 'PREVIEW EDITION SUITE'
      : collection.publicationState === 'published'
      ? 'PUBLISHED SUITE'
      : 'PRIVATE DRAFT SUITE';

  const handleAcquire = async () => {
    setIsAcquiring(true);
    try {
      await onAcquireCompleteEnclosure();
    } finally {
      setIsAcquiring(false);
    }
  };

  const resolveCardFraming = (
    slug?: string,
    canonSlot?: MimiCanonSlotDefinition
  ): ProsceniumFramingId => {
    if (suiteFramingMode !== 'slot_native') return suiteFramingMode;
    if (slug && slotFramingOverrides[slug]) return slotFramingOverrides[slug];
    return getDefaultFramingForSlot(canonSlot);
  };

  const pad = (n: number) => String(n).padStart(2, '0');
  const activeFilm = MIMI_CANON_FILMS[activeFilmKey];

  return (
    <>
      <article
        id={`suite-${collection.slug}`}
        data-testid={`curated-series-card-${collection.slug}`}
        className={`rounded-[22px] border bg-white text-[#141413] shadow-[0_12px_36px_-24px_rgba(20,20,19,0.16)] overflow-hidden transition-colors ${
          isHighlighted
            ? 'border-[#109E6C] ring-1 ring-[#109E6C]/30'
            : 'border-[#E5E0D8]'
        }`}
      >
        {/* Suite Masthead */}
        <div className="p-6 sm:p-8 lg:p-10 border-b border-[#ECE7DF] space-y-6 bg-[#FFFFFF]">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex items-start gap-4 max-w-3xl">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-[14px] border border-[#E5E0D8] bg-[#FAF8F5] flex items-center justify-center shrink-0">
                <EditorialEmblemMark
                  symbolKind="geometric_seal"
                  symbolKey={collection.emblemSymbolKey || 'house_press_aperture'}
                  accentHex="#0D7A53"
                  size={34}
                  label={`${collection.title} imprint emblem`}
                />
              </div>

              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em]">
                  <span
                    data-testid={`curated-series-draft-badge-${collection.slug}`}
                    className="text-[#0D7A53] dark:text-emerald-300 font-semibold"
                  >
                    {statusLabel}
                  </span>
                  {collection.housePersonaLabel && (
                    <>
                      <span aria-hidden="true" className="text-nous-subtle">
                        ·
                      </span>
                      <span className="text-nous-subtle">{collection.housePersonaLabel}</span>
                    </>
                  )}
                  {suiteEnclosure.brandGovernance && (
                    <>
                      <span aria-hidden="true" className="text-nous-subtle">
                        ·
                      </span>
                      <span className="text-nous-subtle">
                        {SPONSORSHIP_STATUS_LABELS[suiteEnclosure.brandGovernance.sponsorshipStatus]}
                      </span>
                    </>
                  )}
                </div>

                <h4 className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-[1.08] [text-wrap:balance]">
                  {collection.title}
                </h4>

                <p className="font-serif italic text-base sm:text-lg text-nous-subtle leading-snug">
                  {collection.subtitle}
                </p>

                <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed pt-1 max-w-2xl">
                  {collection.premise}
                </p>
              </div>
            </div>

            {/* Suite-Level Acquisition, Reference Films & Brand Space Actions */}
            <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
              {packRecipes.length > 0 && (
                <button
                  type="button"
                  data-testid={`acquire-suite-enclosure-${collection.slug}`}
                  disabled={isSuiteAcquired || isAcquiring}
                  onClick={handleAcquire}
                  className={`min-h-[42px] px-5 py-2.5 rounded-full font-mono text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    isSuiteAcquired
                      ? 'bg-[#0D7A53] text-white'
                      : 'bg-[#109E6C] hover:bg-[#0D7A53] text-white'
                  } disabled:opacity-80`}
                >
                  {isSuiteAcquired ? <Check size={13} /> : <Download size={13} />}
                  <span>
                    {isAcquiring
                      ? 'Acquiring Suite…'
                      : isSuiteAcquired
                      ? 'Complete Enclosure Acquired'
                      : 'Acquire Complete Enclosure'}
                  </span>
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {hasCanonSlots && (
                  <button
                    type="button"
                    data-testid={`suite-reference-films-btn-${collection.slug}`}
                    onClick={() => setIsFilmDrawerOpen((prev) => !prev)}
                    className="min-h-[40px] px-4 py-2 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Film size={12} />
                    <span>Reference Films</span>
                    {isFilmDrawerOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                  </button>
                )}

                <button
                  type="button"
                  data-testid={`suite-brand-space-btn-${collection.slug}`}
                  onClick={() => setIsBrandDrawerOpen(true)}
                  className="min-h-[40px] px-4 py-2 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Explore Brand Space</span>
                  <ArrowRight size={11} />
                </button>
              </div>
            </div>
          </div>

          {/* Expandable Reference Motion Films & Minted Canon Wall */}
          {hasCanonSlots && isFilmDrawerOpen && (
            <div
              data-testid="suite-reference-films-panel"
              className="pt-6 border-t border-nous-border grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    Visual Canon Motion Reference
                  </span>
                  <div className="flex items-center border border-nous-border bg-nous-base p-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveFilmKey('atelierFilm')}
                      className={`px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                        activeFilmKey === 'atelierFilm'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Press &amp; Doll Film
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveFilmKey('manifestoReel')}
                      className={`px-3 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                        activeFilmKey === 'manifestoReel'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Manifesto Reel
                    </button>
                  </div>
                </div>

                <div className="aspect-video w-full bg-[#111111] border border-nous-border overflow-hidden">
                  {activeFilm.assetUrl?.trim() && (
                    <video
                      key={activeFilm.assetUrl}
                      src={activeFilm.assetUrl.trim()}
                      controls
                      playsInline
                      loop
                      preload="metadata"
                      className="w-full h-full object-contain bg-black"
                    />
                  )}
                </div>
                <div className="space-y-0.5">
                  <div className="font-serif italic text-base text-nous-text">
                    {activeFilm.label}
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {activeFilm.caption}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle tabular-nums">
                  <span className="text-nous-text font-semibold">Mimi Canon Participation</span>
                  <span>{pad(suiteMintRecords.length)} Minted</span>
                </div>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  Every slot below carries a curated reference sheet, live Proscenium framing controls, and a modular prompt recipe. Customize any plate, spin off your own study, and mint your part into the Mimi Canon Ledger with a SHA-256 archival certificate.
                </p>

                {suiteMintRecords.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    {suiteMintRecords.slice(0, 4).map((rec) => (
                      <div
                        key={rec.id}
                        className="p-2.5 border border-nous-border bg-nous-base flex items-center gap-3"
                      >
                        {resolveCdnMediaUrl(rec.resultImageUrl, { width: 160, quality: 75 }) && (
                          <img
                            src={resolveCdnMediaUrl(rec.resultImageUrl, { width: 160, quality: 75 }) || undefined}
                            alt={rec.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              const fallback = getDirectFallbackMediaUrl(rec.resultImageUrl);
                              if (fallback && img.dataset.cdnFallbackApplied !== '1' && img.src !== fallback) {
                                img.dataset.cdnFallbackApplied = '1';
                                img.src = fallback;
                              }
                            }}
                            className="w-11 h-11 object-cover border border-nous-border shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300 tabular-nums">
                            {rec.accessionCode} · @{rec.creatorHandle}
                          </div>
                          <div className="font-serif italic text-sm text-nous-text truncate">
                            {rec.title}
                          </div>
                          <div className="font-mono text-[8.5px] text-nous-subtle tabular-nums truncate">
                            {rec.framingLabel ? `${rec.framingLabel} · ` : ''}SHA-256 {rec.shortFingerprint}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 border border-dashed border-nous-border bg-nous-base/60 font-sans text-xs text-nous-subtle">
                    No spin-offs minted in this suite yet. Select <strong className="text-nous-text">Build &amp; Mint</strong> on any slot below to author and stamp the first edition.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Unboxed Suite Enclosure Inventory & Rights Bar */}
          <div className="pt-5 border-t border-nous-border/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="text-nous-text font-semibold">
                {pad(editions.length)} Monographs
              </span>
              <span aria-hidden="true">·</span>
              <span>{pad(suiteEnclosure.treatmentRecipeIds.length)} Darkroom Treatments</span>
              <span aria-hidden="true">·</span>
              <span>{pad((suiteEnclosure.castingSceneIds || []).length)} Casting Scenes</span>
              <span aria-hidden="true">·</span>
              <span>{pad((suiteEnclosure.foundryPresetIds || []).length)} Foundry Presets</span>
              {suiteMintRecords.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    {pad(suiteMintRecords.length)} Minted in Canon
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>01 Viewable</span>
              <span aria-hidden="true">·</span>
              <span>02 Collectible</span>
              <span aria-hidden="true">·</span>
              <span>03 Composable</span>
              <span aria-hidden="true">·</span>
              <span>{suiteEnclosure.permissions.forkable ? '04 Forkable' : '04 Read-Only Structure'}</span>
            </div>
          </div>

          {collection.editorialReviewNote && (
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-nous-subtle">
              <span>{collection.editorialReviewNote}</span>
              <span className="tabular-nums opacity-80">{suiteEnclosure.urn}</span>
            </div>
          )}
        </div>

        {/* Live Proscenium Framing Controls Ribbon (Directly Above Onboarding Imagery) */}
        {hasCanonSlots && (
          <div
            data-testid="proscenium-suite-framing-bar"
            className="px-6 sm:px-8 lg:px-10 py-3.5 border-b border-nous-border bg-nous-base/70 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-text font-semibold inline-flex items-center gap-1.5 mr-1 whitespace-nowrap">
                <Frame size={11} className="text-[#0D7A53] dark:text-emerald-300" />
                <span>Proscenium Framing</span>
              </span>

              <div className="flex flex-wrap items-center gap-1 p-0.5 border border-nous-border bg-nous-surface">
                <button
                  type="button"
                  data-testid="suite-framing-btn-slot_native"
                  onClick={() => {
                    setSuiteFramingMode('slot_native');
                    setSlotFramingOverrides({});
                  }}
                  className={`px-2.5 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                    suiteFramingMode === 'slot_native'
                      ? 'bg-nous-text text-nous-base font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Slot Native
                </button>
                {PROSCENIUM_FRAMING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`suite-framing-btn-${opt.id}`}
                    onClick={() => setSuiteFramingMode(opt.id)}
                    className={`px-2.5 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                      suiteFramingMode === opt.id
                        ? 'bg-[#0D7A53] text-white font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              data-testid="suite-framing-fit-toggle"
              onClick={() =>
                setSuiteFrameFit((prev) => (prev === 'cover' ? 'contain' : 'cover'))
              }
              className="px-3 py-1.5 border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.15em] text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {suiteFrameFit === 'cover' ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
              <span>{suiteFrameFit === 'cover' ? 'Fit Full Sheet' : 'Fill Frame'}</span>
            </button>
          </div>
        )}

        {/* Guided first-time Doll Passport setup prompt */}
        {hasCanonSlots && (
          <div className="px-6 sm:px-8 lg:px-10 pt-6 bg-[#FAF8F5]/60">
            <FirstTimeDollPassportPrompt
              uid={uid}
              onOpenDollPassport={onOpenDollPassport}
            />
          </div>
        )}

        {/* Three-Column Edition Gallery */}
        <div className="p-6 sm:p-8 lg:p-10 grid md:grid-cols-3 gap-6 bg-[#FAF8F5]/60">
          {editions.map((ed, index) => {
            const edEnclosure = buildMonographEnclosureManifest(ed);
            const emblem = ed.content?.editorialEmblem;
            const issueFraction =
              ed.content?.issueFraction ||
              `${String(index + 1).padStart(3, '0')} / ${String(editions.length).padStart(3, '0')}`;
            const canonSlot = getCanonSlotByEditionSlug(ed.slug);
            const activeRefId = ed.slug ? activeRefBySlug[ed.slug] : undefined;
            const activeRefPlate =
              canonSlot?.referencePlates.find((p) => p.id === activeRefId) ||
              canonSlot?.referencePlates[0];
            const displayedCoverUrl = activeRefPlate?.assetUrl || ed.coverImageUrl || undefined;
            const slotMintCount = mintLedger.filter((r) => r.slotSlug === ed.slug).length;
            const cardFramingId = resolveCardFraming(ed.slug, canonSlot);
            const cardFraming = getProsceniumFramingOption(cardFramingId);

            return (
              <div
                key={ed.id}
                data-testid={`curated-edition-card-${ed.slug || ed.id}`}
                className="rounded-[18px] border border-[#E5E0D8] bg-white shadow-[0_8px_24px_-18px_rgba(20,20,19,0.16)] flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Proscenium-Framed Monograph Cover / Active Reference Frame */}
                  <div className="relative border-b border-nous-border">
                    <button
                      type="button"
                      onClick={() => onOpenEdition(ed)}
                      className="w-full block cursor-pointer group text-left"
                      aria-label={`Read ${ed.title}`}
                    >
                      <ProsceniumPlateFrame
                        framingId={cardFramingId}
                        fit={suiteFrameFit}
                        imageUrl={
                          (activeRefPlate?.id && passportCoverOverrides[activeRefPlate.id]) ||
                          passportCoverOverrides[ed.slug || ed.id] ||
                          displayedCoverUrl
                        }
                        alt={activeRefPlate?.label || ed.title}
                        slotCode={issueFraction}
                        captionCode={
                          canonSlot
                            ? `${canonSlot.canonPrefix} · ${cardFraming.shortLabel.toUpperCase()}`
                            : `${issueFraction} · ${cardFraming.shortLabel.toUpperCase()}`
                        }
                        objectPositionClass={canonSlot?.coverObjectPosition || 'object-center'}
                        hoverZoom
                        onImageError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = fallbackCoverSvg(ed.title, ed.tone || 'Editorial');
                        }}
                      />
                    </button>
                    {isOmniLoopZine(ed) && displayedCoverUrl && (
                      <UseDollPassportTag
                        hasOverride={Boolean(
                          (activeRefPlate?.id && passportCoverOverrides[activeRefPlate.id]) ||
                            passportCoverOverrides[ed.slug || ed.id]
                        )}
                        onClick={() =>
                          setDollPassportTarget({
                            plateKey: activeRefPlate?.id || ed.slug || ed.id,
                            plateCode: issueFraction,
                            headline: activeRefPlate?.label || ed.title,
                            subhead: ed.title,
                            imagePrompt: activeRefPlate?.caption || canonSlot?.aestheticSummary,
                            baseImageUrl: displayedCoverUrl,
                            aspectRatio: cardFraming.generationAspectRatio || '3:4',
                            editionSlug: ed.slug,
                            editionTitle: ed.title,
                          })
                        }
                        className="absolute top-3 left-3 z-10"
                      />
                    )}
                  </div>

                  {/* Interactive General Reference Sheet Thumbnail Strip */}
                  {canonSlot && canonSlot.referencePlates.length > 1 && (
                    <div
                      data-testid={`canon-ref-strip-${ed.slug}`}
                      className="px-4 py-3 border-b border-nous-border bg-nous-surface/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                        <span className="truncate">{activeRefPlate?.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setWorkshopState({
                              slot: canonSlot,
                              edition: ed,
                              initialReferenceId: activeRefPlate?.id,
                              initialFramingId: cardFramingId,
                              initialTab: 'build',
                            })
                          }
                          className="text-[#0D7A53] dark:text-emerald-300 font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Spin off →
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                        {canonSlot.referencePlates.map((plate) => {
                          const isSelected = activeRefPlate?.id === plate.id;
                          return (
                            <button
                              key={plate.id}
                              type="button"
                              aria-label={`Preview reference: ${plate.label}`}
                              title={plate.label}
                              onClick={() => {
                                if (!ed.slug) return;
                                setActiveRefBySlug((prev) => ({
                                  ...prev,
                                  [ed.slug!]: plate.id,
                                }));
                              }}
                              className={`w-11 h-11 rounded-[10px] shrink-0 overflow-hidden border transition-all cursor-pointer bg-[#141413] ${
                                isSelected
                                  ? 'border-[#0D7A53] ring-1 ring-[#0D7A53]'
                                  : 'border-[#E5E0D8] opacity-75 hover:opacity-100 hover:border-[#141413]'
                              }`}
                            >
                              {resolveCdnMediaUrl(plate.assetUrl, { width: 240, quality: 76 }) && (
                                <img
                                  src={resolveCdnMediaUrl(plate.assetUrl, { width: 240, quality: 76 }) || undefined}
                                  alt={plate.label}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    const img = e.currentTarget;
                                    const raw = getDirectFallbackMediaUrl(plate.assetUrl);
                                    if (raw && img.dataset.cdnFallback !== '1') {
                                      img.dataset.cdnFallback = '1';
                                      img.src = raw;
                                    }
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Unboxed Edition Metadata & Title */}
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                      <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                        {issueFraction}
                      </span>
                      <span>
                        {ed.content?.previewClassification === 'preview_edition'
                          ? 'PREVIEW EDITION'
                          : ed.isPublic
                          ? 'PUBLISHED'
                          : 'PRIVATE DRAFT'}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                        {ed.content?.episodeCode && <span>{ed.content.episodeCode}</span>}
                        {slotMintCount > 0 ? (
                          <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                            {pad(slotMintCount)} Minted
                          </span>
                        ) : (
                          <span>
                            {cardFraming.shortLabel} · {cardFraming.ratioLabel}
                          </span>
                        )}
                      </div>
                      <h5 className="font-serif italic text-2xl text-nous-text leading-snug">
                        {ed.title}
                      </h5>
                      {ed.subtitle && (
                        <p className="font-serif italic text-sm text-nous-subtle leading-relaxed">
                          {ed.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Inline Functional Treatment Emblem Row */}
                    {emblem && (
                      <div className="pt-3 border-t border-nous-border/70 flex items-center gap-2.5">
                        <div className="w-8 h-8 border border-nous-border bg-nous-surface flex items-center justify-center shrink-0">
                          <EditorialEmblemMark
                            symbolKind={emblem.symbolKind}
                            symbolKey={emblem.symbolKey}
                            brandAssetUrl={emblem.brandAssetUrl}
                            accentHex={emblem.accentHex}
                            size={20}
                            label={`${emblem.title} emblem`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-serif italic text-sm text-nous-text truncate">
                            {emblem.title}
                          </div>
                          <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
                            {emblem.code} · V{emblem.version}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Distinct Edition Actions (Read · Build & Mint · Reinterpret · Fork) */}
                <div className="px-5 py-4 border-t border-[#ECE7DF] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid={`open-curated-edition-${ed.slug || ed.id}`}
                    onClick={() => onOpenEdition(ed)}
                    className="min-h-[36px] px-3.5 py-2 rounded-full bg-[#141413] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen size={11} />
                    <span>Read Edition</span>
                  </button>

                  {canonSlot && (
                    <button
                      type="button"
                      data-testid={`build-mint-curated-edition-${ed.slug || ed.id}`}
                      onClick={() =>
                        setWorkshopState({
                          slot: canonSlot,
                          edition: ed,
                          initialReferenceId: activeRefPlate?.id,
                          initialFramingId: cardFramingId,
                          initialTab: 'build',
                        })
                      }
                      className="min-h-[36px] px-3.5 py-2 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Award size={11} />
                      <span>Build &amp; Mint</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid={`reinterpret-curated-edition-${ed.slug || ed.id}`}
                    onClick={() => onReinterpretEdition(ed)}
                    className="min-h-[36px] px-3.5 py-2 rounded-full border border-[#109E6C] text-[#0D7A53] hover:bg-[#109E6C] hover:text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles size={11} />
                    <span>Reinterpret</span>
                  </button>

                  {edEnclosure.permissions.forkable && (
                    <button
                      type="button"
                      data-testid={`fork-curated-edition-${ed.slug || ed.id}`}
                      onClick={() => onForkEdition(ed)}
                      className="min-h-[36px] px-3 py-2 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] text-[#524E48] hover:text-[#141413] hover:border-[#141413] font-mono text-[9.5px] uppercase tracking-[0.14em] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      title="Clone editable structural cadence into a private Studio draft"
                    >
                      <GitFork size={11} />
                      <span>Fork</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Standalone Darkroom Recipes & Foundry Presets Footer Rail */}
        {(packRecipes.length > 0 || (collection.foundryPresetIds || []).length > 0) && (
          <div className="px-6 sm:px-8 lg:px-10 py-5 border-t border-nous-border bg-nous-base/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-text font-semibold">
                Enclosed Standalone Instruments {primaryPack ? `· ${primaryPack.title}` : ''}
              </div>
              <div className="font-mono text-[9.5px] text-nous-subtle flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Editable before running</span>
                {(collection.foundryPresetIds || []).length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Layers size={10} />
                      Bifocal Ivory &amp; Bifocal Obsidian Foundry presets included
                    </span>
                  </>
                )}
              </div>
            </div>

            {packRecipes.length > 0 && onBridgeToDarkroom && (
              <div className="flex flex-wrap items-center gap-2">
                {packRecipes.map((recipe) => (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => onBridgeToDarkroom(recipe)}
                    className="px-3 py-1.5 border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {recipe.catalogueCode} · {recipe.name} →
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </article>

      <BrandSpaceShowcaseDrawer
        isOpen={isBrandDrawerOpen}
        onClose={() => setIsBrandDrawerOpen(false)}
        initialGovernance={suiteEnclosure.brandGovernance || collection.brandGovernance}
      />

      <CanonSpinOffMintModal
        isOpen={Boolean(workshopState)}
        slot={workshopState?.slot || null}
        edition={workshopState?.edition || null}
        initialReferenceId={workshopState?.initialReferenceId || null}
        initialFramingId={workshopState?.initialFramingId || null}
        initialFit={suiteFrameFit}
        initialTab={workshopState?.initialTab || 'build'}
        uid={uid}
        creatorHandle={creatorHandle}
        onClose={() => setWorkshopState(null)}
        onFramingChange={(nextFraming, nextFit) => {
          setSuiteFrameFit(nextFit);
          if (workshopState?.edition.slug) {
            setSlotFramingOverrides((prev) => ({
              ...prev,
              [workshopState.edition.slug!]: nextFraming,
            }));
          }
        }}
        onSendToStudio={onSendCanonSpinOffToStudio}
        onMintComplete={(record) => {
          setMintLedger(loadCanonMintLedger());
          onCanonMintSuccess?.(record);
        }}
      />

      <UseDollPassportModal
        isOpen={Boolean(dollPassportTarget)}
        target={dollPassportTarget}
        uid={uid}
        creatorHandle={creatorHandle}
        currentOverrideUrl={
          dollPassportTarget?.plateKey
            ? passportCoverOverrides[dollPassportTarget.plateKey]
            : undefined
        }
        onClose={() => setDollPassportTarget(null)}
        onApplyToPlate={(url) => {
          if (dollPassportTarget?.plateKey) {
            setPassportCoverOverrides(
              savePrivatePassportCastOverride(uid, dollPassportTarget.plateKey, url)
            );
          }
        }}
        onResetPlate={() => {
          if (dollPassportTarget?.plateKey) {
            setPassportCoverOverrides(
              removePrivatePassportCastOverride(uid, dollPassportTarget.plateKey)
            );
          }
        }}
        onOpenDollPassport={onOpenDollPassport}
      />
    </>
  );
};
