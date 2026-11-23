import React, { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';

interface FirstVisitInvitationModalProps {
  isOpen: boolean;
  onStartEdition: () => void;
  onDismissLater: () => void;
  onOpenCalibration: () => void;
  onOpenHomeScreenCard: () => void;
}

export const FirstVisitInvitationModal: React.FC<FirstVisitInvitationModalProps> = ({
  isOpen,
  onStartEdition,
  onDismissLater,
  onOpenCalibration,
  onOpenHomeScreenCard,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismissLater();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onDismissLater]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-visit-title"
      data-testid="first-visit-invitation-modal"
      className="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onDismissLater}
    >
      <div
        className="relative w-full max-w-xl bg-[#FAF8F5] text-[#141413] rounded-3xl p-7 sm:p-10 shadow-2xl border border-[#D8D3CA] flex flex-col space-y-7 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismissLater}
          aria-label="Close First Visit Invitation"
          className="absolute top-6 right-6 w-8 h-8 rounded-full border border-[#D8D3CA] flex items-center justify-center text-[#6E6A63] hover:text-[#141413] hover:border-[#141413] transition-colors cursor-pointer"
        >
          <X size={15} />
        </button>

        {/* Top Editorial Eyebrow */}
        <div className="flex items-center gap-3 pr-10 border-b border-[#E5E0D8] pb-4">
          <MimiWordmark height={20} title={null} className="text-[#141413] shrink-0" />
          <span className="h-3.5 w-px bg-[#D8D3CA]" aria-hidden="true" />
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E6A63] font-semibold">
            FIRST VISIT · 01/02
          </span>
        </div>

        {/* Invitation Copy */}
        <div className="space-y-4 text-left">
          <h2
            id="first-visit-title"
            className="font-serif italic text-3xl sm:text-[40px] text-[#141413] leading-[1.12] tracking-tight"
          >
            Every thought deserves an edition.
          </h2>
          <p className="font-serif italic text-base sm:text-lg text-[#4A4742] leading-relaxed">
            Give Mimi an idea, an image, or a reference. She’ll help you turn it into something worth keeping.
          </p>
        </div>

        {/* Primary & Secondary Actions */}
        <div className="space-y-4 pt-1">
          <button
            type="button"
            data-testid="first-visit-start-btn"
            onClick={onStartEdition}
            className="w-full py-4 px-6 rounded-full bg-[#141413] hover:bg-[#262523] text-[#FAF8F5] font-mono text-[11px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-sm"
          >
            <span>Design your first edition</span>
            <ArrowRight size={14} />
          </button>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pt-1 text-[9.5px] font-mono uppercase tracking-[0.12em] text-[#6E6A63]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCalibration}
                className="hover:text-[#141413] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Calibrate your taste
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onDismissLater}
                className="hover:text-[#141413] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Explore without an account
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenHomeScreenCard}
              className="hover:text-[#141413] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              02/02 Home Screen &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
