import { useEffect, useRef, useState } from 'react';
import { workspaceRecords, saveWorkspaceRecord } from '../services/workspaceRecords';
import { getSingleLocalRecord } from '../services/recordLocalStore';
import { fingerprintRecordData, type RecordFamily } from '../services/durableRecords';
import { isConstrainedMobileBrowser, isSafeBootMode } from '../utils/mobileRuntime';

/** Restore once in the background without locking inputs; debounce durable local saves so typing stays instantaneous. */
export function useRecordDraft<T extends { id: string }>(
  uid: string,
  family: RecordFamily,
  data: T,
  hydrate: (data: T) => void,
  enabled = true,
  beforeCommit?: (data: T) => Promise<void>,
  debounceMs = 120,
  hydrationTimeoutMs = 3500
) {
  const key = `${uid}:${family}:${data.id}`;
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const [restoredFound, setRestoredFound] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const ready = !enabled || readyKey === key;
  const [error, setError] = useState('');
  const latest = useRef(data);
  latest.current = data;
  const prepare = useRef(beforeCommit);
  prepare.current = beforeCommit;
  const apply = useRef(hydrate);
  apply.current = hydrate;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const observed = useRef(new Map<string, string | null>());
  const lastCommittedKeyRef = useRef<string>('');
  const lastCommittedFingerprintRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let settled = false;
    setError('');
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
    }, Math.max(50, hydrationTimeoutMs));

    const finishWithRecord = (saved: T | undefined, changeId: string | null) => {
      if (!active || settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      observed.current.set(key, changeId);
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

    // Fast path on mobile / Safe Boot: direct single-key IndexedDB lookup (zero full-collection cloud scan at boot)
    const preferFastLocalRestore =
      family === 'worktable' && (isSafeBootMode() || isConstrainedMobileBrowser());

    if (preferFastLocalRestore) {
      getSingleLocalRecord(uid, family, data.id)
        .then((localRecord) => {
          const saved = localRecord && !localRecord.deleted ? (localRecord.data as T) : undefined;
          finishWithRecord(saved, localRecord?.changeId || null);
        })
        .catch((err) => {
          if (!active || settled) return;
          settled = true;
          clearTimeout(timeoutHandle);
          setError(err instanceof Error ? err.message : 'Unable to restore draft.');
        });
    } else {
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
        .catch((err) => {
          if (!active || settled) return;
          settled = true;
          clearTimeout(timeoutHandle);
          setError(err instanceof Error ? err.message : 'Unable to restore draft.');
        });
    }
    return () => {
      active = false;
      clearTimeout(timeoutHandle);
    };
  }, [uid, family, data.id, enabled, retryNonce, hydrationTimeoutMs]);

  const saveNow = (input: T | (() => T) = () => latest.current): Promise<T> => {
    if (!ready || !enabled)
      return Promise.reject(new Error('This saved record is not ready for editing.'));
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const operation = queue.current
      .catch(() => {})
      .then(async () => {
        const snapshot = typeof input === 'function' ? (input as () => T)() : input;
        await prepare.current?.(snapshot);
        const committed = await saveWorkspaceRecord(uid, family, snapshot, {
          expectedChangeId: observed.current.get(key) || null,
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

  useEffect(() => {
    if (!ready || !enabled) return;
    let active = true;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const delay = Math.max(0, debounceMs);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      if (!active) return;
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
          if (active) setError('');
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : 'Unable to save draft.');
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
    setError('');
    setReadyKey(null);
    setRetryNonce((n) => n + 1);
  };
  const dismissError = () => {
    setError('');
    setReadyKey(key);
  };
  return { ready, error, restoredFound, saveNow, retry, dismissError };
}
