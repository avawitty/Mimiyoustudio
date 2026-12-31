import React, { useMemo, useRef, useState } from 'react';
import {
  generateZineImage,
  editZineImage,
  generateEditorialVideo,
  generateAndTreatZineImage,
  editImageWithTreatmentSpec,
  translateVisualAssetWithProvider,
} from '../services/geminiService';
import {
  Loader2,
  Bookmark,
  Check,
  Wand2,
  Film,
  Sparkles,
  Download,
  RotateCcw,
  Layers,
  Share2,
  SlidersHorizontal,
  X,
  Edit3,
  Upload,
  Eye,
  FileText,
} from 'lucide-react';
import {
  AspectRatio,
  ImageSize,
  PlatePromptVersion,
  PlateReference,
  ProcessedAssetProvenance,
  ToneTag,
  TranslationMode,
  TreatmentExecutionMode,
  TreatmentRecipe,
  TreatmentStudioScope,
  ZinePage,
} from '../types';
import {
  buildPlatePromptStorageKey,
  loadPlatePromptHistory,
  recordPromptVersion,
  savePlatePromptHistory,
} from '../utils/platePromptHistory';
import { PlateTailorPopover, PlateWriteUpDraft } from './PlateTailorPopover';
import {
  CanonicalSourceCollection,
  isServerResolvableVisualInput,
  resolveCanonicalAssetById,
} from '../utils/assetTranslation';
import { addToPocket } from '../services/firebase';
import {
  getLocalTreatmentRecipes,
  saveLocalAssetProvenance,
} from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import { ASPECT_RATIOS, IMAGE_SIZES } from '../utils/zineLogic';
import { VisualTreatmentPresentation } from '../utils/studioSubmissionCompiler';
import { resolveEffectiveTreatment } from '../utils/treatmentCompiler';
import { CANONICAL_TREATMENT_SETS } from '../utils/editorialIntelligence';
import {
  createPngExportAsset,
  distributePngAssets,
  exportImageSourceAsPngBlob,
  sanitizePngFilename,
} from '../utils/pngExportEngine';
import { DestinationControls } from './DestinationControls';
import { OracleManifestImage, OracleManifestingVeil } from './OracleReveal';

interface VisualizerProps {
  prompt: string;
  initialImageUrl?: string;
  className?: string;
  defaultAspectRatio?: AspectRatio;
  zineId?: string;
  zineTitle?: string;
  zineTone?: ToneTag;
  plateNumber?: number;
  plateHeadline?: string;
  plateLayout?: string;
  saveAsType?: 'image' | 'saved_plate';
  treatmentPresentation?: VisualTreatmentPresentation | null;
  treatment?: TreatmentRecipe | null;
  accountDefaultTreatment?: TreatmentRecipe | null;
  plateTreatmentOverride?: TreatmentRecipe | null;
  initialImageTreatmentOverride?: TreatmentRecipe | null;
  treatmentIntensity?: number;
  treatmentExecutionMode?: TreatmentExecutionMode;
  treatmentScope?: TreatmentStudioScope;
  treatmentSelectedPlates?: number[];
  plateReferences?: PlateReference[];
  sourceAssetRef?: ZinePage['sourceAssetRef'];
  translationMode?: TranslationMode;
  derivativeLineage?: Record<string, any> | null;
  onOpenPlateTranslation?: () => void;
  onOpenPlateStudio?: () => void;
  onPromptChange?: (nextPrompt: string) => void;
  plateKey?: string;
  plateWriteUp?: PlateWriteUpDraft;
  promptHistory?: PlatePromptVersion[];
  onSavePlateTailor?: (updates: {
    prompt: string;
    headline?: string;
    subhead?: string;
    bodyCopy?: string;
    references?: PlateReference[];
    treatmentOverride?: TreatmentRecipe | null;
    promptHistory: PlatePromptVersion[];
  }) => void;
  readerModeCollapsed?: boolean;
  canUpscale4K?: boolean;
  onEditPlateText?: () => void;
  onSavePlate?: () => void;
  isPlateSaved?: boolean;
  isBatchGenerating?: boolean;
  plateCaptionFooter?: string;
  onImageChange?: (newImageUrl: string) => void;
  onProvenanceRecorded?: (
    record: ProcessedAssetProvenance,
    newImageUrl: string,
    imageOverride?: TreatmentRecipe | null
  ) => void;
}

