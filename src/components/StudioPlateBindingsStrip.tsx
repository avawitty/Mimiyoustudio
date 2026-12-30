import React, { useId, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DollRecord,
  MonographEnclosureWardrobeCue,
  StudioPlateBinding,
  StudioPlateSlotKey,
  TailorCalibrationInput,
  TreatmentRecipe,
  VerifiedDollConditioningBinding,
} from '../types';
import {
  buildPreGenAutocompleteSuggestions,
  buildPreGenOraclePrompt,
} from '../utils/preGenPromptAutocomplete';
import {
  type DetectedAutoDollMention,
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
  STUDIO_PLATE_SLOTS,
} from '../utils/studioInheritance';

interface StudioPlateBindingsStripProps {
  bindings: StudioPlateBinding[];
  dollBinding: VerifiedDollConditioningBinding | null;
  availableDolls?: DollRecord[];
  wardrobeCues: MonographEnclosureWardrobeCue[];
  availableTreatments: TreatmentRecipe[];
  activeTreatment: TreatmentRecipe | null;
  defaultExpanded?: boolean;
  draftText?: string;
  draftTitle?: string;
  selectedTone?: string;
  tailorCalibration?: TailorCalibrationInput | null;
  autoRevealImagesOnOpen?: boolean;
  onToggleAutoRevealImagesOnOpen?: (enabled: boolean) => void;
  autoAddUploadsToPassport?: boolean;
  onToggleAutoAddUploadsToPassport?: (enabled: boolean) => void;
  autoCreateDollsFromMentions?: boolean;
  onToggleAutoCreateDollsFromMentions?: (enabled: boolean) => void;
  onAutoAddPlateRefToPassport?: (
    slot: StudioPlateSlotKey,
    dataUrl: string,
    fileName: string
  ) => Promise<{
    dollName: string;
    manifestationLabel?: string;
    createdNewDoll?: boolean;
  } | null>;
  detectedMentionDolls?: DetectedAutoDollMention[];
  onCreateAutoDollFromMention?: (
    mention: DetectedAutoDollMention,
    slot?: StudioPlateSlotKey
  ) => Promise<{ doll: DollRecord } | null>;
  onSelectDoll?: (dollId: string, manifestationId?: string | null) => void;
  onUploadConditioningPortrait?: (dataUrl: string, fileName: string) => void;
  onResetBindings?: () => void;
  onUpdateSlot: (
    slot: StudioPlateSlotKey,
    patch: Partial<StudioPlateBinding>
  ) => void;
}

