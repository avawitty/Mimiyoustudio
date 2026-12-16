import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  ImageOff,
  Layers,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { POCKET_UPLOAD_ACCEPT, uploadFileToPocket } from '../utils/pocketUpload';
import {
  AscensionReferenceCategory,
  PlateReference,
  TranslationMode,
  VisualReferenceRole,
} from '../types';
import {
  ASCENSION_REFERENCE_CATEGORIES,
  AscensionReferenceSelection,
  CanonicalAssetRef,
  CanonicalSourceCollection,
  SOURCE_COLLECTION_LABELS,
  VISUAL_REFERENCE_ROLES,
  buildReferencePassport,
  getAscensionDrawerSelections,
  listEligibleCanonicalAssets,
  removeAscensionSelection,
  resolveCanonicalAssetById,
  toPlateReferenceFromCanonical,
  upsertAscensionSelection,
} from '../utils/assetTranslation';
import { ReferencePassportPanel } from './ReferencePassportPanel';

interface AscensionDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  destination?: AscensionReferenceSelection['destination'];
  translationMode?: TranslationMode;
  editionId?: string;
  plateId?: string;
  initialFocusObjectId?: string | null;
  onSelectionsChange?: (selections: AscensionReferenceSelection[]) => void;
  onAssetsIngested?: () => void;
  onBindToPlate?: (
    plateRef: PlateReference,
    asset: CanonicalAssetRef,
    selection: AscensionReferenceSelection
  ) => void;
}

const COLLECTION_FILTER_OPTIONS: Array<{
  id: 'all' | CanonicalSourceCollection;
  label: string;
}> = [
  { id: 'all', label: 'All Collections' },
  { id: 'pocket', label: 'The Pocket' },
  { id: 'ascension_pile', label: 'Ascension Pile' },
  { id: 'psyche', label: 'Psyche (Persona)' },
  { id: 'specimen_cabinet', label: 'Specimen Cabinet' },
  { id: 'wardrobe', label: 'The Wardrobe' },
];

