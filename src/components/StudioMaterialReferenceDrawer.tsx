import React, { useMemo, useState } from 'react';
import type {
  EditReport,
  MaterialReference,
  MaterialReferenceFidelity,
  MaterialReferenceIntent,
  UniversalReference,
  WardrobeItem,
} from '../types';
import {
  buildEditAlias,
  buildWardrobeAlias,
  createEditMaterialReference,
  createWardrobeMaterialReference,
  deriveMaterialPassport,
  getIntentMeta,
  MATERIAL_REFERENCE_FIDELITY_OPTIONS,
  MATERIAL_REFERENCE_INTENTS,
} from '../utils/materialReferenceResolver';
import {
  buildEntityAlias,
  ConcordanceLibrarySnapshot,
  createUniversalReference,
} from '../utils/universalReferenceCompiler';
import { formatStarTag } from '../utils/starTagLedger';
import { Check, Layers, Search, Shirt, Sliders, X } from 'lucide-react';

interface StudioMaterialReferenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  wardrobeItems: WardrobeItem[];
  edits: EditReport[];
  activeReferences: MaterialReference[];
  onAddReference: (ref: MaterialReference) => void;
  onUpdateReference: (referenceId: string, patch: Partial<MaterialReference>) => void;
  onRemoveReference: (referenceId: string) => void;
  onInsertAliasIntoPrompt?: (aliasToken: string) => void;
  concordanceLibrary?: ConcordanceLibrarySnapshot;
  concordanceReferences?: UniversalReference[];
  onAddConcordanceRef?: (ref: UniversalReference) => void;
  onUpdateConcordanceRef?: (referenceId: string, patch: Partial<UniversalReference>) => void;
  onRemoveConcordanceRef?: (referenceId: string) => void;
}

