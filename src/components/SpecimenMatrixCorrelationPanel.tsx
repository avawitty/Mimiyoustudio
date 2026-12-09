import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  GitCompare,
  Grid3X3,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { DollRecord, VisualReferenceRole } from '../types';
import type {
  StandaloneAttachmentCategory,
  StandaloneReferenceItem,
} from '../utils/standaloneImageCompiler';
import {
  buildCorrelationCuratorialBrief,
  buildSpecimenMatrixGrid,
  compareDollsMultidimensionally,
  correlateCatalogWithDoll,
  CORRELATION_DIMENSIONS,
  createDefaultSpecimenMatrixFilter,
  DEFAULT_DIMENSION_WEIGHTS,
  DIMENSION_WEIGHT_PRESETS,
  extractDollAttributeProfile,
  filterAndSortSpecimenMatrix,
  matrixCellKey,
  type CorrelationDimensionKey,
  type DimensionWeights,
  type MediaModalityFilter,
  type SpecimenMatrixFilterState,
  type SpecimenSortMode,
} from '../utils/specimenMatrixCorrelation';

export interface SpecimenMatrixCorrelationPanelProps {
  catalog: StandaloneReferenceItem[];
  dolls: DollRecord[];
  /** Currently bound reference IDs (e.g. inside StandaloneImageStudio). */
  boundIds?: Set<string>;
  /** Toggle binding a single reference item into the Standalone Plate composer. */
  onToggleBind?: (item: StandaloneReferenceItem) => void;
  /** Batch-attach multiple items (e.g. Focal Doll + top correlated specimens). */
  onBatchBind?: (items: StandaloneReferenceItem[], correlationBrief?: string) => void;
  /** Send a structured correlation critique prompt into Curatorial Salon Dialogue. */
  onCritiqueInSalon?: (brief: string) => void;
  /** Handoff Focal Doll + selected/top correlated items directly to Standalone Plate synthesis. */
  onSynthesizeCorrelated?: (items: StandaloneReferenceItem[], brief: string) => void;
  /** Optional callback to propagate live correlation summary into Standalone Plate compiler. */
  onCorrelationBriefChange?: (brief: string | null) => void;
  /** Optional archive refresh trigger. */
  onRefreshArchive?: () => void;
  isLoadingArchive?: boolean;
  /** Optional local reference upload trigger. */
  onTriggerUpload?: () => void;
  /** 'embedded' fits inside StandaloneImageStudio binder; 'standalone' renders full workbench in Curatorial Salon. */
  layout?: 'embedded' | 'standalone';
  testId?: string;
}

const CATEGORY_LABELS: Record<StandaloneAttachmentCategory, string> = {
  doll: 'Dolls',
  specimen: 'Specimens',
  semantic: 'Semantics',
  wardrobe: 'Wardrobe',
  edit: 'Edits',
  pocket: 'Pocket',
  upload: 'Uploads',
};

const ROLE_SHORT_LABELS: Record<VisualReferenceRole, string> = {
  character: 'Subject',
  garment: 'Garment',
  object: 'Object',
  material: 'Material',
  palette: 'Palette',
  composition: 'Scene',
  editorial: 'Semantic',
  image: 'Plate',
  style: 'Style',
  brand: 'Brand',
};

const MODALITY_OPTIONS: Array<{ id: MediaModalityFilter; label: string }> = [
  { id: 'all', label: 'All Modalities' },
  { id: 'native_visual', label: 'Native Visual' },
  { id: 'any_visual', label: 'Any Image' },
  { id: 'text_only', label: 'Text Directive' },
];

