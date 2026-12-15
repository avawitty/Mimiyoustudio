import React, { useCallback } from 'react';
import { Crown, KeyRound, Lock, Sparkles } from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import { useByokStatus } from '../utils/byokVault';

export type ProAtelierTier = 'atelier' | 'patron';
export type ProAtelierSurface = 'light' | 'dark';

export interface ProAtelierAccessState {
  hasAtelierAccess: boolean;
  hasPatronAccess: boolean;
  byokActive: boolean;
  openUnlockModal: (tab?: 'plans' | 'byok') => void;
}

/**
 * Shared entitlement & BYOK hook for Pro Atelier / Patron cues across
 * Studio, Scry, Zine Trailer, Deep Research, and Edition Outputs.
 */
export function useProAtelierAccess(): ProAtelierAccessState {
  const { activeTier, isAdminCurator, isPrivilegedCurator } = useUser();
  const byok = useByokStatus();

  const isStaff = Boolean(isAdminCurator || isPrivilegedCurator);
  const byokActive = Boolean(byok.active);

  const hasAtelierAccess =
    byokActive || isStaff || activeTier === 'atelier' || activeTier === 'patron';
  const hasPatronAccess = byokActive || isStaff || activeTier === 'patron';

  const openUnlockModal = useCallback((tab: 'plans' | 'byok' = 'plans') => {
    window.dispatchEvent(new CustomEvent('mimi:open-patronage', { detail: { tab } }));
  }, []);

  return {
    hasAtelierAccess,
    hasPatronAccess,
    byokActive,
    openUnlockModal,
  };
}

export interface ProAtelierBadgeProps {
  unlocked?: boolean;
  requiredTier?: ProAtelierTier;
  surface?: ProAtelierSurface;
  compact?: boolean;
  className?: string;
}

export const ProAtelierBadge: React.FC<ProAtelierBadgeProps> = ({
  unlocked = false,
  requiredTier = 'atelier',
  surface = 'light',
  compact = false,
  className = '',
}) => {
  const tierLabel = requiredTier === 'patron' ? 'Patron' : 'Atelier';
  const shortLabel = requiredTier === 'patron' ? 'PATRON' : 'PRO';

  const toneClasses = unlocked
    ? surface === 'dark'
      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
      : 'border-[#0D7A53]/30 bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300'
    : surface === 'dark'
      ? 'border-amber-300/35 bg-amber-500/15 text-amber-200'
      : 'border-[#B47A2A]/35 bg-[#B47A2A]/10 text-[#8F5B14] dark:text-amber-200';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border font-mono uppercase tracking-[0.14em] leading-none select-none whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[8.5px]' : 'px-2 py-0.5 text-[9.5px]'
      } ${toneClasses} ${className}`}
      title={
        unlocked
          ? `${tierLabel} feature unlocked`
          : `Requires ${tierLabel} membership or your own Gemini API key`
      }
    >
      {unlocked ? (
        <Sparkles size={compact ? 8 : 9} className="shrink-0" />
      ) : (
        <Crown size={compact ? 8 : 9} className="shrink-0" />
      )}
      <span>{compact ? shortLabel : `${tierLabel}${unlocked ? ' · Active' : ' · Pro'}`}</span>
    </span>
  );
};

export interface ProAtelierUnlockPromptProps {
  featureName: string;
  description: string;
  requiredTier?: ProAtelierTier;
  surface?: ProAtelierSurface;
  onOpenPlans?: () => void;
  onOpenByok?: () => void;
  testId?: string;
  className?: string;
}

export const ProAtelierUnlockPrompt: React.FC<ProAtelierUnlockPromptProps> = ({
  featureName,
  description,
  requiredTier = 'atelier',
  surface = 'light',
  onOpenPlans,
  onOpenByok,
  testId,
  className = '',
}) => {
  const { openUnlockModal } = useProAtelierAccess();
  const handlePlans = onOpenPlans ?? (() => openUnlockModal('plans'));
  const handleByok = onOpenByok ?? (() => openUnlockModal('byok'));
  const tierLabel = requiredTier === 'patron' ? 'Patron' : 'Atelier';

  const containerClasses =
    surface === 'dark'
      ? 'border-white/15 bg-white/[0.04] text-stone-100'
      : 'border-[#D9CFC0] dark:border-zinc-800 bg-[#F4EFE6]/80 dark:bg-zinc-900/70 text-nous-text';

  const subtextClasses =
    surface === 'dark' ? 'text-stone-300/90' : 'text-nous-subtle';

  const primaryBtnClasses =
    surface === 'dark'
      ? 'bg-white text-[#141413] hover:bg-stone-200'
      : 'bg-[#141413] text-white hover:bg-[#0D7A53] dark:bg-white dark:text-[#141413]';

  const secondaryBtnClasses =
    surface === 'dark'
      ? 'border-white/25 text-stone-100 hover:bg-white/10'
      : 'border-nous-border text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53]';

  return (
    <div
      data-testid={testId}
      className={`rounded-xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${containerClasses} ${className}`}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Lock size={12} className="opacity-75 shrink-0" />
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-semibold">
            {featureName}
          </span>
          <ProAtelierBadge requiredTier={requiredTier} surface={surface} compact />
        </div>
        <p className={`font-sans text-xs leading-relaxed ${subtextClasses}`}>
          {description}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handlePlans}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-[10px] uppercase tracking-[0.14em] font-semibold transition-colors cursor-pointer whitespace-nowrap ${primaryBtnClasses}`}
        >
          <Crown size={11} />
          <span>Unlock {tierLabel}</span>
        </button>
        <button
          type="button"
          onClick={handleByok}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap ${secondaryBtnClasses}`}
        >
          <KeyRound size={11} />
          <span>Use BYOK Key</span>
        </button>
      </div>
    </div>
  );
};
