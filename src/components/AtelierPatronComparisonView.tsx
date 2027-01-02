import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, CreditCard, ExternalLink, Loader2, Minus } from 'lucide-react';
import {
  BillingInterval,
  PATRONAGE_PLANS,
  PatronagePlanId,
  resolvePlanDisplayPricing,
} from '../data/patronageData';
import {
  ATELIER_VS_PATRON_SECTIONS,
  TIER_LIMIT_PROFILES,
  WORKLOAD_PRESETS,
  calculateWorkloadCredits,
} from '../data/tierComparisonData';
import { QuickActionToolbar } from './QuickActionToolbar';
import { useUser } from '../contexts/UserContext';

export interface AtelierPatronComparisonViewProps {
  billingInterval: BillingInterval;
  effectiveActiveTier: string;
  isPrivilegedCurator: boolean;
  hasBillingProfile: boolean;
  checkoutPlanId: PatronagePlanId | null;
  onSelectPlan: (planId: 'atelier' | 'patron') => void;
  onOpenBillingPortal: () => void;
  onBackToPlans: () => void;
  onOpenByok: () => void;
}

export const AtelierPatronComparisonView: React.FC<AtelierPatronComparisonViewProps> = ({
  billingInterval,
  effectiveActiveTier,
  isPrivilegedCurator,
  hasBillingProfile,
  checkoutPlanId,
  onSelectPlan,
  onOpenBillingPortal,
  onBackToPlans,
  onOpenByok,
}) => {
  const { user } = useUser();
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'balanced';
    const param = new URLSearchParams(window.location.search).get('preset');
    return param && WORKLOAD_PRESETS.some((p) => p.id === param) ? param : 'balanced';
  });

  const atelierPlan = useMemo(() => PATRONAGE_PLANS.find((p) => p.id === 'atelier')!, []);
  const patronPlan = useMemo(() => PATRONAGE_PLANS.find((p) => p.id === 'patron')!, []);
  const atelierPricing = resolvePlanDisplayPricing(atelierPlan, billingInterval);
  const patronPricing = resolvePlanDisplayPricing(patronPlan, billingInterval);

  const atelierLimits = TIER_LIMIT_PROFILES.atelier;
  const patronLimits = TIER_LIMIT_PROFILES.patron;

  const selectedPreset = useMemo(
    () => WORKLOAD_PRESETS.find((p) => p.id === selectedPresetId) || WORKLOAD_PRESETS[0],
    [selectedPresetId]
  );

  const estimatedCredits = useMemo(
    () => calculateWorkloadCredits(selectedPreset),
    [selectedPreset]
  );

  const recommendedForPreset: 'atelier' | 'patron' | 'patron_plus_topup' = useMemo(() => {
    if (estimatedCredits <= atelierLimits.monthlyCredits) return 'atelier';
    if (estimatedCredits <= patronLimits.monthlyCredits) return 'patron';
    return 'patron_plus_topup';
  }, [estimatedCredits, atelierLimits.monthlyCredits, patronLimits.monthlyCredits]);

  const comparisonShareUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://mimi.you';
    return `${origin}/?open=membership&tab=compare&preset=${encodeURIComponent(selectedPreset.id)}`;
  }, [selectedPreset.id]);

  const maxMonthly = patronLimits.monthlyCredits;
  const maxDaily = patronLimits.dailyCredits;

  const renderTierAction = (tierId: 'atelier' | 'patron') => {
    const plan = tierId === 'atelier' ? atelierPlan : patronPlan;
    const isCurrentActive = effectiveActiveTier === tierId;
    const isBusy = checkoutPlanId === tierId;

    return (
      <button
        type="button"
        data-testid={`compare-select-${tierId}`}
        disabled={checkoutPlanId !== null && !isCurrentActive}
        onClick={() => {
          if (isCurrentActive && hasBillingProfile) {
            onOpenBillingPortal();
            return;
          }
          if (!isCurrentActive) {
            onSelectPlan(tierId);
          }
        }}
        className={`w-full min-h-[42px] py-2.5 px-4 rounded-xl font-sans text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
          isCurrentActive
            ? 'border border-[#0D7A53]/60 text-[#0D7A53] dark:text-emerald-400 bg-transparent'
            : tierId === 'patron'
            ? 'bg-nous-text text-nous-base hover:opacity-90'
            : 'border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base'
        }`}
      >
        {isBusy ? (
          <Loader2 size={14} className="animate-spin" />
        ) : isCurrentActive && hasBillingProfile ? (
          <ExternalLink size={14} />
        ) : (
          <CreditCard size={14} />
        )}
        <span>
          {isCurrentActive && isPrivilegedCurator
            ? 'Active · Curator Discernment'
            : isCurrentActive && hasBillingProfile
            ? `Manage ${tierId === 'atelier' ? 'Atelier' : 'Patron'}`
            : isCurrentActive
            ? `Active Plan · ${tierId === 'atelier' ? 'Atelier' : 'Patron'}`
            : tierId === 'atelier'
            ? 'Choose Atelier'
            : 'Choose Patron'}
        </span>
      </button>
    );
  };

  return (
    <div data-testid="atelier-patron-comparison-view" className="space-y-8">
      {/* Intro & Back Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-nous-border/70">
        <div className="space-y-1.5 max-w-2xl">
          <button
            type="button"
            onClick={onBackToPlans}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap shrink-0 mb-1"
          >
            <ArrowLeft size={13} />
            <span>Back to all plans &amp; credit packs</span>
          </button>
          <h3
            style={{ textWrap: 'balance' }}
            className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug"
          >
            Atelier vs. Proscenium Patron
          </h3>
          <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed">
            A direct look at monthly Studio Credits, daily pace caps, throughput limits, and
            publishing rights. Both tiers let you top up with non-expiring credits or connect your
            own API key anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenByok}
          className="font-mono text-[11px] text-nous-text underline underline-offset-4 hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-end"
        >
          Or compare self-funded BYOK
        </button>
      </div>

      {/* Side-by-Side Limit Overview */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        {(
          [
            {
              tierId: 'atelier' as const,
              limits: atelierLimits,
              pricing: atelierPricing,
              note: 'Solo creative practice',
            },
            {
              tierId: 'patron' as const,
              limits: patronLimits,
              pricing: patronPricing,
              note: 'Highest tier · 2.25× monthly credits',
            },
          ] as const
        ).map(({ tierId, limits, pricing, note }) => {
          const isPatron = tierId === 'patron';
          const isCurrentActive = effectiveActiveTier === tierId;
          const monthlyPct = Math.round((limits.monthlyCredits / maxMonthly) * 100);
          const dailyPct = Math.round((limits.dailyCredits / maxDaily) * 100);

          return (
            <div
              key={tierId}
              data-testid={`compare-card-${tierId}`}
              className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${
                isPatron
                  ? 'border-[#0D7A53]/60 bg-nous-base/50'
                  : 'border-nous-border/80 bg-nous-base/25'
              }`}
            >
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-nous-subtle">
                    <span>{note}</span>
                    {isCurrentActive && (
                      <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                        Current Plan
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif italic text-2xl text-nous-text leading-snug">
                    {limits.emoji} {limits.name}
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {limits.idealFor}
                  </p>
                </div>

                <div className="py-3 border-y border-nous-border/60 flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-serif text-3xl text-nous-text tabular-nums">
                      {pricing.primaryPrice}
                    </span>
                    <span className="font-mono text-xs text-nous-subtle">
                      {pricing.cadenceLabel}
                    </span>
                  </div>
                  <span className="font-mono text-[10.5px] text-nous-subtle text-right">
                    {billingInterval === 'year'
                      ? `${pricing.billingSubtext.split(' · ')[0]}`
                      : 'Monthly · Cancel anytime'}
                  </span>
                </div>

                {/* Proportional Allowance Bars */}
                <div className="space-y-3 font-mono text-[11px] tabular-nums">
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-nous-subtle">Monthly allowance</span>
                      <span className="text-nous-text font-medium">
                        {limits.monthlyCredits.toLocaleString()} credits / mo
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-nous-border/50 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-transform duration-200 origin-left ${
                          isPatron ? 'bg-[#0D7A53]' : 'bg-nous-text/75'
                        }`}
                        style={{ transform: `scaleX(${monthlyPct / 100})` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-nous-subtle">Daily pace cap</span>
                      <span className="text-nous-text font-medium">
                        {limits.dailyCredits.toLocaleString()} credits / day
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-nous-border/50 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-transform duration-200 origin-left ${
                          isPatron ? 'bg-[#0D7A53]' : 'bg-nous-text/75'
                        }`}
                        style={{ transform: `scaleX(${dailyPct / 100})` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-nous-subtle pt-0.5">
                    <span>{limits.dailyRequests.toLocaleString()} req/day</span>
                    <span aria-hidden="true">·</span>
                    <span>{limits.requestsPerMinute} req/min</span>
                    <span aria-hidden="true">·</span>
                    <span>{limits.maxConcurrent} parallel</span>
                  </div>
                </div>
              </div>

              {renderTierAction(tierId)}
            </div>
          );
        })}
      </section>

      {/* Interactive Monthly Workload Fit Estimator */}
      <section
        data-testid="compare-workload-estimator"
        className="pt-6 border-t border-nous-border/70 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="font-mono text-[11px] tracking-wider text-nous-subtle">
              Quick Fit Estimator
            </p>
            <h4 className="font-serif italic text-xl text-nous-text">
              Check Which Tier Matches Your Typical Month
            </h4>
          </div>

          <div
            role="group"
            aria-label="Typical monthly workload presets"
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border/70"
          >
            {WORKLOAD_PRESETS.map((preset) => {
              const active = preset.id === selectedPreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedPresetId(preset.id)}
                  className={`px-3 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-nous-surface text-nous-text border border-nous-border/80 shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="py-4 border-y border-nous-border/60 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 space-y-1.5">
            <p className="font-sans text-xs text-nous-text font-medium">
              {selectedPreset.description}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums text-nous-subtle">
              <span>{selectedPreset.liteRenders} lite renders</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPreset.standardRenders} standard plates</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPreset.hiResPlates} hi-res plates</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPreset.trailers5s} trailers (5s)</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPreset.soundtracks} soundtrack clips</span>
            </div>
          </div>

          <div className="lg:col-span-5 lg:text-right space-y-1">
            <div className="font-mono text-sm text-nous-text font-medium tabular-nums">
              ~{estimatedCredits.toLocaleString()} credits / month
            </div>
            <p className="font-sans text-xs text-[#0D7A53] dark:text-emerald-400">
              {recommendedForPreset === 'atelier'
                ? `Fits comfortably inside Atelier (${atelierLimits.monthlyCredits} credits/mo) with ${atelierLimits.monthlyCredits - estimatedCredits} credits to spare.`
                : recommendedForPreset === 'patron'
                ? `Exceeds Atelier by ${estimatedCredits - atelierLimits.monthlyCredits} credits — Patron (${patronLimits.monthlyCredits} credits/mo) covers the full month.`
                : `Exceeds Patron by ${estimatedCredits - patronLimits.monthlyCredits} credits — pair Patron with a one-time Studio Credit top-up pack.`}
            </p>
          </div>

          <div className="lg:col-span-12 pt-3 border-t border-nous-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="font-mono text-[10.5px] text-nous-subtle">
              Selected profile: {selectedPreset.label} (~{estimatedCredits.toLocaleString()} credits/mo)
            </span>
            <QuickActionToolbar
              itemId={`tier-compare-${selectedPreset.id}`}
              title={`Atelier vs. Patron — ${selectedPreset.label}`}
              shareUrl={comparisonShareUrl}
              shareText={`Mimi Atelier (400 credits/mo) vs. Patron (900 credits/mo) — "${selectedPreset.label}" needs ~${estimatedCredits.toLocaleString()} credits/mo.`}
              userId={user?.uid}
              tags={['membership', 'tier-comparison', selectedPreset.id]}
              compact
              data-testid="compare-quick-action-toolbar"
            />
          </div>
        </div>
      </section>

      {/* Structured Hairline Comparison Sections */}
      <div className="space-y-8">
        {ATELIER_VS_PATRON_SECTIONS.map((section) => (
          <section key={section.id} className="space-y-3">
            <div className="space-y-0.5">
              <p className="font-mono text-[11px] tracking-wider text-nous-subtle">
                {section.index}. {section.title}
              </p>
              <p className="font-sans text-xs text-nous-subtle">{section.subtitle}</p>
            </div>

            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full min-w-[540px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-nous-border text-[11px] font-mono text-nous-subtle">
                    <th className="py-2.5 pr-4 font-medium w-[44%]">Capability / Limit</th>
                    <th className="py-2.5 px-3 font-medium w-[28%]">
                      Atelier {atelierLimits.emoji}
                    </th>
                    <th className="py-2.5 pl-3 font-medium text-nous-text w-[28%]">
                      Patron {patronLimits.emoji}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-nous-border/60">
                  {section.rows.map((row) => (
                    <tr key={row.id} className="align-top">
                      <td className="py-3 pr-4">
                        <div className="font-sans text-xs font-medium text-nous-text">
                          {row.label}
                        </div>
                        {row.detail && (
                          <div className="font-sans text-[11px] text-nous-subtle mt-0.5 leading-relaxed">
                            {row.detail}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11.5px] tabular-nums text-nous-subtle">
                        <span className="inline-flex items-start gap-1.5">
                          {row.atelier === 'Not included' ? (
                            <Minus size={13} className="mt-0.5 shrink-0 opacity-60" />
                          ) : row.atelier === 'Included' ? (
                            <Check
                              size={13}
                              className="mt-0.5 shrink-0 text-[#0D7A53] dark:text-emerald-400"
                            />
                          ) : null}
                          <span
                            className={
                              row.atelier === 'Not included'
                                ? 'text-nous-subtle/80'
                                : 'text-nous-text'
                            }
                          >
                            {row.atelier}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 pl-3 font-mono text-[11.5px] tabular-nums text-nous-text">
                        <div className="flex flex-col gap-0.5">
                          <span className="inline-flex items-start gap-1.5 font-medium">
                            {row.patron === 'Included' && (
                              <Check
                                size={13}
                                className="mt-0.5 shrink-0 text-[#0D7A53] dark:text-emerald-400"
                              />
                            )}
                            <span>{row.patron}</span>
                          </span>
                          {row.patronAdvantage && (
                            <span className="text-[10.5px] text-[#0D7A53] dark:text-emerald-400">
                              {row.patronAdvantage}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

      {/* Bottom Decision Strip */}
      <div className="pt-5 border-t border-nous-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-xl">
          All credit limits reset automatically on the 1st of each UTC month (daily pace resets at
          00:00 UTC). Need more capacity for a single drop? Add a non-expiring Studio Credit pack
          from the main plans view without upgrading tiers.
        </p>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="w-40">{renderTierAction('atelier')}</div>
          <div className="w-40">{renderTierAction('patron')}</div>
        </div>
      </div>
    </div>
  );
};
