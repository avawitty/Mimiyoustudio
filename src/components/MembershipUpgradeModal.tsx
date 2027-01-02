import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Key,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import { useUser } from '../contexts/UserContext';
import { loadLocalSovereignApiKeys } from '../utils/sovereignApiVault';
import {
  BillingInterval,
  EDITORIAL_PAYMENT_COMMENTARY,
  FREE_READER_BASELINE,
  MIMI_KEY_PILLARS,
  PATRONAGE_PLANS,
  PatronagePlanId,
  buildMimiAttributionParam,
  resolvePlanDisplayPricing,
} from '../data/patronageData';
import {
  CREDIT_PACKS,
  formatPackPriceUsd,
  type CreditPackId,
} from '../data/creditPacks';
import { getTierDisplayMeta } from '../utils/founderAndTierDiscernment';
import {
  fetchAuthenticatedAiAccessStatus,
  formatOperationalStateMeta,
  openAuthenticatedBillingPortal,
  startAuthenticatedCreditPackCheckout,
  startAuthenticatedStripeCheckout,
  type AiAccessCreditsSummary,
} from '../services/commerceClient';
import { dispatchStudioCreditsUpdated } from './StudioCreditsChip';
import type { CommerceOperationalUiState } from '../types/commerce';
import {
  buildEditorialCheckpoint,
  EditorialCheckpointSpec,
  recordAuthorizedOperation,
  reconcileOperationResult,
} from '../utils/editorialCheckpoint';
import { EditorialCheckpointModal } from './EditorialCheckpointModal';
import { ByokVaultPanel } from './ByokVaultPanel';
import { hydrateAccountByokVault } from '../utils/byokVault';
import type { MembershipReviewContext } from '../utils/membershipGating';
import { AtelierPatronComparisonView } from './AtelierPatronComparisonView';

export type MembershipModalTab = 'plans' | 'compare' | 'mimi-key' | 'byok';

export interface MembershipUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpgradeSuccess?: () => void;
  onOpenKeyVault?: () => void;
  initialTab?: MembershipModalTab;
  context?: MembershipReviewContext | null;
}

