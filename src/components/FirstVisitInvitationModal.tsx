import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';

interface FirstVisitInvitationModalProps {
  isOpen: boolean;
  onStartEdition: () => void;
  onDismissLater: () => void;
  onOpenCalibration: () => void;
}

type OnboardingStep = '01' | '02';

const CHAMBER_LEGEND_ITEMS = [
  {
    code: 'STUDIO',
    description: 'Turn raw fragments into multi-plate zines and print-ready folios.',
  },
  {
    code: 'TAILOR',
    description: 'Calibrate your register, aesthetic lenses, and sonic signature.',
  },
  {
    code: 'SCRY & ATELIER',
    description: 'Trace semiotic lineages, build your lexicon, and curate objects.',
  },
] as const;

export const FirstVisitInvitationModal: React.FC<FirstVisitInvitationModalProps> = ({
  isOpen,
  onStartEdition,
  onDismissLater,
  onOpenCalibration,
}) => {
  const [step, setStep] = useState<OnboardingStep>('01');
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep('01');
      setIsTransitioning(false);
    }
  }, [isOpen]);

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

  const handleSwitchStep = (nextStep: OnboardingStep) => {
    if (nextStep === step) return;
    setIsTransitioning(true);
    window.setTimeout(() => {
      setStep(nextStep);
      setIsTransitioning(false);
    }, 90);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-visit-title"
      data-testid="first-visit-invitation-modal"
      className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-[rgba(15,15,14,0.55)] backdrop-blur-[8px] animate-in fade-in duration-200"
      onClick={onDismissLater}
    >
      <div
        className="relative w-[calc(100%-32px)] max-w-[420px] max-h-[86dvh] overflow-y-auto bg-[#F7F6F3] text-[#141413] rounded-[26px] pt-[24px] px-[24px] pb-[20px] shadow-2xl border border-[rgba(20,20,19,0.14)] animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between gap-3 pb-[16px] border-b border-[rgba(20,20,19,0.10)]">
          <div className="flex items-center gap-3 min-w-0">
            <MimiWordmark height={22} title={null} className="text-[#141413] shrink-0" />
            <span className="h-4 w-px bg-[rgba(20,20,19,0.14)] shrink-0" aria-hidden="true" />
            <span
              data-testid="first-visit-step-label"
              className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6B64] whitespace-nowrap"
            >
              FIRST VISIT · {step}/02
            </span>
          </div>

          <button
            type="button"
            onClick={onDismissLater}
            aria-label="Close First Visit Invitation"
            className="w-[28px] h-[28px] rounded-full border border-[rgba(20,20,19,0.14)] flex items-center justify-center text-[#6E6B64] hover:text-[#141413] hover:border-[#141413] transition-colors cursor-pointer shrink-0"
          >
            <X size={12} strokeWidth={1.75} />
          </button>
        </div>

        {/* Crossfading Step Body */}
        <div
          className={`transition-opacity duration-[180ms] ease-out ${
            isTransitioning ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {step === '01' ? (
            <div data-testid="first-visit-step-01" className="text-left">
              <h2
                id="first-visit-title"
                className="font-serif italic text-[28px] sm:text-[32px] text-[#141413] leading-[1.15] tracking-tight mt-[24px]"
              >
                Every obsession deserves an edition.
              </h2>

              <p className="font-serif italic text-[15px] text-[#57544E] leading-[1.45] mt-[12px]">
                Drop in raw notes, links, images, or voice memos—Mimi synthesizes them into a
                designed editorial zine, visual plates, and a living taste dossier.
              </p>

              <button
                type="button"
                data-testid="first-visit-start-btn"
                onClick={onStartEdition}
                className="mt-[24px] w-full h-[48px] px-6 rounded-full bg-[#141413] hover:bg-[#262523] text-[#F7F6F3] font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>BEGIN YOUR FIRST EDITION →</span>
              </button>

              <div className="mt-[22px] pt-[14px] border-t border-[rgba(20,20,19,0.10)] flex items-center justify-between gap-2 font-mono text-[9.5px] sm:text-[10.5px] tracking-[-0.01em]">
                <button
                  type="button"
                  data-testid="first-visit-browse-studio-btn"
                  onClick={onDismissLater}
                  className="text-[#6E6B64] hover:text-[#141413] transition-colors cursor-pointer text-left whitespace-nowrap"
                >
                  Browse Studio first
                </button>
                <button
                  type="button"
                  data-testid="first-visit-next-step-btn"
                  onClick={() => handleSwitchStep('02')}
                  className="text-[#141413] hover:opacity-75 transition-opacity cursor-pointer text-right whitespace-nowrap shrink-0"
                >
                  02/02 How the chambers work →
                </button>
              </div>
            </div>
          ) : (
            <div data-testid="first-visit-step-02" className="text-left">
              <h2
                id="first-visit-title"
                className="font-serif italic text-[28px] sm:text-[32px] text-[#141413] leading-[1.15] tracking-tight mt-[24px]"
              >
                Five chambers, one editorial desk.
              </h2>

              <div className="mt-[18px] divide-y divide-[rgba(20,20,19,0.10)]">
                {CHAMBER_LEGEND_ITEMS.map((item) => (
                  <div key={item.code} className="py-[10px] first:pt-0">
                    <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64]">
                      {item.code}
                    </span>
                    <p className="font-serif italic text-[14px] text-[#141413] leading-[1.4] mt-0.5">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                data-testid="first-visit-calibrate-btn"
                onClick={onOpenCalibration}
                className="mt-[20px] w-full h-[48px] px-6 rounded-full bg-[#141413] hover:bg-[#262523] text-[#F7F6F3] font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>CALIBRATE YOUR TASTE →</span>
              </button>

              <button
                type="button"
                data-testid="first-visit-propose-mint-btn"
                onClick={() => {
                  onDismissLater();
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('mimi:open-propose-mint'));
                  }
                }}
                className="mt-[10px] w-full h-[40px] px-5 rounded-full border border-[rgba(20,20,19,0.20)] hover:border-[#0D7A53] text-[#141413] hover:text-[#0D7A53] font-mono text-[10px] uppercase tracking-[0.14em] flex items-center justify-center transition-colors cursor-pointer"
              >
                <span>PROPOSE A MINT (FREE)</span>
              </button>

              <div className="mt-[20px] pt-[14px] border-t border-[rgba(20,20,19,0.10)] flex items-center justify-between gap-2 font-mono text-[10.5px]">
                <button
                  type="button"
                  data-testid="first-visit-back-step-btn"
                  onClick={() => handleSwitchStep('01')}
                  className="text-[#6E6B64] hover:text-[#141413] transition-colors cursor-pointer text-left shrink-0"
                >
                  ← 01/02 Back
                </button>
                <button
                  type="button"
                  data-testid="first-visit-enter-studio-btn"
                  onClick={onDismissLater}
                  className="text-[#141413] hover:opacity-75 transition-opacity cursor-pointer text-right shrink-0"
                >
                  Enter Studio →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
