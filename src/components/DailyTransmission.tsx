import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Loader2,
  Square,
  RefreshCw,
  Bookmark,
  ChevronDown,
  ChevronUp,
  X,
  Radio,
  Check,
  Edit3,
  RotateCcw,
  History,
} from 'lucide-react';
import { generateSpeechAudioUrl } from '../services/geminiService';
import { addToPocket } from '../services/firebase';
import { useUser } from '../contexts/UserContext';
import {
  EDICTS_CATALOG,
  EdictDirectiveVersion,
  getOriginalDirectiveVersion,
  loadPersistedEdictPalimpsest,
  savePersistedEdictPalimpsest,
  toRomanEdition,
  CONSTITUTIONAL_INVARIANTS,
} from '../utils/livingConstitutionAndPalimpsest';
import {
  isDailyTransmissionEnabled,
  TRANSMISSIONS_CHANGED_EVENT,
} from '../utils/transmissionPreferences';

export type { EdictDirectiveVersion };
export { getOriginalDirectiveVersion };

export const DailyTransmission: React.FC = () => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';

  // Load persisted cross-session Edict Palimpsest state (§2.1)
  const initialPalimpsest = useRef(loadPersistedEdictPalimpsest());
  const [originalDirective] = useState<EdictDirectiveVersion>(
    () => initialPalimpsest.current.originalDirective
  );
  const [editHistory, setEditHistory] = useState<EdictDirectiveVersion[]>(
    () => initialPalimpsest.current.editHistory
  );
  const [currentDirective, setCurrentDirective] = useState<EdictDirectiveVersion>(
    () => initialPalimpsest.current.currentDirective
  );

  // Independent Edict expansion and inline directive editing state
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditingDirective, setIsEditingDirective] = useState(false);
  const [draftDecree, setDraftDecree] = useState(
    () => initialPalimpsest.current.currentDirective.decree
  );
  const [draftDirective, setDraftDirective] = useState(
    () => initialPalimpsest.current.currentDirective.directive
  );
  const [showHistoryLog, setShowHistoryLog] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [isChannelEnabled, setIsChannelEnabled] = useState(() =>
    isDailyTransmissionEnabled(uid)
  );

  useEffect(() => {
    setIsChannelEnabled(isDailyTransmissionEnabled(uid));
    if (typeof window === 'undefined') return;
    const onChanged = () => setIsChannelEnabled(isDailyTransmissionEnabled(uid));
    window.addEventListener(TRANSMISSIONS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(TRANSMISSIONS_CHANGED_EVENT, onChanged);
  }, [uid]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Persist Edict Palimpsest state across sessions and notify Studio provenance listeners
  useEffect(() => {
    savePersistedEdictPalimpsest({
      seed: initialPalimpsest.current.seed,
      originalDirective,
      editHistory,
      currentDirective,
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('mimi:edict-version-changed', {
          detail: { currentDirective, originalDirective, editHistory },
        })
      );
    }
  }, [originalDirective, editHistory, currentDirective]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Close independent Edict overlay on Escape key
  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
        setIsEditingDirective(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  // Compare current directive version against the retrieved original directive version and edit history
  const isRevised =
    currentDirective.version !== originalDirective.version ||
    currentDirective.decree !== originalDirective.decree ||
    currentDirective.directive !== originalDirective.directive ||
    editHistory.length > 1;
  const revisionStatus: 'Original' | 'Revised' = isRevised ? 'Revised' : 'Original';
  const revisionEditCount = Math.max(0, editHistory.length - 1);
  const activeEditionRoman =
    currentDirective.editionRoman || toRomanEdition(currentDirective.revisionNumber + 1);

  const handleToggleExpand = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsExpanded((prev) => !prev);
  };

  const handleRefresh = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextIndex = (currentDirective.index + 1) % EDICTS_CATALOG.length;
    const nextItem = EDICTS_CATALOG[nextIndex];
    const nextRevisionNumber = editHistory.length;
    const nextEntry: EdictDirectiveVersion = {
      id: `edict_rev_${Date.now()}_${nextRevisionNumber}`,
      version: `1.${nextRevisionNumber}`,
      revisionNumber: nextRevisionNumber,
      editionRoman: toRomanEdition(nextRevisionNumber + 1),
      index: nextIndex,
      decree: nextItem.decree,
      directive: nextItem.directive,
      note: nextItem.note,
      timestamp: Date.now(),
      source: 'cycled',
    };

    setEditHistory((prev) => [...prev, nextEntry]);
    setCurrentDirective(nextEntry);
    setDraftDecree(nextEntry.decree);
    setDraftDirective(nextEntry.directive);
    setIsSaved(false);

    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleSaveCustomRevision = () => {
    const trimmedDecree = draftDecree.trim();
    const trimmedDirective = draftDirective.trim();
    if (!trimmedDecree || !trimmedDirective) return;

    if (
      trimmedDecree === currentDirective.decree &&
      trimmedDirective === currentDirective.directive
    ) {
      setIsEditingDirective(false);
      return;
    }

    const nextRevisionNumber = editHistory.length;
    const nextEntry: EdictDirectiveVersion = {
      id: `edict_edit_${Date.now()}_${nextRevisionNumber}`,
      version: `1.${nextRevisionNumber}`,
      revisionNumber: nextRevisionNumber,
      editionRoman: toRomanEdition(nextRevisionNumber + 1),
      index: currentDirective.index,
      decree: trimmedDecree,
      directive: trimmedDirective,
      note: currentDirective.note,
      timestamp: Date.now(),
      source: 'edited',
    };

    setEditHistory((prev) => [...prev, nextEntry]);
    setCurrentDirective(nextEntry);
    setIsEditingDirective(false);
    setIsSaved(false);
  };

  const handleRestoreOriginal = () => {
    setEditHistory([originalDirective]);
    setCurrentDirective(originalDirective);
    setDraftDecree(originalDirective.decree);
    setDraftDirective(originalDirective.directive);
    setIsEditingDirective(false);
    setShowHistoryLog(false);
    setIsSaved(false);
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const handleSelectHistoryEntry = (entry: EdictDirectiveVersion) => {
    if (entry.id === originalDirective.id) {
      handleRestoreOriginal();
      return;
    }
    setCurrentDirective(entry);
    setDraftDecree(entry.decree);
    setDraftDirective(entry.directive);
    setIsSaved(false);
  };

  const handleSaveToPocket = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSaved) return;
    await addToPocket(uid, 'script', {
      scriptHeadline: `Mimi Royal Edict (Edition ${activeEditionRoman} · ${revisionStatus} · v${currentDirective.version})`,
      scriptBody: `${currentDirective.decree} — ${currentDirective.note}`,
      metaphor: currentDirective.directive,
    });
    setIsSaved(true);
  };

  const toggleTransmission = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      return;
    }

    setIsLoading(true);
    try {
      const audioDataUrl = await generateSpeechAudioUrl(
        `${currentDirective.decree} ${currentDirective.note}`,
        'Mimi'
      );
      if (audioDataUrl === 'local_synthesis_triggered') {
        audioRef.current = null;
        setIsPlaying(true);
        const pollSpeechEnd = window.setInterval(() => {
          if (!('speechSynthesis' in window) || !window.speechSynthesis.speaking) {
            window.clearInterval(pollSpeechEnd);
            setIsPlaying(false);
          }
        }, 350);
        return;
      }
      const audio = new Audio(audioDataUrl);
      audioRef.current = audio;
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => setIsPlaying(false);
      await audio.play();
      setIsPlaying(true);
    } catch (err) {
      console.warn('Mimi TTS playback fallback:', err);
    } finally {
      setIsLoading(false);
    }
  };

  if (isDismissed || !isChannelEnabled) return null;

  return (
    <div
      ref={containerRef}
      data-testid="studio-edict-container"
      className="relative w-full z-30"
    >
      {/* Independent click-outside backdrop when Edict overlay is open */}
      {isExpanded && (
        <div
          data-testid="edict-overlay-backdrop"
          onClick={() => {
            setIsExpanded(false);
            setIsEditingDirective(false);
          }}
          aria-hidden="true"
          className="fixed inset-0 z-20 bg-black/10 dark:bg-black/30 backdrop-blur-[1px]"
        />
      )}

      {/* Quiet Single-Line Editorial Prompt Strip */}
      <div className="relative z-30 border-b border-nous-border/60 pb-3 px-1 flex items-center justify-between gap-3 transition-colors duration-200">
        {/* Left: Quiet Prompt Label + Clickable Quote */}
        <button
          type="button"
          onClick={handleToggleExpand}
          aria-expanded={isExpanded}
          aria-controls="mimi-edict-overlay-panel"
          title={isExpanded ? 'Collapse prompt note' : 'View or edit prompt note'}
          className="flex items-baseline gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
        >
          <span className="font-sans text-[11px] font-medium text-nous-subtle shrink-0">
            Dispatch
          </span>
          <p className="font-serif italic text-sm sm:text-base text-nous-text truncate min-w-0 group-hover:opacity-75 transition-opacity">
            “{currentDirective.decree}”
          </p>
        </button>

        {/* Right: Minimal Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleTransmission}
            disabled={isLoading}
            aria-label={isPlaying ? 'Stop Mimi Voice' : 'Listen to prompt'}
            title={isPlaying ? 'Stop audio' : 'Listen'}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-sans flex items-center gap-1.5 transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-[#109E6C] text-white'
                : 'text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            {isLoading ? (
              <Loader2 size={12} className="animate-spin text-[#109E6C]" />
            ) : isPlaying ? (
              <Square size={10} className="fill-current text-white" />
            ) : (
              <Volume2 size={13} />
            )}
            <span className="hidden sm:inline">
              {isLoading ? 'Loading…' : isPlaying ? 'Stop' : 'Listen'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Revise Royal Edict"
            title="New prompt"
            className="w-7 h-7 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer"
          >
            <RefreshCw size={12} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(false);
              setIsDismissed(true);
            }}
            aria-label="Dismiss prompt"
            title="Dismiss"
            className="w-7 h-7 rounded-lg text-nous-subtle hover:text-nous-text hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Independent Edict Expansion Overlay Container (Decoupled from Journal Input Flow) */}
      {isExpanded && (
        <div
          id="mimi-edict-overlay-panel"
          role="dialog"
          aria-label="Mimi Royal Edict Expanded Directive"
          data-testid="edict-expanded-panel"
          style={{
            backgroundColor: 'var(--color-surface-raised, var(--color-surface))',
            color: 'var(--color-foreground)',
            borderColor: 'var(--color-border)',
          }}
          className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-30 rounded-3xl border border-nous-border bg-white dark:bg-[#161514] p-4 sm:p-6 space-y-3.5 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Overlay Header Row: Palimpsest Edition (I/II/III), Status Badge, and Constitutional §2.1 Ref */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-nous-border/60">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] tabular-nums uppercase tracking-widest text-nous-subtle">
              <span title={CONSTITUTIONAL_INVARIANTS['§2.1'].rule}>
                §2.1 PALIMPSEST · EDITION {activeEditionRoman}
              </span>
              <span aria-hidden="true">·</span>
              <span
                data-testid="edict-revision-badge"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[9px] font-bold uppercase tracking-wider ${
                  isRevised
                    ? 'bg-[#C07020]/10 text-[#C07020] border-[#C07020]/40'
                    : 'bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 border-[#109E6C]/35'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isRevised ? 'bg-[#C07020]' : 'bg-[#109E6C]'
                  }`}
                />
                <span>{revisionStatus}</span>
              </span>
              <span>
                v{currentDirective.version}
                {isRevised
                  ? ` · ${revisionEditCount} ${revisionEditCount === 1 ? 'edit' : 'edits'} (Orig Edition I · v${originalDirective.version})`
                  : ' · Baseline'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text font-semibold transition-colors cursor-pointer"
            >
              Close Overlay ↑
            </button>
          </div>

          {isEditingDirective ? (
            <div className="p-3.5 rounded-2xl bg-nous-panel border border-nous-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-nous-text">
                  REVISE COMPOSITION DIRECTIVE (EDITION {activeEditionRoman} · v{currentDirective.version})
                </span>
                <span className="font-mono text-[9px] text-nous-subtle">
                  ORIGINAL BASELINE: EDITION I · v{originalDirective.version}
                </span>
              </div>

              <div className="space-y-2">
                <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  Edict Decree Statement
                </label>
                <textarea
                  value={draftDecree}
                  onChange={(e) => setDraftDecree(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl bg-nous-surface border border-nous-border p-2.5 font-serif italic text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                  Structural Directive Axis
                </label>
                <input
                  type="text"
                  value={draftDirective}
                  onChange={(e) => setDraftDirective(e.target.value)}
                  className="w-full rounded-xl bg-nous-surface border border-nous-border px-3 py-2 font-mono text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDraftDecree(currentDirective.decree);
                    setDraftDirective(currentDirective.directive);
                    setIsEditingDirective(false);
                  }}
                  className="px-3 py-1.5 rounded-full border border-nous-border font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCustomRevision}
                  className="px-4 py-1.5 rounded-full bg-[#141413] text-white dark:bg-white dark:text-stone-900 font-mono text-[9px] font-bold uppercase tracking-wider hover:opacity-90 cursor-pointer"
                >
                  Commit Edition {toRomanEdition(editHistory.length + 1)} (v1.{editHistory.length})
                </button>
              </div>
            </div>
          ) : (
            <>
              <blockquote className="font-serif italic text-lg sm:text-2xl text-nous-text leading-snug">
                “{currentDirective.decree}”
              </blockquote>

              <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed">
                {currentDirective.note}
              </p>
            </>
          )}

          {/* State-Driven Revision Indicator & Original vs Revised Comparison Bar */}
          <div className="p-3 rounded-2xl bg-nous-panel/70 border border-nous-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[10px] font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="edict-revision-indicator"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border font-mono text-[9.5px] font-bold uppercase tracking-wider ${
                  isRevised
                    ? 'bg-[#C07020]/10 text-[#C07020] border-[#C07020]/40'
                    : 'bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 border-[#109E6C]/35'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isRevised ? 'bg-[#C07020]' : 'bg-[#109E6C]'
                  }`}
                />
                <span>{revisionStatus}</span>
                <span className="opacity-75">
                  {activeEditionRoman} · v{currentDirective.version}
                </span>
              </span>

              <span className="text-nous-text font-semibold uppercase tracking-wider">
                DIRECTIVE · {currentDirective.directive}
              </span>

              {isRevised && (
                <>
                  <span aria-hidden="true" className="text-nous-subtle">
                    ·
                  </span>
                  <span
                    data-testid="edict-original-directive-reference"
                    className="text-nous-subtle uppercase tracking-wider"
                  >
                    ORIGINAL (I · v{originalDirective.version}): {originalDirective.directive}
                  </span>
                </>
              )}
            </div>

            {/* Action Controls: Edit Directive, History Toggle, Restore Original */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDraftDecree(currentDirective.decree);
                  setDraftDirective(currentDirective.directive);
                  setIsEditingDirective((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] text-[9px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <Edit3 size={10} />
                <span>{isEditingDirective ? 'Close Editor' : 'Revise Directive'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryLog((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text text-[9px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
              >
                <History size={10} />
                <span>Palimpsest ({editHistory.length})</span>
              </button>

              {isRevised && (
                <button
                  type="button"
                  data-testid="edict-restore-original-btn"
                  onClick={handleRestoreOriginal}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C07020]/40 bg-[#C07020]/10 text-[#C07020] hover:bg-[#C07020]/20 text-[9px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <RotateCcw size={10} />
                  <span>Restore Original</span>
                </button>
              )}
            </div>
          </div>

          {/* Edit History Log Drawer when toggled */}
          {showHistoryLog && (
            <div
              data-testid="edict-edit-history-list"
              className="p-3 rounded-2xl border border-nous-border/70 bg-nous-surface space-y-2 text-[9.5px] font-mono"
            >
              <div className="flex items-center justify-between text-nous-subtle uppercase tracking-wider pb-1 border-b border-nous-border/50">
                <span>§2.1 PALIMPSEST LINEAGE ({editHistory.length} EDITIONS)</span>
                <span>BASELINE: EDITION I · v{originalDirective.version}</span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {editHistory.map((entry, idx) => {
                  const isCurrent = entry.id === currentDirective.id;
                  const isOrig = entry.id === originalDirective.id;
                  const editionRoman = entry.editionRoman || toRomanEdition(idx + 1);
                  return (
                    <div
                      key={entry.id}
                      className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                        isCurrent
                          ? 'bg-nous-panel border-nous-text/40 text-nous-text'
                          : 'border-nous-border/50 text-nous-subtle'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[8.5px] font-bold uppercase ${
                              isOrig
                                ? 'bg-[#109E6C]/15 text-[#0D7A53] dark:text-emerald-300'
                                : 'bg-[#C07020]/15 text-[#C07020]'
                            }`}
                          >
                            Edition {editionRoman} · {isOrig ? 'Original' : 'Revised'} · v{entry.version}
                          </span>
                          <span className="font-semibold text-nous-text truncate">
                            {entry.directive}
                          </span>
                        </div>
                        <p className="font-serif italic text-xs text-nous-subtle truncate">
                          “{entry.decree}”
                        </p>
                      </div>

                      {!isCurrent ? (
                        <button
                          type="button"
                          onClick={() => handleSelectHistoryEntry(entry)}
                          className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] text-[8.5px] uppercase font-bold shrink-0 cursor-pointer"
                        >
                          Load {editionRoman}
                        </button>
                      ) : (
                        <span className="text-[8.5px] uppercase font-bold text-[#109E6C] shrink-0 px-2">
                          Active
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
