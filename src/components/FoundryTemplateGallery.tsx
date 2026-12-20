import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Eye, Film, Palette, Sparkles, Stamp } from 'lucide-react';
import {
  renderFoundryPlateDataUri,
  type FoundryMotifItem,
  type FoundryPlatePreset,
  type FoundryPlateRole,
} from '../utils/foundryPlateEngine';
import {
  isInteractiveCardClick,
  PorcelainProvenanceDrawer,
} from './PorcelainProvenanceDrawer';

export type FoundryStarterCategory = 'all' | 'imprint' | 'surface' | 'cinematic';

export interface FoundryLayoutTemplate {
  id: string;
  name: string;
  category: Exclude<FoundryStarterCategory, 'all'>;
  subtitle: string;
  specLine: string;
  /** Partial patch applied cleanly onto the current FoundryPlatePreset draft. */
  applyPatch: (current: FoundryPlatePreset) => FoundryPlatePreset;
}

export const FOUNDRY_LAYOUT_TEMPLATES: FoundryLayoutTemplate[] = [
  // IMPRINT LAYOUT TEMPLATES
  {
    id: 'imprint_criterion_monograph',
    name: 'Criterion Monograph',
    category: 'imprint',
    subtitle: 'Top-right archival seal with classical Roman folio and quiet house attribution.',
    specLine: 'Top-Right Seal · Classical Roman · Cover + Closing',
    applyPatch: (current) => ({
      ...current,
      composition: {
        ...current.composition,
        typographyStyle: 'classical_roman',
      },
      metadata: {
        ...current.metadata,
        showEditionNumber: true,
        editionLabel: 'CRITERION MONOGRAPH',
        showPlateNumber: true,
        useRomanNumerals: true,
        showDate: true,
        dateFormat: 'year',
        showAuthorAttribution: true,
      },
      imprint: {
        ...current.imprint,
        positionPreset: 'top-right',
        scale: 0.9,
        opacity: 0.88,
        treatment: 'monochrome',
        repeatAllPlates: true,
        visibility: { cover: true, interior: true, closing: true },
        displayOptions: {
          ...current.imprint.displayOptions,
          showHouseName: true,
          showHandle: true,
          showCopyright: true,
        },
        houseName: current.imprint.houseName || 'HOUSE ARCHIVE',
      },
    }),
  },
  {
    id: 'imprint_cinema_slate',
    name: '35mm Film Slate',
    category: 'imprint',
    subtitle: 'Director imprint anchored top-left with archival monospace act markers and serial stamp.',
    specLine: 'Top-Left Mark · Archival Mono · Serial + Date',
    applyPatch: (current) => ({
      ...current,
      repertoire: {
        ...current.repertoire,
        borderStyle: 'archival_frame',
        cornerTreatment: 'registration',
        showDividers: true,
      },
      composition: {
        ...current.composition,
        typographyStyle: 'archival_mono',
      },
      metadata: {
        ...current.metadata,
        showEditionNumber: true,
        editionLabel: '35MM REEL STUDY',
        showPlateNumber: true,
        useRomanNumerals: false,
        showSerialNumber: true,
        showDate: true,
        dateFormat: 'iso',
      },
      imprint: {
        ...current.imprint,
        positionPreset: 'top-left',
        scale: 0.85,
        opacity: 0.9,
        treatment: 'silhouette',
        repeatAllPlates: true,
        visibility: { cover: true, interior: true, closing: true },
        displayOptions: {
          ...current.imprint.displayOptions,
          showHouseName: true,
          showCreatorName: true,
          showHandle: true,
        },
        houseName: current.imprint.houseName || 'CINEMA HOUSE',
      },
    }),
  },
  {
    id: 'imprint_gallery_catalogue',
    name: 'Gallery Catalogue',
    category: 'imprint',
    subtitle: 'Centered lower institutional imprint with editorial italic typography and generous negative space.',
    specLine: 'Bottom-Center · Editorial Serif · Exhibition Folio',
    applyPatch: (current) => ({
      ...current,
      repertoire: {
        ...current.repertoire,
        borderStyle: 'double',
        cornerTreatment: 'none',
        negativeSpaceScale: 0.92,
      },
      composition: {
        ...current.composition,
        typographyStyle: 'editorial_serif',
      },
      metadata: {
        ...current.metadata,
        showEditionNumber: true,
        editionLabel: 'EXHIBITION CATALOGUE',
        showPlateNumber: true,
        useRomanNumerals: true,
        showDate: true,
        dateFormat: 'editorial',
      },
      imprint: {
        ...current.imprint,
        positionPreset: 'bottom-center',
        scale: 0.95,
        opacity: 0.82,
        treatment: 'original',
        repeatAllPlates: true,
        visibility: { cover: true, interior: false, closing: true },
        displayOptions: {
          ...current.imprint.displayOptions,
          showHouseName: true,
          showHandle: true,
          showWebsite: Boolean(current.imprint.website),
        },
        houseName: current.imprint.houseName || 'GALLERY PRESS',
      },
    }),
  },
  {
    id: 'imprint_quiet_press',
    name: 'Quiet Press Colophon',
    category: 'imprint',
    subtitle: 'Understated bottom-right signature for intimate literary and nocturnal issues.',
    specLine: 'Bottom-Right · Minimal Footer · Cover + Closing',
    applyPatch: (current) => ({
      ...current,
      repertoire: {
        ...current.repertoire,
        borderStyle: 'hairline',
        cornerTreatment: 'notches',
      },
      composition: {
        ...current.composition,
        typographyStyle: 'editorial_serif',
      },
      imprint: {
        ...current.imprint,
        positionPreset: 'bottom-right',
        scale: 0.8,
        opacity: 0.78,
        treatment: 'monochrome',
        repeatAllPlates: false,
        visibility: { cover: true, interior: false, closing: true },
        displayOptions: {
          ...current.imprint.displayOptions,
          showHandle: true,
          showCopyright: true,
        },
      },
    }),
  },

  // SURFACE LAYOUT TEMPLATES
  {
    id: 'surface_silver_halide',
    name: '35mm Silver Halide',
    category: 'surface',
    subtitle: 'Deep obsidian stock with silver grain emulsion, bone ink, and warm ochre highlights.',
    specLine: 'Silver Grain · #121211 Obsidian · Ochre Accent',
    applyPatch: (current) => ({
      ...current,
      surface: {
        ...current.surface,
        treatment: 'silver_grain',
        intensity: 0.62,
        backgroundHex: '#121211',
        inkHex: '#F3EFE6',
        accentHex: '#C99A5B',
        secondaryHex: '#7A746A',
      },
    }),
  },
  {
    id: 'surface_cotton_rag',
    name: 'Cotton Rag Broadsheet',
    category: 'surface',
    subtitle: 'Warm archival cotton paper with antique charcoal ink and forest curatorial accent.',
    specLine: 'Cotton Rag · #F4EFE6 Alabaster · Forest Ink',
    applyPatch: (current) => ({
      ...current,
      surface: {
        ...current.surface,
        treatment: 'cotton_rag',
        intensity: 0.45,
        backgroundHex: '#F4EFE6',
        inkHex: '#1C1917',
        accentHex: '#0D7A53',
        secondaryHex: '#78716C',
      },
    }),
  },
  {
    id: 'surface_nocturne_velvet',
    name: 'Nocturne Velvet',
    category: 'surface',
    subtitle: 'Midnight ink ground with soft radial velvet falloff and cool lapis highlights.',
    specLine: 'Velvet · #0F131A Midnight · Lapis Accent',
    applyPatch: (current) => ({
      ...current,
      surface: {
        ...current.surface,
        treatment: 'velvet',
        intensity: 0.68,
        backgroundHex: '#0F131A',
        inkHex: '#EEF1F5',
        accentHex: '#7CA0D6',
        secondaryHex: '#64748B',
      },
    }),
  },
  {
    id: 'surface_lithographic_vellum',
    name: 'Lithographic Vellum',
    category: 'surface',
    subtitle: 'Limestone paper stock with fine lithographic grain and warm terracotta ruling.',
    specLine: 'Lithographic Noise · #E6E0D6 Limestone · Terracotta',
    applyPatch: (current) => ({
      ...current,
      surface: {
        ...current.surface,
        treatment: 'lithographic_noise',
        intensity: 0.55,
        backgroundHex: '#E6E0D6',
        inkHex: '#221D1A',
        accentHex: '#9A3412',
        secondaryHex: '#8C7E74',
      },
    }),
  },
  {
    id: 'surface_frosted_cinema',
    name: 'Frosted Cinema Glass',
    category: 'surface',
    subtitle: 'Cool mist glass surface with crisp slate typography and celadon focal geometry.',
    specLine: 'Frosted Glass · #EDF0F2 Mist · Celadon',
    applyPatch: (current) => ({
      ...current,
      surface: {
        ...current.surface,
        treatment: 'frosted_glass',
        intensity: 0.58,
        backgroundHex: '#EDF0F2',
        inkHex: '#14181C',
        accentHex: '#1F6F5B',
        secondaryHex: '#6E7A85',
      },
    }),
  },
  {
    id: 'surface_embossed_parchment',
    name: 'Embossed Parchment',
    category: 'surface',
    subtitle: 'Aged parchment warmth with sepia charcoal ink and antique bronze hairline accents.',
    specLine: 'Parchment · #EFE8D8 Stock · Antique Bronze',
    applyPatch: (current) => ({
      ...current,
      surface: {
        ...current.surface,
        treatment: 'parchment',
        intensity: 0.6,
        backgroundHex: '#EFE8D8',
        inkHex: '#261E18',
        accentHex: '#8A5A2B',
        secondaryHex: '#8C7B6B',
      },
    }),
  },

  // FULL CINEMATIC ZINE STARTER KITS
  {
    id: 'cinematic_new_wave_reel',
    name: 'New Wave Nocturne',
    category: 'cinematic',
    subtitle: 'Aperture optics, 35mm silver halide stock, registration marks, and archival monospace credits.',
    specLine: 'Aperture · Silver Grain · Monospace Slate',
    applyPatch: (current) => ({
      ...current,
      repertoire: {
        ...current.repertoire,
        archetype: 'aperture',
        cycleAcrossSpreads: true,
        borderStyle: 'archival_frame',
        cornerTreatment: 'registration',
        showDividers: true,
        architecturalSilhouette: 'none',
        negativeSpaceScale: 1.0,
        translucentLayerOpacity: 0.1,
      },
      composition: {
        ...current.composition,
        typographyStyle: 'archival_mono',
      },
      metadata: {
        ...current.metadata,
        showEditionNumber: true,
        editionLabel: 'NOCTURNE REEL 01',
        showPlateNumber: true,
        showSerialNumber: true,
        showDate: true,
        dateFormat: 'iso',
      },
      imprint: {
        ...current.imprint,
        positionPreset: 'top-right',
        repeatAllPlates: true,
        displayOptions: {
          ...current.imprint.displayOptions,
          showHouseName: true,
          showHandle: true,
        },
        houseName: current.imprint.houseName || 'CINEMA ARCHIVE',
      },
      surface: {
        ...current.surface,
        treatment: 'silver_grain',
        intensity: 0.65,
        backgroundHex: '#131312',
        inkHex: '#F2EEE6',
        accentHex: '#D1A054',
        secondaryHex: '#78716C',
        activeMotifIds: ['motif_celestial_eclipse'],
        motifPlacement: 'header_crest',
        motifOpacity: 0.35,
      },
    }),
  },
  {
    id: 'cinematic_architectural_monolith',
    name: 'Architectural Monolith',
    category: 'cinematic',
    subtitle: 'Asymmetric stone composition, lithographic limestone ground, and classical Roman typography.',
    specLine: 'Asymmetry · Lithographic · Classical Roman',
    applyPatch: (current) => ({
      ...current,
      repertoire: {
        ...current.repertoire,
        archetype: 'asymmetry',
        cycleAcrossSpreads: true,
        borderStyle: 'double',
        cornerTreatment: 'brackets',
        showDividers: true,
        architecturalSilhouette: 'arch',
        negativeSpaceScale: 0.96,
        translucentLayerOpacity: 0.09,
      },
      composition: {
        ...current.composition,
        typographyStyle: 'classical_roman',
      },
      metadata: {
        ...current.metadata,
        showEditionNumber: true,
        editionLabel: 'MONOLITH FOLIO',
        showPlateNumber: true,
        useRomanNumerals: true,
        showDate: true,
        dateFormat: 'year',
      },
      imprint: {
        ...current.imprint,
        positionPreset: 'bottom-center',
        repeatAllPlates: true,
        displayOptions: {
          ...current.imprint.displayOptions,
          showHouseName: true,
          showHandle: true,
        },
        houseName: current.imprint.houseName || 'ATELIER MONOLITH',
      },
      surface: {
        ...current.surface,
        treatment: 'lithographic_noise',
        intensity: 0.52,
        backgroundHex: '#EAE4DA',
        inkHex: '#1C1917',
        accentHex: '#9A3412',
        secondaryHex: '#7D746B',
        activeMotifIds: ['motif_geo_compass'],
        motifPlacement: 'corner_seal',
        motifOpacity: 0.3,
      },
    }),
  },
];

