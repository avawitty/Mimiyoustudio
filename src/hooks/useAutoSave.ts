import { useEffect, useRef, useState } from 'react';

/** Debounce content changes, not object identity or the hook's own status renders. */
export function useAutoSave<T>(
  data: T,
  onSave: (val: T) => void | Promise<void>,
  delayMs = 1200,
  enabled = true
): 'saved' | 'saving' | 'unsaved' {
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const key = JSON.stringify(data);
  const savedKey = useRef(key);
  const [completion, setCompletion] = useState(0);
  const latest = useRef({ data, onSave, key, enabled });
  latest.current = { data, onSave, key, enabled };
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const snapshot = latest.current;
      if (snapshot.enabled) {
        queue.current = queue.current.catch(() => {}).then(async () => {
          // A pending save may change the baseline after navigation.
          if (snapshot.key !== savedKey.current) { await snapshot.onSave(snapshot.data); savedKey.current = snapshot.key; }
        });
        queue.current.catch(error => console.error('Save on navigation failed:', error));
      }
    };
  }, []);
  useEffect(() => {
    if (!enabled || key === savedKey.current) return;
    setSaveStatus('unsaved');
    const timer = setTimeout(() => {
      const snapshot = latest.current;
      const operation = queue.current.catch(() => {}).then(async () => {
        if (mounted.current) setSaveStatus('saving');
        await snapshot.onSave(snapshot.data);
        savedKey.current = snapshot.key;
        if (mounted.current) {
          setSaveStatus(latest.current.key === snapshot.key ? 'saved' : 'unsaved');
          setCompletion(value => value + 1);
        }
      });
      queue.current = operation;
      operation.catch(error => {
        console.error('Auto-save failed:', error);
        if (mounted.current) setSaveStatus('unsaved');
      });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [key, delayMs, enabled, completion]);
  return saveStatus;
}
