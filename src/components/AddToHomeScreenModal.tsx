import React from 'react';
import { X, Share, PlusSquare, Smartphone, Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  POCKET_EDITION_HEADLINE,
  POCKET_EDITION_TRUTH_DISCLOSURE,
} from '../utils/pocketEditionPwa';

interface AddToHomeScreenModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddToHomeScreenModal: React.FC<AddToHomeScreenModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNativeInstall = async () => {
    const accepted = await install();
    if (accepted) {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aHS-title"
      data-testid="pocket-edition-modal"
      className="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-[#FAF8F5] text-[#141413] rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#D8D3CA] flex flex-col space-y-6 animate-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Add to Home Screen Modal"
          className="absolute top-5 right-5 w-9 h-9 rounded-full border border-[#D8D3CA] flex items-center justify-center text-[#6E6A63] hover:text-[#141413] hover:border-[#141413] transition-colors z-10 cursor-pointer"
        >
          <X size={15} />
        </button>

        {/* Header */}
        <div className="flex items-center gap-4 border-b border-[#E5E0D8] pb-5 shrink-0 pr-8">
          <div className="w-14 h-14 rounded-2xl bg-[#FDFBF7] border border-[#D8D3CA] flex items-center justify-center shadow-sm shrink-0 overflow-hidden">
            <img
              src="/assets/aistudio/mimi-app-icon-light_5e4e9555.png"
              alt="Mimi::you Pocket Edition Icon"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-1">
            <span className="font-mono text-[10px] tabular-nums text-[#6E6A63] block">
              03. The Pocket Edition · Home-Screen Companion
            </span>
            <h2
              id="aHS-title"
              className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight"
            >
              {POCKET_EDITION_HEADLINE}
            </h2>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 text-left">
          {isInstalled ? (
            <div className="p-4 rounded-2xl bg-[#E6F7F0] border border-[#109E6C]/40 font-sans text-sm text-[#141413]">
              Mimi::you is already running as an installed home-screen edition on this device.
            </div>
          ) : isInstallable ? (
            <div className="p-5 rounded-2xl bg-white border border-[#109E6C]/50 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] font-semibold block">
                  Direct Browser Installation Ready
                </span>
                <p className="font-sans text-sm text-[#3A3835]">
                  Install Mimi::you directly to your home screen or dock with standalone chrome.
                </p>
              </div>
              <button
                type="button"
                data-testid="pocket-edition-native-install-btn"
                onClick={handleNativeInstall}
                className="px-5 py-2.5 rounded-xl bg-[#141413] text-[#FAF8F5] hover:bg-[#262523] font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download size={13} />
                <span>Install Pocket Edition</span>
              </button>
            </div>
          ) : null}

          <div className="p-5 rounded-2xl bg-white border border-[#E5E0D8] space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#141413] font-semibold">
              <Share size={14} />
              <span>iPhone &amp; iPad (Safari)</span>
            </div>
            <p className="font-sans text-sm text-[#3A3835] leading-relaxed">
              Open <strong className="font-mono text-xs text-[#141413]">mimi.you</strong> in{' '}
              <strong className="text-[#141413]">Safari</strong>, tap{' '}
              <strong className="text-[#141413]">Share</strong>{' '}
              <Share size={12} className="inline mx-0.5 text-[#524E48]" /> &rarr;{' '}
              <strong className="text-[#141413]">Add to Home Screen</strong>{' '}
              <PlusSquare size={12} className="inline mx-0.5 text-[#524E48]" />, then tap{' '}
              <strong className="text-[#141413]">Add</strong>.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#F4F0E8] border border-[#E5E0D8] flex items-start gap-3">
            <Smartphone size={15} className="text-[#524E48] shrink-0 mt-0.5" />
            <p className="font-sans text-xs text-[#524E48] leading-relaxed">
              <strong className="text-[#141413]">Android &amp; Desktop Chrome:</strong> Open the
              browser menu (<span className="font-mono">&#8942;</span>) and select{' '}
              <strong className="text-[#141413]">Add to Home screen</strong> or{' '}
              <strong className="text-[#141413]">Install app</strong>.
            </p>
          </div>

          {/* Truthful Scope & Capability Disclosure */}
          <p
            data-testid="pocket-edition-truth-disclosure"
            className="font-sans text-xs text-[#6E6A63] leading-relaxed pt-1"
          >
            {POCKET_EDITION_TRUTH_DISCLOSURE}
          </p>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#E5E0D8] flex items-center justify-between gap-3 shrink-0">
          <span className="font-mono text-[9.5px] tabular-nums text-[#78746D]">
            Mimi::you · Studio &amp; Library Shortcut
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-full bg-[#141413] hover:bg-[#262523] text-[#FAF8F5] font-mono text-[10px] font-semibold uppercase tracking-[0.18em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