export const StudioPlateBindingsStrip: React.FC<StudioPlateBindingsStripProps> = ({
  bindings,
  dollBinding,
  availableDolls = [],
  wardrobeCues,
  availableTreatments,
  activeTreatment,
  defaultExpanded = true,
  draftText = '',
  draftTitle = '',
  selectedTone = '',
  tailorCalibration = null,
  autoRevealImagesOnOpen = true,
  onToggleAutoRevealImagesOnOpen,
  autoAddUploadsToPassport = true,
  onToggleAutoAddUploadsToPassport,
  autoCreateDollsFromMentions = true,
  onToggleAutoCreateDollsFromMentions,
  onAutoAddPlateRefToPassport,
  detectedMentionDolls = [],
  onCreateAutoDollFromMention,
  onSelectDoll,
  onUploadConditioningPortrait,
  onResetBindings,
  onUpdateSlot,
}) => {
  // Keep desktop expanded by default while starting compact on narrow mobile screens (< 640px)
  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    if (!defaultExpanded) return false;
    if (typeof window !== 'undefined' && window.innerWidth < 640) return false;
    return true;
  });
  const [activeMobileSlot, setActiveMobileSlot] = useState<StudioPlateSlotKey>('cover');
  const [isStudioCastDrawerOpen, setIsStudioCastDrawerOpen] = useState(false);
  const [openCastSlot, setOpenCastSlot] = useState<StudioPlateSlotKey | null>(null);
  const [openStyleSlot, setOpenStyleSlot] = useState<StudioPlateSlotKey | null>(null);
  const [openSuggestSlot, setOpenSuggestSlot] = useState<StudioPlateSlotKey | null>(null);
  const [uploadingRefSlot, setUploadingRefSlot] = useState<StudioPlateSlotKey | null>(null);
  const [passportSyncBySlot, setPassportSyncBySlot] = useState<
    Partial<Record<StudioPlateSlotKey, { status: 'saving' | 'saved' | 'error'; message?: string }>>
  >({});
  const [creatingMentionToken, setCreatingMentionToken] = useState<string | null>(null);
  const [refUploadError, setRefUploadError] = useState<{
    slot: StudioPlateSlotKey;
    message: string;
  } | null>(null);
  const instanceId = useId();
  const portraitInputRef = useRef<HTMLInputElement | null>(null);
  const plateRefInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<StudioPlateSlotKey | null>(null);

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
        label: `${d.name} (${d.starTag || `*${d.name}`}) · Passport`,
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

  const activeDollSelectValue = dollBinding
    ? dollBinding.dollId === 'custom_passport_portrait'
      ? '__uploaded__'
      : dollBinding.manifestationId
      ? `${dollBinding.dollId}::${dollBinding.manifestationId}`
      : dollBinding.dollId
    : '';

  const resolvedSubjectsBySlot = useMemo(() => {
    const map: Record<StudioPlateSlotKey, VerifiedDollConditioningBinding[]> = {
      cover: [],
      act_1: [],
      act_2: [],
      conclusion: [],
    };
    for (const { slot, label } of STUDIO_PLATE_SLOTS) {
      const binding =
        bindings.find((b) => b.slot === slot) || {
          slot,
          label,
          includeSubject: false,
          treatmentMode: 'inherit' as const,
        };
      map[slot] = resolvePlateBindingSubjects(binding, dollBinding, availableDolls);
    }
    return map;
  }, [bindings, dollBinding, availableDolls]);

  const totalBoundSubjectRefs = STUDIO_PLATE_SLOTS.reduce((acc, { slot }) => {
    const b = bindings.find((item) => item.slot === slot);
    if (!b?.includeSubject) return acc;
    return acc + resolvedSubjectsBySlot[slot].length;
  }, 0);

  const verifiedSubjectPlatesCount = STUDIO_PLATE_SLOTS.filter(({ slot }) => {
    const b = bindings.find((item) => item.slot === slot);
    if (!b?.includeSubject) return false;
    return resolvedSubjectsBySlot[slot].some((s) => s.isVerifiedImageBound);
  }).length;

  const customPromptsCount = bindings.filter((b) => Boolean(b.imagePrompt?.trim())).length;
  const referenceImagesCount = bindings.filter((b) => Boolean(b.referenceImageUrl)).length;
  const enabledSubjectsCount = bindings.filter((b) => b.includeSubject).length;
  const customizedPlatesCount = bindings.filter(
    (b) =>
      b.includeSubject ||
      (Array.isArray(b.subjectRefs) && b.subjectRefs.length > 0) ||
      Boolean(b.wardrobeLabel) ||
      b.treatmentMode !== 'inherit' ||
      Boolean(b.imagePrompt?.trim()) ||
      Boolean(b.referenceImageUrl) ||
      Boolean(b.sceneNote?.trim())
  ).length;

  const allSubjectsEnabled =
    STUDIO_PLATE_SLOTS.length > 0 &&
    STUDIO_PLATE_SLOTS.every(({ slot }) =>
      Boolean(bindings.find((b) => b.slot === slot)?.includeSubject)
    );

  const handleToggleAllSubjects = () => {
    const nextEnabled = !allSubjectsEnabled;
    for (const { slot } of STUDIO_PLATE_SLOTS) {
      const existing = bindings.find((b) => b.slot === slot);
      const currentRefs = existing
        ? resolvePlateBindingSubjects(existing, dollBinding, availableDolls)
        : dollBinding
        ? [dollBinding]
        : [];
      const targetRefs =
        nextEnabled && currentRefs.length === 0 && dollBinding ? [dollBinding] : currentRefs;
      onUpdateSlot(slot, buildPlateBindingSubjectPatch(targetRefs, nextEnabled));
    }
  };

  const originalOraclePromptBySlot = useMemo(() => {
    const out: Record<StudioPlateSlotKey, string> = {
      cover: '',
      act_1: '',
      act_2: '',
      conclusion: '',
    };
    for (const { slot, label } of STUDIO_PLATE_SLOTS) {
      const slotBinding =
        bindings.find((b) => b.slot === slot) || {
          slot,
          label,
          includeSubject: false,
          treatmentMode: 'inherit' as const,
        };
      out[slot] = buildPreGenOraclePrompt({
        slot,
        binding: slotBinding,
        draftText,
        draftTitle,
        selectedTone,
        activeTreatment,
        dollBinding,
        tailorCalibration,
      });
    }
    return out;
  }, [
    bindings,
    draftText,
    draftTitle,
    selectedTone,
    activeTreatment,
    dollBinding,
    tailorCalibration,
  ]);

  const emptyPromptSlotsCount = STUDIO_PLATE_SLOTS.filter(
    ({ slot }) => !bindings.find((b) => b.slot === slot)?.imagePrompt?.trim()
  ).length;

  const handleAutoFillEmptyPrompts = () => {
    for (const { slot } of STUDIO_PLATE_SLOTS) {
      const existing = bindings.find((b) => b.slot === slot);
      if (existing?.imagePrompt?.trim()) continue;
      const synthesized = originalOraclePromptBySlot[slot];
      if (synthesized) {
        onUpdateSlot(slot, {
          imagePrompt: synthesized,
          promptMode: existing?.promptMode || 'direct',
        });
      }
    }
  };

  const handleAppendSuggestion = (slot: StudioPlateSlotKey, snippet: string) => {
    const existing = bindings.find((b) => b.slot === slot);
    const current = existing?.imagePrompt?.trim() || '';
    if (!current) {
      onUpdateSlot(slot, { imagePrompt: snippet });
      return;
    }
    if (current.toLowerCase().includes(snippet.toLowerCase())) return;
    const sep = current.endsWith('.') || current.endsWith(',') ? ' ' : ', ';
    onUpdateSlot(slot, { imagePrompt: `${current}${sep}${snippet}` });
  };

  const resolveOptionToBinding = (
    rawOptionValue: string
  ): VerifiedDollConditioningBinding | null => {
    if (!rawOptionValue) return null;
    if (rawOptionValue === '__uploaded__' && dollBinding?.dollId === 'custom_passport_portrait') {
      return dollBinding;
    }
    const [dId, mId] = rawOptionValue.split('::');
    const matchedDoll = availableDolls.find((d) => d.id === dId) || null;
    if (matchedDoll) {
      return resolveVerifiedDollConditioning(matchedDoll, mId || null);
    }
    if (dollBinding && dollBinding.dollId === dId) {
      return dollBinding;
    }
    return null;
  };

  const handleToggleSubjectOnSlot = (slot: StudioPlateSlotKey, rawOptionValue: string) => {
    const existing = bindings.find((b) => b.slot === slot);
    const currentRefs = existing
      ? resolvePlateBindingSubjects(
          existing,
          existing.includeSubject ? dollBinding : null,
          availableDolls
        )
      : [];
    const targetKey =
      rawOptionValue === '__uploaded__' ? 'custom_passport_portrait' : rawOptionValue;
    const isAlreadyBound =
      Boolean(existing?.includeSubject) &&
      currentRefs.some((r) => getDollSubjectBindingKey(r) === targetKey);

    if (isAlreadyBound) {
      const remaining = currentRefs.filter((r) => getDollSubjectBindingKey(r) !== targetKey);
      onUpdateSlot(slot, buildPlateBindingSubjectPatch(remaining, remaining.length > 0));
      return;
    }

    const resolved = resolveOptionToBinding(rawOptionValue);
    if (!resolved) return;
    const baseRefs = existing?.includeSubject ? currentRefs : [];
    onUpdateSlot(slot, buildPlateBindingSubjectPatch([...baseRefs, resolved], true));
  };

  const handleRemoveSubjectFromSlot = (slot: StudioPlateSlotKey, subjectKey: string) => {
    const existing = bindings.find((b) => b.slot === slot);
    const currentRefs = existing
      ? resolvePlateBindingSubjects(existing, dollBinding, availableDolls)
      : [];
    const remaining = currentRefs.filter((r) => getDollSubjectBindingKey(r) !== subjectKey);
    onUpdateSlot(slot, buildPlateBindingSubjectPatch(remaining, remaining.length > 0));
  };

  const handlePortraitFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadConditioningPortrait) return;
    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.86,
        maxBytes: 420_000,
      });
      onUploadConditioningPortrait(normalized.dataUrl, normalized.fileName || file.name);
    } catch {
      if (file.size > 2 * 1024 * 1024) {
        setRefUploadError({
          slot: 'cover',
          message: 'Could not optimize that large portrait. Try a JPG, PNG, or WebP under 2 MB.',
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onUploadConditioningPortrait(reader.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleOpenPlateRefUpload = (slot: StudioPlateSlotKey) => {
    uploadTargetSlotRef.current = slot;
    setRefUploadError(null);
    plateRefInputRef.current?.click();
  };

  const handlePlateRefFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetSlot = uploadTargetSlotRef.current;
    e.target.value = '';
    if (!file || !targetSlot) return;

    const maxUploadBytes = 60 * 1024 * 1024;
    if (file.size > maxUploadBytes) {
      setRefUploadError({
        slot: targetSlot,
        message: 'Reference image must be 60 MB or smaller.',
      });
      uploadTargetSlotRef.current = null;
      return;
    }

    setUploadingRefSlot(targetSlot);
    setRefUploadError(null);
    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.86,
        maxBytes: 420_000,
      });
      const finalFileName = normalized.fileName || file.name;
      onUpdateSlot(targetSlot, {
        referenceImageUrl: normalized.dataUrl,
        referenceImageName: finalFileName,
      });

      if (autoAddUploadsToPassport && onAutoAddPlateRefToPassport) {
        setPassportSyncBySlot((prev) => ({
          ...prev,
          [targetSlot]: { status: 'saving', message: 'Adding to Doll Passport…' },
        }));
        try {
          const synced = await onAutoAddPlateRefToPassport(
            targetSlot,
            normalized.dataUrl,
            finalFileName
          );
          if (synced) {
            setPassportSyncBySlot((prev) => ({
              ...prev,
              [targetSlot]: {
                status: 'saved',
                message: synced.createdNewDoll
                  ? `Auto-Doll "${synced.dollName}" created & added to Passport`
                  : `Saved to ${synced.dollName} Passport${synced.manifestationLabel ? ` · ${synced.manifestationLabel}` : ''}`,
              },
            }));
          } else {
            setPassportSyncBySlot((prev) => {
              const next = { ...prev };
              delete next[targetSlot];
              return next;
            });
          }
        } catch {
          setPassportSyncBySlot((prev) => ({
            ...prev,
            [targetSlot]: {
              status: 'error',
              message: 'Attached to plate (could not sync Passport copy)',
            },
          }));
        }
      } else {
        setPassportSyncBySlot((prev) => {
          const next = { ...prev };
          delete next[targetSlot];
          return next;
        });
      }
    } catch {
      setRefUploadError({
        slot: targetSlot,
        message: 'Could not read that image. Try a JPG, PNG, WebP, or HEIC photo.',
      });
    } finally {
      setUploadingRefSlot(null);
      uploadTargetSlotRef.current = null;
    }
  };

  const handleManualAddRefToPassport = async (
    slot: StudioPlateSlotKey,
    dataUrl: string,
    fileName: string
  ) => {
    if (!onAutoAddPlateRefToPassport) return;
    setPassportSyncBySlot((prev) => ({
      ...prev,
      [slot]: { status: 'saving', message: 'Adding to Doll Passport…' },
    }));
    try {
      const synced = await onAutoAddPlateRefToPassport(slot, dataUrl, fileName);
      if (synced) {
        setPassportSyncBySlot((prev) => ({
          ...prev,
          [slot]: {
            status: 'saved',
            message: synced.createdNewDoll
              ? `Auto-Doll "${synced.dollName}" created & added to Passport`
              : `Saved to ${synced.dollName} Passport`,
          },
        }));
      }
    } catch {
      setPassportSyncBySlot((prev) => ({
        ...prev,
        [slot]: { status: 'error', message: 'Could not add to Doll Passport right now.' },
      }));
    }
  };

  const handleCreateMentionDoll = async (
    mention: DetectedAutoDollMention,
    slot?: StudioPlateSlotKey
  ) => {
    if (!onCreateAutoDollFromMention || creatingMentionToken) return;
    setCreatingMentionToken(mention.rawToken);
    try {
      await onCreateAutoDollFromMention(mention, slot);
    } finally {
      setCreatingMentionToken(null);
    }
  };

  return (
    <section
      data-testid="studio-plate-bindings-strip"
      aria-label="Pre-Generation Plate Bindings"
      className="border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] rounded-xl overflow-hidden"
    >
      {/* Hidden per-plate reference image upload input */}
      <input
        ref={plateRefInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        onChange={handlePlateRefFileChange}
        className="hidden"
        aria-label="Upload reference image for plate prompt"
        data-testid="studio-plate-ref-image-input"
      />

      {/* Hidden portrait upload input shared across mobile & desktop */}
      {onUploadConditioningPortrait && (
        <input
          ref={portraitInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,.heic,.heif"
          onChange={handlePortraitFileChange}
          className="hidden"
          aria-label="Upload subject portrait for visual conditioning"
        />
      )}

      {/* Strip Header (44px+ touch-friendly toggle) */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        data-testid="studio-plate-bindings-toggle"
        aria-expanded={isExpanded}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAF8F5] dark:hover:bg-stone-900/60 transition-colors cursor-pointer"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.12em] text-[#524E48] dark:text-stone-400">
            <span className="font-semibold text-[#141413] dark:text-stone-100">
              Pre-Generation Plate Prompts &amp; Bindings
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{customizedPlatesCount}/4 configured</span>
            {customPromptsCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                  {customPromptsCount} prompt{customPromptsCount === 1 ? '' : 's'}
                </span>
              </>
            )}
            {referenceImagesCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                  {referenceImagesCount} ref image{referenceImagesCount === 1 ? '' : 's'}
                </span>
              </>
            )}
            {verifiedSubjectPlatesCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                  {totalBoundSubjectRefs} cast ref{totalBoundSubjectRefs === 1 ? '' : 's'}
                </span>
              </>
            ) : enabledSubjectsCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {enabledSubjectsCount} subject{enabledSubjectsCount === 1 ? '' : 's'}
                </span>
              </>
            ) : null}
          </div>
          <p className="font-sans text-[11px] text-[#6E6A63] dark:text-stone-400 truncate">
            Direct image prompts, cast, wardrobe, and treatment per plate — ready for Oracle reveal on open
          </p>
        </div>
        <span className="text-[#6E6A63] dark:text-stone-400 shrink-0">
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>

      {isExpanded && (
        <>
          {/* Compact Toolbar: Oracle Auto-Reveal + Collapsible Passport Cast Controls */}
          <div
            data-testid="studio-plate-bindings-toolbar"
            className="border-t border-[#E5E0D8] dark:border-stone-800 px-3.5 sm:px-4 py-2.5 bg-[#FAF8F5]/75 dark:bg-stone-900/45 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {onToggleAutoRevealImagesOnOpen && (
                  <button
                    type="button"
                    data-testid="studio-plate-oracle-auto-reveal-toggle"
                    aria-pressed={autoRevealImagesOnOpen}
                    onClick={() => onToggleAutoRevealImagesOnOpen(!autoRevealImagesOnOpen)}
                    title="Automatically render all zine plates together like an oracle reveal when opening the edition"
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoRevealImagesOnOpen
                        ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                        : 'border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C]'
                    }`}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    <span>
                      Oracle Auto-Render: {autoRevealImagesOnOpen ? 'On' : 'Off'}
                    </span>
                  </button>
                )}

                {(onSelectDoll || onUploadConditioningPortrait) && (
                  <button
                    type="button"
                    data-testid="studio-plate-cast-drawer-toggle"
                    aria-expanded={isStudioCastDrawerOpen}
                    onClick={() => setIsStudioCastDrawerOpen((prev) => !prev)}
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isStudioCastDrawerOpen
                        ? 'border-[#141413] bg-[#141413] text-white dark:border-stone-100 dark:bg-stone-100 dark:text-[#141413]'
                        : 'border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C]'
                    }`}
                  >
                    {dollBinding?.isVerifiedImageBound && dollBinding.conditioningImageUrl ? (
                      <img
                        src={dollBinding.conditioningImageUrl}
                        alt={dollBinding.dollName}
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 rounded-full object-cover object-top border border-[#109E6C]/50 shrink-0"
                      />
                    ) : (
                      <Users size={12} aria-hidden="true" />
                    )}
                    <span className="truncate max-w-[140px]">
                      {dollBinding ? `Passport: ${dollBinding.dollName}` : 'Passport Cast'}
                    </span>
                    <ChevronDown
                      size={12}
                      className={`transition-transform ${isStudioCastDrawerOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}

                {onToggleAutoAddUploadsToPassport && (
                  <button
                    type="button"
                    data-testid="studio-plate-auto-passport-toggle"
                    aria-pressed={autoAddUploadsToPassport}
                    onClick={() => onToggleAutoAddUploadsToPassport(!autoAddUploadsToPassport)}
                    title="Automatically save uploaded plate reference images and portraits to your Doll Passport (private by default)"
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoAddUploadsToPassport
                        ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                        : 'border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C]'
                    }`}
                  >
                    <ShieldCheck size={12} aria-hidden="true" />
                    <span>Auto-Passport: {autoAddUploadsToPassport ? 'On' : 'Off'}</span>
                  </button>
                )}

                {onToggleAutoCreateDollsFromMentions && (
                  <button
                    type="button"
                    data-testid="studio-plate-auto-mention-doll-toggle"
                    aria-pressed={autoCreateDollsFromMentions}
                    onClick={() =>
                      onToggleAutoCreateDollsFromMentions(!autoCreateDollsFromMentions)
                    }
                    title="Automatically mint new Doll Passports when your zine or plate prompts mention a new @Name or *Name"
                    className={`min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoCreateDollsFromMentions
                        ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                        : 'border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C]'
                    }`}
                  >
                    <UserPlus size={12} aria-hidden="true" />
                    <span>
                      Auto-Doll @Mentions: {autoCreateDollsFromMentions ? 'On' : 'Off'}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="studio-plate-autofill-prompts-btn"
                  onClick={handleAutoFillEmptyPrompts}
                  disabled={emptyPromptSlotsCount === 0}
                  title="Auto-fill empty plate prompts with the synthesized original Oracle prompts so you can inspect and tailor them before rendering"
                  className="min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#109E6C]/45 bg-[#E6F7F0]/70 dark:bg-emerald-950/35 font-sans text-[11px] font-medium text-[#0D7A53] dark:text-emerald-300 hover:border-[#0D7A53] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-default"
                >
                  <Sparkles size={11} aria-hidden="true" />
                  <span>
                    {emptyPromptSlotsCount > 0
                      ? `Auto-Fill Originals (${emptyPromptSlotsCount})`
                      : 'All Prompts Filled'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="studio-plate-toggle-all-subjects"
                  onClick={handleToggleAllSubjects}
                  className="min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] font-sans text-[11px] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C] hover:text-[#141413] dark:hover:text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{allSubjectsEnabled ? 'Cast Off All' : 'Cast On All'}</span>
                </button>
                {onResetBindings && customizedPlatesCount > 0 && (
                  <button
                    type="button"
                    data-testid="studio-plate-reset-bindings"
                    onClick={onResetBindings}
                    title="Reset all 4 plate slots to Studio defaults"
                    className="min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] font-sans text-[11px] text-[#6E6A63] dark:text-stone-400 hover:text-[#141413] dark:hover:text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw size={11} aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Collapsible Studio-Wide Passport Cast Picker (keeps mobile uncluttered until tapped) */}
            {isStudioCastDrawerOpen && (onSelectDoll || onUploadConditioningPortrait) && (
              <div
                data-testid="studio-plate-cast-drawer"
                className="pt-2.5 border-t border-[#E5E0D8] dark:border-stone-800 flex flex-col sm:flex-row sm:items-center gap-2"
              >
                {onSelectDoll && (
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <label
                      htmlFor={`${instanceId}-subject-select`}
                      className="font-mono text-[10px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400 whitespace-nowrap shrink-0"
                    >
                      Default Doll
                    </label>
                    <select
                      id={`${instanceId}-subject-select`}
                      data-testid="studio-plate-subject-select"
                      value={activeDollSelectValue}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (!raw) {
                          onSelectDoll('', null);
                          return;
                        }
                        if (raw === '__uploaded__') return;
                        const [dId, mId] = raw.split('::');
                        onSelectDoll(dId, mId || null);
                      }}
                      className="h-10 sm:h-8 min-w-0 flex-1 px-2.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-xs sm:text-[11px] font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                    >
                      <option value="">No default doll</option>
                      {dollBinding?.dollId === 'custom_passport_portrait' && (
                        <option value="__uploaded__">
                          {dollBinding.dollName} (Uploaded Portrait)
                        </option>
                      )}
                      {passportOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {onUploadConditioningPortrait && (
                  <button
                    type="button"
                    data-testid="studio-plate-upload-portrait"
                    onClick={() => portraitInputRef.current?.click()}
                    className="min-h-[40px] sm:min-h-[32px] px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] font-sans text-xs sm:text-[11px] text-[#524E48] dark:text-stone-300 hover:border-[#109E6C] hover:text-[#141413] dark:hover:text-stone-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload size={12} aria-hidden="true" />
                    <span>Upload Portrait</span>
                  </button>
                )}
              </div>
            )}

            {/* Detected Zine Mention Auto-Doll Strip */}
            {detectedMentionDolls.length > 0 && onCreateAutoDollFromMention && (
              <div
                data-testid="studio-plate-mention-dolls-bar"
                className="pt-2.5 border-t border-[#E5E0D8] dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.08em] text-[#524E48] dark:text-stone-300">
                    Zine mention detected
                    <span aria-hidden="true"> · </span>
                    {autoCreateDollsFromMentions
                      ? 'Auto-Doll will mint on compose or tap to cast now'
                      : 'Tap to create a Doll Passport from this mention'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {detectedMentionDolls.slice(0, 4).map((mention) => {
                    const isCreating = creatingMentionToken === mention.rawToken;
                    return (
                      <button
                        key={mention.rawToken}
                        type="button"
                        disabled={Boolean(creatingMentionToken)}
                        data-testid={`studio-plate-create-mention-doll-${mention.handle}`}
                        onClick={() => void handleCreateMentionDoll(mention)}
                        className="min-h-[36px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border border-[#109E6C] bg-white dark:bg-[#141413] text-[11px] font-sans font-medium text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        {isCreating ? (
                          <Loader2 size={11} className="animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <UserPlus size={11} aria-hidden="true" />
                        )}
                        <span>
                          {isCreating
                            ? `Creating ${mention.displayName}…`
                            : `Create & Cast ${mention.displayName} (${mention.rawToken})`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Single-Plate Segmented Switcher (< 640px) to avoid a 4-card vertical wall */}
          <div
            data-testid="studio-plate-mobile-slot-tabs"
            className="sm:hidden border-t border-[#E5E0D8] dark:border-stone-800 px-3 py-2 bg-[#FAF8F5] dark:bg-stone-950"
          >
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-black/[0.05] dark:bg-white/[0.06]">
              {STUDIO_PLATE_SLOTS.map(({ slot, label, code }) => {
                const slotBinding = bindings.find((b) => b.slot === slot);
                const hasPrompt = Boolean(slotBinding?.imagePrompt?.trim());
                const isSelected = activeMobileSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    data-testid={`studio-plate-mobile-tab-${slot}`}
                    onClick={() => setActiveMobileSlot(slot)}
                    className={`min-h-[38px] px-1.5 py-1 rounded-md text-[11px] font-sans font-medium transition-colors cursor-pointer flex flex-col items-center justify-center leading-tight ${
                      isSelected
                        ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                        : 'text-[#6E6A63] dark:text-stone-400'
                    }`}
                  >
                    <span className="font-mono text-[9px] opacity-70 tabular-nums">{code}</span>
                    <span className="truncate max-w-full">
                      {label}
                      {hasPrompt ? ' ·' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-Slot Plate Bindings Grid (1 focused plate on mobile, 2x2 grid on sm+) */}
          <div className="border-t border-[#E5E0D8] dark:border-stone-800 grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E5E0D8] dark:bg-stone-800">
            {STUDIO_PLATE_SLOTS.map(({ slot, label, code }) => {
              const binding =
                bindings.find((b) => b.slot === slot) || {
                  slot,
                  label,
                  includeSubject: false,
                  treatmentMode: 'inherit' as const,
                };
              const slotSubjects = resolvedSubjectsBySlot[slot];
              const activeSlotSubjects = binding.includeSubject ? slotSubjects : [];
              const boundKeySet = new Set(
                activeSlotSubjects.map((s) => getDollSubjectBindingKey(s))
              );
              const verifiedSlotThumbs = activeSlotSubjects.filter(
                (s) => s.isVerifiedImageBound && Boolean(s.conditioningImageUrl)
              );

              const promptMode = binding.promptMode || 'direct';
              const isCastOpen = openCastSlot === slot;
              const isStyleOpen = openStyleSlot === slot;

              const treatmentSelectValue =
                binding.treatmentMode === 'none'
                  ? '__none__'
                  : binding.treatmentMode === 'override' && binding.treatmentRecipeId
                  ? binding.treatmentRecipeId
                  : '__inherit__';

              const selectedWardrobeMissing =
                Boolean(binding.wardrobeCueId) &&
                !wardrobeCues.some((c) => c.id === binding.wardrobeCueId);

              const styleSummaryParts: string[] = [];
              if (binding.treatmentMode === 'none') {
                styleSummaryParts.push('Raw');
              } else if (binding.treatmentMode === 'override' && binding.treatmentLabel) {
                styleSummaryParts.push(binding.treatmentLabel);
              }
              if (binding.wardrobeLabel) {
                styleSummaryParts.push(binding.wardrobeLabel);
              }

              return (
                <div
                  key={slot}
                  data-testid={`studio-plate-slot-${slot}`}
                  className={`${
                    activeMobileSlot === slot ? 'block' : 'hidden sm:block'
                  } p-3.5 bg-white dark:bg-[#141413] space-y-3`}
                >
                  {/* Slot Header: Title + Prompt Mode Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] tabular-nums text-[#6E6A63] dark:text-stone-400 shrink-0">
                        {code}
                      </span>
                      <span className="font-serif italic text-[15px] leading-tight text-[#141413] dark:text-stone-100 truncate">
                        {label}
                      </span>
                    </div>

                    <div
                      className="inline-flex items-center p-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.06] shrink-0"
                      role="group"
                      aria-label={`${label} prompt mode`}
                    >
                      <button
                        type="button"
                        data-testid={`studio-plate-prompt-mode-direct-${slot}`}
                        onClick={() => onUpdateSlot(slot, { promptMode: 'direct' })}
                        className={`px-2 py-1 rounded text-[10px] font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          promptMode === 'direct'
                            ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                            : 'text-[#6E6A63] dark:text-stone-400 hover:text-[#141413]'
                        }`}
                        title="Use this text directly as the plate's image generation prompt"
                      >
                        Direct Prompt
                      </button>
                      <button
                        type="button"
                        data-testid={`studio-plate-prompt-mode-seed-${slot}`}
                        onClick={() => onUpdateSlot(slot, { promptMode: 'oracle_seed' })}
                        className={`px-2 py-1 rounded text-[10px] font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          promptMode === 'oracle_seed'
                            ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white shadow-xs'
                            : 'text-[#6E6A63] dark:text-stone-400 hover:text-[#141413]'
                        }`}
                        title="Let the oracle weave this prompt with poetic editorial imagery"
                      >
                        Oracle Seed
                      </button>
                    </div>
                  </div>

                  {/* Primary Pre-Generation Image Prompt Input + Original Preview & Autocomplete */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`${instanceId}-plate-prompt-${slot}`}
                        className="block font-sans text-[11px] font-medium text-[#524E48] dark:text-stone-300"
                      >
                        Image Generation Prompt
                      </label>
                      <button
                        type="button"
                        data-testid={`studio-plate-suggest-toggle-${slot}`}
                        aria-expanded={openSuggestSlot === slot}
                        onClick={() =>
                          setOpenSuggestSlot((prev) => (prev === slot ? null : slot))
                        }
                        className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] dark:text-emerald-400 hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
                      >
                        {openSuggestSlot === slot ? 'Hide cues' : 'Autocomplete'}
                      </button>
                    </div>
                    <textarea
                      id={`${instanceId}-plate-prompt-${slot}`}
                      data-testid={`studio-plate-image-prompt-${slot}`}
                      rows={2}
                      value={binding.imagePrompt || ''}
                      onFocus={() => setOpenSuggestSlot(slot)}
                      onChange={(e) => onUpdateSlot(slot, { imagePrompt: e.target.value })}
                      placeholder={
                        binding.referenceImageUrl
                          ? promptMode === 'direct'
                            ? `Describe how to reference or reinterpret the uploaded image for ${label}…`
                            : `Describe how the oracle should draw from the uploaded reference for ${label}…`
                          : promptMode === 'direct'
                          ? `Describe the exact image to generate for ${label} (or fill the original below)…`
                          : `Optional visual seed to blend with the oracle for ${label}…`
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 font-serif text-[13px] leading-snug text-[#141413] dark:text-stone-100 placeholder:text-[#969188] focus:outline-none focus:border-[#109E6C]"
                    />

                    {/* Original Oracle Prompt Preview when empty — inspect & adopt before render */}
                    {!binding.imagePrompt?.trim() && originalOraclePromptBySlot[slot] && (
                      <div
                        data-testid={`studio-plate-original-preview-${slot}`}
                        className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pt-1.5 border-t border-dashed border-[#D8D3CA] dark:border-stone-800"
                      >
                        <p className="font-serif italic text-[12px] leading-snug text-[#6E6A63] dark:text-stone-400 line-clamp-2 flex-1 min-w-0">
                          <span className="not-italic font-mono text-[9px] uppercase tracking-[0.12em] text-[#524E48] dark:text-stone-300 mr-1.5">
                            Original:
                          </span>
                          “{originalOraclePromptBySlot[slot]}”
                        </p>
                        <button
                          type="button"
                          data-testid={`studio-plate-use-original-${slot}`}
                          onClick={() => {
                            onUpdateSlot(slot, {
                              imagePrompt: originalOraclePromptBySlot[slot],
                              promptMode: binding.promptMode || 'direct',
                            });
                            setOpenSuggestSlot(slot);
                          }}
                          className="min-h-[30px] sm:min-h-[24px] px-2 rounded border border-[#109E6C]/45 bg-[#E6F7F0]/60 dark:bg-emerald-950/35 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#0D7A53] dark:text-emerald-300 hover:border-[#0D7A53] cursor-pointer whitespace-nowrap shrink-0 self-start"
                        >
                          Use &amp; Tailor
                        </button>
                      </div>
                    )}

                    {/* Contextual Autocomplete Cues (Tailor subject/type, framing, materiality, bindings) */}
                    {openSuggestSlot === slot && (() => {
                      const suggestions = buildPreGenAutocompleteSuggestions(
                        {
                          slot,
                          binding,
                          draftText,
                          draftTitle,
                          selectedTone,
                          activeTreatment,
                          dollBinding,
                          tailorCalibration,
                        },
                        binding.imagePrompt || ''
                      );
                      if (suggestions.length === 0) return null;
                      return (
                        <div
                          data-testid={`studio-plate-autocomplete-${slot}`}
                          className="flex flex-wrap items-center gap-1 pt-1"
                        >
                          {suggestions.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleAppendSuggestion(slot, item.snippet)}
                              title={`Append: ${item.snippet}`}
                              className="px-2 py-1 rounded border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-zinc-900 hover:border-[#0D7A53] font-sans text-[10.5px] text-[#3E3B36] dark:text-stone-300 hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              + {item.label}
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Compact Action Row: Reference Image Upload + Passport Cast Picker + Style Toggle */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`studio-plate-ref-image-btn-${slot}`}
                      disabled={uploadingRefSlot === slot}
                      onClick={() => handleOpenPlateRefUpload(slot)}
                      title={
                        binding.referenceImageUrl
                          ? `Replace reference image (${binding.referenceImageName || 'uploaded'})`
                          : `Upload a reference image for ${label}'s prompt`
                      }
                      className={`min-h-[38px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                        binding.referenceImageUrl
                          ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                          : 'border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[#524E48] dark:text-stone-300 hover:border-[#109E6C] hover:text-[#141413] dark:hover:text-stone-100'
                      }`}
                    >
                      {uploadingRefSlot === slot ? (
                        <Loader2 size={12} className="animate-spin shrink-0" aria-hidden="true" />
                      ) : binding.referenceImageUrl ? (
                        <img
                          src={binding.referenceImageUrl}
                          alt={binding.referenceImageName || `${label} reference`}
                          className="w-4 h-4 rounded-sm object-cover border border-[#109E6C]/40 shrink-0"
                        />
                      ) : (
                        <ImagePlus size={12} aria-hidden="true" />
                      )}
                      <span>
                        {uploadingRefSlot === slot
                          ? 'Loading…'
                          : binding.referenceImageUrl
                          ? 'Swap Ref Image'
                          : 'Ref Image'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid={`studio-plate-subject-toggle-${slot}`}
                      aria-expanded={isCastOpen}
                      onClick={() => setOpenCastSlot(isCastOpen ? null : slot)}
                      className={`min-h-[38px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isCastOpen
                          ? 'border-[#141413] bg-[#141413] text-white dark:border-stone-100 dark:bg-stone-100 dark:text-[#141413]'
                          : binding.includeSubject && activeSlotSubjects.length > 0
                          ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                          : 'border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[#524E48] dark:text-stone-300 hover:border-[#109E6C]'
                      }`}
                    >
                      {verifiedSlotThumbs.length > 0 ? (
                        <span className="inline-flex items-center -space-x-1">
                          {verifiedSlotThumbs.slice(0, 2).map((ref) => (
                            <img
                              key={getDollSubjectBindingKey(ref)}
                              src={ref.conditioningImageUrl}
                              alt={ref.dollName}
                              referrerPolicy="no-referrer"
                              className="w-4 h-4 rounded-full object-cover object-top ring-1 ring-white dark:ring-[#141413]"
                            />
                          ))}
                        </span>
                      ) : (
                        <UserCheck size={12} aria-hidden="true" />
                      )}
                      <span>
                        {binding.includeSubject && activeSlotSubjects.length > 0
                          ? activeSlotSubjects.length === 1
                            ? activeSlotSubjects[0].dollName
                            : `${activeSlotSubjects.length} Dolls`
                          : 'Add Doll Cast'}
                      </span>
                      <ChevronDown
                        size={11}
                        className={`transition-transform ${isCastOpen ? 'rotate-180' : ''}`}
                      />
                    </button>

                    <button
                      type="button"
                      data-testid={`studio-plate-style-toggle-${slot}`}
                      aria-expanded={isStyleOpen}
                      onClick={() => setOpenStyleSlot(isStyleOpen ? null : slot)}
                      className={`min-h-[38px] sm:min-h-[30px] px-2.5 inline-flex items-center gap-1.5 rounded-md border text-[11px] font-sans font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isStyleOpen
                          ? 'border-[#141413] bg-[#141413] text-white dark:border-stone-100 dark:bg-stone-100 dark:text-[#141413]'
                          : styleSummaryParts.length > 0 || binding.sceneNote?.trim()
                          ? 'border-[#109E6C]/60 bg-[#FAF8F5] dark:bg-stone-900 text-[#141413] dark:text-stone-100'
                          : 'border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900 text-[#524E48] dark:text-stone-300 hover:border-[#109E6C]'
                      }`}
                    >
                      <span className="truncate max-w-[160px]">
                        {styleSummaryParts.length > 0
                          ? styleSummaryParts.join(' · ')
                          : 'Look, Wardrobe & Scene'}
                      </span>
                      <ChevronDown
                        size={11}
                        className={`transition-transform ${isStyleOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>

                  {refUploadError?.slot === slot && (
                    <p
                      role="alert"
                      className="text-[11px] font-sans text-rose-700 dark:text-rose-400"
                    >
                      {refUploadError.message}
                    </p>
                  )}

                  {/* Uploaded Reference Image Preview Card for This Plate */}
                  {binding.referenceImageUrl && (
                    <div
                      data-testid={`studio-plate-ref-preview-${slot}`}
                      className="flex items-center gap-2.5 p-2 rounded-lg border border-[#109E6C]/35 bg-[#FAF8F5] dark:bg-stone-900/90"
                    >
                      <img
                        src={binding.referenceImageUrl}
                        alt={binding.referenceImageName || `${label} reference image`}
                        className="w-10 h-10 rounded-md object-cover border border-black/10 dark:border-white/10 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-sans font-medium text-[#141413] dark:text-stone-100 truncate">
                          {binding.referenceImageName || 'Uploaded reference image'}
                        </p>
                        <p className="font-mono text-[9.5px] tracking-[0.06em] text-[#0D7A53] dark:text-emerald-400 truncate">
                          {passportSyncBySlot[slot]?.message
                            ? passportSyncBySlot[slot]?.message
                            : 'Prompt visual reference · private to this plate'}
                        </p>
                      </div>
                      {onAutoAddPlateRefToPassport &&
                        passportSyncBySlot[slot]?.status !== 'saved' &&
                        passportSyncBySlot[slot]?.status !== 'saving' && (
                          <button
                            type="button"
                            data-testid={`studio-plate-ref-add-passport-${slot}`}
                            onClick={() =>
                              void handleManualAddRefToPassport(
                                slot,
                                binding.referenceImageUrl!,
                                binding.referenceImageName || `${label} Reference`
                              )
                            }
                            className="min-h-[32px] px-2 inline-flex items-center gap-1 rounded-md border border-[#109E6C]/50 bg-white dark:bg-[#141413] font-sans text-[10.5px] font-medium text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <UserPlus size={11} aria-hidden="true" />
                            <span>Add to Passport</span>
                          </button>
                        )}
                      <button
                        type="button"
                        data-testid={`studio-plate-ref-remove-${slot}`}
                        onClick={() => {
                          setPassportSyncBySlot((prev) => {
                            const next = { ...prev };
                            delete next[slot];
                            return next;
                          });
                          onUpdateSlot(slot, {
                            referenceImageUrl: undefined,
                            referenceImageName: undefined,
                          });
                        }}
                        aria-label={`Remove reference image from ${label}`}
                        title="Remove reference image"
                        className="p-1.5 rounded-md text-[#6E6A63] hover:text-rose-600 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {/* Active Bound Dolls Quiet Inline Summary (when cast picker is closed) */}
                  {!isCastOpen && activeSlotSubjects.length > 0 && (
                    <div
                      data-testid={`studio-plate-subject-list-${slot}`}
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      {activeSlotSubjects.map((ref) => {
                        const key = getDollSubjectBindingKey(ref);
                        const displayName = formatDollSubjectDisplayName(ref);
                        return (
                          <span
                            key={key}
                            data-testid={`studio-plate-subject-chip-${slot}-${ref.dollId}`}
                            className="inline-flex items-center gap-1 max-w-full pl-1 pr-1 py-0.5 rounded-md border border-[#109E6C]/30 bg-[#FAF8F5] dark:bg-stone-900 text-[10.5px] font-sans text-[#141413] dark:text-stone-100"
                          >
                            {ref.isVerifiedImageBound && ref.conditioningImageUrl ? (
                              <img
                                src={ref.conditioningImageUrl}
                                alt={displayName}
                                referrerPolicy="no-referrer"
                                className="w-3.5 h-3.5 rounded-sm object-cover object-top shrink-0"
                              />
                            ) : (
                              <UserCheck size={10} className="text-[#6E6A63] shrink-0" />
                            )}
                            <span className="truncate max-w-[130px]">{displayName}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSubjectFromSlot(slot, key)}
                              aria-label={`Remove ${displayName} from ${label}`}
                              className="p-0.5 text-[#6E6A63] hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              <X size={10} aria-hidden="true" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Progressive-Disclosure Passport Character Checklist (clean 44px touch targets, never blocks mobile!) */}
                  {isCastOpen && (
                    <div
                      data-testid={`studio-plate-cast-panel-${slot}`}
                      className="rounded-lg border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900/90 p-2.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-sans font-semibold text-[#141413] dark:text-stone-100">
                          Passport Characters for {label}
                        </span>
                        <div className="flex items-center gap-2">
                          {activeSlotSubjects.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSlot(slot, buildPlateBindingSubjectPatch([], false))
                              }
                              className="text-[11px] font-sans text-[#6E6A63] hover:text-rose-600 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setOpenCastSlot(null)}
                            className="text-[11px] font-sans font-medium text-[#0D7A53] dark:text-emerald-400 cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>

                      {passportOptions.length === 0 && !dollBinding ? (
                        <div className="py-2 text-xs text-[#6E6A63] dark:text-stone-400 space-y-2">
                          <p>No Doll Passport characters saved yet.</p>
                          {onUploadConditioningPortrait && (
                            <button
                              type="button"
                              onClick={() => portraitInputRef.current?.click()}
                              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-xs font-sans text-[#141413] dark:text-stone-100 cursor-pointer"
                            >
                              <Upload size={12} />
                              <span>Upload Portrait</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="max-h-48 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.06] rounded-md border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141413]">
                          {dollBinding?.dollId === 'custom_passport_portrait' && (
                            <button
                              type="button"
                              onClick={() => handleToggleSubjectOnSlot(slot, '__uploaded__')}
                              className="w-full min-h-[44px] px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#FAF8F5] dark:hover:bg-stone-900 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {dollBinding.conditioningImageUrl ? (
                                  <img
                                    src={dollBinding.conditioningImageUrl}
                                    alt={dollBinding.dollName}
                                    referrerPolicy="no-referrer"
                                    className="w-7 h-7 rounded-md object-cover object-top shrink-0 border border-[#109E6C]/40"
                                  />
                                ) : (
                                  <UserCheck size={14} className="text-[#6E6A63] shrink-0" />
                                )}
                                <span className="text-xs font-sans text-[#141413] dark:text-stone-100 truncate">
                                  {dollBinding.dollName} (Uploaded Portrait)
                                </span>
                              </div>
                              <span
                                className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 ${
                                  boundKeySet.has('custom_passport_portrait')
                                    ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                                    : 'border-[#D8D3CA] dark:border-stone-700'
                                }`}
                              >
                                {boundKeySet.has('custom_passport_portrait') && <Check size={12} />}
                              </span>
                            </button>
                          )}
                          {passportOptions.map((opt) => {
                            const isBound = boundKeySet.has(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                data-testid={`studio-plate-cast-option-${slot}-${opt.value}`}
                                onClick={() => handleToggleSubjectOnSlot(slot, opt.value)}
                                className="w-full min-h-[44px] px-2.5 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#FAF8F5] dark:hover:bg-stone-900 transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {opt.previewUrl ? (
                                    <img
                                      src={opt.previewUrl}
                                      alt={opt.shortLabel}
                                      referrerPolicy="no-referrer"
                                      className="w-7 h-7 rounded-md object-cover object-top shrink-0 border border-black/10"
                                    />
                                  ) : (
                                    <span className="w-7 h-7 rounded-md bg-[#FAF8F5] dark:bg-stone-800 flex items-center justify-center text-[#6E6A63] shrink-0">
                                      <UserCheck size={13} />
                                    </span>
                                  )}
                                  <span className="text-xs font-sans text-[#141413] dark:text-stone-100 truncate">
                                    {opt.shortLabel}
                                  </span>
                                  {opt.previewUrl && (
                                    <ShieldCheck
                                      size={11}
                                      className="text-[#0D7A53] dark:text-emerald-400 shrink-0"
                                      aria-hidden="true"
                                    />
                                  )}
                                </div>
                                <span
                                  className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 ${
                                    isBound
                                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                                      : 'border-[#D8D3CA] dark:border-stone-700'
                                  }`}
                                >
                                  {isBound && <Check size={12} />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Progressive-Disclosure Look, Wardrobe & Scene Controls */}
                  {isStyleOpen && (
                    <div
                      data-testid={`studio-plate-style-panel-${slot}`}
                      className="rounded-lg border border-[#D8D3CA] dark:border-stone-700 bg-[#FAF8F5] dark:bg-stone-900/90 p-2.5 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label
                            htmlFor={`${instanceId}-plate-treatment-${slot}`}
                            className="block font-mono text-[9.5px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400"
                          >
                            Treatment
                          </label>
                          <select
                            id={`${instanceId}-plate-treatment-${slot}`}
                            data-testid={`studio-plate-treatment-${slot}`}
                            value={treatmentSelectValue}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__inherit__') {
                                onUpdateSlot(slot, {
                                  treatmentMode: 'inherit',
                                  treatmentRecipeId: activeTreatment?.id,
                                  treatmentLabel: activeTreatment?.name,
                                });
                              } else if (val === '__none__') {
                                onUpdateSlot(slot, {
                                  treatmentMode: 'none',
                                  treatmentRecipeId: undefined,
                                  treatmentLabel: undefined,
                                });
                              } else {
                                const matched = availableTreatments.find((t) => t.id === val);
                                onUpdateSlot(slot, {
                                  treatmentMode: 'override',
                                  treatmentRecipeId: val,
                                  treatmentLabel: matched?.name || val,
                                });
                              }
                            }}
                            className="w-full h-9 sm:h-8 px-2 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-xs sm:text-[11px] font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                          >
                            <option value="__inherit__">
                              Inherit Studio{activeTreatment ? ` (${activeTreatment.name})` : ''}
                            </option>
                            <option value="__none__">Raw · No Treatment</option>
                            {availableTreatments.slice(0, 16).map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                                {t.catalogueCode ? ` · ${t.catalogueCode}` : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor={`${instanceId}-plate-wardrobe-${slot}`}
                            className="block font-mono text-[9.5px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400"
                          >
                            Wardrobe
                          </label>
                          <select
                            id={`${instanceId}-plate-wardrobe-${slot}`}
                            data-testid={`studio-plate-wardrobe-${slot}`}
                            value={binding.wardrobeCueId || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              const matched = wardrobeCues.find((c) => c.id === val);
                              onUpdateSlot(slot, {
                                wardrobeCueId: matched?.id,
                                wardrobeLabel: matched?.label,
                              });
                            }}
                            className="w-full h-9 sm:h-8 px-2 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-xs sm:text-[11px] font-sans text-[#141413] dark:text-stone-100 focus:outline-none focus:border-[#109E6C]"
                          >
                            <option value="">
                              {wardrobeCues.length > 0
                                ? 'No wardrobe cue'
                                : 'No wardrobe cue (none saved yet)'}
                            </option>
                            {selectedWardrobeMissing && binding.wardrobeCueId && (
                              <option value={binding.wardrobeCueId}>
                                {binding.wardrobeLabel || binding.wardrobeCueId}
                              </option>
                            )}
                            {wardrobeCues.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`${instanceId}-plate-scene-${slot}`}
                          className="block font-mono text-[9.5px] tracking-[0.1em] text-[#6E6A63] dark:text-stone-400"
                        >
                          Scene &amp; Framing Note
                        </label>
                        <input
                          id={`${instanceId}-plate-scene-${slot}`}
                          data-testid={`studio-plate-scene-${slot}`}
                          type="text"
                          value={binding.sceneNote || ''}
                          onChange={(e) => onUpdateSlot(slot, { sceneNote: e.target.value })}
                          placeholder={`Optional framing or lighting note for ${label}…`}
                          className="w-full h-9 sm:h-8 px-2.5 rounded-md border border-[#D8D3CA] dark:border-stone-700 bg-white dark:bg-[#141413] text-xs sm:text-[11px] font-sans text-[#141413] dark:text-stone-100 placeholder:text-[#969188] focus:outline-none focus:border-[#109E6C]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
