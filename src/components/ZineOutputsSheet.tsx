import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Film,
  FolderArchive,
  Globe,
  Layers,
  Printer,
  QrCode,
  Scissors,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { ZineBundleExportModal } from './ZineBundleExportModal';
import { PrintableQrCodeModal } from './PrintableQrCodeModal';
import { ProAtelierBadge, useProAtelierAccess } from './ProAtelierCue';
import { ZineMetadata } from '../types';
import {
  buildEditionManifestFromZine,
  buildZineSlug,
  getZinePublication,
} from '../services/localArchive';
import {
  buildSocialShareTargets,
  buildZineSharePayload,
} from '../utils/zineShare';
import {
  buildSanitizedZineJsonManifest,
  buildZineMarkdownExport,
  downloadA4MonographHtml,
  downloadVertical9x16DeckHtml,
  exportAllPlatesPngs,
  exportZineAsPrintReadyPdf,
  exportZineSocialCarouselPack,
  triggerA4PdfPrint,
} from '../utils/exportUtils';
import {
  buildZineSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import {
  buildPocketZineImposition,
  downloadPocketZineSheetHtml,
  PocketZinePaperSize,
  printPocketZineSheet,
} from '../utils/pocketZineImposition';

export type ZineOutputDestination = 'print' | 'social' | 'web' | 'campaign';

interface ZineOutputsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
  initialDestination?: ZineOutputDestination;
  onOpenPressProof?: () => void;
  onOpenZipBundle?: () => void;
  onOpenQrCode?: () => void;
  onOpenShare?: () => void;
  onOpenEmbed?: () => void;
  onOpenPublish?: () => void;
  onOpenTrailer?: () => void;
  onSendToLoom?: (zine: ZineMetadata) => void;
}

const DESTINATION_TABS: {
  id: ZineOutputDestination;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'print', label: 'Print', shortLabel: 'Print' },
  { id: 'social', label: 'Social', shortLabel: 'Social' },
  { id: 'web', label: 'Web & Archive', shortLabel: 'Web' },
  { id: 'campaign', label: 'Campaign', shortLabel: 'Loom' },
];

