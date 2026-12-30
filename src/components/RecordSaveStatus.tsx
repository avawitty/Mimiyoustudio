import { useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import { retryWorkspaceSync, workspaceFamilies, workspaceRecords } from '../services/workspaceRecords';
import type { RecordSaveStatus as SaveEvent } from '../services/durableRecords';
import { updateSaveActivity, describeSaveActivity, confirmCollectionSync } from '../utils/workspaceSaveActivity';
import { clearBrowserCachesAndServiceWorkers, isSafeBootMode, resetBootWatchdog } from '../utils/mobileRuntime';
import { evictEphemeralLocalStorageCaches, revokeAllCachedBlobUrls } from '../services/mediaBlobVault';

type CompactSavePhase = 'idle' | 'restoring' | 'saving' | 'saved' | 'failed';

interface StorageHealthSummary {
  state: 'idle' | 'checking' | 'ready' | 'offline';
  provider?: string;
  cdnHost?: string;
  r2Configured?: boolean;
}

export interface WorkspaceRestoreStatusDetail {
  restoring: boolean;
  error?: string | null;
}

export function RecordSaveStatus() {
  const { user, loading: userLoading, lastFullSyncReport, syncAllToAccount, setIsOnboardingOpen } = useUser();
  const uid = user?.uid || 'ghost_user';
  const isCloudAccount = Boolean(user && !user.isAnonymous && !user.uid.startsWith('ghost_'));

  const [activity, setActivity] = useState<SaveEvent[]>([]);
  const [isRestoringSession, setIsRestoringSession] = useState(false);
  const [hasCompletedRestore, setHasCompletedRestore] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [isResettingCache, setIsResettingCache] = useState(false);
  const [visible, setVisible] = useState(() => isSafeBootMode());
  const [expanded, setExpanded] = useState(false);
  const [ghostDraftCount, setGhostDraftCount] = useState<number>(0);
  const [storageHealth, setStorageHealth] = useState<StorageHealthSummary>({ state: 'idle' });
  const safeBoot = isSafeBootMode();

  // Track whether a real save or restore transition occurred so repeated
  // background local/synced hydration pings do not cause distracting flicker.
  const sawSavingCycleRef = useRef(false);
  const sawRestoreCycleRef = useRef(false);
  const hasShownInitialSavedRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const inspectRecoveryDiagnostics = useCallback(async () => {
    try {
      const { collectDeviceGhostUids } = await import('../services/accountArchiveSync');
      const ghosts = collectDeviceGhostUids(uid);
      setGhostDraftCount(ghosts.length);
    } catch {
      setGhostDraftCount(0);
    }

    setStorageHealth(prev => (prev.state === 'checking' ? prev : { ...prev, state: 'checking' }));
    try {
      const res = await fetch('/api/storage/status', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      let cdnHost: string | undefined;
      if (typeof data?.cdnBaseUrl === 'string' && data.cdnBaseUrl.trim()) {
        try {
          cdnHost = new URL(data.cdnBaseUrl).hostname;
        } catch {
          cdnHost = data.cdnBaseUrl;
        }
      }
      setStorageHealth({
        state: 'ready',
        provider: data?.provider,
        cdnHost,
        r2Configured: Boolean(data?.r2Configured),
      });
    } catch {
      setStorageHealth({ state: 'offline' });
    }
  }, [uid]);

  useEffect(() => {
    const onRestoreStatus = (event: Event) => {
      const detail = (event as CustomEvent<WorkspaceRestoreStatusDetail>).detail;
      if (!detail) return;
      setIsRestoringSession(Boolean(detail.restoring));
      setRestoreError(detail.error ? String(detail.error) : null);
      if (detail.restoring) {
        sawRestoreCycleRef.current = true;
      } else if (sawRestoreCycleRef.current) {
        setHasCompletedRestore(true);
      }
    };
    window.addEventListener('mimi:workspace-restore-status', onRestoreStatus);
    return () => {
      window.removeEventListener('mimi:workspace-restore-status', onRestoreStatus);
    };
  }, []);

  useEffect(() => {
    setActivity([]);
    setRetryError(null);
    setSyncMessage(null);
    setExpanded(false);
    sawSavingCycleRef.current = false;
    hasShownInitialSavedRef.current = false;
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }

    let active = true;
    const generations = new Map<string, number>();
    const observe = (event: Event) => {
      const detail = (event as CustomEvent<SaveEvent>).detail;
      if (!detail || !workspaceFamilies.includes(detail.family) || !['saving', 'local', 'synced', 'failed'].includes(detail.state)) return;
      if (detail.uid !== uid) return;
      const generation = (generations.get(detail.family) || 0) + 1;
      generations.set(detail.family, generation);

      if (detail.state === 'saving') {
        sawSavingCycleRef.current = true;
      }

      setActivity(current => updateSaveActivity(current, detail, uid));
      if (detail.state === 'synced' && detail.id !== 'collection') {
        void workspaceRecords.records(uid, detail.family, false).then(records => {
          if (!active || generations.get(detail.family) !== generation) return;
          setActivity(current => confirmCollectionSync(current, uid, detail.family, records.filter(record => record.pending).map(record => record.id)));
        }).catch(() => {});
      }
    };
    window.addEventListener('mimi:record-save-status', observe);
    return () => {
      active = false;
      window.removeEventListener('mimi:record-save-status', observe);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [uid]);

  useEffect(() => {
    if (!user) return;
    const retry = () => {
      retryWorkspaceSync(uid).catch(() => {});
    };
    window.addEventListener('online', retry);
    const bootRetryTimer = window.setTimeout(retry, 4000);
    return () => {
      window.clearTimeout(bootRetryTimer);
      window.removeEventListener('online', retry);
    };
  }, [uid, user]);

  useEffect(() => {
    if (expanded) {
      void inspectRecoveryDiagnostics();
    }
  }, [expanded, inspectRecoveryDiagnostics]);

  const ownedActivity = activity.filter(event => event.uid === uid);
  const failedCount = ownedActivity.filter(event => event.state === 'failed').length;
  const pendingLocalCount = ownedActivity.filter(event => event.state === 'local' || event.state === 'saving').length;
  const description = describeSaveActivity(ownedActivity, Boolean(user));
  const isActivelyRestoring = userLoading || isRestoringSession;

  const phase: CompactSavePhase =
    Boolean(retryError) || Boolean(restoreError) || failedCount > 0
      ? 'failed'
      : isSyncingNow || ownedActivity.some(event => event.state === 'saving')
      ? 'saving'
      : isActivelyRestoring
      ? 'restoring'
      : ownedActivity.length > 0 || hasCompletedRestore || sawRestoreCycleRef.current
      ? 'saved'
      : 'idle';

  // Smooth, non-flickering visibility lifecycle:
  // - Never alters page layout (fixed overlay).
  // - Appears on active 'restoring' / 'saving', on 'failed', or once when first saved / after a real cycle.
  // - Fades out calmly after 2.6s in 'saved' state (paused while detail popover is open).
  useEffect(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }

    if (phase === 'idle') {
      setVisible(false);
      return;
    }

    if (phase === 'failed') {
      setVisible(true);
      return;
    }

    if (phase === 'restoring') {
      sawRestoreCycleRef.current = true;
      setVisible(true);
      return;
    }

    if (phase === 'saving') {
      sawSavingCycleRef.current = true;
      setVisible(true);
      return;
    }

    if (phase === 'saved') {
      const shouldAnnounceSaved =
        sawSavingCycleRef.current || sawRestoreCycleRef.current || !hasShownInitialSavedRef.current;
      if (shouldAnnounceSaved) {
        hasShownInitialSavedRef.current = true;
        sawSavingCycleRef.current = false;
        sawRestoreCycleRef.current = false;
        setHasCompletedRestore(true);
        setVisible(true);
      }

      if (!expanded) {
        hideTimerRef.current = window.setTimeout(() => {
          setVisible(false);
        }, 2600);
      }
    }
  }, [phase, expanded, ownedActivity.length]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [expanded]);

  const handleManualSync = async (includeGuestRecovery: boolean) => {
    if (!isCloudAccount || isSyncingNow) return;
    setIsSyncingNow(true);
    setRetryError(null);
    setSyncMessage(null);
    sawSavingCycleRef.current = true;
    try {
      const [report] = await Promise.all([
        syncAllToAccount(includeGuestRecovery),
        retryWorkspaceSync(uid),
      ]);
      if (!report.ok) {
        setRetryError(report.message || 'Sync could not finish. Local records are still preserved.');
      } else {
        const mergedCount = report.migratedGuestUids?.length || 0;
        setSyncMessage(
          includeGuestRecovery && mergedCount > 0
            ? `Recovered ${mergedCount} local archive${mergedCount === 1 ? '' : 's'} and synced.`
            : 'All local and cloud records are in sync.'
        );
        void inspectRecoveryDiagnostics();
      }
    } catch {
      setRetryError('Sync could not finish. Local records have not been discarded.');
    } finally {
      setIsSyncingNow(false);
    }
  };

  const handleResetLocalCache = async () => {
    if (isResettingCache) return;
    setIsResettingCache(true);
    setRetryError(null);
    setSyncMessage('Clearing browser caches & stale temp mirrors (your cloud data and saved zines stay safe)…');
    try {
      const [
        { clearVerifiedOverflowMemoryCache },
        { clearLocalReadMemoCache },
        { clearCollectionCacheMemo },
        { pruneLocalRecordHistory },
      ] = await Promise.all([
        import('../services/controlledOverflow'),
        import('../services/localArchive'),
        import('../services/collectionPersistence'),
        import('../services/recordLocalStore'),
      ]);
      clearVerifiedOverflowMemoryCache();
      clearLocalReadMemoCache();
      clearCollectionCacheMemo();
      revokeAllCachedBlobUrls();
      evictEphemeralLocalStorageCaches();
      await pruneLocalRecordHistory(0).catch(() => {});
      await clearBrowserCachesAndServiceWorkers();
      try {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) keys.push(k);
        }
        for (const k of keys) {
          if (k.includes(':history:') || k.startsWith('mimi_collection_v1_')) {
            localStorage.removeItem(k);
          }
        }
        resetBootWatchdog();
      } catch {
        // Ignore storage restrictions
      }
      window.location.reload();
    } catch {
      setIsResettingCache(false);
      setRetryError('Could not clear browser cache automatically. Try reloading this tab.');
    }
  };

  if (phase === 'idle' && !expanded && !safeBoot) return null;

  const compactLabel =
    safeBoot && phase !== 'saving' && phase !== 'restoring'
      ? 'Safe mode'
      : phase === 'saving'
      ? 'Saving workspace'
      : phase === 'restoring'
      ? 'Syncing workspace'
      : phase === 'failed'
      ? 'Sync paused'
      : 'Saved workspace';

  const compactGlyph =
    phase === 'saving' || phase === 'restoring' ? '◎' : phase === 'failed' ? '◌' : '◉';

  const isShown = visible || expanded || phase === 'failed' || safeBoot;
  const popoverHeadline =
    safeBoot
      ? 'Safe boot paused heavy background sync after rapid reloads. Your saved work is intact.'
      : phase === 'restoring'
      ? 'Restoring your Studio session and workspace records…'
      : restoreError || description || 'Workspace saved and ready.';

  const syncedCounts = lastFullSyncReport?.counts;
  const syncedSummary = syncedCounts
    ? `${syncedCounts.issues} zines · ${syncedCounts.pocket} pocket · ${syncedCounts.wardrobe} wardrobe · ${syncedCounts.edits} edits`
    : null;
  const lastSyncTime = lastFullSyncReport?.syncedAt
    ? new Date(lastFullSyncReport.syncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      ref={containerRef}
      data-testid="workspace-save-indicator"
      className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] sm:bottom-5 right-3 sm:right-6 z-40 flex flex-col items-end gap-2 transition-opacity duration-300 ${
        isShown ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {expanded && (
        <div
          role="dialog"
          aria-label="Sync and recovery details"
          className="w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-nous-border bg-nous-surface sm:bg-nous-surface/95 sm:backdrop-blur-md shadow-xl p-4 space-y-3 text-left text-xs font-sans text-nous-text"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                Sync &amp; Recovery
              </span>
              <span className="font-mono text-[10px] text-nous-subtle">
                {isCloudAccount ? 'Cloud Account' : 'Local Device'}
              </span>
            </div>
            <p className="font-medium leading-snug text-nous-text">
              {popoverHeadline}
            </p>
          </div>

          <div className="rounded-xl border border-nous-border/70 bg-nous-bg/60 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-nous-subtle">Media edge (R2)</span>
              <span className="font-mono text-[10px] text-nous-text">
                {storageHealth.state === 'checking'
                  ? 'Checking…'
                  : storageHealth.state === 'ready'
                  ? storageHealth.r2Configured
                    ? `${storageHealth.cdnHost || 'R2'} ready`
                    : 'Local / fallback'
                  : storageHealth.state === 'offline'
                  ? 'Unreachable'
                  : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-nous-subtle">Last cloud sync</span>
              <span className="font-mono text-[10px] text-nous-text">
                {lastSyncTime || (isCloudAccount ? 'Pending' : 'Sign in to sync')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-nous-subtle">Queue status</span>
              <span className="font-mono text-[10px] text-nous-text">
                {failedCount > 0
                  ? `${failedCount} need retry`
                  : pendingLocalCount > 0
                  ? `${pendingLocalCount} saving`
                  : 'Clear'}
              </span>
            </div>
            {syncedSummary && (
              <p className="pt-1 border-t border-nous-border/60 font-mono text-[10px] text-nous-subtle">
                {syncedSummary}
              </p>
            )}
          </div>

          {syncMessage && (
            <p role="status" className="text-[11px] text-[#0D7A53] dark:text-emerald-300 leading-snug">
              {syncMessage}
            </p>
          )}

          {retryError && (
            <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400 leading-snug">
              {retryError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            {isCloudAccount ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSyncingNow}
                  onClick={() => void handleManualSync(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6444] disabled:opacity-60 text-white font-mono text-[10px] uppercase tracking-[0.08em] cursor-pointer"
                >
                  {isSyncingNow ? 'Syncing…' : 'Sync & Retry Now'}
                </button>
                <button
                  type="button"
                  disabled={isSyncingNow}
                  onClick={() => void handleManualSync(true)}
                  className="px-2.5 py-1.5 rounded-lg border border-nous-border hover:border-nous-text/50 disabled:opacity-60 text-nous-text font-mono text-[10px] uppercase tracking-[0.06em] cursor-pointer"
                >
                  {ghostDraftCount > 0
                    ? `Recover ${ghostDraftCount} Local`
                    : 'Recover Local'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  setIsOnboardingOpen(true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#0D7A53] hover:bg-[#0A6444] text-white font-mono text-[10px] uppercase tracking-[0.08em] cursor-pointer"
              >
                Sign In to Sync
              </button>
            )}
            <button
              type="button"
              disabled={isResettingCache}
              onClick={() => void handleResetLocalCache()}
              className="px-2.5 py-1.5 rounded-lg border border-nous-border hover:border-amber-500/60 disabled:opacity-60 text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-[0.06em] cursor-pointer"
            >
              {isResettingCache ? 'Clearing…' : 'Clear Local Cache'}
            </button>
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                if (phase !== 'saving' && phase !== 'restoring') setVisible(false);
              }}
              className="text-[11px] font-mono text-nous-subtle hover:text-nous-text cursor-pointer py-1 px-1"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        aria-expanded={expanded}
        aria-label={popoverHeadline || `${compactLabel} ${compactGlyph}`}
        onClick={() => setExpanded(prev => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-full border sm:backdrop-blur-md font-mono text-[10px] tracking-[0.06em] shadow-xs transition-colors cursor-pointer ${
          phase === 'failed'
            ? 'border-rose-500/40 bg-nous-surface text-rose-700 dark:text-rose-300'
            : 'border-nous-border/80 bg-nous-surface sm:bg-nous-surface/90 text-nous-subtle hover:text-nous-text hover:border-nous-border'
        }`}
      >
        <span role="status" className="leading-none">
          {compactLabel}
        </span>
        <span
          aria-hidden="true"
          className={`leading-none text-[11px] ${
            phase === 'saving' || phase === 'restoring'
              ? 'animate-pulse motion-reduce:animate-none text-nous-text'
              : phase === 'failed'
              ? 'text-rose-500'
              : 'text-[#0D7A53] dark:text-emerald-400'
          }`}
        >
          {compactGlyph}
        </span>
      </button>
    </div>
  );
}
