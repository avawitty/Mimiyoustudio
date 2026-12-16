import React, { useEffect, useState } from 'react';
import {
  X,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
  ShieldCheck,
  Trash2,
  Check,
  Image as ImageIcon,
  FileText,
  Layers,
} from 'lucide-react';
import {
  CryptographicLedgerRecord,
  InlineReferenceVisibility,
  ReferenceApplicationTarget,
  SpecimenAffiliateMeta,
} from '../types';
import { formatStarTag } from '../utils/starTagLedger';

export interface SpecimenReferenceInspectorData {
  id: string;
  specimenId?: string;
  title: string;
  starTag?: string;
  category?: string;
  sourceType?: 'wardrobe' | 'edit' | 'cabinet';
  imageUrl?: string;
  paletteHex?: string[];
  materialNotes?: string;
  conceptualBrief?: string;
  applicationTarget: ReferenceApplicationTarget;
  directive?: string;
  ledger?: CryptographicLedgerRecord;
  productUrl?: string;
  affiliateMeta?: SpecimenAffiliateMeta;
  visibility: InlineReferenceVisibility;
}

interface SpecimenReferenceInspectorModalProps {
  isOpen: boolean;
  mode: 'studio' | 'reader';
  reference: SpecimenReferenceInspectorData | null;
  onClose: () => void;
  onSave?: (updated: {
    id: string;
    applicationTarget: ReferenceApplicationTarget;
    directive: string;
    visibility: InlineReferenceVisibility;
  }) => void;
  onRemove?: (id: string) => void;
  canEditVisibilityInReader?: boolean;
  onUpdateReaderVisibility?: (id: string, visibility: InlineReferenceVisibility) => void;
}

const TARGET_OPTIONS: Array<{
  value: ReferenceApplicationTarget;
  label: string;
  sublabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    value: 'image',
    label: 'Image Gen',
    sublabel: 'Plates & cover visuals only',
    icon: ImageIcon,
  },
  {
    value: 'text',
    label: 'Text Composition',
    sublabel: 'Prose & thesis only',
    icon: FileText,
  },
  {
    value: 'both',
    label: 'Both',
    sublabel: 'Visual plates & prose',
    icon: Layers,
  },
];

