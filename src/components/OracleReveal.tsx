import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  composeManifestImageFilter,
  computeOracleWordSchedule,
  countRevealedOracleTokens,
} from '../utils/oracleRevealHelpers';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

/**
 * Compact O(1) fingerprint for image `src` values so multi-megabyte base64 data URIs
 * are never duplicated or retained inside React refs or Set keys.
 */
function fingerprintMediaSrc(src: unknown): string {
  if (typeof src !== 'string' || src.length === 0) return 'empty';
  if (src.length <= 96) return src;
  return `${src.length}:${src.slice(0, 48)}:${src.slice(-24)}`;
}

function addBoundedKey(set: Set<string>, key: string, maxSize = 100): void {
  if (set.size >= maxSize) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
  set.add(key);
}

interface FortuneFishSealProps {
  size?: number;
  className?: string;
  curling?: boolean;
  title?: string;
}

/**
 * Minimal vermilion-ink curling fortune fish seal glyph — a quiet archival nod
 * to classic Asian curling cellophane fortune slips (mimi.fish / omikuji).
 */
export const FortuneFishSeal: React.FC<FortuneFishSealProps> = ({
  size = 15,
  className = '',
  curling = false,
  title,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden={title ? undefined : true}
    role={title ? 'img' : undefined}
    className={`inline-block shrink-0 ${curling ? 'oracle-fish-curl' : ''} ${className}`}
  >
    {title ? <title>{title}</title> : null}
    <path
      d="M4.2 14.6C6.4 9.5 11.4 7.4 16.4 9.2C18.2 9.8 19.6 10.9 20.6 12C19.1 13.7 16.9 15.1 14.2 15.4C10.9 15.8 8.3 14.2 6.5 13.8C5.4 13.6 4.7 14 4.2 14.6Z"
      fill="currentColor"
      fillOpacity="0.16"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.4 13.8L3.4 11.4M6.3 14.1L3.6 16.9"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <circle cx="16.4" cy="11.5" r="0.95" fill="currentColor" />
  </svg>
);

interface OracleSelfWritingTextProps {
  text?: string | null;
  /** Change this key (e.g. zine id or spread index) to trigger a fresh inscription */
  revealKey?: string | number;
  as?: 'p' | 'blockquote' | 'span' | 'div' | 'h3';
  className?: string;
  style?: React.CSSProperties;
  baseWordDelayMs?: number;
  maxDurationMs?: number;
  initialDelayMs?: number;
  /** Optional prefix / suffix rendered inside quotes (e.g. opening/closing curly quotes) */
  prefix?: string;
  suffix?: string;
  /** Immediately start without waiting for intersection (ideal for drawers/spreads) */
  immediate?: boolean;
  'data-testid'?: string;
}

const MAX_WORD_ANIMATION_CHARS = 360;

/**
 * Self-writing oracle prose renderer.
 * Pre-renders exact word geometry so layout never shifts while ink words glide
 * smoothly into presence with a hairline vermilion nib trace at the writing edge.
 * Automatically degrades to a single lightweight fade on constrained mobile
 * browsers or very long passages to prevent GPU compositor exhaustion.
 * Clicking while inscribing completes the passage immediately.
 */
export const OracleSelfWritingText: React.FC<OracleSelfWritingTextProps> = ({
  text,
  revealKey,
  as = 'p',
  className = '',
  style,
  baseWordDelayMs = 34,
  maxDurationMs = 2000,
  initialDelayMs = 90,
  prefix = '',
  suffix = '',
  immediate = false,
  'data-testid': testId,
}) => {
  const safeText = typeof text === 'string' ? text : '';
  const prefersReducedMotion = usePrefersReducedMotion();
  const constrainedMobile = useMemo(() => isConstrainedMobileBrowser(), []);
  const skipWordSplitting =
    prefersReducedMotion ||
    constrainedMobile ||
    safeText.length === 0 ||
    safeText.length > MAX_WORD_ANIMATION_CHARS;

  const containerRef = useRef<HTMLElement | null>(null);
  const completedKeysRef = useRef<Set<string>>(new Set());

  const schedule = useMemo(() => {
    if (skipWordSplitting) {
      return { tokens: [], totalDurationMs: 0 };
    }
    return computeOracleWordSchedule(safeText, {
      baseWordDelayMs,
      maxDurationMs,
      initialDelayMs,
    });
  }, [skipWordSplitting, safeText, baseWordDelayMs, maxDurationMs, initialDelayMs]);

  const effectiveKey = `${String(revealKey ?? 'default')}::${safeText.slice(0, 48)}::${safeText.length}`;
  const alreadyCompleted =
    skipWordSplitting || completedKeysRef.current.has(effectiveKey);

  const [hasEntered, setHasEntered] = useState<boolean>(immediate || alreadyCompleted);
  const [revealedCount, setRevealedCount] = useState<number>(() =>
    alreadyCompleted ? schedule.tokens.length : 0
  );
  const [isDone, setIsDone] = useState<boolean>(alreadyCompleted);

  useEffect(() => {
    if (skipWordSplitting || completedKeysRef.current.has(effectiveKey)) {
      setRevealedCount(schedule.tokens.length);
      setIsDone(true);
      setHasEntered(true);
      return;
    }

    setRevealedCount(0);
    setIsDone(false);
    setHasEntered(immediate);
  }, [effectiveKey, immediate, skipWordSplitting, schedule.tokens.length]);

  useEffect(() => {
    if (hasEntered || skipWordSplitting) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      return;
    }

    let settled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          settled = true;
          setHasEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );
    observer.observe(node);

    // Safety fallback so prose never stays invisible inside nested scroll containers
    const safetyTimer = window.setTimeout(() => {
      if (!settled) {
        setHasEntered(true);
        observer.disconnect();
      }
    }, 1200);

    return () => {
      window.clearTimeout(safetyTimer);
      observer.disconnect();
    };
  }, [hasEntered, skipWordSplitting, effectiveKey]);

  useEffect(() => {
    if (!hasEntered || isDone || skipWordSplitting || schedule.tokens.length === 0) {
      return;
    }

    let frameId = 0;
    let lastCount = -1;
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTs;
      const nextCount = countRevealedOracleTokens(schedule.tokens, elapsed);
      if (nextCount !== lastCount) {
        lastCount = nextCount;
        setRevealedCount(nextCount);
      }
      if (nextCount >= schedule.tokens.length && elapsed >= schedule.totalDurationMs - 80) {
        addBoundedKey(completedKeysRef.current, effectiveKey);
        setIsDone(true);
        return;
      }
      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [hasEntered, isDone, skipWordSplitting, schedule, effectiveKey]);

  const handleCompleteNow = () => {
    if (isDone) return;
    addBoundedKey(completedKeysRef.current, effectiveKey);
    setRevealedCount(schedule.tokens.length);
    setIsDone(true);
  };

  const Tag = as as React.ElementType;

  if (skipWordSplitting || isDone) {
    return (
      <Tag ref={containerRef} data-testid={testId} style={style} className={className}>
        {prefix}
        {safeText}
        {suffix}
      </Tag>
    );
  }

  return (
    <Tag
      ref={containerRef}
      data-testid={testId}
      data-oracle-writing="true"
      onClick={handleCompleteNow}
      title="Click to reveal full passage immediately"
      style={style}
      className={`${className} cursor-pointer`}
    >
      <span className="sr-only">
        {prefix}
        {safeText}
        {suffix}
      </span>
      <span aria-hidden="true">
        {prefix ? (
          <span
            className={`inline transition-opacity duration-300 ${
              revealedCount > 0 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {prefix}
          </span>
        ) : null}
        {schedule.tokens.map((tok, idx) => {
          const isVisible = idx < revealedCount;
          const isLeadingEdge = idx === revealedCount - 1;
          return (
            <React.Fragment key={tok.index}>
              <span
                className={`inline-block transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-[2px]'
                }`}
              >
                {tok.text}
              </span>
              {isLeadingEdge ? (
                <span
                  aria-hidden="true"
                  className="oracle-ink-nib inline-block align-baseline w-[1.5px] h-[0.88em] mx-[1px] -mb-[0.06em] rounded-full bg-[#9E2A2B] dark:bg-[#E07A7A]"
                />
              ) : null}
              {tok.trailingWhitespace}
            </React.Fragment>
          );
        })}
        {suffix ? (
          <span
            className={`inline transition-opacity duration-300 ${
              revealedCount >= schedule.tokens.length ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {suffix}
          </span>
        ) : null}
      </span>
    </Tag>
  );
};

interface OracleManifestImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  alt: string;
  /** Optional ref forwarded to the underlying <img> element (e.g. for PNG export filter inspection) */
  imgRef?: React.RefObject<HTMLImageElement | null>;
  /** Existing treatment CSS filter to preserve after manifestation completes */
  treatmentCssFilter?: string;
  /** Optional wrapper classes for the frame container */
  containerClassName?: string;
  /** Optional explicit trigger key (e.g. plate index) */
  manifestKey?: string | number;
}

