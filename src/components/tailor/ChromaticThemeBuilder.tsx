import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ARCHIVAL_EASE,
  TAILOR_CARD_HOVER,
  TAILOR_CARD_REST_SHADOW,
  TAILOR_CARD_TAP,
  TAILOR_LAYOUT_SPRING,
  TAILOR_REORDER_TRANSITION,
  TAILOR_SPRING,
} from '../EditorialPlateMotion';
import {
  Check,
  ChevronDown,
  Eye,
  Image as ImageIcon,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Edit3,
  X,
} from 'lucide-react';
import { TailorAttributeModal } from './TailorAttributeModal';
import { TailorGridSearchInput } from './TailorGridSearchInput';
import { TailorCardOrderControls, TailorGridSortBar } from './TailorGridSortBar';
import {
  TailorCategoryFilterPills,
  type TailorCardCategory,
} from './TailorCategoryFilterPills';
import { TailorMultiSelectFilterBar } from './TailorMultiSelectFilterBar';
import {
  extractFacetOptions,
  matchesSelectedFacets,
  toggleFacetSelection,
  type TailorFacetMatchMode,
} from '../../utils/tailorFacetFilter';
import { TailorCardAccordionDrawer } from './TailorCardAccordionDrawer';
import { TailorCardActionBar } from './TailorCardActionBar';
import { TailorResonanceBadge } from './TailorResonanceBadge';
import { TailorResonanceTagBar } from './TailorResonanceTagBar';
import { TailorCardSelectCheckbox, TailorExportMenu } from './TailorExportMenu';
import { TailorTouchpointBadge } from './TailorTouchpointBadge';
import { scoreChromaticThemeResonance } from '../../utils/tailorResonance';
import {
  handleTailorTiltPointerLeave,
  handleTailorTiltPointerMove,
} from '../../utils/tailorParallaxTilt';
import {
  toggleSelectedCardId,
  type TailorExportProfileRecord,
} from '../../utils/tailorProfileExport';
import {
  countResonanceTags,
  matchesResonanceTags,
  resolveResonanceTags,
  toggleResonanceTag,
  type TailorResonanceTagId,
} from '../../utils/tailorResonanceTags';
import {
  buildClonedProfileName,
  buildProfileDnaPayload,
  exportProfileDnaJson,
} from '../../utils/tailorProfileActions';
import { matchesTailorQuery } from '../../utils/tailorGridSearch';
import { collectCardTouchpoints } from '../../utils/tailorTouchpoints';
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
} from '../../utils/tailorGridOrder';
import {
  ChromaticAdherenceMode,
  ChromaticThemeReference,
  ChromaticThemeSourceKind,
  CustomChromaticTheme,
  CustomChromaticThemeRoles,
  TailorCalibrationInput,
} from '../../types';
import {
  MIMI_CHROMATIC_THEMES_UPDATED_EVENT,
  createChromaticThemeRef,
  deleteCustomChromaticTheme,
  deriveChromaticThemeDraftFromImage,
  generateChromaticThemeDraftFromTailor,
  hydrateCustomChromaticThemes,
  listCustomChromaticThemes,
  saveCustomChromaticTheme,
} from '../../services/chromaticThemeLibrary';

interface ChromaticThemeBuilderProps {
  ownerId: string;
  scope: 'personal' | 'brand';
  activeThemeRef?: ChromaticThemeReference | null;
  calibration?: TailorCalibrationInput;
  onSelectThemeRef: (ref: ChromaticThemeReference | undefined) => void;
  title?: string;
  subtitle?: string;
  /** Lightweight saved-palette picker mode for Tailor House palette. */
  pickerOnly?: boolean;
  onManageInFoundry?: () => void;
}

interface DraftThemeState {
  id?: string;
  name: string;
  sourceKind: ChromaticThemeSourceKind;
  sourceProvenance: string;
  adherenceMode: ChromaticAdherenceMode;
  roles: CustomChromaticThemeRoles;
  chromaticRelationships: string;
  tonalAtmosphere: string;
  contrastNotes: string;
  saturationNotes: string;
  gradientDirection: string;
  contextualApplication: string;
  needsReviewConfirmation: boolean;
}

const DEFAULT_ROLES: CustomChromaticThemeRoles = {
  primary: '#1C1917',
  secondary: '#6B6257',
  neutral: '#D6CFC4',
  accent: '#109E6C',
  background: '#FBF9F5',
  foreground: '#141413',
};

const ROLE_LABELS: Array<{ key: keyof CustomChromaticThemeRoles; label: string; hint: string }> = [
  { key: 'primary', label: 'Primary', hint: 'Dominant tonal anchor' },
  { key: 'secondary', label: 'Secondary', hint: 'Supporting structure' },
  { key: 'neutral', label: 'Neutral', hint: 'Quiet stone / ground' },
  { key: 'accent', label: 'Accent', hint: 'Signal or tension note' },
  { key: 'background', label: 'Background', hint: 'Field / paper surface' },
  { key: 'foreground', label: 'Foreground', hint: 'Ink / primary legibility' },
];

function createBlankDraft(): DraftThemeState {
  return {
    name: '',
    sourceKind: 'manual',
    sourceProvenance: '',
    adherenceMode: 'interpretive',
    roles: { ...DEFAULT_ROLES },
    chromaticRelationships: '',
    tonalAtmosphere: '',
    contrastNotes: '',
    saturationNotes: '',
    gradientDirection: '',
    contextualApplication: '',
    needsReviewConfirmation: false,
  };
}

