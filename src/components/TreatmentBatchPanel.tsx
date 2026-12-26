import React, { useState, useRef, useMemo } from 'react';
import {
  ProcessedAssetProvenance,
  TreatmentCalibrationParams,
  TreatmentRecipe,
} from '../types';
import {
  editImageWithTreatmentSpec,
  analyzeTreatmentBatchCoherence,
} from '../services/geminiService';
import {
  saveLocalAssetProvenance,
  saveLocalTreatmentDerivative,
} from '../services/localArchive';
import { addToPocket } from '../services/firebase';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import { registerDollManifestationAndStamp } from '../utils/dollPassport';
import { buildCanonicalUrn } from '../utils/canonicalEntityRef';
import {
  applyTreatmentNegativeToTargetImage,
  BatchCoherenceReport,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  normalizeTreatmentCalibration,
  runBoundedBatchQueue,
} from '../utils/treatmentCompiler';
import {
  createPngExportAsset,
  distributePngAssets,
  exportImageSourceAsPngBlob,
  sanitizePngFilename,
} from '../utils/pngExportEngine';
import {
  auditBatchCoherenceLocally,
  renderTreatedImageLocally,
} from '../utils/darkroomOpticalEngine';
import { useTheme } from '../contexts/ThemeContext';
import {
  Check,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  AlertTriangle,
  Bookmark,
  SplitSquareVertical,
  Grid,
} from 'lucide-react';

interface BatchQueueItem {
  id: string;
  name: string;
  originalUrl: string;
  treatedUrl?: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  error?: string;
  model?: string;
  latencyMs?: number;
  approved?: boolean;
  savedToPocket?: boolean;
  savedToPassport?: boolean;
  provenanceId?: string;
  catalogueCode?: string;
  treatmentVersion?: number;
  sourceImageId?: string;
}

interface TreatmentBatchPanelProps {
  uid: string;
  recipes: TreatmentRecipe[];
  selectedRecipeId: string | null;
  onSelectRecipe: (recipe: TreatmentRecipe) => void;
  onUseInStudio?: (recipe: TreatmentRecipe) => void;
  onOpenCabinet?: () => void;
}

const DEFAULT_BATCH_ITEMS: BatchQueueItem[] = [
  {
    id: 'batch_specimen_01',
    name: 'Travertine Oculi Specimen 01.jpeg',
    originalUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    status: 'queued',
  },
  {
    id: 'batch_specimen_02',
    name: 'Silver Ring Mineral Form.jpeg',
    originalUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
    status: 'queued',
  },
];

