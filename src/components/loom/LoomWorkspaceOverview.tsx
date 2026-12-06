import React, { useState } from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  Layers,
  Network,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCalibrationMode,
  LoomCampaignRecord,
} from '../../types';
import {
  getCalibrationModeLabel,
  getLoomCampaignProgressSummary,
  LoomCalibrationCapabilities,
} from '../../utils/loomIntelligenceEngine';

interface LoomWorkspaceOverviewProps {
  doctrines: LoomBrandDoctrine[];
  activeDoctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  campaigns: LoomCampaignRecord[];
  calibrationCapabilities: LoomCalibrationCapabilities;
  defaultCalibrationMode: LoomCalibrationMode;
  contextualSeedingEnabled: boolean;
  onChangeDefaultCalibrationMode: (mode: LoomCalibrationMode) => void;
  onToggleContextualSeeding: (enabled: boolean) => void;
  onOpenDoctrineFoundation: () => void;
  onOpenAudienceFoundation: () => void;
  onOpenCampaign: (campaignId: string) => void;
  onCreateNewCampaign: () => void;
  onDeleteCampaign: (campaignId: string) => void;
  onRestoreReferenceCampaign: () => void;
}

const CALIBRATION_MODES: Array<{
  id: LoomCalibrationMode;
  label: string;
}> = [
  { id: 'unconditioned', label: 'Unconditioned' },
  { id: 'personal_tailor', label: 'Personal Tailor' },
  { id: 'brand_likeness', label: 'Brand Likeness' },
  { id: 'dual_calibration', label: 'Dual Calibration' },
];

