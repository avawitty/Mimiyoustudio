import React, { useEffect, useRef, useState } from 'react';
import { Check, Cloud, HardDrive, Loader2, Sparkles, X } from 'lucide-react';
import {
  formatStorageBytes,
  getLocalStorageUsageSummary,
  reclaimLocalStorageSpace,
  shouldSuppressBrowserStorageNotice,
  type BrowserStorageNoticeDecisionInput,
  type LocalStorageUsageSummary,
  type StorageReclaimReport,
} from '../services/mediaBlobVault';
import type { StorageWriteResult } from '../services/localArchive';
import { auth, isCloudUser } from '../services/firebase';
import { useUser } from '../contexts/UserContext';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

export { shouldSuppressBrowserStorageNotice, type BrowserStorageNoticeDecisionInput };

const SESSION_DISMISS_KEY = 'mimi_storage_notice_dismissed_v1';
const AUTO_RECLAIM_COOLDOWN_MS = 60_000;

function readSessionDismissed(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    return sessionStorage.getItem(SESSION_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function markSessionDismissed(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
  } catch {
    // ignore restricted sessionStorage
  }
}

export const StorageHygieneBanner: React.FC = () => {
  const { user, setIsOnboardingOpen } = useUser();
  const [visible, setVisible] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [usage, setUsage] = useState<LocalStorageUsageSummary | null>(null);
  const [report, setReport] = useState<StorageReclaimReport | null>(null);
  const lastAutoReclaimAtRef = useRef<number>(0);
  const autoReclaimInFlightRef = useRef<boolean>(false);

  const isCloudBacked = Boolean(
    (user && !user.isAnonymous && isCloudUser(user.uid)) ||
      (auth.currentUser && !auth.currentUser.isAnonymous && isCloudUser(auth.currentUser.uid))
  );

  // Immediately clear any guest-mode notice once a cloud/CDN-backed account is active
  useEffect(() => {
    if (isCloudBacked && visible) {
      setVisible(false);
    }
  }, [isCloudBacked, visible]);

  useEffect(() => {
    let cancelled = false;

    const handleStorageFailure = (event: Event) => {
      const detail = (event as CustomEvent<StorageWriteResult>).detail;
      if (!detail || detail.error?.reason !== 'quota_exceeded') return;

      const cloudActive = Boolean(
        isCloudBacked ||
          (auth.currentUser && !auth.currentUser.isAnonymous && isCloudUser(auth.currentUser.uid))
      );

      const now = Date.now();
      const canRunAutoReclaim =
        !autoReclaimInFlightRef.current &&
        now - lastAutoReclaimAtRef.current >= AUTO_RECLAIM_COOLDOWN_MS;

      const runSilentMaintenance = async () => {
        if (canRunAutoReclaim) {
          autoReclaimInFlightRef.current = true;
          lastAutoReclaimAtRef.current = now;
          try {
            await reclaimLocalStorageSpace({
              compressInlineImages: !isConstrainedMobileBrowser(),
              maxEdge: 1280,
              quality: 0.78,
            });
          } catch {
            // Non-fatal background cache maintenance
          } finally {
            autoReclaimInFlightRef.current = false;
          }
        }

        if (cancelled) return;
        const nextUsage = getLocalStorageUsageSummary();

        // Cloud/CDN accounts never show the browser-storage-full memo;
        // guest sessions only see it if local cache remains critically full even after auto-cleanup.
        if (
          shouldSuppressBrowserStorageNotice({
            isCloudBacked: cloudActive,
            dismissedThisSession: readSessionDismissed(),
            postReclaimUsagePct: nextUsage.usagePct,
          })
        ) {
          setVisible(false);
          return;
        }

        setReport(null);
        setUsage(nextUsage);
        setVisible(true);
      };

      void runSilentMaintenance();
    };

    window.addEventListener('mimi:storage-write-failed', handleStorageFailure);
    return () => {
      cancelled = true;
      window.removeEventListener('mimi:storage-write-failed', handleStorageFailure);
    };
  }, [isCloudBacked]);

  if (!visible || isCloudBacked) return null;

  const handleDismiss = () => {
    markSessionDismissed();
    setVisible(false);
  };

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
      className="fixed bottom-20 sm:bottom-4 right-4 z-[90] max-w-sm w-[calc(100vw-2rem)] rounded-2xl border border-nous-border bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-[0_18px_42px_rgba(20,20,19,0.18)] p-4 text-nous-text"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 p-1.5 rounded-xl bg-[#109E6C]/12 text-[#0D7A53] dark:text-emerald-400 shrink-0">
            {report ? <Check size={15} /> : <HardDrive size={15} />}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-nous-text">
              {report ? 'Device Cache Optimized' : 'Device-Only Cache Limit'}
            </div>
            {report ? (
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                {report.freedBytes > 0
                  ? `Reclaimed ${formatStorageBytes(report.freedBytes)} (${report.compressedImageCount} WebP compressed${
                      report.offloadedToVaultCount > 0
                        ? `, ${report.offloadedToVaultCount} moved to binary vault`
                        : ''
                    }) — all zines and media preserved.`
                  : 'Device cache is as compact as possible. Sign in to store media on Mimi CDN Cloud Storage with no browser cache cap.'}
              </p>
            ) : (
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                Guest browser cache is at{' '}
                <span className="font-mono font-semibold text-nous-text">
                  {usage ? `${formatStorageBytes(usage.usedBytes)} (${usage.usagePct}%)` : 'limit'}
                </span>
                . Sign in to route media to Mimi CDN Cloud Storage, or compact inline previews locally.
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          aria-label="Dismiss storage notice"
          onClick={handleDismiss}
          className="p-1 rounded-lg text-nous-subtle hover:text-nous-text transition-colors cursor-pointer shrink-0"
        >
          <X size={14} />
        </button>
      </div>

      {!report && (
        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              handleDismiss();
              setIsOnboardingOpen(true);
            }}
            className="px-3 py-2 rounded-xl border border-nous-border hover:border-[#109E6C] text-nous-text font-mono text-[10px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Cloud size={12} />
            <span>Sign In for CDN</span>
          </button>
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
            <span>{optimizing ? 'Optimizing…' : 'Compact Cache'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

