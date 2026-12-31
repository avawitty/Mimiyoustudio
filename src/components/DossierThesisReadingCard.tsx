import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Edit3, History, RefreshCw } from 'lucide-react';
import type { AestheticDossierRecord, UserProfile, ZineMetadata } from '../types';
import {
  buildAccountReadingDigest,
  buildAccountReadingSignature,
  buildGroundedAccountReadingFallback,
  type AccountReadingResponsePayload,
} from '../utils/accountReading';

interface DossierThesisReadingCardProps {
  uid: string;
  profile?: UserProfile | null;
  dossier: AestheticDossierRecord;
  journals: ZineMetadata[];
  snapshots: AestheticDossierRecord[];
  isEditingStatement: boolean;
  onToggleEditStatement: () => void;
  statementDraft: string;
  onStatementDraftChange: (value: string) => void;
  onSaveStatement: () => void;
  onRollbackSnapshot: (snapshot: AestheticDossierRecord) => void;
}

const CACHE_PREFIX = 'mimi_dossier_account_reading_v1_';

function readCachedReading(
  uid: string,
  signature: string
): AccountReadingResponsePayload | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      signature?: string;
      payload?: AccountReadingResponsePayload;
    };
    if (parsed?.signature === signature && parsed?.payload?.livingCoreThesis) {
      return parsed.payload;
    }
  } catch {}
  return null;
}