export const LoomWorkspaceOverview: React.FC<LoomWorkspaceOverviewProps> = ({
  doctrines,
  activeDoctrine,
  audiences,
  campaigns,
  calibrationCapabilities,
  defaultCalibrationMode,
  contextualSeedingEnabled,
  onChangeDefaultCalibrationMode,
  onToggleContextualSeeding,
  onOpenDoctrineFoundation,
  onOpenAudienceFoundation,
  onOpenCampaign,
  onCreateNewCampaign,
  onDeleteCampaign,
  onRestoreReferenceCampaign,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showNewCampaignConfig, setShowNewCampaignConfig] = useState<boolean>(false);

  const hasReferenceCampaign = campaigns.some(
    (c) => c.isReferenceCampaign || c.id === 'camp_taste_is_a_language'
  );

  const orderedCampaigns = [...campaigns].sort((a, b) => {
    const aRef = a.isReferenceCampaign || a.id === 'camp_taste_is_a_language' ? 1 : 0;
    const bRef = b.isReferenceCampaign || b.id === 'camp_taste_is_a_language' ? 1 : 0;
    if (aRef !== bRef) return aRef - bRef;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });

  const seedingCanAutoApply =
    contextualSeedingEnabled && defaultCalibrationMode !== 'unconditioned';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 space-y-8">
      {/* Compact Workspace Container */}
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-8 space-y-8">
        {/* Top Workspace Header */}
        <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-5">
          <div className="space-y-1">
            <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-stone-900 dark:text-zinc-50">
              The Loom
            </h1>
            <p className="text-sm text-stone-600 dark:text-zinc-400">
              Campaign compiler and cross-channel orchestration workspace.
            </p>
          </div>
          <span className="text-xs tracking-[0.14em] uppercase text-stone-500 dark:text-zinc-400 font-medium">
            Workspace
          </span>
        </header>

        {/* Campaigns List — Primary Workspace Entry */}
        <section aria-labelledby="loom-campaigns-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="loom-campaigns-heading"
              className="text-xl font-medium text-stone-900 dark:text-zinc-100"
            >
              Campaigns
            </h2>

            <div className="flex items-center gap-2">
              {!hasReferenceCampaign && (
                <button
                  type="button"
                  onClick={onRestoreReferenceCampaign}
                  className="h-10 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Restore reference
                </button>
              )}

              <button
                type="button"
                aria-expanded={showNewCampaignConfig}
                onClick={() => setShowNewCampaignConfig((open) => !open)}
                className="h-10 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                New campaign
              </button>
            </div>
          </div>

          {/* Progressive Disclosure: Calibration & Stage 1 Seeding revealed when starting a new campaign */}
          {showNewCampaignConfig && (
            <div
              aria-label="New campaign conditioning and contextual seeding"
              className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-950/70 p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                    New campaign calibration &amp; Stage 1 seeding
                  </div>
                  <p className="text-xs text-stone-600 dark:text-zinc-400">
                    {seedingCanAutoApply
                      ? `Editable Stage 1 inputs for this new campaign will be seeded using ${getCalibrationModeLabel(
                          defaultCalibrationMode
                        )}. Stages 2–4 remain queued until you compile.`
                      : defaultCalibrationMode === 'unconditioned'
                      ? 'Unconditioned mode starts this new campaign blank with no inferred inputs.'
                      : 'Calibration conditions compilation for this new campaign; enable auto-seeding to pre-propose editable Stage 1 fields.'}
                  </p>
                </div>

                <label className="inline-flex items-center gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer shrink-0 select-none pt-0.5">
                  <input
                    type="checkbox"
                    checked={contextualSeedingEnabled}
                    onChange={(e) => onToggleContextualSeeding(e.target.checked)}
                    disabled={defaultCalibrationMode === 'unconditioned'}
                    className="h-4 w-4 rounded border-stone-300 dark:border-zinc-600 accent-stone-900 dark:accent-zinc-100 disabled:opacity-40"
                  />
                  <span className="whitespace-nowrap">Auto-seed Stage 1 inputs</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CALIBRATION_MODES.map((mode) => {
                  const isSelected = defaultCalibrationMode === mode.id;
                  const hint =
                    mode.id === 'personal_tailor' && !calibrationCapabilities.hasPersonalTailor
                      ? ' (default profile)'
                      : mode.id === 'brand_likeness' && !calibrationCapabilities.hasBrandLikeness
                      ? ' (doctrine)'
                      : '';
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangeDefaultCalibrationMode(mode.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                          : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {mode.label}
                      {hint && <span className="opacity-70 font-normal">{hint}</span>}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200/80 dark:border-zinc-800">
                <span className="text-xs text-stone-500 dark:text-zinc-400">
                  Doctrine: {activeDoctrine.brandName} {activeDoctrine.versionLabel}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewCampaignConfig(false)}
                    className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCampaignConfig(false);
                      onCreateNewCampaign();
                    }}
                    className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5"
                  >
                    <span>Start campaign</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {orderedCampaigns.length === 0 ? (
            <div className="border border-dashed border-stone-300 dark:border-zinc-700 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-stone-700 dark:text-zinc-300">
                No campaigns in this workspace yet.
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                Create a new campaign to originate inputs and compile direction, platform dossiers,
                and an approved production package.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orderedCampaigns.map((campaign) => {
                const doc =
                  doctrines.find((d) => d.id === campaign.brandDoctrineId) || activeDoctrine;
                const progress = getLoomCampaignProgressSummary(campaign, doc);
                const isConfirmingDelete = confirmDeleteId === campaign.id;

                return (
                  <div
                    key={campaign.id}
                    className="group bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 hover:border-stone-300 dark:hover:border-zinc-700 rounded-xl transition-colors"
                  >
                    <div className="p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-start justify-between gap-4">
                        <button
                          type="button"
                          data-loom-campaign-trigger={campaign.id}
                          onClick={() => onOpenCampaign(campaign.id)}
                          className="flex-1 min-w-0 text-left space-y-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300"
                        >
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <span className="text-base sm:text-lg font-medium text-stone-900 dark:text-zinc-100 group-hover:text-stone-950 dark:group-hover:text-white truncate">
                              {campaign.name || 'Untitled Campaign'}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-zinc-400">
                              v{campaign.revision}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-stone-600 dark:text-zinc-400">
                            <span>{progress.statusLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-xs text-stone-500 dark:text-zinc-500">
                              {doc.brandName} {doc.versionLabel}
                            </span>
                            {campaign.sourceCampaign.selectedChannelIds.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-xs text-stone-500 dark:text-zinc-500 tabular-nums">
                                  {campaign.sourceCampaign.selectedChannelIds.length} targets
                                </span>
                              </>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0 pt-0.5">
                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCampaign(campaign.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700 whitespace-nowrap"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 rounded-md border border-stone-300 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(campaign.id)}
                                aria-label={`Remove ${campaign.name}`}
                                className="p-2 rounded-lg text-stone-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenCampaign(campaign.id)}
                                aria-label={`Open ${campaign.name}`}
                                className="p-2 rounded-lg text-stone-500 dark:text-zinc-400 group-hover:text-stone-900 dark:group-hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors"
                              >
                                <ChevronRight className="w-5 h-5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* 4-Stage Compilation Progress Bar */}
                      <button
                        type="button"
                        onClick={() => onOpenCampaign(campaign.id)}
                        aria-label={`Compilation progress: ${progress.completedSegments} of 4 stages for ${campaign.name}`}
                        className="w-full block pt-0.5 focus-visible:outline-none"
                      >
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((segment) => {
                            const isFilled = segment <= progress.completedSegments;
                            const isStaleSeg = progress.isStale && segment === progress.completedSegments;
                            return (
                              <div
                                key={segment}
                                className={`h-1 rounded-full transition-colors ${
                                  isStaleSeg
                                    ? 'bg-amber-600/80 dark:bg-amber-400/80'
                                    : isFilled
                                    ? 'bg-[#6B3F5E] dark:bg-[#B483A4]'
                                    : 'bg-stone-200 dark:bg-zinc-800'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-xs text-stone-500 dark:text-zinc-500 pt-1">
            Each campaign compiles sequentially across Originate, Direction, Dossiers, and Build
            Package while preserving approved specifications.
          </p>
        </section>

        {/* Foundations · Persistent Intelligence (Positioned beneath Campaigns) */}
        <section
          aria-labelledby="loom-foundations-heading"
          className="space-y-3.5 border-t border-stone-200 dark:border-zinc-800 pt-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="loom-foundations-heading"
              className="text-xs tracking-[0.12em] uppercase text-stone-500 dark:text-zinc-400 font-medium"
            >
              Foundations · Persistent Intelligence
            </h2>
            <span className="text-xs text-stone-500 dark:text-zinc-400">
              Versioned once · Referenced across campaigns
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Brand Doctrine Card */}
            <button
              type="button"
              onClick={onOpenDoctrineFoundation}
              className="group text-left bg-stone-50/70 dark:bg-zinc-950/60 hover:bg-stone-100/70 dark:hover:bg-zinc-800/70 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 transition-colors flex flex-col justify-between gap-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300"
            >
              <div className="space-y-2.5">
                <Layers className="w-5 h-5 text-stone-700 dark:text-zinc-300" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="text-lg font-medium text-stone-900 dark:text-zinc-100">
                    Brand Doctrine
                  </div>
                  <div className="text-sm text-stone-600 dark:text-zinc-400">
                    Active version · {activeDoctrine.versionLabel}
                    {doctrines.length > 1 ? ` · ${doctrines.length} saved` : ''}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-500 line-clamp-1">
                    {activeDoctrine.brandName} · {activeDoctrine.dimensions.brandThesis}
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 text-sm text-stone-700 dark:text-zinc-300 group-hover:text-stone-950 dark:group-hover:text-white transition-colors">
                <span>Manage doctrine</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </div>
            </button>

            {/* Audience Intelligence Card */}
            <button
              type="button"
              onClick={onOpenAudienceFoundation}
              className="group text-left bg-stone-50/70 dark:bg-zinc-950/60 hover:bg-stone-100/70 dark:hover:bg-zinc-800/70 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 transition-colors flex flex-col justify-between gap-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300"
            >
              <div className="space-y-2.5">
                <Network className="w-5 h-5 text-stone-700 dark:text-zinc-300" aria-hidden="true" />
                <div className="space-y-1">
                  <div className="text-lg font-medium text-stone-900 dark:text-zinc-100">
                    Audience Intelligence
                  </div>
                  <div className="text-sm text-stone-600 dark:text-zinc-400 tabular-nums">
                    {audiences.length} audience {audiences.length === 1 ? 'segment' : 'segments'}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-zinc-500 line-clamp-1">
                    Attraction vectors, objections, proof requirements &amp; entry points
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 text-sm text-stone-700 dark:text-zinc-300 group-hover:text-stone-950 dark:group-hover:text-white transition-colors">
                <span>Manage audiences</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
