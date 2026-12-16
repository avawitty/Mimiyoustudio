import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Compass, Crosshair, Layers } from 'lucide-react';
import type { ScryTrackedDefinitionVector, ScryTrackedVectorKind } from '../types';
import { formatDialecticPoleLabel } from '../utils/scryTrackedVectors';

export type RadarViewMode = 'definitions' | 'taxonomy';
export type RadarOverlayMode = 'dialectic' | 'recurrence';

interface RadarAxisPoint {
  id: string;
  label: string;
  shortLabel: string;
  affinity: number; // 0..100 (primary centroid polygon)
  secondaryScore: number; // 0..100 (overlay polygon)
  secondaryLabel: string;
  definition: string;
  kindLabel: string;
  dialecticLabel: string;
  dialecticScore: number;
  occurrenceCount: number;
  sourceZines: string[];
  savedToScry: boolean;
  injectableTerm: string;
  vectorId?: string;
}

interface ScryCentroidRadarChartProps {
  centroidPreview: number[];
  positiveCount: number;
  negativeCount: number;
  trackedDefinitions: ScryTrackedDefinitionVector[];
  selectedVectorId?: string | null;
  onSelectVectorId?: (id: string | null) => void;
  onInjectVector?: (term: string, slot: 'replace_primary' | 'append_join') => void;
}

const TAXONOMY_BUCKETS: Array<{
  id: string;
  label: string;
  shortLabel: string;
  kinds: ScryTrackedVectorKind[];
  fallbackSummary: string;
}> = [
  {
    id: 'tax_lexicon',
    label: 'Lexicon & Definitions',
    shortLabel: 'Lexicon',
    kinds: ['Lexicon'],
    fallbackSummary: 'Inline definitions and conceptual terms linked across your editions.',
  },
  {
    id: 'tax_startags',
    label: '*Star-Tag Specimens',
    shortLabel: '*Star-Tags',
    kinds: ['StarTag'],
    fallbackSummary: 'Bound *star-tag specimen markers and material directives.',
  },
  {
    id: 'tax_objects',
    label: 'Semiotic Objects',
    shortLabel: 'Objects',
    kinds: ['Object', 'Source'],
    fallbackSummary: 'Reference artifacts, grounded sources, and tactile objects.',
  },
  {
    id: 'tax_biosemiotics',
    label: 'Biosemiotics',
    shortLabel: 'Biosemiotics',
    kinds: ['Biosemiotics'],
    fallbackSummary: 'Organic, sensory, and material-register correspondences.',
  },
  {
    id: 'tax_mirror',
    label: 'Mirror & Inquiry',
    shortLabel: 'Mirror',
    kinds: ['Mirror', 'Inquiry'],
    fallbackSummary: 'Reflective verdicts, dialectics, and validated inquiries.',
  },
  {
    id: 'tax_highlights',
    label: 'Saved Highlights',
    shortLabel: 'Highlights',
    kinds: ['Highlight'],
    fallbackSummary: 'Passages explicitly anchored via Save to Scry.',
  },
];

