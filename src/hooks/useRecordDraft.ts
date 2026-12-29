import { useEffect, useRef, useState } from 'react';
import { workspaceRecords, saveWorkspaceRecord } from '../services/workspaceRecords';
import { getSingleLocalRecord } from '../services/recordLocalStore';
import { fingerprintRecordData, type RecordFamily } from '../services/durableRecords';
import { isConstrainedMobileBrowser, isSafeBootMode } from '../utils/mobileRuntime';

export type RecordDraftErrorKind = 'restore' | 'save' | 'conflict' | null;

const isConflictMessage = (message: string) =>
  /changed in another tab|newer account save/i.test(message);

/** Restore once in the background without locking inputs; debounce durable local saves so typing stays instantaneous. */
export function useRecordDraft<T extends { id: string }>(
  uid: string,
  family: RecordFamily,
  data: T,
  hydrate: (data: T) => void,
  enabled = true,
  beforeCommit?: (data: T) => Promise<void>,
  debounceMs = 120,
  hydrationTimeoutMs = 7000
) {
  const key = `${uid}:${family}:${data.id}`;
  const activeKeyRef = useRef(key);
  activeKeyRef.current = key;
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [restoredFound, setRestoredFound] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const ready = !enabled || readyKey === key;
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState<RecordDraftErrorKind>(null);
  const latest = useRef(data);
  latest.current = data;
  const prepare = useRef(beforeCommit);
  prepare.current = beforeCommit;
  const apply = useRef(hydrate);
  apply.current = hydrate;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const observed = useRef(new Map<string, string | null>());
  const conflictPausedKeyRef = useRef<string | null>(null);
  const lastCommittedKeyRef = useRef<string>('');
  const lastCommittedFingerprintRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let settled = false;
    setError('');
    setErrorKind(null);
    conflictPausedKeyRef.current = null;
    lastCommittedKeyRef.current = '';
    lastCommittedFingerprintRef.current = null;
    let initialFingerprint: string | null = null;
    try {
      initialFingerprint = fingerprintRecordData(latest.current);
    } catch {
      initialFingerprint = null;
    }

    const timeoutHandle = setTimeout(() => {
      if (!active || settled) return;
      settled = true;
      setError('Draft restore timed out — you can keep editing while cloud sync retries.');
      setErrorKind('restore');
    }, Math.max(50, hydrationTimeoutMs));

    const finishWithRecord = (saved: T | undefined, changeId: string | null) => {
      if (!active) return;
      const wasTimedOut = settled;
      settled = true;
      clearTimeout(timeoutHandle);
      if (wasTimedOut) {
        // Recover seamlessly if the cloud read finishes shortly after the timeout banner appeared.
        if (!observed.current.has(key)) {
          observed.current.set(key, changeId);
        }
        setError('');
        setErrorKind(null);
      } else {
        observed.current.set(key, changeId);
      }
      setRestoredFound(Boolean(saved));
      if (saved) {
        let userEditedDuringHydration = false;
        if (initialFingerprint !== null) {
          try {
            userEditedDuringHydration = fingerprintRecordData(latest.current) !== initialFingerprint;
          } catch {
            userEditedDuringHydration = false;
          }
        }
        if (!userEditedDuringHydration) {
          apply.current(saved);
          try {
            lastCommittedKeyRef.current = key;
            lastCommittedFingerprintRef.current = fingerprintRecordData(saved);
          } catch {
            // Non-fatal
          }
        }
      }
      setReadyKey(key);
    };

    const failRestore = (err: unknown) => {
      if (!active || settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      setError(err instanceof Error ? err.message : 'Unable to restore draft.');
      setErrorKind('restore');
    };

    const loadSingleFromCloud = () =>
      workspaceRecords
        .getOne<T>(uid, family, data.id)
        .then((record) => {
          const saved = record && !record.deleted ? (record.data as T) : undefined;
          finishWithRecord(saved, record?.changeId || null);
        })
        .catch(failRestore);

    const loadFromList = () =>
      workspaceRecords
        .list<T>(uid, family)
        .then(async (records) => {
          const localRecord = await getSingleLocalRecord(uid, family, data.id);
          const saved =
            localRecord && !localRecord.deleted
              ? (localRecord.data as T)
              : records.find((record) => record.id === data.id);
          finishWithRecord(saved, localRecord?.changeId || null);
        })
        .catch(failRestore);

    // Direct single-key IndexedDB lookup for active Studio draft (and mobile/Safe Boot)
    // avoids blocking boot on a full-collection Firestore scan of unrelated worktable docs.
    const preferDirectLocalOnly =
      family === 'worktable' && (isSafeBootMode() || isConstrainedMobileBrowser());
    const preferLocalFirstWithCloudFallback =
      family === 'worktable' && data.id === 'worktable_active' && !preferDirectLocalOnly;

    if (preferDirectLocalOnly) {
      getSingleLocalRecord(uid, family, data.id)
        .then((localRecord) => {
          const saved = localRecord && !localRecord.deleted ? (localRecord.data as T) : undefined;
          finishWithRecord(saved, localRecord?.changeId || null);
        })
        .catch(failRestore);
    } else if (preferLocalFirstWithCloudFallback) {
      getSingleLocalRecord(uid, family, data.id)
        .then((localRecord) => {
          if (!active) return;
          if (localRecord) {
            const saved = !localRecord.deleted ? (localRecord.data as T) : undefined;
            finishWithRecord(saved, localRecord.changeId || null);
            return;
          }
          // Fresh device with no local active draft yet: fetch just the single active doc.
          void loadSingleFromCloud();
        })
        .catch(() => {
          if (!active) return;
          void loadSingleFromCloud();
        });
    } else {
      void loadFromList();
    }

    return () => {
      active = false;
      clearTimeout(timeoutHandle);
    };
  }, [uid, family, data.id, enabled, retryNonce, hydrationTimeoutMs]);

  const commitSnapshot = (
    input: T | (() => T),
    expectedChangeId: string | null
  ): Promise<T> => {
    const operation = queue.current
      .catch(() => {})
      .then(async () => {
        const snapshot = typeof input === 'function' ? (input as () => T)() : input;
        await prepare.current?.(snapshot);
        const committed = await saveWorkspaceRecord(uid, family, snapshot, {
          expectedChangeId,
          onCommitted: (record) => observed.current.set(key, record.changeId),
        });
        try {
          lastCommittedKeyRef.current = key;
          lastCommittedFingerprintRef.current = fingerprintRecordData(snapshot);
        } catch {
          // Non-fatal: fingerprint memoization is an optimization only
        }
        return committed;
      });
    queue.current = operation;
    return operation;
  };

  const saveNow = (input: T | (() => T) = () => latest.current): Promise<T> => {
    if (!ready || !enabled)
      return Promise.reject(new Error('This saved record is not ready for editing.'));
    conflictPausedKeyRef.current = null;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    return commitSnapshot(input, observed.current.get(key) || null);
  };

  const saveCurrentOverConflict = (): Promise<T | null> => {
    if (!enabled) return Promise.resolve(null);
    conflictPausedKeyRef.current = null;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const operation = queue.current
      .catch(() => {})
      .then(async () => {
        const localRecord = await getSingleLocalRecord(uid, family, data.id);
        const latestChangeId = localRecord?.changeId || null;
        observed.current.set(key, latestChangeId);
        const snapshot = latest.current;
        await prepare.current?.(snapshot);
        const committed = await saveWorkspaceRecord(uid, family, snapshot, {
          expectedChangeId: latestChangeId,
          onCommitted: (record) => observed.current.set(key, record.changeId),
        });
        try {
          lastCommittedKeyRef.current = key;
          lastCommittedFingerprintRef.current = fingerprintRecordData(snapshot);
        } catch {
          // Non-fatal
        }
        if (activeKeyRef.current === key) {
          setError('');
          setErrorKind(null);
          setReadyKey(key);
        }
        return committed;
      })
      .catch((err) => {
        if (activeKeyRef.current === key) {
          const message = err instanceof Error ? err.message : 'Unable to save draft.';
          setError(message);
          setErrorKind(isConflictMessage(message) ? 'conflict' : 'save');
        }
        return null;
      });
    queue.current = operation;
    return operation;
  };

  useEffect(() => {
    if (!ready || !enabled) return;
    if (conflictPausedKeyRef.current === key) return;
    let active = true;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const delay = Math.max(0, debounceMs);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      if (!active || conflictPausedKeyRef.current === key) return;
      const snapshot = latest.current;
      let fingerprint: string | null = null;
      try {
        fingerprint = fingerprintRecordData(snapshot);
      } catch {
        fingerprint = null;
      }
      if (
        fingerprint !== null &&
        lastCommittedKeyRef.current === key &&
        lastCommittedFingerprintRef.current === fingerprint
      ) {
        return;
      }
      saveNow(snapshot)
        .then(() => {
          if (active) {
            setError('');
            setErrorKind(null);
          }
        })
        .catch((err) => {
          if (active) {
            const message = err instanceof Error ? err.message : 'Unable to save draft.';
            setError(message);
            setErrorKind(isConflictMessage(message) ? 'conflict' : 'save');
          }
        });
    }, delay);

    return () => {
      active = false;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [data, ready, key, enabled, debounceMs]);

  const retry = () => {
    conflictPausedKeyRef.current = null;
    setError('');
    setErrorKind(null);
    setReadyKey(null);
    setRetryNonce((n) => n + 1);
  };
  const dismissError = () => {
    const kind = errorKind;
    setError('');
    setErrorKind(null);
    if (kind === 'conflict') {
      // Pause autosave so dismissing the banner doesn't immediately re-throw every debounce cycle.
      conflictPausedKeyRef.current = key;
      setReadyKey(key);
      return;
    }
    if (!observed.current.has(key)) {
      const targetKey = key;
      void getSingleLocalRecord(uid, family, data.id)
        .then((localRecord) => {
          if (!observed.current.has(targetKey)) {
            observed.current.set(targetKey, localRecord?.changeId || null);
          }
        })
        .catch(() => {
          // Leave observed unset if local storage is genuinely unreadable
        })
        .finally(() => {
          if (activeKeyRef.current === targetKey) {
            setReadyKey(targetKey);
          }
        });
      return;
    }
    setReadyKey(key);
  };
  return {
    ready,
    error,
    errorKind,
    restoredFound,
    saveNow,
    saveCurrentOverConflict,
    retry,
    dismissError,
  };
}
