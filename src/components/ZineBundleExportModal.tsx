import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Archive,
  Check,
  CheckCircle2,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FolderArchive,
  HardDrive,
  Layers,
  Loader2,
  Palette,
  X,
} from 'lucide-react';
import { openGoogleDriveSaveModal } from './GoogleDriveSaveModal';
import type { ZineMetadata } from '../types';
import type { EditorialPresentation } from '../utils/editorialPresentation';
import {
  BrandAssetResolutionPreset,
  buildZineZipArchive,
  DEFAULT_ZINE_ZIP_OPTIONS,
  formatArchiveBytes,
  planZineArchiveBundle,
  triggerZineZipDownload,
  ZineZipBuildSummary,
  ZineZipBundleOptions,
  ZineZipProgress,
} from '../utils/zineZipBundler';
import { ARCHIVAL_EASE, TactileEditorialButton } from './EditorialPlateMotion';
import { triggerEditorialHaptic } from '../utils/editorialHaptics';
import { EditorialEmblemMark } from './TreatmentEmblemSystem';
import { MimiWordmark } from './MimiWordmark';

interface ZineBundleExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
  presentation?: Partial<EditorialPresentation> | null;
  canonicalUrl?: string;
}

const RESOLUTION_OPTIONS: {
  value: BrandAssetResolutionPreset;
  label: string;
  sublabel: string;
}[] = [
  { value: 2048, label: '2048px', sublabel: 'Standard Hi-Res' },
  { value: 2400, label: '2400px', sublabel: 'Archival Press' },
  { value: 3200, label: '3200px', sublabel: 'Exhibition Print' },
];

