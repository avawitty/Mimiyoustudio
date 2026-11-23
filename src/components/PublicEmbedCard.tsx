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
      (purchasePrice && purchasePrice > 0
        ? Math.round(purchasePrice / Math.max(1, wearCount || 1))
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
        className="w-full bg-nous-surface border-2 border-dashed border-[#109E6C]/50 rounded-2xl shadow-sm overflow-hidden text-nous-text font-sans transition-colors p-6 sm:p-7 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-bold">
            <ShieldCheck size={13} />
            <span>MIMI ARCHIVAL CITATION SLIP // {modeBadgeLabel}</span>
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
                className="w-full h-full object-cover"
              />
              {typeof primaryProduct.wearCount === 'number' && (
                <div className="absolute bottom-2 left-2 right-2 px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-xs text-white font-mono text-[9px] uppercase tracking-wider flex items-center justify-between">
                  <span>{primaryProduct.wearCount} Wears</span>
                  {primaryProduct.costPerWear && <span>${primaryProduct.costPerWear}/wear</span>}
                </div>
              )}
            </div>
          )}

          <div className={primaryProduct?.imageUrl ? 'sm:col-span-8 space-y-3' : 'sm:col-span-12 space-y-3'}>
            <div>
              <h1 className="font-serif italic text-2xl text-nous-text leading-snug">{title}</h1>
              {subtitle && <p className="text-xs text-nous-subtle mt-0.5">{subtitle}</p>}
            </div>

            {editorialThesis && (
              <blockquote className="font-serif italic text-sm text-nous-text/90 leading-relaxed border-l-2 border-[#6E1E24] pl-3.5 py-0.5">
                "{editorialThesis.split('\n\n')[0]}"
              </blockquote>
            )}

            {primaryProduct && (
              <div className="p-3.5 rounded-xl bg-nous-base/70 border border-nous-border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-text font-semibold">
                    {primaryProduct.productTitle} · {primaryProduct.brandOrMaker}
                  </span>
                  {primaryProduct.sourceUrl && (
                    <a
                      href={primaryProduct.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-[#109E6C] hover:underline"
                    >
                      <span>Source</span>
                      <ExternalLink size={10} />
                    </a>
                  )}
                </div>
                <p className="text-xs text-nous-subtle">
                  <strong className="font-mono text-[9.5px] uppercase text-nous-text">Observed: </strong>
                  {primaryProduct.observedFacts.slice(0, 2).join(' · ')}
                </p>
                <p className="text-xs font-serif italic text-nous-text">
                  "{primaryProduct.curatorialOpinion}"
                </p>
              </div>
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
          <div className="flex items-center gap-1.5 text-xs font-mono text-[#109E6C]">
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
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-2">
              Curatorial Thesis
            </h2>
            <div className="text-sm sm:text-base leading-relaxed text-nous-text/90 whitespace-pre-line font-serif italic border-l-2 border-[#109E6C]/50 pl-4 py-1">
              {editorialThesis}
            </div>
          </div>
        )}

        {/* TEMPLATE 2: CAPSULE LOOKBOOK & SHOP THE EDIT */}
        {activeTemplate === 'capsule_lookbook' && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle flex items-center gap-1.5">
                <ShoppingBag size={13} className="text-[#109E6C]" />
                <span>Capsule Lookbook & Shoppable Dossier ({enrichedProducts.length})</span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#109E6C]">
                Provenance Verified
              </span>
            </div>

            <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {enrichedProducts.map((product, pIdx) => (
                <div
                  key={product.productId || pIdx}
                  className="rounded-2xl border border-nous-border bg-nous-base/50 overflow-hidden flex flex-col justify-between group"
                >
                  <div>
                    {product.imageUrl && (
                      <div className="aspect-4/3 bg-black/5 relative overflow-hidden border-b border-nous-border">
                        <img
                          src={product.imageUrl}
                          alt={product.productTitle}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                          {product.starTag && (
                            <span className="px-2 py-0.5 rounded-md bg-black/75 text-white font-mono text-[9.5px]">
                              {product.starTag}
                            </span>
                          )}
                          {typeof product.wearCount === 'number' && (
                            <span className="px-2 py-0.5 rounded-md bg-[#0D7A53] text-white font-mono text-[9.5px] font-bold">
                              {product.wearCount} Wears
                            </span>
                          )}
                        </div>
                        {product.costPerWear && (
                          <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-zinc-900/90 text-nous-text font-mono text-[10px] font-bold shadow-xs">
                            ${product.costPerWear}/wear
                          </span>
                        )}
                      </div>
                    )}

                    <div className="p-4 space-y-2.5">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle block">
                          {product.brandOrMaker}
                        </span>
                        <h3 className="font-serif italic text-lg text-nous-text font-medium">
                          {product.productTitle}
                        </h3>
                      </div>

                      {(product.fiber || product.weight || product.season) && (
                        <div className="flex flex-wrap gap-1.5 text-[9.5px] font-mono text-nous-subtle">
                          {product.fiber && (
                            <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border">
                              {product.fiber}
                            </span>
                          )}
                          {product.weight && (
                            <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border">
                              {product.weight}
                            </span>
                          )}
                          {product.season && (
                            <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border">
                              {product.season}
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-xs font-serif italic text-nous-text leading-relaxed">
                        "{product.curatorialOpinion}"
                      </p>

                      <ul className="text-[11px] text-nous-subtle space-y-0.5 pt-1 border-t border-nous-border/60">
                        {product.observedFacts.slice(0, 3).map((fact, fIdx) => (
                          <li key={fIdx} className="truncate">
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
                    {product.sourceUrl && (
                      <a
                        href={product.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider hover:opacity-90 transition-opacity"
                      >
                        <span>Acquire / View</span>
                        <ExternalLink size={10} />
                      </a>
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
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle flex items-center gap-1.5">
                <Layers size={13} className="text-[#109E6C]" />
                <span>Dialectical Specimen & Garment Comparison Matrix</span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                {enrichedProducts.length} Specimens Compared
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-nous-border">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-nous-base border-b border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    <th className="p-3.5">Specimen / Piece</th>
                    <th className="p-3.5">Material & Weight</th>
                    <th className="p-3.5">Wear & Economics</th>
                    <th className="p-3.5">Observed Physical Facts</th>
                    <th className="p-3.5">Curatorial Verdict</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-nous-border bg-nous-surface">
                  {enrichedProducts.map((product, idx) => (
                    <tr key={product.productId || idx} className="align-top hover:bg-nous-base/40">
                      <td className="p-3.5 min-w-[160px]">
                        <div className="flex items-center gap-2.5">
                          {product.imageUrl && (
                            <img
                              src={product.imageUrl}
                              alt={product.productTitle}
                              className="w-11 h-11 rounded-lg object-cover border border-nous-border shrink-0"
                            />
                          )}
                          <div>
                            <div className="font-serif italic font-semibold text-sm text-nous-text">
                              {product.productTitle}
                            </div>
                            <div className="font-mono text-[10px] text-nous-subtle">
                              {product.brandOrMaker}
                            </div>
                            {product.starTag && (
                              <span className="inline-block mt-0.5 font-mono text-[9px] text-[#0D7A53]">
                                {product.starTag}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-nous-text min-w-[130px]">
                        <div>{product.fiber || 'Archival Textile'}</div>
                        {product.weight && (
                          <div className="text-nous-subtle text-[10px] mt-0.5">{product.weight}</div>
                        )}
                        {product.condition && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-nous-base border border-nous-border text-[9px]">
                            {product.condition}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] min-w-[120px]">
                        <div className="font-semibold text-nous-text">
                          {typeof product.wearCount === 'number'
                            ? `${product.wearCount} Logged Wears`
                            : 'Unworn / Reference'}
                        </div>
                        {product.costPerWear && (
                          <div className="text-[#0D7A53] font-bold mt-0.5">
                            ${product.costPerWear} / wear
                          </div>
                        )}
                        {product.purchasePrice && (
                          <div className="text-[10px] text-nous-subtle">
                             Cost: ${product.purchasePrice}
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
                        {product.sourceUrl && (
                          <a
                            href={product.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-[#109E6C] hover:underline mt-1.5"
                          >
                            <span>Inspect Source</span>
                            <ExternalLink size={10} />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TEMPLATE 1 (DEFAULT): FIELD-TESTED GARMENT REVIEW (with Provenance Photos & CPW) */}
        {activeTemplate === 'field_review' && enrichedProducts.length > 0 && (
          <div>
            <h2 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-3">
              Field-Tested Product Commentary & Provenance Review
            </h2>
            <div className="space-y-5">
              {enrichedProducts.map((product, pIdx) => (
                <div
                  key={product.productId || pIdx}
                  className="p-5 rounded-xl border border-nous-border bg-nous-base/60 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-nous-border/60">
                    <div className="flex items-center gap-3.5">
                      {product.imageUrl && (
                        <img
                          src={product.imageUrl}
                          alt={product.productTitle}
                          className="w-14 h-14 rounded-xl object-cover border border-nous-border shrink-0"
                        />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif italic text-lg font-medium text-nous-text">
                            {product.productTitle}
                          </h3>
                          {product.starTag && (
                            <span className="px-2 py-0.5 rounded bg-nous-surface border border-nous-border font-mono text-[10px] text-[#0D7A53]">
                              {product.starTag}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-nous-subtle block">
                          Maker / Lineage: {product.brandOrMaker}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {typeof product.wearCount === 'number' && (
                        <span className="px-2.5 py-1 rounded-lg bg-nous-surface border border-nous-border font-mono text-[10px] text-nous-text">
                          {product.wearCount} Wears Logged
                        </span>
                      )}
                      {product.costPerWear && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#109E6C]/10 border border-[#109E6C]/30 font-mono text-[10px] text-[#0D7A53] font-bold">
                          ${product.costPerWear}/wear CPW
                        </span>
                      )}
                      {product.sourceUrl && (
                        <a
                          href={product.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-nous-surface border border-nous-border text-xs text-[#109E6C] hover:underline"
                        >
                          <span>View Piece</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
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
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-0 inset-x-0 bg-black/70 text-white font-mono text-[8px] uppercase text-center py-0.5">
                              {shot.label || shot.role}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Garment Intel Bar when available */}
                  {(product.fiber || product.weight || product.season || product.care) && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-nous-surface border border-nous-border/70 font-mono text-[10px]">
                      {product.fiber && (
                        <div>
                          <span className="text-nous-subtle block text-[8.5px] uppercase">Fiber</span>
                          <span className="text-nous-text">{product.fiber}</span>
                        </div>
                      )}
                      {product.weight && (
                        <div>
                          <span className="text-nous-subtle block text-[8.5px] uppercase">Weight</span>
                          <span className="text-nous-text">{product.weight}</span>
                        </div>
                      )}
                      {product.season && (
                        <div>
                          <span className="text-nous-subtle block text-[8.5px] uppercase">Season</span>
                          <span className="text-nous-text">{product.season}</span>
                        </div>
                      )}
                      {product.care && (
                        <div>
                          <span className="text-nous-subtle block text-[8.5px] uppercase">Care</span>
                          <span className="text-nous-text">{product.care}</span>
                        </div>
                      )}
                    </div>
                  )}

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
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#109E6C] block mb-1.5">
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
