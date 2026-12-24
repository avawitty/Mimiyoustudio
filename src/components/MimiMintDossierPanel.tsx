import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import type {
  MimiMintCreatorStatement,
  MimiMintGrantScope,
} from '../types/mimiMint';
import {
  closeMintPoolApi,
  createDirectLicenseOrderApi,
  fetchCreatorMintStatement,
  fetchMintPilotConfig,
  fulfillDirectLicenseUseApi,
  processSandboxTransfersApi,
  recordFoundryMintExportApi,
  settleDirectLicenseWebhookApi,
  updateEditionGrantScopeApi,
} from '../services/mimiMintClient';
import { useUser } from '../contexts/UserContext';

function formatUsd(minor: number): string {
  const sign = minor < 0 ? '-' : '';
  return `${sign}$${(Math.abs(minor) / 100).toFixed(2)}`;
}

interface MimiMintDossierPanelProps {
  onOpenProposeMint?: () => void;
  onUseEditionInStudio?: (editionId: string, componentRevision: string) => void;
}

export const MimiMintDossierPanel: React.FC<MimiMintDossierPanelProps> = ({
  onOpenProposeMint,
  onUseEditionInStudio,
}) => {
  const { user, profile } = useUser();
  const signedInUid = user?.uid || profile?.uid || 'creator_orchid_studio';
  const [viewedCreatorUid, setViewedCreatorUid] = useState<string>('creator_orchid_studio');
  const [statement, setStatement] = useState<MimiMintCreatorStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stripeMode, setStripeMode] = useState<'live' | 'test' | 'unconfigured'>('unconfigured');
  const [showDevTools, setShowDevTools] = useState(false);

  const isDevToolsAvailable =
    Boolean(import.meta.env.DEV) ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('mimi_dev_sandbox') === '1');

  const loadStatement = useCallback(async () => {
    setLoading(true);
    try {
      const [data, cfg] = await Promise.all([
        fetchCreatorMintStatement(viewedCreatorUid, viewedCreatorUid),
        fetchMintPilotConfig().catch(() => null),
      ]);
      setStatement(data);
      if (cfg?.stripeMode) setStripeMode(cfg.stripeMode);
    } catch (err: any) {
      setNotice(err?.message || 'Unable to load Mimi Mint creator statement.');
    } finally {
      setLoading(false);
    }
  }, [viewedCreatorUid]);

  useEffect(() => {
    void loadStatement();
  }, [loadStatement]);

  const handleToggleScope = async (
    editionId: string,
    scope: MimiMintGrantScope,
    nextEnabled: boolean
  ) => {
    setBusyAction(`scope:${editionId}:${scope}`);
    setNotice(null);
    try {
      await updateEditionGrantScopeApi(
        editionId,
        {
          scope,
          enabled: nextEnabled,
          reason: nextEnabled
            ? `Creator enabled ${scope}`
            : `Creator withdrew ${scope} (historical lawful accounting preserved)`,
        },
        viewedCreatorUid
      );
      setNotice(
        `${scope} ${nextEnabled ? 'enabled' : 'withdrawn'} prospectively. Historical accounting records remain intact.`
      );
      await loadStatement();
    } catch (err: any) {
      setNotice(err?.message || 'Unable to update grant scope.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSandboxWalkthroughStep = async (
    step: 'subscriber_export' | 'close_pool' | 'direct_order' | 'process_transfers'
  ) => {
    setBusyAction(step);
    setNotice(null);
    try {
      const targetEdition = statement?.editions[0];
      const editionId = targetEdition?.editionId || 'ed_orchid-cameo-001';
      const rev = targetEdition?.componentRevision || 'v2';
      const now = new Date();
      const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

      if (step === 'subscriber_export') {
        const res = await recordFoundryMintExportApi(
          {
            workspaceId: 'ws_sandbox_subscriber',
            designId: `plate_${Date.now().toString(36)}`,
            materialRevisionId: 'rev_1',
            exporterPlanTier: 'atelier',
            exportFormat: 'png',
            manifestItems: [
              {
                editionId,
                componentId: targetEdition?.componentId || 'oval-frame',
                componentRevision: rev,
                placementCount: 2, // Placed twice, counts exactly 1 unit
                approvedByteDigest: 'sandbox_frame_digest_v2',
              },
            ],
          },
          'sandbox_subscriber_01'
        );
        const u = res.receipts[0]?.qualifyingUnits ?? 0;
        setNotice(
          `Recorded Foundry export (frame placed twice -> ${u} qualifying unit). Re-downloads and format changes add zero.`
        );
      } else if (step === 'close_pool') {
        const res = await closeMintPoolApi(
          periodKey,
          {
            fundedMinor: 30000,
            fundingSourceLabel: 'Sandbox eligible subscription revenue ($300.00 pilot pool)',
          },
          viewedCreatorUid
        );
        setNotice(
          res.alreadyClosed
            ? `Pool ${periodKey} was already closed — frozen totals unchanged.`
            : `Pool ${periodKey} closed atomically with ${res.pool.totalEligibleUnits} eligible units.`
        );
      } else if (step === 'direct_order') {
        const order = await createDirectLicenseOrderApi(
          {
            editionId,
            componentRevision: rev,
            buyerOrganization: 'Atelier Solis (Sandbox Brand)',
            commercialScope: '1 completed internal concept-board generation',
            projectName: 'AW26 Orchid Concept Board',
            approvedProvider: 'gemini-managed',
            grossMinor: 1000,
            creatorShareBps: 7000,
            acceptedTermsVersion: 'mimi-mint-terms-2026-12-pilot-v1',
          },
          'sandbox_brand_buyer'
        );
        await settleDirectLicenseWebhookApi(
          order.orderId,
          {
            webhookEventId: `evt_dossier_${order.orderId}`,
            eventType: 'payment_intent.succeeded',
          },
          'sandbox_brand_buyer'
        );
        await fulfillDirectLicenseUseApi(
          order.orderId,
          {
            runId: `run_dossier_${order.orderId}`,
            provider: 'gemini-managed',
            resultRef: `artifact://concept-board/${order.orderId}.png`,
          },
          'sandbox_brand_buyer'
        );
        setNotice(
          `Direct $10.00 sandbox order settled & completed -> $7.00 creator / $3.00 Mimi (0 pool units for this paid use).`
        );
      } else if (step === 'process_transfers') {
        const res = await processSandboxTransfersApi(
          { simulateOutcome: 'transferred' },
          viewedCreatorUid
        );
        setNotice(
          `Processed ${res.transfers.length} sandbox outbox transfer(s). Live bank payouts remain disabled.`
        );
      }

      await loadStatement();
    } catch (err: any) {
      setNotice(err?.message || 'Sandbox operation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      data-testid="mimi-mint-dossier-panel"
      className="border border-[#D8D3CA] bg-[#FAF8F5] text-[#141413] p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#D8D3CA] pb-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#6E6A63]">
            Mimi Mint Creator Statement · Stripe{' '}
            {stripeMode === 'live'
              ? 'Live'
              : stripeMode === 'test'
                ? 'Test Mode'
                : 'Setup Needed'}
          </div>
          <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
            Distribution, Usage & Reconciled Earnings
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {signedInUid !== 'creator_orchid_studio' && (
            <div className="flex items-center border border-[#D8D3CA] bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewedCreatorUid('creator_orchid_studio')}
                className={`px-2.5 py-1 cursor-pointer ${
                  viewedCreatorUid === 'creator_orchid_studio'
                    ? 'bg-[#141413] text-[#F7F4ED]'
                    : 'text-[#524E48]'
                }`}
              >
                Orchid Studio Pilot
              </button>
              <button
                type="button"
                onClick={() => setViewedCreatorUid(signedInUid)}
                className={`px-2.5 py-1 cursor-pointer ${
                  viewedCreatorUid === signedInUid
                    ? 'bg-[#141413] text-[#F7F4ED]'
                    : 'text-[#524E48]'
                }`}
              >
                My Account
              </button>
            </div>
          )}
          {onOpenProposeMint && (
            <button
              type="button"
              onClick={onOpenProposeMint}
              className="px-3.5 py-2 bg-[#0D7A53] text-white text-xs font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              Submit a Mint
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadStatement()}
            aria-label="Refresh creator statement"
            className="p-2 border border-[#D8D3CA] text-[#524E48] hover:text-[#141413] cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 border border-[#0D7A53]/40 bg-white text-xs text-[#141413]">
          {notice}
        </div>
      )}

      {loading && !statement ? (
        <p className="text-xs font-mono text-[#6E6A63]">Loading reconciled statement…</p>
      ) : statement ? (
        <>
          <p className="text-xs text-[#524E48]">{statement.livePayoutsNotice}</p>

          {/* 4-Column Financial & Discovery Strip (Tabular Numerals) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E5E0D7] py-4">
            <div>
              <div className="text-xs text-[#6E6A63]">Discovery (Views / Clicks)</div>
              <div className="font-mono tabular-nums text-xl text-[#141413] mt-1">
                {statement.discoverySummary.totalViews} / {statement.discoverySummary.embedClicks}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#6E6A63] mt-0.5">
                Earnings: $0.00 (discovery only)
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E6A63]">Estimated (Open Pool)</div>
              <div className="font-mono tabular-nums text-xl text-[#141413] mt-1">
                {formatUsd(statement.totals.estimatedMinor)}
              </div>
              <div className="text-[11px] text-[#6E6A63] mt-0.5">Finalized at UTC month close</div>
            </div>
            <div>
              <div className="text-xs text-[#6E6A63]">Earned · Available</div>
              <div className="font-mono tabular-nums text-xl text-[#0D7A53] mt-1">
                {formatUsd(statement.totals.earnedMinor)} · {formatUsd(statement.totals.availableMinor)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#6E6A63] mt-0.5">
                Pool {formatUsd(statement.totals.poolNetMinor)} · Direct{' '}
                {formatUsd(statement.totals.directNetMinor)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E6A63]">Transferred · Bank Paid</div>
              <div className="font-mono tabular-nums text-xl text-[#141413] mt-1">
                {formatUsd(statement.totals.transferredMinor)} ·{' '}
                {formatUsd(statement.totals.bankPayoutConfirmedMinor)}
              </div>
              <div className="text-[11px] text-[#6E6A63] mt-0.5">
                {stripeMode === 'live'
                  ? 'Live bank payouts via Stripe'
                  : 'Connect Stripe key for live checkout'}
              </div>
            </div>
          </div>

          {/* Dev-Only Simulation Controls (hidden from ordinary visitors) */}
          {isDevToolsAvailable && (
            <div className="border-t border-[#E5E0D7] pt-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowDevTools((v) => !v)}
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6E6A63] hover:text-[#141413] cursor-pointer"
              >
                {showDevTools ? 'Hide Dev-Only Simulation Controls' : 'Dev-Only Simulation Controls'}
              </button>
              {showDevTools && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunSandboxWalkthroughStep('subscriber_export')}
                    className="px-3 py-1.5 border border-[#141413] bg-white hover:bg-[#141413] hover:text-[#F7F4ED] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Simulate Subscriber Foundry Export
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunSandboxWalkthroughStep('close_pool')}
                    className="px-3 py-1.5 border border-[#141413] bg-white hover:bg-[#141413] hover:text-[#F7F4ED] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Close Monthly Pool ($300)
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunSandboxWalkthroughStep('direct_order')}
                    className="px-3 py-1.5 border border-[#141413] bg-white hover:bg-[#141413] hover:text-[#F7F4ED] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Run $10 Test License Order
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleRunSandboxWalkthroughStep('process_transfers')}
                    className="px-3 py-1.5 border border-[#D8D3CA] bg-white hover:border-[#141413] cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    Process Test Transfer Outbox
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reconciled Statement Lines */}
          <div className="space-y-2">
            <h4 className="font-serif italic text-lg text-[#141413]">Reconciled Statement Lines</h4>
            {statement.lines.length === 0 ? (
              <p className="text-xs text-[#6E6A63] py-3 border border-[#E5E0D7] bg-white px-4">
                No qualifying subscription exports or settled direct licenses yet. Free mints start
                at $0.00.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#D8D3CA] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D8D3CA] text-[#6E6A63] font-mono text-[10.5px]">
                    <tr>
                      <th className="py-2.5 px-3">Route & Period / Order</th>
                      <th className="py-2.5 px-3">Edition & Basis</th>
                      <th className="py-2.5 px-3 text-right">Gross</th>
                      <th className="py-2.5 px-3 text-right">Net Creator</th>
                      <th className="py-2.5 px-3">State & Reconciliation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECE7DF]">
                    {statement.lines.map((line) => (
                      <tr key={line.lineId}>
                        <td className="py-2.5 px-3 align-top">
                          <div className="font-medium text-[#141413]">
                            {line.route === 'subscription_pool'
                              ? 'Monthly Subscription Pool'
                              : 'Direct Special-Use License'}
                          </div>
                          <div className="font-mono text-[11px] text-[#6E6A63]">
                            {line.periodOrOrderRef} · {line.poolIdOrOrderLineId}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="text-[#141413]">
                            {line.editionLabel} ({line.componentId} {line.componentRevision})
                          </div>
                          <div className="text-[11px] text-[#524E48]">{line.allocationBasis}</div>
                          {line.sourceReceiptIds.length > 0 && (
                            <div className="font-mono text-[10px] text-[#6E6A63] mt-0.5">
                              Receipts: {line.sourceReceiptIds.slice(0, 3).join(', ')}
                              {line.sourceReceiptIds.length > 3
                                ? ` (+${line.sourceReceiptIds.length - 3} more)`
                                : ''}
                            </div>
                          )}
                          {line.buyerDisplayLabel && (
                            <div className="text-[11px] text-[#524E48]">
                              Buyer: {line.buyerDisplayLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums align-top">
                          {formatUsd(line.grossBasisMinor)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#0D7A53] align-top">
                          {formatUsd(line.netMinor)}
                          {line.adjustmentsMinor !== 0 && (
                            <div className="text-[10px] text-[#9A3412]">
                              Adj {formatUsd(line.adjustmentsMinor)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="font-mono text-[11px] text-[#141413]">
                            {line.settlementState} · {line.payoutStatus}
                          </div>
                          <div className="font-mono text-[10px] text-[#6E6A63] truncate max-w-[180px]">
                            Ref: {line.reconciliationRef}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Editions & Revocable Consent Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-[#0D7A53]" />
                <h4 className="font-serif italic text-lg text-[#141413]">
                  Published Editions & Revocable Grants
                </h4>
              </div>
              {statement.editions.map((ed) => {
                const activeGrant = ed.activeGrants[0];
                return (
                  <div
                    key={ed.editionId}
                    className="border border-[#D8D3CA] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-sm text-[#141413]">{ed.editionLabel}</div>
                        <div className="font-mono text-[11px] text-[#6E6A63]">
                          {ed.componentId} · {ed.componentRevision} · Free Mint ($0.00)
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <a
                          href={`/editions/${encodeURIComponent(ed.slug)}`}
                          className="text-[#0D7A53] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>Edition</span>
                          <ExternalLink size={11} />
                        </a>
                        {onUseEditionInStudio && (
                          <button
                            type="button"
                            onClick={() =>
                              onUseEditionInStudio(ed.editionId, ed.componentRevision)
                            }
                            className="text-[#141413] underline decoration-[#D8D3CA] cursor-pointer"
                          >
                            Use in Studio
                          </button>
                        )}
                      </div>
                    </div>

                    {activeGrant && (
                      <div className="pt-2 border-t border-[#ECE7DF] space-y-1.5 text-xs">
                        <div className="font-mono text-[10px] text-[#6E6A63]">
                          Grant v{activeGrant.grantVersion} · Approved Providers:{' '}
                          {activeGrant.approvedProviders.join(', ')}
                        </div>
                        <div className="flex flex-wrap gap-3">
                          {(
                            [
                              'subscriberComposition',
                              'directCommercialUse',
                              'externalAIInference',
                              'audienceResearch',
                              'brandLikeness',
                            ] as MimiMintGrantScope[]
                          ).map((scope) => {
                            const on = Boolean(activeGrant.scopes[scope]);
                            return (
                              <label
                                key={scope}
                                className="inline-flex items-center gap-1.5 cursor-pointer text-[11px]"
                              >
                                <input
                                  type="checkbox"
                                  checked={on}
                                  disabled={busyAction !== null}
                                  onChange={() =>
                                    void handleToggleScope(ed.editionId, scope, !on)
                                  }
                                />
                                <span className="font-mono">{scope}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Observable Evidence Timeline */}
            <div className="space-y-2.5">
              <h4 className="font-serif italic text-lg text-[#141413]">
                Observable AI & Renderer Evidence
              </h4>
              <div className="border border-[#D8D3CA] bg-white divide-y divide-[#ECE7DF] max-h-72 overflow-y-auto">
                {statement.evidenceTimeline.length === 0 ? (
                  <p className="p-4 text-xs text-[#6E6A63]">
                    No dispatch, generation, or confirmed placement events recorded yet. Visual
                    resemblance scores alone produce $0.00 earnings.
                  </p>
                ) : (
                  statement.evidenceTimeline.slice(0, 12).map((ev) => (
                    <div key={ev.evidenceId} className="p-3 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-[#141413]">{ev.state}</span>
                        <span className="font-mono text-[10px] text-[#6E6A63]">
                          {ev.recordedAtIso.slice(0, 19).replace('T', ' ')}Z
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#524E48]">
                        {ev.componentId} {ev.componentRevision} · Run {ev.runId}
                        {ev.provider ? ` · ${ev.provider}` : ''}
                      </div>
                      {typeof ev.resemblanceScore === 'number' && (
                        <div className="text-[11px] text-[#9A3412]">
                          Resemblance score {(ev.resemblanceScore * 100).toFixed(0)}% · Earnings:
                          $0.00 (resemblance never triggers payout)
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
};
