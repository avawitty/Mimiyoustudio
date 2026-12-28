import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  Compass,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Sparkles,
  ThumbsDown,
} from 'lucide-react';
import type { CommencerGridSlot, TailorCalibrationInput } from '../../types';
import {
  TAILOR_INQUIRY_CHAPTERS,
  type TailorInquiryChapterId,
  type TailorInquiryOption,
  type TailorInquiryQuestion,
  type TailorInquiryResponseRecord,
} from '../../utils/tailorInquiryEngine';
import type { JournalExtractionResult } from '../../utils/tailorJournalIntake';

interface TailorGuidedInquiryProps {
  calibration: TailorCalibrationInput;
  commencerSlots: CommencerGridSlot[];
  questions: TailorInquiryQuestion[];
  refineQuestions: TailorInquiryQuestion[];
  responses: Record<string, TailorInquiryResponseRecord>;
  isRefineMode: boolean;
  recentFeedback: string;
  onRecentFeedbackChange: (val: string) => void;
  onToggleRefineMode: (next: boolean) => void;
  onAnswerQuestion: (params: {
    question: TailorInquiryQuestion;
    option?: TailorInquiryOption | null;
    freeformText?: string;
  }) => void;
  onSkipQuestion: (question: TailorInquiryQuestion) => void;
  onRejectInterpretation: (question: TailorInquiryQuestion, reason: string) => void;
  onResetInquiryProgress: () => void;
  onProceedToDossier: () => void;
  onJumpToCommencer: () => void;
  journalExtraction?: JournalExtractionResult | null;
  selectedJournalIds?: string[];
  onToggleJournalSource?: (sourceId: string) => void;
  onClearJournalFilter?: () => void;
  onPopulateFromJournals?: (onlyTouchpointIds?: string[]) => void;
}

const ORIGIN_META: Record<
  TailorInquiryQuestion['origin'],
  { label: string; className: string }
> = {
  observed: {
    label: 'Observed Evidence',
    className: 'text-[#0D7A53] dark:text-emerald-400 border-[#0D7A53]/30 bg-[#E6F7F0]/60 dark:bg-emerald-950/40',
  },
  journal: {
    label: 'From Recent Zines',
    className: 'text-[#8C4A27] dark:text-orange-300 border-[#8C4A27]/35 bg-[#FDF3EC] dark:bg-orange-950/35',
  },
  contradiction: {
    label: 'Tension Detected',
    className: 'text-amber-800 dark:text-amber-300 border-amber-500/35 bg-amber-50/80 dark:bg-amber-950/35',
  },
  gap: {
    label: 'Unresolved Field',
    className: 'text-zinc-600 dark:text-zinc-300 border-black/15 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.05]',
  },
  evolution: {
    label: 'Taste Evolution',
    className: 'text-indigo-700 dark:text-indigo-300 border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-950/35',
  },
};

