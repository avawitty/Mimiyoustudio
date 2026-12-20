import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { MarketResearchBriefPlate, MarketResearchFact } from '../types';
import { requestMarketResearchBrief } from '../services/geminiService';

interface MarketResearchPlateComponentProps {
  plate: MarketResearchBriefPlate;
  zineTitle: string;
  zineTone?: string;
  userHandle?: string;
  isReadingMode?: boolean;
  onUpdatePlate?: (updated: MarketResearchBriefPlate) => void;
  onToggleInclude?: (included: boolean) => void;
  onSaveToPocket?: (plate: MarketResearchBriefPlate) => void;
}

const CATEGORY_LABELS: Record<MarketResearchFact['category'], string> = {
  market_size: 'Market Size',
  financials: 'Financials',
  product: 'Product',
  strategy: 'Strategy',
  risk: 'Risk',
  trend: 'Industry Trend',
};

export const MarketResearchPlateComponent: React.FC<MarketResearchPlateComponentProps> = ({
  plate,
  zineTitle,
  zineTone,
  userHandle = 'edition',
  isReadingMode = false,
  onUpdatePlate,
  onToggleInclude,
  onSaveToPocket,
}) => {
  const [isSaved, setIsSaved] = useState(false);
  const [showRefocusBar, setShowRefocusBar] = useState(false);
  const [customSubject, setCustomSubject] = useState(plate.subject || '');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const isIncluded = plate.includedInPublication !== false;
  const sources = Array.isArray(plate.sources) ? plate.sources : [];
  const citedFacts = Array.isArray(plate.citedFacts) ? plate.citedFacts : [];
  const recentNews = Array.isArray(plate.recentNews) ? plate.recentNews : [];
  const comparisonRows = Array.isArray(plate.comparisonTable?.rows)
    ? plate.comparisonTable.rows
    : [];
  const strategicTakeaways = Array.isArray(plate.strategicTakeaways)
    ? plate.strategicTakeaways
    : [];

  const handleSave = () => {
    if (!onSaveToPocket) return;
    onSaveToPocket(plate);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleRunLiveBrief = async (targetSubject: string) => {
    const clean = targetSubject.trim();
    if (!clean || !onUpdatePlate) return;
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const freshPlate = await requestMarketResearchBrief({
        subject: clean,
        context: zineTitle,
        tone: zineTone,
      });
      onUpdatePlate({
        ...freshPlate,
        includedInPublication: isIncluded,
      });
      setCustomSubject(freshPlate.subject || clean);
      setShowRefocusBar(false);
    } catch (err: any) {
      setRefreshError(
        err instanceof Error ? err.message : 'Unable to refresh live market brief.'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyBriefLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('plate', 'market');
      url.hash = 'market-research-brief';
      await navigator.clipboard.writeText(url.toString());
    } catch {
      const fallbackText = `${plate.title || plate.subject}\n${plate.executiveSummary}\n\nSources:\n${sources
        .map((s, i) => `[${i + 1}] ${s.title} — ${s.url}`)
        .join('\n')}`;
      try {
        await navigator.clipboard.writeText(fallbackText);
      } catch {
        // Ignore clipboard errors in restricted frames
      }
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  return (
    <section
      id="market-research-brief"
      data-testid="market-research-brief-plate"
      aria-label="Live Market and Competitor Research Brief"
      className="w-full my-8 rounded-[15px] border border-stone-200 dark:border-stone-800 bg-[#FBF9F5] dark:bg-stone-950 text-stone-900 dark:text-stone-100 p-6 sm:p-10 space-y-8 scroll-mt-28 print:border-stone-300 print:bg-white print:text-black print:p-6"
    >
      {/* Editorial Broadsheet Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-stone-200 dark:border-stone-800">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tracking-[0.14em] uppercase text-stone-500 dark:text-stone-400">
            <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
              Plate MKT.001
            </span>
            <span aria-hidden="true">·</span>
            <span>Market &amp; Competitor Research Brief</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Globe size={11} aria-hidden="true" />
              Google Search Grounded
            </span>
          </div>

          <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-stone-900 dark:text-stone-100 [text-wrap:balance]">
            {plate.title || `${plate.subject}: Market & Competitor Brief`}
          </h2>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
            <span>Subject: {plate.subject}</span>
            {plate.sector && (
              <>
                <span aria-hidden="true">·</span>
                <span>{plate.sector}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>As of {plate.asOfDate}</span>
            <span aria-hidden="true">·</span>
            <span>{sources.length} cited {sources.length === 1 ? 'source' : 'sources'}</span>
          </div>
        </div>

        {/* Functional Action Controls */}
        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          {!isReadingMode && onUpdatePlate && (
            <button
              type="button"
              data-testid="market-brief-refocus-btn"
              onClick={() => setShowRefocusBar((prev) => !prev)}
              disabled={isRefreshing}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-medium text-stone-800 dark:text-stone-200 hover:border-[#0D7A53] dark:hover:border-emerald-500 transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{isRefreshing ? 'Researching…' : 'Research Topic'}</span>
            </button>
          )}

          {!isReadingMode && onToggleInclude && (
            <button
              type="button"
              data-testid="market-brief-toggle-publication-btn"
              onClick={() => onToggleInclude(!isIncluded)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isIncluded
                  ? 'border-[#0D7A53]/40 bg-[#E6F7F0]/70 dark:bg-emerald-950/40 text-[#0D7A53] dark:text-emerald-300'
                  : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400'
              }`}
            >
              {isIncluded ? <Eye size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
              <span>{isIncluded ? 'In Publication' : 'Hidden on Share'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="market-brief-copy-link-btn"
            onClick={() => void handleCopyBriefLink()}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              copiedLink
                ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 hover:border-[#0D7A53]'
            }`}
          >
            {copiedLink ? <Check size={13} aria-hidden="true" /> : <ExternalLink size={13} aria-hidden="true" />}
            <span>{copiedLink ? 'Link Copied' : 'Share Brief'}</span>
          </button>

          {onSaveToPocket && (
            <button
              type="button"
              data-testid="market-brief-save-pocket-btn"
              onClick={handleSave}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                  : 'border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 hover:border-[#0D7A53]'
              }`}
            >
              {isSaved ? <Check size={13} aria-hidden="true" /> : <Bookmark size={13} aria-hidden="true" />}
              <span>{isSaved ? 'Saved' : 'Save Brief'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Live Re-Target / Refresh Research Bar */}
      {!isReadingMode && onUpdatePlate && showRefocusBar && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunLiveBrief(customSubject);
          }}
          className="pb-6 border-b border-stone-200 dark:border-stone-800 space-y-2.5"
        >
          <label
            htmlFor="market-brief-subject-input"
            className="block text-xs font-medium text-stone-600 dark:text-stone-400"
          >
            Run a fresh Google Search-grounded brief on any company, product, or market
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="market-brief-subject-input"
                type="text"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="e.g., Stripe vs Adyen payments, Rimowa luxury luggage, Anthropic enterprise AI"
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:border-[#0D7A53]"
              />
            </div>
            <button
              type="submit"
              disabled={isRefreshing || !customSubject.trim()}
              className="min-h-[42px] px-5 py-2 rounded-lg bg-[#0D7A53] hover:bg-[#0B6746] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isRefreshing ? 'Compiling Brief…' : 'Compile Live Brief'}
            </button>
          </div>
          {refreshError && (
            <p role="alert" className="text-xs text-red-700 dark:text-red-400">
              {refreshError}
            </p>
          )}
        </form>
      )}

      {/* 01. Executive Brief */}
      <div className="space-y-3">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
          01. Executive Brief
        </h3>
        <p className="font-serif text-base sm:text-lg leading-relaxed text-stone-800 dark:text-stone-200 max-w-3xl">
          {plate.executiveSummary}
        </p>
      </div>

      {/* 02. Cited Facts & Verified Signals */}
      {citedFacts.length > 0 && (
        <div className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
              02. Cited Facts &amp; Market Signals
            </h3>
            <span className="font-mono text-[11px] text-stone-400 tabular-nums">
              {citedFacts.length} verified points
            </span>
          </div>

          <ol className="divide-y divide-stone-200/80 dark:divide-stone-800/80">
            {citedFacts.map((fact, idx) => (
              <li
                key={idx}
                className="py-3.5 first:pt-1 last:pb-0 grid grid-cols-1 md:grid-cols-[120px_1fr] gap-2 md:gap-6 items-baseline"
              >
                <div className="flex items-baseline gap-2.5 font-mono text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                  <span className="text-stone-400 dark:text-stone-500">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{CATEGORY_LABELS[fact.category] || 'Signal'}</span>
                </div>
                <div className="space-y-1 min-w-0">
                  {fact.metric && (
                    <div className="font-mono text-sm font-semibold text-stone-900 dark:text-stone-100 tabular-nums">
                      {fact.metric}
                    </div>
                  )}
                  <p className="text-sm sm:text-[15px] leading-relaxed text-stone-800 dark:text-stone-200">
                    {fact.claim}
                    {Array.isArray(fact.sourceIndices) && fact.sourceIndices.length > 0 && (
                      <span className="ml-1.5 inline-flex items-center gap-1 align-baseline font-mono text-[11px]">
                        {fact.sourceIndices.map((srcNum) => {
                          const src = sources[srcNum - 1];
                          if (!src) return null;
                          return (
                            <a
                              key={srcNum}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={src.title}
                              className="text-[#0D7A53] dark:text-emerald-400 hover:underline tabular-nums"
                            >
                              [{srcNum}]
                            </a>
                          );
                        })}
                      </span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* 03. Competitive Comparison Table */}
      {comparisonRows.length > 0 && (
        <div className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
              03. Competitive Comparison Matrix
            </h3>
            <span className="font-mono text-[11px] text-stone-400 tabular-nums">
              {comparisonRows.length} profiled
            </span>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs sm:text-[13px] tabular-nums">
              <thead>
                <tr className="border-b border-stone-300 dark:border-stone-700 font-mono text-[10.5px] uppercase tracking-[0.12em] text-stone-500 dark:text-stone-400">
                  <th scope="col" className="py-2.5 pr-4 font-semibold">Company</th>
                  <th scope="col" className="py-2.5 px-3 font-semibold">Positioning</th>
                  <th scope="col" className="py-2.5 px-3 font-semibold">Pricing &amp; Model</th>
                  <th scope="col" className="py-2.5 px-3 font-semibold">Core Strength</th>
                  <th scope="col" className="py-2.5 px-3 font-semibold">Vulnerability</th>
                  <th scope="col" className="py-2.5 pl-3 font-semibold">Recent Move</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/80 dark:divide-stone-800/80">
                {comparisonRows.map((row, rIdx) => (
                  <tr
                    key={`${row.name}-${rIdx}`}
                    className={
                      row.isPrimarySubject
                        ? 'bg-[#EBE6DF]/65 dark:bg-stone-900/90'
                        : 'hover:bg-stone-100/70 dark:hover:bg-stone-900/40 transition-colors'
                    }
                  >
                    <th
                      scope="row"
                      className="py-3 pr-4 align-top font-serif text-sm font-medium text-stone-900 dark:text-stone-100 whitespace-nowrap"
                    >
                      <div>{row.name}</div>
                      {row.isPrimarySubject && (
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 font-normal mt-0.5">
                          Primary Subject
                        </span>
                      )}
                    </th>
                    <td className="py-3 px-3 align-top text-stone-700 dark:text-stone-300 leading-snug">
                      {row.positioning}
                    </td>
                    <td className="py-3 px-3 align-top text-stone-700 dark:text-stone-300 leading-snug">
                      {row.pricingOrModel}
                    </td>
                    <td className="py-3 px-3 align-top text-stone-800 dark:text-stone-200 leading-snug">
                      {row.keyStrength}
                    </td>
                    <td className="py-3 px-3 align-top text-stone-600 dark:text-stone-400 leading-snug">
                      {row.keyVulnerability}
                    </td>
                    <td className="py-3 pl-3 align-top text-stone-700 dark:text-stone-300 leading-snug">
                      {row.recentMove}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 04. Recent News & Developments */}
      {recentNews.length > 0 && (
        <div className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-4">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
            04. Recent News &amp; Developments
          </h3>
          <div className="divide-y divide-stone-200/80 dark:divide-stone-800/80">
            {recentNews.map((item, nIdx) => (
              <article key={nIdx} className="py-4 first:pt-1 last:pb-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                  {item.date && <span>{item.date}</span>}
                  {item.date && item.publisher && <span aria-hidden="true">·</span>}
                  {item.publisher && <span>{item.publisher}</span>}
                  {item.sourceIndex && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400">
                        [{item.sourceIndex}]
                      </span>
                    </>
                  )}
                </div>

                <h4 className="font-serif text-base sm:text-lg text-stone-900 dark:text-stone-100 leading-snug">
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#0D7A53] dark:hover:text-emerald-400 transition-colors inline-flex items-baseline gap-1.5"
                    >
                      <span>{item.headline}</span>
                      <ExternalLink size={12} className="shrink-0 opacity-65" aria-hidden="true" />
                    </a>
                  ) : (
                    item.headline
                  )}
                </h4>

                <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300 max-w-3xl">
                  {item.summary}
                </p>

                {item.impact && (
                  <p className="text-xs sm:text-[13px] text-stone-600 dark:text-stone-400">
                    <span className="font-mono uppercase tracking-wider text-[10.5px] text-stone-500 dark:text-stone-400 mr-1.5">
                      Implication:
                    </span>
                    {item.impact}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* 05. Strategic Takeaways */}
      {strategicTakeaways.length > 0 && (
        <div className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
            05. Strategic Takeaways
          </h3>
          <ol className="space-y-2.5 max-w-3xl">
            {strategicTakeaways.map((takeaway, tIdx) => (
              <li
                key={tIdx}
                className="flex items-baseline gap-3 text-sm sm:text-[15px] leading-relaxed text-stone-800 dark:text-stone-200"
              >
                <span className="font-mono text-xs text-[#0D7A53] dark:text-emerald-400 tabular-nums shrink-0">
                  {String(tIdx + 1).padStart(2, '0')}.
                </span>
                <span>{takeaway}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* 06. Grounded Citations & Source Ledger */}
      {sources.length > 0 && (
        <div className="pt-6 border-t border-stone-200 dark:border-stone-800 space-y-3">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
            06. Grounded Web Citations
          </h3>
          <ol className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5 text-xs">
            {sources.map((src, sIdx) => (
              <li key={src.id || sIdx} className="flex items-baseline gap-2 min-w-0">
                <span className="font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400 tabular-nums shrink-0">
                  [{sIdx + 1}]
                </span>
                <a
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-stone-700 dark:text-stone-300 hover:text-[#0D7A53] dark:hover:text-emerald-400 hover:underline truncate"
                  title={`${src.title} (${src.url})`}
                >
                  {src.title}
                </a>
                {src.publisher && (
                  <span className="text-stone-400 dark:text-stone-500 shrink-0">
                    · {src.publisher}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Footer Colophon */}
      <div className="pt-4 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-stone-400 dark:text-stone-500">
        <span>Issue · {zineTitle}</span>
        <span>Curator · @{userHandle}</span>
      </div>
    </section>
  );
};
