import React from 'react';
import {
  AlertCircle,
  Check,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  PlateReference,
  StudioPlateBinding,
  ZineMetadata,
  ZinePage,
} from '../types';
import { PLATE_FRAMING_QUICK_CUES } from '../utils/preGenPromptAutocomplete';
import { isDirectPhotoLocked } from '../utils/zineBatchImages';

export interface EditionPlateProofingPanelProps {
  metadata: ZineMetadata;
  isBatchGenerating: boolean;
  activeRenderingKeys: Set<string>;
  onClose: () => void;
  onRenderAllPlates: () => void;
  onRenderSinglePlate: (target: 'cover' | number) => void;
  onUpdatePrompt: (target: 'cover' | number, nextPrompt: string) => void;
  onSwitchCoverUsage: (usage: 'direct' | 'reference') => void;
  onAssignUnmatchedDirection: (direction: StudioPlateBinding, pageIndex: number) => void;
  onDismissUnmatchedDirection: (direction: StudioPlateBinding) => void;
}

const isPhotoUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:image/svg+xml')) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
};

const getPassageExcerpt = (page: ZinePage): string => {
  const raw = (page.bodyCopy || page.subhead || '').trim();
  if (!raw) return '';
  return raw.length > 220 ? `${raw.slice(0, 217).trim()}…` : raw;
};

const getCastAndReferences = (refs?: PlateReference[]) => {
  const list = Array.isArray(refs) ? refs : [];
  const cast = list.filter(
    (r) =>
      r.translationRole === 'character' ||
      String(r.specimenId || '').startsWith('doll_') ||
      String(r.handle || '').startsWith('*')
  );
  const visualRefs = list.filter((r) => !cast.includes(r));
  return { cast, visualRefs };
};

