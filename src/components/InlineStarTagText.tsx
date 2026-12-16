import React from 'react';
import { EyeOff } from 'lucide-react';
import { ZineReferenceSnapshot } from '../types';
import { formatStarTag, StarTagCatalogItem } from '../utils/starTagLedger';

const INLINE_STAR_TAG_SPLIT_REGEX = /(\*[a-zA-Z0-9][a-zA-Z0-9_-]{1,48})/g;

export function catalogItemToReferenceSnapshot(
  item: StarTagCatalogItem
): ZineReferenceSnapshot {
  return {
    id: item.id,
    specimenId: item.specimenId || item.id,
    starTag: formatStarTag(item.starTag || item.title, item.id),
    title: item.title,
    category: item.category,
    sourceType: item.sourceType || (item.kind === 'wardrobe_garment' ? 'wardrobe' : 'cabinet'),
    imageUrl: item.imageUrl || item.assetDataUrl,
    paletteHex: item.paletteHex,
    materialNotes: item.materialNotes || item.description,
    conceptualBrief: item.conceptualBrief || item.description,
    applicationTarget: 'both',
    ledger: item.ledger,
    visibility: item.defaultVisibility || {
      showInlineInZine: true,
      showOutboundProductLink: Boolean(item.productUrl),
    },
    productUrl: item.productUrl,
    affiliateMeta: item.affiliateMeta,
  };
}

interface InlineStarTagTextProps {
  text: string;
  referenceManifest?: ZineReferenceSnapshot[];
  fallbackCatalog?: StarTagCatalogItem[];
  isAuthorView?: boolean;
  onInspectReference: (snapshot: ZineReferenceSnapshot) => void;
}

/**
 * Renders prose with interactive archival `*star-tag` markers that open the
 * Specimen Reference Inspector Modal on click, honoring per-reference visibility toggles.
 */
export const InlineStarTagText: React.FC<InlineStarTagTextProps> = ({
  text,
  referenceManifest = [],
  fallbackCatalog = [],
  isAuthorView = false,
  onInspectReference,
}) => {
  if (!text) return null;

  const parts = text.split(INLINE_STAR_TAG_SPLIT_REGEX);
  if (parts.length === 1) {
    return <>{text}</>;
  }

  const resolveSnapshot = (rawToken: string): ZineReferenceSnapshot | null => {
    const normalized = rawToken.toLowerCase();
    const fromManifest = referenceManifest.find(
      (ref) => formatStarTag(ref.starTag || ref.title, ref.id).toLowerCase() === normalized
    );
    if (fromManifest) return fromManifest;

    const fromCatalog = fallbackCatalog.find(
      (item) => formatStarTag(item.starTag || item.title, item.id).toLowerCase() === normalized
    );
    if (fromCatalog) return catalogItemToReferenceSnapshot(fromCatalog);
    return null;
  };

  return (
    <>
      {parts.map((part, idx) => {
        if (!part.startsWith('*') || part.length < 3) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        const matched = resolveSnapshot(part);
        if (!matched) {
          return (
            <span
              key={idx}
              className="font-mono text-[0.88em] text-[#57534E] tracking-tight"
            >
              {part}
            </span>
          );
        }

        const isVisibleInline = matched.visibility?.showInlineInZine !== false;
        if (!isVisibleInline && !isAuthorView) {
          return <React.Fragment key={idx}>{matched.title}</React.Fragment>;
        }

        return (
          <button
            key={idx}
            type="button"
            data-testid={`inline-star-tag-${matched.starTag.replace(/^\*/, '')}`}
            onClick={(e) => {
              e.stopPropagation();
              onInspectReference(matched);
            }}
            className="inline-flex items-center gap-1 align-baseline mx-0.5 px-1.5 py-0.2 rounded-sm border border-[#D6CEBE] bg-[#F6F2EA] hover:border-[#1C1917] hover:bg-[#EFEAE0] font-mono text-[0.84em] font-medium text-[#1C1917] transition-colors cursor-pointer"
            title={`Inspect ${matched.title} (${matched.starTag})`}
          >
            {matched.imageUrl ? (
              <img
                src={matched.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="inline-block h-3.5 w-3 rounded-[2px] object-cover border border-black/10"
              />
            ) : null}
            <span>{part}</span>
            {!isVisibleInline && isAuthorView ? (
              <EyeOff className="w-2.5 h-2.5 text-[#78716C]" />
            ) : null}
          </button>
        );
      })}
    </>
  );
};

interface EditionReferenceColophonStripProps {
  referenceManifest?: ZineReferenceSnapshot[];
  isAuthorView?: boolean;
  onInspectReference: (snapshot: ZineReferenceSnapshot) => void;
}

/**
 * Clean archival print-house reference index strip rendered inside generated Zines
 * and Proscenium editions so readers & authors can click any attached specimen dossier.
 */
export const EditionReferenceColophonStrip: React.FC<EditionReferenceColophonStripProps> = ({
  referenceManifest = [],
  isAuthorView = false,
  onInspectReference,
}) => {
  const visibleRefs = isAuthorView
    ? referenceManifest
    : referenceManifest.filter((r) => r.visibility?.showInlineInZine !== false);

  if (visibleRefs.length === 0) return null;

  return (
    <section
      data-testid="edition-reference-colophon-strip"
      aria-label="Bound Specimen & Semantic Marker References"
      className="my-5 rounded-md border border-[#D6CEBE] bg-[#FBF9F5] dark:bg-stone-900/70 dark:border-stone-700 p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] dark:border-stone-800 pb-2">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6B645C] dark:text-stone-400">
          SPECIMEN &amp; SEMANTIC MARKER INDEX ({visibleRefs.length})
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#78716C]">
          SELECT TO OPEN REFERENCE INSPECTOR
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {visibleRefs.map((ref) => {
          const isHiddenPublicly = ref.visibility?.showInlineInZine === false;
          const targetLabel =
            ref.applicationTarget === 'image'
              ? 'IMG'
              : ref.applicationTarget === 'text'
              ? 'TXT'
              : 'BOTH';
          return (
            <button
              key={ref.id}
              type="button"
              data-testid={`zine-inline-ref-chip-${ref.starTag.replace(/^\*/, '')}`}
              onClick={() => onInspectReference(ref)}
              className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                isHiddenPublicly
                  ? 'border-dashed border-[#B8AE9E] bg-[#F4EFE6]/70 opacity-75 hover:opacity-100'
                  : 'border-[#D6CEBE] bg-[#FFFFFF] dark:bg-stone-800 hover:border-[#1C1917]'
              }`}
            >
              <span className="h-7 w-6 shrink-0 overflow-hidden rounded-sm border border-[#E2DACB] bg-[#EFEAE0] flex items-center justify-center">
                {ref.imageUrl ? (
                  <img
                    src={ref.imageUrl}
                    alt={ref.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-mono text-[8px] text-[#78716C]">*</span>
                )}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#1C1917] dark:text-stone-100">
                  <span>{ref.starTag}</span>
                  <span className="text-[8.5px] font-normal uppercase text-[#78716C]">
                    {targetLabel}
                  </span>
                  {isHiddenPublicly && isAuthorView ? (
                    <EyeOff className="w-3 h-3 text-[#78716C]" />
                  ) : null}
                </span>
                <span
                  className="block font-serif text-[13px] text-[#292524] dark:text-stone-300 leading-tight truncate max-w-[180px]"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  {ref.title}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
