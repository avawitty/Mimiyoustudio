import React, { useId, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Globe,
  HardDrive,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  DollRecord,
  EditorialTitleStyle,
  MonographEnclosureWardrobeCue,
  StudioMediaItem,
  StudioPlateBinding,
  StudioPlateSlotKey,
  TailorCalibrationInput,
  TreatmentRecipe,
  VerifiedDollConditioningBinding,
} from '../types';
import { EDITORIAL_TITLE_STYLE_OPTIONS } from './EditorialZineMasthead';
import {
  buildPreGenAutocompleteSuggestions,
  buildPreGenOraclePrompt,
  PLATE_FRAMING_QUICK_CUES,
} from '../utils/preGenPromptAutocomplete';
import {
  getApprovedManifestations,
  resolveDollConditioningImageUrl,
} from '../utils/dollPassport';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import {
  buildPlateBindingSubjectPatch,
  formatDollSubjectDisplayName,
  getDollSubjectBindingKey,
  resolvePlateBindingSubjects,
  resolveVerifiedDollConditioning,
} from '../utils/studioInheritance';
import {
  CHAMBER_DISPLAY_LABELS,
  type DestinationRelationRecord,
} from '../utils/destinationRegistry';
import { DestinationGlyph } from './DestinationControls';

export interface StudioEditionPlatesPanelProps {
  mode: 'rail' | 'drawer';
  onCloseDrawer?: () => void;
  // Cover & Edition Title
  customCoverTitle: string;
  onChangeCoverTitle: (val: string) => void;
  customCoverSubtitle: string;
  onChangeCoverSubtitle: (val: string) => void;
  customTitleStyle: EditorialTitleStyle | '';
  onChangeTitleStyle: (val: EditorialTitleStyle | '') => void;
  draftText: string;
  presetName: string;
  readingModeLabel: string;
  editionMetaSummary: string;
  // Plate Bindings
  bindings: StudioPlateBinding[];
  dollBinding: VerifiedDollConditioningBinding | null;
  availableDolls: DollRecord[];
  wardrobeCues: MonographEnclosureWardrobeCue[];
  availableTreatments: TreatmentRecipe[];
  activeTreatment: TreatmentRecipe | null;
  selectedTone: string;
  tailorCalibration: TailorCalibrationInput | null;
  onSelectEditionDoll: (dollId: string, manifestationId?: string | null) => void;
  onOpenDollPassport?: () => void;
  onUpdateSlot: (slot: StudioPlateSlotKey, patch: Partial<StudioPlateBinding>) => void;
  onAssignImageToSlot: (
    slot: StudioPlateSlotKey,
    payload: {
      url: string;
      name: string;
      usage: 'direct' | 'reference';
      sourceMediaId?: string;
    }
  ) => void;
  onClearSlotImage: (slot: StudioPlateSlotKey) => void;
  onAddScenePlate: (initialLabel?: string) => StudioPlateSlotKey;
  onRemoveScenePlate: (slot: StudioPlateSlotKey) => void;
  // Per-session auto-render shortcut (defaults to false = review prompts before rendering)
  autoRevealImagesOnOpen: boolean;
  onToggleAutoRevealImagesOnOpen: (enabled: boolean) => void;
  // Materials & Saved to Desk
  studioMediaItems: StudioMediaItem[];
  onRemoveMediaItem: (id: string) => void;
  onOpenMediaDrawer: () => void;
  onTriggerUploadMedia: () => void;
  onPickFromGoogleDrive: () => void;
  isPickingFromDrive: boolean;
  drivePickerStatus: string | null;
  onDismissDrivePickerStatus: () => void;
  onOpenLinkModal: () => void;
  onOpenPocketPicker: () => void;
  pocketCount: number;
  deskRecords: DestinationRelationRecord[];
  isDeskRecordBound: (record: DestinationRelationRecord) => boolean;
  onToggleDeskRecordInDraft: (record: DestinationRelationRecord) => void;
  onRemoveDeskRecord: (record: DestinationRelationRecord) => void;
  resolvedReferencesCount: number;
  onOpenBriefPreview: () => void;
}

const isDisplayableImageUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
};

