import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import {
  closePngExportSheet,
  copyPngAssetToClipboard,
  detectPwaDistributionCapabilities,
  ExportOrientation,
  ExportPaperSize,
  formatByteSize,
  PngDistributionRequest,
  resolveExportDimensions,
  sharePngAssetsViaWebShare,
  subscribePngExportSheet,
  triggerPngBlobDownload,
  updateActivePngExportRequest,
} from '../utils/pngExportEngine';

export const PngExportSheet: React.FC = () => {
  const [request, setRequest] = useState<PngDistributionRequest | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedPaperSize, setSelectedPaperSize] = useState<ExportPaperSize>('a4');
  const [selectedOrientation, setSelectedOrientation] = useState<ExportOrientation>('portrait');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);

  const caps = useMemo(() => detectPwaDistributionCapabilities(), []);

  useEffect(() => {
    return subscribePngExportSheet((next) => {
      setRequest(next);
      setActiveIndex(0);
      setStatusMessage(null);
      setGenerationError(null);
      setCopiedId(null);
      setIsGenerating(false);
      if (next?.layoutConfig) {
        setSelectedPaperSize(next.layoutConfig.paperSize || 'a4');
        setSelectedOrientation(next.layoutConfig.orientation || 'portrait');
      } else {
        setSelectedPaperSize('a4');
        setSelectedOrientation('portrait');
      }
    });
  }, []);

  // Build stable object URLs for crisp <img> previews (enables iOS/PWA long-press Save to Photos)
  const previewUrls = useMemo(() => {
    if (!request || request.assets.length === 0 || typeof URL === 'undefined') return [] as string[];
    return request.assets.map((asset) => URL.createObjectURL(asset.blob));
  }, [request]);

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
      if (e.key === 'Escape' && !isGenerating) closePngExportSheet();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, isGenerating]);

  if (!request) return null;

  const hasAssets = request.assets.length > 0;
  const canConfigure = Boolean(request.generateAssets);
  if (!hasAssets && !canConfigure) return null;

  const formatMode = request.formatMode || 'plate-a4';
  const showPaperSizeControl = request.supportsPaperSize ?? formatMode !== '9:16';
  const showOrientationControl = request.supportsOrientation ?? true;
  const resolvedSpec = resolveExportDimensions({
    format: formatMode,
    paperSize: selectedPaperSize,
    orientation: selectedOrientation,
  });

  const isConfigChanged = Boolean(
    hasAssets &&
      request.layoutConfig &&
      ((showPaperSizeControl && request.layoutConfig.paperSize !== selectedPaperSize) ||
        (showOrientationControl && request.layoutConfig.orientation !== selectedOrientation))
  );

  const safeIndex = hasAssets ? Math.min(activeIndex, request.assets.length - 1) : 0;
  const activeAsset = hasAssets ? request.assets[safeIndex] : null;
  const activePreviewUrl = hasAssets ? previewUrls[safeIndex] : null;
  const isBatch = request.assets.length > 1;
  const expectedCount = request.expectedCount ?? (request.assets.length || 1);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
  };

  const handleGenerateAssets = async () => {
    if (!request.generateAssets || isGenerating) return;
    setIsGenerating(true);
    setGenerationError(null);
    setStatusMessage(null);
    try {
      const generated = await request.generateAssets({
        paperSize: selectedPaperSize,
        orientation: selectedOrientation,
      });
      if (!generated.length) {
        setGenerationError('No PNG plates could be rendered for this layout.');
        return;
      }
      updateActivePngExportRequest((current) => ({
        ...current,
        assets: generated,
        layoutConfig: {
          paperSize: selectedPaperSize,
          orientation: selectedOrientation,
        },
        subtitle:
          generated.length === 1
            ? `${resolvedSpec.pageSizeLabel} (${generated[0].width} × ${generated[0].height} PNG)`
            : `${resolvedSpec.pageSizeLabel} (${generated.length} × ${generated[0].width} × ${generated[0].height} PNG)`,
      }));
      setActiveIndex(0);
      flashStatus(
        generated.length === 1
          ? `Rendered ${generated[0].width} × ${generated[0].height} PNG (${resolvedSpec.pageSizeLabel}).`
          : `Rendered ${generated.length} PNG plates (${resolvedSpec.pageSizeLabel}).`
      );
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Unable to render archival PNG assets.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadActive = () => {
    if (!activeAsset) return;
    const ok = triggerPngBlobDownload(activeAsset.blob, activeAsset.filename);
    flashStatus(
      ok
        ? `Saved ${activeAsset.filename} (${formatByteSize(activeAsset.byteSize)}).`
        : 'Long-press the preview image above to save it directly.'
    );
  };

  const handleDownloadAll = async () => {
    if (isDownloadingAll || !hasAssets) return;
    setIsDownloadingAll(true);
    let count = 0;
    try {
      for (const asset of request.assets) {
        if (triggerPngBlobDownload(asset.blob, asset.filename)) {
          count += 1;
        }
        await new Promise((r) => setTimeout(r, 220));
      }
      flashStatus(`Triggered downloads for ${count} of ${request.assets.length} PNG files.`);
    } finally {
      setIsDownloadingAll(false);
    }
  };

  const handleShare = async (shareAll: boolean) => {
    if (isSharing || !activeAsset) return;
    setIsSharing(true);
    try {
      const targetAssets = shareAll ? request.assets : [activeAsset];
      const result = await sharePngAssetsViaWebShare(targetAssets, {
        title: request.title,
        text: request.shareText || request.subtitle || request.title,
      });
      if (result.ok) {
        flashStatus(
          targetAssets.length > 1
            ? `Shared ${targetAssets.length} PNG plates via native share sheet.`
            : `Shared ${activeAsset.filename}.`
        );
      } else if (!result.cancelled) {
        flashStatus(
          result.reason || 'Native sharing unavailable — use Download PNG or long-press the image.'
        );
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyActive = async () => {
    if (!activeAsset) return;
    const res = await copyPngAssetToClipboard(activeAsset);
    if (res.ok) {
      setCopiedId(activeAsset.id);
      flashStatus(`Copied ${activeAsset.filename} to clipboard as PNG.`);
      setTimeout(() => setCopiedId((prev) => (prev === activeAsset.id ? null : prev)), 2200);
    } else {
      flashStatus(res.reason || 'Clipboard copy unavailable — use Download PNG.');
    }
  };

  const renderLayoutControls = (compactMode: boolean) => (
    <div
      data-testid="png-export-layout-controls"
      className={
        compactMode
          ? 'rounded-2xl border border-nous-border bg-nous-panel/70 p-3 flex flex-wrap items-center justify-between gap-2.5'
          : `grid grid-cols-1 ${showPaperSizeControl && showOrientationControl ? 'sm:grid-cols-2' : ''} gap-3`
      }
    >
      {showPaperSizeControl && (
        <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
            Paper Size
          </span>
          <div
            role="group"
            aria-label="PNG paper size"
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
                  data-testid={`png-paper-size-${opt.id}`}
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
                    <span
                      className={`ml-1.5 text-[9px] ${active ? 'text-white/85' : 'opacity-70'}`}
                    >
                      {opt.detail}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showOrientationControl && (
        <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
            Orientation
          </span>
          <div
            role="group"
            aria-label="PNG export orientation"
            className="inline-flex items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-surface"
          >
            {(
              [
                {
                  id: 'portrait',
                  label: formatMode === '9:16' ? 'Portrait (9:16)' : 'Portrait',
                  Icon: RectangleVertical,
                },
                {
                  id: 'landscape',
                  label: formatMode === '9:16' ? 'Landscape (16:9)' : 'Landscape',
                  Icon: RectangleHorizontal,
                },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = selectedOrientation === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`png-orientation-${id}`}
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
      )}

      {compactMode && isConfigChanged && (
        <button
          type="button"
          data-testid="png-export-regenerate-btn"
          disabled={isGenerating}
          onClick={() => void handleGenerateAssets()}
          className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          <span>{isGenerating ? 'RENDERING...' : 'REGENERATE PNG'}</span>
        </button>
      )}
    </div>
  );

  const schematicAspectClass =
    formatMode === '9:16'
      ? selectedOrientation === 'landscape'
        ? 'w-64 aspect-[16/9]'
        : 'w-32 aspect-[9/16]'
      : selectedPaperSize === 'letter'
      ? selectedOrientation === 'landscape'
        ? 'w-56 aspect-[11/8.5]'
        : 'w-40 aspect-[8.5/11]'
      : selectedOrientation === 'landscape'
      ? 'w-60 aspect-[297/210]'
      : 'w-40 aspect-[210/297]';

  return (
    <div
      data-testid="png-export-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="PNG Export and Distribution"
      className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isGenerating) closePngExportSheet();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-nous-surface text-nous-text border border-nous-border rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-nous-border bg-nous-panel flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] font-bold">
              <ImageIcon size={12} className="shrink-0" />
              <span>{hasAssets ? 'ARCHIVAL PNG DISTRIBUTION' : 'ARCHIVAL PNG SETUP'}</span>
              <span className="text-nous-subtle">·</span>
              <span>
                {hasAssets
                  ? isBatch
                    ? `${request.assets.length} PLATES READY`
                    : 'PNG VERIFIED'
                  : expectedCount > 1
                  ? `${expectedCount} PLATES`
                  : 'CONFIGURE LAYOUT'}
              </span>
            </div>
            <h3 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug truncate mt-0.5">
              {request.title}
            </h3>
            {request.subtitle && (
              <p className="font-mono text-[10px] text-nous-subtle truncate mt-0.5">
                {request.subtitle}
              </p>
            )}
          </div>

          <button
            type="button"
            data-testid="png-export-close-btn"
            disabled={isGenerating}
            onClick={closePngExportSheet}
            aria-label="Close PNG export sheet"
            className="p-2 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!hasAssets ? (
            /* PRE-GENERATION CONFIGURATION STAGE */
            <>
              <div className="rounded-2xl border border-nous-border bg-nous-panel/70 p-4 sm:p-5 space-y-4">
                {renderLayoutControls(false)}

                {/* Proportional Visual Plate Schematic */}
                <div className="w-full flex flex-col items-center justify-center gap-3 bg-[#EAE5DC]/40 dark:bg-black/30 rounded-xl p-5 border border-nous-border/60">
                  <div
                    data-testid="png-layout-schematic"
                    className={`${schematicAspectClass} max-w-full bg-white text-[#141413] border border-[#D8D3CA] rounded-sm shadow-sm p-3 flex flex-col justify-between transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-1 font-mono text-[7px] uppercase tracking-widest text-[#6E6A63]">
                      <span>MIMI::YOU</span>
                      <span className="text-[#0D7A53] font-semibold">
                        {formatMode === '9:16'
                          ? selectedOrientation === 'landscape'
                            ? '16:9'
                            : '9:16'
                          : selectedPaperSize === 'letter'
                          ? 'LETTER'
                          : 'A4'}
                      </span>
                    </div>

                    {selectedOrientation === 'landscape' ? (
                      <div className="flex-1 grid grid-cols-12 gap-2.5 py-2 items-stretch">
                        <div className="col-span-7 rounded-[2px] bg-[#141413]/90" />
                        <div className="col-span-5 flex flex-col justify-center gap-1.5">
                          <div className="h-1.5 w-10 bg-[#109E6C]/70" />
                          <div className="h-2.5 w-full bg-[#141413]/80" />
                          <div className="border-l-2 border-[#109E6C] pl-1.5 space-y-1 mt-1">
                            <div className="h-1 w-full bg-[#6E6A63]/45" />
                            <div className="h-1 w-4/5 bg-[#6E6A63]/45" />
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
                      <span className="text-[#0D7A53]">PNG</span>
                    </div>
                  </div>

                  {/* Live Spec Summary */}
                  <div
                    data-testid="png-config-spec-summary"
                    className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                  >
                    <span className="text-nous-text font-semibold">
                      {resolvedSpec.pageSizeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {resolvedSpec.width} × {resolvedSpec.height} px
                    </span>
                    {expectedCount > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{expectedCount} Plates</span>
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
                data-testid="png-export-generate-btn"
                disabled={isGenerating}
                onClick={() => void handleGenerateAssets()}
                className="w-full py-3.5 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>RENDERING {resolvedSpec.formatTag} PNG...</span>
                  </>
                ) : (
                  <>
                    <ImageIcon size={14} />
                    <span>
                      {expectedCount > 1
                        ? `GENERATE ${expectedCount} ARCHIVAL PNGs`
                        : 'GENERATE ARCHIVAL PNG'}
                    </span>
                  </>
                )}
              </button>
            </>
          ) : (
            /* GENERATED PNG PREVIEW & DISTRIBUTION STAGE */
            activeAsset && (
              <>
                {canConfigure && (showPaperSizeControl || showOrientationControl) && renderLayoutControls(true)}

                {generationError && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 font-mono text-[10px] flex items-center gap-2"
                  >
                    <AlertCircle size={13} className="shrink-0" />
                    <span>{generationError}</span>
                  </div>
                )}

                {/* Preview Stage */}
                <div className="rounded-2xl border border-nous-border bg-nous-panel/70 p-3 sm:p-4 flex flex-col items-center justify-center gap-3">
                  {activePreviewUrl && (
                    <div className="w-full flex items-center justify-center bg-[#EAE5DC]/40 dark:bg-black/30 rounded-xl p-2 sm:p-3 overflow-hidden">
                      <img
                        data-testid="png-export-preview-img"
                        src={activePreviewUrl}
                        alt={activeAsset.label}
                        className="max-h-[40vh] w-auto max-w-full object-contain rounded-lg shadow-md border border-nous-border"
                      />
                    </div>
                  )}

                  {/* Verified Format & Dimensions Bar */}
                  <div
                    data-testid="png-export-meta"
                    className="w-full flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-[#109E6C]/15 text-[#0D7A53] font-bold uppercase tracking-wider">
                        PNG{activeAsset.formatTag ? ` · ${activeAsset.formatTag}` : ''}
                      </span>
                      <span>
                        {activeAsset.width} × {activeAsset.height} px
                      </span>
                      <span>·</span>
                      <span>{formatByteSize(activeAsset.byteSize)}</span>
                    </div>
                    <span className="truncate max-w-full text-[9.5px] opacity-80" title={activeAsset.filename}>
                      {activeAsset.filename}
                    </span>
                  </div>
                </div>

                {/* Multi-Plate Selector Strip */}
                {isBatch && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                      <span className="flex items-center gap-1.5">
                        <Layers size={11} />
                        SELECT PLATE ({safeIndex + 1} / {request.assets.length})
                      </span>
                      <span>{activeAsset.label}</span>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {request.assets.map((asset, idx) => (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          className={`shrink-0 flex items-center gap-2 p-1.5 pr-3 rounded-xl border transition-all cursor-pointer ${
                            idx === safeIndex
                              ? 'border-[#109E6C] bg-[#109E6C]/10 text-nous-text'
                              : 'border-nous-border bg-nous-panel text-nous-subtle hover:border-nous-text'
                          }`}
                        >
                          <img
                            src={previewUrls[idx]}
                            alt={asset.label}
                            className={`${
                              asset.width > asset.height ? 'w-12 h-9' : 'w-9 h-11'
                            } object-cover rounded-md border border-nous-border shrink-0`}
                          />
                          <div className="text-left">
                            <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider">
                              P{String(idx + 1).padStart(2, '0')}
                            </div>
                            <div className="font-mono text-[8.5px] opacity-75">
                              {formatByteSize(asset.byteSize)}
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
                    data-testid="png-export-status"
                    className="px-3.5 py-2.5 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#34D399] font-mono text-[10px] tracking-wide flex items-center gap-2"
                  >
                    <Check size={13} className="shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {/* Primary Distribution Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {caps.canShareFiles && (
                    <button
                      type="button"
                      data-testid="png-export-share-btn"
                      disabled={isSharing}
                      onClick={() => handleShare(isBatch)}
                      className="w-full py-3 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Share2 size={14} />
                      <span>
                        {isSharing
                          ? 'OPENING SHARE SHEET...'
                          : isBatch
                          ? `SHARE / SAVE ALL (${request.assets.length} PNGs)`
                          : 'SHARE / SAVE TO PHOTOS'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="png-export-download-btn"
                    onClick={handleDownloadActive}
                    className={`w-full py-3 px-4 rounded-full font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-opacity cursor-pointer ${
                      caps.canShareFiles
                        ? 'border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
                        : 'bg-nous-text text-nous-base hover:opacity-90'
                    }`}
                  >
                    <Download size={14} />
                    <span>
                      {isBatch ? `DOWNLOAD P${String(safeIndex + 1).padStart(2, '0')} PNG` : 'DOWNLOAD PNG'}
                    </span>
                  </button>

                  {isBatch && (
                    <button
                      type="button"
                      data-testid="png-export-download-all-btn"
                      disabled={isDownloadingAll}
                      onClick={handleDownloadAll}
                      className="w-full py-2.5 px-4 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-50"
                    >
                      <Layers size={13} />
                      <span>
                        {isDownloadingAll
                          ? 'DOWNLOADING ALL...'
                          : `DOWNLOAD ALL (${request.assets.length} PNGs)`}
                      </span>
                    </button>
                  )}

                  {caps.canCopyPng && (
                    <button
                      type="button"
                      data-testid="png-export-copy-btn"
                      onClick={handleCopyActive}
                      className="w-full py-2.5 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {copiedId === activeAsset.id ? (
                        <Check size={13} className="text-[#109E6C]" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>{copiedId === activeAsset.id ? 'COPIED PNG' : 'COPY PNG TO CLIPBOARD'}</span>
                    </button>
                  )}

                  {isBatch && caps.canShareFiles && (
                    <button
                      type="button"
                      data-testid="png-export-share-single-btn"
                      disabled={isSharing}
                      onClick={() => handleShare(false)}
                      className="w-full py-2.5 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Share2 size={13} />
                      <span>SHARE ONLY P{String(safeIndex + 1).padStart(2, '0')}</span>
                    </button>
                  )}
                </div>

                {/* Standalone PWA / iOS Save Note */}
                {(caps.isStandalonePwa || caps.isIOS || caps.isMobileOrTouch) && (
                  <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-nous-panel border border-nous-border text-nous-subtle font-sans text-[11.5px] leading-relaxed">
                    <Smartphone size={14} className="shrink-0 mt-0.5 text-[#0D7A53]" />
                    <span>
                      In installed PWA or mobile Safari, tap <strong>Share / Save to Photos</strong> to save directly to your camera roll, or press and hold the PNG plate above.
                    </span>
                  </div>
                )}
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
};
