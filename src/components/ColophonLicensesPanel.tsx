import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import {
  filterOpenSourceLicenses,
  LEGAL_METADATA,
  LICENSE_CATEGORIES,
  OPEN_SOURCE_LICENSES,
  SPECIAL_LICENSE_NOTICES,
  type LicenseCategoryId,
} from '../data/openSourceLicenses';

interface ColophonLicensesPanelProps {
  onNavigatePath?: (path: string) => void;
}

export const ColophonLicensesPanel: React.FC<ColophonLicensesPanelProps> = ({
  onNavigatePath,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<LicenseCategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLicenses = useMemo(
    () => filterOpenSourceLicenses(OPEN_SOURCE_LICENSES, selectedCategory, searchQuery),
    [selectedCategory, searchQuery]
  );

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigatePath) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  const handleCategoryKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const idx = LICENSE_CATEGORIES.findIndex((c) => c.id === selectedCategory);
    if (idx === -1) return;
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % LICENSE_CATEGORIES.length
        : (idx - 1 + LICENSE_CATEGORIES.length) % LICENSE_CATEGORIES.length;
    setSelectedCategory(LICENSE_CATEGORIES[nextIdx].id);
  };

  return (
    <div
      id="colophon-licenses-panel"
      role="tabpanel"
      aria-labelledby="colophon-tab-licenses"
      data-testid="colophon-licenses-panel"
      className="space-y-8"
    >
      {/* Header & Legal Links */}
      <article className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-nous-border/70">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              Open-Source Attribution · Legal Ledger
            </p>
            <h2
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
            >
              Software Licenses &amp; Legal Notices
            </h2>
            <p className="font-sans text-sm text-nous-subtle leading-relaxed">
              Verified versions and SPDX identifiers for the runtime and bundled open-source
              libraries powering {LEGAL_METADATA.serviceName}. Full upstream license texts remain
              with their respective package distributions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 font-mono text-xs">
            <a
              href="/privacy"
              onClick={(e) => handleLinkClick(e, '/privacy')}
              data-testid="colophon-licenses-privacy-link"
              className="min-h-[40px] px-4 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Privacy Policy</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
            <a
              href="/tos"
              onClick={(e) => handleLinkClick(e, '/tos')}
              data-testid="colophon-licenses-tos-link"
              className="min-h-[40px] px-4 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text text-nous-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Terms of Service</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Notable Copyleft & Dual-License Elections */}
        <div
          data-testid="colophon-special-license-notices"
          className="rounded-2xl border border-nous-border/70 bg-nous-base/60 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-nous-text font-semibold">
              Dual-License Elections &amp; LGPL Notice
            </h3>
            <span className="font-mono text-[10px] text-nous-subtle">
              Updated {LEGAL_METADATA.lastUpdated}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 divide-y md:divide-y-0 md:divide-x divide-nous-border/60">
            {SPECIAL_LICENSE_NOTICES.map((notice, idx) => (
              <div
                key={notice.packageName}
                className={idx === 0 ? 'space-y-1.5 md:pr-5' : 'pt-4 md:pt-0 md:pl-5 space-y-1.5'}
              >
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-xs">
                  <span className="text-nous-text font-semibold">{notice.packageName}</span>
                  <span className="text-nous-subtle" aria-hidden="true">·</span>
                  <span className="text-[#0D7A53] dark:text-emerald-400">{notice.spdx}</span>
                </div>
                <p className="font-mono text-[10.5px] text-nous-subtle">{notice.election}</p>
                <p className="font-sans text-xs text-nous-text/85 leading-relaxed">
                  {notice.summary}
                </p>
              </div>
            ))}
          </div>

          <p className="pt-3 border-t border-nous-border/60 font-sans text-xs text-nous-subtle leading-relaxed">
            Note: This attribution ledger and the linked policy templates are provided for
            transparency and operational readiness. Review license obligations and policy language
            with qualified legal counsel before broad commercial launch.
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 border-b border-nous-border/70 pb-4">
          <div
            role="tablist"
            aria-label="Filter open-source packages by category"
            onKeyDown={handleCategoryKeyDown}
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border/70"
          >
            {LICENSE_CATEGORIES.map((category) => {
              const active = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-[#1E1D1B] text-nous-text shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {category.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <label htmlFor="colophon-license-search" className="sr-only">
                Search packages or licenses
              </label>
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="colophon-license-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search package, SPDX, role..."
                className="w-full h-10 pl-9 pr-8 rounded-xl border border-nous-border/80 bg-white dark:bg-[#121110] text-xs font-sans text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-nous-text transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear license search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <span className="font-mono text-xs tabular-nums text-nous-subtle whitespace-nowrap shrink-0">
              {filteredLicenses.length} / {OPEN_SOURCE_LICENSES.length}
            </span>
          </div>
        </div>

        {/* Attribution Ledger Table */}
        {filteredLicenses.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="font-serif italic text-2xl text-nous-text">
              No packages match “{searchQuery}”
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="mt-2 min-h-[40px] px-4 py-2 rounded-xl border border-nous-border/80 text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto border border-nous-border/70 rounded-2xl">
            <table
              data-testid="colophon-licenses-table"
              className="w-full text-left border-collapse min-w-[680px]"
            >
              <thead>
                <tr className="border-b border-nous-border/70 bg-nous-base/60 font-mono text-[10px] uppercase tracking-[0.15em] text-nous-subtle">
                  <th className="py-3 px-4 font-medium">Package</th>
                  <th className="py-3 px-4 font-medium w-24">Version</th>
                  <th className="py-3 px-4 font-medium w-48">License (SPDX)</th>
                  <th className="py-3 px-4 font-medium">Category &amp; Role</th>
                  <th className="py-3 px-4 font-medium text-right w-24">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nous-border/50 text-xs">
                {filteredLicenses.map((pkg) => (
                  <tr
                    key={pkg.name}
                    className="align-top bg-white dark:bg-[#141413] hover:bg-nous-base/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-[12px] font-medium text-nous-text whitespace-nowrap">
                      {pkg.name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11.5px] tabular-nums text-nous-subtle whitespace-nowrap">
                      {pkg.version}
                    </td>
                    <td className="py-3.5 px-4 space-y-0.5">
                      <div
                        className={`font-mono text-[11.5px] ${
                          pkg.reviewFlag === 'lgpl'
                            ? 'text-amber-800 dark:text-amber-300 font-medium'
                            : 'text-nous-text'
                        }`}
                      >
                        {pkg.spdx}
                      </div>
                      {pkg.selectedLicense && (
                        <div className="font-sans text-[11px] text-[#0D7A53] dark:text-emerald-400">
                          Selected: {pkg.selectedLicense}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 space-y-1">
                      <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle">
                        {pkg.categoryLabel}
                      </div>
                      <p className="font-sans text-xs text-nous-text/90 leading-relaxed">
                        {pkg.role}
                      </p>
                      {pkg.note && (
                        <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                          {pkg.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <a
                        href={pkg.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#0D7A53] dark:text-emerald-400 hover:underline underline-offset-4"
                      >
                        <span>Docs</span>
                        <ArrowUpRight size={11} aria-hidden="true" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Quiet Footer Summary */}
        <div className="pt-4 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-3 text-xs text-nous-subtle font-sans">
          <span>
            Showing verified direct runtime and bundled packages. Transitive dependencies carry
            their own licenses inside each package distribution.
          </span>
          <span className="font-mono text-[11px] tabular-nums">
            {OPEN_SOURCE_LICENSES.length} direct notices listed
          </span>
        </div>
      </article>
    </div>
  );
};