export const ChromaticThemeBuilder: React.FC<ChromaticThemeBuilderProps> = ({
  ownerId,
  scope,
  activeThemeRef,
  calibration,
  onSelectThemeRef,
  title = 'Custom Chromatic Themes',
  subtitle = 'Build reusable, versioned chromatic worlds referenced across Personal Tailor, Brand Likeness, Studio, and The Loom without duplicating definitions.',
  pickerOnly = false,
  onManageInFoundry,
}) => {
  const [themes, setThemes] = useState<CustomChromaticTheme[]>(() =>
    listCustomChromaticThemes(ownerId)
  );
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<ChromaticThemeSourceKind>('manual');
  const [draft, setDraft] = useState<DraftThemeState>(createBlankDraft);
  const [reviewChecked, setReviewChecked] = useState(false);
  const [isDeriving, setIsDeriving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [expandedThemeId, setExpandedThemeId] = useState<string | null>(null);
  const [inspectedThemeId, setInspectedThemeId] = useState<string | null>(null);
  const [themeSearchQuery, setThemeSearchQuery] = useState('');
  const [themeCategory, setThemeCategory] = useState<TailorCardCategory>('all');
  const [themeResonanceTags, setThemeResonanceTags] = useState<TailorResonanceTagId[]>([]);
  const [themeSelectedFacets, setThemeSelectedFacets] = useState<string[]>([]);
  const [themeSelectedExportIds, setThemeSelectedExportIds] = useState<string[]>([]);
  const [themeFacetMatchMode, setThemeFacetMatchMode] = useState<TailorFacetMatchMode>('any');
  const themeOrderStorageKey = `mimi_tailor_chromatic_order_${scope}_${ownerId}`;
  const [themeOrder, setThemeOrder] = useState<string[]>(() =>
    loadTailorGridOrder(themeOrderStorageKey)
  );
  const [themeSortMode, setThemeSortMode] = useState<TailorGridSortMode>(() =>
    loadTailorGridOrder(themeOrderStorageKey).length > 0 ? 'custom' : 'default'
  );
  const [draggedThemeId, setDraggedThemeId] = useState<string | null>(null);
  const [dragOverThemeId, setDragOverThemeId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const inspectedTheme = themes.find((t) => t.id === inspectedThemeId) || null;
  const defaultThemeIds = themes.map((t) => t.id);
  const orderedThemes = applyCardOrder(themes, (t) => t.id, themeOrder);
  const orderedThemeIds = orderedThemes.map((t) => t.id);
  const isThemeOrderCustom = hasCustomCardOrder(orderedThemeIds, defaultThemeIds);
  const commitThemeOrder = (nextIds: string[], mode: TailorGridSortMode) => {
    setThemeOrder(nextIds);
    setThemeSortMode(mode);
    saveTailorGridOrder(themeOrderStorageKey, nextIds);
  };
  const matchesThemeCategory = (theme: CustomChromaticTheme, category: TailorCardCategory) => {
    if (category === 'all') return true;
    if (category === 'active') return activeThemeRef?.themeId === theme.id;
    if (category === 'archived') {
      return activeThemeRef?.themeId !== theme.id && theme.sourceKind === 'manual';
    }
    return theme.sourceKind === 'tailor_intelligence' || theme.sourceKind === 'visual_reference';
  };
  const getThemeFacets = (theme: CustomChromaticTheme) => ({
    domains: [theme.adherenceMode, theme.sourceKind.replace(/_/g, ' ')],
    lineages: [
      theme.tonalAtmosphere ? theme.tonalAtmosphere.split(/[,;·]/)[0] : undefined,
      theme.creatorReviewed ? 'Creator Reviewed' : 'Needs Review',
    ],
    traits: [
      theme.contrastNotes ? theme.contrastNotes.split(/[,;·]/)[0] : undefined,
      theme.saturationNotes ? theme.saturationNotes.split(/[,;·]/)[0] : undefined,
      theme.gradientDirection ? 'Gradient' : undefined,
      `v${theme.version}`,
    ],
  });
  const themeFacetOptions = extractFacetOptions(orderedThemes, getThemeFacets);
  const getThemeResonanceTags = (theme: CustomChromaticTheme): TailorResonanceTagId[] =>
    resolveResonanceTags({
      texts: [
        theme.name,
        theme.description,
        theme.adherenceMode,
        theme.tonalAtmosphere,
        theme.chromaticRelationships,
        theme.contrastNotes,
        theme.saturationNotes,
        theme.gradientDirection,
        theme.contextualApplication,
        theme.sourceProvenance,
      ],
      hexes: Object.values(theme.roles),
    });
  const themeResonanceTagCounts = countResonanceTags(
    orderedThemes,
    getThemeResonanceTags,
    themeResonanceTags
  );
  const queryAndFacetThemes = orderedThemes.filter(
    (theme) =>
      matchesResonanceTags(getThemeResonanceTags(theme), themeResonanceTags) &&
      matchesSelectedFacets(getThemeFacets(theme), themeSelectedFacets, themeFacetMatchMode) &&
      matchesTailorQuery(themeSearchQuery, [
        theme.name,
        theme.description,
        theme.ownerId,
        theme.canonicalRef,
        calibration?.brandIdentity?.brandName,
        calibration?.brandIdentity?.monogramText,
        `v${theme.version}`,
        theme.adherenceMode,
        theme.sourceKind.replace(/_/g, ' '),
        theme.tonalAtmosphere,
        theme.chromaticRelationships,
        theme.contrastNotes,
        theme.saturationNotes,
        theme.gradientDirection,
        theme.contextualApplication,
        theme.sourceProvenance,
        Object.values(theme.roles),
      ])
  );
  const themeCategoryCounts = {
    all: queryAndFacetThemes.length,
    active: queryAndFacetThemes.filter((t) => matchesThemeCategory(t, 'active')).length,
    archived: queryAndFacetThemes.filter((t) => matchesThemeCategory(t, 'archived')).length,
    calibration: queryAndFacetThemes.filter((t) => matchesThemeCategory(t, 'calibration')).length,
  };
  const filteredThemes = queryAndFacetThemes.filter((theme) =>
    matchesThemeCategory(theme, themeCategory)
  );

  useEffect(() => {
    let active = true;
    setThemes(listCustomChromaticThemes(ownerId));
    hydrateCustomChromaticThemes(ownerId).then((loaded) => {
      if (active) setThemes(loaded);
    });

    const handleUpdated = () => {
      setThemes(listCustomChromaticThemes(ownerId));
    };
    window.addEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, handleUpdated);
    };
  }, [ownerId]);

  const activeTheme = activeThemeRef
    ? themes.find((t) => t.id === activeThemeRef.themeId) || null
    : null;

  const handleCloneTheme = (theme: CustomChromaticTheme) => {
    try {
      const clonedName = buildClonedProfileName(
        theme.name,
        themes.map((t) => t.name)
      );
      const result = saveCustomChromaticTheme(ownerId, {
        name: clonedName,
        description: theme.description,
        adherenceMode: theme.adherenceMode,
        roles: { ...theme.roles },
        chromaticRelationships: theme.chromaticRelationships,
        tonalAtmosphere: theme.tonalAtmosphere,
        contrastNotes: theme.contrastNotes,
        saturationNotes: theme.saturationNotes,
        gradientDirection: theme.gradientDirection,
        contextualApplication: theme.contextualApplication,
        sourceKind: theme.sourceKind,
        sourceProvenance: theme.sourceProvenance || `Cloned from ${theme.name}`,
        creatorReviewed: true,
      });
      setThemes(result.themes);
      setStatusMsg(`Cloned "${theme.name}" as "${result.theme.name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clone chromatic theme.');
    }
  };

  const handleExportThemeDna = (theme: CustomChromaticTheme) => {
    const payload = buildProfileDnaPayload({
      profileType: 'chromatic_theme',
      id: theme.id,
      name: theme.name,
      summary: theme.tonalAtmosphere || theme.chromaticRelationships || undefined,
      attributes: {
        version: theme.version,
        adherenceMode: theme.adherenceMode,
        sourceKind: theme.sourceKind,
        creatorReviewed: theme.creatorReviewed,
      },
      dna: {
        roles: theme.roles,
        chromaticRelationships: theme.chromaticRelationships,
        tonalAtmosphere: theme.tonalAtmosphere,
        contrastNotes: theme.contrastNotes,
        saturationNotes: theme.saturationNotes,
        gradientDirection: theme.gradientDirection,
        contextualApplication: theme.contextualApplication,
      },
    });
    const filename = exportProfileDnaJson(payload);
    setStatusMsg(`Exported DNA for "${theme.name}" (${filename}).`);
  };

  const openNewBuilder = (mode: ChromaticThemeSourceKind) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBuilderMode(mode);
    setReviewChecked(mode === 'manual');

    if (mode === 'tailor_intelligence' && calibration) {
      const generated = generateChromaticThemeDraftFromTailor(calibration);
      setDraft({
        name: generated.name,
        sourceKind: 'tailor_intelligence',
        sourceProvenance: generated.sourceProvenance || '',
        adherenceMode: generated.adherenceMode,
        roles: { ...DEFAULT_ROLES, ...generated.roles },
        chromaticRelationships: generated.chromaticRelationships || '',
        tonalAtmosphere: generated.tonalAtmosphere || '',
        contrastNotes: generated.contrastNotes || '',
        saturationNotes: generated.saturationNotes || '',
        gradientDirection: generated.gradientDirection || '',
        contextualApplication: generated.contextualApplication || '',
        needsReviewConfirmation: true,
      });
      setReviewChecked(false);
    } else {
      const blank = createBlankDraft();
      blank.sourceKind = mode;
      blank.needsReviewConfirmation = mode !== 'manual';
      setDraft(blank);
    }
    setBuilderOpen(true);
  };

  const openEditTheme = (theme: CustomChromaticTheme) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBuilderMode(theme.sourceKind);
    setDraft({
      id: theme.id,
      name: theme.name,
      sourceKind: theme.sourceKind,
      sourceProvenance: theme.sourceProvenance || '',
      adherenceMode: theme.adherenceMode,
      roles: { ...theme.roles },
      chromaticRelationships: theme.chromaticRelationships || '',
      tonalAtmosphere: theme.tonalAtmosphere || '',
      contrastNotes: theme.contrastNotes || '',
      saturationNotes: theme.saturationNotes || '',
      gradientDirection: theme.gradientDirection || '',
      contextualApplication: theme.contextualApplication || '',
      needsReviewConfirmation: false,
    });
    setReviewChecked(true);
    setBuilderOpen(true);
  };

  const handleReferenceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsDeriving(true);
    setErrorMsg(null);

    try {
      const derived = await deriveChromaticThemeDraftFromImage(file);
      setDraft({
        name: derived.name,
        sourceKind: 'visual_reference',
        sourceProvenance: derived.sourceProvenance || `Derived from ${file.name}`,
        adherenceMode: derived.adherenceMode,
        roles: { ...DEFAULT_ROLES, ...derived.roles },
        chromaticRelationships: derived.chromaticRelationships || '',
        tonalAtmosphere: derived.tonalAtmosphere || '',
        contrastNotes: derived.contrastNotes || '',
        saturationNotes: derived.saturationNotes || '',
        gradientDirection: derived.gradientDirection || '',
        contextualApplication: derived.contextualApplication || '',
        needsReviewConfirmation: true,
      });
      setReviewChecked(false);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to extract chromatic roles from this image.');
    } finally {
      setIsDeriving(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveTheme = () => {
    setErrorMsg(null);
    if (!draft.name.trim()) {
      setErrorMsg('Please name this chromatic theme before saving.');
      return;
    }
    if (draft.needsReviewConfirmation && !reviewChecked) {
      setErrorMsg('Confirm creator review of the drafted colors and notes before saving.');
      return;
    }

    try {
      const { theme: saved, themes: nextList } = saveCustomChromaticTheme(ownerId, {
        id: draft.id,
        name: draft.name.trim(),
        sourceKind: draft.sourceKind,
        sourceProvenance: draft.sourceProvenance.trim() || undefined,
        adherenceMode: draft.adherenceMode,
        roles: draft.roles,
        chromaticRelationships: draft.chromaticRelationships.trim() || undefined,
        tonalAtmosphere: draft.tonalAtmosphere.trim() || undefined,
        contrastNotes: draft.contrastNotes.trim() || undefined,
        saturationNotes: draft.saturationNotes.trim() || undefined,
        gradientDirection: draft.gradientDirection.trim() || undefined,
        contextualApplication: draft.contextualApplication.trim() || undefined,
        creatorReviewed: true,
      });

      setThemes(nextList);
      onSelectThemeRef(createChromaticThemeRef(saved, saved.adherenceMode));
      setBuilderOpen(false);
      setStatusMsg(
        `Saved "${saved.name}" (v${saved.version}) and bound to ${
          scope === 'brand' ? 'Brand Likeness' : 'Personal Tailor'
        }.`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save chromatic theme.');
    }
  };

  const handleDeleteTheme = (themeId: string) => {
    const nextList = deleteCustomChromaticTheme(ownerId, themeId);
    setThemes(nextList);
    if (activeThemeRef?.themeId === themeId) {
      onSelectThemeRef(undefined);
    }
  };

  const handleToggleAdherence = (mode: ChromaticAdherenceMode) => {
    if (!activeTheme) return;
    onSelectThemeRef(createChromaticThemeRef(activeTheme, mode));
  };

  if (pickerOnly) {
    return (
      <div
        data-testid="tailor-saved-palette-picker"
        className="border-t border-nous-border pt-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-nous-text">Use saved palette</h4>
            <p className="text-xs text-nous-subtle">
              Attach a palette from your library. Create or edit palettes in Foundry.
            </p>
          </div>
          {onManageInFoundry && (
            <button
              type="button"
              onClick={onManageInFoundry}
              className="text-xs font-medium text-[#0D7A53] dark:text-[#109E6C] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Manage palettes in Foundry →
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Use saved palette"
            value={activeThemeRef?.themeId || ''}
            onChange={(e) => {
              const id = e.target.value;
              if (!id) {
                onSelectThemeRef(undefined);
                return;
              }
              const found = themes.find((t) => t.id === id);
              if (found) {
                onSelectThemeRef(createChromaticThemeRef(found, found.adherenceMode));
              }
            }}
            className="min-w-[220px] rounded-lg border border-nous-border bg-nous-base px-3 py-2 text-xs text-nous-text outline-none focus:border-[#0D7A53]"
          >
            <option value="">None (use house swatches above)</option>
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          {activeTheme && (
            <div className="flex items-center gap-1.5">
              {ROLE_LABELS.slice(0, 5).map(({ key, label }) => (
                <span
                  key={key}
                  title={`${label}: ${activeTheme.roles[key]}`}
                  className="h-5 w-5 rounded-full border border-black/15"
                  style={{ backgroundColor: activeTheme.roles[key] }}
                />
              ))}
              <button
                type="button"
                onClick={() => onSelectThemeRef(undefined)}
                className="ml-1 text-xs text-nous-subtle hover:text-nous-text underline underline-offset-4 cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-nous-border pt-6 mt-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h4 className="font-serif italic text-xl text-nous-text">{title}</h4>
          <p className="font-sans text-xs text-nous-subtle mt-1 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openNewBuilder('manual')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[10px] font-mono font-semibold uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Theme
          </button>
          <button
            type="button"
            onClick={() => openNewBuilder('visual_reference')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            From Image
          </button>
          {calibration && (
            <button
              type="button"
              onClick={() => openNewBuilder('tailor_intelligence')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Draft from Tailor
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-2xl border border-[#109E6C]/35 bg-[#E6F7F0]/55 dark:bg-emerald-950/30 px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs text-nous-text">{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-nous-subtle hover:text-nous-text cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Theme Binding & Adherence Control */}
      <div className="rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-nous-subtle block">
              Active {scope === 'brand' ? 'Brand House' : 'Personal'} Theme Binding
            </span>
            <p className="text-sm font-serif font-semibold text-nous-text mt-0.5">
              {activeTheme
                ? `${activeTheme.name} (v${activeTheme.version})`
                : 'No custom chromatic theme bound (using base swatches)'}
            </p>
          </div>
          {activeTheme && (
            <div className="flex items-center gap-2">
              <div className="inline-flex p-1 rounded-xl border border-nous-border bg-white dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => handleToggleAdherence('interpretive')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    (activeThemeRef?.adherenceMode || activeTheme.adherenceMode) === 'interpretive'
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Interpretive
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAdherence('strict')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                    (activeThemeRef?.adherenceMode || activeTheme.adherenceMode) === 'strict'
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Strict Palette
                </button>
              </div>
              <button
                type="button"
                onClick={() => onSelectThemeRef(undefined)}
                className="px-3 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-[0.12em] text-nous-subtle hover:text-nous-text border border-nous-border bg-white dark:bg-zinc-900 cursor-pointer"
              >
                Unbind
              </button>
            </div>
          )}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {activeTheme && (
            <motion.div
              key={activeTheme.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: ARCHIVAL_EASE }}
              className="pt-2 border-t border-nous-border/70 space-y-2"
            >
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {ROLE_LABELS.map(({ key, label }) => (
                  <div
                    key={key}
                    className="rounded-xl bg-white dark:bg-zinc-900 border border-nous-border p-2"
                  >
                    <div
                      className="h-6 w-full rounded-lg border border-black/10 mb-1.5 transition-colors duration-300"
                      style={{ backgroundColor: activeTheme.roles[key] }}
                    />
                    <div className="text-[9px] font-mono uppercase tracking-wider text-nous-subtle">
                      {label}
                    </div>
                    <div className="text-[10px] font-mono text-nous-text uppercase">
                      {activeTheme.roles[key]}
                    </div>
                  </div>
                ))}
              </div>
              {(activeTheme.tonalAtmosphere || activeTheme.chromaticRelationships) && (
                <p className="text-xs text-nous-subtle leading-relaxed">
                  {[activeTheme.tonalAtmosphere, activeTheme.chromaticRelationships]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Saved Theme Library */}
      {themes.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-nous-subtle">
                Saved Theme Library ({themes.length})
              </div>
              {themes.length > 1 && (
                <TailorGridSortBar
                  testId={`chromatic-theme-sort-${scope}`}
                  compact
                  activeSort={isThemeOrderCustom ? themeSortMode : 'default'}
                  hasCustomOrder={isThemeOrderCustom}
                  onSortTouchpoints={() => {
                    const nextDir =
                      isThemeOrderCustom && themeSortMode === 'touchpoints_desc'
                        ? 'asc'
                        : 'desc';
                    commitThemeOrder(
                      sortCardIdsByTouchpoints(
                        themes,
                        (t) => t.id,
                        (t) =>
                          collectCardTouchpoints([
                            t.sourceProvenance,
                            t.contrastNotes,
                            t.saturationNotes,
                            t.gradientDirection,
                            t.contextualApplication,
                          ]).length,
                        nextDir,
                        (t) => t.name
                      ),
                      nextDir === 'desc' ? 'touchpoints_desc' : 'touchpoints_asc'
                    );
                  }}
                  onSortResonance={(explicitDir) => {
                    const nextDir =
                      explicitDir ||
                      (isThemeOrderCustom && themeSortMode === 'resonance_desc' ? 'asc' : 'desc');
                    const activePalette = calibration?.chromatics?.favoriteColors || [];
                    commitThemeOrder(
                      sortCardIdsByScore(
                        themes,
                        (t) => t.id,
                        (t) =>
                          scoreChromaticThemeResonance(
                            t,
                            activeThemeRef?.themeId,
                            activePalette
                          ),
                        nextDir,
                        (t) => t.name
                      ),
                      nextDir === 'desc' ? 'resonance_desc' : 'resonance_asc'
                    );
                  }}
                  onSortDate={(explicitDir) => {
                    const nextDir =
                      explicitDir ||
                      (isThemeOrderCustom && themeSortMode === 'date_desc' ? 'asc' : 'desc');
                    commitThemeOrder(
                      sortCardIdsByDate(
                        themes,
                        (t) => t.id,
                        (t) => t.updatedAt || t.createdAt,
                        nextDir,
                        (t) => t.name
                      ),
                      nextDir === 'desc' ? 'date_desc' : 'date_asc'
                    );
                  }}
                  onSortAsc={() =>
                    commitThemeOrder(
                      sortCardIdsByLabel(themes, (t) => t.id, (t) => t.name, 'asc'),
                      'alpha_asc'
                    )
                  }
                  onSortDesc={() =>
                    commitThemeOrder(
                      sortCardIdsByLabel(themes, (t) => t.id, (t) => t.name, 'desc'),
                      'alpha_desc'
                    )
                  }
                  onResetOrder={() => commitThemeOrder([], 'default')}
                />
              )}
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <TailorGridSearchInput
                value={themeSearchQuery}
                onChange={setThemeSearchQuery}
                placeholder="Search by @handle, theme, hex, or keyword..."
                ariaLabel="Search chromatic themes"
                matchCount={filteredThemes.length}
                totalCount={themes.length}
                testId={`chromatic-theme-search-${scope}`}
                compact
                className="flex-1 sm:w-64"
              />
              <TailorExportMenu
                collectionTitle="Chromatic Themes"
                collectionSlug={`chromatic-themes-${scope}`}
                records={filteredThemes.map(
                  (theme): TailorExportProfileRecord => ({
                    id: theme.id,
                    kind: 'Chromatic Theme',
                    title: theme.name,
                    handleOrOwner: theme.ownerId,
                    codeOrVersion: `v${theme.version}`,
                    status: activeThemeRef?.themeId === theme.id ? 'active' : theme.creatorReviewed ? 'reviewed' : 'draft',
                    resonanceScore: scoreChromaticThemeResonance(
                      theme,
                      activeThemeRef?.themeId,
                      calibration?.chromatics?.favoriteColors || []
                    ),
                    resonanceTags: getThemeResonanceTags(theme).map(
                      (t) => t.charAt(0).toUpperCase() + t.slice(1)
                    ),
                    paletteHexes: Object.values(theme.roles).filter(
                      (hex): hex is string => typeof hex === 'string' && hex.trim().length > 0
                    ),
                    touchpoints: collectCardTouchpoints([
                      theme.sourceProvenance,
                      theme.contrastNotes,
                      theme.saturationNotes,
                      theme.gradientDirection,
                      theme.contextualApplication,
                    ]),
                    summary: theme.description || theme.tonalAtmosphere || theme.chromaticRelationships,
                    updatedAt: theme.updatedAt || theme.createdAt,
                  })
                )}
                selectedIds={themeSelectedExportIds}
                onSelectAll={() => setThemeSelectedExportIds(filteredThemes.map((t) => t.id))}
                onClearSelection={() => setThemeSelectedExportIds([])}
                getMetaKey={(r) => `chromatic-theme-actions-${r.id}`}
                sortMode={isThemeOrderCustom ? themeSortMode : 'default'}
                testId={`chromatic-theme-export-${scope}`}
                compact
              />
            </div>
          </div>
          <TailorCategoryFilterPills
            value={themeCategory}
            onChange={setThemeCategory}
            counts={themeCategoryCounts}
            layoutGroupId={`chromatic-theme-category-${scope}`}
            labels={{ active: 'Active', calibration: 'Reviewed', archived: 'Archived' }}
            ariaLabel="Filter chromatic themes by role type"
            testId={`chromatic-theme-category-pills-${scope}`}
            compact
          />
          <TailorResonanceTagBar
            tags={themeResonanceTagCounts}
            selectedTags={themeResonanceTags}
            totalCount={orderedThemes.length}
            onToggle={(tag) =>
              setThemeResonanceTags((prev) => toggleResonanceTag(prev, tag))
            }
            onClear={() => setThemeResonanceTags([])}
            layoutGroupId={`chromatic-theme-resonance-tags-${scope}`}
            ariaLabel="Filter chromatic themes by resonance tag"
            testId={`chromatic-theme-resonance-tags-${scope}`}
            compact
          />
          <TailorMultiSelectFilterBar
            options={themeFacetOptions}
            selectedIds={themeSelectedFacets}
            onToggle={(id) =>
              setThemeSelectedFacets((prev) => toggleFacetSelection(prev, id))
            }
            onClear={() => setThemeSelectedFacets([])}
            matchMode={themeFacetMatchMode}
            onMatchModeChange={setThemeFacetMatchMode}
            ariaLabel="Filter chromatic themes by domain, lineage, or trait tags"
            testId={`chromatic-theme-facet-bar-${scope}`}
            compact
          />
          {filteredThemes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-nous-border bg-white/60 dark:bg-zinc-900/50 p-4 text-center space-y-2">
              <p className="font-serif italic text-xs text-nous-subtle">
                {themeSearchQuery
                  ? `No chromatic themes match “${themeSearchQuery}”.`
                  : themeResonanceTags.length > 0 || themeSelectedFacets.length > 0
                  ? 'No chromatic themes match the selected filters.'
                  : `No chromatic themes in the ${themeCategory} category yet.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setThemeSearchQuery('');
                  setThemeCategory('all');
                  setThemeResonanceTags([]);
                  setThemeSelectedFacets([]);
                }}
                className="px-3 py-1 rounded-full border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] cursor-pointer"
              >
                Show All
              </button>
            </div>
          ) : (
          <LayoutGroup id={`chromatic-theme-grid-${scope}`}>
          <motion.div
            layout
            layoutDependency={filteredThemes.map((t) => t.id).join('|')}
            transition={prefersReducedMotion ? { duration: 0 } : TAILOR_LAYOUT_SPRING}
            onPointerMove={handleTailorTiltPointerMove}
            onPointerLeave={handleTailorTiltPointerLeave}
            onPointerCancel={handleTailorTiltPointerLeave}
            className="tailor-chamber-grid grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-4 pt-2 items-start"
          >
            {filteredThemes.map((theme, idx) => {
              const isSelected = activeThemeRef?.themeId === theme.id;
              const isExpanded = expandedThemeId === theme.id;
              const isDragging = draggedThemeId === theme.id;
              const isDropTarget = dragOverThemeId === theme.id && draggedThemeId !== theme.id;
              const themeResonanceScore = scoreChromaticThemeResonance(
                theme,
                activeThemeRef?.themeId,
                calibration?.chromatics?.favoriteColors || []
              );
              const themeTouchpoints = collectCardTouchpoints([
                theme.sourceProvenance,
                theme.contrastNotes,
                theme.saturationNotes,
                theme.gradientDirection,
                theme.contextualApplication,
              ]);
              return (
                <motion.div
                  key={theme.id}
                  layout="position"
                  layoutDependency={filteredThemes.map((t) => t.id).join('|')}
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
                  data-testid={`chromatic-theme-card-${theme.id}`}
                  data-drop-target={isDropTarget ? 'true' : 'false'}
                  className={`tailor-luminous-card relative will-change-transform rounded-2xl ${
                    isDragging ? 'z-30' : ''
                  }`}
                >
                  <TailorCardSelectCheckbox
                    selected={themeSelectedExportIds.includes(theme.id)}
                    label={theme.name}
                    onToggle={() =>
                      setThemeSelectedExportIds((prev) => toggleSelectedCardId(prev, theme.id))
                    }
                    testId={`chromatic-theme-select-${theme.id}`}
                  />
                  <TailorResonanceBadge
                    score={themeResonanceScore}
                    testId={`chromatic-theme-resonance-${theme.id}`}
                    bookmarkKey={`chromatic-theme-actions-${theme.id}`}
                    bookmarkLabel={theme.name}
                    bookmarkTestId={`chromatic-theme-favorite-${theme.id}`}
                  />
                  <div
                    draggable={themes.length > 1}
                    onDragStart={(e) => {
                      setDraggedThemeId(theme.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', theme.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverThemeId !== theme.id) setDragOverThemeId(theme.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverThemeId === theme.id) setDragOverThemeId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const sourceId = draggedThemeId || e.dataTransfer.getData('text/plain');
                      if (sourceId && sourceId !== theme.id) {
                        commitThemeOrder(
                          moveCardById(orderedThemeIds, sourceId, theme.id),
                          'custom'
                        );
                      }
                      setDraggedThemeId(null);
                      setDragOverThemeId(null);
                    }}
                    onDragEnd={() => {
                      setDraggedThemeId(null);
                      setDragOverThemeId(null);
                    }}
                    onClick={() =>
                      setExpandedThemeId((prev) => (prev === theme.id ? null : theme.id))
                    }
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedThemeId((prev) => (prev === theme.id ? null : theme.id));
                      }
                    }}
                    className={`relative rounded-2xl border p-4 transition-[border-color,background-color] duration-200 overflow-hidden cursor-pointer ${
                      isDropTarget
                        ? 'border-[#109E6C] ring-2 ring-[#109E6C]/50 bg-[#E6F7F0]/60 dark:bg-emerald-950/35'
                        : isSelected
                        ? 'border-transparent shadow-xs'
                        : 'border-nous-border bg-white dark:bg-zinc-900/80 hover:border-[#109E6C]/50'
                    }`}
                  >
                  {isSelected && (
                    <motion.div
                      layoutId={`tailor-chromatic-theme-ring-${scope}`}
                      aria-hidden="true"
                      transition={prefersReducedMotion ? { duration: 0 } : TAILOR_SPRING}
                      className="pointer-events-none absolute inset-0 rounded-2xl border border-[#109E6C] bg-[#E6F7F0]/45 dark:bg-emerald-950/30 shadow-xs"
                    />
                  )}
                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="font-serif text-sm font-semibold text-nous-text truncate">
                          {theme.name}
                        </div>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-nous-subtle shrink-0 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-[#0D7A53]' : ''
                          }`}
                        />
                      </div>
                      <div className="text-[10px] font-mono text-nous-subtle mt-0.5">
                        v{theme.version} · {theme.adherenceMode} ·{' '}
                        {theme.sourceKind.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <div
                      className="flex flex-wrap items-center justify-end gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <TailorTouchpointBadge
                        touchpoints={themeTouchpoints}
                        active={isExpanded}
                        testId={`chromatic-theme-touchpoints-${theme.id}`}
                        onInspect={() =>
                          setExpandedThemeId((prev) => (prev === theme.id ? null : theme.id))
                        }
                      />
                      {themes.length > 1 && (
                        <TailorCardOrderControls
                          label={theme.name}
                          orientation="horizontal"
                          canMovePrev={idx > 0}
                          canMoveNext={idx < filteredThemes.length - 1}
                          testIdPrefix={`chromatic-theme-move-${theme.id}`}
                          onMovePrev={() => {
                            const prevItem = filteredThemes[idx - 1];
                            if (prevItem) {
                              commitThemeOrder(
                                moveCardById(orderedThemeIds, theme.id, prevItem.id),
                                'custom'
                              );
                            }
                          }}
                          onMoveNext={() => {
                            const nextItem = filteredThemes[idx + 1];
                            if (nextItem) {
                              commitThemeOrder(
                                moveCardById(orderedThemeIds, theme.id, nextItem.id),
                                'custom'
                              );
                            }
                          }}
                        />
                      )}
                      <motion.button
                        type="button"
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                        onClick={() =>
                          onSelectThemeRef(
                            isSelected
                              ? undefined
                              : createChromaticThemeRef(theme, theme.adherenceMode)
                          )
                        }
                        className={`px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-[0.12em] border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#109E6C] text-white border-[#109E6C] font-semibold'
                            : 'bg-[#F7F4EE] dark:bg-zinc-800 text-nous-text border-nous-border hover:border-[#109E6C]'
                        }`}
                      >
                        {isSelected ? 'Bound' : 'Use'}
                      </motion.button>
                      <button
                        type="button"
                        onClick={() => openEditTheme(theme)}
                        className="p-1.5 rounded-xl text-nous-subtle hover:text-nous-text border border-nous-border bg-white dark:bg-zinc-900 cursor-pointer"
                        title="Edit theme (creates next version)"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTheme(theme.id)}
                        className="p-1.5 rounded-xl text-nous-subtle hover:text-rose-600 border border-nous-border bg-white dark:bg-zinc-900 cursor-pointer"
                        title="Delete theme"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <TailorCardActionBar
                    profileName={theme.name}
                    testIdPrefix={`chromatic-theme-actions-${theme.id}`}
                    onClone={() => handleCloneTheme(theme)}
                    onExportDna={() => handleExportThemeDna(theme)}
                    className="relative z-10"
                  />

                  <div className="relative z-10 flex items-center gap-1 mt-3">
                    {ROLE_LABELS.map(({ key, label }) => (
                      <div
                        key={key}
                        title={`${label}: ${theme.roles[key]}`}
                        className="h-4 flex-1 rounded-md border border-black/10 transition-colors duration-300"
                        style={{ backgroundColor: theme.roles[key] }}
                      />
                    ))}
                  </div>

                  <TailorCardAccordionDrawer
                    isOpen={isExpanded}
                    drawerKey={`theme-drawer-${theme.id}`}
                    testId={`chromatic-theme-drawer-${theme.id}`}
                    summaryNote={theme.tonalAtmosphere || theme.chromaticRelationships}
                    weights={[
                      {
                        label: 'Adherence Strictness',
                        value: theme.adherenceMode === 'strict' ? 95 : 64,
                      },
                      {
                        label: 'Palette Definition',
                        value: Math.round(
                          (Object.values(theme.roles).filter(Boolean).length / 6) * 100
                        ),
                      },
                      {
                        label: 'Contextual Depth',
                        value: Math.min(
                          100,
                          [
                            theme.tonalAtmosphere,
                            theme.chromaticRelationships,
                            theme.contrastNotes,
                            theme.saturationNotes,
                            theme.contextualApplication,
                          ].filter(Boolean).length * 20
                        ),
                      },
                    ]}
                    toneTags={[
                      theme.adherenceMode,
                      theme.sourceKind.replace(/_/g, ' '),
                      `v${theme.version}`,
                      scope,
                    ]}
                    touchpoints={themeTouchpoints}
                    footer={
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {ROLE_LABELS.map(({ key, label }) => (
                            <div
                              key={key}
                              className="flex items-center gap-1.5 rounded-lg bg-[#F7F4EE]/90 dark:bg-zinc-800/80 border border-nous-border/70 px-2 py-1 min-w-0"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: theme.roles[key] }}
                              />
                              <div className="min-w-0 leading-tight">
                                <div className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle truncate">
                                  {label}
                                </div>
                                <div className="font-mono text-[9.5px] text-nous-text truncate">
                                  {theme.roles[key]}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setInspectedThemeId(theme.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#109E6C]/45 bg-white dark:bg-zinc-900 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] dark:text-emerald-300 hover:bg-[#E6F7F0] dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Inspect Dossier</span>
                          </button>
                        </div>
                      </div>
                    }
                  />
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
          </LayoutGroup>
          )}
        </div>
      )}

      {/* Creator-Reviewed Theme Builder Drawer */}
      {builderOpen && (
        <div className="rounded-3xl border border-[#109E6C]/50 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex items-start justify-between gap-4 border-b border-nous-border pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#109E6C]" />
                <h5 className="font-serif text-lg font-semibold text-nous-text">
                  {draft.id ? 'Edit Chromatic Theme (Next Version)' : 'Compose Chromatic Theme'}
                </h5>
              </div>
              <p className="text-xs text-nous-subtle mt-1">
                {builderMode === 'visual_reference'
                  ? 'Upload a reference image to extract candidate chromatic roles, then refine and confirm.'
                  : builderMode === 'tailor_intelligence'
                  ? 'Synthesized from your Tailor aura and materiality. Review and refine before saving.'
                  : 'Define semantic color roles and optional chromatic relationships.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="p-1.5 rounded-xl text-nous-subtle hover:text-nous-text cursor-pointer"
              aria-label="Close theme builder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {builderMode === 'visual_reference' && (
            <div className="rounded-2xl border border-dashed border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-nous-text">
                  Derive chromatic roles from reference image
                </div>
                <div className="text-[11px] text-nous-subtle mt-0.5">
                  {draft.sourceProvenance || 'Upload any JPG, PNG, or WebP still to sample roles.'}
                </div>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.heic,.heif,.webp,.avif,.png,.jpg,.jpeg"
                  onChange={handleReferenceImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isDeriving}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-4 py-1.5 rounded-full border border-[#109E6C] bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-300 text-[10px] font-mono uppercase tracking-[0.14em] hover:bg-[#109E6C] hover:text-white transition-colors cursor-pointer"
                >
                  {isDeriving ? 'Sampling...' : 'Choose Reference Image'}
                </button>
              </div>
            </div>
          )}

          {/* Theme Name & Default Adherence */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Theme Name
              </label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Limestone Dusk & Oxblood"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-sm font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Default Adherence
              </label>
              <select
                value={draft.adherenceMode}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    adherenceMode: e.target.value as ChromaticAdherenceMode,
                  }))
                }
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs font-mono text-nous-text focus:outline-none focus:border-[#109E6C]"
              >
                <option value="interpretive">Interpretive Guidance (relationships)</option>
                <option value="strict">Strict Palette Adherence (exact roles)</option>
              </select>
            </div>
          </div>

          {/* 6 Semantic Color Roles */}
          <div>
            <div className="text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle mb-2">
              Semantic Chromatic Roles
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {ROLE_LABELS.map(({ key, label, hint }) => (
                <div
                  key={key}
                  className="rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-nous-text">
                      {label}
                    </span>
                    <input
                      type="color"
                      value={draft.roles[key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          roles: { ...prev.roles, [key]: e.target.value.toUpperCase() },
                        }))
                      }
                      aria-label={`${label} color picker`}
                      className="w-6 h-6 rounded-md border border-nous-border bg-white cursor-pointer p-0"
                    />
                  </div>
                  <input
                    type="text"
                    value={draft.roles[key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        roles: { ...prev.roles, [key]: e.target.value.toUpperCase() },
                      }))
                    }
                    className="w-full px-2 py-1 rounded-lg border border-nous-border bg-white dark:bg-zinc-900 text-[11px] font-mono text-nous-text"
                  />
                  <div className="text-[10px] text-nous-subtle leading-tight">{hint}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Chromatic Relationships & Atmospheric Write-ins */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Chromatic Relationships (Optional)
              </label>
              <textarea
                rows={2}
                value={draft.chromaticRelationships}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, chromaticRelationships: e.target.value }))
                }
                placeholder="How primary, neutral, and accent tones hold tension or harmony..."
                className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Tonal Atmosphere (Optional)
              </label>
              <textarea
                rows={2}
                value={draft.tonalAtmosphere}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, tonalAtmosphere: e.target.value }))
                }
                placeholder="e.g., Quiet overcast mineral light with restrained warm undertones"
                className="w-full px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Contrast &amp; Saturation Notes (Optional)
              </label>
              <input
                type="text"
                value={draft.contrastNotes}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, contrastNotes: e.target.value }))
                }
                placeholder="e.g., High ink-to-paper contrast, muted mid-tone saturation"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[9.5px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                Gradients &amp; Contextual Application (Optional)
              </label>
              <input
                type="text"
                value={draft.contextualApplication}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, contextualApplication: e.target.value }))
                }
                placeholder="e.g., Flat mineral fields in print; subtle warm-to-ink veil in motion"
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800 text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>
          </div>

          {/* Creator Review Gate */}
          {draft.needsReviewConfirmation && (
            <label className="flex items-start gap-2.5 rounded-2xl border border-nous-border bg-[#F7F4EE] dark:bg-zinc-800/80 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={reviewChecked}
                onChange={(e) => setReviewChecked(e.target.checked)}
                className="mt-0.5 accent-[#109E6C]"
              />
              <span className="text-xs text-nous-text leading-relaxed">
                I have reviewed these derived or generated chromatic roles and confirm saving them
                as a versioned theme in my library.
              </span>
            </label>
          )}

          {errorMsg && <p className="text-xs text-rose-600">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-nous-border">
            <button
              type="button"
              onClick={() => setBuilderOpen(false)}
              className="min-h-[38px] px-4 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-subtle hover:text-nous-text text-[10px] font-mono uppercase tracking-[0.14em] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveTheme}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[10px] font-mono font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Reviewed Theme
            </button>
          </div>
        </div>
      )}

      <TailorAttributeModal
        open={Boolean(inspectedTheme)}
        onClose={() => setInspectedThemeId(null)}
        eyebrow="CHROMATIC THEME DOSSIER"
        title={inspectedTheme?.name || ''}
        subtitle={
          inspectedTheme
            ? `v${inspectedTheme.version} · ${inspectedTheme.adherenceMode} · ${inspectedTheme.sourceKind.replace(/_/g, ' ')}`
            : undefined
        }
        badge={
          inspectedTheme && activeThemeRef?.themeId === inspectedTheme.id
            ? 'Bound'
            : undefined
        }
        testId="tailor-chromatic-theme-modal"
        footer={
          inspectedTheme ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = inspectedTheme;
                  setInspectedThemeId(null);
                  openEditTheme(target);
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-full border border-nous-border bg-white dark:bg-zinc-900 text-nous-text text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer hover:border-nous-text"
              >
                Edit Next Version
              </button>
              <button
                type="button"
                onClick={() => {
                  const isBound = activeThemeRef?.themeId === inspectedTheme.id;
                  onSelectThemeRef(
                    isBound
                      ? undefined
                      : createChromaticThemeRef(inspectedTheme, inspectedTheme.adherenceMode)
                  );
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white text-[10px] font-mono font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                {activeThemeRef?.themeId === inspectedTheme.id ? 'Unbind Theme' : 'Bind Theme'}
              </button>
            </>
          ) : null
        }
      >
        {inspectedTheme && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {ROLE_LABELS.map(({ key, label, hint }) => (
                <div
                  key={key}
                  className="rounded-2xl border border-nous-border bg-white dark:bg-zinc-900 overflow-hidden"
                >
                  <div
                    className="h-14 w-full border-b border-black/10"
                    style={{ backgroundColor: inspectedTheme.roles[key] }}
                  />
                  <div className="p-2.5 space-y-0.5">
                    <div className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle font-semibold">
                      {label}
                    </div>
                    <div className="font-mono text-xs text-nous-text tabular-nums">
                      {inspectedTheme.roles[key]}
                    </div>
                    <div className="font-sans text-[10.5px] text-nous-subtle leading-snug">
                      {hint}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: 'Tonal Atmosphere', value: inspectedTheme.tonalAtmosphere },
                { label: 'Chromatic Relationships', value: inspectedTheme.chromaticRelationships },
                { label: 'Contrast Notes', value: inspectedTheme.contrastNotes },
                { label: 'Saturation Notes', value: inspectedTheme.saturationNotes },
                { label: 'Gradient Direction', value: inspectedTheme.gradientDirection },
                { label: 'Contextual Application', value: inspectedTheme.contextualApplication },
                { label: 'Source Provenance', value: inspectedTheme.sourceProvenance },
              ]
                .filter((item) => Boolean(item.value && String(item.value).trim()))
                .map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-nous-border bg-white/80 dark:bg-zinc-900/70 p-3.5 space-y-1"
                  >
                    <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                      {item.label}
                    </div>
                    <p className="font-serif italic text-xs text-nous-text leading-relaxed">
                      {item.value}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        )}
      </TailorAttributeModal>
    </div>
  );
};