export const EditionPlateProofingPanel: React.FC<EditionPlateProofingPanelProps> = ({
  metadata,
  isBatchGenerating,
  activeRenderingKeys,
  onClose,
  onRenderAllPlates,
  onRenderSinglePlate,
  onUpdatePrompt,
  onSwitchCoverUsage,
  onAssignUnmatchedDirection,
  onDismissUnmatchedDirection,
}) => {
  const pages = metadata.content.pages || [];
  const coverBinding = metadata.content.studioPlateBindings?.find((b) => b.slot === 'cover');
  const coverDirectLocked = isDirectPhotoLocked(coverBinding);
  const coverPhotoUrl =
    (isPhotoUrl(metadata.content.coverMediaUrl) && metadata.content.coverMediaUrl) ||
    (isPhotoUrl(metadata.coverImageUrl) && metadata.coverImageUrl) ||
    (isPhotoUrl(coverBinding?.referenceImageUrl) && coverBinding?.referenceImageUrl) ||
    null;

  const coverPrompt =
    (coverBinding?.promptMode === 'direct' && coverBinding.imagePrompt?.trim()) ||
    metadata.content.coverImagePrompt ||
    `Editorial monograph cover for "${metadata.title || metadata.content.title || 'Untitled Edition'}".`;

  const coverRefs = getCastAndReferences(metadata.content.coverConditioningReferences);
  const unmatchedDirections = metadata.content.unmatchedPlateDirections || [];

  const renderablePendingCount =
    (!coverDirectLocked && !coverPhotoUrl ? 1 : 0) +
    pages.filter((p) => {
      if (isDirectPhotoLocked(p.studioPlateBinding)) return false;
      const url = p.originalMediaUrl || (p as any).imageUrl;
      return !isPhotoUrl(url);
    }).length;

  const appendFramingCue = (
    target: 'cover' | number,
    currentPrompt: string,
    cue: string
  ) => {
    const trimmed = currentPrompt.trim();
    if (trimmed.toLowerCase().includes(cue.toLowerCase())) return;
    const next = trimmed ? `${trimmed}. ${cue}` : cue;
    onUpdatePrompt(target, next);
  };

  const isCoverRendering = activeRenderingKeys.has('cover');

  return (
    <section
      data-testid="edition-plate-proofing-panel"
      aria-label="Plate proofing and prompt review"
      className="my-5 rounded-2xl border border-nous-border bg-white dark:bg-[#121110] shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-nous-border/70 flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] dark:bg-stone-900/60">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-serif italic text-lg text-nous-text leading-tight">
              Plate Proofing
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
              · {pages.length + 1} plates
              {coverDirectLocked ? ' · Cover locked to your photo' : ''}
            </span>
          </div>
          <p className="font-sans text-xs text-nous-subtle mt-0.5">
            Review or edit the queued prompt beside each passage, then render one plate or render all remaining plates.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="proofing-render-all-plates-btn"
            onClick={onRenderAllPlates}
            disabled={isBatchGenerating}
            className="px-3.5 py-2 rounded-xl bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] hover:opacity-90 font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {isBatchGenerating ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Sparkles size={12} />
            )}
            <span>
              {isBatchGenerating
                ? 'Rendering…'
                : renderablePendingCount > 0
                ? `Render plates (${renderablePendingCount})`
                : 'Render plates'}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide Plate Proofing"
            className="p-2 rounded-xl border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Unmatched Pre-Compose Scene Directions — Explicit assignment before rendering */}
        {unmatchedDirections.length > 0 && (
          <div
            data-testid="proofing-unmatched-directions"
            className="rounded-xl border border-amber-500/45 bg-amber-50/75 dark:bg-amber-950/25 p-4 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                size={15}
                className="text-amber-700 dark:text-amber-300 shrink-0 mt-0.5"
              />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold text-amber-900 dark:text-amber-200">
                  Unmatched scene direction ({unmatchedDirections.length})
                </p>
                <p className="font-sans text-xs text-amber-900/85 dark:text-amber-200/85 mt-0.5">
                  No passage clearly matched these scene directions. Assign each to a passage before rendering, or dismiss it.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {unmatchedDirections.map((dir) => {
                const dirTitle = dir.sceneLabel?.trim() || dir.label || 'Unnamed scene';
                const castList = dir.subjectRefs || [];
                return (
                  <div
                    key={dir.id || dir.slot}
                    data-testid={`proofing-unmatched-row-${dir.slot}`}
                    className="p-3 rounded-xl border border-amber-500/35 bg-white dark:bg-[#121110] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="font-serif italic text-sm text-nous-text">
                        “{dirTitle}”
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-sans text-nous-subtle">
                        {castList.length > 0 && (
                          <span>
                            Cast: {castList.map((s) => s.dollName).join(', ')}
                          </span>
                        )}
                        {dir.imagePrompt?.trim() && (
                          <span className="truncate max-w-md">
                            · {dir.imagePrompt.trim()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Assign ${dirTitle} to a passage`}
                        data-testid={`proofing-assign-unmatched-${dir.slot}`}
                        defaultValue=""
                        onChange={(e) => {
                          const idx = Number(e.target.value);
                          if (Number.isInteger(idx) && idx >= 0) {
                            onAssignUnmatchedDirection(dir, idx);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900 font-sans text-xs text-nous-text cursor-pointer"
                      >
                        <option value="">Assign to passage…</option>
                        {pages.map((p, idx) => (
                          <option key={idx} value={idx}>
                            Plate {String(idx + 1).padStart(2, '0')} · {p.headline || `Passage ${idx + 1}`}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onDismissUnmatchedDirection(dir)}
                        aria-label={`Dismiss ${dirTitle}`}
                        className="p-1.5 rounded-lg text-nous-subtle hover:text-rose-600 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Cover Plate Proofing Row */}
        <div
          data-testid="proofing-row-cover"
          className="rounded-xl border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900/50 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
        >
          <div className="lg:col-span-4 flex items-start gap-3">
            <div className="w-20 aspect-[4/5] rounded-lg overflow-hidden border border-nous-border bg-stone-200 dark:bg-stone-800 shrink-0 flex items-center justify-center">
              {coverPhotoUrl ? (
                <img
                  src={coverPhotoUrl}
                  alt="Cover plate"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon size={18} className="text-nous-subtle" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle block">
                Cover
              </span>
              <p className="font-serif italic text-base text-nous-text leading-snug">
                {metadata.title || metadata.content.title || 'Edition Cover'}
              </p>
              <p className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                {coverDirectLocked
                  ? 'Your photo · Skipped on render'
                  : coverPhotoUrl
                  ? 'Rendered'
                  : 'Queued for render'}
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-2.5">
            {coverDirectLocked ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                <p className="font-sans text-xs text-nous-subtle">
                  Your uploaded photo stays as the cover. Batch rendering and scene renders will leave Cover untouched.
                </p>
                <button
                  type="button"
                  data-testid="proofing-cover-switch-to-ai-btn"
                  onClick={() => onSwitchCoverUsage('reference')}
                  className="px-2.5 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-[#121110] font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#109E6C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Use as AI reference instead
                </button>
              </div>
            ) : (
              <>
                {(coverRefs.cast.length > 0 || coverRefs.visualRefs.length > 0 || coverBinding?.referenceImageUrl) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {coverRefs.cast.map((c) => (
                      <span
                        key={c.specimenId}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-nous-border bg-white dark:bg-[#121110] text-xs text-nous-text"
                      >
                        {c.thumbnailUrl && (
                          <img
                            src={c.thumbnailUrl}
                            alt={c.displayName || c.handle}
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded object-cover"
                          />
                        )}
                        <span className="font-sans text-[11px]">
                          Cast: {c.displayName || c.handle}
                        </span>
                      </span>
                    ))}
                    {coverBinding?.referenceImageUrl && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-nous-border bg-white dark:bg-[#121110] text-xs text-nous-text">
                        <img
                          src={coverBinding.referenceImageUrl}
                          alt={coverBinding.referenceImageName || 'Cover reference'}
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded object-cover"
                        />
                        <span className="font-sans text-[11px]">
                          Ref: {coverBinding.referenceImageName || 'Cover photo'}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                      Queued cover prompt
                    </span>
                    {coverBinding?.referenceImageUrl && (
                      <button
                        type="button"
                        onClick={() => onSwitchCoverUsage('direct')}
                        className="font-mono text-[9.5px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Use photo directly instead
                      </button>
                    )}
                  </div>
                  <textarea
                    data-testid="proofing-prompt-cover"
                    rows={2}
                    value={coverPrompt}
                    onChange={(e) => onUpdatePrompt('cover', e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-nous-border bg-white dark:bg-[#121110] font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C] resize-y"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {PLATE_FRAMING_QUICK_CUES.map((cue) => (
                        <button
                          key={cue.id}
                          type="button"
                          onClick={() => appendFramingCue('cover', coverPrompt, cue.snippet)}
                          className="px-2 py-0.5 rounded border border-nous-border/80 bg-white dark:bg-[#121110] font-mono text-[9.5px] text-nous-subtle hover:text-nous-text hover:border-[#109E6C] whitespace-nowrap cursor-pointer"
                        >
                          + {cue.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      data-testid="proofing-render-single-cover"
                      disabled={isCoverRendering || isBatchGenerating}
                      onClick={() => onRenderSinglePlate('cover')}
                      className="px-3 py-1.5 rounded-lg border border-nous-text bg-white dark:bg-[#121110] hover:bg-nous-text hover:text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {isCoverRendering ? (
                        <Loader2 size={11} className="animate-spin" />
                      ) : (
                        <Sparkles size={11} />
                      )}
                      <span>{isCoverRendering ? 'Rendering…' : 'Render plate'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Passage Plate Proofing Rows */}
        <div className="space-y-3">
          {pages.map((page, idx) => {
            const plateKey = `act_${idx + 1}`;
            const isRendering = activeRenderingKeys.has(plateKey);
            const binding = page.studioPlateBinding;
            const isDirectLocked = isDirectPhotoLocked(binding);
            const currentUrl =
              (isPhotoUrl(page.originalMediaUrl) && page.originalMediaUrl) ||
              (isPhotoUrl((page as any).imageUrl) && (page as any).imageUrl) ||
              (isDirectLocked && isPhotoUrl(binding?.referenceImageUrl) && binding?.referenceImageUrl) ||
              null;

            const queuedPrompt =
              (binding?.promptMode === 'direct' && binding.imagePrompt?.trim()) ||
              page.imagePrompt ||
              `Editorial photography plate illustrating "${page.headline || `Plate ${idx + 1}`}".`;

            const { cast, visualRefs } = getCastAndReferences(page.references);
            const matchedSceneName = binding?.sceneLabel?.trim();
            const excerpt = getPassageExcerpt(page);

            return (
              <div
                key={idx}
                data-testid={`proofing-row-page-${idx}`}
                className="rounded-xl border border-nous-border/80 bg-white dark:bg-[#121110] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
              >
                {/* Passage Context */}
                <div className="lg:col-span-5 flex items-start gap-3">
                  <div className="w-20 aspect-[4/5] rounded-lg overflow-hidden border border-nous-border bg-[#FAF8F5] dark:bg-stone-900 shrink-0 flex items-center justify-center">
                    {currentUrl ? (
                      <img
                        src={currentUrl}
                        alt={page.headline || `Plate ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={18} className="text-nous-subtle" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                      <span>Plate {String(idx + 1).padStart(2, '0')}</span>
                      {matchedSceneName && (
                        <>
                          <span>·</span>
                          <span
                            data-testid={`proofing-matched-scene-${idx}`}
                            className="text-[#0D7A53] dark:text-emerald-400 font-semibold normal-case tracking-normal"
                          >
                            Matched “{matchedSceneName}”
                          </span>
                        </>
                      )}
                    </div>
                    <p className="font-serif italic text-base text-nous-text leading-snug">
                      {page.headline || `Passage ${idx + 1}`}
                    </p>
                    {excerpt && (
                      <p className="font-serif text-xs text-nous-subtle leading-relaxed line-clamp-3">
                        {excerpt}
                      </p>
                    )}
                    <p className="font-mono text-[10px] text-nous-subtle pt-0.5">
                      {isDirectLocked ? (
                        <span className="text-[#0D7A53] dark:text-emerald-400">
                          Your photo · Direct plate
                        </span>
                      ) : currentUrl ? (
                        <span className="inline-flex items-center gap-1 text-[#0D7A53] dark:text-emerald-400">
                          <Check size={10} /> Rendered
                        </span>
                      ) : (
                        'Queued for render'
                      )}
                    </p>
                  </div>
                </div>

                {/* Cast, Reference & Editable Oracle Prompt */}
                <div className="lg:col-span-7 space-y-2.5">
                  {(cast.length > 0 || visualRefs.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {cast.map((c) => (
                        <span
                          key={c.specimenId}
                          data-testid={`proofing-cast-${idx}-${c.specimenId}`}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[#109E6C]/40 bg-[#E6F7F0]/45 dark:bg-emerald-950/25 text-xs text-nous-text"
                        >
                          {c.thumbnailUrl && (
                            <img
                              src={c.thumbnailUrl}
                              alt={c.displayName || c.handle}
                              referrerPolicy="no-referrer"
                              className="w-4 h-4 rounded object-cover"
                            />
                          )}
                          <span className="font-sans text-[11px] font-medium">
                            {c.displayName || c.handle}
                          </span>
                        </span>
                      ))}
                      {visualRefs.map((r) => (
                        <span
                          key={r.specimenId}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900 text-xs text-nous-text"
                        >
                          {r.thumbnailUrl && (
                            <img
                              src={r.thumbnailUrl}
                              alt={r.displayName || r.handle}
                              referrerPolicy="no-referrer"
                              className="w-4 h-4 rounded object-cover"
                            />
                          )}
                          <span className="font-sans text-[11px]">
                            Ref: {r.displayName || r.handle}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}

                  {isDirectLocked ? (
                    <p className="font-sans text-xs text-nous-subtle">
                      Using your assigned photo directly for this plate.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
                          Queued prompt
                          {binding?.promptMode === 'direct' ? ' · Exact prompt' : ' · Oracle'}
                        </span>
                        {binding?.wardrobeLabel && (
                          <span className="font-mono text-[9.5px] text-nous-subtle">
                            Wardrobe: {binding.wardrobeLabel}
                          </span>
                        )}
                      </div>
                      <textarea
                        data-testid={`proofing-prompt-page-${idx}`}
                        rows={2}
                        value={queuedPrompt}
                        onChange={(e) => onUpdatePrompt(idx, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/60 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C] resize-y"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {PLATE_FRAMING_QUICK_CUES.map((cue) => (
                            <button
                              key={cue.id}
                              type="button"
                              onClick={() => appendFramingCue(idx, queuedPrompt, cue.snippet)}
                              className="px-2 py-0.5 rounded border border-nous-border/80 bg-[#FAF8F5] dark:bg-stone-900/60 font-mono text-[9.5px] text-nous-subtle hover:text-nous-text hover:border-[#109E6C] whitespace-nowrap cursor-pointer"
                            >
                              + {cue.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          data-testid={`proofing-render-single-page-${idx}`}
                          disabled={isRendering || isBatchGenerating}
                          onClick={() => onRenderSinglePlate(idx)}
                          className="px-3 py-1.5 rounded-lg border border-nous-text bg-white dark:bg-[#121110] hover:bg-nous-text hover:text-nous-base font-mono text-[10px] font-semibold uppercase tracking-wider text-nous-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {isRendering ? (
                            <Loader2 size={11} className="animate-spin" />
                          ) : (
                            <Sparkles size={11} />
                          )}
                          <span>
                            {isRendering
                              ? 'Rendering…'
                              : currentUrl
                              ? 'Re-render plate'
                              : 'Render plate'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
