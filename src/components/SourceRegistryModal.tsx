import React, { useState } from 'react';
import { X, Search, Check, Filter, Layers, Bookmark, Image as ImageIcon, Sparkles, Plus } from 'lucide-react';
import { EditObject, EditOwnershipStatus } from '../utils/editIntelligenceDesk';

interface SourceRegistryModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableObjects: EditObject[];
  selectedObjectIds: string[];
  onToggleSelectObject: (objectId: string) => void;
  onBulkSelectObjects?: (objectIds: string[]) => void;
  onAddCustomExternalObject?: (obj: EditObject) => void;
}

export const SourceRegistryModal: React.FC<SourceRegistryModalProps> = ({
  isOpen,
  onClose,
  availableObjects,
  selectedObjectIds,
  onToggleSelectObject,
  onBulkSelectObjects,
  onAddCustomExternalObject,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick external object add state
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customCategory, setCustomCategory] = useState('Accessories');
  const [customUrl, setCustomUrl] = useState('');
  const [customWhySaved, setCustomWhySaved] = useState('');
  const [customImageUrl, setCustomImageUrl] = useState('');

  if (!isOpen) return null;

  const filteredObjects = availableObjects.filter((obj) => {
    const matchesFilter =
      selectedFilter === 'all' || obj.provenance.sourceEcosystemKind === selectedFilter;
    const matchesQuery =
      !searchQuery.trim() ||
      obj.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      obj.brandOrMaker.toLowerCase().includes(searchQuery.toLowerCase()) ||
      obj.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      obj.semioticTags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesFilter && matchesQuery;
  });

  const handleSelectAllFiltered = () => {
    if (!onBulkSelectObjects) return;
    const newIds = Array.from(
      new Set([...selectedObjectIds, ...filteredObjects.map((o) => o.id)])
    );
    onBulkSelectObjects(newIds);
  };

  const handleDeselectAllFiltered = () => {
    if (!onBulkSelectObjects) return;
    const filteredIdSet = new Set(filteredObjects.map((o) => o.id));
    const newIds = selectedObjectIds.filter((id) => !filteredIdSet.has(id));
    onBulkSelectObjects(newIds);
  };

  const handleCreateCustomObject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !onAddCustomExternalObject) return;

    const newObj: EditObject = {
      id: `custom_obj_${Date.now()}`,
      kind: 'reference',
      title: customTitle.trim(),
      sourceIds: [`source_ext_${Date.now()}`],
      collectionIds: ['col_external_links'],
      mediaIds: customImageUrl ? [`media_ext_${Date.now()}`] : [],
      mediaUrl: customImageUrl.trim() || undefined,
      category: customCategory,
      brandOrMaker: customBrand.trim() || 'Independent / Unknown',
      materials: 'Reference attribute',
      starTag: `*${customTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`,
      attributes: {
        externalUrl: customUrl.trim(),
      },
      semioticTags: [`*${customTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 16)}`],
      ownershipStatus: 'desired',
      evidenceIds: [],
      evidenceRecords: [
        {
          id: `ev_custom_${Date.now()}`,
          kind: 'source_citation',
          claim: `Manually accessioned reference from ${customUrl || 'external source'}.`,
          sourceCitation: customUrl || 'Manual entry',
          verifiedAt: new Date().toISOString(),
        },
      ],
      commerceOfferIds: customUrl ? [`offer_ext_${Date.now()}`] : [],
      commerceOffers: customUrl
        ? [
            {
              id: `offer_ext_${Date.now()}`,
              merchantName: customBrand.trim() || 'Outbound Merchant',
              merchantUrl: customUrl.trim(),
              availability: 'unknown',
              affiliateDisclosure: 'Independent external reference link.',
              isVerifiedUrl: false,
            },
          ]
        : [],
      verificationStatus: 'unverified',
      provenance: {
        originalUrl: customUrl.trim() || undefined,
        uploader: 'Curator Desk',
        collection: 'External Links & Field Findings',
        captureDate: new Date().toISOString().split('T')[0],
        sourcePermissions: 'Voluntarily indexed by author',
        whySaved: customWhySaved.trim() || 'Saved as prospective reference.',
        sourceEcosystemKind: 'external',
      },
      notes: 'Custom external reference accessioned into The Edit.',
    };

    onAddCustomExternalObject(newObj);
    onToggleSelectObject(newObj.id);

    setCustomTitle('');
    setCustomBrand('');
    setCustomUrl('');
    setCustomWhySaved('');
    setCustomImageUrl('');
    setIsAddingCustom(false);
  };

  const collections = [
    { id: 'all', label: `All Sources (${availableObjects.length})` },
    {
      id: 'wardrobe',
      label: `Wardrobe (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'wardrobe').length})`,
    },
    {
      id: 'pocket',
      label: `Pocket (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'pocket').length})`,
    },
    {
      id: 'ascension_pile',
      label: `Ascension Pile (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'ascension_pile').length})`,
    },
    {
      id: 'cover_material',
      label: `Cover Materials (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'cover_material').length})`,
    },
    {
      id: 'zine',
      label: `Zines (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'zine').length})`,
    },
    {
      id: 'touchpoint',
      label: `Touchpoints (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'touchpoint').length})`,
    },
    {
      id: 'external',
      label: `External (${availableObjects.filter((o) => o.provenance.sourceEcosystemKind === 'external').length})`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-nous-surface border border-nous-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-label="Multi-Collection Source Selector"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-nous-border flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#109E6C] mb-1">
              <span>MIMI SOURCE REGISTRY</span>
              <span aria-hidden="true">·</span>
              <span>MULTI-COLLECTION ACCESSION PICKER</span>
            </div>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
              Select Sources for Compilation
            </h2>
            <p className="text-xs text-nous-subtle mt-1">
              Choose objects, specimens, garments, and materials to bring into The Edit. Each object retains its complete dossier and provenance.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-nous-subtle hover:text-nous-text hover:bg-nous-base rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Close source selector"
          >
            <X size={20} />
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-4 border-b border-nous-border bg-nous-base/50 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-mono py-1">
            {collections.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setSelectedFilter(col.id)}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                  selectedFilter === col.id
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'bg-nous-surface border border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                {col.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, maker, tag..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-nous-surface border border-nous-border text-xs text-nous-text focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsAddingCustom(!isAddingCustom)}
              className="px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-xs text-nous-text hover:border-[#109E6C] flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={13} />
              <span>{isAddingCustom ? 'Cancel' : '+ External'}</span>
            </button>
          </div>
        </div>

        {/* Custom Object Add Inline Box */}
        {isAddingCustom && (
          <form
            onSubmit={handleCreateCustomObject}
            className="p-4 bg-nous-base border-b border-nous-border space-y-3 text-xs"
          >
            <div className="font-mono text-[10px] text-[#109E6C] uppercase font-semibold">
              Add External Object or Link to Registry
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Object Title (e.g. Vintage Belgian Linen Trousers)..."
                className="px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
              />
              <input
                type="text"
                value={customBrand}
                onChange={(e) => setCustomBrand(e.target.value)}
                placeholder="Brand / Maker (e.g. Maison Martin Margiela)..."
                className="px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
              />
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
              >
                <option value="Outerwear">Outerwear</option>
                <option value="Tailoring">Tailoring</option>
                <option value="Footwear">Footwear</option>
                <option value="Accessories">Accessories</option>
                <option value="Material Specimen">Material Specimen</option>
                <option value="Architectural Reference">Architectural Reference</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="Reference or Merchant URL (https://...)..."
                className="px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text font-mono"
              />
              <input
                type="url"
                value={customImageUrl}
                onChange={(e) => setCustomImageUrl(e.target.value)}
                placeholder="Image URL (optional)..."
                className="px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text font-mono"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customWhySaved}
                onChange={(e) => setCustomWhySaved(e.target.value)}
                placeholder="Why is this saved? (Provenance reason)..."
                className="flex-1 px-2.5 py-1.5 rounded bg-nous-surface border border-nous-border text-nous-text"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-[#0D7A53] text-white font-mono text-[11px] uppercase tracking-wider font-semibold cursor-pointer shrink-0"
              >
                Add & Select
              </button>
            </div>
          </form>
        )}

        {/* Objects List */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex items-center justify-between mb-4 text-xs font-mono">
            <span className="text-nous-subtle">
              Showing {filteredObjects.length} object{filteredObjects.length === 1 ? '' : 's'} · {selectedObjectIds.length} currently selected for compilation
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                className="text-[#109E6C] hover:underline cursor-pointer"
              >
                Select All Shown
              </button>
              <span className="text-nous-subtle">·</span>
              <button
                type="button"
                onClick={handleDeselectAllFiltered}
                className="text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Clear Shown
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredObjects.map((obj) => {
              const isSelected = selectedObjectIds.includes(obj.id);
              return (
                <div
                  key={obj.id}
                  onClick={() => onToggleSelectObject(obj.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between text-left ${
                    isSelected
                      ? 'bg-[#109E6C]/10 border-[#109E6C] ring-1 ring-[#109E6C]/30 shadow-xs'
                      : 'bg-nous-surface border-nous-border hover:border-nous-subtle'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {obj.mediaUrl ? (
                      <img
                        src={obj.mediaUrl}
                        alt={obj.title}
                        className="w-14 h-14 rounded-lg object-cover border border-nous-border shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-nous-base border border-nous-border flex items-center justify-center text-nous-subtle shrink-0">
                        <ImageIcon size={20} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle truncate">
                          {obj.provenance.sourceEcosystemKind.replace('_', ' ')}
                        </span>
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                            isSelected
                              ? 'bg-[#109E6C] border-[#109E6C] text-white'
                              : 'border-nous-border bg-nous-base'
                          }`}
                        >
                          {isSelected && <Check size={11} />}
                        </div>
                      </div>

                      <h4 className="font-serif italic text-sm text-nous-text font-medium truncate">
                        {obj.title}
                      </h4>
                      <p className="font-mono text-[10px] text-nous-subtle truncate">
                        {obj.brandOrMaker} · {obj.category}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-nous-border flex items-center justify-between text-[10px] font-mono">
                    <span
                      className={`capitalize ${
                        obj.verificationStatus === 'verified'
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : obj.verificationStatus === 'partially_verified'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-zinc-500'
                      }`}
                    >
                      {obj.verificationStatus.replace('_', ' ')}
                    </span>

                    <span className="text-nous-subtle">
                      {obj.commerceOffers.length > 0 ? (
                        <span className="text-[#109E6C]">
                          {obj.commerceOffers.length} offer{obj.commerceOffers.length === 1 ? '' : 's'}
                        </span>
                      ) : (
                        'No offer'
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-nous-border bg-nous-base/40 flex items-center justify-between">
          <div className="text-xs font-mono text-nous-text">
            <span className="font-bold text-[#109E6C]">{selectedObjectIds.length}</span> object{selectedObjectIds.length === 1 ? '' : 's'} selected for this Edit
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
          >
            Apply to Compilation
          </button>
        </div>
      </div>
    </div>
  );
};
