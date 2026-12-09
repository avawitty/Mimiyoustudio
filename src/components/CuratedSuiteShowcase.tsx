import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Download,
  GitFork,
  Layers,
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
  DEFAULT_HOUSE_PRESS_COLOPHON,
} from '../utils/monographEnclosure';
import { SPONSORSHIP_STATUS_LABELS } from '../utils/brandEnclosureGovernance';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';
import { BrandSpaceShowcaseDrawer } from './BrandSpaceColophon';

interface CuratedSuiteShowcaseProps {
  collection: CuratedCollectionManifest;
  editions: ZineMetadata[];
  primaryPack?: TreatmentPackDefinition;
  packRecipes: TreatmentRecipe[];
  isSuiteAcquired: boolean;
  isHighlighted?: boolean;
  onAcquireCompleteEnclosure: () => Promise<void>;
  onOpenEdition: (edition: ZineMetadata) => void;
  onReinterpretEdition: (edition: ZineMetadata) => void;
  onForkEdition: (edition: ZineMetadata) => void;
  onBridgeToDarkroom?: (recipe: TreatmentRecipe) => void;
  fallbackCoverSvg: (title: string, tone: string) => string;
}

export const CuratedSuiteShowcase: React.FC<CuratedSuiteShowcaseProps> = ({
  collection,
  editions,
  primaryPack,
  packRecipes,
  isSuiteAcquired,
  isHighlighted = false,
  onAcquireCompleteEnclosure,
  onOpenEdition,
  onReinterpretEdition,
  onForkEdition,
  onBridgeToDarkroom,
  fallbackCoverSvg,
}) => {
  const [isAcquiring, setIsAcquiring] = useState(false);
  const [isBrandDrawerOpen, setIsBrandDrawerOpen] = useState(false);

  const suiteEnclosure = buildCollectionSuiteEnclosure({
    collection,
    editions,
    packRecipes,
  });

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

  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <>
      <article
        id={`suite-${collection.slug}`}
        data-testid={`curated-series-card-${collection.slug}`}
        className={`border bg-nous-surface text-nous-text transition-colors ${
          isHighlighted
            ? 'border-[#109E6C] ring-1 ring-[#109E6C]/30'
            : 'border-nous-border'
        }`}
      >
        {/* Suite Masthead */}
        <div className="p-6 sm:p-8 lg:p-10 border-b border-nous-border space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex items-start gap-4 max-w-3xl">
              <div className="w-12 h-12 sm:w-14 sm:h-14 border border-nous-border bg-nous-base flex items-center justify-center shrink-0">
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

            {/* Suite-Level Acquisition & Brand Space Actions */}
            <div className="flex flex-wrap lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
              {packRecipes.length > 0 && (
                <button
                  type="button"
                  data-testid={`acquire-suite-enclosure-${collection.slug}`}
                  disabled={isSuiteAcquired || isAcquiring}
                  onClick={handleAcquire}
                  className={`px-5 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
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

              <button
                type="button"
                data-testid={`suite-brand-space-btn-${collection.slug}`}
                onClick={() => setIsBrandDrawerOpen(true)}
                className="px-4 py-2.5 border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore Brand Space</span>
                <ArrowRight size={11} />
              </button>
            </div>
          </div>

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

        {/* Three-Column Edition Gallery */}
        <div className="p-6 sm:p-8 lg:p-10 grid md:grid-cols-3 gap-6">
          {editions.map((ed, index) => {
            const edEnclosure = buildMonographEnclosureManifest(ed);
            const emblem = ed.content?.editorialEmblem;
            const issueFraction =
              ed.content?.issueFraction ||
              `${String(index + 1).padStart(3, '0')} / ${String(editions.length).padStart(3, '0')}`;

            return (
              <div
                key={ed.id}
                data-testid={`curated-edition-card-${ed.slug || ed.id}`}
                className="border border-nous-border bg-nous-base flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* 4:5 Monograph Cover Frame */}
                  <button
                    type="button"
                    onClick={() => onOpenEdition(ed)}
                    className="w-full aspect-[4/5] bg-[#121214] overflow-hidden border-b border-nous-border block cursor-pointer group"
                    aria-label={`Read ${ed.title}`}
                  >
                    {ed.coverImageUrl ? (
                      <img
                        src={ed.coverImageUrl}
                        alt={ed.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const target = e.currentTarget;
                          target.onerror = null;
                          target.src = fallbackCoverSvg(ed.title, ed.tone || 'Editorial');
                        }}
                        className="w-full h-full object-cover object-top group-hover:scale-[1.015] transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6 text-white/80 font-serif italic text-2xl">
                        {ed.title}
                      </div>
                    )}
                  </button>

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
                      {ed.content?.episodeCode && (
                        <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                          {ed.content.episodeCode}
                        </div>
                      )}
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

                {/* Distinct Edition Actions (Read · Reinterpret · Fork) */}
                <div className="px-5 py-4 border-t border-nous-border/70 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid={`open-curated-edition-${ed.slug || ed.id}`}
                    onClick={() => onOpenEdition(ed)}
                    className="px-3 py-2 bg-nous-text text-nous-base font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen size={11} />
                    <span>Read Edition</span>
                  </button>

                  <button
                    type="button"
                    data-testid={`reinterpret-curated-edition-${ed.slug || ed.id}`}
                    onClick={() => onReinterpretEdition(ed)}
                    className="px-3 py-2 border border-[#109E6C] text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles size={11} />
                    <span>Reinterpret</span>
                  </button>

                  {edEnclosure.permissions.forkable && (
                    <button
                      type="button"
                      data-testid={`fork-curated-edition-${ed.slug || ed.id}`}
                      onClick={() => onForkEdition(ed)}
                      className="px-2.5 py-2 border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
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
    </>
  );
};
