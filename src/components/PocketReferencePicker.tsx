import { sha256 } from '../utils/editorialBaton';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DollRecord,
  PocketItem,
  ReferenceBinding,
  ReferenceRole,
  ReferenceScope,
  TreatmentRecipe,
  UniversalReference,
} from '../types';
import {
  getLocalDolls,
  getLocalPocket,
  getLocalTreatmentRecipes,
} from '../services/localArchive';
import {
  CHAMBER_DISPLAY_LABELS,
  DestinationRelationRecord,
  destinationRecordToReferenceBinding,
  destinationRecordToUniversalReference,
  removeFromDestination,
} from '../utils/destinationRegistry';
import {
  DestinationControls,
  DestinationGlyph,
  useDestinationRegistry,
} from './DestinationControls';
import {
  X,
  User,
  Sparkles,
  Sliders,
  Check,
  Search,
  ChevronRight,
  Lock,
  Eye,
  Trash2,
} from 'lucide-react';
import {
  buildStudioRoutePayloadFromQueryItems,
  executeMimiQuery,
} from '../services/mimiQueryEngine';
import { MIMI_QUERY_SOURCE_LABELS, type MimiQueryResultItem } from '../types/mimiQuery';

export type ReferencePickerInitialTab = 'open_desk' | 'pocket' | 'query_all' | 'dolls' | 'treatments';

interface PocketReferencePickerProps {
  isOpen: boolean;
  onClose: () => void;
  onBindReference: (binding: ReferenceBinding) => void;
  onBindUniversalReference?: (ref: UniversalReference) => void;
  onRemoveActiveBinding?: (sourceObjectId: string) => void;
  activeBoundSourceIds?: string[];
  initialTab?: ReferencePickerInitialTab;
  userId?: string;
}

