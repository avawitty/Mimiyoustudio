import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Smartphone,
  Monitor,
  ShoppingBag,
  Download,
  Layers,
} from 'lucide-react';
import { EditLayoutTemplate, EditReport } from '../types';
import { PublicEmbedCard } from './PublicEmbedCard';
import { EvidenceItem } from './EvidenceDrawer';
import { buildEditReportJsonLd, serializeJsonLdForScript } from '../utils/semanticGraph';
import { EDIT_EMBED_ITEM_SPECTRUM } from '../utils/editIntelligenceDesk';
import {
  evaluateEditReportEmbedAuthorization,
  EMBED_REVOCABILITY_NOTICE,
} from '../utils/embedDistribution';
import {
  canvasToPngBlob,
  captureElementToPngBlob,
  createPngExportAsset,
  distributePngAssets,
  loadCorsSafeImage,
  sanitizePngFilename,
} from '../utils/pngExportEngine';

interface EmbedPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: EditReport;
  sourceItems?: EvidenceItem[];
  onChangeTemplate?: (template: EditLayoutTemplate) => void;
}

export const EmbedPreviewModal: React.FC<EmbedPreviewModalProps> = ({
  isOpen,
  onClose,
  report,
  sourceItems = [],
  onChangeTemplate,
}) => {
  const [viewportMode, setViewportMode] = useState<'desktop' | 'shopify' | 'mobile'>('shopify');
  const [selectedTemplate, setSelectedTemplate] = useState<EditLayoutTemplate>(
    report.layoutTemplate || 'field_review'
  );
  const [focusedProductId, setFocusedProductId] = useState<string>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFocusedProductId('all');
  }, [isOpen, report.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const presentedProducts = report.productMentions || [];
  const getProductKey = (prod: (typeof presentedProducts)[number], idx: number) =>
    prod.productId || `${prod.productTitle}_${idx}`;
  const focusedProduct =
    focusedProductId === 'all'
      ? null
      : presentedProducts.find((p, idx) => getProductKey(p, idx) === focusedProductId) || null;
  const previewReport: EditReport = focusedProduct
    ? {
        ...report,
        title: focusedProduct.productTitle,
        subtitle: [focusedProduct.brandOrMaker, focusedProduct.category].filter(Boolean).join(' · '),
        productMentions: [focusedProduct],
      }
    : report;

  const activeTemplate = onChangeTemplate
    ? report.layoutTemplate || selectedTemplate
    : selectedTemplate;

  const handleSelectTemplate = (tpl: EditLayoutTemplate) => {
    setSelectedTemplate(tpl);
    if (onChangeTemplate) {
      onChangeTemplate(tpl);
    }
  };

  const origin = window.location.origin;
  const token = report.embedToken || '';
  const editEmbedAuth = evaluateEditReportEmbedAuthorization({
    report,
    template: activeTemplate,
    origin,
  });
  const canEmbed = editEmbedAuth.allowed;
  const iframeCode = editEmbedAuth.iframeHtml;
  const shopifyLiquidCode = editEmbedAuth.shopifyLiquidHtml;

  const jsonLdCode = `<script type="application/ld+json">
${serializeJsonLdForScript(buildEditReportJsonLd(report), true)}
</script>`;

  const copyToClipboard = async (text: string, key: string) => {
    if ((key === 'liquid' || key === 'iframe') && !canEmbed) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setExportFeedback('Clipboard unavailable. Select and copy the reviewed text manually.');
    }
  };

  const renderFallbackPressCardPng = async (): Promise<{
    blob: Blob;
    width: number;
    height: number;
  } | null> => {
    if (typeof document === 'undefined') return null;
    const width = 1080;
    const height = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#D8D3CA';
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, width - 64, height - 64);

    // Header badge
    ctx.fillStyle = '#0D7A53';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText(
      `MIMI ARCHIVAL ${activeTemplate.replace(/_/g, ' ').toUpperCase()} · PRESS CARD`,
      72,
      104
    );
    ctx.strokeStyle = '#E5E0D8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(72, 132);
    ctx.lineTo(width - 72, 132);
    ctx.stroke();

    let cursorY = 196;
    ctx.fillStyle = '#141413';
    ctx.font = 'italic 54px "Cormorant Garamond", Georgia, serif';
    const titleWords = String(previewReport.title || 'Mimi Archival Edit').split(/\s+/);
    let line = '';
    const titleLines: string[] = [];
    for (const w of titleWords) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > width - 144 && line) {
        titleLines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) titleLines.push(line);
    titleLines.slice(0, 3).forEach((ln) => {
      ctx.fillText(ln, 72, cursorY);
      cursorY += 64;
    });

    // Optional lead image
    const leadImage =
      previewReport.productMentions?.find((p) => p.imageUrl)?.imageUrl ||
      previewReport.productMentions?.find((p) => p.provenancePhotos?.[0]?.url)?.provenancePhotos?.[0]?.url ||
      sourceItems.find((s) => s.imageUrl)?.imageUrl ||
      '';
    if (leadImage) {
      const img = await loadCorsSafeImage(leadImage);
      if (img) {
        const boxX = 72;
        const boxY = cursorY + 12;
        const boxW = width - 144;
        const boxH = 520;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 16);
        ctx.clip();
        const scale = Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, boxX + (boxW - dw) / 2, boxY + (boxH - dh) / 2, dw, dh);
        ctx.restore();
        cursorY = boxY + boxH + 46;
      }
    }

    // Verdict / thesis block
    const summaryText =
      previewReport.editorialThesis ||
      previewReport.subtitle ||
      previewReport.inquiryQuestion ||
      'Independent editorial critique compiled in Mimi::you.';
    ctx.fillStyle = '#262523';
    ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif';
    const words = String(summaryText).split(/\s+/);
    let bodyLine = '';
    const bodyLines: string[] = [];
    for (const w of words) {
      const test = bodyLine ? `${bodyLine} ${w}` : w;
      if (ctx.measureText(test).width > width - 144 && bodyLine) {
        bodyLines.push(bodyLine);
        bodyLine = w;
      } else {
        bodyLine = test;
      }
    }
    if (bodyLine) bodyLines.push(bodyLine);
    bodyLines.slice(0, 5).forEach((ln, idx) => {
      ctx.fillText(ln, 72, cursorY + idx * 38);
    });

    // Footer
    ctx.strokeStyle = '#E5E0D8';
    ctx.beginPath();
    ctx.moveTo(72, height - 112);
    ctx.lineTo(width - 72, height - 112);
    ctx.stroke();
    ctx.fillStyle = '#6E6A63';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('MIMI::YOU · SOVEREIGN RECORD', 72, height - 68);
    ctx.fillStyle = '#0D7A53';
    ctx.textAlign = 'right';
    ctx.fillText(`TOKEN ${token.slice(0, 12).toUpperCase()}`, width - 72, height - 68);

    const blob = await canvasToPngBlob(canvas);
    return blob ? { blob, width, height } : null;
  };

  const handleExportPngCard = async () => {
    const el = document.getElementById('mimi-simulator-embed-card');
    if (!el || isExportingPng) return;
    setIsExportingPng(true);
    setExportFeedback(null);
    try {
      const rendered = await captureElementToPngBlob(el, {
        scale: 2,
        backgroundColor: '#FAF8F5',
        fallbackRender: renderFallbackPressCardPng,
      });
      if (!rendered) {
        setExportFeedback('Unable to render Press Card PNG in this context.');
        return;
      }
      const asset = await createPngExportAsset({
        blob: rendered.blob,
        filename: sanitizePngFilename(
          `${report.title || 'mimi_edit'}_${activeTemplate}_press_card`
        ),
        width: rendered.width,
        height: rendered.height,
        label: `${report.title || 'Mimi Edit'} · ${activeTemplate.replace(/_/g, ' ')}`,
        subtitle: 'Press Card PNG Export',
        formatTag: 'PRESS CARD',
      });
      const outcome = await distributePngAssets([asset], {
        title: `${report.title || 'Mimi Edit'} — Press Card`,
        subtitle: `Verified PNG (${asset.width}×${asset.height}) · ${activeTemplate.replace(/_/g, ' ')}`,
        shareText: `${report.title || 'Mimi Edit'} — Mimi Archival Press Card`,
        preferSheet: true,
      });
      setExportFeedback(outcome.message);
    } catch (e) {
      console.warn('PNG export failed:', e);
      setExportFeedback('Press Card PNG export encountered an error.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const getContainerWidth = () => {
    switch (viewportMode) {
      case 'mobile':
        return 'max-w-[360px]';
      case 'shopify':
        return 'max-w-[440px]';
      case 'desktop':
      default:
        return 'max-w-[720px]';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] bg-nous-surface border border-nous-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Local Preview & Embed Simulator"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-nous-border bg-nous-base/40">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#109E6C]">
              {canEmbed ? (
                <>
                  <span>PUBLISHED EMBED DISTRIBUTION</span>
                  <span aria-hidden="true">·</span>
                  <span>TOKEN: {token.substring(0, 14)}...</span>
                </>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[10px]">
                  LOCAL PREVIEW ONLY · HOSTED EMBED UNAVAILABLE
                </span>
              )}
            </div>
            <h2 className="font-serif italic text-xl text-nous-text mt-0.5">
              {canEmbed ? 'Embed & Commerce Simulator' : 'Local Preview & Press Card Simulator'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Layout Template Selector */}
            <div className="flex items-center gap-1 p-1 bg-nous-base rounded-lg border border-nous-border text-[11px] font-mono">
              {(
                [
                  { id: 'field_review', label: 'Field Review' },
                  { id: 'capsule_lookbook', label: 'Lookbook' },
                  { id: 'comparison_matrix', label: 'Matrix' },
                  { id: 'citation_slip', label: 'Citation Slip' },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                    activeTemplate === tpl.id
                      ? 'bg-[#0D7A53] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            {/* Viewport Selectors */}
            <div className="flex items-center gap-1 p-1 bg-nous-base rounded-lg border border-nous-border text-xs">
              <button
                type="button"
                onClick={() => setViewportMode('shopify')}
                className={`px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewportMode === 'shopify'
                    ? 'bg-nous-surface text-nous-text shadow-xs font-medium'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
                title="Shopify Product Tab (440px)"
              >
                <ShoppingBag size={13} />
                <span>Shopify</span>
              </button>

              <button
                type="button"
                onClick={() => setViewportMode('desktop')}
                className={`px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewportMode === 'desktop'
                    ? 'bg-nous-surface text-nous-text shadow-xs font-medium'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
                title="Desktop Monograph / Blog (720px)"
              >
                <Monitor size={13} />
                <span>Desktop</span>
              </button>

              <button
                type="button"
                onClick={() => setViewportMode('mobile')}
                className={`px-2.5 py-1 rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewportMode === 'mobile'
                    ? 'bg-nous-surface text-nous-text shadow-xs font-medium'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
                title="Mobile Screen (360px)"
              >
                <Smartphone size={13} />
                <span>Mobile</span>
              </button>
            </div>

            <button
              type="button"
              data-testid="embed-press-card-png-btn"
              onClick={handleExportPngCard}
              disabled={isExportingPng}
              className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            >
              <Download size={12} />
              <span>{isExportingPng ? 'Rendering PNG...' : 'Press Card PNG'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-base rounded-xl transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
          </div>
          {exportFeedback && (
            <div className="w-full px-3 py-1.5 rounded-lg bg-[#109E6C]/10 border border-[#109E6C]/30 font-mono text-[10px] text-[#0D7A53] flex items-center gap-1.5">
              <Check size={12} className="shrink-0" />
              <span>{exportFeedback}</span>
            </div>
          )}
        </div>

        {/* Content Split: Simulator & Code Snippets */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Simulator Viewport Column */}
          <div className="lg:col-span-7 p-5 sm:p-6 overflow-y-auto bg-nous-base/30 flex flex-col items-center border-b lg:border-b-0 lg:border-r border-nous-border">
            {/* Presented Item Scope Selector */}
            {presentedProducts.length > 1 && (
              <div className="w-full mb-4 pb-3 border-b border-nous-border/70">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                    Presented Item Scope
                  </span>
                  <span className="font-mono text-[10px] text-[#0D7A53] dark:text-[#109E6C]">
                    {focusedProduct ? 'Single-Item Spotlight' : `Full Multi-Item Edit (${presentedProducts.length})`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setFocusedProductId('all')}
                    className={`px-2.5 py-1.5 rounded-lg font-mono text-[10.5px] whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                      focusedProductId === 'all'
                        ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                        : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                    }`}
                  >
                    All Presented ({presentedProducts.length})
                  </button>
                  {presentedProducts.map((prod, idx) => {
                    const prodKey = getProductKey(prod, idx);
                    return (
                      <button
                        key={prodKey}
                        type="button"
                        onClick={() => setFocusedProductId(prodKey)}
                        className={`px-2.5 py-1.5 rounded-lg font-mono text-[10.5px] whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                          focusedProductId === prodKey
                            ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-semibold'
                            : 'bg-nous-surface text-nous-subtle border-nous-border hover:text-nous-text'
                        }`}
                      >
                        {prod.category ? prod.category.split('·')[0].trim() : prod.brandOrMaker} · {prod.brandOrMaker}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={`w-full ${getContainerWidth()} transition-all duration-300`}>
              <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-nous-subtle">
                <span>SIMULATED CONTAINER: {viewportMode.toUpperCase()}</span>
                <span>TEMPLATE: {activeTemplate.replace('_', ' ').toUpperCase()}</span>
              </div>
              <PublicEmbedCard
                report={previewReport}
                compact={viewportMode !== 'desktop'}
                templateOverride={activeTemplate}
                sourceItems={sourceItems}
                cardId="mimi-simulator-embed-card"
              />
            </div>
          </div>

          {/* Snippets & Presented Range Column */}
          <div className="lg:col-span-5 p-6 overflow-y-auto bg-nous-surface space-y-5">
            {/* Embeddable Presented Item Range Guide */}
            <div className="pb-4 border-b border-nous-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-mono uppercase tracking-wider text-nous-text font-semibold flex items-center gap-1.5">
                  <Layers size={12} className="text-[#109E6C]" />
                  <span>Embeddable Presented Item Range</span>
                </h3>
                <span className="font-mono text-[10px] text-nous-subtle">
                  {EDIT_EMBED_ITEM_SPECTRUM.length} archetypes
                </span>
              </div>
              <p className="text-xs text-nous-subtle leading-relaxed">
                Any single object or mixed Edit can be embedded across Lookbook, Field Review, Matrix, or Citation Slip formats—including non-commercial material plates.
              </p>
              <dl className="divide-y divide-nous-border/70 border-y border-nous-border/70">
                {EDIT_EMBED_ITEM_SPECTRUM.map((archetype) => (
                  <div key={archetype.id} className="py-2">
                    <dt className="font-mono text-[10.5px] font-semibold text-nous-text flex items-center justify-between gap-2">
                      <span>{archetype.label}</span>
                      <span className="text-[9.5px] font-normal text-[#0D7A53] dark:text-[#109E6C]">
                        {archetype.shortLabel}
                      </span>
                    </dt>
                    <dd className="text-[11px] text-nous-subtle mt-0.5 leading-snug">
                      {archetype.embedFields}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div
              data-testid="edit-embed-revocability-notice"
              className="rounded-xl border border-nous-border bg-nous-base/80 p-3 space-y-1.5 text-[11px] font-sans leading-relaxed"
            >
              <p className="text-nous-text">
                <span className="font-mono text-[9.5px] uppercase tracking-wider font-bold text-[#0D7A53] dark:text-[#109E6C] mr-1.5">
                  Revocable:
                </span>
                {EMBED_REVOCABILITY_NOTICE.hostedIframe.detail}
              </p>
              <p className="text-nous-subtle">
                <span className="font-mono text-[9.5px] uppercase tracking-wider font-bold text-amber-700 dark:text-amber-300 mr-1.5">
                  Static (Non-Recallable):
                </span>
                {EMBED_REVOCABILITY_NOTICE.staticDistribution.detail}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-1">
                Shopify Theme Embed Block
              </h3>
              <p className="text-xs text-nous-subtle mb-2">
                Paste inside any Shopify theme <code>Custom Liquid</code> section or product template.
              </p>
              <div className="relative">
                <pre className="p-3 rounded-lg bg-nous-base border border-nous-border text-[11px] font-mono text-nous-text overflow-x-auto">
                  {canEmbed ? shopifyLiquidCode : 'Preview only. A published, non-private report with an issued embed token is required.'}
                </pre>
                <button
                  type="button"
                  disabled={!canEmbed}
                  onClick={() => copyToClipboard(shopifyLiquidCode, 'liquid')}
                  className="absolute top-2 right-2 p-1.5 rounded bg-nous-surface border border-nous-border hover:bg-nous-base text-nous-subtle hover:text-nous-text text-xs flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                >
                  {copiedKey === 'liquid' ? (
                    <Check size={12} className="text-[#109E6C]" />
                  ) : (
                    <Copy size={12} />
                  )}
                  <span>{copiedKey === 'liquid' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-1">
                Substack / Ghost / Webflow Responsive Iframe
              </h3>
              <p className="text-xs text-nous-subtle mb-2">
                Universal embed snippet with template parameter locked to{' '}
                <code>{activeTemplate}</code>.
              </p>
              <div className="relative">
                <pre className="p-3 rounded-lg bg-nous-base border border-nous-border text-[11px] font-mono text-nous-text overflow-x-auto">
                  {canEmbed ? iframeCode : 'No published embed is available. Local previews and exports remain available.'}
                </pre>
                <button
                  type="button"
                  disabled={!canEmbed}
                  onClick={() => copyToClipboard(iframeCode, 'iframe')}
                  className="absolute top-2 right-2 p-1.5 rounded bg-nous-surface border border-nous-border hover:bg-nous-base text-nous-subtle hover:text-nous-text text-xs flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                >
                  {copiedKey === 'iframe' ? (
                    <Check size={12} className="text-[#109E6C]" />
                  ) : (
                    <Copy size={12} />
                  )}
                  <span>{copiedKey === 'iframe' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-nous-subtle mb-1">
                Schema.org Review & ItemList (GEO JSON-LD)
              </h3>
              <p className="text-xs text-nous-subtle mb-2">
                Structured data for search engine grounding and generative AI citation.
              </p>
              <div className="relative">
                <pre className="p-3 rounded-lg bg-nous-base border border-nous-border text-[11px] font-mono text-nous-text overflow-x-auto max-h-48">
                  {jsonLdCode}
                </pre>
                <button
                  type="button"
                  onClick={() => copyToClipboard(jsonLdCode, 'jsonld')}
                  className="absolute top-2 right-2 p-1.5 rounded bg-nous-surface border border-nous-border hover:bg-nous-base text-nous-subtle hover:text-nous-text text-xs flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                >
                  {copiedKey === 'jsonld' ? (
                    <Check size={12} className="text-[#109E6C]" />
                  ) : (
                    <Copy size={12} />
                  )}
                  <span>{copiedKey === 'jsonld' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-nous-border bg-nous-base/50 flex items-center justify-between text-xs text-nous-subtle">
          <span>Private input sources are excluded from embed responses by design.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-nous-text text-nous-base font-medium text-xs hover:opacity-90 transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
