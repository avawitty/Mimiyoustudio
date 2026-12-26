import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import type {
  MimiMintCreatorStatement,
  MimiMintPublicEditionView,
  MimiMintReviewState,
} from '../types/mimiMint';
import {
  fetchCreatorMintStatement,
  fetchMintPilotConfig,
  fetchMyMintEditionsApi,
  fetchPublicMintEditions,
  updateEditionLicensePriceApi,
  updateEditionReviewStateApi,
} from '../services/mimiMintClient';
import { useUser } from '../contexts/UserContext';
import type { DollRecord, SpecimenRecord } from '../types';
import { MimiMintProposalModal } from './MimiMintProposalModal';
import { MintProvenanceInspector } from './MintProvenanceInspector';

type MintTinSubTab =
  | 'collected'
  | 'created'
  | 'pending'
  | 'in_circulation'
  | 'earnings'
  | 'verify';

const SUB_TABS: ReadonlyArray<{ id: MintTinSubTab; label: string }> = [
  { id: 'collected', label: 'Collected' },
  { id: 'created', label: 'Created' },
  { id: 'pending', label: 'Pending' },
  { id: 'in_circulation', label: 'In Circulation' },
  { id: 'earnings', label: 'Earnings' },
  { id: 'verify', label: 'Verify' },
];

interface MintTinPanelProps {
  dolls?: DollRecord[];
  specimens?: SpecimenRecord[];
  onUseInStudio?: (editionId: string, componentRevision: string) => void;
}

