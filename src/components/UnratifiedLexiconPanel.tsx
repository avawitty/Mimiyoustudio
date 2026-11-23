import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Edit3,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { LexicalRecord, LexiconAdoptionState } from '../types';
import {
  buildLexiconDirectiveBlock,
  partitionLexiconForDossier,
} from '../utils/unratifiedLexicon';

export interface UnratifiedLexiconPanelProps {
  records: LexicalRecord[];
  onProposeTerm: (input: {
    term: string;
    partOfSpeech?: string;
    externalDefinition: string;
    studioMeaning?: string;
    sourceLabel: string;
  }) => void;
  onTransitionState: (
    id: string,
    nextState: LexiconAdoptionState,
    updates?: { studioMeaning?: string; externalDefinition?: string }
  ) => void;
  onRemoveTerm: (id: string) => void;
  onApplyToStudio?: (directiveBlock: string) => void;
}

const STATE_ORDER: Array<{ id: 'all' | LexiconAdoptionState; label: string }> = [
  { id: 'all', label: 'All Terms' },
  { id: 'encountered', label: 'Encountered' },
  { id: 'contextualized', label: 'Contextualized' },
  { id: 'adopted', label: 'Adopted' },
  { id: 'applied', label: 'Applied' },
];

const STATE_LABELS: Record<LexiconAdoptionState, string> = {
  encountered: 'Encountered (Research Only)',
  contextualized: 'Contextualized',
  adopted: 'Adopted Personal Term',
  applied: 'Applied Directive',
};

