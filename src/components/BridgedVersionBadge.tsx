import React from 'react';
import { GitBranch } from 'lucide-react';
import type { ContinuumBridgeLineage } from '../types';
import { formatBridgedVersionLabel } from '../utils/continuumBridge';

interface BridgedVersionBadgeProps {
  lineage: ContinuumBridgeLineage;
  variant?: 'workspace' | 'reader' | 'compact';
  onBridgeFurther?: () => void;
  className?: string;
}

export const BridgedVersionBadge: React.FC<BridgedVersionBadgeProps> = ({
  lineage,
  variant = 'workspace',
  onBridgeFurther,
  className = '',
}) => {
  const label = formatBridgedVersionLabel(lineage);
  const extraCount = Math.max(0, lineage.bridgedZines.length - 1);

  if (variant === 'compact') {
    return (
      <span
        data-testid="bridged-version-badge"
        title={`Bridged from "${lineage.parentTitle}"${
          lineage.parentHandle ? ` by @${lineage.parentHandle}` : ''
        }${extraCount > 0 ? ` + ${extraCount} more` : ''}`}
        className={`inline-flex items-center gap-1 rounded-lg border border-[#6E2C5D]/35 bg-[#4B1D3F]/10 dark:bg-[#4B1D3F]/30 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#4B1D3F] dark:text-[#F3D9EA] font-semibold ${className}`}
      >
        <GitBranch size={10} className="shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  const isReader = variant === 'reader';

  return (
    <div
      data-testid="bridged-version-strip"
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
        isReader
          ? 'border-[#6E2C5D]/25 bg-[#FAF6F9] text-[#2B1726]'
          : 'border-[#6E2C5D]/30 bg-[#FAF6F9] dark:bg-[#4B1D3F]/20 text-nous-text'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1 rounded-md bg-[#4B1D3F] text-[#FAF5F8] px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] font-semibold shrink-0">
          <GitBranch size={10} className="shrink-0" />
          <span>{label}</span>
        </span>
        <span className="font-serif text-[13px] leading-snug truncate">
          {lineage.kind === 'bridged_fork' ? 'Forked from ' : 'From '}
          {lineage.parentSlug ? (
            <a
              href={`/z/${encodeURIComponent(lineage.parentSlug)}`}
              className="italic font-medium underline decoration-[#6E2C5D]/40 underline-offset-2 hover:decoration-[#4B1D3F]"
            >
              “{lineage.parentTitle}”
            </a>
          ) : (
            <span className="italic font-medium">“{lineage.parentTitle}”</span>
          )}
          {lineage.parentHandle ? (
            <span className="font-mono text-[10px] opacity-75 ml-1">
              @{lineage.parentHandle.replace(/^@+/, '')}
            </span>
          ) : null}
          {extraCount > 0 ? (
            <span className="font-mono text-[10px] opacity-75 ml-1.5">
              +{extraCount} in Continuum
            </span>
          ) : null}
        </span>
        {lineage.bridgeNote ? (
          <span
            className={`font-serif italic text-[12px] truncate ${
              isReader ? 'text-neutral-600' : 'text-nous-subtle'
            }`}
          >
            — {lineage.bridgeNote}
          </span>
        ) : null}
      </div>

      {onBridgeFurther && (
        <button
          type="button"
          data-testid="bridged-version-continue-btn"
          onClick={onBridgeFurther}
          className="inline-flex items-center gap-1 rounded-lg border border-[#6E2C5D]/35 bg-white/80 dark:bg-black/25 hover:border-[#4B1D3F] px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] font-semibold text-[#4B1D3F] dark:text-[#F3D9EA] transition-colors cursor-pointer shrink-0"
        >
          <GitBranch size={10} />
          <span>Bridge Further</span>
        </button>
      )}
    </div>
  );
};