export const MintTinPanel: React.FC<MintTinPanelProps> = ({
  dolls = [],
  specimens = [],
  onUseInStudio,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'creator_orchid_studio';

  const [tab, setTab] = useState<MintTinSubTab>('created');
  const [myEditions, setMyEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [publicEditions, setPublicEditions] = useState<MimiMintPublicEditionView[]>([]);
  const [statement, setStatement] = useState<MimiMintCreatorStatement | null>(null);
  const [stripeMode, setStripeMode] = useState<'live' | 'test' | 'unconfigured'>('unconfigured');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [config, mine, pub, stmt] = await Promise.all([
        fetchMintPilotConfig().catch(() => null),
        fetchMyMintEditionsApi(uid).catch(() => []),
        fetchPublicMintEditions().catch(() => []),
        fetchCreatorMintStatement(uid, uid).catch(() => null),
      ]);
      if (config?.stripeMode) setStripeMode(config.stripeMode);
      setMyEditions(mine);
      setPublicEditions(pub);
      setStatement(stmt);
      const drafts: Record<string, string> = {};
      mine.forEach((ed) => {
        drafts[ed.editionId] =
          typeof ed.directLicensePriceMinor === 'number'
            ? (ed.directLicensePriceMinor / 100).toFixed(2).replace(/\.00$/, '')
            : '';
      });
      setPriceDrafts(drafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    const onRefresh = () => void loadData();
    window.addEventListener('mimi:mint-edition-issued', onRefresh);
    return () => window.removeEventListener('mimi:mint-edition-issued', onRefresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const filteredMine = useMemo(() => {
    if (tab === 'pending') {
      return myEditions.filter((ed) => ed.reviewState === 'pending_review');
    }
    if (tab === 'in_circulation') {
      return myEditions.filter(
        (ed) => !ed.reviewState || ed.reviewState === 'in_circulation'
      );
    }
    return myEditions;
  }, [myEditions, tab]);

  const handleSavePrice = async (edition: MimiMintPublicEditionView) => {
    const raw = (priceDrafts[edition.editionId] ?? '').trim();
    let priceMinor: number | null = null;
    if (raw) {
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 1 || num > 50000) {
        setNotice({ tone: 'err', text: 'Set a license price between $1 and $50,000, or leave blank.' });
        return;
      }
      priceMinor = Math.round(num * 100);
    }
    setSavingId(edition.editionId);
    setNotice(null);
    try {
      const updated = await updateEditionLicensePriceApi(edition.editionId, priceMinor, uid);
      setMyEditions((prev) =>
        prev.map((row) => (row.editionId === updated.editionId ? updated : row))
      );
      setNotice({
        tone: 'ok',
        text:
          priceMinor !== null
            ? `Updated commercial license price for ${updated.editionLabel} to $${(priceMinor / 100).toFixed(2)}.`
            : `Cleared commercial license price for ${updated.editionLabel}.`,
      });
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : 'Could not update price.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleReviewAction = async (
    edition: MimiMintPublicEditionView,
    nextState: MimiMintReviewState
  ) => {
    setSavingId(edition.editionId);
    setNotice(null);
    try {
      const updated = await updateEditionReviewStateApi(edition.editionId, nextState, undefined, uid);
      setMyEditions((prev) =>
        prev.map((row) => (row.editionId === updated.editionId ? updated : row))
      );
      window.dispatchEvent(new CustomEvent('mimi:mint-edition-issued'));
      setNotice({
        tone: 'ok',
        text:
          nextState === 'in_circulation'
            ? `${updated.editionLabel} is now in circulation.`
            : `${updated.editionLabel} moved to ${nextState.replace(/_/g, ' ')}.`,
      });
    } catch (err) {
      setNotice({ tone: 'err', text: err instanceof Error ? err.message : 'Could not update status.' });
    } finally {
      setSavingId(null);
    }
  };

  const formatMoney = (minor: number | undefined | null) =>
    typeof minor === 'number' ? `$${(minor / 100).toFixed(2)}` : '$0.00';

  return (
    <section className="space-y-6 text-nous-text">
      {/* Editorial Tin Header */}
      <div className="border border-nous-border bg-[#F7F4ED] text-[#141413] p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2 max-w-xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53]">
            Would you care for a Mint?
          </p>
          <h2 className="font-serif italic text-3xl sm:text-4xl tracking-tight leading-none">
            My Mint Tin
          </h2>
          <p className="font-serif text-sm text-[#524E48] leading-relaxed">
            Your collection of creative capital — reusable frames, motifs, and authorized
            characters kept pristine inside a silver archival tin.
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48] pt-1">
            {myEditions.length} created · {publicEditions.length} in collection · Stripe{' '}
            {stripeMode === 'live'
              ? 'live'
              : stripeMode === 'test'
                ? 'test mode'
                : 'setup needed'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsSubmitOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#141413] text-[#F7F4ED] hover:bg-[#0D7A53] font-mono text-[11px] uppercase tracking-[0.14em] transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Submit a Mint
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-5 border-b border-nous-border">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`pb-2.5 font-mono text-[11px] uppercase tracking-[0.14em] border-b-2 transition-colors cursor-pointer ${
              tab === t.id
                ? 'border-[#0D7A53] text-[#0D7A53]'
                : 'border-transparent text-nous-subtle hover:text-nous-text'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`p-3 border font-mono text-[11px] ${
            notice.tone === 'ok'
              ? 'border-[#0D7A53]/40 bg-[#F2F7F4] text-[#0D7A53]'
              : 'border-[#9E2A2B]/40 bg-[#FAF0F0] text-[#9E2A2B]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {loading ? (
        <p className="font-mono text-[11px] text-nous-subtle py-6">Opening your Mint Tin…</p>
      ) : tab === 'verify' ? (
        <MintProvenanceInspector />
      ) : tab === 'collected' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {publicEditions.length === 0 ? (
            <p className="font-serif italic text-sm text-nous-subtle col-span-full py-6">
              No Mints are in circulation yet. Submit your first piece to begin.
            </p>
          ) : (
            publicEditions.map((ed) => (
              <article key={ed.editionId} className="border border-nous-border bg-nous-surface flex flex-col">
                <div className="bg-[#F7F4ED] border-b border-nous-border p-4 aspect-[4/3] flex items-center justify-center">
                  {ed.approvedPreviewDataUri?.trim() ? (
                    <img
                      src={ed.approvedPreviewDataUri.trim()}
                      alt={ed.editionLabel}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle text-center">
                      {ed.editionLabel}
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle">
                      {ed.mintKind || 'object'} · {ed.category || ed.componentType}
                    </p>
                    <h3 className="font-serif text-lg mt-0.5">{ed.editionLabel}</h3>
                    <p className="text-xs text-nous-subtle">{ed.creatorCredit}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-nous-border/60 font-mono text-[10px] uppercase tracking-[0.12em]">
                    <span className="text-[#0D7A53]">
                      {typeof ed.directLicensePriceMinor === 'number'
                        ? `$${(ed.directLicensePriceMinor / 100).toFixed(2)} license`
                        : 'Subscriber use'}
                    </span>
                    <a
                      href={ed.canonicalEditionPath || `/editions/${encodeURIComponent(ed.slug)}`}
                      className="inline-flex items-center gap-1 hover:text-[#0D7A53]"
                    >
                      Open <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      ) : tab === 'earnings' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Estimated', value: formatMoney(statement?.totals?.estimatedMinor) },
              { label: 'Earned', value: formatMoney(statement?.totals?.earnedMinor) },
              { label: 'Available', value: formatMoney(statement?.totals?.availableMinor) },
              { label: 'Transferred', value: formatMoney(statement?.totals?.transferredMinor) },
            ].map((item) => (
              <div key={item.label} className="border border-nous-border bg-nous-surface p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle">
                  {item.label}
                </p>
                <p className="font-serif text-2xl tabular-nums mt-1">{item.value}</p>
              </div>
            ))}
          </div>
          <p className="font-serif text-xs text-nous-subtle">
            Earnings reflect verified licensing orders and settled pool allocations only. Set your
            per-edition commercial license price inside the Created tab to accept payments via
            Stripe Checkout once your Stripe key is configured.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMine.length === 0 ? (
            <div className="border border-dashed border-nous-border p-8 text-center space-y-3">
              <p className="font-serif italic text-base text-nous-subtle">
                {tab === 'pending'
                  ? 'Nothing is waiting for review right now.'
                  : 'Your Mint Tin is ready for its first piece.'}
              </p>
              <button
                type="button"
                onClick={() => setIsSubmitOpen(true)}
                className="px-4 py-2 border border-nous-text font-mono text-[10px] uppercase tracking-[0.14em] hover:bg-nous-text hover:text-nous-base cursor-pointer"
              >
                Submit a Mint
              </button>
            </div>
          ) : (
            filteredMine.map((ed) => {
              const isBusy = savingId === ed.editionId;
              const isPending = ed.reviewState === 'pending_review';
              const isWithdrawn = ed.reviewState === 'withdrawn';
              return (
                <article
                  key={ed.editionId}
                  className="border border-nous-border bg-nous-surface p-4 flex flex-col md:flex-row gap-4 items-start"
                >
                  {ed.approvedPreviewDataUri?.trim() ? (
                    <img
                      src={ed.approvedPreviewDataUri.trim()}
                      alt={ed.editionLabel}
                      className="w-24 h-28 object-contain border border-nous-border bg-[#F7F4ED] shrink-0"
                    />
                  ) : (
                    <div className="w-24 h-28 border border-nous-border bg-[#F7F4ED] shrink-0 flex items-center justify-center font-mono text-[10px] uppercase text-nous-subtle">
                      Mint
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle">
                      <span className={isPending ? 'text-[#7A4F10]' : isWithdrawn ? 'text-[#9E2A2B]' : 'text-[#0D7A53]'}>
                        {isPending ? 'Pending review' : isWithdrawn ? 'Withdrawn' : 'In circulation'}
                      </span>
                      <span>·</span>
                      <span>{ed.mintKind || 'object'}</span>
                      <span>·</span>
                      <span>{ed.category || ed.componentType}</span>
                    </div>
                    <h3 className="font-serif text-xl leading-snug">{ed.editionLabel}</h3>
                    {ed.assetUrn && (
                      <p className="font-mono text-[10px] text-nous-subtle break-all">
                        {ed.assetUrn}
                      </p>
                    )}

                    {/* Settable Stripe License Price Control */}
                    <div className="flex flex-wrap items-end gap-3 pt-2">
                      <label className="block space-y-1">
                        <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-nous-subtle">
                          Commercial license (USD)
                        </span>
                        <input
                          type="number"
                          min="1"
                          max="50000"
                          step="1"
                          placeholder="Unset"
                          value={priceDrafts[ed.editionId] ?? ''}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({ ...prev, [ed.editionId]: e.target.value }))
                          }
                          className="w-28 px-2.5 py-1.5 border border-nous-border bg-nous-base font-mono text-xs tabular-nums focus:border-[#0D7A53] focus:outline-none"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSavePrice(ed)}
                        className="px-3 py-1.5 border border-nous-text font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-nous-text hover:text-nous-base disabled:opacity-40 cursor-pointer"
                      >
                        Save Price
                      </button>

                      {(isPending || isWithdrawn) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReviewAction(ed, 'in_circulation')}
                          className="px-3 py-1.5 bg-[#0D7A53] text-[#F7F4ED] font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-[#0A6242] disabled:opacity-40 cursor-pointer"
                        >
                          Publish to Circulation
                        </button>
                      )}

                      {!isWithdrawn && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReviewAction(ed, 'withdrawn')}
                          className="px-3 py-1.5 text-nous-subtle hover:text-[#9E2A2B] font-mono text-[10px] uppercase tracking-[0.12em] cursor-pointer"
                        >
                          Withdraw
                        </button>
                      )}

                      <a
                        href={ed.canonicalEditionPath || `/editions/${encodeURIComponent(ed.slug)}`}
                        className="ml-auto inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-nous-subtle hover:text-nous-text"
                      >
                        Edition Page <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {isSubmitOpen && (
        <MimiMintProposalModal
          isOpen={isSubmitOpen}
          dolls={dolls}
          specimens={specimens}
          onClose={() => setIsSubmitOpen(false)}
          onIssued={() => {
            void loadData();
          }}
          onUseInStudio={onUseInStudio}
        />
      )}
    </section>
  );
};