export const PocketReferencePicker: React.FC<PocketReferencePickerProps> = ({
  isOpen,
  onClose,
  onBindReference,
  onBindUniversalReference,
  onRemoveActiveBinding,
  activeBoundSourceIds = [],
  initialTab = 'open_desk',
  userId = 'ghost_user',
}) => {
  const [activeCabinet, setActiveCabinet] = useState<ReferencePickerInitialTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('all');

  // Multi-select state for unified Open Desk & Pocket insertion
  const [selectedRelationIds, setSelectedRelationIds] = useState<string[]>([]);
  const [previewRecord, setPreviewRecord] = useState<DestinationRelationRecord | null>(null);

  // Single-item detailed binding stage (Dolls, native Pocket specimens, Treatments)
  const [selectedDoll, setSelectedDoll] = useState<DollRecord | null>(null);
  const [selectedPocketItem, setSelectedPocketItem] = useState<PocketItem | null>(null);
  const [selectedTreatment, setSelectedTreatment] = useState<TreatmentRecipe | null>(null);

  // Reference Role Selection State
  const [selectedRoles, setSelectedRoles] = useState<ReferenceRole[]>(['identity', 'narrative']);
  const [scope, setScope] = useState<ReferenceScope>('zine');
  const [influenceStrength, setInfluenceStrength] = useState<number>(85);
  const [userInstruction, setUserInstruction] = useState('');
  const [bindingError, setBindingError] = useState<string | null>(null);
  const [isBinding, setIsBinding] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const { pocketRecords, openDeskRecords } = useDestinationRegistry(userId);

  useEffect(() => {
    if (isOpen) {
      setActiveCabinet(initialTab);
      setSelectedRelationIds([]);
      setPreviewRecord(null);
      setBindingError(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  const [treatmentsRevision, setTreatmentsRevision] = useState(0);
  useEffect(() => {
    const handleTreatmentsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ uid?: string }>).detail;
      if (!detail?.uid || detail.uid === userId) {
        setTreatmentsRevision((n) => n + 1);
      }
    };
    window.addEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    return () => {
      window.removeEventListener('mimi:treatments-changed', handleTreatmentsChanged);
    };
  }, [userId]);

  const dolls = useMemo(() => (isOpen ? getLocalDolls(userId) : []), [isOpen, userId]);
  const nativePocketItems = useMemo(() => (isOpen ? getLocalPocket(userId) : []), [isOpen, userId]);
  const treatments = useMemo(
    () => (isOpen ? getLocalTreatmentRecipes(userId) : []),
    [isOpen, userId, treatmentsRevision]
  );

  // Merge canonical pocket relationships with native Pocket items without duplicating canonical IDs
  const unifiedPocketRecords = useMemo<DestinationRelationRecord[]>(() => {
    const byCanonicalId = new Map<string, DestinationRelationRecord>();
    for (const r of pocketRecords) {
      byCanonicalId.set(r.canonicalObjectId, r);
    }
    for (const item of nativePocketItems) {
      const canonicalId =
        (item.content as any)?.canonicalObjectId || item.id;
      if (byCanonicalId.has(canonicalId) || byCanonicalId.has(item.id)) continue;
      byCanonicalId.set(canonicalId, {
        id: `dest_pocket_${canonicalId}`,
        ownerId: userId,
        canonicalObjectId: canonicalId,
        sourceType: 'pocket_item',
        sourceChamber: 'pocket',
        title:
          item.content?.zineTitle ||
          item.content?.plateHeadline ||
          item.content?.prompt?.slice(0, 64) ||
          'Untitled Specimen',
        subtitle: item.content?.zineArchetype || item.type.replace(/_/g, ' '),
        excerpt: item.content?.prompt,
        imageUrl: item.content?.imageUrl,
        editionId: item.content?.zineId,
        editionTitle: item.content?.zineTitle,
        plateNumber: item.content?.plateNumber,
        plateHeadline: item.content?.plateHeadline,
        sourceVersion: 1,
        tags: Array.isArray(item.content?.tags) ? item.content.tags : [],
        visibility: 'private',
        publicationAuthorized: false,
        inPocket: true,
        inOpenDesk: false,
        pocketSavedAt: item.savedAt,
        updatedAt: item.savedAt,
      });
    }
    return Array.from(byCanonicalId.values()).sort(
      (a, b) => (b.pocketSavedAt || b.updatedAt) - (a.pocketSavedAt || a.updatedAt)
    );
  }, [pocketRecords, nativePocketItems, userId]);

  const activeList = activeCabinet === 'open_desk' ? openDeskRecords : unifiedPocketRecords;

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const rec of activeList) {
      set.add(CHAMBER_DISPLAY_LABELS[rec.sourceChamber]);
      rec.tags.forEach((t) => set.add(t));
    }
    return Array.from(set).slice(0, 12);
  }, [activeList]);

  const filteredRelations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeList.filter((rec) => {
      if (
        selectedTag !== 'all' &&
        CHAMBER_DISPLAY_LABELS[rec.sourceChamber] !== selectedTag &&
        !rec.tags.includes(selectedTag)
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        rec.title,
        rec.subtitle,
        rec.excerpt,
        rec.editionTitle,
        rec.canonicalObjectId,
        CHAMBER_DISPLAY_LABELS[rec.sourceChamber],
        ...rec.tags,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [activeList, searchQuery, selectedTag]);

  const crossChamberQueryResult = useMemo(() => {
    if (!isOpen || activeCabinet !== 'query_all') return null;
    return executeMimiQuery(searchQuery, {
      uid: userId,
      permissions: {
        ownerId: userId,
        allowedSources: ['pocket', 'open_desk', 'wardrobe', 'edit', 'scry', 'taste_graph'],
        includePrivate: true,
        allowMutation: true,
      },
      limit: 30,
    });
  }, [isOpen, activeCabinet, searchQuery, userId]);

  const handleBindCrossChamberItem = (item: MimiQueryResultItem) => {
    const payload = buildStudioRoutePayloadFromQueryItems(userId, [item], searchQuery || item.title);
    payload.bindings.forEach((b) => onBindReference(b));
    payload.universalRefs.forEach((u) => onBindUniversalReference?.(u));
    onClose();
  };

  if (!isOpen) return null;

  const filteredDolls = dolls.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.appearanceTraits.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredTreatments = treatments.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleRole = (role: ReferenceRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const toggleSelectRelation = (canonicalObjectId: string) => {
    setSelectedRelationIds((prev) =>
      prev.includes(canonicalObjectId)
        ? prev.filter((id) => id !== canonicalObjectId)
        : [...prev, canonicalObjectId]
    );
  };

  const handleBindSelectedRelations = async () => {
    if (selectedRelationIds.length === 0 || isBinding) return;
    setIsBinding(true);
    setBindingError(null);
    try {
      const pool = [...openDeskRecords, ...unifiedPocketRecords];
      const byId = new Map(pool.map((r) => [r.canonicalObjectId, r]));
      for (const cid of selectedRelationIds) {
        const record = byId.get(cid);
        if (!record) continue;
        const binding = destinationRecordToReferenceBinding(record);
        if (record.imageUrl && record.ownerId === userId) {
          binding.pocketSource = {
            ownerId: userId,
            savedAt: record.updatedAt,
            contentDigest: await sha256(record.imageUrl),
          };
        }
        onBindReference(binding);
        onBindUniversalReference?.(destinationRecordToUniversalReference(record));
      }
      setSelectedRelationIds([]);
      onClose();
    } catch {
      setBindingError('Could not attach selected references. Please try again.');
    } finally {
      setIsBinding(false);
    }
  };

  const handleBindSingleRelation = async (record: DestinationRelationRecord) => {
    if (isBinding) return;
    setIsBinding(true);
    setBindingError(null);
    try {
      const binding = destinationRecordToReferenceBinding(record);
      if (record.imageUrl && record.ownerId === userId) {
        binding.pocketSource = {
          ownerId: userId,
          savedAt: record.updatedAt,
          contentDigest: await sha256(record.imageUrl),
        };
      }
      onBindReference(binding);
      onBindUniversalReference?.(destinationRecordToUniversalReference(record));
      onClose();
    } catch {
      setBindingError('Could not attach this reference. Please try again.');
    } finally {
      setIsBinding(false);
    }
  };

  const handleConfirmBinding = async () => {
    if (isBinding) return;
    setIsBinding(true);
    setBindingError(null);
    try {
      if (selectedRoles.length === 0) return;

      if (selectedDoll) {
        onBindReference({
          id: `ref_${Date.now()}`,
          sourceObjectId: selectedDoll.id,
          sourceType: 'doll',
          objectName: selectedDoll.name,
          previewUrl: selectedDoll.canonicalPortraitUrl,
          roles: selectedRoles,
          scope,
          influenceStrength,
          userInstruction,
          dollRecord: selectedDoll,
        });
      } else if (selectedPocketItem) {
        if (selectedPocketItem.userId !== userId) return;
        onBindReference({
          id: `ref_${Date.now()}`,
          sourceObjectId: selectedPocketItem.id,
          ...(selectedPocketItem.content.imageUrl &&
          scope === 'zine' &&
          selectedRoles.some((role) => ['identity', 'generate', 'aesthetic'].includes(role))
            ? {
                pocketSource: {
                  ownerId: userId,
                  savedAt: selectedPocketItem.savedAt,
                  contentDigest: await sha256(selectedPocketItem.content.imageUrl),
                },
              }
            : {}),
          sourceType: 'specimen',
          objectName:
            selectedPocketItem.content.zineTitle ||
            selectedPocketItem.content.prompt?.slice(0, 48) ||
            'Pocket Specimen',
          previewUrl: selectedPocketItem.content.imageUrl,
          roles: selectedRoles,
          scope,
          influenceStrength,
          userInstruction,
        });
      } else if (selectedTreatment) {
        onBindReference({
          id: `ref_${Date.now()}`,
          sourceObjectId: selectedTreatment.id,
          sourceType: 'treatment',
          objectName: selectedTreatment.name,
          roles: selectedRoles,
          scope,
          influenceStrength,
          userInstruction,
        });
      }

      onClose();
    } catch {
      setBindingError('Unable to pin this reference. Please try again.');
    } finally {
      setIsBinding(false);
    }
  };

  const roleDefinitions: { role: ReferenceRole; title: string; description: string }[] = [
    {
      role: 'identity',
      title: 'Preserve identity',
      description: 'Keep the character or subject recognizable across all generated images.',
    },
    {
      role: 'insert',
      title: 'Use original image',
      description: 'Place the uploaded asset directly into a zine plate spread.',
    },
    {
      role: 'generate',
      title: 'Generate new imagery',
      description: 'Create approved new visual variations using this reference as input.',
    },
    {
      role: 'narrative',
      title: 'Narrative presence',
      description: 'Incorporate character biography, traits, or meaning into written text.',
    },
    {
      role: 'aesthetic',
      title: 'Aesthetic influence',
      description: 'Borrow selected visual, color, or texture traits as creative direction.',
    },
    {
      role: 'citation',
      title: 'Reference or cite',
      description: 'Mention the specimen and its origin in editorial commentary.',
    },
  ];

  const currentSelectedItem = selectedDoll || selectedPocketItem || selectedTreatment;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pocket-reference-picker-title"
      data-testid="studio-unified-reference-drawer"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div
        className="relative z-10 w-full max-w-3xl max-h-[90vh] rounded-[24px] bg-nous-surface border border-nous-border text-nous-text shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-nous-border flex items-center justify-between gap-3 bg-nous-surface">
          <div className="space-y-0.5">
            <span className="block font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400">
              Pocket &amp; Open Desk → Studio · Canonical Reference Drawer
            </span>
            <h3 id="pocket-reference-picker-title" className="font-serif italic text-2xl text-nous-text">
              Retrieve Creative References
            </h3>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Reference Picker"
            className="min-h-[44px] min-w-[44px] rounded-full border border-nous-border bg-nous-panel text-nous-text flex items-center justify-center hover:border-nous-text transition-colors shadow-2xs cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Container */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-5 no-scrollbar">
          {!currentSelectedItem ? (
            <div className="space-y-4">
              {/* Destination & Cabinet Tabs + Search */}
              <div className="flex flex-col gap-3">
                <div
                  role="tablist"
                  aria-label="Reference destinations"
                  className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1 rounded-2xl border border-nous-border bg-nous-panel"
                >
                  <button
                    type="button"
                    role="tab"
                    data-testid="reference-drawer-tab-open-desk"
                    aria-selected={activeCabinet === 'open_desk'}
                    onClick={() => {
                      setActiveCabinet('open_desk');
                      setSelectedTag('all');
                      setPreviewRecord(null);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      activeCabinet === 'open_desk'
                        ? 'bg-[#109E6C] text-white shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <DestinationGlyph kind="open_desk" active={activeCabinet === 'open_desk' || openDeskRecords.length > 0} className="text-[14px]" />
                    <span>Open Desk ({openDeskRecords.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    data-testid="reference-drawer-tab-pocket"
                    aria-selected={activeCabinet === 'pocket'}
                    onClick={() => {
                      setActiveCabinet('pocket');
                      setSelectedTag('all');
                      setPreviewRecord(null);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      activeCabinet === 'pocket'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <DestinationGlyph kind="pocket" active={activeCabinet === 'pocket' || unifiedPocketRecords.length > 0} className="text-[14px]" />
                    <span>Pocket ({unifiedPocketRecords.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    data-testid="reference-drawer-tab-query-all"
                    aria-selected={activeCabinet === 'query_all'}
                    onClick={() => {
                      setActiveCabinet('query_all');
                      setPreviewRecord(null);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      activeCabinet === 'query_all'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Search size={12} />
                    <span>All Chambers</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCabinet === 'dolls'}
                    onClick={() => {
                      setActiveCabinet('dolls');
                      setPreviewRecord(null);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      activeCabinet === 'dolls'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <User size={12} />
                    <span>Dolls ({dolls.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCabinet === 'treatments'}
                    onClick={() => {
                      setActiveCabinet('treatments');
                      setPreviewRecord(null);
                    }}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      activeCabinet === 'treatments'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Sliders size={12} />
                    <span>Looks ({treatments.length})</span>
                  </button>
                </div>

                {/* Search & Semantic Tag Filter */}
                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <div className="relative flex-1">
                    <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle" />
                    <input
                      type="text"
                      data-testid="reference-drawer-search-input"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by title, edition, chamber, or semantic tag…"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-nous-border bg-nous-base font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                    />
                  </div>
                </div>

                {(activeCabinet === 'open_desk' || activeCabinet === 'pocket') && availableTags.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                    <button
                      type="button"
                      onClick={() => setSelectedTag('all')}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        selectedTag === 'all'
                          ? 'bg-nous-text text-nous-base'
                          : 'border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                      }`}
                    >
                      All
                    </button>
                    {availableTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(tag)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                          selectedTag === tag
                            ? 'bg-[#109E6C] text-white'
                            : 'border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Preview Drawer Card when inspecting an item before insertion */}
              {previewRecord && (
                <div
                  data-testid="reference-drawer-preview-card"
                  className="p-4 rounded-2xl border border-[#109E6C]/45 bg-nous-panel space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {previewRecord.imageUrl && (
                        <img
                          src={previewRecord.imageUrl}
                          alt={previewRecord.title}
                          referrerPolicy="no-referrer"
                          className="w-20 h-20 rounded-xl object-cover border border-nous-border shrink-0"
                        />
                      )}
                      <div className="min-w-0 space-y-1">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 block">
                          {CHAMBER_DISPLAY_LABELS[previewRecord.sourceChamber]} · v{previewRecord.sourceVersion} · {previewRecord.visibility}
                        </span>
                        <h4 className="font-serif italic text-xl text-nous-text leading-snug">
                          {previewRecord.title}
                        </h4>
                        {previewRecord.editionTitle && (
                          <p className="font-mono text-[10px] text-nous-subtle">
                            Edition: {previewRecord.editionTitle}
                            {previewRecord.plateNumber !== undefined ? ` · Plate ${previewRecord.plateNumber}` : ''}
                          </p>
                        )}
                        {previewRecord.excerpt && (
                          <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                            {previewRecord.excerpt}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewRecord(null)}
                      aria-label="Close reference preview"
                      className="p-1.5 text-nous-subtle hover:text-nous-text cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-nous-border/60">
                    <DestinationControls
                      uid={userId}
                      item={{
                        canonicalObjectId: previewRecord.canonicalObjectId,
                        sourceType: previewRecord.sourceType,
                        sourceChamber: previewRecord.sourceChamber,
                        title: previewRecord.title,
                        subtitle: previewRecord.subtitle,
                        excerpt: previewRecord.excerpt,
                        imageUrl: previewRecord.imageUrl,
                        editionId: previewRecord.editionId,
                        editionTitle: previewRecord.editionTitle,
                        plateNumber: previewRecord.plateNumber,
                        sourceVersion: previewRecord.sourceVersion,
                        tags: previewRecord.tags,
                        visibility: previewRecord.visibility,
                        publicationAuthorized: previewRecord.publicationAuthorized,
                      }}
                      variant="inline"
                      showLabels
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={() => void handleBindSingleRelation(previewRecord)}
                      disabled={isBinding}
                      className="min-h-[36px] px-4 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Insert into Studio Context
                    </button>
                  </div>
                </div>
              )}

              {/* Open Desk & Pocket Unified Reference Grid */}
              {(activeCabinet === 'open_desk' || activeCabinet === 'pocket') && (
                <>
                  {filteredRelations.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-nous-border bg-nous-panel/40 text-center space-y-2">
                      <DestinationGlyph
                        kind={activeCabinet === 'open_desk' ? 'open_desk' : 'pocket'}
                        active={false}
                        className="text-3xl text-nous-subtle"
                      />
                      <p className="font-serif italic text-lg text-nous-text">
                        {activeCabinet === 'open_desk'
                          ? 'Your Open Desk is clear.'
                          : 'Nothing saved in Pocket matches this filter.'}
                      </p>
                      <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto leading-relaxed">
                        {activeCabinet === 'open_desk'
                          ? 'Tap ♧ on any generated image, zine plate, Wardrobe piece, Edit card, Scry finding, or Proscenium edition to activate it here for Studio composition.'
                          : 'Tap ♡ anywhere in Mimi to collect visual references, plates, objects, and discoveries without leaving your flow.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {filteredRelations.map((rec) => {
                        const isSelected = selectedRelationIds.includes(rec.canonicalObjectId);
                        const isAlreadyBound = activeBoundSourceIds.includes(rec.canonicalObjectId);
                        return (
                          <div
                            key={rec.id}
                            data-testid="unified-reference-card"
                            className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                              isSelected
                                ? 'border-[#109E6C] bg-[#E6F7F0]/45 dark:bg-emerald-950/35 shadow-xs'
                                : 'border-nous-border bg-nous-panel hover:border-nous-subtle'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() => toggleSelectRelation(rec.canonicalObjectId)}
                                aria-pressed={isSelected}
                                aria-label={`Select ${rec.title} for Studio context`}
                                className="relative shrink-0 cursor-pointer group"
                              >
                                {rec.imageUrl ? (
                                  <img
                                    src={rec.imageUrl}
                                    alt={rec.title}
                                    referrerPolicy="no-referrer"
                                    className="w-14 h-14 rounded-xl object-cover border border-nous-border"
                                  />
                                ) : (
                                  <div className="w-14 h-14 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center">
                                    <DestinationGlyph
                                      kind={activeCabinet === 'open_desk' ? 'open_desk' : 'pocket'}
                                      active={true}
                                      className="text-lg text-nous-subtle"
                                    />
                                  </div>
                                )}
                                <span
                                  className={`absolute -top-1.5 -left-1.5 w-5 h-5 rounded-md border flex items-center justify-center text-[10px] ${
                                    isSelected
                                      ? 'bg-[#109E6C] border-[#109E6C] text-white'
                                      : 'bg-nous-surface border-nous-border text-transparent'
                                  }`}
                                >
                                  <Check size={11} />
                                </span>
                              </button>

                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle truncate">
                                    {CHAMBER_DISPLAY_LABELS[rec.sourceChamber]}
                                    {rec.plateNumber !== undefined ? ` · Plate ${rec.plateNumber}` : ''}
                                  </span>
                                  {isAlreadyBound && (
                                    <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold shrink-0">
                                      Active
                                    </span>
                                  )}
                                </div>
                                <h4 className="font-serif italic text-base text-nous-text truncate">
                                  {rec.title}
                                </h4>
                                <p className="font-mono text-[10px] text-nous-subtle truncate">
                                  {rec.tags.length > 0
                                    ? rec.tags.slice(0, 3).join(' · ')
                                    : rec.subtitle || rec.canonicalObjectId}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-nous-border/50">
                              <DestinationControls
                                uid={userId}
                                item={{
                                  canonicalObjectId: rec.canonicalObjectId,
                                  sourceType: rec.sourceType,
                                  sourceChamber: rec.sourceChamber,
                                  title: rec.title,
                                  subtitle: rec.subtitle,
                                  excerpt: rec.excerpt,
                                  imageUrl: rec.imageUrl,
                                  editionId: rec.editionId,
                                  editionTitle: rec.editionTitle,
                                  plateNumber: rec.plateNumber,
                                  sourceVersion: rec.sourceVersion,
                                  tags: rec.tags,
                                  visibility: rec.visibility,
                                  publicationAuthorized: rec.publicationAuthorized,
                                }}
                                variant="inline"
                                size="sm"
                              />

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPreviewRecord(rec)}
                                  title="Preview reference details"
                                  className="min-h-[32px] px-2 rounded-lg border border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text font-mono text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye size={11} />
                                  <span>Preview</span>
                                </button>

                                {isAlreadyBound && onRemoveActiveBinding ? (
                                  <button
                                    type="button"
                                    onClick={() => onRemoveActiveBinding(rec.canonicalObjectId)}
                                    title="Remove from Studio active context without deleting original"
                                    className="min-h-[32px] px-2 rounded-lg border border-nous-border bg-nous-base text-nous-subtle hover:text-rose-600 font-mono text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 size={11} />
                                    <span>Unbind</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => toggleSelectRelation(rec.canonicalObjectId)}
                                    className={`min-h-[32px] px-2.5 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors ${
                                      isSelected
                                        ? 'bg-[#109E6C] text-white'
                                        : 'border border-nous-border bg-nous-base text-nous-text hover:border-[#109E6C]'
                                    }`}
                                  >
                                    {isSelected ? 'Selected' : 'Select'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Multi-select batch action bar */}
                  {selectedRelationIds.length > 0 && (
                    <div className="sticky bottom-0 p-3.5 rounded-2xl border border-[#109E6C]/50 bg-nous-surface/95 backdrop-blur-md shadow-lg flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-xs text-nous-text">
                        {selectedRelationIds.length} reference{selectedRelationIds.length === 1 ? '' : 's'} selected · canonical IDs preserved
                      </span>
                      <div className="flex items-center gap-2">
                        {activeCabinet === 'open_desk' && (
                          <button
                            type="button"
                            onClick={() => {
                              for (const cid of selectedRelationIds) {
                                removeFromDestination(userId, cid, 'open_desk');
                              }
                              setSelectedRelationIds([]);
                            }}
                            className="min-h-[38px] px-3 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                          >
                            Clear from Desk
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid="reference-drawer-insert-selected-btn"
                          onClick={() => void handleBindSelectedRelations()}
                          disabled={isBinding}
                          className="min-h-[38px] px-4 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold cursor-pointer"
                        >
                          Compile into Studio ({selectedRelationIds.length})
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Shared Query Intelligence Cross-Chamber Results */}
              {activeCabinet === 'query_all' && crossChamberQueryResult && (
                <div className="space-y-3" data-testid="reference-drawer-query-all-panel">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    <span>Shared Query Contract v1</span>
                    <span aria-hidden="true">·</span>
                    <span>Intent: {crossChamberQueryResult.compiledQuery.intent.replace(/_/g, ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{crossChamberQueryResult.items.length} authorized matches</span>
                  </div>

                  {crossChamberQueryResult.items.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-nous-border bg-nous-panel/40 text-center space-y-1.5">
                      <p className="font-serif italic text-lg text-nous-text">
                        No authorized cross-chamber items match this query.
                      </p>
                      <p className="font-mono text-[10px] text-nous-subtle">
                        Try a material, chamber name, saved title, or structured JSON query.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-nous-border/70 border-t border-b border-nous-border/70">
                      {crossChamberQueryResult.items.map((item) => {
                        const isAlreadyBound = activeBoundSourceIds.includes(item.canonicalId);
                        return (
                          <div
                            key={item.id}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {item.imageUrl && (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-11 rounded-xl object-cover border border-nous-border shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <span className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle truncate">
                                  {MIMI_QUERY_SOURCE_LABELS[item.sourceChamber]} · {item.relevanceReason}
                                </span>
                                <h4 className="font-serif italic text-[17px] text-nous-text truncate">
                                  {item.title}
                                </h4>
                                <span className="block font-mono text-[9.5px] text-nous-subtle truncate">
                                  {item.provenanceLabel}
                                </span>
                              </div>
                            </div>
                            {isAlreadyBound && onRemoveActiveBinding ? (
                              <button
                                type="button"
                                onClick={() => onRemoveActiveBinding(item.canonicalId)}
                                className="min-h-[34px] px-3 rounded-full border border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-rose-600 cursor-pointer shrink-0"
                              >
                                Unbind
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleBindCrossChamberItem(item)}
                                className="min-h-[34px] px-3.5 rounded-full bg-[#141413] dark:bg-[#F7F6F3] text-[#F7F6F3] dark:text-[#141413] font-mono text-[10px] uppercase tracking-wider hover:opacity-90 cursor-pointer shrink-0 whitespace-nowrap"
                              >
                                Route to Studio →
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Dolls Cabinet */}
              {activeCabinet === 'dolls' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredDolls.map((doll) => (
                    <button
                      key={doll.id}
                      type="button"
                      onClick={() => setSelectedDoll(doll)}
                      className="p-4 rounded-2xl border border-nous-border bg-nous-panel hover:border-nous-text text-left transition-all flex items-start gap-3 group shadow-2xs cursor-pointer"
                    >
                      {doll.canonicalPortraitUrl ? (
                        <img
                          src={doll.canonicalPortraitUrl}
                          alt={doll.name}
                          className="w-14 h-14 rounded-xl object-cover border border-nous-border shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center shrink-0">
                          <User size={20} className="text-nous-subtle" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <h4 className="font-serif italic text-lg text-nous-text truncate">
                            {doll.name}
                          </h4>
                          <ChevronRight size={14} className="text-nous-subtle group-hover:translate-x-0.5 transition-transform" />
                        </div>
                        <p className="font-mono text-[10px] text-nous-subtle truncate">
                          {doll.appearanceTraits.slice(0, 3).join(' · ')}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Treatments Cabinet */}
              {activeCabinet === 'treatments' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredTreatments.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTreatment(t)}
                      className="p-4 rounded-2xl border border-nous-border bg-nous-panel hover:border-nous-text text-left transition-all space-y-1 shadow-2xs cursor-pointer"
                    >
                      <span className="font-mono text-[9px] uppercase tracking-wider text-amber-600 font-bold block">
                        TREATMENT RECIPE
                      </span>
                      <h4 className="font-serif italic text-lg text-nous-text">{t.name}</h4>
                      <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                        {t.description}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Step 2: Configure Reference Intent & Roles */
            <div className="space-y-6 animate-in fade-in duration-150">
              <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  {selectedDoll?.canonicalPortraitUrl ? (
                    <img
                      src={selectedDoll.canonicalPortraitUrl}
                      alt={selectedDoll.name}
                      className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center shrink-0">
                      <Sparkles size={18} className="text-[#109E6C]" />
                    </div>
                  )}

                  <div>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#109E6C] font-bold block">
                      SELECTED REFERENCE
                    </span>
                    <h4 className="font-serif italic text-xl text-nous-text">
                      {selectedDoll?.name || selectedPocketItem?.content.zineTitle || selectedTreatment?.name}
                    </h4>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDoll(null);
                    setSelectedPocketItem(null);
                    setSelectedTreatment(null);
                  }}
                  className="px-3 py-1 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Change item
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                    Reference Intent · Choose Roles
                  </span>
                  <span className="font-mono text-xs font-bold text-[#109E6C]">
                    {selectedRoles.length} selected
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {roleDefinitions.map((def) => {
                    const active = selectedRoles.includes(def.role);
                    return (
                      <button
                        key={def.role}
                        type="button"
                        onClick={() => toggleRole(def.role)}
                        className={`p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 border-[#109E6C] text-[#0D7A53] dark:text-emerald-300 shadow-xs'
                            : 'bg-nous-surface border-nous-border text-nous-text hover:border-nous-text shadow-2xs'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                            active
                              ? 'bg-[#109E6C] border-[#109E6C] text-white'
                              : 'border-nous-border bg-nous-panel'
                          }`}
                        >
                          {active && <Check size={12} />}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <span className="font-mono text-xs font-bold uppercase tracking-wider block">
                            {def.title}
                          </span>
                          <p className="font-sans text-[11px] text-nous-subtle leading-tight">
                            {def.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 p-4 rounded-2xl border border-nous-border bg-nous-panel">
                <div className="flex items-center justify-between font-mono text-xs uppercase tracking-wider text-nous-text">
                  <span>Influence Strength</span>
                  <span className="font-bold text-[#109E6C]">{influenceStrength}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={influenceStrength}
                  onChange={(e) => setInfluenceStrength(Number(e.target.value))}
                  className="w-full accent-[#109E6C] cursor-pointer"
                />
              </div>

              {bindingError && (
                <p role="alert" className="text-xs font-sans text-rose-600 dark:text-rose-400">
                  {bindingError}
                </p>
              )}

              <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-panel flex items-start gap-2.5 text-xs text-nous-subtle">
                <Lock size={14} className="text-[#0D7A53] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  Binding references this canonical item for your current Studio draft only. It does not duplicate the source record or grant publication rights.
                </p>
              </div>

              <button
                type="button"
                onClick={handleConfirmBinding}
                disabled={isBinding || selectedRoles.length === 0}
                className="w-full min-h-[44px] py-3.5 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-40 transition-opacity shadow-2xs cursor-pointer"
              >
                <Check size={15} />
                <span>Bind Reference to Studio Worktable</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
