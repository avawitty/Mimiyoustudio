import React from 'react';
import {
  ShieldCheck,
  Compass,
  CheckCircle2,
  ExternalLink,
  Layers,
  Award,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  EditLayoutTemplate,
  EditReport,
  EditReportMotif,
  EditRecommendation,
  ProductMention,
} from '../types';
import { EvidenceItem } from './EvidenceDrawer';

interface PublicEmbedCardProps {
  report: Partial<EditReport>;
  onInspectEvidence?: (artifactId: string) => void;
  compact?: boolean;
  templateOverride?: EditLayoutTemplate;
  sourceItems?: EvidenceItem[];
  cardId?: string;
}

export const PublicEmbedCard: React.FC<PublicEmbedCardProps> = ({
  report,
  onInspectEvidence,
  compact = false,
  templateOverride,
  sourceItems = [],
  cardId = 'mimi-public-embed-card',
}) => {
  const {
    title = 'Aesthetic Monograph',
    subtitle = 'Curatorial Intelligence & Direction',
    inquiryQuestion,
    editorialThesis,
    motifs = [],
    tensions = [],
    recommendations = [],
    productMentions = [],
    embedToken,
    createdAt,
    editorialMode = 'independent_critique',
  } = report;

  const activeTemplate: EditLayoutTemplate =
    templateOverride || report.layoutTemplate || 'field_review';

  const modeBadgeLabel =
    editorialMode === 'commissioned_editorial'
      ? 'COMMISSIONED EDITORIAL'
      : editorialMode === 'opt_in_research'
      ? 'OPT-IN RESEARCH'
      : 'INDEPENDENT CRITIQUE';

  const renderConfidenceBadge = (band: EditReportMotif['confidenceBand']) => {
    switch (band) {
      case 'established':
        return (
          <span className="text-[10px] font-mono text-[#109E6C] tracking-wide uppercase font-semibold">
            Corroborated Motif
          </span>
        );
      case 'emergent':
        return (
          <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 tracking-wide uppercase">
            Emergent Motif
          </span>
        );
      case 'speculative':
      default:
        return (
          <span className="text-[10px] font-mono text-nous-subtle tracking-wide uppercase">
            Hypothetical Motif
          </span>
        );
    }
  };

  // Enrich productMentions with matching sourceItems if imageUrl or intel is missing
  const enrichedProducts: ProductMention[] = productMentions.map((prod, idx) => {
    const matchedSource =
      sourceItems.find(
        (s) =>
          s.id === prod.productId ||
          s.title.toLowerCase().includes(prod.productTitle.toLowerCase()) ||
          prod.productTitle.toLowerCase().includes(s.title.toLowerCase())
      ) || sourceItems[idx];

    const purchasePrice = prod.purchasePrice ?? matchedSource?.purchasePrice;
    const wearCount = prod.wearCount ?? matchedSource?.wearCount;
    const costPerWear =
      prod.costPerWear ??
      (purchasePrice && purchasePrice > 0 && typeof wearCount === 'number' && wearCount > 0
        ? Math.round(purchasePrice / wearCount)
        : undefined);

    return {
      ...prod,
      imageUrl: prod.imageUrl || matchedSource?.imageUrl,
      provenancePhotos: prod.provenancePhotos || matchedSource?.provenancePhotos,
      starTag: prod.starTag || matchedSource?.starTag,
      wearCount,
      purchasePrice,
      costPerWear,
      fiber: prod.fiber || matchedSource?.fiber,
      weight: prod.weight || matchedSource?.weight,
      season: prod.season || matchedSource?.season,
      care: prod.care || matchedSource?.care,
      silhouette: prod.silhouette || matchedSource?.silhouette,
      condition: prod.condition || matchedSource?.condition,
    };
  });

  // Template 4: Compact Minimalist Citation Slip (for Substack, Ghost, and narrow editorial columns)
  if (activeTemplate === 'citation_slip') {
    const primaryProduct = enrichedProducts[0];
    return (
      <article
        id={cardId}
        className="w-full bg-nous-surface border border-nous-border rounded-2xl shadow-sm overflow-hidden text-nous-text font-sans transition-colors p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold">
            <ShieldCheck size={13} />
            <span>MIMI ARCHIVAL CITATION SLIP · {modeBadgeLabel}</span>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
            {embedToken ? `REF: ${embedToken.slice(0, 12)}` : 'SOVEREIGN RECORD'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
          {primaryProduct?.imageUrl && (
            <div className="sm:col-span-4 aspect-3/4 rounded-xl overflow-hidden border border-nous-border bg-nous-base relative">
              <img
                src={primaryProduct.imageUrl}
                alt={primaryProduct.productTitle}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
              {typeof primaryProduct.wearCount === 'number' && primaryProduct.wearCount > 0 && (
                <div className="absolute bottom-2 left-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-xs text-white font-mono text-[9px] uppercase tracking-wider flex items-center justify-between">
                  <span>{primaryProduct.wearCount} Wears</span>
                  {primaryProduct.costPerWear && <span>${primaryProduct.costPerWear}/wear</span>}
                </div>
              )}
            </div>
          )}

          <div className={primaryProduct?.imageUrl ? 'sm:col-span-8 space-y-3' : 'sm:col-span-12 space-y-3'}>
            <div>
              {primaryProduct?.category && (
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-[#109E6C] block mb-1">
                  {primaryProduct.category}
                </span>
              )}
              <h1 className="font-serif italic text-2xl text-nous-text leading-snug">{title}</h1>
              {subtitle && <p className="text-xs text-nous-subtle mt-0.5">{subtitle}</p>}
            </div>

            {editorialThesis && (
              <blockquote className="font-serif italic text-sm text-nous-text/90 leading-relaxed py-2 border-y border-nous-border/70">
                "{editorialThesis.split('\n\n')[0]}"
              </blockquote>
            )}

            {primaryProduct && (
              <div className="p-3.5 rounded-xl bg-nous-base/60 border border-nous-border space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text font-semibold">
                    {primaryProduct.productTitle} · {primaryProduct.brandOrMaker}
                  </span>
                  {primaryProduct.sourceUrl ? (
                    <a
                      href={primaryProduct.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-[#0D7A53] dark:text-[#109E6C] hover:underline shrink-0"
                    >
                      <span>Source</span>
                      <ExternalLink size={10} />
                    </a>
                  ) : (
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle shrink-0">
                      Reference
                    </span>
                  )}
                </div>

                {primaryProduct.embedHighlights && primaryProduct.embedHighlights.length > 0 && (
                  <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-nous-border/60 font-mono text-[10px]">
                    {primaryProduct.embedHighlights.slice(0, 3).map((hl, hIdx) => (
                      <div key={hIdx} className="min-w-0">
                        <dt className="text-[8.5px] uppercase tracking-wider text-nous-subtle">
                          {hl.label}
                        </dt>
                        <dd className="text-nous-text truncate">{hl.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                <p className="text-xs text-nous-subtle">
                  <strong className="font-mono text-[9.5px] uppercase text-nous-text">Observed: </strong>
                  {primaryProduct.observedFacts.slice(0, 2).join(' · ')}
                </p>
                <p className="text-xs font-serif italic text-nous-text">
                  "{primaryProduct.curatorialOpinion}"
                </p>
              </div>
            )}

            {enrichedProducts.length > 1 && (
              <p className="font-mono text-[10px] text-nous-subtle">
                + {enrichedProducts.length - 1} additional presented{' '}
                {enrichedProducts.length - 1 === 1 ? 'item' : 'items'} in this Edit (
                {enrichedProducts
                  .slice(1, 4)
                  .map((p) => p.brandOrMaker)
                  .join(' · ')}
                )
              </p>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] text-nous-subtle uppercase tracking-widest">
          <span>EVIDENCE-BOUND · FIRSTHAND vs BRAND CLAIMS SEPARATED</span>
          <span>MIMI THE EDIT · CHAMBER 10</span>
        </div>
      </article>
    );
  }

  return (
    <article
      id={cardId}
      className="w-full bg-nous-surface border border-nous-border rounded-2xl shadow-sm overflow-hidden text-nous-text font-sans transition-colors"
    >
      {/* Editorial Header */}
      <div className="p-6 sm:p-8 border-b border-nous-border/80 bg-nous-base/30">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 text-xs font-mono text-nous-subtle tracking-widest uppercase">
            <span>MIMI · THE EDIT</span>
            <span aria-hidden="true">/</span>
            <span>CHAMBER 10</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6E1E24] dark:text-[#109E6C] font-semibold">{modeBadgeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-[#0D7A53] dark:text-[#109E6C]">
            <ShieldCheck size={14} />
            <span>VERIFIED READING</span>
          </div>
        </div>

        <h1 className="font-serif italic text-2xl sm:text-3xl text-nous-text tracking-tight leading-tight mb-2">
          {title}
        </h1>

        {subtitle && (
          <p className="text-sm font-sans text-nous-subtle font-normal tracking-normal max-w-2xl">
            {subtitle}
          </p>
        )}

        {inquiryQuestion && (
          <div className="mt-4 pt-3 border-t border-nous-border/60">
            <span className="text-xs font-mono uppercase text-nous-subtle block mb-1">
              Curatorial Inquiry
            </span>
            <p className="text-sm text-nous-text italic">"{inquiryQuestion}"</p>
          </div>
        )}
      </div>

      {/* Main Body */}
      <div className="p-6 sm:p-8 space-y-8">
        {/* Editorial Thesis */}
        {editorialThesis && (
          <div className="pb-6 border-b border-nous-border/70">
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-2">
              Curatorial Thesis
            </h2>
            <div className="text-sm sm:text-base leading-relaxed text-nous-text/90 whitespace-pre-line font-serif italic max-w-3xl">
              {editorialThesis}
            </div>
          </div>
        )}

        {/* TEMPLATE 2: CAPSULE LOOKBOOK & SHOP THE EDIT */}
        {activeTemplate === 'capsule_lookbook' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle flex items-center gap-1.5">
                <ShoppingBag size={13} className="text-[#109E6C]" />
                <span>Capsule Lookbook & Presented Dossiers ({enrichedProducts.length})</span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#0D7A53] dark:text-[#109E6C]">
                Provenance Verified
              </span>
            </div>

            <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {enrichedProducts.map((product, pIdx) => (
                <div
                  key={product.productId || pIdx}
                  className="rounded-2xl border border-nous-border bg-nous-base/40 overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    {product.imageUrl && (
                      <div className="aspect-4/3 bg-nous-base relative overflow-hidden border-b border-nous-border">
                        <img
                          src={product.imageUrl}
                          alt={product.productTitle}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-500"
                        />
                        {product.costPerWear && (
                          <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-md bg-black/80 text-white font-mono text-[10px] tracking-wider">
                            ${product.costPerWear}/wear
                          </span>
                        )}
                      </div>
                    )}

                    <div className="p-4 space-y-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.15em] text-nous-subtle mb-0.5">
                          <span className="truncate">{product.brandOrMaker}</span>
                          {product.category && (
                            <span className="text-[#0D7A53] dark:text-[#109E6C] truncate shrink-0">
                              {product.category.split('·')[0].trim()}
                            </span>
                          )}
                        </div>
                        <h3 className="font-serif italic text-lg text-nous-text font-medium leading-snug">
                          {product.productTitle}
                        </h3>
                        {(product.starTag || (typeof product.wearCount === 'number' && product.wearCount > 0) || product.ownershipLabel) && (
                          <p className="font-mono text-[10px] text-nous-subtle mt-1">
                            {[
                              product.starTag,
                              typeof product.wearCount === 'number' && product.wearCount > 0
                                ? `${product.wearCount} wears`
                                : product.ownershipLabel,
                              product.purchasePrice ? `$${product.purchasePrice}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>

                      {product.embedHighlights && product.embedHighlights.length > 0 ? (
                        <dl className="pt-2.5 border-t border-nous-border/70 space-y-1.5 font-mono text-[10px]">
                          {product.embedHighlights.slice(0, 3).map((hl, hIdx) => (
                            <div key={hIdx} className="flex items-baseline justify-between gap-3">
                              <dt className="text-[9px] uppercase tracking-wider text-nous-subtle shrink-0">
                                {hl.label}
                              </dt>
                              <dd className="text-nous-text text-right truncate">{hl.value}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : (product.fiber || product.weight || product.season) ? (
                        <p className="pt-2 border-t border-nous-border/70 font-mono text-[10px] text-nous-subtle">
                          {[product.fiber, product.weight, product.season].filter(Boolean).join(' · ')}
                        </p>
                      ) : null}

                      <p className="text-xs font-serif italic text-nous-text leading-relaxed">
                        "{product.curatorialOpinion}"
                      </p>

                      <ul className="text-[11px] text-nous-subtle space-y-0.5 pt-2 border-t border-nous-border/60">
                        {product.observedFacts.slice(0, 2).map((fact, fIdx) => (
                          <li key={fIdx} className="line-clamp-2">
                            · {fact}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="px-4 py-3 bg-nous-surface border-t border-nous-border flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] text-nous-subtle truncate">
                      {product.affiliateDisclosure || 'Independent Curatorial Selection'}
                    </span>
                    {product.sourceUrl ? (
                      <a
                        href={product.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider hover:opacity-90 transition-opacity whitespace-nowrap"
                      >
                        <span>View Source</span>
                        <ExternalLink size={10} />
                      </a>
                    ) : (
                      <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle whitespace-nowrap">
                        Archival Plate
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TEMPLATE 3: DIALECTICAL COMPARISON MATRIX */}
        {activeTemplate === 'comparison_matrix' && enrichedProducts.length > 0 && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle flex items-center gap-1.5">
                <Layers size={13} className="text-[#109E6C]" />
                <span>Dialectical Specimen & Object Comparison Matrix</span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                {enrichedProducts.length} Presented Items Compared
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-nous-border">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-nous-base border-b border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    <th className="p-3.5">Presented Item</th>
                    <th className="p-3.5">Specs & Materiality</th>
                    <th className="p-3.5">Status & Economics</th>
                    <th className="p-3.5">Observed Physical Facts</th>
                    <th className="p-3.5">Curatorial Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-nous-border bg-nous-surface">
                  {enrichedProducts.map((product, idx) => (
                    <tr key={product.productId || idx} className="align-top hover:bg-nous-base/40">
                      <td className="p-3.5 min-w-[170px]">
                        <div className="flex items-start gap-2.5">
                          {product.imageUrl && (
                            <img
                              src={product.imageUrl}
                              alt={product.productTitle}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-lg object-cover object-top border border-nous-border shrink-0"
                            />
                          )}
                          <div>
                            <div className="font-serif italic font-semibold text-sm text-nous-text leading-snug">
                              {product.productTitle}
                            </div>
                            <div className="font-mono text-[10px] text-nous-subtle">
                              {product.brandOrMaker}
                            </div>
                            {product.category && (
                              <div className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-[#109E6C] mt-0.5">
                                {product.category}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-[10.5px] text-nous-text min-w-[160px]">
                        {product.embedHighlights && product.embedHighlights.length > 0 ? (
                          <div className="space-y-1">
                            {product.embedHighlights.slice(0, 3).map((hl, hIdx) => (
                              <div key={hIdx}>
                                <span className="text-[9px] uppercase text-nous-subtle">
                                  {hl.label}:{' '}
                                </span>
                                <span>{hl.value}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <>
                            <div>{product.fiber || 'Archival Material'}</div>
                            {product.weight && (
                              <div className="text-nous-subtle text-[10px] mt-0.5">{product.weight}</div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="p-3.5 font-mono text-[10.5px] min-w-[130px]">
                        <div className="font-semibold text-nous-text">
                          {typeof product.wearCount === 'number' && product.wearCount > 0
                            ? `${product.wearCount} Logged Wears`
                            : product.ownershipLabel || 'Archival Reference'}
                        </div>
                        {product.costPerWear && (
                          <div className="text-[#0D7A53] dark:text-[#109E6C] font-semibold mt-0.5">
                            ${product.costPerWear} / wear
                          </div>
                        )}
                        {product.purchasePrice && (
                          <div className="text-[10px] text-nous-subtle mt-0.5">
                            Retail: ${product.purchasePrice}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 min-w-[180px]">
                        <ul className="space-y-1 text-[11px] text-nous-text/85">
                          {product.observedFacts.map((f, fIdx) => (
                            <li key={fIdx}>· {f}</li>
                          ))}
                        </ul>
                      </td>
                      <td className="p-3.5 min-w-[180px]">
                        <p className="font-serif italic text-xs text-nous-text leading-relaxed">
                          "{product.curatorialOpinion}"
                        </p>
                        {product.sourceUrl ? (
                          <a
                            href={product.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-[#0D7A53] dark:text-[#109E6C] hover:underline mt-1.5"
                          >
                            <span>Inspect Source</span>
                            <ExternalLink size={10} />
                          </a>
                        ) : (
                          <span className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle mt-1.5">
                            Non-commercial plate
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TEMPLATE 1 (DEFAULT): FIELD-TESTED OBJECT REVIEW (with Provenance Photos & Domain Specs) */}
        {activeTemplate === 'field_review' && enrichedProducts.length > 0 && (
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-3">
              Field-Tested Commentary & Provenance Review
            </h2>
            <div className="space-y-5">
              {enrichedProducts.map((product, pIdx) => (
                <div
                  key={product.productId || pIdx}
                  className="p-5 rounded-xl border border-nous-border bg-nous-base/50 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-nous-border/60">
                    <div className="flex items-start gap-3.5 min-w-0">
                      {product.imageUrl && (
                        <img
                          src={product.imageUrl}
                          alt={product.productTitle}
                          referrerPolicy="no-referrer"
                          className="w-16 h-16 rounded-xl object-cover object-top border border-nous-border shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-[#109E6C] block">
                          {[product.brandOrMaker, product.category].filter(Boolean).join(' · ')}
                        </span>
                        <h3 className="font-serif italic text-lg font-medium text-nous-text leading-snug">
                          {product.productTitle}
                        </h3>
                        <p className="font-mono text-[10.5px] text-nous-subtle mt-0.5">
                          {[
                            product.starTag,
                            typeof product.wearCount === 'number' && product.wearCount > 0
                              ? `${product.wearCount} wears logged`
                              : product.ownershipLabel,
                            product.costPerWear ? `$${product.costPerWear}/wear` : null,
                            product.purchasePrice && !product.costPerWear ? `$${product.purchasePrice}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                    </div>

                    {product.sourceUrl ? (
                      <a
                        href={product.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-[10.5px] text-[#0D7A53] dark:text-[#109E6C] hover:underline shrink-0 whitespace-nowrap"
                      >
                        <span>View Source</span>
                        <ExternalLink size={11} />
                      </a>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle shrink-0">
                        Archival Reference
                      </span>
                    )}
                  </div>

                  {/* 6-Slot Photographic Provenance Strip when available */}
                  {product.provenancePhotos && product.provenancePhotos.length > 0 && (
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-nous-subtle block mb-1.5">
                        Photographic Provenance Dossier ({product.provenancePhotos.length} Angles)
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {product.provenancePhotos.slice(0, 6).map((shot, sIdx) => (
                          <div
                            key={sIdx}
                            className="aspect-square rounded-lg overflow-hidden border border-nous-border bg-nous-surface relative"
                          >
                            <img
                              src={shot.url}
                              alt={shot.role}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-black/70 text-white font-mono text-[8px] uppercase text-center py-0.5">
                              {shot.label || shot.role}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Domain-Specific Embed Highlights (or Garment Intel fallback) */}
                  {product.embedHighlights && product.embedHighlights.length > 0 ? (
                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-2.5 border-y border-nous-border/70 font-mono text-[10.5px]">
                      {product.embedHighlights.slice(0, 3).map((hl, hIdx) => (
                        <div key={hIdx}>
                          <dt className="text-nous-subtle block text-[9px] uppercase tracking-wider">
                            {hl.label}
                          </dt>
                          <dd className="text-nous-text mt-0.5">{hl.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (product.fiber || product.weight || product.season || product.care) ? (
                    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2.5 border-y border-nous-border/70 font-mono text-[10px]">
                      {product.fiber && (
                        <div>
                          <dt className="text-nous-subtle block text-[8.5px] uppercase">Fiber</dt>
                          <dd className="text-nous-text">{product.fiber}</dd>
                        </div>
                      )}
                      {product.weight && (
                        <div>
                          <dt className="text-nous-subtle block text-[8.5px] uppercase">Weight</dt>
                          <dd className="text-nous-text">{product.weight}</dd>
                        </div>
                      )}
                      {product.season && (
                        <div>
                          <dt className="text-nous-subtle block text-[8.5px] uppercase">Season</dt>
                          <dd className="text-nous-text">{product.season}</dd>
                        </div>
                      )}
                      {product.care && (
                        <div>
                          <dt className="text-nous-subtle block text-[8.5px] uppercase">Care</dt>
                          <dd className="text-nous-text">{product.care}</dd>
                        </div>
                      )}
                    </dl>
                  ) : null}

                  {/* Fact vs Opinion Split */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-lg bg-nous-surface border border-nous-border/70">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-nous-subtle block mb-1.5">
                        Observed Physical Facts
                      </span>
                      <ul className="text-xs text-nous-text/80 space-y-1">
                        {product.observedFacts.map((fact, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-1.5">
                            <span className="text-[#109E6C] font-bold">·</span>
                            <span>{fact}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3.5 rounded-lg bg-nous-surface border border-nous-border/70">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#0D7A53] dark:text-[#109E6C] block mb-1.5">
                        Curatorial Impression
                      </span>
                      <p className="text-xs font-serif italic text-nous-text leading-relaxed">
                        "{product.curatorialOpinion}"
                      </p>
                    </div>
                  </div>

                  {product.affiliateDisclosure && (
                    <div className="text-[11px] font-mono text-nous-subtle italic">
                      {product.affiliateDisclosure}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Motifs Grid */}
        {motifs.length > 0 && (
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-3">
              Identified Motifs & Semiotic Coordinates
            </h2>
            <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {motifs.map((motif, idx) => (
                <div
                  key={motif.id || idx}
                  className="p-4 rounded-xl border border-nous-border bg-nous-base/40 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h3 className="font-serif italic text-base font-semibold text-nous-text">
                        {motif.label}
                      </h3>
                      {renderConfidenceBadge(motif.confidenceBand)}
                    </div>
                    <p className="text-xs text-nous-subtle leading-relaxed mb-3">
                      {motif.editorialCommentary}
                    </p>
                  </div>

                  {motif.evidenceArtifactIds && motif.evidenceArtifactIds.length > 0 && (
                    <div className="pt-2 border-t border-nous-border/50 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-nous-subtle">
                        {motif.evidenceArtifactIds.length} source artifact
                        {motif.evidenceArtifactIds.length > 1 ? 's' : ''}
                      </span>
                      {onInspectEvidence && (
                        <button
                          type="button"
                          onClick={() => onInspectEvidence(motif.evidenceArtifactIds[0])}
                          className="text-[11px] font-mono text-[#109E6C] hover:underline cursor-pointer"
                        >
                          Inspect Evidence →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dialectical Tensions */}
        {tensions.length > 0 && (
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-2">
              Observed Aesthetic Tensions
            </h2>
            <div className="flex flex-wrap gap-2">
              {tensions.map((tension, i) => (
                <span
                  key={i}
                  className="text-xs font-mono text-nous-text bg-nous-base px-3 py-1.5 rounded-lg border border-nous-border flex items-center gap-1.5"
                >
                  <Compass size={12} className="text-[#109E6C]" />
                  {tension}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Actionable Recommendations */}
        {recommendations.length > 0 && (
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-3">
              Curatorial Directives
            </h2>
            <div className="space-y-2.5">
              {recommendations.map((rec, rIdx) => (
                <div
                  key={rec.id || rIdx}
                  className="p-3.5 rounded-lg border border-nous-border bg-nous-surface flex items-start gap-3"
                >
                  <CheckCircle2 size={16} className="text-[#109E6C] shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-nous-text">{rec.action}</span>
                      <span className="text-[10px] font-mono uppercase text-nous-subtle px-1.5 py-0.5 rounded bg-nous-base border border-nous-border">
                        {rec.category}
                      </span>
                    </div>
                    <p className="text-xs text-nous-subtle mt-1 leading-relaxed">
                      {rec.rationale}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer / Provenance Seal */}
      <div className="p-4 sm:p-6 border-t border-nous-border bg-nous-base/50 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono text-nous-subtle">
        <div className="flex items-center gap-2">
          <span>TOKEN: {embedToken ? embedToken.substring(0, 16) + '...' : 'AUTHENTICATED'}</span>
          <span>·</span>
          <span>TEMPLATE: {activeTemplate.replace('_', ' ').toUpperCase()}</span>
        </div>
        <div>
          {createdAt
            ? new Date(createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })
            : 'Verified Publication'}
        </div>
      </div>
    </article>
  );
};
