import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Edit3, Sparkles, X } from 'lucide-react';
import type {
  CommencerGridSlot,
  TailorCalibrationInput,
  TailorObservation,
} from '../../types';
import { deriveEvidenceObservations, isSampleCommencerSlot } from '../../utils/tailorHouseStyle';

interface TailorObservationsStepProps {
  commencerSlots: CommencerGridSlot[];
  calibration: TailorCalibrationInput;
  onUpdateObservations: (next: TailorObservation[]) => void;
  onAnalyzeBoard: () => void;
  isAnalyzingBoard: boolean;
  auraSummary?: string;
  onBackToReferences: () => void;
  onContinue: () => void;
  feedbackMessage?: string | null;
}

export const TailorObservationsStep: React.FC<TailorObservationsStepProps> = ({
  commencerSlots,
  calibration,
  onUpdateObservations,
  onAnalyzeBoard,
  isAnalyzingBoard,
  auraSummary,
  onBackToReferences,
  onContinue,
  feedbackMessage,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [showDeeperAura, setShowDeeperAura] = useState(false);

  const populatedSlots = useMemo(
    () =>
      commencerSlots
        .map((slot, idx) => ({
          slot,
          idx,
          code: `0${idx + 1}A`,
          isSample: isSampleCommencerSlot(slot),
        }))
        .filter((item) => Boolean(item.slot.imageUrl?.trim())),
    [commencerSlots]
  );

  const observations = useMemo<TailorObservation[]>(() => {
    const saved = calibration.editorialStyle?.observations;
    if (Array.isArray(saved) && saved.length > 0) return saved;
    return deriveEvidenceObservations(commencerSlots, calibration);
  }, [calibration, commencerSlots]);

  const userCount = populatedSlots.filter((p) => !p.isSample).length;
  const sampleCount = populatedSlots.filter((p) => p.isSample).length;

  const setStatus = (id: string, status: TailorObservation['status']) => {
    const next = observations.map((obs) => (obs.id === id ? { ...obs, status } : obs));
    onUpdateObservations(next);
  };

  const commitEdit = (id: string) => {
    const trimmed = draftText.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    const next = observations.map((obs) =>
      obs.id === id ? { ...obs, text: trimmed, status: 'kept' as const } : obs
    );
    onUpdateObservations(next);
    setEditingId(null);
    setDraftText('');
  };

  const visibleObservations = observations.filter((o) => o.status !== 'dismissed');
  const dismissedCount = observations.length - visibleObservations.length;

  return (
    <section
      data-testid="tailor-observations-step"
      className="space-y-6 rounded-2xl border border-nous-border bg-nous-base p-5 sm:p-7 text-nous-text"
    >
      <div className="flex flex-col gap-3 border-b border-nous-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h2
            className="text-2xl sm:text-3xl font-normal leading-tight text-nous-text"
            style={{
              fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif',
              textWrap: 'balance',
            }}
          >
            What Tailor noticed
          </h2>
          <p className="text-xs sm:text-sm text-nous-subtle leading-relaxed max-w-xl">
            Keep what feels right, edit the wording, or dismiss anything off the mark.
          </p>
        </div>

        <button
          type="button"
          onClick={onAnalyzeBoard}
          disabled={isAnalyzingBoard || populatedSlots.length === 0}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-nous-border bg-nous-surface px-3.5 py-2 text-xs font-medium text-nous-text transition-colors hover:border-[#0D7A53] disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#0D7A53] dark:text-[#109E6C]" />
          <span>{isAnalyzingBoard ? 'Reading frames…' : 'Refresh reading'}</span>
        </button>
      </div>

      {feedbackMessage && (
        <div
          role="status"
          className="rounded-xl border border-[#109E6C]/35 bg-[#E6F7F0]/65 dark:bg-emerald-950/35 px-3.5 py-2.5 text-xs text-[#0D7A53] dark:text-emerald-300"
        >
          {feedbackMessage}
        </div>
      )}

      {/* Reference Strip with explicit provenance */}
      {populatedSlots.length > 0 ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-nous-subtle tabular-nums">
            <span>
              {userCount} {userCount === 1 ? 'uploaded frame' : 'uploaded frames'}
            </span>
            {sampleCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {sampleCount} sample {sampleCount === 1 ? 'frame' : 'frames'}
                </span>
              </>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {populatedSlots.map(({ slot, code, isSample }) => (
              <div key={slot.id} className="w-20 shrink-0 space-y-1">
                <div className="aspect-square overflow-hidden rounded-lg border border-nous-border bg-nous-surface">
                  <img
                    src={slot.imageUrl}
                    alt={slot.fileName || `Frame ${code}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-nous-subtle font-mono">
                  <span>{code}</span>
                  <span>{isSample ? 'Sample' : 'Yours'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-nous-surface px-4 py-5 text-xs text-nous-subtle">
          No reference images yet. Add at least 1 image in step 01 to generate observations, or continue directly to choose your voice and boundaries.
        </div>
      )}

      {/* Evidence-backed observations list */}
      {visibleObservations.length > 0 && (
        <ul className="divide-y divide-nous-border border-y border-nous-border">
          {visibleObservations.map((obs) => {
            const isEditing = editingId === obs.id;
            const isKept = obs.status === 'kept';
            return (
              <li
                key={obs.id}
                data-testid={`tailor-observation-${obs.id}`}
                className="space-y-2.5 py-4"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-nous-subtle">
                  <span>{obs.source === 'sample' ? 'From sample board' : 'From your uploads'}</span>
                  {obs.evidenceFrames.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{obs.evidenceFrames.join(', ')}</span>
                    </>
                  )}
                  {isKept && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#0D7A53] dark:text-[#109E6C]">Kept</span>
                    </>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      className="w-full rounded-lg border border-nous-border bg-nous-base px-3 py-2 text-sm text-nous-text outline-none focus:border-[#0D7A53]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => commitEdit(obs.id)}
                        className="rounded-lg bg-[#0D7A53] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0A6343] cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setDraftText('');
                        }}
                        className="rounded-lg border border-nous-border px-3 py-1.5 text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm leading-relaxed text-nous-text">{obs.text}</p>
                )}

                {!isEditing && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={isKept}
                      onClick={() => setStatus(obs.id, isKept ? 'pending' : 'kept')}
                      className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isKept
                          ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                          : 'border-nous-border bg-nous-base text-nous-text hover:border-[#0D7A53]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isKept ? 'Kept' : 'Keep'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(obs.id);
                        setDraftText(obs.text);
                      }}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-nous-border bg-nous-base px-3 py-1 text-xs text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStatus(obs.id, 'dismissed')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-nous-border bg-nous-base px-3 py-1 text-xs text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {dismissedCount > 0 && (
        <div className="flex items-center justify-between text-xs text-nous-subtle">
          <span>
            {dismissedCount} dismissed {dismissedCount === 1 ? 'observation' : 'observations'}
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateObservations(observations.map((o) => ({ ...o, status: 'pending' as const })))
            }
            className="text-nous-text underline underline-offset-4 hover:text-[#0D7A53] cursor-pointer"
          >
            Restore all
          </button>
        </div>
      )}

      {/* Optional collapsible deeper Aura reading (NOT a required gate) */}
      <div className="border-t border-nous-border pt-4">
        <button
          type="button"
          aria-expanded={showDeeperAura}
          onClick={() => setShowDeeperAura((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-nous-subtle transition-colors hover:text-nous-text cursor-pointer"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showDeeperAura ? 'rotate-180' : ''}`}
          />
          <span>Deeper reading (optional)</span>
        </button>

        {showDeeperAura && (
          <div className="mt-3 rounded-xl bg-nous-surface p-4 text-xs leading-relaxed text-nous-subtle">
            {auraSummary?.trim() ? (
              <p className="text-nous-text">{auraSummary}</p>
            ) : (
              <p>
                Run “Refresh reading” above or continue straight ahead—deeper atmospheric readings are optional and never block your house style.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-nous-border pt-5">
        <button
          type="button"
          onClick={onBackToReferences}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-text transition-colors hover:bg-nous-surface cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to references</span>
        </button>

        <button
          type="button"
          data-testid="tailor-observations-next-btn"
          onClick={onContinue}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0D7A53] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0A6343] dark:bg-[#109E6C] dark:hover:bg-[#0D7A53] cursor-pointer whitespace-nowrap"
        >
          <span>Continue to house style</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
};

export default TailorObservationsStep;
