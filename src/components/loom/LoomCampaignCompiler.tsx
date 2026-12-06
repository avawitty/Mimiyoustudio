import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import {
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCampaignRecord,
  LoomCompilerStage,
  PocketItem,
  TailorCalibrationInput,
  ZineMetadata,
} from '../../types';
import {
  getLoomCampaignProgressSummary,
  hydrateLoomCampaignStageState,
  LoomCalibrationCapabilities,
} from '../../utils/loomIntelligenceEngine';
import type { LoomChamberDispatchPayload } from '../TheLoomChamber';
import { LoomStageOriginate } from './LoomStageOriginate';
import { LoomStageDirection } from './LoomStageDirection';
import { LoomStageDossiers } from './LoomStageDossiers';
import { LoomStagePackage, PackageSubTab } from './LoomStagePackage';

const COMPILER_STAGES: Array<{
  id: LoomCompilerStage;
  index: number;
  label: string;
}> = [
  { id: 'originate', index: 1, label: '1. Originate' },
  { id: 'direction', index: 2, label: '2. Direction' },
  { id: 'dossiers', index: 3, label: '3. Dossiers' },
  { id: 'package', index: 4, label: '4. Package' },
];

interface LoomCampaignCompilerProps {
  campaign: LoomCampaignRecord;
  doctrines: LoomBrandDoctrine[];
  activeDoctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  zines: ZineMetadata[];
  pocketItems: PocketItem[];
  tailorCalibration?: TailorCalibrationInput | null;
  calibrationCapabilities: LoomCalibrationCapabilities;
  isSynthesizingGemini: boolean;
  regeneratingChannelId: string | null;
  onBackToOverview: () => void;
  onSelectStage: (stage: LoomCompilerStage) => void;
  onUpdateCampaign: (
    next: LoomCampaignRecord,
    changedStage?: 'originate' | 'direction' | 'dossiers',
    staleReason?: string
  ) => void;
  onCompileDirection: () => void;
  onSynthesizeDirectionWithGemini: () => void;
  onCompileDossiers: () => void;
  onRegenerateSingleDossier: (channelId: string, useGemini: boolean) => void;
  onOpenDraftPackage: () => void;
  onOpenLiftVerification: () => void;
  onDispatchToChamber?: (payload: LoomChamberDispatchPayload) => void;
}

