import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  FileText,
  Layers,
  Loader2,
  Printer,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { formatByteSize, resolveExportDimensions } from '../utils/pngExportEngine';
import {
  closePdfExportSheet,
  detectPdfShareCapabilities,
  PDF_WATERMARK_TEXT,
  PdfDistributionRequest,
  PdfOrientation,
  PdfPaperSize,
  sharePdfAssetViaWebShare,
  subscribePdfExportSheet,
  triggerDirectPrintFromPdfAsset,
  triggerPdfBlobDownload,
  updateActivePdfExportRequest,
} from '../utils/pdfExportEngine';

export const PdfExportSheet: React.FC = () => {
  const [request, setRequest] = useState<PdfDistributionRequest | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedPaperSize, setSelectedPaperSize] = useState<PdfPaperSize>('a4');
  const [selectedOrientation, setSelectedOrientation] = useState<PdfOrientation>('portrait');
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const caps = useMemo(() => detectPdfShareCapabilities(), []);

  useEffect(() => {
    return subscribePdfExportSheet((next) => {
      setRequest(next);
      setActivePageIndex(0);
      setStatusMessage(null);
      setGenerationError(null);
      setIsGenerating(false);
      if (next) {
        setSelectedPaperSize(next.paperSize || next.asset?.paperSize || 'a4');
        setSelectedOrientation(next.orientation || next.asset?.orientation || 'portrait');
        setWatermarkEnabled(Boolean(next.watermark ?? next.asset?.watermarked ?? false));
      }
    });
  }, []);

  // Build stable object URLs for per-page print previews
  const previewUrls = useMemo(() => {
    if (!request?.asset || typeof URL === 'undefined') return [] as string[];
    return request.asset.pages.map((page) => URL.createObjectURL(page.previewBlob));
  }, [request?.asset]);

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore revoke failures
        }
      });
    };
  }, [previewUrls]);

  // Escape key closes sheet cleanly
  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isGenerating) closePdfExportSheet();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, isGenerating]);

  if (!request) return null;

  const { asset } = request;
  const resolvedSpec = resolveExportDimensions({
    format: 'plate-a4',
    paperSize: selectedPaperSize,
    orientation: selectedOrientation,
  });

  const canConfigure = Boolean(request.generatePdf);
  const isConfigChanged = Boolean(
    asset &&
      (asset.paperSize !== selectedPaperSize ||
        (asset.orientation || 'portrait') !== selectedOrientation ||
        Boolean(asset.watermarked) !== watermarkEnabled)
  );

  const hasPreviews = Boolean(asset && asset.pages.length > 0);
  const safeIndex = asset && hasPreviews ? Math.min(activePageIndex, asset.pages.length - 1) : 0;
  const activePage = asset && hasPreviews ? asset.pages[safeIndex] : null;
  const activePreviewUrl = hasPreviews ? previewUrls[safeIndex] : null;
  const isMultiPage = Boolean(asset && asset.pages.length > 1);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
  };

  const handleGenerate = async () => {
    if (!request.generatePdf || isGenerating) return;
    setIsGenerating(true);
    setGenerationError(null);
    setStatusMessage(null);
    try {
      const compiledAsset = await request.generatePdf({
        paperSize: selectedPaperSize,
        orientation: selectedOrientation,
        watermark: watermarkEnabled,
      });
      updateActivePdfExportRequest((current) => ({
        ...current,
        title: compiledAsset.title,
        subtitle: compiledAsset.subtitle,
        shareText: compiledAsset.shareText,
        asset: compiledAsset,
        paperSize: selectedPaperSize,
        orientation: selectedOrientation,
        watermark: watermarkEnabled,
        expectedPageCount: compiledAsset.pageCount,
      }));
      setActivePageIndex(0);
      flashStatus(
        `Compiled ${compiledAsset.pageSizeLabel}${
          compiledAsset.watermarked ? ` · ${PDF_WATERMARK_TEXT} Watermark` : ''
        } PDF (${compiledAsset.pageCount} ${
          compiledAsset.pageCount === 1 ? 'page' : 'pages'
        } · ${formatByteSize(compiledAsset.byteSize)}).`
      );
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Unable to compile print-ready PDF.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!asset) return;
    const ok = triggerPdfBlobDownload(asset.blob, asset.filename);
    flashStatus(
      ok
        ? `Saved ${asset.filename} (${asset.pageCount} pages · ${formatByteSize(asset.byteSize)}).`
        : 'Unable to trigger automatic download — use Share / Save PDF below.'
    );
  };

  const handleSharePdf = async () => {
    if (!asset || isSharing) return;
    setIsSharing(true);
    try {
      const result = await sharePdfAssetViaWebShare(asset);
      if (result.ok) {
        flashStatus(`Shared ${asset.filename} (${asset.pageCount} pages).`);
      } else if (!result.cancelled) {
        flashStatus(result.reason || 'Native sharing unavailable — use Download PDF instead.');
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handlePrintDirectly = () => {
    if (!asset) return;
    const ok = triggerDirectPrintFromPdfAsset(asset);
    flashStatus(
      ok
        ? `Opened print dialog with clean ${asset.pageSizeLabel} archival layout.`
        : 'Direct printing unavailable in this frame — download the PDF to print.'
    );
  };

  const renderPaperAndOrientationControls = (compactMode: boolean) => (
    <div
      data-testid="pdf-export-layout-controls"
      className={
        compactMode
          ? 'rounded-2xl border border-nous-border bg-nous-panel/70 p-3 flex flex-wrap items-center justify-between gap-2.5'
          : 'grid grid-cols-1 sm:grid-cols-2 gap-3'
      }
    >
      {/* Paper Size */}
      <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
          Paper Size
        </span>
        <div
          role="group"
          aria-label="PDF paper size"
          className="inline-flex items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-surface"
        >
          {(
            [
              { id: 'a4', label: 'A4', detail: '210 × 297 mm' },
              { id: 'letter', label: 'US Letter', detail: '8.5 × 11 in' },
            ] as const
          ).map((opt) => {
            const active = selectedPaperSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`pdf-paper-size-${opt.id}`}
                aria-pressed={active}
                disabled={isGenerating}
                onClick={() => setSelectedPaperSize(opt.id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  active
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span>{opt.label}</span>
                {!compactMode && (
                  <span className={`ml-1.5 text-[9px] ${active ? 'text-white/85' : 'opacity-70'}`}>
                    {opt.detail}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Orientation */}
      <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
          Orientation
        </span>
        <div
          role="group"
          aria-label="PDF export orientation"
          className="inline-flex items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-surface"
        >
          {(
            [
              { id: 'portrait', label: 'Portrait', Icon: RectangleVertical },
              { id: 'landscape', label: 'Landscape', Icon: RectangleHorizontal },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = selectedOrientation === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`pdf-orientation-${id}`}
                aria-pressed={active}
                disabled={isGenerating}
                onClick={() => setSelectedOrientation(id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  active
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Mimi::you IP Protection Watermark */}
      {compactMode ? (
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
            Watermark
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={watermarkEnabled}
            data-testid="pdf-watermark-toggle"
            disabled={isGenerating}
            onClick={() => setWatermarkEnabled((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl border font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
              watermarkEnabled
                ? 'border-[#109E6C] bg-[#109E6C]/12 text-[#0D7A53] dark:text-[#34D399] font-semibold'
                : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
            }`}
          >
            <ShieldCheck size={12} className="shrink-0" />
            <span>{PDF_WATERMARK_TEXT}</span>
            <span className="opacity-75">· {watermarkEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>
      ) : (
        <div className="sm:col-span-2 pt-3 border-t border-nous-border/70 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-nous-text">
              <ShieldCheck
                size={14}
                className={watermarkEnabled ? 'text-[#0D7A53] shrink-0' : 'text-nous-subtle shrink-0'}
              />
              <span>{PDF_WATERMARK_TEXT} Watermark</span>
            </div>
            <p className="text-[11.5px] text-nous-subtle mt-0.5 leading-snug">
              Stamp a subtle diagonal {PDF_WATERMARK_TEXT} mark across every page to protect your intellectual property when sharing.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={watermarkEnabled}
            aria-label="Toggle Mimi::you watermark on exported PDF"
            data-testid="pdf-watermark-toggle"
            disabled={isGenerating}
            onClick={() => setWatermarkEnabled((prev) => !prev)}
            className={`shrink-0 px-3 py-1.5 rounded-xl border font-mono text-[10px] flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
              watermarkEnabled
                ? 'border-[#109E6C] bg-[#109E6C] text-white font-semibold'
                : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors ${
                watermarkEnabled ? 'bg-white/25 justify-end' : 'bg-nous-border justify-start'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-white shadow-xs" />
            </span>
            <span>{watermarkEnabled ? 'On' : 'Off'}</span>
          </button>
        </div>
      )}

      {compactMode && isConfigChanged && (
        <button
          type="button"
          data-testid="pdf-export-regenerate-btn"
          disabled={isGenerating}
          onClick={() => void handleGenerate()}
          className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          <span>{isGenerating ? 'COMPILING...' : 'REGENERATE PDF'}</span>
        </button>
      )}
    </div>
  );

  // Proportional wireframe dimensions for the pre-generation schematic preview
  const schematicAspectClass =
    selectedPaperSize === 'letter'
      ? selectedOrientation === 'landscape'
        ? 'w-56 aspect-[11/8.5]'
        : 'w-40 aspect-[8.5/11]'
      : selectedOrientation === 'landscape'
      ? 'w-60 aspect-[297/210]'
      : 'w-40 aspect-[210/297]';

  return (
    <div
      data-testid="pdf-export-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Print-Ready PDF Export and Distribution"
      className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isGenerating) closePdfExportSheet();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-nous-surface text-nous-text border border-nous-border rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header — Mirrors PngExportSheet styling logic */}
        <div className="px-5 py-4 border-b border-nous-border bg-nous-panel flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold">
              <FileText size={12} className="shrink-0" />
              <span>{asset ? 'PRINT-READY PDF DISTRIBUTION' : 'PRINT-READY PDF SETUP'}</span>
              <span className="text-nous-subtle">·</span>
              <span>
                {asset
                  ? `${asset.pageCount} ${asset.pageCount === 1 ? 'PAGE READY' : 'PAGES READY'}`
                  : request.expectedPageCount
                  ? `${request.expectedPageCount} ${
                      request.expectedPageCount === 1 ? 'PAGE' : 'PAGES'
                    }`
                  : 'CONFIGURE LAYOUT'}
              </span>
            </div>
            <h3 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug truncate mt-0.5">
              {request.title}
            </h3>
            {(asset?.subtitle || request.subtitle) && (
              <p className="font-mono text-[10px] text-nous-subtle truncate mt-0.5">
                {asset ? asset.subtitle : request.subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            data-testid="pdf-export-close-btn"
            disabled={isGenerating}
            onClick={closePdfExportSheet}
            aria-label="Close PDF export sheet"
            className="p-2 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!asset ? (
            /* PRE-GENERATION CONFIGURATION STAGE */
            <>
              <div className="rounded-2xl border border-nous-border bg-nous-panel/70 p-4 sm:p-5 space-y-4">
                {renderPaperAndOrientationControls(false)}

                {/* Proportional Archival Sheet Preview */}
                <div className="w-full flex flex-col items-center justify-center gap-3 bg-[#EAE5DC]/40 dark:bg-black/30 rounded-xl p-5 border border-nous-border/60">
                  <div
                    data-testid="pdf-layout-schematic"
                    className={`${schematicAspectClass} relative overflow-hidden max-w-full bg-white text-[#141413] border border-[#D8D3CA] rounded-sm shadow-sm p-3 flex flex-col justify-between transition-all duration-200`}
                  >
                    {watermarkEnabled && (
                      <div
                        data-testid="pdf-schematic-watermark-overlay"
                        aria-hidden="true"
                        className="pointer-events-none select-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 -rotate-[28deg]"
                      >
                        <span className="font-serif italic text-[13px] tracking-[0.1em] text-[#141413]/25 whitespace-nowrap">
                          {PDF_WATERMARK_TEXT}
                        </span>
                        <span className="font-serif italic text-[13px] tracking-[0.1em] text-[#141413]/25 whitespace-nowrap">
                          {PDF_WATERMARK_TEXT}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-1 font-mono text-[7px] uppercase tracking-widest text-[#6E6A63]">
                      <span>MIMI PRESS</span>
                      <span className="text-[#0D7A53] font-semibold">
                        {selectedPaperSize === 'letter' ? 'LETTER' : 'A4'}
                      </span>
                    </div>

                    {selectedOrientation === 'landscape' ? (
                      <div className="flex-1 grid grid-cols-12 gap-2.5 py-2 items-stretch">
                        <div className="col-span-7 rounded-[2px] bg-[#141413]/90" />
                        <div className="col-span-5 flex flex-col justify-center gap-1.5">
                          <div className="h-1.5 w-10 bg-[#109E6C]/70" />
                          <div className="h-2.5 w-full bg-[#141413]/80" />
                          <div className="h-2 w-4/5 bg-[#141413]/60" />
                          <div className="border-l-2 border-[#109E6C] pl-1.5 space-y-1 mt-1">
                            <div className="h-1 w-full bg-[#6E6A63]/45" />
                            <div className="h-1 w-11/12 bg-[#6E6A63]/45" />
                            <div className="h-1 w-3/4 bg-[#6E6A63]/45" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col gap-2 py-2">
                        <div className="flex-1 rounded-[2px] bg-[#141413]/90 min-h-[54px]" />
                        <div className="space-y-1">
                          <div className="h-1.5 w-10 bg-[#109E6C]/70" />
                          <div className="h-2.5 w-4/5 bg-[#141413]/80" />
                          <div className="border-l-2 border-[#109E6C] pl-1.5 space-y-1 pt-0.5">
                            <div className="h-1 w-full bg-[#6E6A63]/45" />
                            <div className="h-1 w-5/6 bg-[#6E6A63]/45" />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-[#E5E0D8] pt-1 font-mono text-[6.5px] uppercase tracking-wider text-[#6E6A63]">
                      <span>{selectedOrientation}</span>
                      <span className="text-[#0D7A53]">P01</span>
                    </div>
                  </div>

                  {/* Live Spec Summary */}
                  <div
                    data-testid="pdf-config-spec-summary"
                    className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                  >
                    <span className="text-nous-text font-semibold">
                      {resolvedSpec.pageSizeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {resolvedSpec.width} × {resolvedSpec.height} px
                    </span>
                    {request.expectedPageCount && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {request.expectedPageCount}{' '}
                          {request.expectedPageCount === 1 ? 'Page' : 'Pages'}
                        </span>
                      </>
                    )}
                    {watermarkEnabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0D7A53] dark:text-[#34D399] font-semibold">
                          {PDF_WATERMARK_TEXT} Watermark
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {generationError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 font-mono text-[10px] flex items-center gap-2"
                >
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{generationError}</span>
                </div>
              )}

              <button
                type="button"
                data-testid="pdf-export-generate-btn"
                disabled={isGenerating}
                onClick={() => void handleGenerate()}
                className="w-full py-3.5 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>COMPILING {resolvedSpec.formatTag} PDF...</span>
                  </>
                ) : (
                  <>
                    <FileText size={14} />
                    <span>GENERATE PRINT-READY PDF</span>
                  </>
                )}
              </button>
            </>
          ) : (
            /* GENERATED PDF PREVIEW & DISTRIBUTION STAGE */
            <>
              {canConfigure && renderPaperAndOrientationControls(true)}

              {generationError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 font-mono text-[10px] flex items-center gap-2"
                >
                  <AlertCircle size={13} className="shrink-0" />
                  <span>{generationError}</span>
                </div>
              )}

              {/* Print Page Preview Stage */}
              <div className="rounded-2xl border border-nous-border bg-nous-panel/70 p-3 sm:p-4 flex flex-col items-center justify-center gap-3">
                {activePreviewUrl && activePage && (
                  <div className="w-full flex items-center justify-center bg-[#EAE5DC]/40 dark:bg-black/30 rounded-xl p-2 sm:p-3 overflow-hidden">
                    <img
                      data-testid="pdf-export-preview-img"
                      src={activePreviewUrl}
                      alt={activePage.label}
                      className="max-h-[40vh] w-auto max-w-full object-contain rounded-lg shadow-md border border-nous-border"
                    />
                  </div>
                )}

                {/* Verified Format, Page Count & Print Dimensions Bar */}
                <div
                  data-testid="pdf-export-meta"
                  className="w-full flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded bg-[#109E6C]/15 text-[#0D7A53] font-bold uppercase tracking-wider">
                      PDF · PRINT-READY
                    </span>
                    <span>{asset.pageSizeLabel}</span>
                    <span>·</span>
                    <span>
                      {asset.pageCount} {asset.pageCount === 1 ? 'Page' : 'Pages'}
                    </span>
                    <span>·</span>
                    <span>{formatByteSize(asset.byteSize)}</span>
                    {asset.watermarked && (
                      <>
                        <span>·</span>
                        <span className="text-[#0D7A53] dark:text-[#34D399] font-semibold">
                          {PDF_WATERMARK_TEXT} Watermark
                        </span>
                      </>
                    )}
                  </div>
                  <span className="truncate max-w-full text-[9.5px] opacity-80" title={asset.filename}>
                    {asset.filename}
                  </span>
                </div>
              </div>

              {/* Multi-Page Selector Strip */}
              {isMultiPage && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                    <span className="flex items-center gap-1.5">
                      <Layers size={11} />
                      PREVIEW PAGE ({safeIndex + 1} / {asset.pages.length})
                    </span>
                    <span className="truncate max-w-[55%]">{activePage?.label}</span>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {asset.pages.map((page, idx) => (
                      <button
                        key={`pdf-page-${page.pageNumber}`}
                        type="button"
                        onClick={() => setActivePageIndex(idx)}
                        className={`shrink-0 flex items-center gap-2 p-1.5 pr-3 rounded-xl border transition-all cursor-pointer ${
                          idx === safeIndex
                            ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text'
                            : 'border-nous-border bg-nous-panel text-nous-subtle hover:border-nous-text'
                        }`}
                      >
                        <img
                          src={previewUrls[idx]}
                          alt={page.label}
                          className={`${
                            page.width > page.height ? 'w-12 h-9' : 'w-9 h-12'
                          } object-cover rounded-md border border-nous-border shrink-0`}
                        />
                        <div className="text-left">
                          <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider">
                            P{String(page.pageNumber).padStart(2, '0')}
                          </div>
                          <div className="font-mono text-[8.5px] opacity-75 max-w-[96px] truncate">
                            {idx === 0 ? 'Cover' : page.label.replace(/^Plate \d+\s*·\s*/i, '')}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Status Feedback */}
              {statusMessage && (
                <div
                  data-testid="pdf-export-status"
                  className="px-3.5 py-2.5 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#34D399] font-mono text-[10px] tracking-wide flex items-center gap-2"
                >
                  <Check size={13} className="shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Primary Distribution Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="pdf-export-download-btn"
                  onClick={handleDownloadPdf}
                  className="w-full py-3 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download size={14} />
                  <span>DOWNLOAD PRINT-READY PDF</span>
                </button>

                {caps.canSharePdfFile ? (
                  <button
                    type="button"
                    data-testid="pdf-export-share-btn"
                    disabled={isSharing}
                    onClick={handleSharePdf}
                    className="w-full py-3 px-4 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-50"
                  >
                    <Share2 size={14} />
                    <span>{isSharing ? 'OPENING SHARE SHEET...' : 'SHARE / SAVE TO FILES'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="pdf-export-print-btn"
                    onClick={handlePrintDirectly}
                    className="w-full py-3 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Printer size={14} />
                    <span>OPEN PRINT DIALOG</span>
                  </button>
                )}

                {caps.canSharePdfFile && asset.printHtml && (
                  <button
                    type="button"
                    data-testid="pdf-export-print-btn"
                    onClick={handlePrintDirectly}
                    className="w-full sm:col-span-2 py-2.5 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Printer size={13} />
                    <span>OPEN DIRECT PRINT DIALOG</span>
                  </button>
                )}
              </div>

              {/* Standalone PWA / iOS Save Note */}
              {(caps.isStandalonePwa || caps.isIOS || caps.isMobileOrTouch) && (
                <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-nous-panel border border-nous-border text-nous-subtle font-sans text-[11.5px] leading-relaxed">
                  <Smartphone size={14} className="shrink-0 mt-0.5 text-[#0D7A53]" />
                  <span>
                    In installed PWA or mobile Safari, tap <strong>Share / Save to Files</strong> to store the print-ready PDF directly in Files, Books, or AirPrint.
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
