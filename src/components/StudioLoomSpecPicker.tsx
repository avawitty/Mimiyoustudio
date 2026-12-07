import React, { useEffect, useState } from 'react';
import { Layers, X, ArrowDownToLine, Paperclip, Sparkles, RefreshCw } from 'lucide-react';
import type { LoomAssetManifestItem, LoomCampaignRecord } from '../types';
import {
  fetchLoomWorkspaceSnapshot,
  getLocalLoomCampaigns,
} from '../services/loomPersistence';

export interface PulledLoomSpecPayload {
  sourceLabel: string;
  campaignId: string;
  campaignName: string;
  assetId?: string;
  assetTitle?: string;
  suggestedTitle: string;
  promptText: string;
  sessionAuraOverride?: string;
  chromaticThemeId?: string;
  chromaticAdherence?: 'strict' | 'interpretive';
  referenceMedia: Array<{
    name: string;
    mimeType: string;
    dataUrl: string;
    note?: string;
  }>;
}

interface StudioLoomSpecPickerProps {
  uid: string;
  onPullSpec: (spec: PulledLoomSpecPayload) => void;
  onClose: () => void;
}

export function compileLoomCampaignSpecForStudio(
  campaign: LoomCampaignRecord,
  asset?: LoomAssetManifestItem
): PulledLoomSpecPayload {
  const sc = campaign.sourceCampaign;
  const approvedApproaches = (campaign.creativeApproaches || []).filter(
    (a) => a.status === 'approved'
  );
  const topApproaches =
    approvedApproaches.length > 0
      ? approvedApproaches.slice(0, 3)
      : (campaign.creativeApproaches || []).slice(0, 2);

  const auraOverride = sc?.sessionAuraOverride || '';
  const themeRef = sc?.sessionChromaticThemeRef || null;

  if (asset) {
    const spec = asset.specification;
    const lines = [
      `Loom Deliverable Spec: ${asset.title} (${campaign.name})`,
      asset.subtitle ? `Deliverable Angle: ${asset.subtitle}` : '',
      asset.destinationChannelNames?.length
        ? `Target Channels: ${asset.destinationChannelNames.join(', ')}`
        : '',
      asset.targetAudienceNames?.length
        ? `Audience: ${asset.targetAudienceNames.join(', ')}`
        : '',
      sc?.canonicalThesis ? `Campaign Thesis: ${sc.canonicalThesis}` : '',
      spec?.subject ? `Subject: ${spec.subject}` : '',
      spec?.composition ? `Composition: ${spec.composition}` : '',
      spec?.visualHierarchy ? `Visual Hierarchy: ${spec.visualHierarchy}` : '',
      spec?.dimensionsOrFormat ? `Format / Dimensions: ${spec.dimensionsOrFormat}` : '',
      spec?.palette ? `Palette Direction: ${spec.palette}` : '',
      spec?.typography ? `Typography: ${spec.typography}` : '',
      spec?.sonicDirection ? `Sonic Direction: ${spec.sonicDirection}` : '',
    ].filter(Boolean);

    const referenceMedia = (asset.references || [])
      .filter((r) => typeof r.previewDataUrl === 'string' && r.previewDataUrl.trim().length > 0)
      .map((r) => ({
        name: r.fileName || 'loom-reference',
        mimeType: r.mimeType || 'image/png',
        dataUrl: r.previewDataUrl!,
        note: r.note,
      }));

    return {
      sourceLabel: `${campaign.name} · ${asset.title}`,
      campaignId: campaign.id,
      campaignName: campaign.name,
      assetId: asset.id,
      assetTitle: asset.title,
      suggestedTitle: asset.title,
      promptText: lines.join('\n'),
      sessionAuraOverride: auraOverride || undefined,
      chromaticThemeId: themeRef?.themeId || undefined,
      chromaticAdherence: themeRef?.adherenceMode || undefined,
      referenceMedia,
    };
  }

  // Full campaign brief pull (plus all uploaded manifest references across rows)
  const manifestRefs = (campaign.assetManifest || []).flatMap((item) =>
    (item.references || [])
      .filter((r) => typeof r.previewDataUrl === 'string' && r.previewDataUrl.trim().length > 0)
      .map((r) => ({
        name: r.fileName || `${item.title}-ref`,
        mimeType: r.mimeType || 'image/png',
        dataUrl: r.previewDataUrl!,
        note: r.note || `From ${item.title}`,
      }))
  );

  const lines = [
    `Loom Campaign Spec: ${campaign.name}`,
    sc?.canonicalThesis ? `Thesis: ${sc.canonicalThesis}` : '',
    sc?.objective ? `Objective: ${sc.objective}` : '',
    sc?.intention ? `Core Intention: ${sc.intention}` : '',
    sc?.visualDirection ? `Visual Direction: ${sc.visualDirection}` : '',
    topApproaches.length > 0
      ? `Creative Approaches:\n${topApproaches
          .map((a) => `- ${a.title}: ${a.hook || a.leadStrategy || ''}`.trim())
          .join('\n')}`
      : '',
    (campaign.assetManifest || []).length > 0
      ? `Key Deliverables: ${(campaign.assetManifest || [])
          .slice(0, 5)
          .map(
            (a) =>
              `${a.title} (${a.destinationChannelNames?.[0] || a.specification?.dimensionsOrFormat || 'Asset'})`
          )
          .join('; ')}`
      : '',
  ].filter(Boolean);

  return {
    sourceLabel: campaign.name,
    campaignId: campaign.id,
    campaignName: campaign.name,
    suggestedTitle: campaign.name,
    promptText: lines.join('\n'),
    sessionAuraOverride: auraOverride || undefined,
    chromaticThemeId: themeRef?.themeId || undefined,
    chromaticAdherence: themeRef?.adherenceMode || undefined,
    referenceMedia: manifestRefs.slice(0, 6),
  };
}

