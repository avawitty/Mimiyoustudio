import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';

interface RuntimeBuildMeta {
  commitHash: string | null;
  revision: string | null;
  serverRegion: string | null;
}

interface FooterProvenanceIndicatorProps {
  /** Compact mobile layout label vs full desktop editorial label. */
  variant: 'mobile' | 'desktop';
  /** Whether the active workspace belongs to a signed-in cloud account. */
  isCloudAccount: boolean;
  /** Optional handler to jump to the full Colophon page. */
  onOpenColophon?: () => void;
}

const compileTimeCommitHash =
  typeof __APP_BUILD_COMMIT__ !== 'undefined' && __APP_BUILD_COMMIT__.trim()
    ? __APP_BUILD_COMMIT__.trim().slice(0, 12)
    : null;

let cachedRuntimeMeta: RuntimeBuildMeta | null = null;
let inFlightRuntimeMeta: Promise<RuntimeBuildMeta | null> | null = null;

function inferRegionFromHostname(): string | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname.toLowerCase();
  const match = host.match(/\.([a-z]+-[a-z]+\d+)\.run\.app$/);
  return match ? match[1] : null;
}

function loadRuntimeBuildMeta(): Promise<RuntimeBuildMeta | null> {
  if (cachedRuntimeMeta) return Promise.resolve(cachedRuntimeMeta);
  if (inFlightRuntimeMeta) return inFlightRuntimeMeta;

  inFlightRuntimeMeta = fetch('/api/health', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as {
        commitHash?: string | null;
        revision?: string | null;
        serverRegion?: string | null;
      };
      const meta: RuntimeBuildMeta = {
        commitHash:
          typeof data.commitHash === 'string' && data.commitHash.trim()
            ? data.commitHash.trim().slice(0, 12)
            : null,
        revision:
          typeof data.revision === 'string' && data.revision.trim()
            ? data.revision.trim()
            : null,
        serverRegion:
          typeof data.serverRegion === 'string' && data.serverRegion.trim()
            ? data.serverRegion.trim()
            : null,
      };
      cachedRuntimeMeta = meta;
      return meta;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRuntimeMeta = null;
    });

  return inFlightRuntimeMeta;
}

export const FooterProvenanceIndicator: React.FC<FooterProvenanceIndicatorProps> = ({
  variant,
  isCloudAccount,
  onOpenColophon,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [runtimeMeta, setRuntimeMeta] = useState<RuntimeBuildMeta | null>(cachedRuntimeMeta);
  const [metaLoaded, setMetaLoaded] = useState<boolean>(Boolean(cachedRuntimeMeta));
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    if (!isOpen || cachedRuntimeMeta) return;
    let active = true;
    void loadRuntimeBuildMeta().then((meta) => {
      if (!active) return;
      if (meta) setRuntimeMeta(meta);
      setMetaLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isOpen]);

  const archiveScopeLabel = isCloudAccount ? 'Cloud Account Sync' : 'Local Device Only';
  const activeCommitHash = runtimeMeta?.commitHash || compileTimeCommitHash;
  const activeRevision = runtimeMeta?.revision || null;
  const activeServerRegion = runtimeMeta?.serverRegion || inferRegionFromHostname();

  const commitDisplayValue = activeCommitHash
    ? activeCommitHash
    : !metaLoaded
      ? 'Resolving…'
      : 'Unavailable';

  const regionDisplayValue = activeServerRegion
    ? activeServerRegion
    : !metaLoaded
      ? 'Resolving…'
      : 'Unavailable';

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center min-w-0"
      onMouseEnter={() => {
        if (variant === 'desktop') setIsOpen(true);
      }}
      onMouseLeave={() => {
        if (variant === 'desktop') setIsOpen(false);
      }}
    >
      <button
        type="button"
        data-testid={`footer-provenance-trigger-${variant}`}
        aria-expanded={isOpen}
        aria-controls={popoverId}
        onClick={() => setIsOpen((prev) => !prev)}
        className="group inline-flex items-center gap-2 text-left font-mono uppercase tracking-[0.14em] text-nous-subtle/90 hover:text-nous-text focus-visible:text-nous-text focus-visible:outline-none focus-visible:underline underline-offset-4 transition-colors cursor-pointer min-w-0"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <ShieldCheck
            className="w-3.5 h-3.5 shrink-0 text-[#0D7A53] dark:text-emerald-300 opacity-90 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          />
          {variant === 'desktop' ? (
            <span className="text-[10px] tracking-[0.15em] whitespace-nowrap">
              Taste Intelligence &amp; Editorial Desk · © {currentYear} · v1.0
            </span>
          ) : (
            <span className="text-[9.5px] truncate">
              Editorial Desk · © {currentYear}
            </span>
          )}
        </span>
      </button>

      {isOpen && (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Edition provenance and build details"
          data-testid={`footer-provenance-popover-${variant}`}
          className="absolute bottom-full left-0 mb-2.5 z-50 w-[min(20rem,calc(100vw-2.5rem))] border border-nous-border bg-nous-bg text-nous-text shadow-lg p-3.5 font-mono normal-case tracking-normal"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-nous-border/60">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-nous-text font-semibold">
                Provenance &amp; Build
              </p>
              <p className="text-[10px] text-nous-subtle mt-0.5">
                Mimi::you Studio · v1.0
              </p>
            </div>
            <ShieldCheck
              className="w-4 h-4 shrink-0 text-[#0D7A53] dark:text-emerald-300 mt-0.5"
              aria-hidden="true"
            />
          </div>

          <dl className="py-2.5 space-y-2 text-[10.5px] leading-snug">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                Build Commit
              </dt>
              <dd
                data-testid={`footer-provenance-commit-${variant}`}
                className="text-right text-nous-text tabular-nums truncate"
                title={activeCommitHash || undefined}
              >
                {commitDisplayValue}
              </dd>
            </div>
            {activeRevision && (
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                  Revision
                </dt>
                <dd
                  data-testid={`footer-provenance-revision-${variant}`}
                  className="text-right text-nous-text tabular-nums truncate max-w-[12.5rem]"
                  title={activeRevision}
                >
                  {activeRevision}
                </dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                Server Region
              </dt>
              <dd
                data-testid={`footer-provenance-region-${variant}`}
                className="text-right text-nous-text tabular-nums"
              >
                {regionDisplayValue}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                Copyright
              </dt>
              <dd className="text-right text-nous-text">
                © {currentYear} Mimi::you
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                Storage
              </dt>
              <dd className="text-right text-nous-text">
                {archiveScopeLabel}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                Likeness
              </dt>
              <dd className="text-right text-nous-text">
                Private by default
              </dd>
            </div>
          </dl>

          <p className="pt-2.5 border-t border-nous-border/60 text-[10px] leading-relaxed text-nous-subtle">
            Original editions, uploaded portraits, and Doll Passports retain owner attribution and stay unpublished until explicitly released.
          </p>

          {onOpenColophon && (
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenColophon();
              }}
              className="mt-2.5 w-full flex items-center justify-between pt-2 border-t border-nous-border/50 text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-300 hover:underline underline-offset-4 cursor-pointer"
            >
              <span>Open Colophon</span>
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