/**
 * Self-resurrecting / manifesting zine image renderer.
 * When an image loads or enters the reading spread, it rises out of an archival
 * silver-halide emulsion veil before settling into crisp editorial focus.
 * Automatically disables heavy GPU blur transitions and sheen overlays on
 * constrained mobile browsers to stay safely beneath iOS/Android GPU memory limits.
 */
export const OracleManifestImage: React.FC<OracleManifestImageProps> = ({
  src,
  alt,
  imgRef,
  treatmentCssFilter,
  containerClassName = 'relative w-full h-full overflow-hidden',
  manifestKey,
  className = '',
  style,
  onLoad,
  decoding,
  ...rest
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const constrainedMobile = useMemo(() => isConstrainedMobileBrowser(), []);
  const lightweightMode = prefersReducedMotion || constrainedMobile;

  const internalImgRef = useRef<HTMLImageElement | null>(null);
  const resolvedRef = imgRef || internalImgRef;
  const manifestedKeysRef = useRef<Set<string>>(new Set());

  const fullKey = `${String(manifestKey ?? '')}::${fingerprintMediaSrc(src)}`;
  const isAlreadyManifested = lightweightMode || manifestedKeysRef.current.has(fullKey);

  const [phase, setPhase] = useState<'latent' | 'manifesting' | 'settled'>(() =>
    isAlreadyManifested ? 'settled' : 'latent'
  );
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const beginManifestation = () => {
    if (lightweightMode || manifestedKeysRef.current.has(fullKey)) {
      setPhase('settled');
      return;
    }
    clearTimers();
    setPhase('manifesting');
    const settleTimer = window.setTimeout(() => {
      addBoundedKey(manifestedKeysRef.current, fullKey, 120);
      setPhase('settled');
    }, 780);
    timersRef.current.push(settleTimer);
  };

  useEffect(() => {
    clearTimers();
    if (lightweightMode || manifestedKeysRef.current.has(fullKey)) {
      setPhase('settled');
      return;
    }
    setPhase('latent');

    // If the browser already has the image decoded in cache, trigger resurrection on next frame
    const imgEl = resolvedRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      const raf = window.requestAnimationFrame(() => beginManifestation());
      return () => {
        window.cancelAnimationFrame(raf);
        clearTimers();
      };
    }

    // Fallback safety so an image never stays stuck in latent state
    const safetyTimer = window.setTimeout(() => {
      addBoundedKey(manifestedKeysRef.current, fullKey, 120);
      setPhase('settled');
    }, 1800);
    timersRef.current.push(safetyTimer);

    return () => clearTimers();
  }, [fullKey, lightweightMode]);

  // Avoid heavy blur filters on constrained mobile browsers; on desktop transition cleanly to settled
  const composedFilter = lightweightMode
    ? treatmentCssFilter?.trim() || undefined
    : composeManifestImageFilter(phase, treatmentCssFilter);

  const phaseStyle: React.CSSProperties = {
    ...style,
    filter: composedFilter,
    opacity: lightweightMode ? 1 : phase === 'latent' ? 0.24 : 1,
    transform: lightweightMode
      ? undefined
      : phase === 'latent'
      ? 'scale(1.02)'
      : phase === 'manifesting'
      ? 'scale(1.004)'
      : undefined,
    transition: lightweightMode
      ? undefined
      : 'opacity 720ms cubic-bezier(0.22, 1, 0.36, 1), filter 860ms cubic-bezier(0.22, 1, 0.36, 1), transform 860ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return (
    <div data-oracle-manifest-phase={phase} className={containerClassName}>
      <img
        {...rest}
        ref={resolvedRef as React.RefObject<HTMLImageElement>}
        src={src}
        alt={alt}
        decoding={decoding || 'async'}
        referrerPolicy={rest.referrerPolicy || 'no-referrer'}
        style={phaseStyle}
        className={className}
        onLoad={(e) => {
          beginManifestation();
          onLoad?.(e);
        }}
      />

      {/* Archival emulsion resurrection veil & shimmer sweep (desktop non-reduced-motion only) */}
      {!lightweightMode && phase !== 'settled' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            phase === 'manifesting' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(250,247,242,0.14)_0%,rgba(20,17,15,0.38)_100%)]" />
          <div className="oracle-emulsion-sheen absolute inset-0" />
        </div>
      )}
    </div>
  );
};