export const TailorGuidedInquiry: React.FC<TailorGuidedInquiryProps> = ({
  commencerSlots,
  questions,
  refineQuestions,
  responses,
  isRefineMode,
  recentFeedback,
  onRecentFeedbackChange,
  onToggleRefineMode,
  onAnswerQuestion,
  onSkipQuestion,
  onRejectInterpretation,
  onResetInquiryProgress,
  onProceedToDossier,
  onJumpToCommencer,
  journalExtraction,
  selectedJournalIds = [],
  onToggleJournalSource,
  onClearJournalFilter,
  onPopulateFromJournals,
}) => {
  const activePool = isRefineMode ? refineQuestions : questions;
  const [cursorIndex, setCursorIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [freeform, setFreeform] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const safeIndex = activePool.length === 0 ? 0 : Math.min(cursorIndex, activePool.length - 1);
  const activeQuestion = activePool[safeIndex] || null;

  const chapterStatus = useMemo(() => {
    const map: Record<TailorInquiryChapterId, { answered: number; pending: number }> = {
      attraction: { answered: 0, pending: 0 },
      atmosphere: { answered: 0, pending: 0 },
      perception: { answered: 0, pending: 0 },
      expression: { answered: 0, pending: 0 },
      discernment: { answered: 0, pending: 0 },
      authorship: { answered: 0, pending: 0 },
    };
    (Object.values(responses || {}) as TailorInquiryResponseRecord[]).forEach((r) => {
      if (r && r.status === 'answered' && map[r.chapter]) {
        map[r.chapter].answered += 1;
      }
    });
    questions.forEach((q) => {
      if (q && map[q.chapter]) {
        map[q.chapter].pending += 1;
      }
    });
    return map;
  }, [questions, responses]);

  const previewFrames = useMemo(
    () =>
      commencerSlots
        .filter((s) => Boolean(s.imageUrl && s.imageUrl.trim()))
        .slice(0, 4),
    [commencerSlots]
  );

  const resetCardState = () => {
    setSelectedOptionId(null);
    setFreeform('');
    setShowRejectBox(false);
    setRejectReason('');
  };

  const handleSubmit = () => {
    if (!activeQuestion) return;
    const opt = activeQuestion.options.find((o) => o.id === selectedOptionId) || null;
    if (!opt && !freeform.trim()) return;
    onAnswerQuestion({
      question: activeQuestion,
      option: opt,
      freeformText: freeform.trim() || undefined,
    });
    resetCardState();
    setCursorIndex(0);
  };

  const handleSkip = () => {
    if (!activeQuestion) return;
    onSkipQuestion(activeQuestion);
    resetCardState();
    setCursorIndex(0);
  };

  const handleRejectConfirm = () => {
    if (!activeQuestion) return;
    onRejectInterpretation(
      activeQuestion,
      rejectReason.trim() || 'Reading did not match my intent'
    );
    resetCardState();
    setCursorIndex(0);
  };

  const totalAnswered = (Object.values(responses || {}) as TailorInquiryResponseRecord[]).filter(
    (r) => r && r.status === 'answered'
  ).length;
  const totalRejected = (Object.values(responses || {}) as TailorInquiryResponseRecord[]).filter(
    (r) => r && r.status === 'rejected'
  ).length;

  return (
    <section
      data-testid="tailor-guided-inquiry"
      className="porcelain-card rounded-3xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 p-4 sm:p-8 space-y-6 min-w-0 max-w-full overflow-hidden"
    >
      {/* Header & Mode Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5 min-w-0">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.2em] text-nous-subtle">
            <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
              {isRefineMode ? 'Refine Your Taste' : 'Guided Formulation'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalAnswered} answered</span>
            {totalRejected > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{totalRejected} rejected</span>
              </>
            )}
          </div>
          <h2 className="font-serif italic text-[1.65rem] sm:text-3xl lg:text-4xl leading-[1.15] text-[#141413] dark:text-zinc-50 tracking-tight break-words [text-wrap:balance]">
            {isRefineMode
              ? 'Sharpen what is emerging.'
              : 'Six quiet chapters to name your taste.'}
          </h2>
          <p className="font-sans text-[13px] sm:text-xs text-zinc-600 dark:text-zinc-400 max-w-2xl leading-relaxed break-words">
            Every question starts from your submitted references and unresolved tensions. Answers stay provisional until you review and approve the compiled dossier.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0 w-full md:w-auto">
          <button
            type="button"
            data-testid="tailor-refine-taste-btn"
            onClick={() => {
              onToggleRefineMode(!isRefineMode);
              resetCardState();
              setCursorIndex(0);
            }}
            className={`w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center px-3.5 py-2 rounded-lg border font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isRefineMode
                ? 'border-[#0D7A53] bg-[#E6F7F0] dark:bg-emerald-950/50 text-[#0D7A53] dark:text-emerald-300'
                : 'border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-[#0D7A53]'
            }`}
          >
            <RefreshCw size={12} className="shrink-0" />
            <span>{isRefineMode ? 'Back to Chapters' : 'Refine Your Taste'}</span>
          </button>

          <button
            type="button"
            data-testid="tailor-open-dossier-btn"
            onClick={onProceedToDossier}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center px-4 py-2 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] font-sans text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0D7A53] dark:hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>View Compiled Dossier</span>
            <ArrowRight size={13} className="shrink-0" />
          </button>
        </div>
      </div>

      {/* Six Chapters Progress Rail */}
      {!isRefineMode && (
        <div
          data-testid="tailor-inquiry-chapters"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
        >
          {TAILOR_INQUIRY_CHAPTERS.map((chapter) => {
            const st = chapterStatus[chapter.id];
            const isCurrent = activeQuestion?.chapter === chapter.id;
            const isComplete = st.pending === 0;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => {
                  const targetIdx = questions.findIndex((q) => q.chapter === chapter.id);
                  if (targetIdx >= 0) {
                    setCursorIndex(targetIdx);
                    resetCardState();
                  }
                }}
                className={`text-left min-h-[48px] px-3 py-2.5 rounded-lg border transition-colors cursor-pointer min-w-0 overflow-hidden ${
                  isCurrent
                    ? 'border-[#0D7A53] bg-white dark:bg-zinc-900 shadow-xs'
                    : isComplete
                    ? 'border-[#0D7A53]/25 bg-[#E6F7F0]/35 dark:bg-emerald-950/20'
                    : 'border-black/10 dark:border-white/10 bg-white/60 dark:bg-zinc-900/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                    0{chapter.index}
                  </span>
                  {isComplete && <Check size={11} className="text-[#0D7A53] shrink-0" />}
                </div>
                <span className="block font-serif text-[15px] sm:text-sm text-[#141413] dark:text-zinc-100 mt-0.5 truncate">
                  {chapter.label}
                </span>
                <span className="block font-sans text-[11px] sm:text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {st.pending > 0 ? `${st.pending} open` : 'Ready'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Optional Feedback Input for Refine Your Taste */}
      {isRefineMode && (
        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-zinc-900 p-3.5 sm:p-4 space-y-2 min-w-0 max-w-full">
          <label
            htmlFor="tailor-refine-feedback"
            className="block font-sans text-xs font-medium text-[#141413] dark:text-zinc-100"
          >
            Share a recent reaction, near miss, or new direction
          </label>
          <input
            id="tailor-refine-feedback"
            type="text"
            value={recentFeedback}
            onChange={(e) => onRecentFeedbackChange(e.target.value)}
            placeholder="e.g. The latest plates felt slightly too sterile and glossy..."
            className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[40px] rounded-lg border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 px-3 py-2 font-serif text-base sm:text-sm text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53]"
          />
          <p className="font-sans text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed break-words">
            Mimi converts this into a targeted question below — nothing becomes active until you approve it in the dossier.
          </p>
        </div>
      )}

      {/* Recent Journals Signal Strip (Self-Population + Source Filter) */}
      {journalExtraction && (
        <div
          data-testid="tailor-journal-intake-strip"
          className="rounded-2xl border border-[#8C4A27]/20 dark:border-orange-400/20 bg-[#FDF9F5] dark:bg-zinc-900/75 p-4 sm:p-5 space-y-3.5 min-w-0 max-w-full overflow-hidden"
        >
          {journalExtraction.sources.length > 0 ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#8C4A27] dark:text-orange-300">
                    <BookOpen size={11} className="shrink-0" />
                    <span>Journal Signal Intake</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {journalExtraction.sources.length} recent{' '}
                      {journalExtraction.sources.length === 1 ? 'journal' : 'journals'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {journalExtraction.newTouchpoints.length} new{' '}
                      {journalExtraction.newTouchpoints.length === 1 ? 'touchpoint' : 'touchpoints'}
                    </span>
                  </div>
                  <p className="font-sans text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed break-words">
                    Mimi scans your recent zines and drafts for materials, palettes, objects, and atmosphere — surfacing questions below or staging them into a provisional draft.
                  </p>
                </div>

                {onPopulateFromJournals && (
                  <button
                    type="button"
                    data-testid="tailor-populate-from-journals-btn"
                    disabled={journalExtraction.newTouchpoints.length === 0}
                    onClick={() => onPopulateFromJournals()}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center shrink-0 px-3.5 py-2 rounded-lg bg-[#8C4A27] hover:bg-[#733B1E] dark:bg-orange-500/90 dark:hover:bg-orange-400 text-white dark:text-zinc-950 font-sans text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  >
                    <Sparkles size={12} className="shrink-0" />
                    <span>
                      {journalExtraction.newTouchpoints.length > 0
                        ? `Populate Draft (${journalExtraction.newTouchpoints.length})`
                        : 'Journals Synced'}
                    </span>
                  </button>
                )}
              </div>

              {/* Source Journals Filter Rail */}
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                {selectedJournalIds.length > 0 && onClearJournalFilter && (
                  <button
                    type="button"
                    onClick={onClearJournalFilter}
                    className="min-h-[36px] sm:min-h-[30px] px-2.5 py-1 rounded-md border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-950 font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-300 hover:border-[#8C4A27] cursor-pointer whitespace-nowrap"
                  >
                    All journals
                  </button>
                )}
                {journalExtraction.sources.slice(0, 6).map((src) => {
                  const isIncluded =
                    selectedJournalIds.length === 0 || selectedJournalIds.includes(src.id);
                  return (
                    <button
                      key={src.id}
                      type="button"
                      data-testid={`tailor-journal-source-${src.id}`}
                      onClick={() => onToggleJournalSource?.(src.id)}
                      className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-[30px] max-w-full min-w-0 px-2.5 py-1 rounded-md border text-[11px] font-sans transition-colors cursor-pointer ${
                        isIncluded
                          ? 'border-[#8C4A27]/35 bg-white dark:bg-zinc-950 text-[#141413] dark:text-zinc-100'
                          : 'border-black/10 dark:border-white/10 bg-transparent text-zinc-400 dark:text-zinc-500 opacity-65 hover:opacity-100'
                      }`}
                    >
                      {src.coverImageUrl && src.coverImageUrl.trim() ? (
                        <img
                          src={src.coverImageUrl}
                          alt={src.title}
                          className="w-4 h-4 rounded-xs object-cover border border-black/10 shrink-0"
                        />
                      ) : (
                        <BookOpen size={11} className="shrink-0 opacity-60" />
                      )}
                      <span className="max-w-[140px] sm:max-w-[160px] truncate">{src.title}</span>
                      <span className="font-mono text-[9.5px] text-zinc-400 shrink-0">
                        {src.kind === 'draft' ? 'draft' : src.touchpointCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Newly Discovered Touchpoints (Click to Stage Individual Touchpoint) */}
              {journalExtraction.newTouchpoints.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/8 dark:border-white/8 min-w-0 max-w-full">
                  <span className="font-mono text-[9.5px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mr-1 shrink-0">
                    Stage single:
                  </span>
                  {journalExtraction.newTouchpoints.slice(0, 8).map((tp) => (
                    <button
                      key={tp.id}
                      type="button"
                      data-testid={`tailor-journal-chip-${tp.id}`}
                      title={`From “${tp.sourceZineTitle}”${tp.detail ? ` — ${tp.detail}` : ''}. Click to add to provisional Tailor draft.`}
                      onClick={() => onPopulateFromJournals?.([tp.id])}
                      className="inline-flex items-center gap-1.5 min-h-[34px] sm:min-h-[28px] max-w-full min-w-0 px-2.5 py-1 rounded border border-black/12 dark:border-white/15 bg-white dark:bg-zinc-950 hover:border-[#0D7A53] text-[11px] font-sans text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                    >
                      {tp.kind === 'palette' ? (
                        <span
                          className="w-2.5 h-2.5 rounded-xs border border-black/20 shrink-0"
                          style={{ backgroundColor: tp.label }}
                        />
                      ) : (
                        <Plus size={10} className="text-[#0D7A53] shrink-0" />
                      )}
                      <span className="max-w-[150px] truncate">{tp.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs font-sans text-zinc-500 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <BookOpen size={13} className="text-[#8C4A27] shrink-0" />
                <span>
                  Publish a zine or save a Studio journal draft to automatically surface recurring materials, palettes, and motifs here.
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Single Meaningful Question Focus Card */}
      {activeQuestion ? (
        <div
          data-testid={`tailor-inquiry-card-${activeQuestion.id}`}
          className="rounded-2xl border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 p-4 sm:p-7 space-y-5 min-w-0 max-w-full overflow-hidden"
        >
          {/* Meta row */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] text-zinc-500 dark:text-zinc-400 break-words">
                Chapter 0
                {TAILOR_INQUIRY_CHAPTERS.find((c) => c.id === activeQuestion.chapter)?.index || 1} ·{' '}
                {TAILOR_INQUIRY_CHAPTERS.find((c) => c.id === activeQuestion.chapter)?.label || 'Inquiry'}
              </span>
              <span
                className={`px-2 py-0.5 rounded border font-mono text-[9.5px] uppercase tracking-wider whitespace-nowrap ${
                  (ORIGIN_META[activeQuestion.origin] || ORIGIN_META.observed).className
                }`}
              >
                {(ORIGIN_META[activeQuestion.origin] || ORIGIN_META.observed).label}
              </span>
            </div>

            {activePool.length > 1 && (
              <div className="flex items-center gap-1 text-[11px] font-mono text-zinc-500 shrink-0">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => {
                    setCursorIndex((i) => Math.max(0, i - 1));
                    resetCardState();
                  }}
                  aria-label="Previous inquiry"
                  className="min-h-[36px] min-w-[36px] sm:min-h-[28px] sm:min-w-[28px] inline-flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="tabular-nums">
                  {safeIndex + 1} / {activePool.length}
                </span>
              </div>
            )}
          </div>

          {/* Grounded Observation citing submitted references or recent zines */}
          <div className="rounded-xl border border-black/8 dark:border-white/10 bg-[#FAF8F5] dark:bg-zinc-950 p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3.5 sm:gap-4 items-start min-w-0 max-w-full overflow-hidden">
            {activeQuestion.sourceZines && activeQuestion.sourceZines.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 max-w-full shrink-0">
                {activeQuestion.sourceZines.slice(0, 3).map((sz) =>
                  sz.coverImageUrl && sz.coverImageUrl.trim() ? (
                    <img
                      key={sz.id}
                      src={sz.coverImageUrl}
                      alt={sz.title}
                      title={sz.title}
                      className="w-11 h-14 rounded object-cover border border-black/15 shadow-xs"
                    />
                  ) : (
                    <div
                      key={sz.id}
                      title={sz.title}
                      className="w-11 h-14 rounded border border-[#8C4A27]/30 bg-[#FDF3EC] dark:bg-orange-950/35 flex flex-col items-center justify-center p-1 text-center overflow-hidden"
                    >
                      <BookOpen size={12} className="text-[#8C4A27] dark:text-orange-300 shrink-0" />
                      <span className="font-serif text-[8px] leading-tight text-[#8C4A27] dark:text-orange-200 line-clamp-2 mt-0.5 break-words">
                        {sz.title}
                      </span>
                    </div>
                  )
                )}
              </div>
            ) : (
              previewFrames.length > 0 && (
                <div className="grid grid-cols-2 gap-1 shrink-0 w-20">
                  {previewFrames.map((frame) => (
                    <img
                      key={frame.id}
                      src={frame.imageUrl}
                      alt={frame.roleTag || `Frame ${frame.slotIndex + 1}`}
                      className="w-9 h-9 rounded object-cover border border-black/10"
                    />
                  ))}
                </div>
              )
            )}
            <div className="space-y-1.5 flex-1 w-full min-w-0">
              <div
                className={`flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] ${
                  activeQuestion.origin === 'journal'
                    ? 'text-[#8C4A27] dark:text-orange-300'
                    : 'text-[#0D7A53] dark:text-emerald-400'
                }`}
              >
                {activeQuestion.origin === 'journal' ? <BookOpen size={11} /> : <Compass size={11} />}
                <span>
                  {activeQuestion.origin === 'journal'
                    ? 'Observed in Recent Journals'
                    : 'Mimi Observation'}
                </span>
              </div>
              <p className="font-serif text-[15px] leading-relaxed text-[#141413] dark:text-zinc-100 break-words">
                {activeQuestion.observation}
              </p>
              {Array.isArray(activeQuestion.evidenceRefs) && activeQuestion.evidenceRefs.length > 0 && (
                <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 break-words">
                  Evidence: {activeQuestion.evidenceRefs.join(' · ')}
                </p>
              )}
            </div>
          </div>

          {/* Single Question */}
          <div className="space-y-1.5 min-w-0">
            <h3 className="font-serif text-[1.2rem] sm:text-2xl text-[#141413] dark:text-zinc-50 leading-snug break-words [text-wrap:balance]">
              {activeQuestion.question}
            </h3>
            <p className="font-sans text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed break-words">
              {activeQuestion.whyItMatters}
            </p>
          </div>

          {/* Contextual Options */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 min-w-0">
            {(activeQuestion.options || []).map((opt) => {
              const selected = selectedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`tailor-inquiry-option-${opt.id}`}
                  onClick={() => setSelectedOptionId(selected ? null : opt.id)}
                  className={`w-full min-h-[44px] text-left p-3.5 sm:p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 min-w-0 overflow-hidden ${
                    selected
                      ? 'border-[#0D7A53] bg-[#E6F7F0]/55 dark:bg-emerald-950/35 ring-1 ring-[#0D7A53]/25'
                      : 'border-black/12 dark:border-white/12 bg-[#FAF8F5]/60 dark:bg-zinc-950/60 hover:border-black/30 dark:hover:border-white/30'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <span className="font-serif text-[15px] font-medium text-[#141413] dark:text-zinc-100 leading-snug break-words">
                        {opt.label}
                      </span>
                      {selected && <Check size={14} className="text-[#0D7A53] shrink-0 mt-0.5" />}
                    </div>
                    <p className="font-sans text-xs sm:text-[11.5px] text-zinc-600 dark:text-zinc-400 leading-relaxed break-words">
                      {opt.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Freeform Write-In */}
          <div className="space-y-1.5 min-w-0 max-w-full">
            <label
              htmlFor={`inq-freeform-${activeQuestion.id}`}
              className="block font-sans text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Or answer in your own words
            </label>
            <textarea
              id={`inq-freeform-${activeQuestion.id}`}
              data-testid="tailor-inquiry-freeform"
              rows={3}
              value={freeform}
              onChange={(e) => setFreeform(e.target.value)}
              placeholder={activeQuestion.placeholder}
              className="w-full min-w-0 max-w-full box-border min-h-[88px] rounded-lg border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 px-3 py-2.5 font-serif text-base sm:text-sm text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-[#0D7A53] resize-y"
            />
          </div>

          {/* Optional Reject Interpretation Panel */}
          {showRejectBox && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 sm:p-4 space-y-2.5 min-w-0 max-w-full">
              <div className="flex items-center gap-1.5 text-xs font-sans font-medium text-amber-900 dark:text-amber-200">
                <AlertCircle size={13} className="shrink-0" />
                <span>Reject Mimi&apos;s reading of your references</span>
              </div>
              <input
                type="text"
                data-testid="tailor-inquiry-reject-input"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Optional: what did this observation get wrong?"
                className="w-full min-w-0 max-w-full box-border min-h-[44px] sm:min-h-[38px] rounded-lg border border-amber-500/30 bg-white dark:bg-zinc-900 px-3 py-2 font-sans text-base sm:text-xs text-[#141413] dark:text-zinc-100 focus:outline-none focus:border-amber-600"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tailor-inquiry-reject-confirm"
                  onClick={handleRejectConfirm}
                  className="min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-md bg-amber-900 dark:bg-amber-200 text-white dark:text-amber-950 font-sans text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  Confirm Rejection
                </button>
                <button
                  type="button"
                  onClick={() => setShowRejectBox(false)}
                  className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-md text-xs font-sans text-zinc-600 dark:text-zinc-300 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-black/10 dark:border-white/10 min-w-0">
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                data-testid="tailor-inquiry-submit"
                disabled={!selectedOptionId && !freeform.trim()}
                onClick={handleSubmit}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] justify-center px-4 py-2 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] hover:bg-[#0D7A53] dark:hover:bg-emerald-400 text-white dark:text-[#141413] font-sans text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                <Sparkles size={12} className="shrink-0" />
                <span>Stage Provisional Answer</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  data-testid="tailor-inquiry-skip"
                  onClick={handleSkip}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] justify-center px-3 py-2 rounded-lg border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 text-xs font-sans text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <SkipForward size={12} className="shrink-0" />
                  <span>Skip</span>
                </button>

                <button
                  type="button"
                  data-testid="tailor-inquiry-reject"
                  onClick={() => setShowRejectBox((v) => !v)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] justify-center px-3 py-2 rounded-lg border border-black/12 dark:border-white/12 bg-white dark:bg-zinc-900 text-xs font-sans text-zinc-600 dark:text-zinc-300 hover:border-amber-600 hover:text-amber-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <ThumbsDown size={12} className="shrink-0" />
                  <span>Reject reading</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onJumpToCommencer}
              className="min-h-[36px] sm:min-h-0 text-xs font-sans text-zinc-500 hover:text-[#0D7A53] hover:underline cursor-pointer text-center sm:text-right whitespace-nowrap"
            >
              Adjust Commencer frames
            </button>
          </div>
        </div>
      ) : (
        <div
          data-testid="tailor-inquiry-complete"
          className="rounded-2xl border border-[#0D7A53]/30 bg-[#E6F7F0]/35 dark:bg-emerald-950/25 p-5 sm:p-8 text-center space-y-4"
        >
          <div className="w-10 h-10 rounded-full bg-[#0D7A53] text-white flex items-center justify-center mx-auto">
            <Check size={18} />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif italic text-xl sm:text-2xl text-[#141413] dark:text-zinc-50 [text-wrap:balance]">
              Your six chapters are articulated.
            </h3>
            <p className="font-sans text-xs text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto leading-relaxed">
              Review your Compiled Aesthetic Dossier, verify identity separation, and approve provisional laws before sending this sensibility into Studio.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onProceedToDossier}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] justify-center px-5 py-2.5 rounded-lg bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] font-sans text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Review &amp; Approve Dossier</span>
              <ArrowRight size={13} className="shrink-0" />
            </button>
            <button
              type="button"
              onClick={onResetInquiryProgress}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] justify-center px-4 py-2.5 rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-zinc-900 text-xs font-sans text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw size={12} className="shrink-0" />
              <span>Re-run Inquiry</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
