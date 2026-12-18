import React, { useState, useEffect, useMemo } from 'react';
import {
  ConcordanceMotif,
  MotifKind,
  ResearchFinding,
  TasteEventRecord,
  TreatmentDerivativeRecord,
  TreatmentRecipe,
  UniversalReference,
  ValidatedInquiryRecord,
  ZineMetadata,
} from '../types';
import {
  getLocalScryFindings,
  getLocalTasteEvents,
  getLocalTreatmentDerivatives,
  getLocalTreatmentRecipes,
  getLocalValidatedInquiries,
  getLocalZines,
  saveZineLocally,
} from '../services/localArchive';
import { fetchValidatedInquiriesFromCloud } from '../services/firebase';
import {
  getAuthorizedOperationRecords,
  type AuthorizedOperationRecord,
} from '../utils/editorialCheckpoint';
import {
  approveOrProposeMotif,
  createConcordanceMotif,
  createMotifStudioCallbackReference,
  getLocalConcordanceMotifs,
  saveLocalConcordanceMotifs,
} from '../utils/continuumMotifLineage';
import { TwoLedgersPanel } from './TwoLedgersPanel';
import { BridgedVersionBadge } from './BridgedVersionBadge';
import { resolveZineContinuumBridge } from '../utils/continuumBridge';
import { GitBranch, Check, X, BookOpen, Layers, Plus, Sparkles } from 'lucide-react';

interface ContinuumDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedZineIds: string[];
  onToggleZine: (id: string) => void;
  onSelectMotifCallback?: (reference: UniversalReference, promptSeed: string) => void;
  onRevisitInquiry?: (inquiry: ValidatedInquiryRecord) => void;
  onStageBridgeParent?: (zine: ZineMetadata) => void;
  uid?: string;
}

