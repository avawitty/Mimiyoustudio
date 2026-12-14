import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Compass,
  ExternalLink,
  Key,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  pollDeepResearchStatus,
  startDeepResearch,
  type DeepResearchResponse,
} from '../services/geminiService';
import { useUser } from '../contexts/UserContext';
import { getActiveByokRequestHeaders } from '../utils/byokVault';

export interface DeepResearchPanelProps {
  initialPrompt?: string;
  onClose?: () => void;
  onPromoteToStudio?: (payload: {
    prompt: string;
    reportText: string;
    citations: Array<{ title: string; uri: string }>;
  }) => void;
  onSaveToPocket?: (payload: {
    title: string;
    reportText: string;
    citations: Array<{ title: string; uri: string }>;
  }) => void;
}

interface FollowUpTurn {
  id: string;
  question: string;
  answer: string;
}

export const DeepResearchPanel: React.FC<DeepResearchPanelProps> = ({
  initialPrompt = '',
  onClose,
  onPromoteToStudio,
  onSaveToPocket,
}) => {
  const [prompt, setPrompt] = useState(initialPrompt);
  const [depth, setDepth] = useState<'standard' | 'max'>('standard');
  const [collaborativePlanning, setCollaborativePlanning] = useState(false);
  const [visualization, setVisualization] = useState(false);

  const [session, setSession] = useState<DeepResearchResponse | null>(null);
  const [activeInteractionId, setActiveInteractionId] = useState<string | null>(null);
  const [activeIsPlanPhase, setActiveIsPlanPhase] = useState(false);
  const [awaitingPlanApproval, setAwaitingPlanApproval] = useState(false);
  const [planFeedback, setPlanFeedback] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpTurns, setFollowUpTurns] = useState<FollowUpTurn[]>([]);
  const [isFollowingUp, setIsFollowingUp] = useState(false);

  const { activeTier, isPrivilegedCurator } = useUser();
  const [hasByok, setHasByok] = useState<boolean>(() => {
    const headers = getActiveByokRequestHeaders();
    return Boolean(headers['x-mimi-byok-envelope'] || headers['x-gemini-api-key']);
  });

  useEffect(() => {
    const syncByok = () => {
      const headers = getActiveByokRequestHeaders();
      setHasByok(Boolean(headers['x-mimi-byok-envelope'] || headers['x-gemini-api-key']));
    };
    window.addEventListener('mimi:byok-state-updated', syncByok);
    return () => window.removeEventListener('mimi:byok-state-updated', syncByok);
  }, []);

  const hasStandardAccess =
    isPrivilegedCurator || activeTier === 'atelier' || activeTier === 'patron' || hasByok;
  const hasMaxAccess = isPrivilegedCurator || activeTier === 'patron' || hasByok;
  const hasSelectedDepthAccess = depth === 'max' ? hasMaxAccess : hasStandardAccess;

  const openPatronageModal = (tab: 'plans' | 'byok') => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:open-patronage', { detail: { tab } }));
    }
  };

  const [isLaunching, setIsLaunching] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [pollPaused, setPollPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorNeedsUpgrade, setErrorNeedsUpgrade] = useState(false);
  const [savedPocket, setSavedPocket] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const pollGenRef = useRef<number>(0);

  useEffect(() => {
    if (initialPrompt && !prompt) {
      setPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  useEffect(() => {
    return () => {
      pollGenRef.current += 1;
      if (pollTimerRef.current) {
        window.clearTimeout(pollTimerRef.current);
      }
    };
  }, []);

  const stopPolling = () => {
    pollGenRef.current += 1;
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setIsPolling(false);
  };

  const schedulePoll = (interactionId: string, isPlanPhase: boolean) => {
    stopPolling();
    const myGen = pollGenRef.current;
    setActiveIsPlanPhase(isPlanPhase);
    setPollPaused(false);
    setIsPolling(true);
    let consecutiveFailures = 0;

    const pollOnce = async () => {
      if (pollGenRef.current !== myGen) return;
      try {
        const next = await pollDeepResearchStatus(interactionId);
        if (pollGenRef.current !== myGen) return;

        consecutiveFailures = 0;
        setError(null);
        setSession(next);

        if (next.status === 'completed') {
          setIsPolling(false);
          setPollPaused(false);
          setAwaitingPlanApproval(isPlanPhase);
          return;
        }
        if (next.status === 'failed' || next.status === 'cancelled') {
          setIsPolling(false);
          setPollPaused(false);
          setError(next.error || `Deep Research ended with status: ${next.status}.`);
          return;
        }
        pollTimerRef.current = window.setTimeout(() => {
          void pollOnce();
        }, 6000);
      } catch (err: any) {
        if (pollGenRef.current !== myGen) return;
        consecutiveFailures += 1;
        const msg = err?.message || 'Temporary error checking research progress.';
        const isTerminalAuth = /401|403|permission|unauthenticated|missing firebase/i.test(msg);

        if (!isTerminalAuth && consecutiveFailures <= 4) {
          const backoffMs = Math.min(20000, 4500 * Math.pow(1.6, consecutiveFailures - 1));
          pollTimerRef.current = window.setTimeout(() => {
            void pollOnce();
          }, backoffMs);
          return;
        }

        setIsPolling(false);
        setPollPaused(!isTerminalAuth);
        setError(msg);
      }
    };

    pollTimerRef.current = window.setTimeout(() => {
      void pollOnce();
    }, 3500);
  };

  const handleLaunch = async (options?: {
    promptOverride?: string;
    previousId?: string;
    planMode?: boolean;
  }) => {
    const query = (options?.promptOverride ?? prompt).trim();
    if (!query) return;

    const usePlanMode =
      typeof options?.planMode === 'boolean' ? options.planMode : collaborativePlanning;

    stopPolling();
    setIsLaunching(true);
    setError(null);
    setErrorNeedsUpgrade(false);
    setPollPaused(false);
    setSavedPocket(false);
    setAwaitingPlanApproval(false);
    if (!options?.previousId) {
      setFollowUpTurns([]);
    }

    try {
      const started = await startDeepResearch({
        prompt: query,
        collaborativePlanning: usePlanMode,
        visualization,
        depth,
        followUp: false,
        previousInteractionId: options?.previousId,
      });

      // Always update active interaction ID to the newly created child interaction
      const newId = started.interactionId || started.id;
      setActiveInteractionId(newId);
      setSession(started);

      if (started.status === 'completed') {
        setIsPolling(false);
        setAwaitingPlanApproval(usePlanMode);
      } else if (started.status === 'failed' || started.status === 'cancelled') {
        setIsPolling(false);
        setError(started.error || 'Deep Research failed.');
      } else if (newId) {
        schedulePoll(newId, usePlanMode);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to launch Deep Research.');
      setErrorNeedsUpgrade(
        err?.status === 402 ||
          err?.code === 'TIER_UPGRADE_OR_BYOK_REQUIRED' ||
          err?.code === 'DEEP_RESEARCH_MAX_REQUIRES_PATRON_OR_BYOK'
      );
    } finally {
      setIsLaunching(false);
    }
  };

  const handleRefinePlan = async () => {
    if (!activeInteractionId || !planFeedback.trim()) return;
    const feedback = planFeedback.trim();
    setPlanFeedback('');
    await handleLaunch({
      promptOverride: feedback,
      previousId: activeInteractionId,
      planMode: true,
    });
  };

  const handleApprovePlan = async () => {
    if (!activeInteractionId) return;
    await handleLaunch({
      promptOverride: 'The research plan looks great. Proceed with full cited research.',
      previousId: activeInteractionId,
      planMode: false,
    });
  };

  const handleFollowUp = async () => {
    if (!activeInteractionId || !followUpInput.trim()) return;
    const q = followUpInput.trim();
    setFollowUpInput('');
    setIsFollowingUp(true);
    setError(null);

    try {
      const reply = await startDeepResearch({
        prompt: q,
        previousInteractionId: activeInteractionId,
        followUp: true,
        collaborativePlanning: false,
        visualization: false,
      });

      const nextId = reply.interactionId || reply.id;
      if (nextId) {
        setActiveInteractionId(nextId);
      }

      if (reply.status === 'failed' || reply.status === 'cancelled') {
        setError(reply.error || 'Follow-up request failed.');
        return;
      }

      if (reply.fullReportText) {
        setFollowUpTurns((prev) => [
          ...prev,
          { id: nextId || String(Date.now()), question: q, answer: reply.fullReportText },
        ]);
      } else if (nextId && reply.status === 'in_progress') {
        schedulePoll(nextId, false);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to answer follow-up question.');
    } finally {
      setIsFollowingUp(false);
    }
  };

  const combinedReportText = [
    session?.fullReportText || '',
    ...followUpTurns.map((t) => `\n\n### Follow-Up: ${t.question}\n\n${t.answer}`),
  ]
    .filter(Boolean)
    .join('');

  const isRunning =
    isLaunching ||
    isPolling ||
    (session?.status === 'in_progress' && !pollPaused);
  const isCompletedReport =
    session?.status === 'completed' &&
    !awaitingPlanApproval &&
    Boolean(session.fullReportText);

  return (
    <div
      data-testid="deep-research-panel"
      className="rounded-2xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 p-5 sm:p-6 space-y-4 text-nous-text"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            <Compass size={12} />
            <span>Autonomous Deep Research</span>
          </div>
          <p className="font-sans text-xs text-nous-subtle">
            Run multi-step live web investigation with cited findings, then promote directly to Studio or Pocket.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deep research"
            className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Prompt & Controls */}
      <div className="space-y-2.5">
        <textarea
          data-testid="deep-research-prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder="Describe a cultural movement, archive subject, designer lineage, or comparative market study to investigate..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 font-serif text-sm text-nous-text placeholder:text-nous-subtle/60 focus:outline-none focus:border-[#0D7A53] resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Research depth"
              className="inline-flex border border-nous-border bg-white dark:bg-zinc-900 p-0.5"
            >
              <button
                type="button"
                onClick={() => setDepth('standard')}
                className={`px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider cursor-pointer transition-colors ${
                  depth === 'standard'
                    ? 'bg-[#141413] text-white dark:bg-white dark:text-[#141413] font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Standard · Atelier
              </button>
              <button
                type="button"
                onClick={() => setDepth('max')}
                className={`px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wider cursor-pointer transition-colors inline-flex items-center gap-1 ${
                  depth === 'max'
                    ? 'bg-[#5C3A52] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>Max · Patron</span>
                {!hasMaxAccess && <Lock size={9} />}
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-nous-subtle cursor-pointer select-none">
              <input
                type="checkbox"
                checked={collaborativePlanning}
                onChange={(e) => setCollaborativePlanning(e.target.checked)}
                className="accent-[#0D7A53] cursor-pointer"
              />
              <span>Review Plan First</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-nous-subtle cursor-pointer select-none">
              <input
                type="checkbox"
                checked={visualization}
                onChange={(e) => setVisualization(e.target.checked)}
                className="accent-[#0D7A53] cursor-pointer"
              />
              <span>Charts &amp; Graphics</span>
            </label>
          </div>

          <button
            type="button"
            data-testid="deep-research-launch-btn"
            disabled={isRunning || !prompt.trim() || !hasSelectedDepthAccess}
            onClick={() => void handleLaunch()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D7A53] hover:bg-[#0B6645] text-white font-mono text-[10px] uppercase tracking-wider font-semibold transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {isRunning ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            <span>{isRunning ? 'Researching...' : 'Run Deep Research'}</span>
          </button>
        </div>
      </div>

      {/* Membership & BYOK Entitlement Gate */}
      {!hasSelectedDepthAccess && (
        <div
          data-testid="deep-research-membership-gate"
          className="px-4 py-3.5 rounded-xl border border-[#0D7A53]/35 bg-white dark:bg-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              <Lock size={10} />
              <span>
                {depth === 'max'
                  ? 'Deep Research Max · Proscenium Patron 🦢 or BYOK'
                  : 'Autonomous Deep Research · Atelier Membership 👻 or BYOK'}
              </span>
            </div>
            <p className="font-sans text-xs text-nous-subtle leading-relaxed">
              {depth === 'max'
                ? 'Maximum-depth synthesis is included with Proscenium Patron ($38/mo), or connect your own Gemini API key in the BYOK Vault.'
                : 'Multi-step live web research with cited provenance is included with Atelier ($14/mo), or connect your own Gemini API key anytime.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openPatronageModal('plans')}
              className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-sans text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              {depth === 'max' ? 'Upgrade to Patron 🦢' : 'Upgrade to Atelier 👻'}
            </button>
            <button
              type="button"
              onClick={() => openPatronageModal('byok')}
              className="px-3 py-1.5 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 text-nous-text font-sans text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Key size={11} />
              <span>BYOK</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl border border-red-300/70 bg-red-50/80 dark:bg-red-950/30 text-xs font-sans text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2"
        >
          <span>{error}</span>
          <div className="flex items-center gap-2">
            {errorNeedsUpgrade && (
              <>
                <button
                  type="button"
                  onClick={() => openPatronageModal('plans')}
                  className="px-2.5 py-1 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  View Plans
                </button>
                <button
                  type="button"
                  onClick={() => openPatronageModal('byok')}
                  className="px-2.5 py-1 rounded-lg border border-red-400/60 bg-white dark:bg-zinc-900 text-nous-text font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  Use BYOK Key
                </button>
              </>
            )}
            {pollPaused && activeInteractionId && (
              <button
                type="button"
                onClick={() => schedulePoll(activeInteractionId, activeIsPlanPhase)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-red-400/60 bg-white dark:bg-zinc-900 text-red-700 dark:text-red-300 font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap"
              >
                <RefreshCw size={10} />
                <span>Resume Checking</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Proof-of-Work Progress Timeline */}
      {session && (
        <div data-testid="deep-research-progress" className="space-y-3">
          <div className="p-3.5 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] font-semibold">
                {isRunning
                  ? 'Live Research Progress'
                  : awaitingPlanApproval
                    ? 'Proposed Research Plan'
                    : 'Research Trace'}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-nous-subtle">
                {isRunning && <Loader2 size={10} className="animate-spin text-[#0D7A53]" />}
                <span>{session.status}</span>
                {session.steps.length > 0 && ` · ${session.steps.length} steps`}
              </span>
            </div>

            {session.steps.length > 0 ? (
              <ol className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {session.steps.map((step) => (
                  <li
                    key={`${step.index}-${step.type}`}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] dark:bg-zinc-950/70 border border-nous-border/60 text-xs"
                  >
                    <div className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold">
                      {step.label}
                    </div>
                    {step.detail && (
                      <p className="font-sans text-[11px] text-nous-subtle leading-snug mt-0.5 line-clamp-3">
                        {step.detail}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              isRunning && (
                <p className="font-sans text-xs text-nous-subtle">
                  Planning research sub-queries and gathering live web sources...
                </p>
              )
            )}
          </div>

          {/* Collaborative Plan Approval Controls */}
          {awaitingPlanApproval && session.fullReportText && (
            <div className="p-4 rounded-xl border border-[#0D7A53]/40 bg-white dark:bg-zinc-900 space-y-3">
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap font-sans text-xs leading-relaxed text-nous-text">
                {session.fullReportText}
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-nous-border/60">
                <input
                  type="text"
                  value={planFeedback}
                  onChange={(e) => setPlanFeedback(e.target.value)}
                  placeholder="Optional refinement (e.g. emphasize European archival sources)..."
                  className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 font-sans text-xs text-nous-text"
                />
                <button
                  type="button"
                  disabled={isRunning || !planFeedback.trim()}
                  onClick={() => void handleRefinePlan()}
                  className="px-3 py-2 rounded-xl border border-nous-border font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#0D7A53] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Refine Plan
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void handleApprovePlan()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-[#0B6645] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  <Play size={11} />
                  <span>Approve &amp; Execute</span>
                </button>
              </div>
            </div>
          )}

          {/* Completed Cited Report */}
          {isCompletedReport && (
            <div
              data-testid="deep-research-report"
              className="p-4 sm:p-5 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-nous-border/60">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold">
                  Cited Research Dossier
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onSaveToPocket && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToPocket({
                          title: prompt.trim().slice(0, 90) || 'Deep Research Dossier',
                          reportText: combinedReportText,
                          citations: session.citations,
                        });
                        setSavedPocket(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                        savedPocket
                          ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                          : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-800 text-nous-text hover:border-[#0D7A53]'
                      }`}
                    >
                      {savedPocket ? <Check size={11} /> : <Bookmark size={11} />}
                      <span>{savedPocket ? 'Saved to Pocket' : 'Save to Pocket'}</span>
                    </button>
                  )}
                  {onPromoteToStudio && (
                    <button
                      type="button"
                      onClick={() =>
                        onPromoteToStudio({
                          prompt: prompt.trim(),
                          reportText: combinedReportText,
                          citations: session.citations,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-[#0B6645] cursor-pointer whitespace-nowrap"
                    >
                      <span>Compose Zine</span>
                      <ArrowUpRight size={11} />
                    </button>
                  )}
                </div>
              </div>

              <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-nous-text max-h-[420px] overflow-y-auto pr-1">
                {session.fullReportText}
              </div>

              {/* Follow-Up Responses */}
              {followUpTurns.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-nous-border/60">
                  {followUpTurns.map((turn) => (
                    <div
                      key={turn.id}
                      className="p-3.5 rounded-xl bg-[#FAF8F5] dark:bg-zinc-950/70 border border-nous-border/70 space-y-1.5"
                    >
                      <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#5C3A52] dark:text-[#D5A3C5] font-semibold">
                        Follow-Up · {turn.question}
                      </div>
                      <div className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-nous-text">
                        {turn.answer}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Generated Charts/Visualizations */}
              {session.images.length > 0 && (
                <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-nous-border/60">
                  {session.images.map((img, idx) => (
                    <img
                      key={idx}
                      src={img.dataUrl}
                      alt={`Research visualization ${idx + 1}`}
                      className="w-full rounded-xl border border-nous-border object-contain bg-[#FAF8F5]"
                    />
                  ))}
                </div>
              )}

              {/* Citations */}
              {session.citations.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-nous-border/60">
                  <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                    Cited Sources ({session.citations.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {session.citations.map((cit, idx) => (
                      <a
                        key={idx}
                        href={cit.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 font-mono text-[10px] text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53] transition-colors max-w-[260px]"
                      >
                        <span className="truncate">{cit.title}</span>
                        <ExternalLink size={10} className="shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Follow-up Continuation */}
              <div className="flex items-center gap-2 pt-2 border-t border-nous-border/60">
                <input
                  type="text"
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleFollowUp();
                    }
                  }}
                  placeholder="Ask a follow-up to expand or verify a section..."
                  className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 font-sans text-xs text-nous-text"
                />
                <button
                  type="button"
                  disabled={isRunning || isFollowingUp || !followUpInput.trim()}
                  onClick={() => void handleFollowUp()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[10px] uppercase tracking-wider font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {isFollowingUp ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                  <span>{isFollowingUp ? 'Replying...' : 'Follow Up'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
