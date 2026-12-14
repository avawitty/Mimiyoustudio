import React, { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Pin,
  Quote,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { AnnotationType, PocketItem, StickyNoteColor, ZineAnnotation, ZineMetadata } from '../types';
import {
  findLinkedPocketZine,
  groupStickyNotesByZine,
} from '../utils/stickyNotesPocketLink';
import { VoiceMemoPlayer } from './VoiceMemoPlayer';

export interface PocketStickyNotesSectionProps {
  notes: ZineAnnotation[];
  pocketItems: PocketItem[];
  knownZines: Array<Pick<ZineMetadata, 'id' | 'title' | 'coverImageUrl' | 'slug'>>;
  searchQuery: string;
  focusedZineId: string | null;
  onClearFocusedZine: () => void;
  onSelectFocusedZine: (zineId: string | null) => void;
  onOpenZine: (zineId: string) => void;
  onInspectPocketItem: (pocketItemId: string) => void;
  onSaveZineToPocket: (note: ZineAnnotation) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  savingZineIds: Set<string>;
}

const TYPE_META: Record<AnnotationType, { label: string; symbol: string }> = {
  annotation: { label: 'Annotation', symbol: '§' },
  counterpoint: { label: 'Counterpoint', symbol: '∷' },
  reference: { label: 'Reference', symbol: '⁂' },
  question: { label: 'Question', symbol: '?' },
  appreciation: { label: 'Appreciation', symbol: '✦' },
};

const COLOR_ACCENT: Record<StickyNoteColor, { stripe: string; wash: string }> = {
  amber: {
    stripe: 'border-l-[#D9A726]',
    wash: 'bg-[#FEF9C3]/40 dark:bg-amber-950/20',
  },
  bone: {
    stripe: 'border-l-[#A8A29E]',
    wash: 'bg-[#FAF7F2]/70 dark:bg-zinc-900/50',
  },
  rose: {
    stripe: 'border-l-[#E17070]',
    wash: 'bg-[#FEE2E2]/40 dark:bg-rose-950/20',
  },
  sage: {
    stripe: 'border-l-[#109E6C]',
    wash: 'bg-[#DCFCE7]/35 dark:bg-emerald-950/20',
  },
  slate: {
    stripe: 'border-l-[#64748B]',
    wash: 'bg-[#F1F5F9]/60 dark:bg-slate-900/40',
  },
};

function formatStickyDate(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return 'Recent';
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Archived';
  }
}

