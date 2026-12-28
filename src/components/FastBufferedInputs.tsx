import React, {
  forwardRef,
  memo,
  startTransition,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

export interface FastBufferedFieldHandle {
  getValue: () => string;
  flush: () => string;
  focus: () => void;
  setValue?: (nextValue: string) => void;
}

interface BufferedSyncOptions {
  value: string;
  onCommit: (nextValue: string) => void;
  /** Optional predicate returning true when parent needs an immediate sync (e.g., @/#/* autocomplete trigger). */
  shouldSyncImmediately?: (nextValue: string) => boolean;
  /** Lightweight per-keystroke callback that does NOT re-render the parent (e.g., updating a ref). */
  onLiveChange?: (nextValue: string) => void;
  /** Debounce delay in ms before syncing normal prose back to heavy parent state. */
  debounceMs?: number;
}

const MAX_COMMIT_HISTORY = 32;

function useFastBufferedValue({
  value,
  onCommit,
  shouldSyncImmediately,
  onLiveChange,
  debounceMs = 160,
}: BufferedSyncOptions) {
  const [localValue, setLocalValue] = useState(value);
  const localValueRef = useRef(value);
  const lastCommittedRef = useRef(value);
  /**
   * Tracks values we ourselves committed so delayed React `startTransition` echoes
   * from heavy parent renders can never overwrite newer live keystrokes or jump the caret.
   */
  const recentCommitsRef = useRef<string[]>([value]);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const shouldSyncImmediatelyRef = useRef(shouldSyncImmediately);
  shouldSyncImmediatelyRef.current = shouldSyncImmediately;
  const onLiveChangeRef = useRef(onLiveChange);
  onLiveChangeRef.current = onLiveChange;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recordCommit = (val: string) => {
    lastCommittedRef.current = val;
    const history = recentCommitsRef.current;
    if (history[history.length - 1] !== val) {
      history.push(val);
      if (history.length > MAX_COMMIT_HISTORY) {
        history.splice(0, history.length - MAX_COMMIT_HISTORY);
      }
    }
  };

  // Adopt genuine external updates (draft restore, spark fill, @/#/* token insertion, clear, dictation)
  // while ignoring stale echoes of our own in-flight commits.
  useEffect(() => {
    if (value === localValueRef.current) {
      recordCommit(value);
      return;
    }
    const idx = recentCommitsRef.current.lastIndexOf(value);
    if (idx !== -1) {
      // Stale transition echo of our own earlier commit; drop older entries up to it and keep live typing intact.
      if (idx > 0) {
        recentCommitsRef.current.splice(0, idx);
      }
      return;
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    localValueRef.current = value;
    lastCommittedRef.current = value;
    recentCommitsRef.current = [value];
    setLocalValue(value);
  }, [value]);

  const flush = (): string => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const current = localValueRef.current;
    if (current !== lastCommittedRef.current) {
      recordCommit(current);
      onCommitRef.current(current);
    }
    return current;
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handleChange = (nextVal: string) => {
    localValueRef.current = nextVal;
    setLocalValue(nextVal);
    onLiveChangeRef.current?.(nextVal);

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (shouldSyncImmediatelyRef.current?.(nextVal)) {
      recordCommit(nextVal);
      startTransition(() => {
        onCommitRef.current(nextVal);
      });
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const latest = localValueRef.current;
      if (latest !== lastCommittedRef.current) {
        recordCommit(latest);
        startTransition(() => {
          onCommitRef.current(latest);
        });
      }
    }, debounceMs);
  };

  const setValue = (nextVal: string) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    localValueRef.current = nextVal;
    lastCommittedRef.current = nextVal;
    recentCommitsRef.current = [nextVal];
    setLocalValue(nextVal);
  };

  return {
    localValue,
    localValueRef,
    handleChange,
    flush,
    setValue,
  };
}

