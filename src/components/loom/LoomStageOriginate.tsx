import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Globe,
  Layers,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  ChromaticAdherenceMode,
  CustomChromaticTheme,
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCalibrationMode,
  LoomCampaignRecord,
  LoomChannelCategory,
  LoomChannelProfile,
  LoomDistributionMode,
  LoomOriginMode,
  PocketItem,
  TailorCalibrationInput,
  ZineMetadata,
} from '../../types';
import {
  MIMI_CHROMATIC_THEMES_UPDATED_EVENT,
  createChromaticThemeRef,
  hydrateCustomChromaticThemes,
  listCustomChromaticThemes,
} from '../../services/chromaticThemeLibrary';
import {
  computeContextualStage1Seed,
  createCustomChannelProfile,
  DEFAULT_LOOM_CHANNELS,
  getCalibrationModeLabel,
  hydrateLoomCampaignStageState,
  LoomCalibrationCapabilities,
  partitionChannelsByRole,
  resolveLoomConcordanceBindings,
} from '../../utils/loomIntelligenceEngine';

const ORIGIN_MODES: Array<{
  id: LoomOriginMode;
  label: string;
  description: string;
}> = [
  {
    id: 'ideate',
    label: 'Ideate',
    description: 'Originate a campaign concept from an objective and brand doctrine.',
  },
  {
    id: 'comprehend',
    label: 'Comprehend',
    description: 'Analyze an existing campaign, draft, or authorized reference set.',
  },
  {
    id: 'translate',
    label: 'Translate',
    description: 'Adapt an existing edition or asset to new audiences and contexts.',
  },
];

const DISTRIBUTION_MODES: Array<{ id: LoomDistributionMode; label: string }> = [
  { id: 'organic', label: 'Organic' },
  { id: 'cross_functional_internal', label: 'Cross-functional internal' },
  { id: 'editorial_partnership', label: 'Editorial partnership' },
  { id: 'community_launch', label: 'Community launch' },
];

const CALIBRATION_OPTIONS: Array<{
  id: LoomCalibrationMode;
  label: string;
  detail: string;
}> = [
  {
    id: 'unconditioned',
    label: 'Unconditioned',
    detail: 'Neutral foundation; manual inputs only.',
  },
  {
    id: 'personal_tailor',
    label: 'Personal Tailor',
    detail: 'Personal taste sensibilities condition direction.',
  },
  {
    id: 'brand_likeness',
    label: 'Brand Likeness',
    detail: 'Axis 10 brand identity and doctrine govern expression.',
  },
  {
    id: 'dual_calibration',
    label: 'Dual Calibration',
    detail: 'Brand strategy informs personal aesthetic interpretation.',
  },
];

const BUILTIN_CONCORDANCE_TOKENS = [
  '@Commencer',
  '@Tailor',
  '@BrandDoctrine',
  '@TasteGraph',
  '@Studio',
  '@Darkroom',
  '@Pocket',
  '@Scry',
];

interface LoomStageOriginateProps {
  campaign: LoomCampaignRecord;
  doctrines: LoomBrandDoctrine[];
  activeDoctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  zines: ZineMetadata[];
  pocketItems: PocketItem[];
  tailorCalibration?: TailorCalibrationInput | null;
  calibrationCapabilities: LoomCalibrationCapabilities;
  onUpdateCampaign: (
    next: LoomCampaignRecord,
    changedStage?: 'originate',
    staleReason?: string
  ) => void;
  onCompileDirection: () => void;
}

