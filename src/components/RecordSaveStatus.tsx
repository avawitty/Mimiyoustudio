import { useEffect, useRef, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import { retryWorkspaceSync, workspaceFamilies, workspaceRecords } from '../services/workspaceRecords';
import type { RecordSaveStatus as SaveEvent } from '../services/durableRecords';
import { updateSaveActivity, describeSaveActivity, confirmCollectionSync } from '../utils/workspaceSaveActivity';

type CompactSavePhase = 'idle' | 'restoring' | 'saving' | 'saved' | 'failed';

export interface WorkspaceRestoreStatusDetail {
  restoring: boolean;
  error?: string | null;
}

export function RecordSaveStatus() {
  const { user, loading: userLoading } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [activity, setActivity] = useState<SaveEvent[]>([]);
  const [isRestoringSession, setIsRestoringSession] = useState(false);
  const [hasCompletedRestore, setHasCompletedRestore] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [retryError, setRetryError] = useState(false);
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Track whether a real save or restore transition occurred so repeated
  // background local/synced hydration pings do not cause distracting flicker.
  const sawSavingCycleRef = useRef(false);
  const sawRestoreCycleRef = useRef(false);
  const hasShownInitialSavedRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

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
    setRetryError(false);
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
    retry();
    import('../services/collectionPersistence')
      .then(service =>
        Promise.all([
          service.fetchWardrobeSnapshot(uid),
          service.fetchAuthoredCollection(uid, 'editReports'),
        ])
      )
      .catch(() => {});
    return () => {
      window.removeEventListener('online', retry);
    };
  }, [uid]);

  const ownedActivity = activity.filter(event => event.uid === uid);
  const description = describeSaveActivity(ownedActivity, Boolean(user));
  const isActivelyRestoring = userLoading || isRestoringSession;

  const phase: CompactSavePhase =
    retryError || Boolean(restoreError) || ownedActivity.some(event => event.state === 'failed')
      ? 'failed'
      : ownedActivity.some(event => event.state === 'saving')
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

  if (phase === 'idle' && !expanded) return null;

  const compactLabel =
    phase === 'saving'
      ? 'Saving workspace'
      : phase === 'restoring'
      ? 'Syncing workspace'
      : phase === 'failed'
      ? 'Sync paused'
      : 'Saved workspace';

  const compactGlyph =
    phase === 'saving' || phase === 'restoring' ? '◎' : phase === 'failed' ? '◌' : '◉';

  const isShown = visible || expanded || phase === 'failed';
  const popoverHeadline =
    phase === 'restoring'
      ? 'Restoring your Studio session and workspace records…'
      : restoreError || description || 'Workspace saved and ready.';

  return (
    <div
      ref={containerRef}
      data-testid="workspace-save-indicator"
      className={`fixed bottom-4 right-4 sm:bottom-5 sm:right-6 z-40 flex flex-col items-end gap-2 transition-opacity duration-300 ${
        isShown ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      {expanded && (
        <div
          role="dialog"
          aria-label="Workspace persistence details"
          className="w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-nous-border bg-nous-surface/95 backdrop-blur-md shadow-lg p-3.5 space-y-2 text-left text-xs font-sans text-nous-text"
        >
          <p className="font-medium leading-snug text-nous-text">
            {popoverHeadline}
          </p>
          <p className="text-[11px] leading-relaxed text-nous-subtle">
            {user && !user.isAnonymous && !user.uid.startsWith('ghost_')
              ? 'Signed into your cloud account. Workspace chambers and local archives sync automatically across your phone and desktop.'
              : 'Local Ghost Mode saves only on this device. Sign in with Google or a verified email to sync across devices.'}
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            {user && !user.isAnonymous && !user.uid.startsWith('ghost_') ? (
              <button
                type="button"
                className="text-[11px] font-mono underline text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-300 cursor-pointer py-1"
                onClick={async () => {
                  setRetryError(false);
                  sawSavingCycleRef.current = true;
                  try {
                    const { syncFullAccountArchive } = await import('../services/accountArchiveSync');
                    const [report] = await Promise.all([
                      syncFullAccountArchive(uid, { includeDeviceGuestData: true }),
                      retryWorkspaceSync(uid),
                    ]);
                    if (!report.ok) setRetryError(true);
                  } catch {
                    setRetryError(true);
                  }
                }}
              >
                Sync device &amp; account now
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                if (phase !== 'saving' && phase !== 'restoring') setVisible(false);
              }}
              className="text-[11px] font-mono text-nous-subtle hover:text-nous-text cursor-pointer py-1"
            >
              Close
            </button>
          </div>
          {retryError && (
            <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400">
              Sync could not finish. Local records have not been discarded.
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        aria-expanded={expanded}
        aria-label={popoverHeadline || `${compactLabel} ${compactGlyph}`}
        onClick={() => setExpanded(prev => !prev)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border backdrop-blur-md font-mono text-[10px] tracking-[0.06em] shadow-xs transition-colors cursor-pointer ${
          phase === 'failed'
            ? 'border-rose-500/40 bg-nous-surface/95 text-rose-700 dark:text-rose-300'
            : 'border-nous-border/70 bg-nous-surface/85 text-nous-subtle hover:text-nous-text hover:border-nous-border'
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