export const UnratifiedLexiconPanel: React.FC<UnratifiedLexiconPanelProps> = ({
  records,
  onProposeTerm,
  onTransitionState,
  onRemoveTerm,
  onApplyToStudio,
}) => {
  const [filter, setFilter] = useState<'all' | LexiconAdoptionState>('all');
  const [showProposeForm, setShowProposeForm] = useState(false);
  const [termDraft, setTermDraft] = useState('');
  const [posDraft, setPosDraft] = useState('');
  const [externalDraft, setExternalDraft] = useState('');
  const [studioDraft, setStudioDraft] = useState('');
  const [sourceDraft, setSourceDraft] = useState('Aesthetic Dossier');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStudioMeaning, setEditStudioMeaning] = useState('');

  const { researched, adopted } = useMemo(() => partitionLexiconForDossier(records), [records]);

  const filteredRecords = useMemo(() => {
    if (filter === 'all') return records;
    return records.filter((r) => r.adoptionState === filter);
  }, [records, filter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termDraft.trim() || !externalDraft.trim()) return;
    onProposeTerm({
      term: termDraft.trim(),
      partOfSpeech: posDraft.trim() || undefined,
      externalDefinition: externalDraft.trim(),
      studioMeaning: studioDraft.trim() || undefined,
      sourceLabel: sourceDraft.trim() || 'Aesthetic Dossier',
    });
    setTermDraft('');
    setPosDraft('');
    setExternalDraft('');
    setStudioDraft('');
    setShowProposeForm(false);
  };

  return (
    <section
      data-testid="unratified-lexicon-panel"
      className="space-y-5"
    >
      {/* Header & Lifecycle Summary */}
      <div className="rounded-2xl border border-nous-border bg-nous-surface p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-nous-border/70 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle tabular-nums">
              <span>Candidate Vocabulary Layer</span>
              <span aria-hidden="true">·</span>
              <span>{researched.length} Researched</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0D7A53] dark:text-emerald-300 font-medium">
                {adopted.length} Ratified Personal Terms
              </span>
            </div>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text">
              The Unratified Lexicon
            </h2>
            <p className="text-xs text-nous-subtle max-w-2xl leading-relaxed">
              Curiosity is not yet vocabulary, and vocabulary is not yet identity. Encountered research terms retain their established external definition alongside your evolving Mimi studio meaning until you explicitly adopt or apply them.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowProposeForm((v) => !v)}
            className="px-4 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-end"
          >
            <Plus size={13} />
            <span>{showProposeForm ? 'Close Form' : 'Propose Term'}</span>
          </button>
        </div>

        {/* Lifecycle Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl border border-nous-border bg-nous-base">
            {STATE_ORDER.map((tab) => {
              const active = filter === tab.id;
              const count =
                tab.id === 'all'
                  ? records.length
                  : records.filter((r) => r.adoptionState === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-[10px] whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[10px] text-nous-subtle">
            Encountered → Contextualized → Adopted → Applied
          </span>
        </div>

        {/* Propose Candidate Form */}
        {showProposeForm && (
          <form
            onSubmit={handleCreate}
            className="pt-4 border-t border-nous-border/70 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <div className="md:col-span-4 space-y-1">
              <label className="block font-mono text-[10px] text-nous-subtle">
                Term *
              </label>
              <input
                type="text"
                required
                value={termDraft}
                onChange={(e) => setTermDraft(e.target.value)}
                placeholder="e.g. Palimpsest, Mesopic"
                className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="md:col-span-3 space-y-1">
              <label className="block font-mono text-[10px] text-nous-subtle">
                Part of Speech
              </label>
              <input
                type="text"
                value={posDraft}
                onChange={(e) => setPosDraft(e.target.value)}
                placeholder="noun, adjective"
                className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="md:col-span-5 space-y-1">
              <label className="block font-mono text-[10px] text-nous-subtle">
                Source Reference
              </label>
              <input
                type="text"
                value={sourceDraft}
                onChange={(e) => setSourceDraft(e.target.value)}
                placeholder="e.g. Obsidian Mirror Reading, Essay citation"
                className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-sm text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="md:col-span-6 space-y-1">
              <label className="block font-mono text-[10px] text-nous-subtle">
                External / Established Definition *
              </label>
              <textarea
                required
                rows={2}
                value={externalDraft}
                onChange={(e) => setExternalDraft(e.target.value)}
                placeholder="Document the established external or encyclopedic meaning without altering it..."
                className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="md:col-span-6 space-y-1">
              <label className="block font-mono text-[10px] text-nous-subtle">
                Mimi Studio Meaning (Optional)
              </label>
              <textarea
                rows={2}
                value={studioDraft}
                onChange={(e) => setStudioDraft(e.target.value)}
                placeholder="How you intend to use this term inside your creative practice..."
                className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="md:col-span-12 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowProposeForm(false)}
                className="px-3.5 py-1.5 rounded-lg border border-nous-border font-mono text-[10px] text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold cursor-pointer"
              >
                Add to Unratified Lexicon
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Lexical Entries List */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-2xl border border-nous-border bg-nous-surface p-8 text-center space-y-2">
          <BookOpen size={22} className="mx-auto text-nous-subtle opacity-60" />
          <p className="text-sm text-nous-text font-medium">
            No terms in this lifecycle stage yet
          </p>
          <p className="text-xs text-nous-subtle">
            Propose a term from Obsidian Mirror, Semiotic Touchpoints, or the button above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecords.map((rec) => {
            const isAdopted =
              rec.adoptionState === 'adopted' || rec.adoptionState === 'applied';
            const isEditing = editingId === rec.id;

            return (
              <article
                key={rec.id}
                data-testid={`lexicon-record-${rec.term.toLowerCase().replace(/\s+/g, '-')}`}
                className="rounded-2xl border border-nous-border bg-nous-surface p-5 space-y-4"
              >
                {/* Top Term Header */}
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-nous-border/60 pb-3">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <h3 className="font-serif italic text-2xl text-nous-text">
                      {rec.term}
                    </h3>
                    {rec.partOfSpeech && (
                      <span className="font-mono text-[10.5px] text-nous-subtle">
                        {rec.partOfSpeech}
                      </span>
                    )}
                    <span aria-hidden="true" className="text-nous-subtle">
                      ·
                    </span>
                    <span
                      className={`font-mono text-[10.5px] ${
                        isAdopted
                          ? 'text-[#0D7A53] dark:text-emerald-300 font-semibold'
                          : 'text-nous-subtle'
                      }`}
                    >
                      {STATE_LABELS[rec.adoptionState]}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                        } else {
                          setEditingId(rec.id);
                          setEditStudioMeaning(rec.studioMeaning || '');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-nous-border hover:border-nous-text font-mono text-[10px] text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 size={11} />
                      <span>{isEditing ? 'Close' : 'Edit Meaning'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveTerm(rec.id)}
                      aria-label={`Remove ${rec.term}`}
                      className="p-1.5 rounded-lg text-nous-subtle hover:text-red-500 transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Explicit Separation: External Definition vs Mimi Studio Meaning */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="block font-mono text-[10px] text-nous-subtle">
                      External / Established Definition
                    </span>
                    <p className="text-sm text-nous-text leading-relaxed">
                      {rec.externalDefinition}
                    </p>
                  </div>

                  <div className="space-y-1 md:border-l md:border-nous-border/60 md:pl-4">
                    <span className="block font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300">
                      Mimi Studio Meaning
                    </span>
                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={3}
                          value={editStudioMeaning}
                          onChange={(e) => setEditStudioMeaning(e.target.value)}
                          placeholder="Define your project-specific or studio meaning without replacing the external definition..."
                          className="w-full p-2.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onTransitionState(
                              rec.id,
                              rec.adoptionState === 'encountered'
                                ? 'contextualized'
                                : rec.adoptionState,
                              { studioMeaning: editStudioMeaning }
                            );
                            setEditingId(null);
                          }}
                          className="px-3 py-1 rounded-lg bg-[#109E6C] text-white font-mono text-[10px] font-semibold cursor-pointer"
                        >
                          Save Studio Meaning
                        </button>
                      </div>
                    ) : rec.studioMeaning ? (
                      <p className="font-serif italic text-[15px] text-nous-text leading-relaxed">
                        {rec.studioMeaning}
                      </p>
                    ) : (
                      <p className="text-xs text-nous-subtle italic">
                        Not yet contextualized with a personal studio meaning.
                      </p>
                    )}
                  </div>
                </div>

                {/* Provenance, First Approved Use Callback & Lifecycle Actions */}
                <div className="pt-3 border-t border-nous-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 text-[11px] text-nous-subtle">
                    <div>
                      <span className="font-mono text-[10px]">Sources: </span>
                      <span>
                        {rec.sourceRefs.map((s) => `${s.label} (${s.chamber})`).join(' · ')}
                      </span>
                    </div>
                    {rec.firstApprovedUse && (
                      <div className="text-[#0D7A53] dark:text-emerald-300">
                        <span className="font-mono text-[10px]">First Approved Callback: </span>
                        <span className="font-serif italic text-xs">
                          “{rec.firstApprovedUse.zineTitle}”
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rec.adoptionState === 'encountered' && (
                      <button
                        type="button"
                        onClick={() => onTransitionState(rec.id, 'contextualized')}
                        className="px-3 py-1.5 rounded-lg border border-nous-border hover:border-[#109E6C] font-mono text-[10px] text-nous-text cursor-pointer whitespace-nowrap"
                      >
                        Mark Contextualized
                      </button>
                    )}

                    {(rec.adoptionState === 'encountered' ||
                      rec.adoptionState === 'contextualized') && (
                      <button
                        type="button"
                        onClick={() => onTransitionState(rec.id, 'adopted')}
                        className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Check size={12} />
                        <span>Adopt Term</span>
                      </button>
                    )}

                    {isAdopted && (
                      <>
                        {onApplyToStudio && (
                          <button
                            type="button"
                            onClick={() => {
                              onTransitionState(rec.id, 'applied');
                              onApplyToStudio(buildLexiconDirectiveBlock(rec));
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Sparkles size={12} />
                            <span>Apply as Directive</span>
                            <ArrowUpRight size={11} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onTransitionState(rec.id, 'contextualized')}
                          className="px-3 py-1.5 rounded-lg border border-nous-border font-mono text-[10px] text-nous-subtle hover:text-nous-text cursor-pointer whitespace-nowrap"
                        >
                          Return to Research
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
