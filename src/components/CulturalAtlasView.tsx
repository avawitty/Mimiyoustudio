import React, { useEffect, useState } from 'react';
import {
  CulturalAtlasData,
  CulturalClusterSpec,
  EpistemicClaimLevel,
} from '../types';

interface CulturalAtlasViewProps {
  atlas: CulturalAtlasData;
  className?: string;
  onSelectCluster?: (cluster: CulturalClusterSpec) => void;
}

const EPISTEMIC_BADGE_META: Record<
  EpistemicClaimLevel,
  { label: string; className: string }
> = {
  documented_fact: {
    label: 'Documented Fact',
    className: 'bg-emerald-950/10 text-emerald-800 border-emerald-700/30',
  },
  analytical_inference: {
    label: 'Analytical Inference',
    className: 'bg-amber-950/10 text-amber-900 border-amber-700/30',
  },
  speculative_interpretation: {
    label: 'Speculative Interpretation',
    className: 'bg-stone-900/10 text-stone-700 border-stone-500/30',
  },
};

export const CulturalAtlasView: React.FC<CulturalAtlasViewProps> = ({
  atlas,
  className = '',
  onSelectCluster,
}) => {
  const [selectedClusterId, setSelectedClusterId] = useState<string>(
    atlas.clusters[0]?.clusterId || 'cluster_01'
  );

  useEffect(() => {
    if (
      atlas.clusters.length > 0 &&
      !atlas.clusters.some((c) => c.clusterId === selectedClusterId)
    ) {
      setSelectedClusterId(atlas.clusters[0].clusterId);
    }
  }, [atlas.clusters, selectedClusterId]);

  const selectedCluster =
    atlas.clusters.find((c) => c.clusterId === selectedClusterId) ||
    atlas.clusters[0];

  const isLegacyFashionAtlas =
    !selectedCluster?.domainAnchorsLabel &&
    selectedCluster?.growthTrajectory === 'baseline_armor';

  const anchorsHeader =
    selectedCluster?.domainAnchorsLabel ||
    (isLegacyFashionAtlas ? 'Brand Anchors' : 'Domain & Institutional Anchors');
  const formalSignalsHeader =
    selectedCluster?.formalSignalsLabel ||
    (isLegacyFashionAtlas ? 'Beauty Codes' : 'Material & Formal Signals');
  const driversHeader =
    selectedCluster?.structuralDriversLabel ||
    (isLegacyFashionAtlas ? 'Audience Psychology' : 'Structural & Epistemic Drivers');

  const clusterStacks = (atlas.informationStacks || []).filter(
    (st) => st.clusterId === selectedCluster?.clusterId
  );

  const clusterRelationships = (atlas.relationships || []).filter(
    (rel) =>
      rel.fromClusterId === selectedCluster?.clusterId ||
      rel.toClusterId === selectedCluster?.clusterId
  );

  const primaryClock = atlas.aestheticClocks?.[0];
  const hasVerifiedExternal = atlas.provenanceMode === 'ai_grounded';

  return (
    <div
      className={`w-full bg-[#FAF8F5] text-[#171413] font-sans border-y border-[#E5E0D8] py-12 px-4 sm:px-8 ${className}`}
    >
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-10 pb-6 border-b border-[#E5E0D8]">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tracking-widest uppercase text-[#78716C] mb-2">
            <span>CHAMBER 03</span>
            <span aria-hidden="true">·</span>
            <span>CULTURAL & CONCEPTUAL ATLAS</span>
            <span aria-hidden="true">·</span>
            <span>{atlas.editionLabel || 'RESEARCH TAXONOMY'}</span>
          </div>
          <h2 className="text-3xl font-serif font-normal tracking-tight text-[#171413] mb-3">
            {atlas.title}
          </h2>
          <p className="text-sm text-[#57534E] max-w-3xl leading-relaxed">
            {atlas.scope}
          </p>

          {atlas.knowledgeDomains && atlas.knowledgeDomains.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#EAE4DC] flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[11px] font-mono">
              <span className="uppercase tracking-wider text-[#78716C]">
                Knowledge Domains:
              </span>
              <span className="text-[#292524]">
                {atlas.knowledgeDomains.join(' · ')}
              </span>
            </div>
          )}
        </div>

        {/* 2x2 Positioning Map Matrix */}
        <div className="mb-12 bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <h3 className="text-xs font-mono tracking-widest uppercase text-[#78716C]">
              {atlas.topologySubtitle ||
                `2×2 Conceptual Topology · ${atlas.clusters.length} Thematic Clusters`}
            </h3>
            <div className="text-[11px] font-mono text-[#78716C] space-x-3">
              <span>
                Y: {atlas.dimensions.yAxis.high} ↔ {atlas.dimensions.yAxis.low}
              </span>
              <span aria-hidden="true">|</span>
              <span>
                X: {atlas.dimensions.xAxis.high} ↔ {atlas.dimensions.xAxis.low}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {atlas.clusters.map((cluster) => {
              const isSelected = cluster.clusterId === selectedCluster?.clusterId;
              return (
                <button
                  key={cluster.clusterId}
                  type="button"
                  onClick={() => {
                    setSelectedClusterId(cluster.clusterId);
                    if (onSelectCluster) onSelectCluster(cluster);
                  }}
                  aria-pressed={isSelected}
                  className={`w-full text-left p-5 rounded-lg border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#171413] bg-[#FAF8F5] shadow-md ring-1 ring-[#171413]'
                      : 'border-[#EAE4DC] bg-white hover:border-[#C4BDB5] hover:bg-[#FAF8F5]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <h4 className="text-base font-serif font-medium text-[#171413]">
                        {cluster.name}
                      </h4>
                      <p className="text-xs font-mono text-[#78716C] tracking-tight">
                        {cluster.subtitle}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono tracking-wider text-[#78716C] uppercase shrink-0 pt-0.5">
                      {String(cluster.growthTrajectory || 'vector').replace(/_/g, ' ')}
                    </span>
                  </div>

                  <p className="text-xs text-[#57534E] leading-relaxed mb-3 line-clamp-2">
                    {cluster.definition}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#F2ECE3]">
                    {cluster.visualCodes.slice(0, 3).map((code, i) => (
                      <span key={i} className="text-[10px] font-mono text-[#78716C]">
                        {i > 0 && <span className="mr-1.5 text-[#D1CAC0]">·</span>}
                        {code}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Cluster Deep-Dive Dossier */}
        {selectedCluster && (
          <div className="mb-12 bg-[#F9F7F2] border border-[#E5E0D8] rounded-xl p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tracking-widest uppercase text-[#78716C] mb-2">
                <div className="flex items-center gap-2">
                  <span>CLUSTER DOSSIER</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedCluster.name.toUpperCase()}</span>
                </div>
                {selectedCluster.epistemicConfidence && (
                  <span className="text-[10px] px-2 py-0.5 border border-[#D8D1C7] bg-white text-[#44403C]">
                    CONFIDENCE: {selectedCluster.epistemicConfidence.replace(/_/g, ' ').toUpperCase()}
                  </span>
                )}
              </div>
              <h3 className="text-2xl font-serif text-[#171413] mb-3">
                {selectedCluster.name}{' '}
                <span className="text-lg font-light text-[#78716C]">
                  ({selectedCluster.subtitle})
                </span>
              </h3>

              <p className="text-sm text-[#44403C] leading-relaxed font-serif italic">
                “{selectedCluster.definition}”
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-4 border-t border-[#E5E0D8] text-xs">
              <div>
                <span className="font-mono text-[#78716C] uppercase block mb-1.5 tracking-wider">
                  {anchorsHeader}
                </span>
                <p className="text-[#171413] font-medium leading-relaxed">
                  {selectedCluster.brandAnchors.join(' · ')}
                </p>
              </div>

              <div>
                <span className="font-mono text-[#78716C] uppercase block mb-1.5 tracking-wider">
                  {formalSignalsHeader}
                </span>
                <p className="text-[#57534E] leading-relaxed">
                  {selectedCluster.beautyCodes}
                </p>
              </div>

              <div>
                <span className="font-mono text-[#78716C] uppercase block mb-1.5 tracking-wider">
                  {driversHeader}
                </span>
                <p className="text-[#57534E] leading-relaxed">
                  {selectedCluster.psychologicalDrivers}
                </p>
              </div>
            </div>

            {/* Evidence-Backed Information Stacks */}
            {clusterStacks.length > 0 && (
              <div className="pt-4 border-t border-[#E5E0D8] space-y-4">
                <span className="font-mono text-[11px] text-[#78716C] uppercase tracking-wider block">
                  Evidence-Backed Information Stack & Epistemic Classification
                </span>
                {clusterStacks.map((stack) => (
                  <div
                    key={stack.stackId}
                    className="p-4 rounded-lg bg-white border border-[#E5E0D8] space-y-3"
                  >
                    <div className="space-y-2.5">
                      {stack.claims.map((claim) => {
                        const badge =
                          EPISTEMIC_BADGE_META[claim.epistemicLevel] ||
                          EPISTEMIC_BADGE_META.analytical_inference;
                        return (
                          <div
                            key={claim.claimId}
                            className="flex flex-col sm:flex-row sm:items-start gap-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <span
                                className={`inline-block font-mono text-[9.5px] uppercase tracking-wider px-2 py-0.5 border ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              {claim.exceedsEvidence && (
                                <span className="inline-block font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 border bg-rose-50 text-rose-800 border-rose-200">
                                  Exceeds Evidence
                                </span>
                              )}
                              {claim.supportStatus === 'unsupported_downgraded' &&
                                !claim.exceedsEvidence && (
                                  <span className="inline-block font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 border bg-amber-50 text-amber-800 border-amber-200">
                                    Downgraded: Uncited Fact
                                  </span>
                                )}
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-[#292524] leading-relaxed">
                                {claim.statement}
                              </p>
                              {claim.provenanceNote && (
                                <p className="text-[10.5px] text-[#78716C] italic">
                                  Provenance check: {claim.provenanceNote}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {stack.sources && stack.sources.length > 0 && (
                      <div className="pt-2 border-t border-[#F2ECE3] space-y-1.5">
                        <span className="font-mono uppercase text-[9.5px] tracking-wider text-[#78716C] block">
                          Stack Documentary Sources (Retrieval vs. Verification)
                        </span>
                        <ul className="space-y-1">
                          {stack.sources.map((src) => (
                            <li
                              key={src.sourceId}
                              className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#44403C]"
                            >
                              <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-200">
                                {src.retrievalStatus === 'retrieved'
                                  ? 'Retrieved'
                                  : 'User-Supplied'}
                              </span>
                              <span
                                className={`font-mono text-[9px] uppercase px-1.5 py-0.5 rounded border ${
                                  src.verificationStatus === 'verified_external'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-sky-50 text-sky-800 border-sky-200'
                                }`}
                              >
                                {src.verificationStatus === 'verified_external'
                                  ? 'Verified External'
                                  : 'Supplied Unverified'}
                              </span>
                              <span className="font-medium">{src.title}</span>
                              {src.domain && (
                                <span className="text-[#78716C] font-mono text-[10px]">
                                  ({src.domain})
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#F2ECE3] text-[11px] text-[#57534E] space-y-1">
                      <div>
                        <strong className="font-mono uppercase text-[10px] text-[#78716C]">
                          Evidence Limitations:{' '}
                        </strong>
                        <span>{stack.evidenceLimitations}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Cross-Cluster Conceptual Relationships */}
            {clusterRelationships.length > 0 && (
              <div className="pt-4 border-t border-[#E5E0D8] space-y-2">
                <span className="font-mono text-[11px] text-[#78716C] uppercase tracking-wider block">
                  Conceptual Relationships & Dialectical Tensions
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {clusterRelationships.map((rel, rIdx) => {
                    const otherId =
                      rel.fromClusterId === selectedCluster.clusterId
                        ? rel.toClusterId
                        : rel.fromClusterId;
                    const otherCluster = atlas.clusters.find(
                      (c) => c.clusterId === otherId
                    );
                    return (
                      <div
                        key={rIdx}
                        className="p-3 rounded border border-[#E5E0D8] bg-white/80 text-xs space-y-1"
                      >
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53]">
                          {rel.relationType} → {otherCluster?.name || otherId}
                        </div>
                        <p className="text-[#44403C] leading-relaxed">
                          {rel.tensionSummary}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Source Provenance / Citations List */}
            {selectedCluster.citations?.length > 0 && (
              <div className="pt-4 border-t border-[#E5E0D8]">
                <span className="font-mono text-[11px] text-[#78716C] uppercase tracking-wider block mb-2">
                  {hasVerifiedExternal || isLegacyFashionAtlas
                    ? 'Source Provenance & Grounded Citations'
                    : 'Source Provenance & Evidentiary Status'}
                </span>
                <ul className="space-y-1.5">
                  {selectedCluster.citations.map((cite, cIdx) => (
                    <li
                      key={cIdx}
                      className="text-xs text-[#57534E] flex items-start gap-2"
                    >
                      <span className="text-[#109E6C] font-mono">
                        [{cIdx + 1}]
                      </span>
                      <span>{cite}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Contradictions & Open Research Questions */}
        {atlas.contradictionsAndOpenQuestions &&
          atlas.contradictionsAndOpenQuestions.length > 0 && (
            <div className="mb-12 bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8">
              <span className="font-mono text-xs uppercase tracking-widest text-[#78716C] block mb-2">
                OPEN INQUIRY & UNRESOLVED CONTRADICTIONS
              </span>
              <ul className="space-y-2 text-xs text-[#44403C]">
                {atlas.contradictionsAndOpenQuestions.map((q, qIdx) => (
                  <li key={qIdx} className="flex items-start gap-2 leading-relaxed">
                    <span className="font-mono text-[#0D7A53]">?</span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

        {/* Domain-Specific Temporal & Structural Comparison */}
        {primaryClock && (
          <div className="bg-white border border-[#E5E0D8] rounded-xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-mono tracking-widest uppercase text-[#78716C] mb-2">
              <span>TEMPORAL & STRUCTURAL HORIZON</span>
              {primaryClock.horizonSubtitle && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{primaryClock.horizonSubtitle}</span>
                </>
              )}
            </div>
            <h3 className="text-xl font-serif text-[#171413] mb-6">
              {primaryClock.modelName}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Foundational / Historical Cadence */}
              <div className="p-5 rounded-lg bg-[#FAF8F5] border border-[#EAE4DC]">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-[#78716C]">
                    {primaryClock.legacyLabel ||
                      (isLegacyFashionAtlas
                        ? 'Runway Calendar (Legacy)'
                        : 'Foundational / Historical Cadence')}
                  </h4>
                  <span className="text-[10px] font-mono text-[#A8A29E]">
                    {primaryClock.legacyBadge ||
                      (isLegacyFashionAtlas ? '2–4 Peaks/Year' : 'Long-Duration')}
                  </span>
                </div>
                <div className="space-y-2 text-xs text-[#57534E]">
                  <div>
                    <strong className="text-[#171413]">Cadence:</strong>{' '}
                    {primaryClock.legacyClock.cadence}
                  </div>
                  <div>
                    <strong className="text-[#171413]">Duration:</strong>{' '}
                    {primaryClock.legacyClock.trendDuration}
                  </div>
                  <div>
                    <strong className="text-[#171413]">Gatekeepers:</strong>{' '}
                    {primaryClock.legacyClock.gatekeepers}
                  </div>
                  <div>
                    <strong className="text-[#171413]">Transmission:</strong>{' '}
                    {primaryClock.legacyClock.conversion}
                  </div>
                </div>
              </div>

              {/* Contemporary Horizon */}
              <div className="p-5 rounded-lg bg-[#0F172A] text-slate-200 border border-slate-800">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-mono font-bold tracking-widest uppercase text-emerald-400">
                    {primaryClock.contemporaryLabel ||
                      (isLegacyFashionAtlas
                        ? 'Stream Calendar (Current Dominant)'
                        : 'Contemporary Operational Horizon')}
                  </h4>
                  <span className="text-[10px] font-mono text-slate-400">
                    {primaryClock.contemporaryBadge ||
                      (isLegacyFashionAtlas ? 'Always-On' : 'Active Horizon')}
                  </span>
                </div>
                <div className="space-y-2 text-xs text-slate-300">
                  <div>
                    <strong className="text-white">Cadence:</strong>{' '}
                    {primaryClock.streamClock.cadence}
                  </div>
                  <div>
                    <strong className="text-white">Duration:</strong>{' '}
                    {primaryClock.streamClock.trendDuration}
                  </div>
                  <div>
                    <strong className="text-white">Gatekeepers:</strong>{' '}
                    {primaryClock.streamClock.gatekeepers}
                  </div>
                  <div>
                    <strong className="text-white">Transmission:</strong>{' '}
                    {primaryClock.streamClock.conversion}
                  </div>
                </div>
              </div>
            </div>

            {/* Key Structural Shifts */}
            <div className="pt-4 border-t border-[#EAE4DC]">
              <span className="font-mono text-[11px] text-[#78716C] uppercase tracking-wider block mb-2">
                Structural Shifts & Analytical Tensions Observed
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#57534E]">
                {primaryClock.keyShifts.map((shift, sIdx) => (
                  <div key={sIdx} className="flex items-start gap-2">
                    <span className="text-[#171413]">→</span>
                    <span>{shift}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
