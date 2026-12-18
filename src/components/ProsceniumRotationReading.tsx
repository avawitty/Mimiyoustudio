import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, ArrowUpRight } from 'lucide-react';
import type { ZineMetadata } from '../types';

export interface ProsceniumRotationReadingPayload {
  headline: string;
  reading: string;
  threads: string[];
  openQuestion: string;
  workCount: number;
  generatedAt: number;
  cached?: boolean;
  source?: 'ai' | 'curatorial_fallback';
}

interface ProsceniumRotationReadingProps {
  works: ZineMetadata[];
  onAnswerInStudio?: (seedQuestion: string) => void;
}

export const ProsceniumRotationReading: React.FC<ProsceniumRotationReadingProps> = ({
  works,
  onAnswerInStudio,
}) => {
  const [reading, setReading] = useState<ProsceniumRotationReadingPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const lastFetchedSignatureRef = useRef<string>('');

  const rotationDigest = useMemo(() => {
    return (works || []).slice(0, 12).map((w) => {
      const firstPageBody =
        Array.isArray(w.content?.pages) && w.content.pages[0]?.bodyCopy
          ? String(w.content.pages[0].bodyCopy).slice(0, 220)
          : '';
      return {
        id: w.id,
        title: w.title || 'Untitled Monograph',
        subtitle: w.subtitle || '',
        tone: w.tone || '',
        tags: Array.isArray(w.tags) ? w.tags.slice(0, 5) : [],
        excerpt: w.abstract || w.conceptualThesis || firstPageBody || '',
      };
    });
  }, [works]);

  const digestSignature = useMemo(
    () => rotationDigest.map((w) => `${w.id}:${w.title}`).join('|'),
    [rotationDigest]
  );

  const fetchReading = useCallback(
    async (forceRefresh = false) => {
      if (rotationDigest.length === 0) {
        setReading(null);
        return;
      }
      setIsLoading(true);
      try {
        const res = await fetch('/api/public/proscenium-rotation-reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ works: rotationDigest, forceRefresh }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as ProsceniumRotationReadingPayload;
        if (data && data.reading) {
          setReading(data);
          lastFetchedSignatureRef.current = digestSignature;
        }
      } catch {
        // Non-fatal: silently retain existing reading or hide placard
      } finally {
        setIsLoading(false);
      }
    },
    [rotationDigest, digestSignature]
  );

  useEffect(() => {
    if (!digestSignature) return;
    if (digestSignature === lastFetchedSignatureRef.current && reading) return;
    const timer = window.setTimeout(() => {
      void fetchReading(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [digestSignature, fetchReading, reading]);

  if (rotationDigest.length === 0) return null;

  return (
    <section
      data-testid="proscenium-rotation-reading"
      aria-label="Proscenium Rotation Reading"
      className="rounded-2xl border border-[#141413]/15 dark:border-white/15 bg-white dark:bg-[#121110] px-5 sm:px-8 py-6 sm:py-7 space-y-4 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-nous-subtle">
            Rotation Reading
          </span>
          <span aria-hidden="true" className="text-nous-border text-xs">
            ·
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle tabular-nums">
            {rotationDigest.length} {rotationDigest.length === 1 ? 'Work' : 'Works'} on Stage
          </span>
        </div>

        <button
          type="button"
          data-testid="proscenium-rotation-reading-refresh"
          disabled={isLoading}
          onClick={() => void fetchReading(true)}
          className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer disabled:opacity-50"
          title="Refresh curatorial reading of works currently in rotation"
        >
          <RefreshCw size={11} className={isLoading ? 'animate-spin' : ''} />
          <span>{isLoading ? 'Reading…' : 'Refresh'}</span>
        </button>
      </div>

      {!reading && isLoading ? (
        <div className="space-y-2.5 py-1">
          <div className="h-6 w-2/3 bg-black/[0.05] dark:bg-white/[0.06] animate-pulse rounded-xs" />
          <div className="h-4 w-full bg-black/[0.04] dark:bg-white/[0.05] animate-pulse rounded-xs" />
          <div className="h-4 w-5/6 bg-black/[0.04] dark:bg-white/[0.05] animate-pulse rounded-xs" />
        </div>
      ) : reading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          <div className="lg:col-span-8 space-y-2.5">
            <h3 className="font-serif italic text-2xl sm:text-[26px] leading-[1.2] text-nous-text">
              {reading.headline}
            </h3>
            <p className="font-serif text-[15px] sm:text-base leading-[1.65] text-nous-text/85">
              {reading.reading}
            </p>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-[#141413]/10 dark:lg:border-white/10 lg:pl-6 space-y-3.5">
            {reading.threads && reading.threads.length > 0 && (
              <div className="space-y-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle block">
                  Undercurrents
                </span>
                <p className="font-mono text-[11px] leading-relaxed text-nous-text">
                  {reading.threads.join(' · ')}
                </p>
              </div>
            )}

            {reading.openQuestion && (
              <div className="space-y-2 pt-1">
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle block">
                  Open Prompt
                </span>
                <p className="font-serif italic text-[14px] leading-snug text-nous-subtle">
                  {reading.openQuestion}
                </p>
                {onAnswerInStudio && (
                  <button
                    type="button"
                    data-testid="proscenium-rotation-answer-studio-btn"
                    onClick={() => onAnswerInStudio(reading.openQuestion)}
                    className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-nous-text hover:text-[#4B1D3F] dark:hover:text-[#E6BFD9] transition-colors cursor-pointer pt-0.5"
                  >
                    <span>Respond in Studio</span>
                    <ArrowUpRight size={12} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
};