export const AscensionDrawerModal: React.FC<AscensionDrawerModalProps> = ({
  isOpen,
  onClose,
  uid,
  destination = 'zine_image_plate',
  translationMode = 'translation',
  editionId,
  plateId,
  initialFocusObjectId = null,
  onSelectionsChange,
  onAssetsIngested,
  onBindToPlate,
}) => {
  const [selections, setSelections] = useState<AscensionReferenceSelection[]>([]);
  const [collectionFilter, setCollectionFilter] = useState<
    'all' | CanonicalSourceCollection
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedSelectionId, setInspectedSelectionId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isDragOverDesk, setIsDragOverDesk] = useState(false);
  const [isIngestingFiles, setIsIngestingFiles] = useState(false);
  const [ingestTick, setIngestTick] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const eligibleAssets = useMemo(
    () => (isOpen ? listEligibleCanonicalAssets(uid) : []),
    [isOpen, uid, ingestTick]
  );

  useEffect(() => {
    if (!isOpen) return;
    const loaded = getAscensionDrawerSelections(uid);
    setSelections(loaded);
    if (initialFocusObjectId) {
      const match = loaded.find((s) => s.objectId === initialFocusObjectId);
      if (match) setInspectedSelectionId(match.selectionId);
    }
  }, [isOpen, uid, initialFocusObjectId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eligibleAssets.filter((asset) => {
      const matchesCollection =
        collectionFilter === 'all' || asset.sourceCollection === collectionFilter;
      if (!matchesCollection) return false;
      if (!q) return true;
      return (
        asset.title.toLowerCase().includes(q) ||
        asset.handle.toLowerCase().includes(q) ||
        asset.objectId.toLowerCase().includes(q) ||
        asset.aestheticAttributes.summary.toLowerCase().includes(q)
      );
    });
  }, [eligibleAssets, collectionFilter, searchQuery]);

  if (!isOpen) return null;

  const syncSelections = (next: AscensionReferenceSelection[]) => {
    setSelections(next);
    onSelectionsChange?.(next);
  };

  // Unified intake pipeline: local files, drag-and-drop assets, and future browser extension clippings
  const handleIngestFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList || []).filter(Boolean);
    if (incoming.length === 0 || isIngestingFiles) return;
    setIsIngestingFiles(true);
    setStatusNotice(null);
    try {
      let stagedCount = 0;
      let latestSelections = getAscensionDrawerSelections(uid);
      const failures: string[] = [];

      for (const file of incoming) {
        try {
          const uploaded = await uploadFileToPocket({ uid, file });
          const resolved = resolveCanonicalAssetById(uploaded.itemId, uid, 'pocket');
          if (resolved) {
            latestSelections = upsertAscensionSelection(uid, resolved, {
              destination,
              activeForGeneration: false,
            });
          }
          stagedCount += 1;
        } catch (err: any) {
          failures.push(err?.message || `Failed to ingest ${file.name}`);
        }
      }

      syncSelections(latestSelections);
      setIngestTick((n) => n + 1);
      onAssetsIngested?.();

      if (stagedCount > 0) {
        setStatusNotice(
          `Ingested & staged ${stagedCount} ${stagedCount === 1 ? 'asset' : 'assets'} on the Ascension Desk${
            failures.length > 0 ? ` (${failures.length} failed)` : ''
          }.`
        );
      } else if (failures.length > 0) {
        setStatusNotice(failures.join(' · '));
      }
    } finally {
      setIsIngestingFiles(false);
      setIsDragOverDesk(false);
    }
  };

  const handleDeskDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDragOverDesk) setIsDragOverDesk(true);
  };

  const handleDeskDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragOverDesk(false);
  };

  const handleDeskDrop = (e: React.DragEvent) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    setIsDragOverDesk(false);
    void handleIngestFiles(e.dataTransfer.files);
  };

  const handleStageAsset = (asset: CanonicalAssetRef, activateImmediately = false) => {
    const next = upsertAscensionSelection(uid, asset, {
      destination,
      activeForGeneration: activateImmediately,
    });
    syncSelections(next);
    setStatusNotice(
      activateImmediately
        ? `Staged and activated @${asset.handle} from ${SOURCE_COLLECTION_LABELS[asset.sourceCollection]}.`
        : `Staged @${asset.handle} in Ascension Drawer (attached · not yet active for generation). Source record untouched.`
    );
  };

  const handleUpdateSelection = (
    sel: AscensionReferenceSelection,
    patch: Partial<{
      role: VisualReferenceRole;
      referenceCategory: AscensionReferenceCategory;
      activeForGeneration: boolean;
      preserveDirectives: string[];
      excludeDirectives: string[];
    }>
  ) => {
    const resolved = resolveCanonicalAssetById(
      sel.objectId,
      uid,
      sel.sourceCollection
    );
    if (!resolved) return;
    const next = upsertAscensionSelection(uid, resolved, {
      role: patch.role ?? sel.role,
      roleAssignmentOrigin: patch.role ? 'explicit' : sel.roleAssignmentOrigin,
      referenceCategory: patch.referenceCategory ?? sel.referenceCategory,
      activeForGeneration:
        typeof patch.activeForGeneration === 'boolean'
          ? patch.activeForGeneration
          : sel.activeForGeneration,
      preserveDirectives: patch.preserveDirectives ?? sel.preserveDirectives,
      excludeDirectives: patch.excludeDirectives ?? sel.excludeDirectives,
      destination: sel.destination,
    });
    syncSelections(next);
  };

  const handleRemoveSelection = (sel: AscensionReferenceSelection) => {
    const next = removeAscensionSelection(uid, sel.objectId, sel.sourceCollection);
    syncSelections(next);
    if (inspectedSelectionId === sel.selectionId) {
      setInspectedSelectionId(null);
    }
    setStatusNotice(
      `Removed @${sel.handle} from Ascension Drawer. Canonical source in ${SOURCE_COLLECTION_LABELS[sel.sourceCollection]} was preserved untouched.`
    );
  };

  const handleBindSelectionToPlate = (
    sel: AscensionReferenceSelection,
    resolved: CanonicalAssetRef
  ) => {
    if (!onBindToPlate) return;
    const activatedList = upsertAscensionSelection(uid, resolved, {
      role: sel.role,
      roleAssignmentOrigin: 'explicit',
      referenceCategory: sel.referenceCategory,
      activeForGeneration: true,
      preserveDirectives: sel.preserveDirectives,
      excludeDirectives: sel.excludeDirectives,
      destination: 'zine_image_plate',
    });
    syncSelections(activatedList);
    const updatedSel =
      activatedList.find(
        (s) =>
          s.objectId === sel.objectId && s.sourceCollection === sel.sourceCollection
      ) || { ...sel, activeForGeneration: true };
    const plateRef = toPlateReferenceFromCanonical(resolved, updatedSel);
    onBindToPlate(plateRef, resolved, updatedSel);
    setStatusNotice(
      `Bound canonical reference @${resolved.handle} (${sel.role}) to active Zine Image Plate without duplicating source.`
    );
  };

  const activeCount = selections.filter((s) => s.activeForGeneration).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ascension-drawer-title"
      data-testid="ascension-drawer-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/65 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div
        onDragOver={handleDeskDragOver}
        onDragLeave={handleDeskDragLeave}
        onDrop={handleDeskDrop}
        className={`relative w-full max-w-5xl bg-nous-base text-nous-text rounded-2xl border shadow-2xl max-h-[92vh] flex flex-col overflow-hidden transition-colors ${
          isDragOverDesk ? 'border-[#109E6C] ring-2 ring-[#109E6C]/40' : 'border-nous-border'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={POCKET_UPLOAD_ACCEPT}
          aria-label="Upload files to Ascension Desk"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleIngestFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />

        {/* Drag-over intake scrim */}
        {isDragOverDesk && (
          <div className="pointer-events-none absolute inset-0 z-30 bg-[#109E6C]/10 backdrop-blur-[1px] flex items-center justify-center p-6">
            <div className="px-6 py-4 rounded-xl bg-nous-surface border border-[#109E6C] shadow-lg text-center space-y-1">
              <p className="font-serif italic text-xl text-nous-text">
                Drop files onto the Ascension Desk
              </p>
              <p className="font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400">
                Saves into Pocket and stages immediately for cover &amp; edition work
              </p>
            </div>
          </div>
        )}

        {/* Header */}
        <header className="px-5 sm:px-7 py-5 border-b border-nous-border bg-nous-surface flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0D7A53] dark:text-emerald-400">
                <Layers size={13} aria-hidden="true" />
                <span>Ascension Desk</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{selections.length} staged</span>
              <span aria-hidden="true">·</span>
              <span>{activeCount} active</span>
            </div>
            <h2
              id="ascension-drawer-title"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
            >
              Cover &amp; Edition Intake Desk
            </h2>
            <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
              Drop files or clippings here to ingest and stage them, or bind existing references by canonical ID without duplicating originals.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="ascension-desk-upload-plus-btn"
              disabled={isIngestingFiles}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Add files to Ascension Desk"
              title="Add local files to Ascension Desk"
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#109E6C]/50 bg-[#109E6C]/10 hover:bg-[#109E6C] text-[#0D7A53] dark:text-emerald-300 hover:text-white font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isIngestingFiles ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              <span>{isIngestingFiles ? 'Ingesting…' : 'Add files'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ascension Desk"
              className="min-h-[40px] min-w-[40px] rounded-lg border border-nous-border bg-nous-panel flex items-center justify-center text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
            >
              <X size={17} />
            </button>
          </div>
        </header>

        {statusNotice && (
          <div
            role="status"
            className="px-6 py-2.5 bg-[#E6F7F0] dark:bg-emerald-950/40 border-b border-[#109E6C]/30 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs flex items-center justify-between gap-3 shrink-0"
          >
            <span>{statusNotice}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss Ascension status"
              className="p-1 rounded hover:bg-[#109E6C]/15 cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        )}

        {/* Main Scrollable Dual-Section Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-8">
          {/* Section 1: Staged Ascension References */}
          <section aria-label="Staged Ascension references" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-nous-text">
                Staged References ({selections.length})
              </h3>
              <span className="font-sans text-xs text-nous-subtle">
                Newly staged assets remain attached until you explicitly activate or bind them.
              </span>
            </div>

            {selections.length === 0 ? (
              <div
                onClick={() => !isIngestingFiles && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isIngestingFiles) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="p-6 rounded-xl border border-dashed border-nous-border hover:border-[#109E6C] bg-nous-surface/60 text-center space-y-1.5 transition-colors cursor-pointer"
              >
                <div className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-nous-border bg-nous-panel text-[#0D7A53] dark:text-emerald-400 mx-auto mb-1">
                  {isIngestingFiles ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                </div>
                <p className="font-serif italic text-base text-nous-text">
                  Drop assets here or click + to ingest into your Ascension Desk
                </p>
                <p className="font-sans text-xs text-nous-subtle">
                  Local files, images, PDFs, and future browser clippings land here first before you promote or compose with them.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selections.map((sel) => {
                  const resolved = resolveCanonicalAssetById(
                    sel.objectId,
                    uid,
                    sel.sourceCollection
                  );
                  const passport = resolved
                    ? buildReferencePassport({
                        asset: resolved,
                        role: sel.role,
                        roleAssignmentOrigin: sel.roleAssignmentOrigin,
                        referenceCategory: sel.referenceCategory,
                        activeForGeneration: sel.activeForGeneration,
                        translationMode,
                        preserveDirectives: sel.preserveDirectives,
                        excludeDirectives: sel.excludeDirectives,
                        destinationType:
                          destination === 'zine_image_plate'
                            ? 'ZineImagePlate'
                            : 'StudioComposer',
                        editionId,
                        plateId,
                      })
                    : null;
                  const isPassportOpen = inspectedSelectionId === sel.selectionId;

                  return (
                    <div
                      key={sel.selectionId}
                      data-testid={`ascension-staged-${sel.objectId}`}
                      className="rounded-2xl border border-nous-border bg-nous-surface p-4 space-y-4 shadow-2xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        {/* Actual Baseline Source Thumbnail + Canonical Identity */}
                        <div className="flex items-start gap-3.5 min-w-0">
                          {resolved?.hasRealVisualMedia && resolved.mediaUrl ? (
                            <img
                              src={resolved.mediaUrl}
                              alt={resolved.title}
                              referrerPolicy="no-referrer"
                              className="w-16 h-16 rounded-xl object-cover border border-nous-border bg-nous-panel shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-xl border border-nous-border bg-nous-panel flex flex-col items-center justify-center text-nous-subtle shrink-0">
                              <ImageOff size={16} aria-hidden="true" />
                              <span className="font-mono text-[8px] uppercase mt-1">
                                No Raster
                              </span>
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400">
                                {SOURCE_COLLECTION_LABELS[sel.sourceCollection]}
                              </span>
                              <span className="text-nous-subtle font-mono text-[10px]">·</span>
                              <span className="font-mono text-[10px] text-nous-subtle">
                                @{sel.handle}
                              </span>
                              {!resolved && (
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-mono text-[9px] uppercase">
                                  Source Missing
                                </span>
                              )}
                            </div>
                            <h4 className="font-serif italic text-lg text-nous-text leading-snug truncate">
                              {resolved?.title || sel.title}
                            </h4>
                            <p className="font-mono text-[10px] text-nous-subtle break-all">
                              Canonical ID: {sel.objectId} · Rev: {String(sel.sourceRevision ?? 1)}
                            </p>
                          </div>
                        </div>

                        {/* Explicit Activation + Bind + Passport + Remove Controls */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            aria-pressed={sel.activeForGeneration}
                            data-testid={`toggle-active-${sel.objectId}`}
                            onClick={() =>
                              handleUpdateSelection(sel, {
                                activeForGeneration: !sel.activeForGeneration,
                              })
                            }
                            className={`min-h-[38px] px-3 py-1.5 rounded-full font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer ${
                              sel.activeForGeneration
                                ? 'bg-[#109E6C] text-white'
                                : 'bg-nous-panel border border-nous-border text-nous-subtle hover:text-nous-text'
                            }`}
                          >
                            {sel.activeForGeneration ? (
                              <>
                                <Check size={12} />
                                <span>Active</span>
                              </>
                            ) : (
                              <span>Attached Only</span>
                            )}
                          </button>

                          {passport && (
                            <button
                              type="button"
                              data-testid={`inspect-passport-${sel.objectId}`}
                              onClick={() =>
                                setInspectedSelectionId(
                                  isPassportOpen ? null : sel.selectionId
                                )
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                            >
                              <Eye size={12} />
                              <span>{isPassportOpen ? 'Hide Passport' : 'Passport'}</span>
                            </button>
                          )}

                          {onBindToPlate && resolved && (
                            <button
                              type="button"
                              data-testid={`bind-to-plate-${sel.objectId}`}
                              onClick={() => handleBindSelectionToPlate(sel, resolved)}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>Bind to Zine Plate</span>
                              <ArrowRight size={13} />
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid={`remove-ascension-${sel.objectId}`}
                            onClick={() => handleRemoveSelection(sel)}
                            title="Remove from Ascension Drawer (preserves original source record)"
                            aria-label={`Remove ${sel.title} from Ascension Drawer`}
                            className="min-h-[38px] min-w-[38px] rounded-full border border-nous-border bg-nous-panel flex items-center justify-center text-nous-subtle hover:text-rose-600 hover:border-rose-400/60 transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Role, Category & Preserve/Exclude Directives Controls */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-nous-border/70">
                        <label className="space-y-1">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                            Reference Role ({sel.roleAssignmentOrigin})
                          </span>
                          <select
                            aria-label={`Reference role for ${sel.handle}`}
                            value={sel.role}
                            onChange={(e) =>
                              handleUpdateSelection(sel, {
                                role: e.target.value as VisualReferenceRole,
                              })
                            }
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-nous-panel border border-nous-border font-mono text-xs text-nous-text"
                          >
                            {VISUAL_REFERENCE_ROLES.map((r) => (
                              <option key={r.key} value={r.key}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                            Ascension Category
                          </span>
                          <select
                            aria-label={`Ascension category for ${sel.handle}`}
                            value={sel.referenceCategory}
                            onChange={(e) =>
                              handleUpdateSelection(sel, {
                                referenceCategory: e.target
                                  .value as AscensionReferenceCategory,
                              })
                            }
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-nous-panel border border-nous-border font-mono text-xs text-nous-text"
                          >
                            {ASCENSION_REFERENCE_CATEGORIES.map((c) => (
                              <option key={c.key} value={c.key}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                            Preserve Directives
                          </span>
                          <input
                            type="text"
                            value={sel.preserveDirectives.join(', ')}
                            onChange={(e) =>
                              handleUpdateSelection(sel, {
                                preserveDirectives: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="silhouette, surface grain..."
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-nous-panel border border-nous-border font-sans text-xs text-nous-text"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                            Exclude Directives
                          </span>
                          <input
                            type="text"
                            value={sel.excludeDirectives.join(', ')}
                            onChange={(e) =>
                              handleUpdateSelection(sel, {
                                excludeDirectives: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="ui_elements, watermarks..."
                            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-nous-panel border border-nous-border font-sans text-xs text-nous-text"
                          />
                        </label>
                      </div>

                      {/* Inline Reference Passport Drawer */}
                      {isPassportOpen && passport && (
                        <ReferencePassportPanel
                          passport={passport}
                          mediaUrl={resolved?.mediaUrl}
                          compact
                          onClose={() => setInspectedSelectionId(null)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 2: Browse Eligible Canonical Collections */}
          <section aria-label="Browse canonical collections" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-nous-border pt-6">
              <div>
                <h3 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-nous-text">
                  Canonical Source Collections ({filteredAssets.length})
                </h3>
                <p className="font-sans text-xs text-nous-subtle">
                  Psyche holds authored persona &amp; conceptual identity; Pocket, Wardrobe,
                  Specimen Cabinet, and Ascension Pile hold archival visual and material sources.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter canonical assets..."
                  aria-label="Filter canonical assets"
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-full bg-nous-surface border border-nous-border font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {COLLECTION_FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCollectionFilter(opt.id)}
                  className={`min-h-[34px] px-3.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                    collectionFilter === opt.id
                      ? 'bg-nous-text text-nous-base font-semibold'
                      : 'bg-nous-surface border border-nous-border text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredAssets.map((asset) => {
                const existingSel = selections.find(
                  (s) =>
                    s.objectId === asset.objectId &&
                    s.sourceCollection === asset.sourceCollection
                );
                return (
                  <div
                    key={`${asset.sourceCollection}:${asset.objectId}`}
                    className="rounded-2xl border border-nous-border bg-nous-surface p-3.5 flex flex-col justify-between gap-3 hover:border-[#109E6C]/60 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      {asset.hasRealVisualMedia && asset.mediaUrl ? (
                        <img
                          src={asset.mediaUrl}
                          alt={asset.title}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-xl object-cover border border-nous-border bg-nous-panel shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl border border-nous-border bg-nous-panel flex items-center justify-center text-nous-subtle shrink-0">
                          <ImageOff size={16} aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 block truncate">
                          {SOURCE_COLLECTION_LABELS[asset.sourceCollection]} ·{' '}
                          {asset.suggestedRole}
                        </span>
                        <h4 className="font-serif italic text-sm font-semibold text-nous-text leading-snug line-clamp-2">
                          {asset.title}
                        </h4>
                        <div className="flex items-center gap-1.5 font-mono text-[9.5px] text-nous-subtle">
                          {asset.permissions.allowGeneration ? (
                            <ShieldCheck
                              size={11}
                              className="text-[#109E6C] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <ShieldAlert
                              size={11}
                              className="text-rose-500 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">
                            {asset.hasRealVisualMedia
                              ? asset.permissions.allowGeneration
                                ? 'Visual media · Authorized'
                                : 'Generation restricted'
                              : 'Conceptual / semantic only'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-nous-border/70">
                      <span className="font-mono text-[9.5px] text-nous-subtle truncate">
                        @{asset.handle}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStageAsset(asset, false)}
                          className={`min-h-[32px] px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer ${
                            existingSel
                              ? 'bg-[#E6F7F0] text-[#0D7A53] border border-[#109E6C]/40'
                              : 'bg-nous-panel border border-nous-border text-nous-text hover:border-[#109E6C]'
                          }`}
                        >
                          {existingSel ? <Check size={11} /> : <Plus size={11} />}
                          <span>{existingSel ? 'Staged' : 'Stage'}</span>
                        </button>
                        {onBindToPlate && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = upsertAscensionSelection(uid, asset, {
                                destination: 'zine_image_plate',
                                activeForGeneration: true,
                              });
                              syncSelections(next);
                              const created = next.find(
                                (s) =>
                                  s.objectId === asset.objectId &&
                                  s.sourceCollection === asset.sourceCollection
                              );
                              if (created) {
                                onBindToPlate(
                                  toPlateReferenceFromCanonical(asset, created),
                                  asset,
                                  created
                                );
                              }
                            }}
                            className="min-h-[32px] px-3 py-1 rounded-full bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider hover:opacity-90 cursor-pointer"
                          >
                            Bind →
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
