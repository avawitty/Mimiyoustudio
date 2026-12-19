import React, { useEffect, useState } from 'react';
import { Check, HardDrive, Loader2, Sparkles, X } from 'lucide-react';
import {
  formatStorageBytes,
  getLocalStorageUsageSummary,
  reclaimLocalStorageSpace,
  type LocalStorageUsageSummary,
  type StorageReclaimReport,
} from '../services/mediaBlobVault';
import type { StorageWriteResult } from '../services/localArchive';

export const StorageHygieneBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [usage, setUsage] = useState<LocalStorageUsageSummary | null>(null);
  const [report, setReport] = useState<StorageReclaimReport | null>(null);

  useEffect(() => {
    const handleStorageFailure = (event: Event) => {
      const detail = (event as CustomEvent<StorageWriteResult>).detail;
      if (!detail || detail.error?.reason !== 'quota_exceeded') return;
      setReport(null);
      setUsage(getLocalStorageUsageSummary());
      setVisible(true);
    };

    window.addEventListener('mimi:storage-write-failed', handleStorageFailure);
    return () => {
      window.removeEventListener('mimi:storage-write-failed', handleStorageFailure);
    };
  }, []);

  if (!visible) return null;

  const handleOptimize = async () => {
    if (optimizing) return;
    setOptimizing(true);
    try {
      const nextReport = await reclaimLocalStorageSpace({
        compressInlineImages: true,
        maxEdge: 1280,
        quality: 0.78,
      });
      setReport(nextReport);
      setUsage(getLocalStorageUsageSummary());
      if (nextReport.freedBytes > 0) {
        window.setTimeout(() => {
          setVisible(false);
        }, 4200);
      }
    } finally {
      setOptimizing(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="storage-hygiene-banner"
      className="fixed bottom-4 right-4 z-[90] max-w-sm w-[calc(100vw-2rem)] rounded-2xl border border-nous-border bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-[0_18px_42px_rgba(20,20,19,0.18)] p-4 text-nous-text"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 p-1.5 rounded-xl bg-[#109E6C]/12 text-[#0D7A53] dark:text-emerald-400 shrink-0">
            {report ? <Check size={15} /> : <HardDrive size={15} />}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-nous-text">
              {report ? 'Browser Storage Optimized' : 'Browser Storage Nearly Full'}
            </div>
            {report ? (
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                {report.freedBytes > 0
                  ? `Reclaimed ${formatStorageBytes(report.freedBytes)} (${report.compressedImageCount} WebP compressed${
                      report.offloadedToVaultCount > 0
                        ? `, ${report.offloadedToVaultCount} moved to binary vault`
                        : ''
                    }) — all zines and media preserved.`
                  : 'Cache is already compact. Sign in to offload media directly to Mimi CDN Cloud Storage.'}
              </p>
            ) : (
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                Local browser cache is at{' '}
                <span className="font-mono font-semibold text-nous-text">
                  {usage ? `${formatStorageBytes(usage.usedBytes)} (${usage.usagePct}%)` : 'limit'}
                </span>
                . Compress inline images to WebP and clear stale caches without losing any zines or Pocket items.
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label="Dismiss storage notice"
          onClick={() => setVisible(false)}
          className="p-1 rounded-lg text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
        >
          <X size={14} />
        </button>
      </div>

      {!report && (
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={optimizing}
            data-testid="storage-hygiene-optimize-btn"
            onClick={() => void handleOptimize()}
            className="px-3.5 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#0A6444] disabled:opacity-60 text-white font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {optimizing ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Sparkles size={12} />
            )}
            <span>{optimizing ? 'Optimizing…' : 'Optimize Storage'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
