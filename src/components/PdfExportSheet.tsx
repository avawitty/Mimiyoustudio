import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Download,
  Eye,
  EyeOff,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  Palette,
  Printer,
  RectangleHorizontal,
  RectangleVertical,
  RotateCcw,
  Save,
  Share2,
  SlidersHorizontal,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type { PocketItem } from '../types';
import { auth } from '../services/firebase';
import { getLocalPocket } from '../services/localArchive';
import { saveCompleteIssue } from '../services/workspaceRecords';
import { openGoogleDriveSaveModal } from './GoogleDriveSaveModal';
import { formatByteSize } from '../utils/pngExportEngine';
import {
  closePdfExportSheet,
  detectPdfShareCapabilities,
  PdfDistributionRequest,
  PdfTheme,
  sharePdfAssetViaWebShare,
  subscribePdfExportSheet,
  triggerPdfBlobDownload,
  updateActivePdfExportRequest,
} from '../utils/pdfExportEngine';
import {
  buildEditableManuscriptMarkdown,
  buildEditableMonographHtml,
  buildEditableMonographPackageZip,
  countMonographPages,
  DEFAULT_MONOGRAPH_PRINT_STYLE,
  EditableMonographDocument,
  extractEditableMonographDocument,
  MONOGRAPH_COLOR_PALETTES,
  MONOGRAPH_FONT_PAIRINGS,
  MonographMarginPreset,
  MonographOrientation,
  MonographPaperSize,
  MonographPrintStyleConfig,
  MonographTitleTransform,
  printMonographHtmlWithFonts,
  resolveMonographPageMetrics,
} from '../utils/monographPrintDialogue';
import { downloadTextAsset } from '../utils/zineQrCode';

type DialogueInspectorTab = 'layout' | 'type_color' | 'plates' | 'export';