export const LoomCampaignCompiler: React.FC<LoomCampaignCompilerProps> = ({
  campaign,
  doctrines,
  activeDoctrine,
  audiences,
  zines,
  pocketItems,
  tailorCalibration,
  calibrationCapabilities,
  isSynthesizingGemini,
  regeneratingChannelId,
  onBackToOverview,
  onSelectStage,
  onUpdateCampaign,
  onCompileDirection,
  onSynthesizeDirectionWithGemini,
  onCompileDossiers,
  onRegenerateSingleDossier,
  onOpenDraftPackage,
  onOpenLiftVerification,
  onDispatchToChamber,
}) => {
  const stageState = hydrateLoomCampaignStageState(campaign, activeDoctrine);
  const progress = getLoomCampaignProgressSummary(campaign, activeDoctrine);
  const activeStage = stageState.currentStage;
  const [packageSubTab, setPackageSubTab] = useState<PackageSubTab>('brief');
  const campaignHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Open each campaign cleanly at the top and move keyboard focus to the campaign heading
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
      requestAnimationFrame(() => {
        campaignHeadingRef.current?.focus({ preventScroll: true });
      });
    }
  }, [campaign.id]);

  // Use the wider Doctrine-aligned frame (~960px) for Dossiers and Asset Manifest;
  // preserve the narrower reading frame (~832px) for Originate, Direction, and Integrated Brief.
  const useWideDesktopFrame =
    activeStage === 'dossiers' ||
    (activeStage === 'package' && packageSubTab === 'manifest');

  const isStageStale = (stageId: LoomCompilerStage): boolean => {
    if (stageId === 'direction') return Boolean(stageState.directionStale);
    if (stageId === 'dossiers') return Boolean(stageState.dossiersStale);
    if (stageId === 'package') return Boolean(stageState.packageStale);
    return false;
  };

  const isStageCompleted = (stageId: LoomCompilerStage): boolean => {
    if (stageId === 'originate') return true;
    if (stageId === 'direction') {
      return Boolean(stageState.directionCompiledAt && campaign.creativeApproaches.length > 0);
    }
    if (stageId === 'dossiers') {
      return Boolean(stageState.dossiersCompiledAt && campaign.platformDossiers.length > 0);
    }
    if (stageId === 'package') {
      return Boolean(
        stageState.packageBuiltAt &&
          stageState.packageMode &&
          stageState.packageMode !== 'none' &&
          campaign.assetManifest.length > 0
      );
    }
    return false;
  };

  return (
    <div
      className={`${
        useWideDesktopFrame ? 'max-w-5xl' : 'max-w-4xl'
      } mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 space-y-5 transition-[max-width] duration-200`}
    >
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToOverview}
          className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Workspace
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-zinc-400">
          <span className="font-mono tabular-nums">v{campaign.revision}</span>
          <span aria-hidden="true">·</span>
          <span>{progress.statusLabel}</span>
          {progress.isReference && (
            <>
              <span aria-hidden="true">·</span>
              <span className="hidden sm:inline">Reference campaign · Editable</span>
              <span className="sm:hidden">Reference</span>
            </>
          )}
        </div>
      </div>

      {/* Main 4-Stage Compiler Surface */}
      <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-8 space-y-7">
        {/* Compiler Header + Campaign Heading + 4-Segment Horizontal Progress Stepper */}
        <header className="space-y-4 border-b border-stone-200 dark:border-zinc-800 pb-5">
          <div className="space-y-1">
            <span className="block text-[11px] tracking-[0.14em] uppercase text-stone-500 dark:text-zinc-400 font-medium">
              The Loom / Campaign Compiler
            </span>
            <h1
              ref={campaignHeadingRef}
              tabIndex={-1}
              className="font-serif text-2xl sm:text-3xl font-normal tracking-tight text-stone-900 dark:text-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300 rounded"
            >
              {campaign.name || 'Untitled Campaign'}
            </h1>
          </div>

          <nav aria-label="Campaign compiler stages" className="grid grid-cols-4 gap-1.5 sm:gap-3">
            {COMPILER_STAGES.map((step) => {
              const isActive = activeStage === step.id;
              const isCompleted = isStageCompleted(step.id);
              const stale = isStageStale(step.id);

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onSelectStage(step.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`text-left group space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300 rounded-lg px-1.5 sm:px-2.5 py-2 transition-colors ${
                    isActive
                      ? 'bg-stone-100/90 dark:bg-zinc-800/80'
                      : 'hover:bg-stone-50 dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <div
                    className={`w-full rounded-full transition-all ${
                      isActive ? 'h-[3px]' : 'h-[1.5px]'
                    } ${
                      stale
                        ? 'bg-amber-600/85 dark:bg-amber-400/85'
                        : isActive
                        ? 'bg-[#6B3F5E] dark:bg-[#C695B6]'
                        : isCompleted
                        ? 'bg-[#6B3F5E]/35 dark:bg-[#B483A4]/40 group-hover:bg-[#6B3F5E]/60'
                        : 'bg-stone-200 dark:bg-zinc-800 group-hover:bg-stone-300 dark:group-hover:bg-zinc-700'
                    }`}
                  />
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-[11px] sm:text-sm truncate transition-colors ${
                        isActive
                          ? 'font-semibold text-stone-950 dark:text-zinc-50'
                          : isCompleted
                          ? 'text-stone-600 dark:text-zinc-400 group-hover:text-stone-950 dark:group-hover:text-zinc-100'
                          : 'text-stone-400 dark:text-zinc-500 group-hover:text-stone-600 dark:group-hover:text-zinc-300'
                      }`}
                    >
                      {step.label}
                    </span>
                    {stale && (
                      <span className="text-[10px] font-medium text-amber-700 dark:text-amber-400 hidden sm:inline shrink-0">
                        Stale
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </header>

        {/* Non-Destructive Selective Invalidation Notice */}
        {(stageState.directionStale || stageState.dossiersStale || stageState.packageStale) &&
          stageState.staleReason && (
            <div
              role="status"
              className="px-4 py-3 rounded-xl border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/60 dark:bg-amber-950/25 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <div className="space-y-0.5">
                <div className="font-medium">Selective invalidation active</div>
                <div>
                  {stageState.staleReason} Existing approved outputs remain preserved until you
                  explicitly recompile.
                </div>
              </div>
            </div>
          )}

        {/* Active Stage Body */}
        {activeStage === 'originate' && (
          <LoomStageOriginate
            campaign={campaign}
            doctrines={doctrines}
            activeDoctrine={activeDoctrine}
            audiences={audiences}
            zines={zines}
            pocketItems={pocketItems}
            tailorCalibration={tailorCalibration}
            calibrationCapabilities={calibrationCapabilities}
            onUpdateCampaign={(next, changedStage, reason) =>
              onUpdateCampaign(next, changedStage, reason)
            }
            onCompileDirection={onCompileDirection}
          />
        )}

        {activeStage === 'direction' && (
          <LoomStageDirection
            campaign={campaign}
            activeDoctrine={activeDoctrine}
            isSynthesizingGemini={isSynthesizingGemini}
            onUpdateCampaign={(next, changedStage, reason) =>
              onUpdateCampaign(next, changedStage, reason)
            }
            onRecompileDirection={onCompileDirection}
            onSynthesizeWithGemini={onSynthesizeDirectionWithGemini}
            onCompileDossiers={onCompileDossiers}
            onGoToOriginate={() => onSelectStage('originate')}
          />
        )}

        {activeStage === 'dossiers' && (
          <LoomStageDossiers
            campaign={campaign}
            activeDoctrine={activeDoctrine}
            regeneratingChannelId={regeneratingChannelId}
            onUpdateCampaign={(next, changedStage, reason) =>
              onUpdateCampaign(next, changedStage, reason)
            }
            onRecompileDossiers={onCompileDossiers}
            onRegenerateSingleDossier={onRegenerateSingleDossier}
            onOpenDraftPackage={onOpenDraftPackage}
            onOpenLiftVerification={onOpenLiftVerification}
            onGoToDirection={() => onSelectStage('direction')}
          />
        )}

        {activeStage === 'package' && (
          <LoomStagePackage
            campaign={campaign}
            activeDoctrine={activeDoctrine}
            audiences={audiences}
            activeSubTab={packageSubTab}
            onChangeSubTab={setPackageSubTab}
            onUpdateCampaign={(next) => onUpdateCampaign(next)}
            onRebuildDraftPackage={onOpenDraftPackage}
            onOpenLiftVerification={onOpenLiftVerification}
            onGoToDossiers={() => onSelectStage('dossiers')}
            onDispatchToChamber={onDispatchToChamber}
          />
        )}
      </div>
    </div>
  );
};