export const Visualizer: React.FC<VisualizerProps> = ({
  prompt,
  initialImageUrl,
  className = '',
  defaultAspectRatio = '1:1',
  zineId,
  zineTitle,
  zineTone,
  plateNumber,
  plateHeadline,
  plateLayout,
  saveAsType,
  treatmentPresentation,
  treatment,
  accountDefaultTreatment,
  plateTreatmentOverride,
  initialImageTreatmentOverride,
  treatmentIntensity = 80,
  treatmentExecutionMode,
  treatmentScope,
  treatmentSelectedPlates,
  plateReferences,
  sourceAssetRef,
  translationMode,
  derivativeLineage,
  onOpenPlateTranslation,
  onOpenPlateStudio,
  onPromptChange,
  plateKey,
  plateWriteUp,
  promptHistory,
  onSavePlateTailor,
  readerModeCollapsed = false,
  canUpscale4K = true,
  onEditPlateText,
  onSavePlate,
  isPlateSaved = false,
  isBatchGenerating = false,
  plateCaptionFooter,
  onImageChange,
  onProvenanceRecorded,
}) => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);
  const [isTailorPopoverOpen, setIsTailorPopoverOpen] = useState(false);
  const [tailorAnchorEl, setTailorAnchorEl] = useState<HTMLElement | null>(null);
  const [draftPrompt, setDraftPrompt] = useState(prompt);
  const plateTestKey = plateKey || String(plateNumber ?? 'cover');
  const promptHistoryStorageKey = useMemo(
    () => buildPlatePromptStorageKey(zineId, plateKey ?? plateNumber ?? 'cover'),
    [zineId, plateKey, plateNumber]
  );
  const [promptVersions, setPromptVersions] = useState<PlatePromptVersion[]>(() =>
    loadPlatePromptHistory(promptHistoryStorageKey, promptHistory, {
      prompt,
      headline: plateWriteUp?.headline || plateHeadline,
      subhead: plateWriteUp?.subhead,
      bodyCopy: plateWriteUp?.bodyCopy,
      source: 'initial',
    })
  );
  const showStudioControls = !readerModeCollapsed || isEditDrawerOpen;
  const openFullPlateStudio = onOpenPlateStudio || onOpenPlateTranslation || onEditPlateText;
  const [imageSrc, setImageSrc] = useState<string | null>(initialImageUrl || null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isVideoLoading, setIsVideoLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [treatmentPassError, setTreatmentPassError] = useState<string | null>(null);
  const [bakedWithNanoBanana, setBakedWithNanoBanana] = useState(false);

  const [imageOverride, setImageOverride] = useState<TreatmentRecipe | null>(
    initialImageTreatmentOverride || null
  );
  const [forceUntreated, setForceUntreated] = useState(false);
  const treatmentDirtyRef = useRef(false);
  const [draftReferences, setDraftReferences] = useState<PlateReference[]>(
    () => plateReferences || []
  );

  const [isEditing, setIsEditing] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultAspectRatio);
  const [size, setSize] = useState<ImageSize>('1K');
  const [videoAspectRatio, setVideoAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  React.useEffect(() => {
    setDraftPrompt(prompt);
  }, [prompt]);

  React.useEffect(() => {
    const merged = loadPlatePromptHistory(promptHistoryStorageKey, promptHistory, {
      prompt,
      headline: plateWriteUp?.headline || plateHeadline,
      subhead: plateWriteUp?.subhead,
      bodyCopy: plateWriteUp?.bodyCopy,
      source: 'initial',
    });
    setPromptVersions(merged);
  }, [promptHistoryStorageKey, promptHistory, prompt]);

  React.useEffect(() => {
    setImageSrc(initialImageUrl || null);
    setVideoUrl(null);
    setIsSaved(false);
  }, [initialImageUrl]);

  React.useEffect(() => {
    setImageOverride(initialImageTreatmentOverride || null);
  }, [initialImageTreatmentOverride]);

  React.useEffect(() => {
    setDraftReferences(plateReferences || []);
  }, [plateReferences]);

  React.useEffect(() => {
    setAspectRatio(defaultAspectRatio);
  }, [defaultAspectRatio]);

  const [treatmentsRevision, setTreatmentsRevision] = useState(0);
  React.useEffect(() => {
    const handleTreatmentsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (!detail?.uid || detail.uid === uid) {
        setTreatmentsRevision((n) => n + 1);
      }
    };
    window.addEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    return () => {
      window.removeEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    };
  }, [uid]);

  const availableTreatments = useMemo(() => {
    const saved = getLocalTreatmentRecipes(uid).filter((r) => r.status !== 'archived');
    const custom = saved.filter(
      (r) => !CANONICAL_TREATMENT_SETS.some((c) => c.id === r.id)
    );
    return [...custom, ...CANONICAL_TREATMENT_SETS];
  }, [uid, treatmentsRevision]);

  const effectiveResolution = useMemo(() => {
    if (forceUntreated) {
      return {
        treatment: null,
        source: 'none' as const,
        appliesToTarget: false,
        executionMode: treatmentExecutionMode || 'generate_then_treat',
        compiledSpec: null,
      };
    }
    return resolveEffectiveTreatment({
      imageOverride,
      plateOverride: plateTreatmentOverride,
      zineTreatment: treatment,
      accountDefault: accountDefaultTreatment,
      targetPlateNumber: plateNumber,
      isNewGeneration: true,
      scope: treatmentScope,
      selectedPlateNumbers: treatmentSelectedPlates,
      executionMode: treatmentExecutionMode,
    });
  }, [
    forceUntreated,
    imageOverride,
    plateTreatmentOverride,
    treatment,
    accountDefaultTreatment,
    plateNumber,
    treatmentScope,
    treatmentSelectedPlates,
    treatmentExecutionMode,
  ]);

  const recordProvenance = (params: {
    outputUrl: string;
    sourceUrl?: string;
    usedTreatment: TreatmentRecipe;
    model?: string;
    latencyMs?: number;
    status: ProcessedAssetProvenance['status'];
    error?: string;
  }) => {
    const now = Date.now();
    const rec: ProcessedAssetProvenance = {
      id: `prov_${now}_${Math.random().toString(36).slice(2, 6)}`,
      originalAssetRef: params.sourceUrl || params.outputUrl,
      outputAssetRef: params.outputUrl,
      treatmentId: params.usedTreatment.id,
      treatmentTitle: params.usedTreatment.name,
      treatmentVersion: params.usedTreatment.version || 1,
      resolvedSpec:
        params.usedTreatment.machineEditSpec?.compiledPrompt ||
        params.usedTreatment.modelTransformPrompt ||
        params.usedTreatment.description,
      model: params.model || 'gemini-3.1-flash-lite-image',
      executionMode: effectiveResolution.executionMode,
      status: params.status,
      approvalState: params.status === 'completed' ? 'approved' : 'pending',
      error: params.error,
      latencyMs: params.latencyMs,
      createdAt: now,
      updatedAt: now,
    };
    saveLocalAssetProvenance(uid, rec);
    onProvenanceRecorded?.(rec, params.outputUrl, imageOverride);
  };

  const resolveVisualRefsForList = (refs: PlateReference[]) => {
    if (!refs || refs.length === 0) return [];
    return refs
      .filter((ref) => ref.activeForGeneration !== false && ref.allowGeneration !== false)
      .map((ref) => {
        const resolved = resolveCanonicalAssetById(
          ref.specimenId,
          uid,
          ref.sourceCollection as CanonicalSourceCollection | undefined
        );
        const mediaUrl = resolved?.mediaUrl || ref.thumbnailUrl;
        if (!isServerResolvableVisualInput(mediaUrl)) return null;
        return {
          objectId: ref.specimenId,
          handle: ref.handle,
          title: ref.displayName || ref.handle,
          role: ref.translationRole || 'image',
          imageInput: mediaUrl!,
          preserveDirectives: ref.preserveDirectives,
          excludeDirectives: ref.excludeDirectives,
          allowGeneration: resolved?.permissions.allowGeneration ?? ref.allowGeneration ?? true,
        };
      })
      .filter(Boolean) as Array<{
      objectId: string;
      handle: string;
      title: string;
      role: NonNullable<PlateReference['translationRole']>;
      imageInput: string;
      preserveDirectives?: string[];
      excludeDirectives?: string[];
      allowGeneration?: boolean;
    }>;
  };

  const activeVisualPlateRefs = useMemo(
    () => resolveVisualRefsForList(draftReferences),
    [draftReferences, uid]
  );

  const selectedTreatmentValue = forceUntreated
    ? '__untreated__'
    : imageOverride?.id || '__inherit__';

  const inheritedTreatmentLabel = plateTreatmentOverride
    ? plateTreatmentOverride.name
    : treatment
    ? treatment.name
    : accountDefaultTreatment
    ? `Default: ${accountDefaultTreatment.name}`
    : 'None';

  const resolveTreatmentValue = (
    val: string
  ): { forceUntreated: boolean; override: TreatmentRecipe | null } => {
    if (val === '__untreated__') {
      return { forceUntreated: true, override: null };
    }
    if (val === '__inherit__') {
      return { forceUntreated: false, override: null };
    }
    const found = availableTreatments.find((t) => t.id === val) || null;
    return { forceUntreated: false, override: found };
  };

  const handleTreatmentSelect = (val: string) => {
    treatmentDirtyRef.current = true;
    const resolved = resolveTreatmentValue(val);
    setForceUntreated(resolved.forceUntreated);
    setImageOverride(resolved.override);
  };

  const effectivePrompt = draftPrompt.trim() || prompt;

  const openTailorPopoverFrom = (el: HTMLElement | null) => {
    if (isTailorPopoverOpen && tailorAnchorEl === el) {
      setIsTailorPopoverOpen(false);
      return;
    }
    setTailorAnchorEl(el);
    setIsTailorPopoverOpen(true);
  };

  const commitTailorSnapshot = (
    payload: {
      prompt: string;
      headline?: string;
      subhead?: string;
      bodyCopy?: string;
      references?: PlateReference[];
      treatmentValue?: string;
    },
    source: PlatePromptVersion['source'],
    label?: string
  ) => {
    const trimmed = payload.prompt.trim();
    if (!trimmed) return promptVersions;
    const nextVersions = recordPromptVersion(promptVersions, {
      prompt: trimmed,
      headline: payload.headline ?? plateWriteUp?.headline,
      subhead: payload.subhead ?? plateWriteUp?.subhead,
      bodyCopy: payload.bodyCopy ?? plateWriteUp?.bodyCopy,
      source,
      label,
    });
    setPromptVersions(nextVersions);
    savePlatePromptHistory(promptHistoryStorageKey, nextVersions);
    const resolvedTreatment =
      treatmentDirtyRef.current && payload.treatmentValue !== undefined
        ? resolveTreatmentValue(payload.treatmentValue)
        : null;
    if (onSavePlateTailor) {
      onSavePlateTailor({
        prompt: trimmed,
        headline: payload.headline,
        subhead: payload.subhead,
        bodyCopy: payload.bodyCopy,
        references: payload.references ?? draftReferences,
        ...(resolvedTreatment
          ? {
              treatmentOverride: resolvedTreatment.forceUntreated
                ? null
                : resolvedTreatment.override,
            }
          : {}),
        promptHistory: nextVersions,
      });
      if (resolvedTreatment) {
        treatmentDirtyRef.current = false;
      }
    } else if (trimmed !== prompt.trim()) {
      onPromptChange?.(trimmed);
    }
    return nextVersions;
  };

  const handleSelectHistoryVersion = (
    version: PlatePromptVersion,
    includeWriteUp: boolean
  ) => {
    // Stash current unsaved draft so the user can always swap back
    let nextVersions = recordPromptVersion(promptVersions, {
      prompt: effectivePrompt,
      headline: plateWriteUp?.headline,
      subhead: plateWriteUp?.subhead,
      bodyCopy: plateWriteUp?.bodyCopy,
      source: 'tailor_popover',
    });
    setDraftPrompt(version.prompt);
    setPromptVersions(nextVersions);
    savePlatePromptHistory(promptHistoryStorageKey, nextVersions);

    if (onSavePlateTailor) {
      onSavePlateTailor({
        prompt: version.prompt,
        ...(includeWriteUp
          ? {
              headline: version.headline,
              subhead: version.subhead,
              bodyCopy: version.bodyCopy,
            }
          : {}),
        promptHistory: nextVersions,
      });
    } else {
      onPromptChange?.(version.prompt);
    }
  };

  const handleSnapshotCurrentPrompt = () => {
    const trimmed = draftPrompt.trim();
    if (!trimmed) return;
    const nextVersions = recordPromptVersion(promptVersions, {
      prompt: trimmed,
      headline: plateWriteUp?.headline,
      subhead: plateWriteUp?.subhead,
      bodyCopy: plateWriteUp?.bodyCopy,
      source: 'tailor_popover',
      label: 'Manual snapshot',
    });
    setPromptVersions(nextVersions);
    savePlatePromptHistory(promptHistoryStorageKey, nextVersions);
    if (onSavePlateTailor) {
      onSavePlateTailor({
        prompt: trimmed,
        promptHistory: nextVersions,
      });
    }
  };

  const handleDevelop = async (
    promptOverride?: string,
    writeUpOverride?: { headline?: string; subhead?: string; bodyCopy?: string },
    optionsOverride?: { references?: PlateReference[]; treatmentValue?: string }
  ) => {
    const runPrompt = (promptOverride ?? effectivePrompt).trim() || prompt;
    const runReferences = optionsOverride?.references ?? draftReferences;
    const runVisualRefs = optionsOverride?.references
      ? resolveVisualRefsForList(runReferences)
      : activeVisualPlateRefs;
    const runTreatmentResolution = optionsOverride?.treatmentValue
      ? (() => {
          const parsed = resolveTreatmentValue(optionsOverride.treatmentValue);
          if (parsed.forceUntreated) {
            return {
              treatment: null,
              source: 'none' as const,
              appliesToTarget: false,
              executionMode: treatmentExecutionMode || 'generate_then_treat',
              compiledSpec: null,
            };
          }
          return resolveEffectiveTreatment({
            imageOverride: parsed.override,
            plateOverride: plateTreatmentOverride,
            zineTreatment: treatment,
            accountDefault: accountDefaultTreatment,
            targetPlateNumber: plateNumber,
            isNewGeneration: true,
            scope: treatmentScope,
            selectedPlateNumbers: treatmentSelectedPlates,
            executionMode: treatmentExecutionMode,
          });
        })()
      : effectiveResolution;
    commitTailorSnapshot(
      {
        prompt: runPrompt,
        headline: writeUpOverride?.headline,
        subhead: writeUpOverride?.subhead,
        bodyCopy: writeUpOverride?.bodyCopy,
        references: runReferences,
        treatmentValue: optionsOverride?.treatmentValue,
      },
      'render',
      'Before render'
    );
    setIsLoading(true);
    setStatusMsg(null);
    setTreatmentPassError(null);
    try {
      const studioPro = size === '2K' || size === '4K';

      // Direct Reproduction mode places the authorized source asset without calling AI
      if (translationMode === 'reproduction' && sourceAssetRef?.mediaUrl) {
        setImageSrc(sourceAssetRef.mediaUrl);
        onImageChange?.(sourceAssetRef.mediaUrl);
        setVideoUrl(null);
        setIsSaved(false);
        setBakedWithNanoBanana(false);
        setStatusMsg(
          `Direct Reproduction: placed original canonical asset @${sourceAssetRef.handle} without AI generation.`
        );
        return;
      }

      // Multimodal Reference-Conditioned Translation path when authorized visual refs are bound
      if (runVisualRefs.length > 0 && translationMode !== 'interpretation') {
        const translated = await translateVisualAssetWithProvider({
          prompt: runPrompt,
          aspectRatio,
          size,
          studioQuality: studioPro,
          translationMode: 'translation',
          referenceImages: runVisualRefs,
          allowFallbackToInterpretation: false,
        });
        let finalUrl = translated.imageUrl;
        let appliedTreat = false;
        if (runTreatmentResolution.appliesToTarget && runTreatmentResolution.treatment) {
          try {
            const treated = await editImageWithTreatmentSpec({
              imageUrl: translated.imageUrl,
              treatment: runTreatmentResolution.treatment,
              intensity: treatmentIntensity,
              aspectRatio,
            });
            finalUrl = treated.imageUrl;
            appliedTreat = true;
            recordProvenance({
              outputUrl: treated.imageUrl,
              sourceUrl: translated.imageUrl,
              usedTreatment: runTreatmentResolution.treatment,
              model: treated.model,
              latencyMs: treated.latencyMs,
              status: 'completed',
            });
          } catch (treatErr: any) {
            setTreatmentPassError(treatErr?.message || 'Treatment pass failed.');
          }
        }
        setImageSrc(finalUrl);
        onImageChange?.(finalUrl);
        setVideoUrl(null);
        setIsSaved(false);
        setBakedWithNanoBanana(appliedTreat);
        setStatusMsg(
          `Translated plate using ${translated.transmittedVisualRefIds.length} native visual reference${
            translated.transmittedVisualRefIds.length === 1 ? '' : 's'
          } via ${translated.model}.`
        );
        return;
      }

      if (runTreatmentResolution.appliesToTarget && runTreatmentResolution.treatment) {
        const res = await generateAndTreatZineImage({
          prompt: runPrompt,
          aspectRatio,
          size,
          studioQuality: studioPro,
          treatment: runTreatmentResolution.treatment,
          intensity: treatmentIntensity,
          executionMode: runTreatmentResolution.executionMode,
        });
        setImageSrc(res.imageUrl);
        onImageChange?.(res.imageUrl);
        setVideoUrl(null);
        setIsSaved(false);
        setBakedWithNanoBanana(res.treatedApplied);
        if (res.treatmentError) {
          setTreatmentPassError(res.treatmentError);
          setStatusMsg(
            `Base plate generated, but "${runTreatmentResolution.treatment.name}" treatment pass failed: ${res.treatmentError}`
          );
          recordProvenance({
            outputUrl: res.baseImageUrl,
            sourceUrl: res.baseImageUrl,
            usedTreatment: runTreatmentResolution.treatment,
            model: res.model,
            latencyMs: res.latencyMs,
            status: 'failed',
            error: res.treatmentError,
          });
        } else {
          setStatusMsg(
            `Developed plate with "${runTreatmentResolution.treatment.name}" (v${
              runTreatmentResolution.treatment.version || 1
            }) via ${res.model || 'Nano Banana'}.`
          );
          recordProvenance({
            outputUrl: res.imageUrl,
            sourceUrl: res.baseImageUrl,
            usedTreatment: runTreatmentResolution.treatment,
            model: res.model,
            latencyMs: res.latencyMs,
            status: 'completed',
          });
        }
      } else {
        const generated = await generateZineImage(runPrompt, aspectRatio, size, studioPro);
        setImageSrc(generated);
        onImageChange?.(generated);
        setVideoUrl(null);
        setIsSaved(false);
        setBakedWithNanoBanana(false);
      }
    } catch (e: any) {
      setStatusMsg(e.message || 'Could not develop image plate.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyTreatmentPass = async (overrideTarget?: TreatmentRecipe | null) => {
    const targetTreatment = overrideTarget ?? effectiveResolution.treatment;
    if (!imageSrc || !targetTreatment) return;
    setIsLoading(true);
    setStatusMsg(null);
    setTreatmentPassError(null);
    try {
      const res = await editImageWithTreatmentSpec({
        imageUrl: imageSrc,
        treatment: targetTreatment,
        intensity: treatmentIntensity,
        aspectRatio,
      });
      setImageSrc(res.imageUrl);
      setBakedWithNanoBanana(true);
      setIsSaved(false);
      setStatusMsg(
        `Applied "${targetTreatment.name}" (v${targetTreatment.version || 1}) via ${res.model}.`
      );
      recordProvenance({
        outputUrl: res.imageUrl,
        sourceUrl: imageSrc,
        usedTreatment: targetTreatment,
        model: res.model,
        latencyMs: res.latencyMs,
        status: 'completed',
      });
    } catch (e: any) {
      const msg = e?.message || 'Nano Banana treatment pass failed.';
      setTreatmentPassError(msg);
      setStatusMsg(msg);
      recordProvenance({
        outputUrl: imageSrc,
        sourceUrl: imageSrc,
        usedTreatment: targetTreatment,
        status: 'failed',
        error: msg,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefract = async () => {
    if (!imageSrc || !editPrompt.trim()) return;
    setIsLoading(true);
    setStatusMsg(null);
    try {
      const refined = await editZineImage(imageSrc, editPrompt);
      setImageSrc(refined);
      onImageChange?.(refined);
      setIsEditing(false);
      setEditPrompt('');
    } catch (e: any) {
      setStatusMsg(e.message || 'Image edit could not complete.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnimateToVideo = async () => {
    setIsVideoLoading(true);
    setStatusMsg(null);
    try {
      const url = await generateEditorialVideo({
        prompt: `${effectivePrompt}. Slow cinematic gallery camera movement.`,
        imageBase64: imageSrc && imageSrc.startsWith('data:image/png') ? imageSrc : undefined,
        aspectRatio: videoAspectRatio,
      });
      setVideoUrl(url);
    } catch {
      setVideoUrl('/assets/aistudio/continuum2_dc10cdf3.mp4');
    } finally {
      setIsVideoLoading(false);
    }
  };

  const handleSaveToPocket = async () => {
    if (!imageSrc || isSaving || isSaved) return;
    setIsSaving(true);
    try {
      const targetType = saveAsType || (plateNumber !== undefined ? 'saved_plate' : 'image');
      await addToPocket(uid, targetType, {
        imageUrl: imageSrc,
        prompt,
        aspectRatio,
        zineId,
        zineTitle,
        zineTone,
        plateNumber,
        plateHeadline,
        plateLayout,
      });
      setIsSaved(true);
    } finally {
      setIsSaving(false);
    }
  };

  const canonicalPlateId = useMemo(() => {
    if (zineId) {
      return `${zineId}::plate_${plateNumber !== undefined ? plateNumber : 'cover'}`;
    }
    const slug = (plateHeadline || prompt || 'plate')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 36);
    return `studio_visual_${slug || 'plate'}`;
  }, [zineId, plateNumber, plateHeadline, prompt]);

  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isUploadingPlate, setIsUploadingPlate] = useState(false);
  const plateImgRef = useRef<HTMLImageElement | null>(null);
  const plateFileUploadRef = useRef<HTMLInputElement | null>(null);

  const handleUploadPlateImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setIsUploadingPlate(true);
    setTreatmentPassError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        setIsUploadingPlate(false);
        return;
      }

      const commitImage = (finalUrl: string) => {
        setImageSrc(finalUrl);
        setVideoUrl(null);
        setBakedWithNanoBanana(false);
        onImageChange?.(finalUrl);
        setStatusMsg('Uploaded image placed on plate.');
        setTimeout(() => setStatusMsg(null), 2600);
        setIsUploadingPlate(false);
      };

      // Downscale oversized photos smoothly so zine saves stay lightweight & crisp
      if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 1600;
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            if (scale >= 1 && rawDataUrl.length < 480_000) {
              commitImage(rawDataUrl);
              return;
            }
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              commitImage(rawDataUrl);
              return;
            }
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
            const compactUrl =
              outputMime === 'image/png'
                ? canvas.toDataURL('image/png')
                : canvas.toDataURL('image/jpeg', 0.86);
            commitImage(compactUrl.length < rawDataUrl.length ? compactUrl : rawDataUrl);
          } catch {
            commitImage(rawDataUrl);
          }
        };
        img.onerror = () => commitImage(rawDataUrl);
        img.src = rawDataUrl;
      } else {
        commitImage(rawDataUrl);
      }
    };
    reader.onerror = () => {
      setTreatmentPassError('Could not read the selected image file.');
      setIsUploadingPlate(false);
    };
    reader.readAsDataURL(file);
  };

  const showCssOverlay = !bakedWithNanoBanana && !forceUntreated && treatmentPresentation;

  const handleExportPlatePng = async (preferSheet = false) => {
    if (!imageSrc || isExportingPng) return;
    setIsExportingPng(true);
    try {
      const computedFilter =
        showCssOverlay && plateImgRef.current && typeof window !== 'undefined'
          ? window.getComputedStyle(plateImgRef.current).filter
          : undefined;
      const rendered = await exportImageSourceAsPngBlob(imageSrc, {
        filterCss: computedFilter && computedFilter !== 'none' ? computedFilter : undefined,
      });
      if (!rendered) return;
      const baseSlug = [
        zineTitle || 'mimi-plate',
        plateNumber !== undefined ? `p${String(plateNumber).padStart(2, '0')}` : '',
        plateHeadline || '',
      ]
        .filter(Boolean)
        .join('-');
      const asset = await createPngExportAsset({
        blob: rendered.blob,
        filename: sanitizePngFilename(baseSlug, `mimi-plate-${Date.now()}`),
        width: rendered.width,
        height: rendered.height,
        label:
          plateNumber !== undefined
            ? `Plate ${String(plateNumber).padStart(2, '0')}${plateHeadline ? ` · ${plateHeadline}` : ''}`
            : plateHeadline || zineTitle || 'Archival Plate',
        subtitle: zineTitle || 'Mimi Visual Plate',
        formatTag: `${size} PNG`,
      });
      await distributePngAssets([asset], {
        title: asset.label,
        subtitle: `${asset.width}×${asset.height} Verified PNG${showCssOverlay && effectiveResolution.treatment ? ` · ${effectiveResolution.treatment.name}` : ''}`,
        shareText: `${asset.label} — Mimi::you Archival Plate`,
        preferSheet,
      });
    } finally {
      setIsExportingPng(false);
    }
  };

  return (
    <div className={`w-full space-y-4 ${className}`}>
      <input
        ref={plateFileUploadRef}
        type="file"
        accept="image/*"
        onChange={handleUploadPlateImage}
        data-testid={`visualizer-upload-input-${plateNumber || 'cover'}`}
        className="hidden"
      />
      {/* State 1: Un-developed Prompt Card OR Developing Spinner */}
      {!imageSrc && !videoUrl ? (
        <div className="bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 shadow-xl p-10 md:p-14 flex flex-col items-center justify-center text-center min-h-[360px] space-y-8">
          <p className="font-serif italic text-xl md:text-2xl text-zinc-800 dark:text-zinc-200 max-w-md leading-relaxed">
            “{effectivePrompt}”
          </p>

          {effectiveResolution.appliesToTarget && effectiveResolution.treatment && (
            <span className="px-3 py-1 rounded-full bg-[#E6F7F0] border border-[#109E6C]/35 font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53]">
              Active Look: {effectiveResolution.treatment.name} ({effectiveResolution.source.replace('_', ' ')})
            </span>
          )}

          {isLoading || isBatchGenerating || isUploadingPlate ? (
            <OracleManifestingVeil
              className="max-w-xs"
              label={
                isUploadingPlate
                  ? 'Placing uploaded plate…'
                  : isBatchGenerating
                  ? 'Manifesting plate…'
                  : 'Resurrecting image…'
              }
              sublabel={
                isUploadingPlate
                  ? 'Settling archival print'
                  : 'Drawing image from emulsion'
              }
            />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleDevelop()}
                className="px-6 py-2.5 rounded-lg border border-zinc-400 dark:border-zinc-600 hover:border-black dark:hover:border-white text-zinc-900 dark:text-white font-sans text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles size={13} />
                <span>Generate Plate</span>
              </button>
              <button
                type="button"
                data-testid={`visualizer-pregen-edit-prompt-${plateTestKey}`}
                aria-expanded={isTailorPopoverOpen}
                onClick={(e) => openTailorPopoverFrom(e.currentTarget)}
                className="px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:border-[#0D7A53] text-zinc-900 dark:text-zinc-100 font-sans text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Eye size={13} className="text-[#0D7A53]" />
                <span>Tailor Prompt &amp; Write-Up</span>
              </button>
              {openFullPlateStudio && (
                <button
                  type="button"
                  onClick={openFullPlateStudio}
                  className="px-4 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-black dark:hover:border-white text-zinc-800 dark:text-zinc-100 font-sans text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileText size={13} />
                  <span>Full Studio</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => plateFileUploadRef.current?.click()}
                className="px-5 py-2.5 rounded-lg border border-[#109E6C]/50 bg-[#E6F7F0] dark:bg-emerald-950/50 hover:border-[#109E6C] text-[#0D7A53] dark:text-emerald-300 font-sans text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Upload size={13} />
                <span>Upload Image</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* State 2: Developed Gallery Passepartout Frame */
        <div className="relative group bg-white p-3.5 md:p-4 shadow-2xl border border-black/10 mx-auto">
          <div
            data-treatment-id={
              effectiveResolution.treatment?.id || treatmentPresentation?.id || undefined
            }
            className="relative w-full overflow-hidden bg-zinc-950 flex items-center justify-center"
            style={{ aspectRatio: aspectRatio.replace(':', '/') }}
          >
            {videoUrl ? (
              <video
                src={videoUrl}
                controls
                autoPlay
                loop
                muted
                style={
                  showCssOverlay && treatmentPresentation.cssFilter
                    ? { filter: treatmentPresentation.cssFilter }
                    : undefined
                }
                className={`w-full h-full object-cover ${
                  showCssOverlay && !treatmentPresentation.cssFilter
                    ? treatmentPresentation.imageFilterClass
                    : ''
                }`}
              />
            ) : imageSrc ? (
              <OracleManifestImage
                imgRef={plateImgRef}
                src={imageSrc}
                alt={prompt}
                manifestKey={`${zineId || 'plate'}-${plateTestKey}`}
                treatmentCssFilter={
                  showCssOverlay && treatmentPresentation.cssFilter
                    ? treatmentPresentation.cssFilter
                    : undefined
                }
                className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.01] ${
                  showCssOverlay && !treatmentPresentation.cssFilter
                    ? treatmentPresentation.imageFilterClass
                    : ''
                }`}
              />
            ) : null}
            {showCssOverlay && (imageSrc || videoUrl) && (
              <>
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${
                    treatmentPresentation.cssFilter ? '' : treatmentPresentation.overlayTintClass
                  }`}
                  style={
                    treatmentPresentation.cssFilter &&
                    treatmentPresentation.shadowTintHex &&
                    treatmentPresentation.highlightTintHex
                      ? {
                          background: `linear-gradient(180deg, ${treatmentPresentation.highlightTintHex}14 0%, transparent 45%, ${treatmentPresentation.shadowTintHex}22 100%)`,
                          mixBlendMode: 'soft-light',
                        }
                      : undefined
                  }
                />
                {(treatmentPresentation.grainOpacity ?? 0) > 0.02 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 mix-blend-overlay"
                    style={{
                      opacity: Math.min(0.28, treatmentPresentation.grainOpacity || 0),
                      backgroundImage:
                        'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0), radial-gradient(rgba(0,0,0,0.28) 1px, transparent 0)',
                      backgroundSize: '3px 3px',
                      backgroundPosition: '0 0, 1.5px 1.5px',
                    }}
                  />
                )}
              </>
            )}

            {/* Restrained Universal Pocket (♡/♥) & Open Desk (♧/♣) Plate Overlay */}
            {(imageSrc || videoUrl) && showStudioControls && (
              <DestinationControls
                canonicalObjectId={canonicalPlateId}
                sourceType={zineId ? 'previous_zine' : 'pocket_item'}
                sourceChamber={zineId ? 'proscenium' : 'studio'}
                title={
                  plateHeadline ||
                  (plateNumber !== undefined
                    ? `${zineTitle || 'Edition'} · Plate ${String(plateNumber).padStart(2, '0')}`
                    : zineTitle || 'Generated Visual Plate')
                }
                subtitle={zineTitle ? `${zineTitle}${zineTone ? ` · ${zineTone}` : ''}` : prompt.slice(0, 96)}
                summary={prompt}
                imageUrl={imageSrc || undefined}
                tags={[
                  zineTone || '',
                  plateLayout || '',
                  effectiveResolution.treatment?.name || '',
                ].filter(Boolean)}
                editionId={zineId}
                editionTitle={zineTitle}
                plateNumber={plateNumber}
                visibility="private"
                publicationAuthorized={false}
                variant="overlay"
                position="top-right"
                size="sm"
                uid={uid}
                onStateChange={(state) => setIsSaved(state.inPocket)}
              />
            )}

            {/* Floating Plate-Level Tailor Popover Trigger directly on every plate card */}
            <button
              type="button"
              data-testid={`visualizer-floating-tailor-btn-${plateTestKey}`}
              aria-expanded={isTailorPopoverOpen}
              aria-label="Tailor plate prompt and write-up"
              onClick={(e) => openTailorPopoverFrom(e.currentTarget)}
              className={`no-print absolute top-3 left-3 z-20 px-2.5 py-1.5 rounded-full backdrop-blur-md border font-mono text-[9.5px] uppercase tracking-[0.16em] flex items-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap ${
                isTailorPopoverOpen
                  ? 'bg-[#0D7A53] text-white border-[#34D399]/60'
                  : 'bg-black/72 hover:bg-black/90 text-white border-white/20'
              }`}
            >
              <Edit3 size={11} />
              <span>Tailor</span>
            </button>

            {/* Single Corner Edit Plate Toggle when Reader Mode is active */}
            {readerModeCollapsed && (
              <button
                type="button"
                data-testid={`visualizer-edit-plate-toggle-${plateNumber || 'cover'}`}
                aria-expanded={isEditDrawerOpen}
                aria-label={isEditDrawerOpen ? 'Done editing plate' : 'Edit Plate'}
                onClick={() => setIsEditDrawerOpen((prev) => !prev)}
                className="no-print absolute top-3 right-3 z-20 px-2.5 py-1.5 rounded-full bg-black/72 hover:bg-black/90 text-white backdrop-blur-md border border-white/20 font-mono text-[9.5px] uppercase tracking-[0.16em] flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                {isEditDrawerOpen ? <X size={11} /> : <SlidersHorizontal size={11} />}
                <span>{isEditDrawerOpen ? 'Done' : 'Edit Plate'}</span>
              </button>
            )}

            {(isLoading || isVideoLoading || isBatchGenerating) && (
              <OracleManifestingVeil
                overlay
                label={
                  isVideoLoading
                    ? 'Animating cinema loop…'
                    : isBatchGenerating
                    ? 'Manifesting plate…'
                    : 'Resurrecting image…'
                }
                sublabel={
                  isVideoLoading
                    ? 'Binding motion frames'
                    : 'Drawing image from emulsion'
                }
              />
            )}

            {/* Floating Glass Pill Controls Inside Bottom of Plate (collapsed in Reader Mode) */}
            {showStudioControls && (
            <div className="no-print absolute bottom-4 left-1/2 -translate-x-1/2 z-10 px-4 py-2 rounded-full bg-black/75 backdrop-blur-md border border-white/20 text-white flex items-center gap-3 shadow-xl">
              <span className="px-2 py-0.5 rounded-full bg-white text-black font-mono text-[9px] font-bold">
                {size}
              </span>

              <button
                type="button"
                data-testid={`visualizer-download-png-${plateNumber || 'cover'}`}
                onClick={() => void handleExportPlatePng(false)}
                disabled={isExportingPng}
                title="Export Plate as Verified PNG"
                aria-label="Export Plate as PNG"
                className="hover:text-amber-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isExportingPng ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              </button>

              <button
                type="button"
                data-testid={`visualizer-share-png-${plateNumber || 'cover'}`}
                onClick={() => void handleExportPlatePng(true)}
                disabled={isExportingPng}
                title="Share, Copy, or Save Plate PNG (PWA / Mobile)"
                aria-label="Share or Distribute Plate PNG"
                className="hover:text-emerald-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Share2 size={13} />
              </button>

              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                title="Refract / Edit Plate (Nano Banana 2.1)"
                aria-label="Refract Plate"
                className="hover:text-amber-300 transition-colors cursor-pointer"
              >
                <Wand2 size={14} />
              </button>

              {effectiveResolution.treatment && (
                <button
                  type="button"
                  onClick={() => handleApplyTreatmentPass(effectiveResolution.treatment)}
                  disabled={isLoading}
                  title={`Apply "${effectiveResolution.treatment.name}" via Nano Banana`}
                  aria-label="Apply Treatment Pass"
                  className="hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  <Layers size={14} />
                </button>
              )}

              <button
                type="button"
                onClick={handleAnimateToVideo}
                disabled={isVideoLoading}
                title="Animate into Cinema Loop (Omni Flash)"
                aria-label="Animate into Cinema Loop"
                className="hover:text-amber-300 transition-colors cursor-pointer"
              >
                <Film size={14} />
              </button>

              <button
                type="button"
                onClick={() => plateFileUploadRef.current?.click()}
                disabled={isUploadingPlate}
                title="Upload Image to Plate"
                aria-label="Upload Image to Plate"
                className="hover:text-emerald-300 transition-colors cursor-pointer"
              >
                <Upload size={13} />
              </button>

              <button
                type="button"
                onClick={() => void handleDevelop()}
                disabled={isLoading}
                title="Re-synthesize Plate"
                aria-label="Re-synthesize Plate"
                className="hover:text-amber-300 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
              </button>
            </div>
            )}
          </div>
        </div>
      )}

      {/* Always-visible Plate Caption, Prompt & Write-Up Studio, Upload & Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-nous-border/60 bg-nous-surface/40">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle truncate min-w-0">
          {plateCaptionFooter ||
            (plateNumber !== undefined
              ? `Plate ${String(plateNumber).padStart(2, '0')}`
              : 'Visual Plate')}
        </span>
        <div className="no-print flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid={`visualizer-prompt-preview-toggle-${plateTestKey}`}
            aria-expanded={isTailorPopoverOpen}
            onClick={(e) => openTailorPopoverFrom(e.currentTarget)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
              isTailorPopoverOpen
                ? 'border-[#141413] bg-[#141413] text-white dark:border-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#141413]'
                : 'border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] text-nous-text'
            }`}
            title="Open floating prompt, write-up, and version history popover for this plate"
          >
            <Eye size={11} />
            <span>Prompt</span>
          </button>
          {openFullPlateStudio && (
            <button
              type="button"
              data-testid={`visualizer-open-plate-studio-${plateTestKey}`}
              onClick={openFullPlateStudio}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#0D7A53]/45 bg-[#E6F7F0]/75 dark:bg-[#0D7A53]/20 hover:border-[#0D7A53] text-[#0D7A53] dark:text-emerald-300 font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
              title="Open full Plate Prompt, Native Reference & Write-Up Studio"
            >
              <Edit3 size={11} />
              <span>Tailor Plate</span>
            </button>
          )}
          <button
            type="button"
            data-testid={`visualizer-upload-plate-${plateNumber || 'cover'}`}
            onClick={() => plateFileUploadRef.current?.click()}
            disabled={isUploadingPlate}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] text-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap"
            title="Upload your own photo onto this plate"
          >
            {isUploadingPlate ? (
              <Loader2 size={11} className="animate-spin" />
            ) : (
              <Upload size={11} />
            )}
            <span>Upload Image</span>
          </button>
          <button
            type="button"
            data-testid={`visualizer-save-plate-${plateNumber || 'cover'}`}
            onClick={() => {
              if (onSavePlate) {
                onSavePlate();
              } else {
                void handleSaveToPocket();
              }
            }}
            disabled={isSaving || (!onSavePlate && !imageSrc)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-45 whitespace-nowrap ${
              isPlateSaved || isSaved
                ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                : 'border-nous-border bg-white dark:bg-zinc-900 hover:border-[#0D7A53] text-nous-text'
            }`}
          >
            {isSaving ? (
              <Loader2 size={11} className="animate-spin" />
            ) : isPlateSaved || isSaved ? (
              <Check size={11} />
            ) : (
              <Bookmark size={11} />
            )}
            <span>{isPlateSaved || isSaved ? 'Saved' : 'Save Plate'}</span>
          </button>
        </div>
      </div>

      {/* Floating Plate-Level Tailor Popover (Prompt, Specimens/Dolls/Treatments, Write-Up & Version History) */}
      <PlateTailorPopover
        isOpen={isTailorPopoverOpen}
        anchorEl={tailorAnchorEl}
        uid={uid}
        zineTone={zineTone}
        plateTitle={
          plateHeadline ||
          plateCaptionFooter ||
          (plateNumber !== undefined ? `Plate ${String(plateNumber).padStart(2, '0')}` : 'Cover Plate')
        }
        plateTestKey={plateTestKey}
        hasExistingImage={Boolean(imageSrc)}
        isRendering={isLoading || isBatchGenerating}
        activeRefCount={activeVisualPlateRefs.length}
        activeTreatmentName={
          effectiveResolution.appliesToTarget && effectiveResolution.treatment
            ? effectiveResolution.treatment.name
            : null
        }
        activeTreatment={
          effectiveResolution.appliesToTarget ? effectiveResolution.treatment : null
        }
        availableTreatments={availableTreatments}
        selectedTreatmentValue={selectedTreatmentValue}
        inheritedTreatmentLabel={inheritedTreatmentLabel}
        onTreatmentChange={handleTreatmentSelect}
        references={draftReferences}
        onReferencesChange={setDraftReferences}
        draftPrompt={draftPrompt}
        onDraftPromptChange={setDraftPrompt}
        writeUp={plateWriteUp}
        canEditWriteUp={Boolean(onSavePlateTailor && plateWriteUp)}
        versions={promptVersions}
        onSelectVersion={handleSelectHistoryVersion}
        onSnapshotCurrent={handleSnapshotCurrentPrompt}
        onSaveDraft={(payload) => commitTailorSnapshot(payload, 'tailor_popover', 'Tailor draft')}
        onRenderWithPrompt={(payload) =>
          void handleDevelop(
            payload.prompt,
            {
              headline: payload.headline,
              subhead: payload.subhead,
              bodyCopy: payload.bodyCopy,
            },
            {
              references: payload.references,
              treatmentValue: payload.treatmentValue,
            }
          )
        }
        onOpenFullStudio={openFullPlateStudio}
        onClose={() => setIsTailorPopoverOpen(false)}
      />

      {/* Resolution (1K / 2K / 4K), Aspect Ratio & Per-Image Treatment Override Strip */}
      {showStudioControls && (
      <div
        data-testid={`visualizer-controls-strip-${plateNumber || 'cover'}`}
        className="no-print flex flex-wrap items-center justify-center gap-2 pt-2 pb-1 px-2 border-t border-nous-border/50"
      >
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/75 dark:bg-white/5 border border-nous-border">
          {IMAGE_SIZES.map((s) => {
            const locked4k = s === '4K' && !canUpscale4K;
            return (
              <button
                key={s}
                type="button"
                disabled={locked4k}
                title={locked4k ? '4K upscaling requires Atelier or Patron tier' : `Set resolution ${s}`}
                onClick={() => setSize(s)}
                className={`px-3 py-1 rounded-full font-mono text-[10px] transition-colors cursor-pointer disabled:opacity-40 ${
                  size === s
                    ? 'bg-[#2E1A18] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Plate Aspect Ratio"
          value={aspectRatio}
          onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
          className="px-3 py-1.5 rounded-full bg-white/75 dark:bg-white/5 border border-nous-border font-mono text-[10px] text-nous-text"
        >
          {ASPECT_RATIOS.map((r) => (
            <option key={r} value={r}>
              Ratio {r}
            </option>
          ))}
        </select>

        <select
          aria-label="Video Aspect Ratio"
          value={videoAspectRatio}
          onChange={(e) => setVideoAspectRatio(e.target.value as '16:9' | '9:16')}
          className="px-3 py-1.5 rounded-full bg-white/75 dark:bg-white/5 border border-nous-border font-mono text-[10px] text-nous-text"
        >
          <option value="16:9">Video 16:9</option>
          <option value="9:16">Video 9:16</option>
        </select>

        <select
          aria-label="Per-Image Treatment Override"
          data-testid={`visualizer-treatment-override-${plateNumber || 'cover'}`}
          value={selectedTreatmentValue}
          onChange={(e) => handleTreatmentSelect(e.target.value)}
          className="px-3 py-1.5 rounded-full bg-white/75 dark:bg-white/5 border border-nous-border font-mono text-[10px] text-nous-text max-w-[180px]"
        >
          <option value="__inherit__">
            Look: Inherit ({inheritedTreatmentLabel})
          </option>
          <option value="__untreated__">Look: Untreated</option>
          {availableTreatments.map((t) => (
            <option key={t.id} value={t.id}>
              Override: {t.name}
            </option>
          ))}
        </select>

        {onSavePlate && (
          <button
            type="button"
            onClick={onSavePlate}
            className="px-3 py-1.5 rounded-full border border-nous-border bg-white/75 dark:bg-white/5 hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1 cursor-pointer"
          >
            {isPlateSaved ? <Check size={11} className="text-[#0D7A53]" /> : <Bookmark size={11} />}
            <span>{isPlateSaved ? 'Saved' : 'Save Plate'}</span>
          </button>
        )}

        {onEditPlateText && (
          <button
            type="button"
            onClick={onEditPlateText}
            className="px-3 py-1.5 rounded-full border border-nous-border bg-white/75 dark:bg-white/5 hover:border-nous-text font-mono text-[10px] uppercase tracking-wider text-nous-text flex items-center gap-1 cursor-pointer"
          >
            <Edit3 size={11} />
            <span>Edit Copy</span>
          </button>
        )}
      </div>
      )}

      {/* Canonical Visual Reference Provenance & Translation Strip (only when references/lineage exist and editor open) */}
      {showStudioControls && (sourceAssetRef || derivativeLineage || activeVisualPlateRefs.length > 0) && (
        <div
          data-testid={`visualizer-translation-provenance-${plateNumber || 'cover'}`}
          className="px-3.5 py-2 rounded-2xl border border-nous-border bg-nous-panel/70 flex flex-wrap items-center justify-between gap-2 text-[11px]"
        >
          <div className="flex flex-wrap items-center gap-2 font-mono text-nous-subtle">
            <span className="font-semibold text-[#0D7A53] dark:text-emerald-400 uppercase tracking-wider">
              {translationMode === 'reproduction'
                ? 'Direct Reproduction · No AI'
                : translationMode === 'interpretation'
                ? 'Conceptual Interpretation'
                : activeVisualPlateRefs.length > 0
                ? `Visual Translation (${activeVisualPlateRefs.length} Native Ref${
                    activeVisualPlateRefs.length === 1 ? '' : 's'
                  })`
                : 'Canonical Lineage'}
            </span>
            {sourceAssetRef && (
              <span>
                Source: @{sourceAssetRef.handle} ({sourceAssetRef.sourceCollection})
              </span>
            )}
            {derivativeLineage?.['prov:wasGeneratedBy']?.providerTranslationStatus && (
              <span className="text-[10px]">
                · {String(derivativeLineage['prov:wasGeneratedBy'].providerTranslationStatus)}
              </span>
            )}
          </div>
          {openFullPlateStudio && (
            <button
              type="button"
              onClick={openFullPlateStudio}
              className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Tailor Prompt &amp; Write-Up →
            </button>
          )}
        </div>
      )}

      {statusMsg && (
        <div className="flex flex-wrap items-center justify-center gap-2 text-center">
          <p className="text-xs font-sans text-nous-subtle">{statusMsg}</p>
          {treatmentPassError && effectiveResolution.treatment && imageSrc && (
            <button
              type="button"
              onClick={() => handleApplyTreatmentPass(effectiveResolution.treatment)}
              disabled={isLoading}
              className="px-3 py-1 rounded-full bg-[#141413] text-white font-mono text-[9px] uppercase tracking-wider cursor-pointer hover:bg-black"
            >
              Retry Nano Banana Treatment
            </button>
          )}
        </div>
      )}

      {isEditing && (
        <div className="p-4 rounded-xl border border-nous-border bg-white/80 dark:bg-zinc-900 space-y-3">
          <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
            Refract Plate
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              placeholder="e.g. Add dramatic window shadow and warm 35mm grain..."
              className="flex-1 rounded-xl bg-nous-base border border-nous-border px-3 py-2 font-serif text-base text-nous-text focus:outline-none focus:border-nous-text"
            />
            <button
              type="button"
              onClick={handleRefract}
              disabled={isLoading || !editPrompt.trim()}
              className="px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider shrink-0 cursor-pointer"
            >
              APPLY
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
