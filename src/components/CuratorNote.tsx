import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';

const CURATOR_CHAPTERS = [
  {
    index: '01',
    title: 'Issue Curation',
    body: 'Drop raw notes, voice memos, links, or photographs onto the worktable. Mimi composes them into multi-plate zines, critical essays, and print-ready archival folios.',
  },
  {
    index: '02',
    title: 'Register & Calibration',
    body: 'Shape prose cadence, depth, and aesthetic lenses in Tailor so every edition holds your chosen voice—from restrained and scholarly to intimate, crisp, or surreal.',
  },
  {
    index: '03',
    title: 'Plates & Sonic Signature',
    body: 'Commission studio plates across editorial aspect ratios, trace semiotic lineages in Scry, and pair each issue with an original ambient score.',
  },
  {
    index: '04',
    title: 'Sovereign Archive',
    body: 'Work privately on your own device by default, or sign in to synchronize your editions, taste dossier, and saved specimens across sessions.',
  },
] as const;

export const CuratorNote: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="curator-note-title"
      data-testid="curator-note-modal"
      className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-[rgba(15,15,14,0.55)] backdrop-blur-[8px] animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-[calc(100%-16px)] sm:w-full max-w-[540px] max-h-[86dvh] overflow-y-auto bg-[#F7F6F3] dark:bg-[#141413] text-[#141413] dark:text-[#F7F6F3] rounded-[26px] pt-[24px] px-[24px] sm:px-[30px] pb-[22px] shadow-2xl border border-[rgba(20,20,19,0.14)] dark:border-white/15 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between gap-3 pb-[16px] border-b border-[rgba(20,20,19,0.10)] dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <MimiWordmark
              height={22}
              title={null}
              className="text-[#141413] dark:text-[#F7F6F3] shrink-0"
            />
            <span
              className="h-4 w-px bg-[rgba(20,20,19,0.14)] dark:bg-white/15 shrink-0"
              aria-hidden="true"
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90] whitespace-nowrap">
              Curator’s Note<span className="hidden sm:inline"> · Orientation</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Curator's Note"
            className="w-[28px] h-[28px] rounded-full border border-[rgba(20,20,19,0.14)] dark:border-white/15 flex items-center justify-center text-[#6E6B64] dark:text-[#9E9A90] hover:text-[#141413] dark:hover:text-[#F7F6F3] hover:border-[#141413] dark:hover:border-[#F7F6F3] transition-colors cursor-pointer shrink-0"
          >
            <X size={12} strokeWidth={1.75} />
          </button>
        </div>

        {/* Title & Editorial Opening */}
        <div className="mt-[22px] text-left">
          <h2
            id="curator-note-title"
            className="font-serif italic text-[28px] sm:text-[34px] text-[#141413] dark:text-[#F7F6F3] leading-[1.12] tracking-tight text-balance"
          >
            A note from the editorial desk.
          </h2>
          <p className="font-serif italic text-[15px] sm:text-[16px] text-[#57544E] dark:text-[#B5B0A6] leading-[1.48] mt-[10px]">
            Mimi is built like a private press—unhurried enough to notice what you mean, structured
            enough to preserve what endures.
          </p>
        </div>

        {/* Numbered Chapters */}
        <div className="mt-[18px] divide-y divide-[rgba(20,20,19,0.10)] dark:divide-white/10 text-left">
          {CURATOR_CHAPTERS.map((chapter) => (
            <section key={chapter.index} className="py-[13px] first:pt-[4px]">
              <h3 className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90] tabular-nums">
                {chapter.index}. {chapter.title}
              </h3>
              <p className="font-serif text-[15.5px] sm:text-[16px] leading-[1.48] text-[#141413]/90 dark:text-[#F7F6F3]/90 mt-1">
                {chapter.body}
              </p>
            </section>
          ))}
        </div>

        {/* Footer Epigraph & Return CTA */}
        <div className="mt-[18px] pt-[16px] border-t border-[rgba(20,20,19,0.10)] dark:border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="font-serif italic text-[15px] text-[#57544E] dark:text-[#B5B0A6] text-left">
            “Restraint is a structural requirement.”
          </p>
          <button
            type="button"
            data-testid="curator-note-close-btn"
            onClick={onClose}
            className="w-full sm:w-auto h-[44px] px-6 rounded-full bg-[#141413] dark:bg-[#F7F6F3] hover:bg-[#262523] dark:hover:bg-[#E7E5DF] text-[#F7F6F3] dark:text-[#141413] font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Return to Studio →</span>
          </button>
        </div>
      </div>
    </div>
  );
};