export const TreatmentBatchPanel: React.FC<TreatmentBatchPanelProps> = ({
  uid,
  recipes,
  selectedRecipeId,
  onSelectRecipe,
  onUseInStudio,
  onOpenCabinet,
}) => {
  const { currentPalette } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeRecipes = useMemo(
    () => recipes.filter((r) => r.status !== 'archived'),
    [recipes]
  );

  const activeRecipe = useMemo(() => {
    if (selectedRecipeId) {
      const found = activeRecipes.find((r) => r.id === selectedRecipeId);
      if (found) return found;
    }
    return activeRecipes[0] || null;
  }, [activeRecipes, selectedRecipeId]);

  const [overrideCal, setOverrideCal] = useState<TreatmentCalibrationParams | null>(null);
  const [intensity, setIntensity] = useState<number>(85);
  const [batchEngine, setBatchEngine] = useState<'local_optical' | 'nano_banana'>('local_optical');
  const [customNote, setCustomNote] = useState<string>('');
  const [queueItems, setQueueItems] = useState<BatchQueueItem[]>(DEFAULT_BATCH_ITEMS);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchStatusMsg, setBatchStatusMsg] = useState<string | null>(null);
  const [showCompareItemId, setShowCompareItemId] = useState<string | null>(null);

  const [isAuditing, setIsAuditing] = useState(false);
  const [coherenceReport, setCoherenceReport] = useState<BatchCoherenceReport | null>(null);

  // Reset inline tweak overrides when user picks a different preset card
  React.useEffect(() => {
    setOverrideCal(null);
  }, [activeRecipe?.id, activeRecipe?.version]);

  const effectiveCalibration = useMemo(() => {
    if (overrideCal) return overrideCal;
    if (!activeRecipe) return normalizeTreatmentCalibration(null);
    return normalizeTreatmentCalibration(activeRecipe.calibration || activeRecipe.parameters);
  }, [overrideCal, activeRecipe]);

  const effectiveTreatment: TreatmentRecipe | null = useMemo(() => {
    if (!activeRecipe) return null;
    const spec = compileTreatmentSpecFromCalibration({
      title: activeRecipe.name,
      editorialCommentary: activeRecipe.editorialCommentary || activeRecipe.description,
      calibration: effectiveCalibration,
      positiveInstructions:
        activeRecipe.machineEditSpec?.positiveInstructions ||
        activeRecipe.generativePrompt ||
        activeRecipe.modelTransformPrompt,
      preservationConstraints: activeRecipe.machineEditSpec?.preservationConstraints,
      negativeConstraints: activeRecipe.machineEditSpec?.negativeConstraints,
      intensity,
      targetModel: activeRecipe.machineEditSpec?.targetModel,
    });
    return {
      ...activeRecipe,
      calibration: effectiveCalibration,
      machineEditSpec: spec,
    };
  }, [activeRecipe, effectiveCalibration, intensity]);

  const cssPreview = useMemo(
    () => computeCalibrationCssPreview(effectiveCalibration),
    [effectiveCalibration]
  );

  const handleUploadFiles = (files: File[]) => {
    files.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = String(ev.target?.result || '');
        setQueueItems((prev) => [
          ...prev,
          {
            id: `batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            originalUrl: dataUrl,
            status: 'queued',
          },
        ]);
      };
      reader.readAsDataURL(f);
    });
  };

  const processSingleItem = async (
    item: BatchQueueItem,
    treatment: TreatmentRecipe
  ): Promise<BatchQueueItem> => {
    let editedImageUrl: string;
    let editedModel: string;
    let editedLatencyMs: number;
    let resolvedPrompt = treatment.machineEditSpec?.compiledPrompt || treatment.name;

    if (batchEngine === 'local_optical') {
      const localRes = await renderTreatedImageLocally({
        imageUrl: item.originalUrl,
        calibration: treatment.calibration || treatment.parameters,
        intensity,
        maxDimension: 1440,
        outputMime: 'image/jpeg',
        quality: 0.9,
      });
      editedImageUrl = localRes.imageUrl;
      editedModel = localRes.model;
      editedLatencyMs = localRes.latencyMs;
    } else {
      const edited = await editImageWithTreatmentSpec({
        imageUrl: item.originalUrl,
        treatment,
        intensity,
        customAdjustment: customNote.trim() || undefined,
      });
      editedImageUrl = edited.imageUrl;
      editedModel = edited.model;
      editedLatencyMs = edited.latencyMs;
      resolvedPrompt = edited.resolvedSpec.compiledPrompt;
    }

    const provRecord: ProcessedAssetProvenance = {
      id: `prov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      originalAssetRef: item.originalUrl,
      outputAssetRef: editedImageUrl,
      treatmentId: treatment.id,
      treatmentTitle: treatment.name,
      treatmentVersion: treatment.version || 1,
      resolvedSpec: resolvedPrompt,
      model: editedModel,
      executionMode: 'batch_edit',
      status: 'completed',
      latencyMs: editedLatencyMs,
      approvalState: 'approved',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    saveLocalAssetProvenance(uid, provRecord);

    const derivativeRecord = applyTreatmentNegativeToTargetImage({
      negative: treatment,
      ownerId: uid,
      targetImageId: item.id,
      targetImageLabel: item.name,
      targetImageUrl: item.originalUrl,
      outputImageUrl: editedImageUrl,
      intensity,
      modelUsed: editedModel,
    });
    saveLocalTreatmentDerivative(uid, derivativeRecord);

    return {
      ...item,
      status: 'completed',
      treatedUrl: editedImageUrl,
      error: undefined,
      model: editedModel,
      latencyMs: editedLatencyMs,
      approved: true,
      provenanceId: provRecord.id,
      catalogueCode: derivativeRecord.catalogueCode,
      treatmentVersion: derivativeRecord.treatmentVersion,
      sourceImageId: derivativeRecord.sourceImageId,
    };
  };

  const handleRunBatch = async (targetIds?: string[]) => {
    if (!effectiveTreatment || queueItems.length === 0) return;
    const itemsToProcess = targetIds?.length
      ? queueItems.filter((i) => targetIds.includes(i.id))
      : queueItems;
    if (itemsToProcess.length === 0) return;

    setIsBatchRunning(true);
    setCoherenceReport(null);
    setBatchStatusMsg(
      `Applying "${effectiveTreatment.name}" v${effectiveTreatment.version || 1} via ${
        batchEngine === 'local_optical' ? 'Local Optical Engine (Zero AI)' : 'Nano Banana AI'
      } across ${itemsToProcess.length} image(s)...`
    );

    const results = await runBoundedBatchQueue({
      items: itemsToProcess,
      concurrency: 2,
      onItemStart: (item) => {
        setQueueItems((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'processing', error: undefined } : q
          )
        );
      },
      worker: async (item) => processSingleItem(item, effectiveTreatment),
      onItemComplete: (entry) => {
        if (entry.status === 'completed' && entry.result) {
          const updatedItem = entry.result;
          setQueueItems((prev) =>
            prev.map((q) => (q.id === updatedItem.id ? updatedItem : q))
          );
        } else {
          setQueueItems((prev) =>
            prev.map((q) =>
              q.id === entry.item.id
                ? {
                    ...q,
                    status: 'failed',
                    error: entry.error || 'Batch image grading failed',
                  }
                : q
            )
          );
        }
      },
    });

    const completedCount = results.filter((r) => r.status === 'completed').length;
    const failedCount = results.filter((r) => r.status === 'failed').length;
    setBatchStatusMsg(
      failedCount === 0
        ? `Batch complete: ${completedCount}/${itemsToProcess.length} image(s) unified under "${effectiveTreatment.name}".`
        : `Batch finished: ${completedCount} succeeded, ${failedCount} failed (retry individual items below).`
    );
    setIsBatchRunning(false);
  };

  const handleAuditContactSheet = async () => {
    if (!effectiveTreatment) return;
    setIsAuditing(true);
    try {
      if (batchEngine === 'local_optical') {
        const localReport = await auditBatchCoherenceLocally({
          treatmentTitle: effectiveTreatment.name,
          items: queueItems.map((q) => ({
            id: q.id,
            name: q.name,
            imageUrl: q.treatedUrl,
            status: q.status,
          })),
        });
        setCoherenceReport(localReport);
        return;
      }
      try {
        const report = await analyzeTreatmentBatchCoherence({
          treatmentTitle: effectiveTreatment.name,
          treatmentSpec: effectiveTreatment.machineEditSpec?.compiledPrompt || '',
          items: queueItems.map((q) => ({
            id: q.id,
            name: q.name,
            imageUrl: q.treatedUrl,
            status: q.status,
            model: q.model,
            latencyMs: q.latencyMs,
            error: q.error,
          })),
        });
        setCoherenceReport(report);
      } catch {
        const localFallback = await auditBatchCoherenceLocally({
          treatmentTitle: effectiveTreatment.name,
          items: queueItems.map((q) => ({
            id: q.id,
            name: q.name,
            imageUrl: q.treatedUrl,
            status: q.status,
          })),
        });
        setCoherenceReport(localFallback);
      }
    } finally {
      setIsAuditing(false);
    }
  };

  const handleSaveItemToPocket = async (item: BatchQueueItem) => {
    if (!item.treatedUrl || item.savedToPocket) return;
    await addToPocket(uid, 'image', {
      imageUrl: item.treatedUrl,
      prompt: `${activeRecipe?.name || 'Treatment'} (${item.name})`,
    });
    setQueueItems((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, savedToPocket: true } : q))
    );
  };

  const handleSaveItemToDollPassport = async (item: BatchQueueItem) => {
    if (!item.treatedUrl || item.savedToPassport) return;
    try {
      const dolls = await fetchCompleteDolls(uid);
      const targetDoll = dolls[0];
      if (!targetDoll) {
        setBatchStatusMsg(
          'Create or confirm a Doll in your Account & Passport vault first before saving a manifestation.'
        );
        return;
      }
      const recipeUrn = activeRecipe
        ? buildCanonicalUrn({
            entityType: 'treatment_recipe',
            entityId: activeRecipe.id,
            version: activeRecipe.version || 1,
          })
        : undefined;
      const { doll: updatedDoll } = registerDollManifestationAndStamp(targetDoll, {
        label: activeRecipe?.name
          ? `${activeRecipe.name} · ${item.name.replace(/\.[^.]+$/, '')}`
          : item.name,
        role:
          activeRecipe?.id === 'omni_biopraxis_origin'
            ? 'origin_sculpt'
            : activeRecipe?.id === 'omni_haute_simulation'
            ? 'haute_editorial'
            : activeRecipe?.id === 'omni_biofragment_merge'
            ? 'biofragment_code'
            : 'treated_derivative',
        derivativeAssetUrl: item.treatedUrl,
        sourceAssetRef: item.sourceImageId || item.originalUrl,
        recipeId: activeRecipe?.id,
        recipeUrn,
        recipeName: activeRecipe?.name,
        editionSlug: activeRecipe?.sourceEditionSlug,
        collectionId: activeRecipe?.originAttribution?.collectionId,
        mode: batchEngine === 'local_optical' ? 'local_optical' : 'cloud_ai',
        model: item.model || batchEngine,
        customArtDirection: customNote.trim() || undefined,
      });
      await saveCompleteDoll(uid, updatedDoll);
      setQueueItems((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, savedToPassport: true } : q))
      );
      setBatchStatusMsg(
        `Registered manifestation & provenance stamp on "${updatedDoll.name}" in Doll Passport (account avatar unchanged).`
      );
    } catch (err: any) {
      setBatchStatusMsg(
        err?.message || 'Unable to register manifestation on Doll Passport right now.'
      );
    }
  };

  const completedItems = queueItems.filter((q) => q.status === 'completed' && q.treatedUrl);

  return (
    <div className="space-y-8">
      {/* TOP BAND: Selectable Treatment Cabinet Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#0D7A53] font-semibold block">
              03 / APPLY · SELECT TREATMENT CARD
            </span>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
              Batch Processor — Unified Editorial Direction
            </h2>
          </div>

          {onOpenCabinet && (
            <button
              type="button"
              onClick={onOpenCabinet}
              className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text cursor-pointer whitespace-nowrap"
            >
              Manage Treatment Cabinet ({activeRecipes.length})
            </button>
          )}
        </div>

        <div
          data-testid="batch-treatment-cards"
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {activeRecipes.map((recipe) => {
            const isSelected = activeRecipe?.id === recipe.id;
            return (
              <button
                key={recipe.id}
                type="button"
                aria-pressed={isSelected}
                data-testid={`batch-preset-card-${recipe.id}`}
                onClick={() => onSelectRecipe(recipe)}
                className={`text-left p-4 rounded-2xl border transition-all flex items-start gap-3.5 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0D7A53]/12 border-[#0D7A53] shadow-sm'
                    : 'bg-nous-surface border-nous-border hover:border-nous-text/40'
                }`}
              >
                <img
                  src={
                    recipe.referenceThumbnailUrl ||
                    recipe.previewUrl ||
                    '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg'
                  }
                  alt={recipe.name}
                  className="w-14 h-14 rounded-xl object-cover border border-nous-border shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif italic text-lg text-nous-text truncate">
                      {recipe.name}
                    </span>
                    <span className="font-mono text-[9.5px] tabular-nums text-[#0D7A53] font-semibold shrink-0">
                      {recipe.catalogueCode || 'TN-001'} · v{recipe.version || 1}
                    </span>
                  </div>
                  <p className="font-serif italic text-xs text-nous-subtle line-clamp-2">
                    {recipe.editorialCommentary || recipe.description}
                  </p>
                  {recipe.palette && recipe.palette.length > 0 && (
                    <div className="flex items-center gap-1 pt-0.5">
                      {recipe.palette.slice(0, 4).map((hex, i) => (
                        <span
                          key={`${hex}_${i}`}
                          className="w-3 h-3 rounded-full border border-nous-border inline-block"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* MIDDLE GRID: Left Queue Uploader (5 cols) + Right Active Treatment & Runner (7 cols) */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Batch Queue */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-nous-subtle">
            <span>IMAGE QUEUE ({queueItems.length})</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-nous-text hover:underline cursor-pointer whitespace-nowrap"
              >
                + UPLOAD IMAGES
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full cursor-pointer rounded-3xl border border-dashed border-nous-border bg-nous-surface p-7 text-center hover:border-nous-text/50 transition-colors space-y-2.5"
          >
            <Upload size={24} className="mx-auto text-nous-subtle" />
            <p className="font-serif italic text-lg text-nous-text">
              Upload one image or a multi-image editorial batch
            </p>
            <p className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
              ALL IMAGES RETAIN OWN SUBJECT WHILE SHARING ACTIVE TREATMENT
            </p>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            multiple
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              if (files.length > 0) handleUploadFiles(files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
            {queueItems.map((item) => (
              <div
                key={item.id}
                data-testid={`batch-queue-item-${item.id}`}
                className="p-3.5 rounded-2xl bg-nous-surface border border-nous-border space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {(item.treatedUrl || item.originalUrl)?.trim() && (
                      <img
                        src={(item.treatedUrl || item.originalUrl)!.trim()}
                        alt={item.name}
                        style={!item.treatedUrl ? { filter: cssPreview.filter } : undefined}
                        className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-serif italic text-sm text-nous-text truncate">
                        {item.name}
                      </div>
                      <div className="font-mono text-[9px] uppercase tracking-wider flex items-center gap-2">
                        {item.status === 'completed' ? (
                          <span className="text-[#0D7A53] font-semibold">
                            TREATED ({item.model || 'nano-banana'})
                          </span>
                        ) : item.status === 'processing' ? (
                          <span className="text-amber-600 flex items-center gap-1">
                            <Loader2 size={10} className="animate-spin" />
                            PROCESSING...
                          </span>
                        ) : item.status === 'failed' ? (
                          <span className="text-rose-500 font-semibold">FAILED</span>
                        ) : (
                          <span className="text-nous-subtle">QUEUED</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => handleRunBatch([item.id])}
                        disabled={isBatchRunning}
                        aria-label={`Retry ${item.name}`}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 font-mono text-[9px] uppercase text-rose-500 hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${item.name} from queue`}
                      onClick={() =>
                        setQueueItems((prev) => prev.filter((q) => q.id !== item.id))
                      }
                      className="p-1.5 text-nous-subtle hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {item.error && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 font-mono text-[10px] text-rose-500 flex items-start gap-2"
                  >
                    <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                    <span>{item.error}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Active Treatment Spec + Batch Runner */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[10px] tabular-nums uppercase tracking-[0.2em] text-nous-subtle">
                  Active Treatment Negative · {activeRecipe?.catalogueCode || 'TN-001'} · v{activeRecipe?.version || 1}
                </span>
                <h3 className="font-serif italic text-3xl text-nous-text mt-1">
                  {activeRecipe?.name || 'Select a Treatment Above'}
                </h3>
              </div>

              {activeRecipe && onUseInStudio && (
                <button
                  type="button"
                  onClick={() => onUseInStudio(activeRecipe)}
                  className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text cursor-pointer whitespace-nowrap"
                >
                  Send to Studio Zine →
                </button>
              )}
            </div>

            {activeRecipe && (
              <>
                <p className="font-serif italic text-sm text-nous-subtle leading-relaxed">
                  {activeRecipe.editorialCommentary || activeRecipe.description}
                </p>

                {/* Inline Calibration Tweak */}
                <div className="grid sm:grid-cols-2 gap-4 border-t border-nous-border pt-4">
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                      <label htmlFor="batch-intensity">Treatment Intensity</label>
                      <span className="text-nous-text font-semibold">{intensity}%</span>
                    </div>
                    <input
                      id="batch-intensity"
                      type="range"
                      min={15}
                      max={100}
                      value={intensity}
                      onChange={(e) => setIntensity(Number(e.target.value))}
                      className="w-full cursor-pointer"
                      style={{ accentColor: currentPalette.accent }}
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                      <label htmlFor="batch-grain">Grain Target</label>
                      <span className="text-nous-text font-semibold">{effectiveCalibration.grain}/100</span>
                    </div>
                    <input
                      id="batch-grain"
                      type="range"
                      min={0}
                      max={100}
                      value={effectiveCalibration.grain}
                      onChange={(e) =>
                        setOverrideCal(
                          normalizeTreatmentCalibration({
                            ...effectiveCalibration,
                            grain: Number(e.target.value),
                          })
                        )
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: currentPalette.accent }}
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                      <label htmlFor="batch-contrast">Contrast Target</label>
                      <span className="text-nous-text font-semibold">{effectiveCalibration.contrast}/100</span>
                    </div>
                    <input
                      id="batch-contrast"
                      type="range"
                      min={0}
                      max={100}
                      value={effectiveCalibration.contrast}
                      onChange={(e) =>
                        setOverrideCal(
                          normalizeTreatmentCalibration({
                            ...effectiveCalibration,
                            contrast: Number(e.target.value),
                          })
                        )
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: currentPalette.accent }}
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                      <label htmlFor="batch-highlight">Highlight Softness</label>
                      <span className="text-nous-text font-semibold">
                        {effectiveCalibration.highlightSoftness}/100
                      </span>
                    </div>
                    <input
                      id="batch-highlight"
                      type="range"
                      min={0}
                      max={100}
                      value={effectiveCalibration.highlightSoftness}
                      onChange={(e) =>
                        setOverrideCal(
                          normalizeTreatmentCalibration({
                            ...effectiveCalibration,
                            highlightSoftness: Number(e.target.value),
                          })
                        )
                      }
                      className="w-full cursor-pointer"
                      style={{ accentColor: currentPalette.accent }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                    Processing Engine
                  </span>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border">
                    <button
                      type="button"
                      onClick={() => setBatchEngine('local_optical')}
                      className={`px-3 py-1.5 rounded-lg font-mono text-[9.5px] uppercase tracking-wider cursor-pointer whitespace-nowrap transition-colors ${
                        batchEngine === 'local_optical'
                          ? 'bg-nous-text text-nous-base font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Local Optical (Zero AI)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatchEngine('nano_banana')}
                      className={`px-3 py-1.5 rounded-lg font-mono text-[9.5px] uppercase tracking-wider cursor-pointer whitespace-nowrap transition-colors ${
                        batchEngine === 'nano_banana'
                          ? 'bg-[#0D7A53] text-white font-semibold'
                          : 'text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      Nano Banana AI
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="batch-custom-note"
                    className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                  >
                    Optional Batch Series Adjustment
                  </label>
                  <input
                    id="batch-custom-note"
                    type="text"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder="e.g. Keep parchment paper margins clean across portraits..."
                    className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 font-serif text-sm text-nous-text focus:outline-none focus:border-nous-text"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRunBatch()}
                  disabled={isBatchRunning || queueItems.length === 0 || !effectiveTreatment}
                  className="w-full py-4 px-6 rounded-2xl bg-nous-text text-nous-base font-mono text-[11px] font-bold uppercase tracking-[0.22em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40 shadow-md cursor-pointer"
                >
                  {isBatchRunning ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Sparkles size={16} />
                  )}
                  <span>
                    {isBatchRunning
                      ? 'PROCESSING VIA NANO BANANA...'
                      : `RUN NANO BANANA BATCH EDIT (${queueItems.length})`}
                  </span>
                </button>

                {batchStatusMsg && (
                  <div
                    role="status"
                    className="p-3 rounded-xl bg-nous-base border border-nous-border font-mono text-[10px] text-nous-text text-center"
                  >
                    {batchStatusMsg}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Completed Derivatives Grid (Before/After Comparison, Approval, Export) */}
          {completedItems.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                  TREATED DERIVATIVES ({completedItems.length})
                </span>
                <button
                  type="button"
                  onClick={handleAuditContactSheet}
                  disabled={isAuditing}
                  className="px-3.5 py-2 rounded-xl bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {isAuditing ? <Loader2 size={12} className="animate-spin" /> : <Grid size={12} />}
                  <span>
                    {isAuditing
                      ? 'Auditing Contact Sheet...'
                      : 'Audit Contact Sheet Coherence'}
                  </span>
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {completedItems.map((item) => {
                  const showOriginal = showCompareItemId === item.id;
                  const isFlagged = coherenceReport?.flaggedIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 space-y-3 bg-nous-surface ${
                        isFlagged ? 'border-amber-500' : 'border-nous-border'
                      }`}
                    >
                      <div className="aspect-square rounded-xl overflow-hidden bg-nous-base relative">
                        {(showOriginal ? item.originalUrl : item.treatedUrl)?.trim() && (
                          <img
                            src={(showOriginal ? item.originalUrl : item.treatedUrl)!.trim()}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white font-mono text-[8.5px] uppercase tracking-wider">
                          {showOriginal ? 'ORIGINAL' : `TREATED · ${item.model || 'NANO BANANA'}`}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif italic text-sm text-nous-text truncate">
                            {item.name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQueueItems((prev) =>
                                prev.map((q) =>
                                  q.id === item.id ? { ...q, approved: !q.approved } : q
                                )
                              )
                            }
                            className={`px-2 py-0.5 rounded font-mono text-[9px] uppercase cursor-pointer whitespace-nowrap ${
                              item.approved
                                ? 'bg-[#0D7A53]/15 text-[#0D7A53] border border-[#0D7A53]/40'
                                : 'border border-nous-border text-nous-subtle'
                            }`}
                          >
                            {item.approved ? 'Approved' : 'Pending'}
                          </button>
                        </div>
                        <div className="font-mono text-[9.5px] tabular-nums text-nous-subtle">
                          Treatment Negative {item.catalogueCode || activeRecipe?.catalogueCode || 'TN-001'} · v{item.treatmentVersion || activeRecipe?.version || 1}
                        </div>
                      </div>

                      {isFlagged && coherenceReport?.outlierNotes[item.id] && (
                        <p className="font-mono text-[9.5px] text-amber-600 leading-snug">
                          {coherenceReport.outlierNotes[item.id]}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-nous-border">
                        <button
                          type="button"
                          onClick={() =>
                            setShowCompareItemId(showOriginal ? null : item.id)
                          }
                          className="px-2.5 py-1 rounded-lg border border-nous-border font-mono text-[9px] uppercase text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <SplitSquareVertical size={11} />
                          <span>{showOriginal ? 'Show Treated' : 'Compare Original'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSaveItemToPocket(item)}
                          disabled={item.savedToPocket}
                          className="px-2.5 py-1 rounded-lg border border-nous-border font-mono text-[9px] uppercase text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {item.savedToPocket ? <Check size={11} /> : <Bookmark size={11} />}
                          <span>{item.savedToPocket ? 'In Pocket' : 'Save'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSaveItemToDollPassport(item)}
                          disabled={item.savedToPassport}
                          className="px-2.5 py-1 rounded-lg border border-nous-border hover:border-[#0D7A53] font-mono text-[9px] uppercase text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {item.savedToPassport ? <Check size={11} /> : <ShieldCheck size={11} />}
                          <span>{item.savedToPassport ? 'In Passport' : 'Save to Passport'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            const src = item.treatedUrl || item.originalUrl;
                            if (!src) return;
                            const rendered = await exportImageSourceAsPngBlob(src);
                            if (!rendered) return;
                            const asset = await createPngExportAsset({
                              blob: rendered.blob,
                              filename: sanitizePngFilename(`treated-${item.name}`),
                              width: rendered.width,
                              height: rendered.height,
                              label: `Treated · ${item.name}`,
                              subtitle: 'Darkroom Treatment PNG',
                              formatTag: 'TREATED PNG',
                            });
                            await distributePngAssets([asset], {
                              title: `Treated Plate — ${item.name}`,
                              subtitle: `Verified PNG (${asset.width}×${asset.height})`,
                              shareText: `${item.name} — Treated in Mimi::you Darkroom`,
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-nous-border hover:border-nous-text font-mono text-[9px] uppercase text-nous-text flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Download size={11} />
                          <span>Export PNG</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Treatment Contact Sheet Coherence Panel */}
              {coherenceReport && (
                <div
                  data-testid="treatment-contact-sheet-report"
                  className="rounded-3xl border border-[#0D7A53]/40 bg-nous-surface p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={16} className="text-[#0D7A53]" />
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-nous-text">
                        TREATMENT CONTACT SHEET · COHERENCE AUDIT
                      </span>
                    </div>
                    <span className="px-3 py-1 rounded-lg bg-[#0D7A53]/15 text-[#0D7A53] font-mono text-xs font-bold tabular-nums">
                      Score: {coherenceReport.coherenceScore}/100
                    </span>
                  </div>

                  <p className="font-serif italic text-base text-nous-text">
                    {coherenceReport.summary}
                  </p>

                  {coherenceReport.sharedTraits.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {coherenceReport.sharedTraits.map((trait, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-nous-base border border-nous-border font-mono text-[9.5px] text-nous-subtle"
                        >
                          {trait}
                        </span>
                      ))}
                    </div>
                  )}

                  {coherenceReport.flaggedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleRunBatch(coherenceReport.flaggedIds)}
                      disabled={isBatchRunning}
                      className="px-4 py-2.5 rounded-xl bg-amber-600 text-white font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw size={12} />
                      <span>
                        Re-pass Flagged Outliers ({coherenceReport.flaggedIds.length})
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