export const SpecimenReferenceInspectorModal: React.FC<SpecimenReferenceInspectorModalProps> = ({
  isOpen,
  mode,
  reference,
  onClose,
  onSave,
  onRemove,
  canEditVisibilityInReader = false,
  onUpdateReaderVisibility,
}) => {
  const [applicationTarget, setApplicationTarget] = useState<ReferenceApplicationTarget>('both');
  const [directive, setDirective] = useState('');
  const [showInlineInZine, setShowInlineInZine] = useState(true);
  const [showOutboundProductLink, setShowOutboundProductLink] = useState(false);

  useEffect(() => {
    if (!reference) return;
    setApplicationTarget(reference.applicationTarget || 'both');
    setDirective(reference.directive || '');
    setShowInlineInZine(reference.visibility?.showInlineInZine ?? true);
    setShowOutboundProductLink(reference.visibility?.showOutboundProductLink ?? false);
  }, [reference]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !reference) return null;

  const displayStarTag = formatStarTag(reference.starTag || reference.title, reference.id);
  const sourceLabel =
    reference.sourceType === 'wardrobe'
      ? 'THE WARDROBE'
      : reference.sourceType === 'edit'
      ? 'THE EDIT'
      : 'SPECIMEN CABINET';

  const outboundUrl =
    reference.affiliateMeta?.affiliateUrl || reference.productUrl || '';
  const hasOutboundLink = Boolean(outboundUrl && /^https?:\/\//i.test(outboundUrl));
  const shouldShowLinkInReader =
    hasOutboundLink &&
    (mode === 'studio' ? showOutboundProductLink : reference.visibility?.showOutboundProductLink === true);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!onSave) {
      onClose();
      return;
    }
    onSave({
      id: reference.id,
      applicationTarget,
      directive: directive.trim(),
      visibility: {
        showInlineInZine,
        showOutboundProductLink: hasOutboundLink ? showOutboundProductLink : false,
      },
    });
    onClose();
  };

  const handleReaderToggle = (nextInline: boolean, nextLink: boolean) => {
    setShowInlineInZine(nextInline);
    setShowOutboundProductLink(nextLink);
    onUpdateReaderVisibility?.(reference.id, {
      showInlineInZine: nextInline,
      showOutboundProductLink: hasOutboundLink ? nextLink : false,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#141210]/65 backdrop-blur-[2px] p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="specimen-inspector-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-md border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Archival Header Strip */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] bg-[#F6F2EA] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B645C]">
              <span>CHAMBER 07 // REFERENCE INSPECTOR</span>
              <span>·</span>
              <span>{sourceLabel}</span>
              {reference.category ? (
                <>
                  <span>·</span>
                  <span>{reference.category}</span>
                </>
              ) : null}
            </div>
            <h2
              id="specimen-inspector-title"
              className="mt-1 font-serif text-2xl sm:text-[26px] leading-tight text-[#1C1917] tracking-[-0.01em]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              {reference.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#57534E]">
              <span className="font-semibold text-[#1C1917]">{displayStarTag}</span>
              {reference.ledger?.ledgerId ? (
                <span className="inline-flex items-center gap-1 text-[10px] text-[#78716C]">
                  <ShieldCheck className="w-3 h-3 text-[#3D5A47]" />
                  {reference.ledger.ledgerId} · {reference.ledger.shortHash}
                </span>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Specimen Reference Inspector"
            className="rounded-md border border-transparent p-1.5 text-[#57534E] hover:border-[#D6CEBE] hover:bg-[#EFEAE0] hover:text-[#1C1917] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="overflow-y-auto p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* Visual Preview & Palette */}
            <div className="sm:col-span-5 space-y-3">
              <div className="aspect-[4/5] w-full rounded-md border border-[#E2DACB] bg-[#EFEAE0] overflow-hidden flex items-center justify-center">
                {reference.imageUrl ? (
                  <img
                    src={reference.imageUrl}
                    alt={reference.title}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 text-center">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#78716C]">
                      ARCHIVAL SPECIMEN
                    </span>
                    <span
                      className="font-serif text-lg italic text-[#57534E]"
                      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                    >
                      {displayStarTag}
                    </span>
                  </div>
                )}
              </div>

              {/* Palette Hex Swatches */}
              {reference.paletteHex && reference.paletteHex.length > 0 ? (
                <div className="border-t border-[#E5DEC9] pt-2.5">
                  <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#78716C] mb-1.5">
                    PALETTE SPECTRUM
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {reference.paletteHex.slice(0, 4).map((hex) => (
                      <div
                        key={hex}
                        className="flex items-center gap-2 rounded-md border border-[#E5DEC9] bg-[#F6F2EA] px-2 py-1"
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="font-mono text-[10px] text-[#44403C]">{hex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Dossier & Controls */}
            <div className="sm:col-span-7 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                {/* Material Notes */}
                <div className="border-b border-[#E5DEC9] pb-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#78716C]">
                    MATERIALITY & FINISH
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#292524]">
                    {reference.materialNotes ||
                      'Catalogued material specimen from the archival cabinet.'}
                  </p>
                </div>

                {/* Conceptual Summary */}
                <div className="border-b border-[#E5DEC9] pb-3">
                  <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#78716C]">
                    CONCEPTUAL SUMMARY
                  </div>
                  <p
                    className="mt-1 text-[15px] leading-snug text-[#1C1917]"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {reference.conceptualBrief ||
                      'Semiotically linked archival reference prepared for editorial synthesis.'}
                  </p>
                </div>

                {/* Studio Mode Controls */}
                {mode === 'studio' ? (
                  <>
                    {/* Application Target Selector */}
                    <div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#78716C] mb-2">
                        APPLICATION TARGET
                      </div>
                      <div
                        className="grid grid-cols-3 rounded-md border border-[#D6CEBE] bg-[#F4EFE6] p-0.5"
                        role="radiogroup"
                        aria-label="Application Target"
                      >
                        {TARGET_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = applicationTarget === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => setApplicationTarget(opt.value)}
                              className={`flex flex-col items-center justify-center rounded-md px-2 py-2 text-center transition-colors ${
                                active
                                  ? 'bg-[#1C1917] text-[#FBF9F5] shadow-sm'
                                  : 'text-[#57534E] hover:bg-[#EAE3D5] hover:text-[#1C1917]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 mb-0.5" />
                              <span className="font-mono text-[10px] uppercase tracking-[0.08em] font-medium">
                                {opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-1.5 font-mono text-[10px] text-[#78716C]">
                        {applicationTarget === 'image'
                          ? 'Routed exclusively to Imagen plate generation prompts.'
                          : applicationTarget === 'text'
                          ? 'Routed exclusively to Zine prose & thesis synthesis.'
                          : 'Applied across both Zine prose composition and Imagen plate generation.'}
                      </p>
                    </div>

                    {/* Application Directive Input */}
                    <div>
                      <label
                        htmlFor="specimen-directive-input"
                        className="block font-mono text-[9px] uppercase tracking-[0.16em] text-[#78716C] mb-1.5"
                      >
                        APPLICATION DIRECTIVE
                      </label>
                      <input
                        id="specimen-directive-input"
                        type="text"
                        value={directive}
                        onChange={(e) => setDirective(e.target.value)}
                        placeholder="e.g., Adopt drape and obsidian sheen for Cover plate only"
                        className="w-full rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-[12.5px] text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1C1917] focus:outline-none"
                      />
                    </div>
                  </>
                ) : (
                  /* Reader Mode Active Routing Summary */
                  <div className="space-y-2 border-b border-[#E5DEC9] pb-3">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#57534E]">
                      <span>EDITION ROUTING</span>
                      <span className="font-semibold text-[#1C1917]">
                        {reference.applicationTarget === 'image'
                          ? 'IMAGE GEN'
                          : reference.applicationTarget === 'text'
                          ? 'TEXT COMPOSITION'
                          : 'IMAGE + TEXT'}
                      </span>
                    </div>
                    {reference.directive ? (
                      <div className="rounded-md border border-[#E5DEC9] bg-[#F6F2EA] px-3 py-2 text-[12px] text-[#292524]">
                        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C] block mb-0.5">
                          CURATORIAL DIRECTIVE
                        </span>
                        “{reference.directive}”
                      </div>
                    ) : null}
                  </div>
                )}

                {/* Inline Visibility Toggles (Studio Mode or Author Reader Mode) */}
                {(mode === 'studio' || canEditVisibilityInReader) ? (
                  <div className="rounded-md border border-[#E5DEC9] bg-[#F6F2EA]/75 p-3 space-y-2.5">
                    <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#6B645C]">
                      INLINE REPRESENTATION & LINK VISIBILITY
                    </div>

                    <label className="flex items-start justify-between gap-3 cursor-pointer">
                      <span className="flex items-start gap-2">
                        {showInlineInZine ? (
                          <Eye className="w-3.5 h-3.5 mt-0.5 text-[#1C1917] shrink-0" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 mt-0.5 text-[#78716C] shrink-0" />
                        )}
                        <span>
                          <span className="block text-[12px] font-medium text-[#1C1917]">
                            Show inline {displayStarTag} dossier in Zine
                          </span>
                          <span className="block font-mono text-[10px] text-[#78716C]">
                            Allows clicking the inline marker inside the generated Zine & Proscenium.
                          </span>
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        checked={showInlineInZine}
                        onChange={(e) => {
                          const next = e.target.checked;
                          if (mode === 'reader') {
                            handleReaderToggle(next, showOutboundProductLink);
                          } else {
                            setShowInlineInZine(next);
                          }
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-[#B8AE9E] accent-[#1C1917]"
                      />
                    </label>

                    <label
                      className={`flex items-start justify-between gap-3 ${
                        hasOutboundLink ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <span className="flex items-start gap-2">
                        <Link2 className="w-3.5 h-3.5 mt-0.5 text-[#1C1917] shrink-0" />
                        <span>
                          <span className="block text-[12px] font-medium text-[#1C1917]">
                            Expose linked source / product URL publicly
                          </span>
                          <span className="block font-mono text-[10px] text-[#78716C]">
                            {hasOutboundLink
                              ? `${reference.affiliateMeta?.merchant ? `${reference.affiliateMeta.merchant} · ` : ''}${outboundUrl.replace(/^https?:\/\//, '').slice(0, 42)}`
                              : 'No outbound Wardrobe or Edit product URL attached to this specimen.'}
                          </span>
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        disabled={!hasOutboundLink}
                        checked={hasOutboundLink && showOutboundProductLink}
                        onChange={(e) => {
                          const next = e.target.checked;
                          if (mode === 'reader') {
                            handleReaderToggle(showInlineInZine, next);
                          } else {
                            setShowOutboundProductLink(next);
                          }
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-[#B8AE9E] accent-[#1C1917]"
                      />
                    </label>
                  </div>
                ) : null}

                {/* Outbound Product / Affiliate Link Block (Visibility-Gated) */}
                {shouldShowLinkInReader ? (
                  <a
                    href={outboundUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3.5 py-2.5 hover:border-[#1C1917] transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#78716C]">
                        {reference.affiliateMeta?.disclosure || 'LINKED SOURCE OBJECT'}
                      </div>
                      <div className="truncate text-[12.5px] font-medium text-[#1C1917]">
                        {reference.affiliateMeta?.merchant
                          ? `${reference.affiliateMeta.merchant} — ${reference.title}`
                          : reference.title}
                        {reference.affiliateMeta?.priceDisplay
                          ? ` (${reference.affiliateMeta.priceDisplay})`
                          : ''}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#1C1917] group-hover:underline">
                      OPEN <ExternalLink className="w-3 h-3" />
                    </span>
                  </a>
                ) : mode === 'reader' && hasOutboundLink ? (
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#78716C] border-t border-[#E5DEC9] pt-2">
                    OUTBOUND SOURCE LINK WITHHELD BY CURATOR VISIBILITY SETTING
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5DEC9] pt-4">
            {mode === 'studio' && onRemove ? (
              <button
                type="button"
                onClick={() => {
                  onRemove(reference.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E2DACB] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7F1D1D] hover:border-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Detach Reference
              </button>
            ) : (
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#78716C]">
                ARCHIVAL SPECIMEN RECORD
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#D6CEBE] bg-[#F6F2EA] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#44403C] hover:bg-[#EAE3D5] transition-colors"
              >
                {mode === 'studio' ? 'Cancel' : 'Close'}
              </button>
              {mode === 'studio' ? (
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#1C1917] bg-[#1C1917] px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#FBF9F5] hover:bg-[#292524] transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  Apply Reference
                </button>
              ) : null}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
