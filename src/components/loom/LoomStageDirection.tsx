import React, { useState } from 'react';
import { ArrowRight, Check, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  LoomApproachApprovalStatus,
  LoomBrandDoctrine,
  LoomCampaignRecord,
  LoomCreativeApproach,
} from '../../types';
import {
  getCalibrationModeLabel,
  hydrateLoomCampaignStageState,
} from '../../utils/loomIntelligenceEngine';

interface LoomStageDirectionProps {
  campaign: LoomCampaignRecord;
  activeDoctrine: LoomBrandDoctrine;
  isSynthesizingGemini: boolean;
  onUpdateCampaign: (
    next: LoomCampaignRecord,
    changedStage?: 'direction',
    staleReason?: string
  ) => void;
  onRecompileDirection: () => void;
  onSynthesizeWithGemini: () => void;
  onCompileDossiers: () => void;
  onGoToOriginate: () => void;
}

export const LoomStageDirection: React.FC<LoomStageDirectionProps> = ({
  campaign,
  activeDoctrine,
  isSynthesizingGemini,
  onUpdateCampaign,
  onRecompileDirection,
  onSynthesizeWithGemini,
  onCompileDossiers,
  onGoToOriginate,
}) => {
  const stageState = hydrateLoomCampaignStageState(campaign, activeDoctrine);
  const [showAddApproach, setShowAddApproach] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newHook, setNewHook] = useState('');
  const [newLead, setNewLead] = useState('');

  const isDirectionCompiled = Boolean(
    stageState.directionCompiledAt && campaign.creativeApproaches.length > 0
  );

  if (!isDirectionCompiled) {
    return (
      <div className="py-10 text-center space-y-4">
        <h2 className="font-serif text-2xl font-normal text-stone-900 dark:text-zinc-50">
          Direction is queued
        </h2>
        <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-md mx-auto">
          Complete or confirm your Stage 1 inputs first, then compile to generate the Source
          Campaign Thesis and Creative Approach Variations.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToOriginate}
            className="h-10 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            Review Stage 1 inputs
          </button>
          <button
            type="button"
            onClick={onRecompileDirection}
            className="h-10 px-5 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-stone-800 dark:hover:bg-white whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <span>Compile direction now</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const approvedCount = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  ).length;
  const selectedChannelCount = campaign.sourceCampaign.selectedChannelIds.length;

  const handleEditThesis = (nextThesis: string) => {
    onUpdateCampaign(
      {
        ...campaign,
        sourceCampaign: {
          ...campaign.sourceCampaign,
          canonicalThesis: nextThesis,
          thesisEditedByUser: true,
        },
      },
      'direction',
      'Source Campaign Thesis edited by author.'
    );
  };

  const handleSetApproachStatus = (approachId: string, status: LoomApproachApprovalStatus) => {
    onUpdateCampaign(
      {
        ...campaign,
        creativeApproaches: campaign.creativeApproaches.map((a) =>
          a.id === approachId ? { ...a, status } : a
        ),
      },
      'direction',
      'Updated Creative Approach approval selection.'
    );
  };

  const handleEditApproachField = (
    approachId: string,
    field: 'title' | 'hook' | 'leadStrategy',
    value: string
  ) => {
    onUpdateCampaign(
      {
        ...campaign,
        creativeApproaches: campaign.creativeApproaches.map((a) =>
          a.id === approachId
            ? {
                ...a,
                [field]: value,
                status: a.status === 'proposed' ? 'revised' : a.status,
              }
            : a
        ),
      },
      'direction',
      'Edited Creative Approach specification.'
    );
  };

  const handleAddCustomApproach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newHook.trim()) return;
    const nextCode = String.fromCharCode(65 + campaign.creativeApproaches.length);
    const custom: LoomCreativeApproach = {
      id: `approach_custom_${Date.now().toString(36)}`,
      code: nextCode,
      title: newTitle.trim(),
      leadStrategy:
        newLead.trim() || 'Author-defined creative angle anchored to the canonical thesis.',
      hook: newHook.trim(),
      suitability: 'Custom campaign expression.',
      rationale: 'Added explicitly during Stage 2 Direction review.',
      status: 'approved',
    };
    onUpdateCampaign(
      {
        ...campaign,
        creativeApproaches: [...campaign.creativeApproaches, custom],
      },
      'direction',
      `Added custom creative approach ${nextCode}.`
    );
    setNewTitle('');
    setNewHook('');
    setNewLead('');
    setShowAddApproach(false);
  };

  return (
    <div className="space-y-7">
      {/* Stage Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-stone-900 dark:text-zinc-50">
            Direction
          </h2>
          <p className="text-sm text-stone-600 dark:text-zinc-400">
            Verify the canonical Source Campaign Thesis and approve one or more Creative Approach
            Variations before translating to platforms and associates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {stageState.directionStale && (
            <button
              type="button"
              onClick={onRecompileDirection}
              className="h-9 px-3 rounded-lg border border-amber-400 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh from Stage 1
            </button>
          )}
          <button
            type="button"
            onClick={onSynthesizeWithGemini}
            disabled={isSynthesizingGemini}
            className="h-9 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {isSynthesizingGemini ? 'Synthesizing...' : 'Deepen with Gemini'}
          </button>
        </div>
      </div>

      {/* Pinned Foundation Snapshot Metadata */}
      {stageState.foundationSnapshot && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 dark:text-zinc-400 border-y border-stone-200 dark:border-zinc-800 py-3">
          <span>
            Snapshot: {stageState.foundationSnapshot.brandName}{' '}
            <span className="font-mono">{stageState.foundationSnapshot.doctrineVersionLabel}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>{getCalibrationModeLabel(stageState.foundationSnapshot.calibrationMode)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {stageState.foundationSnapshot.audienceCount} audiences
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{selectedChannelCount} target contexts</span>
        </div>
      )}

      {/* Source Campaign Thesis */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            htmlFor="loom-canonical-thesis"
            className="text-sm font-medium text-stone-900 dark:text-zinc-100"
          >
            Source Campaign Thesis
          </label>
          <span className="text-xs text-stone-500 dark:text-zinc-400">
            {campaign.sourceCampaign.thesisEditedByUser
              ? 'Edited by author · Preserved on recompile'
              : 'Compiled from Stage 1 · Editable'}
          </span>
        </div>
        <textarea
          id="loom-canonical-thesis"
          rows={3}
          value={campaign.sourceCampaign.canonicalThesis}
          onChange={(e) => handleEditThesis(e.target.value)}
          className="w-full px-4 py-3.5 rounded-xl border border-stone-300 dark:border-zinc-700 bg-stone-50/50 dark:bg-zinc-950 font-serif text-base sm:text-lg text-stone-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-stone-900 dark:focus:ring-zinc-300"
        />
      </section>

      {/* Creative Approach Variations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-base font-medium text-stone-900 dark:text-zinc-100">
              Creative Approach Variations
            </h3>
            <p className="text-xs text-stone-500 dark:text-zinc-400 tabular-nums">
              {approvedCount} of {campaign.creativeApproaches.length} approved to inform platform
              and associate dossiers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddApproach((v) => !v)}
            className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add approach
          </button>
        </div>

        {showAddApproach && (
          <form
            onSubmit={handleAddCustomApproach}
            className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Approach title (e.g., Documentary Craft)"
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
              />
              <input
                type="text"
                required
                value={newHook}
                onChange={(e) => setNewHook(e.target.value)}
                placeholder="Opening hook"
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
              />
            </div>
            <input
              type="text"
              value={newLead}
              onChange={(e) => setNewLead(e.target.value)}
              placeholder="Lead strategy"
              className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
              >
                Add &amp; approve
              </button>
              <button
                type="button"
                onClick={() => setShowAddApproach(false)}
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-300 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaign.creativeApproaches.map((approach) => {
            const isApproved =
              approach.status === 'approved' || approach.status === 'revised';
            const isRejected = approach.status === 'rejected';
            return (
              <div
                key={approach.id}
                className={`rounded-xl border p-5 space-y-3.5 transition-colors ${
                  isApproved
                    ? 'bg-white dark:bg-zinc-900 border-stone-900/40 dark:border-zinc-400/50'
                    : isRejected
                    ? 'bg-stone-50/50 dark:bg-zinc-950/40 border-stone-200 dark:border-zinc-800 opacity-65'
                    : 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-zinc-400">
                      <span className="font-mono font-medium text-stone-800 dark:text-zinc-200">
                        Approach {approach.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{approach.status}</span>
                    </div>
                    <input
                      type="text"
                      aria-label={`Approach ${approach.code} title`}
                      value={approach.title}
                      onChange={(e) =>
                        handleEditApproachField(approach.id, 'title', e.target.value)
                      }
                      className="w-full bg-transparent text-base font-medium text-stone-900 dark:text-zinc-100 focus:outline-none focus:underline"
                    />
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleSetApproachStatus(
                          approach.id,
                          isApproved ? 'proposed' : 'approved'
                        )
                      }
                      className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                        isApproved
                          ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                          : 'border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      {isApproved ? 'Approved' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleSetApproachStatus(
                          approach.id,
                          isRejected ? 'proposed' : 'rejected'
                        )
                      }
                      aria-label={`Reject approach ${approach.code}`}
                      className="h-8 w-8 rounded-lg border border-stone-200 dark:border-zinc-800 text-stone-400 hover:text-stone-800 dark:hover:text-zinc-200 inline-flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-500">
                    Hook
                  </label>
                  <input
                    type="text"
                    value={approach.hook}
                    onChange={(e) =>
                      handleEditApproachField(approach.id, 'hook', e.target.value)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950 text-sm font-serif text-stone-900 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-500">
                    Lead strategy
                  </label>
                  <textarea
                    rows={2}
                    value={approach.leadStrategy}
                    onChange={(e) =>
                      handleEditApproachField(approach.id, 'leadStrategy', e.target.value)
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950 text-xs text-stone-700 dark:text-zinc-300 leading-relaxed"
                  />
                </div>

                <p className="text-xs text-stone-500 dark:text-zinc-400">{approach.suitability}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Primary Stage 2 CTA */}
      <div className="border-t border-stone-200 dark:border-zinc-800 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-stone-500 dark:text-zinc-400">
          {approvedCount === 0
            ? 'Approve at least one Creative Approach to compile dossiers.'
            : selectedChannelCount === 0
            ? 'Select at least one Platform or Associate in Stage 1 to compile dossiers.'
            : `Approved dossiers in Stage 3 are preserved on selective recompilation.`}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selectedChannelCount === 0 && (
            <button
              type="button"
              onClick={onGoToOriginate}
              className="h-11 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              Select targets in Stage 1
            </button>
          )}
          <button
            type="button"
            onClick={onCompileDossiers}
            disabled={approvedCount === 0 || selectedChannelCount === 0}
            className="h-11 px-6 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white disabled:opacity-40 text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>
              {stageState.dossiersCompiledAt ? 'Recompile dossiers' : 'Compile dossiers'}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
