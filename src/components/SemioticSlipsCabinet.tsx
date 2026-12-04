import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Compass,
  Edit3,
  ExternalLink,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  SavedSemioticSlip,
  SavedSemioticSlipColor,
  SavedSemioticSlipStatus,
} from '../types';
import {
  deleteSemioticSlip,
  fetchCompleteSemioticSlips,
  getLocalSemioticSlips,
  saveSemioticSlip,
  updateSemioticSlip,
} from '../services/semioticSlips';
import {
  extractDisplayHost,
  sanitizeExternalGroundingUrl,
} from '../utils/semioticGrounding';

interface SemioticSlipsCabinetProps {
  uid: string;
  onApplyToStudio?: (directiveBlock: string) => void;
  onExploreInScry?: (seed: string) => void;
  onNotify?: (message: string) => void;
}

const SLIP_META: Record<
  SavedSemioticSlipColor,
  {
    indexLabel: string;
    shortLabel: string;
    roleLabel: string;
    cardClass: string;
    headerBorderClass: string;
    titleAccentClass: string;
    mutedAccentClass: string;
  }
> = {
  yellow: {
    indexLabel: '01 // YELLOW SLIP',
    shortLabel: 'Yellow · Objects',
    roleLabel: 'Object of Interest',
    cardClass:
      'border-amber-300/90 dark:border-amber-700/60 bg-[#FEF9E7] dark:bg-amber-950/25',
    headerBorderClass: 'border-amber-300/70 dark:border-amber-700/50',
    titleAccentClass: 'text-amber-950 dark:text-amber-200',
    mutedAccentClass: 'text-amber-900/75 dark:text-amber-300/80',
  },
  pink: {
    indexLabel: '02 // PINK SLIP',
    shortLabel: 'Pink · Lexicon',
    roleLabel: 'Lexicon Addition',
    cardClass:
      'border-rose-300/90 dark:border-rose-800/60 bg-[#FDF2F4] dark:bg-rose-950/25',
    headerBorderClass: 'border-rose-300/70 dark:border-rose-800/50',
    titleAccentClass: 'text-rose-950 dark:text-rose-200',
    mutedAccentClass: 'text-rose-900/75 dark:text-rose-300/80',
  },
  white: {
    indexLabel: '03 // WHITE SLIP',
    shortLabel: 'White · Inquiries',
    roleLabel: 'Relative Inquiry',
    cardClass: 'border-nous-border bg-white dark:bg-zinc-900',
    headerBorderClass: 'border-nous-border',
    titleAccentClass: 'text-nous-text',
    mutedAccentClass: 'text-nous-subtle',
  },
};

