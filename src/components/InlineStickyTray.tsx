import React, { useState } from 'react';
import { ZineAnnotation } from '../types';
import { InlineStickyNoteCard } from './InlineStickyNoteCard';
import { ChevronDown, ChevronUp, Plus, Mic, Image as ImageIcon } from 'lucide-react';

interface InlineStickyTrayProps {
  annotations: ZineAnnotation[];
  onOpenComposer: () => void;
  onDeleteAnnotation: (id: string) => void;
  anchorType: 'text' | 'media';
  anchorLabel?: string;
  className?: string;
  defaultExpanded?: boolean;
}

export const InlineStickyTray: React.FC<InlineStickyTrayProps> = ({
  annotations,
  onOpenComposer,
  onDeleteAnnotation,
  anchorType,
  anchorLabel,
  className = '',
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded || annotations.length > 0);

  const hasVoiceMemos = annotations.some((a) => Boolean(a.voiceMemoUrl));
  const hasImages = annotations.some((a) => Boolean(a.attachedImageUrl));

  if (annotations.length === 0) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <button
          type="button"
          onClick={onOpenComposer}
          title={anchorType === 'media' ? 'Attach sticky note / voice memo to this media' : 'Annotate this text passage'}
          className="opacity-60 hover:opacity-100 px-2 py-1 rounded-md border border-dashed border-nous-border hover:border-[#109E6C] hover:text-[#0D7A53] bg-nous-surface/40 hover:bg-[#109E6C]/5 text-[10px] font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <span className="text-xs">📌</span>
          <span>{anchorType === 'media' ? '+ Media Note' : '+ Margin Note'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Sticky Tray Trigger & Count Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-2 px-2.5 py-1 rounded-lg border border-[#FDE047] dark:border-[#A16207] bg-[#FEF9C3]/80 dark:bg-[#713F12]/30 text-[#854D0E] dark:text-[#FEF08A] hover:bg-[#FEF9C3] text-[10px] font-mono uppercase tracking-wider font-bold shadow-xs transition-colors cursor-pointer"
        >
          <span className="text-xs">📌</span>
          <span>
            {annotations.length} {annotations.length === 1 ? 'STICKY NOTE' : 'STICKY NOTES'}
          </span>
          {hasVoiceMemos && (
            <span title="Contains voice memo" className="flex items-center text-[#109E6C]">
              <Mic size={10} />
            </span>
          )}
          {hasImages && (
            <span title="Contains media specimen" className="flex items-center text-blue-600">
              <ImageIcon size={10} />
            </span>
          )}
          {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>

        <button
          type="button"
          onClick={onOpenComposer}
          className="text-nous-subtle hover:text-[#109E6C] font-mono text-[9px] uppercase tracking-wider flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Plus size={11} />
          <span>Add Note</span>
        </button>
      </div>

      {/* Expanded Sticky Notes List */}
      {isExpanded && (
        <div className="grid gap-3 pt-1">
          {annotations.map((annotation) => (
            <InlineStickyNoteCard
              key={annotation.id}
              annotation={annotation}
              onDelete={onDeleteAnnotation}
            />
          ))}
        </div>
      )}
    </div>
  );
};