function writeCachedReading(
  uid: string,
  signature: string,
  payload: AccountReadingResponsePayload
): void {
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${uid}`,
      JSON.stringify({ signature, payload })
    );
  } catch {}
}

/**
 * 01. LIVING CORE THESIS & ORIENTATION
 * Styled as a vertical-row version of Notes & Provenance:
 * rounded white outer card + soft alabaster inner drawer with hairline-divided
 * rows, circular swatch dots, rounded white micro-swatch chips, journal citations,
 * and aligned provenance key-value rows.
 */
export const DossierThesisReadingCard: React.FC<DossierThesisReadingCardProps> = ({
  uid,
  profile,
  dossier,
  journals,
  snapshots,
  isEditingStatement,
  onToggleEditStatement,
  statementDraft,
  onStatementDraftChange,
  onSaveStatement,
  onRollbackSnapshot,
}) => {
  const digest = useMemo(
    () => buildAccountReadingDigest({ uid, profile, dossier, journals }),
    [uid, profile, dossier, journals]
  );
  const signature = useMemo(() => buildAccountReadingSignature(digest), [digest]);
  const fallbackReading = useMemo(
    () => buildGroundedAccountReadingFallback(digest),
    [digest]
  );

  const [reading, setReading] = useState<AccountReadingResponsePayload>(
    () => readCachedReading(uid, signature) || fallbackReading
  );
  const [isLoading, setIsLoading] = useState(false);
  const lastRequestedSigRef = useRef<string>('');

  const fetchAccountReading = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = readCachedReading(uid, signature);
        if (cached) {
          setReading(cached);
          lastRequestedSigRef.current = signature;
          return;
        }
      }

      setIsLoading(true);
      try {
        const res = await fetch('/api/dossier/account-reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...digest, forceRefresh }),
        });
        if (!res.ok) {
          setReading(fallbackReading);
          return;
        }
        const data = (await res.json()) as AccountReadingResponsePayload;
        if (data && data.livingCoreThesis) {
          setReading(data);
          writeCachedReading(uid, signature, data);
          lastRequestedSigRef.current = signature;
        }
      } catch {
        setReading(fallbackReading);
      } finally {
        setIsLoading(false);
      }
    },
    [uid, signature, digest, fallbackReading]
  );

  useEffect(() => {
    if (lastRequestedSigRef.current === signature) return;
    const timer = window.setTimeout(() => {
      void fetchAccountReading(false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [signature, fetchAccountReading]);

  const formattedUpdated = useMemo(() => {
    if (!reading.generatedAt) return 'Just now';
    try {
      return new Date(reading.generatedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return 'Recent';
    }
  }, [reading.generatedAt]);

  return (
    <section
      data-testid="dossier-living-thesis-reading"
      aria-label="01. Living Core Thesis & Orientation"
      className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#121110] p-5 sm:p-7 space-y-5 transition-colors"
    >
      {/* Top Eyebrow Header & Rounded Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.2em]">
          <span className="font-semibold text-nous-text">
            01. Living Core Thesis &amp; Orientation
          </span>
          <span aria-hidden="true" className="text-nous-subtle/40">
            ·
          </span>
          <span className="text-[#0D7A53] dark:text-emerald-400">
            Mimi Account Reading
          </span>
          <span aria-hidden="true" className="text-nous-subtle/40">
            ·
          </span>
          <span className="text-nous-subtle normal-case tracking-normal">
            @{digest.accountHandle}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Signature Circular Swatch Dots */}
          {digest.palette.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 mr-1" aria-hidden="true">
              {digest.palette.slice(0, 4).map((swatch, idx) => (
                <span
                  key={`dot-${swatch.hex}-${idx}`}
                  className="w-3 h-3 rounded-full border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: swatch.hex }}
                  title={`${swatch.name} (${swatch.hex})`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            data-testid="dossier-account-reading-refresh"
            disabled={isLoading}
            onClick={() => void fetchAccountReading(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-900 hover:bg-[#FAF8F5] dark:hover:bg-zinc-800 text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            title="Recompile Mimi's account reading from your latest journals and chromatic register"
          >
            <RefreshCw size={11} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Reading…' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleEditStatement}
            aria-expanded={isEditingStatement}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-900 hover:bg-[#FAF8F5] dark:hover:bg-zinc-800 text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            title="Edit your authored thesis statement"
          >
            <Edit3 size={11} className="text-nous-subtle" />
            <span>{isEditingStatement ? 'Close Editor' : 'Edit Thesis'}</span>
          </button>
        </div>
      </div>

      {/* Inline Editor for Authored Statement */}
      {isEditingStatement && (
        <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FAF8F5]/75 dark:bg-zinc-900/50 p-4 space-y-3">
          <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
            Authored Core Thesis
          </span>
          <textarea
            aria-label="Authored aesthetic core thesis"
            value={statementDraft}
            onChange={(e) => onStatementDraftChange(e.target.value)}
            rows={3}
            className="w-full p-3 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-950 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#0D7A53]"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onToggleEditStatement}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-900 font-sans text-xs text-nous-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSaveStatement}
              className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#0D7A53] hover:bg-[#109E6C] text-white font-sans text-xs font-semibold cursor-pointer"
            >
              Save Thesis
            </button>
          </div>
        </div>
      )}

      {/* Vertical-Row Notes & Provenance Style Drawer */}
      <div className="rounded-2xl border border-black/8 dark:border-white/10 bg-[#FAF8F5]/75 dark:bg-zinc-900/50 divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
        {/* Row 1: Living Core Thesis */}
        <div className="p-5 sm:p-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              Living Core Thesis
            </span>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#0D7A53] dark:text-emerald-400">
              Active: {dossier.versionLabel.toUpperCase()}
            </span>
          </div>
          {isLoading && !reading.livingCoreThesis ? (
            <div className="space-y-2">
              <div className="h-5 w-4/5 bg-black/[0.05] dark:bg-white/[0.06] animate-pulse rounded" />
              <div className="h-4 w-full bg-black/[0.04] dark:bg-white/[0.05] animate-pulse rounded" />
            </div>
          ) : (
            <p className="font-serif italic text-[17.5px] sm:text-[19.5px] leading-[1.52] text-nous-text max-w-[68ch]">
              &ldquo;{reading.livingCoreThesis}&rdquo;
            </p>
          )}
          {dossier.statement && (
            <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed pt-1">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] mr-1.5">
                Authored:
              </span>
              {dossier.statement}
            </p>
          )}
        </div>

        {/* Row 2: Orientation & Open Question */}
        <div className="p-5 sm:p-6 space-y-3">
          <span className="block font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
            Orientation
          </span>
          <p className="font-serif text-[15px] leading-[1.6] text-nous-text/90 max-w-[68ch]">
            {reading.orientation}
          </p>
          {reading.openQuestion && (
            <p className="border-l-2 border-[#109E6C]/45 pl-3.5 font-serif italic text-[13.5px] text-nous-subtle leading-relaxed">
              {reading.openQuestion}
            </p>
          )}
        </div>

        {/* Row 3: Chromatic Register */}
        <div className="p-5 sm:p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              Chromatic Register
            </span>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
              {digest.palette.length} {digest.palette.length === 1 ? 'swatch' : 'swatches'}
            </span>
          </div>

          <p className="font-sans text-[13px] leading-relaxed text-nous-text/90 max-w-[68ch]">
            {reading.chromaticRead}
          </p>

          {digest.palette.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-0.5">
              {digest.palette.map((swatch, idx) => (
                <div
                  key={`${swatch.hex}-${idx}`}
                  className="rounded-xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-900 px-3 py-2 flex items-center gap-2.5 min-w-0"
                >
                  <span
                    className="w-5 h-5 rounded-md border border-black/12 dark:border-white/20 shrink-0"
                    style={{ backgroundColor: swatch.hex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] font-medium text-nous-text tabular-nums truncate leading-tight">
                      {swatch.hex}
                    </span>
                    <span className="block font-sans text-[10px] text-nous-subtle truncate leading-tight mt-0.5">
                      {swatch.name}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Row 4: Cited Journals & Editions */}
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
              <BookOpen size={11} className="text-[#0D7A53] dark:text-emerald-400" />
              <span>Cited Journals &amp; Editions</span>
            </span>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle tabular-nums">
              {reading.journalCitations.length} cited
            </span>
          </div>

          {reading.journalCitations.length > 0 ? (
            <div className="space-y-2.5">
              {reading.journalCitations.map((citation, idx) => (
                <div
                  key={`${citation.id || citation.title}-${idx}`}
                  className="rounded-xl border border-black/8 dark:border-white/10 bg-white dark:bg-zinc-900 px-3.5 py-3 space-y-1"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-serif italic text-[14.5px] text-nous-text leading-snug">
                      &ldquo;{citation.title}&rdquo;
                    </p>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-nous-subtle shrink-0">
                      {[citation.tone, citation.dateLabel].filter(Boolean).join(' · ') || 'Journal'}
                    </span>
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {citation.note}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-serif italic text-xs text-nous-subtle leading-relaxed">
              No journal entries saved yet. Your first journal or edition will appear cited here as Mimi updates this reading.
            </p>
          )}
        </div>

        {/* Row 5: Provenance & Scope Key-Value Ledger */}
        <div className="px-5 sm:px-6 py-4">
          <dl className="divide-y divide-black/6 dark:divide-white/8">
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Curator
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right truncate">
                {digest.displayName} (@{digest.accountHandle})
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Sources Read
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right tabular-nums">
                {reading.sourceCounts.journals} Journals · {reading.sourceCounts.swatches} Swatches · {reading.sourceCounts.motifs} Motifs
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Undercurrents
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right">
                {reading.undercurrents.join(' · ')}
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Register
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right truncate">
                {digest.registerLabel}
              </dd>
            </div>
            <div className="py-2 flex items-baseline justify-between gap-4">
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle shrink-0">
                Compiled
              </dt>
              <dd className="font-mono text-[11px] text-nous-text text-right">
                {reading.source === 'ai' ? 'Mimi AI Reading' : 'Account Data Synthesis'} · {formattedUpdated}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Historical Snapshots Restore Strip */}
      {snapshots.length > 0 && (
        <div className="pt-1 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
            Historical Snapshots:
          </span>
          {snapshots.map((snap) => (
            <button
              key={snap.versionLabel}
              type="button"
              onClick={() => onRollbackSnapshot(snap)}
              className="min-h-[32px] px-3 py-1 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-zinc-900 hover:border-[#0D7A53] font-mono text-[10px] uppercase text-nous-subtle hover:text-nous-text shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <span>{snap.versionLabel}</span>
              <History size={11} className="text-[#0D7A53] dark:text-[#109E6C]" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};
