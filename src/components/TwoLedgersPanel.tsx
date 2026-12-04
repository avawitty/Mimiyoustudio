import React, { useMemo, useState } from 'react';
import type {
  PublicationLedgerRecord,
  ResearchFinding,
  TasteEventRecord,
  ValidatedInquiryRecord,
  ZineMetadata,
} from '../types';
import type { AuthorizedOperationRecord } from '../utils/editorialCheckpoint';
import {
  compileEditionContextColophon,
  compileTwoLedgersSnapshot,
  extractAuthorCuratedReferences,
  setZineReferenceDisclosure,
  toInquiryObject,
} from '../utils/intellectualLineage';
import { projectPublicAperture } from '../utils/publicAperture';
import { ContextColophonCard } from './ContextColophonCard';
import { ArrowUpRight, BookOpen, Compass, Link2 } from 'lucide-react';

interface TwoLedgersPanelProps {
  inquiries: ValidatedInquiryRecord[];
  tasteEvents: TasteEventRecord[];
  scryFindings: ResearchFinding[];
  zines: ZineMetadata[];
  operationReceipts: AuthorizedOperationRecord[];
  publicationLedger?: PublicationLedgerRecord[];
  onRevisitInquiryInStudio?: (inquiry: ValidatedInquiryRecord) => void;
  onUpdateZine?: (updatedZine: ZineMetadata) => void;
}

