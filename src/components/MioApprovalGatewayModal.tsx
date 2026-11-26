import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Edit2,
  Trash2,
  Lock,
  Shield,
  FileText,
  Clock,
  ExternalLink,
  ChevronRight,
  GitCommit,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  MimiIntelligenceObject,
  MioAuditEntry,
  EpistemicStatus,
  Lifecycle,
  MemoryScope,
} from '../types/mimiIntelligence';
import { mimiIntelligenceService } from '../services/mimiIntelligenceService';
import { useUser } from '../contexts/UserContext';

interface MioApprovalGatewayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDecisionMade?: () => void;
}

export const MioApprovalGatewayModal: React.FC<MioApprovalGatewayModalProps> = ({
  isOpen,
  onClose,
  onDecisionMade,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const [pendingMios, setPendingMios] = useState<MimiIntelligenceObject[]>([]);
  const [allMios, setAllMios] = useState<MimiIntelligenceObject[]>([]);
  const [auditLog, setAuditLog] = useState<MioAuditEntry[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'pending' | 'all' | 'audit'>('pending');

  const refreshData = () => {
    mimiIntelligenceService.setActiveOwner(uid);
    const pending = mimiIntelligenceService.getPendingProposals(uid);
    const all = mimiIntelligenceService.getAllMios(uid);
    const audits = mimiIntelligenceService.getAuditTrail(undefined, uid);
    setPendingMios(pending);
    setAllMios(all);
    setAuditLog(audits);
  };

  useEffect(() => {
    if (isOpen) {
      refreshData();
    }
  }, [isOpen, uid]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleApprove = async (id: string, scope: MemoryScope = 'taste') => {
    await mimiIntelligenceService.review(id, {
      action: 'approve',
      targetMemoryScope: scope,
      reasonNote: `Approved & promoted to ${scope.toUpperCase()} memory by creator.`,
    });
    refreshData();
    if (onDecisionMade) onDecisionMade();
  };

  const handleReject = async (id: string) => {
    await mimiIntelligenceService.review(id, {
      action: 'reject',
      reasonNote: 'Rejected by creator. Preference revoked and blocked from re-creation.',
    });
    refreshData();
    if (onDecisionMade) onDecisionMade();
  };

  const handleStartRefine = (mio: MimiIntelligenceObject) => {
    setEditingId(mio.id);
    setEditedText(mio.content.text || '');
  };

  const handleSaveRefine = async (id: string) => {
    await mimiIntelligenceService.review(id, {
      action: 'refine',
      editedText,
      reasonNote: 'Refined and elevated to creator user_statement.',
    });
    setEditingId(null);
    setEditedText('');
    refreshData();
    if (onDecisionMade) onDecisionMade();
  };

  const handleKeepPrivate = async (id: string) => {
    await mimiIntelligenceService.review(id, {
      action: 'keep_private',
      reasonNote: 'Approved for private reference only. Sharing and external reuse revoked.',
    });
    refreshData();
    if (onDecisionMade) onDecisionMade();
  };

  const getEpistemicBadgeClass = (status: EpistemicStatus) => {
    switch (status) {
      case 'user_statement':
        return 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300';
      case 'observation':
        return 'bg-blue-500/15 border-blue-500/40 text-blue-700 dark:text-blue-300';
      case 'interpretation':
        return 'bg-purple-500/15 border-purple-500/40 text-purple-700 dark:text-purple-300';
      case 'hypothesis':
        return 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300';
      case 'externally_supported':
        return 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300';
    }
  };

  const getLifecycleBadge = (lifecycle: Lifecycle) => {
    switch (lifecycle) {
      case 'approved':
        return <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-600 font-bold">APPROVED</span>;
      case 'pending':
        return <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-600 font-bold animate-pulse">PENDING REVIEW</span>;
      case 'rejected':
        return <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-600 font-bold">REJECTED</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 font-bold">{lifecycle.toUpperCase()}</span>;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mimi Intelligence Objects & Approval Gateway"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-3xl max-h-[85vh] bg-white dark:bg-[#121110] paper-card rounded-3xl border border-nous-border shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white dark:bg-stone-800 border border-nous-border text-[#109E6C]">
              <Shield size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-nous-text">
                  Consent & Approval Gateway
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#109E6C]/15 border border-[#109E6C]/30 text-[#0D7A53] dark:text-emerald-300 font-mono text-[8.5px] uppercase font-bold">
                  MIO v0.1
                </span>
              </div>
              <p className="font-mono text-[9.5px] text-nous-subtle mt-0.5">
                Mimi Intelligence Objects (MIO) • Governed memory, explicit provenance & taste calibration
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close gateway modal"
            className="min-h-[44px] min-w-[44px] rounded-full border border-nous-border bg-white dark:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="MIO Gateway Views"
          className="px-4 py-2 bg-[#FAF8F5]/60 dark:bg-stone-900/40 border-b border-nous-border/60 flex items-center gap-2 font-mono text-xs shrink-0 overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pending'}
            onClick={() => setActiveTab('pending')}
            className={`min-h-[38px] px-3 py-1.5 rounded-full font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'pending'
                ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 shadow-2xs'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            <span>Pending Proposals</span>
            {pendingMios.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-black font-extrabold text-[9px]">
                {pendingMios.length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setActiveTab('all')}
            className={`min-h-[38px] px-3 py-1.5 rounded-full font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'all'
                ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 shadow-2xs'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            All Intelligence Objects ({allMios.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            onClick={() => setActiveTab('audit')}
            className={`min-h-[38px] px-3 py-1.5 rounded-full font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 shadow-2xs'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            <GitCommit size={12} />
            <span>Audit Trail ({auditLog.length})</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 font-mono text-xs flex-1">
          {activeTab === 'pending' && (
            <div className="space-y-4">
              {pendingMios.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-nous-border text-center text-nous-subtle space-y-2">
                  <CheckCircle2 size={28} className="mx-auto text-[#109E6C]" />
                  <p className="font-serif italic text-sm text-nous-text">Zero Pending Proposals</p>
                  <p className="text-[10px] max-w-sm mx-auto">
                    All AI-inferred interpretations have been reviewed. No unapproved inferences are active in Taste Memory.
                  </p>
                </div>
              ) : (
                pendingMios.map((mio) => (
                  <div
                    key={mio.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-amber-500/40 shadow-xs space-y-3"
                  >
                    {/* MIO Header */}
                    <div className="flex items-center justify-between border-b border-nous-border/60 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider text-[10px]">
                          MIMI PROPOSES :: {mio.type.toUpperCase()}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border font-bold text-[8.5px] uppercase ${getEpistemicBadgeClass(
                            mio.epistemicStatus
                          )}`}
                        >
                          {mio.epistemicStatus.replace('_', ' ')}
                        </span>
                      </div>
                      {mio.confidence !== undefined && (
                        <div
                          className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/5 border border-nous-border text-[9px]"
                          title="Confidence is not truth. AI score requires creator verification."
                        >
                          <span className="text-nous-subtle font-semibold">Confidence:</span>
                          <span className="font-bold text-nous-text">{mio.confidence}%</span>
                        </div>
                      )}
                    </div>

                    {/* MIO Content Body */}
                    {editingId === mio.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editedText}
                          onChange={(e) => setEditedText(e.target.value)}
                          className="w-full p-3 rounded-xl border border-[#109E6C] bg-white dark:bg-stone-800 text-nous-text font-serif text-sm focus:outline-none"
                          rows={3}
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1 rounded-lg border border-nous-border text-nous-subtle text-[10px]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveRefine(mio.id)}
                            className="px-3.5 py-1 rounded-lg bg-[#109E6C] text-white font-bold text-[10px]"
                          >
                            Save & Elevate
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="font-serif italic text-sm text-nous-text leading-relaxed">
                          "{mio.content.text}"
                        </p>

                        {/* Provenance lineage info */}
                        <div className="p-2.5 rounded-xl bg-[#FAF8F5] dark:bg-stone-800/60 border border-nous-border/60 text-[9.5px] text-nous-subtle flex items-center justify-between">
                          <span>
                            <strong>Origin:</strong> {mio.provenance.operation} ({mio.provenance.modelVersion || 'Engine'})
                          </span>
                          <span>
                            <strong>Parent Specimen IDs:</strong> {mio.provenance.parentIds.join(', ') || 'Root'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Actions Row */}
                    <div className="pt-2 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApprove(mio.id, 'taste')}
                          className="px-3.5 py-1.5 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-bold uppercase tracking-wider text-[10px] flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                        >
                          <Check size={12} />
                          <span>Approve & Promote to Taste Memory</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartRefine(mio)}
                          className="px-3 py-1.5 rounded-xl border border-nous-border bg-white dark:bg-stone-800 hover:border-[#109E6C] text-nous-text font-bold uppercase tracking-wider text-[10px] flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 size={11} />
                          <span>Refine</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleKeepPrivate(mio.id)}
                          className="px-2.5 py-1.5 rounded-xl border border-nous-border bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-bold uppercase tracking-wider text-[9.5px] flex items-center gap-1 cursor-pointer"
                          title="Approve for private use only without sharing or cross-issue reuse"
                        >
                          <Lock size={10} />
                          <span>Keep Private</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(mio.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-600 dark:text-red-400 font-bold uppercase tracking-wider text-[9.5px] flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={11} />
                          <span>Reject & Block</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'all' && (
            <div className="space-y-3">
              {allMios.map((mio) => (
                <div
                  key={mio.id}
                  className="p-3.5 rounded-2xl border border-nous-border bg-white dark:bg-stone-900 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-[10px]">
                      <span className="text-nous-text uppercase">{mio.id}</span>
                      <span className="text-nous-subtle">•</span>
                      <span className="text-[#109E6C] uppercase">{mio.type}</span>
                      <span
                        className={`px-2 py-0.2 rounded-full border text-[8px] uppercase ${getEpistemicBadgeClass(
                          mio.epistemicStatus
                        )}`}
                      >
                        {mio.epistemicStatus}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-bold text-[9px]">
                      <span>SCOPE: {mio.memoryScope.toUpperCase()}</span>
                      {getLifecycleBadge(mio.lifecycle)}
                    </div>
                  </div>
                  <p className="font-serif text-sm text-nous-text">{mio.content.text}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-[#FAF8F5] dark:bg-stone-800/80 border border-nous-border text-[10px] text-nous-subtle">
                <strong>Immutable Audit Trail:</strong> Logs all creator consent decisions, approvals, revocations, and memory promotion events.
              </div>
              {auditLog.map((aud) => (
                <div
                  key={aud.id}
                  className="p-3 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-900 flex items-start gap-3 text-xs"
                >
                  <div className="p-1.5 rounded-lg bg-black/5 dark:bg-white/5 border border-nous-border text-nous-text shrink-0 mt-0.5">
                    <GitCommit size={14} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between font-mono text-[9.5px]">
                      <span className="font-bold text-[#109E6C] uppercase">
                        ACTION: {aud.action.toUpperCase()}
                      </span>
                      <span className="text-nous-subtle">
                        {new Date(aud.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-nous-text font-serif text-xs mt-0.5">{aud.note}</p>
                    <p className="text-[9px] text-nous-subtle mt-0.5">
                      Target MIO: <code className="text-nous-text">{aud.mioId}</code> • Actor: {aud.actorId}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