export const ZineBundleExportModal: React.FC<ZineBundleExportModalProps> = ({
  isOpen,
  onClose,
  zine,
  presentation,
  canonicalUrl,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [options, setOptions] = useState<ZineZipBundleOptions>(() => ({
    ...DEFAULT_ZINE_ZIP_OPTIONS,
    canonicalUrl,
    presentation,
  }));
  const [isBundling, setIsBundling] = useState(false);
  const [progress, setProgress] = useState<ZineZipProgress | null>(null);
  const [receipt, setReceipt] = useState<ZineZipBuildSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setOptions((prev) => ({
        ...prev,
        canonicalUrl,
        presentation,
      }));
      setReceipt(null);
      setErrorMsg(null);
      setProgress(null);
    }
  }, [isOpen, canonicalUrl, presentation]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBundling) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBundling, onClose]);

  const plan = useMemo(
    () => planZineArchiveBundle(zine, options),
    [zine, options]
  );

  const plateThumbnails = useMemo(() => {
    const thumbs: { label: string; url: string }[] = [];
    const cover = zine.coverImageUrl || zine.content?.coverMediaUrl;
    if (cover) thumbs.push({ label: 'Cover', url: cover });
    (zine.content?.pages || []).forEach((p, idx) => {
      if (p.originalMediaUrl) {
        thumbs.push({ label: `P${String(idx + 1).padStart(2, '0')}`, url: p.originalMediaUrl });
      }
    });
    return thumbs.slice(0, 6);
  }, [zine]);

  const hapticsEnabled = presentation?.hapticsEnabled ?? true;

  const toggleOption = (
    key: 'includePlates' | 'includeBrandIdentity' | 'includeHighResBrandPngs' | 'includeEditorialArchive'
  ) => {
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
    setReceipt(null);
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const canBuild =
    options.includePlates || options.includeBrandIdentity || options.includeEditorialArchive;

  const handleCompileAndDownload = async () => {
    if (!canBuild || isBundling) return;
    setIsBundling(true);
    setErrorMsg(null);
    setReceipt(null);
    setProgress({ percent: 5, stage: 'Preparing archival bundle…' });
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });

    try {
      const result = await buildZineZipArchive(zine, options, (p) => setProgress(p));
      triggerZineZipDownload(result);
      setReceipt(result.summary);
      triggerEditorialHaptic('export_complete', { enabled: hapticsEnabled });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to compile ZIP archive.');
      triggerEditorialHaptic('boundary_resist', { enabled: hapticsEnabled });
    } finally {
      setIsBundling(false);
    }
  };

  const handleCompileAndSaveToDrive = async () => {
    if (!canBuild || isBundling) return;
    setIsBundling(true);
    setErrorMsg(null);
    setReceipt(null);
    setProgress({ percent: 5, stage: 'Preparing archival ZIP for Google Drive…' });
    triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });

    try {
      const result = await buildZineZipArchive(zine, options, (p) => setProgress(p));
      if (!result.blob) {
        throw new Error('Could not generate ZIP blob for Google Drive upload.');
      }
      setReceipt(result.summary);
      triggerEditorialHaptic('export_complete', { enabled: hapticsEnabled });
      openGoogleDriveSaveModal({
        title: 'Save Zine Archive ZIP to Google Drive',
        description: `Upload "${result.fileName}" (${result.summary.totalFiles} files · ${formatArchiveBytes(
          result.summary.totalBytes
        )}) to Google Drive.`,
        defaultSubfolderPath: ['Mimi Archive', 'Zine Bundles'],
        files: [
          {
            name: result.fileName,
            mimeType: 'application/zip',
            content: result.blob,
            byteSizeHint: result.summary.totalBytes,
            description: `Mimi archival zine bundle for ${zine.title}`,
          },
        ],
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to compile ZIP archive for Google Drive.');
      triggerEditorialHaptic('boundary_resist', { enabled: hapticsEnabled });
    } finally {
      setIsBundling(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="zine-zip-bundle-modal-title"
          data-testid="zine-zip-bundle-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: ARCHIVAL_EASE }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isBundling) onClose();
          }}
        >
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 14, scale: 0.99 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.992 }
            }
            transition={{ duration: prefersReducedMotion ? 0.12 : 0.28, ease: ARCHIVAL_EASE }}
            className="w-full max-w-4xl max-h-[90vh] flex flex-col border border-nous-border bg-nous-base text-nous-text shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 px-5 sm:px-7 py-4 sm:py-5 border-b border-nous-border bg-nous-surface">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-emerald-400">
                  <FolderArchive size={12} className="shrink-0" />
                  <span>Archival ZIP Bundle Compiler</span>
                </div>
                <h2
                  id="zine-zip-bundle-modal-title"
                  className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight truncate"
                >
                  {zine.title || 'Untitled Monograph'}
                </h2>
                <p className="font-sans text-xs text-nous-subtle">
                  Package current reading plates, high-resolution brand identity vectors &amp; PNGs, and archival print editions into one ZIP archive.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={isBundling}
                aria-label="Close ZIP archive export modal"
                className="p-2 border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text transition-colors cursor-pointer disabled:opacity-40 shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-nous-border">
              {/* Left Column: Package Configuration & Brand Identity Preview */}
              <div className="lg:col-span-7 p-5 sm:p-6 space-y-5">
                <div className="space-y-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                    Bundle Contents
                  </div>

                  {/* Option 1: Zine Plates */}
                  <button
                    type="button"
                    data-testid="zip-toggle-plates"
                    onClick={() => toggleOption('includePlates')}
                    className={`w-full text-left p-3.5 border transition-colors cursor-pointer flex items-start gap-3 ${
                      options.includePlates
                        ? 'border-nous-text bg-nous-surface'
                        : 'border-nous-border bg-nous-base opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-4 h-4 border flex items-center justify-center shrink-0 ${
                        options.includePlates
                          ? 'border-nous-text bg-nous-text text-nous-base'
                          : 'border-nous-border'
                      }`}
                    >
                      {options.includePlates && <Check size={11} />}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans text-xs font-semibold text-nous-text flex items-center gap-1.5">
                          <FileImage size={13} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" />
                          <span>Current Zine Plates &amp; Curatorial Index</span>
                        </span>
                        <span className="font-mono text-[10px] text-nous-subtle tabular-nums shrink-0">
                          {plan.platesWithImages} images · {plan.plateCount} spreads
                        </span>
                      </div>
                      <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                        Original high-res cover &amp; plate imagery alongside structured captions, prompts, and spread metadata (<code className="font-mono text-[10px]">plates/</code>).
                      </p>
                      {plateThumbnails.length > 0 && options.includePlates && (
                        <div className="flex items-center gap-1.5 pt-1.5 overflow-x-auto">
                          {plateThumbnails.map((thumb, idx) => (
                            <div
                              key={`${thumb.label}-${idx}`}
                              className="relative w-11 h-14 border border-nous-border bg-nous-base overflow-hidden shrink-0"
                            >
                              <img
                                src={thumb.url}
                                alt={thumb.label}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-0 inset-x-0 bg-black/65 text-white font-mono text-[8px] text-center py-0.5 tabular-nums">
                                {thumb.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  {/* Option 2: High-Res Brand Identity Assets */}
                  <div
                    className={`border transition-colors ${
                      options.includeBrandIdentity
                        ? 'border-nous-text bg-nous-surface'
                        : 'border-nous-border bg-nous-base opacity-70'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid="zip-toggle-brand"
                      onClick={() => toggleOption('includeBrandIdentity')}
                      className="w-full text-left p-3.5 cursor-pointer flex items-start gap-3"
                    >
                      <div
                        className={`mt-0.5 w-4 h-4 border flex items-center justify-center shrink-0 ${
                          options.includeBrandIdentity
                            ? 'border-nous-text bg-nous-text text-nous-base'
                            : 'border-nous-border'
                        }`}
                      >
                        {options.includeBrandIdentity && <Check size={11} />}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-xs font-semibold text-nous-text flex items-center gap-1.5">
                            <Palette size={13} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" />
                            <span>High-Res Brand Identity Pack</span>
                          </span>
                          <span className="font-mono text-[10px] text-nous-subtle tabular-nums shrink-0">
                            {plan.brandAssetCount} files
                          </span>
                        </div>
                        <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                          Vector SVGs &amp; high-res PNGs of the Mimi::you wordmark (ink &amp; white), active house emblem ({plan.brand.emblemTitle}), Brand Specimen Card, palette JSON, and typography CSS tokens.
                        </p>
                      </div>
                    </button>

                    {options.includeBrandIdentity && (
                      <div className="px-3.5 pb-3.5 pt-2 border-t border-nous-border/70 space-y-3">
                        {/* Visual Brand Identity Preview Strip */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center bg-nous-base border border-nous-border p-3">
                          <div className="sm:col-span-5 flex items-center gap-3 min-w-0">
                            <div className="px-2.5 py-2 border border-nous-border bg-[#FAF8F5] text-[#0E0D0D] shrink-0">
                              <MimiWordmark height={22} variant="ink" />
                            </div>
                            <div className="w-10 h-10 border border-nous-border bg-[#FAF8F5] flex items-center justify-center shrink-0">
                              <EditorialEmblemMark
                                symbolKey={plan.brand.emblemKey}
                                brandAssetUrl={plan.brand.brandAssetUrl}
                                accentHex={plan.brand.accentHex}
                                size={24}
                              />
                            </div>
                          </div>
                          <div className="sm:col-span-7 flex flex-wrap items-center justify-between gap-2 min-w-0">
                            <div className="flex items-center gap-1.5">
                              {[plan.brand.primaryHex, plan.brand.accentHex, plan.brand.paperHex].map(
                                (hex, idx) => (
                                  <span
                                    key={`${hex}-${idx}`}
                                    title={hex}
                                    style={{ backgroundColor: hex }}
                                    className="w-5 h-5 border border-nous-border inline-block shrink-0"
                                  />
                                )
                              )}
                            </div>
                            <div className="font-mono text-[9.5px] uppercase tracking-wider text-nous-subtle tabular-nums">
                              {plan.brand.opticalScalePct}% Optical · {plan.brand.inlineMarginPx}×{plan.brand.blockMarginPx}px Margin
                            </div>
                          </div>
                        </div>

                        {/* PNG Resolution Selector */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle cursor-pointer">
                            <input
                              type="checkbox"
                              checked={options.includeHighResBrandPngs}
                              onChange={() => toggleOption('includeHighResBrandPngs')}
                              className="accent-[#109E6C] cursor-pointer"
                            />
                            <span>Include Rasterized Hi-Res PNGs</span>
                          </label>

                          {options.includeHighResBrandPngs && (
                            <div
                              role="group"
                              aria-label="Brand Asset PNG Resolution"
                              className="inline-flex border border-nous-border bg-nous-base"
                            >
                              {RESOLUTION_OPTIONS.map((res) => {
                                const active = options.brandPngWidth === res.value;
                                return (
                                  <button
                                    key={res.value}
                                    type="button"
                                    title={res.sublabel}
                                    data-testid={`zip-res-${res.value}`}
                                    onClick={() => {
                                      triggerEditorialHaptic('ui_detent', { enabled: hapticsEnabled });
                                      setReceipt(null);
                                      setOptions((prev) => ({
                                        ...prev,
                                        brandPngWidth: res.value,
                                      }));
                                    }}
                                    className={`px-2.5 py-1 font-mono text-[10px] tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                                      active
                                        ? 'bg-nous-text text-nous-base font-semibold'
                                        : 'text-nous-subtle hover:text-nous-text'
                                    }`}
                                  >
                                    {res.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Option 3: Editorial Print & Archival Files */}
                  <button
                    type="button"
                    data-testid="zip-toggle-archive"
                    onClick={() => toggleOption('includeEditorialArchive')}
                    className={`w-full text-left p-3.5 border transition-colors cursor-pointer flex items-start gap-3 ${
                      options.includeEditorialArchive
                        ? 'border-nous-text bg-nous-surface'
                        : 'border-nous-border bg-nous-base opacity-70 hover:opacity-100'
                    }`}
                  >
                    <div
                      className={`mt-0.5 w-4 h-4 border flex items-center justify-center shrink-0 ${
                        options.includeEditorialArchive
                          ? 'border-nous-text bg-nous-text text-nous-base'
                          : 'border-nous-border'
                      }`}
                    >
                      {options.includeEditorialArchive && <Check size={11} />}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans text-xs font-semibold text-nous-text flex items-center gap-1.5">
                          <FileText size={13} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" />
                          <span>Archival Edition Files &amp; Printable A4 Monograph</span>
                        </span>
                        <span className="font-mono text-[10px] text-nous-subtle tabular-nums shrink-0">
                          {plan.archiveFileCount} files
                        </span>
                      </div>
                      <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                        Self-contained <code className="font-mono text-[10px]">monograph-a4.html</code>, sanitized <code className="font-mono text-[10px]">edition.mimi.json</code> manifest, Markdown transcript, and Colophon README.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Right Column: Live ZIP Manifest Tree */}
              <div className="lg:col-span-5 p-5 sm:p-6 bg-nous-surface/50 flex flex-col justify-between gap-4">
                <div className="space-y-3 min-h-0 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle flex items-center gap-1.5">
                      <Layers size={11} />
                      <span>Archive Manifest</span>
                    </span>
                    <span className="font-mono text-[10px] text-nous-text font-semibold tabular-nums">
                      {plan.entries.length} files
                    </span>
                  </div>

                  <div className="font-mono text-[10.5px] text-nous-text border border-nous-border bg-nous-base px-3 py-2 truncate">
                    {plan.archiveFileName}
                  </div>

                  <div
                    data-testid="zip-manifest-tree"
                    className="flex-1 max-h-[310px] overflow-y-auto border border-nous-border bg-nous-base divide-y divide-nous-border/60"
                  >
                    {plan.entries.map((entry) => (
                      <div
                        key={entry.path}
                        className="px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[10px] text-nous-text truncate">
                            {entry.path}
                          </div>
                          <div className="font-sans text-[10px] text-nous-subtle truncate">
                            {entry.label}
                            {entry.resolution ? ` · ${entry.resolution}` : ''}
                          </div>
                        </div>
                        <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 border border-nous-border text-nous-subtle shrink-0">
                          {entry.format}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Progress / Receipt / Error */}
                <div className="space-y-2.5">
                  {progress && isBundling && (
                    <div className="border border-nous-border bg-nous-base p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-nous-text">
                        <span className="truncate">{progress.stage}</span>
                        <span className="tabular-nums shrink-0">{progress.percent}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-nous-border/50 overflow-hidden">
                        <div
                          className="h-full bg-[#109E6C] transition-all duration-150"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      {progress.currentFile && (
                        <div className="font-mono text-[9.5px] text-nous-subtle truncate">
                          {progress.currentFile}
                        </div>
                      )}
                    </div>
                  )}

                  {receipt && !isBundling && (
                    <div
                      data-testid="zip-export-receipt"
                      className="border border-[#109E6C] bg-[#109E6C]/10 p-3 space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 font-semibold">
                        <CheckCircle2 size={13} className="shrink-0" />
                        <span>ZIP Archive Downloaded</span>
                      </div>
                      <div className="font-mono text-[10.5px] text-nous-text tabular-nums">
                        {receipt.totalFiles} files · {formatArchiveBytes(receipt.totalBytes)} ({receipt.includedPlates} plates · {receipt.includedBrandAssets} brand assets)
                      </div>
                      {receipt.skippedAssets.length > 0 && (
                        <div className="font-sans text-[10.5px] text-nous-subtle">
                          {receipt.skippedAssets.length} remote asset(s) referenced in{' '}
                          <code className="font-mono">plates-index.json</code> due to cross-origin restrictions.
                        </div>
                      )}
                    </div>
                  )}

                  {errorMsg && (
                    <div className="border border-red-500/50 bg-red-500/10 p-3 font-sans text-xs text-red-700 dark:text-red-300">
                      {errorMsg}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-4 border-t border-nous-border bg-nous-surface">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle flex items-center gap-2">
                <Archive size={12} className="shrink-0" />
                <span className="tabular-nums">
                  {plan.entries.length} scheduled files · DEFLATE ZIP
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isBundling}
                  className="px-4 py-2 border border-nous-border text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={!canBuild || isBundling}
                  data-testid="zip-save-drive-submit-btn"
                  onClick={handleCompileAndSaveToDrive}
                  className="px-4 py-2 border border-[#109E6C]/50 bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300 hover:bg-[#109E6C]/20 font-mono text-[10px] uppercase tracking-[0.16em] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  <HardDrive size={13} className="shrink-0" />
                  <span>Save to Drive</span>
                </button>
                <TactileEditorialButton
                  type="button"
                  hapticCue="ui_detent"
                  hapticsEnabled={hapticsEnabled}
                  disabled={!canBuild || isBundling}
                  data-testid="zip-download-submit-btn"
                  onClick={handleCompileAndDownload}
                  className="px-5 py-2 bg-nous-text text-nous-base hover:bg-[#0D7A53] hover:text-white font-mono text-[10px] uppercase tracking-[0.18em] font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  {isBundling ? (
                    <>
                      <Loader2 size={13} className="animate-spin shrink-0" />
                      <span>Bundling…</span>
                    </>
                  ) : (
                    <>
                      <Download size={13} className="shrink-0" />
                      <span>{receipt ? 'Download Archive Again' : 'Export ZIP Archive'}</span>
                    </>
                  )}
                </TactileEditorialButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ZineBundleExportModal;