export const TwoLedgersPanel: React.FC<TwoLedgersPanelProps> = ({
  inquiries,
  tasteEvents,
  scryFindings,
  zines,
  operationReceipts,
  publicationLedger = [],
  onRevisitInquiryInStudio,
  onUpdateZine,
}) => {
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [selectedEditionId, setSelectedEditionId] = useState<string | null>(
    () => zines[0]?.id || null
  );
  const [filterMode, setFilterMode] = useState<'all' | 'linked'>('all');

  const snapshot = useMemo(
    () =>
      compileTwoLedgersSnapshot({
        inquiries,
        tasteEvents,
        scryFindings,
        zines,
        operationReceipts,
        publicationLedger,
      }),
    [inquiries, tasteEvents, scryFindings, zines, operationReceipts, publicationLedger]
  );

  const inquiryMap = useMemo(() => {
    const map = new Map<string, ValidatedInquiryRecord>();
    for (const inq of inquiries) map.set(inq.id, inq);
    return map;
  }, [inquiries]);

  const zineMap = useMemo(() => {
    const map = new Map<string, ZineMetadata>();
    for (const z of zines) map.set(z.id, z);
    return map;
  }, [zines]);

  const visibleKnowledge = useMemo(() => {
    return snapshot.knowledgeLedger.filter((entry) => {
      if (filterMode === 'linked' && entry.linkedEditionIds.length === 0) return false;
      if (selectedEditionId) {
        if (entry.linkedEditionIds.includes(selectedEditionId)) return true;
        // Keep inquiries visible when filtering by edition if none are directly linked
        return snapshot.linkedLineagePairs.every((p) => p.editionId !== selectedEditionId);
      }
      return true;
    });
  }, [snapshot, filterMode, selectedEditionId]);

  const visibleEditions = useMemo(() => {
    return snapshot.editionLedger.filter((entry) => {
      if (filterMode === 'linked' && entry.linkedInquiryIds.length === 0) return false;
      if (selectedInquiryId) {
        if (entry.linkedInquiryIds.includes(selectedInquiryId)) return true;
        return snapshot.linkedLineagePairs.every((p) => p.inquiryId !== selectedInquiryId);
      }
      return true;
    });
  }, [snapshot, filterMode, selectedInquiryId]);

  const inspectedZine = selectedEditionId ? zineMap.get(selectedEditionId) || zines[0] : zines[0];

  const inspectedLinkedInquiry = useMemo(() => {
    if (!inspectedZine) return null;
    return (
      (inspectedZine.validatedInquiryId
        ? inquiryMap.get(inspectedZine.validatedInquiryId)
        : undefined) ||
      inquiries.find((inq) => inq.linkedZineIds.includes(inspectedZine.id)) ||
      null
    );
  }, [inspectedZine, inquiryMap, inquiries]);

  const inspectedColophon = useMemo(() => {
    if (!inspectedZine) return null;
    const aperture = projectPublicAperture(inspectedZine, {
      visibility: inspectedZine.visibility || (inspectedZine.isPublic ? 'public' : 'private'),
    });
    return compileEditionContextColophon({
      zine: inspectedZine,
      linkedInquiry: inspectedLinkedInquiry,
      apertureReport: aperture.apertureReport,
      operationReceipts,
      visibility: inspectedZine.visibility || (inspectedZine.isPublic ? 'public' : 'private'),
    });
  }, [inspectedZine, inspectedLinkedInquiry, operationReceipts]);

  const inspectedAuthorReferences = useMemo(() => {
    if (!inspectedZine) return [];
    return extractAuthorCuratedReferences(inspectedZine, inspectedLinkedInquiry);
  }, [inspectedZine, inspectedLinkedInquiry]);

  return (
    <div data-testid="continuum-two-ledgers" className="space-y-5">
      {/* Conceptual Header + Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10">
        <div className="font-mono text-[10px] text-zinc-600 tabular-nums">
          <span>{snapshot.knowledgeLedger.length} knowledge records</span>
          <span aria-hidden="true"> · </span>
          <span>{snapshot.editionLedger.length} edition records</span>
          <span aria-hidden="true"> · </span>
          <span>{snapshot.linkedLineagePairs.length} cross-ledger links</span>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#EFECE6] border border-black/10">
          <button
            type="button"
            onClick={() => {
              setFilterMode('all');
              setSelectedInquiryId(null);
            }}
            className={`px-2.5 py-1 rounded-md font-mono text-[10px] cursor-pointer whitespace-nowrap transition-colors ${
              filterMode === 'all'
                ? 'bg-white text-[#141413] font-semibold'
                : 'text-zinc-600 hover:text-[#141413]'
            }`}
          >
            All Records
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('linked')}
            className={`px-2.5 py-1 rounded-md font-mono text-[10px] cursor-pointer whitespace-nowrap transition-colors ${
              filterMode === 'linked'
                ? 'bg-white text-[#141413] font-semibold'
                : 'text-zinc-600 hover:text-[#141413]'
            }`}
          >
            Linked Lineage
          </button>
        </div>
      </div>

      {/* Domain 1: Knowledge Ledger */}
      <section data-testid="knowledge-ledger-section" className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold block">
              Knowledge Ledger
            </span>
            <p className="font-sans text-[11px] text-zinc-600">
              Inquiry · Evidence · Approval · Provenance — what was learned and with what confidence.
            </p>
          </div>
          {selectedInquiryId && (
            <button
              type="button"
              onClick={() => setSelectedInquiryId(null)}
              className="font-mono text-[10px] underline text-[#0D7A53] cursor-pointer whitespace-nowrap"
            >
              Clear filter
            </button>
          )}
        </div>

        {visibleKnowledge.length === 0 ? (
          <div className="p-4 rounded-[12px] border border-dashed border-black/15 text-xs font-sans text-zinc-500">
            No knowledge records yet. Promote a Scry search or validate an Inquiry in Studio to build your Knowledge Ledger.
          </div>
        ) : (
          <div className="divide-y divide-black/10 rounded-[12px] border border-black/10 bg-white overflow-hidden">
            {visibleKnowledge.slice(0, 8).map((entry) => {
              const isSelected = Boolean(entry.inquiryId && selectedInquiryId === entry.inquiryId);
              const backingInquiry = entry.inquiryId ? inquiryMap.get(entry.inquiryId) : undefined;
              const obj = backingInquiry ? toInquiryObject(backingInquiry) : null;
              return (
                <div
                  key={entry.id}
                  className={`p-3.5 space-y-1.5 transition-colors ${
                    isSelected ? 'bg-[#F4FBF8]' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[9.5px] text-zinc-500">
                        <span className="text-[#0D7A53] font-semibold uppercase tracking-wider">
                          {entry.kind}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.origin}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.confidenceLabel}</span>
                      </div>
                      <h4 className="font-serif italic text-base text-[#141413] leading-snug mt-0.5">
                        {entry.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {entry.inquiryId && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedInquiryId((prev) =>
                              prev === entry.inquiryId ? null : entry.inquiryId || null
                            )
                          }
                          className="px-2 py-1 rounded-md border border-black/15 hover:border-[#0D7A53] font-mono text-[9.5px] text-[#141413] cursor-pointer whitespace-nowrap"
                        >
                          {isSelected ? 'Focused' : 'Trace'}
                        </button>
                      )}
                      {backingInquiry && onRevisitInquiryInStudio && (
                        <button
                          type="button"
                          onClick={() => onRevisitInquiryInStudio(backingInquiry)}
                          className="px-2 py-1 rounded-md border border-[#109E6C]/40 bg-[#F4FBF8] hover:bg-[#109E6C] hover:text-white font-mono text-[9.5px] text-[#0D7A53] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <span>Extend</span>
                          <ArrowUpRight size={10} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="font-sans text-[11.5px] text-zinc-600 leading-relaxed">
                    {entry.summary}
                  </p>

                  {obj && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[9.5px] text-zinc-500 tabular-nums pt-0.5">
                      <Compass size={10} className="text-[#0D7A53]" aria-hidden="true" />
                      <span>ID: {obj.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{obj.queries.length} queries</span>
                      <span aria-hidden="true">·</span>
                      <span>{obj.evidence_ids.length} evidence</span>
                      <span aria-hidden="true">·</span>
                      <span>{obj.edition_ids.length} editions</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Domain 2: Edition Ledger */}
      <section data-testid="edition-ledger-section" className="space-y-2.5">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#141413] font-semibold block">
            Edition Ledger
          </span>
          <p className="font-sans text-[11px] text-zinc-600">
            Studio · Plates · Editions · Receipts · Export — what was created, revised, and released.
          </p>
        </div>

        {visibleEditions.length === 0 ? (
          <div className="p-4 rounded-[12px] border border-dashed border-black/15 text-xs font-sans text-zinc-500">
            No editions or production receipts recorded yet. Compose an edition in Studio to populate the Edition Ledger.
          </div>
        ) : (
          <div className="divide-y divide-black/10 rounded-[12px] border border-black/10 bg-white overflow-hidden">
            {visibleEditions.slice(0, 8).map((entry) => {
              const isSelected = Boolean(entry.editionId && selectedEditionId === entry.editionId);
              return (
                <div
                  key={entry.id}
                  className={`p-3.5 space-y-1 transition-colors ${
                    isSelected ? 'bg-[#F4FBF8]' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[9.5px] text-zinc-500">
                        <span className="text-[#141413] font-semibold uppercase tracking-wider">
                          {entry.kind}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.statusLabel}</span>
                        {entry.linkedInquiryIds.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#0D7A53] inline-flex items-center gap-1">
                              <Link2 size={10} aria-hidden="true" />
                              {entry.linkedInquiryIds.length} linked inquiry
                            </span>
                          </>
                        )}
                      </div>
                      <h4 className="font-serif italic text-base text-[#141413] leading-snug mt-0.5">
                        {entry.title}
                      </h4>
                    </div>

                    {entry.editionId && zineMap.has(entry.editionId) && (
                      <button
                        type="button"
                        data-testid={`ledger-inspect-colophon-${entry.editionId}`}
                        onClick={() => setSelectedEditionId(entry.editionId || null)}
                        className={`px-2.5 py-1 rounded-md border font-mono text-[9.5px] cursor-pointer whitespace-nowrap transition-colors ${
                          isSelected
                            ? 'border-[#109E6C] bg-[#109E6C] text-white'
                            : 'border-black/15 text-[#141413] hover:border-[#109E6C]'
                        }`}
                      >
                        {isSelected ? 'Colophon Open' : 'Inspect Colophon'}
                      </button>
                    )}
                  </div>
                  <p className="font-sans text-[11.5px] text-zinc-600">{entry.summary}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Edition Context Colophon Preview */}
      {inspectedColophon && inspectedZine && (
        <div className="pt-2 space-y-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
            <BookOpen size={11} className="text-[#0D7A53]" aria-hidden="true" />
            <span>Edition Context Colophon Preview</span>
          </div>
          <ContextColophonCard
            colophon={inspectedColophon}
            mode="author"
            compact
            authorReferences={inspectedAuthorReferences}
            onToggleReferenceDisclosure={
              onUpdateZine
                ? (ref, nextInclude) => {
                    const updated = setZineReferenceDisclosure(inspectedZine, ref, nextInclude);
                    onUpdateZine(updated);
                  }
                : undefined
            }
          />
        </div>
      )}
    </div>
  );
};
