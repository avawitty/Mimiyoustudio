import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  Download,
  FileJson,
  MessageSquare,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  AestheticDossierRecord,
  DossierPortraitOption,
  DossierPortraitSource,
  LinguisticSignatureRecord,
  UserProfile,
  ZineMetadata,
} from '../types';
import type { TierDisplayMeta } from '../utils/founderAndTierDiscernment';
import { DialecticEvolutionChart } from './DialecticEvolutionChart';

export interface DossierBentoDashboardProps {
  dossier: AestheticDossierRecord;
  snapshots?: AestheticDossierRecord[];
  zines?: ZineMetadata[];
  lexiconCounts?: { researched: number; adopted: number };
  savedSlipsCounts?: { total: number; yellow: number; pink: number; white: number };
  profile: UserProfile | null;
  tierMeta: TierDisplayMeta;
  linguisticSignature: LinguisticSignatureRecord;
  activePortraitOption: DossierPortraitOption;
  onSelectPortraitSource: (source: DossierPortraitSource) => void;
  onUpdateCoordinate: (
    coord: 'contrast' | 'tension' | 'theatricality' | 'warmth',
    value: number
  ) => void;
  onUpdateDialecticBalance: (id: string, balance: number) => void;
  onNavigateTab: (
    tab:
      | 'bento'
      | 'audit'
      | 'formal'
      | 'atmospheric'
      | 'cultural'
      | 'symbolic'
      | 'dialectics'
      | 'boundaries'
      | 'provenance'
      | 'idiolect'
      | 'jsonld'
      | 'lexicon'
      | 'slips'
  ) => void;
  onOpenJsonLdModal: () => void;
  onExportJsonLd: () => void;
  onApplyToStudio?: (directiveBlock: string) => void;
  onExploreInScry?: (seed: string) => void;
  onOpenTailor?: () => void;
  onOpenFoundry?: () => void;
  onOpenLoom?: () => void;
}

const GROUNDING_LABELS: Record<'declared' | 'corroborated' | 'inferred', string> = {
  declared: 'Declared',
  corroborated: 'Corroborated',
  inferred: 'Inferred',
};

const ORIGIN_LABELS: Record<'account' | 'idiolect' | 'jsonld', string> = {
  account: 'Account',
  idiolect: 'Idiolect',
  jsonld: 'JSON-LD',
};