export const SemioticSlipsCabinet: React.FC<SemioticSlipsCabinetProps> = ({
  uid,
  onApplyToStudio,
  onExploreInScry,
  onNotify,
}) => {
  const [slips, setSlips] = useState<SavedSemioticSlip[]>(() =>
    getLocalSemioticSlips(uid)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [colorFilter, setColorFilter] = useState<'all' | SavedSemioticSlipColor>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'saved' | 'revisited'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline composer for adding a slip manually
  const [showComposer, setShowComposer] = useState(false);
  const [draftColor, setDraftColor] = useState<SavedSemioticSlipColor>('yellow');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNote, setDraftNote] = useState('');

  // Inline note editing & delete confirmation
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSlips(getLocalSemioticSlips(uid));
    setIsLoading(true);
    fetchCompleteSemioticSlips(uid)
      .then((loaded) => {
        if (active) setSlips(loaded);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const handleChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ uid?: string; slips?: SavedSemioticSlip[] }>).detail;
      if (!detail || !detail.uid || detail.uid === uid) {
        setSlips(detail?.slips || getLocalSemioticSlips(uid));
      }
    };
    window.addEventListener('mimi:semiotic-slips-changed', handleChanged);
    return () => {
      active = false;
      window.removeEventListener('mimi:semiotic-slips-changed', handleChanged);
    };
  }, [uid]);

  const activeSlips = useMemo(
    () => slips.filter((s) => s.status !== 'archived'),
    [slips]
  );

  const counts = useMemo(
    () => ({
      total: activeSlips.length,
      yellow: activeSlips.filter((s) => s.slipColor === 'yellow').length,
      pink: activeSlips.filter((s) => s.slipColor === 'pink').length,
      white: activeSlips.filter((s) => s.slipColor === 'white').length,
      saved: activeSlips.filter((s) => s.status === 'saved').length,
      revisited: activeSlips.filter((s) => s.status === 'revisited').length,
    }),
    [activeSlips]
  );

  const filteredSlips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSlips.filter((s) => {
      if (colorFilter !== 'all' && s.slipColor !== colorFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        s.title,
        s.subtitle,
        s.body,
        s.provenanceOrContext,
        s.personalNote,
        s.zineTitle,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeSlips, colorFilter, statusFilter, searchQuery]);

  const handleCreateSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = draftTitle.trim();
    if (!cleanTitle) return;
    const cleanUrl = sanitizeExternalGroundingUrl(draftUrl) || undefined;
    const now = Date.now();
    const candidate: SavedSemioticSlip = {
      id: `slip_${draftColor}_${now}_${Math.random().toString(36).slice(2, 7)}`,
      userId: uid,
      slipColor: draftColor,
      status: 'saved',
      title: cleanTitle,
      subtitle: SLIP_META[draftColor].roleLabel,
      body: draftBody.trim() || cleanTitle,
      sourceUrl: cleanUrl,
      sourceLabel: cleanUrl ? extractDisplayHost(cleanUrl) : undefined,
      suggestedScryQuery: draftColor === 'white' ? draftBody.trim() || cleanTitle : undefined,
      personalNote: draftNote.trim() || undefined,
      tags: [`${draftColor}-slip`, 'manual'],
      savedAt: now,
      updatedAt: now,
    };
    const res = await saveSemioticSlip(uid, candidate);
    setSlips(res.list);
    setDraftTitle('');
    setDraftBody('');
    setDraftUrl('');
    setDraftNote('');
    setShowComposer(false);
    onNotify?.(`Saved ${SLIP_META[draftColor].roleLabel} slip for later.`);
  };

  const handleToggleStatus = async (slip: SavedSemioticSlip) => {
    const nextStatus: SavedSemioticSlipStatus =
      slip.status === 'revisited' ? 'saved' : 'revisited';
    const nextList = await updateSemioticSlip(uid, slip.id, {
      status: nextStatus,
      revisitedAt: nextStatus === 'revisited' ? Date.now() : undefined,
    });
    setSlips(nextList);
    onNotify?.(
      nextStatus === 'revisited'
        ? `Marked "${slip.title}" as revisited.`
        : `Returned "${slip.title}" to Saved for Later.`
    );
  };

  const handleSaveNote = async (slipId: string) => {
    const nextList = await updateSemioticSlip(uid, slipId, {
      personalNote: noteInput.trim() || undefined,
    });
    setSlips(nextList);
    setEditingNoteId(null);
    setNoteInput('');
    onNotify?.('Updated personal revisit note.');
  };

  const handleDeleteSlip = async (slipId: string, title: string) => {
    const nextList = await deleteSemioticSlip(uid, slipId);
    setSlips(nextList);
    setConfirmDeleteId(null);
    onNotify?.(`Removed "${title}" from Saved Slips.`);
  };

  const handleStageInStudio = (slip: SavedSemioticSlip) => {
    const prefix =
      slip.slipColor === 'yellow'
        ? 'OBJECT OF INTEREST (YELLOW SLIP)'
        : slip.slipColor === 'pink'
        ? 'LEXICON ADDITION (PINK SLIP)'
        : 'RELATIVE INQUIRY (WHITE SLIP)';
    const block = `[${prefix}]: ${slip.title}\n${slip.body}${
      slip.personalNote ? `\nNote: ${slip.personalNote}` : ''
    }`;
    try {
      localStorage.setItem('mimi_pending_studio_prompt', block);
      window.dispatchEvent(new CustomEvent('mimi:bridge-to-studio', { detail: { promptText: block } }));
    } catch {}
    onApplyToStudio?.(block);
    onNotify?.(`Staged "${slip.title}" in Studio.`);
  };

  const handleExploreSlipInScry = (slip: SavedSemioticSlip) => {
    const seed = slip.suggestedScryQuery || `${slip.title}: ${slip.body}`.slice(0, 180);
    onExploreInScry?.(seed);
  };

  return (
    <section
      data-testid="semiotic-slips-cabinet"
      aria-label="Saved Semiotic Touchpoints Slips"
      className="space-y-6 animate-in fade-in duration-200"
    >
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl border border-nous-border bg-nous-surface space-y-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-nous-border pb-4">
          <div className="space-y-1.5">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-[#0D7A53] dark:text-emerald-300 font-bold block">
              CHAMBER FOLIO · SAVED SEMIOTIC TOUCHPOINTS
            </span>
            <h2 className="font-serif italic text-3xl sm:text-4xl text-nous-text">
              Saved Slips Cabinet.
            </h2>
            <p className="font-sans text-xs sm:text-sm text-nous-subtle max-w-2xl leading-relaxed">
              Your personal holding tray for Yellow slips (objects to buy or observe), Pink slips (words to learn), and White slips (concepts to research) saved from your Zines and recommendations to revisit later.
            </p>
          </div>

          <button
            type="button"
            data-testid="slips-add-manual-btn"
            onClick={() => setShowComposer((prev) => !prev)}
            aria-expanded={showComposer}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#096041] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showComposer ? <X size={13} /> : <Plus size={13} />}
            <span>{showComposer ? 'Close Composer' : 'Save a Slip'}</span>
          </button>
        </div>

        {/* Summary Metrics Strip — plain unboxed archival ledger */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="border-l-2 border-nous-border pl-3">
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
              Total Saved
            </dt>
            <dd className="font-serif italic text-2xl text-nous-text tabular-nums mt-0.5">
              {counts.total}
            </dd>
          </div>
          <div className="border-l-2 border-amber-400 pl-3">
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-amber-900 dark:text-amber-300">
              Yellow · Objects
            </dt>
            <dd className="font-serif italic text-2xl text-nous-text tabular-nums mt-0.5">
              {counts.yellow}
            </dd>
          </div>
          <div className="border-l-2 border-rose-400 pl-3">
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-rose-900 dark:text-rose-300">
              Pink · Lexicon
            </dt>
            <dd className="font-serif italic text-2xl text-nous-text tabular-nums mt-0.5">
              {counts.pink}
            </dd>
          </div>
          <div className="border-l-2 border-nous-text/50 pl-3">
            <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
              White · Inquiries
            </dt>
            <dd className="font-serif italic text-2xl text-nous-text tabular-nums mt-0.5">
              {counts.white}
            </dd>
          </div>
        </dl>

        {/* Manual Slip Composer */}
        {showComposer && (
          <form
            onSubmit={handleCreateSlip}
            data-testid="slips-manual-composer"
            className="p-5 rounded-2xl border border-nous-border bg-nous-base space-y-4 animate-in fade-in duration-150"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                FILE NEW SEMIOTIC SLIP FOR LATER
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['yellow', 'pink', 'white'] as SavedSemioticSlipColor[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setDraftColor(color)}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      draftColor === color
                        ? color === 'yellow'
                          ? 'bg-[#FEF9E7] dark:bg-amber-900/50 border-amber-500 text-amber-950 dark:text-amber-100 font-bold'
                          : color === 'pink'
                          ? 'bg-[#FDF2F4] dark:bg-rose-900/50 border-rose-500 text-rose-950 dark:text-rose-100 font-bold'
                          : 'bg-white dark:bg-zinc-800 border-[#141413] dark:border-white text-nous-text font-bold'
                        : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {SLIP_META[color].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  {draftColor === 'yellow'
                    ? 'Object / Item Title'
                    : draftColor === 'pink'
                    ? 'Word or Term'
                    : 'Concept or Topic'}
                </label>
                <input
                  type="text"
                  required
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder={
                    draftColor === 'yellow'
                      ? 'e.g. Unlacquered brass desk lamp'
                      : draftColor === 'pink'
                      ? 'e.g. Sprezzatura'
                      : 'e.g. Japanese Ma (negative space)'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface font-serif text-sm text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  Reference / Shoppable URL (Optional)
                </label>
                <input
                  type="url"
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface font-mono text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  {draftColor === 'yellow'
                    ? 'Provenance / Description'
                    : draftColor === 'pink'
                    ? 'Definition / Cadence'
                    : 'Guiding Question / Inquiry'}
                </label>
                <textarea
                  rows={2}
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Why it caught your attention or what to revisit..."
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                  Personal Note (Optional)
                </label>
                <textarea
                  rows={2}
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Context, sizing, where you saw it, or next step..."
                  className="w-full px-3 py-2 rounded-xl border border-nous-border bg-nous-surface text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draftTitle.trim()}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0D7A53] hover:bg-[#096041] text-white font-mono text-[10px] font-semibold uppercase tracking-wider disabled:opacity-40 cursor-pointer"
              >
                Save to Cabinet
              </button>
            </div>
          </form>
        )}

        {/* Filters & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter slips by color">
            {(
              [
                { id: 'all', label: `All (${counts.total})` },
                { id: 'yellow', label: `Yellow · Objects (${counts.yellow})` },
                { id: 'pink', label: `Pink · Lexicon (${counts.pink})` },
                { id: 'white', label: `White · Inquiries (${counts.white})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`slips-filter-${opt.id}`}
                onClick={() => setColorFilter(opt.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border font-mono text-[10px] tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                  colorFilter === opt.id
                    ? 'bg-[#141413] dark:bg-white text-white dark:text-[#141413] border-[#141413] dark:border-white font-semibold'
                    : 'bg-nous-base border-nous-border text-nous-subtle hover:text-nous-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-nous-border bg-nous-base p-0.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'saved', label: `Saved (${counts.saved})` },
                  { id: 'revisited', label: `Revisited (${counts.revisited})` },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === st.id
                      ? 'bg-nous-surface text-nous-text font-semibold shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:w-56">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
              />
              <input
                type="search"
                aria-label="Search saved slips"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search slips..."
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Slip Cards Grid */}
      {isLoading && slips.length === 0 ? (
        <div className="p-10 rounded-3xl border border-nous-border bg-nous-surface text-center font-mono text-xs text-nous-subtle">
          Loading your saved semiotic slips...
        </div>
      ) : filteredSlips.length === 0 ? (
        <div
          data-testid="slips-empty-state"
          className="p-10 rounded-3xl border border-dashed border-nous-border bg-nous-surface/60 text-center space-y-3"
        >
          <Bookmark size={22} className="mx-auto text-nous-subtle" />
          <h3 className="font-serif italic text-2xl text-nous-text">
            {activeSlips.length === 0
              ? 'No semiotic slips saved yet.'
              : 'No slips match your current filter.'}
          </h3>
          <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto leading-relaxed">
            {activeSlips.length === 0
              ? 'When a Zine recommends an object (Yellow), word (Pink), or inquiry (White) you want to revisit, click "Save for Later" on its slip—or file one manually here.'
              : 'Try switching back to All slips or clearing your search query.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {filteredSlips.map((slip) => {
            const meta = SLIP_META[slip.slipColor];
            const safeUrl = sanitizeExternalGroundingUrl(slip.sourceUrl);
            const isEditingNote = editingNoteId === slip.id;
            const isConfirmingDelete = confirmDeleteId === slip.id;

            return (
              <article
                key={slip.id}
                data-testid={`saved-slip-card-${slip.slipColor}`}
                className={`rounded-[15px] border p-5 flex flex-col justify-between gap-4 shadow-xs ${meta.cardClass}`}
              >
                <div className="space-y-3.5">
                  {/* Carbon-Copy Slip Masthead */}
                  <div
                    className={`flex items-center justify-between gap-2 border-b pb-2.5 ${meta.headerBorderClass}`}
                  >
                    <span
                      className={`font-mono text-[9.5px] uppercase tracking-[0.18em] font-bold ${meta.titleAccentClass}`}
                    >
                      {meta.indexLabel}
                    </span>
                    <span className={`font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 ${meta.mutedAccentClass}`}>
                      {slip.status === 'revisited' ? (
                        <>
                          <Check size={10} />
                          <span>Revisited</span>
                        </>
                      ) : (
                        <>
                          <Bookmark size={10} />
                          <span>Saved for later</span>
                        </>
                      )}
                    </span>
                  </div>

                  {slip.imageUrl && (
                    <div className="aspect-[16/10] overflow-hidden rounded-[10px] border border-black/10 bg-white/60">
                      <img
                        src={slip.imageUrl}
                        alt={slip.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    {slip.subtitle && (
                      <span
                        className={`block font-mono text-[9px] uppercase tracking-[0.16em] ${meta.mutedAccentClass}`}
                      >
                        {slip.subtitle}
                      </span>
                    )}
                    <h3 className="font-serif italic text-2xl text-[#141413] dark:text-[#F9F8F6] leading-snug">
                      {slip.title}
                    </h3>
                  </div>

                  {slip.body && (
                    <p className="font-serif text-sm text-[#3A352E] dark:text-zinc-200 leading-relaxed">
                      {slip.body}
                    </p>
                  )}

                  {slip.provenanceOrContext && slip.provenanceOrContext !== slip.body && (
                    <p
                      className={`font-mono text-[10px] leading-relaxed border-l-2 pl-2.5 ${meta.headerBorderClass} ${meta.mutedAccentClass}`}
                    >
                      {slip.provenanceOrContext}
                    </p>
                  )}

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/20 bg-white/75 dark:bg-black/30 font-mono text-[10px] text-nous-text hover:border-[#0D7A53] transition-colors max-w-full"
                    >
                      <ExternalLink size={11} className="shrink-0 text-[#0D7A53]" />
                      <span className="truncate">
                        {slip.sourceLabel || extractDisplayHost(safeUrl)}
                      </span>
                    </a>
                  )}

                  {/* Personal Revisit Note */}
                  {isEditingNote ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        aria-label="Personal revisit note"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add your note on why to revisit this..."
                        className="w-full p-2.5 rounded-lg border border-nous-border bg-white dark:bg-zinc-950 text-xs text-nous-text focus:outline-none focus:border-[#0D7A53]"
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(null);
                            setNoteInput('');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-nous-border font-mono text-[9.5px] uppercase text-nous-subtle cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveNote(slip.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#0D7A53] text-white font-mono text-[9.5px] uppercase font-semibold cursor-pointer"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  ) : slip.personalNote ? (
                    <div className="p-2.5 rounded-lg bg-white/70 dark:bg-black/25 border border-black/10 dark:border-white/10 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                          Personal Note
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(slip.id);
                            setNoteInput(slip.personalNote || '');
                          }}
                          className="font-mono text-[9px] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="font-sans text-xs text-nous-text leading-relaxed">
                        {slip.personalNote}
                      </p>
                    </div>
                  ) : null}

                  {/* Provenance Footer */}
                  <div className="font-mono text-[9.5px] text-nous-subtle flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1">
                    {slip.zineTitle && <span className="truncate">From: {slip.zineTitle}</span>}
                    {slip.zineTitle && <span aria-hidden="true">·</span>}
                    <span>
                      Saved {new Date(slip.savedAt || Date.now()).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Card Controls */}
                <div className={`pt-3 border-t space-y-2 ${meta.headerBorderClass}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus(slip)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-black/20 dark:border-white/25 bg-white/80 dark:bg-black/30 hover:border-[#0D7A53] font-mono text-[9.5px] uppercase tracking-wider text-nous-text inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {slip.status === 'revisited' ? (
                        <>
                          <RotateCcw size={11} />
                          <span>Save Again</span>
                        </>
                      ) : (
                        <>
                          <Check size={11} />
                          <span>Mark Revisited</span>
                        </>
                      )}
                    </button>

                    {!isEditingNote && !slip.personalNote && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(slip.id);
                          setNoteInput('');
                        }}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-black/15 dark:border-white/20 bg-white/70 dark:bg-black/20 hover:border-nous-text font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 size={11} />
                        <span>Note</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {onExploreInScry && (
                        <button
                          type="button"
                          onClick={() => handleExploreSlipInScry(slip)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-black/15 dark:border-white/20 bg-white/75 dark:bg-black/25 hover:border-[#0D7A53] font-mono text-[9.5px] uppercase tracking-wider text-nous-text inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Compass size={11} className="text-[#0D7A53]" />
                          <span>Scry</span>
                        </button>
                      )}
                      {onApplyToStudio && (
                        <button
                          type="button"
                          onClick={() => handleStageInStudio(slip)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[9.5px] uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles size={11} />
                          <span>Studio</span>
                        </button>
                      )}
                    </div>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteSlip(slip.id, slip.title)}
                          className="px-2 py-1 rounded-lg bg-rose-700 text-white font-mono text-[9px] uppercase cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg border border-nous-border font-mono text-[9px] uppercase text-nous-subtle cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Remove ${slip.title}`}
                        onClick={() => setConfirmDeleteId(slip.id)}
                        className="min-h-[34px] px-2 py-1 rounded-lg text-nous-subtle hover:text-rose-700 dark:hover:text-rose-300 font-mono text-[9.5px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={11} />
                        <span>Remove</span>
                      </button>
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
