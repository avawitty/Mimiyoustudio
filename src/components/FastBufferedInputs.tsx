import React, {
  forwardRef,
  memo,
  startTransition,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';

export interface FastBufferedFieldHandle {
  getValue: () => string;
  flush: () => string;
  focus: () => void;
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
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;
  const shouldSyncImmediatelyRef = useRef(shouldSyncImmediately);
  shouldSyncImmediatelyRef.current = shouldSyncImmediately;
  const onLiveChangeRef = useRef(onLiveChange);
  onLiveChangeRef.current = onLiveChange;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Adopt external updates (draft restore, spark fill, @/#/* token insertion, clear, dictation)
  useEffect(() => {
    if (value !== lastCommittedRef.current) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      localValueRef.current = value;
      lastCommittedRef.current = value;
      setLocalValue(value);
    }
  }, [value]);

  const flush = (): string => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const current = localValueRef.current;
    if (current !== lastCommittedRef.current) {
      lastCommittedRef.current = current;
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
      lastCommittedRef.current = nextVal;
      startTransition(() => {
        onCommitRef.current(nextVal);
      });
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const latest = localValueRef.current;
      if (latest !== lastCommittedRef.current) {
        lastCommittedRef.current = latest;
        startTransition(() => {
          onCommitRef.current(latest);
        });
      }
    }, debounceMs);
  };

  return {
    localValue,
    localValueRef,
    handleChange,
    flush,
  };
}

export interface FastStudioTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onCommit: (nextValue: string) => void;
  shouldSyncImmediately?: (nextValue: string) => boolean;
  onLiveChange?: (nextValue: string) => void;
  debounceMs?: number;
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
        onBlur,
        onKeyDown,
        ...rest
      },
      ref
    ) => {
      const textareaRef = useRef<HTMLTextAreaElement | null>(null);
      const { localValue, localValueRef, handleChange, flush } = useFastBufferedValue({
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
        }),
        [flush]
      );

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
            if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
              flush();
            }
            onKeyDown?.(e);
          }}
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
