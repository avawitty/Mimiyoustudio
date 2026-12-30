import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Download,
  Loader2,
  Maximize2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DollRecord,
  TreatmentRecipe,
} from '../types';
import { editImageWithTreatmentSpec } from '../services/geminiService';
import {
  fetchCompleteDolls,
  saveCompleteDoll,
} from '../services/workspaceRecords';
import { registerDollManifestationAndStamp } from '../utils/dollPassport';
import {
  BatchCoherenceReport,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  normalizeTreatmentCalibration,
  runBoundedBatchQueue,
} from '../utils/treatmentCompiler';
import {
  auditBatchCoherenceLocally,
  renderTreatedImageLocally,
} from '../utils/darkroomOpticalEngine';
import {
  buildDarkroomSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import {
  createOmniLoopSampleBatchSeeds,
  DarkroomSampleBatchSeed,
  saveGradedPhotoToPocket,
  saveLookToPocket,
} from '../utils/darkroomOmniLoopSample';

interface BatchQueueItem {
  id: string;
  name: string;
  originalUrl: string;
  treatedUrl?: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  error?: string;
  method?: 'optical' | 'ai';
  savedToPocket?: boolean;
  savedToDollName?: string;
}

interface TreatmentBatchPanelProps {
  uid: string;
  recipes: TreatmentRecipe[];
  selectedRecipeId: string | null;
  activeTreatmentOverride?: TreatmentRecipe | null;
  sampleBatchSeeds?: DarkroomSampleBatchSeed[] | null;
  onSelectRecipe: (recipe: TreatmentRecipe) => void;
  onUseInStudio?: (recipe: TreatmentRecipe) => void;
  onOpenCabinet?: () => void;
}

async function fileToBatchItem(file: File): Promise<BatchQueueItem> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
  return {
    id: `batch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: file.name || 'Photo.jpg',
    originalUrl: dataUrl,
    status: 'queued',
  };
}

export const TreatmentBatchPanel: React.FC<TreatmentBatchPanelProps> = ({
  uid,
  recipes,
  selectedRecipeId,
  activeTreatmentOverride,
  sampleBatchSeeds,
  onSelectRecipe,
  onUseInStudio,
  onOpenCabinet,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeRecipes = useMemo(
    () => recipes.filter((r) => r.status !== 'archived'),
    [recipes]
  );

  const activeRecipe = useMemo(() => {
    if (selectedRecipeId) {
      const found = activeRecipes.find((r) => r.id === selectedRecipeId);
      if (found) return found;
      if (activeTreatmentOverride && activeTreatmentOverride.id === selectedRecipeId) {
        return activeTreatmentOverride;
      }
    }
    return activeTreatmentOverride || activeRecipes[0] || null;
  }, [activeRecipes, selectedRecipeId, activeTreatmentOverride]);

  const [queue, setQueue] = useState<BatchQueueItem[]>(() =>
    sampleBatchSeeds && sampleBatchSeeds.length > 0
      ? sampleBatchSeeds.map((seed) => ({
          id: seed.id,
          name: seed.name,
          originalUrl: seed.originalUrl,
          status: 'queued',
        }))
      : []
  );

  // If sampleBatchSeeds arrive cleanly (user clicked Try an Omni Loop sample) and queue is empty, load them
  useEffect(() => {
    if (sampleBatchSeeds && sampleBatchSeeds.length > 0 && queue.length === 0) {
      setQueue(
        sampleBatchSeeds.map((seed) => ({
          id: seed.id,
          name: seed.name,
          originalUrl: seed.originalUrl,
          status: 'queued',
        }))
      );
    }
  }, [sampleBatchSeeds]);

  const [intensity, setIntensity] = useState<number>(100);
  const [gradeMethod, setGradeMethod] = useState<'optical' | 'ai'>('optical');
  const [isRunning, setIsRunning] = useState(false);
  const [isCheckingConsistency, setIsCheckingConsistency] = useState(false);
  const [consistencyReport, setConsistencyReport] = useState<BatchCoherenceReport | null>(null);
  const [isSavingLookToPocket, setIsSavingLookToPocket] = useState(false);
  const [lookSavedNotice, setLookSavedNotice] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Lightbox inspection state (click any frame to open large & flip Before/After at exact crop)
  const [inspectItemId, setInspectItemId] = useState<string | null>(null);
  const [lightboxShowBefore, setLightboxShowBefore] = useState(false);

  // Inline Doll Passport Picker state (per-frame, ALWAYS starts unselected even if archive has 1 Doll!)
  const [passportOpenForId, setPassportOpenForId] = useState<string | null>(null);
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [isLoadingDolls, setIsLoadingDolls] = useState(false);
  const [selectedDollId, setSelectedDollId] = useState<string>('');
  const [manifestationLabel, setManifestationLabel] = useState<string>('');
  const [isSavingToPassport, setIsSavingToPassport] = useState(false);
  const [passportError, setPassportError] = useState<string | null>(null);

  const inspectItem = useMemo(
    () => queue.find((i) => i.id === inspectItemId) || null,
    [queue, inspectItemId]
  );

  const activeCalibration = useMemo(
    () =>
      normalizeTreatmentCalibration(
        activeRecipe?.calibration || activeRecipe?.parameters
      ),
    [activeRecipe]
  );

  const sharedPreview = useMemo(
    () =>
      computeCalibrationCssPreview(
        activeCalibration,
        activeRecipe?.chromaticCalibration
      ),
    [activeCalibration, activeRecipe?.chromaticCalibration]
  );

  const completedItems = useMemo(
    () => queue.filter((i) => i.status === 'completed' && Boolean(i.treatedUrl)),
    [queue]
  );

  const handleFilesAdded = async (files: FileList | File[]) => {
    const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;
    const items = await Promise.all(imageFiles.map(fileToBatchItem));
    setQueue((prev) => [...prev, ...items]);
  };

  const handleLoadSampleSet = () => {
    const seeds = createOmniLoopSampleBatchSeeds();
    setQueue(
      seeds.map((s) => ({
        id: `${s.id}_${Date.now()}`,
        name: s.name,
        originalUrl: s.originalUrl,
        status: 'queued',
      }))
    );
    setConsistencyReport(null);
  };

  const gradeSingleItem = async (item: BatchQueueItem): Promise<BatchQueueItem> => {
    if (!activeRecipe) return item;
    if (gradeMethod === 'optical') {
      const rendered = await renderTreatedImageLocally({
        imageUrl: item.originalUrl,
        calibration: activeCalibration,
        intensity,
        maxDimension: 1600,
        outputMime: 'image/png',
        quality: 0.92,
      });
      return {
        ...item,
        treatedUrl: rendered.imageUrl,
        status: 'completed',
        error: undefined,
        method: 'optical',
      };
    }

    // AI grade
    const edited = await editImageWithTreatmentSpec({
      imageUrl: item.originalUrl,
      treatment: activeRecipe,
      intensity,
    });
    if (!edited?.imageUrl) {
      throw new Error('AI grade did not return an image.');
    }
    return {
      ...item,
      treatedUrl: edited.imageUrl,
      status: 'completed',
      error: undefined,
      method: 'ai',
    };
  };

  const handleRunBatch = async () => {
    if (!activeRecipe || queue.length === 0 || isRunning) return;
    setIsRunning(true);
    setConsistencyReport(null);

    const targets = queue.map((item) => ({ ...item, status: 'processing' as const, error: undefined }));
    setQueue(targets);

    await runBoundedBatchQueue({
      items: targets,
      concurrency: gradeMethod === 'optical' ? 3 : 2,
      worker: async (item) => {
        try {
          const result = await gradeSingleItem(item);
          setQueue((prev) => prev.map((q) => (q.id === item.id ? result : q)));
          return result;
        } catch (err: any) {
          setQueue((prev) =>
            prev.map((q) =>
              q.id === item.id
                ? {
                    ...q,
                    status: 'failed',
                    error: err?.message || 'Could not grade this frame.',
                  }
                : q
            )
          );
          return item;
        }
      },
    });

    setIsRunning(false);
  };

  const handleRetryFrame = async (item: BatchQueueItem) => {
    if (!activeRecipe) return;
    setQueue((prev) =>
      prev.map((q) =>
        q.id === item.id ? { ...q, status: 'processing', error: undefined } : q
      )
    );
    try {
      const result = await gradeSingleItem(item);
      setQueue((prev) => prev.map((q) => (q.id === item.id ? result : q)));
    } catch (err: any) {
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? { ...q, status: 'failed', error: err?.message || 'Could not grade this frame.' }
            : q
        )
      );
    }
  };

  const handleCheckConsistency = async () => {
    if (!activeRecipe || completedItems.length < 2) return;
    setIsCheckingConsistency(true);
    try {
      const report = await auditBatchCoherenceLocally({
        treatmentTitle: activeRecipe.name,
        items: completedItems.map((i) => ({
          id: i.id,
          name: i.name,
          imageUrl: i.treatedUrl,
          status: i.status,
        })),
      });
      setConsistencyReport(report);
    } finally {
      setIsCheckingConsistency(false);
    }
  };

  const handleDownloadFrame = (item: BatchQueueItem) => {
    if (!item.treatedUrl || !activeRecipe) return;
    const a = document.createElement('a');
    const safeName = item.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-');
    const safeLook = activeRecipe.name.replace(/[^a-z0-9-_]+/gi, '-');
    a.href = item.treatedUrl;
    a.download = `${safeName}-${safeLook}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadAllPngs = () => {
    completedItems.forEach((item, index) => {
      window.setTimeout(() => handleDownloadFrame(item), index * 180);
    });
  };

  const handleSaveFrameToPocket = async (item: BatchQueueItem) => {
    if (!item.treatedUrl || !activeRecipe) return;
    await saveGradedPhotoToPocket({
      uid,
      imageUrl: item.treatedUrl,
      photoName: item.name,
      treatmentName: activeRecipe.name,
      catalogueCode: activeRecipe.catalogueCode,
      palette: activeRecipe.palette,
      method: item.method || gradeMethod,
    });
    setQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, savedToPocket: true } : q))
    );
  };

  const handleMake9x16Card = async (item: BatchQueueItem) => {
    if (!item.treatedUrl || !activeRecipe) return;
    const spec = buildDarkroomSocialShareSpec({
      title: item.name.replace(/\.[^.]+$/, ''),
      treatmentName: activeRecipe.name,
      treatmentCode: activeRecipe.catalogueCode,
      imageUrl: item.treatedUrl,
      palette: activeRecipe.palette,
    });
    await openSocialShareCard9x16(spec);
  };

  const handleSaveLookRecipeToPocket = async () => {
    if (!activeRecipe) return;
    setIsSavingLookToPocket(true);
    try {
      await saveLookToPocket({
        uid,
        recipe: activeRecipe,
        previewImageUrl: completedItems[0]?.treatedUrl || activeRecipe.referenceThumbnailUrl,
      });
      setLookSavedNotice(`Saved "${activeRecipe.name}" to Pocket.`);
      window.setTimeout(() => setLookSavedNotice(null), 2800);
    } finally {
      setIsSavingLookToPocket(false);
    }
  };

  // Explicit Add to Doll Passport flow — ALWAYS leaves Doll picker unselected even if only 1 Doll exists
  const handleOpenPassportPicker = async (item: BatchQueueItem) => {
    if (passportOpenForId === item.id) {
      setPassportOpenForId(null);
      return;
    }
    setPassportOpenForId(item.id);
    setSelectedDollId(''); // Strictly unselected by default!
    setManifestationLabel(
      `${item.name.replace(/\.[^.]+$/, '')}${activeRecipe ? ` · ${activeRecipe.name}` : ''}`
    );
    setPassportError(null);
    setIsLoadingDolls(true);
    try {
      const fetched = await fetchCompleteDolls(uid);
      setDolls(fetched || []);
    } catch {
      setDolls([]);
    } finally {
      setIsLoadingDolls(false);
    }
  };

  const selectedDoll = useMemo(
    () => dolls.find((d) => d.id === selectedDollId) || null,
    [dolls, selectedDollId]
  );

  const handleConfirmAddToPassport = async (item: BatchQueueItem) => {
    if (!selectedDoll || !item.treatedUrl || !activeRecipe) return;
    setIsSavingToPassport(true);
    setPassportError(null);
    try {
      const label =
        manifestationLabel.trim() ||
        `${item.name.replace(/\.[^.]+$/, '')} · ${activeRecipe.name}`;
      const { doll: updatedDoll } = registerDollManifestationAndStamp(selectedDoll, {
        label,
        derivativeAssetUrl: item.treatedUrl,
        sourceAssetRef: item.originalUrl,
        recipeId: activeRecipe.id,
        recipeName: activeRecipe.name,
        customArtDirection: `Graded in Darkroom Batch under ${activeRecipe.name}.`,
      });
      await saveCompleteDoll(uid, updatedDoll);
      setDolls((prev) => prev.map((d) => (d.id === updatedDoll.id ? updatedDoll : d)));
      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id ? { ...q, savedToDollName: selectedDoll.name } : q
        )
      );
      setPassportOpenForId(null);
      setSelectedDollId('');
    } catch (err: any) {
      setPassportError(err?.message || 'Could not add this frame to Doll Passport.');
    } finally {
      setIsSavingToPassport(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleFilesAdded(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Treatment Header Card — Explicitly identifies the Treatment carrying into Batch */}
      <section className="paper-container paper-card rounded-3xl border border-nous-border/80 p-5 sm:p-6 shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            {activeRecipe?.referenceThumbnailUrl && (
              <div className="w-12 h-15 rounded-xl overflow-hidden border border-nous-border/80 bg-nous-base dark:bg-black/45 shrink-0">
                <img
                  src={activeRecipe.referenceThumbnailUrl}
                  alt={activeRecipe.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  style={{ filter: sharedPreview.filter }}
                />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle block">
                Active treatment
              </span>
              {activeRecipe ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  {activeRecipes.length > 1 ? (
                    <select
                      aria-label="Select treatment for batch"
                      value={activeRecipe.id}
                      onChange={(e) => {
                        const chosen = activeRecipes.find((r) => r.id === e.target.value);
                        if (chosen) {
                          onSelectRecipe(chosen);
                          setConsistencyReport(null);
                        }
                      }}
                      className="font-serif italic text-xl sm:text-2xl bg-transparent border-b border-nous-border pr-6 pb-0.5 text-nous-text focus:outline-none focus:border-[#0D7A53] cursor-pointer"
                    >
                      {activeRecipes.map((rec) => (
                        <option
                          key={rec.id}
                          value={rec.id}
                          className="bg-nous-surface text-nous-text"
                        >
                          {rec.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <h2 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-tight">
                      {activeRecipe.name}
                    </h2>
                  )}
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle tabular-nums">
                    v{activeRecipe.version || 1}
                  </span>
                </div>
              ) : (
                <p className="font-serif italic text-xl text-nous-subtle">
                  No treatment selected yet
                </p>
              )}

              {/* Explicit Treatment Actions on the Treatment Card */}
              {activeRecipe && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1.5 text-xs font-sans">
                  {onUseInStudio && (
                    <button
                      type="button"
                      onClick={() => onUseInStudio(activeRecipe)}
                      className="text-[#0D7A53] dark:text-emerald-400 font-medium hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Use look in Studio
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isSavingLookToPocket}
                    onClick={handleSaveLookRecipeToPocket}
                    className="text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {isSavingLookToPocket ? 'Saving look…' : 'Save look to Pocket'}
                  </button>
                  {onOpenCabinet && (
                    <button
                      type="button"
                      onClick={onOpenCabinet}
                      className="text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                    >
                      Browse Cabinet
                    </button>
                  )}
                  {lookSavedNotice && (
                    <span className="text-[#0D7A53] dark:text-emerald-400">
                      {lookSavedNotice}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Method + Intensity + Run Controls */}
          <div className="flex flex-wrap items-center gap-3.5">
            {/* Optical grade (runs locally) vs AI grade */}
            <div className="inline-flex items-center rounded-xl border border-nous-border bg-nous-base p-0.5">
              <button
                type="button"
                onClick={() => setGradeMethod('optical')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  gradeMethod === 'optical'
                    ? 'bg-nous-text text-nous-base'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Optical grade
                <span className="ml-1 opacity-70 text-[10px] font-normal">(runs locally)</span>
              </button>
              <button
                type="button"
                onClick={() => setGradeMethod('ai')}
                className={`px-3 py-1.5 rounded-lg text-xs font-sans font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  gradeMethod === 'ai'
                    ? 'bg-nous-text text-nous-base'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Sparkles size={11} />
                <span>AI grade</span>
              </button>
            </div>

            {/* Intensity Slider */}
            <div className="flex items-center gap-2.5 min-w-[165px]">
              <label
                htmlFor="batch-intensity-slider"
                className="text-xs font-sans text-nous-subtle whitespace-nowrap"
              >
                Intensity
              </label>
              <input
                id="batch-intensity-slider"
                type="range"
                min={10}
                max={100}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-24 accent-[#109E6C] h-1.5 bg-nous-border rounded-lg cursor-pointer"
              />
              <span className="font-mono text-[11px] text-nous-subtle w-9 text-right tabular-nums">
                {intensity}%
              </span>
            </div>

            <button
              type="button"
              disabled={!activeRecipe || queue.length === 0 || isRunning}
              onClick={handleRunBatch}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl bg-[#0D7A53] text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-40 whitespace-nowrap shadow-xs"
            >
              {isRunning ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Sparkles size={13} />
              )}
              <span>
                {isRunning
                  ? 'Grading…'
                  : `Grade ${queue.length || ''} ${queue.length === 1 ? 'photo' : 'photos'}`}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Queue Controls & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
          >
            <Plus size={13} />
            <span>Add photos</span>
          </button>

          {completedItems.length >= 2 && (
            <button
              type="button"
              disabled={isCheckingConsistency}
              onClick={handleCheckConsistency}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isCheckingConsistency ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <ShieldCheck size={13} className="text-[#0D7A53]" />
              )}
              <span>Check consistency</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {completedItems.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadAllPngs}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Download size={13} />
              <span>Download all PNG ({completedItems.length})</span>
            </button>
          )}
          {queue.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQueue([]);
                setConsistencyReport(null);
              }}
              className="text-xs font-sans font-medium text-nous-subtle hover:text-rose-600 px-2.5 py-1.5 cursor-pointer"
            >
              Clear sheet
            </button>
          )}
        </div>
      </div>

      {/* Quiet Consistency Notice (only when checked and zero outliers; outliers render directly on the affected frame!) */}
      {consistencyReport && consistencyReport.flaggedIds.length === 0 && (
        <div className="px-4 py-3 rounded-2xl bg-[#E6F7F0]/75 dark:bg-emerald-950/35 border border-[#0D7A53]/25 text-xs font-sans text-[#0D7A53] dark:text-emerald-300 flex items-center gap-2">
          <Check size={14} className="shrink-0" />
          <span>
            Exposure, contrast, and color balance hold cleanly across all {completedItems.length} graded frames.
          </span>
        </div>
      )}

      {/* Contact Sheet / Dropzone */}
      {queue.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer.files) handleFilesAdded(e.dataTransfer.files);
          }}
          className={`paper-container paper-card rounded-3xl border border-dashed p-12 text-center space-y-4 transition-colors shadow-sm ${
            isDragOver
              ? 'border-[#0D7A53] ring-2 ring-[#0D7A53]/20'
              : 'border-nous-border hover:border-[#0D7A53]/60'
          }`}
        >
          <p className="font-serif italic text-2xl sm:text-3xl text-nous-text">
            Drop photos here to grade as a contact sheet
          </p>
          <p className="text-sm font-sans text-nous-subtle max-w-md mx-auto leading-relaxed">
            {activeRecipe
              ? `Every frame will be graded under "${activeRecipe.name}" using the exact same optical engine as Develop.`
              : 'Select or save a look in Develop first, then drop photos here to grade them together.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Upload size={13} />
              <span>Choose photos</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSampleSet}
              className="text-xs font-sans font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              Try Omni Loop sample set (3 frames)
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            if (e.dataTransfer.files) handleFilesAdded(e.dataTransfer.files);
          }}
          className={`grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 rounded-3xl transition-colors ${
            isDragOver ? 'ring-2 ring-[#0D7A53]/35 p-2' : ''
          }`}
        >
          {queue.map((item) => {
            const outlierNote = consistencyReport?.outlierNotes?.[item.id];
            const isPassportOpen = passportOpenForId === item.id;
            const isDone = item.status === 'completed' && Boolean(item.treatedUrl);

            return (
              <article
                key={item.id}
                className="paper-card rounded-3xl border border-nous-border/80 overflow-hidden flex flex-col justify-between shadow-sm"
              >
                <div>
                  {/* Frame Image — click to open Lightbox & check highlights */}
                  <div
                    onClick={() => {
                      setInspectItemId(item.id);
                      setLightboxShowBefore(false);
                    }}
                    className="relative aspect-[4/5] bg-nous-base/80 dark:bg-black/45 overflow-hidden cursor-pointer group flex items-center justify-center"
                  >
                    <img
                      src={isDone && item.treatedUrl ? item.treatedUrl : item.originalUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.015]"
                      style={
                        !isDone && activeRecipe
                          ? { filter: sharedPreview.filter }
                          : undefined
                      }
                    />

                    {/* Processing overlay */}
                    {item.status === 'processing' && (
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center gap-2 text-white text-xs font-sans">
                        <Loader2 size={15} className="animate-spin" />
                        <span>Grading…</span>
                      </div>
                    )}

                    {/* Inspect button hint */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectItemId(item.id);
                        setLightboxShowBefore(false);
                      }}
                      title="Open large to inspect highlights"
                      className="absolute top-3 right-3 p-2 rounded-xl bg-black/60 text-white opacity-80 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Maximize2 size={13} />
                    </button>

                    {/* Remove frame */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQueue((prev) => prev.filter((q) => q.id !== item.id));
                      }}
                      aria-label={`Remove ${item.name}`}
                      className="absolute top-3 left-3 p-2 rounded-xl bg-black/55 text-white/85 hover:text-rose-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>

                    {/* Status label */}
                    <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 text-white font-mono text-[10px] uppercase tracking-[0.12em]">
                      {isDone
                        ? item.method === 'ai'
                          ? 'AI grade'
                          : 'Optical grade'
                        : item.status === 'failed'
                        ? 'Failed'
                        : 'Preview'}
                    </span>
                  </div>

                  {/* Frame caption + Specific consistency finding on the affected frame */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-sans font-medium text-nous-text truncate">
                        {item.name}
                      </p>
                      {item.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => handleRetryFrame(item)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer shrink-0"
                        >
                          <RefreshCw size={11} />
                          <span>Retry</span>
                        </button>
                      )}
                    </div>

                    {item.error && (
                      <p className="text-xs font-sans text-rose-600 dark:text-rose-400">{item.error}</p>
                    )}

                    {/* Consistency finding shown ONLY on the affected frame */}
                    {outlierNote && (
                      <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 text-xs font-sans text-amber-900 dark:text-amber-200">
                        <AlertTriangle size={13} className="shrink-0 mt-0.5" />
                        <span>{outlierNote.replace(/^Local optical outlier:\s*/i, '')}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Explicit Image-Result Actions (clearly scoped to THIS frame) */}
                {isDone && (
                  <div className="px-4 py-3.5 border-t border-nous-border/80 bg-nous-base/55 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveFrameToPocket(item)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl border text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          item.savedToPocket
                            ? 'border-[#0D7A53]/35 bg-[#E6F7F0] text-[#0D7A53] dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-nous-border bg-nous-surface text-nous-text hover:border-[#0D7A53]'
                        }`}
                      >
                        {item.savedToPocket ? (
                          <Check size={12} />
                        ) : (
                          <BookmarkPlus size={12} />
                        )}
                        <span>
                          {item.savedToPocket ? 'Saved to Pocket' : 'Save photo to Pocket'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadFrame(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                      >
                        <Download size={12} />
                        <span>PNG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMake9x16Card(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                      >
                        <Smartphone size={12} />
                        <span>Make 9:16 card</span>
                      </button>
                    </div>

                    {/* Explicit Add to Doll Passport trigger + inline unselected picker */}
                    <div className="pt-2 border-t border-nous-border/70">
                      <button
                        type="button"
                        onClick={() => handleOpenPassportPicker(item)}
                        className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-400 cursor-pointer"
                      >
                        <UserCheck size={12} />
                        <span>
                          {item.savedToDollName
                            ? `Added to ${item.savedToDollName} · Add to another`
                            : 'Add to Doll Passport'}
                        </span>
                      </button>

                      {isPassportOpen && (
                        <div className="mt-2.5 p-3.5 rounded-2xl border border-nous-border bg-nous-surface space-y-2.5">
                          {isLoadingDolls ? (
                            <div className="flex items-center gap-2 text-xs font-sans text-nous-subtle">
                              <Loader2 size={12} className="animate-spin text-[#0D7A53]" />
                              <span>Loading Dolls…</span>
                            </div>
                          ) : dolls.length === 0 ? (
                            <p className="text-xs font-sans text-nous-subtle leading-relaxed">
                              No Dolls in Passport yet. Create a Doll in Passport first, then come back to add graded frames.
                            </p>
                          ) : (
                            <>
                              <div className="space-y-1">
                                <label className="text-[11px] font-sans text-nous-subtle block">
                                  Choose Doll
                                </label>
                                <select
                                  value={selectedDollId}
                                  onChange={(e) => setSelectedDollId(e.target.value)}
                                  className="w-full rounded-xl border border-nous-border bg-nous-base px-3 py-1.5 text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
                                >
                                  <option value="">Select a Doll…</option>
                                  {dolls.map((doll) => (
                                    <option key={doll.id} value={doll.id}>
                                      {doll.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-sans text-nous-subtle block">
                                  Manifestation label
                                </label>
                                <input
                                  type="text"
                                  value={manifestationLabel}
                                  onChange={(e) => setManifestationLabel(e.target.value)}
                                  placeholder="e.g. Orchid Silver Fitting 01"
                                  className="w-full rounded-xl border border-nous-border bg-nous-base px-3 py-1.5 text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
                                />
                              </div>

                              {passportError && (
                                <p className="text-xs font-sans text-rose-600 dark:text-rose-400">
                                  {passportError}
                                </p>
                              )}

                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPassportOpenForId(null);
                                    setSelectedDollId('');
                                  }}
                                  className="text-xs font-sans text-nous-subtle hover:text-nous-text cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={!selectedDoll || isSavingToPassport}
                                  onClick={() => handleConfirmAddToPassport(item)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium disabled:opacity-35 cursor-pointer whitespace-nowrap"
                                >
                                  {isSavingToPassport && (
                                    <Loader2 size={11} className="animate-spin" />
                                  )}
                                  <span>
                                    {selectedDoll
                                      ? `Add to ${selectedDoll.name}`
                                      : 'Select a Doll first'}
                                  </span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Frame Inspection Lightbox (click any frame to inspect highlights at full size with Before/After) */}
      {inspectItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${inspectItem.name}`}
          onClick={() => setInspectItemId(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[92vh] bg-nous-surface paper-card rounded-3xl border border-nous-border overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Lightbox Header */}
            <div className="px-6 py-4 border-b border-nous-border flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-serif italic text-xl text-nous-text truncate">
                  {inspectItem.name}
                </p>
                {activeRecipe && (
                  <p className="text-xs font-sans text-nous-subtle">
                    {lightboxShowBefore ? 'Before · Original' : `After · ${activeRecipe.name}`}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setLightboxShowBefore((v) => !v)}
                  className="px-3.5 py-1.5 min-h-[36px] rounded-xl border border-nous-border bg-nous-base text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                >
                  {lightboxShowBefore ? 'Showing Before · Flip' : 'Before / After'}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectItemId(null)}
                  aria-label="Close inspection"
                  className="w-9 h-9 rounded-xl border border-nous-border bg-nous-base flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#0D7A53] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Lightbox Image Stage — exact same crop on Before & After */}
            <div className="flex-1 min-h-0 bg-nous-base/80 dark:bg-black/50 flex items-center justify-center p-4 overflow-hidden">
              <img
                src={
                  lightboxShowBefore
                    ? inspectItem.originalUrl
                    : inspectItem.treatedUrl || inspectItem.originalUrl
                }
                alt={inspectItem.name}
                referrerPolicy="no-referrer"
                className="max-h-[68vh] w-full object-contain"
                style={
                  !lightboxShowBefore && !inspectItem.treatedUrl && activeRecipe
                    ? { filter: sharedPreview.filter }
                    : undefined
                }
              />
            </div>

            {/* Lightbox Footer Actions */}
            {inspectItem.status === 'completed' && inspectItem.treatedUrl && (
              <div className="px-6 py-4 border-t border-nous-border bg-nous-base/60 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-sans text-nous-subtle">
                  {inspectItem.method === 'ai' ? 'AI grade' : 'Optical grade (local)'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveFrameToPocket(inspectItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                  >
                    {inspectItem.savedToPocket ? (
                      <Check size={13} className="text-[#0D7A53]" />
                    ) : (
                      <BookmarkPlus size={13} />
                    )}
                    <span>
                      {inspectItem.savedToPocket
                        ? 'Saved to Pocket'
                        : 'Save photo to Pocket'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMake9x16Card(inspectItem)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] cursor-pointer whitespace-nowrap"
                  >
                    <Smartphone size={13} />
                    <span>Make 9:16 card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFrame(inspectItem)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 min-h-[36px] rounded-xl bg-nous-text text-nous-base text-xs font-sans font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>Download PNG</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