export interface FastStudioTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onCommit: (nextValue: string) => void;
  shouldSyncImmediately?: (nextValue: string) => boolean;
  onLiveChange?: (nextValue: string) => void;
  debounceMs?: number;
  /** Automatically grow the textarea height cleanly as the user composes longer drafts. */
  autoResize?: boolean;
  minHeightPx?: number;
  maxHeightPx?: number;
  /** Called synchronously after flushing when user presses Cmd+Enter or Ctrl+Enter. */
  onSubmitShortcut?: (currentValue: string) => void;
}

export const FastStudioTextarea = memo(
  forwardRef<FastBufferedFieldHandle, FastStudioTextareaProps>(
    (
      {
        value,
        onCommit,
        shouldSyncImmediately,
        onLiveChange,
        debounceMs = 160,
        autoResize = false,
        minHeightPx = 136,
        maxHeightPx = 440,
        onSubmitShortcut,
        onBlur,
        onKeyDown,
        style,
        ...rest
      },
      ref
    ) => {
      const textareaRef = useRef<HTMLTextAreaElement | null>(null);
      const { localValue, localValueRef, handleChange, flush, setValue } = useFastBufferedValue({
        value,
        onCommit,
        shouldSyncImmediately,
        onLiveChange,
        debounceMs,
      });

      useImperativeHandle(
        ref,
        () => ({
          getValue: () => localValueRef.current,
          flush,
          focus: () => textareaRef.current?.focus(),
          setValue,
        }),
        [flush, setValue]
      );

      useLayoutEffect(() => {
        if (!autoResize) return;
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        const nextHeight = Math.min(maxHeightPx, Math.max(minHeightPx, el.scrollHeight));
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = el.scrollHeight > maxHeightPx ? 'auto' : 'hidden';
      }, [localValue, autoResize, minHeightPx, maxHeightPx]);

      return (
        <textarea
          ref={textareaRef}
          value={localValue}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={(e) => {
            flush();
            onBlur?.(e);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              const latest = flush();
              onSubmitShortcut?.(latest);
            } else if (e.key === 'Escape') {
              flush();
            }
            onKeyDown?.(e);
          }}
          style={
            autoResize
              ? {
                  minHeight: `${minHeightPx}px`,
                  maxHeight: `${maxHeightPx}px`,
                  ...style,
                }
              : style
          }
          {...rest}
        />
      );
    }
  )
);
FastStudioTextarea.displayName = 'FastStudioTextarea';

export interface FastStudioTextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: string;
  onCommit: (nextValue: string) => void;
  onLiveChange?: (nextValue: string) => void;
  debounceMs?: number;
  /** Flush synchronously when pressing Enter so parent onKeyDown sees the exact string. */
  flushOnEnter?: boolean;
  onEnterKey?: (currentValue: string, e: React.KeyboardEvent<HTMLInputElement>) => void;
}

export const FastStudioTextInput = memo(
  forwardRef<FastBufferedFieldHandle, FastStudioTextInputProps>(
    (
      {
        value,
        onCommit,
        onLiveChange,
        debounceMs = 140,
        flushOnEnter = true,
        onEnterKey,
        onBlur,
        onKeyDown,
        ...rest
      },
      ref
    ) => {
      const inputRef = useRef<HTMLInputElement | null>(null);
      const { localValue, localValueRef, handleChange, flush } = useFastBufferedValue({
        value,
        onCommit,
        onLiveChange,
        debounceMs,
      });

      useImperativeHandle(
        ref,
        () => ({
          getValue: () => localValueRef.current,
          flush,
          focus: () => inputRef.current?.focus(),
        }),
        [flush]
      );

      return (
        <input
          ref={inputRef}
          value={localValue}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={(e) => {
            flush();
            onBlur?.(e);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && flushOnEnter) {
              const latest = flush();
              onEnterKey?.(latest, e);
            }
            onKeyDown?.(e);
          }}
          {...rest}
        />
      );
    }
  )
);
FastStudioTextInput.displayName = 'FastStudioTextInput';
