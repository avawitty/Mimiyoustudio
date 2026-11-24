import React from 'react';
import { Download, Smartphone, X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { POCKET_EDITION_HEADLINE } from '../utils/pocketEditionPwa';

interface PocketEditionInstallStripProps {
  activeAfterReveal?: boolean;
  onOpenInstallGuide: () => void;
}

export const PocketEditionInstallStrip: React.FC<PocketEditionInstallStripProps> = ({
  activeAfterReveal = false,
  onOpenInstallGuide,
}) => {
  const {
    isInstallable,
    isInstalled,
    isDismissed,
    hasMeaningfulInteraction,
    install,
    dismiss,
  } = usePWAInstall();
  const isOnline = useOnlineStatus();

  const showInstallCard =
    !isInstalled && !isDismissed && (hasMeaningfulInteraction || activeAfterReveal);

  if (!showInstallCard && isOnline) {
    return null;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-2 pb-4 space-y-2">
      {!isOnline && (
        <div
          role="status"
          data-testid="pocket-offline-indicator"
          className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 flex items-center justify-between gap-3 text-xs font-sans text-amber-900 dark:text-amber-200"
        >
          <div className="flex items-center gap-2">
            <WifiOff size={14} className="shrink-0" />
            <span>
              Offline — Local Studio journaling and Library archives remain open. Reconnect to run live AI generation or publish.
            </span>
          </div>
        </div>
      )}

      {showInstallCard && (
        <aside
          aria-label="Pocket Edition home-screen invitation"
          data-testid="pocket-edition-install-strip"
          className="px-4 py-3 rounded-2xl bg-nous-surface border border-nous-border flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/Mimi.You_Logo_be5cddc0.png"
              alt=""
              aria-hidden="true"
              className="w-9 h-9 rounded-xl border border-nous-border bg-[#FDFBF7] object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="font-serif italic text-base text-nous-text leading-snug">
                {POCKET_EDITION_HEADLINE}
              </p>
              <p className="font-mono text-[9.5px] text-nous-subtle truncate">
                Convenient entry to Studio &amp; Library · Live AI still requires internet
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isInstallable ? (
              <button
                type="button"
                onClick={() => void install()}
                className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download size={12} />
                <span>Install</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenInstallGuide}
                className="px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Smartphone size={12} />
                <span>Add to Home Screen</span>
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss home screen invitation"
              className="p-2 text-nous-subtle hover:text-nous-text cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};
