import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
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
  PdfLayoutPreset,
  PdfOrientation,
  PdfPaperSize,
  PdfTheme,
  sharePdfAssetViaWebShare,
  subscribePdfExportSheet,
  triggerDirectPrintFromPdfAsset,
  triggerPdfBlobDownload,
  updateActivePdfExportRequest,
} from '../utils/pdfExportEngine';

const PDF_THEME_OPTIONS: Array<{
  id: PdfTheme;
  label: string;
  swatchBg: string;
  swatchBorder: string;
  swatchDot: string;
}> = [
  {
    id: 'alabaster',
    label: 'Editorial Paper',
    swatchBg: '#FFFFFF',
    swatchBorder: '#D8D3CA',
    swatchDot: '#0D7A53',
  },
  {
    id: 'parchment',
    label: 'Warm Parchment',
    swatchBg: '#F6EFE2',
    swatchBorder: '#D5C8B3',
    swatchDot: '#0F7A52',
  },
  {
    id: 'obsidian',
    label: 'Gallery Dark',
    swatchBg: '#151513',
    swatchBorder: '#32302C',
    swatchDot: '#27B882',
  },
];

export const PdfExportSheet: React.FC = () => {
  const [request, setRequest] = useState<PdfDistributionRequest | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedLayoutPreset, setSelectedLayoutPreset] = useState<PdfLayoutPreset>('monograph');
  const [selectedPaperSize, setSelectedPaperSize] = useState<PdfPaperSize>('a4');
  const [selectedOrientation, setSelectedOrientation] = useState<PdfOrientation>('portrait');
  const [selectedPdfTheme, setSelectedPdfTheme] = useState<PdfTheme>('alabaster');
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const caps = useMemo(() => detectPdfShareCapabilities(), []);

  useEffect(() => {
    return subscribePdfExportSheet((next) => {
      setRequest(next);
      setActivePageIndex(0);
      setIsZoomed(false);
      setStatusMessage(null);
      setGenerationError(null);
      setIsGenerating(false);
      if (next) {
        setSelectedLayoutPreset(next.layoutPreset || next.asset?.layoutPreset || 'monograph');
        setSelectedPaperSize(next.paperSize || next.asset?.paperSize || 'a4');
        setSelectedOrientation(next.orientation || next.asset?.orientation || 'portrait');
        setSelectedPdfTheme(next.pdfTheme || next.asset?.pdfTheme || 'alabaster');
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

  // Keyboard shortcuts: Escape closes zoom or sheet; Left/Right steps pages
  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isZoomed) {
          setIsZoomed(false);
        } else if (!isGenerating) {
          closePdfExportSheet();
        }
      } else if (request.asset && request.asset.pages.length > 1) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActivePageIndex((prev) => (prev + 1) % request.asset!.pages.length);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActivePageIndex(
            (prev) => (prev - 1 + request.asset!.pages.length) % request.asset!.pages.length
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, isGenerating, isZoomed]);

  if (!request) return null;

  const { asset } = request;
  const isSocialBook = selectedLayoutPreset === 'social-book';
  const resolvedSpec = resolveExportDimensions({
    format: isSocialBook ? '4:5' : 'plate-a4',
    paperSize: selectedPaperSize,
    orientation: isSocialBook ? 'portrait' : selectedOrientation,
  });

  const canConfigure = Boolean(request.generatePdf);
  const isConfigChanged = Boolean(
    asset &&
      ((asset.layoutPreset || 'monograph') !== selectedLayoutPreset ||
        (asset.pdfTheme || 'alabaster') !== selectedPdfTheme ||
        (!isSocialBook &&
          (asset.paperSize !== selectedPaperSize ||
            (asset.orientation || 'portrait') !== selectedOrientation)) ||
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
        orientation: isSocialBook ? 'portrait' : selectedOrientation,
        watermark: watermarkEnabled,
        pdfTheme: selectedPdfTheme,
        layoutPreset: selectedLayoutPreset,
      });
      updateActivePdfExportRequest((current) => ({
        ...current,
        title: compiledAsset.title,
        subtitle: compiledAsset.subtitle,
        shareText: compiledAsset.shareText,
        asset: compiledAsset,
        paperSize: selectedPaperSize,
        orientation: isSocialBook ? 'portrait' : selectedOrientation,
        watermark: watermarkEnabled,
        pdfTheme: selectedPdfTheme,
        layoutPreset: selectedLayoutPreset,
        expectedPageCount: compiledAsset.pageCount,
      }));
      setActivePageIndex(0);
      flashStatus(
        `Compiled ${compiledAsset.pageSizeLabel}${
          compiledAsset.watermarked ? ` · ${PDF_WATERMARK_TEXT} Imprint` : ''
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
          : 'space-y-4'
      }
    >
      {/* Format Preset: Print Monograph vs Social Reader 4:5 */}
      <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
          Edition Format
        </span>
        <div
          role="group"
          aria-label="PDF edition format"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-surface"
        >
          {(
            [
              {
                id: 'monograph',
                label: 'Print Monograph',
                detail: 'A4 / Letter',
                Icon: FileText,
              },
              {
                id: 'social-book',
                label: 'Social Reader',
                detail: '4:5 LinkedIn & Mobile',
                Icon: BookOpen,
              },
            ] as const
          ).map(({ id, label, detail, Icon }) => {
            const active = selectedLayoutPreset === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`pdf-preset-${id}`}
                aria-pressed={active}
                disabled={isGenerating}
                onClick={() => setSelectedLayoutPreset(id)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[10px] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  active
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                <Icon size={12} />
                <span>{label}</span>
                {!compactMode && (
                  <span className={`text-[9px] ${active ? 'text-white/85' : 'opacity-70'}`}>
                    {detail}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Paper Size & Orientation (visible in Print Monograph mode) */}
      {!isSocialBook && (
        <div className={compactMode ? 'flex items-center gap-2.5 flex-wrap' : 'grid grid-cols-1 sm:grid-cols-2 gap-3'}>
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
                    className={`px-3 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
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
                    className={`px-3 py-1.5 rounded-lg font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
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
        </div>
      )}

      {/* Reading Surface Theme */}
      <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
          Reading Theme
        </span>
        <div
          role="group"
          aria-label="PDF reading theme"
          className="inline-flex flex-wrap items-center gap-1.5"
        >
          {PDF_THEME_OPTIONS.map((t) => {
            const active = selectedPdfTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`pdf-theme-${t.id}`}
                aria-pressed={active}
                disabled={isGenerating}
                onClick={() => setSelectedPdfTheme(t.id)}
                className={`px-2.5 py-1.5 rounded-xl border font-mono text-[10px] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                  active
                    ? 'border-[#109E6C] bg-[#109E6C]/12 text-nous-text font-semibold'
                    : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center"
                  style={{
                    backgroundColor: t.swatchBg,
                    borderColor: t.swatchBorder,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: t.swatchDot }}
                  />
                </span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Mimi::you IP Protection Watermark */}
      {compactMode ? (
        <div className="flex items-center gap-2">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle">
            Imprint
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={watermarkEnabled}
            data-testid="pdf-watermark-toggle"
            disabled={isGenerating}
            onClick={() => setWatermarkEnabled((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl border font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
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
        <div className="pt-3 border-t border-nous-border/70 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-nous-text">
              <ShieldCheck
                size={14}
                className={watermarkEnabled ? 'text-[#0D7A53] shrink-0' : 'text-nous-subtle shrink-0'}
              />
              <span>{PDF_WATERMARK_TEXT} Archival Imprint</span>
            </div>
            <p className="text-[11.5px] text-nous-subtle mt-0.5 leading-snug">
              Embed protected archival attribution metadata and canonical edition imprint in the single-line bottom margin footer.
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
          className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          <span>{isGenerating ? 'COMPILING...' : 'REGENERATE PDF'}</span>
        </button>
      )}
    </div>
  );

  // Proportional wireframe dimensions for the pre-generation schematic preview
  const schematicAspectClass = isSocialBook
    ? 'w-44 aspect-[4/5]'
    : selectedPaperSize === 'letter'
    ? selectedOrientation === 'landscape'
      ? 'w-56 aspect-[11/8.5]'
      : 'w-40 aspect-[8.5/11]'
    : selectedOrientation === 'landscape'
    ? 'w-60 aspect-[297/210]'
    : 'w-40 aspect-[210/297]';

  const schematicThemeStyle =
    selectedPdfTheme === 'obsidian'
      ? {
          card: 'bg-[#151513] text-[#F7F4EE] border-[#2C2B28]',
          rule: 'border-[#2C2B28]',
          muted: 'text-[#9A958C]',
          accent: 'text-[#27B882]',
          accentBg: 'bg-[#27B882]',
          inkBg: 'bg-[#F7F4EE]/85',
          lineBg: 'bg-[#9A958C]/45',
          photoBg: 'bg-[#090908]',
        }
      : selectedPdfTheme === 'parchment'
      ? {
          card: 'bg-[#FAF6EE] text-[#1C1915] border-[#DDD4C3]',
          rule: 'border-[#DDD4C3]',
          muted: 'text-[#786F63]',
          accent: 'text-[#0F7A52]',
          accentBg: 'bg-[#0F7A52]',
          inkBg: 'bg-[#1C1915]/80',
          lineBg: 'bg-[#786F63]/45',
          photoBg: 'bg-[#211E1A]',
        }
      : {
          card: 'bg-white text-[#141413] border-[#D8D3CA]',
          rule: 'border-[#E5E0D8]',
          muted: 'text-[#6E6A63]',
          accent: 'text-[#0D7A53]',
          accentBg: 'bg-[#109E6C]',
          inkBg: 'bg-[#141413]/80',
          lineBg: 'bg-[#6E6A63]/45',
          photoBg: 'bg-[#141413]/90',
        };

  return (
    <div
      data-testid="pdf-export-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Print-Ready PDF Export and Distribution"
      className="no-print fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isGenerating) closePdfExportSheet();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-nous-surface text-nous-text border border-nous-border rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-nous-border bg-nous-panel flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#34D399] font-bold">
              <FileText size={12} className="shrink-0" />
              <span>{asset ? 'PDF Reader & Print Studio' : 'PDF Publication Setup'}</span>
              <span className="text-nous-subtle">·</span>
              <span>
                {asset
                  ? `${asset.pageCount} ${asset.pageCount === 1 ? 'Page Ready' : 'Pages Ready'}`
                  : request.expectedPageCount
                  ? `${request.expectedPageCount} ${
                      request.expectedPageCount === 1 ? 'Page' : 'Pages'
                    }`
                  : 'Configure Layout'}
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
                    className={`${schematicAspectClass} relative overflow-hidden max-w-full ${schematicThemeStyle.card} border rounded-sm shadow-sm p-3 flex flex-col justify-between transition-all duration-200`}
                  >
                    <div
                      className={`flex items-center justify-between border-b ${schematicThemeStyle.rule} pb-1 font-mono text-[7px] uppercase tracking-widest ${schematicThemeStyle.muted}`}
                    >
                      <span>MIMI PRESS</span>
                      <span className={`${schematicThemeStyle.accent} font-semibold`}>
                        {isSocialBook
                          ? '4:5 BOOK'
                          : selectedPaperSize === 'letter'
                          ? 'LETTER'
                          : 'A4'}
                      </span>
                    </div>

                    {!isSocialBook && selectedOrientation === 'landscape' ? (
                      <div className="flex-1 grid grid-cols-12 gap-2.5 py-2 items-stretch">
                        <div className={`col-span-7 rounded-[2px] ${schematicThemeStyle.photoBg}`} />
                        <div className="col-span-5 flex flex-col justify-center gap-1.5">
                          <div className={`h-1.5 w-10 ${schematicThemeStyle.accentBg}/80`} />
                          <div className={`h-2.5 w-full ${schematicThemeStyle.inkBg}`} />
                          <div className={`h-2 w-4/5 ${schematicThemeStyle.inkBg}/70`} />
                          <div className="border-l-2 border-[#109E6C] pl-1.5 space-y-1 mt-1">
                            <div className={`h-1 w-full ${schematicThemeStyle.lineBg}`} />
                            <div className={`h-1 w-11/12 ${schematicThemeStyle.lineBg}`} />
                            <div className={`h-1 w-3/4 ${schematicThemeStyle.lineBg}`} />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col gap-2 py-2">
                        <div
                          className={`flex-1 rounded-[2px] ${schematicThemeStyle.photoBg} min-h-[54px]`}
                        />
                        <div className="space-y-1">
                          <div className={`h-1.5 w-10 ${schematicThemeStyle.accentBg}/80`} />
                          <div className={`h-2.5 w-4/5 ${schematicThemeStyle.inkBg}`} />
                          <div className="border-l-2 border-[#109E6C] pl-1.5 space-y-1 pt-0.5">
                            <div className={`h-1 w-full ${schematicThemeStyle.lineBg}`} />
                            <div className={`h-1 w-5/6 ${schematicThemeStyle.lineBg}`} />
                          </div>
                        </div>
                      </div>
                    )}

                    <div
                      className={`flex items-center justify-between gap-2 border-t ${schematicThemeStyle.rule} pt-1 font-mono text-[5.5px] uppercase tracking-wider ${schematicThemeStyle.muted}`}
                    >
                      <span className="truncate">MIMI::YOU · {selectedPdfTheme.toUpperCase()}</span>
                      <span className={`${schematicThemeStyle.accent} shrink-0`}>P01</span>
                    </div>
                  </div>

                  {/* Live Spec Summary */}
                  <div
                    data-testid="pdf-config-spec-summary"
                    className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                  >
                    <span className="text-nous-text font-semibold">
                      {isSocialBook ? '4:5 Social Reader · 160 × 200 mm' : resolvedSpec.pageSizeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">
                      {PDF_THEME_OPTIONS.find((t) => t.id === selectedPdfTheme)?.label ||
                        selectedPdfTheme}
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
                          {PDF_WATERMARK_TEXT} Imprint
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
                className="w-full py-3.5 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>
                      COMPILING {isSocialBook ? '4:5 READER' : resolvedSpec.formatTag} PDF...
                    </span>
                  </>
                ) : (
                  <>
                    <FileText size={14} />
                    <span>
                      {isSocialBook ? 'GENERATE 4:5 SOCIAL READER PDF' : 'GENERATE PRINT-READY PDF'}
                    </span>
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
                  <div className="relative w-full flex items-center justify-center bg-[#EAE5DC]/40 dark:bg-black/30 rounded-xl p-2 sm:p-3 overflow-hidden">
                    {isMultiPage && (
                      <button
                        type="button"
                        aria-label="Previous page"
                        onClick={() =>
                          setActivePageIndex(
                            (prev) => (prev - 1 + asset.pages.length) % asset.pages.length
                          )
                        }
                        className="absolute left-2.5 z-10 w-8 h-8 rounded-full bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                      >
                        <ChevronLeft size={16} />
                      </button>
                    )}

                    <img
                      data-testid="pdf-export-preview-img"
                      src={activePreviewUrl}
                      alt={activePage.label}
                      onClick={() => setIsZoomed(true)}
                      className="max-h-[42vh] w-auto max-w-full object-contain rounded-lg shadow-md border border-nous-border cursor-zoom-in"
                    />

                    {isMultiPage && (
                      <button
                        type="button"
                        aria-label="Next page"
                        onClick={() =>
                          setActivePageIndex((prev) => (prev + 1) % asset.pages.length)
                        }
                        className="absolute right-2.5 z-10 w-8 h-8 rounded-full bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                      >
                        <ChevronRight size={16} />
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="pdf-export-zoom-btn"
                      onClick={() => setIsZoomed(true)}
                      aria-label="Inspect page fullscreen"
                      className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text font-mono text-[9px] uppercase tracking-wider inline-flex items-center gap-1 shadow-xs cursor-pointer"
                    >
                      <Maximize2 size={11} />
                      <span>Inspect</span>
                    </button>
                  </div>
                )}

                {/* Verified Format, Page Count & Print Dimensions Bar */}
                <div
                  data-testid="pdf-export-meta"
                  className="w-full flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-[#0D7A53] dark:text-[#34D399] font-bold uppercase tracking-wider">
                      PDF · {asset.layoutPreset === 'social-book' ? 'SOCIAL READER' : 'PRINT-READY'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{asset.pageSizeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {asset.pageCount} {asset.pageCount === 1 ? 'Page' : 'Pages'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatByteSize(asset.byteSize)}</span>
                    {asset.watermarked && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0D7A53] dark:text-[#34D399] font-semibold">
                          {PDF_WATERMARK_TEXT} Imprint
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
                  className="w-full py-3 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download size={14} />
                  <span>DOWNLOAD PDF</span>
                </button>

                {caps.canSharePdfFile ? (
                  <button
                    type="button"
                    data-testid="pdf-export-share-btn"
                    disabled={isSharing}
                    onClick={handleSharePdf}
                    className="w-full py-3 px-4 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Share2 size={14} />
                    <span>{isSharing ? 'OPENING SHARE SHEET...' : 'SHARE / SAVE TO FILES'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="pdf-export-print-btn"
                    onClick={handlePrintDirectly}
                    className="w-full py-3 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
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
                    className="w-full sm:col-span-2 py-2.5 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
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
                    In installed PWA or mobile Safari, tap <strong>Share / Save to Files</strong>{' '}
                    to store the PDF directly in Files, Books, LinkedIn, or AirPrint.
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Fullscreen Page Readability Zoom Lightbox */}
      {isZoomed && activePreviewUrl && activePage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inspect PDF Page"
          className="fixed inset-0 z-[130] bg-black/88 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setIsZoomed(false)}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between text-white/80 font-mono text-[10px] uppercase tracking-widest mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span>
              Page {safeIndex + 1} / {asset?.pages.length} · {activePage.label}
            </span>
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 size={12} />
              <span>Close Zoom</span>
            </button>
          </div>
          <img
            src={activePreviewUrl}
            alt={activePage.label}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full w-auto object-contain rounded-lg shadow-2xl border border-white/15"
          />
        </div>
      )}
    </div>
  );
};
