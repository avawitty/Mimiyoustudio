import React, { useState, useRef, useMemo } from 'react';
import {
  ExtractedAesthetic,
  TreatmentCalibrationParams,
  TreatmentMachineSpec,
  TreatmentRecipe,
} from '../types';
import {
  MediaFile,
  extractAestheticFromImage,
  editImageWithTreatmentSpec,
} from '../services/geminiService';
import {
  applyTreatmentNegativeToTargetImage,
  calibrationFromExtractedAesthetic,
  compileTreatmentSpecFromCalibration,
  computeCalibrationCssPreview,
  buildTreatmentRecipeFromExtraction,
  createNewTreatmentRevision,
  formatTreatmentNegativeCode,
  normalizeTreatmentCalibration,
  DEFAULT_HSL_CALIBRATION,
} from '../utils/treatmentCompiler';
import {
  getLocalTreatmentRecipes,
  saveLocalTreatmentDerivative,
} from '../services/localArchive';
import { useTheme } from '../contexts/ThemeContext';
import {
  Upload,
  Eye,
  Loader2,
  Sliders,
  Sparkles,
  Check,
  Plus,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  ShieldCheck,
} from 'lucide-react';

interface TreatmentExtractorPanelProps {
  uid: string;
  editingRecipe?: TreatmentRecipe | null;
  onCancelEditRevision?: () => void;
  onSaveRecipe: (recipe: TreatmentRecipe, isNewRevision: boolean) => void;
  onSaveAndOpenBatch?: (recipe: TreatmentRecipe) => void;
}

const REFERENCE_SPECIMENS: Array<{ id: string; label: string; url: string; name: string }> = [
  {
    id: 'specimen_default_oculi',
    label: 'Travertine Oculi',
    url: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    name: 'Travertine Oculi Specimen.jpeg',
  },
  {
    id: 'specimen_silver_mineral_ring_02',
    label: 'Silver Mineral Ring',
    url: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
    name: 'Silver Ring Mineral Form.jpeg',
  },
];