export const LoomStageOriginate: React.FC<LoomStageOriginateProps> = ({
  campaign,
  doctrines,
  activeDoctrine,
  audiences,
  zines,
  pocketItems,
  tailorCalibration,
  calibrationCapabilities,
  onUpdateCampaign,
  onCompileDirection,
}) => {
  const stageState = useMemo(
    () => hydrateLoomCampaignStageState(campaign, activeDoctrine),
    [campaign, activeDoctrine]
  );

  const calibrationMode: LoomCalibrationMode = stageState.calibrationMode || 'unconditioned';
  const contextualSeedingEnabled = Boolean(stageState.contextualSeedingEnabled);
  const provenance = stageState.fieldProvenance || {};

  const [showCalibrationPanel, setShowCalibrationPanel] = useState(false);
  const [savedChromaticThemes, setSavedChromaticThemes] = useState<CustomChromaticTheme[]>(() =>
    listCustomChromaticThemes(campaign.ownerId)
  );

  useEffect(() => {
    let active = true;
    setSavedChromaticThemes(listCustomChromaticThemes(campaign.ownerId));
    hydrateCustomChromaticThemes(campaign.ownerId).then((loaded) => {
      if (active) setSavedChromaticThemes(loaded);
    });
    const onUpdated = () => setSavedChromaticThemes(listCustomChromaticThemes(campaign.ownerId));
    window.addEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, onUpdated);
    return () => {
      active = false;
      window.removeEventListener(MIMI_CHROMATIC_THEMES_UPDATED_EVENT, onUpdated);
    };
  }, [campaign.ownerId]);

  const [showReferencesDrawer, setShowReferencesDrawer] = useState(false);
  const [showCustomChannelForm, setShowCustomChannelForm] = useState<'platform' | 'associate' | null>(
    null
  );
  const [customTokenInput, setCustomTokenInput] = useState('');
  const [customLinkInput, setCustomLinkInput] = useState('');
  const [customChannelName, setCustomChannelName] = useState('');
  const [customChannelFormats, setCustomChannelFormats] = useState('');
  const [customChannelMechanics, setCustomChannelMechanics] = useState('');

  const allChannels = useMemo(
    () => [...DEFAULT_LOOM_CHANNELS, ...(campaign.customChannels || [])],
    [campaign.customChannels]
  );
  const { platforms, associates } = useMemo(
    () => partitionChannelsByRole(allChannels),
    [allChannels]
  );

  const selectedPlatformNames = platforms
    .filter((p) => campaign.sourceCampaign.selectedChannelIds.includes(p.id))
    .map((p) => p.name);
  const selectedAssociateNames = associates
    .filter((a) => campaign.sourceCampaign.selectedChannelIds.includes(a.id))
    .map((a) => a.name);
  const selectedAudienceNames = audiences
    .filter((a) => campaign.sourceCampaign.selectedAudienceIds.includes(a.id))
    .map((a) => a.name);

  const clearFieldProvenance = (
    field: keyof NonNullable<typeof stageState.fieldProvenance>
  ) => {
    const nextProv = { ...(stageState.fieldProvenance || {}) };
    delete nextProv[field];
    return nextProv;
  };

  const handleFieldEdit = (
    updates: Partial<LoomCampaignRecord['sourceCampaign']> & { name?: string },
    provenanceKey?: keyof NonNullable<typeof stageState.fieldProvenance>,
    reason = 'Stage 1 source inputs updated.'
  ) => {
    const nextProv = provenanceKey
      ? clearFieldProvenance(provenanceKey)
      : stageState.fieldProvenance || {};

    onUpdateCampaign(
      {
        ...campaign,
        name: updates.name !== undefined ? updates.name : campaign.name,
        sourceCampaign: {
          ...campaign.sourceCampaign,
          ...updates,
        },
        stageState: {
          ...stageState,
          fieldProvenance: nextProv,
        },
      },
      'originate',
      reason
    );
  };

  const handleSetCalibrationMode = (nextMode: LoomCalibrationMode) => {
    const nextSeedingEnabled = nextMode === 'unconditioned' ? false : contextualSeedingEnabled;
    const applyPersonalTailor =
      nextMode === 'personal_tailor' || nextMode === 'dual_calibration';

    onUpdateCampaign(
      {
        ...campaign,
        applyPersonalTailor,
        stageState: {
          ...stageState,
          calibrationMode: nextMode,
          contextualSeedingEnabled: nextSeedingEnabled,
        },
      },
      'originate',
      `Aesthetic calibration set to ${getCalibrationModeLabel(nextMode)}.`
    );
  };

  const handleToggleSeeding = (enabled: boolean) => {
    onUpdateCampaign(
      {
        ...campaign,
        stageState: {
          ...stageState,
          contextualSeedingEnabled: calibrationMode === 'unconditioned' ? false : enabled,
        },
      },
      'originate',
      enabled ? 'Contextual seeding authorized for Stage 1.' : 'Contextual seeding disabled.'
    );
  };

  const handleApplyContextualSeed = () => {
    if (calibrationMode === 'unconditioned') return;
    const seed = computeContextualStage1Seed({
      doctrine: activeDoctrine,
      audiences,
      calibrationMode,
      contextualSeedingEnabled: true,
      tailorCalibration,
    });

    onUpdateCampaign(
      {
        ...campaign,
        name: seed.name || campaign.name,
        sourceCampaign: {
          ...campaign.sourceCampaign,
          headlineSeed: seed.headlineSeed,
          intention: seed.intention,
          objective: seed.objective,
          productEntryPoint: seed.productEntryPoint,
          visualDirection: seed.visualDirection,
          selectedAudienceIds: seed.selectedAudienceIds,
          selectedChannelIds: seed.selectedChannelIds,
        },
        stageState: {
          ...stageState,
          contextualSeedingEnabled: true,
          fieldProvenance: seed.fieldProvenance,
        },
      },
      'originate',
      `Seeded editable Stage 1 fields from ${getCalibrationModeLabel(calibrationMode)}.`
    );
  };

  const handleClearSeededFields = () => {
    onUpdateCampaign(
      {
        ...campaign,
        name: 'Untitled Campaign',
        sourceCampaign: {
          ...campaign.sourceCampaign,
          headlineSeed: '',
          intention: '',
          objective: '',
          productEntryPoint: '',
          visualDirection: '',
          selectedAudienceIds: [],
          selectedChannelIds: [],
        },
        stageState: {
          ...stageState,
          fieldProvenance: {},
        },
      },
      'originate',
      'Cleared proposed Stage 1 fields.'
    );
  };

  const handleSelectDoctrine = (doctrineId: string) => {
    const doc = doctrines.find((d) => d.id === doctrineId);
    if (!doc) return;
    onUpdateCampaign(
      {
        ...campaign,
        brandDoctrineId: doc.id,
        brandDoctrineRef: doc.canonicalRef,
      },
      'originate',
      `Switched active Brand Doctrine to ${doc.brandName} (${doc.versionLabel}).`
    );
  };

  const handleToggleAudience = (audId: string) => {
    const exists = campaign.sourceCampaign.selectedAudienceIds.includes(audId);
    const nextIds = exists
      ? campaign.sourceCampaign.selectedAudienceIds.filter((id) => id !== audId)
      : [...campaign.sourceCampaign.selectedAudienceIds, audId];
    handleFieldEdit(
      { selectedAudienceIds: nextIds },
      'audiences',
      'Updated target audience selection.'
    );
  };

  const handleToggleChannel = (channelId: string) => {
    const exists = campaign.sourceCampaign.selectedChannelIds.includes(channelId);
    const nextIds = exists
      ? campaign.sourceCampaign.selectedChannelIds.filter((id) => id !== channelId)
      : [...campaign.sourceCampaign.selectedChannelIds, channelId];
    handleFieldEdit(
      { selectedChannelIds: nextIds },
      'channels',
      'Updated target platforms and associates.'
    );
  };

  const handleAddConcordanceToken = (rawToken: string) => {
    const trimmed = rawToken.trim();
    if (!trimmed) return;
    const normalized = trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
    if (campaign.sourceCampaign.concordanceTokens.includes(normalized)) return;
    const nextTokens = [...campaign.sourceCampaign.concordanceTokens, normalized];
    const resolved = resolveLoomConcordanceBindings({
      tokens: nextTokens,
      doctrine: activeDoctrine,
      zines,
      pocketItems,
    });
    handleFieldEdit(
      {
        concordanceTokens: nextTokens,
        resolvedConcordanceBindings: resolved,
      },
      undefined,
      `Authorized Concordance reference ${normalized}.`
    );
  };

  const handleRemoveConcordanceToken = (token: string) => {
    const nextTokens = campaign.sourceCampaign.concordanceTokens.filter((t) => t !== token);
    const resolved = resolveLoomConcordanceBindings({
      tokens: nextTokens,
      doctrine: activeDoctrine,
      zines,
      pocketItems,
    });
    handleFieldEdit(
      {
        concordanceTokens: nextTokens,
        resolvedConcordanceBindings: resolved,
      },
      undefined,
      `Removed reference ${token}.`
    );
  };

  const handleSelectSourceEdition = (editionId: string) => {
    if (!editionId) {
      handleFieldEdit(
        { sourceEditionId: null, sourceEditionTitle: null },
        undefined,
        'Cleared source edition.'
      );
      return;
    }
    const zine = zines.find((z) => z.id === editionId);
    handleFieldEdit(
      {
        sourceEditionId: editionId,
        sourceEditionTitle: zine?.title || null,
      },
      undefined,
      `Authorized source edition "${zine?.title || editionId}".`
    );
  };

  const handleAddCustomChannel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customChannelName.trim() || !showCustomChannelForm) return;
    const category: LoomChannelCategory =
      showCustomChannelForm === 'associate' ? 'cross_functional_stakeholder' : 'editorial_publication';
    const profile: LoomChannelProfile = createCustomChannelProfile({
      name: customChannelName.trim(),
      category,
      nativeFormats: customChannelFormats
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      narrativeMechanics: customChannelMechanics.trim(),
      evaluationCriteria: [],
    });

    onUpdateCampaign(
      {
        ...campaign,
        customChannels: [...(campaign.customChannels || []), profile],
        sourceCampaign: {
          ...campaign.sourceCampaign,
          selectedChannelIds: [...campaign.sourceCampaign.selectedChannelIds, profile.id],
        },
        stageState: {
          ...stageState,
          fieldProvenance: clearFieldProvenance('channels'),
        },
      },
      'originate',
      `Added custom ${showCustomChannelForm} "${profile.name}".`
    );

    setCustomChannelName('');
    setCustomChannelFormats('');
    setCustomChannelMechanics('');
    setShowCustomChannelForm(null);
  };

  const hasSeededFields = Object.keys(provenance).length > 0;
  const canCompileDirection = Boolean(
    campaign.sourceCampaign.intention.trim() ||
      campaign.name.trim() ||
      campaign.sourceCampaign.unstructuredBrief.trim()
  );

  return (
    <div className="space-y-7">
      {/* Stage Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-stone-900 dark:text-zinc-50">
            Originate
          </h2>
          <p className="text-sm text-stone-600 dark:text-zinc-400">
            Establish the source campaign inputs, calibration posture, and target contexts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCalibrationPanel((v) => !v)}
          className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{getCalibrationModeLabel(calibrationMode)}</span>
          <span aria-hidden="true">·</span>
          <span>{contextualSeedingEnabled ? 'Seeding on' : 'Manual'}</span>
        </button>
      </div>

      {/* Conditioning vs Seeding Panel (Progressive Disclosure) */}
      {showCalibrationPanel && (
        <div className="rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-medium tracking-[0.08em] uppercase text-stone-600 dark:text-zinc-400">
                Conditioning &amp; Contextual Seeding
              </div>
              <p className="text-xs text-stone-600 dark:text-zinc-400 max-w-2xl">
                Conditioning selects which aesthetic instruments govern compilation. Seeding
                proposes editable Stage 1 fields with provenance and never injects unauthorized
                chamber records or auto-compiles Stages 2–4.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-stone-800 dark:text-zinc-200 cursor-pointer shrink-0 select-none">
              <input
                type="checkbox"
                checked={contextualSeedingEnabled}
                onChange={(e) => handleToggleSeeding(e.target.checked)}
                disabled={calibrationMode === 'unconditioned'}
                className="h-4 w-4 rounded accent-stone-900 dark:accent-zinc-100 disabled:opacity-40"
              />
              <span>Authorize contextual seeding</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {CALIBRATION_OPTIONS.map((opt) => {
              const active = calibrationMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSetCalibrationMode(opt.id)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? 'bg-white dark:bg-zinc-900 border-stone-900 dark:border-zinc-200'
                      : 'bg-white/60 dark:bg-zinc-900/40 border-stone-200 dark:border-zinc-800 hover:border-stone-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                    {opt.label}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-zinc-400 mt-1 leading-snug">
                    {opt.detail}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-stone-500 dark:text-zinc-400">
            <span>
              Available calibration:{' '}
              {calibrationCapabilities.hasPersonalTailor ? 'Personal Tailor' : 'Tailor default'} ·{' '}
              {calibrationCapabilities.hasBrandLikeness
                ? `Axis 10 (${calibrationCapabilities.brandName})`
                : `${activeDoctrine.brandName} Doctrine`}
            </span>
            <div className="flex items-center gap-2">
              {calibrationMode !== 'unconditioned' && (
                <button
                  type="button"
                  onClick={handleApplyContextualSeed}
                  className="px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-medium hover:bg-stone-800 dark:hover:bg-white transition-colors whitespace-nowrap"
                >
                  Propose Stage 1 fields
                </button>
              )}
              {hasSeededFields && (
                <button
                  type="button"
                  onClick={handleClearSeededFields}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Clear proposals
                </button>
              )}
            </div>
          </div>

          {/* Campaign-Scoped Aura & Chromatic Theme Override (Non-Persistent) */}
          <div className="border-t border-stone-200 dark:border-zinc-800 pt-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-stone-600 dark:text-zinc-400">
                Campaign Session Override (Scoped to This Campaign · Does Not Alter Tailor)
              </span>
              {(campaign.sourceCampaign.sessionAuraOverride ||
                campaign.sourceCampaign.sessionChromaticThemeRef) && (
                <button
                  type="button"
                  onClick={() =>
                    handleFieldEdit(
                      {
                        sessionAuraOverride: undefined,
                        sessionChromaticThemeRef: undefined,
                      },
                      undefined,
                      'Cleared campaign session Aura & Chromatic Theme overrides.'
                    )
                  }
                  className="text-[11px] text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100"
                >
                  Clear overrides
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                value={campaign.sourceCampaign.sessionAuraOverride || ''}
                onChange={(e) =>
                  handleFieldEdit(
                    { sessionAuraOverride: e.target.value || undefined },
                    undefined,
                    'Updated campaign session Aura override.'
                  )
                }
                placeholder="Campaign-only Aura override (e.g., nocturnal restraint, warmer tension...)"
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100 focus:outline-none focus:border-stone-900 dark:focus:border-zinc-300"
              />
              <div className="flex items-center gap-2">
                <select
                  aria-label="Campaign Chromatic Theme Override"
                  value={campaign.sourceCampaign.sessionChromaticThemeRef?.themeId || ''}
                  onChange={(e) => {
                    const selected = savedChromaticThemes.find((t) => t.id === e.target.value);
                    handleFieldEdit(
                      {
                        sessionChromaticThemeRef: selected
                          ? createChromaticThemeRef(
                              selected,
                              campaign.sourceCampaign.sessionChromaticThemeRef?.adherenceMode ||
                                selected.adherenceMode
                            )
                          : undefined,
                      },
                      undefined,
                      selected
                        ? `Bound campaign Chromatic Theme "${selected.name}".`
                        : 'Cleared campaign Chromatic Theme override.'
                    );
                  }}
                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                >
                  <option value="">
                    {savedChromaticThemes.length > 0
                      ? 'Campaign Chromatic Theme (Use Doctrine / Tailor)'
                      : 'No saved Chromatic Themes in Tailor'}
                  </option>
                  {savedChromaticThemes.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.name} (v{theme.version})
                    </option>
                  ))}
                </select>
                {campaign.sourceCampaign.sessionChromaticThemeRef && (
                  <select
                    aria-label="Campaign Chromatic Adherence"
                    value={campaign.sourceCampaign.sessionChromaticThemeRef.adherenceMode || 'interpretive'}
                    onChange={(e) => {
                      const current = campaign.sourceCampaign.sessionChromaticThemeRef;
                      if (!current) return;
                      handleFieldEdit(
                        {
                          sessionChromaticThemeRef: {
                            ...current,
                            adherenceMode: e.target.value as ChromaticAdherenceMode,
                          },
                        },
                        undefined,
                        'Updated campaign Chromatic Theme adherence mode.'
                      );
                    }}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-mono uppercase text-stone-900 dark:text-zinc-100"
                  >
                    <option value="interpretive">Interpretive</option>
                    <option value="strict">Strict</option>
                  </select>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Operating Mode Segmented Control */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800">
            {ORIGIN_MODES.map((m) => {
              const active = campaign.sourceCampaign.originMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    handleFieldEdit({ originMode: m.id }, undefined, `Origin mode set to ${m.label}.`)
                  }
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                      : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <select
            aria-label="Distribution posture"
            value={campaign.sourceCampaign.distributionMode}
            onChange={(e) =>
              handleFieldEdit(
                { distributionMode: e.target.value as LoomDistributionMode },
                undefined,
                'Updated distribution posture.'
              )
            }
            className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-stone-800 dark:text-zinc-200"
          >
            {DISTRIBUTION_MODES.map((d) => (
              <option key={d.id} value={d.id}>
                Distribution · {d.label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs text-stone-500 dark:text-zinc-400">
          {ORIGIN_MODES.find((m) => m.id === campaign.sourceCampaign.originMode)?.description}
        </p>
      </div>

      {/* Primary Editable Inputs with Subtle Provenance Indicators */}
      <div className="space-y-5">
        {/* Campaign Title */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor="loom-campaign-title"
              className="text-sm font-medium text-stone-800 dark:text-zinc-200"
            >
              Campaign title
            </label>
            {provenance.name && (
              <span className="text-xs text-stone-500 dark:text-zinc-400">
                {provenance.name.label}
              </span>
            )}
          </div>
          <input
            id="loom-campaign-title"
            type="text"
            value={campaign.name === 'Untitled Campaign' && !campaign.sourceCampaign.headlineSeed ? '' : campaign.name}
            onChange={(e) =>
              handleFieldEdit(
                { name: e.target.value, headlineSeed: e.target.value },
                'name',
                'Updated campaign title.'
              )
            }
            placeholder="e.g., Taste Is a Language"
            className="w-full h-11 px-4 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm sm:text-base text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:focus:ring-zinc-300"
          />
        </div>

        {/* Campaign Intention */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor="loom-campaign-intention"
              className="text-sm font-medium text-stone-800 dark:text-zinc-200"
            >
              Campaign intention
            </label>
            {provenance.intention && (
              <span className="text-xs text-stone-500 dark:text-zinc-400">
                {provenance.intention.label}
              </span>
            )}
          </div>
          <textarea
            id="loom-campaign-intention"
            rows={3}
            value={campaign.sourceCampaign.intention}
            onChange={(e) =>
              handleFieldEdit(
                { intention: e.target.value },
                'intention',
                'Updated campaign intention.'
              )
            }
            placeholder="What is this campaign meant to introduce, clarify, or demonstrate?"
            className="w-full px-4 py-3 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm sm:text-base text-stone-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-stone-900 dark:focus:ring-zinc-300"
          />
        </div>

        {/* Objective + Product Entry Point */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="loom-campaign-objective"
                className="text-sm font-medium text-stone-800 dark:text-zinc-200"
              >
                Objective
              </label>
              {provenance.objective && (
                <span className="text-xs text-stone-500 dark:text-zinc-400">
                  {provenance.objective.label}
                </span>
              )}
            </div>
            <input
              id="loom-campaign-objective"
              type="text"
              value={campaign.sourceCampaign.objective}
              onChange={(e) =>
                handleFieldEdit({ objective: e.target.value }, 'objective', 'Updated objective.')
              }
              placeholder="e.g., Product discovery and first-use activation"
              className="w-full h-10 px-3.5 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="loom-entry-point"
                className="text-sm font-medium text-stone-800 dark:text-zinc-200"
              >
                Product or feature entry point
              </label>
              {provenance.productEntryPoint && (
                <span className="text-xs text-stone-500 dark:text-zinc-400">
                  {provenance.productEntryPoint.label}
                </span>
              )}
            </div>
            <input
              id="loom-entry-point"
              type="text"
              value={campaign.sourceCampaign.productEntryPoint}
              onChange={(e) =>
                handleFieldEdit(
                  { productEntryPoint: e.target.value },
                  'productEntryPoint',
                  'Updated entry point.'
                )
              }
              placeholder="e.g., Commencer, Studio, Brand Likeness"
              className="w-full h-10 px-3.5 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Visual Direction */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <label
              htmlFor="loom-visual-direction"
              className="text-sm font-medium text-stone-800 dark:text-zinc-200"
            >
              Visual direction
            </label>
            {provenance.visualDirection && (
              <span className="text-xs text-stone-500 dark:text-zinc-400">
                {provenance.visualDirection.label}
              </span>
            )}
          </div>
          <textarea
            id="loom-visual-direction"
            rows={2}
            value={campaign.sourceCampaign.visualDirection || ''}
            onChange={(e) =>
              handleFieldEdit(
                { visualDirection: e.target.value },
                'visualDirection',
                'Updated visual direction.'
              )
            }
            placeholder="Optional aesthetic register, tactile cues, or visual guardrails."
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
          />
        </div>

        {/* Unstructured Context / Source Brief */}
        <div className="space-y-1.5">
          <label
            htmlFor="loom-unstructured-brief"
            className="text-sm font-medium text-stone-800 dark:text-zinc-200"
          >
            Source notes &amp; unstructured prose
          </label>
          <textarea
            id="loom-unstructured-brief"
            rows={2}
            value={campaign.sourceCampaign.unstructuredBrief}
            onChange={(e) =>
              handleFieldEdit(
                { unstructuredBrief: e.target.value },
                undefined,
                'Updated source notes.'
              )
            }
            placeholder="Paste rough notes, product details, or excerpts to incorporate into the thesis."
            className="w-full px-4 py-2.5 rounded-xl border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
          />
        </div>

        {hasSeededFields && (
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            All proposed inputs remain editable before compilation.
          </p>
        )}
      </div>

      {/* Authorized References (Explicit User Selection Only — Never Auto-Injected) */}
      <div className="border-t border-stone-200 dark:border-zinc-800 pt-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-medium text-stone-800 dark:text-zinc-200">
            <BookOpen className="w-4 h-4 text-stone-500 dark:text-zinc-400" aria-hidden="true" />
            <span>Authorized references</span>
            <span className="text-xs font-normal text-stone-500 dark:text-zinc-400 tabular-nums">
              {campaign.sourceCampaign.concordanceTokens.length} tokens
              {campaign.sourceCampaign.sourceEditionTitle
                ? ` · Edition: ${campaign.sourceCampaign.sourceEditionTitle}`
                : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowReferencesDrawer((v) => !v)}
            className="text-xs font-medium text-stone-700 dark:text-zinc-300 underline underline-offset-4 hover:text-stone-950 dark:hover:text-white"
          >
            {showReferencesDrawer ? 'Hide reference picker' : 'Authorize editions & @references'}
          </button>
        </div>

        {campaign.sourceCampaign.concordanceTokens.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {campaign.sourceCampaign.concordanceTokens.map((tok) => (
              <span
                key={tok}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-stone-800 dark:text-zinc-200 bg-stone-100 dark:bg-zinc-800 px-2.5 py-1 rounded-md"
              >
                {tok}
                <button
                  type="button"
                  onClick={() => handleRemoveConcordanceToken(tok)}
                  aria-label={`Remove ${tok}`}
                  className="text-stone-400 hover:text-stone-900 dark:hover:text-white"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

        {showReferencesDrawer && (
          <div className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-4">
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Only explicitly selected chamber records and Concordance tokens are bound to this
              campaign.
            </p>

            {/* Existing Edition Picker */}
            {zines.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                  Source Mimi Edition (optional)
                </label>
                <select
                  value={campaign.sourceCampaign.sourceEditionId || ''}
                  onChange={(e) => handleSelectSourceEdition(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                >
                  <option value="">None selected</option>
                  {zines.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Quick Instrument Tokens */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                Mimi instruments &amp; Concordance tokens
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BUILTIN_CONCORDANCE_TOKENS.map((tok) => {
                  const selected = campaign.sourceCampaign.concordanceTokens.includes(tok);
                  return (
                    <button
                      key={tok}
                      type="button"
                      onClick={() =>
                        selected
                          ? handleRemoveConcordanceToken(tok)
                          : handleAddConcordanceToken(tok)
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors ${
                        selected
                          ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                          : 'bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Pocket items explicit authorization */}
            {pocketItems.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                  Authorize Pocket items
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pocketItems.slice(0, 8).map((item) => {
                    const pocketLabel =
                      item.content.zineTitle ||
                      item.content.plateHeadline ||
                      item.content.fileName ||
                      item.content.textExcerpt?.slice(0, 32) ||
                      item.id;
                    const tok = `@${pocketLabel.replace(/\s+/g, '')}`;
                    const selected = campaign.sourceCampaign.concordanceTokens.includes(tok);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          selected
                            ? handleRemoveConcordanceToken(tok)
                            : handleAddConcordanceToken(tok)
                        }
                        className={`px-2.5 py-1 rounded-md text-xs transition-colors max-w-[200px] truncate ${
                          selected
                            ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 text-stone-700 dark:text-zinc-300'
                        }`}
                      >
                        {pocketLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom Token + Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTokenInput}
                  onChange={(e) => setCustomTokenInput(e.target.value)}
                  placeholder="Add @Token"
                  className="flex-1 h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    handleAddConcordanceToken(customTokenInput);
                    setCustomTokenInput('');
                  }}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Add
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={customLinkInput}
                  onChange={(e) => setCustomLinkInput(e.target.value)}
                  placeholder="Reference URL (https://...)"
                  className="flex-1 h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-stone-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = customLinkInput.trim();
                    if (!url) return;
                    handleFieldEdit({
                      referenceLinks: [...campaign.sourceCampaign.referenceLinks, url],
                    });
                    setCustomLinkInput('');
                  }}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Attach
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Attached Foundations & Target Contexts (Semantic Separation: Platforms vs Associates) */}
      <div className="border-t border-stone-200 dark:border-zinc-800 pt-5 space-y-5">
        {/* Doctrine Selector Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm text-stone-800 dark:text-zinc-200">
            <Layers className="w-4 h-4 text-stone-500 dark:text-zinc-400" aria-hidden="true" />
            <span className="font-medium">Doctrine</span>
            <span aria-hidden="true" className="text-stone-400">
              ·
            </span>
            <span className="text-stone-600 dark:text-zinc-400">
              {activeDoctrine.brandName} {activeDoctrine.versionLabel}
            </span>
          </div>
          <select
            aria-label="Campaign brand doctrine"
            value={activeDoctrine.id}
            onChange={(e) => handleSelectDoctrine(e.target.value)}
            className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-stone-900 dark:text-zinc-100"
          >
            {doctrines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.brandName} ({d.versionLabel})
              </option>
            ))}
          </select>
        </div>

        {/* Audience Selection */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm text-stone-800 dark:text-zinc-200">
              <Users className="w-4 h-4 text-stone-500 dark:text-zinc-400" aria-hidden="true" />
              <span className="font-medium">Audience</span>
              <span aria-hidden="true" className="text-stone-400">
                ·
              </span>
              <span className="text-stone-600 dark:text-zinc-400 truncate max-w-[260px] sm:max-w-md">
                {selectedAudienceNames.length > 0
                  ? selectedAudienceNames.join(' · ')
                  : 'Select target segments'}
              </span>
            </div>
            {provenance.audiences && (
              <span className="text-xs text-stone-500 dark:text-zinc-400 shrink-0">
                {provenance.audiences.label}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {audiences.map((aud) => {
              const selected = campaign.sourceCampaign.selectedAudienceIds.includes(aud.id);
              return (
                <button
                  key={aud.id}
                  type="button"
                  onClick={() => handleToggleAudience(aud.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-300 dark:hover:border-zinc-700'
                  }`}
                >
                  {aud.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Platforms (Distribution Environments) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm text-stone-800 dark:text-zinc-200">
              <Globe className="w-4 h-4 text-stone-500 dark:text-zinc-400" aria-hidden="true" />
              <span className="font-medium">Distribution Platforms</span>
              <span aria-hidden="true" className="text-stone-400">
                ·
              </span>
              <span className="text-stone-600 dark:text-zinc-400">
                {selectedPlatformNames.length > 0
                  ? selectedPlatformNames.join(' · ')
                  : 'None selected'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {provenance.channels && (
                <span className="text-xs text-stone-500 dark:text-zinc-400">
                  {provenance.channels.label}
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setShowCustomChannelForm((v) => (v === 'platform' ? null : 'platform'))
                }
                className="text-xs text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                Add platform
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {platforms.map((ch) => {
              const selected = campaign.sourceCampaign.selectedChannelIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleToggleChannel(ch.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-300 dark:hover:border-zinc-700'
                  }`}
                >
                  {ch.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Associates (Contributing Entities — Semantically Distinct from Distribution Platforms) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm text-stone-800 dark:text-zinc-200">
              <Building2 className="w-4 h-4 text-stone-500 dark:text-zinc-400" aria-hidden="true" />
              <span className="font-medium">Contributing Associates</span>
              <span aria-hidden="true" className="text-stone-400">
                ·
              </span>
              <span className="text-stone-600 dark:text-zinc-400">
                {selectedAssociateNames.length > 0
                  ? selectedAssociateNames.join(' · ')
                  : 'Optional cross-functional teams'}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setShowCustomChannelForm((v) => (v === 'associate' ? null : 'associate'))
              }
              className="text-xs text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100 inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              Add associate
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {associates.map((ch) => {
              const selected = campaign.sourceCampaign.selectedChannelIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleToggleChannel(ch.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                      : 'bg-stone-100 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-300 dark:hover:border-zinc-700'
                  }`}
                >
                  {ch.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Custom Platform or Associate Form */}
        {showCustomChannelForm && (
          <form
            onSubmit={handleAddCustomChannel}
            className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-3"
          >
            <div className="text-xs font-medium text-stone-800 dark:text-zinc-200">
              Add custom{' '}
              {showCustomChannelForm === 'associate'
                ? 'contributing associate'
                : 'distribution platform'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={customChannelName}
                onChange={(e) => setCustomChannelName(e.target.value)}
                placeholder={
                  showCustomChannelForm === 'associate'
                    ? 'e.g., Retail & Wholesale Partners'
                    : 'e.g., Substack Monograph'
                }
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
              />
              <input
                type="text"
                value={customChannelFormats}
                onChange={(e) => setCustomChannelFormats(e.target.value)}
                placeholder="Native formats (comma-separated)"
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
              />
            </div>
            <input
              type="text"
              value={customChannelMechanics}
              onChange={(e) => setCustomChannelMechanics(e.target.value)}
              placeholder="Role mechanics or framing requirements"
              className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
              >
                Add &amp; select
              </button>
              <button
                type="button"
                onClick={() => setShowCustomChannelForm(null)}
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-300 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Primary Stage 1 CTA */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-stone-500 dark:text-zinc-400">
          {stageState.directionCompiledAt
            ? 'Recompiling direction updates Stage 2 while keeping approved approaches and downstream dossiers intact until you update them.'
            : 'Next: compile the canonical Source Campaign Thesis and Creative Approach Variations.'}
        </p>
        <button
          type="button"
          onClick={onCompileDirection}
          disabled={!canCompileDirection}
          className="h-12 px-6 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white disabled:opacity-40 text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <span>
            {stageState.directionCompiledAt ? 'Recompile direction' : 'Compile direction'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