export const SpecimenMatrixCorrelationPanel: React.FC<SpecimenMatrixCorrelationPanelProps> = ({
  catalog,
  dolls,
  boundIds,
  onToggleBind,
  onBatchBind,
  onCritiqueInSalon,
  onSynthesizeCorrelated,
  onCorrelationBriefChange,
  onRefreshArchive,
  isLoadingArchive = false,
  onTriggerUpload,
  layout = 'embedded',
  testId = 'specimen-matrix-correlation-panel',
}) => {
  const [filter, setFilter] = useState<SpecimenMatrixFilterState>(() =>
    createDefaultSpecimenMatrixFilter(dolls[0]?.id || null)
  );
  const [weights, setWeights] = useState<DimensionWeights>(() => ({
    ...DEFAULT_DIMENSION_WEIGHTS,
  }));
  const [activePresetId, setActivePresetId] = useState<string>('balanced');
  const [showMatrixGrid, setShowMatrixGrid] = useState<boolean>(layout === 'standalone');
  const [showWeightControls, setShowWeightControls] = useState<boolean>(layout === 'standalone');
  const [includeBriefInSynthesis, setIncludeBriefInSynthesis] = useState<boolean>(true);
  const [selectedForActionIds, setSelectedForActionIds] = useState<Set<string>>(() => new Set());

  // Automatically default to the first Doll when dolls hydrate and none is chosen yet
  useEffect(() => {
    if (!filter.focalDollId && dolls.length > 0) {
      setFilter((prev) => ({
        ...prev,
        focalDollId: dolls[0].id,
        sortBy: 'correlation',
      }));
    } else if (filter.focalDollId && dolls.length > 0 && !dolls.some((d) => d.id === filter.focalDollId)) {
      setFilter((prev) => ({ ...prev, focalDollId: dolls[0].id }));
    }
  }, [dolls, filter.focalDollId]);

  const focalDoll = useMemo(
    () => dolls.find((d) => d.id === filter.focalDollId) || null,
    [dolls, filter.focalDollId]
  );

  const compareDoll = useMemo(
    () => dolls.find((d) => d.id === filter.compareDollId && d.id !== filter.focalDollId) || null,
    [dolls, filter.compareDollId, filter.focalDollId]
  );

  const focalProfile = useMemo(
    () => (focalDoll ? extractDollAttributeProfile(focalDoll) : null),
    [focalDoll]
  );

  const correlations = useMemo(
    () => correlateCatalogWithDoll(catalog, focalDoll, weights),
    [catalog, focalDoll, weights]
  );

  const dollComparison = useMemo(
    () =>
      focalDoll && compareDoll
        ? compareDollsMultidimensionally(focalDoll, compareDoll, weights)
        : null,
    [focalDoll, compareDoll, weights]
  );

  const matrixGrid = useMemo(
    () => buildSpecimenMatrixGrid(catalog, focalDoll ? correlations : undefined),
    [catalog, focalDoll, correlations]
  );

  const filteredItems = useMemo(
    () => filterAndSortSpecimenMatrix(catalog, filter, focalDoll ? correlations : undefined),
    [catalog, filter, focalDoll, correlations]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of catalog) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [catalog]);

  // Top correlated non-self items for batch actions & live synthesis brief
  const topCorrelatedPairs = useMemo(() => {
    if (!focalDoll) return [];
    return filteredItems
      .filter((item) => item.dollId !== focalDoll.id)
      .map((item) => ({
        item,
        correlation: correlations.get(item.id),
      }))
      .filter(
        (entry): entry is { item: StandaloneReferenceItem; correlation: NonNullable<typeof entry.correlation> } =>
          Boolean(entry.correlation && entry.correlation.compositeScore > 0)
      )
      .sort((a, b) => b.correlation.compositeScore - a.correlation.compositeScore)
      .slice(0, 6);
  }, [filteredItems, focalDoll, correlations]);

  // Propagate live correlation context summary to StandaloneImageStudio compiler
  useEffect(() => {
    if (!onCorrelationBriefChange) return;
    if (!focalDoll || !includeBriefInSynthesis || topCorrelatedPairs.length === 0) {
      onCorrelationBriefChange(null);
      return;
    }
    const brief = buildCorrelationCuratorialBrief({
      doll: focalDoll,
      correlatedItems: topCorrelatedPairs.slice(0, 4),
      filter,
      mode: 'plate_synthesis',
    });
    onCorrelationBriefChange(brief);
  }, [focalDoll, includeBriefInSynthesis, topCorrelatedPairs, filter, onCorrelationBriefChange]);

  const toggleCategory = (cat: StandaloneAttachmentCategory) => {
    setFilter((prev) => {
      const exists = prev.categories.includes(cat);
      return {
        ...prev,
        matrixCell: null,
        categories: exists
          ? prev.categories.filter((c) => c !== cat)
          : [...prev.categories, cat],
      };
    });
  };

  const toggleRole = (role: VisualReferenceRole) => {
    setFilter((prev) => {
      const exists = prev.roles.includes(role);
      return {
        ...prev,
        matrixCell: null,
        roles: exists ? prev.roles.filter((r) => r !== role) : [...prev.roles, role],
      };
    });
  };

  const toggleMatrixCell = (
    category: StandaloneAttachmentCategory,
    role: VisualReferenceRole
  ) => {
    setFilter((prev) => {
      const same =
        prev.matrixCell?.category === category && prev.matrixCell?.role === role;
      return {
        ...prev,
        matrixCell: same ? null : { category, role },
        categories: [],
        roles: [],
      };
    });
  };

  const handleResetFilters = () => {
    setFilter(createDefaultSpecimenMatrixFilter(focalDoll?.id || null));
    setWeights({ ...DEFAULT_DIMENSION_WEIGHTS });
    setActivePresetId('balanced');
  };

  const handleApplyWeightPreset = (presetId: string) => {
    const preset = DIMENSION_WEIGHT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setWeights({ ...preset.weights });
  };

  const handleWeightChange = (key: CorrelationDimensionKey, value: number) => {
    setActivePresetId('custom');
    setWeights((prev) => ({ ...prev, [key]: value }));
  };

  const hasActiveMatrixFilter =
    filter.categories.length > 0 ||
    filter.roles.length > 0 ||
    filter.mediaModality !== 'all' ||
    filter.authorizedOnly ||
    filter.minCorrelation > 0 ||
    Boolean(filter.matrixCell) ||
    Boolean(filter.searchQuery.trim());

  const resolveHandoffSelection = (): {
    items: StandaloneReferenceItem[];
    pairs: typeof topCorrelatedPairs;
  } => {
    const picked: StandaloneReferenceItem[] = [];
    const seen = new Set<string>();
    const add = (it?: StandaloneReferenceItem) => {
      if (!it || seen.has(it.id) || !it.allowGeneration) return;
      seen.add(it.id);
      picked.push(it);
    };

    // Always include the Focal Doll canonical item if present
    if (focalDoll) {
      add(catalog.find((c) => c.id === `doll:${focalDoll.id}`));
    }

    // Prefer explicitly selected/bound items first, otherwise top 3 correlated items
    const activeIds = boundIds && boundIds.size > 0 ? boundIds : selectedForActionIds;
    if (activeIds.size > 0) {
      for (const item of filteredItems) {
        if (activeIds.has(item.id)) add(item);
      }
    }
    if (picked.length <= 1) {
      for (const pair of topCorrelatedPairs.slice(0, 3)) {
        add(pair.item);
      }
    }

    const pairs = picked
      .filter((it) => it.dollId !== focalDoll?.id)
      .map((item) => ({
        item,
        correlation: correlations.get(item.id),
      }))
      .filter(
        (entry): entry is { item: StandaloneReferenceItem; correlation: NonNullable<typeof entry.correlation> } =>
          Boolean(entry.correlation)
      );

    return { items: picked, pairs: pairs.length > 0 ? pairs : topCorrelatedPairs };
  };

  const handleAttachTopCorrelated = () => {
    if (!onBatchBind) return;
    const { items, pairs } = resolveHandoffSelection();
    if (items.length === 0) return;
    const brief = focalDoll
      ? buildCorrelationCuratorialBrief({
          doll: focalDoll,
          correlatedItems: pairs,
          filter,
          mode: 'plate_synthesis',
        })
      : undefined;
    onBatchBind(items, brief);
  };

  const handleCritiqueClick = () => {
    if (!onCritiqueInSalon || !focalDoll) return;
    const { pairs } = resolveHandoffSelection();
    const brief = buildCorrelationCuratorialBrief({
      doll: focalDoll,
      correlatedItems: pairs,
      filter,
      mode: 'salon_critique',
    });
    onCritiqueInSalon(brief);
  };

  const handleSynthesizeClick = () => {
    if (!onSynthesizeCorrelated) return;
    const { items, pairs } = resolveHandoffSelection();
    const brief = focalDoll
      ? buildCorrelationCuratorialBrief({
          doll: focalDoll,
          correlatedItems: pairs,
          filter,
          mode: 'plate_synthesis',
        })
      : `Compose a museum-grade editorial plate uniting ${items.map((i) => `@${i.handle}`).join(', ')}.`;
    onSynthesizeCorrelated(items, brief);
  };

  const toggleStandaloneSelection = (id: string) => {
    setSelectedForActionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isStandalone = layout === 'standalone';
  const availableCategories: StandaloneAttachmentCategory[] = [
    'doll',
    'specimen',
    'semantic',
    'wardrobe',
    'edit',
    'pocket',
    ...(categoryCounts.upload ? (['upload'] as const) : []),
  ];

  return (
    <div
      data-testid={testId}
      className="border border-black/12 dark:border-white/12 bg-white dark:bg-[#171615] p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-black/8 dark:border-white/8">
        <div>
          <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-black/60 dark:text-white/60 block">
            Specimen Matrix &amp; Multidimensional Doll Correlation
          </span>
          <p className="mt-0.5 text-[11px] font-serif italic text-black/60 dark:text-white/60">
            Cross-filter Dolls, Specimens, Semantics, Wardrobe, Edits &amp; Pocket across 5 deterministic attribute axes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="toggle-matrix-grid-btn"
            aria-pressed={showMatrixGrid}
            onClick={() => setShowMatrixGrid((v) => !v)}
            className={`px-2.5 py-1.5 border text-[9px] font-mono uppercase tracking-[0.15em] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showMatrixGrid
                ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                : 'border-black/15 dark:border-white/15 text-black/75 dark:text-white/75 hover:border-black dark:hover:border-white'
            }`}
          >
            <Grid3X3 className="w-3 h-3" />
            <span>Matrix Grid</span>
          </button>

          <button
            type="button"
            data-testid="toggle-dimension-weights-btn"
            aria-pressed={showWeightControls}
            onClick={() => setShowWeightControls((v) => !v)}
            className={`px-2.5 py-1.5 border text-[9px] font-mono uppercase tracking-[0.15em] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showWeightControls
                ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                : 'border-black/15 dark:border-white/15 text-black/75 dark:text-white/75 hover:border-black dark:hover:border-white'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Axis Weights</span>
          </button>

          {onTriggerUpload && (
            <button
              type="button"
              onClick={onTriggerUpload}
              className="px-2.5 py-1.5 border border-black/15 dark:border-white/15 text-[9px] font-mono uppercase tracking-[0.15em] text-black dark:text-white hover:border-black dark:hover:border-white flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>Upload Ref</span>
            </button>
          )}

          {onRefreshArchive && (
            <button
              type="button"
              onClick={onRefreshArchive}
              disabled={isLoadingArchive}
              title="Refresh cross-chamber archive"
              className="p-1.5 border border-black/15 dark:border-white/15 text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingArchive ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: MULTIDIMENSIONAL DOLL ATTRIBUTE CORRELATION BAR */}
      <div className="p-3.5 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5 space-y-1">
            <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/55 dark:text-white/55">
              Focal Doll (Correlation Anchor)
            </label>
            <select
              aria-label="Focal Doll for multidimensional correlation"
              data-testid="focal-doll-select"
              value={filter.focalDollId || ''}
              onChange={(e) => {
                const nextId = e.target.value || null;
                setFilter((prev) => ({
                  ...prev,
                  focalDollId: nextId,
                  compareDollId: prev.compareDollId === nextId ? null : prev.compareDollId,
                  sortBy: nextId ? 'correlation' : 'category',
                }));
              }}
              className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-white dark:bg-[#191817] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none"
            >
              <option value="">None (Unranked Matrix View)</option>
              {dolls.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                  {d.characterMeta?.style?.finish ? ` · ${d.characterMeta.style.finish}` : ''}
                  {d.characterMeta?.style?.clothingTone
                    ? ` / ${d.characterMeta.style.clothingTone.replace(/_/g, ' ')}`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4 space-y-1">
            <label className="block text-[9px] font-mono uppercase tracking-[0.18em] text-black/55 dark:text-white/55">
              Compare Doll (Optional 5-Axis Diff)
            </label>
            <select
              aria-label="Secondary Doll for side-by-side comparison"
              data-testid="compare-doll-select"
              value={filter.compareDollId || ''}
              disabled={!focalDoll || dolls.length < 2}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  compareDollId: e.target.value || null,
                }))
              }
              className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-white dark:bg-[#191817] border border-black/15 dark:border-white/15 text-black dark:text-white focus:outline-none disabled:opacity-45"
            >
              <option value="">No comparison</option>
              {dolls
                .filter((d) => d.id !== filter.focalDollId)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    vs. {d.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="sm:col-span-3 space-y-1">
            <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.16em] text-black/55 dark:text-white/55">
              <span>Min Affinity</span>
              <span className="tabular-nums text-black dark:text-white">
                {filter.minCorrelation}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Minimum correlation percentage threshold"
              data-testid="min-correlation-slider"
              min={0}
              max={85}
              step={5}
              disabled={!focalDoll}
              value={filter.minCorrelation}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  minCorrelation: Number(e.target.value),
                }))
              }
              className="w-full accent-[#8A5A36] dark:accent-[#D9B694] cursor-pointer disabled:opacity-40"
            />
          </div>
        </div>

        {/* Focal Doll Extracted Attribute Profile Strip */}
        {focalProfile ? (
          <div className="pt-2.5 border-t border-black/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-black/65 dark:text-white/65">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="uppercase tracking-[0.16em] text-black dark:text-white font-medium">
                {focalProfile.dollName}
              </span>
              {focalProfile.finish && <span>· Finish: {focalProfile.finish}</span>}
              {focalProfile.clothingTone && (
                <span>· Tone: {focalProfile.clothingTone.replace(/_/g, ' ')}</span>
              )}
              {focalProfile.simulationIntensity && (
                <span>· Sim: {focalProfile.simulationIntensity}</span>
              )}
              {focalProfile.traits.length > 0 && (
                <span className="text-black/50 dark:text-white/50">
                  · Traits: {focalProfile.traits.slice(0, 4).join(', ')}
                </span>
              )}
              <span className="tabular-nums text-black/45 dark:text-white/45">
                · {focalProfile.manifestationCount} manif · {focalProfile.stampCount} stamps
              </span>
            </div>

            {onCorrelationBriefChange && (
              <label className="inline-flex items-center gap-1.5 text-[9px] uppercase tracking-[0.14em] text-black/65 dark:text-white/65 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={includeBriefInSynthesis}
                  onChange={(e) => setIncludeBriefInSynthesis(e.target.checked)}
                  className="accent-black dark:accent-white"
                />
                <span>Inject Correlation Brief</span>
              </label>
            )}
          </div>
        ) : (
          <p className="pt-2 border-t border-black/8 dark:border-white/8 text-[11px] font-serif italic text-black/50 dark:text-white/50">
            {dolls.length === 0
              ? 'No Doll Passports saved yet. Create a Doll in Specimen Cabinet to unlock 5-axis multidimensional correlation across your archive.'
              : 'Select a Focal Doll above to score and rank every Specimen, Semantic slip, Wardrobe piece, Edit, and Pocket artifact across 5 attribute axes.'}
          </p>
        )}

        {/* Dimension Weight Presets & 5-Axis Sliders */}
        {showWeightControls && (
          <div
            data-testid="dimension-weights-drawer"
            className="pt-3 border-t border-black/10 dark:border-white/10 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-black/55 dark:text-white/55">
                Dimensional Weighting Presets
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {DIMENSION_WEIGHT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={activePresetId === preset.id}
                    onClick={() => handleApplyWeightPreset(preset.id)}
                    className={`px-2 py-1 text-[9px] font-mono uppercase tracking-[0.13em] border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      activePresetId === preset.id
                        ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                        : 'border-black/15 dark:border-white/15 text-black/65 dark:text-white/65 hover:border-black dark:hover:border-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {CORRELATION_DIMENSIONS.map((dim) => (
                <div key={dim.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.13em] text-black/65 dark:text-white/65">
                    <span title={dim.description}>{dim.shortLabel}</span>
                    <span className="tabular-nums text-black dark:text-white">
                      {weights[dim.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label={`${dim.label} correlation weight`}
                    min={0}
                    max={100}
                    step={5}
                    value={weights[dim.key]}
                    onChange={(e) => handleWeightChange(dim.key, Number(e.target.value))}
                    className="w-full accent-[#8A5A36] dark:accent-[#D9B694] cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Optional Doll-to-Doll Multidimensional Comparison */}
        {dollComparison && (
          <div
            data-testid="doll-comparison-card"
            className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[9.5px] font-mono uppercase tracking-[0.16em] text-black dark:text-white">
                <GitCompare className="w-3.5 h-3.5 text-[#8A5A36] dark:text-[#D9B694]" />
                <span>
                  {dollComparison.dollAName} × {dollComparison.dollBName}
                </span>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8A5A36] dark:text-[#D9B694] tabular-nums font-semibold">
                {dollComparison.compositeAffinity}% Composite Affinity
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {CORRELATION_DIMENSIONS.map((dim) => {
                const d = dollComparison.dimensions[dim.key];
                return (
                  <div
                    key={dim.key}
                    className="p-2 border border-black/10 dark:border-white/10 bg-white dark:bg-[#171615] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[8.5px] font-mono uppercase tracking-[0.12em] text-black/55 dark:text-white/55">
                      <span>{dim.shortLabel}</span>
                      <span className="tabular-nums text-black dark:text-white">{d.score}%</span>
                    </div>
                    <div className="h-1 w-full bg-black/8 dark:bg-white/10">
                      <div
                        className="h-full bg-[#8A5A36] dark:bg-[#D9B694]"
                        style={{ width: `${d.score}%` }}
                      />
                    </div>
                    <p className="text-[9px] font-mono text-black/55 dark:text-white/55 truncate">
                      {d.sharedTokens.length > 0
                        ? d.sharedTokens.slice(0, 3).join(' · ')
                        : 'Divergent axis'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: MULTI-AXIS SPECIMEN MATRIX FILTER CONTROLS */}
      <div className="space-y-2.5">
        {/* Chamber Multi-Select Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50 mr-1">
            Chambers:
          </span>
          <button
            type="button"
            aria-pressed={filter.categories.length === 0 && !filter.matrixCell}
            onClick={() =>
              setFilter((prev) => ({ ...prev, categories: [], matrixCell: null }))
            }
            className={`px-2 py-1 text-[9px] font-mono uppercase tracking-[0.14em] border whitespace-nowrap shrink-0 cursor-pointer ${
              filter.categories.length === 0 && !filter.matrixCell
                ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                : 'border-black/15 dark:border-white/15 text-black/65 dark:text-white/65 hover:border-black dark:hover:border-white'
            }`}
          >
            All <span className="opacity-65 tabular-nums">({catalog.length})</span>
          </button>
          {availableCategories.map((cat) => {
            const active =
              filter.categories.includes(cat) || filter.matrixCell?.category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                data-testid={`matrix-cat-${cat}`}
                onClick={() => toggleCategory(cat)}
                className={`px-2 py-1 text-[9px] font-mono uppercase tracking-[0.14em] border whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                    : 'border-black/15 dark:border-white/15 text-black/65 dark:text-white/65 hover:border-black dark:hover:border-white'
                }`}
              >
                {CATEGORY_LABELS[cat]}{' '}
                <span className="opacity-65 tabular-nums">({categoryCounts[cat] || 0})</span>
              </button>
            );
          })}
        </div>

        {/* Role Multi-Select Row */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-black/50 dark:text-white/50 mr-1">
            Roles:
          </span>
          {matrixGrid.roles.map((role) => {
            const active =
              filter.roles.includes(role) || filter.matrixCell?.role === role;
            return (
              <button
                key={role}
                type="button"
                aria-pressed={active}
                data-testid={`matrix-role-${role}`}
                onClick={() => toggleRole(role)}
                className={`px-2 py-0.5 text-[9px] font-mono uppercase tracking-[0.13em] border whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#8A5A36] text-white dark:bg-[#D9B694] dark:text-black border-[#8A5A36] dark:border-[#D9B694]'
                    : 'border-black/12 dark:border-white/12 text-black/60 dark:text-white/60 hover:border-black/45 dark:hover:border-white/45'
                }`}
              >
                {ROLE_SHORT_LABELS[role] || role}{' '}
                <span className="opacity-65 tabular-nums">
                  ({matrixGrid.colTotals[role] || 0})
                </span>
              </button>
            );
          })}
        </div>

        {/* Search + Modality + Sort + Authorized + Reset */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <div className="sm:col-span-5 relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
            <input
              type="text"
              value={filter.searchQuery}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, searchQuery: e.target.value }))
              }
              placeholder="Search material, palette, motif, maker, @handle..."
              className="w-full pl-8 pr-3 py-1.5 text-[11px] bg-[#FAF8F5] dark:bg-[#11100F] border border-black/12 dark:border-white/12 text-black dark:text-white placeholder:text-black/35 dark:placeholder:text-white/35 focus:outline-none focus:border-black dark:focus:border-white"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filter by media modality"
              value={filter.mediaModality}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  mediaModality: e.target.value as MediaModalityFilter,
                }))
              }
              className="w-full px-2 py-1.5 text-[10px] font-mono bg-[#FAF8F5] dark:bg-[#11100F] border border-black/12 dark:border-white/12 text-black dark:text-white focus:outline-none"
            >
              {MODALITY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              aria-label="Sort specimen matrix"
              value={filter.sortBy}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  sortBy: e.target.value as SpecimenSortMode,
                }))
              }
              className="w-full px-2 py-1.5 text-[10px] font-mono bg-[#FAF8F5] dark:bg-[#11100F] border border-black/12 dark:border-white/12 text-black dark:text-white focus:outline-none"
            >
              <option value="correlation">Sort: Correlation</option>
              <option value="category">Sort: Chamber</option>
              <option value="visual_ready">Sort: Visual Ready</option>
              <option value="title">Sort: Title A–Z</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-[0.12em] text-black/65 dark:text-white/65 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={filter.authorizedOnly}
                onChange={(e) =>
                  setFilter((prev) => ({ ...prev, authorizedOnly: e.target.checked }))
                }
                className="accent-black dark:accent-white"
              />
              <span>Auth</span>
            </label>

            {hasActiveMatrixFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset specimen matrix filters"
                className="px-2 py-1 text-[9px] font-mono uppercase tracking-[0.12em] text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 3: INTERACTIVE CHAMBER × ROLE SPECIMEN MATRIX GRID */}
      {showMatrixGrid && (
        <div
          data-testid="specimen-matrix-crosstab-grid"
          className="border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#11100F] p-3 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[9px] font-mono uppercase tracking-[0.18em] text-black/60 dark:text-white/60">
              Chamber × Role Intersection Matrix (Click any cell to isolate)
            </span>
            {filter.matrixCell && (
              <button
                type="button"
                onClick={() => setFilter((prev) => ({ ...prev, matrixCell: null }))}
                className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#8A5A36] dark:text-[#D9B694] hover:underline cursor-pointer"
              >
                Clear cell: {CATEGORY_LABELS[filter.matrixCell.category]} ×{' '}
                {ROLE_SHORT_LABELS[filter.matrixCell.role]}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[9.5px] font-mono">
              <thead>
                <tr className="border-b border-black/12 dark:border-white/12 text-black/50 dark:text-white/50">
                  <th className="py-1.5 pr-2 text-left uppercase tracking-[0.14em] font-normal">
                    Chamber
                  </th>
                  {matrixGrid.roles.map((role) => (
                    <th
                      key={role}
                      className="py-1.5 px-1.5 text-center uppercase tracking-[0.12em] font-normal whitespace-nowrap"
                    >
                      {ROLE_SHORT_LABELS[role] || role}
                    </th>
                  ))}
                  <th className="py-1.5 pl-2 text-right uppercase tracking-[0.12em] font-normal">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {matrixGrid.categories.map((cat) => (
                  <tr
                    key={cat}
                    className="border-b border-black/6 dark:border-white/6 last:border-b-0"
                  >
                    <td className="py-1.5 pr-2 uppercase tracking-[0.14em] text-black/75 dark:text-white/75 whitespace-nowrap">
                      {CATEGORY_LABELS[cat]}
                    </td>
                    {matrixGrid.roles.map((role) => {
                      const cell = matrixGrid.cells[matrixCellKey(cat, role)];
                      const count = cell?.count || 0;
                      const isSelected =
                        filter.matrixCell?.category === cat &&
                        filter.matrixCell?.role === role;
                      const avg = cell?.avgCorrelation;
                      return (
                        <td key={role} className="p-0.5 text-center">
                          {count > 0 ? (
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              data-testid={`matrix-cell-${cat}-${role}`}
                              onClick={() => toggleMatrixCell(cat, role)}
                              className={`w-full min-w-[44px] py-1 px-1.5 border tabular-nums cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-semibold'
                                  : avg !== null && avg >= 55
                                    ? 'bg-[#8A5A36]/15 dark:bg-[#D9B694]/18 border-[#8A5A36]/35 dark:border-[#D9B694]/35 text-black dark:text-white hover:border-black dark:hover:border-white'
                                    : 'bg-white dark:bg-[#171615] border-black/10 dark:border-white/10 text-black/80 dark:text-white/80 hover:border-black dark:hover:border-white'
                              }`}
                            >
                              <div>{count}</div>
                              {avg !== null && (
                                <div className="text-[8px] opacity-70">{avg}%</div>
                              )}
                            </button>
                          ) : (
                            <span className="text-black/20 dark:text-white/20">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="py-1.5 pl-2 text-right tabular-nums text-black/55 dark:text-white/55">
                      {matrixGrid.rowTotals[cat] || 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 4: RESULTS SUMMARY + CROSS-CHAMBER HANDOFF ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/8 dark:border-white/8">
        <div className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-black/55 dark:text-white/55 tabular-nums">
          Showing {filteredItems.length} of {catalog.length} archive records
          {focalDoll ? ` · Ranked for ${focalDoll.name}` : ''}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onBatchBind && focalDoll && topCorrelatedPairs.length > 0 && (
            <button
              type="button"
              data-testid="attach-top-correlated-btn"
              onClick={handleAttachTopCorrelated}
              className="px-2.5 py-1.5 border border-black dark:border-white bg-black text-white dark:bg-white dark:text-black text-[9px] font-mono uppercase tracking-[0.15em] flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Attach Focal Doll + Top Correlated</span>
            </button>
          )}

          {onCritiqueInSalon && focalDoll && (
            <button
              type="button"
              data-testid="salon-critique-correlated-btn"
              onClick={handleCritiqueClick}
              className="px-2.5 py-1.5 border border-black/20 dark:border-white/20 text-[9px] font-mono uppercase tracking-[0.15em] text-black dark:text-white hover:border-black dark:hover:border-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MessageSquare className="w-3 h-3" />
              <span>Critique in Salon Dialogue</span>
            </button>
          )}

          {onSynthesizeCorrelated && filteredItems.length > 0 && (
            <button
              type="button"
              data-testid="salon-synthesize-correlated-btn"
              onClick={handleSynthesizeClick}
              className="px-2.5 py-1.5 bg-black text-white dark:bg-white dark:text-black text-[9px] font-mono uppercase tracking-[0.15em] flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap cursor-pointer"
            >
              <span>Synthesize Correlated Plate</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* SECTION 5: CORRELATED SPECIMEN ROSTER */}
      <div
        className={`${
          isStandalone ? 'max-h-[480px]' : 'max-h-[340px]'
        } overflow-y-auto pr-1 grid grid-cols-1 ${
          isStandalone ? 'md:grid-cols-2 gap-3' : 'sm:grid-cols-2 gap-2.5'
        }`}
      >
        {filteredItems.length === 0 ? (
          <div className="col-span-full py-7 text-center text-[11px] font-serif italic text-black/50 dark:text-white/50">
            No archive specimens satisfy the active Specimen Matrix filters or minimum correlation threshold. Lower the affinity slider or reset the matrix.
          </div>
        ) : (
          filteredItems.map((item) => {
            const isBound = boundIds ? boundIds.has(item.id) : selectedForActionIds.has(item.id);
            const corr = focalDoll ? correlations.get(item.id) : undefined;
            const handleItemAction = () => {
              if (onToggleBind) onToggleBind(item);
              else toggleStandaloneSelection(item.id);
            };

            return (
              <div
                key={item.id}
                data-testid={`matrix-item-${item.id}`}
                className={`p-3 border transition-colors space-y-2 ${
                  isBound
                    ? 'border-black dark:border-white bg-[#FAF8F5] dark:bg-[#1E1C1A]'
                    : 'border-black/10 dark:border-white/10 hover:border-black/35 dark:hover:border-white/35 bg-white dark:bg-[#141312]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-11 h-11 object-cover border border-black/10 dark:border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 shrink-0 border border-black/10 dark:border-white/10 bg-[#FAF8F5] dark:bg-[#1B1A18] flex items-center justify-center text-[8px] font-mono uppercase tracking-wider text-black/50 dark:text-white/50">
                      {item.category.slice(0, 4)}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-black dark:text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[9px] font-mono uppercase tracking-[0.12em] text-black/45 dark:text-white/45 truncate">
                          {item.subtitle} · {ROLE_SHORT_LABELS[item.defaultRole] || item.defaultRole}
                          {item.nativeImageInput ? ' · Visual' : ' · Text'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {corr && (
                          <span
                            title={`Weighted 5-axis correlation with ${focalDoll?.name}`}
                            className="text-[10px] font-mono font-semibold tabular-nums text-[#8A5A36] dark:text-[#D9B694]"
                          >
                            {corr.compositeScore}%
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={handleItemAction}
                          disabled={!item.allowGeneration}
                          className={`px-2 py-1 text-[9px] font-mono uppercase tracking-[0.14em] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                            isBound
                              ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                              : 'border-black/20 dark:border-white/20 text-black/75 dark:text-white/75 hover:border-black dark:hover:border-white'
                          } disabled:opacity-40`}
                        >
                          {onToggleBind
                            ? isBound
                              ? 'Bound'
                              : '+ Attach'
                            : isBound
                              ? 'Selected'
                              : '+ Select'}
                        </button>
                      </div>
                    </div>

                    <p className="mt-1 text-[10px] text-black/60 dark:text-white/60 line-clamp-2 leading-snug">
                      {item.summary}
                    </p>
                  </div>
                </div>

                {/* 5-Axis Dimensional Correlation Profile */}
                {corr && (
                  <div className="pt-2 border-t border-black/8 dark:border-white/8 space-y-1.5">
                    <div className="grid grid-cols-5 gap-1.5">
                      {CORRELATION_DIMENSIONS.map((dim) => {
                        const score = corr.dimensions[dim.key].score;
                        return (
                          <div key={dim.key} className="space-y-0.5">
                            <div className="flex items-center justify-between text-[8px] font-mono uppercase text-black/50 dark:text-white/50">
                              <span>{dim.shortLabel.slice(0, 3)}</span>
                              <span className="tabular-nums text-black/75 dark:text-white/75">
                                {score}
                              </span>
                            </div>
                            <div className="h-1 w-full bg-black/8 dark:bg-white/10">
                              <div
                                className={`h-full ${
                                  dim.key === corr.dominantDimension && score > 0
                                    ? 'bg-[#8A5A36] dark:bg-[#D9B694]'
                                    : 'bg-black/45 dark:bg-white/45'
                                }`}
                                style={{ width: `${score}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="text-[9px] font-mono text-black/55 dark:text-white/55 truncate">
                      {corr.sharedTokens.length > 0 ? (
                        <>
                          <span className="uppercase tracking-[0.12em] text-black/40 dark:text-white/40">
                            Matched:{' '}
                          </span>
                          {corr.sharedTokens.slice(0, 5).join(' · ')}
                        </>
                      ) : (
                        <span className="italic opacity-70">
                          Distinctive contrast specimen (0 overlapping attribute tokens)
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