export const ZineOutputsSheet: React.FC<ZineOutputsSheetProps> = ({
  isOpen,
  onClose,
  zine,
  initialDestination = 'print',
  onOpenPressProof,
  onOpenZipBundle,
  onOpenQrCode,
  onOpenShare,
  onOpenEmbed,
  onOpenPublish,
  onOpenTrailer,
  onSendToLoom,
}) => {
  const [activeTab, setActiveTab] = useState<ZineOutputDestination>(initialDestination);
  const [pocketPaper, setPocketPaper] = useState<PocketZinePaperSize>('letter');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [showLocalZipModal, setShowLocalZipModal] = useState(false);
  const [showLocalQrModal, setShowLocalQrModal] = useState(false);
  const { hasAtelierAccess } = useProAtelierAccess();

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialDestination);
      setStatusMessage(null);
      setCopiedMarkdown(false);
    }
  }, [isOpen, initialDestination]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const manifest = useMemo(() => buildEditionManifestFromZine(zine), [zine]);
  const pocketSheet = useMemo(
    () => buildPocketZineImposition(zine, pocketPaper),
    [zine, pocketPaper]
  );

  const canonicalUrl = useMemo(() => {
    if (typeof window === 'undefined') return undefined;
    const slug = zine.slug || buildZineSlug(zine.title, zine.id);
    return `${window.location.origin}/?zine=${encodeURIComponent(slug)}`;
  }, [zine.id, zine.slug, zine.title]);

  const notify = (msg: string) => {
    setStatusMessage(msg);
  };

  const runBusy = async (key: string, fn: () => Promise<void>) => {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  };

  if (!isOpen) return null;

  const plateCount = manifest.plates.length;
  const issueNumeral = zine.content?.coverComposite?.issueNumeral;
  const issueLabel = issueNumeral
    ? `NO.${issueNumeral}`
    : `REV ${zine.revisionNumber || 1}`;

  const handlePrintPdf = () =>
    runBusy('pdf-print', async () => {
      const outcome = await exportZineAsPrintReadyPdf({ manifest, zine });
      notify(
        outcome.ok
          ? outcome.message
          : outcome.message || 'Unable to prepare A4 Monograph PDF.'
      );
    });

  const handleSocialPdf = () =>
    runBusy('pdf-social', async () => {
      const outcome = await exportZineAsPrintReadyPdf({
        manifest,
        zine,
        layoutPreset: 'social-book',
      });
      notify(
        outcome.ok
          ? outcome.message
          : outcome.message || 'Unable to prepare 4:5 Social Reader PDF.'
      );
    });

  const handlePocketPrint = () => {
    const ok = printPocketZineSheet(zine, pocketPaper);
    notify(
      ok
        ? `Sent 8-page folded pocket zine (${pocketPaper === 'a4' ? 'A4' : 'US Letter'} landscape) to print.`
        : 'Unable to open print preview — use Download Sheet (.html) instead.'
    );
  };

  const handlePocketDownload = () => {
    downloadPocketZineSheetHtml(zine, pocketPaper);
    notify(
      `Downloaded 8-page folded pocket zine (${pocketPaper === 'a4' ? 'A4' : 'US Letter'} landscape HTML).`
    );
  };

  const handleCopyMarkdown = async () => {
    const md = buildZineMarkdownExport(zine, canonicalUrl);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      notify('Copied edition Markdown transcript to clipboard.');
      setTimeout(() => setCopiedMarkdown(false), 2200);
    } catch {
      notify('Clipboard unavailable — download the .md file instead.');
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildZineMarkdownExport(zine, canonicalUrl);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${buildZineSlug(zine.title, zine.id)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Downloaded edition Markdown (.md).');
  };

  const handleDownloadJson = () => {
    const payload = buildSanitizedZineJsonManifest(zine, canonicalUrl);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${buildZineSlug(zine.title, zine.id)}.mimi.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('Downloaded sanitized edition manifest (.mimi.json).');
  };

  const handleSendToLoomClick = () => {
    if (!onSendToLoom) return;
    onClose();
    onSendToLoom(zine);
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="zine-outputs-sheet-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-[#FAF8F5] dark:bg-[#141413] text-[#141413] dark:text-[#F4F0E8] border-t sm:border border-black/15 dark:border-white/15 sm:rounded-sm shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-black/10 dark:border-white/10 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#5C3A52] dark:text-[#D5A3C5]">
              Edition Outputs · {issueLabel} · {plateCount} {plateCount === 1 ? 'Plate' : 'Plates'}
            </div>
            <h2
              id="zine-outputs-sheet-title"
              className="mt-1 font-serif text-xl sm:text-2xl leading-tight tracking-tight truncate"
            >
              {zine.title || 'Untitled Edition'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Outputs"
            className="p-2 -mr-1 text-zinc-500 hover:text-[#141413] dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Destination Tabs */}
        <div
          role="tablist"
          aria-label="Output destinations"
          className="px-5 sm:px-6 border-b border-black/10 dark:border-white/10 grid grid-cols-4 gap-1 bg-white/60 dark:bg-white/[0.02]"
        >
          {DESTINATION_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`outputs-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 text-center font-mono text-[10px] uppercase tracking-[0.18em] border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[#5C3A52] text-[#141413] dark:border-[#D5A3C5] dark:text-white font-semibold'
                    : 'border-transparent text-zinc-500 hover:text-[#141413] dark:hover:text-zinc-200'
                }`}
              >
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* Featured Archival ZIP Bundle Bar */}
          <div className="p-3.5 bg-white dark:bg-zinc-900/90 border border-[#109E6C]/45 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 flex items-center gap-1.5">
                <FolderArchive size={11} className="shrink-0" />
                <span>Archival ZIP Package</span>
              </div>
              <p className="font-sans text-xs text-zinc-600 dark:text-zinc-300">
                Bundle all zine plates, high-res brand identity SVGs/PNGs, and printable monograph files.
              </p>
            </div>
            <button
              type="button"
              data-testid="outputs-open-zip-bundle"
              onClick={() => {
                if (onOpenZipBundle) {
                  onClose();
                  onOpenZipBundle();
                } else {
                  setShowLocalZipModal(true);
                }
              }}
              className="px-3.5 py-2 bg-[#141413] dark:bg-[#F4F0E8] text-white dark:text-[#141413] hover:bg-[#0D7A53] hover:text-white font-mono text-[9.5px] uppercase tracking-[0.16em] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FolderArchive size={12} />
              <span>Export ZIP Bundle</span>
            </button>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="px-3.5 py-2.5 border border-[#5C3A52]/25 dark:border-[#D5A3C5]/30 bg-[#5C3A52]/[0.06] dark:bg-[#D5A3C5]/[0.08] font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C3A52] dark:text-[#E5C1DA] flex items-center justify-between gap-2"
            >
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                aria-label="Dismiss notice"
                className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X size={12} />
              </button>
            </div>
          )}

          {/* PRINT DESTINATION */}
          {activeTab === 'print' && (
            <div className="space-y-4">
              {/* Featured: 1-Sheet 8-Page Folded Pocket Zine */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5C3A52] dark:text-[#D5A3C5]">
                      Physical Print · 1-Sheet Imposition
                    </div>
                    <h3 className="font-serif text-lg leading-snug">
                      8-Page Folded Pocket Zine
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-md">
                      Prints on a single landscape sheet with top-row 180° imposition, fold marks, and a center cut slit. Fold three times and cut once into an eight-page booklet.
                    </p>
                  </div>

                  {/* Paper Size Selector */}
                  <div
                    role="group"
                    aria-label="Paper size"
                    className="inline-flex border border-black/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-zinc-950 shrink-0"
                  >
                    {(['letter', 'a4'] as PocketZinePaperSize[]).map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setPocketPaper(size)}
                        className={`px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap ${
                          pocketPaper === size
                            ? 'bg-[#141413] text-white dark:bg-[#F4F0E8] dark:text-[#141413] font-semibold'
                            : 'text-zinc-500 hover:text-[#141413] dark:hover:text-white'
                        }`}
                      >
                        {size === 'letter' ? 'US Letter' : 'A4'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Miniature 2x4 Imposition Diagram */}
                <div className="p-3 bg-[#FAF8F5] dark:bg-zinc-950/70 border border-black/8 dark:border-white/8 space-y-2">
                  <div className="flex items-center justify-between font-mono text-[8.5px] uppercase tracking-[0.18em] text-zinc-500">
                    <span>Sheet Map · {pocketPaper === 'a4' ? '297 × 210 mm' : '11 × 8.5 in'} Landscape</span>
                    <span className="inline-flex items-center gap-1 text-[#5C3A52] dark:text-[#D5A3C5]">
                      <Scissors size={10} />
                      <span>Center slit (cols 2–3)</span>
                    </span>
                  </div>

                  <div className="relative">
                    {/* Top Row (Rotated 180) */}
                    <div className="grid grid-cols-4 border border-black/15 dark:border-white/15 divide-x divide-dashed divide-black/15 dark:divide-white/15">
                      {pocketSheet.topRowRotated180.map((panel) => (
                        <div
                          key={panel.pageNumber}
                          className="px-2 py-2.5 text-center bg-white/80 dark:bg-zinc-900/60"
                        >
                          <div className="font-mono text-[8px] uppercase tracking-[0.14em] text-zinc-400">
                            P{panel.pageNumber} · 180°
                          </div>
                          <div className="mt-0.5 font-serif text-[11px] truncate text-zinc-700 dark:text-zinc-300">
                            {panel.title}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Center Cut Slit Indicator */}
                    <div className="relative h-2 flex items-center">
                      <div className="w-full border-t border-dashed border-black/20 dark:border-white/20" />
                      <div
                        className="absolute left-1/4 right-1/4 border-t-2 border-[#5C3A52] dark:border-[#D5A3C5]"
                        aria-hidden="true"
                      />
                    </div>

                    {/* Bottom Row (Upright) */}
                    <div className="grid grid-cols-4 border border-black/15 dark:border-white/15 divide-x divide-dashed divide-black/15 dark:divide-white/15">
                      {pocketSheet.bottomRowUpright.map((panel) => (
                        <div
                          key={panel.pageNumber}
                          className={`px-2 py-2.5 text-center ${
                            panel.role === 'front_cover'
                              ? 'bg-[#5C3A52]/[0.08] dark:bg-[#D5A3C5]/[0.12]'
                              : 'bg-white/80 dark:bg-zinc-900/60'
                          }`}
                        >
                          <div className="font-mono text-[8px] uppercase tracking-[0.14em] text-zinc-500">
                            P{panel.pageNumber} ·{' '}
                            {panel.role === 'front_cover'
                              ? 'Cover'
                              : panel.role === 'back_cover'
                              ? 'Back'
                              : 'Up'}
                          </div>
                          <div className="mt-0.5 font-serif text-[11px] truncate text-[#141413] dark:text-[#F4F0E8]">
                            {panel.title}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="outputs-pocket-zine-print-btn"
                    onClick={handlePocketPrint}
                    className="py-2.5 px-4 bg-[#141413] hover:bg-black dark:bg-[#F4F0E8] dark:text-[#141413] dark:hover:bg-white text-white font-mono text-[10px] uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer size={13} />
                    <span>Print 1-Sheet Zine</span>
                  </button>
                  <button
                    type="button"
                    data-testid="outputs-pocket-zine-html-btn"
                    onClick={handlePocketDownload}
                    className="py-2.5 px-4 border border-black/20 dark:border-white/20 hover:border-black dark:hover:border-white text-[#141413] dark:text-[#F4F0E8] font-mono text-[10px] uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>Download Sheet (.html)</span>
                  </button>
                </div>
              </section>

              {/* Printable QR Code Sheet */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-md">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400">
                    Physical Print · Public Edition Link
                  </div>
                  <h3 className="font-serif text-lg leading-snug">
                    Printable QR Code Sheet
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Generate a scannable vector QR placard, 4-up insert cards, or 9-up sticker sheet linking directly to this zine’s public URL.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="outputs-open-qr-btn"
                  onClick={() => {
                    if (onOpenQrCode) {
                      onClose();
                      onOpenQrCode();
                    } else {
                      setShowLocalQrModal(true);
                    }
                  }}
                  className="py-2.5 px-4 bg-[#141413] dark:bg-[#F4F0E8] text-white dark:text-[#141413] hover:bg-[#0D7A53] hover:text-white font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <QrCode size={13} />
                  <span>Open QR Print Studio</span>
                </button>
              </section>

              {/* Full A4 / Letter Monograph */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-3.5">
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500">
                    Archival Folio · Full Resolution
                  </div>
                  <h3 className="font-serif text-lg leading-snug">
                    A4 / Letter Monograph PDF
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Multi-page editorial monograph keeping artwork plates paired with commentary, footnotes, and colophon.
                  </p>
                </div>

                <div className="grid sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="outputs-monograph-pdf-btn"
                    disabled={busyAction !== null}
                    onClick={() => void handlePrintPdf()}
                    className="py-2.5 px-3 bg-[#5C3A52] hover:bg-[#492D41] text-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <FileText size={13} />
                    <span>{busyAction === 'pdf-print' ? 'Preparing...' : 'Monograph PDF'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerA4PdfPrint(manifest, zine);
                      notify('Opened browser print dialog for monograph.');
                    }}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer size={13} />
                    <span>Browser Print</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadA4MonographHtml(manifest, zine);
                      notify('Downloaded A4 Monograph HTML.');
                    }}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>Monograph .html</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* SOCIAL DESTINATION */}
          {activeTab === 'social' && (() => {
            const pub = getZinePublication(zine.id);
            const isLive = Boolean(
              (pub && pub.visibility !== 'private') ||
                zine.visibility === 'public' ||
                zine.visibility === 'unlisted' ||
                zine.isPublic
            );
            const runtimeOrigin =
              typeof window !== 'undefined' && window.location?.origin
                ? window.location.origin
                : 'https://www.mimi.you';
            const liveUrl =
              pub?.visibility === 'unlisted' && pub.shareToken
                ? `${runtimeOrigin}/s/${pub.shareToken}`
                : pub?.visibility === 'public'
                ? `${runtimeOrigin}/z/${pub.slug || buildZineSlug(zine.title, zine.id, zine.slug)}`
                : `${runtimeOrigin}/z/${buildZineSlug(zine.title, zine.id, zine.slug)}`;
            const shareTargets = buildSocialShareTargets(
              buildZineSharePayload(zine, { url: liveUrl })
            );
            const pinterestTarget = shareTargets.find((t) => t.id === 'pinterest');
            const otherTargets = shareTargets.filter((t) => t.id !== 'pinterest');

            return (
            <div className="space-y-4">
              {/* Direct Pin & Social Distribution (Pinterest + Social Channels) */}
              <section
                data-testid="outputs-social-pinterest-section"
                className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#B91C1C] dark:text-rose-300">
                      Pinterest &amp; Social Dispatch
                    </div>
                    <h3 className="font-serif text-lg leading-snug">
                      Pin &amp; Share Edition Card
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      Pin this edition directly to a Pinterest board with its cover artwork and canonical link, or dispatch to X, Threads, Bluesky, and LinkedIn.
                    </p>
                  </div>
                  {onOpenPublish && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPublish();
                      }}
                      className="px-2.5 py-1.5 border border-[#0D7A53]/40 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#0D7A53] hover:text-white font-mono text-[9px] uppercase tracking-[0.15em] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {isLive ? 'Update Live ↗' : 'Publish Live ↗'}
                    </button>
                  )}
                </div>

                {!isLive && (
                  <p className="px-3 py-2 bg-amber-500/10 border border-amber-600/25 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
                    Publish to Proscenium or a searchable /s/ link first so Pinterest &amp; social crawlers can fetch your cover preview card.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {pinterestTarget && (
                    <a
                      href={pinterestTarget.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="outputs-social-pinterest-btn"
                      className="py-2.5 px-4 bg-[#B91C1C] hover:bg-[#991B1B] text-white font-mono text-[10px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Share2 size={12} />
                      <span>Pin to Pinterest ↗</span>
                    </a>
                  )}
                  {otherTargets.map((target) => (
                    <a
                      key={target.id}
                      href={target.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-text transition-colors whitespace-nowrap"
                    >
                      {target.label} ↗
                    </a>
                  ))}
                </div>
              </section>

              {/* Cinematic Edition Trailer (Omni Flash Video Generation) */}
              {onOpenTrailer && (
                <section className="p-4 sm:p-5 bg-[#121111] text-[#FAF8F5] border border-[#5C3A52]/50 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[9px] tabular-nums tracking-[0.16em] text-[#E5C6DC] shrink-0">
                        01
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/60 shrink-0">
                        Cinema &amp; Motion
                      </span>
                      <span className="h-px flex-1 bg-white/12" aria-hidden="true" />
                      <ProAtelierBadge unlocked={hasAtelierAccess} surface="dark" compact />
                      <span className="font-mono text-[9px] tabular-nums text-white/55 shrink-0">
                        · 16:9 · 9:16
                      </span>
                    </div>
                    <h3 className="font-serif text-lg leading-snug text-white">
                      Cinematic Edition Trailer
                    </h3>
                    <p className="text-xs text-white/70 leading-relaxed">
                      Direct an atmospheric video trailer conditioned on this edition&apos;s cover and interior plates, with sequence extension and directorial refinement.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/12 grid sm:grid-cols-2 gap-3">
                    <div className="space-y-0.5">
                      <h4 className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#E5C6DC]">
                        Formats &amp; Mastering
                      </h4>
                      <p className="text-[11px] text-white/65 leading-snug">
                        16:9 widescreen cinema or 9:16 vertical reel · 6s to 15s · 720p / 1080p MP4
                      </p>
                    </div>
                    <div className="space-y-0.5 sm:border-l sm:border-white/12 sm:pl-3">
                      <h4 className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#E5C6DC]">
                        Storyboard &amp; Continuity
                      </h4>
                      <p className="text-[11px] text-white/65 leading-snug">
                        Up to 6 edition plates as visual anchors · multi-turn +8s extensions
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/12 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      data-testid="outputs-open-trailer-btn"
                      onClick={() => {
                        onClose();
                        onOpenTrailer();
                      }}
                      className="min-h-[42px] py-2.5 px-4 bg-[#FAF8F5] hover:bg-white text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Film size={13} />
                      <span>Open Screening Room</span>
                    </button>
                  </div>
                </section>
              )}

              {/* 4:5 Carousel & Reader Pack */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-3.5">
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5C3A52] dark:text-[#D5A3C5]">
                    Feed &amp; LinkedIn · 4:5 Portrait
                  </div>
                  <h3 className="font-serif text-lg leading-snug">
                    Editorial Carousel Pack
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Swipeable cover, plate spreads, and provocation slides sized for Instagram carousels and LinkedIn document posts.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="outputs-social-carousel-btn"
                    onClick={() => {
                      void exportZineSocialCarouselPack({
                        zine,
                        manifest,
                        socialAspect: '4:5',
                        theme: 'alabaster',
                      });
                      notify('Opened 4:5 Social Carousel Pack.');
                    }}
                    className="py-2.5 px-4 bg-[#141413] hover:bg-black dark:bg-[#F4F0E8] dark:text-[#141413] text-white font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Layers size={13} />
                    <span>4:5 Carousel Pack</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleSocialPdf()}
                    className="py-2.5 px-4 border border-black/20 dark:border-white/20 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <FileText size={13} />
                    <span>{busyAction === 'pdf-social' ? 'Preparing...' : '4:5 Reader PDF'}</span>
                  </button>
                </div>
              </section>

              {/* 9:16 Vertical Story & Plates */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-3.5">
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500">
                    Stories &amp; Individual Plates
                  </div>
                  <h3 className="font-serif text-lg leading-snug">
                    9:16 Story Cards &amp; PNG Plates
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Render a cover story card, full vertical story deck, or crisp PNG exports for all {plateCount} plates.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      openSocialShareCard9x16(buildZineSocialShareSpec(zine, manifest), {
                        initialAspect: '9:16',
                      });
                      notify('Opened 9:16 Vertical Cover Card.');
                    }}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Smartphone size={13} />
                    <span>9:16 Story Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadVertical9x16DeckHtml(manifest, zine);
                      notify('Downloaded 9:16 Story Deck (.html).');
                    }}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>9:16 Story Deck .html</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runBusy('png-a4', async () => {
                        const count = await exportAllPlatesPngs({
                          manifest,
                          zine,
                          format: 'plate-a4',
                        });
                        notify(
                          count > 0
                            ? `Compiled ${count} A4 Plate PNGs.`
                            : 'No Plate PNGs could be rendered.'
                        );
                      })
                    }
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>{busyAction === 'png-a4' ? 'Rendering...' : `All ${plateCount} Plate PNGs`}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() =>
                      void runBusy('png-9x16', async () => {
                        const count = await exportAllPlatesPngs({
                          manifest,
                          zine,
                          format: '9:16',
                        });
                        notify(
                          count > 0
                            ? `Compiled ${count} Social Story PNGs.`
                            : 'No Social PNGs could be rendered.'
                        );
                      })
                    }
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Smartphone size={13} />
                    <span>{busyAction === 'png-9x16' ? 'Rendering...' : `All ${plateCount} Story PNGs`}</span>
                  </button>
                </div>

                {onOpenPressProof && (
                  <div className="pt-2 border-t border-black/8 dark:border-white/8 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-500">
                      Need per-plate proofing or custom crop themes?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPressProof();
                      }}
                      className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#5C3A52] dark:text-[#D5A3C5] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Open Press Proof →
                    </button>
                  </div>
                )}
              </section>
            </div>
            );
          })()}

          {/* WEB & ARCHIVE DESTINATION */}
          {activeTab === 'web' && (
            <div className="space-y-4">
              {/* Public Reader & Embed */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-3.5">
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5C3A52] dark:text-[#D5A3C5]">
                    Web Distribution
                  </div>
                  <h3 className="font-serif text-lg leading-snug">
                    Share Link, Showcase &amp; Embed
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Circulate a clean reader link, publish to your live Showcase, or embed an edition card into Substack, Notion, or a personal site.
                  </p>
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  {onOpenShare && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenShare();
                      }}
                      className="py-2.5 px-3 bg-[#141413] hover:bg-black dark:bg-[#F4F0E8] dark:text-[#141413] text-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Share2 size={13} />
                      <span>Share Link</span>
                    </button>
                  )}
                  {onOpenPublish && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPublish();
                      }}
                      className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Globe size={13} />
                      <span>Publish Live</span>
                    </button>
                  )}
                  {onOpenEmbed && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenEmbed();
                      }}
                      className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Code2 size={13} />
                      <span>Embed Card</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Portable Archival Formats */}
              <section className="p-4 sm:p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-3.5">
                <div className="space-y-1">
                  <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500">
                    Durable Archive
                  </div>
                  <h3 className="font-serif text-lg leading-snug">
                    Portable HTML, Markdown &amp; Manifest
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    Keep an offline-readable archival HTML edition, clean Markdown transcript, or structured JSON manifest.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadA4MonographHtml(manifest, zine);
                      notify('Downloaded self-contained archival HTML edition.');
                    }}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileCode2 size={13} />
                    <span>Archival HTML</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyMarkdown()}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedMarkdown ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedMarkdown ? 'Copied Markdown' : 'Copy Markdown'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>Download .md</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="py-2.5 px-3 border border-black/15 dark:border-white/15 hover:border-black dark:hover:border-white font-mono text-[10px] uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileJson size={13} />
                    <span>Manifest .mimi.json</span>
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* CAMPAIGN (THE LOOM) DESTINATION */}
          {activeTab === 'campaign' && (
            <section className="p-5 bg-white dark:bg-zinc-900/80 border border-black/12 dark:border-white/12 space-y-4">
              <div className="space-y-1.5">
                <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#5C3A52] dark:text-[#D5A3C5]">
                  Studio → The Loom · Translate Mode
                </div>
                <h3 className="font-serif text-xl leading-snug">
                  Turn this edition into a campaign
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Opens a new Stage 1 Originate brief in The Loom pre-bound to this edition. Nothing is auto-compiled past Stage 1 — you can refine audiences, platforms, and creative direction before compiling dossiers or Lift approval.
                </p>
              </div>

              <div className="p-3.5 bg-[#FAF8F5] dark:bg-zinc-950/70 border border-black/8 dark:border-white/8 space-y-2 text-xs">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-500">
                  Carried into Stage 1 Originate
                </div>
                <ul className="space-y-1.5 text-zinc-700 dark:text-zinc-300">
                  <li className="flex items-start gap-2">
                    <BookOpen size={13} className="mt-0.5 text-[#5C3A52] dark:text-[#D5A3C5] shrink-0" />
                    <span>
                      <strong>Edition reference:</strong> {zine.title || 'Untitled Edition'} ({plateCount} plates)
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles size={13} className="mt-0.5 text-[#5C3A52] dark:text-[#D5A3C5] shrink-0" />
                    <span>
                      <strong>Seeded brief:</strong> Thesis mirror, key plate digest, and authorized Concordance binding
                    </span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                data-testid="outputs-send-to-loom-btn"
                disabled={!onSendToLoom}
                onClick={handleSendToLoomClick}
                className="w-full py-3 px-4 bg-[#5C3A52] hover:bg-[#492D41] text-white font-mono text-[10px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              >
                <Sparkles size={13} />
                <span>Translate in The Loom</span>
              </button>
            </section>
          )}
        </div>
      </div>
      {!onOpenZipBundle && (
        <ZineBundleExportModal
          isOpen={showLocalZipModal}
          onClose={() => setShowLocalZipModal(false)}
          zine={zine}
          presentation={zine.editorialPresentation || zine.content?.editorialPresentation}
          canonicalUrl={canonicalUrl}
        />
      )}
      {!onOpenQrCode && (
        <PrintableQrCodeModal
          isOpen={showLocalQrModal}
          onClose={() => setShowLocalQrModal(false)}
          zine={zine}
          onOpenPublish={onOpenPublish}
        />
      )}
    </div>
  );
};
