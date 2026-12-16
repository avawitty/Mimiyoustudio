import React, { useEffect, useMemo, useState } from 'react';
import { X, Sparkles, Check, Plus, ShieldCheck, Eye, Link2 } from 'lucide-react';
import { Anchor, InlineReferenceVisibility, SpecimenRecord } from '../types';
import {
  buildSemanticMarkerAnchor,
  suggestAttributeMarkersForSpecimen,
  SuggestedAttributeMarker,
} from '../utils/specimenCabinetSync';
import { formatStarTag } from '../utils/starTagLedger';

interface SemanticMarkerMintModalProps {
  isOpen: boolean;
  ownerId: string;
  specimen: SpecimenRecord | null;
  onClose: () => void;
  onMintComplete: (payload: {
    specimen: SpecimenRecord;
    mintedMarkers: Anchor[];
    insertInStudio?: boolean;
  }) => void;
}

export const SemanticMarkerMintModal: React.FC<SemanticMarkerMintModalProps> = ({
  isOpen,
  ownerId,
  specimen,
  onClose,
  onMintComplete,
}) => {
  const [mintWholeItem, setMintWholeItem] = useState(true);
  const [wholeStarTag, setWholeStarTag] = useState('');
  const [wholeLabel, setWholeLabel] = useState('');
  const [wholeDefinition, setWholeDefinition] = useState('');
  const [selectedAttributeIds, setSelectedAttributeIds] = useState<string[]>([]);
  const [customAttrInput, setCustomAttrInput] = useState('');
  const [customAttributes, setCustomAttributes] = useState<SuggestedAttributeMarker[]>([]);
  const [showInlineInZine, setShowInlineInZine] = useState(true);
  const [showOutboundProductLink, setShowOutboundProductLink] = useState(false);

  const suggestedAttributes = useMemo(() => {
    if (!specimen) return [];
    return suggestAttributeMarkersForSpecimen({
      title: specimen.title,
      materialNotes: specimen.materialNotes || specimen.description,
      conceptualBrief: specimen.conceptualBrief || specimen.notes,
      category: specimen.category,
      tags: specimen.tags,
      wholeItemStarTag: specimen.starTag,
    });
  }, [specimen]);

  const allAttributeOptions = useMemo(
    () => [...suggestedAttributes, ...customAttributes],
    [suggestedAttributes, customAttributes]
  );

  useEffect(() => {
    if (!specimen) return;
    setMintWholeItem(true);
    setWholeStarTag(formatStarTag(specimen.starTag || specimen.title, specimen.id));
    setWholeLabel(specimen.title);
    setWholeDefinition(
      [specimen.materialNotes, specimen.conceptualBrief]
        .filter(Boolean)
        .join(' — ')
        .slice(0, 260) || specimen.description || specimen.title
    );
    setCustomAttributes([]);
    setCustomAttrInput('');
    setSelectedAttributeIds(suggestedAttributes.slice(0, 2).map((a) => a.id));
    setShowInlineInZine(specimen.defaultVisibility?.showInlineInZine ?? true);
    setShowOutboundProductLink(
      specimen.defaultVisibility?.showOutboundProductLink ?? Boolean(specimen.productUrl)
    );
  }, [specimen, suggestedAttributes]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !specimen) return null;

  const hasProductUrl = Boolean(specimen.productUrl || specimen.affiliateMeta?.affiliateUrl);
  const toggleAttribute = (id: string) => {
    setSelectedAttributeIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCustomAttribute = () => {
    const clean = customAttrInput.trim();
    if (!clean) return;
    const tag = formatStarTag(clean);
    const id = `custom_attr_${tag.replace(/^\*/, '')}_${Date.now()}`;
    const entry: SuggestedAttributeMarker = {
      id,
      starTag: tag,
      label: clean.replace(/^\*/, '').replace(/-/g, ' '),
      materialDefinition: `${clean} — custom material/conceptual attribute distilled from "${specimen.title}".`,
      kind: 'material',
    };
    setCustomAttributes((prev) => [...prev, entry]);
    setSelectedAttributeIds((prev) => [...prev, id]);
    setCustomAttrInput('');
  };

  const selectedCount = (mintWholeItem ? 1 : 0) + selectedAttributeIds.length;

  const handleMint = (insertInStudio: boolean) => {
    if (selectedCount === 0) return;
    const visibility: InlineReferenceVisibility = {
      showInlineInZine,
      showOutboundProductLink: hasProductUrl ? showOutboundProductLink : false,
    };
    const updatedSpecimen: SpecimenRecord = {
      ...specimen,
      starTag: formatStarTag(wholeStarTag || specimen.title, specimen.id),
      defaultVisibility: visibility,
      updatedAt: Date.now(),
    };

    const mintedMarkers: Anchor[] = [];

    if (mintWholeItem) {
      mintedMarkers.push(
        buildSemanticMarkerAnchor({
          ownerId,
          specimen: updatedSpecimen,
          starTag: formatStarTag(wholeStarTag || specimen.title, specimen.id),
          label: wholeLabel.trim() || specimen.title,
          markerScope: 'whole_item',
          materialDefinition: wholeDefinition.trim() || specimen.materialNotes || specimen.title,
          visibility,
        })
      );
    }

    for (const attr of allAttributeOptions) {
      if (!selectedAttributeIds.includes(attr.id)) continue;
      mintedMarkers.push(
        buildSemanticMarkerAnchor({
          ownerId,
          specimen: updatedSpecimen,
          starTag: attr.starTag,
          label: attr.label,
          markerScope: 'attribute',
          materialDefinition: attr.materialDefinition,
          visibility,
        })
      );
    }

    onMintComplete({
      specimen: updatedSpecimen,
      mintedMarkers,
      insertInStudio,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#141210]/65 backdrop-blur-[2px] p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mint-semantic-marker-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-md border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] bg-[#F6F2EA] px-5 py-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B645C]">
              SEMANTIC MARKER LEDGER // {specimen.sourceType === 'edit' ? 'THE EDIT' : 'THE WARDROBE'}
            </div>
            <h2
              id="mint-semantic-marker-title"
              className="mt-1 font-serif text-2xl leading-tight text-[#1C1917]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Mint Semantic Markers
            </h2>
            <p className="mt-0.5 font-mono text-[10px] text-[#78716C]">
              Shelves full dossier in Chamber 07 & stamps reusable *star-tags with SHA-256 provenance.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mint Semantic Markers Modal"
            className="rounded-md p-1.5 text-[#57534E] hover:bg-[#EAE3D5] hover:text-[#1C1917] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {/* Source Dossier Strip */}
          <div className="flex items-center gap-3 rounded-md border border-[#E5DEC9] bg-[#F6F2EA]/70 p-3">
            <div className="h-14 w-12 shrink-0 overflow-hidden rounded-md border border-[#D6CEBE] bg-[#EFEAE0]">
              {specimen.imageUrl ? (
                <img
                  src={specimen.imageUrl}
                  alt={specimen.title}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-[#78716C]">
                  SPEC
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-serif text-base text-[#1C1917]" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
                {specimen.title}
              </div>
              <div className="truncate font-mono text-[10px] text-[#57534E]">
                {specimen.materialNotes || specimen.description}
              </div>
              {specimen.paletteHex?.length ? (
                <div className="mt-1.5 flex items-center gap-1.5">
                  {specimen.paletteHex.slice(0, 4).map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="h-2.5 w-2.5 rounded-sm border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <span className="font-mono text-[9px] text-[#78716C]">
                    {specimen.paletteHex.slice(0, 3).join(' · ')}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {/* Tier 1: Whole-Item Marker */}
          <div className="rounded-md border border-[#D6CEBE] bg-[#FFFFFF] p-4 space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E] block">
                  PRIMARY // WHOLE-ITEM MARKER
                </span>
                <span className="text-[12px] text-[#292524]">
                  Mint the complete object dossier as a compound semiotic touchpoint.
                </span>
              </div>
              <input
                type="checkbox"
                checked={mintWholeItem}
                onChange={(e) => setMintWholeItem(e.target.checked)}
                className="h-4 w-4 rounded border-[#B8AE9E] accent-[#1C1917]"
              />
            </label>

            {mintWholeItem ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C] mb-1">
                    *STAR-TAG SLUG
                  </label>
                  <input
                    type="text"
                    value={wholeStarTag}
                    onChange={(e) => setWholeStarTag(e.target.value)}
                    onBlur={() => setWholeStarTag(formatStarTag(wholeStarTag, specimen.id))}
                    className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 font-mono text-[12px] text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C] mb-1">
                    CANONICAL TITLE
                  </label>
                  <input
                    type="text"
                    value={wholeLabel}
                    onChange={(e) => setWholeLabel(e.target.value)}
                    className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 text-[12.5px] text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C] mb-1">
                    MATERIAL & CONCEPTUAL DEFINITION
                  </label>
                  <input
                    type="text"
                    value={wholeDefinition}
                    onChange={(e) => setWholeDefinition(e.target.value)}
                    className="w-full rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 text-[12px] text-[#1C1917] focus:border-[#1C1917] focus:outline-none"
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* Tier 2: Suggested Material & Conceptual Attribute Markers */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
                SUGGESTED MATERIAL & ATTRIBUTE MARKERS
              </span>
              <span className="font-mono text-[10px] text-[#78716C]">
                {selectedAttributeIds.length} SELECTED
              </span>
            </div>

            {allAttributeOptions.length > 0 ? (
              <div className="divide-y divide-[#E5DEC9] rounded-md border border-[#D6CEBE] bg-[#FFFFFF]">
                {allAttributeOptions.map((attr) => {
                  const checked = selectedAttributeIds.includes(attr.id);
                  return (
                    <label
                      key={attr.id}
                      className={`flex items-start gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                        checked ? 'bg-[#F6F2EA]/80' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAttribute(attr.id)}
                        className="mt-0.5 h-4 w-4 rounded border-[#B8AE9E] accent-[#1C1917]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11.5px] font-semibold text-[#1C1917]">
                            {attr.starTag}
                          </span>
                          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C]">
                            {attr.kind}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#57534E] leading-snug">
                          {attr.materialDefinition}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-[#D6CEBE] p-3 font-mono text-[11px] text-[#78716C]">
                No distinct material phrases detected yet — add a custom attribute token below.
              </div>
            )}

            {/* Add custom attribute marker */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customAttrInput}
                onChange={(e) => setCustomAttrInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomAttribute();
                  }
                }}
                placeholder="Add attribute marker (e.g., *honed-travertine, *raw-selvedge-drape)"
                className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[11px] text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1C1917] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomAttribute}
                className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] bg-[#F6F2EA] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#1C1917] hover:bg-[#EAE3D5]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          {/* Default Visibility Toggles */}
          <div className="rounded-md border border-[#E5DEC9] bg-[#F6F2EA]/75 p-3.5 space-y-2.5">
            <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#6B645C]">
              DEFAULT INLINE ZINE VISIBILITY
            </div>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="flex items-center gap-2 text-[12px] text-[#1C1917]">
                <Eye className="w-3.5 h-3.5 text-[#57534E]" />
                Allow inline *star-tag dossier inspection in generated Zines
              </span>
              <input
                type="checkbox"
                checked={showInlineInZine}
                onChange={(e) => setShowInlineInZine(e.target.checked)}
                className="h-4 w-4 rounded border-[#B8AE9E] accent-[#1C1917]"
              />
            </label>
            <label
              className={`flex items-center justify-between gap-3 ${
                hasProductUrl ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
              }`}
            >
              <span className="flex items-center gap-2 text-[12px] text-[#1C1917]">
                <Link2 className="w-3.5 h-3.5 text-[#57534E]" />
                Expose outbound product / affiliate link when clicked in public Zines
              </span>
              <input
                type="checkbox"
                disabled={!hasProductUrl}
                checked={hasProductUrl && showOutboundProductLink}
                onChange={(e) => setShowOutboundProductLink(e.target.checked)}
                className="h-4 w-4 rounded border-[#B8AE9E] accent-[#1C1917]"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9] bg-[#F6F2EA] px-5 py-3.5">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#57534E]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#3D5A47]" />
            SHA-256 PROVENANCE · {selectedCount} MARKER{selectedCount === 1 ? '' : 'S'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#D6CEBE] bg-[#FBF9F5] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#44403C] hover:bg-[#EAE3D5]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => handleMint(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1C1917] bg-[#FBF9F5] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1C1917] hover:bg-[#EFEAE0] disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              Mint to Ledger
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => handleMint(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1C1917] bg-[#1C1917] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#FBF9F5] hover:bg-[#292524] disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Mint &amp; Send to Studio
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
