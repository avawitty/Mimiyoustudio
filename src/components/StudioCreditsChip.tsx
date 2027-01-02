import React, { useCallback, useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { useUser } from '../contexts/UserContext';
import { isCloudUser } from '../services/firebase';
import {
  fetchAuthenticatedAiAccessStatus,
  type AiAccessCreditsSummary,
} from '../services/commerceClient';

export const STUDIO_CREDITS_UPDATED_EVENT = 'mimi:credits-updated';

export function dispatchStudioCreditsUpdated(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(STUDIO_CREDITS_UPDATED_EVENT));
}

export interface StudioCreditsChipProps {
  /** Surface contrast preset */
  surface?: 'light' | 'dark';
  /** Optional click override; defaults to opening Membership & Credits modal */
  onClick?: () => void;
  className?: string;
  'data-testid'?: string;
}

/**
 * Compact hairline readout showing a signed-in user's remaining Studio Credits
 * (purchased non-expiring top-up balance + remaining monthly/intro allowance).
 * Renders nothing for signed-out guests or when balance cannot be fetched.
 */
export const StudioCreditsChip: React.FC<StudioCreditsChipProps> = ({
  surface = 'light',
  onClick,
  className = '',
  'data-testid': dataTestId = 'studio-credits-chip',
}) => {
  const { user } = useUser();
  const [summary, setSummary] = useState<AiAccessCreditsSummary | null>(null);

  const refresh = useCallback(async () => {
    if (!user?.uid || !isCloudUser(user.uid)) {
      setSummary(null);
      return;
    }
    const next = await fetchAuthenticatedAiAccessStatus();
    if (next) {
      setSummary(next);
    }
  }, [user?.uid]);

  useEffect(() => {
    let cancelled = false;
    if (!user?.uid || !isCloudUser(user.uid)) {
      setSummary(null);
      return;
    }
    fetchAuthenticatedAiAccessStatus()
      .then((next) => {
        if (!cancelled && next) {
          setSummary(next);
        }
      })
      .catch(() => {
        // Non-fatal: keep chip hidden if status endpoint is unreachable
      });

    const handleRefresh = () => {
      void refresh();
    };
    window.addEventListener(STUDIO_CREDITS_UPDATED_EVENT, handleRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener(STUDIO_CREDITS_UPDATED_EVENT, handleRefresh);
    };
  }, [user?.uid, refresh]);

  if (!summary) return null;

  const isFreeOrReader = summary.tier === 'free_reader' || summary.tier === 'guest';
  const allowanceCredits = isFreeOrReader
    ? summary.introRemainingCredits
    : summary.monthlyRemainingCredits;
  const totalCredits = Math.max(0, Math.round(summary.creditBalanceCredits + allowanceCredits));

  const titleParts = [
    summary.creditBalanceCredits > 0
      ? `${summary.creditBalanceCredits.toLocaleString()} top-up credits`
      : null,
    allowanceCredits > 0
      ? `${allowanceCredits.toLocaleString()} ${isFreeOrReader ? 'intro' : 'monthly'} allowance credits`
      : null,
    summary.dailyRemainingCredits > 0 && !isFreeOrReader
      ? `${summary.dailyRemainingCredits.toLocaleString()} left today`
      : null,
  ].filter(Boolean);

  const tooltip =
    titleParts.length > 0
      ? `Studio Credits: ${titleParts.join(' · ')} — click for plans & top-ups`
      : 'No Studio Credits remaining — click for plans & top-ups';

  const handleOpen = () => {
    if (onClick) {
      onClick();
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mimi:open-patronage', { detail: { tab: 'plans' } }));
    }
  };

  const isDark = surface === 'dark';

  return (
    <button
      type="button"
      data-testid={dataTestId}
      onClick={handleOpen}
      title={tooltip}
      aria-label={`Studio Credits: ${totalCredits.toLocaleString()} remaining. Open plans and top-ups.`}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[10px] tabular-nums tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-md ${
        isDark
          ? totalCredits > 0
            ? 'border-white/15 bg-white/[0.04] text-white/85 hover:border-[#D5A3C5]/60 hover:text-white'
            : 'border-amber-400/40 bg-amber-950/30 text-amber-200 hover:border-amber-300'
          : totalCredits > 0
          ? 'border-nous-border bg-nous-surface text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53]'
          : 'border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:border-amber-600'
      } ${className}`}
    >
      <Coins size={11} className={isDark ? 'text-[#D5A3C5] shrink-0' : 'text-[#0D7A53] shrink-0'} />
      <span>{totalCredits.toLocaleString()} cr</span>
    </button>
  );
};
