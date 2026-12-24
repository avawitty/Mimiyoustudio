import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import { CreativeLineagePanel } from './CreativeLineagePanel';
import { useUser } from '../contexts/UserContext';
import type { MimiMintPublicEditionView } from '../types/mimiMint';
import {
  fetchMintPilotConfig,
  fetchPublicEditionJsonLd,
  fetchPublicMintEdition,
  recordMintDiscoveryEvent,
  startMintStripeCheckoutApi,
  updateEditionLicensePriceApi,
} from '../services/mimiMintClient';

interface MimiMintEditionViewProps {
  editionSlug: string;
  onExit?: () => void;
}

export const MimiMintEditionView: React.FC<MimiMintEditionViewProps> = ({
  editionSlug,
  onExit,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'creator_orchid_studio';

  const [edition, setEdition] = useState<MimiMintPublicEditionView | null>(null);
  const [jsonLd, setJsonLd] = useState<Record<string, unknown> | null>(null);
  const [stripeMode, setStripeMode] = useState<'live' | 'test' | 'unconfigured'>('unconfigured');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Commercial License Checkout (real Stripe API)
  const [buyerOrg, setBuyerOrg] = useState('');
  const [projectName, setProjectName] = useState('');
  const [directTermsAccepted, setDirectTermsAccepted] = useState(false);
  const [checkoutNote, setCheckoutNote] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  // Creator-settable price inline editor
  const [priceDraft, setPriceDraft] = useState('');
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [priceNote, setPriceNote] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Collapsible technical sections
  const [showEditionDetails, setShowEditionDetails] = useState(false);
  const [showDeveloperInfo, setShowDeveloperInfo] = useState(false);
  const [showJsonLd, setShowJsonLd] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const [view, config] = await Promise.all([
          fetchPublicMintEdition(editionSlug),
          fetchMintPilotConfig().catch(() => null),
        ]);
        if (!active) return;
        if (config?.stripeMode) setStripeMode(config.stripeMode);
        if (!view) {
          setError('This Mint edition was not found or has been withdrawn.');
          setLoading(false);
          return;
        }
        setEdition(view);
        setPriceDraft(
          typeof view.directLicensePriceMinor === 'number'
            ? (view.directLicensePriceMinor / 100).toFixed(2).replace(/\.00$/, '')
            : ''
        );
        void recordMintDiscoveryEvent(view.editionId, 'view', {
          componentRevision: view.componentRevision,
        });
        const ld = await fetchPublicEditionJsonLd(view.slug);
        if (active) setJsonLd(ld);
      } catch (err: any) {
        if (active) setError(err?.message || 'Unable to load public edition.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editionSlug]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://mimi.you';
  const embedIframeSnippet = edition
    ? `<iframe src="${origin}${edition.embedPath}" title="${edition.editionLabel} by ${edition.creatorCredit}" width="420" height="460" style="border:1px solid #D8D3CA;background:#F7F4ED;" loading="lazy"></iframe>`
    : '';

  const handleCopyEmbed = async () => {
    if (!embedIframeSnippet) return;
    try {
      await navigator.clipboard.writeText(embedIframeSnippet);
      setCopiedEmbed(true);
      window.setTimeout(() => setCopiedEmbed(false), 1800);
    } catch {}
  };

  const handleDownloadJsonLd = () => {
    if (!jsonLd || !edition) return;
    const blob = new Blob([JSON.stringify(jsonLd, null, 2)], {
      type: 'application/ld+json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${edition.slug}.jsonld`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleStripeCheckout = async () => {
    if (!edition || !directTermsAccepted) return;
    setIsCheckingOut(true);
    setCheckoutNote(null);
    try {
      const session = await startMintStripeCheckoutApi(
        {
          editionId: edition.editionId,
          buyerOrganization: buyerOrg.trim() || undefined,
          projectName: projectName.trim() || undefined,
          commercialScope: `Non-exclusive commercial license for ${edition.editionLabel}`,
        },
        uid
      );
      if (session.checkoutUrl) {
        window.location.assign(session.checkoutUrl);
        return;
      }
      setCheckoutNote({
        tone: 'ok',
        text: `Stripe Checkout session created (${session.sessionId}).`,
      });
    } catch (err: any) {
      if (err?.code === 'STRIPE_NOT_CONFIGURED') {
        setCheckoutNote({
          tone: 'warn',
          text:
            'Stripe checkout is not configured in this environment yet. Add STRIPE_SECRET_KEY (and STRIPE_WEBHOOK_SECRET) in your environment settings to accept real license payments.',
        });
      } else {
        setCheckoutNote({
          tone: 'err',
          text: err?.message || 'Could not start Stripe checkout for this license.',
        });
      }
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleUpdatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edition) return;
    const trimmed = priceDraft.trim();
    let priceMinor: number | null = null;
    if (trimmed) {
      const num = Number(trimmed);
      if (!Number.isFinite(num) || num < 1 || num > 50000) {
        setPriceNote({ tone: 'err', text: 'Enter a price between $1 and $50,000, or leave blank.' });
        return;
      }
      priceMinor = Math.round(num * 100);
    }
    setIsSavingPrice(true);
    setPriceNote(null);
    try {
      const updated = await updateEditionLicensePriceApi(edition.editionId, priceMinor, uid);
      setEdition(updated);
      setPriceNote({
        tone: 'ok',
        text:
          priceMinor !== null
            ? `Commercial license price updated to $${(priceMinor / 100).toFixed(2)}.`
            : 'Commercial license price cleared.',
      });
    } catch (err: any) {
      setPriceNote({
        tone: 'err',
        text: err?.message || 'Only the edition creator can change this license price.',
      });
    } finally {
      setIsSavingPrice(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F4ED] text-[#141413] flex items-center justify-center p-8">
        <p className="font-mono text-xs text-[#6E6A63]">Loading Mint edition…</p>
      </div>
    );
  }

  if (error || !edition) {
    return (
      <div className="min-h-screen bg-[#F7F4ED] text-[#141413] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="font-serif italic text-3xl">Edition Unavailable</h1>
        <p className="text-sm text-[#524E48] max-w-md">{error}</p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 border border-[#141413] text-xs cursor-pointer"
          >
            Return to Mimi
          </button>
        )}
      </div>
    );
  }

  const hasPrice =
    typeof edition.directLicensePriceMinor === 'number' && edition.directLicensePriceMinor >= 100;
  const formattedPrice = hasPrice
    ? `$${(edition.directLicensePriceMinor! / 100).toFixed(2)}`
    : null;

  const urlParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const returnedLicenseStatus = urlParams?.get('license');

  return (
    <div
      data-testid="mimi-mint-edition-page"
      className="min-h-screen bg-[#F7F4ED] text-[#141413]"
    >
      {/* Top Bar */}
      <header className="border-b border-[#D8D3CA] px-6 py-4 flex items-center justify-between gap-8 print:hidden">
        <a href="/" className="shrink-0">
          <MimiWordmark height={22} title={null} className="text-[#141413]" />
        </a>
        <nav className="hidden sm:flex items-center gap-6 text-xs text-[#524E48]">
          <a href={edition.creatorCatalogPath} className="hover:text-[#141413] whitespace-nowrap">
            More by {edition.creatorCredit}
          </a>
          <a href={edition.embedPath} className="hover:text-[#141413] whitespace-nowrap">
            Embed View
          </a>
          <a href={edition.certificatePath} target="_blank" rel="noreferrer" className="hover:text-[#141413] whitespace-nowrap">
            Certificate
          </a>
        </nav>
        <a
          href={edition.useInStudioPath}
          data-testid="edition-use-in-studio-btn"
          className="px-4 py-2 bg-[#0D7A53] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
        >
          Use in Studio
        </a>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-10">
        {returnedLicenseStatus === 'success' && (
          <div className="border border-[#0D7A53]/40 bg-[#F2F7F4] p-4 text-sm text-[#0D7A53]">
            Thank you — your Stripe license checkout completed. Confirmation will appear once the
            payment webhook settles.
          </div>
        )}
        {returnedLicenseStatus === 'cancelled' && (
          <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-4 text-sm text-[#524E48]">
            Stripe checkout was cancelled. No payment was taken.
          </div>
        )}

        {/* Primary Artwork & Opportunity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-3">
            <div className="border border-[#D8D3CA] bg-[#FAF8F5] p-8 flex items-center justify-center min-h-[420px]">
              {edition.approvedPreviewDataUri ? (
                <img
                  src={edition.approvedPreviewDataUri}
                  alt={`${edition.editionLabel} — ${edition.componentLabel}`}
                  referrerPolicy="no-referrer"
                  className="max-h-[380px] object-contain"
                />
              ) : (
                <div className="text-xs text-[#6E6A63]">Preview unavailable</div>
              )}
            </div>
            <p className="text-xs font-serif italic text-[#524E48]">
              {edition.editionLabel} · Isolated public preview. Originals remain private.
            </p>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2 border-b border-[#D8D3CA] pb-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53]">
                {edition.mintKind || 'object'} · {edition.category || edition.componentType} · No.{' '}
                {String(edition.editionNumber).padStart(3, '0')}
              </div>
              <h1 className="font-serif italic text-4xl text-[#141413] text-balance">
                {edition.editionLabel}
              </h1>
              <p className="text-sm text-[#524E48]">
                By{' '}
                <a
                  href={edition.creatorCatalogPath}
                  className="text-[#141413] underline decoration-[#D8D3CA] hover:decoration-[#141413]"
                >
                  {edition.creatorCredit}
                </a>{' '}
                <span className="font-mono text-xs text-[#6E6A63]">@{edition.creatorHandle}</span>
              </p>
              <p className="text-sm text-[#524E48] leading-relaxed pt-1">{edition.description}</p>
            </div>

            <dl className="divide-y divide-[#E5E0D7] text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Subscriber use</dt>
                <dd className="text-xs text-[#141413]">
                  {edition.subscriberIncluded ? 'Included with membership' : 'Not enabled'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Commercial license</dt>
                <dd className="font-mono tabular-nums text-xs text-[#141413]">
                  {edition.directLicenseAvailable
                    ? formattedPrice
                      ? `${formattedPrice} USD`
                      : 'Price set by creator'
                    : 'Not offered'}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Permitted uses</dt>
                <dd className="text-right text-xs text-[#141413] max-w-xs space-y-1">
                  {edition.permittedUsesSummary.map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap gap-2.5 pt-2 print:hidden">
              <a
                href={edition.useInStudioPath}
                className="px-5 py-2.5 bg-[#0D7A53] text-white text-xs font-medium hover:opacity-90 whitespace-nowrap"
              >
                Use in Studio
              </a>
              {edition.provenanceSvgPath && (
                <a
                  href={edition.provenanceSvgPath}
                  download={`${edition.slug}.svg`}
                  className="px-4 py-2.5 border border-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-[#F7F4ED] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download size={13} />
                  <span>Download Provenance SVG</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2.5 border border-[#D8D3CA] text-xs text-[#141413] hover:border-[#141413] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer size={13} />
                <span>Print Certificate</span>
              </button>
            </div>
          </div>
        </div>

        {/* Creative Lineage & Authorized Appearances */}
        <CreativeLineagePanel edition={edition} />

        {/* Commercial License via Stripe API */}
        {edition.directLicenseAvailable && (
          <section className="border border-[#D8D3CA] bg-[#FAF8F5] p-6 space-y-4 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-[#0D7A53]" />
                <h2 className="font-serif italic text-2xl">Commercial License</h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                Stripe ·{' '}
                {stripeMode === 'live'
                  ? 'live'
                  : stripeMode === 'test'
                    ? 'test mode'
                    : 'setup required'}
              </span>
            </div>

            <p className="text-sm text-[#524E48] leading-relaxed max-w-2xl">
              Ordinary Studio creations are included for members. Purchase a separate non-exclusive
              commercial license directly through Stripe at the creator’s set price
              {formattedPrice ? ` (${formattedPrice} USD)` : ''}.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6A63]">
                  Buyer or studio name
                </span>
                <input
                  type="text"
                  value={buyerOrg}
                  onChange={(e) => setBuyerOrg(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-[#D8D3CA] bg-white text-xs focus:border-[#0D7A53] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6A63]">
                  Project name
                </span>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Autumn Campaign"
                  className="w-full px-3 py-2 border border-[#D8D3CA] bg-white text-xs focus:border-[#0D7A53] focus:outline-none"
                />
              </label>
            </div>

            <label className="flex items-start gap-2 text-xs text-[#524E48] cursor-pointer max-w-2xl">
              <input
                type="checkbox"
                checked={directTermsAccepted}
                onChange={(e) => setDirectTermsAccepted(e.target.checked)}
                className="mt-0.5 accent-[#0D7A53]"
              />
              <span>
                I accept the non-exclusive license terms ({edition.acceptedTermsVersion}). The
                creator retains ownership and credit.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isCheckingOut || !directTermsAccepted || !hasPrice}
                onClick={() => void handleStripeCheckout()}
                className="px-5 py-2.5 bg-[#141413] text-[#F7F4ED] font-mono text-[11px] uppercase tracking-[0.12em] hover:bg-[#0D7A53] disabled:opacity-45 cursor-pointer transition-colors"
              >
                {isCheckingOut
                  ? 'Opening Stripe…'
                  : hasPrice
                    ? `Purchase License · ${formattedPrice}`
                    : 'Awaiting Creator Price'}
              </button>
            </div>

            {checkoutNote && (
              <div
                className={`p-3 border text-xs ${
                  checkoutNote.tone === 'ok'
                    ? 'border-[#0D7A53]/40 bg-[#F2F7F4] text-[#0D7A53]'
                    : checkoutNote.tone === 'warn'
                      ? 'border-[#9E6B24]/40 bg-[#FDF7EC] text-[#7A4F10]'
                      : 'border-[#9E2A2B]/40 bg-[#FAF0F0] text-[#9E2A2B]'
                }`}
              >
                {checkoutNote.text}
              </div>
            )}

            {/* Creator-only settable price editor (server enforces owner check) */}
            <form
              onSubmit={handleUpdatePrice}
              className="border-t border-[#D8D3CA] pt-4 flex flex-wrap items-end gap-3"
            >
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6E6A63]">
                  Creator price setting (USD)
                </span>
                <input
                  type="number"
                  min="1"
                  max="50000"
                  step="1"
                  placeholder="Unset"
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                  className="w-32 px-3 py-1.5 border border-[#D8D3CA] bg-white font-mono text-xs tabular-nums focus:border-[#0D7A53] focus:outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={isSavingPrice}
                className="px-3.5 py-1.5 border border-[#141413] font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-[#141413] hover:text-[#F7F4ED] disabled:opacity-45 cursor-pointer"
              >
                {isSavingPrice ? 'Saving…' : 'Set License Price'}
              </button>
              {priceNote && (
                <span
                  className={`text-xs ${
                    priceNote.tone === 'ok' ? 'text-[#0D7A53]' : 'text-[#9E2A2B]'
                  }`}
                >
                  {priceNote.text}
                </span>
              )}
            </form>
          </section>
        )}

        {/* Printable Certificate */}
        <section
          data-testid="certificate-of-edition-section"
          className="border border-[#141413] bg-[#FAF8F5] p-8 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D3CA] pb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
            <span>Mimi Mint Certificate of Edition</span>
            <span>
              No. {String(edition.editionNumber).padStart(3, '0')} · {edition.issuedAtIso.slice(0, 10)}
            </span>
          </div>
          <p className="font-serif italic text-2xl text-[#141413]">{edition.certificateCopy}</p>
          <p className="text-xs text-[#6E6A63] pt-2 border-t border-[#E5E0D7]">
            {edition.verificationStatusNote}
          </p>
        </section>

        {/* Collapsible Edition Details & Developer Information */}
        <div className="space-y-3 print:hidden">
          <div className="border border-[#D8D3CA] bg-[#FAF8F5]">
            <button
              type="button"
              onClick={() => setShowEditionDetails((v) => !v)}
              className="w-full px-5 py-3.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#524E48] hover:text-[#141413] cursor-pointer"
            >
              <span>Edition Details</span>
              {showEditionDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showEditionDetails && (
              <dl className="px-5 pb-5 divide-y divide-[#E5E0D7] text-xs">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#6E6A63]">Component ID</dt>
                  <dd className="font-mono">{edition.componentId} ({edition.componentRevision})</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#6E6A63]">Terms Version</dt>
                  <dd className="font-mono">{edition.acceptedTermsVersion}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#6E6A63]">Publishing Domain</dt>
                  <dd className="font-mono">{edition.verifiedPublishingDomain}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#6E6A63]">Approved Byte Digest</dt>
                  <dd className="font-mono truncate max-w-[260px]">{edition.approvedByteDigest}</dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-[#6E6A63]">Off-Chain Receipt Digest</dt>
                  <dd className="font-mono truncate max-w-[260px]">{edition.offChainReceiptDigest}</dd>
                </div>
              </dl>
            )}
          </div>

          <div className="border border-[#D8D3CA] bg-[#FAF8F5]">
            <button
              type="button"
              onClick={() => setShowDeveloperInfo((v) => !v)}
              className="w-full px-5 py-3.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#524E48] hover:text-[#141413] cursor-pointer"
            >
              <span>Developer Information</span>
              {showDeveloperInfo ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showDeveloperInfo && (
              <div className="px-5 pb-5 space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono uppercase text-[10px] tracking-[0.12em] text-[#6E6A63]">
                      Credited Embed Snippet
                    </span>
                    <a
                      href={edition.embedPath}
                      className="text-[#0D7A53] inline-flex items-center gap-1 hover:underline"
                    >
                      Standalone Embed <ExternalLink size={11} />
                    </a>
                  </div>
                  <pre className="p-3 bg-white border border-[#E5E0D7] text-[11px] font-mono overflow-x-auto">
                    {embedIframeSnippet}
                  </pre>
                  <button
                    type="button"
                    onClick={() => void handleCopyEmbed()}
                    className="px-3.5 py-1.5 border border-[#141413] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedEmbed ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedEmbed ? 'Copied' : 'Copy Embed Code'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5E0D7]">
                  <button
                    type="button"
                    onClick={handleDownloadJsonLd}
                    className="px-3.5 py-1.5 border border-[#D8D3CA] hover:border-[#141413] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download size={12} />
                    <span>Download JSON-LD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowJsonLd((v) => !v)}
                    className="px-3.5 py-1.5 border border-[#D8D3CA] hover:border-[#141413] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileJson size={12} />
                    <span>{showJsonLd ? 'Hide JSON-LD' : 'Inspect JSON-LD'}</span>
                  </button>
                  <a
                    href={edition.jsonLdPath}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 border border-[#D8D3CA] hover:border-[#141413] inline-flex items-center gap-1.5"
                  >
                    <Code2 size={12} />
                    <span>Raw JSON-LD</span>
                  </a>
                </div>

                {showJsonLd && jsonLd && (
                  <pre className="p-3 bg-white border border-[#E5E0D7] text-[11px] font-mono overflow-x-auto max-h-80">
                    {JSON.stringify(jsonLd, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