export const PocketStickyNotesSection: React.FC<PocketStickyNotesSectionProps> = ({
  notes,
  pocketItems,
  knownZines,
  searchQuery,
  focusedZineId,
  onClearFocusedZine,
  onSelectFocusedZine,
  onOpenZine,
  onInspectPocketItem,
  onSaveZineToPocket,
  onDeleteNote,
  savingZineIds,
}) => {
  const [typeFilter, setTypeFilter] = useState<AnnotationType | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const zineGroups = useMemo(
    () => groupStickyNotesByZine(notes, pocketItems, knownZines),
    [notes, pocketItems, knownZines]
  );

  const zineTitleLookup = useMemo(() => {
    const map = new Map<string, { title: string; cover?: string }>();
    for (const group of zineGroups) {
      map.set(group.zineId, {
        title: group.zineTitle,
        cover: group.zineCoverImageUrl,
      });
    }
    return map;
  }, [zineGroups]);

  const linkedZineCount = useMemo(
    () => zineGroups.filter((g) => Boolean(g.linkedPocketItem)).length,
    [zineGroups]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (focusedZineId && note.zineId !== focusedZineId) return false;
      if (typeFilter !== 'all' && note.type !== typeFilter) return false;
      if (!q) return true;

      const resolvedMeta = zineTitleLookup.get(note.zineId);
      const haystack = [
        note.content,
        note.targetQuote,
        note.zineTitle,
        resolvedMeta?.title,
        note.authorHandle,
        note.mediaLabel,
        note.attachedImageName,
        note.audioTitle,
        note.zineId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [notes, focusedZineId, typeFilter, searchQuery, zineTitleLookup]);

  const activeFocusedGroup = focusedZineId
    ? zineGroups.find((g) => g.zineId === focusedZineId) || null
    : null;

  const handleConfirmDelete = async (noteId: string) => {
    setDeletingId(noteId);
    try {
      await onDeleteNote(noteId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-label="Zine Sticky Notes Archive"
      data-testid="pocket-sticky-notes-section"
      className="space-y-5"
    >
      {/* Editorial Section Header */}
      <div className="p-4 sm:p-5 rounded-2xl border border-nous-border bg-nous-surface paper-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-nous-border/70 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
              <StickyNote size={13} className="text-[#109E6C] shrink-0" aria-hidden="true" />
              <span>Zine Marginalia Index</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-[26px] leading-tight text-nous-text">
              Sticky Notes on Zines
            </h2>
            <p className="text-xs sm:text-sm text-nous-subtle max-w-2xl">
              Every sticky note you pin inside a zine is collected here and linked to its source edition in your Pocket.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 font-mono text-[11px] text-nous-subtle tabular-nums">
            <div className="text-right">
              <span className="block text-base font-serif font-semibold text-nous-text leading-none">
                {notes.length}
              </span>
              <span className="text-[10px] uppercase tracking-wider">Notes</span>
            </div>
            <div className="h-7 w-px bg-nous-border" aria-hidden="true" />
            <div className="text-right">
              <span className="block text-base font-serif font-semibold text-nous-text leading-none">
                {zineGroups.length}
              </span>
              <span className="text-[10px] uppercase tracking-wider">Zines</span>
            </div>
            <div className="h-7 w-px bg-nous-border" aria-hidden="true" />
            <div className="text-right">
              <span className="block text-base font-serif font-semibold text-[#0D7A53] dark:text-emerald-300 leading-none">
                {linkedZineCount}
              </span>
              <span className="text-[10px] uppercase tracking-wider">In Pocket</span>
            </div>
          </div>
        </div>

        {/* Zine & Type Filter Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Zine Selector */}
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="pocket-sticky-notes-zine-filter"
              className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle shrink-0"
            >
              Edition
            </label>
            <select
              id="pocket-sticky-notes-zine-filter"
              value={focusedZineId || 'all'}
              onChange={(e) =>
                onSelectFocusedZine(e.target.value === 'all' ? null : e.target.value)
              }
              className="min-h-[38px] max-w-full sm:max-w-[280px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base text-nous-text font-sans text-xs focus:outline-none focus:border-[#109E6C]"
            >
              <option value="all">All Annotated Editions ({zineGroups.length})</option>
              {zineGroups.map((group) => (
                <option key={group.zineId} value={group.zineId}>
                  {group.zineTitle} ({group.notes.length})
                  {group.linkedPocketItem ? ' · Saved' : ''}
                </option>
              ))}
            </select>

            {activeFocusedGroup && (
              <button
                type="button"
                onClick={onClearFocusedZine}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <X size={11} aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Type Filter Strip */}
          <div
            role="group"
            aria-label="Filter sticky notes by type"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                typeFilter === 'all'
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'border border-nous-border text-nous-subtle hover:text-nous-text'
              }`}
            >
              All ({notes.length})
            </button>
            {(Object.keys(TYPE_META) as AnnotationType[]).map((key) => {
              const count = notes.filter(
                (n) => n.type === key && (!focusedZineId || n.zineId === focusedZineId)
              ).length;
              if (count === 0) return null;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTypeFilter(typeFilter === key ? 'all' : key)}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase tracking-wider whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    typeFilter === key
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'border border-nous-border text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <span>{TYPE_META[key].symbol}</span>
                  <span>{TYPE_META[key].label}</span>
                  <span className="opacity-75 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredNotes.length === 0 ? (
        <div className="p-10 rounded-2xl border border-dashed border-nous-border bg-nous-surface/60 text-center space-y-2.5">
          <Pin size={20} className="mx-auto text-[#109E6C]" aria-hidden="true" />
          <h3 className="font-serif text-lg text-nous-text">
            {notes.length === 0
              ? 'No sticky notes pinned yet'
              : 'No sticky notes match this filter'}
          </h3>
          <p className="text-xs sm:text-sm text-nous-subtle max-w-md mx-auto">
            {notes.length === 0
              ? 'Open any zine and pin a sticky note on a passage, plate, or in the Reader Margin. It will appear here and link directly to your Pocket saves.'
              : 'Try clearing your search term, edition filter, or note type filter.'}
          </p>
          {(focusedZineId || typeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                onClearFocusedZine();
                setTypeFilter('all');
              }}
              className="mt-2 px-4 py-2 rounded-xl border border-nous-border text-nous-text hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              Reset Sticky Note Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => {
            const linkedPocketItem = findLinkedPocketZine(note, pocketItems);
            const resolvedMeta = zineTitleLookup.get(note.zineId);
            const zineTitle =
              note.zineTitle ||
              resolvedMeta?.title ||
              linkedPocketItem?.content?.zineTitle ||
              `Edition ${note.zineId.slice(0, 12)}`;
            const zineCover =
              note.zineCoverImageUrl ||
              resolvedMeta?.cover ||
              linkedPocketItem?.content?.imageUrl;
            const colorStyle = COLOR_ACCENT[note.stickyColor || 'amber'] || COLOR_ACCENT.amber;
            const typeMeta = TYPE_META[note.type] || TYPE_META.annotation;
            const isSavingLink = savingZineIds.has(note.zineId);
            const isConfirmingDelete = confirmDeleteId === note.id;
            const isDeleting = deletingId === note.id;

            return (
              <article
                key={note.id}
                data-testid={`pocket-sticky-note-card-${note.id}`}
                className={`rounded-2xl border border-nous-border border-l-4 ${colorStyle.stripe} ${colorStyle.wash} p-4 flex flex-col justify-between gap-3.5 transition-colors`}
              >
                {/* Top Linked Zine Bar */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-nous-border/60">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {zineCover ? (
                        <img
                          src={zineCover}
                          alt={zineTitle}
                          className="w-10 h-12 rounded-lg object-cover border border-nous-border shrink-0 bg-nous-panel"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-10 h-12 rounded-lg border border-nous-border bg-nous-panel flex items-center justify-center shrink-0 font-serif italic text-xs text-nous-subtle">
                          Z
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                          Source Zine
                          {typeof note.pageIndex === 'number' && note.pageIndex >= 0
                            ? ` · Plate ${note.pageIndex + 1}`
                            : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenZine(note.zineId)}
                          className="font-serif text-base font-medium text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-300 truncate block text-left max-w-full cursor-pointer"
                          title={`Open ${zineTitle}`}
                        >
                          {zineTitle}
                        </button>
                      </div>
                    </div>

                    {/* Delete Trigger */}
                    <div className="shrink-0">
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleConfirmDelete(note.id)}
                            disabled={isDeleting}
                            className="px-2 py-1 rounded-md bg-rose-600 text-white font-mono text-[9.5px] uppercase tracking-wider hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                          >
                            {isDeleting ? 'Removing…' : 'Remove'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            disabled={isDeleting}
                            className="px-2 py-1 rounded-md border border-nous-border text-nous-subtle hover:text-nous-text font-mono text-[9.5px] uppercase tracking-wider cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(note.id)}
                          aria-label={`Delete sticky note on ${zineTitle}`}
                          className="p-1.5 rounded-lg text-nous-subtle hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Note Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                    <span className="inline-flex items-center gap-1.5 text-nous-text font-semibold">
                      <span className="text-[#109E6C]">{typeMeta.symbol}</span>
                      <span>{typeMeta.label}</span>
                    </span>
                    <span className="tabular-nums">
                      @{note.authorHandle.replace(/^@/, '')} · {formatStickyDate(note.timestamp)}
                    </span>
                  </div>

                  {/* Optional Media Anchor Label */}
                  {note.mediaLabel && (
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-nous-subtle">
                      <ImageIcon size={12} className="shrink-0 text-[#109E6C]" aria-hidden="true" />
                      <span className="truncate">{note.mediaLabel}</span>
                    </div>
                  )}

                  {/* Optional Quoted Passage */}
                  {note.targetQuote && (
                    <blockquote className="pl-3 border-l-2 border-nous-text/30 font-serif italic text-sm text-nous-subtle leading-relaxed">
                      <Quote size={11} className="inline mr-1 opacity-60" aria-hidden="true" />
                      {note.targetQuote}
                    </blockquote>
                  )}

                  {/* Note Content */}
                  {note.content && (
                    <p className="font-sans text-sm text-nous-text leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>
                  )}

                  {/* Optional Attached Image */}
                  {note.attachedImageUrl && (
                    <div className="flex items-center gap-3 p-2 rounded-xl border border-nous-border bg-nous-base/80">
                      <img
                        src={note.attachedImageUrl}
                        alt={note.attachedImageName || 'Sticky note attachment'}
                        className="w-14 h-14 rounded-lg object-cover border border-nous-border shrink-0"
                        loading="lazy"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] font-semibold text-nous-text truncate">
                          {note.mediaOriginTitle || note.attachedImageName || 'Attached Reference'}
                        </p>
                        <span className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle">
                          Visual Margin Reference
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Optional Voice Memo */}
                  {(note.voiceMemoUrl || note.audioUrl) && (
                    <div className="pt-1 space-y-1">
                      {note.audioTitle && (
                        <p className="font-mono text-[10px] text-nous-subtle truncate">
                          {note.audioTitle}
                        </p>
                      )}
                      <VoiceMemoPlayer
                        audioUrl={(note.voiceMemoUrl || note.audioUrl) as string}
                        duration={note.voiceMemoDuration}
                      />
                    </div>
                  )}
                </div>

                {/* Bottom Bidirectional Zine <-> Pocket Link Bar */}
                <div className="pt-3 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenZine(note.zineId)}
                    className="min-h-[34px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-mono text-[10px] uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <ExternalLink size={12} aria-hidden="true" />
                    <span>Open Zine</span>
                  </button>

                  {linkedPocketItem ? (
                    <button
                      type="button"
                      data-testid={`sticky-note-linked-pocket-btn-${note.id}`}
                      onClick={() => onInspectPocketItem(linkedPocketItem.id)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/40 hover:bg-[#109E6C]/25 font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <BookmarkCheck size={13} aria-hidden="true" />
                      <span>Saved in Pocket · View</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`sticky-note-save-zine-btn-${note.id}`}
                      disabled={isSavingLink}
                      onClick={() => void onSaveZineToPocket(note)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 disabled:opacity-50 font-mono text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 whitespace-nowrap transition-opacity cursor-pointer"
                    >
                      {isSavingLink ? (
                        <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <BookmarkPlus size={13} aria-hidden="true" />
                      )}
                      <span>{isSavingLink ? 'Linking…' : 'Save Zine to Pocket'}</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
