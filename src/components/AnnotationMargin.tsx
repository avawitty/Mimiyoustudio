import React, { useState, useEffect } from 'react';
import {
  AnnotationType,
  ZineAnnotation,
} from '../types';
import {
  getAnnotationsForZine,
  loadStickyNotesForZine,
  removeStickyNote,
} from '../services/publication';
import { InlineStickyNoteCard } from './InlineStickyNoteCard';
import { InlineStickyNoteComposer } from './InlineStickyNoteComposer';
import { Plus } from 'lucide-react';

interface AnnotationMarginProps {
  zineId: string;
  zineTitle?: string;
  zineCoverImageUrl?: string;
  zineSlug?: string;
  selectedText?: string;
  onClearSelectedText?: () => void;
  pageIndex?: number;
  authorHandle?: string;
}

const ANNOTATION_TYPES: Array<{
  id: AnnotationType;
  label: string;
  symbol: string;
  description: string;
  color: string;
}> = [
  { id: 'annotation', label: 'Annotation', symbol: '§', description: 'Editorial marginalia or observation', color: '#109E6C' },
  { id: 'counterpoint', label: 'Counterpoint', symbol: '∷', description: 'Dialectical tension or divergent view', color: '#B45309' },
  { id: 'reference', label: 'Reference', symbol: '⁂', description: 'Citation, lineage, or historical anchor', color: '#2563EB' },
  { id: 'question', label: 'Question', symbol: '?', description: 'Emerging inquiry or provocation', color: '#7C3AED' },
  { id: 'appreciation', label: 'Appreciation', symbol: '✦', description: 'Resonance, endorsement, or nod', color: '#059669' },
];

export const AnnotationMargin: React.FC<AnnotationMarginProps> = ({
  zineId,
  zineTitle,
  zineCoverImageUrl,
  zineSlug,
  selectedText,
  onClearSelectedText,
  pageIndex,
  authorHandle = 'reader_01',
}) => {
  const [annotations, setAnnotations] = useState<ZineAnnotation[]>(() =>
    getAnnotationsForZine(zineId)
  );
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [filterType, setFilterType] = useState<AnnotationType | 'all'>('all');

  const reloadSync = () => {
    setAnnotations(getAnnotationsForZine(zineId));
  };

  useEffect(() => {
    let cancelled = false;
    reloadSync();

    void loadStickyNotesForZine(zineId).then((hydrated) => {
      if (!cancelled) {
        setAnnotations(hydrated);
      }
    });

    const handleCustomEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (!customEvent.detail?.zineId || customEvent.detail.zineId === zineId) {
        reloadSync();
      }
    };

    window.addEventListener('mimi:annotations-changed', handleCustomEvent);
    return () => {
      cancelled = true;
      window.removeEventListener('mimi:annotations-changed', handleCustomEvent);
    };
  }, [zineId]);

  useEffect(() => {
    if (selectedText && selectedText.trim()) {
      setIsComposerOpen(true);
    }
  }, [selectedText]);

  const handleDelete = (id: string) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    void removeStickyNote(id);
  };

  const filtered = filterType === 'all'
    ? annotations
    : annotations.filter((a) => a.type === filterType);

  return (
    <div className="w-full space-y-4">
      {/* Header with Reader's Margin Notation § */}
      <div className="flex items-center justify-between border-b border-nous-border/60 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-serif italic text-base text-nous-text font-semibold flex items-center gap-1.5">
            <span className="text-[#109E6C] font-mono font-bold text-sm">§</span>
            <span>Reader’s Margin & Sticky Notes</span>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#E6F7F0] text-[#0D7A53] font-mono text-[9px] uppercase tracking-wider">
            {annotations.length} {annotations.length === 1 ? 'NOTE' : 'NOTES'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsComposerOpen(true)}
          className="px-3.5 py-1.5 rounded-full bg-[#141413] text-white hover:bg-[#109E6C] font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus size={12} />
          <span>Pin Sticky Note 📌</span>
        </button>
      </div>

      {/* Filter Chips */}
      {annotations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-mono">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
              filterType === 'all'
                ? 'bg-[#109E6C] text-white font-semibold'
                : 'bg-[#F4F0E8] dark:bg-zinc-800 text-nous-subtle hover:text-nous-text'
            }`}
          >
            ALL ({annotations.length})
          </button>
          {ANNOTATION_TYPES.map((t) => {
            const count = annotations.filter((a) => a.type === t.id).length;
            if (count === 0) return null;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterType(t.id)}
                className={`px-2 py-0.5 rounded-md flex items-center gap-1 transition-colors cursor-pointer ${
                  filterType === t.id
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'bg-[#F4F0E8] dark:bg-zinc-800 text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>{t.symbol}</span>
                <span>{t.label} ({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Sticky Notes Grid / List */}
      <div className="grid gap-3 sm:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="sm:col-span-2 p-6 rounded-2xl bg-[#FBF9F5]/80 dark:bg-zinc-900/40 border border-dashed border-nous-border text-center space-y-1">
            <span className="font-mono text-sm text-[#109E6C]">📌</span>
            <p className="font-serif italic text-xs text-nous-subtle">
              No sticky notes attached yet. Highlight any text passage on the plates or click "Pin Sticky Note" to add marginalia, voice memos, or specimen photos.
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <InlineStickyNoteCard
              key={item.id}
              annotation={item}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* Composer Modal */}
      <InlineStickyNoteComposer
        isOpen={isComposerOpen}
        onClose={() => {
          setIsComposerOpen(false);
          if (onClearSelectedText) onClearSelectedText();
        }}
        zineId={zineId}
        zineTitle={zineTitle}
        zineCoverImageUrl={zineCoverImageUrl}
        zineSlug={zineSlug}
        authorHandle={authorHandle}
        pageIndex={pageIndex}
        initialQuote={selectedText}
        onCreated={(created) => {
          setAnnotations((prev) => {
            const withoutDup = prev.filter((item) => item.id !== created.id);
            return [created, ...withoutDup];
          });
        }}
      />
    </div>
  );
};