export const ContinuumDrawer: React.FC<ContinuumDrawerProps> = ({
  isOpen,
  onClose,
  selectedZineIds,
  onToggleZine,
  onSelectMotifCallback,
  onRevisitInquiry,
  onStageBridgeParent,
  uid = 'ghost_user',
}) => {
  const [activeTab, setActiveTab] = useState<'issues' | 'negatives' | 'motifs' | 'ledgers'>('issues');
  const [zines, setZines] = useState<ZineMetadata[]>([]);
  const [recipes, setRecipes] = useState<TreatmentRecipe[]>([]);
  const [derivatives, setDerivatives] = useState<TreatmentDerivativeRecord[]>([]);
  const [motifs, setMotifs] = useState<ConcordanceMotif[]>([]);
  const [inquiries, setInquiries] = useState<ValidatedInquiryRecord[]>([]);
  const [tasteEvents, setTasteEvents] = useState<TasteEventRecord[]>([]);
  const [scryFindings, setScryFindings] = useState<ResearchFinding[]>([]);
  const [operationReceipts, setOperationReceipts] = useState<AuthorizedOperationRecord[]>([]);
  const [showNewMotifForm, setShowNewMotifForm] = useState(false);
  const [newMotifTitle, setNewMotifTitle] = useState('');
  const [newMotifKind, setNewMotifKind] = useState<MotifKind>('object');
  const [newMotifMeaning, setNewMotifMeaning] = useState('');
  const [motifActionFeedback, setMotifActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setZines(getLocalZines(uid));
    setRecipes(getLocalTreatmentRecipes(uid));
    setDerivatives(getLocalTreatmentDerivatives(uid));
    setMotifs(getLocalConcordanceMotifs(uid));
    setInquiries(getLocalValidatedInquiries(uid));
    setTasteEvents(getLocalTasteEvents(uid));
    setScryFindings(getLocalScryFindings(uid));
    setOperationReceipts(getAuthorizedOperationRecords());

    if (uid && !uid.startsWith('ghost_')) {
      void fetchValidatedInquiriesFromCloud(uid)
        .then((merged) => {
          if (!cancelled && Array.isArray(merged)) {
            setInquiries(merged);
          }
        })
        .catch(() => {
          // Local inquiries remain immediately usable when offline
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, uid]);

  const handleCreateMotif = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMotifTitle.trim()) return;
    const { motif, allMotifs } = createConcordanceMotif({
      existingMotifs: motifs,
      title: newMotifTitle.trim(),
      kind: newMotifKind,
      approvedMeaning:
        newMotifMeaning.trim() || `Recurring ${newMotifKind} motif tracked across Continuum.`,
      approvalState: 'approved',
    });
    saveLocalConcordanceMotifs(uid, allMotifs);
    setMotifs(allMotifs);
    setNewMotifTitle('');
    setNewMotifMeaning('');
    setShowNewMotifForm(false);
    setMotifActionFeedback(`Registered ${motif.motifCode} · ${motif.title}`);
  };

  const handleTriggerMotifCallback = (
    motif: ConcordanceMotif,
    action: 'reference' | 'echo' | 'reinterpret' | 'conclude'
  ) => {
    const { reference, promptSeed } = createMotifStudioCallbackReference(motif, action);
    if (onSelectMotifCallback) {
      onSelectMotifCallback(reference, promptSeed);
    } else {
      try {
        const existingRaw = sessionStorage.getItem('mimi_pending_studio_concordance_refs');
        const existing: UniversalReference[] = existingRaw ? JSON.parse(existingRaw) : [];
        const deduped = existing.filter(
          (r) => !(r.sourceType === reference.sourceType && r.sourceId === reference.sourceId)
        );
        sessionStorage.setItem(
          'mimi_pending_studio_concordance_refs',
          JSON.stringify([...deduped, reference])
        );
        window.dispatchEvent(
          new CustomEvent('mimi:bridge-to-studio', {
            detail: {
              prompt: promptSeed,
              concordanceReferences: [reference],
            },
          })
        );
      } catch {}
    }
    setMotifActionFeedback(`Staged ${motif.motifCode} (${action}) for Studio.`);
  };

  const handleToggleMotifApproval = (motif: ConcordanceMotif) => {
    const nextState = motif.approvalState === 'approved' ? 'proposed' : 'approved';
    const next = approveOrProposeMotif(motifs, motif.id, nextState);
    saveLocalConcordanceMotifs(uid, next);
    setMotifs(next);
  };

  const negativeLineageGroups = useMemo(() => {
    const grouped = new Map<
      string,
      {
        catalogueCode: string;
        title: string;
        version: number;
        sourceImageLabel: string;
        sourceThumbnailUrl?: string;
        editInstructions?: string;
        derivatives: TreatmentDerivativeRecord[];
        influencedZines: ZineMetadata[];
      }
    >();

    for (const rec of recipes) {
      const code = rec.catalogueCode || 'TN-001';
      if (!grouped.has(code)) {
        grouped.set(code, {
          catalogueCode: code,
          title: rec.name,
          version: rec.version || 1,
          sourceImageLabel: rec.sourceImageLabel || rec.sourceImageId || 'Reference Specimen',
          sourceThumbnailUrl: rec.referenceThumbnailUrl || rec.previewUrl,
          editInstructions:
            rec.editInstructions ||
            rec.machineEditSpec?.positiveInstructions ||
            rec.editorialCommentary,
          derivatives: [],
          influencedZines: [],
        });
      }
    }

    for (const deriv of derivatives) {
      const code = deriv.catalogueCode || 'TN-001';
      const existing = grouped.get(code) || {
        catalogueCode: code,
        title: deriv.treatmentName || code,
        version: deriv.treatmentVersion || 1,
        sourceImageLabel: deriv.sourceImageLabel || deriv.sourceImageId,
        sourceThumbnailUrl: deriv.sourceImageUrl,
        editInstructions: deriv.compiledEditPrompt,
        derivatives: [],
        influencedZines: [],
      };
      existing.derivatives.push(deriv);
      grouped.set(code, existing);
    }

    for (const zine of zines) {
      const code =
        zine.content.treatmentNegative?.catalogueCode ||
        zine.content.activeTreatment?.catalogueCode;
      if (!code) continue;
      const existing = grouped.get(code);
      if (existing && !existing.influencedZines.some((z) => z.id === zine.id)) {
        existing.influencedZines.push(zine);
      }
    }

    return Array.from(grouped.values()).filter(
      (g) => g.derivatives.length > 0 || g.influencedZines.length > 0
    );
  }, [recipes, derivatives, zines]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="continuum-drawer-title"
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-xl h-full bg-[#FAF8F5] text-[#141413] shadow-2xl border-l border-black/10 p-6 sm:p-8 flex flex-col justify-between animate-in slide-in-from-right duration-200 overflow-hidden">
        {/* Header */}
        <div className="space-y-4 border-b border-black/10 pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-zinc-600">
              <GitBranch size={13} className="text-[#109E6C]" />
              <span className="font-semibold text-[#141413]">Continuum Lineage</span>
              <span aria-hidden="true">·</span>
              <span>{selectedZineIds.length} linked</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Continuum Drawer"
              className="w-9 h-9 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div>
            <h2
              id="continuum-drawer-title"
              className="font-serif italic text-2xl sm:text-3xl text-[#141413]"
            >
              {activeTab === 'issues'
                ? 'Companion Issue Lineage'
                : activeTab === 'negatives'
                ? 'Treatment Negative Lineage'
                : activeTab === 'motifs'
                ? 'Motif & Object Lineage'
                : 'The Two Ledgers'}
            </h2>
            <p className="text-xs font-sans text-zinc-600 pt-0.5">
              {activeTab === 'issues'
                ? 'Select previous zine issues to carry their themes, tensions, and conclusions forward.'
                : activeTab === 'negatives'
                ? 'Compare how one saved Treatment Negative (TN-XXX) transforms distinct target images and editions without mutating its source recipe.'
                : activeTab === 'motifs'
                ? 'Track recurring objects, visual motifs, and conceptual tensions across issues and stage deliberate callbacks in Studio.'
                : 'Knowledge Ledger (Inquiry · Evidence · Approval) linked by canonical IDs to Edition Ledger (Studio · Plates · Editions · Colophon).'}
            </p>
          </div>

          {/* 4-Tab Segmented Control */}
          <div
            role="tablist"
            aria-label="Continuum views"
            className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#EFECE6] border border-black/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'issues'}
              data-testid="continuum-tab-issues"
              onClick={() => setActiveTab('issues')}
              className={`px-2 py-2 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'issues'
                  ? 'bg-white text-[#141413] font-semibold shadow-xs'
                  : 'text-zinc-600 hover:text-[#141413]'
              }`}
            >
              01. Issues
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'negatives'}
              data-testid="continuum-tab-negatives"
              onClick={() => setActiveTab('negatives')}
              className={`px-2 py-2 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'negatives'
                  ? 'bg-white text-[#141413] font-semibold shadow-xs'
                  : 'text-zinc-600 hover:text-[#141413]'
              }`}
            >
              02. Negatives
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'motifs'}
              data-testid="continuum-tab-motifs"
              onClick={() => setActiveTab('motifs')}
              className={`px-2 py-2 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'motifs'
                  ? 'bg-white text-[#141413] font-semibold shadow-xs'
                  : 'text-zinc-600 hover:text-[#141413]'
              }`}
            >
              03. Motifs ({motifs.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ledgers'}
              data-testid="continuum-tab-ledgers"
              onClick={() => setActiveTab('ledgers')}
              className={`px-2 py-2 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'ledgers'
                  ? 'bg-white text-[#141413] font-semibold shadow-xs'
                  : 'text-zinc-600 hover:text-[#141413]'
              }`}
            >
              04. Ledgers
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto py-5 space-y-4 pr-1">
          {activeTab === 'issues' ? (
            zines.length === 0 ? (
              <div className="p-8 text-center space-y-2 border border-dashed border-black/15 rounded-2xl bg-white/40">
                <BookOpen size={24} className="mx-auto text-zinc-400" />
                <p className="font-serif italic text-sm text-zinc-600">
                  No earlier issues in the archive. Your first issue will inaugurate the continuum.
                </p>
              </div>
            ) : (
              zines.map((zine) => {
                const isSelected = selectedZineIds.includes(zine.id);
                const tnCode =
                  zine.content.treatmentNegative?.catalogueCode ||
                  zine.content.activeTreatment?.catalogueCode;
                const bridgeLineage = resolveZineContinuumBridge(zine);
                return (
                  <div
                    key={zine.id}
                    className={`w-full text-left p-4 rounded-2xl border transition-all space-y-2.5 ${
                      isSelected
                        ? 'bg-[#E6F7F0] border-[#109E6C] shadow-sm'
                        : 'bg-white border-black/10 hover:border-black/30'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onToggleZine(zine.id)}
                      className="w-full text-left cursor-pointer space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 font-mono text-[9.5px] tabular-nums text-zinc-500 flex-wrap">
                            <span>{zine.tone}</span>
                            <span aria-hidden="true">·</span>
                            <span>Rev {zine.revisionNumber || 1}</span>
                            {tnCode && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#0D7A53] font-semibold">{tnCode}</span>
                              </>
                            )}
                            {bridgeLineage && (
                              <BridgedVersionBadge lineage={bridgeLineage} variant="compact" />
                            )}
                          </div>
                          <h4 className="font-serif italic text-lg text-zinc-900 leading-snug truncate">
                            {zine.title}
                          </h4>
                          {bridgeLineage && (
                            <p className="font-mono text-[9.5px] text-[#4B1D3F] truncate">
                              Bridged from “{bridgeLineage.parentTitle}”
                            </p>
                          )}
                        </div>

                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[#109E6C] border-[#109E6C] text-white'
                              : 'border-black/20 text-transparent'
                          }`}
                        >
                          <Check size={11} />
                        </div>
                      </div>

                      <p className="font-serif italic text-xs text-zinc-600 line-clamp-2">
                        “{zine.content.oracular_mirror}”
                      </p>
                    </button>

                    {onStageBridgeParent && (
                      <div className="pt-1.5 border-t border-black/5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                          {isSelected ? 'Linked to Studio Continuum' : 'Tap card to link'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStageBridgeParent(zine)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#6E2C5D]/35 bg-[#FAF6F9] hover:border-[#4B1D3F] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] font-semibold text-[#4B1D3F] cursor-pointer transition-colors"
                        >
                          <GitBranch size={10} />
                          <span>Fork &amp; Seed Prompt</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )
          ) : activeTab === 'negatives' ? (
            negativeLineageGroups.length === 0 ? (
              <div className="p-8 text-center space-y-2 border border-dashed border-black/15 rounded-2xl bg-white/40">
                <Layers size={24} className="mx-auto text-zinc-400" />
                <p className="font-serif italic text-sm text-zinc-600">
                  Apply a Treatment Negative in the Darkroom to compare its derivatives side by side here.
                </p>
              </div>
            ) : (
              negativeLineageGroups.map((group) => (
              <section
                key={group.catalogueCode}
                data-testid={`continuum-negative-group-${group.catalogueCode}`}
                className="p-4 rounded-2xl bg-white border border-black/10 space-y-3.5"
              >
                <div className="space-y-1 border-b border-black/10 pb-2.5">
                  <div className="font-mono text-[10px] tabular-nums text-zinc-500 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#0D7A53]">{group.catalogueCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>v{group.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>{group.derivatives.length} derivatives</span>
                  </div>
                  <h4 className="font-serif italic text-xl text-[#141413]">
                    {group.title}
                  </h4>
                  <p className="font-mono text-[9.5px] text-zinc-500 truncate">
                    Derived from: {group.sourceImageLabel}
                  </p>
                </div>

                {/* Side-by-Side Comparison of Distinct Target Derivatives */}
                <div className="grid grid-cols-2 gap-2.5">
                  {group.derivatives.slice(0, 4).map((deriv, idx) => (
                    <div
                      key={deriv.derivativeId}
                      data-testid={`continuum-derivative-${deriv.catalogueCode}-${idx}`}
                      className="space-y-1.5"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden border border-black/10 bg-zinc-100">
                        <img
                          src={deriv.outputImageUrl}
                          alt={deriv.targetImageLabel || deriv.targetImageId}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="font-mono text-[9px] tabular-nums text-zinc-600 leading-tight">
                        <span className="block font-semibold text-[#141413] truncate">
                          {deriv.targetImageLabel || deriv.targetImageId}
                        </span>
                        <span>
                          {deriv.catalogueCode} · v{deriv.treatmentVersion} · {deriv.intensity}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {group.influencedZines.length > 0 && (
                  <div className="pt-2 border-t border-black/10 font-mono text-[9.5px] text-zinc-600">
                    Editions using {group.catalogueCode}:{' '}
                    {group.influencedZines.map((z) => z.title).join(' · ')}
                  </div>
                )}
              </section>
            ))
          )
        ) : null}
          {activeTab === 'motifs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                  {motifs.length} registered motif{motifs.length === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewMotifForm((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-black/15 bg-white hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={12} />
                  <span>{showNewMotifForm ? 'Cancel' : 'Register Motif'}</span>
                </button>
              </div>

              {motifActionFeedback && (
                <div className="px-3 py-2 rounded-lg border border-[#0D7A53]/30 bg-[#E6F7F0] font-mono text-[10px] text-[#0D7A53]">
                  {motifActionFeedback}
                </div>
              )}

              {showNewMotifForm && (
                <form
                  onSubmit={handleCreateMotif}
                  className="p-4 rounded-2xl bg-white border border-black/15 space-y-3"
                >
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newMotifTitle}
                      onChange={(e) => setNewMotifTitle(e.target.value)}
                      placeholder="Motif title (e.g. Glass Atrium)"
                      className="col-span-2 px-3 py-2 rounded-lg border border-black/15 text-xs bg-[#FAF8F5]"
                      required
                    />
                    <select
                      value={newMotifKind}
                      onChange={(e) => setNewMotifKind(e.target.value as MotifKind)}
                      aria-label="Motif kind"
                      className="px-2 py-2 rounded-lg border border-black/15 font-mono text-[10px] bg-[#FAF8F5]"
                    >
                      <option value="object">Object</option>
                      <option value="color">Color</option>
                      <option value="phrase">Phrase</option>
                      <option value="concept">Concept</option>
                      <option value="treatment">Treatment</option>
                      <option value="narrative_device">Narrative Device</option>
                      <option value="curatorial_relationship">Curatorial Relationship</option>
                    </select>
                  </div>
                  <textarea
                    value={newMotifMeaning}
                    onChange={(e) => setNewMotifMeaning(e.target.value)}
                    rows={2}
                    placeholder="Approved editorial meaning across publications…"
                    className="w-full px-3 py-2 rounded-lg border border-black/15 text-xs bg-[#FAF8F5]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-lg bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      Establish Motif
                    </button>
                  </div>
                </form>
              )}

              {motifs.length === 0 ? (
                <div className="p-8 text-center space-y-2 border border-dashed border-black/15 rounded-2xl bg-white/40">
                  <Sparkles size={22} className="mx-auto text-zinc-400" />
                  <p className="font-serif italic text-sm text-zinc-600">
                    No Continuum motifs established yet. Promote a Semiotic Touchpoint via TO_MOTIF or register a recurring motif above.
                  </p>
                </div>
              ) : (
                motifs.map((motif) => (
                  <article
                    key={motif.id}
                    data-testid={`continuum-motif-${motif.motifCode}`}
                    className="p-4 rounded-2xl bg-white border border-black/10 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-black/10 pb-2.5">
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-mono text-[10px] tabular-nums text-zinc-500 flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#0D7A53]">{motif.motifCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{motif.aliasToken}</span>
                          <span aria-hidden="true">·</span>
                          <span>{motif.kind.replace(/_/g, ' ')}</span>
                        </div>
                        <h4 className="font-serif italic text-lg text-[#141413] leading-snug">
                          {motif.title}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleMotifApproval(motif)}
                        className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-600 hover:text-[#0D7A53] cursor-pointer shrink-0"
                      >
                        {motif.approvalState === 'approved' ? 'Approved' : 'Proposed · Approve'}
                      </button>
                    </div>

                    <p className="font-serif italic text-xs text-zinc-700 leading-relaxed">
                      {motif.approvedMeaning}
                    </p>

                    {motif.appearances.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="block font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                          Chronological Appearances ({motif.appearances.length})
                        </span>
                        <div className="divide-y divide-black/10 border border-black/10 rounded-xl px-3 bg-[#FAF8F5]">
                          {motif.appearances.map((app) => (
                            <div key={app.id} className="py-2 space-y-0.5">
                              <div className="flex items-center justify-between gap-2 font-mono text-[9.5px]">
                                <span className="font-semibold text-[#141413] truncate">
                                  {app.zineTitle}
                                </span>
                                <span className="text-[#0D7A53] shrink-0">
                                  {app.transformationType.replace(/_/g, ' ')}
                                </span>
                              </div>
                              <div className="font-mono text-[9px] text-zinc-500">
                                {app.editorialRole} ·{' '}
                                {app.origin === 'intentional_callback'
                                  ? 'Intentional callback'
                                  : 'AI-detected similarity'}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-2 border-t border-black/10 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500 mr-1">
                        Stage in Studio:
                      </span>
                      {(['echo', 'reinterpret', 'conclude'] as const).map((action) => (
                        <button
                          key={action}
                          type="button"
                          onClick={() => handleTriggerMotifCallback(motif, action)}
                          className="px-2.5 py-1 rounded-lg border border-black/15 hover:border-[#0D7A53] hover:text-[#0D7A53] font-mono text-[9.5px] uppercase tracking-wider cursor-pointer transition-colors"
                        >
                          {action}
                        </button>
                      ))}
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
          {activeTab === 'ledgers' && (
            <TwoLedgersPanel
              inquiries={inquiries}
              tasteEvents={tasteEvents}
              scryFindings={scryFindings}
              zines={zines}
              operationReceipts={operationReceipts}
              onRevisitInquiryInStudio={
                onRevisitInquiry
                  ? (inquiry) => {
                      onRevisitInquiry(inquiry);
                      onClose();
                    }
                  : undefined
              }
              onUpdateZine={(updatedZine) => {
                saveZineLocally(updatedZine, uid);
                setZines((prev) =>
                  prev.map((z) => (z.id === updatedZine.id ? updatedZine : z))
                );
              }}
            />
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-black/10 flex items-center justify-between">
          <span className="font-mono text-[9.5px] tabular-nums text-zinc-500">
            {activeTab === 'issues'
              ? selectedZineIds.length > 0
                ? `${selectedZineIds.length} companion issues selected`
                : 'No lineage links active'
              : activeTab === 'negatives'
              ? `${negativeLineageGroups.length} negative series tracked`
              : activeTab === 'motifs'
              ? `${motifs.length} motif lineage records`
              : `${inquiries.length} ${inquiries.length === 1 ? 'inquiry' : 'inquiries'} · ${zines.length} ${zines.length === 1 ? 'edition' : 'editions'}`}
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-full bg-[#141413] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] cursor-pointer whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
