import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import type {
  AestheticDossierRecord,
  DialecticEvolutionPoint,
  DialecticEvolutionSeries,
  LinguisticSignatureRecord,
  ZineMetadata,
} from '../types';
import { buildDialecticEvolutionTimeline } from '../utils/dialecticEvolution';

export interface DialecticEvolutionChartProps {
  dossier: AestheticDossierRecord;
  snapshots?: AestheticDossierRecord[];
  linguisticSignature?: LinguisticSignatureRecord | null;
  zines?: ZineMetadata[];
  onExploreInScry?: (seed: string) => void;
  onApplyToStudio?: (directiveBlock: string) => void;
}

const GROUNDING_TEXT: Record<DialecticEvolutionPoint['grounding'], string> = {
  declared: 'Declared',
  corroborated: 'Corroborated',
  inferred: 'Inferred',
};

export const DialecticEvolutionChart: React.FC<DialecticEvolutionChartProps> = ({
  dossier,
  snapshots = [],
  linguisticSignature,
  zines = [],
  onExploreInScry,
  onApplyToStudio,
}) => {
  const series = useMemo(
    () =>
      buildDialecticEvolutionTimeline({
        dossier,
        snapshots,
        linguisticSignature,
        zines,
      }),
    [dossier, snapshots, linguisticSignature, zines]
  );

  const [selectedAxisId, setSelectedAxisId] = useState<string>('all');
  const [focusedPoint, setFocusedPoint] = useState<{
    series: DialecticEvolutionSeries;
    point: DialecticEvolutionPoint;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(720);

  const visibleSeries = useMemo(() => {
    if (selectedAxisId === 'all') return series;
    const match = series.find((s) => s.id === selectedAxisId);
    return match ? [match] : series;
  }, [series, selectedAxisId]);

  // Keep selectedAxisId valid if dialectics change
  useEffect(() => {
    if (selectedAxisId !== 'all' && !series.some((s) => s.id === selectedAxisId)) {
      setSelectedAxisId('all');
    }
  }, [series, selectedAxisId]);

  // Default focused point to the latest reconciled point of the primary visible axis
  const activeInspection = useMemo(() => {
    if (focusedPoint && visibleSeries.some((s) => s.id === focusedPoint.series.id)) {
      return focusedPoint;
    }
    const primary = visibleSeries[0];
    if (!primary || primary.points.length === 0) return null;
    return {
      series: primary,
      point: primary.points[primary.points.length - 1],
    };
  }, [focusedPoint, visibleSeries]);

  // Observe container width for crisp responsive D3 rendering
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const measure = () => {
      const next = Math.max(320, Math.floor(node.getBoundingClientRect().width));
      setChartWidth(next);
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(node);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  // Render D3.js SVG visualization
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || visibleSeries.length === 0) return;

    const width = chartWidth;
    const height = 270;
    const margin = { top: 20, right: 24, bottom: 36, left: 46 };
    const innerWidth = Math.max(180, width - margin.left - margin.right);
    const innerHeight = height - margin.top - margin.bottom;

    const allPoints = visibleSeries.flatMap((s) => s.points);
    const minTs = d3.min(allPoints, (d) => d.timestamp) ?? Date.now() - 86400_000;
    const maxTs = d3.max(allPoints, (d) => d.timestamp) ?? Date.now();
    const paddedMin = minTs === maxTs ? minTs - 86400_000 : minTs;

    const xScale = d3
      .scaleTime()
      .domain([new Date(paddedMin), new Date(maxTs)])
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear().domain([0, 100]).range([innerHeight, 0]);

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const root = svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Subtle horizontal grid lines at 0, 25, 50, 75, 100
    const yTicks = [0, 25, 50, 75, 100];
    root
      .append('g')
      .attr('class', 'dialectic-grid')
      .selectAll('line')
      .data(yTicks)
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', 'currentColor')
      .attr('stroke-opacity', (d) => (d === 50 ? 0.28 : 0.09))
      .attr('stroke-dasharray', (d) => (d === 50 ? '4,4' : 'none'))
      .attr('stroke-width', 1);

    // Equilibrium 50% caption
    root
      .append('text')
      .attr('x', innerWidth - 4)
      .attr('y', yScale(50) - 6)
      .attr('text-anchor', 'end')
      .attr('fill', 'currentColor')
      .attr('fill-opacity', 0.45)
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .style('font-size', '9px')
      .text('Equilibrium (50%)');

    // Pole A / Pole B axis orientation markers when focusing a single axis
    if (visibleSeries.length === 1) {
      const single = visibleSeries[0];
      root
        .append('text')
        .attr('x', 4)
        .attr('y', yScale(96))
        .attr('fill', single.color)
        .attr('fill-opacity', 0.8)
        .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .style('font-size', '9px')
        .text(`↑ ${single.poleB}`);

      root
        .append('text')
        .attr('x', 4)
        .attr('y', yScale(4))
        .attr('fill', single.color)
        .attr('fill-opacity', 0.8)
        .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
        .style('font-size', '9px')
        .text(`↓ ${single.poleA}`);
    }

    // X Axis
    const xAxis = d3
      .axisBottom(xScale)
      .ticks(Math.min(5, Math.max(2, Math.floor(innerWidth / 120))))
      .tickSizeOuter(0)
      .tickFormat((d) =>
        d instanceof Date
          ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
          : ''
      );

    const xAxisGroup = root
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis);

    xAxisGroup.select('.domain').attr('stroke', 'currentColor').attr('stroke-opacity', 0.18);
    xAxisGroup.selectAll('line').attr('stroke', 'currentColor').attr('stroke-opacity', 0.18);
    xAxisGroup
      .selectAll('text')
      .attr('fill', 'currentColor')
      .attr('fill-opacity', 0.6)
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .style('font-size', '9.5px');

    // Y Axis
    const yAxis = d3
      .axisLeft(yScale)
      .tickValues([0, 25, 50, 75, 100])
      .tickSizeOuter(0)
      .tickFormat((d) => `${d}%`);

    const yAxisGroup = root.append('g').call(yAxis);
    yAxisGroup.select('.domain').attr('stroke', 'currentColor').attr('stroke-opacity', 0.18);
    yAxisGroup.selectAll('line').attr('stroke', 'currentColor').attr('stroke-opacity', 0.18);
    yAxisGroup
      .selectAll('text')
      .attr('fill', 'currentColor')
      .attr('fill-opacity', 0.6)
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .style('font-size', '9.5px');

    // Line & tension area generators
    const lineGen = d3
      .line<DialecticEvolutionPoint>()
      .x((d) => xScale(new Date(d.timestamp)))
      .y((d) => yScale(d.balance))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<DialecticEvolutionPoint>()
      .x((d) => xScale(new Date(d.timestamp)))
      .y0(yScale(50))
      .y1((d) => yScale(d.balance))
      .curve(d3.curveMonotoneX);

    // Draw each axis series
    visibleSeries.forEach((s) => {
      if (visibleSeries.length === 1) {
        root
          .append('path')
          .datum(s.points)
          .attr('fill', s.color)
          .attr('fill-opacity', 0.08)
          .attr('d', areaGen);
      }

      root
        .append('path')
        .datum(s.points)
        .attr('fill', 'none')
        .attr('stroke', s.color)
        .attr('stroke-width', visibleSeries.length === 1 ? 2.4 : 1.9)
        .attr('stroke-linejoin', 'round')
        .attr('stroke-linecap', 'round')
        .attr('d', lineGen);

      // Interactive data nodes
      const nodes = root
        .selectAll(`.node-${s.id.replace(/[^a-zA-Z0-9_-]/g, '')}`)
        .data(s.points)
        .enter()
        .append('g')
        .attr('transform', (d) => `translate(${xScale(new Date(d.timestamp))},${yScale(d.balance)})`)
        .style('cursor', 'pointer')
        .on('mouseenter', (_event, d) => {
          setFocusedPoint({ series: s, point: d });
        })
        .on('click', (_event, d) => {
          setFocusedPoint({ series: s, point: d });
        });

      nodes
        .append('circle')
        .attr('r', (d) =>
          activeInspection?.point.id === d.id ? 6.5 : d.sourceKind === 'live' ? 5 : 3.8
        )
        .attr('fill', (d) =>
          d.sourceKind === 'live' || activeInspection?.point.id === d.id ? s.color : '#FAF8F5'
        )
        .attr('stroke', s.color)
        .attr('stroke-width', 2);

      // Invisible enlarged hit target for effortless pointer/touch selection
      nodes.append('circle').attr('r', 13).attr('fill', 'transparent');
    });
  }, [visibleSeries, chartWidth, activeInspection]);

  if (series.length === 0) {
    return (
      <section
        data-testid="dialectic-evolution-empty"
        className="rounded-2xl border border-nous-border bg-nous-surface p-6 text-center space-y-2"
      >
        <h3 className="font-serif italic text-xl text-nous-text">
          Dialectical Synthesis Evolution
        </h3>
        <p className="text-xs text-nous-subtle max-w-md mx-auto">
          Add a dialectical tension or import a personal JSON-LD graph to trace how your idiomatic synthesis shifts across snapshots and issues.
        </p>
      </section>
    );
  }

  return (
    <section
      data-testid="dialectic-evolution-chart"
      className="rounded-2xl border border-nous-border bg-nous-surface p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-nous-border/70 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-nous-subtle font-mono">
            <span>Temporal Synthesis Trajectory</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{series.length} Active Axes</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{snapshots.length} Saved Snapshots</span>
          </div>
          <h3 className="font-serif italic text-2xl text-nous-text leading-tight">
            Evolution of Idiomatic Dialectical Synthesis
          </h3>
        </div>

        {/* Interactive Axis Filter Control */}
        <div
          role="tablist"
          aria-label="Filter dialectical synthesis axes"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl border border-nous-border bg-nous-base"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedAxisId === 'all'}
            onClick={() => setSelectedAxisId('all')}
            className={`px-3 py-1.5 rounded-lg font-mono text-[10px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedAxisId === 'all'
                ? 'bg-[#109E6C] text-white font-semibold'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            All Axes
          </button>
          {series.map((s) => {
            const active = selectedAxisId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedAxisId(s.id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[10px] whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-nous-text text-nous-base font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span>{s.poleA} ⇄ {s.poleB}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: D3 Canvas (8 cols) + Point Scrubber Inspector (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div
            ref={containerRef}
            className="w-full overflow-hidden rounded-xl border border-nous-border/70 bg-nous-base p-2 text-nous-text"
          >
            <svg
              ref={svgRef}
              role="img"
              aria-label="D3 line chart showing evolution of idiomatic dialectical synthesis balance over time"
              className="w-full h-[270px] block"
            />
          </div>

          {/* Axis Legend & Delta Summary */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-nous-subtle pt-1">
            {visibleSeries.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  setFocusedPoint({
                    series: s,
                    point: s.points[s.points.length - 1],
                  })
                }
                className="flex items-center gap-2 hover:text-nous-text transition-colors cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="w-3 h-0.5 shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                <span className="font-medium text-nous-text">{s.title}</span>
                <span className="font-mono text-[10.5px] tabular-nums">
                  {s.currentBalance}% ({s.deltaFromOrigin >= 0 ? '+' : ''}
                  {s.deltaFromOrigin}pt)
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Right Inspector: Selected Point Provenance & Synthesis Prose */}
        <aside className="lg:col-span-4 rounded-xl border border-nous-border bg-nous-base p-4 space-y-3.5">
          {activeInspection ? (
            <>
              <div className="space-y-1 border-b border-nous-border/70 pb-3">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-nous-subtle tabular-nums">
                  <span>
                    {activeInspection.point.dateLabel} · {activeInspection.point.versionLabel}
                  </span>
                  <span style={{ color: activeInspection.series.color }} className="font-semibold">
                    {activeInspection.point.balance}% → {activeInspection.series.poleB}
                  </span>
                </div>
                <h4 className="font-serif italic text-lg text-nous-text leading-snug">
                  {activeInspection.series.title}
                </h4>
              </div>

              <p className="font-serif italic text-[14px] text-nous-text leading-relaxed">
                “{activeInspection.point.synthesis}”
              </p>

              <dl className="space-y-2 text-xs border-t border-nous-border/60 pt-3">
                <div>
                  <dt className="font-mono text-[9.5px] text-nous-subtle">Idiom Signature</dt>
                  <dd className="text-nous-text mt-0.5">{activeInspection.point.idiomSignature}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="font-mono text-[9.5px] text-nous-subtle">Source</dt>
                  <dd className="font-mono text-[10px] text-nous-text text-right truncate">
                    {activeInspection.point.sourceLabel}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="font-mono text-[9.5px] text-nous-subtle">Grounding</dt>
                  <dd className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300">
                    {GROUNDING_TEXT[activeInspection.point.grounding]}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-nous-border/60">
                {onExploreInScry && (
                  <button
                    type="button"
                    onClick={() =>
                      onExploreInScry(
                        `${activeInspection.series.poleA} :: ${activeInspection.series.poleB}`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[10px] text-nous-text flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Compass size={12} className="text-[#109E6C]" />
                    <span>Explore in Scry</span>
                  </button>
                )}
                {onApplyToStudio && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyToStudio(
                        `[DIALECTICAL SYNTHESIS · ${activeInspection.series.title} (${activeInspection.point.balance}%)]\n${activeInspection.point.synthesis}\nIdiom: ${activeInspection.point.idiomSignature}`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles size={12} />
                    <span>Send to Studio</span>
                    <ArrowUpRight size={11} />
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-nous-subtle">
              Hover or select any node on the timeline to inspect its dialectical synthesis and provenance.
            </p>
          )}
        </aside>
      </div>
    </section>
  );
};
