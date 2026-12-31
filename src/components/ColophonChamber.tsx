import { CHAMBER_ARCHITECTURE, INTERIOR_TYPOLOGIES, type InteriorChamberId } from '../data/chamberArchitecture';
import { ChamberInterior, ChamberInstruments } from './ChamberInterior';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Copy, Search, X } from 'lucide-react';
import type { ViewMode } from './NavigationMenu';
import { MimiWordmark } from './MimiWordmark';
import { McpSetupAssistant } from './McpSetupAssistant';
import { ColophonLicensesPanel } from './ColophonLicensesPanel';
import {
  COLOPHON_CHAMBERS,
  COLOPHON_ESSAY,
  COLOPHON_GENERATION_ACCESS_TIERS,
  COLOPHON_GRAMMAR_AND_VOCABULARY,
  COLOPHON_INTENTION_AND_APPLICATION,
  COLOPHON_MCP_GUIDE,
  COLOPHON_PATRONAGE_AND_KEY_GUIDE,
  COLOPHON_PHASES,
  COLOPHON_POSTSCRIPT,
  COLOPHON_PRACTICE_CYCLE,
  ColophonPhaseId,
  filterColophonChambers,
} from '../data/colophonData';
import { describeColophonCapability } from '../utils/interiorContinuity';
import { toLexiconSlug } from '../data/publicKnowledgeRegistry';

type ColophonTopTab = 'overview' | 'licenses';

function resolveInitialColophonTab(): ColophonTopTab {
  if (typeof window === 'undefined') return 'overview';
  const params = new URLSearchParams(window.location.search);
  const tabParam = (params.get('tab') || '').toLowerCase();
  const hash = (window.location.hash || '').toLowerCase();
  if (tabParam === 'licenses' || hash === '#licenses') {
    return 'licenses';
  }
  return 'overview';
}

interface ColophonChamberProps {
  onSelectView: (view: ViewMode) => void;
  onOpenPatronageModal?: (tab?: 'plans' | 'mimi-key') => void;
  onNavigatePath?: (path: string) => void;
}

