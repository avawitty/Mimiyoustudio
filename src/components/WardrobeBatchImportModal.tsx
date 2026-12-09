import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Globe,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Plus,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  WardrobeCapsule,
  WardrobeCategory,
  WardrobeItem,
  WardrobeOwnershipStatus,
} from '../types';
import { formatStarTag } from '../utils/starTagLedger';
import { getCategoryPlaceholder } from '../utils/wardrobeDefaults';
import {
  applySharedDefaultsToDrafts,
  buildBatchCapsuleFromItems,
  buildBatchWardrobeItems,
  createBatchDraftFromImage,
  createBatchDraftFromLinkItem,
  createBlankBatchDraft,
  CURATED_WARDROBE_TAGS,
  isSupportedImageFile,
  mergeUniqueTags,
  parseAestheticTagsInput,
  prepareBatchImageFile,
  WARDROBE_IMPORT_CATEGORIES,
  WARDROBE_IMPORT_STATUSES,
  type BatchSharedDefaults,
  type BatchWardrobeDraft,
} from '../utils/wardrobeBatchImport';
import {
  parseExternalAffiliateLink,
  sanitizeExternalHttpUrl,
  type ExtractedWardrobeLinkItem,
  type WardrobeLinkImportMode,
} from '../utils/wardrobeLinkImport';
import { importWardrobeFromUrl } from '../services/geminiService';

export interface WardrobeBatchSeedPayload {
  items: ExtractedWardrobeLinkItem[];
  collectionTitle?: string;
  sourceUrl?: string;
  affiliateUrl?: string;
}

export interface WardrobeBatchImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingItemCount: number;
  ownerUid: string;
  initialSeed?: WardrobeBatchSeedPayload | null;
  onConsumeInitialSeed?: () => void;
  onCommitBatch: (
    newItems: WardrobeItem[],
    optionalCapsule?: WardrobeCapsule
  ) => Promise<void>;
}

const INITIAL_SHARED_DEFAULTS: BatchSharedDefaults = {
  category: 'Outerwear',
  status: 'owned',
  brandOrMaker: '',
  season: '',
  color: '',
  materials: '',
  provenance: '',
  sourceUrl: '',
  affiliateUrl: '',
  tags: [],
};

function formatByteSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const WardrobeBatchImportModal: React.FC<WardrobeBatchImportModalProps> = ({
  isOpen,
  onClose,
  existingItemCount,
  ownerUid,
  initialSeed = null,
  onConsumeInitialSeed,
  onCommitBatch,
}) => {
  const [defaults, setDefaults] = useState<BatchSharedDefaults>(INITIAL_SHARED_DEFAULTS);
  const [autoSyncSelected, setAutoSyncSelected] = useState(true);
  const [sharedTagInput, setSharedTagInput] = useState('');
  const [drafts, setDrafts] = useState<BatchWardrobeDraft[]>([]);
  const [itemTagInputs, setItemTagInputs] = useState<Record<string, string>>({});
  const [createCapsule, setCreateCapsule] = useState(false);
  const [capsuleTitle, setCapsuleTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isReadingFiles, setIsReadingFiles] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [ingestWarnings, setIngestWarnings] = useState<string[]>([]);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Link & Collection Import State
  const [linkImportInput, setLinkImportInput] = useState('');
  const [linkImportMode, setLinkImportMode] = useState<WardrobeLinkImportMode>('auto');
  const [isFetchingLinks, setIsFetchingLinks] = useState(false);
  const [linkImportFeedback, setLinkImportFeedback] = useState<string | null>(null);
  const [linkImportError, setLinkImportError] = useState<string | null>(null);

  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const replacingDraftIdRef = useRef<string | null>(null);
  const linkTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isImporting, onClose]);

  // Consume external collection handoff from Add Garment modal
  useEffect(() => {
    if (!isOpen || !initialSeed || !initialSeed.items.length) return;
    const nextDefaults: BatchSharedDefaults = {
      ...defaults,
      sourceUrl: defaults.sourceUrl || initialSeed.sourceUrl || '',
      affiliateUrl: defaults.affiliateUrl || initialSeed.affiliateUrl || '',
    };
    if (initialSeed.sourceUrl || initialSeed.affiliateUrl) {
      setDefaults(nextDefaults);
    }
    const staged = initialSeed.items.map((item) =>
      createBatchDraftFromLinkItem({
        item,
        defaults: nextDefaults,
        collectionSourceUrl: initialSeed.sourceUrl,
      })
    );
    setDrafts((prev) => [...prev, ...staged]);
    if (initialSeed.collectionTitle && !capsuleTitle.trim()) {
      setCreateCapsule(true);
      setCapsuleTitle(initialSeed.collectionTitle);
    }
    setLinkImportFeedback(
      `Staged ${staged.length} garment${staged.length === 1 ? '' : 's'} from link.`
    );
    onConsumeInitialSeed?.();
  }, [isOpen, initialSeed]);

  const selectedCount = useMemo(
    () => drafts.filter((d) => d.selected).length,
    [drafts]
  );

  const totalBytes = useMemo(
    () => drafts.reduce((sum, d) => sum + (d.byteSize || 0), 0),
    [drafts]
  );

  const allSelected = drafts.length > 0 && selectedCount === drafts.length;

  const parsedSharedSource = useMemo(
    () => parseExternalAffiliateLink(defaults.sourceUrl),
    [defaults.sourceUrl]
  );

  if (!isOpen) return null;

  /**
   * Updates a shared default field and automatically propagates the change to all
   * currently selected garments when autoSyncSelected is active.
   */
  const updateSharedField = <K extends Exclude<keyof BatchSharedDefaults, 'tags'>>(
    field: K,
    nextValue: BatchSharedDefaults[K]
  ) => {
    const prevValue = defaults[field];
    setDefaults((prev) => ({ ...prev, [field]: nextValue }));
    if (!autoSyncSelected || drafts.length === 0) return;

    setDrafts((prev) =>
      prev.map((draft) => {
        if (!draft.selected) return draft;
        if (field === 'category') {
          return { ...draft, category: nextValue as WardrobeCategory };
        }
        if (field === 'status') {
          return { ...draft, status: nextValue as WardrobeOwnershipStatus };
        }
        const currentVal = String(draft[field as keyof BatchWardrobeDraft] ?? '');
        const prevStr = String(prevValue ?? '');
        const nextStr = String(nextValue ?? '');
        // Propagate to selected rows that are empty or currently tracking the shared default
        const shouldPropagate =
          currentVal.trim() === '' || currentVal === prevStr || field === 'affiliateUrl';
        if (!shouldPropagate) return draft;
        if (field === 'materials') {
          return { ...draft, materials: nextStr, fiber: nextStr };
        }
        return { ...draft, [field]: nextStr };
      })
    );
  };

  const commitSharedTagInput = () => {
    const parsed = parseAestheticTagsInput(sharedTagInput);
    if (parsed.length === 0) return;
    setDefaults((prev) => ({
      ...prev,
      tags: mergeUniqueTags(prev.tags, parsed),
    }));
    if (autoSyncSelected) {
      setDrafts((prev) =>
        prev.map((draft) =>
          draft.selected ? { ...draft, tags: mergeUniqueTags(draft.tags, parsed) } : draft
        )
      );
    }
    setSharedTagInput('');
  };

  const toggleCuratedSharedTag = (tag: string) => {
    const exists = defaults.tags.some((t) => t.toLowerCase() === tag.toLowerCase());
    setDefaults((prev) => ({
      ...prev,
      tags: exists
        ? prev.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
        : mergeUniqueTags(prev.tags, [tag]),
    }));
    if (autoSyncSelected) {
      setDrafts((prev) =>
        prev.map((draft) => {
          if (!draft.selected) return draft;
          return {
            ...draft,
            tags: exists
              ? draft.tags.filter((t) => t.toLowerCase() !== tag.toLowerCase())
              : mergeUniqueTags(draft.tags, [tag]),
          };
        })
      );
    }
  };

  const handleImportLinks = async () => {
    const rawLines = linkImportInput
      .split(/[\n\r]+/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawLines.length === 0 || isFetchingLinks || isImporting) return;

    const validParsedLinks = rawLines
      .map((raw) => ({ raw, parsed: parseExternalAffiliateLink(raw) }))
      .filter((entry): entry is { raw: string; parsed: NonNullable<ReturnType<typeof parseExternalAffiliateLink>> } =>
        Boolean(entry.parsed)
      );

    if (validParsedLinks.length === 0) {
      setLinkImportError('Enter at least one valid public https:// product or collection URL.');
      return;
    }

    setIsFetchingLinks(true);
    setLinkImportError(null);
    setLinkImportFeedback(null);
    setSubmitError(null);

    const activeDefaults: BatchSharedDefaults = sharedTagInput.trim()
      ? {
          ...defaults,
          tags: mergeUniqueTags(defaults.tags, parseAestheticTagsInput(sharedTagInput)),
        }
      : defaults;

    const nextDrafts: BatchWardrobeDraft[] = [];
    const warnings: string[] = [];
    let detectedCollectionTitle: string | undefined;
    let detectedSharedSourceUrl: string | undefined;
    let detectedSharedAffiliateUrl: string | undefined;

    for (const { raw, parsed } of validParsedLinks.slice(0, 10)) {
      try {
        const res = await importWardrobeFromUrl(parsed.fetchUrl, {
          mode: validParsedLinks.length > 1 && linkImportMode === 'auto' ? 'single' : linkImportMode,
          maxItems: validParsedLinks.length > 1 ? 8 : 20,
        });

        if (res.collectionTitle && !detectedCollectionTitle) {
          detectedCollectionTitle = res.collectionTitle;
        }
        if (!detectedSharedSourceUrl) {
          detectedSharedSourceUrl = parsed.canonicalSourceUrl;
        }
        if (parsed.affiliateUrl && !detectedSharedAffiliateUrl) {
          detectedSharedAffiliateUrl = parsed.affiliateUrl;
        }

        for (const extracted of res.items || []) {
          const itemWithAffiliate: ExtractedWardrobeLinkItem = {
            ...extracted,
            sourceUrl: extracted.sourceUrl || parsed.canonicalSourceUrl,
            affiliateUrl:
              extracted.affiliateUrl || parsed.affiliateUrl || activeDefaults.affiliateUrl || undefined,
          };
          nextDrafts.push(
            createBatchDraftFromLinkItem({
              item: itemWithAffiliate,
              defaults: {
                ...activeDefaults,
                sourceUrl: activeDefaults.sourceUrl || parsed.canonicalSourceUrl,
                affiliateUrl: activeDefaults.affiliateUrl || parsed.affiliateUrl || '',
              },
              collectionSourceUrl: parsed.canonicalSourceUrl,
            })
          );
        }
      } catch (err: any) {
        warnings.push(`${raw}: ${err?.message || 'Could not extract items from link.'}`);
      }
    }

    if (nextDrafts.length > 0) {
      setDrafts((prev) => [...prev, ...nextDrafts]);
      setDefaults((prev) => ({
        ...prev,
        sourceUrl: prev.sourceUrl || detectedSharedSourceUrl || '',
        affiliateUrl: prev.affiliateUrl || detectedSharedAffiliateUrl || '',
      }));
      if (detectedCollectionTitle && nextDrafts.length > 1 && !capsuleTitle.trim()) {
        setCreateCapsule(true);
        setCapsuleTitle(detectedCollectionTitle);
      }
      setLinkImportInput('');
      setLinkImportFeedback(
        `Staged ${nextDrafts.length} garment${nextDrafts.length === 1 ? '' : 's'}${
          detectedCollectionTitle ? ` from “${detectedCollectionTitle}”` : ''
        }.`
      );
    }

    if (warnings.length > 0) {
      if (nextDrafts.length === 0) {
        setLinkImportError(warnings[0]);
      } else {
        setIngestWarnings((prev) => [...prev, ...warnings]);
      }
    }

    setIsFetchingLinks(false);
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setIsReadingFiles(true);
    setIngestWarnings([]);
    setSubmitError(null);

    const warnings: string[] = [];
    const nextDrafts: BatchWardrobeDraft[] = [];

    const activeDefaults: BatchSharedDefaults = sharedTagInput.trim()
      ? {
          ...defaults,
          tags: mergeUniqueTags(defaults.tags, parseAestheticTagsInput(sharedTagInput)),
        }
      : defaults;

    for (const file of files) {
      const check = isSupportedImageFile(file);
      if (!check.ok) {
        warnings.push(`${file.name}: ${check.reason || 'Skipped unsupported file.'}`);
        continue;
      }
      try {
        const prepared = await prepareBatchImageFile(file);
        nextDrafts.push(
          createBatchDraftFromImage({
            fileName: file.name,
            dataUrl: prepared.dataUrl,
            mimeType: prepared.mimeType,
            byteSize: prepared.byteSize,
            defaults: activeDefaults,
          })
        );
      } catch (err: any) {
        warnings.push(`${file.name}: ${err?.message || 'Could not process image.'}`);
      }
    }

    if (nextDrafts.length > 0) {
      setDrafts((prev) => [...prev, ...nextDrafts]);
    }
    if (warnings.length > 0) {
      setIngestWarnings(warnings);
    }
    setIsReadingFiles(false);
  };

  const handleFilePickerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await ingestFiles(files);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isImporting) return;
    if (e.dataTransfer?.files?.length) {
      await ingestFiles(e.dataTransfer.files);
    }
  };

  const handleReplaceSinglePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replacingDraftIdRef.current;
    e.target.value = '';
    replacingDraftIdRef.current = null;
    if (!file || !targetId) return;

    try {
      const prepared = await prepareBatchImageFile(file);
      setDrafts((prev) =>
        prev.map((draft) =>
          draft.draftId === targetId
            ? {
                ...draft,
                assetDataUrl: prepared.dataUrl,
                remoteImageUrl: undefined,
                assetName: file.name,
                assetMimeType: prepared.mimeType,
                byteSize: prepared.byteSize,
                errorMessage: undefined,
              }
            : draft
        )
      );
    } catch (err: any) {
      setIngestWarnings([`${file.name}: ${err?.message || 'Could not replace photo.'}`]);
    }
  };

  const handleAddBlankRow = () => {
    setSubmitError(null);
    const activeDefaults: BatchSharedDefaults = sharedTagInput.trim()
      ? {
          ...defaults,
          tags: mergeUniqueTags(defaults.tags, parseAestheticTagsInput(sharedTagInput)),
        }
      : defaults;
    setDrafts((prev) => [
      ...prev,
      createBlankBatchDraft(activeDefaults, existingItemCount + prev.length + 1),
    ]);
  };

  const updateDraft = (draftId: string, patch: Partial<BatchWardrobeDraft>) => {
    setDrafts((prev) =>
      prev.map((draft) => (draft.draftId === draftId ? { ...draft, ...patch } : draft))
    );
  };

  const handleAddItemTag = (draftId: string) => {
    const raw = itemTagInputs[draftId] || '';
    const parsed = parseAestheticTagsInput(raw);
    if (parsed.length === 0) return;
    setDrafts((prev) =>
      prev.map((draft) =>
        draft.draftId === draftId
          ? { ...draft, tags: mergeUniqueTags(draft.tags, parsed) }
          : draft
      )
    );
    setItemTagInputs((prev) => ({ ...prev, [draftId]: '' }));
  };

  const handleRemoveItemTag = (draftId: string, tagToRemove: string) => {
    setDrafts((prev) =>
      prev.map((draft) =>
        draft.draftId === draftId
          ? {
              ...draft,
              tags: draft.tags.filter((t) => t.toLowerCase() !== tagToRemove.toLowerCase()),
            }
          : draft
      )
    );
  };

  const handleApplyDefaults = (scope: 'all' | 'selected') => {
    const effectiveDefaults: BatchSharedDefaults = sharedTagInput.trim()
      ? {
          ...defaults,
          tags: mergeUniqueTags(defaults.tags, parseAestheticTagsInput(sharedTagInput)),
        }
      : defaults;

    if (sharedTagInput.trim()) {
      setDefaults(effectiveDefaults);
      setSharedTagInput('');
    }

    const targetCount = scope === 'all' ? drafts.length : selectedCount;
    if (targetCount === 0) return;

    setDrafts((prev) =>
      applySharedDefaultsToDrafts(prev, effectiveDefaults, scope, {
        category: true,
        status: true,
        brandOrMaker: Boolean(effectiveDefaults.brandOrMaker.trim()),
        season: Boolean(effectiveDefaults.season.trim()),
        color: Boolean(effectiveDefaults.color.trim()),
        materials: Boolean(effectiveDefaults.materials.trim()),
        provenance: Boolean(effectiveDefaults.provenance.trim()),
        sourceUrl: Boolean(effectiveDefaults.sourceUrl.trim()),
        affiliateUrl: Boolean(effectiveDefaults.affiliateUrl.trim()),
        tags: effectiveDefaults.tags.length > 0,
      })
    );

    setApplyFeedback(
      `Applied shared category, status, links, fields, and tags to ${targetCount} garment${
        targetCount === 1 ? '' : 's'
      }.`
    );
  };

  const handleToggleSelectAll = () => {
    const nextValue = !allSelected;
    setDrafts((prev) => prev.map((d) => ({ ...d, selected: nextValue })));
  };

  const handleRemoveSelected = () => {
    setDrafts((prev) => prev.filter((d) => !d.selected));
    setApplyFeedback(null);
  };

  const handleCommitBatch = async () => {
    if (drafts.length === 0 || isImporting) return;

    const targetDrafts = selectedCount > 0 ? drafts.filter((d) => d.selected) : drafts;
    if (targetDrafts.length === 0) return;

    const extraSharedTags = parseAestheticTagsInput(sharedTagInput);
    const finalizedSharedTags = mergeUniqueTags(defaults.tags, extraSharedTags);

    setSubmitError(null);
    setApplyFeedback(null);
    setIsImporting(true);
    setImportProgress({ done: 0, total: targetDrafts.length });

    const targetIdSet = new Set(targetDrafts.map((d) => d.draftId));
    setDrafts((prev) =>
      prev.map((d) =>
        targetIdSet.has(d.draftId) ? { ...d, statusState: 'saving', errorMessage: undefined } : d
      )
    );

    try {
      const builtItems = buildBatchWardrobeItems({
        drafts: targetDrafts,
        existingCount: existingItemCount,
        ownerUid,
        sharedTags: finalizedSharedTags,
      });

      const optionalCapsule = createCapsule
        ? buildBatchCapsuleFromItems({
            title:
              capsuleTitle.trim() ||
              `Archive Batch · ${new Date().toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })}`,
            items: builtItems,
          })
        : undefined;

      await onCommitBatch(builtItems, optionalCapsule);

      setImportProgress({ done: targetDrafts.length, total: targetDrafts.length });
      setDrafts([]);
      setDefaults(INITIAL_SHARED_DEFAULTS);
      setSharedTagInput('');
      setItemTagInputs({});
      setCreateCapsule(false);
      setCapsuleTitle('');
      setLinkImportInput('');
      setLinkImportFeedback(null);
      setLinkImportError(null);
      setIngestWarnings([]);
      onClose();
    } catch (err: any) {
      const message =
        err?.message || 'Unable to save this batch right now. Your staged items are still here.';
      setSubmitError(message);
      setDrafts((prev) =>
        prev.map((d) =>
          targetIdSet.has(d.draftId)
            ? { ...d, statusState: 'error', errorMessage: 'Save interrupted — ready to retry' }
            : d
        )
      );
    } finally {
      setIsImporting(false);
      setImportProgress(null);
    }
  };

  const importTargetCount = selectedCount > 0 ? selectedCount : drafts.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wardrobe-batch-import-title"
      data-testid="wardrobe-batch-import-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isImporting) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
    >
      <div className="w-full max-w-6xl max-h-[92vh] bg-nous-surface text-nous-text border border-nous-border rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-5 sm:px-7 py-4 sm:py-5 border-b border-nous-border/70 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle tabular-nums">
              <span className="text-[#0D7A53] dark:text-emerald-400 font-medium">
                Wardrobe Archive Intake
              </span>
              <span aria-hidden="true">·</span>
              <span>Photos, Links &amp; Collections</span>
              {drafts.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-nous-text">
                    {drafts.length} staged
                    {totalBytes > 0 ? ` (${formatByteSize(totalBytes)})` : ''}
                  </span>
                </>
              )}
            </div>
            <h2
              id="wardrobe-batch-import-title"
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
            >
              Batch Import Garments
            </h2>
          </div>

          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            aria-label="Close batch import"
            className="min-h-[40px] min-w-[40px] rounded-xl border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text flex items-center justify-center cursor-pointer transition-colors shrink-0 disabled:opacity-40"
          >
            <X size={17} />
          </button>
        </header>

        {/* Hidden multi-file & single-row photo replacement inputs */}
        <input
          ref={multiFileInputRef}
          data-testid="wardrobe-batch-file-input"
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          onChange={handleFilePickerChange}
          className="hidden"
        />
        <input
          ref={replaceFileInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          onChange={handleReplaceSinglePhoto}
          className="hidden"
        />

        {/* Body: 2-Column Desktop Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* LEFT RAIL: Upload + Import from Link/Collection + Shared Batch Defaults */}
          <aside className="lg:col-span-4 min-w-0 border-b lg:border-b-0 lg:border-r border-nous-border/70 p-5 sm:p-6 space-y-5 overflow-y-auto bg-nous-base/35">
            {/* 01. Multi-Image Dropzone */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-nous-subtle">
                  01. Upload Garment Photos
                </span>
                <button
                  type="button"
                  data-testid="wardrobe-batch-add-blank-btn"
                  disabled={isImporting}
                  onClick={handleAddBlankRow}
                  className="font-sans text-xs font-medium text-nous-text underline underline-offset-4 hover:opacity-80 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  + Add blank row
                </button>
              </div>

              <div
                data-testid="wardrobe-batch-dropzone"
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isImporting) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => !isImporting && multiFileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isImporting) {
                    e.preventDefault();
                    multiFileInputRef.current?.click();
                  }
                }}
                className={`rounded-2xl border border-dashed p-4 text-center transition-colors cursor-pointer space-y-2 ${
                  isDragging
                    ? 'border-[#109E6C] bg-[#109E6C]/10'
                    : 'border-nous-border bg-nous-surface hover:border-nous-text/60'
                }`}
              >
                <div className="mx-auto w-9 h-9 rounded-xl bg-nous-base border border-nous-border flex items-center justify-center text-nous-text">
                  {isReadingFiles ? (
                    <Loader2 size={16} className="animate-spin text-[#109E6C]" />
                  ) : (
                    <Upload size={16} />
                  )}
                </div>
                <div className="space-y-0.5">
                  <p className="font-sans text-xs font-medium text-nous-text">
                    {isReadingFiles
                      ? 'Optimizing garment images…'
                      : 'Drop multiple garment photos here'}
                  </p>
                  <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                    Or click to select files. Metadata is inferred from filenames.
                  </p>
                </div>
              </div>
            </div>

            {/* 02. Import Item or Collection from Link */}
            <div className="pt-4 border-t border-nous-border/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-nous-subtle">
                  02. Import from Link or Collection
                </span>
                <select
                  aria-label="Link import mode"
                  data-testid="wardrobe-batch-link-mode"
                  value={linkImportMode}
                  onChange={(e) => setLinkImportMode(e.target.value as WardrobeLinkImportMode)}
                  className="px-2 py-1 rounded-lg bg-nous-surface border border-nous-border font-mono text-[10px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                >
                  <option value="auto">Auto-detect</option>
                  <option value="collection">Collection</option>
                  <option value="single">Single item</option>
                </select>
              </div>
              <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                Paste a product link, shop collection URL, affiliate link, or multiple links (one
                per line) to stage items automatically.
              </p>
              <textarea
                ref={linkTextareaRef}
                rows={2}
                data-testid="wardrobe-batch-link-input"
                value={linkImportInput}
                disabled={isFetchingLinks || isImporting}
                onChange={(e) => {
                  setLinkImportInput(e.target.value);
                  if (linkImportError) setLinkImportError(null);
                }}
                placeholder="https://store.com/collections/autumn-edit or product links (one per line)…"
                className="w-full min-w-0 px-3 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text placeholder:text-nous-subtle/80 focus:outline-none focus:border-[#109E6C] resize-y"
              />
              <button
                type="button"
                data-testid="wardrobe-batch-fetch-links-btn"
                disabled={!linkImportInput.trim() || isFetchingLinks || isImporting}
                onClick={handleImportLinks}
                className="w-full min-h-[36px] px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40 transition-colors"
              >
                {isFetchingLinks ? (
                  <Loader2 size={13} className="animate-spin text-[#109E6C]" />
                ) : (
                  <Globe size={13} />
                )}
                <span>
                  {isFetchingLinks ? 'Extracting garments from link…' : 'Fetch Item or Collection'}
                </span>
              </button>
              {linkImportFeedback && (
                <p
                  role="status"
                  data-testid="wardrobe-batch-link-feedback"
                  className="font-sans text-[11px] text-[#0D7A53] dark:text-emerald-400"
                >
                  {linkImportFeedback}
                </p>
              )}
              {linkImportError && (
                <p
                  role="alert"
                  className="font-sans text-[11px] text-rose-700 dark:text-rose-300"
                >
                  {linkImportError}
                </p>
              )}
            </div>

            {/* 03. Shared Batch Defaults & Tags */}
            <div className="pt-4 border-t border-nous-border/70 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <span className="font-mono text-[11px] text-nous-subtle block">
                    03. Shared Batch Tags &amp; Defaults
                  </span>
                  <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                    Inherited by new uploads &amp; links, and auto-synced across selected garments.
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="wardrobe-batch-autosync-checkbox"
                  checked={autoSyncSelected}
                  onChange={(e) => setAutoSyncSelected(e.target.checked)}
                  disabled={isImporting}
                  className="h-3.5 w-3.5 rounded border-nous-border accent-[#109E6C] cursor-pointer"
                />
                <span className="font-sans text-[11.5px] text-nous-text">
                  Auto-propagate edits &amp; tags to selected garments ({selectedCount})
                </span>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">Category</span>
                  <select
                    aria-label="Default category"
                    value={defaults.category}
                    onChange={(e) =>
                      updateSharedField('category', e.target.value as WardrobeCategory)
                    }
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  >
                    {WARDROBE_IMPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">Ownership</span>
                  <select
                    aria-label="Default ownership status"
                    value={defaults.status}
                    onChange={(e) =>
                      updateSharedField('status', e.target.value as WardrobeOwnershipStatus)
                    }
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  >
                    {WARDROBE_IMPORT_STATUSES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">
                    Brand / Maker
                  </span>
                  <input
                    type="text"
                    value={defaults.brandOrMaker}
                    onChange={(e) => updateSharedField('brandOrMaker', e.target.value)}
                    placeholder="e.g. Lemaire"
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </label>

                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">Season</span>
                  <input
                    type="text"
                    value={defaults.season}
                    onChange={(e) => updateSharedField('season', e.target.value)}
                    placeholder="e.g. AW 26"
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">Color</span>
                  <input
                    type="text"
                    value={defaults.color}
                    onChange={(e) => updateSharedField('color', e.target.value)}
                    placeholder="e.g. Espresso"
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </label>

                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">
                    Fiber / Material
                  </span>
                  <input
                    type="text"
                    value={defaults.materials}
                    onChange={(e) => updateSharedField('materials', e.target.value)}
                    placeholder="e.g. Dry wool"
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </label>
              </div>

              {/* Shared External Bound Reference & Affiliate Links */}
              <div className="space-y-2">
                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle flex items-center justify-between gap-2">
                    <span>Bound Reference / Source Link</span>
                    {parsedSharedSource && (
                      <span className="text-[#0D7A53] dark:text-emerald-400 truncate max-w-[140px]">
                        {parsedSharedSource.hostLabel}
                      </span>
                    )}
                  </span>
                  <input
                    type="url"
                    data-testid="wardrobe-batch-shared-source-url"
                    value={defaults.sourceUrl}
                    onChange={(e) => {
                      const raw = e.target.value;
                      updateSharedField('sourceUrl', raw);
                      const parsed = parseExternalAffiliateLink(raw);
                      if (parsed?.isAffiliate && !defaults.affiliateUrl.trim()) {
                        updateSharedField('affiliateUrl', parsed.originalUrl);
                      }
                    }}
                    placeholder="https://… (collection, lookbook, or archive source)"
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </label>

                <label className="block min-w-0 space-y-1">
                  <span className="font-mono text-[10px] text-nous-subtle block">
                    Affiliate / Shop Link
                  </span>
                  <input
                    type="url"
                    data-testid="wardrobe-batch-shared-affiliate-url"
                    value={defaults.affiliateUrl}
                    onChange={(e) => updateSharedField('affiliateUrl', e.target.value)}
                    placeholder="https://… (optional affiliate or retail URL)"
                    className="w-full min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                </label>
              </div>

              {/* Shared Archive Tags */}
              <div className="space-y-2">
                <label className="font-mono text-[10px] text-nous-subtle block">
                  Archive Tags (applied across batch)
                </label>
                <div className="flex gap-2 min-w-0">
                  <input
                    type="text"
                    data-testid="wardrobe-batch-shared-tags-input"
                    value={sharedTagInput}
                    onChange={(e) => setSharedTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        commitSharedTagInput();
                      }
                    }}
                    placeholder="Add tags separated by commas…"
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    onClick={commitSharedTagInput}
                    disabled={!sharedTagInput.trim()}
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>

                {/* Active Shared Tags (unboxed editorial text with remove affordance) */}
                {defaults.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 font-mono text-[11px] text-nous-text">
                    {defaults.tags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1">
                        <span className="text-[#0D7A53] dark:text-emerald-400">#{tag}</span>
                        <button
                          type="button"
                          onClick={() => toggleCuratedSharedTag(tag)}
                          aria-label={`Remove shared tag ${tag}`}
                          className="text-nous-subtle hover:text-nous-text cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Quick Curated Tag Toggles */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {CURATED_WARDROBE_TAGS.map((tag) => {
                    const active = defaults.tags.some(
                      (t) => t.toLowerCase() === tag.toLowerCase()
                    );
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleCuratedSharedTag(tag)}
                        className={`px-2.5 py-1 rounded-lg border font-sans text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-nous-text text-nous-base border-nous-text font-medium'
                            : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {drafts.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="wardrobe-batch-apply-selected-btn"
                    disabled={selectedCount === 0 || isImporting}
                    onClick={() => handleApplyDefaults('selected')}
                    className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    Apply to Selected ({selectedCount})
                  </button>
                  <button
                    type="button"
                    data-testid="wardrobe-batch-apply-all-btn"
                    disabled={isImporting}
                    onClick={() => handleApplyDefaults('all')}
                    className="px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-sans text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    Apply to All
                  </button>
                </div>
              )}

              {applyFeedback && (
                <p role="status" className="font-sans text-[11.5px] text-[#0D7A53] dark:text-emerald-400">
                  {applyFeedback}
                </p>
              )}
            </div>

            {/* 04. Optional Capsule Grouping */}
            <div className="pt-4 border-t border-nous-border/70 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="wardrobe-batch-create-capsule-checkbox"
                  checked={createCapsule}
                  onChange={(e) => setCreateCapsule(e.target.checked)}
                  disabled={isImporting}
                  className="mt-0.5 h-3.5 w-3.5 rounded border-nous-border accent-[#109E6C] cursor-pointer"
                />
                <span className="font-sans text-xs text-nous-text leading-snug">
                  Group imported pieces into a Look / Capsule
                  <span className="block text-[11px] text-nous-subtle">
                    Saves a linked capsule in Look Composer for Studio &amp; The Edit.
                  </span>
                </span>
              </label>

              {createCapsule && (
                <input
                  type="text"
                  data-testid="wardrobe-batch-capsule-title-input"
                  value={capsuleTitle}
                  onChange={(e) => setCapsuleTitle(e.target.value)}
                  placeholder="Capsule title (e.g. Autumn Wool Intake)"
                  className="w-full px-3 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              )}
            </div>
          </aside>

          {/* RIGHT RAIL: Staged Garment Queue */}
          <div className="lg:col-span-8 min-w-0 flex flex-col min-h-0 overflow-hidden">
            {/* Queue Toolbar */}
            <div className="px-5 sm:px-6 py-3 border-b border-nous-border/70 flex flex-wrap items-center justify-between gap-3 bg-nous-surface shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-sans text-nous-text">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    disabled={drafts.length === 0 || isImporting}
                    onChange={handleToggleSelectAll}
                    className="h-3.5 w-3.5 rounded border-nous-border accent-[#109E6C] cursor-pointer"
                  />
                  <span>Select all</span>
                </label>
                <span aria-hidden="true" className="text-nous-subtle">
                  ·
                </span>
                <span className="font-mono text-[11px] text-nous-subtle tabular-nums truncate">
                  {selectedCount} of {drafts.length} selected
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={() => multiFileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40"
                >
                  <Plus size={13} />
                  <span>Add Photos</span>
                </button>
                {selectedCount > 0 && (
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={handleRemoveSelected}
                    className="px-3 py-1.5 rounded-xl border border-rose-500/35 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-40"
                  >
                    <Trash2 size={12} />
                    <span>Remove Selected</span>
                  </button>
                )}
              </div>
            </div>

            {/* Warnings Strip */}
            {ingestWarnings.length > 0 && (
              <div
                role="alert"
                className="mx-5 sm:mx-6 mt-4 px-4 py-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs font-sans text-nous-text flex items-start justify-between gap-3 shrink-0"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                    <AlertCircle size={13} className="shrink-0" />
                    <span>Some files or links were skipped</span>
                  </div>
                  <ul className="space-y-0.5 text-[11.5px] text-nous-subtle">
                    {ingestWarnings.slice(0, 4).map((w) => (
                      <li key={w} className="truncate">
                        {w}
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => setIngestWarnings([])}
                  aria-label="Dismiss warnings"
                  className="text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Staged Queue List or Empty State */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3.5">
              {drafts.length === 0 ? (
                <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-4 py-10">
                  <div className="w-12 h-12 rounded-2xl border border-nous-border bg-nous-base flex items-center justify-center text-nous-subtle">
                    <Layers size={20} />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-serif italic text-xl text-nous-text">
                      No garments staged yet
                    </h3>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Upload multiple photographs, paste a product or collection link on the left,
                      or start with blank specimens. Shared tags, links, and defaults propagate
                      automatically across selected pieces.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => multiFileInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Upload size={13} />
                      <span>Select Multiple Photos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => linkTextareaRef.current?.focus()}
                      className="px-4 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Globe size={13} />
                      <span>Import from Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddBlankRow}
                      className="px-4 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus size={13} />
                      <span>Start with Blank Row</span>
                    </button>
                  </div>
                </div>
              ) : (
                drafts.map((draft, idx) => {
                  const previewUrl =
                    draft.assetDataUrl ||
                    sanitizeExternalHttpUrl(draft.remoteImageUrl) ||
                    getCategoryPlaceholder(draft.category);
                  const liveTagPreview = formatStarTag(
                    draft.starTag.trim() || draft.title.trim() || `piece-${idx + 1}`
                  );
                  const safePrimaryHref = sanitizeExternalHttpUrl(
                    draft.affiliateUrl || draft.sourceUrl
                  );
                  return (
                    <article
                      key={draft.draftId}
                      data-testid={`wardrobe-batch-row-${idx}`}
                      className={`rounded-2xl border p-4 transition-colors space-y-3 ${
                        draft.statusState === 'error'
                          ? 'border-rose-500/45 bg-rose-500/5'
                          : draft.selected
                          ? 'border-nous-border bg-nous-base/60'
                          : 'border-nous-border/60 bg-nous-base/25 opacity-80'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        {/* Selection Checkbox */}
                        <input
                          type="checkbox"
                          checked={draft.selected}
                          disabled={isImporting}
                          aria-label={`Select ${draft.title || `garment ${idx + 1}`}`}
                          onChange={(e) =>
                            updateDraft(draft.draftId, { selected: e.target.checked })
                          }
                          className="mt-1 h-4 w-4 rounded border-nous-border accent-[#109E6C] cursor-pointer shrink-0"
                        />

                        {/* 3:4 Thumbnail */}
                        <div className="relative w-16 h-20 sm:w-20 sm:h-24 rounded-xl overflow-hidden border border-nous-border bg-nous-surface shrink-0 group">
                          <img
                            src={previewUrl}
                            alt={draft.title || `Garment ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            disabled={isImporting}
                            onClick={() => {
                              replacingDraftIdRef.current = draft.draftId;
                              replaceFileInputRef.current?.click();
                            }}
                            title={
                              draft.assetDataUrl || draft.remoteImageUrl
                                ? 'Replace photo'
                                : 'Attach photo'
                            }
                            className="absolute inset-x-1 bottom-1 py-1 px-1.5 rounded-lg bg-black/70 text-white font-mono text-[9px] flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                          >
                            <ImagePlus size={10} />
                            <span>
                              {draft.assetDataUrl || draft.remoteImageUrl ? 'Swap' : 'Photo'}
                            </span>
                          </button>
                        </div>

                        {/* Editable Fields */}
                        <div className="flex-1 min-w-0 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-nous-subtle tabular-nums min-w-0">
                              <span>
                                Specimen {String(existingItemCount + idx + 1).padStart(3, '0')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#0D7A53] dark:text-emerald-400 truncate max-w-[180px]">
                                {liveTagPreview}
                              </span>
                              {draft.byteSize > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatByteSize(draft.byteSize)}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  draft.statusState === 'error'
                                    ? 'text-rose-600 dark:text-rose-400 font-medium'
                                    : draft.statusState === 'saving'
                                    ? 'text-[#0D7A53] dark:text-emerald-400 font-medium'
                                    : 'text-nous-subtle'
                                }
                              >
                                {draft.statusState === 'saving'
                                  ? 'Saving…'
                                  : draft.statusState === 'imported'
                                  ? 'Archived'
                                  : draft.statusState === 'error'
                                  ? draft.errorMessage || 'Error'
                                  : 'Queued'}
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={isImporting}
                              onClick={() =>
                                setDrafts((prev) =>
                                  prev.filter((d) => d.draftId !== draft.draftId)
                                )
                              }
                              aria-label={`Remove ${draft.title || `garment ${idx + 1}`}`}
                              className="p-1 text-nous-subtle hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0 disabled:opacity-40"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          {/* Row 1: Title, Category, Status */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              aria-label={`Garment ${idx + 1} title`}
                              value={draft.title}
                              disabled={isImporting}
                              onChange={(e) => {
                                const nextTitle = e.target.value;
                                updateDraft(draft.draftId, {
                                  title: nextTitle,
                                  starTag: formatStarTag(nextTitle || `piece-${idx + 1}`),
                                });
                              }}
                              placeholder="Garment title *"
                              className="sm:col-span-6 min-w-0 px-3 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-xs font-medium text-nous-text focus:outline-none focus:border-[#109E6C]"
                            />

                            <select
                              aria-label={`Garment ${idx + 1} category`}
                              value={draft.category}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, {
                                  category: e.target.value as WardrobeCategory,
                                })
                              }
                              className="sm:col-span-3 min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                            >
                              {WARDROBE_IMPORT_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>

                            <select
                              aria-label={`Garment ${idx + 1} ownership`}
                              value={draft.status}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, {
                                  status: e.target.value as WardrobeOwnershipStatus,
                                })
                              }
                              className="sm:col-span-3 min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                            >
                              {WARDROBE_IMPORT_STATUSES.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Row 2: Brand, Color, Materials, Season, Price */}
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <input
                              type="text"
                              value={draft.brandOrMaker}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, { brandOrMaker: e.target.value })
                              }
                              placeholder="Brand / Maker"
                              className="min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-[11.5px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                            />
                            <input
                              type="text"
                              value={draft.color}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, { color: e.target.value })
                              }
                              placeholder="Color"
                              className="min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-[11.5px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                            />
                            <input
                              type="text"
                              value={draft.materials}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, {
                                  materials: e.target.value,
                                  fiber: e.target.value,
                                })
                              }
                              placeholder="Fiber / Material"
                              className="min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-[11.5px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                            />
                            <input
                              type="text"
                              value={draft.season}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, { season: e.target.value })
                              }
                              placeholder="Season"
                              className="min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-[11.5px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                            />
                            <input
                              type="number"
                              min="0"
                              value={draft.purchasePrice}
                              disabled={isImporting}
                              onChange={(e) =>
                                updateDraft(draft.draftId, { purchasePrice: e.target.value })
                              }
                              placeholder="Price USD"
                              className="min-w-0 px-2.5 py-1.5 rounded-xl bg-nous-surface border border-nous-border text-[11.5px] text-nous-text tabular-nums focus:outline-none focus:border-[#109E6C]"
                            />
                          </div>

                          {/* Row 3: Per-Item Bound Reference & Affiliate Links */}
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-6 flex items-center gap-1.5 min-w-0">
                              <Link2 size={12} className="text-nous-subtle shrink-0" />
                              <input
                                type="url"
                                aria-label={`Garment ${idx + 1} reference or source link`}
                                value={draft.sourceUrl}
                                disabled={isImporting}
                                onChange={(e) =>
                                  updateDraft(draft.draftId, { sourceUrl: e.target.value })
                                }
                                placeholder="Reference / Source URL…"
                                className="w-full min-w-0 px-2.5 py-1 rounded-lg bg-nous-surface border border-nous-border/80 text-[11px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                              />
                            </div>
                            <div className="sm:col-span-6 flex items-center gap-1.5 min-w-0">
                              <input
                                type="url"
                                aria-label={`Garment ${idx + 1} affiliate or shop link`}
                                value={draft.affiliateUrl}
                                disabled={isImporting}
                                onChange={(e) =>
                                  updateDraft(draft.draftId, { affiliateUrl: e.target.value })
                                }
                                placeholder="Affiliate / Shop URL (optional)…"
                                className="w-full min-w-0 px-2.5 py-1 rounded-lg bg-nous-surface border border-nous-border/80 text-[11px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                              />
                              {safePrimaryHref && (
                                <a
                                  href={safePrimaryHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open bound link in new tab"
                                  aria-label={`Open bound link for ${draft.title || `garment ${idx + 1}`}`}
                                  className="p-1 text-nous-subtle hover:text-[#109E6C] shrink-0"
                                >
                                  <ExternalLink size={12} />
                                </a>
                              )}
                            </div>
                          </div>

                          {/* Row 4: Per-Item Tags */}
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <div className="flex items-center gap-1.5 min-w-[180px] flex-1 max-w-xs">
                              <Tag size={12} className="text-nous-subtle shrink-0" />
                              <input
                                type="text"
                                value={itemTagInputs[draft.draftId] || ''}
                                disabled={isImporting}
                                onChange={(e) =>
                                  setItemTagInputs((prev) => ({
                                    ...prev,
                                    [draft.draftId]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ',') {
                                    e.preventDefault();
                                    handleAddItemTag(draft.draftId);
                                  }
                                }}
                                onBlur={() => handleAddItemTag(draft.draftId)}
                                placeholder="Add piece tag (Enter)…"
                                className="w-full min-w-0 px-2 py-1 rounded-lg bg-nous-surface border border-nous-border/80 text-[11px] text-nous-text focus:outline-none focus:border-[#109E6C]"
                              />
                            </div>

                            {draft.tags.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10.5px] text-nous-subtle">
                                {draft.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="inline-flex items-center gap-1 text-nous-text"
                                  >
                                    <span>#{tag}</span>
                                    <button
                                      type="button"
                                      disabled={isImporting}
                                      onClick={() => handleRemoveItemTag(draft.draftId, tag)}
                                      aria-label={`Remove tag ${tag}`}
                                      className="text-nous-subtle hover:text-nous-text cursor-pointer"
                                    >
                                      <X size={10} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-7 py-4 border-t border-nous-border/70 bg-nous-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            {submitError ? (
              <p
                role="alert"
                className="font-sans text-xs text-rose-700 dark:text-rose-300 flex items-center gap-1.5"
              >
                <AlertCircle size={14} className="shrink-0" />
                <span>{submitError}</span>
              </p>
            ) : importProgress ? (
              <p
                role="status"
                className="font-mono text-xs text-[#0D7A53] dark:text-emerald-400 tabular-nums flex items-center gap-2"
              >
                <Loader2 size={13} className="animate-spin shrink-0" />
                <span>
                  Archiving {importProgress.done} of {importProgress.total} garments to your
                  personal Wardrobe…
                </span>
              </p>
            ) : (
              <p className="font-sans text-xs text-nous-subtle">
                {drafts.length === 0
                  ? 'Upload photos, paste product or collection links, or add blank specimens to begin.'
                  : `Saves ${importTargetCount} garment${
                      importTargetCount === 1 ? '' : 's'
                    } directly to your personal Wardrobe archive${
                      createCapsule ? ' and creates a linked capsule' : ''
                    }.`}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              disabled={isImporting}
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-full border border-nous-border text-nous-subtle hover:text-nous-text font-sans text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="wardrobe-batch-commit-btn"
              disabled={drafts.length === 0 || isImporting || isReadingFiles || isFetchingLinks}
              onClick={handleCommitBatch}
              className="min-h-[40px] px-5 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-40 transition-opacity"
            >
              {isImporting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}
              <span>
                {isImporting
                  ? 'Importing…'
                  : importTargetCount > 0
                  ? `Import ${importTargetCount} Garment${importTargetCount === 1 ? '' : 's'}`
                  : 'Import Garments'}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