export const DossierBentoDashboard: React.FC<DossierBentoDashboardProps> = ({
  dossier,
  snapshots = [],
  zines = [],
  lexiconCounts,
  savedSlipsCounts,
  profile,
  tierMeta,
  linguisticSignature,
  activePortraitOption,
  onSelectPortraitSource,
  onUpdateCoordinate,
  onUpdateDialecticBalance,
  onNavigateTab,
  onOpenJsonLdModal,
  onExportJsonLd,
  onApplyToStudio,
  onExploreInScry,
  onOpenTailor,
  onOpenFoundry,
  onOpenLoom,
}) => {
  const [selectedSynthesisIndex, setSelectedSynthesisIndex] = useState(0);
  const [inferenceFilter, setInferenceFilter] = useState<'all' | 'account' | 'idiolect' | 'jsonld'>(
    'all'
  );

  const identity = dossier.identitySummary;
  const syntheses = dossier.idiomaticSyntheses || [];
  const inferences = dossier.emergentInferences || [];
  const jsonLdSources = dossier.jsonLdSources || [];
  const chamberCounts = dossier.accountAudit?.chamberCounts || {};
  const currentBuild = dossier.currentBuildSnapshot;

  const safeSynIndex = syntheses.length > 0 ? Math.min(selectedSynthesisIndex, syntheses.length - 1) : 0;
  const activeSynthesis = syntheses[safeSynIndex] || null;

  // Match an editable dialectic if one backs the active synthesis
  const matchingDialectic = useMemo(() => {
    if (!activeSynthesis) return null;
    return (
      dossier.dialectics.find(
        (d) =>
          d.poleA.toLowerCase() === activeSynthesis.poleA.toLowerCase() &&
          d.poleB.toLowerCase() === activeSynthesis.poleB.toLowerCase()
      ) || null
    );
  }, [activeSynthesis, dossier.dialectics]);

  const filteredInferences = useMemo(() => {
    if (inferenceFilter === 'all') return inferences;
    return inferences.filter((inf) => inf.sourceOrigin === inferenceFilter);
  }, [inferences, inferenceFilter]);

  const jsonLdInferenceCount = useMemo(
    () => inferences.filter((inf) => inf.sourceOrigin === 'jsonld').length,
    [inferences]
  );

  const topApprovedObservation = useMemo(
    () =>
      (linguisticSignature.observations || []).find((o) => o.userApproved !== false) ||
      linguisticSignature.observations?.[0] ||
      null,
    [linguisticSignature.observations]
  );

  const metrics = linguisticSignature.metrics;

  return (
    <section
      data-testid="dossier-bento-dashboard"
      aria-label="Account Dossier Bento Dashboard"
      className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-stretch"
    >
      {/* ===================================================================== */}
      {/* TILE 01 · SOVEREIGN IDENTITY & LIVING PORTRAIT (4 cols)               */}
      {/* ===================================================================== */}
      <article className="md:col-span-5 lg:col-span-4 rounded-2xl border border-nous-border bg-nous-surface p-5 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
              Sovereign Identity
            </h2>
            <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 font-medium whitespace-nowrap">
              {tierMeta.shortLabel}
            </span>
          </div>

          {/* Portrait + Primary Identity Header */}
          <div className="flex items-start gap-4">
            <div className="w-20 h-24 rounded-xl overflow-hidden border border-nous-border bg-nous-base shrink-0">
              {dossier.portraitUrl ? (
                <img
                  src={dossier.portraitUrl}
                  alt={activePortraitOption.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-serif italic text-lg text-nous-subtle">
                  {(identity?.handle || 'M').slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-serif italic text-2xl text-nous-text leading-tight truncate">
                {identity?.displayName || profile?.displayName || `@${profile?.handle || 'curator'}`}
              </h3>
              <div className="font-mono text-[11px] text-nous-subtle truncate">
                @{identity?.handle || profile?.handle || 'subject'}
                {identity?.email ? ` · ${identity.email}` : ''}
              </div>
              {identity?.celestialSummary && (
                <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 truncate pt-0.5">
                  {identity.celestialSummary}
                </div>
              )}
              {dossier.availablePortraits && dossier.availablePortraits.length > 1 && (
                <div className="flex flex-wrap items-center gap-1 pt-1.5">
                  {dossier.availablePortraits.map((opt) => {
                    const active = opt.source === activePortraitOption.source;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSelectPortraitSource(opt.source)}
                        className={`px-2 py-0.5 rounded-md font-mono text-[9px] transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#109E6C] text-white font-semibold'
                            : 'text-nous-subtle hover:text-nous-text hover:bg-nous-panel'
                        }`}
                      >
                        {opt.source === 'identity_vault'
                          ? 'Vault'
                          : opt.source === 'profile_photo'
                          ? 'Photo'
                          : opt.source === 'latest_zine'
                          ? 'Zine'
                          : 'Seal'}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Calibration Triad (real UserProfile fields) */}
          <dl className="grid grid-cols-3 gap-2 pt-3 border-t border-nous-border/70">
            <div>
              <dt className="font-mono text-[9.5px] text-nous-subtle">Mode</dt>
              <dd className="font-serif italic text-base text-nous-text capitalize mt-0.5 truncate">
                {identity?.processingMode || profile?.processingMode || 'Unset'}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[9.5px] text-nous-subtle">Season</dt>
              <dd className="font-serif italic text-base text-nous-text capitalize mt-0.5 truncate">
                {identity?.currentSeason || profile?.currentSeason || 'Unset'}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[9.5px] text-nous-subtle">Core Need</dt>
              <dd className="font-serif italic text-base text-nous-text capitalize mt-0.5 truncate">
                {identity?.coreNeed || profile?.coreNeed || 'Unset'}
              </dd>
            </div>
          </dl>

          {/* Declared Domains & Keywords (clean unboxed text with middot separators) */}
          {(identity?.knowsAbout.length || identity?.keywords.length || identity?.archetypes.length) ? (
            <div className="space-y-2.5 pt-3 border-t border-nous-border/70 text-xs">
              {identity?.archetypes.length ? (
                <div>
                  <span className="font-mono text-[9.5px] text-nous-subtle block">Archetypes</span>
                  <p className="text-nous-text mt-0.5 leading-relaxed">
                    {identity.archetypes.slice(0, 4).join(' · ')}
                  </p>
                </div>
              ) : null}
              {identity?.knowsAbout.length ? (
                <div>
                  <span className="font-mono text-[9.5px] text-nous-subtle block">Domains</span>
                  <p className="text-nous-text mt-0.5 leading-relaxed">
                    {identity.knowsAbout.slice(0, 5).join(' · ')}
                  </p>
                </div>
              ) : null}
              {identity?.keywords.length ? (
                <div>
                  <span className="font-mono text-[9.5px] text-nous-subtle block">Active Signals</span>
                  <p className="text-nous-subtle mt-0.5 leading-relaxed">
                    {identity.keywords.slice(0, 6).join(' · ')}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between gap-2 text-xs">
          <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
            Coverage {dossier.accountAudit?.coverageScore ?? 0}% ·{' '}
            {dossier.accountAudit?.totalArtifactsAnalyzed ?? 0} artifacts
          </span>
          {onOpenTailor && (
            <button
              type="button"
              onClick={onOpenTailor}
              className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Tailor</span>
              <ArrowUpRight size={11} />
            </button>
          )}
        </div>
      </article>

      {/* ===================================================================== */}
      {/* TILE 02 · IDIOMATIC DIALECTICAL SYNTHESIS HERO (8 cols)               */}
      {/* ===================================================================== */}
      <article
        data-testid="bento-idiomatic-synthesis-tile"
        className="md:col-span-7 lg:col-span-8 rounded-2xl border border-nous-border bg-nous-surface p-5 sm:p-6 flex flex-col justify-between gap-5"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <div>
              <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
                Idiomatic Dialectical Synthesis
              </h2>
              <p className="text-[11.5px] text-nous-subtle mt-0.5">
                Where competing aesthetic tensions resolve into your personal idiom and structural syntax.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                {syntheses.length} {syntheses.length === 1 ? 'axis' : 'axes'}
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('dialectics')}
                className="px-2.5 py-1 rounded-lg border border-nous-border text-nous-text hover:border-[#109E6C] font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap"
              >
                Edit Dialectics
              </button>
            </div>
          </div>

          {activeSynthesis ? (
            <div className="space-y-4">
              {/* Interactive Axis Selector */}
              {syntheses.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Select Idiomatic Dialectical Synthesis"
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {syntheses.map((syn, idx) => {
                    const active = idx === safeSynIndex;
                    return (
                      <button
                        key={syn.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedSynthesisIndex(idx)}
                        className={`px-3 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#109E6C] text-white font-semibold'
                            : 'bg-nous-panel text-nous-subtle hover:text-nous-text'
                        }`}
                      >
                        {syn.poleA} ⇄ {syn.poleB}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tension Balance Header & Rail */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-serif italic text-xl sm:text-2xl text-nous-text">
                    {activeSynthesis.poleA}
                  </span>
                  <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 tabular-nums shrink-0">
                    {100 - activeSynthesis.balance}% / {activeSynthesis.balance}%
                  </span>
                  <span className="font-serif italic text-xl sm:text-2xl text-nous-text text-right">
                    {activeSynthesis.poleB}
                  </span>
                </div>

                {matchingDialectic ? (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    aria-label={`Balance between ${activeSynthesis.poleA} and ${activeSynthesis.poleB}`}
                    value={matchingDialectic.balance}
                    onChange={(e) =>
                      onUpdateDialecticBalance(matchingDialectic.id, Number(e.target.value))
                    }
                    className="w-full accent-[#109E6C] cursor-pointer"
                  />
                ) : (
                  <div className="h-1.5 w-full rounded-full bg-nous-panel overflow-hidden relative">
                    <div
                      className="h-full bg-[#109E6C] rounded-full transition-all duration-200"
                      style={{ width: `${activeSynthesis.balance}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Synthesized Prose & Idiom Cue */}
              <div className="pt-3 border-t border-nous-border/60 space-y-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-nous-subtle">
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                    {GROUNDING_LABELS[activeSynthesis.grounding]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{ORIGIN_LABELS[activeSynthesis.sourceOrigin]}</span>
                  <span aria-hidden="true">·</span>
                  <span>Emergent Resolution</span>
                </div>

                <p
                  data-testid="active-idiomatic-synthesis-text"
                  className="font-serif italic text-lg sm:text-[21px] text-nous-text leading-relaxed"
                >
                  “{activeSynthesis.synthesis}”
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  <div className="space-y-0.5">
                    <span className="font-mono text-[9.5px] text-nous-subtle block">
                      Idiom Signature
                    </span>
                    <p className="text-nous-text leading-snug">{activeSynthesis.idiomSignature}</p>
                  </div>
                  <div className="space-y-0.5">
                    <span className="font-mono text-[9.5px] text-nous-subtle block">
                      Grounded Evidence
                    </span>
                    <p className="text-nous-subtle leading-snug">
                      {activeSynthesis.evidenceSources.join(' · ')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center space-y-3">
              <p className="font-serif italic text-lg text-nous-subtle">
                No dialectical syntheses recorded yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('dialectics')}
                className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-semibold cursor-pointer"
              >
                Define First Dialectic
              </button>
            </div>
          )}
        </div>

        {/* Footer Actions for Active Synthesis */}
        {activeSynthesis && (
          <div className="pt-3 border-t border-nous-border/70 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-nous-subtle">
              Axis {safeSynIndex + 1} of {syntheses.length} · Synced with Studio & Idiolect
            </span>
            <div className="flex items-center gap-2">
              {onExploreInScry && (
                <button
                  type="button"
                  onClick={() =>
                    onExploreInScry(`${activeSynthesis.poleA} and ${activeSynthesis.poleB}`)
                  }
                  className="px-3 py-1.5 rounded-lg border border-nous-border text-nous-text hover:border-nous-text font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass size={12} />
                  <span>Explore in Scry</span>
                </button>
              )}
              {onApplyToStudio && (
                <button
                  type="button"
                  onClick={() =>
                    onApplyToStudio(
                      `[IDIOMATIC DIALECTICAL SYNTHESIS: ${activeSynthesis.poleA} ⇄ ${activeSynthesis.poleB} (${activeSynthesis.balance}%)]\n${activeSynthesis.synthesis}\nIdiom signature: ${activeSynthesis.idiomSignature}`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles size={12} />
                  <span>Send to Studio</span>
                </button>
              )}
            </div>
          </div>
        )}
      </article>

      {/* ===================================================================== */}
      {/* TILE 02B · CURRENT ATELIER ARCHITECTURE (12 cols)                     */}
      {/* Live signals from Tailor V2 Aura & Brand Likeness, Foundry, and Loom  */}
      {/* ===================================================================== */}
      {currentBuild && (
        <article
          data-testid="bento-current-build-tile"
          className="md:col-span-12 rounded-2xl border border-nous-border bg-nous-surface p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-nous-border/70 pb-3">
            <div>
              <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
                Current Atelier Architecture
              </h2>
              <p className="text-[11.5px] text-nous-subtle mt-0.5">
                Live configuration across Tailor V2 Aesthetic Aura &amp; Brand Likeness, Custom Chromatic Themes, The Foundry plate identity, and The Loom.
              </p>
            </div>
            <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
              Synced {new Date(currentBuild.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-0 lg:divide-x lg:divide-nous-border/70">
            {/* Column 1: Tailor V2 Aura, Axis 10 Brand Likeness & Chromatic Themes */}
            <div className="lg:pr-6 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                    01 · Tailor V2 &amp; Brand Likeness
                  </span>
                  {onOpenTailor && (
                    <button
                      type="button"
                      onClick={onOpenTailor}
                      className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Open Tailor</span>
                      <ArrowUpRight size={11} />
                    </button>
                  )}
                </div>

                {currentBuild.tailorV2 || currentBuild.brandLikeness ? (
                  <div className="space-y-2.5 text-xs">
                    {currentBuild.tailorV2?.auraAmbientIdentity && (
                      <div>
                        <span className="font-mono text-[9.5px] text-nous-subtle block">
                          Aesthetic Aura
                        </span>
                        <p className="text-nous-text leading-relaxed mt-0.5 line-clamp-2">
                          {currentBuild.tailorV2.auraAmbientIdentity}
                        </p>
                      </div>
                    )}
                    {currentBuild.brandLikeness && (
                      <div className="pt-2 border-t border-nous-border/50">
                        <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] text-nous-subtle">
                          <span>Axis 10 House Thesis</span>
                          <span className={currentBuild.brandLikeness.conditioningEnabled ? 'text-[#0D7A53] dark:text-emerald-300' : ''}>
                            {currentBuild.brandLikeness.conditioningEnabled ? 'Conditioning On' : 'Saved'}
                          </span>
                        </div>
                        <p className="text-nous-text font-medium mt-0.5">
                          {currentBuild.brandLikeness.houseName || 'House Identity'}
                        </p>
                        {(currentBuild.brandLikeness.houseThesis ||
                          currentBuild.brandLikeness.culturalPositioning ||
                          currentBuild.brandLikeness.sensoryLanguage) && (
                          <p className="text-nous-subtle leading-snug mt-0.5 line-clamp-2">
                            {currentBuild.brandLikeness.houseThesis ||
                              currentBuild.brandLikeness.culturalPositioning ||
                              currentBuild.brandLikeness.sensoryLanguage}
                          </p>
                        )}
                      </div>
                    )}
                    {(currentBuild.tailorV2?.sensoryLanguage ||
                      currentBuild.tailorV2?.perceptualGrammar ||
                      currentBuild.tailorV2?.narrativeIntelligence) && (
                      <div className="font-mono text-[10px] text-nous-subtle pt-1">
                        {[
                          currentBuild.tailorV2.sensoryLanguage ? 'Sensory' : null,
                          currentBuild.tailorV2.perceptualGrammar ? 'Perceptual' : null,
                          currentBuild.tailorV2.narrativeIntelligence ? 'Narrative' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        grammar configured
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-nous-subtle leading-relaxed">
                    No Tailor V2 Aesthetic Aura or Axis 10 House Thesis recorded yet. Formulate your personal aura via Commencer or configure Axis 10 Brand Likeness in The Tailor.
                  </p>
                )}

                {currentBuild.chromaticThemes.length > 0 && (
                  <div className="pt-2.5 border-t border-nous-border/50 space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[9.5px] text-nous-subtle">
                      <span>Axis 02 Chromatic Themes</span>
                      <span className="tabular-nums">{currentBuild.chromaticThemes.length} saved</span>
                    </div>
                    <div className="space-y-1.5">
                      {currentBuild.chromaticThemes.slice(0, 2).map((theme) => (
                        <div key={theme.id} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-nous-text">
                            {theme.name}
                            {theme.isActive ? ' · Active' : ''}
                          </span>
                          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                            {theme.swatches.slice(0, 4).map((hex, i) => (
                              <span
                                key={`${theme.id}-${i}`}
                                className="w-3 h-3 rounded-[3px] border border-nous-border/70"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-nous-border/50 font-mono text-[10px] text-nous-subtle tabular-nums">
                {currentBuild.tailorV2
                  ? `${currentBuild.tailorV2.statementsCount} statements · ${currentBuild.tailorV2.creativeLawsCount} creative laws`
                  : `${currentBuild.chromaticThemes.length} custom chromatic themes`}
              </div>
            </div>

            {/* Column 2: The Foundry · Grounded Plate Identity */}
            <div className="lg:px-6 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                    02 · The Foundry Plate Identity
                  </span>
                  {onOpenFoundry && (
                    <button
                      type="button"
                      data-testid="bento-open-foundry-btn"
                      onClick={onOpenFoundry}
                      className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Open Foundry</span>
                      <ArrowUpRight size={11} />
                    </button>
                  )}
                </div>

                {currentBuild.foundry ? (
                  <div className="flex items-start gap-3.5">
                    {currentBuild.foundry.previewSvgUri && (
                      <div className="w-[78px] shrink-0 aspect-[4/5] rounded-lg overflow-hidden border border-nous-border/60 bg-[#EAE4DB] dark:bg-[#191816] p-1">
                        <img
                          src={currentBuild.foundry.previewSvgUri}
                          alt={`Active Foundry plate identity: ${currentBuild.foundry.activePresetName}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                      <div className="font-serif text-base text-nous-text leading-snug truncate">
                        {currentBuild.foundry.activePresetName}
                      </div>
                      <div className="font-mono text-[10px] text-nous-subtle capitalize">
                        {currentBuild.foundry.archetype} ·{' '}
                        {currentBuild.foundry.surfaceTreatment.replace(/_/g, ' ')}
                      </div>
                      <div className="font-mono text-[10px] text-nous-subtle capitalize">
                        Type: {currentBuild.foundry.typographyStyle.replace(/_/g, ' ')}
                      </div>
                      {currentBuild.foundry.houseName && (
                        <div className="text-[11px] text-nous-text truncate">
                          Imprint: {currentBuild.foundry.houseName}
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 pt-1 font-mono text-[9.5px] text-nous-subtle">
                        {[
                          currentBuild.foundry.backgroundHex,
                          currentBuild.foundry.inkHex,
                          currentBuild.foundry.accentHex,
                        ].map((hex, idx) => (
                          <span key={`foundry-sw-${idx}`} className="inline-flex items-center gap-1">
                            <span
                              className="w-2.5 h-2.5 rounded-[2px] border border-nous-border/70 inline-block"
                              style={{ backgroundColor: hex }}
                            />
                            <span>{hex}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-nous-subtle leading-relaxed">
                    Configure grounded stand-in plate typography, imprints, and surface stock in The Foundry.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-nous-border/50 font-mono text-[10px] text-nous-subtle tabular-nums flex items-center justify-between gap-2">
                <span>
                  {currentBuild.foundry
                    ? `${currentBuild.foundry.presetCount} presets · ${currentBuild.foundry.customMotifCount} custom motifs`
                    : 'No presets loaded'}
                </span>
                <span>
                  {currentBuild.foundry?.isCustomized ? 'Customized' : 'Starter Default'}
                </span>
              </div>
            </div>

            {/* Column 3: The Loom · Brand Doctrines & Campaigns */}
            <div className="lg:pl-6 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                    03 · The Loom Strategy
                  </span>
                  {onOpenLoom && (
                    <button
                      type="button"
                      data-testid="bento-open-loom-btn"
                      onClick={onOpenLoom}
                      className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline inline-flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Open Loom</span>
                      <ArrowUpRight size={11} />
                    </button>
                  )}
                </div>

                {currentBuild.loom?.hasUserAuthoredRecords ? (
                  <div className="space-y-2.5 text-xs">
                    {currentBuild.loom.activeDoctrineName && (
                      <div>
                        <span className="font-mono text-[9.5px] text-nous-subtle block">
                          Active Brand Doctrine
                        </span>
                        <p className="text-nous-text font-medium mt-0.5">
                          {currentBuild.loom.activeDoctrineName}
                        </p>
                        {currentBuild.loom.activeDoctrineThesis && (
                          <p className="text-nous-subtle leading-snug mt-0.5 line-clamp-2">
                            {currentBuild.loom.activeDoctrineThesis}
                          </p>
                        )}
                      </div>
                    )}
                    {currentBuild.loom.latestCampaignTitle && (
                      <div className="pt-2 border-t border-nous-border/50">
                        <span className="font-mono text-[9.5px] text-nous-subtle block">
                          Latest Campaign Brief
                        </span>
                        <p className="text-nous-text font-medium mt-0.5">
                          {currentBuild.loom.latestCampaignTitle}
                        </p>
                        {currentBuild.loom.latestCampaignStatus && (
                          <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 capitalize">
                            Status: {currentBuild.loom.latestCampaignStatus}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-nous-subtle leading-relaxed">
                    No saved Loom Brand Doctrines or campaigns on this account yet. Author a campaign brief in The Loom to pull specs directly into Studio editions.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-nous-border/50 font-mono text-[10px] text-nous-subtle tabular-nums flex items-center justify-between gap-2">
                <span>
                  {currentBuild.loom?.doctrineCount || 0} doctrines · {currentBuild.loom?.campaignCount || 0} campaigns
                </span>
                <span>{currentBuild.loom?.deliverableCount || 0} deliverables</span>
              </div>
            </div>
          </div>
        </article>
      )}

      {/* ===================================================================== */}
      {/* TILE 03 · EMERGENT INSIGHTS & INFERENCES (7 cols)                     */}
      {/* ===================================================================== */}
      <article
        data-testid="bento-inferences-tile"
        className="md:col-span-7 rounded-2xl border border-nous-border bg-nous-surface p-5 flex flex-col justify-between gap-4"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <div>
              <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
                Emergent Insights & Inferences
              </h2>
              <p className="text-[11.5px] text-nous-subtle mt-0.5">
                Transparent inferences derived from your profile, zines, stylometry, and imported JSON-LD graphs.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter insights by origin"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-nous-panel"
            >
              {(
                [
                  { id: 'all', label: `All (${inferences.length})` },
                  { id: 'account', label: 'Account' },
                  { id: 'idiolect', label: 'Idiolect' },
                  { id: 'jsonld', label: `JSON-LD (${jsonLdInferenceCount})` },
                ] as const
              ).map((tab) => {
                const active = inferenceFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInferenceFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-nous-surface text-nous-text font-semibold shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredInferences.length > 0 ? (
            <div className="divide-y divide-nous-border/60">
              {filteredInferences.slice(0, 6).map((inf) => (
                <div key={inf.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-nous-text">{inf.title}</h3>
                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-nous-subtle whitespace-nowrap">
                      <span className="capitalize">{inf.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#0D7A53] dark:text-emerald-300">
                        {GROUNDING_LABELS[inf.grounding]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ORIGIN_LABELS[inf.sourceOrigin]}</span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-[13px] text-nous-text/90 leading-relaxed">
                    {inf.insight}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="font-mono text-[10px] text-nous-subtle">
                      Inferred from: {inf.inferenceBasis}
                    </span>
                    {inf.directiveHint && onApplyToStudio && (
                      <button
                        type="button"
                        onClick={() => onApplyToStudio(`[DOSSIER INFERENCE]: ${inf.directiveHint}`)}
                        className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Apply Directive →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center space-y-3">
              <p className="text-xs text-nous-subtle">
                {inferenceFilter === 'jsonld'
                  ? 'No JSON-LD documents imported yet. Paste or upload your JSON-LD files to merge custom inferences and syntheses.'
                  : 'No inferences found for this filter.'}
              </p>
              {inferenceFilter === 'jsonld' && (
                <button
                  type="button"
                  onClick={onOpenJsonLdModal}
                  className="px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[10px] font-semibold cursor-pointer"
                >
                  Import JSON-LD
                </button>
              )}
            </div>
          )}
        </div>
      </article>

      {/* ===================================================================== */}
      {/* TILE 04 · IDIOLECT & STYLOMETRIC CADENCE (5 cols)                     */}
      {/* ===================================================================== */}
      <article className="md:col-span-5 rounded-2xl border border-nous-border bg-nous-surface p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
              Idiolect & Cadence
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('idiolect')}
              className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Full Lab</span>
              <ArrowUpRight size={11} />
            </button>
          </div>

          {/* 4-Metric Stylometry Grid (Tabular Numerals) */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div className="border-b border-nous-border/50 pb-2">
              <dt className="font-mono text-[9.5px] text-nous-subtle">Lexical Diversity (TTR)</dt>
              <dd className="font-mono text-xl font-semibold text-nous-text tabular-nums mt-0.5">
                {((metrics?.typeTokenRatio || 0) * 100).toFixed(0)}%
              </dd>
            </div>
            <div className="border-b border-nous-border/50 pb-2">
              <dt className="font-mono text-[9.5px] text-nous-subtle">Avg Sentence Length</dt>
              <dd className="font-mono text-xl font-semibold text-nous-text tabular-nums mt-0.5">
                {(metrics?.averageSentenceLength || 0).toFixed(1)}w
              </dd>
            </div>
            <div className="border-b border-nous-border/50 pb-2">
              <dt className="font-mono text-[9.5px] text-nous-subtle">Subordination Index</dt>
              <dd className="font-mono text-xl font-semibold text-nous-text tabular-nums mt-0.5">
                {((metrics?.subordinationIndex || 0) * 100).toFixed(0)}%
              </dd>
            </div>
            <div className="border-b border-nous-border/50 pb-2">
              <dt className="font-mono text-[9.5px] text-nous-subtle">Consented Corpus</dt>
              <dd className="font-mono text-xl font-semibold text-nous-text tabular-nums mt-0.5">
                {metrics?.totalTokens || 0}{' '}
                <span className="text-[10px] font-normal text-nous-subtle">tokens</span>
              </dd>
            </div>
          </dl>

          {/* Top Idiolect Observation */}
          {topApprovedObservation ? (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] text-nous-subtle">
                <MessageSquare size={11} className="text-[#0D7A53]" />
                <span>Dominant Observation</span>
                <span aria-hidden="true">·</span>
                <span className="capitalize">{topApprovedObservation.category}</span>
              </div>
              <p className="text-xs font-medium text-nous-text">{topApprovedObservation.claim}</p>
              <p className="text-xs text-nous-subtle leading-relaxed">
                {topApprovedObservation.explanation}
              </p>
            </div>
          ) : (
            <p className="text-xs text-nous-subtle leading-relaxed">
              Add writing or voice samples in the Idiolect tab to calibrate deterministic stylometry and linguistic observations.
            </p>
          )}

          {linguisticSignature.semanticClusters.length > 0 && (
            <div className="pt-2 border-t border-nous-border/60">
              <span className="font-mono text-[9.5px] text-nous-subtle block">
                Semantic Clusters
              </span>
              <p className="text-xs text-nous-text mt-0.5">
                {linguisticSignature.semanticClusters
                  .slice(0, 4)
                  .map((c) => c.theme)
                  .join(' · ')}
              </p>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between font-mono text-[10px] text-nous-subtle tabular-nums">
          <span>{linguisticSignature.corpus.sampleCount} samples</span>
          <span>
            Dashes {(metrics?.punctuationCadence?.dashesPer1k || 0).toFixed(1)}/1k · Colons{' '}
            {(metrics?.punctuationCadence?.colonsPer1k || 0).toFixed(1)}/1k
          </span>
        </div>
      </article>

      {/* ===================================================================== */}
      {/* TILE 05 · TAILOR COORDINATES & CHROMATIC DNA (4 cols)                 */}
      {/* ===================================================================== */}
      <article className="md:col-span-4 rounded-2xl border border-nous-border bg-nous-surface p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
              Tailor Coordinates & Palette
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('formal')}
              className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
            >
              Formal Spec
            </button>
          </div>

          <div className="space-y-3">
            {(
              [
                { key: 'contrast', label: 'Restraint', value: dossier.dimensions.formal.contrast },
                {
                  key: 'tension',
                  label: 'Chiaroscuro',
                  value: dossier.dimensions.atmospheric.tension,
                },
                { key: 'warmth', label: 'Granularity', value: dossier.dimensions.formal.warmth },
                {
                  key: 'theatricality',
                  label: 'Temporal Drift',
                  value: dossier.dimensions.atmospheric.theatricality,
                },
              ] as const
            ).map((axis) => (
              <div key={axis.key} className="space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-nous-text">{axis.label}</span>
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold tabular-nums">
                    {axis.value}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  aria-label={axis.label}
                  value={axis.value}
                  onChange={(e) => onUpdateCoordinate(axis.key, Number(e.target.value))}
                  className="w-full accent-[#109E6C] cursor-pointer"
                />
              </div>
            ))}
          </div>

          {/* Chromatic Swatch Bar */}
          <div className="space-y-1.5 pt-2 border-t border-nous-border/60">
            <span className="font-mono text-[9.5px] text-nous-subtle block">Chromatic Register</span>
            <div className="flex items-center gap-1.5 h-7">
              {dossier.dimensions.formal.palette.slice(0, 6).map((swatch) => (
                <div
                  key={`${swatch.hex}-${swatch.name}`}
                  title={`${swatch.name} (${swatch.hex}) — ${swatch.role}`}
                  className="flex-1 h-full rounded-md border border-nous-border/80"
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
            </div>
            <p className="font-mono text-[10px] text-nous-subtle truncate">
              {dossier.dimensions.formal.palette
                .slice(0, 4)
                .map((p) => p.name)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between text-[10px] font-mono text-nous-subtle">
          <span className="capitalize">
            Temp: {dossier.dimensions.atmospheric.temperature}
          </span>
          <span className="flex items-center gap-1">
            <Sliders size={11} className="text-[#109E6C]" />
            Live Sync
          </span>
        </div>
      </article>

      {/* ===================================================================== */}
      {/* TILE 06 · LINEAGES, MOTIFS & BOUNDARIES (4 cols)                      */}
      {/* ===================================================================== */}
      <article className="md:col-span-4 rounded-2xl border border-nous-border bg-nous-surface p-5 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
              Lineages, Motifs & Guardrails
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('boundaries')}
              className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] text-nous-subtle">Cultural Lineages</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('cultural')}
                  className="font-mono text-[9.5px] text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  {dossier.dimensions.cultural.lineages.length} total →
                </button>
              </div>
              <p className="text-nous-text mt-1 leading-relaxed">
                {dossier.dimensions.cultural.lineages
                  .slice(0, 4)
                  .map((l) => l.name)
                  .join(' · ') || 'None declared'}
              </p>
            </div>

            <div className="pt-2.5 border-t border-nous-border/60">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] text-nous-subtle">Symbolic Motifs</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('symbolic')}
                  className="font-mono text-[9.5px] text-nous-subtle hover:text-nous-text cursor-pointer"
                >
                  {dossier.dimensions.symbolic.motifs.length} total →
                </button>
              </div>
              <p className="text-nous-text mt-1 leading-relaxed">
                {dossier.dimensions.symbolic.motifs
                  .slice(0, 4)
                  .map((m) => m.motif)
                  .join(' · ') || 'None declared'}
              </p>
            </div>

            <div className="pt-2.5 border-t border-nous-border/60">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] text-nous-subtle">
                  Not-Me & Strict Exclusions
                </span>
                <span className="font-mono text-[9.5px] text-nous-subtle tabular-nums">
                  {dossier.boundaries.length} rules
                </span>
              </div>
              <ul className="mt-1 space-y-1 text-nous-subtle">
                {dossier.boundaries.slice(0, 3).map((b) => (
                  <li key={b.id} className="truncate">
                    — {b.rule}
                  </li>
                ))}
                {dossier.boundaries.length === 0 && (
                  <li className="italic">No exclusions recorded yet.</li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-nous-border/70 font-mono text-[10px] text-nous-subtle truncate">
          {identity?.topMaterials.length
            ? `Materials: ${identity.topMaterials.slice(0, 3).join(' · ')}`
            : `Textures: ${dossier.dimensions.formal.textures.slice(0, 2).join(' · ')}`}
        </div>
      </article>

      {/* ===================================================================== */}
      {/* TILE 07 · JSON-LD SEMANTIC GRAPH & ACCOUNT EVIDENCE (4 cols)          */}
      {/* ===================================================================== */}
      <article
        data-testid="bento-jsonld-tile"
        className="md:col-span-4 rounded-2xl border border-nous-border bg-nous-surface p-5 flex flex-col justify-between gap-4"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-nous-border/70 pb-3">
            <div className="flex items-center gap-1.5">
              <FileJson size={13} className="text-[#0D7A53]" />
              <h2 className="text-xs font-medium tracking-wide text-nous-subtle">
                JSON-LD & Evidence Footprint
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('jsonld')}
              className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer"
            >
              Inspect
            </button>
          </div>

          {/* Connected JSON-LD Sources */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between font-mono text-[9.5px] text-nous-subtle">
              <span>Imported JSON-LD Graphs</span>
              <span className="tabular-nums font-semibold text-nous-text">
                {jsonLdSources.length}
              </span>
            </div>
            {jsonLdSources.length > 0 ? (
              <ul className="space-y-1.5 text-xs">
                {jsonLdSources.slice(0, 3).map((src) => (
                  <li
                    key={src.id}
                    className="flex items-baseline justify-between gap-2 text-nous-text"
                  >
                    <span className="truncate font-medium">{src.label}</span>
                    <span className="font-mono text-[9.5px] text-nous-subtle shrink-0 tabular-nums">
                      {src.nodeCount} nodes
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-nous-subtle leading-relaxed">
                Import your own <span className="font-mono">.jsonld</span> files to feed declared identity graphs, insights, and idiomatic dialectical syntheses directly into this dashboard.
              </p>
            )}
          </div>

          {/* Account Chamber Footprint Table */}
          <div className="pt-3 border-t border-nous-border/60 space-y-1.5">
            <span className="font-mono text-[9.5px] text-nous-subtle block">
              Live Account Chambers
            </span>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px]">
              {Object.entries(chamberCounts).map(([chamber, count]) => (
                <div key={chamber} className="flex items-center justify-between gap-1">
                  <dt className="text-nous-subtle truncate">{chamber}</dt>
                  <dd className="text-nous-text font-semibold tabular-nums">{count}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* JSON-LD Action Pair */}
        <div className="pt-3 border-t border-nous-border/70 flex items-center gap-2">
          <button
            type="button"
            data-testid="bento-import-jsonld-btn"
            onClick={onOpenJsonLdModal}
            className="flex-1 py-2 px-3 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload size={12} />
            <span>Import JSON-LD</span>
          </button>
          <button
            type="button"
            data-testid="bento-export-jsonld-btn"
            onClick={onExportJsonLd}
            className="py-2 px-3 rounded-xl border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download size={12} />
            <span>Export</span>
          </button>
        </div>

        {lexiconCounts && (
          <div className="pt-2.5 border-t border-nous-border/60 flex items-center justify-between text-[10.5px] font-mono">
            <span className="text-nous-subtle tabular-nums">
              Lexicon: {lexiconCounts.researched} researched · {lexiconCounts.adopted} ratified
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('lexicon')}
              className="text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer whitespace-nowrap"
            >
              Open Lexicon →
            </button>
          </div>
        )}

        {savedSlipsCounts && (
          <div className="pt-2.5 border-t border-nous-border/60 flex items-center justify-between gap-2 text-[10.5px] font-mono">
            <span className="text-nous-subtle tabular-nums truncate">
              Slips: {savedSlipsCounts.yellow}Y · {savedSlipsCounts.pink}P · {savedSlipsCounts.white}W ({savedSlipsCounts.total} saved)
            </span>
            <button
              type="button"
              data-testid="bento-open-saved-slips-btn"
              onClick={() => onNavigateTab('slips')}
              className="text-[#0D7A53] dark:text-emerald-300 hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              Saved Slips →
            </button>
          </div>
        )}
      </article>

      {/* TILE 08: Full-Width D3.js Evolution of Idiomatic Dialectical Synthesis */}
      <div className="md:col-span-12">
        <DialecticEvolutionChart
          dossier={dossier}
          snapshots={snapshots}
          linguisticSignature={linguisticSignature}
          zines={zines}
          onExploreInScry={onExploreInScry}
          onApplyToStudio={onApplyToStudio}
        />
      </div>
    </section>
  );
};