export const StudioLoomSpecPicker: React.FC<StudioLoomSpecPickerProps> = ({
  uid,
  onPullSpec,
  onClose,
}) => {
  const [campaigns, setCampaigns] = useState<LoomCampaignRecord[]>(() =>
    getLocalLoomCampaigns(uid)
  );
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    () => getLocalLoomCampaigns(uid)[0]?.id || ''
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshCampaigns = async () => {
    setIsRefreshing(true);
    try {
      const snap = await fetchLoomWorkspaceSnapshot(uid);
      if (snap.campaigns.length > 0) {
        setCampaigns(snap.campaigns);
        setSelectedCampaignId((prev) =>
          snap.campaigns.some((c) => c.id === prev) ? prev : snap.campaigns[0].id
        );
      }
    } catch {
      const local = getLocalLoomCampaigns(uid);
      setCampaigns(local);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void refreshCampaigns();
  }, [uid]);

  const activeCampaign =
    campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0] || null;

  return (
    <div
      data-testid="studio-loom-spec-picker"
      className="rounded-2xl border border-nous-border bg-[#FAF8F5] dark:bg-stone-900/90 p-4 space-y-3.5 text-left"
    >
      <div className="flex items-center justify-between gap-2 border-b border-nous-border/60 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Layers size={14} className="text-[#0D7A53] shrink-0" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-nous-text truncate">
            Pull Spec from Loom
          </span>
          <span className="font-mono text-[9.5px] text-nous-subtle hidden sm:inline">
            Read-only import into this Studio session
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void refreshCampaigns()}
            disabled={isRefreshing}
            className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
            title="Refresh Loom campaigns"
          >
            <RefreshCw size={12} className={isRefreshing ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text cursor-pointer"
            aria-label="Close Pull Spec from Loom"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="py-4 text-center space-y-1.5">
          <p className="font-serif italic text-base text-nous-text">
            No Loom campaigns found yet.
          </p>
          <p className="font-sans text-xs text-nous-subtle">
            Create or save a campaign brief in The Loom, then pull its brief or any Asset Manifest deliverable straight into Studio.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select Loom Campaign"
              value={activeCampaign?.id || ''}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="flex-1 min-w-[200px] min-h-[36px] px-3 py-1.5 rounded-lg border border-nous-border bg-white dark:bg-stone-950 text-xs font-sans text-nous-text focus:outline-none focus:border-[#0D7A53]"
            >
              {campaigns.map((camp) => (
                <option key={camp.id} value={camp.id}>
                  {camp.name} · {camp.assetManifest?.length || 0} deliverables ({camp.status})
                </option>
              ))}
            </select>

            {activeCampaign && (
              <button
                type="button"
                data-testid="studio-pull-full-loom-campaign-btn"
                onClick={() => onPullSpec(compileLoomCampaignSpecForStudio(activeCampaign))}
                className="px-3 py-2 rounded-lg bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] flex items-center gap-1.5 hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <ArrowDownToLine size={12} />
                <span>Pull Campaign Brief</span>
              </button>
            )}
          </div>

          {activeCampaign?.sourceCampaign?.canonicalThesis && (
            <p className="font-sans text-xs text-nous-subtle leading-relaxed bg-white/70 dark:bg-stone-950/60 border border-nous-border/60 rounded-xl px-3 py-2">
              {activeCampaign.sourceCampaign.canonicalThesis}
            </p>
          )}

          {activeCampaign && (activeCampaign.assetManifest || []).length > 0 && (
            <div className="space-y-1.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle block">
                Or pull a specific Asset Manifest row
              </span>
              <div className="grid sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {activeCampaign.assetManifest.map((asset) => {
                  const refCount = asset.references?.length || 0;
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() =>
                        onPullSpec(compileLoomCampaignSpecForStudio(activeCampaign, asset))
                      }
                      className="text-left p-2.5 rounded-xl border border-nous-border/80 bg-white dark:bg-stone-950/80 hover:border-[#0D7A53] transition-colors cursor-pointer space-y-1 group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-sans text-xs font-medium text-nous-text group-hover:text-[#0D7A53] line-clamp-1">
                          {asset.title}
                        </span>
                        <Sparkles size={11} className="text-nous-subtle group-hover:text-[#0D7A53] shrink-0 mt-0.5" />
                      </div>
                      <p className="font-mono text-[9.5px] text-nous-subtle truncate">
                        {asset.destinationChannelNames?.join(' · ') || asset.specification?.dimensionsOrFormat || 'Deliverable'}
                      </p>
                      {refCount > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-[9px] text-[#0D7A53]">
                          <Paperclip size={10} />
                          {refCount} ref{refCount === 1 ? '' : 's'} attached
                        </span>
                      )}
                    </button>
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