export const StudioEditionPlatesPanel: React.FC<StudioEditionPlatesPanelProps> = ({
  mode,
  onCloseDrawer,
  customCoverTitle,
  onChangeCoverTitle,
  customCoverSubtitle,
  onChangeCoverSubtitle,
  customTitleStyle,
  onChangeTitleStyle,
  draftText,
  presetName,
  readingModeLabel,
  editionMetaSummary,
  bindings,
  dollBinding,
  availableDolls,
  wardrobeCues,
  availableTreatments,
  activeTreatment,
  selectedTone,
  tailorCalibration,
  onSelectEditionDoll,
  onOpenDollPassport,
  onUpdateSlot,
  onAssignImageToSlot,
  onClearSlotImage,
  onAddScenePlate,
  onRemoveScenePlate,
  autoRevealImagesOnOpen,
  onToggleAutoRevealImagesOnOpen,
  studioMediaItems,
  onRemoveMediaItem,
  onOpenMediaDrawer,
  onTriggerUploadMedia,
  onPickFromGoogleDrive,
  isPickingFromDrive,
  drivePickerStatus,
  onDismissDrivePickerStatus,
  onOpenLinkModal,
  onOpenPocketPicker,
  pocketCount,
  deskRecords,
  isDeskRecordBound,
  onToggleDeskRecordInDraft,
  onRemoveDeskRecord,
  resolvedReferencesCount,
  onOpenBriefPreview,
}) => {
  const instanceId = useId();
  const [showTitleExtras, setShowTitleExtras] = useState(false);
  const [expandedSlots, setExpandedSlots] = useState<Record<string, boolean>>({});
  const [openCastSlot, setOpenCastSlot] = useState<StudioPlateSlotKey | null>(null);
  const [openStyleSlot, setOpenStyleSlot] = useState<StudioPlateSlotKey | null>(null);
  const [openSuggestionSlot, setOpenSuggestionSlot] = useState<StudioPlateSlotKey | null>(null);
  const [isCoverDragOver, setIsCoverDragOver] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<StudioPlateSlotKey | null>(null);
  const [uploadError, setUploadError] = useState<{ slot: StudioPlateSlotKey; message: string } | null>(
    null
  );
  const [showMaterialsSection, setShowMaterialsSection] = useState(true);

  const slotImageInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<StudioPlateSlotKey>('cover');
  const uploadTargetDefaultUsageRef = useRef<'direct' | 'reference'>('direct');

  const coverBinding = useMemo<StudioPlateBinding>(() => {
    return (
      bindings.find((b) => b.slot === 'cover') || {
        slot: 'cover',
        label: 'Cover',
        includeSubject: false,
        treatmentMode: 'inherit',
        promptMode: 'oracle_seed',
      }
    );
  }, [bindings]);

  const sceneBindings = useMemo<StudioPlateBinding[]>(() => {
    return bindings.filter((b) => b.slot !== 'cover');
  }, [bindings]);

  const passportOptions = useMemo(() => {
    const opts: Array<{
      value: string;
      dollId: string;
      manifestationId?: string;
      label: string;
      shortLabel: string;
      previewUrl?: string;
    }> = [];
    for (const d of availableDolls) {
      const canonical = resolveDollConditioningImageUrl(d, null);
      opts.push({
        value: d.id,
        dollId: d.id,
        label: `${d.name}${d.starTag ? ` (${d.starTag})` : ''}`,
        shortLabel: d.name,
        previewUrl: canonical,
      });
      for (const m of getApprovedManifestations(d)) {
        opts.push({
          value: `${d.id}::${m.id}`,
          dollId: d.id,
          manifestationId: m.id,
          label: `${d.name} · ${m.label}`,
          shortLabel: `${d.name} · ${m.label}`,
          previewUrl: m.derivativeAssetUrl || canonical,
        });
      }
    }
    return opts;
  }, [availableDolls]);

  const activeEditionDollValue = dollBinding
    ? dollBinding.manifestationId
      ? `${dollBinding.dollId}::${dollBinding.manifestationId}`
      : dollBinding.dollId
    : '';

  const coverPreviewUrl = isDisplayableImageUrl(coverBinding.referenceImageUrl)
    ? coverBinding.referenceImageUrl!.trim()
    : null;
  const coverImageUsage: 'direct' | 'reference' =
    coverBinding.imageUsage === 'reference' ? 'reference' : 'direct';

  const toggleSlotExpanded = (slot: StudioPlateSlotKey) => {
    setExpandedSlots((prev) => ({ ...prev, [slot]: !prev[slot] }));
  };

  const triggerSlotPhotoPicker = (
    slot: StudioPlateSlotKey,
    defaultUsage: 'direct' | 'reference'
  ) => {
    uploadTargetSlotRef.current = slot;
    uploadTargetDefaultUsageRef.current = defaultUsage;
    setUploadError(null);
    slotImageInputRef.current?.click();
  };

  const handleSlotFileUpload = async (
    file: File,
    slot: StudioPlateSlotKey,
    defaultUsage: 'direct' | 'reference'
  ) => {
    setUploadingSlot(slot);
    setUploadError(null);
    try {
      const normalized = await normalizeUploadedImageFile(file);
      onAssignImageToSlot(slot, {
        url: normalized.dataUrl,
        name: normalized.fileName || file.name,
        usage: defaultUsage,
      });
      setExpandedSlots((prev) => ({ ...prev, [slot]: true }));
    } catch (err) {
      setUploadError({
        slot,
        message: err instanceof Error ? err.message : 'Could not read image.',
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSlotFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleSlotFileUpload(
      file,
      uploadTargetSlotRef.current,
      uploadTargetDefaultUsageRef.current
    );
  };

  const handleCoverDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsCoverDragOver(false);
    const mediaId = e.dataTransfer.getData('application/x-mimi-media-id');
    if (mediaId) {
      const matched = studioMediaItems.find((m) => m.id === mediaId);
      if (matched && isDisplayableImageUrl(matched.url)) {
        onAssignImageToSlot('cover', {
          url: matched.url!,
          name: matched.name,
          usage: 'direct',
          sourceMediaId: matched.id,
        });
        return;
      }
    }
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await handleSlotFileUpload(file, 'cover', 'direct');
    }
  };

  const handleAddAnotherPlate = () => {
    const newSlot = onAddScenePlate('');
    setExpandedSlots((prev) => ({ ...prev, [newSlot]: true }));
  };

  const toggleCastMemberForSlot = (
    binding: StudioPlateBinding,
    optionValue: string
  ) => {
    const existingRefs = resolvePlateBindingSubjects(binding, dollBinding, availableDolls);
    const [dollId, manifestationId] = optionValue.includes('::')
      ? optionValue.split('::')
      : [optionValue, undefined];
    const matchedDoll = availableDolls.find((d) => d.id === dollId) || null;
    const resolved = resolveVerifiedDollConditioning(
      matchedDoll,
      manifestationId || null
    );
    if (!resolved) return;
    const key = getDollSubjectBindingKey(resolved);
    const alreadyBound = existingRefs.some((s) => getDollSubjectBindingKey(s) === key);
    const nextRefs = alreadyBound
      ? existingRefs.filter((s) => getDollSubjectBindingKey(s) !== key)
      : [...existingRefs, resolved];
    onUpdateSlot(
      binding.slot,
      buildPlateBindingSubjectPatch(nextRefs, nextRefs.length > 0)
    );
  };

  const appendFramingCue = (binding: StudioPlateBinding, cue: string) => {
    const current = (binding.imagePrompt || '').trim();
    if (current.toLowerCase().includes(cue.toLowerCase())) return;
    const nextPrompt = current ? `${current}. ${cue}` : cue;
    onUpdateSlot(binding.slot, {
      imagePrompt: nextPrompt,
      promptMode: binding.promptMode || 'oracle_seed',
    });
  };

  const renderPlateRow = (binding: StudioPlateBinding, isCover: boolean) => {
    const slot = binding.slot;
    const isExpanded = Boolean(expandedSlots[slot]);
    const hasPhoto = isDisplayableImageUrl(binding.referenceImageUrl);
    const photoUsage: 'direct' | 'reference' =
      binding.imageUsage === 'direct'
        ? 'direct'
        : binding.imageUsage === 'reference'
        ? 'reference'
        : isCover && hasPhoto
        ? 'direct'
        : 'reference';
    const isDirectPhoto = hasPhoto && photoUsage === 'direct';
    const isExactPrompt = binding.promptMode === 'direct';

    const boundSubjects = binding.includeSubject
      ? resolvePlateBindingSubjects(binding, dollBinding, availableDolls)
      : [];
    const castNames = boundSubjects.map((s) => formatDollSubjectDisplayName(s));

    const promptCtx = {
      slot,
      binding,
      dollBinding: boundSubjects[0] || dollBinding,
      activeTreatment,
      draftText,
      draftTitle: customCoverTitle,
      selectedTone,
      tailorCalibration,
    };

    const suggestedPrompt = buildPreGenOraclePrompt(promptCtx);

    const quickSuggestions = buildPreGenAutocompleteSuggestions(
      promptCtx,
      binding.imagePrompt || ''
    );

    const rowTitle = isCover
      ? 'Direct cover'
      : binding.sceneLabel?.trim() || binding.label || 'Untitled scene';

    const summaryParts: string[] = [];
    if (isDirectPhoto) {
      summaryParts.push('Your photo');
    } else if (hasPhoto) {
      summaryParts.push('Reference attached');
    }
    if (castNames.length > 0) {
      summaryParts.push(castNames.join(', '));
    }
    if (!isDirectPhoto && binding.imagePrompt?.trim()) {
      summaryParts.push(isExactPrompt ? 'Exact prompt' : 'Direction set');
    }
    if (!isDirectPhoto && binding.wardrobeLabel) {
      summaryParts.push(binding.wardrobeLabel);
    }

    const isCastOpen = openCastSlot === slot;
    const isStyleOpen = openStyleSlot === slot;
    const isSuggestionOpen = openSuggestionSlot === slot;

    return (
      <div
        key={slot}
        data-testid={`studio-plate-row-${slot}`}
        className={`rounded-2xl border transition-colors ${
          isExpanded
            ? 'border-nous-border bg-[#FAF8F5] dark:bg-stone-900/70'
            : 'border-nous-border/70 bg-white dark:bg-[#121110] hover:border-nous-border'
        }`}
      >
        {/* Row Header */}
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          {hasPhoto ? (
            <img
              src={binding.referenceImageUrl!}
              alt={rowTitle}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-nous-border/70 shrink-0"
            />
          ) : boundSubjects[0]?.conditioningImageUrl ? (
            <img
              src={boundSubjects[0].conditioningImageUrl}
              alt={boundSubjects[0].dollName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-nous-border/70 shrink-0"
            />
          ) : null}

          <button
            type="button"
            onClick={() => toggleSlotExpanded(slot)}
            aria-expanded={isExpanded}
            className="flex-1 min-w-0 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-sans text-[13px] font-medium text-nous-text truncate">
                {rowTitle}
              </span>
              {!isCover && (
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                  Scene
                </span>
              )}
            </div>
            <p className="font-mono text-[10px] text-nous-subtle truncate mt-0.5">
              {summaryParts.length > 0
                ? summaryParts.join(' · ')
                : isCover
                ? 'Optional photo, cast, or visual direction'
                : 'Name this scene, pin a Doll, or add direction'}
            </p>
          </button>

          {!isCover && (
            <button
              type="button"
              onClick={() => onRemoveScenePlate(slot)}
              aria-label={`Remove ${rowTitle}`}
              title="Remove scene direction"
              className="p-1.5 rounded-lg text-nous-subtle hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleSlotExpanded(slot)}
            aria-label={isExpanded ? `Collapse ${rowTitle}` : `Expand ${rowTitle}`}
            className="p-1 rounded-lg text-nous-subtle hover:text-nous-text transition-colors shrink-0 cursor-pointer"
          >
            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {/* Expanded Editor */}
        {isExpanded && (
          <div className="px-3 pb-3 pt-2 border-t border-nous-border/60 space-y-3">
            {/* Named Scene Title Input (for non-cover plates) */}
            {!isCover && (
              <div className="space-y-1">
                <label
                  htmlFor={`${instanceId}-scene-${slot}`}
                  className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle block"
                >
                  Which scene
                </label>
                <input
                  id={`${instanceId}-scene-${slot}`}
                  data-testid={`studio-scene-name-input-${slot}`}
                  type="text"
                  value={binding.sceneLabel || ''}
                  onChange={(e) =>
                    onUpdateSlot(slot, {
                      sceneLabel: e.target.value,
                      label: e.target.value.trim() || 'Named Scene',
                    })
                  }
                  placeholder="e.g. the orchid auction"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-[#121110] font-serif text-sm text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#109E6C]"
                />
                <p className="font-sans text-[11px] text-nous-subtle leading-snug">
                  Matched to the generated passage at proofing. Unmatched scenes wait for your assignment.
                </p>
              </div>
            )}

            {/* Single Photo Assignment + Two Explicit Uses */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                  Plate image
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingSlot === slot}
                    onClick={() =>
                      triggerSlotPhotoPicker(slot, isCover ? 'direct' : 'reference')
                    }
                    className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {uploadingSlot === slot ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <ImagePlus size={11} />
                    )}
                    <span>{hasPhoto ? 'Replace photo' : 'Attach photo'}</span>
                  </button>
                  {hasPhoto && (
                    <button
                      type="button"
                      onClick={() => onClearSlotImage(slot)}
                      className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-rose-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {uploadError?.slot === slot && (
                <p className="font-sans text-[11px] text-rose-600 dark:text-rose-400">
                  {uploadError.message}
                </p>
              )}

              {hasPhoto ? (
                <div className="p-2.5 rounded-xl border border-nous-border/70 bg-white dark:bg-[#121110] space-y-2">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={binding.referenceImageUrl!}
                      alt={binding.referenceImageName || rowTitle}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-nous-border/60 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-sans text-xs font-medium text-nous-text truncate">
                        {binding.referenceImageName || 'Attached photo'}
                      </p>
                      <p className="font-mono text-[10px] text-nous-subtle mt-0.5">
                        {isDirectPhoto
                          ? 'Used as-is · Skipped by AI render'
                          : 'Sent as visual reference for AI render'}
                      </p>
                    </div>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label={`How to use image on ${rowTitle}`}
                    className="grid grid-cols-2 gap-1.5"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={photoUsage === 'direct'}
                      data-testid={`studio-plate-usage-direct-${slot}`}
                      onClick={() =>
                        onAssignImageToSlot(slot, {
                          url: binding.referenceImageUrl!,
                          name: binding.referenceImageName || 'Attached photo',
                          usage: 'direct',
                          sourceMediaId: binding.sourceMediaId,
                        })
                      }
                      className={`px-2 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-wider text-center transition-colors whitespace-nowrap cursor-pointer ${
                        photoUsage === 'direct'
                          ? 'border-nous-text bg-nous-text text-nous-base font-semibold'
                          : 'border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 text-nous-text hover:border-[#109E6C]'
                      }`}
                    >
                      Use photo directly
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={photoUsage === 'reference'}
                      data-testid={`studio-plate-usage-reference-${slot}`}
                      onClick={() =>
                        onAssignImageToSlot(slot, {
                          url: binding.referenceImageUrl!,
                          name: binding.referenceImageName || 'Attached photo',
                          usage: 'reference',
                          sourceMediaId: binding.sourceMediaId,
                        })
                      }
                      className={`px-2 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-wider text-center transition-colors whitespace-nowrap cursor-pointer ${
                        photoUsage === 'reference'
                          ? 'border-nous-text bg-nous-text text-nous-base font-semibold'
                          : 'border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 text-nous-text hover:border-[#109E6C]'
                      }`}
                    >
                      Guide AI render
                    </button>
                  </div>
                </div>
              ) : (
                <p className="font-sans text-[11px] text-nous-subtle">
                  {isCover
                    ? 'Drop a photo on the cover preview above to use it directly, or attach one here.'
                    : 'Optional composition reference (never added to Doll Passport).'}
                </p>
              )}
            </div>

            {/* AI Direction Controls (hidden when plate is locked to direct user photo) */}
            {!isDirectPhoto && (
              <>
                {/* Per-Plate Cast Override */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                      Cast in this plate
                    </span>
                    <button
                      type="button"
                      data-testid={`studio-plate-cast-toggle-${slot}`}
                      onClick={() => setOpenCastSlot(isCastOpen ? null : slot)}
                      className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isCastOpen
                        ? 'Done'
                        : boundSubjects.length > 0
                        ? `Edit cast (${boundSubjects.length})`
                        : '+ Pin Doll'}
                    </button>
                  </div>

                  {boundSubjects.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {boundSubjects.map((subj) => {
                        const key = getDollSubjectBindingKey(subj);
                        return (
                          <span
                            key={key}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-nous-border bg-white dark:bg-[#121110] text-xs text-nous-text"
                          >
                            {subj.conditioningImageUrl && (
                              <img
                                src={subj.conditioningImageUrl}
                                alt={subj.dollName}
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded object-cover"
                              />
                            )}
                            <span className="font-sans text-[11px] font-medium">
                              {formatDollSubjectDisplayName(subj)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const remaining = boundSubjects.filter(
                                  (s) => getDollSubjectBindingKey(s) !== key
                                );
                                onUpdateSlot(
                                  slot,
                                  buildPlateBindingSubjectPatch(
                                    remaining,
                                    remaining.length > 0
                                  )
                                );
                              }}
                              aria-label={`Remove ${subj.dollName} from ${rowTitle}`}
                              className="text-nous-subtle hover:text-rose-600 cursor-pointer"
                            >
                              <X size={11} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {isCastOpen && (
                    <div className="p-2 rounded-xl border border-nous-border bg-white dark:bg-[#121110] space-y-1.5">
                      {passportOptions.length > 0 ? (
                        <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                          {passportOptions.map((opt) => {
                            const selected = boundSubjects.some((s) =>
                              opt.manifestationId
                                ? s.dollId === opt.dollId &&
                                  s.manifestationId === opt.manifestationId
                                : s.dollId === opt.dollId && !s.manifestationId
                            );
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                data-testid={`studio-plate-cast-option-${slot}-${opt.dollId}`}
                                onClick={() => toggleCastMemberForSlot(binding, opt.value)}
                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-[#109E6C] bg-[#E6F7F0]/60 dark:bg-emerald-950/35 text-nous-text'
                                    : 'border-transparent hover:bg-[#FAF8F5] dark:hover:bg-stone-800/70 text-nous-text'
                                }`}
                              >
                                {opt.previewUrl ? (
                                  <img
                                    src={opt.previewUrl}
                                    alt={opt.shortLabel}
                                    referrerPolicy="no-referrer"
                                    className="w-6 h-6 rounded object-cover border border-nous-border/60 shrink-0"
                                  />
                                ) : (
                                  <div className="w-6 h-6 rounded bg-stone-200 dark:bg-stone-800 shrink-0" />
                                )}
                                <span className="font-sans text-xs truncate flex-1">
                                  {opt.label}
                                </span>
                                {selected && (
                                  <UserCheck size={13} className="text-[#0D7A53] shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="font-sans text-[11px] text-nous-subtle py-1">
                          No Dolls in Passport yet. Add characters in Doll Passport to cast them here.
                        </p>
                      )}
                      {onOpenDollPassport && (
                        <button
                          type="button"
                          onClick={onOpenDollPassport}
                          className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Manage Doll Passport →
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Single Visual Direction Field + Guide Mimi / Exact Prompt */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`${instanceId}-direction-${slot}`}
                      className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle"
                    >
                      Visual direction
                    </label>
                    <div
                      role="radiogroup"
                      aria-label={`Direction mode for ${rowTitle}`}
                      className="inline-flex rounded-lg border border-nous-border bg-white dark:bg-[#121110] p-0.5"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={!isExactPrompt}
                        data-testid={`studio-plate-mode-guide-${slot}`}
                        onClick={() => onUpdateSlot(slot, { promptMode: 'oracle_seed' })}
                        className={`px-2 py-0.5 rounded-md font-mono text-[9.5px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                          !isExactPrompt
                            ? 'bg-nous-text text-nous-base font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        Guide Mimi
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isExactPrompt}
                        data-testid={`studio-plate-mode-exact-${slot}`}
                        onClick={() => onUpdateSlot(slot, { promptMode: 'direct' })}
                        className={`px-2 py-0.5 rounded-md font-mono text-[9.5px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                          isExactPrompt
                            ? 'bg-nous-text text-nous-base font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        Exact prompt
                      </button>
                    </div>
                  </div>

                  <textarea
                    id={`${instanceId}-direction-${slot}`}
                    data-testid={`studio-plate-direction-${slot}`}
                    rows={2}
                    value={binding.imagePrompt || ''}
                    onChange={(e) =>
                      onUpdateSlot(slot, {
                        imagePrompt: e.target.value,
                        promptMode: binding.promptMode || 'oracle_seed',
                      })
                    }
                    placeholder={
                      isExactPrompt
                        ? 'Write the exact wording sent to the image renderer...'
                        : 'Describe mood, subject, or framing (e.g. wide shot, glass auction hall)...'
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-nous-border bg-white dark:bg-[#121110] font-sans text-xs text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#109E6C] resize-y"
                  />

                  {/* Framing Quick Cues */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PLATE_FRAMING_QUICK_CUES.map((cue) => (
                      <button
                        key={cue.id}
                        type="button"
                        onClick={() => appendFramingCue(binding, cue.snippet)}
                        className="px-2 py-0.5 rounded border border-nous-border/80 bg-white dark:bg-[#121110] font-mono text-[9.5px] text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        + {cue.label}
                      </button>
                    ))}
                  </div>

                  {/* Suggested Starting Point (always keeps Guide Mimi selected) */}
                  <div className="pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenSuggestionSlot(isSuggestionOpen ? null : slot)
                        }
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        <Sparkles size={11} className="text-[#0D7A53]" />
                        <span>Suggested starting point</span>
                        {isSuggestionOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                      </button>

                      {(wardrobeCues.length > 0 || availableTreatments.length > 0) && (
                        <button
                          type="button"
                          onClick={() => setOpenStyleSlot(isStyleOpen ? null : slot)}
                          className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          {isStyleOpen ? 'Hide style' : 'Look & treatment'}
                        </button>
                      )}
                    </div>

                    {isSuggestionOpen && (
                      <div className="mt-2 p-2.5 rounded-xl border border-nous-border/80 bg-white dark:bg-[#121110] space-y-2">
                        <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                          {suggestedPrompt}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              // Accepting a suggested starting point explicitly leaves Guide Mimi selected
                              onUpdateSlot(slot, {
                                imagePrompt: suggestedPrompt,
                                promptMode: 'oracle_seed',
                              });
                              setOpenSuggestionSlot(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider whitespace-nowrap cursor-pointer"
                          >
                            Use starting point
                          </button>
                          {quickSuggestions.slice(0, 2).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                const current = (binding.imagePrompt || '').trim();
                                const next = current ? `${current}, ${s.snippet}` : s.snippet;
                                onUpdateSlot(slot, {
                                  imagePrompt: next,
                                  promptMode: 'oracle_seed',
                                });
                                setOpenSuggestionSlot(null);
                              }}
                              className="px-2 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 font-mono text-[10px] text-nous-text hover:border-[#109E6C] whitespace-nowrap cursor-pointer"
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {isStyleOpen && (
                      <div className="mt-2 p-2.5 rounded-xl border border-nous-border/80 bg-white dark:bg-[#121110] space-y-2">
                        {wardrobeCues.length > 0 && (
                          <div className="space-y-1">
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle block">
                              Wardrobe cue
                            </span>
                            <select
                              aria-label={`Wardrobe cue for ${rowTitle}`}
                              value={binding.wardrobeLabel || ''}
                              onChange={(e) => {
                                const selected = wardrobeCues.find(
                                  (w) => w.label === e.target.value
                                );
                                onUpdateSlot(slot, {
                                  wardrobeCueId: selected?.id || undefined,
                                  wardrobeLabel: selected?.label || undefined,
                                });
                              }}
                              className="w-full px-2 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 font-sans text-xs text-nous-text"
                            >
                              <option value="">None</option>
                              {wardrobeCues.map((cue) => (
                                <option key={cue.label} value={cue.label}>
                                  {cue.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                        {availableTreatments.length > 0 && (
                          <div className="space-y-1">
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle block">
                              Visual treatment
                            </span>
                            <select
                              aria-label={`Treatment for ${rowTitle}`}
                              value={
                                binding.treatmentMode === 'override'
                                  ? binding.treatmentRecipeId || ''
                                  : '__inherit__'
                              }
                              onChange={(e) => {
                                if (e.target.value === '__inherit__') {
                                  onUpdateSlot(slot, {
                                    treatmentMode: 'inherit',
                                    treatmentRecipeId: undefined,
                                    treatmentLabel: undefined,
                                  });
                                } else {
                                  const t = availableTreatments.find(
                                    (item) => item.id === e.target.value
                                  );
                                  if (t) {
                                    onUpdateSlot(slot, {
                                      treatmentMode: 'override',
                                      treatmentRecipeId: t.id,
                                      treatmentLabel: t.name,
                                    });
                                  }
                                }
                              }}
                              className="w-full px-2 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 font-sans text-xs text-nous-text"
                            >
                              <option value="__inherit__">
                                Inherit edition treatment
                                {activeTreatment ? ` (${activeTreatment.name})` : ''}
                              </option>
                              {availableTreatments.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <section
      data-testid="studio-edition-plates-panel"
      aria-label="Edition and Plates"
      className={
        mode === 'rail'
          ? 'p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#121110] paper-container paper-card border border-nous-border/80 shadow-xs space-y-4'
          : 'h-full flex flex-col bg-white dark:bg-[#121110] text-nous-text'
      }
    >
      {/* Hidden file input for slot-specific photo upload */}
      <input
        ref={slotImageInputRef}
        type="file"
        accept="image/*"
        onChange={handleSlotFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* Drawer Header (only when rendered as slide-over drawer in Quiet/Focus) */}
      {mode === 'drawer' && (
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-nous-border/70 shrink-0">
          <div>
            <h2 className="font-serif italic text-lg text-nous-text leading-tight">
              Edition &amp; Plates
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mt-0.5">
              Cover, cast, scene direction &amp; materials
            </p>
          </div>
          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close Edition and Plates"
              className="p-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}

      <div
        className={
          mode === 'drawer'
            ? 'flex-1 overflow-y-auto px-5 py-4 space-y-5'
            : 'space-y-4'
        }
      >
        {/* 1. COVER PREVIEW & TITLE (Single source of truth with Cover binding) */}
        <div
          data-testid="studio-edition-preview-card"
          onDragOver={(e) => {
            e.preventDefault();
            setIsCoverDragOver(true);
          }}
          onDragLeave={() => setIsCoverDragOver(false)}
          onDrop={handleCoverDrop}
          className={`rounded-2xl border p-3.5 transition-colors ${
            isCoverDragOver
              ? 'border-[#109E6C] bg-[#E6F7F0]/50 dark:bg-emerald-950/30'
              : 'border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/60'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <button
              type="button"
              data-testid="studio-cover-drop-btn"
              onClick={() => triggerSlotPhotoPicker('cover', 'direct')}
              title={
                coverPreviewUrl
                  ? 'Replace cover photo (uses photo directly by default)'
                  : 'Drop or choose a cover photo'
              }
              className="w-24 shrink-0 aspect-[4/5] rounded-xl overflow-hidden border border-nous-border/80 bg-[#141413] dark:bg-stone-800 flex flex-col items-center justify-center relative group cursor-pointer"
            >
              {coverPreviewUrl ? (
                <img
                  src={coverPreviewUrl}
                  alt="Edition cover preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center gap-1 px-2 text-center text-white/75">
                  <Upload size={14} />
                  <span className="font-mono text-[8.5px] uppercase tracking-wider">
                    Drop cover
                  </span>
                </div>
              )}
              <span className="absolute inset-x-1 bottom-1 px-1.5 py-0.5 rounded bg-black/75 text-white font-mono text-[8px] uppercase tracking-wider text-center opacity-90 group-hover:opacity-100 transition-opacity">
                {coverPreviewUrl
                  ? coverImageUsage === 'direct'
                    ? 'Your photo'
                    : 'AI ref'
                  : '+ Cover'}
              </span>
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle truncate">
                  {presetName} · {readingModeLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setShowTitleExtras((prev) => !prev)}
                  className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {showTitleExtras ? 'Hide style' : 'Title style'}
                </button>
              </div>

              <input
                type="text"
                data-testid="studio-cover-title-input"
                aria-label="Edition cover title"
                value={customCoverTitle}
                onChange={(e) => onChangeCoverTitle(e.target.value)}
                placeholder={
                  draftText.trim()
                    ? `Auto: ${draftText.trim().slice(0, 28)}…`
                    : 'Cover title (optional)...'
                }
                maxLength={120}
                className="w-full bg-transparent border-b border-nous-border/70 focus:border-[#109E6C] pb-0.5 font-serif italic text-lg text-nous-text placeholder:text-nous-subtle/60 focus:outline-none transition-colors"
              />

              <p className="font-mono text-[10px] text-nous-subtle truncate">
                {editionMetaSummary}
              </p>

              {coverPreviewUrl && (
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="font-mono text-[9.5px] text-[#0D7A53] dark:text-emerald-400">
                    {coverImageUsage === 'direct'
                      ? 'Direct cover · AI skipped'
                      : 'Guiding AI cover'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onClearSlotImage('cover')}
                    className="font-mono text-[9.5px] text-nous-subtle hover:text-rose-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>

          {showTitleExtras && (
            <div className="mt-3 pt-2.5 border-t border-nous-border/60 space-y-2">
              <input
                type="text"
                data-testid="studio-cover-subtitle-input"
                aria-label="Custom Cover Subtitle"
                value={customCoverSubtitle}
                onChange={(e) => onChangeCoverSubtitle(e.target.value)}
                placeholder="Optional cover deck / subtitle..."
                maxLength={140}
                className="w-full px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-[#121110] font-sans text-xs text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#109E6C]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                {EDITORIAL_TITLE_STYLE_OPTIONS.map((opt) => {
                  const active = customTitleStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeTitleStyle(active ? '' : opt.id)}
                      className={`px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-nous-text text-nous-base border-nous-text'
                          : 'bg-white dark:bg-[#121110] border-nous-border text-nous-text hover:border-[#109E6C]'
                      }`}
                    >
                      <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] block">
                        {opt.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 2. EDITION CAST (Default Doll for the edition; per-plate overrides below) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`${instanceId}-edition-cast`}
              className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle"
            >
              Edition cast
            </label>
            {onOpenDollPassport && (
              <button
                type="button"
                onClick={onOpenDollPassport}
                className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Doll Passport →
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {dollBinding?.conditioningImageUrl && (
              <img
                src={dollBinding.conditioningImageUrl}
                alt={dollBinding.dollName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-nous-border/70 shrink-0"
              />
            )}
            <select
              id={`${instanceId}-edition-cast`}
              data-testid="studio-edition-cast-select"
              value={activeEditionDollValue}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) {
                  onSelectEditionDoll('', null);
                  return;
                }
                const [dId, mId] = val.includes('::') ? val.split('::') : [val, null];
                onSelectEditionDoll(dId, mId);
              }}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
            >
              <option value="">No default Doll (pin per plate instead)</option>
              {passportOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. PLATES (Start compact: Direct cover + named scenes + "+ Direct another plate") */}
        <div className="space-y-2 pt-2 border-t border-nous-border/60">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Plates
            </span>
            <span className="font-mono text-[9.5px] text-nous-subtle">
              {1 + sceneBindings.length} {sceneBindings.length === 0 ? 'plate' : 'plates'} directed
            </span>
          </div>

          <div className="space-y-2">
            {renderPlateRow(coverBinding, true)}
            {sceneBindings.map((scene) => renderPlateRow(scene, false))}
          </div>

          <button
            type="button"
            data-testid="studio-add-plate-direction-btn"
            onClick={handleAddAnotherPlate}
            className="w-full py-2 px-3 rounded-xl border border-dashed border-nous-border hover:border-[#109E6C] bg-transparent hover:bg-[#FAF8F5] dark:hover:bg-stone-900/60 flex items-center justify-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-nous-text transition-colors cursor-pointer"
          >
            <Plus size={13} className="text-[#0D7A53]" />
            <span>Direct another plate</span>
          </button>
        </div>

        {/* 4. RENDER TIMING (Default: review prompts before rendering) */}
        <div className="pt-2.5 border-t border-nous-border/60 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-sans text-xs font-medium text-nous-text">
              Render automatically
            </p>
            <p className="font-sans text-[11px] text-nous-subtle leading-snug">
              {autoRevealImagesOnOpen
                ? 'Generates non-direct plates as soon as Compose finishes.'
                : 'Default: review each queued prompt before rendering.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoRevealImagesOnOpen}
            data-testid="studio-render-auto-toggle"
            onClick={() => onToggleAutoRevealImagesOnOpen(!autoRevealImagesOnOpen)}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
              autoRevealImagesOnOpen
                ? 'bg-[#109E6C] border-[#109E6C]'
                : 'bg-stone-200 dark:bg-stone-800 border-nous-border'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                autoRevealImagesOnOpen ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* 5. MATERIALS & SAVED TO DESK */}
        <div className="pt-2.5 border-t border-nous-border/60 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowMaterialsSection((prev) => !prev)}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              <span>
                Materials
                {studioMediaItems.length > 0 ? ` (${studioMediaItems.length})` : ''}
              </span>
              {showMaterialsSection ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
            {studioMediaItems.length > 0 && (
              <button
                type="button"
                onClick={onOpenMediaDrawer}
                className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Inspector →
              </button>
            )}
          </div>

          {showMaterialsSection && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={onTriggerUploadMedia}
                  className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
                >
                  Upload
                </button>
                <button
                  type="button"
                  disabled={isPickingFromDrive}
                  onClick={onPickFromGoogleDrive}
                  className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isPickingFromDrive ? (
                    <Loader2 size={11} className="animate-spin text-[#109E6C]" />
                  ) : (
                    <HardDrive size={11} className="text-[#0D7A53]" />
                  )}
                  <span>Drive</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLinkModal}
                  className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
                >
                  Link
                </button>
                <button
                  type="button"
                  onClick={onOpenPocketPicker}
                  className="py-1.5 px-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-800/70 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <DestinationGlyph kind="pocket" active={pocketCount > 0} className="text-xs" />
                  <span>Pocket{pocketCount > 0 ? ` (${pocketCount})` : ''}</span>
                </button>
              </div>

              {drivePickerStatus && (
                <div className="px-2.5 py-1.5 rounded-lg border border-[#109E6C]/35 bg-[#109E6C]/8 text-[11px] font-sans text-nous-text flex items-center justify-between gap-2">
                  <span className="truncate">{drivePickerStatus}</span>
                  <button
                    type="button"
                    onClick={onDismissDrivePickerStatus}
                    aria-label="Dismiss Drive status"
                    className="text-nous-subtle hover:text-nous-text shrink-0 cursor-pointer"
                  >
                    <X size={11} />
                  </button>
                </div>
              )}

              {/* Staged Materials List — Assign directly to Cover or any Scene */}
              {studioMediaItems.length > 0 && (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {studioMediaItems.map((item) => {
                    const isImage =
                      item.type === 'image' &&
                      item.mimeType !== 'text/uri-list' &&
                      isDisplayableImageUrl(item.url);
                    const isAssignedToCover =
                      isImage &&
                      (coverBinding.sourceMediaId === item.id ||
                        (coverBinding.referenceImageUrl &&
                          coverBinding.referenceImageUrl === item.url));

                    return (
                      <div
                        key={item.id}
                        draggable={isImage}
                        onDragStart={(e) => {
                          if (isImage) {
                            e.dataTransfer.setData('application/x-mimi-media-id', item.id);
                          }
                        }}
                        className="p-2 rounded-xl border border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/60 space-y-1.5"
                      >
                        <div className="flex items-center gap-2">
                          {isImage ? (
                            <img
                              src={item.url}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-lg object-cover border border-nous-border/60 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-white dark:bg-stone-800 border border-nous-border/60 flex items-center justify-center shrink-0 text-nous-subtle font-mono text-xs">
                              {item.type === 'audio' ? '♪' : item.type === 'video' ? '▶' : <Globe size={13} />}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-sans text-xs font-medium text-nous-text truncate">
                              {item.name}
                            </p>
                            <p className="font-mono text-[9.5px] text-nous-subtle truncate">
                              {isAssignedToCover
                                ? coverImageUsage === 'direct'
                                  ? 'Assigned · Direct cover'
                                  : 'Assigned · Cover AI ref'
                                : 'In Materials'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveMediaItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-nous-subtle hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        </div>

                        {isImage && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-nous-border/40">
                            <button
                              type="button"
                              onClick={() => {
                                onAssignImageToSlot('cover', {
                                  url: item.url!,
                                  name: item.name,
                                  usage: 'direct',
                                  sourceMediaId: item.id,
                                });
                              }}
                              className={`px-2 py-0.5 rounded border font-mono text-[9.5px] uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors ${
                                isAssignedToCover
                                  ? 'border-nous-text bg-nous-text text-nous-base'
                                  : 'border-nous-border bg-white dark:bg-[#121110] text-nous-text hover:border-[#109E6C]'
                              }`}
                            >
                              {isAssignedToCover ? 'Cover ✓' : 'Use as cover'}
                            </button>
                            {sceneBindings.length > 0 ? (
                              <select
                                aria-label={`Assign ${item.name} to a scene`}
                                value=""
                                onChange={(e) => {
                                  const targetSlot = e.target.value as StudioPlateSlotKey;
                                  if (!targetSlot) return;
                                  onAssignImageToSlot(targetSlot, {
                                    url: item.url!,
                                    name: item.name,
                                    usage: 'reference',
                                    sourceMediaId: item.id,
                                  });
                                  setExpandedSlots((prev) => ({ ...prev, [targetSlot]: true }));
                                }}
                                className="px-2 py-0.5 rounded border border-nous-border bg-white dark:bg-[#121110] font-mono text-[9.5px] text-nous-text cursor-pointer"
                              >
                                <option value="">Assign to scene…</option>
                                {sceneBindings.map((s) => (
                                  <option key={s.slot} value={s.slot}>
                                    {s.sceneLabel?.trim() || s.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const newSlot = onAddScenePlate('');
                                  onAssignImageToSlot(newSlot, {
                                    url: item.url!,
                                    name: item.name,
                                    usage: 'reference',
                                    sourceMediaId: item.id,
                                  });
                                  setExpandedSlots((prev) => ({ ...prev, [newSlot]: true }));
                                }}
                                className="px-2 py-0.5 rounded border border-nous-border bg-white dark:bg-[#121110] font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text hover:border-[#109E6C] whitespace-nowrap cursor-pointer"
                              >
                                + Use on scene
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Saved to Desk (♧) */}
              {deskRecords.length > 0 && (
                <div className="pt-2 border-t border-nous-border/45 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                    <DestinationGlyph kind="open_desk" active={true} className="text-xs" />
                    <span>Saved to Desk ({deskRecords.length})</span>
                  </span>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {deskRecords.map((record) => {
                      const bound = isDeskRecordBound(record);
                      const chamberLabel =
                        CHAMBER_DISPLAY_LABELS[record.sourceChamber] || record.sourceChamber;
                      return (
                        <div
                          key={record.id}
                          className="p-2 rounded-xl border border-nous-border/70 bg-[#FAF8F5] dark:bg-stone-900/60 flex items-center gap-2"
                        >
                          {record.imageUrl && (
                            <img
                              src={record.imageUrl}
                              alt={record.title}
                              referrerPolicy="no-referrer"
                              className="w-7 h-7 rounded-md object-cover border border-nous-border/60 shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-sans text-xs text-nous-text truncate">
                              {record.title}
                            </p>
                            <p className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle truncate">
                              {chamberLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleDeskRecordInDraft(record)}
                            className={`px-2 py-1 rounded border font-mono text-[9px] uppercase tracking-wider shrink-0 cursor-pointer ${
                              bound
                                ? 'border-[#109E6C] bg-[#109E6C] text-white'
                                : 'border-nous-border bg-white dark:bg-[#121110] text-nous-text hover:border-[#109E6C]'
                            }`}
                          >
                            {bound ? 'In draft' : 'Use'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveDeskRecord(record)}
                            aria-label={`Remove ${record.title} from Desk`}
                            className="p-1 text-nous-subtle hover:text-rose-600 shrink-0 cursor-pointer"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer: Brief Preview */}
        <div className="pt-2.5 border-t border-nous-border/50 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-nous-subtle">
          <span>
            {studioMediaItems.length} media · {resolvedReferencesCount} refs
          </span>
          <button
            type="button"
            onClick={onOpenBriefPreview}
            className="text-[#0D7A53] dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
          >
            Preview brief →
          </button>
        </div>
      </div>
    </section>
  );
};
