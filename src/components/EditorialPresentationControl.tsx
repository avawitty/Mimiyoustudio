import React, { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  TAILOR_CARD_HOVER,
  TAILOR_CARD_REST_SHADOW,
  TAILOR_CARD_TAP,
  TAILOR_LAYOUT_SPRING,
  TAILOR_REORDER_TRANSITION,
  TAILOR_SPRING,
} from './EditorialPlateMotion';
import { TailorGridSearchInput } from './tailor/TailorGridSearchInput';
import { TailorCardOrderControls, TailorGridSortBar } from './tailor/TailorGridSortBar';
import {
  TailorCategoryFilterPills,
  type TailorCardCategory,
} from './tailor/TailorCategoryFilterPills';
import { TailorMultiSelectFilterBar } from './tailor/TailorMultiSelectFilterBar';
import {
  extractFacetOptions,
  matchesSelectedFacets,
  toggleFacetSelection,
  type TailorFacetMatchMode,
} from '../utils/tailorFacetFilter';
import { TailorCardAccordionDrawer } from './tailor/TailorCardAccordionDrawer';
import { TailorCardActionBar } from './tailor/TailorCardActionBar';
import { TailorResonanceBadge } from './tailor/TailorResonanceBadge';
import { TailorResonanceTagBar } from './tailor/TailorResonanceTagBar';
import { TailorCardSelectCheckbox, TailorExportMenu } from './tailor/TailorExportMenu';
import { TailorTouchpointBadge } from './tailor/TailorTouchpointBadge';
import {
  toggleSelectedCardId,
  type TailorExportProfileRecord,
} from '../utils/tailorProfileExport';
import {
  countResonanceTags,
  matchesResonanceTags,
  resolveResonanceTags,
  toggleResonanceTag,
  type TailorResonanceTagId,
} from '../utils/tailorResonanceTags';
import {
  scoreCustomEditorialPresetResonance,
  scoreEditorialLayoutPresetResonance,
} from '../utils/tailorResonance';
import {
  buildClonedProfileName,
  buildProfileDnaPayload,
  exportProfileDnaJson,
} from '../utils/tailorProfileActions';
import { matchesTailorQuery } from '../utils/tailorGridSearch';
import {
  handleTailorTiltPointerLeave,
  handleTailorTiltPointerMove,
} from '../utils/tailorParallaxTilt';
import { collectCardTouchpoints } from '../utils/tailorTouchpoints';
import {
  applyCardOrder,
  hasCustomCardOrder,
  loadTailorGridOrder,
  moveCardById,
  nudgeCardByOffset,
  saveTailorGridOrder,
  sortCardIdsByDate,
  sortCardIdsByLabel,
  sortCardIdsByScore,
  sortCardIdsByTouchpoints,
  type TailorGridSortMode,
} from '../utils/tailorGridOrder';
import {
  BookmarkPlus,
  BookOpen,
  Check,
  ChevronDown,
  Columns2,
  LayoutGrid,
  MoveHorizontal,
  MoveVertical,
  ScrollText,
  SlidersHorizontal,
  Star,
  Trash2,
  Type,
  Vibrate,
} from 'lucide-react';
import {
  applyCustomFontPairing,
  applyEditorialPreset,
  applyFontPairing,
  EDITORIAL_LAYOUT_PRESETS,
  EDITORIAL_MARGIN_PRESETS,
  EditorialCustomMargins,
  EditorialImageCadence,
  EditorialLayoutPresetId,
  EditorialMarginPreset,
  EditorialPresentation,
  EditorialReadingMode,
  EditorialSpacingMode,
  EditorialTypographyStyle,
  normalizeEditorialPresentation,
  OPTICAL_SCALE_PRESETS,
  ORDERED_EDITORIAL_PRESETS,
  ORDERED_MARGIN_PRESETS,
  resolveEditorialPresentationTokens,
  ZINE_EDITORIAL_FONT_FACES,
  ZINE_FONT_PAIRING_OPTIONS,
  ZineEditorialFontFaceId,
  ZineFontPairingId,
} from '../utils/editorialPresentation';
import {
  CustomEditorialPreset,
  MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT,
  applyCustomEditorialPreset,
  deleteCustomEditorialPreset,
  detectActiveCustomEditorialPreset,
  getCustomPresetFaceSummary,
  loadCustomEditorialPresets,
  saveCustomEditorialPreset,
  suggestCustomPresetName,
  toggleFavoriteCustomEditorialPreset,
} from '../utils/customEditorialPresets';
import {
  saveEditorialHapticsPreference,
  triggerEditorialHaptic,
} from '../utils/editorialHaptics';

interface EditorialPresentationControlProps {
  value: EditorialPresentation;
  onChange: (next: EditorialPresentation) => void;
  source?: EditorialPresentation['source'];
  compact?: boolean;
  title?: string;
  subtitle?: string;
  showReadingMode?: boolean;
}

