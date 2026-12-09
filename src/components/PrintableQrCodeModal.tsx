import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Globe,
  Image as ImageIcon,
  Loader2,
  Printer,
  QrCode,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ZineMetadata } from '../types';
import {
  buildPrintableQrSheetHtml,
  buildZineQrSvgString,
  downloadDataUrlAsset,
  downloadTextAsset,
  extractPrintableQrZineInput,
  generateZineQrMatrix,
  printZineQrSheet,
  QR_FINISH_PALETTES,
  QrErrorCorrectionLevel,
  QrPaperSize,
  QrPrintFinish,
  QrPrintLayout,
  renderZineQrCardPngDataUrl,
  resolvePrintableZinePublicUrl,
} from '../utils/zineQrCode';

export interface PrintableQrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
  /** Optional explicit canonical public URL (e.g. from PublishedZineReader). */
  publishedUrl?: string;
  /** Optional slug override (e.g. confirmed publication slug). */
  slug?: string;
  /** Optional callback to open publish/circulation dialog if the zine is still private. */
  onOpenPublish?: () => void;
}

const LAYOUT_OPTIONS: Array<{ id: QrPrintLayout; label: string; detail: string }> = [
  { id: 'single', label: 'Single Placard', detail: '1 per page · Wall / Cover' },
  { id: 'quad', label: '4-Up Cards', detail: '4 per page · Inserts' },
  { id: 'stickers', label: '9-Up Labels', detail: '9 per page · Stickers' },
];

const PAPER_OPTIONS: Array<{ id: QrPaperSize; label: string }> = [
  { id: 'letter', label: 'US Letter' },
  { id: 'a4', label: 'A4' },
];

const FINISH_OPTIONS: Array<{ id: QrPrintFinish; label: string }> = [
  { id: 'stark', label: 'Stark White' },
  { id: 'archival', label: 'Archival Paper' },
  { id: 'inverted', label: 'Charcoal Plate' },
];

const ECC_OPTIONS: Array<{ id: QrErrorCorrectionLevel; label: string; hint: string }> = [
  { id: 'M', label: 'Standard (M)', hint: '15% recovery' },
  { id: 'Q', label: 'Balanced (Q)', hint: '25% recovery' },
  { id: 'H', label: 'Print Durable (H)', hint: '30% recovery' },
];

