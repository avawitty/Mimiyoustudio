import React, { useState } from 'react';
import type { ColophonCuratedReference, EditionContextColophon } from '../types';
import { ExternalLink, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';

interface ContextColophonCardProps {
  colophon: EditionContextColophon;
  /** 'public' renders strictly publicLayer (never exposes author private provenance). 'author' adds an optional inspectable workspace boundary drawer. */
  mode?: 'public' | 'author';
  compact?: boolean;
  onDownloadManifest?: () => void;
  /** Author-only list of all edition references (public + private dossier) for inline disclosure curation. Ignored in 'public' mode. */
  authorReferences?: ColophonCuratedReference[];
  /** Author-only handler to include a reference in the public colophon or withhold it in the private dossier. Ignored in 'public' mode. */
  onToggleReferenceDisclosure?: (
    ref: ColophonCuratedReference,
    includeInPublicColophon: boolean
  ) => void;
}

export const ContextColophonCard: React.FC<ContextColophonCardProps> = ({
  colophon,
  mode = 'public',
  compact = false,
  onDownloadManifest,
  authorReferences,
  onToggleReferenceDisclosure,
}) => {
  const [showAuthorBoundary, setShowAuthorBoundary] = useState(false);
  const { publicLayer, privateLayer } = colophon;
  const canInspectPrivate = mode === 'author' && Boolean(privateLayer);
  const canCurateReferences =
    mode === 'author' &&
    typeof onToggleReferenceDisclosure === 'function' &&
    Array.isArray(authorReferences) &&
    authorReferences.length > 0;

  return (
    <section
      data-testid="edition-context-colophon"
      aria-label={`Edition Context Colophon for ${publicLayer.editionTitle}`}
      className={`rounded-[15px] border border-nous-border bg-white dark:bg-[#141413] text-nous-text ${
        compact ? 'p-4 sm:p-5 space-y-4' : 'p-6 sm:p-8 space-y-6'
      }`}
    >
      {/* Masthead */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-nous-border">
        <div className="space-y-1 min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            Edition / Colophon
          </div>
          <h3 className="font-serif italic text-2xl sm:text-[26px] text-nous-text leading-tight">
            {publicLayer.editionTitle}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] text-nous-subtle tabular-nums">
            <span>{publicLayer.editionLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{publicLayer.editionLineage}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canInspectPrivate && (
            <button
              type="button"
              data-testid="colophon-toggle-private-boundary"
              aria-expanded={showAuthorBoundary}
              onClick={() => setShowAuthorBoundary((prev) => !prev)}
              className="min-h-[36px] px-3 py-1.5 rounded-[10px] border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Lock size={11} className="text-[#0D7A53]" aria-hidden="true" />
              <span>{showAuthorBoundary ? 'Hide Author Layer' : 'Author Provenance'}</span>
            </button>
          )}
          {onDownloadManifest && (
            <button
              type="button"
              data-testid="colophon-download-btn"
              onClick={onDownloadManifest}
              className="min-h-[36px] px-3 py-1.5 rounded-[10px] border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text cursor-pointer whitespace-nowrap transition-colors"
            >
              Export Colophon (.json)
            </button>
          )}
        </div>
      </div>

      {/* Public-Facing Account */}
      <div className="space-y-2">
        <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
          Public-facing account
        </span>
        <p
          data-testid="colophon-public-account"
          className="font-serif text-[15px] sm:text-base text-nous-text leading-relaxed max-w-2xl"
        >
          {publicLayer.publicAccount}
        </p>
        {publicLayer.disclosedInquiryTitle && (
          <p className="font-sans text-xs text-nous-subtle">
            Originating research direction:{' '}
            <span className="font-serif italic text-nous-text">
              {publicLayer.disclosedInquiryTitle}
            </span>
          </p>
        )}
      </div>

      {/* Production Provenance 6-Row Table */}
      <div className="space-y-2.5">
        <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
          Production provenance
        </span>

        <div className="rounded-[12px] border border-nous-border overflow-hidden">
          <table
            data-testid="colophon-provenance-table"
            className="w-full text-left border-collapse"
          >
            <thead>
              <tr className="border-b border-nous-border bg-[#FAF8F5] dark:bg-zinc-900/70">
                <th className="py-2.5 px-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-medium w-32 sm:w-40">
                  Record
                </th>
                <th className="py-2.5 px-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle font-medium">
                  Contribution
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-nous-border/70">
              {publicLayer.productionRows.map((row) => (
                <tr key={row.record} className="bg-white dark:bg-[#141413]">
                  <td className="py-2.5 px-3.5 font-mono text-xs font-medium text-nous-text whitespace-nowrap">
                    {row.record}
                  </td>
                  <td className="py-2.5 px-3.5 font-sans text-xs sm:text-[13px] text-nous-subtle">
                    <span className="text-nous-text">{row.contribution}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Author-Only Per-Reference Disclosure Curator OR Public Approved Source Disclosures */}
      {canCurateReferences && authorReferences ? (
        <div
          data-testid="colophon-reference-disclosure-list"
          className="space-y-2.5 pt-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Reference Disclosure ({authorReferences.length})
            </span>
            <span
              data-testid="colophon-reference-disclosure-summary"
              className="font-mono text-[10px] tabular-nums text-nous-subtle"
            >
              {authorReferences.filter((r) => r.includedInPublicColophon).length} in public colophon ·{' '}
              {authorReferences.filter((r) => !r.includedInPublicColophon).length} in private dossier
            </span>
          </div>
          <ul className="divide-y divide-nous-border/60 border-t border-b border-nous-border/60">
            {authorReferences.map((ref) => {
              const isPublic = ref.includedInPublicColophon;
              return (
                <li
                  key={`${ref.bucket}_${ref.id}_${ref.index}`}
                  data-testid={`colophon-ref-row-${ref.id}`}
                  className="py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs font-sans"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span
                        className={
                          isPublic
                            ? 'text-nous-text font-medium'
                            : 'text-nous-subtle font-normal'
                        }
                      >
                        {ref.title}
                      </span>
                      {ref.url && (
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 shrink-0"
                        >
                          <span>Source</span>
                          <ExternalLink size={9} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-nous-subtle">
                      <span>{ref.originLabel}</span>
                      {ref.attribution && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>{ref.attribution}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPublic}
                    aria-label={
                      isPublic
                        ? `Keep ${ref.title} in private dossier`
                        : `Include ${ref.title} in public colophon`
                    }
                    data-testid={`colophon-ref-toggle-${ref.id}`}
                    onClick={() => onToggleReferenceDisclosure?.(ref, !isPublic)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-[8px] border font-mono text-[10px] tracking-[0.06em] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      isPublic
                        ? 'border-[#109E6C]/45 bg-[#E6F7F0] dark:bg-emerald-950/35 text-[#0D7A53] dark:text-emerald-300 font-medium'
                        : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 text-nous-subtle hover:border-[#109E6C]/50 hover:text-nous-text'
                    }`}
                  >
                    {isPublic ? (
                      <>
                        <Eye size={11} aria-hidden="true" />
                        <span>Public Colophon</span>
                      </>
                    ) : (
                      <>
                        <EyeOff size={11} aria-hidden="true" />
                        <span>Private Dossier</span>
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        publicLayer.approvedReferences.length > 0 && (
          <div className="space-y-2 pt-1">
            <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Approved References ({publicLayer.approvedReferences.length})
            </span>
            <ul className="divide-y divide-nous-border/60 border-t border-b border-nous-border/60">
              {publicLayer.approvedReferences.slice(0, 6).map((ref) => (
                <li
                  key={ref.id}
                  className="py-2 flex items-center justify-between gap-3 text-xs font-sans"
                >
                  <div className="min-w-0">
                    <span className="text-nous-text font-medium">{ref.title}</span>
                    {ref.attribution && (
                      <span className="text-nous-subtle"> · {ref.attribution}</span>
                    )}
                  </div>
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                    >
                      <span>Source</span>
                      <ExternalLink size={10} aria-hidden="true" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )
      )}

      {/* Author-Only Workspace Provenance Boundary (Never rendered in Public Aperture mode) */}
      {canInspectPrivate && showAuthorBoundary && privateLayer && (
        <div
          data-testid="colophon-author-private-layer"
          className="rounded-[12px] border border-[#109E6C]/35 bg-[#F4FBF8] dark:bg-emerald-950/20 p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300 font-semibold inline-flex items-center gap-1.5">
              <ShieldCheck size={12} aria-hidden="true" />
              <span>Private Author Provenance (Withheld from Public Aperture)</span>
            </span>
            <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
              {privateLayer.withheldPrivateItemsCount} private item
              {privateLayer.withheldPrivateItemsCount === 1 ? '' : 's'} withheld
            </span>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 font-mono text-[11px] tabular-nums">
            <div>
              <dt className="text-[9.5px] uppercase tracking-wider text-nous-subtle">Inquiry IDs</dt>
              <dd className="text-nous-text font-medium mt-0.5 truncate">
                {privateLayer.inquiryIds.length > 0 ? privateLayer.inquiryIds.join(', ') : 'None linked'}
              </dd>
            </div>
            <div>
              <dt className="text-[9.5px] uppercase tracking-wider text-nous-subtle">Queries</dt>
              <dd className="text-nous-text font-medium mt-0.5">{privateLayer.queryIds.length}</dd>
            </div>
            <div>
              <dt className="text-[9.5px] uppercase tracking-wider text-nous-subtle">Evidence IDs</dt>
              <dd className="text-nous-text font-medium mt-0.5">{privateLayer.evidenceIds.length}</dd>
            </div>
            <div>
              <dt className="text-[9.5px] uppercase tracking-wider text-nous-subtle">Receipts</dt>
              <dd className="text-nous-text font-medium mt-0.5">{privateLayer.receiptIds.length}</dd>
            </div>
          </dl>

          <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
            Private queries, workspace notes, and unapproved interpretations are stripped automatically when this edition crosses the Public Aperture boundary.
          </p>
        </div>
      )}

      {/* Quiet Editorial Footer Line */}
      <div className="pt-3 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-nous-subtle tabular-nums">
        <span>
          Publication identity ({publicLayer.publicationIdentity}) · Edition lineage · Provenance manifest
        </span>
        <span>{colophon.visibility}</span>
      </div>
    </section>
  );
};