export const ColophonChamber: React.FC<ColophonChamberProps> = ({
  onSelectView,
  onOpenPatronageModal,
  onNavigatePath,
}) => {
  const [activeTopTab, setActiveTopTab] = useState<ColophonTopTab>(resolveInitialColophonTab);
  const [selectedPhase, setSelectedPhase] = useState<ColophonPhaseId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedMcpSnippet, setCopiedMcpSnippet] = useState(false);

  useEffect(() => {
    const syncTabFromLocation = () => {
      setActiveTopTab(resolveInitialColophonTab());
    };
    window.addEventListener('popstate', syncTabFromLocation);
    window.addEventListener('hashchange', syncTabFromLocation);
    return () => {
      window.removeEventListener('popstate', syncTabFromLocation);
      window.removeEventListener('hashchange', syncTabFromLocation);
    };
  }, []);

  const selectTopTab = (nextTab: ColophonTopTab) => {
    setActiveTopTab(nextTab);
    if (typeof window !== 'undefined') {
      const nextUrl = nextTab === 'licenses' ? '/colophon?tab=licenses' : '/colophon';
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState({}, '', nextUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleLegalLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!onNavigatePath) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  const mcpEndpointUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}/mcp`;
    }
    return 'https://www.mimi.you/mcp';
  }, []);

  const mcpConfigSnippet = useMemo(
    () =>
      JSON.stringify(
        {
          mcpServers: {
            mimi: {
              url: mcpEndpointUrl,
              headers: {
                Authorization: 'Bearer YOUR_MIMI_KEY',
              },
            },
          },
        },
        null,
        2
      ),
    [mcpEndpointUrl]
  );

  const handleCopyMcpSnippet = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(mcpConfigSnippet).catch(() => {});
    }
    setCopiedMcpSnippet(true);
    window.setTimeout(() => setCopiedMcpSnippet(false), 2200);
  };

  const filteredChambers = useMemo(
    () => filterColophonChambers(COLOPHON_CHAMBERS, selectedPhase, searchQuery),
    [selectedPhase, searchQuery]
  );

  const scrollToSection = (elementId: string) => {
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <ChamberInterior chamber="colophon"
      data-testid="colophon-chamber"
      className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-12 space-y-10 text-nous-text"
    >
      {/* Top-Level Section Tabs: Colophon & Guide vs. License Notices */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-nous-border/70 pb-4">
        <div
          role="tablist"
          aria-label="Colophon sections"
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              selectTopTab(activeTopTab === 'overview' ? 'licenses' : 'overview');
            }
          }}
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-nous-surface/70 border border-nous-border/70 self-start"
        >
          <button
            id="colophon-tab-overview"
            type="button"
            role="tab"
            aria-selected={activeTopTab === 'overview'}
            aria-controls="colophon-overview-panel"
            data-testid="colophon-tab-overview"
            onClick={() => selectTopTab('overview')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTopTab === 'overview'
                ? 'bg-white dark:bg-[#1E1D1B] text-nous-text shadow-2xs'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            Colophon &amp; Guide
          </button>
          <button
            id="colophon-tab-licenses"
            type="button"
            role="tab"
            aria-selected={activeTopTab === 'licenses'}
            aria-controls="colophon-licenses-panel"
            data-testid="colophon-tab-licenses"
            onClick={() => selectTopTab('licenses')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTopTab === 'licenses'
                ? 'bg-white dark:bg-[#1E1D1B] text-nous-text shadow-2xs'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            License Notices
          </button>
        </div>

        <nav
          aria-label="Legal policy links"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.14em] text-nous-subtle"
        >
          <a
            href="/privacy"
            onClick={(e) => handleLegalLinkClick(e, '/privacy')}
            data-testid="colophon-top-privacy-link"
            className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
          >
            Privacy Policy
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/tos"
            onClick={(e) => handleLegalLinkClick(e, '/tos')}
            data-testid="colophon-top-tos-link"
            className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
          >
            Terms of Service
          </a>
        </nav>
      </div>

      {activeTopTab === 'licenses' ? (
        <ColophonLicensesPanel onNavigatePath={onNavigatePath} />
      ) : (
      <div
        id="colophon-overview-panel"
        role="tabpanel"
        aria-labelledby="colophon-tab-overview"
        className="space-y-12"
      >
      {/* SECTION 01: COLOPHON ESSAY PLATE — MIMI, IN SEVERAL SENSES */}
      <article
        id="colophon-essay"
        aria-labelledby="colophon-main-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-md p-6 sm:p-11 lg:p-14"
      >
        {/* Top Archival Masthead */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-nous-border/70">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tracking-wider text-nous-subtle">
            <span className="uppercase text-[#0D7A53] dark:text-emerald-400 font-semibold">
              CHAMBER 13 · INSTITUTION
            </span>
            <span aria-hidden="true">·</span>
            <span>{COLOPHON_ESSAY.kicker}</span>
            <span aria-hidden="true">·</span>
            <span>Imprint &amp; Reader’s Guide</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-sans text-nous-subtle">
            <button
              type="button"
              onClick={() => scrollToSection('colophon-intention')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Intention &amp; Application
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('colophon-practice')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Practice Cycle
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('colophon-vocabulary')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Grammar &amp; Vocabulary
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('colophon-directory')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Chamber Guide ({COLOPHON_CHAMBERS.length})
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('colophon-patronage')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Patronage &amp; Mimi Key
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('colophon-access-tiers')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Guest Previews &amp; Models
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => scrollToSection('colophon-mcp')}
              className="hover:text-nous-text underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              MCP &amp; Account Linking
            </button>
          </div>
        </div>

        {/* Asymmetric Museum Reading Grid (70% Essay / 30% Margin Notes) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-8 sm:pt-10">
          {/* Primary Reading Column */}
          <div className="lg:col-span-8 space-y-6">
            <header className="space-y-3 pb-6 border-b border-nous-border/60">
              <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-nous-subtle">
                {COLOPHON_ESSAY.rawHeading}
              </p>
              <h1
                id="colophon-main-heading"
                style={{ textWrap: 'balance' }}
                className="font-serif italic font-normal text-4xl sm:text-5xl text-nous-text leading-[1.08]"
              >
                {COLOPHON_ESSAY.heading}
              </h1>
              <p
                style={{ textWrap: 'balance' }}
                className="font-serif italic text-xl sm:text-2xl text-nous-subtle leading-relaxed pt-1"
              >
                {COLOPHON_ESSAY.subtitle}
              </p>
            </header>

            {/* Verbatim Long-Form Editorial Body */}
            <div className="max-w-[65ch] space-y-5 pt-2">
              {COLOPHON_ESSAY.blocks.map((block, index) => {
                if (block.kind === 'proposition') {
                  return (
                    <blockquote
                      key={block.id}
                      className="my-8 py-6 border-y border-nous-border/70 font-serif italic text-2xl sm:text-[1.7rem] leading-[1.45] text-nous-text"
                      style={{ textWrap: 'balance' }}
                    >
                      {block.text}
                    </blockquote>
                  );
                }

                if (block.kind === 'coda') {
                  return (
                    <p
                      key={block.id}
                      className="pt-3 font-serif italic text-2xl sm:text-[1.65rem] text-nous-text leading-relaxed"
                    >
                      {block.text}
                    </p>
                  );
                }

                const isOpeningParagraph = index === 0;
                return (
                  <p
                    key={block.id}
                    className={`font-serif text-[1.14rem] sm:text-[1.22rem] leading-[1.8] text-nous-text/95 ${
                      isOpeningParagraph
                        ? 'first-letter:text-5xl first-letter:font-serif first-letter:font-medium first-letter:float-left first-letter:mr-3.5 first-letter:mt-1.5 first-letter:leading-none first-letter:text-nous-text'
                        : ''
                    }`}
                  >
                    {block.text}
                  </p>
                );
              })}

              {/* Dedication Rule & Feline Companions Line */}
              <footer className="pt-8 mt-8 space-y-5">
                <div className="flex items-center gap-4 text-nous-subtle/60" aria-hidden="true">
                  <span className="h-px w-16 bg-nous-border" />
                  <span className="font-serif text-sm tracking-widest">⸻</span>
                  <span className="h-px flex-1 max-w-28 bg-nous-border" />
                </div>
                <p
                  data-testid="colophon-dedication"
                  className="font-serif italic text-lg sm:text-xl text-nous-subtle leading-relaxed"
                >
                  {COLOPHON_ESSAY.dedication}
                </p>
              </footer>
            </div>
          </div>

          {/* Right Margin Rail: Accession & Epistemic Commitments */}
          <aside
            aria-label="Colophon Margin Notes"
            className="lg:col-span-4 lg:border-l lg:border-nous-border/60 lg:pl-8 space-y-8 pt-6 lg:pt-2 border-t lg:border-t-0 border-nous-border/60"
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <MimiWordmark height={22} title={null} className="text-nous-text shrink-0" />
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
                  Edition Imprint
                </span>
              </div>
              <dl className="divide-y divide-nous-border/60 text-xs">
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Publication
                  </dt>
                  <dd className="font-serif italic text-base text-nous-text text-right">
                    Mimi.you
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Etymology
                  </dt>
                  <dd className="font-sans text-xs text-nous-text text-right">
                    Meme · Individual (.you)
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Architecture
                  </dt>
                  <dd className="font-mono text-[11px] tabular-nums text-nous-text text-right">
                    {COLOPHON_CHAMBERS.length} Chambers
                  </dd>
                </div>
                <div className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                    Form
                  </dt>
                  <dd className="font-sans text-xs text-nous-text text-right">
                    Field Guide · Studio · Archive
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-3 pt-2 border-t border-nous-border/60">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                Epistemic Guardrails
              </h2>
              <ul className="space-y-2.5 font-serif italic text-base text-nous-text leading-snug">
                <li>A reference is not a verdict.</li>
                <li>A pattern is not a prescription.</li>
                <li>An interpretation is not automatically a fact.</li>
              </ul>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed pt-1">
                Across every chamber, Mimi separates verifiable provenance and retrieved citations
                from interpretive synthesis and personal creative direction.
              </p>
            </div>

            <div className="space-y-3 pt-2 border-t border-nous-border/60">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                Begin an Inquiry
              </h2>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                Move directly into the primary worktable to compose an issue, or calibrate your
                visual and linguistic axes first.
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectView('studio')}
                  className="w-full py-2.5 px-4 rounded-xl bg-nous-text text-nous-base font-sans text-xs font-medium flex items-center justify-between hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>Open The Studio</span>
                  <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectView('tailor')}
                  className="w-full py-2.5 px-4 rounded-xl border border-nous-border/80 text-nous-text font-sans text-xs font-medium flex items-center justify-between hover:border-nous-text transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Open The Tailor</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </article>

      {/* SECTION 02: INTENTION & APPLICATION */}
      <article
        id="colophon-intention"
        data-testid="colophon-intention-section"
        aria-labelledby="colophon-intention-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-11 lg:p-14 space-y-12"
      >
        {/* Part I: An Intelligence of Intention */}
        <div className="max-w-[65ch] space-y-6">
          <header className="space-y-2.5 pb-6 border-b border-nous-border/60">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
              {COLOPHON_INTENTION_AND_APPLICATION.kicker}
            </p>
            <h2
              id="colophon-intention-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic font-normal text-3xl sm:text-5xl text-nous-text leading-[1.08]"
            >
              {COLOPHON_INTENTION_AND_APPLICATION.intelligence.heading}
            </h2>
            <p
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-lg sm:text-xl text-nous-subtle leading-relaxed pt-1"
            >
              {COLOPHON_INTENTION_AND_APPLICATION.intelligence.subtitle}
            </p>
          </header>

          <div className="space-y-5">
            {COLOPHON_INTENTION_AND_APPLICATION.intelligence.paragraphs.map((paragraph, idx) => {
              const isPullLine =
                paragraph === 'Creative disciplines need not remain isolated from one another.' ||
                paragraph === 'Each deserves a form worthy of its intention.';
              if (isPullLine) {
                return (
                  <p
                    key={idx}
                    className="py-3 font-serif italic text-xl sm:text-2xl text-nous-text leading-snug"
                    style={{ textWrap: 'balance' }}
                  >
                    {paragraph}
                  </p>
                );
              }
              return (
                <p
                  key={idx}
                  className={`font-serif text-[1.1rem] sm:text-[1.16rem] leading-[1.8] text-nous-text/95 ${
                    idx === 0
                      ? 'first-letter:text-5xl first-letter:font-serif first-letter:font-medium first-letter:float-left first-letter:mr-3.5 first-letter:mt-1.5 first-letter:leading-none first-letter:text-nous-text'
                      : ''
                  }`}
                >
                  {paragraph}
                </p>
              );
            })}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="border-t border-nous-border/70" />

        {/* Part II: The Constituencies of Mimi */}
        <section aria-labelledby="colophon-constituencies-heading" className="space-y-8">
          <div className="max-w-2xl space-y-1.5">
            <h3
              id="colophon-constituencies-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic font-normal text-3xl sm:text-4xl text-nous-text leading-tight"
            >
              {COLOPHON_INTENTION_AND_APPLICATION.constituencies.heading}
            </h3>
            <p className="font-serif italic text-lg text-nous-subtle">
              {COLOPHON_INTENTION_AND_APPLICATION.constituencies.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-12 border-t border-nous-border/60">
            {COLOPHON_INTENTION_AND_APPLICATION.constituencies.items.map((item) => (
              <div
                key={item.number}
                data-testid={`colophon-constituency-${item.number}`}
                className="py-7 border-b border-nous-border/60 space-y-3"
              >
                <div className="space-y-1">
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                    {item.number} · {item.title}
                  </div>
                  <p className="font-serif italic text-lg text-nous-text leading-snug">
                    {item.subtitle}
                  </p>
                </div>

                <div className="space-y-3 pt-1">
                  {item.paragraphs.map((text, pIdx) => (
                    <p
                      key={pIdx}
                      className={`leading-[1.7] ${
                        pIdx === item.paragraphs.length - 1
                          ? 'font-serif italic text-[1.02rem] text-nous-text'
                          : 'font-sans text-[13.5px] text-nous-text/85'
                      }`}
                    >
                      {text}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Part III & IV: The Edition as Medium & A Note on Creative Sovereignty */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pt-2">
          <section
            aria-labelledby="colophon-edition-medium-heading"
            className="lg:col-span-6 space-y-4"
          >
            <h3
              id="colophon-edition-medium-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic font-normal text-2xl sm:text-3xl text-nous-text leading-tight pb-3 border-b border-nous-border/60"
            >
              {COLOPHON_INTENTION_AND_APPLICATION.editionAsMedium.heading}
            </h3>
            <div className="space-y-4">
              {COLOPHON_INTENTION_AND_APPLICATION.editionAsMedium.paragraphs.map((text, idx, arr) => (
                <p
                  key={idx}
                  className={`leading-[1.78] ${
                    idx === arr.length - 1
                      ? 'font-serif italic text-xl text-nous-text pt-1'
                      : 'font-serif text-[1.06rem] text-nous-text/90'
                  }`}
                >
                  {text}
                </p>
              ))}
            </div>
          </section>

          <section
            aria-labelledby="colophon-sovereignty-heading"
            className="lg:col-span-6 lg:border-l lg:border-nous-border/60 lg:pl-12 space-y-4 pt-6 lg:pt-0 border-t lg:border-t-0 border-nous-border/60"
          >
            <h3
              id="colophon-sovereignty-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic font-normal text-2xl sm:text-3xl text-nous-text leading-tight pb-3 border-b border-nous-border/60"
            >
              {COLOPHON_INTENTION_AND_APPLICATION.creativeSovereignty.heading}
            </h3>
            <div className="space-y-4">
              {COLOPHON_INTENTION_AND_APPLICATION.creativeSovereignty.paragraphs.map((text, idx, arr) => (
                <p
                  key={idx}
                  className={`leading-[1.78] ${
                    idx >= arr.length - 2
                      ? 'font-serif italic text-xl text-nous-text'
                      : 'font-serif text-[1.06rem] text-nous-text/90'
                  }`}
                >
                  {text}
                </p>
              ))}
            </div>
          </section>
        </div>
      </article>

      {/* SECTION 03: PRACTICE & CIRCULATION CYCLE */}
      <section
        id="colophon-practice"
        aria-labelledby="colophon-practice-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 space-y-8"
      >
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
            03. Curatorial Practice
          </p>
          <h2
            id="colophon-practice-heading"
            style={{ textWrap: 'balance' }}
            className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
          >
            How References Travel Across Mimi
          </h2>
          <p className="font-sans text-sm text-nous-subtle leading-relaxed">
            You do not need to visit every chamber in linear order. Most creative inquiries move
            naturally through five recurring gestures—from noticing a fragment to composing and
            sharing an original edition.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-nous-border/60 border-t border-nous-border/60 pt-6 gap-y-6 md:gap-y-0">
          {COLOPHON_PRACTICE_CYCLE.map((item, idx) => (
            <div
              key={item.step}
              className={`flex flex-col justify-between gap-4 ${
                idx === 0 ? 'md:pr-5' : idx === COLOPHON_PRACTICE_CYCLE.length - 1 ? 'pt-5 md:pt-0 md:pl-5' : 'pt-5 md:pt-0 md:px-5'
              }`}
            >
              <div className="space-y-2">
                <div className="font-mono text-[11px] tabular-nums text-nous-subtle">
                  {item.step} · {item.verb}
                </div>
                <h3 className="font-serif italic text-xl text-nous-text leading-snug">
                  {item.title}
                </h3>
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {item.summary}
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => onSelectView(item.primaryChamber)}
                  className="inline-flex items-center gap-1.5 font-sans text-xs font-medium text-nous-text hover:text-[#109E6C] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{item.primaryChamberLabel}</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 02.5: GRAMMAR & VOCABULARY — HOUSE LEXICON */}
      <section
        id="colophon-vocabulary"
        data-testid="colophon-vocabulary-section"
        aria-labelledby="colophon-vocabulary-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 space-y-8"
      >
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
            House Lexicon · Grammar &amp; Vocabulary
          </p>
          <h2
            id="colophon-vocabulary-heading"
            style={{ textWrap: 'balance' }}
            className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
          >
            Grammar &amp; Vocabulary
          </h2>
          <p className="font-sans text-sm text-nous-subtle leading-relaxed">
            Every verb and chamber name in Mimi::You carries a specific operational boundary—so drafting, referencing, calibrating, composing, and publishing never blur into one another.
          </p>
        </div>

        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 border-t border-nous-border/60 pt-6">
          {COLOPHON_GRAMMAR_AND_VOCABULARY.map((entry) => (
            <div
              key={entry.term}
              id={`term-${toLexiconSlug(entry.term)}`}
              data-testid={`colophon-lexicon-${entry.term.toLowerCase().replace(/\s+/g, '-')}`}
              className="space-y-2 pb-5 border-b border-nous-border/50 last:border-b-0 scroll-mt-24"
            >
              <dt className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-serif italic text-2xl text-nous-text">
                  {entry.term}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                  {entry.partOfSpeech} · {entry.chamber}
                </span>
              </dt>
              <dd className="space-y-1.5">
                <p className="font-sans text-xs sm:text-sm text-nous-text/90 leading-relaxed">
                  {entry.definition}
                </p>
                <p className="font-mono text-[10.5px] text-nous-subtle leading-relaxed">
                  {entry.distinction}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* SECTION 03: CHAMBER DIRECTORY — PURPOSE, INTENTION & HOW TO UTILIZE */}
      <section
        id="colophon-directory"
        aria-labelledby="colophon-directory-heading"
        className="space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
              04. Architectural Guide
            </p>
            <h2
              id="colophon-directory-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
            >
              Chambers, Intentions &amp; How to Utilize
            </h2>
            <p className="font-sans text-sm text-nous-subtle leading-relaxed">
              Each space in Mimi.you is dedicated to a distinct mode of attention—examining
              references, calibrating sensibility, testing media, composing monographs, or
              archiving what endures.
            </p>
          </div>

          {/* Search Input */}
          <div className="w-full lg:w-80">
            <label htmlFor="colophon-chamber-search" className="sr-only">
              Search chambers, tools, or workflows
            </label>
            <div className="relative flex items-center">
              <Search
                size={14}
                className="absolute left-3.5 text-nous-subtle pointer-events-none"
              />
              <input
                id="colophon-chamber-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chambers, @ specimens, # anchors..."
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-nous-border/80 bg-white dark:bg-[#121110] text-xs font-sans text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-nous-text transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear chamber search"
                  className="absolute right-2.5 p-1 text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Phase Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-nous-border/70 pb-4">
          <div
            role="tablist"
            aria-label="Filter chambers by curatorial phase"
            className="flex flex-wrap items-center gap-1.5"
          >
            {COLOPHON_PHASES.map((phase) => {
              const active = selectedPhase === phase.id;
              return (
                <button
                  key={phase.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSelectedPhase(phase.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-nous-text text-nous-base shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text hover:bg-nous-surface'
                  }`}
                >
                  {phase.label}
                </button>
              );
            })}
          </div>

          <div className="font-mono text-xs tabular-nums text-nous-subtle">
            Showing {filteredChambers.length} of {COLOPHON_CHAMBERS.length} chambers
          </div>
        </div>

        {/* Chamber Cards */}
        {filteredChambers.length === 0 ? (
          <div className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-10 text-center space-y-3">
            <p className="font-serif italic text-2xl text-nous-text">
              No chambers match “{searchQuery}”
            </p>
            <p className="font-sans text-xs text-nous-subtle">
              Try searching by chamber name, @ specimens, # anchors, lineage, or calibration.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedPhase('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 rounded-xl border border-nous-border/80 text-xs font-sans font-medium text-nous-text hover:border-nous-text transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredChambers.map((chamber) => (
              <article
                key={chamber.id}
                id={`chamber-${chamber.id}`}
                data-testid={`colophon-card-${chamber.id}`}
                className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-8 space-y-6 scroll-mt-24"
              >
                {/* Chamber Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-nous-subtle">
                      <span>Chapter {chamber.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{chamber.phaseLabel}</span>
                    </div>
                    <h3 className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight">
                      {chamber.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectView(chamber.id)}
                    className="min-h-[44px] self-start sm:self-center px-4 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text text-xs font-sans font-medium text-nous-text inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Open {chamber.title.replace(/\s*\(Atelier\)$/, '')}</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

                {/* Audited Capability Status & Implementation Boundary (Section 13) */}
                {(() => {
                  const cap = describeColophonCapability(chamber.id);
                  return (
                    <div
                      data-testid={`colophon-capability-${chamber.id}`}
                      className="rounded-2xl border border-nous-border/60 bg-nous-base/60 px-4 py-3 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {cap.tags.map((tag) => (
                          <span
                            key={tag}
                            className={`px-2.5 py-0.5 rounded-md font-mono text-[9.5px] uppercase tracking-wider border ${
                              tag === 'Unavailable pending implementation'
                                ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                                : tag === 'Available locally'
                                ? 'border-[#0D7A53]/40 bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-400'
                                : 'border-nous-border bg-nous-surface text-nous-subtle'
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                        {cap.auditedNote}
                      </p>
                    </div>
                  );
                })()}

                {/* Three-Column Editorial Specification: Purpose / Intention / How to Utilize */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-5 border-t border-nous-border/60">
                  <div className="md:col-span-4 space-y-2">
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                      Purpose
                    </h4>
                    <p className="font-sans text-sm text-nous-text/90 leading-relaxed">
                      {chamber.purpose}
                    </p>
                  </div>

                  <div className="md:col-span-4 space-y-2 md:border-l md:border-nous-border/60 md:pl-6">
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                      Intention
                    </h4>
                    <p className="font-serif italic text-lg text-nous-text leading-relaxed">
                      {chamber.intention}
                    </p>
                  </div>

                  <div className="md:col-span-4 space-y-2.5 md:border-l md:border-nous-border/60 md:pl-6">
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                      How to Utilize
                    </h4>
                    <ol className="space-y-2 font-sans text-xs text-nous-subtle leading-relaxed">
                      {chamber.howToUtilize.map((stepText, stepIdx) => (
                        <li key={stepIdx} className="flex items-start gap-2">
                          <span className="font-mono text-[10px] tabular-nums text-nous-text font-medium mt-0.5 shrink-0">
                            {stepIdx + 1}.
                          </span>
                          <span>{stepText}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>

                {CHAMBER_ARCHITECTURE[chamber.id as InteriorChamberId] && (() => {
                  const interior = CHAMBER_ARCHITECTURE[chamber.id as InteriorChamberId];
                  return <ChamberInstruments label={`${INTERIOR_TYPOLOGIES[interior.typology].name} · operations & independence`}>
                    <dl className="space-y-3 text-sm leading-relaxed">
                      <div><dt className="font-medium">Operation</dt><dd>{interior.operation}</dd></div>
                      <div><dt className="font-medium">Output</dt><dd>{interior.output}</dd></div>
                      <div><dt className="font-medium">Without an AI provider</dt><dd>{interior.independent}</dd></div>
                      <div className="text-xs text-nous-subtle pt-1 border-t border-nous-border/50">
                        Audited capability labels reflect current architectural contracts; static descriptions are not proof of live backend readiness.
                      </div>
                    </dl>
                  </ChamberInstruments>;
                })()}

                {/* Connected Chambers Footer */}
                <div className="pt-4 border-t border-nous-border/50 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-nous-subtle">
                  <span className="font-mono text-[10px] uppercase tracking-wider">
                    Connected Chambers:
                  </span>
                  {chamber.connectedTo.map((conn, idx) => (
                    <React.Fragment key={conn.view}>
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <button
                        type="button"
                        onClick={() => onSelectView(conn.view)}
                        className="font-sans text-xs text-nous-text hover:text-[#109E6C] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {conn.label}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 04: PATRONAGE, CIRCULATION & THE MIMI KEY */}
      <section
        id="colophon-patronage"
        data-testid="colophon-patronage-section"
        aria-labelledby="colophon-patronage-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 space-y-8"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-nous-border/60 pb-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
              {COLOPHON_PATRONAGE_AND_KEY_GUIDE.kicker}
            </p>
            <h2
              id="colophon-patronage-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
            >
              {COLOPHON_PATRONAGE_AND_KEY_GUIDE.heading}
            </h2>
            <p className="font-sans text-sm text-nous-subtle leading-relaxed">
              {COLOPHON_PATRONAGE_AND_KEY_GUIDE.intro}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onOpenPatronageModal && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenPatronageModal('mimi-key')}
                  className="px-4 py-2.5 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text transition-colors cursor-pointer whitespace-nowrap"
                >
                  How the Mimi Key Works
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPatronageModal('plans')}
                  className="px-4 py-2.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 transition-opacity cursor-pointer whitespace-nowrap"
                >
                  <span>View Membership &amp; Proscenium</span>
                  <ArrowRight size={14} />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-6 divide-y divide-nous-border/60">
          {COLOPHON_PATRONAGE_AND_KEY_GUIDE.notes.map((note, idx) => (
            <article
              key={note.id}
              data-testid={`colophon-patronage-note-${note.id}`}
              className={`grid grid-cols-1 md:grid-cols-12 gap-6 ${idx > 0 ? 'pt-6' : ''}`}
            >
              <div className="md:col-span-4 space-y-2">
                <div className="font-mono text-[11px] tabular-nums text-nous-subtle">
                  {note.code} · Protocol
                </div>
                <h3 className="font-serif italic text-2xl text-nous-text leading-snug">
                  {note.title}
                </h3>
                <p className="font-serif italic text-base text-nous-text/85 leading-relaxed">
                  {note.principle}
                </p>
                <p className="font-mono text-[10.5px] text-nous-subtle pt-1">
                  Reference: {note.referenceBasis}
                </p>
              </div>

              <div className="md:col-span-4 space-y-2 md:border-l md:border-nous-border/60 md:pl-6">
                <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                  How It Operates
                </h4>
                <p className="font-sans text-xs sm:text-sm text-nous-text/90 leading-relaxed">
                  {note.explanation}
                </p>
              </div>

              <div className="md:col-span-4 space-y-2.5 md:border-l md:border-nous-border/60 md:pl-6">
                <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                  Key Provisions
                </h4>
                <ul className="space-y-2 font-sans text-xs text-nous-subtle leading-relaxed">
                  {note.operationalNotes.map((item, itemIdx) => (
                    <li key={itemIdx} className="flex items-start gap-2">
                      <span className="font-mono text-[10px] tabular-nums text-nous-text font-medium mt-0.5 shrink-0">
                        {itemIdx + 1}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        <div className="pt-4 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-3 text-xs text-nous-subtle">
          <span>
            Manage your Mimi Keys, inspect usage logs, or export full JSON/IndexedDB archives at any
            time in your Identity Vault.
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectView('profile')}
              className="font-sans text-xs font-medium text-nous-text hover:text-[#109E6C] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Open Identity Vault
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onSelectView('the_edit')}
              className="font-sans text-xs font-medium text-nous-text hover:text-[#109E6C] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Open The Edit
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onSelectView('clique')}
              className="font-sans text-xs font-medium text-nous-text hover:text-[#109E6C] underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              Open The Proscenium
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 05: GENERATION ACCESS, STRICTLY CAPPED GUEST PREVIEWS & MODEL CONTINUITY */}
      <section
        id="colophon-access-tiers"
        data-testid="colophon-access-tiers-section"
        aria-labelledby="colophon-access-tiers-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 space-y-8"
      >
        <div className="max-w-3xl space-y-2 border-b border-nous-border/60 pb-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-nous-subtle">
            {COLOPHON_GENERATION_ACCESS_TIERS.kicker}
          </p>
          <h2
            id="colophon-access-tiers-heading"
            style={{ textWrap: 'balance' }}
            className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
          >
            {COLOPHON_GENERATION_ACCESS_TIERS.heading}
          </h2>
          <p className="font-sans text-sm text-nous-subtle leading-relaxed">
            {COLOPHON_GENERATION_ACCESS_TIERS.intro}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {COLOPHON_GENERATION_ACCESS_TIERS.tiers.map((tier) => (
            <article
              key={tier.id}
              data-testid={`colophon-access-tier-${tier.id}`}
              className="rounded-2xl border border-nous-border/70 bg-nous-base/40 p-5 sm:p-6 space-y-3.5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                  {tier.code} · Access Policy
                </span>
                <span className="font-mono text-[10px] text-nous-subtle">
                  {tier.allowance}
                </span>
              </div>

              <h3 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug">
                {tier.title}
              </h3>

              <p className="font-sans text-xs sm:text-sm text-nous-text/90 leading-relaxed">
                {tier.summary}
              </p>

              <ul className="space-y-2 pt-2 border-t border-nous-border/50 font-sans text-xs text-nous-subtle leading-relaxed">
                {tier.provisions.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-[10px] tabular-nums text-nous-text font-medium mt-0.5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION 06: MODEL CONTEXT PROTOCOL (MCP) & ACCOUNT LINKING TOKENS */}
      <section
        id="colophon-mcp"
        data-testid="colophon-mcp-section"
        aria-labelledby="colophon-mcp-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 space-y-8"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-nous-border/60 pb-6">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              {COLOPHON_MCP_GUIDE.kicker}
            </p>
            <h2
              id="colophon-mcp-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
            >
              {COLOPHON_MCP_GUIDE.heading}
            </h2>
            <p className="font-sans text-sm text-nous-subtle leading-relaxed">
              {COLOPHON_MCP_GUIDE.intro}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="colophon-mcp-copy-btn"
              onClick={handleCopyMcpSnippet}
              className="px-4 py-2.5 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedMcpSnippet ? (
                <Check size={13} className="text-[#0D7A53] dark:text-emerald-400" />
              ) : (
                <Copy size={13} />
              )}
              <span>{copiedMcpSnippet ? 'Copied Config' : 'Copy MCP Config'}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectView('profile')}
              className="px-4 py-2.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <span>Open Key Vault</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* Endpoint & Protocol Specification Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
              Connection Specifications
            </h3>
            <dl className="divide-y divide-nous-border/60 border-y border-nous-border/60 text-xs">
              {COLOPHON_MCP_GUIDE.specs.map((spec) => (
                <div key={spec.label} className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle shrink-0">
                    {spec.label}
                  </dt>
                  <dd className="font-mono text-[11px] text-nous-text text-right break-all">
                    {spec.label === 'MCP Endpoint' ? mcpEndpointUrl : spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                Client Configuration Snippet (JSON)
              </h3>
              <span className="font-mono text-[10px] text-nous-subtle">
                Claude Desktop · Cursor · Windsurf
              </span>
            </div>
            <pre
              data-testid="colophon-mcp-snippet"
              className="rounded-2xl border border-nous-border/80 bg-[#141413] text-[#FAF8F5] p-4 sm:p-5 overflow-x-auto font-mono text-[11.5px] leading-relaxed"
            >
              <code>{mcpConfigSnippet}</code>
            </pre>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              Replace <code className="font-mono text-[11px] text-nous-text">YOUR_MIMI_KEY</code>{' '}
              with a key issued in Account Vault. If using Cloudflare WebMCP, enable{' '}
              <span className="text-nous-text font-medium">Site MCP server</span> and leave the
              endpoint field blank to resolve directly to{' '}
              <code className="font-mono text-[11px] text-nous-text">/mcp</code>.
            </p>
          </div>
        </div>

        {/* Interactive Step-by-Step MCP Setup Assistant */}
        <McpSetupAssistant
          defaultEndpoint={mcpEndpointUrl}
          onOpenKeyVault={() => onSelectView('profile')}
        />

        {/* Four-Step Configuration Sequence */}
        <div className="pt-6 border-t border-nous-border/60 space-y-4">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
            Configuration Sequence
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {COLOPHON_MCP_GUIDE.steps.map((step) => (
              <article
                key={step.code}
                className="rounded-2xl border border-nous-border/70 bg-nous-base/40 p-5 space-y-2"
              >
                <div className="font-mono text-[10.5px] tabular-nums uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
                  Step {step.code}
                </div>
                <h4 className="font-serif italic text-xl text-nous-text leading-snug">
                  {step.title}
                </h4>
                <p className="font-sans text-xs sm:text-sm text-nous-text/85 leading-relaxed">
                  {step.summary}
                </p>
              </article>
            ))}
          </div>
        </div>

        {/* Scoped Permissions Ledger Table */}
        <div className="pt-6 border-t border-nous-border/60 space-y-4">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
            Account-Linking Scope Reference
          </h3>
          <div className="overflow-x-auto border border-nous-border/70 rounded-2xl">
            <table className="w-full text-left border-collapse min-w-[620px]">
              <thead>
                <tr className="border-b border-nous-border/70 bg-nous-base/60 font-mono text-[10px] uppercase tracking-[0.15em] text-nous-subtle">
                  <th className="py-2.5 px-4 font-medium">Scope</th>
                  <th className="py-2.5 px-4 font-medium">Tools Unlocked</th>
                  <th className="py-2.5 px-4 font-medium">Mode</th>
                  <th className="py-2.5 px-4 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nous-border/50 text-xs">
                {COLOPHON_MCP_GUIDE.scopes.map((entry) => (
                  <tr key={entry.scope} className="align-top">
                    <td className="py-3 px-4 font-mono text-[11px] text-nous-text whitespace-nowrap">
                      {entry.scope}
                    </td>
                    <td className="py-3 px-4 font-mono text-[10.5px] text-nous-subtle whitespace-nowrap">
                      {entry.tools}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-mono text-[10px] uppercase tracking-wider font-medium ${
                          entry.accessMode === 'Draft-Only'
                            ? 'text-[#0D7A53] dark:text-emerald-400'
                            : 'text-nous-subtle'
                        }`}
                      >
                        {entry.accessMode}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans text-xs text-nous-text/85 leading-relaxed">
                      {entry.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Institutional Safeguards & Platform Distribution Notes */}
        <div className="pt-6 border-t border-nous-border/60 space-y-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
            Safeguards &amp; Distribution Notes
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 font-sans text-xs text-nous-subtle leading-relaxed">
            {COLOPHON_MCP_GUIDE.safeguards.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="font-mono text-[10px] tabular-nums text-nous-text font-medium mt-0.5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* SECTION 07: CLOSING COLOPHON POSTSCRIPT & ORIGIN ARCHIVE */}
      <footer
        id="colophon-postscript"
        data-testid="colophon-postscript-section"
        aria-labelledby="colophon-postscript-heading"
        className="paper-card rounded-3xl border border-nous-border/80 shadow-xs p-6 sm:p-10 lg:p-12 space-y-7"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-nous-border/60">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              {COLOPHON_POSTSCRIPT.kicker}
            </p>
            <h2
              id="colophon-postscript-heading"
              style={{ textWrap: 'balance' }}
              className="font-serif italic text-3xl sm:text-4xl text-nous-text leading-tight"
            >
              {COLOPHON_POSTSCRIPT.heading}
            </h2>
          </div>

          <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs tabular-nums">
            {COLOPHON_POSTSCRIPT.stats.map((stat, idx) => (
              <div key={stat.label} className="flex items-baseline gap-2">
                {idx > 0 && (
                  <span className="text-nous-border mr-2 hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                )}
                <dt className="text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                  {stat.label}
                </dt>
                <dd className="text-nous-text font-medium">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <p className="font-serif italic text-lg sm:text-xl text-nous-text/95 leading-[1.75] max-w-[62ch]">
              “{COLOPHON_POSTSCRIPT.note}”
            </p>
            <div className="flex items-center gap-3 text-nous-subtle">
              <span className="h-px w-10 bg-nous-border" aria-hidden="true" />
              <span className="font-mono text-[10.5px] uppercase tracking-[0.18em]">
                {COLOPHON_POSTSCRIPT.signature}
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 lg:border-l lg:border-nous-border/60 lg:pl-7 pt-5 lg:pt-0 border-t lg:border-t-0 border-nous-border/60 space-y-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
              {COLOPHON_POSTSCRIPT.archiveLink.label}
            </p>
            <a
              href={COLOPHON_POSTSCRIPT.archiveLink.href}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="colophon-chatgpt-profile-link"
              className="group inline-flex items-center gap-2 font-serif italic text-xl text-nous-text hover:text-[#0D7A53] dark:hover:text-emerald-400 transition-colors break-all"
            >
              <span className="underline decoration-nous-border group-hover:decoration-[#0D7A53] dark:group-hover:decoration-emerald-400 underline-offset-4">
                {COLOPHON_POSTSCRIPT.archiveLink.displayUrl}
              </span>
              <ArrowUpRight
                size={16}
                className="shrink-0 text-nous-subtle group-hover:text-[#0D7A53] dark:group-hover:text-emerald-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
            <p className="font-mono text-[10.5px] text-nous-subtle/85">
              {COLOPHON_POSTSCRIPT.archiveLink.href}
            </p>
          </div>
        </div>

        <div className="pt-5 border-t border-nous-border/60 flex flex-wrap items-center justify-between gap-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-nous-subtle">
          <span>Attribution &amp; Legal Records</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <a
              href="/field-guide"
              className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              Field Guide
            </a>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => selectTopTab('licenses')}
              className="hover:text-nous-text hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap"
            >
              License Notices
            </button>
            <span aria-hidden="true">·</span>
            <a
              href="/privacy"
              onClick={(e) => handleLegalLinkClick(e, '/privacy')}
              className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              Privacy Policy
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/tos"
              onClick={(e) => handleLegalLinkClick(e, '/tos')}
              className="hover:text-nous-text hover:underline underline-offset-4 transition-colors whitespace-nowrap"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </footer>
      </div>
      )}
    </ChamberInterior>
  );
};