export const PrintableQrCodeModal: React.FC<PrintableQrCodeModalProps> = ({
  isOpen,
  onClose,
  zine,
  publishedUrl,
  slug,
  onOpenPublish,
}) => {
  const [layout, setLayout] = useState<QrPrintLayout>('single');
  const [paperSize, setPaperSize] = useState<QrPaperSize>('letter');
  const [finish, setFinish] = useState<QrPrintFinish>('stark');
  const [errorCorrectionLevel, setErrorCorrectionLevel] =
    useState<QrErrorCorrectionLevel>('H');
  const [includeCaption, setIncludeCaption] = useState(true);
  const [includeCropMarks, setIncludeCropMarks] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCopiedUrl(false);
    setStatusMessage(null);
  }, [isOpen, zine.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const zineInput = useMemo(
    () => extractPrintableQrZineInput(zine, { publishedUrl, slug }),
    [zine, publishedUrl, slug]
  );

  const resolvedLink = useMemo(
    () => resolvePrintableZinePublicUrl(zineInput, { publishedUrl }),
    [zineInput, publishedUrl]
  );

  const qrMatrix = useMemo(
    () => generateZineQrMatrix(resolvedLink.url, errorCorrectionLevel),
    [resolvedLink.url, errorCorrectionLevel]
  );

  const qrVectorPath = useMemo(() => {
    const quiet = 4;
    const parts: string[] = [];
    for (let r = 0; r < qrMatrix.size; r++) {
      for (let c = 0; c < qrMatrix.size; c++) {
        if (qrMatrix.modules[r][c]) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return {
      viewBoxSize: qrMatrix.size + quiet * 2,
      d: parts.join(''),
    };
  }, [qrMatrix]);

  const spec = useMemo(
    () => ({
      url: resolvedLink.url,
      displayUrl: resolvedLink.displayUrl,
      slug: resolvedLink.slug,
      title: zineInput.title,
      subtitle: zineInput.subtitle,
      authorHandle: zineInput.authorHandle,
      issueLabel: zineInput.issueLabel,
      layout,
      paperSize,
      finish,
      errorCorrectionLevel,
      includeCaption,
      includeCropMarks,
    }),
    [
      resolvedLink,
      zineInput,
      layout,
      paperSize,
      finish,
      errorCorrectionLevel,
      includeCaption,
      includeCropMarks,
    ]
  );

  if (!isOpen) return null;

  const palette = QR_FINISH_PALETTES[finish];
  const fileStem = `mimi-qr-${resolvedLink.slug}`;
  const isPublicLive = Boolean(zineInput.isPublic || publishedUrl);
  const metaLine = [
    zineInput.issueLabel,
    zineInput.authorHandle ? `@${zineInput.authorHandle.replace(/^@/, '')}` : '',
    'Mimi::you',
  ]
    .filter(Boolean)
    .join(' · ');

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(resolvedLink.url);
      setCopiedUrl(true);
      setStatusMessage('Copied public edition URL to clipboard.');
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      setStatusMessage('Clipboard unavailable — copy the public link directly from the box.');
    }
  };

  const handlePrintSheet = () => {
    const ok = printZineQrSheet(spec);
    if (ok) {
      const layoutName =
        LAYOUT_OPTIONS.find((item) => item.id === layout)?.label || 'QR Sheet';
      setStatusMessage(
        `Opened print preview for ${layoutName} (${paperSize === 'a4' ? 'A4' : 'US Letter'}).`
      );
    } else {
      const html = buildPrintableQrSheetHtml(spec);
      downloadTextAsset(`${fileStem}-${layout}.html`, html, 'text/html;charset=utf-8');
      setStatusMessage(
        'Print dialog blocked in this frame — downloaded printable HTML sheet instead.'
      );
    }
  };

  const handleDownloadSvg = () => {
    const svg = buildZineQrSvgString(resolvedLink.url, {
      errorCorrectionLevel,
      finish,
      includeFrame: includeCaption,
      title: zineInput.title,
      authorHandle: zineInput.authorHandle,
      issueLabel: zineInput.issueLabel,
      displayUrl: resolvedLink.displayUrl,
    });
    downloadTextAsset(`${fileStem}.svg`, svg, 'image/svg+xml;charset=utf-8');
    setStatusMessage('Downloaded crisp vector QR code (.svg).');
  };

  const handleDownloadPng = async () => {
    setBusyAction('png');
    try {
      const dataUrl = await renderZineQrCardPngDataUrl(spec);
      downloadDataUrlAsset(`${fileStem}.png`, dataUrl);
      setStatusMessage('Downloaded print-resolution QR placard (.png).');
    } catch {
      setStatusMessage('Could not render PNG — download the vector SVG instead.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadPrintHtml = () => {
    const html = buildPrintableQrSheetHtml(spec);
    downloadTextAsset(`${fileStem}-${layout}.html`, html, 'text/html;charset=utf-8');
    setStatusMessage('Downloaded standalone printable HTML sheet.');
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="printable-qr-modal-title"
      data-testid="printable-qr-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-[#FAF8F5] dark:bg-[#141413] border border-[#D8D3CA] dark:border-[#2C2A26] shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#D8D3CA] dark:border-[#2C2A26] flex items-center justify-between gap-4 bg-white dark:bg-[#1A1918]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono text-[#6E6A63] dark:text-[#A8A29E]">
              <QrCode size={13} className="text-[#0D7A53] dark:text-[#34D399] shrink-0" />
              <span>Printable Edition QR Code</span>
              <span aria-hidden="true">·</span>
              <span>ISO/IEC 18004</span>
              <span aria-hidden="true">·</span>
              <span>V{qrMatrix.version}</span>
            </div>
            <h2
              id="printable-qr-modal-title"
              className="mt-1 font-serif text-xl sm:text-2xl font-medium text-[#141413] dark:text-[#FAF8F5] truncate"
            >
              {zineInput.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Printable QR Code modal"
            data-testid="printable-qr-close-btn"
            className="p-2 text-[#6E6A63] hover:text-[#141413] dark:text-[#A8A29E] dark:hover:text-white border border-transparent hover:border-[#D8D3CA] dark:hover:border-[#3A3733] transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Two-column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live Printable Card Preview */}
          <div className="lg:col-span-6 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-[#D8D3CA] dark:border-[#2C2A26] bg-[#F2EFE9] dark:bg-[#0F0F0E] flex flex-col items-center justify-center gap-5">
            <div
              data-testid="printable-qr-preview-card"
              style={{
                backgroundColor: palette.cardBgHex,
                color: palette.inkHex,
                borderColor: palette.borderHex,
              }}
              className="relative w-full max-w-[320px] border p-6 sm:p-7 text-center transition-colors shadow-sm"
            >
              {includeCropMarks && (
                <>
                  <span
                    aria-hidden="true"
                    style={{ borderColor: palette.mutedHex }}
                    className="absolute -top-1.5 -left-1.5 w-2.5 h-2.5 border-t border-l pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    style={{ borderColor: palette.mutedHex }}
                    className="absolute -top-1.5 -right-1.5 w-2.5 h-2.5 border-t border-r pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    style={{ borderColor: palette.mutedHex }}
                    className="absolute -bottom-1.5 -left-1.5 w-2.5 h-2.5 border-b border-l pointer-events-none"
                  />
                  <span
                    aria-hidden="true"
                    style={{ borderColor: palette.mutedHex }}
                    className="absolute -bottom-1.5 -right-1.5 w-2.5 h-2.5 border-b border-r pointer-events-none"
                  />
                </>
              )}

              {includeCaption && (
                <div className="mb-4">
                  <div
                    style={{ color: palette.mutedHex }}
                    className="font-mono text-[9.5px] uppercase tracking-[0.18em] truncate"
                  >
                    {metaLine}
                  </div>
                  <div
                    style={{ color: palette.inkHex }}
                    className="mt-1.5 font-serif text-lg font-medium leading-snug line-clamp-2"
                  >
                    {zineInput.title}
                  </div>
                </div>
              )}

              <div
                style={{
                  backgroundColor: palette.bgHex,
                  borderColor: palette.borderHex,
                }}
                className="mx-auto w-full max-w-[230px] aspect-square border p-1 flex items-center justify-center"
              >
                <svg
                  data-testid="printable-qr-svg"
                  viewBox={`0 0 ${qrVectorPath.viewBoxSize} ${qrVectorPath.viewBoxSize}`}
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label={`Scannable QR code linking to ${resolvedLink.url}`}
                  className="w-full h-full block"
                >
                  <rect
                    width={qrVectorPath.viewBoxSize}
                    height={qrVectorPath.viewBoxSize}
                    fill={palette.bgHex}
                  />
                  <path d={qrVectorPath.d} fill={palette.inkHex} />
                </svg>
              </div>

              {includeCaption && (
                <div
                  style={{ borderColor: palette.borderHex }}
                  className="mt-4 pt-3 border-t"
                >
                  <div
                    style={{ color: palette.inkHex }}
                    className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em]"
                  >
                    Scan to read public edition
                  </div>
                  <div
                    style={{ color: palette.mutedHex }}
                    className="mt-1 font-mono text-[10px] break-all"
                  >
                    {resolvedLink.displayUrl}
                  </div>
                </div>
              )}
            </div>

            <div className="text-xs font-mono text-[#6E6A63] dark:text-[#A8A29E] text-center">
              {LAYOUT_OPTIONS.find((o) => o.id === layout)?.detail} ·{' '}
              {paperSize === 'a4' ? 'A4 Portrait' : 'US Letter Portrait'} · ECC {errorCorrectionLevel}
            </div>
          </div>

          {/* Right: Public Link + Print Settings + Export Actions */}
          <div className="lg:col-span-6 p-6 flex flex-col justify-between gap-5 bg-[#FAF8F5] dark:bg-[#141413]">
            <div className="space-y-5">
              {/* Public URL Readout */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="printable-qr-public-url"
                    className="text-xs font-medium text-[#141413] dark:text-[#FAF8F5] flex items-center gap-1.5"
                  >
                    <Globe size={13} className="text-[#0D7A53] dark:text-[#34D399]" />
                    <span>Direct Public Zine URL</span>
                  </label>
                  <span className="text-xs font-mono text-[#6E6A63] dark:text-[#A8A29E]">
                    {isPublicLive ? 'Public address ready' : 'Draft · Publish to go live'}
                  </span>
                </div>

                <div className="flex items-stretch gap-2">
                  <input
                    id="printable-qr-public-url"
                    data-testid="printable-qr-url-input"
                    type="text"
                    readOnly
                    value={resolvedLink.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-3 py-2 bg-white dark:bg-[#1C1B19] border border-[#D8D3CA] dark:border-[#2C2A26] font-mono text-xs text-[#141413] dark:text-[#FAF8F5] focus:outline-none focus:border-[#0D7A53]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    data-testid="printable-qr-copy-url-btn"
                    className="px-3 py-2 border border-[#D8D3CA] dark:border-[#2C2A26] bg-white dark:bg-[#1C1B19] hover:border-[#141413] dark:hover:border-[#FAF8F5] text-xs font-medium text-[#141413] dark:text-[#FAF8F5] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedUrl ? (
                      <>
                        <Check size={13} className="text-[#0D7A53] dark:text-[#34D399]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                {!isPublicLive && (
                  <div className="mt-2.5 p-3 bg-white dark:bg-[#1C1B19] border border-[#D8D3CA] dark:border-[#2C2A26] flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2 text-xs text-[#57534E] dark:text-[#A8A29E]">
                      <ShieldAlert size={14} className="text-[#9A3412] dark:text-[#F59E0B] shrink-0 mt-0.5" />
                      <span>
                        This edition is currently private. Publish it to Proscenium so anyone scanning the printed QR code can open the zine.
                      </span>
                    </div>
                    {onOpenPublish && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPublish();
                        }}
                        className="px-2.5 py-1.5 bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                      >
                        Publish
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Print Sheet Layout */}
              <div>
                <div className="text-xs font-medium text-[#141413] dark:text-[#FAF8F5] mb-2">
                  Print Sheet Layout
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {LAYOUT_OPTIONS.map((opt) => {
                    const active = layout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`qr-layout-${opt.id}`}
                        onClick={() => setLayout(opt.id)}
                        className={`px-3 py-2 text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] border-[#141413] dark:border-[#FAF8F5]'
                            : 'bg-white dark:bg-[#1C1B19] text-[#141413] dark:text-[#FAF8F5] border-[#D8D3CA] dark:border-[#2C2A26] hover:border-[#141413] dark:hover:border-[#FAF8F5]'
                        }`}
                      >
                        <div className="text-xs font-medium whitespace-nowrap">{opt.label}</div>
                        <div
                          className={`mt-0.5 text-[10px] font-mono truncate ${
                            active
                              ? 'text-white/75 dark:text-[#141413]/70'
                              : 'text-[#6E6A63] dark:text-[#A8A29E]'
                          }`}
                        >
                          {opt.detail.split(' · ')[0]}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Size & Finish */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-[#141413] dark:text-[#FAF8F5] mb-2">
                    Paper Size
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PAPER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`qr-paper-${opt.id}`}
                        onClick={() => setPaperSize(opt.id)}
                        className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          paperSize === opt.id
                            ? 'bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] border-[#141413] dark:border-[#FAF8F5]'
                            : 'bg-white dark:bg-[#1C1B19] text-[#141413] dark:text-[#FAF8F5] border-[#D8D3CA] dark:border-[#2C2A26] hover:border-[#141413]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-medium text-[#141413] dark:text-[#FAF8F5] mb-2">
                    Error Correction
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ECC_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.hint}
                        onClick={() => setErrorCorrectionLevel(opt.id)}
                        className={`px-2 py-2 text-xs font-mono border transition-colors cursor-pointer whitespace-nowrap ${
                          errorCorrectionLevel === opt.id
                            ? 'bg-[#141413] dark:bg-[#FAF8F5] text-white dark:text-[#141413] border-[#141413] dark:border-[#FAF8F5]'
                            : 'bg-white dark:bg-[#1C1B19] text-[#141413] dark:text-[#FAF8F5] border-[#D8D3CA] dark:border-[#2C2A26] hover:border-[#141413]'
                        }`}
                      >
                        {opt.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Surface Finish */}
              <div>
                <div className="text-xs font-medium text-[#141413] dark:text-[#FAF8F5] mb-2">
                  Card Surface Finish
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {FINISH_OPTIONS.map((opt) => {
                    const active = finish === opt.id;
                    const swatch = QR_FINISH_PALETTES[opt.id];
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFinish(opt.id)}
                        className={`px-2.5 py-2 border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-[#0D7A53] dark:border-[#34D399] bg-white dark:bg-[#1C1B19] text-[#141413] dark:text-[#FAF8F5]'
                            : 'border-[#D8D3CA] dark:border-[#2C2A26] bg-white/70 dark:bg-[#1C1B19]/60 text-[#57534E] dark:text-[#A8A29E] hover:border-[#141413]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            backgroundColor: swatch.cardBgHex,
                            borderColor: swatch.borderHex,
                          }}
                          className="w-3.5 h-3.5 border shrink-0"
                        />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Options */}
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#141413] dark:text-[#FAF8F5] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeCaption}
                    onChange={(e) => setIncludeCaption(e.target.checked)}
                    className="accent-[#0D7A53]"
                  />
                  <span>Include title &amp; public URL caption</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-[#141413] dark:text-[#FAF8F5] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeCropMarks}
                    onChange={(e) => setIncludeCropMarks(e.target.checked)}
                    className="accent-[#0D7A53]"
                  />
                  <span>Show trim / crop marks</span>
                </label>
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className="pt-4 border-t border-[#D8D3CA] dark:border-[#2C2A26] space-y-3">
              {statusMessage && (
                <div
                  role="status"
                  className="px-3 py-2 bg-[#E6F7F0] dark:bg-[#0D7A53]/20 border border-[#0D7A53]/30 text-xs text-[#0D7A53] dark:text-[#34D399]"
                >
                  {statusMessage}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="printable-qr-print-btn"
                  onClick={handlePrintSheet}
                  className="flex-1 min-w-[150px] px-4 py-2.5 bg-[#141413] dark:bg-[#FAF8F5] hover:bg-[#0D7A53] dark:hover:bg-[#34D399] text-white dark:text-[#141413] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer size={14} />
                  <span>Print QR Sheet</span>
                </button>

                <button
                  type="button"
                  data-testid="printable-qr-download-svg-btn"
                  onClick={handleDownloadSvg}
                  className="px-3.5 py-2.5 border border-[#D8D3CA] dark:border-[#2C2A26] bg-white dark:bg-[#1C1B19] hover:border-[#141413] dark:hover:border-[#FAF8F5] text-xs font-medium text-[#141413] dark:text-[#FAF8F5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download size={13} />
                  <span>SVG</span>
                </button>

                <button
                  type="button"
                  data-testid="printable-qr-download-png-btn"
                  disabled={busyAction === 'png'}
                  onClick={handleDownloadPng}
                  className="px-3.5 py-2.5 border border-[#D8D3CA] dark:border-[#2C2A26] bg-white dark:bg-[#1C1B19] hover:border-[#141413] dark:hover:border-[#FAF8F5] text-xs font-medium text-[#141413] dark:text-[#FAF8F5] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {busyAction === 'png' ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <ImageIcon size={13} />
                  )}
                  <span>PNG</span>
                </button>

                <button
                  type="button"
                  data-testid="printable-qr-download-html-btn"
                  onClick={handleDownloadPrintHtml}
                  title="Download standalone HTML print sheet"
                  className="px-3 py-2.5 border border-[#D8D3CA] dark:border-[#2C2A26] bg-white dark:bg-[#1C1B19] hover:border-[#141413] dark:hover:border-[#FAF8F5] text-xs font-medium text-[#141413] dark:text-[#FAF8F5] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FileCode2 size={13} />
                  <span>Sheet HTML</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintableQrCodeModal;