function truncateAxisLabel(raw: string, maxLen = 15): string {
  const clean = String(raw || '')
    .replace(/^\*+/, '*')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleRad: number
): { x: number; y: number } {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

export const ScryCentroidRadarChart: React.FC<ScryCentroidRadarChartProps> = ({
  centroidPreview,
  positiveCount,
  negativeCount,
  trackedDefinitions,
  selectedVectorId = null,
  onSelectVectorId,
  onInjectVector,
}) => {
  const hasTracked = trackedDefinitions.length >= 3;
  const [viewMode, setViewMode] = useState<RadarViewMode>(hasTracked ? 'definitions' : 'taxonomy');
  const [overlayMode, setOverlayMode] = useState<RadarOverlayMode>('dialectic');
  const [hoveredAxisId, setHoveredAxisId] = useState<string | null>(null);

  const effectiveMode: RadarViewMode =
    viewMode === 'definitions' && !hasTracked ? 'taxonomy' : viewMode;

  // Build radial axes from either individual tracked vectors / linked definitions OR 6 taxonomy poles
  const axes = useMemo<RadarAxisPoint[]>(() => {
    if (effectiveMode === 'definitions' && trackedDefinitions.length >= 3) {
      const topVectors = trackedDefinitions.slice(0, 8);
      const maxOccurrences = Math.max(1, ...topVectors.map((v) => v.occurrenceCount || 1));

      return topVectors.map((vec) => {
        // Exposure (-1..+1) mapped to 15..95 scale so concealment sits inward and exposure projects outward
        const dialecticMagnitude = Math.round(((vec.exposureConcealmentScore + 1) / 2) * 80 + 15);
        const recurrenceScore = Math.round(
          Math.min(100, Math.max(22, (vec.occurrenceCount / maxOccurrences) * 85 + 15))
        );
        const secondaryScore =
          overlayMode === 'dialectic' ? dialecticMagnitude : recurrenceScore;
        const secondaryLabel =
          overlayMode === 'dialectic'
            ? `${formatDialecticPoleLabel(vec.dialecticPole)} (${vec.exposureConcealmentScore >= 0 ? '+' : ''}${vec.exposureConcealmentScore.toFixed(2)})`
            : `${vec.occurrenceCount}× surfaced`;

        return {
          id: vec.id,
          vectorId: vec.id,
          label: vec.term,
          shortLabel: truncateAxisLabel(vec.term, 15),
          affinity: Math.max(12, Math.min(100, Math.round(vec.tasteAffinity || 50))),
          secondaryScore,
          secondaryLabel,
          definition: vec.definition,
          kindLabel: vec.kind,
          dialecticLabel: formatDialecticPoleLabel(vec.dialecticPole),
          dialecticScore: vec.exposureConcealmentScore,
          occurrenceCount: vec.occurrenceCount,
          sourceZines: vec.sourceZineTitles,
          savedToScry: vec.savedToScry,
          injectableTerm: vec.term,
        };
      });
    }

    // Taxonomy Mode (6 canonical vector axes, backed by real tracked buckets + 64-dim centroid bands)
    return TAXONOMY_BUCKETS.map((bucket, idx) => {
      const matching = trackedDefinitions.filter((d) => bucket.kinds.includes(d.kind));
      // Blend real matching bucket affinity with corresponding centroid projection bands if bucket is sparse
      const bandStart = Math.floor((idx * centroidPreview.length) / TAXONOMY_BUCKETS.length);
      const bandEnd = Math.max(
        bandStart + 1,
        Math.floor(((idx + 1) * centroidPreview.length) / TAXONOMY_BUCKETS.length)
      );
      const bandSlice = centroidPreview.slice(bandStart, bandEnd);
      const bandAvg =
        bandSlice.length > 0
          ? Math.round(bandSlice.reduce((s, n) => s + n, 0) / bandSlice.length)
          : 38;

      const avgAffinity =
        matching.length > 0
          ? Math.round(
              matching.reduce((s, m) => s + (m.tasteAffinity || 0), 0) / matching.length
            )
          : Math.max(18, Math.min(82, bandAvg));

      const avgDialectic =
        matching.length > 0
          ? Number(
              (
                matching.reduce((s, m) => s + m.exposureConcealmentScore, 0) / matching.length
              ).toFixed(2)
            )
          : 0;

      const totalOcc = matching.reduce((s, m) => s + m.occurrenceCount, 0);
      const dialecticMapped = Math.round(((avgDialectic + 1) / 2) * 80 + 15);
      const densityMapped =
        matching.length > 0 ? Math.min(100, 28 + matching.length * 14) : Math.max(18, bandAvg - 8);

      const lead = matching[0];
      const poleLabel =
        avgDialectic >= 0.15
          ? 'Exposure'
          : avgDialectic <= -0.15
            ? 'Concealment'
            : 'Balanced';

      return {
        id: bucket.id,
        vectorId: lead?.id,
        label: bucket.label,
        shortLabel: bucket.shortLabel,
        affinity: Math.max(14, Math.min(100, avgAffinity)),
        secondaryScore: overlayMode === 'dialectic' ? dialecticMapped : densityMapped,
        secondaryLabel:
          overlayMode === 'dialectic'
            ? `${poleLabel} (${avgDialectic >= 0 ? '+' : ''}${avgDialectic.toFixed(2)})`
            : `${matching.length} tracked · ${totalOcc}×`,
        definition: lead
          ? `${lead.term}: ${lead.definition}`
          : bucket.fallbackSummary,
        kindLabel: matching.length > 0 ? `${matching.length} tracked` : 'Centroid Band',
        dialecticLabel: poleLabel,
        dialecticScore: avgDialectic,
        occurrenceCount: totalOcc || matching.length,
        sourceZines: Array.from(new Set(matching.flatMap((m) => m.sourceZineTitles))).slice(0, 3),
        savedToScry: matching.some((m) => m.savedToScry),
        injectableTerm: lead?.term || bucket.shortLabel,
      };
    });
  }, [effectiveMode, trackedDefinitions, centroidPreview, overlayMode]);

  // Active inspected axis (hover > selectedVectorId > highest-affinity axis)
  const activeAxis = useMemo<RadarAxisPoint | null>(() => {
    if (axes.length === 0) return null;
    if (hoveredAxisId) {
      const found = axes.find((a) => a.id === hoveredAxisId);
      if (found) return found;
    }
    if (selectedVectorId) {
      const found = axes.find((a) => a.id === selectedVectorId || a.vectorId === selectedVectorId);
      if (found) return found;
    }
    return axes[0];
  }, [axes, hoveredAxisId, selectedVectorId]);

  // SVG Geometry (Crisp 360×300 coordinate space, responsive via viewBox)
  const svgW = 360;
  const svgH = 300;
  const cx = svgW / 2;
  const cy = svgH / 2 + 2;
  const maxR = 96;
  const ringSteps = [25, 50, 75, 100];

  const plotted = useMemo(() => {
    const n = Math.max(3, axes.length);
    return axes.map((axis, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const primaryPt = polarToCartesian(cx, cy, (axis.affinity / 100) * maxR, angle);
      const secondaryPt = polarToCartesian(cx, cy, (axis.secondaryScore / 100) * maxR, angle);
      const rimPt = polarToCartesian(cx, cy, maxR, angle);
      const labelPt = polarToCartesian(cx, cy, maxR + 22, angle);
      const cos = Math.cos(angle);
      const textAnchor: 'start' | 'middle' | 'end' =
        Math.abs(cos) < 0.22 ? 'middle' : cos > 0 ? 'start' : 'end';

      return {
        axis,
        angle,
        primaryPt,
        secondaryPt,
        rimPt,
        labelPt,
        textAnchor,
      };
    });
  }, [axes, cx, cy, maxR]);

  const primaryPolygonPoints = plotted
    .map((p) => `${p.primaryPt.x.toFixed(1)},${p.primaryPt.y.toFixed(1)}`)
    .join(' ');
  const secondaryPolygonPoints = plotted
    .map((p) => `${p.secondaryPt.x.toFixed(1)},${p.secondaryPt.y.toFixed(1)}`)
    .join(' ');

  // Geometric 2D Center of Mass (Composite Centroid Pull Marker)
  const centroidPull = useMemo(() => {
    if (plotted.length === 0) return { x: cx, y: cy };
    const sumX = plotted.reduce((s, p) => s + p.primaryPt.x, 0);
    const sumY = plotted.reduce((s, p) => s + p.primaryPt.y, 0);
    return {
      x: sumX / plotted.length,
      y: sumY / plotted.length,
    };
  }, [plotted, cx, cy]);

  return (
    <div
      data-testid="scry-centroid-radar-chart"
      className="rounded-md border border-nous-border bg-[#FBF9F5] dark:bg-[#171614] overflow-hidden"
    >
      {/* Top Instrument Bar */}
      <div className="px-3.5 py-2.5 border-b border-nous-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10px] font-mono text-nous-subtle tabular-nums">
          <Compass size={12} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="font-medium text-nous-text">Centroid Radar</span>
          <span aria-hidden="true">·</span>
          <span>
            +{positiveCount} / −{negativeCount} poles
          </span>
        </div>

        {/* Mode & Overlay Controls */}
        <div className="flex items-center gap-1.5">
          {hasTracked && (
            <div
              role="group"
              aria-label="Radar axis mode"
              className="inline-flex items-center rounded-md border border-nous-border bg-white dark:bg-zinc-900 p-0.5"
            >
              <button
                type="button"
                data-testid="scry-radar-mode-definitions"
                onClick={() => setViewMode('definitions')}
                className={`px-2 py-0.5 rounded text-[9.5px] font-mono transition-colors cursor-pointer ${
                  effectiveMode === 'definitions'
                    ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-medium'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Linked ({Math.min(8, trackedDefinitions.length)})
              </button>
              <button
                type="button"
                data-testid="scry-radar-mode-taxonomy"
                onClick={() => setViewMode('taxonomy')}
                className={`px-2 py-0.5 rounded text-[9.5px] font-mono transition-colors cursor-pointer ${
                  effectiveMode === 'taxonomy'
                    ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-medium'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Domains
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="scry-radar-overlay-toggle"
            onClick={() =>
              setOverlayMode((prev) => (prev === 'dialectic' ? 'recurrence' : 'dialectic'))
            }
            title="Switch secondary contour between Exposure vs. Concealment and Recurrence"
            className="h-6 px-2 rounded-md border border-nous-border bg-white dark:bg-zinc-900 text-[9.5px] font-mono text-nous-subtle hover:text-nous-text inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Layers size={10} aria-hidden="true" />
            <span>{overlayMode === 'dialectic' ? 'Dialectic' : 'Recurrence'}</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG Polar Radar Canvas */}
      <div className="px-2 pt-3 pb-2 flex flex-col items-center">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          role="img"
          aria-label="Composite Taste Vector Centroid interactive radar chart"
          className="w-full max-w-[380px] h-auto select-none overflow-visible"
        >
          {/* Concentric Polar Rings (25, 50, 75, 100) */}
          {ringSteps.map((step) => {
            const r = (step / 100) * maxR;
            const ringPts = plotted
              .map((p) => {
                const pt = polarToCartesian(cx, cy, r, p.angle);
                return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(' ');
            return (
              <g key={step}>
                <polygon
                  points={ringPts}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={step === 100 ? 0.2 : 0.1}
                  strokeWidth={step === 100 ? 1 : 0.75}
                  strokeDasharray={step === 50 ? '2 2' : undefined}
                />
                {step < 100 && (
                  <text
                    x={cx + 3}
                    y={cy - r + 3}
                    fill="currentColor"
                    fillOpacity={0.38}
                    fontSize="7.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {step}
                  </text>
                )}
              </g>
            );
          })}

          {/* Radial Axis Spokes */}
          {plotted.map(({ axis, rimPt }) => {
            const isHighlighted = activeAxis?.id === axis.id;
            return (
              <line
                key={`spoke_${axis.id}`}
                x1={cx}
                y1={cy}
                x2={rimPt.x}
                y2={rimPt.y}
                stroke={isHighlighted ? '#0D7A53' : 'currentColor'}
                strokeOpacity={isHighlighted ? 0.55 : 0.14}
                strokeWidth={isHighlighted ? 1.25 : 0.75}
              />
            );
          })}

          {/* Secondary Overlay Contour (Exposure/Concealment or Recurrence) */}
          <polygon
            points={secondaryPolygonPoints}
            fill="currentColor"
            fillOpacity={0.05}
            stroke="currentColor"
            strokeOpacity={0.42}
            strokeWidth={1.15}
            strokeDasharray="3 3"
            className="transition-all duration-200"
          />

          {/* Primary Composite Taste Vector Centroid Polygon */}
          <polygon
            points={primaryPolygonPoints}
            fill="#0D7A53"
            fillOpacity={0.18}
            stroke="#0D7A53"
            strokeWidth={1.85}
            strokeLinejoin="round"
            className="transition-all duration-200"
          />

          {/* Geometric Centroid Center-of-Mass Crosshair */}
          <g
            transform={`translate(${centroidPull.x.toFixed(1)}, ${centroidPull.y.toFixed(1)})`}
            aria-hidden="true"
          >
            <circle r="4.5" fill="#0D7A53" fillOpacity={0.18} />
            <line x1="-5" y1="0" x2="5" y2="0" stroke="#0D7A53" strokeWidth="1.2" />
            <line x1="0" y1="-5" x2="0" y2="5" stroke="#0D7A53" strokeWidth="1.2" />
            <circle r="1.8" fill="#0D7A53" />
          </g>

          {/* Interactive Vertex Nodes & Clickable Spoke Labels */}
          {plotted.map(({ axis, primaryPt, labelPt, textAnchor }) => {
            const isActive = activeAxis?.id === axis.id;
            return (
              <g
                key={`node_${axis.id}`}
                data-testid={`scry-radar-axis-${axis.id}`}
                role="button"
                tabIndex={0}
                aria-label={`${axis.label}: ${axis.affinity}% centroid affinity`}
                onMouseEnter={() => setHoveredAxisId(axis.id)}
                onMouseLeave={() => setHoveredAxisId(null)}
                onFocus={() => setHoveredAxisId(axis.id)}
                onBlur={() => setHoveredAxisId(null)}
                onClick={() => {
                  setHoveredAxisId(axis.id);
                  if (axis.vectorId && onSelectVectorId) {
                    onSelectVectorId(axis.vectorId === selectedVectorId ? null : axis.vectorId);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setHoveredAxisId(axis.id);
                    if (axis.vectorId && onSelectVectorId) {
                      onSelectVectorId(axis.vectorId === selectedVectorId ? null : axis.vectorId);
                    }
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                {/* Generous invisible hit area for effortless hovering & tapping */}
                <circle cx={primaryPt.x} cy={primaryPt.y} r="13" fill="transparent" />
                {isActive && (
                  <circle
                    cx={primaryPt.x}
                    cy={primaryPt.y}
                    r="7.5"
                    fill="#0D7A53"
                    fillOpacity={0.22}
                  />
                )}
                <circle
                  cx={primaryPt.x}
                  cy={primaryPt.y}
                  r={isActive ? 4.4 : 3.2}
                  fill={isActive ? '#0D7A53' : '#FAF8F4'}
                  stroke="#0D7A53"
                  strokeWidth={isActive ? 1.8 : 1.5}
                  className="transition-all duration-150"
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y + 3}
                  textAnchor={textAnchor}
                  fill={isActive ? '#0D7A53' : 'currentColor'}
                  fillOpacity={isActive ? 1 : 0.72}
                  fontSize={isActive ? '9.5' : '8.8'}
                  fontWeight={isActive ? 600 : 500}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {axis.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Unboxed Legend Strip */}
        <div className="w-full px-3 pt-1 flex flex-wrap items-center justify-between gap-2 text-[9.5px] font-mono text-nous-subtle">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#0D7A53] inline-block" aria-hidden="true" />
              <span>Centroid Affinity</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0 border-t border-dashed border-stone-500 inline-block"
                aria-hidden="true"
              />
              <span>{overlayMode === 'dialectic' ? 'Exposure Pull' : 'Recurrence'}</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-[#0D7A53] dark:text-emerald-400">
            <Crosshair size={10} aria-hidden="true" />
            <span>Center of Mass</span>
          </span>
        </div>
      </div>

      {/* Interactive Active Vector & Linked Definition Readout */}
      {activeAxis && (
        <div
          data-testid="scry-radar-active-inspector"
          className="px-3.5 py-3 border-t border-nous-border bg-white/85 dark:bg-zinc-900/80 space-y-2"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0">
              <div className="font-serif italic text-base text-nous-text leading-snug truncate">
                {activeAxis.label}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-nous-subtle tabular-nums mt-0.5">
                <span>{activeAxis.kindLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                  {activeAxis.affinity}% affinity
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeAxis.secondaryLabel}</span>
              </div>
            </div>
          </div>

          <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed line-clamp-3">
            {activeAxis.definition}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[10px] font-mono text-nous-subtle/80 truncate max-w-[180px]">
              {activeAxis.sourceZines.length > 0
                ? activeAxis.sourceZines.join(' · ')
                : 'Active Centroid Signal'}
            </span>

            {onInjectVector && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="scry-radar-inject-v1"
                  onClick={() => onInjectVector(activeAxis.injectableTerm, 'replace_primary')}
                  className="h-7 px-2.5 rounded border border-nous-border bg-stone-50 dark:bg-zinc-950 hover:border-[#0D7A53] text-[10px] font-mono text-nous-text inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Vector 01</span>
                  <ArrowUpRight size={10} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-testid="scry-radar-inject-join"
                  onClick={() => onInjectVector(activeAxis.injectableTerm, 'append_join')}
                  className="h-7 px-2.5 rounded border border-[#0D7A53]/30 bg-[#E6F7F0] dark:bg-emerald-950/60 hover:bg-[#0D7A53] text-[#0D7A53] dark:text-emerald-300 hover:text-white text-[10px] font-mono font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>+ :: Join</span>
                  <ArrowUpRight size={10} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ScryCentroidRadarChart;