export const StudioMaterialReferenceDrawer: React.FC<StudioMaterialReferenceDrawerProps> = ({
  isOpen,
  onClose,
  wardrobeItems,
  edits,
  activeReferences,
  onAddReference,
  onUpdateReference,
  onRemoveReference,
  onInsertAliasIntoPrompt,
  concordanceLibrary,
  concordanceReferences = [],
  onAddConcordanceRef,
  onUpdateConcordanceRef,
  onRemoveConcordanceRef,
}) => {
  const [tab, setTab] = useState<'wardrobe' | 'edits' | 'concordance' | 'active'>('wardrobe');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    wardrobeItems.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set);
  }, [wardrobeItems]);

  const filteredWardrobe = useMemo(() => {
    const q = query.trim().toLowerCase();
    return wardrobeItems.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!q) return true;
      const passport = deriveMaterialPassport(item);
      const starTag = formatStarTag(item.starTag || item.title, item.id);
      const haystack = [
        item.title,
        item.brandOrMaker,
        item.category,
        item.materials,
        item.color,
        item.silhouette,
        item.care,
        item.specimenCode,
        starTag,
        buildWardrobeAlias(item),
        ...(item.aliases || []),
        ...(item.aestheticTags || []),
        ...passport.materials,
        ...passport.colors,
        ...passport.textures,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [wardrobeItems, query, categoryFilter]);

  const filteredEdits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return edits.filter((edit) => {
      if (!q) return true;
      const haystack = [
        edit.title,
        edit.subtitle,
        edit.editorialThesis,
        buildEditAlias(edit),
        ...(edit.aestheticTags || []),
        ...(edit.motifs || []).map((m) => m.label),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [edits, query]);

  if (!isOpen) return null;

  const findActiveRef = (sourceType: 'wardrobe_item' | 'edit', sourceId: string) =>
    activeReferences.find((r) => r.sourceType === sourceType && r.sourceId === sourceId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-material-ref-drawer-title"
      data-testid="studio-material-reference-drawer"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/55 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-2xl h-full bg-[#FAF8F5] dark:bg-[#141413] text-[#141413] dark:text-[#F4F0E8] border-l border-black/15 dark:border-white/15 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-black/10 dark:border-white/10 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
                Studio Reference Resolver · Wardrobe &amp; The Edit
              </div>
              <h2
                id="studio-material-ref-drawer-title"
                className="font-serif italic text-2xl sm:text-3xl leading-tight"
              >
                Material &amp; Curatorial References
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Attach canonical Wardrobe specimens or saved Edits by stable ID and specify how each should shape your edition.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Material Reference Picker"
              className="w-9 h-9 rounded-full border border-black/15 dark:border-white/15 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:border-black dark:hover:border-white transition-colors cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>

          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Reference sources"
            className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'wardrobe'}
              onClick={() => setTab('wardrobe')}
              className={`px-2 py-2 rounded-md font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'wardrobe'
                  ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-white'
              }`}
            >
              Wardrobe ({wardrobeItems.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'edits'}
              onClick={() => setTab('edits')}
              className={`px-2 py-2 rounded-md font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'edits'
                  ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-white'
              }`}
            >
              Edit ({edits.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'concordance'}
              data-testid="studio-ref-tab-concordance"
              onClick={() => setTab('concordance')}
              className={`px-2 py-2 rounded-md font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'concordance'
                  ? 'bg-white dark:bg-zinc-900 text-[#141413] dark:text-white font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-white'
              }`}
            >
              Chambers
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'active'}
              onClick={() => setTab('active')}
              className={`px-2 py-2 rounded-md font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'active'
                  ? 'bg-white dark:bg-zinc-900 text-[#0D7A53] dark:text-emerald-400 font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#141413] dark:hover:text-white'
              }`}
            >
              Bound ({activeReferences.length + concordanceReferences.length})
            </button>
          </div>

          {/* Search Bar */}
          {tab !== 'active' && (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    tab === 'wardrobe'
                      ? 'Search by name, brand, material, color, *specimen-tag, or @alias…'
                      : 'Search saved Edits by title, thesis, motif, or @alias…'
                  }
                  aria-label="Search material references"
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-black/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#0D7A53]"
                />
              </div>
              {tab === 'wardrobe' && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter Wardrobe category"
                  className="px-3 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-black/15 dark:border-white/15 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
          {tab === 'wardrobe' && (
            <>
              {filteredWardrobe.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-black/15 dark:border-white/15 rounded-xl space-y-2">
                  <Shirt size={22} className="mx-auto text-zinc-400" />
                  <p className="font-serif italic text-sm text-zinc-600 dark:text-zinc-400">
                    No Wardrobe specimens match this query.
                  </p>
                </div>
              ) : (
                filteredWardrobe.map((item) => {
                  const bound = findActiveRef('wardrobe_item', item.id);
                  const alias = buildWardrobeAlias(item);
                  const starTag = formatStarTag(item.starTag || item.title, item.id);
                  const passport = deriveMaterialPassport(item);
                  const primaryThumb =
                    item.assetDataUrl ||
                    item.images?.find((img) => img.isPrimary)?.url ||
                    item.images?.[0]?.url ||
                    item.imageUrl ||
                    '';
                  const isUserUpload = !item.isDemoRecord;
                  return (
                    <div
                      key={item.id}
                      data-testid={`studio-wardrobe-item-${item.id}`}
                      className={`p-4 rounded-xl border transition-colors ${
                        bound
                          ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                          : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {primaryThumb ? (
                            <img
                              src={primaryThumb}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-12 h-14 rounded-lg object-cover border border-black/10 dark:border-white/10 shrink-0 bg-stone-100 dark:bg-zinc-800"
                            />
                          ) : (
                            <div className="w-12 h-14 rounded-lg border border-black/10 dark:border-white/10 shrink-0 bg-stone-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400">
                              <Shirt size={16} />
                            </div>
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 truncate">
                              {starTag} · {alias} · {item.category}
                              {isUserUpload ? ' · Uploaded' : ''}
                            </div>
                            <h3 className="font-serif italic text-base font-medium truncate">
                              {item.title}
                            </h3>
                            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                              {[
                                item.brandOrMaker,
                                typeof item.purchasePrice === 'number' ? `$${item.purchasePrice}` : '',
                                passport.colors.slice(0, 2).join('/'),
                                passport.materials.slice(0, 1).join(', '),
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onInsertAliasIntoPrompt && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onInsertAliasIntoPrompt(starTag);
                                  if (!bound) {
                                    onAddReference(createWardrobeMaterialReference(item));
                                  }
                                }}
                                title={`Insert specimen tag ${starTag} in prompt`}
                                className="px-2 py-1.5 rounded-lg border border-black/15 dark:border-white/15 font-mono text-[10px] hover:border-[#0D7A53] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                *Tag
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onInsertAliasIntoPrompt(alias);
                                  if (!bound) {
                                    onAddReference(createWardrobeMaterialReference(item));
                                  }
                                }}
                                title={`Insert ${alias} in prompt`}
                                className="px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 font-mono text-[10px] hover:border-[#0D7A53] cursor-pointer whitespace-nowrap shrink-0"
                              >
                                @Mention
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (bound) {
                                onRemoveReference(bound.referenceId);
                              } else {
                                onAddReference(createWardrobeMaterialReference(item));
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors ${
                              bound
                                ? 'bg-[#0D7A53] text-white'
                                : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                            }`}
                          >
                            {bound ? (
                              <>
                                <Check size={11} />
                                <span>Bound</span>
                              </>
                            ) : (
                              <span>Attach</span>
                            )}
                          </button>
                        </div>
                      </div>

                      {bound && (
                        <div className="mt-3 pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500">
                              Intent
                            </span>
                            <select
                              value={bound.intent}
                              onChange={(e) =>
                                onUpdateReference(bound.referenceId, {
                                  intent: e.target.value as MaterialReferenceIntent,
                                })
                              }
                              aria-label={`Reference intent for ${item.title}`}
                              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 font-mono text-[10px] cursor-pointer"
                            >
                              {MATERIAL_REFERENCE_INTENTS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500 ml-1">
                              Fidelity
                            </span>
                            <select
                              value={bound.fidelity}
                              onChange={(e) =>
                                onUpdateReference(bound.referenceId, {
                                  fidelity: e.target.value as MaterialReferenceFidelity,
                                })
                              }
                              aria-label={`Reference fidelity for ${item.title}`}
                              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 font-mono text-[10px] cursor-pointer"
                            >
                              {MATERIAL_REFERENCE_FIDELITY_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                            {getIntentMeta(bound.intent).directive}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'edits' && (
            <>
              {filteredEdits.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-black/15 dark:border-white/15 rounded-xl space-y-2">
                  <Layers size={22} className="mx-auto text-zinc-400" />
                  <p className="font-serif italic text-sm text-zinc-600 dark:text-zinc-400">
                    No saved Curatorial Edits found yet. Save a compilation in The Edit chamber to reference it here.
                  </p>
                </div>
              ) : (
                filteredEdits.map((edit) => {
                  const bound = findActiveRef('edit', edit.id);
                  const alias = buildEditAlias(edit);
                  const memberCount = edit.members?.length || edit.sourceSnapshotIds?.length || 0;
                  const approvedRelCount = (edit.relationships || []).filter(
                    (r) => r.approvalState === 'approved'
                  ).length;
                  return (
                    <div
                      key={edit.id}
                      className={`p-4 rounded-xl border transition-colors space-y-3 ${
                        bound
                          ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                          : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                            {alias} · {memberCount} linked item{memberCount === 1 ? '' : 's'} · {approvedRelCount} approved relationship{approvedRelCount === 1 ? '' : 's'}
                          </div>
                          <h3 className="font-serif italic text-base font-medium">
                            {edit.title}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                            {edit.editorialThesis}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onInsertAliasIntoPrompt && (
                            <button
                              type="button"
                              onClick={() => {
                                onInsertAliasIntoPrompt(alias);
                                if (!bound) {
                                  onAddReference(createEditMaterialReference(edit));
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 font-mono text-[10px] hover:border-[#0D7A53] cursor-pointer"
                            >
                              @Mention
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (bound) {
                                onRemoveReference(bound.referenceId);
                              } else {
                                onAddReference(createEditMaterialReference(edit));
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer ${
                              bound
                                ? 'bg-[#0D7A53] text-white'
                                : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                            }`}
                          >
                            {bound ? (
                              <>
                                <Check size={11} />
                                <span>Bound</span>
                              </>
                            ) : (
                              <span>Attach Edit</span>
                            )}
                          </button>
                        </div>
                      </div>

                      {bound && (
                        <div className="pt-3 border-t border-black/10 dark:border-white/10 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500">
                              Intent
                            </span>
                            <select
                              value={bound.intent}
                              onChange={(e) =>
                                onUpdateReference(bound.referenceId, {
                                  intent: e.target.value as MaterialReferenceIntent,
                                })
                              }
                              aria-label={`Reference intent for Edit ${edit.title}`}
                              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 font-mono text-[10px] cursor-pointer"
                            >
                              {MATERIAL_REFERENCE_INTENTS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500 ml-1">
                              Fidelity
                            </span>
                            <select
                              value={bound.fidelity}
                              onChange={(e) =>
                                onUpdateReference(bound.referenceId, {
                                  fidelity: e.target.value as MaterialReferenceFidelity,
                                })
                              }
                              aria-label={`Reference fidelity for Edit ${edit.title}`}
                              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 font-mono text-[10px] cursor-pointer"
                            >
                              {MATERIAL_REFERENCE_FIDELITY_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Optional member subset picker when Edit links canonical Wardrobe items */}
                          {Array.isArray(edit.members) && edit.members.length > 0 && (
                            <div className="space-y-1">
                              <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500 block">
                                Included Wardrobe Members (leave all unchecked for full set)
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {edit.members.map((m) => {
                                  const wItem = wardrobeItems.find((w) => w.id === m.itemId);
                                  const label = wItem?.title || m.itemId;
                                  const isSubsetActive = Array.isArray(bound.selectedItemIds) && bound.selectedItemIds.length > 0;
                                  const isChecked = isSubsetActive
                                    ? bound.selectedItemIds!.includes(m.itemId)
                                    : false;
                                  return (
                                    <button
                                      key={m.itemId}
                                      type="button"
                                      onClick={() => {
                                        const current = bound.selectedItemIds || [];
                                        const next = current.includes(m.itemId)
                                          ? current.filter((id) => id !== m.itemId)
                                          : [...current, m.itemId];
                                        onUpdateReference(bound.referenceId, {
                                          selectedItemIds: next.length > 0 ? next : undefined,
                                        });
                                      }}
                                      className={`px-2 py-1 rounded border font-mono text-[10px] cursor-pointer transition-colors ${
                                        isChecked
                                          ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                                          : 'border-black/15 dark:border-white/15 text-zinc-700 dark:text-zinc-300'
                                      }`}
                                    >
                                      {label} · {m.role}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === 'concordance' && (
            <div className="space-y-5" data-testid="concordance-chambers-picker">
              {/* Darkroom Treatments */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Darkroom Treatments · Explicit Opt-In ({concordanceLibrary?.treatments?.length || 0})
                </div>
                {(concordanceLibrary?.treatments || []).slice(0, 8).map((tr) => {
                  const bound = concordanceReferences.find(
                    (r) => r.sourceType === 'darkroom_treatment' && r.sourceId === tr.id
                  );
                  const alias = buildEntityAlias('darkroom_treatment', tr.name, tr.catalogueCode);
                  return (
                    <div
                      key={tr.id}
                      className={`p-3.5 rounded-xl border ${
                        bound
                          ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                          : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                      } space-y-2`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                            {alias} · {tr.catalogueCode || 'TN'} · v{tr.version || 1}
                          </div>
                          <p className="font-serif italic text-base truncate">{tr.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (bound && onRemoveConcordanceRef) {
                              onRemoveConcordanceRef(bound.referenceId);
                            } else if (onAddConcordanceRef) {
                              onAddConcordanceRef(
                                createUniversalReference({
                                  sourceType: 'darkroom_treatment',
                                  sourceId: tr.id,
                                  sourceVersion: tr.version || 1,
                                  displayLabel: tr.name,
                                  aliasToken: alias,
                                  intent: 'composition',
                                  fidelity: 'interpretive',
                                  authorizedFields: ['metadata', 'directives'],
                                  publicationPermission: true,
                                  strength: 75,
                                })
                              );
                            }
                          }}
                          className={`px-3 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                            bound
                              ? 'bg-[#0D7A53] text-white'
                              : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                          }`}
                        >
                          {bound ? 'Bound' : 'Attach'}
                        </button>
                      </div>
                      {bound && onUpdateConcordanceRef && (
                        <div className="flex items-center gap-3 pt-1 font-mono text-[10px]">
                          <span className="text-zinc-500">Strength: {bound.strength ?? 75}%</span>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            step={5}
                            value={bound.strength ?? 75}
                            onChange={(e) =>
                              onUpdateConcordanceRef(bound.referenceId, {
                                strength: Number(e.target.value),
                              })
                            }
                            aria-label={`Treatment strength for ${tr.name}`}
                            className="flex-1 accent-[#0D7A53]"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Scry Research Findings */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Scry Research Findings ({concordanceLibrary?.scryFindings?.length || 0})
                </div>
                {(concordanceLibrary?.scryFindings || []).slice(0, 6).map((f) => {
                  const bound = concordanceReferences.find(
                    (r) => r.sourceType === 'scry_finding' && r.sourceId === f.id
                  );
                  const alias = buildEntityAlias('scry_finding', f.title);
                  return (
                    <div
                      key={f.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        bound
                          ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                          : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                          {alias} · Scry
                        </div>
                        <p className="font-serif italic text-sm truncate">{f.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (bound && onRemoveConcordanceRef) {
                            onRemoveConcordanceRef(bound.referenceId);
                          } else if (onAddConcordanceRef) {
                            onAddConcordanceRef(
                              createUniversalReference({
                                sourceType: 'scry_finding',
                                sourceId: f.id,
                                sourceVersion: 1,
                                displayLabel: f.title,
                                aliasToken: alias,
                                intent: 'research',
                                fidelity: 'literal',
                                authorizedFields: ['metadata', 'research', 'directives'],
                                publicationPermission: true,
                              })
                            );
                          }
                        }}
                        className={`px-3 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer shrink-0 ${
                          bound
                            ? 'bg-[#0D7A53] text-white'
                            : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                        }`}
                      >
                        {bound ? 'Bound' : 'Attach'}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* 6-Dimension Aesthetic Signature */}
              {concordanceLibrary?.aestheticSignature && (
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Approved Aesthetic Signature Dimensions
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Object.values(concordanceLibrary.aestheticSignature.dimensions).map((dim) => {
                      const bound = concordanceReferences.find(
                        (r) => r.sourceType === 'signature_dimension' && r.sourceId === dim.key
                      );
                      return (
                        <div
                          key={dim.key}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                            bound
                              ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                              : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                              {dim.aliasToken}
                            </div>
                            <p className="text-xs font-medium truncate">{dim.title}</p>
                            <p className="font-mono text-[9px] text-zinc-500 tabular-nums">
                              {dim.approvedCount} approved · {dim.proposedCount} proposed
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (bound && onRemoveConcordanceRef) {
                                onRemoveConcordanceRef(bound.referenceId);
                              } else if (onAddConcordanceRef) {
                                onAddConcordanceRef(
                                  createUniversalReference({
                                    sourceType: 'signature_dimension',
                                    sourceId: dim.key,
                                    sourceVersion: 1,
                                    displayLabel: dim.title,
                                    aliasToken: dim.aliasToken,
                                    intent: dim.key === 'visual' ? 'composition' : 'narrative',
                                    fidelity: 'interpretive',
                                    authorizedFields: ['metadata', 'directives'],
                                    publicationPermission: false,
                                  })
                                );
                              }
                            }}
                            className={`px-2.5 py-1 rounded-lg font-mono text-[9.5px] uppercase tracking-wider cursor-pointer shrink-0 ${
                              bound
                                ? 'bg-[#0D7A53] text-white'
                                : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                            }`}
                          >
                            {bound ? 'Bound' : 'Attach'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Previous Zines & Continuum Motifs */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Previous Zines ({concordanceLibrary?.previousZines?.length || 0}) &amp; Motifs ({concordanceLibrary?.motifs?.length || 0})
                </div>
                {(concordanceLibrary?.motifs || []).slice(0, 5).map((m) => {
                  const bound = concordanceReferences.find(
                    (r) => r.sourceType === 'motif' && r.sourceId === m.id
                  );
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        bound
                          ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                          : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                          {m.motifCode} · {m.aliasToken}
                        </div>
                        <p className="font-serif italic text-sm truncate">{m.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (bound && onRemoveConcordanceRef) {
                            onRemoveConcordanceRef(bound.referenceId);
                          } else if (onAddConcordanceRef) {
                            onAddConcordanceRef(
                              createUniversalReference({
                                sourceType: 'motif',
                                sourceId: m.id,
                                sourceVersion: Math.max(1, m.appearances.length),
                                displayLabel: `${m.motifCode} · ${m.title}`,
                                aliasToken: m.aliasToken,
                                intent: 'narrative',
                                fidelity: 'interpretive',
                                authorizedFields: ['metadata', 'directives'],
                                publicationPermission: true,
                                motifAction: 'echo',
                              })
                            );
                          }
                        }}
                        className={`px-3 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer shrink-0 ${
                          bound
                            ? 'bg-[#0D7A53] text-white'
                            : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                        }`}
                      >
                        {bound ? 'Bound' : 'Attach'}
                      </button>
                    </div>
                  );
                })}
                {(concordanceLibrary?.previousZines || []).slice(0, 6).map((z) => {
                  const bound = concordanceReferences.find(
                    (r) => r.sourceType === 'previous_zine' && r.sourceId === z.id
                  );
                  const alias = buildEntityAlias('previous_zine', z.title, z.slug);
                  return (
                    <div
                      key={z.id}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                        bound
                          ? 'border-[#0D7A53] bg-[#0D7A53]/[0.06] dark:bg-emerald-950/30'
                          : 'border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                          {alias} · Previous Zine · Rev {z.revisionNumber || 1}
                        </div>
                        <p className="font-serif italic text-sm truncate">{z.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (bound && onRemoveConcordanceRef) {
                            onRemoveConcordanceRef(bound.referenceId);
                          } else if (onAddConcordanceRef) {
                            onAddConcordanceRef(
                              createUniversalReference({
                                sourceType: 'previous_zine',
                                sourceId: z.id,
                                sourceVersion: z.revisionNumber || 1,
                                displayLabel: z.title,
                                aliasToken: alias,
                                intent: 'narrative',
                                fidelity: 'interpretive',
                                authorizedFields: ['metadata', 'directives'],
                                publicationPermission: Boolean(z.isPublic),
                              })
                            );
                          }
                        }}
                        className={`px-3 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider cursor-pointer shrink-0 ${
                          bound
                            ? 'bg-[#0D7A53] text-white'
                            : 'border border-black/20 dark:border-white/20 hover:border-[#0D7A53]'
                        }`}
                      >
                        {bound ? 'Bound' : 'Attach'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'active' && (
            <>
              {activeReferences.length === 0 && concordanceReferences.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-black/15 dark:border-white/15 rounded-xl space-y-2">
                  <Sliders size={22} className="mx-auto text-zinc-400" />
                  <p className="font-serif italic text-sm text-zinc-600 dark:text-zinc-400">
                    No Concordance or material references bound to this Studio session yet.
                  </p>
                </div>
              ) : (
                <>
                  {concordanceReferences.map((cref) => (
                    <div
                      key={cref.referenceId}
                      className="p-4 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900/70 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                          {cref.sourceType.replace(/_/g, ' ').toUpperCase()} · {cref.aliasToken || cref.sourceId} · v{cref.sourceVersion}
                        </div>
                        <h3 className="font-serif italic text-base truncate">
                          {cref.displayLabel || cref.sourceId}
                        </h3>
                        <p className="font-mono text-[9.5px] text-zinc-500">
                          Intent: {cref.intent} · Fidelity: {cref.fidelity}
                          {typeof cref.strength === 'number' ? ` · Strength ${cref.strength}%` : ''}
                        </p>
                      </div>
                      {onRemoveConcordanceRef && (
                        <button
                          type="button"
                          onClick={() => onRemoveConcordanceRef(cref.referenceId)}
                          className="text-xs font-mono text-zinc-500 hover:text-red-600 cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  {activeReferences.map((ref) => (
                  <div
                    key={ref.referenceId}
                    className="p-4 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900/70 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                          {ref.sourceType === 'edit' ? 'CURATORIAL EDIT' : 'WARDROBE SPECIMEN'} ·{' '}
                          {ref.aliasToken || ref.sourceId} · v{ref.sourceVersion}
                        </div>
                        <h3 className="font-serif italic text-lg">
                          {ref.displayLabel || ref.sourceId}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveReference(ref.referenceId)}
                        className="text-xs font-mono text-zinc-500 hover:text-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 block">
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500 block">
                          Reference Intent
                        </span>
                        <select
                          value={ref.intent}
                          onChange={(e) =>
                            onUpdateReference(ref.referenceId, {
                              intent: e.target.value as MaterialReferenceIntent,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 font-mono text-[11px]"
                        >
                          {MATERIAL_REFERENCE_INTENTS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1 block">
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500 block">
                          Fidelity
                        </span>
                        <select
                          value={ref.fidelity}
                          onChange={(e) =>
                            onUpdateReference(ref.referenceId, {
                              fidelity: e.target.value as MaterialReferenceFidelity,
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 font-mono text-[11px]"
                        >
                          {MATERIAL_REFERENCE_FIDELITY_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {getIntentMeta(ref.intent).directive}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-black/10 dark:border-white/10 font-mono text-[10px]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ref.includeMetadata}
                          onChange={(e) =>
                            onUpdateReference(ref.referenceId, {
                              includeMetadata: e.target.checked,
                            })
                          }
                        />
                        <span>Metadata</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ref.includeImages}
                          onChange={(e) =>
                            onUpdateReference(ref.referenceId, {
                              includeImages: e.target.checked,
                            })
                          }
                        />
                        <span>Images</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ref.includeCommentary}
                          onChange={(e) =>
                            onUpdateReference(ref.referenceId, {
                              includeCommentary: e.target.checked,
                            })
                          }
                        />
                        <span>Commentary</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ref.publicationPermission}
                          onChange={(e) =>
                            onUpdateReference(ref.referenceId, {
                              publicationPermission: e.target.checked,
                            })
                          }
                        />
                        <span>Public Export OK</span>
                      </label>
                    </div>
                  </div>
                  ))}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-black/10 dark:border-white/10 flex items-center justify-between bg-[#F4F0E8] dark:bg-zinc-950">
          <div className="font-mono text-[10px] tabular-nums text-zinc-600 dark:text-zinc-400">
            {activeReferences.length + concordanceReferences.length} active reference{activeReferences.length + concordanceReferences.length === 1 ? '' : 's'} · Stable ID resolution
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