interface FoundryTemplateGalleryProps {
  currentDraft: FoundryPlatePreset;
  previewRole: FoundryPlateRole;
  accountHandle: string;
  customMotifs: FoundryMotifItem[];
  inspectedTemplateId?: string | null;
  onInspectTemplate?: (template: FoundryLayoutTemplate | null) => void;
  onApplyTemplate: (template: FoundryLayoutTemplate) => void;
  onStartCinematicZine?: (template?: FoundryLayoutTemplate) => void;
  lockedCategory?: Exclude<FoundryStarterCategory, 'all'>;
  compact?: boolean;
  railLayout?: boolean;
}

export const FoundryTemplateGallery: React.FC<FoundryTemplateGalleryProps> = ({
  currentDraft,
  previewRole,
  accountHandle,
  customMotifs,
  inspectedTemplateId = null,
  onInspectTemplate,
  onApplyTemplate,
  onStartCinematicZine,
  lockedCategory,
  compact = false,
  railLayout = false,
}) => {
  const [category, setCategory] = useState<FoundryStarterCategory>(lockedCategory || 'all');
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);

  const effectiveCategory: FoundryStarterCategory = lockedCategory || category;

  const visibleTemplates = useMemo(() => {
    if (effectiveCategory === 'all') return FOUNDRY_LAYOUT_TEMPLATES;
    return FOUNDRY_LAYOUT_TEMPLATES.filter((t) => t.category === effectiveCategory);
  }, [effectiveCategory]);

  const appliedTemplate = useMemo(
    () => FOUNDRY_LAYOUT_TEMPLATES.find((t) => t.id === appliedTemplateId) || null,
    [appliedTemplateId]
  );

  // Memoize rendered plate thumbnail URIs so preview toggling never regenerates all SVGs
  const renderedThumbnails = useMemo(() => {
    return visibleTemplates.map((tpl) => {
      const previewPreset = {
        ...tpl.applyPatch(currentDraft),
        customLayeredPlate: undefined,
      };
      const thumbUri = renderFoundryPlateDataUri(previewPreset, {
        role: previewRole,
        title: tpl.name,
        subtitle:
          tpl.category === 'imprint'
            ? 'Imprint Study'
            : tpl.category === 'surface'
            ? 'Surface Stock'
            : 'Cinematic Study',
        actMarker: tpl.category === 'cinematic' ? 'REEL I' : 'PLATE I',
        plateNumber: 1,
        totalPlates: 4,
        folio: 'ISSUE IV · 4 PLATES',
        accountHandle,
        motifCabinet: customMotifs,
      });
      return {
        tpl,
        thumbUri,
        swatches: [
          previewPreset.surface.backgroundHex,
          previewPreset.surface.inkHex,
          previewPreset.surface.accentHex,
        ],
      };
    });
  }, [visibleTemplates, currentDraft, previewRole, accountHandle, customMotifs]);

  const handleInspect = (tpl: FoundryLayoutTemplate) => {
    if (!onInspectTemplate) {
      handleApply(tpl);
      return;
    }
    onInspectTemplate(inspectedTemplateId === tpl.id ? null : tpl);
  };

  const handleApply = (tpl: FoundryLayoutTemplate) => {
    setAppliedTemplateId(tpl.id);
    if (onInspectTemplate) onInspectTemplate(null);
    onApplyTemplate(tpl);
  };

  const headingTitle =
    lockedCategory === 'imprint'
      ? 'Imprint Layout Previews'
      : lockedCategory === 'surface'
      ? 'Surface Stock Previews'
      : 'Imprint & Surface Thumbnail Gallery';

  const headingSubtitle =
    lockedCategory === 'imprint'
      ? 'Inspect how each seal placement, folio rule, and attribution layout sits on your active plate before applying.'
      : lockedCategory === 'surface'
      ? 'Preview archival paper stocks, optical finishes, and ink pairings on the live stage before committing.'
      : 'Click any thumbnail to inspect it full-size on the live plate stage without modifying your draft, then Apply when ready.';

  const [galleryProvenanceExpanded, setGalleryProvenanceExpanded] = useState(false);

  const inspectedMeta = useMemo(
    () =>
      FOUNDRY_LAYOUT_TEMPLATES.find((tpl) => tpl.id === inspectedTemplateId) ||
      visibleTemplates[0] ||
      null,
    [inspectedTemplateId, visibleTemplates]
  );

  return (
    <section
      data-testid={
        lockedCategory
          ? `foundry-template-gallery-${lockedCategory}`
          : 'foundry-template-gallery'
      }
      data-provenance-card={compact ? undefined : 'true'}
      aria-label={headingTitle}
      onClick={
        compact
          ? undefined
          : (e) => {
              if (isInteractiveCardClick(e.target)) return;
              setGalleryProvenanceExpanded((prev) => !prev);
            }
      }
      className={
        compact
          ? 'rounded-2xl border border-nous-border/70 bg-[#FAF8F5]/75 dark:bg-stone-900/50 p-4 space-y-3.5'
          : 'porcelain-card rounded-3xl p-5 sm:p-6 space-y-4'
      }
    >
      <div
        className={
          railLayout
            ? 'flex flex-col gap-3'
            : 'flex flex-col sm:flex-row sm:items-end justify-between gap-3'
        }
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
            <span>{lockedCategory ? `${lockedCategory} gallery` : 'Visual Preview Gallery'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{visibleTemplates.length} templates</span>
          </div>
          <h2
            className={
              compact
                ? 'font-serif text-lg text-nous-text leading-snug'
                : 'font-serif text-xl sm:text-2xl text-nous-text leading-snug'
            }
          >
            {headingTitle}
          </h2>
          <p className="text-xs text-nous-subtle max-w-2xl">{headingSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!lockedCategory && (
            <div
              role="tablist"
              aria-label="Template category filter"
              className="inline-flex items-center p-1 rounded-xl bg-[#F2EDE6] dark:bg-stone-900 border border-nous-border/60"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'imprint', label: 'Imprint' },
                  { id: 'surface', label: 'Surface' },
                  { id: 'cinematic', label: 'Cinematic' },
                ] as Array<{ id: FoundryStarterCategory; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={effectiveCategory === tab.id}
                  onClick={() => setCategory(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    effectiveCategory === tab.id
                      ? 'bg-white dark:bg-stone-800 text-nous-text shadow-xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {onStartCinematicZine && !compact && (
            <button
              type="button"
              data-testid="foundry-start-cinematic-zine-btn"
              onClick={() => onStartCinematicZine(appliedTemplate || undefined)}
              className="px-3.5 py-2 rounded-xl bg-[#141413] dark:bg-[#F5F5F7] text-white dark:text-[#141413] hover:opacity-90 text-xs font-medium inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Film size={13} />
              <span>Start Cinematic Zine</span>
              <ArrowRight size={12} />
            </button>
          )}
        </div>
      </div>

      {/* Visual 4:5 Thumbnail Preview Grid */}
      <div
        className={
          railLayout
            ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3'
            : compact
            ? 'grid grid-cols-2 sm:grid-cols-3 gap-3'
            : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5'
        }
      >
        {renderedThumbnails.map(({ tpl, thumbUri, swatches }) => {
          const isInspected = inspectedTemplateId === tpl.id;
          const isApplied = appliedTemplateId === tpl.id;
          const CategoryIcon =
            tpl.category === 'imprint'
              ? Stamp
              : tpl.category === 'surface'
              ? Palette
              : Sparkles;

          return (
            <article
              key={tpl.id}
              data-testid={`foundry-template-card-${tpl.id}`}
              className={`group rounded-2xl border p-2.5 transition-colors flex flex-col justify-between gap-2.5 ${
                isInspected
                  ? 'border-[#0D7A53] bg-[#0D7A53]/8'
                  : isApplied
                  ? 'border-nous-text/55 bg-[#FAF8F5] dark:bg-stone-900'
                  : 'border-nous-border/70 bg-[#FAF8F5]/70 dark:bg-stone-900/55 hover:border-nous-text/45'
              }`}
            >
              {/* Clickable 4:5 Visual Thumbnail Preview */}
              <button
                type="button"
                onClick={() => handleInspect(tpl)}
                aria-pressed={isInspected}
                aria-label={`Inspect ${tpl.name} ${tpl.category} template on live stage`}
                className="w-full text-left space-y-2 cursor-pointer focus:outline-none"
              >
                <div className="w-full aspect-[4/5] rounded-xl overflow-hidden border border-nous-border/50 bg-[#EAE4DB] dark:bg-[#191816] p-1.5 flex items-center justify-center">
                  <img
                    src={thumbUri}
                    alt={`${tpl.name} ${tpl.category} plate thumbnail preview`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain rounded-[2px] shadow-xs transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="space-y-0.5 px-0.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                      <CategoryIcon size={10} />
                      <span>{tpl.category}</span>
                    </span>
                    <div className="flex items-center gap-1" aria-hidden="true">
                      {swatches.map((hex, i) => (
                        <span
                          key={`${tpl.id}-sw-${i}`}
                          className="w-2.5 h-2.5 rounded-[3px] border border-nous-border/70"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="text-[13px] font-serif text-nous-text leading-snug truncate">
                    {tpl.name}
                  </div>

                  <p className="text-[10.5px] text-nous-subtle leading-snug line-clamp-2">
                    {tpl.subtitle}
                  </p>
                </div>
              </button>

              {/* Inspect vs Apply Action Row */}
              <div className="pt-2 border-t border-nous-border/50 flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  data-testid={`foundry-template-preview-btn-${tpl.id}`}
                  onClick={() => handleInspect(tpl)}
                  className={`flex-1 px-2 py-1.5 rounded-lg text-[10.5px] font-mono inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    isInspected
                      ? 'bg-[#0D7A53]/15 text-[#0D7A53] dark:text-emerald-300 font-semibold'
                      : 'border border-nous-border/70 text-nous-subtle hover:text-nous-text hover:border-nous-text/45'
                  }`}
                >
                  <Eye size={11} />
                  <span>{isInspected ? 'Inspecting' : 'Preview'}</span>
                </button>

                <button
                  type="button"
                  data-testid={`foundry-template-apply-btn-${tpl.id}`}
                  onClick={() => handleApply(tpl)}
                  className={`flex-1 px-2 py-1.5 rounded-lg text-[10.5px] font-mono inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    isApplied
                      ? 'bg-[#0D7A53] text-white font-semibold'
                      : 'bg-[#141413] dark:bg-[#F5F5F7] text-white dark:text-[#141413] hover:opacity-90'
                  }`}
                >
                  {isApplied && <Check size={11} />}
                  <span>{isApplied ? 'Applied' : 'Apply'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {!compact && (
        <PorcelainProvenanceDrawer
          eyebrow="FOUNDRY CATALOG · TEMPLATE PROVENANCE"
          title={inspectedMeta ? inspectedMeta.name : headingTitle}
          subtitle="Non-destructive plate blueprint catalog derived from Foundry's archival typographic and surface specs."
          expanded={galleryProvenanceExpanded}
          onExpandedChange={setGalleryProvenanceExpanded}
          notes={[
            {
              heading: inspectedMeta
                ? `Active Blueprint · ${inspectedMeta.name}`
                : 'Catalog Architecture',
              body: inspectedMeta
                ? `${inspectedMeta.subtitle} Blueprint specification: ${inspectedMeta.specLine}.`
                : headingSubtitle,
            },
            {
              heading: 'Non-Destructive Preview Guarantee',
              body: 'Inspecting any template previews its structural patch on the live stage without mutating your current saved preset until Apply is confirmed.',
            },
          ]}
          provenance={[
            { label: 'Active Filter', value: lockedCategory || effectiveCategory, accent: true },
            { label: 'Visible Blueprints', value: `${visibleTemplates.length} templates` },
            { label: 'Total Catalog', value: `${FOUNDRY_LAYOUT_TEMPLATES.length} archival specs` },
            { label: 'Preview Role', value: previewRole },
            {
              label: 'Inspected Template',
              value: inspectedMeta ? inspectedMeta.name : 'None selected',
            },
          ]}
          triggerHint={`${visibleTemplates.length} blueprints · ${lockedCategory || effectiveCategory}`}
          testIdPrefix="foundry-gallery-provenance"
        />
      )}
    </section>
  );
};