export const TreatmentExtractorPanel: React.FC<TreatmentExtractorPanelProps> = ({
  uid,
  editingRecipe,
  onCancelEditRevision,
  onSaveRecipe,
  onSaveAndOpenBatch,
}) => {
  const { currentPalette } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [referenceFile, setReferenceFile] = useState<MediaFile | null>({
    id: 'specimen_default_oculi',
    url:
      editingRecipe?.referenceThumbnailUrl ||
      REFERENCE_SPECIMENS[0].url,
    type: 'image',
    name: REFERENCE_SPECIMENS[0].name,
  });

  const [extractionPrompt, setExtractionPrompt] = useState(
    'Extract transferable lighting, tonal curve, palette, muted saturation, and 35mm grain without copying literal subjects or architecture.'
  );
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSourceNote, setExtractSourceNote] = useState<string | null>(null);

  const [title, setTitle] = useState<string>(
    editingRecipe?.name || 'Vapor Monolith'
  );
  const [mode, setMode] = useState<'hybrid' | 'photographic' | 'generative'>(
    editingRecipe?.mode || 'hybrid'
  );
  const [scope, setScope] = useState<'this_image' | 'this_zine' | 'visual_signature'>(
    editingRecipe?.applicationScope || 'this_zine'
  );
  const [palette, setPalette] = useState<string[]>(
    editingRecipe?.palette?.length
      ? editingRecipe.palette
      : ['#0E1A24', '#38464F', '#8EA1A8', '#FAF8F5']
  );

  const [extractedAesthetic, setExtractedAesthetic] = useState<ExtractedAesthetic | null>({
    observed: {
      palette: ['#0E1A24', '#38464F', '#8EA1A8', '#FAF8F5'],
      contrast: 44,
      grain: 38,
      exposureBias: 4,
      colorTemperature: -28,
      composition: 'Transferable visual balance (never locks subject pose/room)',
      lighting: 'Diffused, low-key directional sidelight with silver edge roll-off',
      texture: ['Fine silver-halide grain', 'Uncoated cotton matte tonal curve'],
    },
    inferred: {
      atmosphere: ['Quiet, cinematic, archival', 'Cold spectral diffusion'],
      aestheticLineage: ['Modernist architectural monograph', 'Nordic silver gelatin'],
      stylisticHypotheses: [
        'Cool shadows paired with velvety highlight roll-off hold varied subjects inside one editorial universe.',
      ],
    },
    contrastRatio: 44,
    grainAmount: 38,
    exposureBias: 4,
    colorTemperature: -28,
    cyanToning: 24,
    atmosphericGlow: 68,
  });

  const [editorialCommentary, setEditorialCommentary] = useState<string>(
    editingRecipe?.editorialCommentary ||
      editingRecipe?.description ||
      'Diffused, low-key illumination cools shadows toward blue-charcoal slate while keeping highlights velvety and restrained. Fine silver-halide grain unifies midtones under muted chromatic saturation for quiet archival coherence.'
  );

  const [calibration, setCalibration] = useState<TreatmentCalibrationParams>(() =>
    editingRecipe?.calibration
      ? normalizeTreatmentCalibration(editingRecipe.calibration)
      : normalizeTreatmentCalibration({
          grain: 38,
          contrast: 44,
          brightness: 52,
          saturation: 28,
          temperature: 36,
          highlightSoftness: 72,
          hsl: { ...DEFAULT_HSL_CALIBRATION, shadowTint: 'cold blue charcoal', highlightTint: 'silver mist' },
        })
  );

  const [positiveInstructions, setPositiveInstructions] = useState<string>(
    editingRecipe?.machineEditSpec?.positiveInstructions ||
      editingRecipe?.generativePrompt ||
      'Apply diffused, low-key silver-halide grading with cool blue-charcoal shadows, velvety highlight roll-off, muted saturation, and fine 35mm film grain.'
  );
  const [preservationText, setPreservationText] = useState<string>(
    (
      editingRecipe?.machineEditSpec?.preservationConstraints || [
        'Preserve target image subject, pose, likeness, and spatial framing completely',
        'Transfer only lighting, tonal curve, palette, and grain — never copy literal reference subjects or rooms',
      ]
    ).join('\n')
  );
  const [negativeText, setNegativeText] = useState<string>(
    (
      editingRecipe?.machineEditSpec?.negativeConstraints || [
        'Avoid plastic HDR oversharpening, blown-out highlight clipping, or neon oversaturation',
      ]
    ).join('\n')
  );

  const [revisionNote, setRevisionNote] = useState<string>('');
  const [showAdvancedHsl, setShowAdvancedHsl] = useState<boolean>(false);
  const [previewSampleUrl, setPreviewSampleUrl] = useState<string>(REFERENCE_SPECIMENS[1].url);
  const [previewMode, setPreviewMode] = useState<'css' | 'nano_banana'>('css');
  const [nanoTestResult, setNanoTestResult] = useState<{
    imageUrl: string;
    model: string;
    latencyMs: number;
  } | null>(null);
  const [isTestingNano, setIsTestingNano] = useState(false);
  const [nanoTestError, setNanoTestError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [derivativeReceipt, setDerivativeReceipt] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const draftCatalogueCode = useMemo(() => {
    if (editingRecipe?.catalogueCode) return editingRecipe.catalogueCode;
    const existingCount = getLocalTreatmentRecipes(uid).length;
    return formatTreatmentNegativeCode(existingCount + 1);
  }, [editingRecipe?.catalogueCode, uid, savedBanner]);

  // Sync state when entering Edit Revision mode from Treatment Cabinet
  React.useEffect(() => {
    if (!editingRecipe) return;
    setTitle(editingRecipe.name);
    setMode(editingRecipe.mode || 'hybrid');
    setScope(editingRecipe.applicationScope || 'this_zine');
    setPalette(editingRecipe.palette || ['#0E1A24', '#38464F', '#8EA1A8', '#FAF8F5']);
    setEditorialCommentary(editingRecipe.editorialCommentary || editingRecipe.description || '');
    const cal = editingRecipe.calibration
      ? normalizeTreatmentCalibration(editingRecipe.calibration)
      : normalizeTreatmentCalibration(editingRecipe.parameters);
    setCalibration(cal);
    setPositiveInstructions(
      editingRecipe.machineEditSpec?.positiveInstructions ||
        editingRecipe.generativePrompt ||
        editingRecipe.modelTransformPrompt ||
        ''
    );
    if (editingRecipe.machineEditSpec?.preservationConstraints) {
      setPreservationText(editingRecipe.machineEditSpec.preservationConstraints.join('\n'));
    }
    if (editingRecipe.machineEditSpec?.negativeConstraints) {
      setNegativeText(editingRecipe.machineEditSpec.negativeConstraints.join('\n'));
    }
    if (editingRecipe.referenceThumbnailUrl) {
      setReferenceFile({
        id: editingRecipe.sourceImageId || `ref_${editingRecipe.id}`,
        url: editingRecipe.referenceThumbnailUrl,
        name: editingRecipe.sourceImageLabel || `${editingRecipe.name} Reference`,
        type: 'image',
      });
    }
    setRevisionNote('');
    setNanoTestResult(null);
    setDerivativeReceipt(null);
  }, [editingRecipe]);

  const compiledSpec: TreatmentMachineSpec = useMemo(() => {
    return compileTreatmentSpecFromCalibration({
      title: title || 'Untitled Treatment',
      editorialCommentary,
      calibration,
      positiveInstructions,
      preservationConstraints: preservationText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      negativeConstraints: negativeText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    });
  }, [title, editorialCommentary, calibration, positiveInstructions, preservationText, negativeText]);

  const cssPreview = useMemo(() => computeCalibrationCssPreview(calibration), [calibration]);

  const handleUploadReference = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = String(ev.target?.result || '');
      setReferenceFile({
        id: `ref_${Date.now()}`,
        name: file.name,
        type: 'image',
        url: dataUrl,
        data: dataUrl,
        mimeType: file.type || 'image/png',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleExtractSpec = async () => {
    if (!referenceFile) return;
    setIsExtracting(true);
    setExtractError(null);
    setExtractSourceNote(null);
    try {
      const ext = await extractAestheticFromImage(referenceFile, extractionPrompt);
      setExtractedAesthetic(ext);
      const nextCal = calibrationFromExtractedAesthetic(ext);
      setCalibration(nextCal);
      if (ext.observed?.palette?.length) {
        setPalette(ext.observed.palette);
      }
      if (ext.editableRecipe?.suggestedName && !editingRecipe) {
        setTitle(ext.editableRecipe.suggestedName);
      }
      if (ext.editableRecipe?.suggestedMode) {
        setMode(ext.editableRecipe.suggestedMode);
      }
      if (ext.editorialCommentary) {
        setEditorialCommentary(ext.editorialCommentary);
      }
      if (ext.machineEditSpec) {
        setPositiveInstructions(ext.machineEditSpec.positiveInstructions);
        setPreservationText(ext.machineEditSpec.preservationConstraints.join('\n'));
        setNegativeText(ext.machineEditSpec.negativeConstraints.join('\n'));
      }
      setExtractSourceNote('Extraction complete — review and calibrate commentary or Nano Banana spec below.');
    } catch (err: any) {
      setExtractError(err?.message || 'Unable to extract treatment specification.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleResetCalibration = () => {
    setCalibration(
      normalizeTreatmentCalibration({
        grain: 38,
        contrast: 48,
        brightness: 52,
        saturation: 36,
        temperature: 40,
        highlightSoftness: 68,
        hsl: { ...DEFAULT_HSL_CALIBRATION },
      })
    );
  };

  const buildCurrentDraftRecipe = (): { recipe: TreatmentRecipe; isRevision: boolean } => {
    if (editingRecipe) {
      const revised = createNewTreatmentRevision(editingRecipe, {
        title,
        editorialCommentary,
        sourceAnalysis: editorialCommentary,
        editInstructions: positiveInstructions,
        calibration,
        machineEditSpec: compiledSpec,
        mode,
        note: revisionNote.trim() || `Updated calibration & Nano Banana spec`,
      });
      return { recipe: { ...revised, applicationScope: scope, palette }, isRevision: true };
    }
    const existingCount = getLocalTreatmentRecipes(uid).length;
    const created = buildTreatmentRecipeFromExtraction({
      ownerId: uid,
      title,
      catalogueSequence: existingCount + 1,
      sourceImageId: referenceFile?.id || 'specimen_default_oculi',
      sourceImageLabel: referenceFile?.name || 'Travertine Oculi Specimen.jpeg',
      sourceAnalysis: editorialCommentary,
      editInstructions: positiveInstructions,
      editorialCommentary,
      calibration,
      machineEditSpec: compiledSpec,
      referenceThumbnailUrl: referenceFile?.url,
      palette,
      mode,
      applicationScope: scope,
    });
    return { recipe: created, isRevision: false };
  };

  const handleSave = (openBatchAfter: boolean = false) => {
    const { recipe, isRevision } = buildCurrentDraftRecipe();
    onSaveRecipe(recipe, isRevision);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:meaningful-creation'));
    }
    setSavedBanner(
      isRevision
        ? `Saved Treatment Negative ${recipe.catalogueCode} · "${recipe.name}" v${recipe.version}`
        : `Saved Treatment Negative ${recipe.catalogueCode} · "${recipe.name}" (v1) to Treatment Cabinet`
    );
    setTimeout(() => setSavedBanner(null), 4500);
    if (openBatchAfter && onSaveAndOpenBatch) {
      onSaveAndOpenBatch(recipe);
    }
  };

  const handleApplyNegativeToSecondImage = () => {
    const existingList = getLocalTreatmentRecipes(uid);
    const savedMatch = editingRecipe
      ? existingList.find((r) => r.id === editingRecipe.id)
      : existingList.find(
          (r) => r.name.trim().toLowerCase() === title.trim().toLowerCase()
        );

    let activeNegative: TreatmentRecipe;
    if (savedMatch) {
      activeNegative = savedMatch;
    } else {
      const built = buildCurrentDraftRecipe();
      onSaveRecipe(built.recipe, built.isRevision);
      activeNegative = built.recipe;
    }

    const sourceId = activeNegative.sourceImageId || referenceFile?.id || 'specimen_default_oculi';
    const selectedTarget = REFERENCE_SPECIMENS.find((sp) => sp.url === previewSampleUrl);
    const distinctSpecimen =
      selectedTarget && selectedTarget.id !== sourceId
        ? selectedTarget
        : REFERENCE_SPECIMENS.find((sp) => sp.id !== sourceId) || REFERENCE_SPECIMENS[1];

    if (previewSampleUrl !== distinctSpecimen.url) {
      setPreviewSampleUrl(distinctSpecimen.url);
    }

    const derivative = applyTreatmentNegativeToTargetImage({
      negative: activeNegative,
      ownerId: uid,
      targetImageId: distinctSpecimen.id,
      targetImageLabel: distinctSpecimen.name,
      targetImageUrl: distinctSpecimen.url,
      outputImageUrl:
        nanoTestResult && previewSampleUrl === distinctSpecimen.url
          ? nanoTestResult.imageUrl
          : distinctSpecimen.url,
      intensity: 85,
      modelUsed: nanoTestResult?.model || 'treatment-negative-calibration',
    });
    saveLocalTreatmentDerivative(uid, derivative);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:meaningful-creation'));
    }
    setDerivativeReceipt(
      `Recorded derivative ${derivative.catalogueCode} · v${derivative.treatmentVersion} · Source ${derivative.sourceImageId} → Target ${derivative.targetImageId} (${distinctSpecimen.label}) without mutating negative.`
    );
  };

  const handleTestNanoBanana = async () => {
    setIsTestingNano(true);
    setNanoTestError(null);
    try {
      const { recipe } = buildCurrentDraftRecipe();
      const result = await editImageWithTreatmentSpec({
        imageUrl: previewSampleUrl,
        treatment: recipe,
        intensity: 85,
      });
      setNanoTestResult({
        imageUrl: result.imageUrl,
        model: result.model,
        latencyMs: result.latencyMs,
      });
      setPreviewMode('nano_banana');
    } catch (err: any) {
      setNanoTestError(err?.message || 'Nano Banana test edit failed.');
    } finally {
      setIsTestingNano(false);
    }
  };

  const updateCoreSlider = (key: keyof TreatmentCalibrationParams, val: number) => {
    setCalibration((prev) => normalizeTreatmentCalibration({ ...prev, [key]: val }));
  };

  const updateHsl = (key: keyof NonNullable<TreatmentCalibrationParams['hsl']>, val: number | string) => {
    setCalibration((prev) =>
      normalizeTreatmentCalibration({
        ...prev,
        hsl: {
          ...(prev.hsl || DEFAULT_HSL_CALIBRATION),
          [key]: val,
        },
      })
    );
  };

  return (
    <div className="space-y-8">
      {editingRecipe && (
        <div className="rounded-2xl border border-[#0D7A53]/40 bg-[#0D7A53]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#0D7A53]">
              EDITING REVISION · CREATES IMMUTABLE v{(editingRecipe.version || 1) + 1}
            </span>
            <p className="font-serif italic text-sm text-nous-text">
              Prior revisions (v1–v{editingRecipe.version || 1}) remain intact so previously published work keeps its original specification.
            </p>
          </div>
          {onCancelEditRevision && (
            <button
              type="button"
              onClick={onCancelEditRevision}
              className="px-3.5 py-1.5 rounded-xl border border-nous-border bg-nous-surface font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-nous-text cursor-pointer whitespace-nowrap shrink-0"
            >
              Start Fresh Extraction
            </button>
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (5 cols): 01 / EXTRACT — Reference Upload & Live Preview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-subtle">
              01 / EXTRACT · REFERENCE IMAGE
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="font-mono text-[10px] uppercase tracking-wider text-nous-text hover:underline cursor-pointer whitespace-nowrap"
            >
              UPLOAD REFERENCE
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload visual reference image for treatment extraction"
            className="w-full cursor-pointer rounded-3xl border border-nous-border bg-nous-surface aspect-square flex flex-col items-center justify-center relative overflow-hidden group hover:border-nous-text/50 transition-colors"
          >
            {referenceFile ? (
              <img
                src={referenceFile.url}
                alt={referenceFile.name || 'Visual Treatment Reference'}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-6 text-center space-y-3">
                <Upload size={28} className="mx-auto text-nous-subtle" />
                <p className="font-serif italic text-lg text-nous-text">
                  Upload a visual reference that expresses the vibe you want
                </p>
                <p className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                  EXTRACTS LIGHTING, PALETTE, GRAIN &amp; CURVE ONLY
                </p>
              </div>
            )}
            <span className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/75 text-white font-mono text-[9px] uppercase tracking-widest backdrop-blur-sm">
              Replace Reference
            </span>
          </button>

          {/* Quick built-in specimen switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
              SPECIMENS:
            </span>
            {REFERENCE_SPECIMENS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() =>
                  setReferenceFile({
                    id: sp.id,
                    url: sp.url,
                    name: sp.name,
                    type: 'image',
                  })
                }
                className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface font-mono text-[9px] text-nous-text hover:border-nous-text cursor-pointer whitespace-nowrap"
              >
                {sp.label}
              </button>
            ))}
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadReference(f);
            }}
            className="hidden"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="extraction-lens-input"
              className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
            >
              Extraction Focus / Art-Direction Lens
            </label>
            <input
              id="extraction-lens-input"
              type="text"
              value={extractionPrompt}
              onChange={(e) => setExtractionPrompt(e.target.value)}
              className="w-full rounded-xl bg-nous-surface border border-nous-border px-3.5 py-2.5 font-serif text-sm text-nous-text focus:outline-none focus:border-nous-text"
            />
          </div>

          <button
            type="button"
            onClick={handleExtractSpec}
            disabled={isExtracting || !referenceFile}
            className="w-full py-3.5 px-6 rounded-xl text-white font-mono text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40 cursor-pointer"
            style={{ backgroundColor: currentPalette.accent }}
          >
            {isExtracting ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />}
            <span>
              {isExtracting
                ? 'ANALYZING VISUAL LANGUAGE...'
                : 'EXTRACT NANO BANANA EDIT SPEC'}
            </span>
          </button>

          {extractError && (
            <p role="alert" className="text-xs font-mono text-rose-500">
              {extractError}
            </p>
          )}
          {extractSourceNote && (
            <p role="status" className="text-xs font-mono text-[#0D7A53]">
              {extractSourceNote}
            </p>
          )}

          {/* Live Preview & Real Nano Banana Single-Image Test Card */}
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border pb-3">
              <div>
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-text">
                  TREATMENT PREVIEW &amp; MODEL TEST
                </span>
                <span className="block font-mono text-[9px] text-nous-subtle">
                  {previewMode === 'css'
                    ? 'CSS Preview Approximation (calibrated target guides)'
                    : `Real Nano Banana Render (${nanoTestResult?.model || 'gemini-nano-banana-2.1'})`}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewMode('css')}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase cursor-pointer whitespace-nowrap ${
                    previewMode === 'css'
                      ? 'bg-nous-text text-nous-base font-semibold'
                      : 'border border-nous-border text-nous-subtle'
                  }`}
                >
                  CSS Target
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('nano_banana')}
                  disabled={!nanoTestResult}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[9px] uppercase cursor-pointer whitespace-nowrap disabled:opacity-40 ${
                    previewMode === 'nano_banana'
                      ? 'bg-[#0D7A53] text-white font-semibold'
                      : 'border border-nous-border text-nous-subtle'
                  }`}
                >
                  Nano Banana
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-nous-subtle block">
                  ORIGINAL TARGET
                </span>
                <div className="aspect-square rounded-2xl overflow-hidden border border-nous-border bg-nous-base">
                  <img
                    src={previewSampleUrl}
                    alt="Original target sample"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase text-[#0D7A53] block">
                  {previewMode === 'nano_banana' && nanoTestResult
                    ? 'NANO BANANA OUTPUT'
                    : 'CSS APPROXIMATION'}
                </span>
                <div className="aspect-square rounded-2xl overflow-hidden border border-[#0D7A53]/40 bg-nous-base relative">
                  {previewMode === 'nano_banana' && nanoTestResult ? (
                    <img
                      src={nanoTestResult.imageUrl}
                      alt="Nano Banana treated test sample"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <img
                        src={previewSampleUrl}
                        alt="CSS preview approximation"
                        style={{ filter: cssPreview.filter }}
                        className="w-full h-full object-cover transition-all duration-150"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          opacity: cssPreview.grainOpacity,
                          backgroundImage:
                            'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0)',
                          backgroundSize: '3px 3px',
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-white/10 to-white/25"
                        style={{ opacity: cssPreview.highlightOverlayOpacity }}
                      />
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {REFERENCE_SPECIMENS.map((sp) => (
                  <button
                    key={sp.url}
                    type="button"
                    onClick={() => {
                      setPreviewSampleUrl(sp.url);
                      setNanoTestResult(null);
                      setPreviewMode('css');
                    }}
                    className={`px-2 py-1 rounded-lg font-mono text-[9px] border cursor-pointer whitespace-nowrap ${
                      previewSampleUrl === sp.url
                        ? 'border-nous-text text-nous-text font-semibold'
                        : 'border-nous-border text-nous-subtle'
                    }`}
                  >
                    Test on {sp.label.split(' ')[0]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="apply-negative-second-image-btn"
                  onClick={handleApplyNegativeToSecondImage}
                  className="px-3.5 py-2 rounded-xl border border-[#0D7A53] text-[#0D7A53] hover:bg-[#0D7A53]/10 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers size={12} />
                  <span>Apply Negative to Second Image</span>
                </button>
                <button
                  type="button"
                  onClick={handleTestNanoBanana}
                  disabled={isTestingNano}
                  className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isTestingNano ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Sparkles size={12} />
                  )}
                  <span>{isTestingNano ? 'Testing...' : 'Test Treatment (Nano Banana)'}</span>
                </button>
              </div>
            </div>

            {derivativeReceipt && (
              <p
                role="status"
                data-testid="treatment-negative-derivative-receipt"
                className="font-mono text-[10px] tabular-nums text-[#0D7A53] pt-2 border-t border-nous-border"
              >
                {derivativeReceipt}
              </p>
            )}

            {nanoTestError && (
              <p role="alert" className="text-[11px] font-mono text-rose-500">
                {nanoTestError}
              </p>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Extracted Spec + 02 / REFINE Calibration + Save */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Extracted Visual Language + Two Outputs */}
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
              <div>
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-text block">
                  01. Treatment Negative &amp; Nano Banana Spec
                </span>
                <span className="font-mono text-[10px] tabular-nums text-nous-subtle">
                  {draftCatalogueCode} · v{editingRecipe ? (editingRecipe.version || 1) + 1 : 1} · Source: {referenceFile?.name || 'Travertine Oculi Specimen.jpeg'} · No Subject Copy
                </span>
              </div>
            </div>

            {/* Palette + Observed traits */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle">
                    PALETTE:
                  </span>
                  {palette.map((hex, i) => (
                    <div key={`${hex}_${i}`} className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-4 rounded-full border border-nous-border inline-block"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="font-mono text-[10px] text-nous-text">{hex}</span>
                    </div>
                  ))}
                </div>
              </div>

              {extractedAesthetic && (
                <div className="grid sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-nous-base/60 border border-nous-border text-xs">
                  <div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
                      LIGHTING &amp; TONAL CURVE
                    </span>
                    <p className="font-serif italic text-nous-text mt-0.5">
                      {extractedAesthetic.observed?.lighting || extractedAesthetic.lightingStyle}
                    </p>
                  </div>
                  <div>
                    <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle block">
                      TEXTURE &amp; ATMOSPHERE
                    </span>
                    <p className="font-serif italic text-nous-text mt-0.5">
                      {(extractedAesthetic.observed?.texture || [extractedAesthetic.surfaceTexture]).filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Editable Title + Mode + Scope */}
            <div className="grid sm:grid-cols-12 gap-4">
              <div className="sm:col-span-6 space-y-1.5">
                <label
                  htmlFor="treatment-title-input"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
                >
                  Treatment Title
                </label>
                <input
                  id="treatment-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Vapor Monolith"
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3.5 py-2.5 font-serif italic text-lg text-nous-text focus:outline-none focus:border-nous-text"
                />
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="treatment-mode-select"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
                >
                  Mode
                </label>
                <select
                  id="treatment-mode-select"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as any)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2.5 font-mono text-xs text-nous-text"
                >
                  <option value="hybrid">Hybrid</option>
                  <option value="photographic">Photographic</option>
                  <option value="generative">Generative</option>
                </select>
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label
                  htmlFor="treatment-scope-select"
                  className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle"
                >
                  Default Scope
                </label>
                <select
                  id="treatment-scope-select"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as any)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2.5 font-mono text-xs text-nous-text"
                >
                  <option value="this_zine">This Zine</option>
                  <option value="this_image">Single Image</option>
                  <option value="visual_signature">All Zines</option>
                </select>
              </div>
            </div>

            {/* Output A: Human-Readable Editorial Commentary */}
            <div className="space-y-1.5">
              <label
                htmlFor="editorial-commentary-textarea"
                className="block font-mono text-[10px] uppercase tracking-widest text-nous-text font-semibold"
              >
                A. Human-Readable Editorial Commentary (Art-Director Description)
              </label>
              <textarea
                id="editorial-commentary-textarea"
                rows={3}
                value={editorialCommentary}
                onChange={(e) => setEditorialCommentary(e.target.value)}
                className="w-full rounded-2xl bg-nous-base border border-nous-border p-3.5 font-serif italic text-sm text-nous-text focus:outline-none focus:border-nous-text leading-relaxed"
              />
            </div>

            {/* Output B: Machine-Readable Editing Specification */}
            <div className="space-y-4 pt-2 border-t border-nous-border">
              <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-text font-semibold">
                B. Machine-Readable Nano Banana Editing Specification
              </span>

              <div className="space-y-1.5">
                <label
                  htmlFor="machine-positive-textarea"
                  className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                >
                  Positive Editing Instructions
                </label>
                <textarea
                  id="machine-positive-textarea"
                  rows={2}
                  value={positiveInstructions}
                  onChange={(e) => setPositiveInstructions(e.target.value)}
                  className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-mono text-xs text-nous-text focus:outline-none focus:border-nous-text"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="machine-preservation-textarea"
                    className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                  >
                    Preservation Constraints (one per line)
                  </label>
                  <textarea
                    id="machine-preservation-textarea"
                    rows={3}
                    value={preservationText}
                    onChange={(e) => setPreservationText(e.target.value)}
                    className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-mono text-[11px] text-nous-text focus:outline-none focus:border-nous-text"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="machine-negative-textarea"
                    className="block font-mono text-[9px] uppercase tracking-widest text-nous-subtle"
                  >
                    Negative Constraints (one per line)
                  </label>
                  <textarea
                    id="machine-negative-textarea"
                    rows={3}
                    value={negativeText}
                    onChange={(e) => setNegativeText(e.target.value)}
                    className="w-full rounded-xl bg-nous-base border border-nous-border p-3 font-mono text-[11px] text-nous-text focus:outline-none focus:border-nous-text"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: 02 / REFINE — Calibration Panel (Sliders recompile Nano Banana Prompt) */}
          <div className="rounded-3xl border border-nous-border bg-nous-surface p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border pb-4">
              <div className="flex items-center gap-2">
                <Sliders size={15} className="text-[#0D7A53]" />
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-nous-text block">
                    02 / REFINE · TREATMENT CALIBRATION
                  </span>
                  <span className="font-mono text-[9px] text-nous-subtle">
                    Sliders dynamically recompile the Nano Banana prompt specification
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetCalibration}
                className="px-3 py-1.5 rounded-xl border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw size={11} />
                <span>Reset Calibration</span>
              </button>
            </div>

            {/* 6 Core Calibration Sliders */}
            <div className="grid sm:grid-cols-2 gap-5">
              {[
                { key: 'grain' as const, label: 'Grain', value: calibration.grain },
                { key: 'contrast' as const, label: 'Contrast', value: calibration.contrast },
                { key: 'brightness' as const, label: 'Brightness', value: calibration.brightness },
                { key: 'saturation' as const, label: 'Saturation', value: calibration.saturation },
                { key: 'temperature' as const, label: 'Temperature (Cool ↔ Warm)', value: calibration.temperature },
                { key: 'highlightSoftness' as const, label: 'Highlight Softness', value: calibration.highlightSoftness },
              ].map((slider) => (
                <div key={slider.key} className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                    <label htmlFor={`calib-${slider.key}`} className="text-nous-subtle">
                      {slider.label}
                    </label>
                    <span className="text-nous-text font-semibold tabular-nums">
                      {slider.value} / 100
                    </span>
                  </div>
                  <input
                    id={`calib-${slider.key}`}
                    type="range"
                    min={0}
                    max={100}
                    value={slider.value}
                    onChange={(e) => updateCoreSlider(slider.key, Number(e.target.value))}
                    className="w-full cursor-pointer"
                    style={{ accentColor: currentPalette.accent }}
                  />
                </div>
              ))}
            </div>

            {/* Progressive Disclosure: Advanced HSL & Split-Tone Controls */}
            <div className="rounded-2xl border border-nous-border bg-nous-base/50 p-4 space-y-4">
              <button
                type="button"
                aria-expanded={showAdvancedHsl}
                onClick={() => setShowAdvancedHsl((prev) => !prev)}
                className="w-full flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-text cursor-pointer"
              >
                <span>Advanced HSL &amp; Split-Tone Calibration</span>
                {showAdvancedHsl ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showAdvancedHsl && (
                <div className="space-y-4 pt-2 border-t border-nous-border">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-hue">Hue Shift (-180°..+180°)</label>
                        <span className="text-nous-text">{calibration.hsl?.hueShift ?? 0}°</span>
                      </div>
                      <input
                        id="hsl-hue"
                        type="range"
                        min={-180}
                        max={180}
                        value={calibration.hsl?.hueShift ?? 0}
                        onChange={(e) => updateHsl('hueShift', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-sat">HSL Saturation Target</label>
                        <span className="text-nous-text">{calibration.hsl?.saturationShift ?? 50}/100</span>
                      </div>
                      <input
                        id="hsl-sat"
                        type="range"
                        min={0}
                        max={100}
                        value={calibration.hsl?.saturationShift ?? 50}
                        onChange={(e) => updateHsl('saturationShift', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-lum">HSL Luminance Target</label>
                        <span className="text-nous-text">{calibration.hsl?.luminanceShift ?? 50}/100</span>
                      </div>
                      <input
                        id="hsl-lum"
                        type="range"
                        min={0}
                        max={100}
                        value={calibration.hsl?.luminanceShift ?? 50}
                        onChange={(e) => updateHsl('luminanceShift', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[9px] uppercase text-nous-subtle">
                        <label htmlFor="hsl-shadow">Shadow Compression Depth</label>
                        <span className="text-nous-text">{calibration.hsl?.shadowDepth ?? 50}/100</span>
                      </div>
                      <input
                        id="hsl-shadow"
                        type="range"
                        min={0}
                        max={100}
                        value={calibration.hsl?.shadowDepth ?? 50}
                        onChange={(e) => updateHsl('shadowDepth', Number(e.target.value))}
                        className="w-full cursor-pointer"
                        style={{ accentColor: currentPalette.accent }}
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="hsl-shadow-tint"
                        className="block font-mono text-[9px] uppercase text-nous-subtle mb-1"
                      >
                        Shadow Tint Directive
                      </label>
                      <input
                        id="hsl-shadow-tint"
                        type="text"
                        value={calibration.hsl?.shadowTint || ''}
                        onChange={(e) => updateHsl('shadowTint', e.target.value)}
                        className="w-full rounded-lg bg-nous-surface border border-nous-border px-3 py-1.5 font-mono text-xs text-nous-text"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="hsl-highlight-tint"
                        className="block font-mono text-[9px] uppercase text-nous-subtle mb-1"
                      >
                        Highlight Tint Directive
                      </label>
                      <input
                        id="hsl-highlight-tint"
                        type="text"
                        value={calibration.hsl?.highlightTint || ''}
                        onChange={(e) => updateHsl('highlightTint', e.target.value)}
                        className="w-full rounded-lg bg-nous-surface border border-nous-border px-3 py-1.5 font-mono text-xs text-nous-text"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Compiled Nano Banana Specification Preview */}
            <div className="rounded-2xl border border-nous-border bg-nous-base p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-[#0D7A53] flex items-center gap-1.5">
                  <ShieldCheck size={12} />
                  <span>COMPILED NANO BANANA PROMPT SPECIFICATION (LIVE)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(compiledSpec.compiledPrompt);
                    setCopiedPrompt(true);
                    setTimeout(() => setCopiedPrompt(false), 2000);
                  }}
                  className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copiedPrompt ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedPrompt ? 'Copied' : 'Copy Spec'}</span>
                </button>
              </div>
              <pre
                data-testid="compiled-nano-banana-spec"
                className="font-mono text-[10px] text-nous-text whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto"
              >
                {compiledSpec.compiledPrompt}
              </pre>
            </div>

            {editingRecipe && (
              <div className="space-y-1">
                <label
                  htmlFor="revision-note-input"
                  className="block font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
                >
                  Revision Note (optional)
                </label>
                <input
                  id="revision-note-input"
                  type="text"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder="e.g. Increased grain for nocturnal grain consistency"
                  className="w-full rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-mono text-xs text-nous-text"
                />
              </div>
            )}

            {/* Save Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex-1 min-w-[200px] py-3.5 px-5 rounded-xl text-white font-mono text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: currentPalette.accent }}
              >
                <Plus size={14} />
                <span>
                  {editingRecipe
                    ? `SAVE NEW REVISION (v${(editingRecipe.version || 1) + 1})`
                    : 'SAVE TREATMENT TO CABINET'}
                </span>
              </button>

              {onSaveAndOpenBatch && (
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="py-3.5 px-5 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <Layers size={14} />
                  <span>SAVE &amp; APPLY IN BATCH →</span>
                </button>
              )}
            </div>

            {savedBanner && (
              <div
                role="status"
                className="p-3 rounded-xl bg-[#0D7A53]/12 border border-[#0D7A53]/40 font-mono text-xs text-[#0D7A53] flex items-center gap-2"
              >
                <Check size={14} />
                <span>{savedBanner}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
