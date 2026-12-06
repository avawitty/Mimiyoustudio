import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  FileText,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  LoomBrandDoctrine,
  LoomCampaignRecord,
  LoomPlatformDossier,
} from '../../types';
import {
  exportPlatformDossierMarkdown,
  hydrateLoomCampaignStageState,
  isAssociateChannelCategory,
  partitionDossiersByRole,
} from '../../utils/loomIntelligenceEngine';

interface LoomStageDossiersProps {
  campaign: LoomCampaignRecord;
  activeDoctrine: LoomBrandDoctrine;
  regeneratingChannelId: string | null;
  onUpdateCampaign: (
    next: LoomCampaignRecord,
    changedStage?: 'dossiers',
    staleReason?: string
  ) => void;
  onRecompileDossiers: () => void;
  onRegenerateSingleDossier: (channelId: string, useGemini: boolean) => void;
  onOpenDraftPackage: () => void;
  onOpenLiftVerification: () => void;
  onGoToDirection: () => void;
}

export const LoomStageDossiers: React.FC<LoomStageDossiersProps> = ({
  campaign,
  activeDoctrine,
  regeneratingChannelId,
  onUpdateCampaign,
  onRecompileDossiers,
  onRegenerateSingleDossier,
  onOpenDraftPackage,
  onOpenLiftVerification,
  onGoToDirection,
}) => {
  const stageState = hydrateLoomCampaignStageState(campaign, activeDoctrine);
  const { platformDossiers, associateDossiers } = useMemo(
    () => partitionDossiersByRole(campaign.platformDossiers),
    [campaign.platformDossiers]
  );

  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    campaign.platformDossiers[0]?.channelId || ''
  );
  const [copiedChannelId, setCopiedChannelId] = useState<string | null>(null);

  useEffect(() => {
    if (
      campaign.platformDossiers.length > 0 &&
      !campaign.platformDossiers.some((d) => d.channelId === selectedChannelId)
    ) {
      setSelectedChannelId(campaign.platformDossiers[0].channelId);
    }
  }, [campaign.platformDossiers, selectedChannelId]);

  const activeDossier: LoomPlatformDossier | null = useMemo(
    () =>
      campaign.platformDossiers.find((d) => d.channelId === selectedChannelId) ||
      campaign.platformDossiers[0] ||
      null,
    [campaign.platformDossiers, selectedChannelId]
  );

  if (!stageState.dossiersCompiledAt || campaign.platformDossiers.length === 0) {
    return (
      <div className="py-10 text-center space-y-4">
        <h2 className="font-serif text-2xl font-normal text-stone-900 dark:text-zinc-50">
          Dossiers are queued
        </h2>
        <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-md mx-auto">
          Approve at least one Creative Approach in Stage 2 (Direction) to compile independent
          platform distribution dossiers and associate coordination briefs.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToDirection}
            className="h-10 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            Review Direction
          </button>
          {campaign.creativeApproaches.some(
            (a) => a.status === 'approved' || a.status === 'revised'
          ) &&
            campaign.sourceCampaign.selectedChannelIds.length > 0 && (
              <button
                type="button"
                onClick={onRecompileDossiers}
                className="h-10 px-5 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-stone-800 dark:hover:bg-white whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <span>Compile dossiers now</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
        </div>
      </div>
    );
  }

  const updateDossier = (
    channelId: string,
    updates: Partial<LoomPlatformDossier>,
    reason = 'Edited dossier specification.'
  ) => {
    onUpdateCampaign(
      {
        ...campaign,
        platformDossiers: campaign.platformDossiers.map((d) =>
          d.channelId === channelId ? { ...d, ...updates } : d
        ),
      },
      'dossiers',
      reason
    );
  };

  const handleCopyDossier = async (dossier: LoomPlatformDossier) => {
    const md = exportPlatformDossierMarkdown(dossier, campaign.name, campaign.canonicalRef);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedChannelId(dossier.channelId);
      setTimeout(() => setCopiedChannelId(null), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const isActiveAssociate = activeDossier
    ? isAssociateChannelCategory(activeDossier.channelCategory)
    : false;
  const approvedDossierCount = campaign.platformDossiers.filter(
    (d) => d.status === 'approved'
  ).length;

  return (
    <div className="space-y-7">
      {/* Stage Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-stone-900 dark:text-zinc-50">
            Dossiers
          </h2>
          <p className="text-sm text-stone-600 dark:text-zinc-400">
            Independently reasoned specifications for distribution platforms and contributing
            associates. Approve individual dossiers to protect them during selective recompilation.
          </p>
        </div>

        {stageState.dossiersStale && (
          <button
            type="button"
            onClick={onRecompileDossiers}
            className="h-9 px-3.5 rounded-lg border border-amber-400 dark:border-amber-700 text-xs font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Recompile draft dossiers
          </button>
        )}
      </div>

      {/* Semantically Separated Selector Strips: Distribution Platforms vs Contributing Associates */}
      <div className="space-y-4 border-y border-stone-200 dark:border-zinc-800 py-4">
        {platformDossiers.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-zinc-400">
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="uppercase tracking-[0.1em] font-medium">
                Distribution Platforms
              </span>
              <span aria-hidden="true">·</span>
              <span>Distribution environments</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {platformDossiers.map((d) => {
                const isSelected = activeDossier?.channelId === d.channelId;
                return (
                  <button
                    key={d.channelId}
                    type="button"
                    onClick={() => setSelectedChannelId(d.channelId)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                      isSelected
                        ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                        : 'bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <span>{d.channelName}</span>
                    {d.status === 'approved' && (
                      <Check className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {associateDossiers.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-zinc-400">
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="uppercase tracking-[0.1em] font-medium">
                Contributing Associates
              </span>
              <span aria-hidden="true">·</span>
              <span>Coordinating entities</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {associateDossiers.map((d) => {
                const isSelected = activeDossier?.channelId === d.channelId;
                return (
                  <button
                    key={d.channelId}
                    type="button"
                    onClick={() => setSelectedChannelId(d.channelId)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
                      isSelected
                        ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                        : 'bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <span>{d.channelName}</span>
                    {d.status === 'approved' && (
                      <Check className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Active Dossier Workspace */}
      {activeDossier && (
        <article className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/40 dark:bg-zinc-950/50 p-5 sm:p-6 space-y-6">
          {/* Dossier Header: Full-width editorial title row + dedicated action toolbar below */}
          <div className="space-y-3.5 border-b border-stone-200 dark:border-zinc-800 pb-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-zinc-400">
                <span>
                  {isActiveAssociate ? 'Contributing Entity' : 'Distribution Environment'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="capitalize font-medium text-stone-700 dark:text-zinc-300">
                  {activeDossier.status.replace(/_/g, ' ')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeDossier.specVersion}</span>
              </div>
              <h3 className="font-serif text-xl sm:text-2xl leading-snug font-normal text-stone-900 dark:text-zinc-50">
                {activeDossier.channelName} — {activeDossier.channelSubtitle}
              </h3>
              {isActiveAssociate && platformDossiers.length > 0 && (
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Coordinates deliverables supporting:{' '}
                  {platformDossiers.map((p) => p.channelName).join(' · ')}
                </p>
              )}
            </div>

            {/* Dedicated Dossier Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-stone-200/70 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={() =>
                  updateDossier(
                    activeDossier.channelId,
                    {
                      status: activeDossier.status === 'approved' ? 'draft' : 'approved',
                    },
                    activeDossier.status === 'approved'
                      ? `Unlocked ${activeDossier.channelName} dossier.`
                      : `Approved ${activeDossier.channelName} dossier.`
                  )
                }
                className={`h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  activeDossier.status === 'approved'
                    ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'bg-stone-900/90 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white'
                }`}
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {activeDossier.status === 'approved' ? 'Dossier approved' : 'Approve dossier'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onRegenerateSingleDossier(activeDossier.channelId, false)}
                  disabled={regeneratingChannelId === activeDossier.channelId}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Recompile this only
                </button>

                <button
                  type="button"
                  onClick={() => onRegenerateSingleDossier(activeDossier.channelId, true)}
                  disabled={regeneratingChannelId === activeDossier.channelId}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {regeneratingChannelId === activeDossier.channelId ? 'Refining...' : 'Gemini'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyDossier(activeDossier)}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copiedChannelId === activeDossier.channelId ? 'Copied' : 'Copy spec'}
                </button>
              </div>
            </div>
          </div>

          {/* Core Dossier Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
                Creative Approach
              </label>
              <input
                type="text"
                value={activeDossier.creativeApproachSummary}
                onChange={(e) =>
                  updateDossier(activeDossier.channelId, {
                    creativeApproachSummary: e.target.value,
                  })
                }
                className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
                Deliverable Formats
              </label>
              <div className="min-h-10 px-3 py-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-stone-700 dark:text-zinc-300">
                {activeDossier.deliverableFormats.join(' · ')}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
              {isActiveAssociate ? 'Opening Decision Framing' : 'Proposed Opening Hook'}
            </label>
            <input
              type="text"
              value={activeDossier.proposedOpeningHook}
              onChange={(e) =>
                updateDossier(activeDossier.channelId, {
                  proposedOpeningHook: e.target.value,
                })
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-serif text-base text-stone-900 dark:text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
                {isActiveAssociate ? 'Stakeholder Alignment Hypothesis' : 'Audience Hypothesis'}
              </label>
              <textarea
                rows={3}
                value={activeDossier.audienceHypothesis}
                onChange={(e) =>
                  updateDossier(activeDossier.channelId, {
                    audienceHypothesis: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm text-stone-800 dark:text-zinc-200 leading-relaxed"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
                Narrative Draft &amp; Coordination Copy
              </label>
              <textarea
                rows={3}
                value={activeDossier.bodyCopyDraft}
                onChange={(e) =>
                  updateDossier(activeDossier.channelId, {
                    bodyCopyDraft: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm text-stone-800 dark:text-zinc-200 leading-relaxed"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
              Visual &amp; Editorial Composition Directive
            </label>
            <textarea
              rows={2}
              value={activeDossier.compositionDirective}
              onChange={(e) =>
                updateDossier(activeDossier.channelId, {
                  compositionDirective: e.target.value,
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm text-stone-800 dark:text-zinc-200 leading-relaxed"
            />
          </div>

          {/* Asset Specification Table */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
              Asset Specification
            </div>
            <div className="overflow-x-auto border border-stone-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-900">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-zinc-800 text-stone-500 dark:text-zinc-400">
                    <th className="py-2.5 px-3.5 font-medium">Asset</th>
                    <th className="py-2.5 px-3.5 font-medium">Action</th>
                    <th className="py-2.5 px-3.5 font-medium">Specification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-zinc-800">
                  {activeDossier.assetSpecifications.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 px-3.5 text-stone-900 dark:text-zinc-100 font-medium">
                        {row.label}
                      </td>
                      <td className="py-2.5 px-3.5 text-stone-600 dark:text-zinc-400 capitalize">
                        {row.action}
                      </td>
                      <td className="py-2.5 px-3.5 text-stone-600 dark:text-zinc-400">
                        {row.specification}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Verified Requirements vs Experimental Hypotheses + Evaluation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
                Verified Requirements
              </div>
              <ul className="space-y-1 text-stone-700 dark:text-zinc-300 list-disc pl-4">
                {activeDossier.verifiedPlatformRequirements.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <div className="font-medium uppercase tracking-[0.08em] text-stone-500 dark:text-zinc-400">
                Evaluation Criteria
              </div>
              <p className="text-stone-700 dark:text-zinc-300 leading-relaxed">
                {activeDossier.evaluationCriteria.join(' · ')}
              </p>
              {activeDossier.experimentalRecommendations.length > 0 && (
                <p className="text-stone-500 dark:text-zinc-400 pt-1">
                  Testable hypothesis: {activeDossier.experimentalRecommendations[0]}
                </p>
              )}
            </div>
          </div>
        </article>
      )}

      {/* Stage 3 -> Stage 4 Lift Governance Footer */}
      <div className="border-t border-stone-200 dark:border-zinc-800 pt-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-medium text-stone-900 dark:text-zinc-100">
              Advance to Build Package ({approvedDossierCount}/{campaign.platformDossiers.length}{' '}
              dossiers individually approved)
            </div>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Explore a provisional Draft Build Package anytime, or verify via Lift to seal a
              versioned production package and authorize chamber dispatch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDraftPackage}
              className="h-11 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              Open Draft Package
            </button>

            <button
              type="button"
              onClick={onOpenLiftVerification}
              className="h-11 px-5 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Review via Lift &amp; Approve</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
