import React, { useEffect, useState } from 'react';
import { WifiOff, X } from 'lucide-react';

/**
 * Displays a calm, non-blocking strip only when the browser goes offline,
 * reassuring creators that local drafts continue saving on this device.
 */
export const OfflineDraftBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      setDismissed(false);
    };
    const handleOnline = () => {
      setIsOffline(false);
      setDismissed(false);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-draft-banner"
      className="no-print fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-50 w-[min(calc(100vw-1.5rem),32rem)] rounded-xl border border-amber-500/35 bg-[#FBF9F5] dark:bg-stone-900 text-stone-900 dark:text-stone-100 px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <WifiOff size={14} className="text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
        <p className="text-xs leading-snug text-stone-800 dark:text-stone-200 truncate">
          Offline · Drafts keep saving locally on this device until connection returns.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss offline notice"
        className="p-1 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer shrink-0"
      >
        <X size={13} />
      </button>
    </div>
  );
};