interface OracleManifestingVeilProps {
  label?: string;
  sublabel?: string;
  overlay?: boolean;
  className?: string;
}

/**
 * Tactile darkroom / fortune-slip loading veil shown while a zine plate image
 * is actively generating or developing.
 */
export const OracleManifestingVeil: React.FC<OracleManifestingVeilProps> = ({
  label = 'Manifesting plate…',
  sublabel = 'Drawing image from emulsion',
  overlay = false,
  className = '',
}) => {
  const constrainedMobile = useMemo(() => isConstrainedMobileBrowser(), []);
  return (
    <div
      data-testid="oracle-manifesting-veil"
      className={`relative overflow-hidden flex flex-col items-center justify-center gap-3 text-center ${
        overlay
          ? 'no-print absolute inset-0 z-20 bg-[#141210]/76 text-[#FAF7F2] px-6'
          : 'w-full py-5 px-4 rounded-xl border border-[#9E2A2B]/18 dark:border-[#E07A7A]/20 bg-[#FAF7F2]/85 dark:bg-white/[0.03] text-[#171413] dark:text-[#F5F2EC]'
      } ${className}`}
    >
      {!constrainedMobile && (
        <div
          aria-hidden="true"
          className="oracle-emulsion-sheen pointer-events-none absolute inset-0 opacity-75"
        />
      )}
      <div className="relative z-10 flex flex-col items-center gap-2.5">
        <div
          aria-hidden="true"
          className={`relative w-8 h-10 rounded-full border flex items-center justify-center overflow-hidden ${
            overlay
              ? 'border-[#FAF7F2]/25 bg-white/[0.06]'
              : 'border-nous-border bg-white/80 dark:bg-white/[0.04]'
          }`}
        >
          <span
            className={`w-[1.5px] h-5 rounded-full ${
              overlay ? 'bg-[#FAF7F2]/25' : 'bg-current/20'
            }`}
          />
          <span
            className={`absolute w-1.5 h-2.5 rounded-full ${
              overlay ? 'bg-[#FAF7F2]' : 'bg-[#171413] dark:bg-[#F5F2EC]'
            } ${constrainedMobile ? '' : 'animate-bounce'}`}
          />
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] font-semibold">
          {label}
        </span>
        {sublabel ? (
          <span
            className={`font-serif italic text-[13px] ${
              overlay ? 'text-[#FAF7F2]/75' : 'text-nous-subtle'
            }`}
          >
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
};