const PresetThumbnail: React.FC<{
  presetId: EditorialLayoutPresetId;
  active: boolean;
}> = ({ presetId, active }) => {
  const ink = active ? 'bg-nous-text' : 'bg-nous-subtle/60';
  const plate = active
    ? 'bg-[#109E6C]/25 border-[#109E6C]'
    : 'bg-nous-border/45 border-nous-border';

  if (presetId === 'asymmetric-monograph') {
    return (
      <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 grid grid-cols-12 gap-1.5">
        <div className={`col-span-7 border ${plate}`} />
        <div className="col-span-5 flex flex-col justify-between py-0.5">
          <div className={`h-1.5 w-5/6 ${ink}`} />
          <div className="space-y-1">
            <div className="h-1 w-full bg-nous-subtle/40" />
            <div className="h-1 w-4/5 bg-nous-subtle/40" />
            <div className="h-1 w-3/4 bg-nous-subtle/35" />
          </div>
        </div>
      </div>
    );
  }

  if (presetId === 'balanced-folio') {
    return (
      <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 grid grid-cols-12 gap-1.5">
        <div className={`col-span-6 border ${plate}`} />
        <div className="col-span-6 flex flex-col items-center justify-center gap-1">
          <div className={`h-1.5 w-4/5 ${ink}`} />
          <div className="h-1 w-full bg-nous-subtle/40" />
          <div className="h-1 w-5/6 bg-nous-subtle/35" />
        </div>
      </div>
    );
  }

  if (presetId === 'gallery-plate') {
    return (
      <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 flex flex-col gap-1">
        <div className={`flex-1 border ${plate}`} />
        <div className="flex items-center justify-between gap-2">
          <div className={`h-1.5 w-2/5 ${ink}`} />
          <div className="h-1 w-1/3 bg-nous-subtle/40" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-14 bg-nous-base border border-nous-border p-1.5 grid grid-cols-12 gap-1.5">
      <div className="col-span-8 flex flex-col justify-between py-0.5">
        <div className={`h-1.5 w-3/4 ${ink}`} />
        <div className="grid grid-cols-2 gap-1">
          <div className="space-y-1">
            <div className="h-1 w-full bg-nous-subtle/40" />
            <div className="h-1 w-5/6 bg-nous-subtle/35" />
          </div>
          <div className="space-y-1">
            <div className="h-1 w-full bg-nous-subtle/40" />
            <div className="h-1 w-4/5 bg-nous-subtle/35" />
          </div>
        </div>
      </div>
      <div className={`col-span-4 border ${plate}`} />
    </div>
  );
};

export const EditorialPresentationControl: React.FC<EditorialPresentationControlProps> = ({
  value,
  onChange,
  source = 'studio-override',
  compact = false,
  title = 'Editorial Presentation',
  subtitle = 'Calibrate optical typography scale, custom plate margins, spacing, and reading mode without regenerating copy.',
  showReadingMode = true,
}) => {
  const presentation = normalizeEditorialPresentation(value);
  const tokens = resolveEditorialPresentationTokens(presentation);
  const plateOne = tokens.getPlateGridSpans(0);
  const hapticsOn = tokens.hapticsEnabled;
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [savedPresets, setSavedPresets] = useState<CustomEditorialPreset[]>(() =>
    loadCustomEditorialPresets()
  );
  const [showFullControls, setShowFullControls] = useState(!compact);
  const [customPresetName, setCustomPresetName] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [expandedPresetId, setExpandedPresetId] = useState<EditorialLayoutPresetId | null>(null);
  const [expandedCustomPresetId, setExpandedCustomPresetId] = useState<string | null>(null);
  const [layoutSearchQuery, setLayoutSearchQuery] = useState('');
  const [customPresetSearchQuery, setCustomPresetSearchQuery] = useState('');
  const [layoutResonanceTags, setLayoutResonanceTags] = useState<TailorResonanceTagId[]>([]);
  const [customResonanceTags, setCustomResonanceTags] = useState<TailorResonanceTagId[]>([]);
  const [layoutCategory, setLayoutCategory] = useState<TailorCardCategory>('all');
  const [customCategory, setCustomCategory] = useState<TailorCardCategory>('all');
  const [layoutSelectedFacets, setLayoutSelectedFacets] = useState<string[]>([]);
  const [layoutSelectedExportIds, setLayoutSelectedExportIds] = useState<string[]>([]);
  const [customSelectedExportIds, setCustomSelectedExportIds] = useState<string[]>([]);
  const [customSelectedFacets, setCustomSelectedFacets] = useState<string[]>([]);
  const [layoutFacetMatchMode, setLayoutFacetMatchMode] = useState<TailorFacetMatchMode>('any');
  const [customFacetMatchMode, setCustomFacetMatchMode] = useState<TailorFacetMatchMode>('any');
  const layoutOrderStorageKey = `mimi_tailor_layout_preset_order_${source}`;
  const customOrderStorageKey = `mimi_tailor_custom_preset_order_${source}`;
  const [layoutPresetOrder, setLayoutPresetOrder] = useState<string[]>(() =>
    loadTailorGridOrder(layoutOrderStorageKey)
  );
  const [layoutSortMode, setLayoutSortMode] = useState<TailorGridSortMode>(() =>
    loadTailorGridOrder(layoutOrderStorageKey).length > 0 ? 'custom' : 'default'
  );
  const [customPresetOrder, setCustomPresetOrder] = useState<string[]>(() =>
    loadTailorGridOrder(customOrderStorageKey)
  );
  const [customSortMode, setCustomSortMode] = useState<TailorGridSortMode>(() =>
    loadTailorGridOrder(customOrderStorageKey).length > 0 ? 'custom' : 'default'
  );
  const [draggedLayoutPresetId, setDraggedLayoutPresetId] = useState<EditorialLayoutPresetId | null>(null);
  const [dragOverLayoutPresetId, setDragOverLayoutPresetId] = useState<EditorialLayoutPresetId | null>(null);
  const [draggedCustomPresetId, setDraggedCustomPresetId] = useState<string | null>(null);
  const [dragOverCustomPresetId, setDragOverCustomPresetId] = useState<string | null>(null);

  const defaultLayoutPresetIds = ORDERED_EDITORIAL_PRESETS.map((p) => p.id);
  const orderedLayoutPresets = applyCardOrder(
    ORDERED_EDITORIAL_PRESETS,
    (p) => p.id,
    layoutPresetOrder
  );
  const orderedLayoutPresetIds = orderedLayoutPresets.map((p) => p.id);
  const isLayoutOrderCustom = hasCustomCardOrder(orderedLayoutPresetIds, defaultLayoutPresetIds);
  const commitLayoutPresetOrder = (nextIds: string[], mode: TailorGridSortMode) => {
    setLayoutPresetOrder(nextIds);
    setLayoutSortMode(mode);
    saveTailorGridOrder(layoutOrderStorageKey, nextIds);
  };
  const matchesLayoutPresetSearch = (preset: (typeof ORDERED_EDITORIAL_PRESETS)[number]) =>
    matchesTailorQuery(layoutSearchQuery, [
      preset.id,
      preset.name,
      preset.tagline,
      preset.defaults.spacing,
      preset.defaults.imageCadence,
      preset.defaults.typography.replace(/-/g, ' '),
      source,
    ]);
  const getLayoutPresetResonanceTags = (
    preset: (typeof ORDERED_EDITORIAL_PRESETS)[number]
  ): TailorResonanceTagId[] => {
    const explicitTags: TailorResonanceTagId[] = [];
    if (preset.id === 'gallery-plate') explicitTags.push('cinematic', 'minimal');
    if (preset.defaults.spacing === 'generous') explicitTags.push('minimal');
    return resolveResonanceTags({
      texts: [
        preset.id,
        preset.name,
        preset.tagline,
        preset.defaults.spacing,
        preset.defaults.imageCadence,
        preset.defaults.typography.replace(/-/g, ' '),
      ],
      explicitTags,
    });
  };
  const getCustomPresetResonanceTags = (
    preset: CustomEditorialPreset
  ): TailorResonanceTagId[] => {
    const summary = getCustomPresetFaceSummary(preset);
    const layoutName =
      EDITORIAL_LAYOUT_PRESETS[preset.presentation.preset]?.name || 'Monograph';
    const explicitTags: TailorResonanceTagId[] = [];
    if (preset.presentation.preset === 'gallery-plate') {
      explicitTags.push('cinematic', 'minimal');
    }
    return resolveResonanceTags({
      texts: [
        preset.name,
        preset.presentation.preset,
        layoutName,
        summary.pairSummary,
        summary.displayFace.name,
        summary.bodyFace.name,
        preset.presentation.marginPreset,
        preset.presentation.readingMode,
      ],
      explicitTags,
    });
  };

  const defaultCustomPresetIds = savedPresets.map((p) => p.id);
  const orderedSavedPresets = applyCardOrder(savedPresets, (p) => p.id, customPresetOrder);
  const orderedCustomPresetIds = orderedSavedPresets.map((p) => p.id);
  const isCustomOrderCustom = hasCustomCardOrder(orderedCustomPresetIds, defaultCustomPresetIds);
  const commitCustomPresetOrder = (nextIds: string[], mode: TailorGridSortMode) => {
    setCustomPresetOrder(nextIds);
    setCustomSortMode(mode);
    saveTailorGridOrder(customOrderStorageKey, nextIds);
  };

  const getCustomPresetFacets = (preset: CustomEditorialPreset) => {
    const summary = getCustomPresetFaceSummary(preset);
    const layoutName =
      EDITORIAL_LAYOUT_PRESETS[preset.presentation.preset]?.name || 'Monograph';
    const scale = preset.presentation.opticalScale ?? 100;
    return {
      domains: [layoutName, preset.presentation.marginPreset || 'editorial'],
      lineages: [summary.displayFace.name, summary.bodyFace.name],
      traits: [
        preset.isFavorite ? 'Favorite' : 'Standard',
        scale === 100 ? '100% Scale' : 'Scaled',
      ],
    };
  };
  const customPresetFacetOptions = extractFacetOptions(
    orderedSavedPresets,
    getCustomPresetFacets
  );

  const filteredSavedPresets = orderedSavedPresets.filter((preset) => {
    const summary = getCustomPresetFaceSummary(preset);
    const layoutName =
      EDITORIAL_LAYOUT_PRESETS[preset.presentation.preset]?.name || 'Monograph';
    return (
      matchesResonanceTags(getCustomPresetResonanceTags(preset), customResonanceTags) &&
      matchesSelectedFacets(
        getCustomPresetFacets(preset),
        customSelectedFacets,
        customFacetMatchMode
      ) &&
      matchesTailorQuery(customPresetSearchQuery, [
        preset.name,
        layoutName,
        summary.pairSummary,
        summary.displayFace.name,
        summary.bodyFace.name,
        preset.presentation.marginPreset,
        preset.presentation.readingMode,
        source,
        `${preset.presentation.opticalScale ?? 100}%`,
      ])
    );
  });

  useEffect(() => {
    const syncPresets = () => setSavedPresets(loadCustomEditorialPresets());
    window.addEventListener(MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT, syncPresets);
    window.addEventListener('storage', syncPresets);
    return () => {
      window.removeEventListener(
        MIMI_CUSTOM_EDITORIAL_PRESETS_UPDATED_EVENT,
        syncPresets
      );
      window.removeEventListener('storage', syncPresets);
    };
  }, []);

  const activeCustomPreset = detectActiveCustomEditorialPreset(
    presentation,
    savedPresets
  );

  const updateField = <K extends keyof EditorialPresentation>(
    key: K,
    nextVal: EditorialPresentation[K],
    hapticCue: 'preset_select' | 'margin_tick' | 'ui_detent' | null = 'ui_detent'
  ) => {
    if (hapticCue) {
      triggerEditorialHaptic(hapticCue, { enabled: hapticsOn });
    }
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        [key]: nextVal,
        ...(key === 'typography'
          ? { fontPairing: undefined, customFontPairing: undefined }
          : {}),
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const selectPreset = (presetId: EditorialLayoutPresetId) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      applyEditorialPreset(presetId, {
        source,
        preserveReadingMode: presentation.readingMode,
        preserveHapticsEnabled: hapticsOn,
      })
    );
  };

  const selectFontPairing = (pairingId: ZineFontPairingId) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...applyFontPairing(presentation, pairingId),
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const updateCustomFontFace = (
    role: 'displayFaceId' | 'bodyFaceId' | 'metaFaceId',
    faceId: ZineEditorialFontFaceId
  ) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...applyCustomFontPairing(presentation, {
          displayFaceId:
            role === 'displayFaceId' ? faceId : tokens.fonts.displayFaceId,
          bodyFaceId: role === 'bodyFaceId' ? faceId : tokens.fonts.bodyFaceId,
          metaFaceId: role === 'metaFaceId' ? faceId : tokens.fonts.metaFaceId,
        }),
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const handleSaveCustomPreset = (event?: React.FormEvent) => {
    if (event) event.preventDefault();
    const { preset, presets } = saveCustomEditorialPreset({
      name: customPresetName.trim() || suggestCustomPresetName(presentation),
      presentation,
      isFavorite: true,
    });
    setSavedPresets(presets);
    setCustomPresetName('');
    setSavedNotice(preset.name);
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      applyCustomEditorialPreset(presentation, preset, {
        source,
        preserveReadingMode: false,
      })
    );
    window.setTimeout(() => {
      setSavedNotice((prev) => (prev === preset.name ? null : prev));
    }, 2400);
  };

  const handleApplySavedCustomPreset = (preset: CustomEditorialPreset) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      applyCustomEditorialPreset(presentation, preset, {
        source,
        preserveReadingMode: false,
      })
    );
  };

  const handleToggleFavoritePreset = (
    event: React.MouseEvent,
    presetId: string
  ) => {
    event.stopPropagation();
    triggerEditorialHaptic('margin_tick', { enabled: hapticsOn });
    setSavedPresets(toggleFavoriteCustomEditorialPreset(presetId));
  };

  const handleDeleteSavedPreset = (
    event: React.MouseEvent,
    presetId: string
  ) => {
    event.stopPropagation();
    triggerEditorialHaptic('margin_tick', { enabled: hapticsOn });
    setSavedPresets(deleteCustomEditorialPreset(presetId));
  };

  const applyMarginPreset = (presetId: Exclude<EditorialMarginPreset, 'custom'>) => {
    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        marginPreset: presetId,
        customMargins: { ...EDITORIAL_MARGIN_PRESETS[presetId].margins },
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const updateCustomMarginField = <K extends keyof EditorialCustomMargins>(
    field: K,
    nextVal: number
  ) => {
    triggerEditorialHaptic('margin_tick', { enabled: hapticsOn });
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        marginPreset: 'custom',
        customMargins: {
          ...tokens.margins,
          [field]: nextVal,
        },
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  const handleToggleHaptics = () => {
    const next = !hapticsOn;
    saveEditorialHapticsPreference(next);
    if (next) {
      triggerEditorialHaptic('plate_settle', { enabled: true });
    }
    onChange(
      normalizeEditorialPresentation({
        ...presentation,
        hapticsEnabled: next,
        source,
        updatedAt: new Date().toISOString(),
      })
    );
  };

  if (!showFullControls) {
    return (
      <div
        data-testid="editorial-presentation-control"
        className="space-y-4 text-nous-text"
      >
        {/* Header row: Reading Mode toggle only */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-subtle block">
              {title}
            </span>
            {subtitle && (
              <p className="font-sans text-xs text-nous-subtle leading-snug max-w-xl">
                {subtitle}
              </p>
            )}
          </div>

          {showReadingMode && (
            <div
              role="group"
              aria-label="Reading Mode"
              className="inline-flex shrink-0 rounded-lg border border-nous-border bg-nous-base p-0.5"
            >
              {(
                [
                  { id: 'scroll' as EditorialReadingMode, label: 'Scroll', Icon: ScrollText },
                  { id: 'spread' as EditorialReadingMode, label: 'Spread', Icon: BookOpen },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = presentation.readingMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-testid={`reading-mode-${id}`}
                    onClick={() => updateField('readingMode', id, 'preset_select')}
                    className={`px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-nous-surface text-nous-text shadow-xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Icon size={12} className="shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Clean 4-preset grid — no search/filter/sort clutter */}
        <div
          data-testid="editorial-preset-grid"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          {ORDERED_EDITORIAL_PRESETS.map((preset) => {
            const active = presentation.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`layout-preset-${preset.id}`}
                aria-pressed={active}
                onClick={() => selectPreset(preset.id)}
                className={`text-left rounded-xl border p-2.5 space-y-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#0D7A53] bg-[#0D7A53]/6'
                    : 'border-nous-border/80 bg-nous-base/60 hover:border-nous-text/40'
                }`}
              >
                <PresetThumbnail presetId={preset.id} active={active} />
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-medium text-nous-text truncate">
                    {preset.name}
                  </span>
                  {active && <Check size={12} className="text-[#0D7A53] shrink-0" />}
                </div>
              </button>
            );
          })}
        </div>

        {/* Compact row: Font pairing, Spacing, Image Cadence */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="block space-y-1">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle block">
              Type Pairing
            </span>
            <select
              aria-label="Editorial Font Pairing"
              data-testid="editorial-font-pairing-select"
              value={tokens.fonts.pairingId}
              onChange={(e) => selectFontPairing(e.target.value as ZineFontPairingId)}
              className="w-full h-9 px-2.5 rounded-lg border border-nous-border/80 bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
            >
              {ZINE_FONT_PAIRING_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.displayName} + {p.bodyName})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle block">
              Spacing
            </span>
            <select
              aria-label="Editorial Spacing"
              value={presentation.spacing}
              onChange={(e) =>
                updateField('spacing', e.target.value as EditorialSpacingMode, 'preset_select')
              }
              className="w-full h-9 px-2.5 rounded-lg border border-nous-border/80 bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
            >
              <option value="generous">Generous</option>
              <option value="balanced">Balanced</option>
              <option value="compact">Compact</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle block">
              Image Cadence
            </span>
            <select
              aria-label="Editorial Image Cadence"
              value={presentation.imageCadence}
              onChange={(e) =>
                updateField('imageCadence', e.target.value as EditorialImageCadence, 'preset_select')
              }
              className="w-full h-9 px-2.5 rounded-lg border border-nous-border/80 bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
            >
              <option value="cinematic-alternating">Alternating</option>
              <option value="paired-spread">Paired Spread</option>
              <option value="plate-led">Plate-Led</option>
              <option value="essay-led">Essay-Led</option>
            </select>
          </label>
        </div>

        {/* Two concise sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <label className="block space-y-1">
            <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
              <span>Asymmetry ↔ Symmetry</span>
              <span className="text-nous-text tabular-nums">{presentation.symmetry}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={presentation.symmetry}
              aria-label="Editorial Symmetry"
              onChange={(e) => updateField('symmetry', Number(e.target.value), 'margin_tick')}
              className="w-full accent-[#141413] dark:accent-white cursor-pointer"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
              <span>Image-to-Text</span>
              <span className="text-nous-text tabular-nums">{presentation.imageToTextRatio}%</span>
            </div>
            <input
              type="range"
              min={25}
              max={80}
              value={presentation.imageToTextRatio}
              aria-label="Image to Text Ratio"
              onChange={(e) =>
                updateField('imageToTextRatio', Number(e.target.value), 'margin_tick')
              }
              className="w-full accent-[#109E6C] cursor-pointer"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <span className="font-mono text-[9.5px] text-nous-subtle truncate">
            {tokens.fonts.pairing.displayName} + {tokens.fonts.pairing.bodyName} · {tokens.optical.scalePct}% · {tokens.margins.inlinePx}px margin
          </span>
          <button
            type="button"
            data-testid="editorial-expand-advanced-btn"
            onClick={() => setShowFullControls(true)}
            className="text-xs text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>More options</span>
            <ChevronDown size={13} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="editorial-presentation-control"
      className={`rounded-xl border border-nous-border bg-nous-surface text-nous-text ${
        compact ? 'p-4 sm:p-5 space-y-5' : 'p-5 sm:p-6 space-y-5'
      }`}
    >
      {compact && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowFullControls(false)}
            className="text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
          >
            Back to concise view
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-nous-border/70 pb-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
            <LayoutGrid size={12} className="shrink-0" />
            <span className="truncate">{title}</span>
          </div>
          <p className="font-sans text-xs text-nous-subtle mt-1 max-w-xl leading-relaxed">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="editorial-haptics-toggle"
            onClick={handleToggleHaptics}
            aria-pressed={hapticsOn}
            title="Toggle subtle tactile haptics during page turns and margin adjustments"
            className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
              hapticsOn
                ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
            }`}
          >
            <Vibrate size={11} className="shrink-0" />
            <span>Haptics {hapticsOn ? 'On' : 'Off'}</span>
          </button>

          {showReadingMode && (
            <div
              role="group"
              aria-label="Reading Mode"
              className="inline-flex shrink-0 border border-nous-border bg-nous-base"
            >
              {(
                [
                  {
                    id: 'scroll' as EditorialReadingMode,
                    label: 'Scroll',
                    title: 'Continuous vertical editorial scroll across all plates',
                    Icon: ScrollText,
                  },
                  {
                    id: 'spread' as EditorialReadingMode,
                    label: 'Spread / Lightbox',
                    title: 'Single-plate exhibition lightbox viewer with Prev/Next spread navigation',
                    Icon: BookOpen,
                  },
                ] as const
              ).map(({ id, label, title: modeTitle, Icon }) => {
                const active = presentation.readingMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    title={modeTitle}
                    data-testid={`reading-mode-${id}`}
                    onClick={() => updateField('readingMode', id, 'preset_select')}
                    className={`relative px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'text-nous-base font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`editorial-reading-mode-pill-${source}`}
                        aria-hidden="true"
                        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                        className="absolute inset-0 bg-nous-text"
                      />
                    )}
                    <Icon size={12} className="relative z-10 shrink-0" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Visual Preset Cards — 2x2 in Tailor/Studio compact panels, 4-up in full-width reader drawer */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {(() => {
          const facetMatchedLayoutPresets = orderedLayoutPresets.filter(
            (preset) =>
              matchesLayoutPresetSearch(preset) &&
              matchesResonanceTags(getLayoutPresetResonanceTags(preset), layoutResonanceTags) &&
              matchesSelectedFacets(
                {
                  domains: [preset.defaults.spacing, preset.defaults.imageCadence],
                  lineages: [preset.defaults.typography.replace(/-/g, ' ')],
                  traits: [
                    preset.id === 'gallery-plate' ? 'Full-Bleed' : 'Structured Grid',
                    preset.defaults.spacing === 'generous' ? 'Expansive' : 'Editorial Density',
                  ],
                },
                layoutSelectedFacets,
                layoutFacetMatchMode
              )
          );
          return (
            <TailorCategoryFilterPills
              value={layoutCategory}
              onChange={setLayoutCategory}
              counts={{
                all: facetMatchedLayoutPresets.length,
                active: facetMatchedLayoutPresets.filter((p) => presentation.preset === p.id).length,
                archived: facetMatchedLayoutPresets.filter((p) => presentation.preset !== p.id).length,
                calibration: facetMatchedLayoutPresets.filter((p) => p.id !== 'gallery-plate').length,
              }}
              layoutGroupId={`editorial-preset-category-${source}`}
              labels={{ active: 'Active', calibration: 'Calibrated', archived: 'Reference' }}
              ariaLabel="Filter layout presets by role type"
              testId={`editorial-preset-category-pills-${source}`}
              compact
            />
          );
        })()}
        <TailorGridSortBar
          testId={`editorial-preset-sort-${source}`}
          compact
          activeSort={isLayoutOrderCustom ? layoutSortMode : 'default'}
          hasCustomOrder={isLayoutOrderCustom}
          onSortResonance={(explicitDir) => {
            const nextDir =
              explicitDir ||
              (isLayoutOrderCustom && layoutSortMode === 'resonance_desc' ? 'asc' : 'desc');
            commitLayoutPresetOrder(
              sortCardIdsByScore(
                ORDERED_EDITORIAL_PRESETS,
                (p) => p.id,
                (p) => scoreEditorialLayoutPresetResonance(p.id, p.defaults, presentation),
                nextDir,
                (p) => p.name
              ),
              nextDir === 'desc' ? 'resonance_desc' : 'resonance_asc'
            );
          }}
          onSortDate={(explicitDir) => {
            const nextDir =
              explicitDir ||
              (isLayoutOrderCustom && layoutSortMode === 'date_desc' ? 'asc' : 'desc');
            commitLayoutPresetOrder(
              sortCardIdsByDate(
                ORDERED_EDITORIAL_PRESETS,
                (p) => p.id,
                (p) => (presentation.preset === p.id ? presentation.updatedAt : 0),
                nextDir,
                (p) => p.name
              ),
              nextDir === 'desc' ? 'date_desc' : 'date_asc'
            );
          }}
          onSortTouchpoints={() => {
            const nextDir =
              isLayoutOrderCustom && layoutSortMode === 'touchpoints_desc'
                ? 'asc'
                : 'desc';
            commitLayoutPresetOrder(
              sortCardIdsByTouchpoints(
                ORDERED_EDITORIAL_PRESETS,
                (p) => p.id,
                (p) => {
                  const previewTokens = resolveEditorialPresentationTokens(
                    applyEditorialPreset(p.id, {
                      source,
                      preserveReadingMode: presentation.readingMode,
                      preserveHapticsEnabled: hapticsOn,
                    })
                  );
                  const gridOne = previewTokens.getPlateGridSpans(0);
                  return collectCardTouchpoints([
                    gridOne.isFullPlate
                      ? 'Full 12-column plate'
                      : `${gridOne.mediaSpan} / ${gridOne.proseSpan} column split`,
                    `${presentation.marginPreset || 'balanced'} margins`,
                    `${presentation.readingMode || 'continuous'} mode`,
                  ]).length;
                },
                nextDir,
                (p) => p.name
              ),
              nextDir === 'desc' ? 'touchpoints_desc' : 'touchpoints_asc'
            );
          }}
          onSortAsc={() =>
            commitLayoutPresetOrder(
              sortCardIdsByLabel(
                ORDERED_EDITORIAL_PRESETS,
                (p) => p.id,
                (p) => p.name,
                'asc'
              ),
              'alpha_asc'
            )
          }
          onSortDesc={() =>
            commitLayoutPresetOrder(
              sortCardIdsByLabel(
                ORDERED_EDITORIAL_PRESETS,
                (p) => p.id,
                (p) => p.name,
                'desc'
              ),
              'alpha_desc'
            )
          }
          onResetOrder={() => commitLayoutPresetOrder([], 'default')}
        />
      </div>
      {(() => {
        const getLayoutPresetFacets = (preset: (typeof ORDERED_EDITORIAL_PRESETS)[number]) => ({
          domains: [preset.defaults.spacing, preset.defaults.imageCadence],
          lineages: [preset.defaults.typography.replace(/-/g, ' ')],
          traits: [
            preset.id === 'gallery-plate' ? 'Full-Bleed' : 'Structured Grid',
            preset.defaults.spacing === 'generous' ? 'Expansive' : 'Editorial Density',
          ],
        });
        const layoutFacetOptions = extractFacetOptions(
          orderedLayoutPresets,
          getLayoutPresetFacets
        );
        const layoutResonanceTagCounts = countResonanceTags(
          orderedLayoutPresets.filter((p) => matchesLayoutPresetSearch(p)),
          getLayoutPresetResonanceTags,
          layoutResonanceTags
        );
        const visibleLayoutPresets = orderedLayoutPresets.filter((preset) => {
          if (layoutCategory === 'active' && presentation.preset !== preset.id) return false;
          if (layoutCategory === 'archived' && presentation.preset === preset.id) return false;
          if (layoutCategory === 'calibration' && preset.id === 'gallery-plate') return false;
          return (
            matchesLayoutPresetSearch(preset) &&
            matchesResonanceTags(getLayoutPresetResonanceTags(preset), layoutResonanceTags) &&
            matchesSelectedFacets(
              getLayoutPresetFacets(preset),
              layoutSelectedFacets,
              layoutFacetMatchMode
            )
          );
        });
        const layoutExportRecords: TailorExportProfileRecord[] = visibleLayoutPresets.map(
          (preset) => ({
            id: preset.id,
            kind: 'Layout Preset',
            title: preset.name,
            handleOrOwner: source,
            status: presentation.preset === preset.id ? 'active' : 'preset',
            resonanceScore: scoreEditorialLayoutPresetResonance(
              preset.id,
              preset.defaults,
              presentation
            ),
            resonanceTags: getLayoutPresetResonanceTags(preset).map(
              (t) => t.charAt(0).toUpperCase() + t.slice(1)
            ),
            touchpoints: [
              preset.defaults.spacing,
              preset.defaults.imageCadence,
              preset.defaults.typography.replace(/-/g, ' '),
            ],
            summary: preset.tagline,
            updatedAt: presentation.preset === preset.id ? presentation.updatedAt : undefined,
          })
        );
        return (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <TailorGridSearchInput
                value={layoutSearchQuery}
                onChange={setLayoutSearchQuery}
                placeholder="Search layout presets by @handle, typography, cadence, or keyword..."
                ariaLabel="Search layout presets"
                matchCount={visibleLayoutPresets.length}
                totalCount={orderedLayoutPresets.length}
                testId={`editorial-preset-search-${source}`}
                compact
                className="flex-1 sm:max-w-md"
              />
              <TailorExportMenu
                collectionTitle="Editorial Layout Presets"
                collectionSlug={`editorial-layout-presets-${source}`}
                records={layoutExportRecords}
                selectedIds={layoutSelectedExportIds}
                onSelectAll={() =>
                  setLayoutSelectedExportIds(visibleLayoutPresets.map((p) => p.id))
                }
                onClearSelection={() => setLayoutSelectedExportIds([])}
                getMetaKey={(r) => `layout-preset-actions-${r.id}`}
                sortMode={isLayoutOrderCustom ? layoutSortMode : 'default'}
                testId={`editorial-preset-export-${source}`}
                compact
              />
            </div>
            <TailorResonanceTagBar
              tags={layoutResonanceTagCounts}
              selectedTags={layoutResonanceTags}
              totalCount={orderedLayoutPresets.filter((p) => matchesLayoutPresetSearch(p)).length}
              onToggle={(tag) =>
                setLayoutResonanceTags((prev) => toggleResonanceTag(prev, tag))
              }
              onClear={() => setLayoutResonanceTags([])}
              layoutGroupId={`editorial-preset-resonance-tags-${source}`}
              ariaLabel="Filter layout presets by resonance tag"
              testId={`editorial-preset-resonance-tags-${source}`}
              compact
            />
            <TailorMultiSelectFilterBar
              options={layoutFacetOptions}
              selectedIds={layoutSelectedFacets}
              onToggle={(id) =>
                setLayoutSelectedFacets((prev) => toggleFacetSelection(prev, id))
              }
              onClear={() => setLayoutSelectedFacets([])}
              matchMode={layoutFacetMatchMode}
              onMatchModeChange={setLayoutFacetMatchMode}
              ariaLabel="Filter layout presets by domain, lineage, or trait tags"
              testId={`editorial-preset-facet-bar-${source}`}
              compact
            />
            {visibleLayoutPresets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-nous-border bg-nous-surface/40 p-3 text-center space-y-1.5">
                <p className="font-serif italic text-xs text-nous-subtle">
                  {layoutSearchQuery.trim()
                    ? `No layout presets match “${layoutSearchQuery.trim()}”.`
                    : 'No layout presets match the active filter combination.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLayoutCategory('all');
                    setLayoutSearchQuery('');
                    setLayoutResonanceTags([]);
                    setLayoutSelectedFacets([]);
                  }}
                  className="px-2.5 py-1 rounded-full border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 cursor-pointer"
                >
                  Show All
                </button>
              </div>
            ) : (
      <LayoutGroup id={`editorial-preset-grid-${source}`}>
      <motion.div
        layout
        layoutDependency={visibleLayoutPresets.map((p) => p.id).join('|')}
        transition={prefersReducedMotion ? { duration: 0 } : TAILOR_LAYOUT_SPRING}
        data-testid="editorial-preset-grid"
        onPointerMove={handleTailorTiltPointerMove}
        onPointerLeave={handleTailorTiltPointerLeave}
        onPointerCancel={handleTailorTiltPointerLeave}
        className={`tailor-chamber-grid items-start pt-2 ${
          compact
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-4'
            : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-3 gap-y-4'
        }`}
      >
        {visibleLayoutPresets.map((preset, idx, visiblePresets) => {
          const active = presentation.preset === preset.id;
          const isDragging = draggedLayoutPresetId === preset.id;
          const isDropTarget =
            dragOverLayoutPresetId === preset.id && draggedLayoutPresetId !== preset.id;
          const layoutResonanceScore = scoreEditorialLayoutPresetResonance(
            preset.id,
            preset.defaults,
            presentation
          );
          return (
            <motion.div
              key={preset.id}
              layout="position"
              layoutDependency={visibleLayoutPresets.map((p) => p.id).join('|')}
              initial={false}
              animate={{
                opacity: isDragging ? 0.55 : 1,
                y: 0,
                scale: 1,
                zIndex: isDragging ? 30 : 0,
                ...(prefersReducedMotion ? {} : { boxShadow: TAILOR_CARD_REST_SHADOW }),
              }}
              whileHover={prefersReducedMotion || isDragging ? undefined : TAILOR_CARD_HOVER}
              whileTap={prefersReducedMotion || isDragging ? undefined : TAILOR_CARD_TAP}
              transition={prefersReducedMotion ? { duration: 0 } : TAILOR_REORDER_TRANSITION}
              data-testid={`layout-preset-${preset.id}`}
              data-drop-target={isDropTarget ? 'true' : 'false'}
              className={`tailor-luminous-card relative will-change-transform min-w-0 ${
                isDragging ? 'z-30' : ''
              }`}
            >
              <TailorCardSelectCheckbox
                selected={layoutSelectedExportIds.includes(preset.id)}
                label={preset.name}
                onToggle={() =>
                  setLayoutSelectedExportIds((prev) => toggleSelectedCardId(prev, preset.id))
                }
                testId={`layout-preset-select-${preset.id}`}
              />
              <TailorResonanceBadge
                score={layoutResonanceScore}
                testId={`layout-preset-resonance-${preset.id}`}
                bookmarkKey={`layout-preset-actions-${preset.id}`}
                bookmarkLabel={preset.name}
                bookmarkTestId={`layout-preset-favorite-${preset.id}`}
              />
              <div
                draggable
                role="button"
                tabIndex={0}
                aria-expanded={expandedPresetId === preset.id}
                onDragStart={(e) => {
                  setDraggedLayoutPresetId(preset.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', preset.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverLayoutPresetId !== preset.id) {
                    setDragOverLayoutPresetId(preset.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverLayoutPresetId === preset.id) {
                    setDragOverLayoutPresetId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId =
                    draggedLayoutPresetId || (e.dataTransfer.getData('text/plain') as EditorialLayoutPresetId);
                  if (sourceId && sourceId !== preset.id) {
                    commitLayoutPresetOrder(
                      moveCardById(orderedLayoutPresetIds, sourceId, preset.id),
                      'custom'
                    );
                  }
                  setDraggedLayoutPresetId(null);
                  setDragOverLayoutPresetId(null);
                }}
                onDragEnd={() => {
                  setDraggedLayoutPresetId(null);
                  setDragOverLayoutPresetId(null);
                }}
                onClick={() => {
                  triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
                  onChange(
                    applyEditorialPreset(preset.id, {
                      source,
                      preserveReadingMode: presentation.readingMode,
                      preserveHapticsEnabled: hapticsOn,
                    })
                  );
                  setExpandedPresetId((prev) => (prev === preset.id ? null : preset.id));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
                    onChange(
                      applyEditorialPreset(preset.id, {
                        source,
                        preserveReadingMode: presentation.readingMode,
                        preserveHapticsEnabled: hapticsOn,
                      })
                    );
                    setExpandedPresetId((prev) => (prev === preset.id ? null : preset.id));
                  }
                }}
                className={`relative h-full w-full min-w-0 text-left p-3.5 border transition-[border-color,background-color] duration-200 cursor-pointer space-y-2.5 overflow-hidden ${
                  isDropTarget
                    ? 'border-[#109E6C] ring-2 ring-[#109E6C]/50 bg-[#E6F7F0]/50 dark:bg-emerald-950/35'
                    : active
                    ? 'border-transparent bg-nous-base shadow-xs'
                    : 'border-nous-border bg-nous-base/65 hover:border-nous-subtle'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`editorial-preset-active-ring-${source}`}
                    aria-hidden="true"
                    transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                    className="pointer-events-none absolute inset-0 border border-nous-text ring-1 ring-inset ring-[#109E6C]/35 bg-nous-base"
                  />
                )}
                <div className="relative z-10 space-y-2.5">
                  <PresetThumbnail presetId={preset.id} active={active} />
                {(() => {
                  const previewTokens = resolveEditorialPresentationTokens(
                    applyEditorialPreset(preset.id, {
                      source,
                      preserveReadingMode: presentation.readingMode,
                      preserveHapticsEnabled: hapticsOn,
                    })
                  );
                  const gridOne = previewTokens.getPlateGridSpans(0);
                  const mediaWeight = gridOne.isFullPlate
                    ? 100
                    : Math.round((gridOne.mediaSpan / 12) * 100);
                  const proseWeight = gridOne.isFullPlate
                    ? 40
                    : Math.round((gridOne.proseSpan / 12) * 100);
                  const layoutTouchpoints = collectCardTouchpoints([
                    gridOne.isFullPlate
                      ? 'Full 12-column plate'
                      : `${gridOne.mediaSpan} / ${gridOne.proseSpan} column split`,
                    `${presentation.marginPreset || 'balanced'} margins`,
                    `${presentation.readingMode || 'continuous'} mode`,
                  ]);
                  return (
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif italic text-[15px] text-nous-text leading-tight truncate">
                          {preset.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {active && (
                            <span className="font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] dark:text-emerald-400 font-semibold">
                              Active
                            </span>
                          )}
                          <TailorTouchpointBadge
                            touchpoints={layoutTouchpoints}
                            active={expandedPresetId === preset.id}
                            testId={`layout-preset-touchpoints-${preset.id}`}
                            onInspect={() =>
                              setExpandedPresetId((prev) =>
                                prev === preset.id ? null : preset.id
                              )
                            }
                          />
                          <TailorCardOrderControls
                            label={preset.name}
                            orientation="horizontal"
                            canMovePrev={idx > 0}
                            canMoveNext={idx < visiblePresets.length - 1}
                            testIdPrefix={`layout-preset-move-${preset.id}`}
                            onMovePrev={() => {
                              const prevItem = visiblePresets[idx - 1];
                              if (prevItem) {
                                commitLayoutPresetOrder(
                                  moveCardById(orderedLayoutPresetIds, preset.id, prevItem.id),
                                  'custom'
                                );
                              }
                            }}
                            onMoveNext={() => {
                              const nextItem = visiblePresets[idx + 1];
                              if (nextItem) {
                                commitLayoutPresetOrder(
                                  moveCardById(orderedLayoutPresetIds, preset.id, nextItem.id),
                                  'custom'
                                );
                              }
                            }}
                          />
                          <ChevronDown
                            size={12}
                            className={`text-nous-subtle transition-transform duration-200 ${
                              expandedPresetId === preset.id ? 'rotate-180 text-[#0D7A53]' : ''
                            }`}
                          />
                        </div>
                      </div>
                      <TailorCardActionBar
                        profileName={preset.name}
                        testIdPrefix={`layout-preset-actions-${preset.id}`}
                        compact
                        onClone={() => {
                          const clonedName = buildClonedProfileName(
                            preset.name,
                            savedPresets.map((p) => p.name)
                          );
                          const { preset: saved, presets } = saveCustomEditorialPreset({
                            name: clonedName,
                            presentation: applyEditorialPreset(preset.id, {
                              source,
                              preserveReadingMode: presentation.readingMode,
                              preserveHapticsEnabled: hapticsOn,
                            }),
                            isFavorite: false,
                          });
                          setSavedPresets(presets);
                          setSavedNotice(saved.name);
                          triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
                          window.setTimeout(() => {
                            setSavedNotice((prev) => (prev === saved.name ? null : prev));
                          }, 2400);
                        }}
                        onExportDna={() => {
                          const resolvedPresentation = applyEditorialPreset(preset.id, {
                            source,
                            preserveReadingMode: presentation.readingMode,
                            preserveHapticsEnabled: hapticsOn,
                          });
                          const payload = buildProfileDnaPayload({
                            profileType: 'editorial_layout_preset',
                            id: preset.id,
                            name: preset.name,
                            summary: preset.tagline,
                            attributes: {
                              active,
                              spacing: preset.defaults.spacing,
                              imageCadence: preset.defaults.imageCadence,
                              typography: preset.defaults.typography,
                            },
                            dna: {
                              defaults: preset.defaults,
                              presentation: resolvedPresentation,
                              plateGridSpans: gridOne,
                            },
                          });
                          exportProfileDnaJson(payload);
                        }}
                      />
                      <p className="font-sans text-[11px] text-nous-subtle mt-1 leading-snug">
                        {preset.tagline}
                      </p>
                      <TailorCardAccordionDrawer
                        isOpen={expandedPresetId === preset.id}
                        drawerKey={`layout-preset-drawer-${preset.id}`}
                        testId={`layout-preset-drawer-${preset.id}`}
                        weights={[
                          { label: 'Plate Presence', value: mediaWeight },
                          { label: 'Prose Balance', value: proseWeight },
                          {
                            label: 'Optical Scale',
                            value: Math.min(100, Math.round((presentation.opticalScale ?? 100) * 0.8)),
                          },
                        ]}
                        toneTags={[
                          preset.defaults.spacing,
                          preset.defaults.imageCadence,
                          previewTokens.fonts.label,
                        ]}
                        touchpoints={layoutTouchpoints}
                      />
                    </div>
                  );
                })()}
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
      </LayoutGroup>
            )}
          </>
        );
      })()}



      {/* Curated Editorial Font Pairing Selector */}
      <div
        data-testid="editorial-font-pairing-panel"
        className="pt-3.5 border-t border-nous-border/70 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle flex items-center gap-1.5">
            <Type size={11} className="shrink-0 text-[#0D7A53] dark:text-emerald-400" />
            <span>Editorial Font Pairing</span>
          </span>
          <span className="font-mono text-[10px] text-nous-text truncate">
            {tokens.fonts.pairing.label} · {tokens.fonts.pairing.pairSummary}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Editorial Font Pairings"
          className={
            compact
              ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
          }
        >
          {ZINE_FONT_PAIRING_OPTIONS.map((pairing) => {
            const active =
              !presentation.customFontPairing && tokens.fonts.pairingId === pairing.id;
            return (
              <button
                key={pairing.id}
                type="button"
                role="radio"
                aria-checked={active}
                data-testid={`editorial-font-pairing-${pairing.id}`}
                onClick={() => selectFontPairing(pairing.id)}
                className={`min-w-0 text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                  active
                    ? 'border-[#109E6C] bg-nous-base ring-1 ring-[#109E6C]/35'
                    : 'border-nous-border bg-nous-base/65 hover:border-nous-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-nous-text truncate">
                    {pairing.label}
                  </span>
                  <span
                    className={`font-mono text-[8.5px] uppercase tracking-wider shrink-0 ${
                      active
                        ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                        : 'text-nous-subtle'
                    }`}
                  >
                    {active ? 'Active' : pairing.categoryLabel}
                  </span>
                </div>

                <div
                  style={{ fontFamily: pairing.headingFont }}
                  className={`${pairing.headingClass} text-[15px] text-nous-text leading-tight truncate`}
                >
                  Silence Framed in Margin
                </div>
                <p
                  style={{ fontFamily: pairing.bodyFont }}
                  className={`${pairing.bodyClass} text-[11.5px] text-nous-subtle leading-snug truncate`}
                >
                  {pairing.displayName} + {pairing.bodyName}
                </p>
              </button>
            );
          })}
        </div>

        {/* Mix-and-Match Font Combination & Save Custom Editorial Preset */}
        <div
          data-testid="custom-editorial-preset-studio"
          className="rounded-xl border border-nous-border bg-nous-base p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
              Custom Combination &amp; Saved Presets
            </span>
            <span className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-400">
              {savedPresets.length === 0
                ? 'Mix faces & save your favorites'
                : `${savedPresets.length} saved preset${savedPresets.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {/* Mix-and-Match Display / Body / Caption Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block min-w-0 space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-nous-subtle block truncate">
                Display Headline
              </span>
              <select
                aria-label="Custom Display Headline Font"
                data-testid="custom-mix-display-select"
                value={tokens.fonts.displayFaceId}
                onChange={(e) =>
                  updateCustomFontFace(
                    'displayFaceId',
                    e.target.value as ZineEditorialFontFaceId
                  )
                }
                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface/70 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                {ZINE_EDITORIAL_FONT_FACES.map((face) => (
                  <option key={face.id} value={face.id}>
                    {face.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0 space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-nous-subtle block truncate">
                Body Copy
              </span>
              <select
                aria-label="Custom Body Copy Font"
                data-testid="custom-mix-body-select"
                value={tokens.fonts.bodyFaceId}
                onChange={(e) =>
                  updateCustomFontFace(
                    'bodyFaceId',
                    e.target.value as ZineEditorialFontFaceId
                  )
                }
                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface/70 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                {ZINE_EDITORIAL_FONT_FACES.map((face) => (
                  <option key={face.id} value={face.id}>
                    {face.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block min-w-0 space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.15em] text-nous-subtle block truncate">
                Captions &amp; Meta
              </span>
              <select
                aria-label="Custom Captions and Meta Font"
                data-testid="custom-mix-meta-select"
                value={tokens.fonts.metaFaceId}
                onChange={(e) =>
                  updateCustomFontFace(
                    'metaFaceId',
                    e.target.value as ZineEditorialFontFaceId
                  )
                }
                className="w-full min-w-0 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-surface/70 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                {ZINE_EDITORIAL_FONT_FACES.map((face) => (
                  <option key={face.id} value={face.id}>
                    {face.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Save Current Combination as Custom Editorial Preset */}
          <form
            onSubmit={handleSaveCustomPreset}
            data-testid="editorial-save-custom-preset-form"
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={customPresetName}
              onChange={(e) => setCustomPresetName(e.target.value)}
              placeholder={`Name preset (e.g. ${suggestCustomPresetName(presentation)})`}
              maxLength={64}
              aria-label="Name for custom editorial preset"
              data-testid="editorial-custom-preset-name-input"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-nous-border bg-nous-surface/60 font-sans text-xs text-nous-text placeholder:text-nous-subtle/75 focus:outline-none focus:border-[#109E6C]"
            />
            <button
              type="submit"
              data-testid="editorial-save-custom-preset-btn"
              className="px-3.5 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#0A6444] text-white font-mono text-[10px] uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <BookmarkPlus size={12} className="shrink-0" />
              <span>Save Editorial Preset</span>
            </button>
          </form>

          {savedNotice && (
            <div
              role="status"
              data-testid="editorial-custom-preset-saved-notice"
              className="px-2.5 py-1.5 rounded-lg bg-[#109E6C]/12 border border-[#109E6C]/35 font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-300 flex items-center gap-1.5"
            >
              <Check size={11} className="shrink-0" />
              <span className="truncate">
                Saved “{savedNotice}” — available across Studio &amp; Reader
              </span>
            </div>
          )}

          {/* Saved Custom Editorial Presets Library */}
          {savedPresets.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-nous-border/70">
              <TailorCategoryFilterPills
                value={customCategory}
                onChange={setCustomCategory}
                counts={{
                  all: filteredSavedPresets.length,
                  active: filteredSavedPresets.filter((p) => activeCustomPreset?.id === p.id).length,
                  archived: filteredSavedPresets.filter(
                    (p) => activeCustomPreset?.id !== p.id && !p.isFavorite
                  ).length,
                  calibration: filteredSavedPresets.filter(
                    (p) => Boolean(p.isFavorite || (p.presentation.opticalScale ?? 100) !== 100)
                  ).length,
                }}
                layoutGroupId={`editorial-saved-category-${source}`}
                labels={{ active: 'Active', calibration: 'Curated', archived: 'Stored' }}
                ariaLabel="Filter saved presets by role type"
                testId={`editorial-saved-category-pills-${source}`}
                compact
              />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <TailorGridSearchInput
                  value={customPresetSearchQuery}
                  onChange={setCustomPresetSearchQuery}
                  placeholder="Filter saved presets by @handle, name, font, or layout..."
                  ariaLabel="Search saved editorial presets"
                  matchCount={
                    filteredSavedPresets.filter((p) => {
                      if (customCategory === 'all') return true;
                      if (customCategory === 'active') return activeCustomPreset?.id === p.id;
                      if (customCategory === 'archived') {
                        return activeCustomPreset?.id !== p.id && !p.isFavorite;
                      }
                      return Boolean(p.isFavorite || (p.presentation.opticalScale ?? 100) !== 100);
                    }).length
                  }
                  totalCount={savedPresets.length}
                  testId={`editorial-saved-preset-search-${source}`}
                  compact
                  className="flex-1"
                />
                {savedPresets.length > 1 && (
                  <TailorGridSortBar
                    testId={`editorial-saved-preset-sort-${source}`}
                    compact
                    activeSort={isCustomOrderCustom ? customSortMode : 'default'}
                    hasCustomOrder={isCustomOrderCustom}
                    onSortTouchpoints={() => {
                      const nextDir =
                        isCustomOrderCustom && customSortMode === 'touchpoints_desc'
                          ? 'asc'
                          : 'desc';
                      commitCustomPresetOrder(
                        sortCardIdsByTouchpoints(
                          savedPresets,
                          (p) => p.id,
                          (p) => {
                            const summary = getCustomPresetFaceSummary(p);
                            const layoutShort =
                              EDITORIAL_LAYOUT_PRESETS[p.presentation.preset]?.name ||
                              'Monograph';
                            return collectCardTouchpoints([
                              `Display: ${summary.displayFace.name}`,
                              `Body: ${summary.bodyFace.name}`,
                              `Layout: ${layoutShort}`,
                            ]).length;
                          },
                          nextDir,
                          (p) => p.name
                        ),
                        nextDir === 'desc' ? 'touchpoints_desc' : 'touchpoints_asc'
                      );
                    }}
                    onSortResonance={(explicitDir) => {
                      const nextDir =
                        explicitDir ||
                        (isCustomOrderCustom && customSortMode === 'resonance_desc' ? 'asc' : 'desc');
                      commitCustomPresetOrder(
                        sortCardIdsByScore(
                          savedPresets,
                          (p) => p.id,
                          (p) =>
                            scoreCustomEditorialPresetResonance(
                              p.id,
                              p.presentation,
                              p.isFavorite,
                              activeCustomPreset?.id,
                              presentation
                            ),
                          nextDir,
                          (p) => p.name
                        ),
                        nextDir === 'desc' ? 'resonance_desc' : 'resonance_asc'
                      );
                    }}
                    onSortDate={(explicitDir) => {
                      const nextDir =
                        explicitDir ||
                        (isCustomOrderCustom && customSortMode === 'date_desc' ? 'asc' : 'desc');
                      commitCustomPresetOrder(
                        sortCardIdsByDate(
                          savedPresets,
                          (p) => p.id,
                          (p) => p.updatedAt || p.createdAt,
                          nextDir,
                          (p) => p.name
                        ),
                        nextDir === 'desc' ? 'date_desc' : 'date_asc'
                      );
                    }}
                    onSortAsc={() =>
                      commitCustomPresetOrder(
                        sortCardIdsByLabel(savedPresets, (p) => p.id, (p) => p.name, 'asc'),
                        'alpha_asc'
                      )
                    }
                    onSortDesc={() =>
                      commitCustomPresetOrder(
                        sortCardIdsByLabel(savedPresets, (p) => p.id, (p) => p.name, 'desc'),
                        'alpha_desc'
                      )
                    }
                    onResetOrder={() => commitCustomPresetOrder([], 'default')}
                  />
                )}
                <TailorExportMenu
                  collectionTitle="Saved Editorial Presets"
                  collectionSlug={`editorial-saved-presets-${source}`}
                  records={filteredSavedPresets
                    .filter((p) => {
                      if (customCategory === 'all') return true;
                      if (customCategory === 'active') return activeCustomPreset?.id === p.id;
                      if (customCategory === 'archived') {
                        return activeCustomPreset?.id !== p.id && !p.isFavorite;
                      }
                      return Boolean(p.isFavorite || (p.presentation.opticalScale ?? 100) !== 100);
                    })
                    .map((preset) => {
                      const summary = getCustomPresetFaceSummary(preset);
                      const layoutName =
                        EDITORIAL_LAYOUT_PRESETS[preset.presentation.preset]?.name || 'Monograph';
                      return {
                        id: preset.id,
                        kind: 'Saved Editorial Preset',
                        title: preset.name,
                        handleOrOwner: source,
                        status: activeCustomPreset?.id === preset.id ? 'active' : preset.isFavorite ? 'favorite' : 'saved',
                        resonanceScore: scoreCustomEditorialPresetResonance(
                          preset.id,
                          preset.presentation,
                          preset.isFavorite,
                          activeCustomPreset?.id,
                          presentation
                        ),
                        resonanceTags: getCustomPresetResonanceTags(preset).map(
                          (t) => t.charAt(0).toUpperCase() + t.slice(1)
                        ),
                        touchpoints: [layoutName, summary.pairSummary],
                        summary: `${layoutName} · ${summary.displayFace.name} / ${summary.bodyFace.name} (${preset.presentation.opticalScale ?? 100}% scale)`,
                        updatedAt: preset.updatedAt || preset.createdAt,
                      };
                    })}
                  selectedIds={customSelectedExportIds}
                  onSelectAll={() =>
                    setCustomSelectedExportIds(
                      filteredSavedPresets
                        .filter((p) => {
                          if (customCategory === 'all') return true;
                          if (customCategory === 'active') return activeCustomPreset?.id === p.id;
                          if (customCategory === 'archived') {
                            return activeCustomPreset?.id !== p.id && !p.isFavorite;
                          }
                          return Boolean(p.isFavorite || (p.presentation.opticalScale ?? 100) !== 100);
                        })
                        .map((p) => p.id)
                    )
                  }
                  onClearSelection={() => setCustomSelectedExportIds([])}
                  getMetaKey={(r) => `editorial-saved-preset-actions-${r.id}`}
                  sortMode={isCustomOrderCustom ? customSortMode : 'default'}
                  testId={`editorial-saved-export-${source}`}
                  compact
                />
              </div>
              <TailorResonanceTagBar
                tags={countResonanceTags(
                  orderedSavedPresets,
                  getCustomPresetResonanceTags,
                  customResonanceTags
                )}
                selectedTags={customResonanceTags}
                totalCount={orderedSavedPresets.length}
                onToggle={(tag) =>
                  setCustomResonanceTags((prev) => toggleResonanceTag(prev, tag))
                }
                onClear={() => setCustomResonanceTags([])}
                layoutGroupId={`editorial-saved-resonance-tags-${source}`}
                ariaLabel="Filter saved presets by resonance tag"
                testId={`editorial-saved-resonance-tags-${source}`}
                compact
              />
              <TailorMultiSelectFilterBar
                options={customPresetFacetOptions}
                selectedIds={customSelectedFacets}
                onToggle={(id) =>
                  setCustomSelectedFacets((prev) => toggleFacetSelection(prev, id))
                }
                onClear={() => setCustomSelectedFacets([])}
                matchMode={customFacetMatchMode}
                onMatchModeChange={setCustomFacetMatchMode}
                ariaLabel="Filter saved presets by domain, lineage, or trait tags"
                testId={`editorial-saved-facet-bar-${source}`}
                compact
              />
              {(() => {
                const categoryFilteredSavedPresets = filteredSavedPresets.filter((p) => {
                  if (customCategory === 'all') return true;
                  if (customCategory === 'active') return activeCustomPreset?.id === p.id;
                  if (customCategory === 'archived') {
                    return activeCustomPreset?.id !== p.id && !p.isFavorite;
                  }
                  return Boolean(p.isFavorite || (p.presentation.opticalScale ?? 100) !== 100);
                });
                return categoryFilteredSavedPresets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-nous-border bg-nous-surface/40 p-3 text-center space-y-1.5">
                  <p className="font-serif italic text-xs text-nous-subtle">
                    {customPresetSearchQuery
                      ? `No saved presets match “${customPresetSearchQuery}”.`
                      : customSelectedFacets.length > 0
                      ? 'No saved presets match the selected filters.'
                      : `No saved presets in the ${customCategory} category yet.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPresetSearchQuery('');
                      setCustomCategory('all');
                      setCustomResonanceTags([]);
                      setCustomSelectedFacets([]);
                    }}
                    className="px-2.5 py-1 rounded-full border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 cursor-pointer"
                  >
                    Show All
                  </button>
                </div>
              ) : (
            <LayoutGroup id={`editorial-saved-presets-${source}`}>
            <motion.div
              layout
              layoutDependency={categoryFilteredSavedPresets.map((p) => p.id).join('|')}
              transition={prefersReducedMotion ? { duration: 0 } : TAILOR_LAYOUT_SPRING}
              data-testid="editorial-saved-custom-presets-grid"
              onPointerMove={handleTailorTiltPointerMove}
              onPointerLeave={handleTailorTiltPointerLeave}
              onPointerCancel={handleTailorTiltPointerLeave}
              className={`tailor-chamber-grid items-start pt-2 ${
                compact
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-2 gap-y-4'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-2 gap-y-4'
              }`}
            >
              {categoryFilteredSavedPresets.map((preset, idx) => {
                const isActive = activeCustomPreset?.id === preset.id;
                const summary = getCustomPresetFaceSummary(preset);
                const layoutShort =
                  EDITORIAL_LAYOUT_PRESETS[preset.presentation.preset]?.name ||
                  'Monograph';
                const customResonanceScore = scoreCustomEditorialPresetResonance(
                  preset.id,
                  preset.presentation,
                  preset.isFavorite,
                  activeCustomPreset?.id,
                  presentation
                );
                const isDragging = draggedCustomPresetId === preset.id;
                const isDropTarget =
                  dragOverCustomPresetId === preset.id && draggedCustomPresetId !== preset.id;
                return (
                  <motion.div
                    key={preset.id}
                    layout="position"
                    layoutDependency={categoryFilteredSavedPresets.map((p) => p.id).join('|')}
                    initial={false}
                    animate={{
                      opacity: isDragging ? 0.55 : 1,
                      y: 0,
                      scale: 1,
                      zIndex: isDragging ? 30 : 0,
                      ...(prefersReducedMotion ? {} : { boxShadow: TAILOR_CARD_REST_SHADOW }),
                    }}
                    whileHover={prefersReducedMotion || isDragging ? undefined : TAILOR_CARD_HOVER}
                    whileTap={prefersReducedMotion || isDragging ? undefined : TAILOR_CARD_TAP}
                    transition={prefersReducedMotion ? { duration: 0 } : TAILOR_REORDER_TRANSITION}
                    data-testid={`editorial-saved-preset-card-${preset.id}`}
                    data-drop-target={isDropTarget ? 'true' : 'false'}
                    className={`tailor-luminous-card relative will-change-transform min-w-0 rounded-xl ${
                      isDragging ? 'z-30' : ''
                    }`}
                  >
                    <TailorCardSelectCheckbox
                      selected={customSelectedExportIds.includes(preset.id)}
                      label={preset.name}
                      onToggle={() =>
                        setCustomSelectedExportIds((prev) => toggleSelectedCardId(prev, preset.id))
                      }
                      testId={`editorial-saved-preset-select-${preset.id}`}
                    />
                    <TailorResonanceBadge
                      score={customResonanceScore}
                      testId={`editorial-saved-preset-resonance-${preset.id}`}
                      bookmarkKey={`editorial-saved-preset-actions-${preset.id}`}
                      bookmarkLabel={preset.name}
                      bookmarkTestId={`editorial-saved-preset-favorite-${preset.id}`}
                    />
                    <div
                      draggable={savedPresets.length > 1}
                      onDragStart={(e) => {
                        setDraggedCustomPresetId(preset.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', preset.id);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverCustomPresetId !== preset.id) {
                          setDragOverCustomPresetId(preset.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverCustomPresetId === preset.id) {
                          setDragOverCustomPresetId(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceId =
                          draggedCustomPresetId || e.dataTransfer.getData('text/plain');
                        if (sourceId && sourceId !== preset.id) {
                          commitCustomPresetOrder(
                            moveCardById(orderedCustomPresetIds, sourceId, preset.id),
                            'custom'
                          );
                        }
                        setDraggedCustomPresetId(null);
                        setDragOverCustomPresetId(null);
                      }}
                      onDragEnd={() => {
                        setDraggedCustomPresetId(null);
                        setDragOverCustomPresetId(null);
                      }}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        handleApplySavedCustomPreset(preset);
                        setExpandedCustomPresetId((prev) =>
                          prev === preset.id ? null : preset.id
                        );
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleApplySavedCustomPreset(preset);
                          setExpandedCustomPresetId((prev) =>
                            prev === preset.id ? null : preset.id
                          );
                        }
                      }}
                      aria-expanded={expandedCustomPresetId === preset.id}
                      className={`relative h-full min-w-0 text-left p-2.5 rounded-xl border transition-[border-color,background-color] duration-200 cursor-pointer space-y-1.5 ${
                        isDropTarget
                          ? 'border-[#109E6C] ring-2 ring-[#109E6C]/50 bg-[#E6F7F0]/50 dark:bg-emerald-950/35'
                          : isActive
                          ? 'border-[#109E6C] bg-[#109E6C]/8 ring-1 ring-[#109E6C]/35 shadow-xs'
                          : 'border-nous-border bg-nous-surface/50 hover:border-nous-subtle'
                      }`}
                    >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-nous-text truncate">
                        {preset.name}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <TailorTouchpointBadge
                          touchpoints={collectCardTouchpoints([
                            `Display: ${summary.displayFace.name}`,
                            `Body: ${summary.bodyFace.name}`,
                            `Layout: ${layoutShort}`,
                          ])}
                          active={expandedCustomPresetId === preset.id}
                          testId={`editorial-saved-preset-touchpoints-${preset.id}`}
                          onInspect={() =>
                            setExpandedCustomPresetId((prev) =>
                              prev === preset.id ? null : preset.id
                            )
                          }
                        />
                        {savedPresets.length > 1 && (
                          <TailorCardOrderControls
                            label={preset.name}
                            orientation="horizontal"
                            canMovePrev={idx > 0}
                            canMoveNext={idx < categoryFilteredSavedPresets.length - 1}
                            testIdPrefix={`editorial-saved-preset-move-${preset.id}`}
                            onMovePrev={() => {
                              const prevItem = categoryFilteredSavedPresets[idx - 1];
                              if (prevItem) {
                                commitCustomPresetOrder(
                                  moveCardById(orderedCustomPresetIds, preset.id, prevItem.id),
                                  'custom'
                                );
                              }
                            }}
                            onMoveNext={() => {
                              const nextItem = categoryFilteredSavedPresets[idx + 1];
                              if (nextItem) {
                                commitCustomPresetOrder(
                                  moveCardById(orderedCustomPresetIds, preset.id, nextItem.id),
                                  'custom'
                                );
                              }
                            }}
                          />
                        )}
                        <ChevronDown
                          size={11}
                          className={`text-nous-subtle mr-0.5 transition-transform duration-200 ${
                            expandedCustomPresetId === preset.id ? 'rotate-180 text-[#0D7A53]' : ''
                          }`}
                        />
                        <button
                          type="button"
                          aria-label={
                            preset.isFavorite
                              ? `Remove ${preset.name} from favorites`
                              : `Favorite ${preset.name}`
                          }
                          data-testid={`editorial-saved-preset-fav-${preset.id}`}
                          onClick={(e) => handleToggleFavoritePreset(e, preset.id)}
                          className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Star
                            size={11}
                            className={
                              preset.isFavorite
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-nous-subtle'
                            }
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete saved preset ${preset.name}`}
                          data-testid={`editorial-saved-preset-delete-${preset.id}`}
                          onClick={(e) => handleDeleteSavedPreset(e, preset.id)}
                          className="p-1 rounded-md text-nous-subtle hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>

                    <TailorCardActionBar
                      profileName={preset.name}
                      testIdPrefix={`editorial-saved-preset-actions-${preset.id}`}
                      compact
                      onClone={() => {
                        const clonedName = buildClonedProfileName(
                          preset.name,
                          savedPresets.map((p) => p.name)
                        );
                        const { preset: saved, presets } = saveCustomEditorialPreset({
                          name: clonedName,
                          presentation: preset.presentation,
                          isFavorite: preset.isFavorite,
                        });
                        setSavedPresets(presets);
                        setSavedNotice(saved.name);
                        triggerEditorialHaptic('preset_select', { enabled: hapticsOn });
                        window.setTimeout(() => {
                          setSavedNotice((prev) => (prev === saved.name ? null : prev));
                        }, 2400);
                      }}
                      onExportDna={() => {
                        const payload = buildProfileDnaPayload({
                          profileType: 'custom_editorial_preset',
                          id: preset.id,
                          name: preset.name,
                          summary: summary.pairSummary,
                          attributes: {
                            isFavorite: preset.isFavorite,
                            layout: layoutShort,
                            opticalScale: preset.presentation.opticalScale ?? 100,
                            updatedAt: preset.updatedAt,
                          },
                          dna: {
                            presentation: preset.presentation,
                            fonts: {
                              display: summary.displayFace.name,
                              body: summary.bodyFace.name,
                              meta: summary.metaFace.name,
                            },
                          },
                        });
                        exportProfileDnaJson(payload);
                      }}
                    />

                    <div
                      style={{ fontFamily: summary.displayFace.fontFamily }}
                      className={`${summary.displayFace.headingClass} text-[14px] text-nous-text leading-tight truncate`}
                    >
                      Silence Framed in Margin
                    </div>

                    <div className="flex items-center justify-between gap-2 font-mono text-[8.5px] text-nous-subtle">
                      <span className="truncate">{summary.pairSummary}</span>
                      <span className="shrink-0">
                        {layoutShort.split(' ')[0]} · {preset.presentation.opticalScale ?? 100}%
                      </span>
                    </div>

                    <TailorCardAccordionDrawer
                      isOpen={expandedCustomPresetId === preset.id}
                      drawerKey={`custom-preset-drawer-${preset.id}`}
                      testId={`editorial-saved-preset-drawer-${preset.id}`}
                      weights={[
                        {
                          label: 'Optical Scale',
                          value: Math.min(100, Math.round((preset.presentation.opticalScale ?? 100) * 0.8)),
                        },
                        {
                          label: 'Margin Breathing',
                          value:
                            preset.presentation.marginPreset === 'gallery'
                              ? 94
                              : preset.presentation.marginPreset === 'archival'
                              ? 82
                              : preset.presentation.marginPreset === 'narrow'
                              ? 34
                              : preset.presentation.marginPreset === 'custom'
                              ? 70
                              : 62,
                        },
                      ]}
                      toneTags={[
                        layoutShort.split(' ')[0],
                        preset.presentation.marginPreset || 'balanced',
                        preset.isFavorite ? 'Favorite' : 'Saved',
                      ]}
                      touchpoints={collectCardTouchpoints([
                        `Display: ${summary.displayFace.name}`,
                        `Body: ${summary.bodyFace.name}`,
                        `Layout: ${layoutShort}`,
                      ])}
                    />
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
            </LayoutGroup>
              );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Fine Editorial Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-3.5 border-t border-nous-border/70">
        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Typography
          </span>
          <select
            aria-label="Editorial Typography"
            value={presentation.typography}
            onChange={(e) =>
              updateField('typography', e.target.value as EditorialTypographyStyle, 'preset_select')
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="editorial-serif">Serif (Cormorant Garamond)</option>
            <option value="book-serif">Book Serif (Source Serif 4)</option>
            <option value="atelier-sans">Sans-Serif (Plus Jakarta Sans)</option>
            <option value="archival-mono">Monospace (JetBrains Mono)</option>
          </select>
        </label>

        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Paperspace & Spacing
          </span>
          <select
            aria-label="Editorial Spacing"
            value={presentation.spacing}
            onChange={(e) =>
              updateField('spacing', e.target.value as EditorialSpacingMode, 'preset_select')
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="generous">Generous (Archival Margins)</option>
            <option value="balanced">Balanced (Gallery Folio)</option>
            <option value="compact">Compact (Dossier Broadsheet)</option>
          </select>
        </label>

        <label className="block min-w-0 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle block truncate">
            Image Cadence
          </span>
          <select
            aria-label="Editorial Image Cadence"
            value={presentation.imageCadence}
            onChange={(e) =>
              updateField('imageCadence', e.target.value as EditorialImageCadence, 'preset_select')
            }
            className="w-full min-w-0 px-3 py-2 border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
          >
            <option value="cinematic-alternating">Cinematic Alternating</option>
            <option value="paired-spread">Paired Exhibition Spread</option>
            <option value="plate-led">Plate-Led Full Sequence</option>
            <option value="essay-led">Essay-Led Margin Plates</option>
          </select>
        </label>
      </div>

      {/* Optical Typography Hierarchy Scaling & Custom Plate Margins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3.5 border-t border-nous-border/70">
        {/* Optical Scale Panel */}
        <div
          data-testid="editorial-optical-scale-panel"
          className="border border-nous-border bg-nous-base p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle flex items-center gap-1.5">
              <Type size={11} className="shrink-0 text-[#0D7A53] dark:text-emerald-400" />
              <span>Optical Typography Scale</span>
            </span>
            <span className="font-mono text-[10.5px] font-semibold text-nous-text tabular-nums">
              {tokens.optical.scalePct}% · {tokens.optical.bodyRem.toFixed(2)}rem
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {OPTICAL_SCALE_PRESETS.map((opt) => {
              const active = tokens.optical.scalePct === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.note}
                  data-testid={`optical-scale-preset-${opt.value}`}
                  onClick={() => updateField('opticalScale', opt.value, 'preset_select')}
                  className={`px-2 py-1.5 border font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer text-center tabular-nums ${
                    active
                      ? 'border-nous-text bg-nous-text text-nous-base font-semibold'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-subtle'
                  }`}
                >
                  <div>{opt.label}</div>
                  <div className="text-[8.5px] opacity-80">{opt.value}%</div>
                </button>
              );
            })}
          </div>

          <div className="space-y-1">
            <input
              type="range"
              min={85}
              max={125}
              step={1}
              value={tokens.optical.scalePct}
              aria-label="Optical Typography Scale"
              onChange={(e) =>
                updateField('opticalScale', Number(e.target.value), 'margin_tick')
              }
              className="w-full accent-[#109E6C] cursor-pointer"
            />
            <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-nous-subtle tabular-nums">
              <span>85% Intimate</span>
              <span>
                Track {tokens.optical.plateHeadlineStyle.letterSpacing} · Lead{' '}
                {tokens.optical.bodyStyle.lineHeight}
              </span>
              <span>125% Large</span>
            </div>
          </div>

          {/* Live Optical Type Hierarchy Specimen */}
          <div
            data-testid="optical-specimen-preview"
            className="border-t border-nous-border/70 pt-2.5 space-y-1 overflow-hidden"
          >
            <div
              className="font-mono uppercase text-nous-subtle"
              style={tokens.optical.kickerStyle}
            >
              PLATE 01 · ARCHIVAL SPECIMEN
            </div>
            <div
              className={`${tokens.fonts.headingClass} text-nous-text truncate`}
              style={{
                fontFamily: tokens.fonts.heading,
                fontSize: `calc(1.18rem * ${tokens.optical.scaleFactor})`,
                lineHeight: tokens.optical.plateHeadlineStyle.lineHeight,
                letterSpacing: tokens.optical.plateHeadlineStyle.letterSpacing,
              }}
            >
              Silence Framed in Porcelain Margin
            </div>
            <p
              className={`${tokens.fonts.bodyClass} text-nous-subtle line-clamp-2`}
              style={{
                fontFamily: tokens.fonts.body,
                fontSize: `calc(0.84rem * ${tokens.optical.scaleFactor})`,
                lineHeight: tokens.optical.bodyStyle.lineHeight,
                letterSpacing: tokens.optical.bodyStyle.letterSpacing,
              }}
            >
              Optical tracking tightens across display scales while body measure and leading adapt cleanly.
            </p>
          </div>
        </div>

        {/* Custom Margins & Measure Panel */}
        <div
          data-testid="editorial-margins-panel"
          className="border border-nous-border bg-nous-base p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Custom Plate Margins & Measure
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 tabular-nums">
              {tokens.margins.preset === 'custom' ? 'Custom' : tokens.margins.preset} ·{' '}
              {tokens.margins.inlinePx}×{tokens.margins.blockPx}px · {tokens.margins.measureCh}ch
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {ORDERED_MARGIN_PRESETS.map((mp) => {
              const active = tokens.margins.preset === mp.id;
              return (
                <button
                  key={mp.id}
                  type="button"
                  title={mp.tagline}
                  data-testid={`margin-preset-${mp.id}`}
                  onClick={() => applyMarginPreset(mp.id)}
                  className={`px-2 py-1.5 border font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer text-center ${
                    active
                      ? 'border-nous-text bg-nous-text text-nous-base font-semibold'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-subtle'
                  }`}
                >
                  <div>{mp.label}</div>
                  <div className="text-[8.5px] opacity-80 tabular-nums">
                    {mp.margins.inlinePx}px
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 pt-0.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                <span className="flex items-center gap-1.5">
                  <MoveHorizontal size={10} className="shrink-0" />
                  <span>Horizontal Margin</span>
                </span>
                <span className="text-nous-text tabular-nums">{tokens.margins.inlinePx}px</span>
              </div>
              <input
                type="range"
                min={16}
                max={96}
                step={2}
                value={tokens.margins.inlinePx}
                aria-label="Custom Horizontal Plate Margin"
                onChange={(e) => updateCustomMarginField('inlinePx', Number(e.target.value))}
                className="w-full accent-nous-text cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                <span className="flex items-center gap-1.5">
                  <MoveVertical size={10} className="shrink-0" />
                  <span>Vertical Margin</span>
                </span>
                <span className="text-nous-text tabular-nums">{tokens.margins.blockPx}px</span>
              </div>
              <input
                type="range"
                min={16}
                max={96}
                step={2}
                value={tokens.margins.blockPx}
                aria-label="Custom Vertical Plate Margin"
                onChange={(e) => updateCustomMarginField('blockPx', Number(e.target.value))}
                className="w-full accent-nous-text cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                <span>Prose Line Measure</span>
                <span className="text-nous-text tabular-nums">
                  {tokens.margins.measureCh}ch ({tokens.margins.printMarginMm} print)
                </span>
              </div>
              <input
                type="range"
                min={46}
                max={80}
                step={2}
                value={tokens.margins.measureCh}
                aria-label="Reading Line Measure"
                onChange={(e) => updateCustomMarginField('measureCh', Number(e.target.value))}
                className="w-full accent-[#109E6C] cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <Columns2 size={11} className="shrink-0" />
              <span className="truncate">Asymmetry ↔ Symmetry</span>
            </span>
            <span className="text-nous-text tabular-nums shrink-0 whitespace-nowrap">
              {presentation.symmetry}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={presentation.symmetry}
            aria-label="Editorial Symmetry"
            onChange={(e) => updateField('symmetry', Number(e.target.value), 'margin_tick')}
            className="w-full accent-nous-text cursor-pointer"
          />
        </div>

        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              <SlidersHorizontal size={11} className="shrink-0" />
              <span className="truncate">Image-to-Text Ratio</span>
            </span>
            <span className="text-nous-text tabular-nums shrink-0 whitespace-nowrap">
              {presentation.imageToTextRatio}% Plate
            </span>
          </div>
          <input
            type="range"
            min={25}
            max={80}
            value={presentation.imageToTextRatio}
            aria-label="Image to Text Ratio"
            onChange={(e) =>
              updateField('imageToTextRatio', Number(e.target.value), 'margin_tick')
            }
            className="w-full accent-[#109E6C] cursor-pointer"
          />
        </div>
      </div>

      {/* Live Zine Spread Blueprint — mirrors exact desktop zine grid translation */}
      <div
        data-testid="editorial-spread-blueprint"
        className="pt-3 border-t border-nous-border/70 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
          <span>Zine Spread Translation</span>
          <span className="text-nous-text tabular-nums">
            {plateOne.isFullPlate
              ? '12/12 Full Plate · Wall Copy Below'
              : `${plateOne.mediaSpan}/12 Plate · ${plateOne.proseSpan}/12 Essay · ${
                  plateOne.variant === 'essay-first'
                    ? 'Prose First'
                    : plateOne.variant === 'paired'
                    ? 'Paired Order'
                    : 'Alternating'
                }`}
            {' · '}
            {tokens.optical.scalePct}% Optical · {tokens.margins.inlinePx}px Margin
          </span>
        </div>

        <div className="border border-nous-border bg-nous-base p-2.5 space-y-2">
          <div
            className={`flex ${
              tokens.isCenteredMasthead ? 'justify-center' : 'justify-start'
            }`}
          >
            <span
              style={{ fontFamily: tokens.fonts.heading }}
              className="text-xs italic text-nous-text/80"
            >
              Issue Masthead · {tokens.fonts.label}
            </span>
          </div>

          {plateOne.isFullPlate ? (
            <div className="space-y-1.5">
              <div className="h-7 w-full bg-[#109E6C]/20 border border-[#109E6C]/50 flex items-center justify-center font-mono text-[9px] uppercase tracking-widest text-[#0D7A53] dark:text-emerald-300">
                Full-Width Plate (12 cols)
              </div>
              <div
                className={`h-3 bg-nous-border/55 ${
                  tokens.isCenteredMasthead ? 'w-3/5 mx-auto' : 'w-3/5'
                }`}
              />
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-2 h-8">
              <motion.div
                layout
                transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                style={{ gridColumn: `span ${plateOne.mediaSpan} / span ${plateOne.mediaSpan}` }}
                className={`${
                  plateOne.mediaOrder === 2 ? 'order-2' : 'order-1'
                } bg-[#109E6C]/20 border border-[#109E6C]/50 flex items-center justify-center font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 truncate px-1`}
              >
                Plate ({plateOne.mediaSpan})
              </motion.div>
              <motion.div
                layout
                transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                style={{ gridColumn: `span ${plateOne.proseSpan} / span ${plateOne.proseSpan}` }}
                className={`${
                  plateOne.proseOrder === 2 ? 'order-2' : 'order-1'
                } bg-nous-surface border border-nous-border flex items-center justify-center font-mono text-[9px] uppercase tracking-wider text-nous-subtle truncate px-1`}
              >
                Essay ({plateOne.proseSpan})
              </motion.div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