export const MembershipUpgradeModal: React.FC<MembershipUpgradeModalProps> = ({
  isOpen,
  onClose,
  onOpenKeyVault,
  initialTab = 'plans',
  context = null,
}) => {
  const {
    user,
    profile,
    linkAccount,
    commerceSnapshot,
    stripeReadiness,
    activeTier,
    isPrivilegedCurator,
    refreshCommerceSnapshot,
  } = useUser();
  const uid = user?.uid || 'ghost_user';
  const isSignedInAccount = Boolean(user && !user.isAnonymous && !uid.startsWith('ghost_'));

  const [activeTab, setActiveTab] = useState<MembershipModalTab>(initialTab);
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('month');
  const [checkoutPlanId, setCheckoutPlanId] = useState<PatronagePlanId | null>(null);
  const [checkoutCreditPackId, setCheckoutCreditPackId] = useState<CreditPackId | null>(null);
  const [creditsSummary, setCreditsSummary] = useState<AiAccessCreditsSummary | null>(null);
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [isSigningInForCheckout, setIsSigningInForCheckout] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'info' | 'error' | 'auth';
    title: string;
    detail: string;
  } | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [pendingSubscribeCheckpoint, setPendingSubscribeCheckpoint] = useState<{
    planId: PatronagePlanId;
    spec: EditorialCheckpointSpec;
  } | null>(null);

  const [isHydratingByok, setIsHydratingByok] = useState(false);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setStatusNotice(null);
    refreshCommerceSnapshot().catch(() => {});
    if (isSignedInAccount) {
      fetchAuthenticatedAiAccessStatus()
        .then((summary) => {
          setCreditsSummary(summary);
          dispatchStudioCreditsUpdated();
        })
        .catch(() => {});
    } else {
      setCreditsSummary(null);
    }
  }, [isOpen, initialTab, isSignedInAccount, refreshCommerceSnapshot]);

  // Load persisted encrypted BYOK settings from Firestore via services/firebase.ts
  useEffect(() => {
    if (!isOpen || !isSignedInAccount || !uid) return;
    let active = true;
    setIsHydratingByok(true);
    hydrateAccountByokVault(uid)
      .catch(() => {})
      .finally(() => {
        if (active) setIsHydratingByok(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, activeTab, isSignedInAccount, uid]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const activeMimiKey = useMemo(() => {
    if (!isOpen) return null;
    try {
      const keys = loadLocalSovereignApiKeys(uid);
      return keys.find((k) => k.isValid) || null;
    } catch {
      return null;
    }
  }, [isOpen, uid]);

  const attributionPreview = useMemo(
    () => buildMimiAttributionParam(activeMimiKey?.keyPrefix, profile?.handle || 'subject_01'),
    [activeMimiKey, profile?.handle]
  );

  if (!isOpen) return null;

  const recurringPlans = PATRONAGE_PLANS.filter((p) => p.mode === 'subscription');
  const spotlightPlan = PATRONAGE_PLANS.find((p) => p.id === 'spotlight')!;
  const spotlightPricing = resolvePlanDisplayPricing(spotlightPlan, billingInterval);

  const effectiveActiveTier = isSignedInAccount ? activeTier : 'free_reader';
  const activeTierMeta = getTierDisplayMeta(effectiveActiveTier, {
    isGhost: !isSignedInAccount,
    isPrivilegedCurator: isSignedInAccount && isPrivilegedCurator,
  });

  const effectiveUiState: CommerceOperationalUiState = checkoutPlanId
    ? 'checkout_processing'
    : commerceSnapshot?.operationalState ||
      (isPrivilegedCurator ? 'entitlement_activated' : 'available_for_purchase');
  const uiStateMeta = formatOperationalStateMeta(
    effectiveUiState,
    stripeReadiness?.checkoutReady
  );

  const executeCheckout = async (
    planId: PatronagePlanId,
    checkpointSpec: EditorialCheckpointSpec
  ) => {
    setStatusNotice(null);
    const chosen = PATRONAGE_PLANS.find((p) => p.id === planId);
    const opRecord = recordAuthorizedOperation({
      spec: checkpointSpec,
      subjectLabel: `${chosen?.name || planId} (${billingInterval})`,
    });

    setCheckoutPlanId(planId);
    try {
      const result = await startAuthenticatedStripeCheckout({
        planId,
        billingInterval,
        mimiKeyPrefix: activeMimiKey?.keyPrefix || undefined,
      });

      if (result.ok) {
        reconcileOperationResult(opRecord.id, {
          status: 'completed',
          actualResultSummary: `Opened Stripe Checkout session for ${chosen?.name || planId}.`,
        });
        window.location.assign(result.url);
        return;
      }

      reconcileOperationResult(opRecord.id, {
        status: 'failed',
        actualResultSummary: result.error,
      });

      if (
        result.status === 503 ||
        result.code === 'STRIPE_NOT_CONFIGURED' ||
        result.code === 'STRIPE_PRICE_MAPPING_MISSING'
      ) {
        setStatusNotice({
          tone: 'info',
          title: `${chosen?.name || 'Selected offer'} · Online checkout currently offline`,
          detail: result.error,
        });
      } else {
        setStatusNotice({
          tone: 'error',
          title: 'Unable to open checkout',
          detail: result.error,
        });
      }
    } finally {
      setCheckoutPlanId(null);
    }
  };

  const handleSelectCheckout = (planId: PatronagePlanId) => {
    setStatusNotice(null);
    const chosen = PATRONAGE_PLANS.find((p) => p.id === planId);
    if (!chosen) return;

    if (!isSignedInAccount) {
      setStatusNotice({
        tone: 'auth',
        title: `Sign in to join ${chosen.name}`,
        detail:
          'Connect a verified Google account so Stripe can bind your membership, receipts, and entitlements to your Mimi handle before checkout opens.',
      });
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const pricing = resolvePlanDisplayPricing(chosen, billingInterval);
    const isOneTime = chosen.mode === 'payment';
    const intervalLabel = isOneTime
      ? 'One-time placement pass'
      : billingInterval === 'year'
      ? 'Annual recurring subscription'
      : 'Monthly recurring subscription';
    const renewalTerms = isOneTime
      ? 'Single charge only. Never converts into recurring billing.'
      : `Renews automatically (${pricing.billingSubtext}). Cancel anytime from the Stripe Billing Portal before the next billing cycle.`;

    const spec = buildEditorialCheckpoint({
      actionType: 'subscribe',
      planName: chosen.name,
      priceDisplay: pricing.primaryPrice,
      billingIntervalLabel: intervalLabel,
      renewalTerms,
      accountEmailOrHandle: isSignedInAccount
        ? user?.email || profile?.handle || uid
        : null,
      checkoutReady: Boolean(stripeReadiness?.checkoutReady),
    });

    setPendingSubscribeCheckpoint({ planId, spec });
  };

  const handleBuyCreditPack = async (packId: CreditPackId) => {
    setStatusNotice(null);
    const pack = CREDIT_PACKS.find((p) => p.packId === packId);
    if (!pack) return;

    if (!isSignedInAccount) {
      setStatusNotice({
        tone: 'auth',
        title: `Sign in to add ${pack.credits.toLocaleString()} Studio Credits`,
        detail:
          'Connect a verified Google account so your non-expiring Studio Credits and receipt stay tied to your Mimi handle before checkout opens.',
      });
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCheckoutCreditPackId(packId);
    try {
      const result = await startAuthenticatedCreditPackCheckout(packId);
      if (result.ok) {
        window.location.assign(result.url);
        return;
      }
      setStatusNotice({
        tone: result.status === 503 ? 'info' : 'error',
        title:
          result.status === 503
            ? `${pack.name} · Online checkout currently offline`
            : 'Unable to open credit pack checkout',
        detail: result.error,
      });
      scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setCheckoutCreditPackId(null);
    }
  };

  const handleOpenBillingPortal = async () => {
    setIsOpeningPortal(true);
    setStatusNotice(null);
    try {
      const result = await openAuthenticatedBillingPortal();
      if (result.ok) {
        window.location.assign(result.url);
        return;
      }
      setStatusNotice({
        tone: result.status === 503 ? 'info' : 'error',
        title: 'Stripe Customer Billing Portal',
        detail: result.error,
      });
    } finally {
      setIsOpeningPortal(false);
    }
  };

  const handleAnchorGoogleAccount = async () => {
    setIsSigningInForCheckout(true);
    try {
      await linkAccount();
      await refreshCommerceSnapshot().catch(() => {});
      setStatusNotice({
        tone: 'info',
        title: 'Account verified with Google',
        detail: 'Your session is now anchored. Select your preferred patronage tier or Single-Issue Spotlight below.',
      });
    } catch (err: any) {
      setStatusNotice({
        tone: 'error',
        title: 'Google sign-in was not completed',
        detail: err?.message || 'Please complete Google sign-in to proceed to Stripe Checkout.',
      });
    } finally {
      setIsSigningInForCheckout(false);
    }
  };

  const handleCopyAttributionSample = async () => {
    const sampleUrl = `https://mimi.you/z/field-notes${attributionPreview.querySample}`;
    try {
      await navigator.clipboard.writeText(sampleUrl);
    } catch {
      // Clipboard fallback ignored in restricted frames
    }
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2200);
  };

  const readinessLabel = stripeReadiness
    ? stripeReadiness.checkoutReady
      ? stripeReadiness.mode === 'live'
        ? 'Live Checkout Open'
        : 'Test Checkout (Sandbox)'
      : 'Checkout Offline'
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="membership-modal-title"
      data-testid="membership-upgrade-modal"
      className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-5xl sm:my-auto paper-card bg-nous-surface text-nous-text rounded-t-3xl sm:rounded-3xl border-t sm:border border-nous-border/80 shadow-xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Mobile Sheet Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-nous-border" />
        </div>

        {/* Modal Masthead */}
        <div className="px-4 sm:px-8 pt-3 sm:pt-6 pb-3.5 sm:pb-4 border-b border-nous-border/70 flex flex-col gap-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] sm:text-[11px] tracking-wider text-nous-subtle">
                <MimiWordmark height={16} title={null} className="text-nous-text shrink-0" />
                <span aria-hidden="true">·</span>
                <span>Patronage &amp; Provenance</span>
                {readinessLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid="stripe-operational-readiness-label"
                      className={
                        stripeReadiness?.checkoutReady
                          ? 'text-[#0D7A53] dark:text-emerald-400'
                          : 'text-nous-subtle'
                      }
                    >
                      {readinessLabel}
                    </span>
                  </>
                )}
              </div>
              <h2
                id="membership-modal-title"
                style={{ textWrap: 'balance' }}
                className="font-serif italic text-xl sm:text-3xl text-nous-text leading-snug"
              >
                {context?.headline || 'Sustaining Independent Inquiry & Cultural Publishing'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Membership and Patronage Modal"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-full border border-nous-border/80 flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer shrink-0"
            >
              <X size={18} className="sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* Primary Modal Navigation Tabs */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
            <div
              role="tablist"
              aria-label="Patronage and Mimi Key & Identity Sections"
              className="flex sm:inline-flex items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border/70 overflow-x-auto no-scrollbar max-w-full"
            >
              <button
                role="tab"
                type="button"
                aria-selected={activeTab === 'plans'}
                onClick={() => setActiveTab('plans')}
                className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'plans'
                    ? 'bg-nous-text text-nous-base shadow-2xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                01. Membership &amp; Proscenium
              </button>
              <button
                role="tab"
                type="button"
                data-testid="membership-modal-compare-tab"
                aria-selected={activeTab === 'compare'}
                onClick={() => {
                  setActiveTab('compare');
                  scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'compare'
                    ? 'bg-nous-text text-nous-base shadow-2xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                02. Atelier vs. Patron
              </button>
              <button
                role="tab"
                type="button"
                aria-selected={activeTab === 'mimi-key'}
                onClick={() => setActiveTab('mimi-key')}
                className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'mimi-key'
                    ? 'bg-nous-text text-nous-base shadow-2xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                03. Mimi Key &amp; Identity
              </button>
              <button
                role="tab"
                type="button"
                data-testid="membership-modal-byok-tab"
                aria-selected={activeTab === 'byok'}
                onClick={() => setActiveTab('byok')}
                className={`min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'byok'
                    ? 'bg-nous-text text-nous-base shadow-2xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                04. BYOK (Self-Funded)
              </button>
            </div>

            {(activeTab === 'plans' || activeTab === 'compare') && (
              <div
                role="group"
                aria-label="Billing Interval"
                className="inline-flex self-start sm:self-auto items-center gap-1 p-1 rounded-xl bg-nous-base border border-nous-border/70"
              >
                <button
                  type="button"
                  aria-pressed={billingInterval === 'month'}
                  onClick={() => setBillingInterval('month')}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    billingInterval === 'month'
                      ? 'bg-nous-surface text-nous-text border border-nous-border/80 shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  aria-pressed={billingInterval === 'year'}
                  onClick={() => setBillingInterval('year')}
                  className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    billingInterval === 'year'
                      ? 'bg-nous-surface text-nous-text border border-nous-border/80 shadow-2xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Annual · Save up to 22%
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Editorial Body */}
        <div
          ref={scrollBodyRef}
          className="px-4 sm:px-8 py-4 sm:py-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain space-y-5 sm:space-y-6"
        >
          {/* Explicit 6-State Account Fulfillment Banner when active or requiring action */}
          {((commerceSnapshot && effectiveUiState !== 'available_for_purchase') ||
            isPrivilegedCurator ||
            checkoutPlanId) ? (
            <div
              data-testid="commerce-operational-state-banner"
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                effectiveUiState === 'billing_action_required'
                  ? 'bg-rose-950/10 border-rose-500/40'
                  : 'bg-nous-base/60 border-nous-border/80'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                  <span className={uiStateMeta.toneClass}>{uiStateMeta.label}</span>
                  <span aria-hidden="true" className="text-nous-subtle">
                    ·
                  </span>
                  <span className="text-nous-text font-medium" data-testid="active-tier-discernment-label">
                    {activeTierMeta.badgeLabel}
                  </span>
                </div>
                <p className="font-serif italic text-base text-nous-text">
                  {checkoutPlanId
                    ? 'Preparing authenticated Stripe Checkout session…'
                    : commerceSnapshot?.operationalHeadline ||
                      (isPrivilegedCurator
                        ? 'Proscenium Patron & House 🦢 Active · Curator Discernment'
                        : undefined)}
                </p>
                {!checkoutPlanId &&
                  (commerceSnapshot?.operationalCommentary || isPrivilegedCurator) && (
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      {commerceSnapshot?.operationalCommentary ||
                        'Highest-tier Proscenium Patron & House 🦢 discernment, Foundational Folio curation rights, Cloud Stand synchronization, and full Mimi Key scopes are active.'}
                    </p>
                  )}
              </div>

              {commerceSnapshot?.billingProfile && (
                <button
                  type="button"
                  disabled={isOpeningPortal}
                  onClick={handleOpenBillingPortal}
                  className="px-3.5 py-2 rounded-xl border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isOpeningPortal ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <ExternalLink size={13} />
                  )}
                  <span>Manage Billing &amp; Invoices</span>
                </button>
              )}
            </div>
          ) : null}

          {statusNotice && (
            <div
              role="status"
              data-testid="stripe-checkout-status-notice"
              className={`p-4 rounded-2xl border space-y-2.5 ${
                statusNotice.tone === 'error'
                  ? 'bg-rose-950/10 border-rose-500/40 text-nous-text'
                  : 'bg-nous-base/80 border-nous-border text-nous-text'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {statusNotice.tone === 'error' && (
                    <AlertCircle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                  <p className="font-serif italic text-lg text-nous-text">{statusNotice.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusNotice(null)}
                  aria-label="Dismiss checkout status notice"
                  className="text-nous-subtle hover:text-nous-text p-1 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                {statusNotice.detail}
              </p>
              {statusNotice.tone === 'auth' && (
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={isSigningInForCheckout}
                    onClick={handleAnchorGoogleAccount}
                    className="px-4 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-2 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isSigningInForCheckout && <Loader2 size={13} className="animate-spin" />}
                    <span>Sign in with Google to Continue</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'plans' ? (
            <>
              {/* Contextual Upgrade Framing (shown when triggered from Save Plate / Edit & Republish) */}
              {context && (
                <section
                  data-testid="membership-contextual-review-banner"
                  className="rounded-2xl border border-[#0D7A53]/35 bg-[#0D7A53]/[0.06] dark:bg-emerald-950/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  {context.previewImageUrl && (
                    <div className="w-20 sm:w-24 aspect-[3/4] rounded-xl overflow-hidden border border-nous-border bg-[#121214] shrink-0">
                      <img
                        src={context.previewImageUrl}
                        alt={context.previewCaption || 'Your redepicted Omni Loop plate'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="font-mono text-[10.5px] tracking-wider text-[#0D7A53] dark:text-emerald-300 font-medium">
                      {context.kicker}
                      {context.previewCaption ? ` · ${context.previewCaption}` : ''}
                    </div>
                    <p className="font-sans text-xs sm:text-sm text-nous-text leading-relaxed max-w-2xl">
                      {context.description}
                    </p>
                  </div>
                </section>
              )}

              {/* Inline account prompt so signed-out visitors can start membership checkout directly */}
              {!isSignedInAccount && !statusNotice && (
                <section
                  data-testid="membership-guest-signin-bar"
                  className="rounded-2xl border border-nous-border bg-nous-base/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-sans text-xs font-semibold text-nous-text">
                      Sign in to activate your membership checkout
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Your Stripe subscription, receipts, and plan entitlements bind directly to your
                      verified account.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="membership-guest-google-btn"
                    disabled={isSigningInForCheckout}
                    onClick={handleAnchorGoogleAccount}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-semibold inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {isSigningInForCheckout && <Loader2 size={13} className="animate-spin" />}
                    <span>Continue with Google</span>
                  </button>
                </section>
              )}

              {/* Open Baseline Bar */}
              <div
                data-testid="patronage-entry-tier-bar"
                className="pb-4 border-b border-nous-border/60 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2"
              >
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  <span className="font-mono text-[11px] text-nous-text font-medium">
                    {FREE_READER_BASELINE.name} ({FREE_READER_BASELINE.priceLabel})
                  </span>
                  <span className="mx-2" aria-hidden="true">
                    ·
                  </span>
                  <span>{FREE_READER_BASELINE.summary}</span>
                </p>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab('byok')}
                    className="font-mono text-[11px] text-nous-text underline underline-offset-4 hover:text-[#0D7A53] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Or bring your own Gemini key
                  </button>
                  <span aria-hidden="true" className="text-nous-subtle">
                    ·
                  </span>
                  <span className="font-mono text-[11px] text-nous-subtle whitespace-nowrap shrink-0">
                    Open Baseline · Always free
                  </span>
                </div>
              </div>

              {/* Recurring Patronage Columns (3-Tier Grid) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
                {recurringPlans.map((plan) => {
                  const pricing = resolvePlanDisplayPricing(plan, billingInterval);
                  const isBusy = checkoutPlanId === plan.id;
                  const isCurrentActivePlan = effectiveActiveTier === plan.id;

                  const isContextRecommended = context?.recommendedPlanId === plan.id;
                  const isHighlightedPlan = context ? isContextRecommended : Boolean(plan.recommended);

                  return (
                    <section
                      key={plan.id}
                      data-testid={`patronage-plan-${plan.id}`}
                      className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors ${
                        isHighlightedPlan
                          ? 'border-[#0D7A53] ring-1 ring-[#0D7A53]/25 bg-nous-base/55'
                          : 'border-nous-border/80 bg-nous-base/25'
                      }`}
                    >
                      <div className="space-y-3.5">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-nous-subtle">
                            <span className="truncate">
                              {plan.code} · {plan.kicker}
                            </span>
                            {isCurrentActivePlan ? (
                              <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                                {plan.tierEmoji ? `${plan.tierEmoji} ` : ''}Active Plan
                              </span>
                            ) : isContextRecommended ? (
                              <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold whitespace-nowrap shrink-0">
                                Recommended to Keep Plate
                              </span>
                            ) : plan.recommended ? (
                              <span className="text-[#0D7A53] dark:text-emerald-400 font-medium whitespace-nowrap shrink-0">
                                {plan.tierEmoji ? `${plan.tierEmoji} ` : ''}Highest Tier
                              </span>
                            ) : null}
                          </div>
                          <h3 className="font-serif italic text-2xl text-nous-text leading-snug flex items-center gap-2">
                            {plan.tierEmoji && (
                              <span
                                aria-label={
                                  plan.id === 'patron'
                                    ? 'Highest Tier Swan'
                                    : plan.id === 'atelier'
                                    ? 'Atelier Ghost'
                                    : plan.id === 'corps'
                                    ? 'The Corps Spider'
                                    : undefined
                                }
                                title={
                                  plan.id === 'patron'
                                    ? 'Highest Tier · Swan Patron'
                                    : plan.id === 'atelier'
                                    ? 'Atelier Membership · Ghost'
                                    : plan.id === 'corps'
                                    ? 'The Corps · Cultural Participant'
                                    : undefined
                                }
                              >
                                {plan.tierEmoji}
                              </span>
                            )}
                            <span>{plan.name}</span>
                          </h3>
                          <p className="font-sans text-xs text-nous-subtle leading-relaxed min-h-[2.25rem]">
                            {plan.tagline}
                          </p>
                        </div>

                        <div className="py-3 border-y border-nous-border/60 space-y-0.5">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-serif text-3xl sm:text-4xl text-nous-text tabular-nums">
                              {pricing.primaryPrice}
                            </span>
                            <span className="font-mono text-xs text-nous-subtle tabular-nums">
                              {pricing.cadenceLabel}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-nous-subtle tabular-nums">
                            {pricing.billingSubtext}
                          </p>
                        </div>

                        <ul className="space-y-2 font-sans text-xs text-nous-text/90 leading-relaxed">
                          {plan.highlights.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <Check
                                size={14}
                                className="text-[#109E6C] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-3 pt-2">
                        <p className="font-mono text-[10.5px] text-nous-subtle tabular-nums">
                          {plan.deliverables}
                        </p>
                        <button
                          type="button"
                          disabled={
                            checkoutPlanId !== null ||
                            isOpeningPortal ||
                            (isCurrentActivePlan && isPrivilegedCurator)
                          }
                          onClick={() => {
                            if (isCurrentActivePlan && commerceSnapshot?.billingProfile) {
                              handleOpenBillingPortal();
                            } else {
                              handleSelectCheckout(plan.id);
                            }
                          }}
                          className={`w-full py-3 px-4 rounded-xl font-sans text-xs font-medium flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                            isHighlightedPlan
                              ? 'bg-[#0D7A53] text-white hover:bg-[#0A6242]'
                              : 'border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base'
                          }`}
                        >
                          {isBusy || (isCurrentActivePlan && isOpeningPortal) ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : isCurrentActivePlan && commerceSnapshot?.billingProfile ? (
                            <ExternalLink size={14} />
                          ) : (
                            <CreditCard size={14} />
                          )}
                          <span>
                            {isCurrentActivePlan && isPrivilegedCurator
                              ? 'Active · Curator Swan Discernment 🦢'
                              : isCurrentActivePlan && commerceSnapshot?.billingProfile
                              ? `Manage ${plan.name} in Billing Portal`
                              : isCurrentActivePlan
                              ? `Active · ${plan.name}${plan.tierEmoji ? ` ${plan.tierEmoji}` : ''}`
                              : plan.id === 'corps'
                              ? 'Join The Corps 🕷️'
                              : plan.id === 'atelier'
                              ? 'Continue with Atelier 👻'
                              : 'Continue with Proscenium Patron 🦢'}
                          </span>
                        </button>
                      </div>
                    </section>
                  );
                })}
              </div>

              {/* Direct entry point into the Atelier vs. Patron comparison view */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-4 rounded-2xl border border-nous-border/70 bg-nous-base/40">
                <div className="space-y-0.5 min-w-0">
                  <p className="font-sans text-xs font-medium text-nous-text">
                    Deciding between Atelier 👻 and Proscenium Patron 🦢?
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-nous-subtle">
                    Atelier: 400 credits/mo · 200/day · 45 req/min vs. Patron: 900 credits/mo · 300/day · 90 req/min
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="open-atelier-patron-comparison-btn"
                  onClick={() => {
                    setActiveTab('compare');
                    scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base font-sans text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Compare Limits</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* One-Time Studio Credit Top-Up Packs (Never Expire) */}
              <section
                data-testid="studio-credit-packs-section"
                className="pt-6 border-t border-nous-border/70 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <p className="font-mono text-[11px] tracking-wider text-nous-subtle">
                      04 · Non-Expiring Studio Credit Packs (Optional Top-Up)
                    </p>
                    <h3
                      style={{ textWrap: 'balance' }}
                      className="font-serif italic text-2xl text-nous-text leading-snug"
                    >
                      Need Extra Renders Without Connecting an API Key?
                    </h3>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                      Top up once whenever you want more image generations, Doll Passport renders,
                      or studio tools. Purchased credits never expire and are only spent after your
                      monthly allowance is used.
                    </p>
                  </div>

                  {isSignedInAccount && creditsSummary && (
                    <div
                      data-testid="studio-credit-balance-summary"
                      className="rounded-xl border border-nous-border/80 bg-nous-base/50 px-3.5 py-2 font-mono text-[11px] tabular-nums shrink-0 space-y-0.5"
                    >
                      <div className="text-nous-text font-medium">
                        {creditsSummary.creditBalanceCredits.toLocaleString()} top-up credits left
                      </div>
                      <div className="text-nous-subtle">
                        {effectiveActiveTier === 'free_reader'
                          ? `${creditsSummary.introRemainingCredits.toLocaleString()} intro credits remaining`
                          : `${creditsSummary.monthlyRemainingCredits.toLocaleString()} monthly credits remaining`}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {CREDIT_PACKS.map((pack) => (
                    <div
                      key={pack.packId}
                      data-testid={`credit-pack-${pack.packId}`}
                      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                        pack.recommended
                          ? 'border-[#0D7A53]/60 bg-[#0D7A53]/[0.03]'
                          : 'border-nous-border/80 bg-nous-base/30'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] text-nous-subtle">
                          <span>One-Time Pack</span>
                          {pack.badge && (
                            <span className="text-[#0D7A53] dark:text-emerald-400 font-medium">
                              {pack.badge}
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="font-serif italic text-xl text-nous-text">{pack.name}</h4>
                          <span className="font-serif text-2xl text-nous-text tabular-nums">
                            {formatPackPriceUsd(pack.priceCents)}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] font-medium text-[#0D7A53] dark:text-emerald-400 tabular-nums">
                          {pack.credits.toLocaleString()} Studio Credits · Never expires
                        </div>
                        <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed">
                          {pack.tagline}
                        </p>
                        <p className="font-mono text-[10.5px] text-nous-subtle">
                          {pack.exampleSummary}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={checkoutCreditPackId !== null || checkoutPlanId !== null}
                        onClick={() => handleBuyCreditPack(pack.packId)}
                        className={`w-full py-2.5 px-4 rounded-xl font-sans text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
                          pack.recommended
                            ? 'bg-nous-text text-nous-base hover:opacity-90'
                            : 'border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base'
                        }`}
                      >
                        {checkoutCreditPackId === pack.packId ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <CreditCard size={14} />
                        )}
                        <span>Buy {pack.credits.toLocaleString()} Credits</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* A-la-Carte Single-Issue Spotlight (No Subscription Required) */}
              <section
                data-testid="patronage-plan-spotlight"
                className="pt-6 border-t border-nous-border/70"
              >
                <div className="rounded-2xl border border-nous-border/80 bg-nous-base/35 p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle">
                      <span>{spotlightPlan.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{spotlightPlan.kicker}</span>
                      <span aria-hidden="true">·</span>
                      <span>Curated Stage Queue</span>
                    </div>
                    <h3
                      style={{ textWrap: 'balance' }}
                      className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug"
                    >
                      {spotlightPlan.name} — Stage One Flagship Piece Without a Monthly Plan
                    </h3>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-2xl">
                      Publishing an occasional monograph, exhibition essay, or seasonal{' '}
                      <em>The Edit</em> object capsule? Reserve a 30-day featured slot on The
                      Proscenium Stage with permanent canonical <code>/z/:slug</code> hosting and
                      Mimi Key curator attribution. Checkout reserves your placement credit; your
                      edition enters curatorial review only when you submit a bound issue, and never
                      converts into recurring billing.
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-nous-subtle pt-1">
                      <span>30-Day Proscenium Stage Feature</span>
                      <span aria-hidden="true">·</span>
                      <span>Permanent Canonical Reader URL</span>
                      <span aria-hidden="true">·</span>
                      <span>The Edit Embed &amp; Referral Stamp</span>
                    </div>
                  </div>

                  <div className="lg:col-span-4 lg:border-l lg:border-nous-border/60 lg:pl-6 flex flex-col justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-serif text-3xl text-nous-text tabular-nums">
                          {spotlightPricing.primaryPrice}
                        </span>
                        <span className="font-mono text-xs text-nous-subtle">
                          {spotlightPricing.cadenceLabel}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-nous-subtle">
                        {spotlightPricing.billingSubtext}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={checkoutPlanId !== null}
                      onClick={() => handleSelectCheckout('spotlight')}
                      className="w-full py-2.5 px-4 rounded-xl border border-nous-text text-nous-text hover:bg-nous-text hover:text-nous-base font-sans text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {checkoutPlanId === 'spotlight' ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <ArrowRight size={14} />
                      )}
                      <span>Reserve Single-Issue Spotlight</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Editorial Payment & Fulfillment Commentary */}
              <section
                data-testid="editorial-payment-commentary"
                className="pt-6 border-t border-nous-border/70 space-y-4"
              >
                <div className="max-w-2xl space-y-1.5">
                  <p className="font-mono text-[11px] tracking-wider text-nous-subtle">
                    05 · Editorial Note on Patronage, Pricing &amp; Fulfillment
                  </p>
                  <h4
                    style={{ textWrap: 'balance' }}
                    className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug"
                  >
                    How Patronage Sustains Mimi Without Compromising Editorial Independence
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {EDITORIAL_PAYMENT_COMMENTARY.leadThesis}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {EDITORIAL_PAYMENT_COMMENTARY.notes.map((note) => (
                    <article
                      key={note.id}
                      className="py-3.5 border-t border-nous-border/60 space-y-1.5"
                    >
                      <div className="font-mono text-[10.5px] tabular-nums text-nous-subtle">
                        {note.index} · {note.summary}
                      </div>
                      <h5 className="font-serif italic text-lg text-nous-text">{note.title}</h5>
                      <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                        {note.detail}
                      </p>
                    </article>
                  ))}
                </div>

                <div
                  data-testid="commercial-rights-summary"
                  className="rounded-xl border border-nous-border/70 bg-nous-base/40 px-4 py-3 font-sans text-[11.5px] text-nous-subtle leading-relaxed space-y-1.5"
                >
                  <div>
                    <span className="font-mono text-[11px] text-nous-text font-medium">
                      User Material &amp; Eligible Outputs:
                    </span>{' '}
                    You retain your rights in personal journals, uploads, and original material you
                    provide. As between Mimi and you, Mimi does not claim ownership of eligible
                    user-created outputs; subject to applicable law, third-party rights, and service
                    terms, you may use and commercialize eligible outputs within your plan’s
                    permissions.
                  </div>
                  <div>
                    <span className="font-mono text-[11px] text-nous-text font-medium">
                      Platform Service Permissions:
                    </span>{' '}
                    Commercial tiers govern access to Mimi’s platform services and licensed features
                    rather than restricting independently owned user content—manual creation and
                    PDF/PNG/9:16 exports stay free,{' '}
                    <strong className="text-nous-text font-medium">The Corps 🕷️ ($5/mo)</strong>{' '}
                    covers cultural participation and aesthetic identity calibration,{' '}
                    <strong className="text-nous-text font-medium">Atelier 👻 ($14/mo)</strong>{' '}
                    covers individual professional use within tier limits,{' '}
                    <strong className="text-nous-text font-medium">Patron 🦢 ($38/mo)</strong>{' '}
                    covers public Proscenium exhibitions, <em>The Edit</em> embeds, and small
                    studios, and multi-seat teams or bulk automation require organization licensing.
                  </div>
                  <div className="pt-1 border-t border-nous-border/50">
                    <span className="font-mono text-[11px] text-nous-text font-medium">
                      Commercial Usage &amp; Organization Inquiries:
                    </span>{' '}
                    Using eligible outputs commercially remains subject to applicable law,
                    third-party rights, and upstream AI provider terms (including Google Gemini API
                    terms where Gemini-powered features are used). For multi-seat teams, agencies,
                    custom commercial licensing, or partnership questions, contact{' '}
                    <a
                      href="mailto:corps@mimi.you?subject=Mimi%20Commercial%20%26%20Organization%20Licensing"
                      data-testid="membership-commercial-contact-link"
                      className="text-nous-text font-medium underline underline-offset-4 hover:text-[#0D7A53] transition-colors"
                    >
                      corps@mimi.you
                    </a>
                    .
                  </div>
                </div>
              </section>
            </>
          ) : activeTab === 'compare' ? (
            <AtelierPatronComparisonView
              billingInterval={billingInterval}
              effectiveActiveTier={effectiveActiveTier}
              isPrivilegedCurator={isSignedInAccount && isPrivilegedCurator}
              hasBillingProfile={Boolean(commerceSnapshot?.billingProfile)}
              checkoutPlanId={checkoutPlanId}
              onSelectPlan={(planId) => handleSelectCheckout(planId)}
              onOpenBillingPortal={handleOpenBillingPortal}
              onBackToPlans={() => {
                setActiveTab('plans');
                scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenByok={() => {
                setActiveTab('byok');
                scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          ) : activeTab === 'byok' ? (
            /* TAB 03: BYOK (SELF-FUNDED GEMINI API KEY) */
            <div data-testid="membership-byok-panel">
              <ByokVaultPanel
                variant="modal"
                isSyncingFromAccount={isHydratingByok}
                onStatusNotice={(message) =>
                  setStatusNotice({
                    tone: 'info',
                    title: 'BYOK Account Vault Updated',
                    detail: message,
                  })
                }
              />
            </div>
          ) : (
            /* TAB 02: MIMI KEY & IDENTITY */
            <div data-testid="mimi-key-explainer-panel" className="space-y-8">
              <div className="max-w-2xl space-y-2.5">
                <p className="font-mono text-[11px] tracking-wider text-nous-subtle">
                  Provenance &amp; Authorship · mimi_sov_... · Identity Key Vault
                </p>
                <h3
                  style={{ textWrap: 'balance' }}
                  className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-snug"
                >
                  One Discernible Key for Provenance, Studio Entitlement &amp; Curatorial
                  Attribution
                </h3>
                <p className="font-sans text-xs sm:text-sm text-nous-subtle leading-relaxed">
                  A Mimi Key is not a raw cloud developer credential. It is an account-bound
                  curatorial identifier issued inside your Identity Vault that ties published
                  monographs and recommendations back to you while routing Studio and Scry requests
                  within your active membership allowance.
                </p>
              </div>

              {/* Customer Mimi Key & Identity Status Card */}
              <div
                data-testid="mimi-key-identity-status-card"
                className="rounded-2xl border border-nous-border/80 bg-nous-base/40 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-nous-subtle tabular-nums">
                    <span>Identity Key Status</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        activeMimiKey
                          ? 'text-[#0D7A53] dark:text-emerald-400 font-medium'
                          : 'text-nous-subtle'
                      }
                    >
                      {activeMimiKey ? `Active (${activeMimiKey.keyPrefix}…)` : 'No Key Issued Yet'}
                    </span>
                    {commerceSnapshot?.entitlement?.activeTier && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Plan:{' '}
                          {commerceSnapshot.entitlement.activeTier === 'patron'
                            ? 'Proscenium Patron 🦢'
                            : commerceSnapshot.entitlement.activeTier === 'atelier'
                              ? 'Atelier Member 👻'
                              : commerceSnapshot.entitlement.activeTier === 'corps'
                                ? 'The Corps 🕷️'
                                : 'Reader & Local Atelier'}
                        </span>
                      </>
                    )}
                  </div>
                  <h4 className="font-serif italic text-xl text-nous-text">
                    {activeMimiKey
                      ? `${activeMimiKey.label || 'Personal Mimi Key'} Bound to @${profile?.handle || 'curator'}`
                      : 'Issue a Personal Mimi Key in Your Identity Vault'}
                  </h4>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-xl">
                    {activeMimiKey
                      ? 'Your active key signs authorship metadata and attribution links without exposing private credentials. You can rotate or revoke it at any time.'
                      : 'Generate an account-bound mimi_sov_... key from Section 08 of your Identity Vault to attach verifiable provenance and curator attribution to your editions.'}
                  </p>
                </div>

                {onOpenKeyVault && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenKeyVault();
                    }}
                    className="self-start sm:self-center px-4 py-2.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Manage Keys in Vault
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-1">
                {MIMI_KEY_PILLARS.map((pillar) => (
                  <article
                    key={pillar.id}
                    className="rounded-2xl border border-nous-border/80 bg-nous-base/35 p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="font-mono text-[11px] tabular-nums text-nous-subtle">
                        {pillar.index} · Pillar
                      </div>
                      <h4 className="font-serif italic text-xl text-nous-text leading-snug">
                        {pillar.title}
                      </h4>
                      <p className="font-serif italic text-sm text-nous-text/85 leading-relaxed">
                        {pillar.subtitle}
                      </p>
                      <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                        {pillar.summary}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-nous-border/60 font-mono text-[10.5px] text-nous-subtle leading-relaxed">
                      {pillar.technicalBasis}
                    </div>
                  </article>
                ))}
              </div>

              {/* Live Attribution & Affiliate Commentary Stamp Preview */}
              <div className="rounded-2xl border border-nous-border/80 bg-nous-base/45 p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-nous-subtle">
                      <Key size={13} className="text-[#109E6C]" />
                      <span>Curator &amp; Affiliate Commentary Stamp</span>
                    </div>
                    <p className="font-sans text-xs text-nous-subtle leading-relaxed max-w-xl">
                      When you publish an annotated capsule in <em>The Edit</em> or stage a
                      Highlighted Proscenium Edition, Mimi pairs your handle with your active Mimi
                      Key prefix so outbound partner links and syndicated embeds carry verifiable
                      curator attribution.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyAttributionSample}
                    className="self-start sm:self-center px-3.5 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text text-xs font-sans font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedRef ? (
                      <>
                        <Check size={13} className="text-[#109E6C]" />
                        <span>Copied Sample Link</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy Attribution Sample</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="px-4 py-3 rounded-xl bg-nous-surface border border-nous-border/80 font-mono text-xs text-nous-text flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate">
                    https://mimi.you/z/field-notes
                    <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                      {attributionPreview.querySample}
                    </span>
                  </span>
                  <span className="text-[11px] text-nous-subtle">
                    {activeMimiKey ? `Bound to ${activeMimiKey.keyPrefix}…` : 'Preview Stamp'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clean Footer Bar */}
        <div className="px-6 sm:px-9 py-4 border-t border-nous-border/70 bg-nous-base/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 font-sans text-xs text-nous-subtle">
            <ShieldCheck size={14} className="text-[#109E6C] shrink-0" />
            <span>
              {stripeReadiness?.checkoutReady
                ? stripeReadiness.mode === 'live'
                  ? 'Live Stripe Checkout · Real billing · Cancel or manage anytime'
                  : 'Stripe Test Mode · Sandbox cards only · Switch server keys to live to accept real payments'
                : 'Reader & Local Atelier remains open · Online checkout currently offline'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {commerceSnapshot?.billingProfile && (
              <button
                type="button"
                disabled={isOpeningPortal}
                onClick={handleOpenBillingPortal}
                className="px-4 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isOpeningPortal ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <ExternalLink size={13} />
                )}
                <span>Billing Portal</span>
              </button>
            )}
            {onOpenKeyVault && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenKeyVault();
                }}
                className="px-4 py-2 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Open Identity Key Vault
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-nous-surface border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {context?.dismissLabel || 'Close'}
            </button>
          </div>
        </div>
      </div>

      <EditorialCheckpointModal
        spec={pendingSubscribeCheckpoint?.spec || null}
        isBusy={checkoutPlanId !== null}
        onCancel={() => setPendingSubscribeCheckpoint(null)}
        onConfirm={async (spec) => {
          if (!pendingSubscribeCheckpoint) return;
          const targetPlanId = pendingSubscribeCheckpoint.planId;
          setPendingSubscribeCheckpoint(null);
          await executeCheckout(targetPlanId, spec);
        }}
      />
    </div>
  );
};
