import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Compass,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import { useTheme } from '../contexts/ThemeContext';
import {
  ALL_MIMI_QUERY_SOURCES,
  MIMI_QUERY_SOURCE_LABELS,
  type MimiQueryResultItem,
  type MimiQuerySource,
  type QueryableSwatch,
  type SemanticQueryEnrichment,
} from '../types/mimiQuery';
import {
  buildStudioRoutePayloadFromQueryItems,
  dispatchQueryRouteToStudio,
  executeMimiQuery,
  requestSemanticQueryEnrichment,
} from '../services/mimiQueryEngine';
import type { Anchor, TasteProfileVersion } from '../types';
import type { ViewMode } from './NavigationMenu';

export interface QueryNavItem {
  id: ViewMode;
  label: string;
  description: string;
}

interface MimiQueryModalProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  query: string;
  onQueryChange: (value: string) => void;
  viewMode: ViewMode;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  navItems: QueryNavItem[];
  onSelectChamber: (id: ViewMode) => void;
  onLaunchScryWithSeed: (seed: string) => void;
  commandAnchors: Anchor[];
  commandVersions: TasteProfileVersion[];
}

type PendingPreviewAction =
  | { kind: 'apply_swatch'; swatch: QueryableSwatch }
  | { kind: 'route_studio'; items: MimiQueryResultItem[] }
  | null;

const EXAMPLE_QUERIES = [
  'infrared',
  'travertine',
  '{"query": "swatch_0042", "action": "apply_to_theme", "target": "accent"}',
  'saved materials for this palette',
];