function resolvePocketImageUrl(item: PocketItem): string | null {
  const candidate =
    item.content?.imageUrl ||
    item.content?.coverImageUrl ||
    item.content?.posterImageUrl ||
    item.content?.platePreviews?.[0]?.imageUrl ||
    null;
  return typeof candidate === 'string' && candidate.trim().length > 4 ? candidate : null;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export const PdfExportSheet: React.FC = () => {
  const [request, setRequest] = useState<PdfDistributionRequest | null>(null);
  const [activeTab, setActiveTab] = useState<DialogueInspectorTab>('layout');
  const [styleConfig, setStyleConfig] = useState<MonographPrintStyleConfig>(
    DEFAULT_MONOGRAPH_PRINT_STYLE
  );
  const [editableDoc, setEditableDoc] = useState<EditableMonographDocument | null>(null);
  const [hasDocEdits, setHasDocEdits] = useState(false);

  // Plate image swap UI state ('cover' or plate.id)
  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);
  const [expandedPlateId, setExpandedPlateId] = useState<string | null>(null);
  const [previewZoom, setPreviewZoom] = useState<'fit' | '75' | '100'>('fit');

  // Action states
  const [isPrinting, setIsPrinting] = useState(false);
  const [isPackagingZip, setIsPackagingZip] = useState(false);
  const [isSavingEdition, setIsSavingEdition] = useState(false);
  const [isCompilingBinary, setIsCompilingBinary] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const localSwapInputRef = useRef<HTMLInputElement | null>(null);
  const caps = useMemo(() => detectPdfShareCapabilities(), []);

  useEffect(() => {
    return subscribePdfExportSheet((next) => {
      setRequest(next);
      setStatusMessage(null);
      setErrorMessage(null);
      setSwapTargetId(null);
      setExpandedPlateId(null);
      setHasDocEdits(false);
      setIsCompilingBinary(false);

      if (next) {
        const doc = extractEditableMonographDocument(
          next.manifest,
          next.zine,
          next.title || next.asset?.title
        );
        setEditableDoc(doc);

        const initialPaletteId =
          next.pdfTheme === 'obsidian'
            ? 'obsidian_folio'
            : next.pdfTheme === 'parchment'
              ? 'warm_parchment'
              : 'archival_alabaster';
        const palette =
          MONOGRAPH_COLOR_PALETTES.find((p) => p.id === initialPaletteId) ||
          MONOGRAPH_COLOR_PALETTES[1];

        setStyleConfig({
          ...DEFAULT_MONOGRAPH_PRINT_STYLE,
          paperSize: next.paperSize === 'letter' ? 'letter' : 'a4',
          orientation: next.orientation === 'landscape' ? 'landscape' : 'portrait',
          paletteId: palette.id,
          paperHex: palette.paperHex,
          inkHex: palette.inkHex,
          accentHex: palette.accentHex,
          watermark: Boolean(next.watermark ?? next.asset?.watermarked ?? false),
        });
        setActiveTab('layout');
      } else {
        setEditableDoc(null);
      }
    });
  }, []);

  // Keyboard shortcut: Escape closes sheet
  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPrinting && !isCompilingBinary) {
        closePdfExportSheet();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, isPrinting, isCompilingBinary]);

  // Pocket visual library for plate / cover swapping (Trophy Case pinned items first)
  const pocketImageAssets = useMemo(() => {
    if (!request) return [];
    const uid = auth.currentUser?.uid || request.zine?.userId || 'ghost_user';
    const items = getLocalPocket(uid);
    return items
      .map((item) => ({
        id: item.id,
        label:
          item.content?.plateHeadline ||
          item.content?.zineTitle ||
          item.content?.fileName ||
          'Pocket Specimen',
        imageUrl: resolvePocketImageUrl(item),
        pinned: Boolean(item.pinned),
        showcaseOrder: item.showcaseOrder ?? 9999,
      }))
      .filter((entry): entry is typeof entry & { imageUrl: string } => Boolean(entry.imageUrl))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return a.showcaseOrder - b.showcaseOrder;
      })
      .slice(0, 36);
  }, [request]);

  const monographHtml = useMemo(() => {
    if (!editableDoc) return '';
    return buildEditableMonographHtml(editableDoc, styleConfig);
  }, [editableDoc, styleConfig]);

  const pageMetrics = useMemo(() => resolveMonographPageMetrics(styleConfig), [styleConfig]);
  const logicalPageCount = useMemo(
    () => (editableDoc ? countMonographPages(editableDoc, styleConfig) : 1),
    [editableDoc, styleConfig]
  );

  if (!request || !editableDoc) return null;

  const { asset } = request;

  const updateDoc = (updater: (prev: EditableMonographDocument) => EditableMonographDocument) => {
    setEditableDoc((prev) => (prev ? updater(prev) : prev));
    setHasDocEdits(true);
  };

  const applyImageSwap = (targetId: string, newUrl: string) => {
    updateDoc((prev) => {
      if (targetId === 'cover') {
        return { ...prev, coverImageUrl: newUrl };
      }
      return {
        ...prev,
        plates: prev.plates.map((p) => (p.id === targetId ? { ...p, imageUrl: newUrl } : p)),
      };
    });
    setSwapTargetId(null);
    setStatusMessage('Swapped plate artwork in live print preview.');
  };

  const handleLocalSwapFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = swapTargetId;
    e.target.value = '';
    if (!file || !target) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (dataUrl) {
        applyImageSwap(target, dataUrl);
      }
    } catch {
      setErrorMessage('Could not load local image file.');
    }
  };

  const handleMovePlate = (index: number, delta: -1 | 1) => {
    updateDoc((prev) => {
      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= prev.plates.length) return prev;
      const copy = [...prev.plates];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return { ...prev, plates: copy };
    });
  };

  const handleResetDocument = () => {
    setEditableDoc(
      extractEditableMonographDocument(
        request.manifest,
        request.zine,
        request.title || request.asset?.title
      )
    );
    setHasDocEdits(false);
    setStatusMessage('Restored original monograph copy and plates.');
  };

  const handlePrintVectorPdf = async () => {
    if (!monographHtml || isPrinting) return;
    setIsPrinting(true);
    setErrorMessage(null);
    try {
      const ok = await printMonographHtmlWithFonts(monographHtml);
      setStatusMessage(
        ok
          ? 'Opened native Print Dialogue with loaded web fonts & exact colors — choose "Save as PDF" for a selectable-text vector PDF.'
          : 'Unable to open browser Print Dialogue in this frame — download the Editable HTML monograph to print directly.'
      );
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDownloadEditableHtml = () => {
    downloadTextAsset(
      `${editableDoc.slug}-monograph.html`,
      monographHtml,
      'text/html;charset=utf-8'
    );
    setStatusMessage(
      `Downloaded ${editableDoc.slug}-monograph.html — open in any browser to print vector PDF or edit fonts/colors via CSS variables.`
    );
  };

  const handleDownloadEditablePackage = async () => {
    setIsPackagingZip(true);
    setErrorMessage(null);
    try {
      const pkg = await buildEditableMonographPackageZip(editableDoc, styleConfig);
      const url = URL.createObjectURL(pkg.zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = pkg.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatusMessage(
        `Exported ${pkg.filename} (Editable HTML monograph, Markdown manuscript, and design-tokens.json).`
      );
    } catch {
      setErrorMessage('Could not assemble editable monograph ZIP package.');
    } finally {
      setIsPackagingZip(false);
    }
  };

  const handleSaveToDrive = async () => {
    setErrorMessage(null);
    const md = buildEditableManuscriptMarkdown(editableDoc, styleConfig);
    const files: Array<{
      name: string;
      mimeType: string;
      content: Blob | string;
      description?: string;
    }> = [
      {
        name: `${editableDoc.slug}-monograph.html`,
        mimeType: 'text/html;charset=utf-8',
        content: monographHtml,
        description: `${editableDoc.title} — Editable Vector Monograph (HTML)`,
      },
      {
        name: `${editableDoc.slug}-manuscript.md`,
        mimeType: 'text/markdown;charset=utf-8',
        content: md,
        description: `${editableDoc.title} — Editable Manuscript (Markdown)`,
      },
    ];
    if (asset?.blob) {
      files.push({
        name: asset.filename,
        mimeType: 'application/pdf',
        content: asset.blob,
        description: `${editableDoc.title} — Compiled Binary PDF`,
      });
    }

    openGoogleDriveSaveModal({
      title: `Save Monograph — ${editableDoc.title}`,
      description: `Save your editable HTML monograph and Markdown manuscript${
        asset ? ' (plus compiled PDF)' : ''
      } to Google Drive.`,
      defaultSubfolderPath: ['Mimi Archive', 'Monographs', editableDoc.title.slice(0, 60)],
      files,
      onSaved: (res) => {
        setStatusMessage(
          `Saved ${res.uploadedFiles.length} monograph file${res.uploadedFiles.length === 1 ? '' : 's'} to Google Drive folder "${res.folderName}".`
        );
      },
    });
  };

  const handleSaveEditsBackToEdition = async () => {
    if (!request.zine || isSavingEdition) return;
    setIsSavingEdition(true);
    setErrorMessage(null);
    try {
      const existingPages = Array.isArray(request.zine.content?.pages)
        ? request.zine.content.pages
        : [];
      const updatedPages = editableDoc.plates
        .filter((p) => p.included)
        .map((p, idx) => {
          const match = existingPages[idx];
          return {
            ...(match || {
              layoutType: 'editorial-spread' as const,
              imagePrompt: p.headline,
            }),
            pageNumber: idx + 1,
            headline: p.headline,
            subhead: p.subhead,
            bodyCopy: p.bodyCopy,
            originalMediaUrl: p.imageUrl || match?.originalMediaUrl,
          };
        });

      const updatedZine = {
        ...request.zine,
        title: editableDoc.title,
        subtitle: editableDoc.subtitle || request.zine.subtitle,
        abstract: editableDoc.thesis || request.zine.abstract,
        coverImageUrl: editableDoc.coverImageUrl || request.zine.coverImageUrl,
        content: {
          ...request.zine.content,
          title: editableDoc.title,
          oracular_mirror: editableDoc.pullQuote || request.zine.content?.oracular_mirror,
          expanded_reflection: editableDoc.thesis || request.zine.content?.expanded_reflection,
          coverMediaUrl: editableDoc.coverImageUrl || request.zine.content?.coverMediaUrl,
          pages: updatedPages,
        },
      };

      await saveCompleteIssue(updatedZine);
      setHasDocEdits(false);
      setStatusMessage('Saved updated title, thesis, cover, and plate swaps back to your edition.');
    } catch {
      setErrorMessage('Could not save edits back to the edition.');
    } finally {
      setIsSavingEdition(false);
    }
  };

  const handleCompileBinaryPdf = async () => {
    if (!request.generatePdf || isCompilingBinary) return;
    setIsCompilingBinary(true);
    setErrorMessage(null);
    try {
      const mappedTheme: PdfTheme =
        styleConfig.paletteId === 'obsidian_folio'
          ? 'obsidian'
          : styleConfig.paletteId === 'warm_parchment'
            ? 'parchment'
            : 'alabaster';
      const compiled = await request.generatePdf({
        paperSize: styleConfig.paperSize === 'letter' ? 'letter' : 'a4',
        orientation: styleConfig.orientation,
        watermark: styleConfig.watermark,
        pdfTheme: mappedTheme,
        layoutPreset: 'monograph',
      });
      updateActivePdfExportRequest((current) => ({
        ...current,
        asset: compiled,
      }));
      triggerPdfBlobDownload(compiled.blob, compiled.filename);
      setStatusMessage(
        `Compiled & downloaded ${compiled.filename} (${compiled.pageCount} pages · ${formatByteSize(compiled.byteSize)}).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to compile binary PDF.'
      );
    } finally {
      setIsCompilingBinary(false);
    }
  };

  const handleShareBinaryPdf = async () => {
    if (!asset || isSharing) return;
    setIsSharing(true);
    try {
      const result = await sharePdfAssetViaWebShare(asset);
      if (result.ok) {
        setStatusMessage(`Shared ${asset.filename}.`);
      } else if (!result.cancelled) {
        setStatusMessage(result.reason || 'Native sharing unavailable in this browser.');
      }
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Monograph Print Dialogue"
      data-testid="pdf-export-sheet"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isPrinting && !isCompilingBinary) {
          closePdfExportSheet();
        }
      }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
    >
      {/* Hidden Local File Upload Input for Swapping Cover / Plate Artwork */}
      <input
        ref={localSwapInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleLocalSwapFile(e)}
      />

      <div className="w-full max-w-[1440px] h-[94vh] rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Print Dialogue Bar */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
              <span className="font-medium text-stone-800 dark:text-zinc-200">
                Monograph Print Dialogue
              </span>
              <span aria-hidden="true">·</span>
              <span>{pageMetrics.paperLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{pageMetrics.marginMm}mm margin</span>
              <span aria-hidden="true">·</span>
              <span>
                {logicalPageCount} {logicalPageCount === 1 ? 'page' : 'pages'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0D7A53] dark:text-emerald-400">Vector Text</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl text-stone-900 dark:text-zinc-50 truncate mt-0.5">
              {editableDoc.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="monograph-download-html-btn"
              onClick={handleDownloadEditableHtml}
              className="h-9 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 size={13} aria-hidden="true" />
              <span>Editable HTML</span>
            </button>

            <button
              type="button"
              data-testid="monograph-save-drive-btn"
              onClick={() => void handleSaveToDrive()}
              className="h-9 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-[#0D7A53] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <HardDrive size={13} aria-hidden="true" />
              <span>Save to Drive</span>
            </button>

            <button
              type="button"
              data-testid="monograph-print-vector-pdf-btn"
              onClick={() => void handlePrintVectorPdf()}
              disabled={isPrinting}
              className="h-9 px-4 rounded-lg bg-[#0D7A53] hover:bg-[#0B6847] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isPrinting ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Printer size={13} aria-hidden="true" />
              )}
              <span>Print / Save Vector PDF</span>
            </button>

            <button
              type="button"
              onClick={closePdfExportSheet}
              aria-label="Close Monograph Print Dialogue"
              className="w-9 h-9 rounded-lg border border-stone-200 dark:border-zinc-800 flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Feedback Banner */}
        {(statusMessage || errorMessage) && (
          <div
            role="status"
            className={`px-5 py-2 border-b text-xs flex items-center justify-between gap-4 shrink-0 ${
              errorMessage
                ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/60 text-stone-800 dark:text-zinc-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {errorMessage ? (
                <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
              ) : (
                <Check size={13} className="text-[#0D7A53] dark:text-emerald-400 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{errorMessage || statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setStatusMessage(null);
                setErrorMessage(null);
              }}
              className="underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Main 2-Pane Split: Live Vector Print Preview (Left) + Editing Rail (Right) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT PANE: Live Paginated Vector HTML Preview */}
          <section className="lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 bg-stone-200/70 dark:bg-zinc-950 border-b lg:border-b-0 lg:border-r border-stone-200 dark:border-zinc-800">
            <div className="px-4 py-2 border-b border-stone-200/80 dark:border-zinc-800 bg-stone-100/90 dark:bg-zinc-900/70 flex items-center justify-between gap-3 text-xs shrink-0">
              <span className="font-mono text-stone-500 dark:text-zinc-400 truncate">
                Live Print Preview — Exact Fonts, Colors & Pagination
              </span>
              <div className="flex items-center gap-1">
                {(
                  [
                    ['fit', 'Fit'],
                    ['75', '75%'],
                    ['100', '100%'],
                  ] as const
                ).map(([z, label]) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`h-7 px-2.5 rounded-md font-mono text-[11px] transition-colors cursor-pointer ${
                      previewZoom === z
                        ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                        : 'text-stone-600 dark:text-zinc-400 hover:bg-stone-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-h-[340px] relative overflow-hidden">
              <iframe
                title="Live Monograph Print Preview"
                data-testid="monograph-live-preview-iframe"
                srcDoc={monographHtml}
                className="w-full h-full border-0 bg-stone-200/60 dark:bg-zinc-950 transition-transform origin-top"
                style={
                  previewZoom === '75'
                    ? { width: '133.33%', height: '133.33%', transform: 'scale(0.75)' }
                    : undefined
                }
              />
            </div>
          </section>

          {/* RIGHT PANE: Print Dialogue Controls & Editable Layer */}
          <aside className="lg:col-span-5 xl:col-span-4 flex flex-col min-h-0 bg-white dark:bg-zinc-900">
            {/* Inspector Tabs */}
            <nav
              aria-label="Print Dialogue controls"
              className="grid grid-cols-4 border-b border-stone-200 dark:border-zinc-800 shrink-0"
            >
              {(
                [
                  ['layout', 'Layout', SlidersHorizontal],
                  ['type_color', 'Type & Color', Palette],
                  ['plates', 'Plates & Doc', Layers],
                  ['export', 'Export', Download],
                ] as const
              ).map(([tabKey, label, Icon]) => {
                const active = activeTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    data-testid={`monograph-tab-${tabKey}`}
                    onClick={() => setActiveTab(tabKey)}
                    className={`h-11 px-2 text-xs font-medium border-b-2 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-stone-900 dark:border-zinc-100 text-stone-900 dark:text-zinc-50 bg-stone-50/70 dark:bg-zinc-800/50'
                        : 'border-transparent text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon size={13} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Scrollable Inspector Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* ==============================================================
                  TAB 1: LAYOUT & PAGE GEOMETRY
                 ============================================================== */}
              {activeTab === 'layout' && (
                <>
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      Paper Size
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['a4', 'A4', '210×297 mm'],
                          ['letter', 'US Letter', '8.5×11 in'],
                          ['booklet', 'Booklet', '5.5×8.5 in'],
                        ] as Array<[MonographPaperSize, string, string]>
                      ).map(([id, label, sub]) => {
                        const active = styleConfig.paperSize === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() =>
                              setStyleConfig((prev) => ({ ...prev, paperSize: id }))
                            }
                            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                                : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400'
                            }`}
                          >
                            <div className="text-xs font-medium">{label}</div>
                            <div
                              className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                                active
                                  ? 'text-stone-300 dark:text-zinc-700'
                                  : 'text-stone-500 dark:text-zinc-400'
                              }`}
                            >
                              {sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                        Orientation
                      </h3>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            ['portrait', 'Portrait', RectangleVertical],
                            ['landscape', 'Landscape', RectangleHorizontal],
                          ] as Array<[MonographOrientation, string, typeof RectangleVertical]>
                        ).map(([id, label, Icon]) => {
                          const active = styleConfig.orientation === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() =>
                                setStyleConfig((prev) => ({ ...prev, orientation: id }))
                              }
                              className={`h-9 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                active
                                  ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                                  : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                              }`}
                            >
                              <Icon size={12} aria-hidden="true" />
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                        Page Margins
                      </h3>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            ['compact', '12mm'],
                            ['editorial', '18mm'],
                            ['generous', '24mm'],
                          ] as Array<[MonographMarginPreset, string]>
                        ).map(([id, label]) => {
                          const active = styleConfig.marginPreset === id;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() =>
                                setStyleConfig((prev) => ({ ...prev, marginPreset: id }))
                              }
                              className={`h-9 rounded-lg border text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                                active
                                  ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                                  : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <hr className="border-stone-200 dark:border-zinc-800" />

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      Included Monograph Sections
                    </h3>
                    <div className="space-y-2 text-xs">
                      {(
                        [
                          ['includeCover', 'Cover Monograph Page'],
                          ['includeThesisSpread', 'Editorial Thesis & Pull-Quote Spread'],
                          ['includePlateCommentary', 'Plate Commentary & Captions'],
                          ['includeColophonFooter', 'Archival Running Footer & Page Numbers'],
                          ['watermark', 'Mimi::you Archival Imprint Stamp'],
                        ] as const
                      ).map(([field, label]) => (
                        <label
                          key={field}
                          className="flex items-center gap-2.5 py-1 text-stone-700 dark:text-zinc-300 cursor-pointer select-none"
                        >
                          <input
                            type="checkbox"
                            checked={styleConfig[field]}
                            onChange={(e) =>
                              setStyleConfig((prev) => ({
                                ...prev,
                                [field]: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 rounded border-stone-300 text-[#0D7A53] focus:ring-[#0D7A53]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ==============================================================
                  TAB 2: TYPOGRAPHY, SPACING & PAPER/INK COLORS
                 ============================================================== */}
              {activeTab === 'type_color' && (
                <>
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Type size={12} aria-hidden="true" />
                      <span>Font Pairing (Live Web Fonts)</span>
                    </h3>
                    <div className="space-y-2">
                      {MONOGRAPH_FONT_PAIRINGS.map((pairing) => {
                        const active = styleConfig.fontPairingId === pairing.id;
                        return (
                          <button
                            key={pairing.id}
                            type="button"
                            data-testid={`monograph-font-${pairing.id}`}
                            onClick={() =>
                              setStyleConfig((prev) => ({
                                ...prev,
                                fontPairingId: pairing.id,
                              }))
                            }
                            className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                              active
                                ? 'border-stone-900 dark:border-zinc-100 bg-stone-50 dark:bg-zinc-800/80'
                                : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400'
                            }`}
                          >
                            <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                              {pairing.label}
                            </div>
                            <div className="text-[11px] text-stone-500 dark:text-zinc-400 mt-0.5">
                              {pairing.summary}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Type Scale, Leading & Title Case */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="monograph-type-scale"
                          className="font-medium text-stone-800 dark:text-zinc-200"
                        >
                          Type Scale
                        </label>
                        <span className="font-mono tabular-nums text-stone-500">
                          {Math.round(styleConfig.typeScale * 100)}%
                        </span>
                      </div>
                      <input
                        id="monograph-type-scale"
                        type="range"
                        min={0.9}
                        max={1.2}
                        step={0.05}
                        value={styleConfig.typeScale}
                        onChange={(e) =>
                          setStyleConfig((prev) => ({
                            ...prev,
                            typeScale: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#0D7A53]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="monograph-line-height"
                          className="font-medium text-stone-800 dark:text-zinc-200"
                        >
                          Line Spacing (Leading)
                        </label>
                        <span className="font-mono tabular-nums text-stone-500">
                          {styleConfig.lineHeight.toFixed(2)}
                        </span>
                      </div>
                      <input
                        id="monograph-line-height"
                        type="range"
                        min={1.45}
                        max={1.9}
                        step={0.05}
                        value={styleConfig.lineHeight}
                        onChange={(e) =>
                          setStyleConfig((prev) => ({
                            ...prev,
                            lineHeight: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#0D7A53]"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-stone-800 dark:text-zinc-200">
                        Headline Casing
                      </span>
                      <div className="inline-flex items-center gap-1">
                        {(
                          [
                            ['title', 'Title Case'],
                            ['uppercase', 'All Caps'],
                          ] as Array<[MonographTitleTransform, string]>
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() =>
                              setStyleConfig((prev) => ({ ...prev, titleTransform: mode }))
                            }
                            className={`h-8 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                              styleConfig.titleTransform === mode
                                ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                                : 'border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-300'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <hr className="border-stone-200 dark:border-zinc-800" />

                  {/* Paper & Ink Color Palettes + Custom Color Pickers */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      Paper Stock & Ink Palette
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {MONOGRAPH_COLOR_PALETTES.map((pal) => {
                        const active =
                          styleConfig.paletteId === pal.id &&
                          styleConfig.paperHex.toLowerCase() === pal.paperHex.toLowerCase() &&
                          styleConfig.inkHex.toLowerCase() === pal.inkHex.toLowerCase();
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            data-testid={`monograph-palette-${pal.id}`}
                            onClick={() =>
                              setStyleConfig((prev) => ({
                                ...prev,
                                paletteId: pal.id,
                                paperHex: pal.paperHex,
                                inkHex: pal.inkHex,
                                accentHex: pal.accentHex,
                              }))
                            }
                            className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                              active
                                ? 'border-stone-900 dark:border-zinc-100 bg-stone-50 dark:bg-zinc-800'
                                : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded border border-stone-300 flex items-center justify-center shrink-0"
                              style={{ backgroundColor: pal.paperHex }}
                              aria-hidden="true"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: pal.accentHex }}
                              />
                            </span>
                            <span className="text-xs font-medium text-stone-800 dark:text-zinc-200 truncate">
                              {pal.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      {(
                        [
                          ['paperHex', 'Paper'],
                          ['inkHex', 'Ink'],
                          ['accentHex', 'Accent'],
                        ] as const
                      ).map(([field, label]) => (
                        <label
                          key={field}
                          className="flex flex-col gap-1 p-2 rounded-xl border border-stone-200 dark:border-zinc-800 text-xs"
                        >
                          <span className="text-[11px] text-stone-500 dark:text-zinc-400">
                            {label}
                          </span>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] uppercase tabular-nums">
                              {styleConfig[field]}
                            </span>
                            <input
                              type="color"
                              value={styleConfig[field]}
                              onChange={(e) =>
                                setStyleConfig((prev) => ({
                                  ...prev,
                                  paletteId: 'custom',
                                  [field]: e.target.value,
                                }))
                              }
                              className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                            />
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* ==============================================================
                  TAB 3: EDIT DOCUMENT COPY & SWAP PLATES
                 ============================================================== */}
              {activeTab === 'plates' && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                      Edition Header & Cover
                    </h3>
                    {hasDocEdits && (
                      <button
                        type="button"
                        onClick={handleResetDocument}
                        className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={11} aria-hidden="true" />
                        <span>Reset Edits</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="monograph-edit-title"
                        className="text-[11px] font-medium text-stone-600 dark:text-zinc-400 block mb-1"
                      >
                        Title
                      </label>
                      <input
                        id="monograph-edit-title"
                        type="text"
                        value={editableDoc.title}
                        onChange={(e) =>
                          updateDoc((prev) => ({ ...prev, title: e.target.value }))
                        }
                        className="w-full h-9 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-3 text-xs text-stone-900 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="monograph-edit-quote"
                        className="text-[11px] font-medium text-stone-600 dark:text-zinc-400 block mb-1"
                      >
                        Pull-Quote / Subtitle
                      </label>
                      <textarea
                        id="monograph-edit-quote"
                        rows={2}
                        value={editableDoc.pullQuote}
                        onChange={(e) =>
                          updateDoc((prev) => ({ ...prev, pullQuote: e.target.value }))
                        }
                        className="w-full rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 p-2.5 text-xs text-stone-900 dark:text-zinc-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="monograph-edit-thesis"
                        className="text-[11px] font-medium text-stone-600 dark:text-zinc-400 block mb-1"
                      >
                        Thesis / Reflection
                      </label>
                      <textarea
                        id="monograph-edit-thesis"
                        rows={3}
                        value={editableDoc.thesis}
                        onChange={(e) =>
                          updateDoc((prev) => ({ ...prev, thesis: e.target.value }))
                        }
                        className="w-full rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 p-2.5 text-xs text-stone-900 dark:text-zinc-100"
                      />
                    </div>

                    {/* Cover Artwork Swap Row */}
                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {editableDoc.coverImageUrl ? (
                          <img
                            src={editableDoc.coverImageUrl}
                            alt="Cover artwork"
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-md object-cover border border-stone-200 dark:border-zinc-700 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-md bg-stone-200 dark:bg-zinc-800 flex items-center justify-center text-stone-500 shrink-0">
                            <ImageIcon size={14} aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                            Cover Plate
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-zinc-400">
                            Swap from Pocket or upload
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSwapTargetId((curr) => (curr === 'cover' ? null : 'cover'))
                        }
                        className="h-8 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-[#0D7A53] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {swapTargetId === 'cover' ? 'Close' : 'Swap Cover'}
                      </button>
                    </div>
                  </div>

                  {/* Pocket / Local Image Swapper Tray (when swapping cover or any plate) */}
                  {swapTargetId && (
                    <div className="p-3.5 rounded-xl border border-[#0D7A53]/50 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                          Choose Replacement Image (
                          {swapTargetId === 'cover' ? 'Cover' : 'Selected Plate'})
                        </span>
                        <button
                          type="button"
                          onClick={() => localSwapInputRef.current?.click()}
                          className="h-7 px-2.5 rounded-md bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Upload size={11} aria-hidden="true" />
                          <span>Upload File</span>
                        </button>
                      </div>

                      {pocketImageAssets.length > 0 ? (
                        <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto pr-1">
                          {pocketImageAssets.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => applyImageSwap(swapTargetId, item.imageUrl)}
                              title={item.label}
                              className="group relative aspect-square rounded-lg overflow-hidden border border-stone-300 dark:border-zinc-700 hover:border-[#0D7A53] cursor-pointer"
                            >
                              <img
                                src={item.imageUrl}
                                alt={item.label}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                          No visual Pocket specimens yet — use Upload File above to swap artwork.
                        </p>
                      )}
                    </div>
                  )}

                  <hr className="border-stone-200 dark:border-zinc-800" />

                  {/* Ordered Plates List */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-stone-500 dark:text-zinc-400">
                        Plates ({editableDoc.plates.filter((p) => p.included).length}/
                        {editableDoc.plates.length} Active)
                      </h3>
                    </div>

                    <div className="space-y-2">
                      {editableDoc.plates.map((plate, index) => {
                        const isExpanded = expandedPlateId === plate.id;
                        return (
                          <div
                            key={plate.id}
                            className={`rounded-xl border p-2.5 space-y-2.5 transition-colors ${
                              plate.included
                                ? 'border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                                : 'border-stone-200/60 dark:border-zinc-800/60 bg-stone-50/70 dark:bg-zinc-950/50 opacity-65'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {plate.imageUrl ? (
                                <img
                                  src={plate.imageUrl}
                                  alt={plate.headline}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-md object-cover border border-stone-200 dark:border-zinc-700 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-md bg-stone-100 dark:bg-zinc-800 flex items-center justify-center text-[10px] font-mono text-stone-500 shrink-0">
                                  TXT
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedPlateId((curr) =>
                                    curr === plate.id ? null : plate.id
                                  )
                                }
                                className="min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <div className="text-xs font-medium text-stone-900 dark:text-zinc-100 truncate">
                                  {plate.headline}
                                </div>
                                <div className="text-[10px] font-mono text-stone-500 dark:text-zinc-400 truncate">
                                  {plate.plateCode} · Click to edit copy
                                </div>
                              </button>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMovePlate(index, -1)}
                                  disabled={index === 0}
                                  aria-label="Move plate up"
                                  className="w-7 h-7 rounded-md border border-stone-200 dark:border-zinc-800 flex items-center justify-center text-stone-600 dark:text-zinc-300 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp size={12} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMovePlate(index, 1)}
                                  disabled={index === editableDoc.plates.length - 1}
                                  aria-label="Move plate down"
                                  className="w-7 h-7 rounded-md border border-stone-200 dark:border-zinc-800 flex items-center justify-center text-stone-600 dark:text-zinc-300 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown size={12} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSwapTargetId((curr) =>
                                      curr === plate.id ? null : plate.id
                                    )
                                  }
                                  aria-label="Swap plate artwork"
                                  title="Swap plate artwork"
                                  className="h-7 px-2 rounded-md border border-stone-200 dark:border-zinc-800 text-[11px] font-medium text-stone-700 dark:text-zinc-200 hover:border-[#0D7A53] cursor-pointer"
                                >
                                  Swap
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateDoc((prev) => ({
                                      ...prev,
                                      plates: prev.plates.map((p) =>
                                        p.id === plate.id
                                          ? { ...p, included: !p.included }
                                          : p
                                      ),
                                    }))
                                  }
                                  aria-label={plate.included ? 'Hide plate' : 'Show plate'}
                                  className="w-7 h-7 rounded-md border border-stone-200 dark:border-zinc-800 flex items-center justify-center text-stone-600 dark:text-zinc-300 cursor-pointer"
                                >
                                  {plate.included ? (
                                    <Eye size={12} aria-hidden="true" />
                                  ) : (
                                    <EyeOff size={12} aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="pt-2 border-t border-stone-200/80 dark:border-zinc-800 space-y-2">
                                <input
                                  type="text"
                                  value={plate.headline}
                                  onChange={(e) =>
                                    updateDoc((prev) => ({
                                      ...prev,
                                      plates: prev.plates.map((p) =>
                                        p.id === plate.id
                                          ? { ...p, headline: e.target.value }
                                          : p
                                      ),
                                    }))
                                  }
                                  placeholder="Plate headline"
                                  className="w-full h-8 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-2.5 text-xs"
                                />
                                <textarea
                                  rows={3}
                                  value={plate.bodyCopy}
                                  onChange={(e) =>
                                    updateDoc((prev) => ({
                                      ...prev,
                                      plates: prev.plates.map((p) =>
                                        p.id === plate.id
                                          ? { ...p, bodyCopy: e.target.value }
                                          : p
                                      ),
                                    }))
                                  }
                                  placeholder="Plate commentary..."
                                  className="w-full rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 p-2 text-xs leading-relaxed"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Persist Back to Edition */}
                  {request.zine && hasDocEdits && (
                    <button
                      type="button"
                      onClick={() => void handleSaveEditsBackToEdition()}
                      disabled={isSavingEdition}
                      className="w-full h-10 rounded-xl bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
                    >
                      {isSavingEdition ? (
                        <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Save size={13} aria-hidden="true" />
                      )}
                      <span>Save Copy & Plate Swaps to Zine Edition</span>
                    </button>
                  )}
                </div>
              )}

              {/* ==============================================================
                  TAB 4: VECTOR PRINT & EDITABLE EXPORT FORMATS
                 ============================================================== */}
              {activeTab === 'export' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/60 space-y-2.5">
                    <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                      1. Vector Print / Save as PDF (Recommended)
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                      Waits for your chosen Google Fonts to load and opens the native print dialogue with exact colors and pagination. Choosing &ldquo;Save as PDF&rdquo; produces sharp, selectable vector text editable in Acrobat, Illustrator, or Figma.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handlePrintVectorPdf()}
                      disabled={isPrinting}
                      className="w-full h-10 rounded-lg bg-[#0D7A53] hover:bg-[#0B6847] text-white text-xs font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isPrinting ? (
                        <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Printer size={13} aria-hidden="true" />
                      )}
                      <span>Open Print / Save Vector PDF</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-2.5">
                    <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                      2. Editable Monograph Formats
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                      Keep full editability over fonts, colors, spacing, and prose outside the app—or send directly to Google Drive.
                    </p>
                    <div className="grid grid-cols-1 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadEditableHtml}
                        className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Code2 size={13} aria-hidden="true" />
                        <span>Download Standalone Editable HTML (.html)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadEditablePackage()}
                        disabled={isPackagingZip}
                        className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isPackagingZip ? (
                          <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                        ) : (
                          <Package size={13} aria-hidden="true" />
                        )}
                        <span>Download Editable Package (.zip · HTML + MD + Tokens)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveToDrive()}
                        className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:border-[#0D7A53] inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <HardDrive size={13} aria-hidden="true" />
                        <span>Save Editable Monograph to Google Drive</span>
                      </button>
                    </div>
                  </div>

                  {request.generatePdf && (
                    <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-2.5">
                      <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                        3. Direct Binary PDF File (Raster Snapshot)
                      </div>
                      <p className="text-[11px] text-stone-500 dark:text-zinc-400 leading-relaxed">
                        Need an instant flattened `.pdf` file for mobile sharing without opening a print dialogue?
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCompileBinaryPdf()}
                          disabled={isCompilingBinary}
                          className="flex-1 h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {isCompilingBinary ? (
                            <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <FileText size={13} aria-hidden="true" />
                          )}
                          <span>Compile & Download .pdf</span>
                        </button>
                        {asset && caps.canSharePdfFile && (
                          <button
                            type="button"
                            onClick={() => void handleShareBinaryPdf()}
                            disabled={isSharing}
                            className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 size={13} aria-hidden="true" />
                            <span>Share</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default PdfExportSheet;
