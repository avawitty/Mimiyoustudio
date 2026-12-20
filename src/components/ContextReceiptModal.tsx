import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ConcordanceManifestEntry,
  CreativeDirectionBrief,
  EditorialThesis,
  StudioPreflightReport,
  StudioSessionConfig,
  TreatmentRecipe,
} from '../types';
import {
  FileCheck,
  Sparkles,
  X,
  ArrowRight,
  Layers,
  Anchor,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Shield,
  Compass,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';

interface ContextReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  brief: CreativeDirectionBrief;
  activeTreatment?: TreatmentRecipe | null;
  studioConfig?: StudioSessionConfig;
  preflight?: StudioPreflightReport;
  activeProofCode?: string | null;
  activeProofLabel?: string | null;
  pocketGrantLabels?: string[];
  concordanceManifest?: ConcordanceManifestEntry[];
  editorialThesis?: EditorialThesis;
  onRemoveConcordanceRef?: (referenceId: string) => void;
  onProceedToBind: () => void;
}

export const ContextReceiptModal: React.FC<ContextReceiptModalProps> = ({
  isOpen,
  onClose,
  brief,
  activeTreatment,
  studioConfig,
  preflight,
  activeProofCode,
  activeProofLabel,
  pocketGrantLabels = [],
  concordanceManifest = [],
  editorialThesis,
  onRemoveConcordanceRef,
  onProceedToBind,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const facadeCount = brief.mediaItems.filter((m) => m.role === 'facade').length;
  const plateCount = brief.mediaItems.filter((m) => m.role === 'plate').length;
  const refCount = brief.mediaItems.filter(
    (m) => m.role === 'reference' || m.role === 'audio_memo'
  ).length;
  const s = studioConfig?.studio;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      data-testid="studio-preflight-receipt-modal"
      onClick={onClose}
      className="fixed inset-0 z-[255] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200 overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl max-h-[92dvh] sm:max-h-[min(88dvh,780px)] bg-[#FAF8F5] text-[#141414] rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-black/10 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
      >
        {/* Pinned Header */}
        <div className="shrink-0 relative space-y-1.5 px-5 sm:px-8 pt-5 sm:pt-7 pb-4 border-b border-black/10 bg-[#FAF8F5]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Receipt Modal"
            className="absolute top-4 right-4 sm:top-5 sm:right-5 w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>

          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold pr-10">
            <FileCheck size={12} className="text-[#109E6C] shrink-0" />
            <span>Pre-Flight Context Receipt · Inspectable Brief</span>
          </div>

          <h2 id="receipt-modal-title" className="font-serif italic text-2xl sm:text-3xl text-[#141414] pr-10">
            Assembled Creative Direction
          </h2>
          <p className="text-xs font-sans text-zinc-600">
            Verify effort tier, grounding sources, lenses, bound references, and privacy boundaries prior to execution.
          </p>
        </div>

        {/* Scrollable Brief Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-8 py-4 sm:py-5 space-y-5">

        <div className="text-xs space-y-1" data-testid="pocket-context-preflight">
          <p className="font-semibold">Pocket image context: {pocketGrantLabels.length} granted</p>
          {pocketGrantLabels.map((label, index) => <p key={index}>{label} · visual reference for this composition</p>)}
          <p>Actual dispatch is recorded after generation. Other context is listed separately below.</p>
        </div>

        {/* Warnings / Blockers */}
        {preflight && (preflight.blockers.length > 0 || preflight.warnings.length > 0) && (
          <div className="space-y-2">
            {preflight.blockers.map((b, i) => (
              <div
                key={`blocker_${i}`}
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-sans flex items-start gap-2"
              >
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>{b}</span>
              </div>
            ))}
            {preflight.warnings.map((w, i) => (
              <div
                key={`warn_${i}`}
                className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-sans flex items-start gap-2"
              >
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Premise Excerpt */}
        <div className="p-4 rounded-2xl bg-white border border-black/10 space-y-1.5">
          <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500 font-semibold">
            Composition Premise
          </span>
          <p className="font-serif italic text-base text-zinc-900 leading-snug">
            “{brief.seedPrompt || 'No prompt provided — will curate from staged references.'}”
          </p>
        </div>

        {/* Grid of Verified Context Channels */}
        <div className="space-y-2.5">
          {/* Channel 1: Effort Tier & Output Type */}
          <div className="p-3.5 rounded-xl bg-white border border-black/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles size={14} className="text-[#109E6C]" />
              <div>
                <span className="block font-sans text-xs font-semibold text-zinc-900">
                  Effort: {(s?.mode || brief.compositionMode).toUpperCase()} · Output:{' '}
                  {(s?.generation.outputType || 'zine').toUpperCase()}
                </span>
                <span className="block font-mono text-[10px] text-zinc-500">
                  Tone: {brief.tone} · Drift {brief.driftLevel ?? 72}%
                </span>
              </div>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] font-semibold">
              ACTIVE
            </span>
          </div>

          {/* Channel 2: Grounding */}
          <div className="p-3.5 rounded-xl bg-white border border-black/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Globe
                size={14}
                className={brief.useSearchGrounding ? 'text-[#109E6C]' : 'text-zinc-400'}
              />
              <div>
                <span className="block font-sans text-xs font-semibold text-zinc-900">
                  Search Grounding: {brief.useSearchGrounding ? 'Enabled' : 'Disabled'}
                </span>
                <span className="block font-mono text-[10px] text-zinc-500">
                  {brief.useSearchGrounding && s
                    ? `Sources: ${s.grounding.sources.join(', ')} · Depth: ${s.grounding.researchDepth}${
                        s.grounding.requireCitations ? ' · Citations Required' : ''
                      }`
                    : 'Independent from effort tier — operating without external web lookup'}
                </span>
              </div>
            </div>
            <span
              className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                brief.useSearchGrounding ? 'text-[#0D7A53]' : 'text-zinc-400'
              }`}
            >
              {brief.useSearchGrounding ? 'ACTIVE' : 'OFF'}
            </span>
          </div>

          {/* Channel 3: Interpretive Lenses */}
          {s && (
            <div className="p-3.5 rounded-xl bg-white border border-black/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Compass size={14} className="text-zinc-700" />
                <div>
                  <span className="block font-sans text-xs font-semibold text-zinc-900">
                    Interpretive Lenses ({s.intelligence.lenses.length})
                  </span>
                  <span className="block font-mono text-[10px] text-zinc-500">
                    {s.intelligence.lenses.length > 0
                      ? s.intelligence.lenses
                          .map((l) => `${l.id} (${Math.round(l.weight * 100)}%)`)
                          .join(' · ')
                      : 'No specialized lenses engaged'}
                  </span>
                </div>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                {s.intelligence.lenses.length > 0 ? 'ENGAGED' : 'NONE'}
              </span>
            </div>
          )}

          {/* Channel 4: References (Anchors, Continuum, Specimens, Media) */}
          <div className="p-3.5 rounded-xl bg-white border border-black/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Anchor size={14} className="text-zinc-700" />
              <div>
                <span className="block font-sans text-xs font-semibold text-zinc-900">
                  Bound Memory & Media
                </span>
                <span className="block font-mono text-[10px] text-zinc-500">
                  {brief.activeAnchorIds.length} Anchors ·{' '}
                  {brief.linkedContinuumZineIds.length} Continuum ·{' '}
                  {s?.references.specimens.length || 0} Specimens ·{' '}
                  {facadeCount + plateCount + refCount} Media
                </span>
              </div>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] font-semibold">
              {brief.activeAnchorIds.length +
                brief.linkedContinuumZineIds.length +
                (s?.references.specimens.length || 0) +
                brief.mediaItems.length}{' '}
              BOUND
            </span>
          </div>

          {/* Channel 4B: Editorial Thesis Preview */}
          {editorialThesis && (
            <div
              data-testid="preflight-editorial-thesis"
              className="p-3.5 rounded-xl bg-white border border-black/10 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen size={14} className="text-[#0D7A53]" />
                  <span className="font-sans text-xs font-semibold text-zinc-900">
                    Editorial Thesis · {editorialThesis.primaryDomain.replace(/_/g, ' ')}
                  </span>
                </div>
                <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                  {editorialThesis.inquiryDomains.join(' · ')}
                </span>
              </div>
              <p className="font-serif italic text-xs text-zinc-700 leading-snug">
                {editorialThesis.conceptualTension}
              </p>
              <p className="font-mono text-[10px] text-zinc-500">
                Audience: {editorialThesis.intendedAudience} · Direction: {editorialThesis.narrativeDirection}
              </p>
            </div>
          )}

          {/* Channel 4C: Universal Concordance Manifest (Inspect & Remove Before Lift) */}
          {concordanceManifest.length > 0 && (
            <div
              data-testid="preflight-concordance-manifest"
              className="p-3.5 rounded-xl bg-white border border-black/10 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold text-zinc-900">
                  Concordance Reference Manifest ({concordanceManifest.length})
                </span>
                <span className="font-mono text-[10px] text-[#0D7A53] font-semibold">
                  SCOPED · NO CHAMBER DUMP
                </span>
              </div>
              <div className="divide-y divide-black/10">
                {concordanceManifest.map((entry) => (
                  <div
                    key={entry.referenceId}
                    className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-mono text-[10px] tabular-nums text-zinc-500">
                        <span className="text-[#0D7A53] font-semibold">{entry.concordanceCode}</span>
                        {' · '}
                        <span>{entry.chamberLabel}</span>
                        {' · '}
                        <span>v{entry.sourceVersion}</span>
                        {' · '}
                        <span>{entry.intent}</span>
                        {' · '}
                        <span>{entry.fidelity}</span>
                      </div>
                      <p className="font-serif italic text-sm text-zinc-900 truncate">
                        {entry.title}
                      </p>
                      <p className="font-mono text-[9.5px] text-zinc-500">
                        Authorized: {entry.authorizedFields.join(', ')} ·{' '}
                        {entry.publicationPermission ? 'Public OK' : 'Private Scope'}
                      </p>
                    </div>
                    {onRemoveConcordanceRef && (
                      <button
                        type="button"
                        onClick={() => onRemoveConcordanceRef(entry.referenceId)}
                        className="font-mono text-[10px] text-zinc-500 hover:text-red-700 transition-colors cursor-pointer shrink-0 pt-0.5"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Channel 5: Treatment & DNA */}
          <div className="p-3.5 rounded-xl bg-white border border-black/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Layers size={14} className="text-zinc-700" />
              <div>
                <span className="block font-sans text-xs font-semibold text-zinc-900">
                  Treatment & Intelligence
                </span>
                <span className="block font-mono text-[10px] text-zinc-500">
                  {activeTreatment ? activeTreatment.name : 'Natural'} · Tailor Proof:{' '}
                  {s?.governance.rawMode
                    ? 'Raw Bypass'
                    : activeProofCode && s?.intelligence.tailorDna
                    ? `${activeProofCode}${activeProofLabel ? ` (${activeProofLabel})` : ''}`
                    : 'No Approved Proof'}
                </span>
              </div>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600">
              READY
            </span>
          </div>

          {/* Channel 6: Governance & Privacy */}
          {s && (
            <div className="p-3.5 rounded-xl bg-white border border-black/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Shield size={14} className="text-zinc-700" />
                <div>
                  <span className="block font-sans text-xs font-semibold text-zinc-900">
                    Privacy: {s.governance.privacy.toUpperCase()} · Writeback:{' '}
                    {s.governance.memoryWriteback === 'approval_required'
                      ? 'Approval Gate'
                      : 'Manual Only'}
                  </span>
                  <span className="block font-mono text-[10px] text-zinc-500">
                    Private sources are never auto-published without explicit approval.
                  </span>
                </div>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] font-semibold">
                {s.governance.privacy.toUpperCase()}
              </span>
            </div>
          )}
        </div>

        </div>

        {/* Pinned Footer — Always Visible Without Scrolling */}
        <div className="shrink-0 px-5 sm:px-8 pt-3.5 pb-[max(1.1rem,env(safe-area-inset-bottom))] flex items-center justify-end gap-3 border-t border-black/10 bg-[#FAF8F5]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-5 py-2.5 rounded-full border border-black/15 text-zinc-600 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] hover:text-black transition-colors cursor-pointer whitespace-nowrap"
          >
            Adjust Brief
          </button>

          <button
            type="button"
            data-testid="studio-receipt-confirm-btn"
            disabled={preflight ? !preflight.ready : false}
            onClick={() => {
              onClose();
              onProceedToBind();
            }}
            className="min-h-[42px] px-6 py-2.5 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] disabled:opacity-45 text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap"
          >
            <span>CONFIRM &amp; GENERATE</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

