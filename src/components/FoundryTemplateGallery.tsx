import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Film, Palette, Sparkles, Stamp } from 'lucide-react';
import {
  renderFoundryPlateDataUri,
  type FoundryMotifItem,
  type FoundryPlatePreset,
  type FoundryPlateRole,
} from '../utils/foundryPlateEngine';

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
  onApplyTemplate: (template: FoundryLayoutTemplate) => void;
  onStartCinematicZine?: (template?: FoundryLayoutTemplate) => void;
}

export const FoundryTemplateGallery: React.FC<FoundryTemplateGalleryProps> = ({
  currentDraft,
  previewRole,
  accountHandle,
  customMotifs,
  onApplyTemplate,
  onStartCinematicZine,
}) => {
  const [category, setCategory] = useState<FoundryStarterCategory>('all');
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);

  const visibleTemplates = useMemo(() => {
    if (category === 'all') return FOUNDRY_LAYOUT_TEMPLATES;
    return FOUNDRY_LAYOUT_TEMPLATES.filter((t) => t.category === category);
  }, [category]);

  const appliedTemplate = useMemo(
    () => FOUNDRY_LAYOUT_TEMPLATES.find((t) => t.id === appliedTemplateId) || null,
    [appliedTemplateId]
  );

  const handleSelect = (tpl: FoundryLayoutTemplate) => {
    setAppliedTemplateId(tpl.id);
    onApplyTemplate(tpl);
  };

  return (
    <section
      data-testid="foundry-template-gallery"
      aria-label="Imprint and Surface Layout Templates"
      className="porcelain-card rounded-3xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
            <span>Template Library</span>
            <span aria-hidden="true">·</span>
            <span>Imprint &amp; Surface Starters</span>
          </div>
          <h2 className="font-serif text-xl sm:text-2xl text-nous-text leading-snug">
            Predefined Imprint &amp; Surface Layouts
          </h2>
          <p className="text-xs text-nous-subtle max-w-2xl">
            Apply a curated Imprint layout, Surface stock, or full Cinematic starter directly onto
            your current plate without losing custom uploads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                aria-selected={category === tab.id}
                onClick={() => setCategory(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  category === tab.id
                    ? 'bg-white dark:bg-stone-800 text-nous-text shadow-xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onStartCinematicZine && (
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {visibleTemplates.map((tpl) => {
          const isSelected = appliedTemplateId === tpl.id;
          const previewPreset = tpl.applyPatch(currentDraft);
          const thumbUri = renderFoundryPlateDataUri(previewPreset, {
            role: previewRole,
            title: tpl.name,
            subtitle: tpl.category === 'imprint' ? 'Imprint Study' : tpl.category === 'surface' ? 'Surface Stock' : 'Cinematic Study',
            actMarker: tpl.category === 'cinematic' ? 'REEL I' : 'PLATE I',
            plateNumber: 1,
            totalPlates: 4,
            accountHandle,
            motifCabinet: customMotifs,
          });

          const CategoryIcon =
            tpl.category === 'imprint'
              ? Stamp
              : tpl.category === 'surface'
              ? Palette
              : Sparkles;

          return (
            <button
              key={tpl.id}
              type="button"
              data-testid={`foundry-template-card-${tpl.id}`}
              onClick={() => handleSelect(tpl)}
              className={`group text-left rounded-2xl p-3 border transition-colors cursor-pointer flex items-start gap-3 ${
                isSelected
                  ? 'border-[#0D7A53] bg-[#0D7A53]/6'
                  : 'border-nous-border/70 bg-[#FAF8F5]/75 dark:bg-stone-900/60 hover:border-nous-text/45'
              }`}
            >
              <div className="w-[74px] shrink-0 aspect-[4/5] rounded-lg overflow-hidden border border-nous-border/50 bg-[#EAE4DB] dark:bg-stone-950">
                <img
                  src={thumbUri}
                  alt={`${tpl.name} ${tpl.category} template preview`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                    <CategoryIcon size={10} />
                    <span>{tpl.category}</span>
                  </span>
                  {isSelected && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#0D7A53] dark:text-emerald-400">
                      <Check size={11} />
                      <span>Applied</span>
                    </span>
                  )}
                </div>

                <div className="text-sm font-serif text-nous-text leading-tight truncate">
                  {tpl.name}
                </div>

                <p className="text-[11px] text-nous-subtle leading-snug line-clamp-2">
                  {tpl.subtitle}
                </p>

                <div className="pt-1 text-[10px] font-mono text-nous-subtle/85 truncate">
                  {tpl.specLine}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