export const MimiQueryModal: React.FC<MimiQueryModalProps> = ({
  isOpen,
  onClose,
  uid,
  query,
  onQueryChange,
  viewMode,
  isFocusMode,
  onToggleFocusMode,
  navItems,
  onSelectChamber,
  onLaunchScryWithSeed,
  commandAnchors,
  commandVersions,
}) => {
  const { currentPalette, accentOverride, applySwatchAccent, clearAccentOverride } = useTheme();

  const [allowedSources, setAllowedSources] = useState<MimiQuerySource[]>(ALL_MIMI_QUERY_SOURCES);
  const [selectedCanonicalIds, setSelectedCanonicalIds] = useState<string[]>([]);
  const [pendingPreview, setPendingPreview] = useState<PendingPreviewAction>(null);
  const [showContractJson, setShowContractJson] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [enrichment, setEnrichment] = useState<SemanticQueryEnrichment | null>(null);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [interpretError, setInterpretError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPendingPreview(null);
      setInterpretError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingPreview) {
          setPendingPreview(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, pendingPreview]);

  // Reset semantic enrichment when query text changes materially
  useEffect(() => {
    setEnrichment(null);
    setInterpretError(null);
  }, [query]);

  const queryResult = useMemo(() => {
    if (!isOpen) return null;
    return executeMimiQuery(query, {
      uid,
      permissions: {
        ownerId: uid,
        allowedSources,
        includePrivate: true,
        allowMutation: true,
      },
      enrichment,
      limit: 24,
    });
  }, [isOpen, query, uid, allowedSources, enrichment]);

  // If the compiled query explicitly proposes an action (e.g. JSON or "apply infrared to accent"),
  // surface a non-destructive preview slip without auto-mutating state.
  useEffect(() => {
    if (!isOpen) return;
    if (!queryResult?.proposedAction) {
      setPendingPreview(null);
      return;
    }
    if (queryResult.proposedAction.type === 'apply_to_theme' && queryResult.proposedAction.swatchId) {
      const targetSwatch = queryResult.swatches.find(
        (s) => s.id === queryResult.proposedAction?.swatchId
      );
      if (targetSwatch) {
        setPendingPreview({ kind: 'apply_swatch', swatch: targetSwatch });
      }
    } else if (queryResult.proposedAction.type === 'send_to_studio') {
      const routable = queryResult.items.filter((i) => i.kind !== 'swatch').slice(0, 4);
      if (routable.length > 0) {
        setPendingPreview({ kind: 'route_studio', items: routable });
      }
    }
  }, [isOpen, queryResult]);

  if (!isOpen || !queryResult) return null;

  const trimmed = query.trim();
  const swatchItems = queryResult.items.filter((i) => i.kind === 'swatch').slice(0, trimmed ? 8 : 5);
  const referenceItems = queryResult.items.filter((i) => i.kind !== 'swatch').slice(0, trimmed ? 10 : 6);

  const filteredNavItems = navItems.filter(
    (item) =>
      !trimmed ||
      item.label.toLowerCase().includes(trimmed.toLowerCase()) ||
      item.description.toLowerCase().includes(trimmed.toLowerCase())
  );

  const focusKeywords =
    'focus view mode writing-first writing first center collapse rail hide footer distraction free';
  const focusTokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  const focusCommandMatch =
    focusTokens.length === 0 || focusTokens.every((token) => focusKeywords.includes(token));

  const toggleSourceScope = (source: MimiQuerySource) => {
    setAllowedSources((prev) => {
      if (prev.includes(source)) {
        const next = prev.filter((s) => s !== source);
        return next.length > 0 ? next : [source];
      }
      return [...prev, source];
    });
  };

  const toggleSelectItem = (canonicalId: string) => {
    setSelectedCanonicalIds((prev) =>
      prev.includes(canonicalId)
        ? prev.filter((id) => id !== canonicalId)
        : [...prev, canonicalId]
    );
  };

  const handleInterpretSemantically = async () => {
    if (!trimmed || isInterpreting) return;
    setIsInterpreting(true);
    setInterpretError(null);
    try {
      const result = await requestSemanticQueryEnrichment({
        query: trimmed,
        allowedSources,
        activePaletteName: currentPalette.name,
      });
      setEnrichment(result);
    } catch (err: any) {
      setInterpretError(
        err?.message || 'Semantic interpretation unavailable right now; showing local Concordance matches.'
      );
    } finally {
      setIsInterpreting(false);
    }
  };

  const handleConfirmPendingAction = () => {
    if (!pendingPreview) return;
    if (pendingPreview.kind === 'apply_swatch') {
      const sw = pendingPreview.swatch;
      const applied = applySwatchAccent({
        id: sw.id,
        name: sw.name,
        hex: sw.hex,
        family: sw.family,
        source: sw.source,
      });
      if (applied) {
        setStatusMessage(
          `Applied ${sw.name} (${sw.hex}) as active theme accent · Provenance recorded (${sw.id}).`
        );
      }
      setPendingPreview(null);
      return;
    }

    if (pendingPreview.kind === 'route_studio') {
      const payload = buildStudioRoutePayloadFromQueryItems(
        uid,
        pendingPreview.items,
        trimmed || 'Cross-chamber retrieval'
      );
      dispatchQueryRouteToStudio(payload);
      setSelectedCanonicalIds([]);
      setPendingPreview(null);
      onQueryChange('');
      onSelectChamber('studio');
      onClose();
    }
  };

  const selectedItems = referenceItems.filter((item) =>
    selectedCanonicalIds.includes(item.canonicalId)
  );

  const intentLabel = queryResult.compiledQuery.intent.replace(/_/g, ' ');
  const activeFilterBits = [
    queryResult.compiledQuery.filters.colorFamily
      ? `family:${queryResult.compiledQuery.filters.colorFamily}`
      : null,
    queryResult.compiledQuery.filters.material
      ? `material:${queryResult.compiledQuery.filters.material}`
      : null,
    queryResult.compiledQuery.filters.hex ? `hex:${queryResult.compiledQuery.filters.hex}` : null,
  ].filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mimi Query Intelligence"
      data-testid="mimi-query-modal"
      className="fixed inset-0 z-100 bg-[rgba(15,15,14,0.55)] backdrop-blur-[8px] flex items-start justify-center pt-10 sm:pt-16 px-3 sm:px-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[680px] max-h-[86dvh] flex flex-col overflow-hidden bg-[#F7F6F3] dark:bg-[#141413] text-[#141413] dark:text-[#F7F6F3] rounded-[26px] border border-[rgba(20,20,19,0.14)] dark:border-white/15 shadow-2xl animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Query Bar Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[rgba(20,20,19,0.10)] dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <MimiWordmark
                height={20}
                title={null}
                className="text-[#141413] dark:text-[#F7F6F3] shrink-0"
              />
              <span
                className="h-3.5 w-px bg-[rgba(20,20,19,0.14)] dark:bg-white/15 shrink-0"
                aria-hidden="true"
              />
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90] whitespace-nowrap">
                Query Intelligence<span className="hidden sm:inline"> · v1</span>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="mimi-query-toggle-json"
                onClick={() => setShowContractJson((prev) => !prev)}
                className={`px-2.5 py-1 rounded-full font-mono text-[9.5px] uppercase tracking-[0.12em] border transition-colors cursor-pointer whitespace-nowrap ${
                  showContractJson
                    ? 'bg-[#141413] text-[#F7F6F3] border-[#141413] dark:bg-[#F7F6F3] dark:text-[#141413]'
                    : 'border-[rgba(20,20,19,0.14)] dark:border-white/15 text-[#6E6B64] dark:text-[#9E9A90] hover:text-[#141413] dark:hover:text-[#F7F6F3]'
                }`}
              >
                {showContractJson ? 'Hide JSON' : 'Query JSON'}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Query Bar"
                className="w-[28px] h-[28px] rounded-full border border-[rgba(20,20,19,0.14)] dark:border-white/15 flex items-center justify-center text-[#6E6B64] dark:text-[#9E9A90] hover:text-[#141413] dark:hover:text-[#F7F6F3] transition-colors cursor-pointer shrink-0"
              >
                <X size={12} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Primary Query Input */}
          <div className="flex items-center gap-2.5 pt-1">
            <Search size={16} className="text-[var(--color-accent)] shrink-0" />
            <input
              type="text"
              autoFocus
              data-testid="mimi-query-input"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  if (pendingPreview) {
                    e.preventDefault();
                    handleConfirmPendingAction();
                    return;
                  }
                  if (focusCommandMatch && trimmed.toLowerCase().includes('focus')) {
                    onToggleFocusMode();
                    onQueryChange('');
                    onClose();
                  } else if (swatchItems.length === 1 && trimmed.length > 0 && swatchItems[0].swatch) {
                    setPendingPreview({ kind: 'apply_swatch', swatch: swatchItems[0].swatch });
                  } else if (filteredNavItems.length === 1 && swatchItems.length === 0 && referenceItems.length === 0) {
                    onSelectChamber(filteredNavItems[0].id);
                    onQueryChange('');
                    onClose();
                  }
                }
              }}
              placeholder="Search swatches, Pocket, Wardrobe, or paste a JSON query…"
              className="flex-1 min-w-0 bg-transparent font-serif italic text-[20px] sm:text-[22px] text-[#141413] dark:text-[#F7F6F3] placeholder:text-[#6E6B64]/65 dark:placeholder:text-[#9E9A90]/60 outline-none"
            />
            {trimmed && (
              <button
                type="button"
                data-testid="mimi-query-interpret-btn"
                onClick={() => void handleInterpretSemantically()}
                disabled={isInterpreting}
                title="Interpret open-ended aesthetic language with Gemini"
                className="h-[34px] px-3 rounded-full border border-[rgba(20,20,19,0.16)] dark:border-white/15 bg-white/80 dark:bg-white/5 hover:border-[#141413] dark:hover:border-white/40 text-[#141413] dark:text-[#F7F6F3] font-mono text-[9.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {isInterpreting ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <Sparkles size={11} />
                )}
                <span>Interpret</span>
              </button>
            )}
          </div>

          {/* Unboxed Compiled Query Metadata & Concordance Scope Controls */}
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.13em] text-[#6E6B64] dark:text-[#9E9A90]">
              <span>Type: {queryResult.compiledQuery.queryType}</span>
              <span aria-hidden="true">·</span>
              <span>Intent: {intentLabel}</span>
              {activeFilterBits.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeFilterBits.join(' · ')}</span>
                </>
              )}
              {queryResult.blockedSources.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 dark:text-amber-400">
                    Concordance blocked:{' '}
                    {queryResult.blockedSources.map((s) => MIMI_QUERY_SOURCE_LABELS[s]).join(', ')}
                  </span>
                </>
              )}
            </div>

            {/* Concordance Chamber Scope Filter Bar (Interactive Buttons) */}
            <div
              role="group"
              aria-label="Authorized chamber scope"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
            >
              {ALL_MIMI_QUERY_SOURCES.map((src) => {
                const active = allowedSources.includes(src);
                return (
                  <button
                    key={src}
                    type="button"
                    data-testid={`query-scope-${src}`}
                    aria-pressed={active}
                    onClick={() => toggleSourceScope(src)}
                    className={`h-[28px] px-2.5 rounded-lg font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#141413] text-[#F7F6F3] dark:bg-[#F7F6F3] dark:text-[#141413]'
                        : 'border border-[rgba(20,20,19,0.14)] dark:border-white/15 text-[#6E6B64] dark:text-[#9E9A90] hover:text-[#141413] dark:hover:text-[#F7F6F3]'
                    }`}
                  >
                    {MIMI_QUERY_SOURCE_LABELS[src]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Compiled JSON Contract Inspector */}
          {showContractJson && (
            <pre
              data-testid="mimi-query-json-inspector"
              className="p-3 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] border border-[rgba(20,20,19,0.10)] dark:border-white/10 font-mono text-[10px] leading-relaxed text-[#141413] dark:text-[#F7F6F3] overflow-x-auto max-h-40"
            >
              {JSON.stringify(queryResult.compiledQuery, null, 2)}
            </pre>
          )}
        </div>

        {/* Scrollable Results Canvas */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
          {/* Active Status Feedback or Semantic Interpretation Summary */}
          {statusMessage && (
            <div
              role="status"
              data-testid="mimi-query-status"
              className="px-3.5 py-2.5 rounded-2xl border border-[rgba(20,20,19,0.12)] dark:border-white/15 bg-white/80 dark:bg-white/5 flex items-center justify-between gap-2 font-mono text-[10px] text-[#141413] dark:text-[#F7F6F3]"
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                className="text-[#6E6B64] hover:text-[#141413] dark:hover:text-[#F7F6F3] cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {queryResult.interpretationSummary && (
            <div className="pb-3 border-b border-[rgba(20,20,19,0.10)] dark:border-white/10">
              <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90]">
                Semantic Interpretation
              </span>
              <p className="font-serif italic text-[15px] text-[#141413] dark:text-[#F7F6F3] mt-1 leading-relaxed">
                {queryResult.interpretationSummary}
              </p>
            </div>
          )}

          {interpretError && (
            <p className="font-mono text-[10px] text-amber-700 dark:text-amber-400">
              {interpretError}
            </p>
          )}

          {/* Active Theme Accent Provenance Banner */}
          {accentOverride && (
            <div
              data-testid="mimi-query-active-provenance"
              className="flex items-center justify-between gap-3 py-2.5 px-3.5 rounded-2xl border border-[rgba(20,20,19,0.12)] dark:border-white/15 bg-white/70 dark:bg-white/[0.04]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: accentOverride.hex }}
                />
                <span className="font-mono text-[10px] text-[#57544E] dark:text-[#B5B0A6] truncate">
                  <span className="hidden sm:inline">Active accent supplied by </span>
                  <span className="sm:hidden">Accent: </span>
                  <strong className="text-[#141413] dark:text-[#F7F6F3]">{accentOverride.swatchName}</strong>
                  <span className="hidden sm:inline"> · {accentOverride.swatchId}</span> ({accentOverride.hex})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearAccentOverride();
                  setStatusMessage(`Reset active accent to ${currentPalette.name} default.`);
                }}
                className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#6E6B64] hover:text-[#141413] dark:hover:text-[#F7F6F3] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw size={10} />
                <span>Reset</span>
              </button>
            </div>
          )}

          {/* Suggested Example Queries when empty */}
          {!trimmed && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[10px] text-[#6E6B64] dark:text-[#9E9A90]">
              <span className="uppercase tracking-[0.14em]">Try:</span>
              {EXAMPLE_QUERIES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => onQueryChange(example)}
                  className="text-left hover:text-[#141413] dark:hover:text-[#F7F6F3] underline underline-offset-4 decoration-[rgba(20,20,19,0.2)] dark:decoration-white/20 cursor-pointer truncate max-w-[260px]"
                >
                  {example}
                </button>
              ))}
            </div>
          )}

          {/* 1. Addressable Tailor & Palette Swatches */}
          {swatchItems.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90]">
                  Addressable Swatches · Tailor &amp; Palettes ({swatchItems.length})
                </span>
              </div>
              <div className="divide-y divide-[rgba(20,20,19,0.08)] dark:divide-white/10">
                {swatchItems.map((item) => {
                  const sw = item.swatch!;
                  const isActiveAccent = accentOverride?.swatchId === sw.id;
                  return (
                    <div
                      key={item.id}
                      data-testid={`query-swatch-row-${sw.id}`}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-7 h-7 rounded-full border border-black/20 shrink-0 shadow-2xs"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-serif italic text-[17px] text-[#141413] dark:text-[#F7F6F3] truncate">
                              {sw.name}
                            </span>
                            {isActiveAccent && (
                              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--color-accent)]">
                                Active Accent
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-[9.5px] text-[#6E6B64] dark:text-[#9E9A90] tabular-nums truncate">
                            {sw.id} · {sw.hex} · {sw.family} · {sw.roleLabel || sw.source}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`query-swatch-preview-${sw.id}`}
                        onClick={() => setPendingPreview({ kind: 'apply_swatch', swatch: sw })}
                        className="h-[34px] px-3.5 rounded-full border border-[rgba(20,20,19,0.16)] dark:border-white/15 hover:bg-[#141413] hover:text-[#F7F6F3] dark:hover:bg-[#F7F6F3] dark:hover:text-[#141413] font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Preview Accent
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2. Pocket, Open Desk & Cross-Chamber References */}
          {referenceItems.length > 0 && (
            <section className="space-y-2 pt-2 border-t border-[rgba(20,20,19,0.10)] dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90]">
                  Authorized References · Cross-Chamber ({referenceItems.length})
                </span>
                {selectedItems.length > 0 && (
                  <button
                    type="button"
                    data-testid="query-preview-route-studio-btn"
                    onClick={() => setPendingPreview({ kind: 'route_studio', items: selectedItems })}
                    className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#141413] dark:text-[#F7F6F3] underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Preview Studio Route ({selectedItems.length}) →
                  </button>
                )}
              </div>

              <div className="divide-y divide-[rgba(20,20,19,0.08)] dark:divide-white/10">
                {referenceItems.map((item) => {
                  const isSelected = selectedCanonicalIds.includes(item.canonicalId);
                  return (
                    <div
                      key={item.id}
                      data-testid="query-reference-row"
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSelectItem(item.canonicalId)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                      >
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[#141413] border-[#141413] text-[#F7F6F3] dark:bg-[#F7F6F3] dark:border-[#F7F6F3] dark:text-[#141413]'
                              : 'border-[rgba(20,20,19,0.22)] dark:border-white/25 text-transparent group-hover:border-[#141413]'
                          }`}
                        >
                          <Check size={11} />
                        </span>
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover border border-[rgba(20,20,19,0.12)] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-serif italic text-[16px] text-[#141413] dark:text-[#F7F6F3] truncate">
                            {item.title}
                          </div>
                          <div className="font-mono text-[9.5px] text-[#6E6B64] dark:text-[#9E9A90] truncate">
                            {item.provenanceLabel} · {item.relevanceReason}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPendingPreview({ kind: 'route_studio', items: [item] })}
                        className="h-[32px] px-3 rounded-full border border-[rgba(20,20,19,0.14)] dark:border-white/15 hover:border-[#141413] dark:hover:border-white/40 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#57544E] dark:text-[#B5B0A6] hover:text-[#141413] dark:hover:text-[#F7F6F3] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        To Studio
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Empty Reference Notice when searching */}
          {trimmed && swatchItems.length === 0 && referenceItems.length === 0 && filteredNavItems.length === 0 && (
            <div className="py-6 text-center space-y-1.5">
              <p className="font-serif italic text-[18px] text-[#141413] dark:text-[#F7F6F3]">
                No matches in your authorized chambers.
              </p>
              <p className="font-mono text-[10px] text-[#6E6B64] dark:text-[#9E9A90]">
                Try broadening chamber scope above or click Interpret to expand aesthetic terms.
              </p>
            </div>
          )}

          {/* 3. Workspace Modes & Editorial Chambers (preserves ⌘K navigation) */}
          {(focusCommandMatch || filteredNavItems.length > 0) && (
            <section className="space-y-2.5 pt-3 border-t border-[rgba(20,20,19,0.10)] dark:border-white/10">
              <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90]">
                Chambers &amp; Desk Modes
              </span>

              {focusCommandMatch && (
                <button
                  type="button"
                  data-testid="command-focus-mode-btn"
                  onClick={() => {
                    onToggleFocusMode();
                    onQueryChange('');
                    onClose();
                  }}
                  className="w-full py-2.5 px-3.5 rounded-2xl border border-[rgba(20,20,19,0.12)] dark:border-white/15 hover:border-[#141413] dark:hover:border-white/40 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#141413] dark:text-[#F7F6F3] block">
                      {isFocusMode ? 'Exit Focus View Mode' : 'Enter Focus View Mode'} · ⌘⇧F
                    </span>
                    <span className="font-serif italic text-[13.5px] text-[#6E6B64] dark:text-[#9E9A90]">
                      Center the active chamber for writing-first clarity.
                    </span>
                  </div>
                  <ArrowRight size={13} className="shrink-0 opacity-60" />
                </button>
              )}

              {filteredNavItems.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-2">
                  {filteredNavItems.slice(0, trimmed ? 6 : 8).map((item) => {
                    const active = viewMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectChamber(item.id);
                          onQueryChange('');
                          onClose();
                        }}
                        className={`px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#141413] dark:border-[#F7F6F3] bg-white/80 dark:bg-white/[0.06]'
                            : 'border-[rgba(20,20,19,0.10)] dark:border-white/10 hover:border-[rgba(20,20,19,0.3)] dark:hover:border-white/30'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#141413] dark:text-[#F7F6F3] truncate">
                            {item.label}
                          </span>
                          <span className="block font-serif italic text-[13px] text-[#6E6B64] dark:text-[#9E9A90] truncate">
                            {item.description}
                          </span>
                        </div>
                        <ArrowRight size={12} className="shrink-0 opacity-50" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Semantic Anchors & Style Versions when idle */}
          {!trimmed && (commandAnchors.length > 0 || commandVersions.length > 0) && (
            <section className="pt-3 border-t border-[rgba(20,20,19,0.10)] dark:border-white/10 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] text-[#6E6B64] dark:text-[#9E9A90]">
              {commandAnchors.map((anc) => (
                <button
                  key={anc.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onLaunchScryWithSeed(anc.label);
                  }}
                  className="inline-flex items-center gap-1 hover:text-[#141413] dark:hover:text-[#F7F6F3] cursor-pointer"
                >
                  <Compass size={11} />
                  <span className="font-serif italic text-[14px]">{anc.label}</span>
                </button>
              ))}
              {commandVersions.map((ver) => (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => {
                    onSelectChamber('tailor');
                    onClose();
                  }}
                  className="hover:text-[#141413] dark:hover:text-[#F7F6F3] cursor-pointer uppercase tracking-[0.12em]"
                >
                  V{ver.versionNumber} · {ver.label}
                </button>
              ))}
            </section>
          )}
        </div>

        {/* One-Click Preview Slip (Confirmation Gate for Mutating Actions) */}
        {pendingPreview && (
          <div
            data-testid="mimi-query-preview-slip"
            className="px-5 sm:px-6 py-4 border-t border-[rgba(20,20,19,0.14)] dark:border-white/15 bg-white/95 dark:bg-[#1B1A18] space-y-3"
          >
            {pendingPreview.kind === 'apply_swatch' ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-full border border-black/20 shrink-0 shadow-xs"
                      style={{ backgroundColor: pendingPreview.swatch.hex }}
                    />
                    <div className="min-w-0">
                      <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90]">
                        Action Preview · Apply Swatch to Theme Accent
                      </span>
                      <p className="font-serif italic text-[18px] text-[#141413] dark:text-[#F7F6F3] leading-snug">
                        {pendingPreview.swatch.name} ({pendingPreview.swatch.hex})
                      </p>
                      <span className="block font-mono text-[9.5px] text-[#6E6B64] dark:text-[#9E9A90]">
                        ID: {pendingPreview.swatch.id} · Family: {pendingPreview.swatch.family} · Provenance recorded in active theme
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingPreview(null)}
                    className="h-[40px] px-4 rounded-full border border-[rgba(20,20,19,0.14)] dark:border-white/15 font-mono text-[10px] uppercase tracking-[0.13em] text-[#6E6B64] dark:text-[#9E9A90] hover:text-[#141413] dark:hover:text-[#F7F6F3] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="mimi-query-confirm-action-btn"
                    onClick={handleConfirmPendingAction}
                    className="h-[40px] px-5 rounded-full bg-[#141413] dark:bg-[#F7F6F3] text-[#F7F6F3] dark:text-[#141413] hover:opacity-90 font-mono text-[10px] font-medium uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                  >
                    Confirm &amp; Apply Accent →
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6B64] dark:text-[#9E9A90]">
                    Action Preview · Route {pendingPreview.items.length} Reference
                    {pendingPreview.items.length === 1 ? '' : 's'} to Studio
                  </span>
                  <p className="font-serif italic text-[16px] text-[#141413] dark:text-[#F7F6F3]">
                    {pendingPreview.items.map((i) => i.title).join(', ')}
                  </p>
                  <span className="block font-mono text-[9.5px] text-[#6E6B64] dark:text-[#9E9A90]">
                    Concordance authorized · Canonical IDs preserved:{' '}
                    {pendingPreview.items.map((i) => i.canonicalId).slice(0, 3).join(', ')}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingPreview(null)}
                    className="h-[40px] px-4 rounded-full border border-[rgba(20,20,19,0.14)] dark:border-white/15 font-mono text-[10px] uppercase tracking-[0.13em] text-[#6E6B64] dark:text-[#9E9A90] hover:text-[#141413] dark:hover:text-[#F7F6F3] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="mimi-query-confirm-action-btn"
                    onClick={handleConfirmPendingAction}
                    className="h-[40px] px-5 rounded-full bg-[#141413] dark:bg-[#F7F6F3] text-[#F7F6F3] dark:text-[#141413] hover:opacity-90 font-mono text-[10px] font-medium uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
                  >
                    Confirm &amp; Route to Studio →
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
