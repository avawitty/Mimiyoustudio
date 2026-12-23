import React, { useEffect, useState } from 'react';
import { Check, Code2, Copy, Download, ExternalLink, FileJson, Printer, ShieldCheck } from 'lucide-react';
import { MimiWordmark } from './MimiWordmark';
import type { MimiMintDirectLicenseOrder, MimiMintPublicEditionView } from '../types/mimiMint';
import {
  createDirectLicenseOrderApi,
  fetchPublicEditionJsonLd,
  fetchPublicMintEdition,
  fulfillDirectLicenseUseApi,
  recordMintDiscoveryEvent,
  settleDirectLicenseWebhookApi,
} from '../services/mimiMintClient';

interface MimiMintEditionViewProps {
  editionSlug: string;
  onExit?: () => void;
}

export const MimiMintEditionView: React.FC<MimiMintEditionViewProps> = ({
  editionSlug,
  onExit,
}) => {
  const [edition, setEdition] = useState<MimiMintPublicEditionView | null>(null);
  const [jsonLd, setJsonLd] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [showJsonLd, setShowJsonLd] = useState(false);

  // Direct Special-Use License Sandbox Checkout state
  const [buyerOrg, setBuyerOrg] = useState('Maison Solis Brand Studio');
  const [projectName, setProjectName] = useState('AW26 Internal Concept Board');
  const [directTermsAccepted, setDirectTermsAccepted] = useState(false);
  const [directOrder, setDirectOrder] = useState<MimiMintDirectLicenseOrder | null>(null);
  const [directStatusNote, setDirectStatusNote] = useState<string | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const view = await fetchPublicMintEdition(editionSlug);
        if (!active) return;
        if (!view) {
          setError('This Mimi Mint edition record was not found or has been withdrawn.');
          setLoading(false);
          return;
        }
        setEdition(view);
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

  const handleSandboxDirectOrder = async () => {
    if (!edition || !directTermsAccepted) return;
    setIsOrdering(true);
    setDirectStatusNote(null);
    try {
      const order = await createDirectLicenseOrderApi(
        {
          editionId: edition.editionId,
          componentRevision: edition.componentRevision,
          buyerOrganization: buyerOrg,
          commercialScope: 'One completed internal concept-board generation with approved frame',
          projectName,
          approvedProvider: 'gemini-managed',
          grossMinor: 1000,
          creatorShareBps: 7000,
          acceptedTermsVersion: edition.acceptedTermsVersion,
        },
        'sandbox_brand_buyer'
      );
      const settled = await settleDirectLicenseWebhookApi(
        order.orderId,
        {
          webhookEventId: `evt_ui_${order.orderId}`,
          eventType: 'payment_intent.succeeded',
        },
        'sandbox_brand_buyer'
      );
      const completed = await fulfillDirectLicenseUseApi(
        order.orderId,
        {
          runId: `run_ui_${order.orderId}`,
          provider: 'gemini-managed',
          resultRef: `artifact://concept-board/${order.orderId}.png`,
        },
        'sandbox_brand_buyer'
      );
      setDirectOrder(completed || settled.order);
      setDirectStatusNote(
        'Sandbox order settled and deliverable completed ($10.00 gross · $7.00 creator / $3.00 Mimi before costs · 0 pool units). Simulated sandbox receipt recorded.'
      );
    } catch (err: any) {
      setDirectStatusNote(err?.message || 'Unable to complete direct license order.');
    } finally {
      setIsOrdering(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F4ED] text-[#141413] flex items-center justify-center p-8">
        <p className="font-mono text-xs text-[#6E6A63]">Loading public edition record…</p>
      </div>
    );
  }

  if (error || !edition) {
    return (
      <div className="min-h-screen bg-[#F7F4ED] text-[#141413] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="font-serif italic text-3xl">Edition Record Unavailable</h1>
        <p className="text-sm text-[#524E48] max-w-md">{error}</p>
        {onExit && (
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 border border-[#141413] text-xs cursor-pointer"
          >
            Return to Mimi Studio
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="mimi-mint-edition-page"
      className="min-h-screen bg-[#F7F4ED] text-[#141413]"
    >
      {/* Top Bar — 3-Zone Editorial Contract */}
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
            Certificate SVG
          </a>
          <a href={edition.jsonLdPath} target="_blank" rel="noreferrer" className="hover:text-[#141413] whitespace-nowrap">
            JSON-LD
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

      {/* Main Museum Accession Layout */}
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Approved Component Preview Stage */}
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
                <div className="text-xs text-[#6E6A63]">Approved preview unavailable</div>
              )}
            </div>
            <p className="text-xs font-serif italic text-[#524E48]">
              Fig. 1 — {edition.componentLabel} ({edition.componentId} · {edition.componentRevision}
              ). Approved public component preview only; private source originals are never
              published.
            </p>
          </div>

          {/* Edition Record Metadata */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2 border-b border-[#D8D3CA] pb-5">
              <div className="text-xs font-mono text-[#6E6A63]">
                Edition No. {String(edition.editionNumber).padStart(3, '0')} ·{' '}
                {edition.issuedAtIso.slice(0, 10)} · {edition.verifiedPublishingDomain}
              </div>
              <h1 className="font-serif italic text-4xl text-[#141413] text-balance">
                {edition.editionLabel}
              </h1>
              <p className="text-sm text-[#524E48] leading-relaxed">{edition.description}</p>
            </div>

            <dl className="divide-y divide-[#E5E0D7] text-sm">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Creator Credit</dt>
                <dd className="text-right">
                  <a
                    href={edition.creatorCatalogPath}
                    className="text-[#141413] underline decoration-[#D8D3CA] hover:decoration-[#141413]"
                  >
                    {edition.creatorCredit} (@{edition.creatorHandle})
                  </a>
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Approved Component</dt>
                <dd className="font-mono text-xs text-[#141413]">
                  {edition.componentLabel} · {edition.componentId} ({edition.componentRevision})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Issuance</dt>
                <dd className="font-mono tabular-nums text-xs text-[#141413]">
                  Free Mint ($0.00 {edition.currency})
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Permitted Uses</dt>
                <dd className="text-right text-xs text-[#141413] max-w-xs space-y-1">
                  {edition.permittedUsesSummary.map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Terms Version</dt>
                <dd className="font-mono text-xs text-[#524E48]">{edition.acceptedTermsVersion}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#6E6A63]">Approved Byte Digest</dt>
                <dd className="font-mono text-[11px] text-[#524E48] truncate max-w-[230px]">
                  {edition.approvedByteDigest}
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
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2.5 border border-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-[#F7F4ED] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer size={13} />
                <span>Print Certificate</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJsonLd}
                className="px-4 py-2.5 border border-[#D8D3CA] text-xs text-[#141413] hover:border-[#141413] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download size={13} />
                <span>Download JSON-LD</span>
              </button>
              <button
                type="button"
                onClick={() => setShowJsonLd((v) => !v)}
                className="px-3.5 py-2.5 border border-[#D8D3CA] text-xs text-[#524E48] hover:text-[#141413] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileJson size={13} />
                <span>{showJsonLd ? 'Hide JSON-LD' : 'Inspect JSON-LD'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Printable Certificate of Edition Section */}
        <section
          data-testid="certificate-of-edition-section"
          className="border border-[#141413] bg-[#FAF8F5] p-8 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D3CA] pb-3 text-xs font-mono text-[#524E48]">
            <span>Mimi Mint Certificate of Edition</span>
            <span>
              No. {String(edition.editionNumber).padStart(3, '0')} · {edition.issuedAtIso.slice(0, 10)}
            </span>
          </div>
          <p className="font-serif italic text-2xl text-[#141413]">{edition.certificateCopy}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs text-[#524E48]">
            <div>
              <div className="font-mono text-[10px] text-[#6E6A63]">Verified Publishing Domain</div>
              <div className="font-mono text-[#141413] mt-0.5">{edition.verifiedPublishingDomain}</div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#6E6A63]">Canonical Record</div>
              <div className="font-mono text-[#0D7A53] mt-0.5 truncate">
                {origin}
                {edition.canonicalEditionPath}
              </div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-[#6E6A63]">Off-Chain Receipt Digest</div>
              <div className="font-mono text-[#141413] mt-0.5 truncate">
                {edition.offChainReceiptDigest}
              </div>
            </div>
          </div>
          <p className="text-xs text-[#6E6A63] pt-2 border-t border-[#E5E0D7]">
            {edition.verificationStatusNote}
          </p>
        </section>

        {/* Credited Embed & Direct Special-Use License Sandbox */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 print:hidden">
          <section className="border border-[#D8D3CA] bg-[#FAF8F5] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif italic text-xl">Credited Embed</h2>
              <a
                href={edition.embedPath}
                className="text-xs text-[#0D7A53] inline-flex items-center gap-1 hover:underline"
              >
                <span>Open Standalone Embed</span>
                <ExternalLink size={12} />
              </a>
            </div>
            <p className="text-xs text-[#524E48]">
              Embed on an authorized domain to credit {edition.creatorCredit} and deep-link directly
              into Studio with {edition.componentLabel} ({edition.componentRevision}) selected.
              Embed views are discovery events ($0.00).
            </p>
            <pre className="p-3 bg-white border border-[#E5E0D7] text-[11px] font-mono overflow-x-auto text-[#141413]">
              {embedIframeSnippet}
            </pre>
            <button
              type="button"
              onClick={() => void handleCopyEmbed()}
              className="px-3.5 py-2 border border-[#141413] text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedEmbed ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedEmbed ? 'Embed Snippet Copied' : 'Copy Embed Code'}</span>
            </button>
          </section>

          {edition.directLicenseAvailable && (
            <section className="border border-[#D8D3CA] bg-[#FAF8F5] p-6 space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck size={15} className="text-[#0D7A53]" />
                <h2 className="font-serif italic text-xl">Direct Special-Use License (Sandbox)</h2>
              </div>
              <p className="text-xs text-[#524E48]">
                Ordinary Studio exports are included in eligible subscriptions. Purchase a separate
                direct license for scoped commercial use ($10.00 sandbox · 70% creator / 30% Mimi
                before costs · excluded from subscription pool).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#6E6A63]">Buyer Organization</span>
                  <input
                    type="text"
                    value={buyerOrg}
                    onChange={(e) => setBuyerOrg(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-[#D8D3CA] bg-white text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#6E6A63]">Project / Deliverable</span>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-[#D8D3CA] bg-white text-xs"
                  />
                </label>
              </div>
              <label className="flex items-start gap-2 text-xs text-[#524E48] cursor-pointer">
                <input
                  type="checkbox"
                  checked={directTermsAccepted}
                  onChange={(e) => setDirectTermsAccepted(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Accept scoped terms ({edition.acceptedTermsVersion}) for 1 internal concept-board
                  generation via approved provider <span className="font-mono">gemini-managed</span>.
                </span>
              </label>
              <button
                type="button"
                disabled={isOrdering || !directTermsAccepted}
                onClick={() => void handleSandboxDirectOrder()}
                className="px-4 py-2 bg-[#141413] text-[#F7F4ED] text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {isOrdering
                  ? 'Settling Sandbox Order…'
                  : 'Purchase $10.00 Sandbox License & Complete Use'}
              </button>
              {directStatusNote && (
                <div className="p-3 border border-[#0D7A53]/40 bg-white text-xs text-[#141413]">
                  {directStatusNote}
                  {directOrder && (
                    <div className="font-mono text-[11px] text-[#524E48] mt-1">
                      Order {directOrder.orderId} · Entitlement {directOrder.entitlementStatus} ·
                      Creator ${(directOrder.creatorMinor / 100).toFixed(2)} / Mimi $
                      {(directOrder.platformMinor / 100).toFixed(2)}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {showJsonLd && jsonLd && (
          <section className="border border-[#D8D3CA] bg-white p-5 space-y-2 print:hidden">
            <div className="flex items-center justify-between text-xs font-mono text-[#524E48]">
              <span className="inline-flex items-center gap-1.5">
                <Code2 size={13} />
                <span>Public Allowlisted JSON-LD 1.1 Export</span>
              </span>
              <span>Single-Edition Projection Only</span>
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto max-h-96 text-[#141413]">
              {JSON.stringify(jsonLd, null, 2)}
            </pre>
          </section>
        )}
      </main>
    </div>
  );
};
