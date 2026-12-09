import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FileText,
  GitBranch,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ArchivistOracleTurn,
  AttractionCuriositySynthesis,
  ZineMetadata,
} from '../types';
import {
  buildArchivistOracleContextSnapshot,
  buildContinuumPromptFromSynthesis,
  formatSynthesisAsJson,
} from '../utils/archivistOracleContext';
import {
  runArchivistOracleDialogue,
  synthesizeArchivistOracleVectors,
} from '../services/geminiService';

interface ArchivistOracleModalProps {
  isOpen: boolean;
  onClose: () => void;
  metadata: ZineMetadata;
  activeReaderTab?: string | number;
  onSaveSynthesisToEdition: (synthesis: AttractionCuriositySynthesis) => void;
  onFeedToContinuum?: (continuumPrompt: string, synthesis: AttractionCuriositySynthesis) => void;
}

const DEFAULT_STARTER_NUDGES = [
  'Challenge what I am safely anchored to here',
  'Where is the Unique Contrast on this page?',
  'Interrogate the tension between form and material',
];

export const ArchivistOracleModal: React.FC<ArchivistOracleModalProps> = ({
  isOpen,
  onClose,
  metadata,
  activeReaderTab,
  onSaveSynthesisToEdition,
  onFeedToContinuum,
}) => {
  const [activeView, setActiveView] = useState<'dialogue' | 'vectors'>('dialogue');
  const [vectorFormat, setVectorFormat] = useState<'summary' | 'json'>('summary');
  const [turns, setTurns] = useState<ArchivistOracleTurn[]>([]);
  const [userInvitation, setUserInvitation] = useState<string>('');
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>(DEFAULT_STARTER_NUDGES);
  const [inputText, setInputText] = useState('');
  const [addressTo, setAddressTo] = useState<'both' | 'archivist' | 'oracle'>('both');
  const [isResponding, setIsResponding] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showLoadedMaterials, setShowLoadedMaterials] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [savedSynthesisId, setSavedSynthesisId] = useState<string | null>(null);

  const savedSyntheses = useMemo(
    () =>
      Array.isArray(metadata.content.archivistOracleSyntheses)
        ? metadata.content.archivistOracleSyntheses
        : [],
    [metadata.content.archivistOracleSyntheses]
  );

  const [currentSynthesis, setCurrentSynthesis] = useState<AttractionCuriositySynthesis | null>(
    () => savedSyntheses[0] || null
  );

  const pageContext = useMemo(
    () => buildArchivistOracleContextSnapshot(metadata, activeReaderTab),
    [metadata, activeReaderTab]
  );

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const hasAutoOpenedRef = useRef<string | null>(null);

  // Sync latest saved synthesis if edition switches
  useEffect(() => {
    if (savedSyntheses[0] && (!currentSynthesis || currentSynthesis.zineId !== metadata.id)) {
      setCurrentSynthesis(savedSyntheses[0]);
    }
  }, [metadata.id, savedSyntheses, currentSynthesis]);

  // Reset transcript when switching to a different zine
  useEffect(() => {
    setTurns([]);
    setUserInvitation('');
    setSuggestedReplies(DEFAULT_STARTER_NUDGES);
    setErrorMsg(null);
    hasAutoOpenedRef.current = null;
  }, [metadata.id]);

  // Auto-open with a grounded 2-voice opening reading of the currently loaded page materials
  useEffect(() => {
    if (!isOpen) return;
    if (turns.length > 0 || isResponding) return;
    if (hasAutoOpenedRef.current === `${metadata.id}:${pageContext.activeSectionLabel}`) return;
    hasAutoOpenedRef.current = `${metadata.id}:${pageContext.activeSectionLabel}`;
    void triggerDialogueTurn('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, metadata.id, pageContext.activeSectionLabel]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, isResponding]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const triggerDialogueTurn = async (promptText: string) => {
    const trimmed = promptText.trim();
    setErrorMsg(null);
    setIsResponding(true);

    const nextHistoryBase = [...turns];
    if (trimmed) {
      const userTurn: ArchivistOracleTurn = {
        id: `u-${Date.now().toString(36)}`,
        speaker: 'user',
        text: trimmed,
        createdAt: Date.now(),
      };
      nextHistoryBase.push(userTurn);
      setTurns(nextHistoryBase);
      setInputText('');
    }

    try {
      const result = await runArchivistOracleDialogue({
        pageContext,
        history: nextHistoryBase.map((t) => ({ speaker: t.speaker, text: t.text })),
        userPrompt: trimmed || undefined,
        addressTo,
      });

      const now = Date.now();
      const appended: ArchivistOracleTurn[] = [];
      if (result.archivistReply) {
        appended.push({
          id: `a-${now.toString(36)}`,
          speaker: 'archivist',
          text: result.archivistReply,
          referencedMaterials: result.referencedMaterials,
          createdAt: now,
        });
      }
      if (result.oracleReply) {
        appended.push({
          id: `o-${(now + 1).toString(36)}`,
          speaker: 'oracle',
          text: result.oracleReply,
          referencedMaterials: result.referencedMaterials,
          createdAt: now + 1,
        });
      }

      setTurns((prev) => [...prev, ...appended]);
      setUserInvitation(result.userInvitation);
      if (result.suggestedReplies.length > 0) {
        setSuggestedReplies(result.suggestedReplies);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach The Archivist & The Oracle right now.');
    } finally {
      setIsResponding(false);
    }
  };

  const handleSynthesizeVectors = async () => {
    setErrorMsg(null);
    setIsSynthesizing(true);
    try {
      const synthesis = await synthesizeArchivistOracleVectors({
        pageContext,
        history: turns.map((t) => ({ speaker: t.speaker, text: t.text })),
      });
      setCurrentSynthesis(synthesis);
      setActiveView('vectors');
      setVectorFormat('summary');
      setSavedSynthesisId(null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not synthesize attraction vectors.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleCopyJson = async () => {
    if (!currentSynthesis) return;
    try {
      await navigator.clipboard.writeText(formatSynthesisAsJson(currentSynthesis));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setErrorMsg('Clipboard access unavailable in this browser context.');
    }
  };

  const handleSaveToEdition = () => {
    if (!currentSynthesis) return;
    onSaveSynthesisToEdition(currentSynthesis);
    setSavedSynthesisId(currentSynthesis.id);
  };

  const handleLaunchContinuum = (customSeed?: string) => {
    if (!currentSynthesis) return;
    onSaveSynthesisToEdition(currentSynthesis);
    setSavedSynthesisId(currentSynthesis.id);
    if (onFeedToContinuum) {
      const prompt = customSeed
        ? `${buildContinuumPromptFromSynthesis(currentSynthesis, metadata.title)}\n\nFocused Curiosity Thread: ${customSeed}`
        : buildContinuumPromptFromSynthesis(currentSynthesis, metadata.title);
      onFeedToContinuum(prompt, currentSynthesis);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="The Archivist & The Oracle Dialogue"
      data-testid="archivist-oracle-modal"
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl h-[90vh] sm:h-[82vh] max-h-[780px] flex flex-col border border-nous-border bg-[#FAF8F5] dark:bg-[#141413] text-[#141413] dark:text-[#F4F0E8] shadow-2xl overflow-hidden">
        {/* Top Institutional Masthead */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-nous-border flex items-center justify-between gap-3 shrink-0 bg-white/75 dark:bg-zinc-950/70">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
              <span>Dual-Persona Salon</span>
              <span>·</span>
              <span className="truncate">{pageContext.activeSectionLabel}</span>
            </div>
            <h2 className="font-serif italic text-xl sm:text-2xl leading-tight tracking-tight truncate mt-0.5">
              The Archivist <span className="text-[#5C3A52] dark:text-[#C59BB8]">&amp;</span> The Oracle
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Salon mode"
              className="inline-flex border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'dialogue'}
                onClick={() => setActiveView('dialogue')}
                className={`px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${
                  activeView === 'dialogue'
                    ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Dialogue
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'vectors'}
                data-testid="ao-tab-vectors"
                onClick={() => setActiveView('vectors')}
                className={`px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                  activeView === 'vectors'
                    ? 'bg-[#5C3A52] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>Continuum</span>
                {currentSynthesis && <Check size={10} />}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Archivist & Oracle Salon"
              className="w-8 h-8 inline-flex items-center justify-center border border-nous-border hover:border-nous-text text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </header>

        {/* Grounded Page Material Strip */}
        <div className="border-b border-nous-border bg-[#F4F0E8]/70 dark:bg-zinc-900/60 px-4 sm:px-6 py-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle min-w-0">
              <span className="font-semibold text-nous-text">Reading</span>
              {pageContext.loadedSummaryChips.map((chip, i) => (
                <React.Fragment key={chip}>
                  {i > 0 && <span>·</span>}
                  <span>{chip}</span>
                </React.Fragment>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowLoadedMaterials((prev) => !prev)}
              className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{showLoadedMaterials ? 'Hide Material' : 'Inspect'}</span>
              {showLoadedMaterials ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
          </div>

          {showLoadedMaterials && (
            <div className="mt-2.5 pt-2.5 border-t border-nous-border/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  Active Focus · {pageContext.activePlate?.label || pageContext.activeSectionLabel}
                </span>
                <p className="font-serif italic text-sm text-nous-text">
                  {pageContext.activePlate?.headline || pageContext.title}
                </p>
                {pageContext.oracularMirror && (
                  <p className="text-[11px] text-nous-subtle leading-relaxed">
                    {pageContext.oracularMirror}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  Loaded Signals ({pageContext.semioticTouchpoints.length + pageContext.materialCues.length})
                </span>
                <p className="font-mono text-[10px] text-nous-text/80 leading-relaxed">
                  {[
                    ...pageContext.semioticTouchpoints.map((s) => s.title),
                    ...pageContext.materialCues,
                  ]
                    .slice(0, 6)
                    .join(' · ') || 'Edition prose, plate headlines & image prompts'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="px-4 sm:px-6 py-2.5 border-b border-red-400/40 bg-red-50/90 dark:bg-red-950/40 text-red-800 dark:text-red-200 font-mono text-[10.5px] flex items-center justify-between gap-3 shrink-0"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* VIEW 1: LIVE DUAL-PERSONA DIALOGUE */}
        {activeView === 'dialogue' ? (
          <>
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5"
            >
              {turns.length === 0 && isResponding && (
                <div className="py-12 text-center space-y-3">
                  <Loader2 size={18} className="animate-spin mx-auto text-[#5C3A52]" />
                  <p className="font-serif italic text-base text-nous-subtle">
                    The Archivist is auditing the plates; The Oracle is scanning for the breaking point…
                  </p>
                </div>
              )}

              {turns.map((turn) => {
                if (turn.speaker === 'user') {
                  return (
                    <div key={turn.id} className="flex justify-end">
                      <div className="max-w-[85%] border-r-2 border-[#8B1E24] bg-white/80 dark:bg-zinc-900/80 px-4 py-3 text-right space-y-1">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#8B1E24] dark:text-red-400 font-semibold">
                          You · Author Interjection
                        </span>
                        <p className="font-sans text-[13.5px] leading-relaxed text-nous-text">
                          {turn.text}
                        </p>
                      </div>
                    </div>
                  );
                }

                const isArchivist = turn.speaker === 'archivist';
                return (
                  <article
                    key={turn.id}
                    className={`pl-4 py-1 space-y-1.5 ${
                      isArchivist
                        ? 'border-l-2 border-[#141413]/75 dark:border-[#E7E3DC]/70'
                        : 'border-l-2 border-[#5C3A52]'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      {isArchivist ? (
                        <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.2em] text-nous-text">
                          The Archivist · Structural Evidence
                        </span>
                      ) : (
                        <span className="font-serif italic text-sm font-semibold text-[#5C3A52] dark:text-[#D5AECA]">
                          The Oracle · Unique Contrast
                        </span>
                      )}
                    </div>

                    <p
                      className={
                        isArchivist
                          ? 'font-sans text-[13.5px] leading-relaxed text-nous-text/95'
                          : 'font-serif text-[16px] leading-relaxed text-nous-text'
                      }
                    >
                      {turn.text}
                    </p>

                    {!isArchivist &&
                      Array.isArray(turn.referencedMaterials) &&
                      turn.referencedMaterials.length > 0 && (
                        <div className="pt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                          Cited · {turn.referencedMaterials.join(' · ')}
                        </div>
                      )}
                  </article>
                );
              })}

              {isResponding && turns.length > 0 && (
                <div className="pl-4 border-l-2 border-nous-border py-2 flex items-center gap-2 text-nous-subtle font-mono text-[10px] uppercase tracking-[0.16em]">
                  <Loader2 size={12} className="animate-spin" />
                  <span>Weighing loaded edition materials…</span>
                </div>
              )}

              {/* Direct User Invitation from the Salon */}
              {!isResponding && userInvitation && (
                <div className="border border-nous-border bg-white/85 dark:bg-zinc-900/75 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#5C3A52] dark:text-[#D5AECA] font-semibold">
                      Open Floor · Your Turn
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleSynthesizeVectors()}
                      disabled={isSynthesizing}
                      data-testid="ao-extract-vectors-inline-btn"
                      className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#8B1E24] dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    >
                      {isSynthesizing ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <GitBranch size={11} />
                      )}
                      <span>Extract Continuum JSON</span>
                    </button>
                  </div>
                  <p className="font-serif italic text-[16px] leading-snug text-nous-text">
                    “{userInvitation}”
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {suggestedReplies.slice(0, 3).map((reply) => (
                      <button
                        key={reply}
                        type="button"
                        onClick={() => void triggerDialogueTurn(reply)}
                        className="px-2.5 py-1.5 border border-nous-border hover:border-[#5C3A52] bg-[#FAF8F5] dark:bg-zinc-950 font-mono text-[9.5px] text-nous-text hover:text-[#5C3A52] dark:hover:text-[#D5AECA] transition-colors cursor-pointer text-left"
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Composer Footer */}
            <footer className="border-t border-nous-border bg-white/85 dark:bg-zinc-950/85 px-4 sm:px-6 py-3 space-y-2.5 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.16em] text-nous-subtle">
                  <span>Address:</span>
                  {(['both', 'archivist', 'oracle'] as const).map((target) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setAddressTo(target)}
                      className={`px-2 py-0.5 border transition-colors cursor-pointer ${
                        addressTo === target
                          ? 'border-[#141413] bg-[#141413] text-[#FAF8F5] dark:border-[#F4F0E8] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                          : 'border-transparent hover:border-nous-border text-nous-subtle'
                      }`}
                    >
                      {target}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="ao-synthesize-btn"
                  onClick={() => void handleSynthesizeVectors()}
                  disabled={isSynthesizing || isResponding}
                  className="px-3 py-1.5 bg-[#5C3A52] hover:bg-[#724966] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {isSynthesizing ? (
                    <Loader2 size={11} className="animate-spin" />
                  ) : (
                    <Sparkles size={11} />
                  )}
                  <span>
                    {isSynthesizing ? 'Synthesizing…' : 'Synthesize for Continuum'}
                  </span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!inputText.trim() || isResponding) return;
                  void triggerDialogueTurn(inputText);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isResponding}
                  placeholder="Step into the debate — question a motif, push back, or name what pulls you…"
                  className="flex-1 min-w-0 px-3 py-2.5 border border-nous-border bg-[#FAF8F5] dark:bg-zinc-900 font-sans text-sm text-nous-text placeholder:text-nous-subtle focus:outline-none focus:border-[#5C3A52]"
                />
                <button
                  type="submit"
                  disabled={isResponding || !inputText.trim()}
                  aria-label="Send message to Archivist and Oracle"
                  className="px-4 py-2.5 bg-[#141413] dark:bg-[#F4F0E8] text-[#FAF8F5] dark:text-[#141413] hover:opacity-90 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
                >
                  <Send size={12} />
                  <span className="hidden sm:inline">Reply</span>
                </button>
              </form>
            </footer>
          </>
        ) : (
          /* VIEW 2: ATTRACTION & CURIOSITY VECTORS -> CONTINUUM */
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
              {!currentSynthesis ? (
                <div className="py-14 text-center max-w-md mx-auto space-y-4">
                  <p className="font-serif italic text-xl text-nous-text">
                    No Continuum vector packet extracted yet.
                  </p>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    Synthesize the loaded edition materials and your dialogue with The Archivist &amp; The Oracle into structured attraction vectors, curiosity points, and a Continuum JSON packet.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSynthesizeVectors()}
                    disabled={isSynthesizing}
                    className="px-5 py-2.5 bg-[#5C3A52] hover:bg-[#724966] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSynthesizing ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>{isSynthesizing ? 'Synthesizing Vectors…' : 'Generate Vector Packet'}</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Format Toggle + Regenerate */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nous-border">
                    <div className="inline-flex border border-nous-border bg-white/80 dark:bg-zinc-900 p-0.5">
                      <button
                        type="button"
                        onClick={() => setVectorFormat('summary')}
                        className={`px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1 cursor-pointer ${
                          vectorFormat === 'summary'
                            ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        <FileText size={11} />
                        <span>Summary</span>
                      </button>
                      <button
                        type="button"
                        data-testid="ao-vector-json-toggle"
                        onClick={() => setVectorFormat('json')}
                        className={`px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1 cursor-pointer ${
                          vectorFormat === 'json'
                            ? 'bg-[#141413] text-[#FAF8F5] dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                            : 'text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        <Code2 size={11} />
                        <span>JSON</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyJson()}
                        className="px-2.5 py-1 border border-nous-border hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedJson ? <Check size={11} className="text-[#0D7A53]" /> : <Copy size={11} />}
                        <span>{copiedJson ? 'Copied JSON' : 'Copy JSON'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSynthesizeVectors()}
                        disabled={isSynthesizing}
                        className="px-2.5 py-1 border border-nous-border hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw size={11} className={isSynthesizing ? 'animate-spin' : ''} />
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>

                  {vectorFormat === 'json' ? (
                    <pre
                      data-testid="ao-synthesis-json-preview"
                      className="p-4 border border-nous-border bg-[#141413] text-[#F4F0E8] font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre-wrap break-words"
                    >
                      {formatSynthesisAsJson(currentSynthesis)}
                    </pre>
                  ) : (
                    <div className="space-y-5">
                      {/* Core Tension & Summary */}
                      <section className="space-y-2">
                        <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-[#8B1E24] dark:text-red-400 font-semibold">
                          Core Aesthetic Tension
                        </span>
                        <h3 className="font-serif italic text-2xl leading-snug text-nous-text">
                          {currentSynthesis.aestheticTension}
                        </h3>
                        <p className="font-sans text-[13px] leading-relaxed text-nous-text/90">
                          {currentSynthesis.summary}
                        </p>
                      </section>

                      {/* Archivist Anchor vs Oracle Trajectory */}
                      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-nous-border">
                        <div className="border border-nous-border bg-white/70 dark:bg-zinc-900/60 p-3.5 space-y-1">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle font-semibold">
                            Archivist Anchor
                          </span>
                          <p className="font-sans text-xs leading-relaxed text-nous-text">
                            {currentSynthesis.archivistAnchor}
                          </p>
                        </div>
                        <div className="border border-[#5C3A52]/40 bg-[#5C3A52]/5 dark:bg-[#5C3A52]/15 p-3.5 space-y-1">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-[#5C3A52] dark:text-[#D5AECA] font-semibold">
                            Oracle Trajectory · Unique Contrast
                          </span>
                          <p className="font-serif text-[14px] leading-relaxed text-nous-text">
                            {currentSynthesis.uniqueContrast || currentSynthesis.oracleTrajectory}
                          </p>
                        </div>
                      </section>

                      {/* Attraction Vectors */}
                      {currentSynthesis.attractionVectors.length > 0 && (
                        <section className="space-y-2.5 pt-2 border-t border-nous-border">
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                            Attraction Vectors ({currentSynthesis.attractionVectors.length})
                          </span>
                          <div className="space-y-2.5">
                            {currentSynthesis.attractionVectors.map((vec, idx) => {
                              const pct = Math.round(Math.max(0, Math.min(1, vec.intensity)) * 100);
                              return (
                                <div
                                  key={`${vec.label}-${idx}`}
                                  className="border border-nous-border bg-white/75 dark:bg-zinc-900/65 p-3 space-y-1.5"
                                >
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="font-serif text-[15px] font-semibold text-nous-text">
                                      {vec.label}
                                    </span>
                                    <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle shrink-0">
                                      {vec.dimension} · {pct}%
                                    </span>
                                  </div>
                                  <div className="h-1 w-full bg-nous-border/60 overflow-hidden">
                                    <div
                                      className="h-full bg-[#5C3A52]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                                    {vec.evidence} — <span className="text-nous-text">{vec.trajectory}</span>
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      )}

                      {/* Curiosity Points */}
                      {currentSynthesis.curiosityPoints.length > 0 && (
                        <section className="space-y-2.5 pt-2 border-t border-nous-border">
                          <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                            Curiosity Points · Branch to Continuum
                          </span>
                          <div className="space-y-2">
                            {currentSynthesis.curiosityPoints.map((cp, idx) => (
                              <div
                                key={`${cp.question}-${idx}`}
                                className="border border-nous-border bg-white/75 dark:bg-zinc-900/65 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="space-y-0.5 min-w-0">
                                  <p className="font-serif italic text-[15px] text-nous-text">
                                    “{cp.question}”
                                  </p>
                                  <p className="font-mono text-[9.5px] text-nous-subtle">
                                    {cp.referencedMaterial} · {cp.continuumSeed}
                                  </p>
                                </div>
                                {onFeedToContinuum && (
                                  <button
                                    type="button"
                                    onClick={() => handleLaunchContinuum(cp.continuumSeed)}
                                    className="px-2.5 py-1.5 border border-[#5C3A52]/50 hover:bg-[#5C3A52] hover:text-white font-mono text-[9px] uppercase tracking-[0.14em] text-[#5C3A52] dark:text-[#D5AECA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                  >
                                    Seed This →
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </section>
                      )}

                      {/* Audience / Contextual Comprehension Signal */}
                      {currentSynthesis.audienceSignal && (
                        <section className="border-t border-nous-border pt-3 space-y-1.5">
                          <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                            Contextual Audience Signal
                          </span>
                          <div className="font-mono text-[10px] text-nous-text/85 space-y-1">
                            <p>
                              <span className="text-nous-subtle">Archetype:</span>{' '}
                              {currentSynthesis.audienceSignal.culturalArchetype}
                            </p>
                            <p>
                              <span className="text-nous-subtle">Microtrend Anchor:</span>{' '}
                              {currentSynthesis.audienceSignal.microtrendAnchor}
                            </p>
                            <p>
                              <span className="text-nous-subtle">Resonance:</span>{' '}
                              {currentSynthesis.audienceSignal.consumerResonance}
                            </p>
                          </div>
                        </section>
                      )}

                      {currentSynthesis.tags.length > 0 && (
                        <div className="pt-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                          Signals · {currentSynthesis.tags.join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Continuum Action Footer */}
            {currentSynthesis && (
              <footer className="border-t border-nous-border bg-white/85 dark:bg-zinc-950/85 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="ao-save-to-edition-btn"
                  onClick={handleSaveToEdition}
                  className={`px-3.5 py-2 border font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    savedSynthesisId === currentSynthesis.id
                      ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                      : 'border-nous-border hover:border-nous-text text-nous-text'
                  }`}
                >
                  {savedSynthesisId === currentSynthesis.id ? (
                    <>
                      <BookmarkCheck size={12} />
                      <span>Saved to Edition</span>
                    </>
                  ) : (
                    <>
                      <BookmarkCheck size={12} />
                      <span>Save Vector to Edition</span>
                    </>
                  )}
                </button>

                {onFeedToContinuum && (
                  <button
                    type="button"
                    data-testid="ao-feed-continuum-btn"
                    onClick={() => handleLaunchContinuum()}
                    className="px-4 py-2 bg-[#8B1E24] hover:bg-[#6E161B] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <GitBranch size={12} />
                    <span>Feed to Continuum</span>
                    <ArrowRight size={12} />
                  </button>
                )}
              </footer>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
