import {
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCampaignRecord,
  LoomCreativeApproach,
  LoomPlatformDossier,
} from '../types';
import {
  compileDeduplicatedAssetManifest,
  compilePlatformDossier,
  DEFAULT_LOOM_CHANNELS,
  regenerateSinglePlatformDossier,
} from '../utils/loomIntelligenceEngine';

async function buildLoomRequestHeaders(): Promise<{
  headers: Record<string, string>;
  customApiKey: string;
}> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  let customApiKey = '';

  if (typeof window !== 'undefined') {
    try {
      const [{ readIsolatedGeminiByokKey }, { buildAuthenticatedAiHeaders }] = await Promise.all([
        import('./geminiService'),
        import('./commerceClient'),
      ]);
      customApiKey = readIsolatedGeminiByokKey();
      Object.assign(headers, await buildAuthenticatedAiHeaders(customApiKey));
    } catch {
      // Safe fallback when unauthenticated; server will return structured auth response
    }
  }

  return { headers, customApiKey };
}

export async function synthesizeLoomCampaignWithGemini(params: {
  campaign: LoomCampaignRecord;
  doctrine: LoomBrandDoctrine;
  allAudiences: LoomAudienceSegment[];
  mode: 'full_campaign' | 'single_channel';
  targetChannelId?: string;
}): Promise<LoomCampaignRecord> {
  const { campaign, doctrine, allAudiences, mode, targetChannelId } = params;
  const allChannels = [...DEFAULT_LOOM_CHANNELS, ...(campaign.customChannels || [])];

  const channelsToCompile =
    mode === 'single_channel' && targetChannelId
      ? allChannels.filter((c) => c.id === targetChannelId)
      : allChannels.filter(
          (c) =>
            campaign.sourceCampaign.selectedChannelIds.includes(c.id) &&
            !campaign.platformDossiers.some(
              (d) => d.channelId === c.id && d.status === 'approved'
            )
        );

  if (channelsToCompile.length === 0) {
    throw new Error(
      mode === 'single_channel'
        ? 'Select a valid channel dossier to regenerate.'
        : 'All selected dossiers are already approved. Unlock a dossier or add a channel to synthesize.'
    );
  }

  const selectedAudiences = allAudiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const approvedApproaches = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  );

  const { headers, customApiKey } = await buildLoomRequestHeaders();

  const res = await fetch('/api/gemini/loom-compile', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      mode,
      doctrine: {
        brandName: doctrine.brandName,
        ...doctrine.dimensions,
        tailorConditioningSummary: doctrine.tailorConditioningSummary || null,
      },
      sourceCampaign: {
        originMode: campaign.sourceCampaign.originMode,
        headlineSeed: campaign.sourceCampaign.headlineSeed || campaign.name,
        intention: campaign.sourceCampaign.intention,
        objective: campaign.sourceCampaign.objective,
        productEntryPoint: campaign.sourceCampaign.productEntryPoint,
        distributionMode: campaign.sourceCampaign.distributionMode,
        unstructuredBrief: campaign.sourceCampaign.unstructuredBrief,
        sourceEditionTitle: campaign.sourceCampaign.sourceEditionTitle || null,
        canonicalThesis: campaign.sourceCampaign.canonicalThesis,
        concordanceBindings: campaign.sourceCampaign.resolvedConcordanceBindings,
      },
      audiences: selectedAudiences,
      channels: channelsToCompile,
      approvedApproaches,
      ...(customApiKey ? { customApiKey } : {}),
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      payload?.error || `Gemini campaign synthesis failed (${res.status}).`
    );
  }

  // Single-channel regeneration: strictly isolate updates to targetChannelId
  if (mode === 'single_channel' && targetChannelId) {
    const aiDossier = Array.isArray(payload.dossiers)
      ? payload.dossiers.find((d: any) => d.channelId === targetChannelId) || payload.dossiers[0]
      : null;

    return regenerateSinglePlatformDossier({
      campaign,
      targetChannelId,
      doctrine,
      allAudiences,
      overrideHook: aiDossier?.proposedOpeningHook,
      overrideBodyCopy: aiDossier?.bodyCopyDraft,
      overrideAudienceHypothesis: aiDossier?.audienceHypothesis,
      overrideApproachSummary: aiDossier?.creativeApproachSummary,
      overrideCompositionDirective: aiDossier?.visualCompositionDirective,
      overrideEvaluationCriteria: Array.isArray(aiDossier?.evaluationCriteria)
        ? aiDossier.evaluationCriteria
        : undefined,
    });
  }

  // Full-campaign synthesis (preserving user-edited thesis if locked and preserving already-approved dossiers!)
  const nextThesis =
    campaign.sourceCampaign.thesisEditedByUser && campaign.sourceCampaign.canonicalThesis.trim()
      ? campaign.sourceCampaign.canonicalThesis
      : typeof payload.canonicalThesis === 'string' && payload.canonicalThesis.trim()
      ? payload.canonicalThesis.trim()
      : campaign.sourceCampaign.canonicalThesis;

  const existingStatusByCode = new Map(
    campaign.creativeApproaches.map((a) => [a.code.toUpperCase(), a.status])
  );

  const nextApproaches: LoomCreativeApproach[] =
    Array.isArray(payload.creativeApproaches) && payload.creativeApproaches.length > 0
      ? payload.creativeApproaches.slice(0, 6).map((ap: any, idx: number) => {
          const code = String(ap.code || String.fromCharCode(65 + idx))
            .trim()
            .toUpperCase();
          const prevStatus = existingStatusByCode.get(code);
          return {
            id: `approach_${code.toLowerCase()}_${idx}`,
            code,
            title: String(ap.title || 'Editorial Approach').trim(),
            leadStrategy: String(ap.leadStrategy || '').trim(),
            hook: String(ap.hook || '').trim(),
            suitability: String(ap.suitability || '').trim(),
            rationale: String(ap.editorialRationale || ap.rationale || '').trim(),
            status: prevStatus || (idx < 2 ? 'approved' : 'proposed'),
          };
        })
      : campaign.creativeApproaches;

  const activeApprovedApproaches = nextApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  );

  const aiDossierByChannel = new Map<string, any>(
    Array.isArray(payload.dossiers)
      ? payload.dossiers.map((d: any) => [String(d.channelId || ''), d])
      : []
  );
  const existingDossierByChannel = new Map<string, LoomPlatformDossier>(
    campaign.platformDossiers.map((d) => [d.channelId, d])
  );

  const selectedChannels = allChannels.filter((c) =>
    campaign.sourceCampaign.selectedChannelIds.includes(c.id)
  );

  const nextDossiers: LoomPlatformDossier[] = selectedChannels.map((channel) => {
    const existing = existingDossierByChannel.get(channel.id);
    if (existing && existing.status === 'approved') {
      return existing;
    }

    const base = compilePlatformDossier({
      channel,
      campaignName: campaign.name,
      sourceThesis: nextThesis,
      intention: campaign.sourceCampaign.intention,
      objective: campaign.sourceCampaign.objective,
      productEntryPoint: campaign.sourceCampaign.productEntryPoint,
      doctrine,
      approvedApproaches: activeApprovedApproaches,
      audiences: selectedAudiences,
      existingDossier: existing || null,
    });

    const aiMatch = aiDossierByChannel.get(channel.id);
    if (!aiMatch) return base;

    return {
      ...base,
      creativeApproachSummary:
        String(aiMatch.creativeApproachSummary || '').trim() || base.creativeApproachSummary,
      proposedOpeningHook:
        String(aiMatch.proposedOpeningHook || '').trim() || base.proposedOpeningHook,
      audienceHypothesis:
        String(aiMatch.audienceHypothesis || '').trim() || base.audienceHypothesis,
      bodyCopyDraft: String(aiMatch.bodyCopyDraft || '').trim() || base.bodyCopyDraft,
      compositionDirective:
        String(aiMatch.visualCompositionDirective || '').trim() ||
        base.compositionDirective,
      evaluationCriteria:
        Array.isArray(aiMatch.evaluationCriteria) && aiMatch.evaluationCriteria.length > 0
          ? aiMatch.evaluationCriteria.map((c: any) => String(c).trim()).filter(Boolean)
          : base.evaluationCriteria,
      lastGeneratedAt: Date.now(),
    };
  });

  const nextManifest = compileDeduplicatedAssetManifest({
    campaignCanonicalRef: campaign.canonicalRef,
    campaignName: campaign.name,
    dossiers: nextDossiers,
    doctrine,
    previousManifest: campaign.assetManifest,
  });

  return {
    ...campaign,
    sourceCampaign: {
      ...campaign.sourceCampaign,
      canonicalThesis: nextThesis,
    },
    creativeApproaches: nextApproaches,
    platformDossiers: nextDossiers,
    assetManifest: nextManifest,
    updatedAt: Date.now(),
  };
}
