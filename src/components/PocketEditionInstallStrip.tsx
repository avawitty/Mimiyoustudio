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
    <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] sm:pb-4 space-y-2">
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
          className="p-3.5 sm:px-4 sm:py-3 rounded-2xl bg-nous-surface border border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/mimi-app-icon-light_5e4e9555.png"
              alt=""
              aria-hidden="true"
              className="w-9 h-9 rounded-xl border border-nous-border bg-[#F4F0E6] object-cover shrink-0"
            />
            <div className="min-w-0">
              <p className="font-serif italic text-base text-nous-text leading-snug">
                {POCKET_EDITION_HEADLINE}
              </p>
              <p className="font-mono text-[9.5px] text-nous-subtle truncate">
                Quick entry to Studio &amp; Library · Live AI requires internet
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {isInstallable ? (
              <button
                type="button"
                onClick={() => void install()}
                className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-none px-4 py-2 rounded-xl bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download size={12} />
                <span>Install</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenInstallGuide}
                className="min-h-[44px] sm:min-h-0 flex-1 sm:flex-none px-4 py-2 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text text-nous-text font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Smartphone size={12} />
                <span>Add to Home Screen</span>
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss home screen invitation"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-nous-subtle hover:text-nous-text cursor-pointer shrink-0"
            >
              <X size={16} />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};
