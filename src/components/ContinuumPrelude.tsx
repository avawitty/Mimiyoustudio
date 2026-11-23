import React from 'react';
import type {
  ContinuumCategoryId,
  ContinuumCategoryState,
  MimiSessionPrelude,
} from '../utils/continuumAdapter';

export interface ContinuumPreludeProps {
  prelude: MimiSessionPrelude;
  /** Reusable mode seam for future Continuum Inspector without altering core geometry */
  mode?: 'prelude' | 'inspector';
  selectedCategoryId?: ContinuumCategoryId | null;
  onSelectCategory?: (categoryId: ContinuumCategoryId) => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

interface OrbitalNodeGeometry {
  id: ContinuumCategoryId;
  angleDeg: number;
  cx: number;
  cy: number;
  labelX: number;
  labelY: number;
  textAnchor: 'start' | 'middle' | 'end';
}

const CENTER = 180;
const ORBIT_RADIUS = 112;
const LABEL_RADIUS = 144;

function computeOrbitalNodes(): OrbitalNodeGeometry[] {
  const ordered: Array<{ id: ContinuumCategoryId; angleDeg: number }> = [
    { id: 'issues', angleDeg: -90 },
    { id: 'treatments', angleDeg: -18 },
    { id: 'anchors', angleDeg: 54 },
    { id: 'specimens', angleDeg: 126 },
    { id: 'lenses', angleDeg: 198 },
  ];

  return ordered.map(({ id, angleDeg }) => {
    const rad = (angleDeg * Math.PI) / 180;
    const cx = Number((CENTER + ORBIT_RADIUS * Math.cos(rad)).toFixed(2));
    const cy = Number((CENTER + ORBIT_RADIUS * Math.sin(rad)).toFixed(2));
    const labelX = Number((CENTER + LABEL_RADIUS * Math.cos(rad)).toFixed(2));
    const labelY = Number((CENTER + LABEL_RADIUS * Math.sin(rad)).toFixed(2));

    let textAnchor: 'start' | 'middle' | 'end' = 'middle';
    if (Math.cos(rad) > 0.35) textAnchor = 'start';
    else if (Math.cos(rad) < -0.35) textAnchor = 'end';

    return { id, angleDeg, cx, cy, labelX, labelY, textAnchor };
  });
}

const ORBITAL_NODES = computeOrbitalNodes();

function describeCategoryState(category: ContinuumCategoryState): string {
  switch (category.status) {
    case 'active':
      return `${category.activeCount} bound${
        category.availableCount > category.activeCount
          ? ` / ${category.availableCount} archived`
          : ''
      }`;
    case 'available':
      return `${category.availableCount} archived`;
    case 'unavailable':
      return 'Unavailable';
    case 'pending':
      return 'Checking';
    case 'empty':
    default:
      return 'None saved';
  }
}

export const ContinuumPrelude: React.FC<ContinuumPreludeProps> = ({
  prelude,
  mode = 'prelude',
  selectedCategoryId = null,
  onSelectCategory,
  onRetry,
  onDismiss,
  className = '',
}) => {
  const isError = prelude.phase === 'error';
  const isPartial = prelude.phase === 'partial';
  const isRestoring =
    prelude.phase === 'idle' ||
    prelude.phase === 'restoring' ||
    prelude.phase === 'resolving';
  const isReducedMotion = prelude.presentation.motion === 'reduced';
  const interactive = mode === 'inspector' && typeof onSelectCategory === 'function';

  const statusChannels: Array<{ label: string; value: string }> = [
    { label: 'Workspace', value: prelude.restoration.workspace },
    { label: 'References', value: prelude.restoration.references },
    { label: 'Settings', value: prelude.restoration.editorialSettings },
    { label: 'Draft', value: prelude.restoration.draft },
  ];

  return (
    <section
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      aria-label={`Mimi Continuum Prelude: ${prelude.copy.primary}`}
      data-testid="continuum-prelude"
      data-prelude-phase={prelude.phase}
      className={`border border-nous-border bg-nous-surface text-nous-text transition-colors duration-200 ${className}`}
    >
      <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 md:gap-8 p-5 sm:p-7 lg:p-8">
        {/* Left: Archival Geometric Orbital Continuum Diagram */}
        <div className="md:col-span-5 flex items-center justify-center">
          <div className="w-full max-w-[260px] sm:max-w-[300px] aspect-square relative">
            <svg
              viewBox="0 0 360 360"
              className="w-full h-full overflow-visible text-nous-text"
              role="img"
              aria-label={`Continuum orbital diagram showing ${prelude.continuum.availableCategories.length} of 5 context categories available`}
            >
              {/* Outer concentric archival reference rings */}
              <circle
                cx={CENTER}
                cy={CENTER}
                r={132}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.09}
                strokeWidth={0.75}
              />
              <circle
                cx={CENTER}
                cy={CENTER}
                r={ORBIT_RADIUS}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.22}
                strokeWidth={0.9}
                strokeDasharray={isRestoring ? '3 5' : undefined}
                className={
                  !isReducedMotion && isRestoring ? 'continuum-orbit-drift' : undefined
                }
              />
              <circle
                cx={CENTER}
                cy={CENTER}
                r={76}
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.12}
                strokeWidth={0.75}
                strokeDasharray="2 6"
                className={
                  !isReducedMotion && isRestoring
                    ? 'continuum-orbit-drift-reverse'
                    : undefined
                }
              />

              {/* Subtle axis hairlines */}
              <line
                x1={CENTER}
                y1={28}
                x2={CENTER}
                y2={332}
                stroke="currentColor"
                strokeOpacity={0.06}
                strokeWidth={0.6}
              />
              <line
                x1={28}
                y1={CENTER}
                x2={332}
                y2={CENTER}
                stroke="currentColor"
                strokeOpacity={0.06}
                strokeWidth={0.6}
              />

              {/* Radial hairline connectors from center to each Continuum category */}
              {ORBITAL_NODES.map((node) => {
                const cat = prelude.continuum.categories[node.id];
                const isActive = cat.status === 'active';
                const isAvailable = cat.status === 'available';
                const isUnavailable = cat.status === 'unavailable';
                const strokeOpacity = isActive
                  ? 0.78
                  : isAvailable
                  ? 0.42
                  : isUnavailable
                  ? 0.22
                  : 0.14;

                return (
                  <line
                    key={`connector-${node.id}`}
                    x1={CENTER}
                    y1={CENTER}
                    x2={node.cx}
                    y2={node.cy}
                    stroke="currentColor"
                    strokeOpacity={strokeOpacity}
                    strokeWidth={isActive ? 1.15 : 0.75}
                    strokeDasharray={
                      isActive || isAvailable ? undefined : isUnavailable ? '2 4' : '1 4'
                    }
                    className="transition-opacity duration-300"
                  />
                );
              })}

              {/* Central Studio Workspace Node: MIMI / CONTINUUM */}
              <g data-testid="continuum-central-node">
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={46}
                  fill="var(--nous-base, #FFFFFF)"
                  stroke="currentColor"
                  strokeOpacity={isError ? 0.45 : 0.75}
                  strokeWidth={1}
                />
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={40}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.18}
                  strokeWidth={0.75}
                />
                <text
                  x={CENTER}
                  y={CENTER - 4}
                  textAnchor="middle"
                  fill="currentColor"
                  className="font-mono text-[9px] tracking-[0.28em]"
                >
                  MIMI
                </text>
                <line
                  x1={CENTER - 16}
                  y1={CENTER + 2}
                  x2={CENTER + 16}
                  y2={CENTER + 2}
                  stroke="currentColor"
                  strokeOpacity={0.28}
                  strokeWidth={0.75}
                />
                <text
                  x={CENTER}
                  y={CENTER + 14}
                  textAnchor="middle"
                  fill="currentColor"
                  fillOpacity={0.72}
                  className="font-mono text-[7.5px] tracking-[0.22em]"
                >
                  CONTINUUM
                </text>
              </g>

              {/* Five Orbital Continuum Category Nodes */}
              {ORBITAL_NODES.map((node) => {
                const cat = prelude.continuum.categories[node.id];
                const isActive = cat.status === 'active';
                const isAvailable = cat.status === 'available';
                const isUnavailable = cat.status === 'unavailable';
                const isSelected = selectedCategoryId === node.id;

                return (
                  <g
                    key={node.id}
                    data-testid={`continuum-node-${node.id}`}
                    data-category-status={cat.status}
                    role={interactive ? 'button' : undefined}
                    tabIndex={interactive ? 0 : undefined}
                    onClick={interactive ? () => onSelectCategory?.(node.id) : undefined}
                    onKeyDown={
                      interactive
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectCategory?.(node.id);
                            }
                          }
                        : undefined
                    }
                    className={interactive ? 'cursor-pointer focus:outline-none' : undefined}
                  >
                    {/* Outer halo ring for active/available/selected states */}
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r={isSelected ? 14 : isActive ? 12 : 10}
                      fill="var(--nous-surface, #F7F7F8)"
                      stroke="currentColor"
                      strokeOpacity={
                        isSelected
                          ? 0.95
                          : isActive
                          ? 0.85
                          : isAvailable
                          ? 0.5
                          : isUnavailable
                          ? 0.28
                          : 0.22
                      }
                      strokeWidth={isActive || isSelected ? 1.2 : 0.85}
                      strokeDasharray={isUnavailable ? '2 2' : undefined}
                    />
                    {/* Inner indicator dot reflecting verified context presence */}
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r={isActive ? 4.2 : isAvailable ? 2.6 : 1.5}
                      fill="currentColor"
                      fillOpacity={
                        isActive ? 0.95 : isAvailable ? 0.55 : isUnavailable ? 0.18 : 0.2
                      }
                    />
                    {/* Category Label */}
                    <text
                      x={node.labelX}
                      y={
                        node.angleDeg === -90
                          ? node.labelY - 2
                          : node.angleDeg === 54 || node.angleDeg === 126
                          ? node.labelY + 10
                          : node.labelY + 3
                      }
                      textAnchor={node.textAnchor}
                      fill="currentColor"
                      fillOpacity={isActive ? 0.96 : isAvailable ? 0.78 : 0.48}
                      className="font-mono text-[8.5px] uppercase tracking-[0.2em]"
                    >
                      {cat.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Compact Editorial Status Typography & Honest Context Register */}
        <div className="md:col-span-7 space-y-5 border-t md:border-t-0 md:border-l border-nous-border pt-5 md:pt-0 md:pl-8">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-nous-subtle">
              <span>MIMI::YOU · {prelude.copy.eyebrow}</span>
              <span className="tabular-nums">
                {prelude.continuum.availableCategories.length}/5 THREADS AVAILABLE
              </span>
            </div>

            <h2
              data-testid="continuum-prelude-heading"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight tracking-tight"
            >
              {prelude.copy.primary}
            </h2>

            <p className="font-sans text-sm text-nous-subtle leading-relaxed max-w-prose">
              {prelude.copy.secondary}
            </p>
          </div>

          {/* Restoration Event Milestones (bound strictly to real state) */}
          <div className="border-t border-nous-border pt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
            {prelude.copy.milestones.map((milestone) => (
              <div
                key={milestone.id}
                className="flex items-center justify-between gap-3 text-xs font-sans py-1 border-b border-nous-border/50"
              >
                <span
                  className={
                    milestone.complete
                      ? 'text-nous-text'
                      : milestone.unavailable
                      ? 'text-nous-subtle line-through'
                      : 'text-nous-subtle'
                  }
                >
                  {milestone.label}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                  {milestone.unavailable
                    ? 'Unavailable'
                    : milestone.complete
                    ? 'Verified'
                    : 'In progress'}
                </span>
              </div>
            ))}
          </div>

          {/* Per-Category Continuum Availability Ledger */}
          <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-2.5 pt-1">
            {prelude.continuum.orderedCategories.map((cat) => (
              <div key={cat.id} className="space-y-0.5">
                <dt className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-subtle">
                  {cat.label}
                </dt>
                <dd className="font-sans text-xs text-nous-text tabular-nums">
                  {describeCategoryState(cat)}
                </dd>
              </div>
            ))}
          </dl>

          {/* Lacuna Register Notice (missing bound records acknowledged without silent substitution) */}
          {prelude.continuum.lacunae.length > 0 && (
            <div
              data-testid="continuum-lacuna-notice"
              className="border-t border-nous-border pt-3 text-xs font-sans text-nous-subtle leading-relaxed"
            >
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-nous-text mr-2">
                Lacuna Register
              </span>
              {prelude.continuum.lacunae.length}{' '}
              {prelude.continuum.lacunae.length === 1
                ? 'referenced record was'
                : 'referenced records were'}{' '}
              not found in the persisted archive and remain unlinked rather than silently substituted.
            </div>
          )}

          {/* Unboxed Session Channels Footer + Recovery Actions */}
          <div className="border-t border-nous-border pt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
              {statusChannels.map((ch, idx) => (
                <React.Fragment key={ch.label}>
                  {idx > 0 && <span className="mx-1.5 opacity-40">·</span>}
                  <span>
                    {ch.label}: {ch.value}
                  </span>
                </React.Fragment>
              ))}
            </div>

            {(isError || isPartial) && (onRetry || onDismiss) && (
              <div className="flex flex-wrap items-center gap-3">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    data-testid="continuum-prelude-retry"
                    className="px-3.5 py-1.5 border border-nous-text bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-[0.18em] hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    Retry restoration
                  </button>
                )}
                {onDismiss && (
                  <button
                    type="button"
                    onClick={onDismiss}
                    data-testid="continuum-prelude-dismiss"
                    className="px-3.5 py-1.5 border border-nous-border text-nous-text font-mono text-[10px] uppercase tracking-[0.18em] hover:border-nous-text transition-colors cursor-pointer"
                  >
                    Continue with clean desk
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
