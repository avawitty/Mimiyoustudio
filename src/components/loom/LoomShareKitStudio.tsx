import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Package,
  Printer,
  QrCode,
  RotateCcw,
  Share2,
} from 'lucide-react';
import type { PocketItem, ZineMetadata } from '../../types';
import {
  buildChannelExecutions,
  buildShareKitCopyMarkdown,
  buildShareKitZipBundle,
  buildStyledQrSvg,
  DEFAULT_CARD_STAMPS,
  DEFAULT_STYLED_QR_CONFIG,
  evaluateQrScannability,
  extractZineShareContext,
  loadSavedShareKitSnapshot,
  QR_PALETTE_PRESETS,
  QrCenterMarkMode,
  QrCornerStyle,
  QrDestinationType,
  QrModuleStyle,
  renderShareCardPngDataUrl,
  renderShareCardToCanvas,
  renderStyledQrPngDataUrl,
  resolveQrDestinationUrl,
  saveShareKitSnapshot,
  SHARE_CARD_ASPECTS,
  SHARE_CARD_TEMPLATES,
  ShareCardAspectPreset,
  ShareCardTemplateId,
  ShareExecutionChannelId,
  ShareKitCardStamps,
  SharePromotionAngle,
  StyledQrConfig,
} from '../../utils/shareKitEngine';
import {
  downloadDataUrlAsset,
  downloadTextAsset,
  printZineQrSheet,
  QrErrorCorrectionLevel,
  QrPrintLayout,
} from '../../utils/zineQrCode';
import { openGoogleDriveSaveModal } from '../GoogleDriveSaveModal';

type ShareKitStudioTab = 'cards' | 'qr' | 'executions';

interface LoomShareKitStudioProps {
  uid: string;
  zines: ZineMetadata[];
  pocketItems: PocketItem[];
  initialZineId?: string | null;
  onOpenLegacyCampaigns?: () => void;
  onOpenStudio?: () => void;
}

const DESTINATION_OPTIONS: Array<{
  id: QrDestinationType;
  label: string;
  description: string;
}> = [
  {
    id: 'zine_reader',
    label: 'Zine Reader',
    description: 'Canonical public edition link (/z/slug)',
  },
  {
    id: 'proscenium_stand',
    label: 'Proscenium Stand',
    description: 'Your exhibition stand and curated shelf',
  },
  {
    id: 'share_landing',
    label: 'Share Landing View',
    description: 'Edition reader formatted for direct arrival',
  },
  {
    id: 'custom',
    label: 'Custom Destination',
    description: 'Event RSVP, microsite, or print insert URL',
  },
];

const PROMOTION_ANGLES: Array<{
  id: SharePromotionAngle;
  label: string;
  description: string;
}> = [
  {
    id: 'teaser',
    label: 'Teaser Hook',
    description: 'Intrigue-first lead line for social discovery',
  },
  {
    id: 'curatorial',
    label: 'Curatorial Note',
    description: 'Thesis, linked specimens, and star-tag lineage',
  },
  {
    id: 'direct',
    label: 'Direct Call-to-Action',
    description: 'Concise release announcement with read/scan cue',
  },
];

export const LoomShareKitStudio: React.FC<LoomShareKitStudioProps> = ({
  uid,
  zines,
  pocketItems,
  initialZineId = null,
  onOpenLegacyCampaigns,
  onOpenStudio,
}) => {
  const [activeTab, setActiveTab] = useState<ShareKitStudioTab>('cards');
  const [selectedZineId, setSelectedZineId] = useState<string>(() => {
    if (initialZineId && zines.some((z) => z.id === initialZineId)) return initialZineId;
    return zines[0]?.id || 'preview_edition';
  });

  // Sync incoming handoff zine automatically
  useEffect(() => {
    if (initialZineId && zines.some((z) => z.id === initialZineId)) {
      setSelectedZineId(initialZineId);
    } else if (
      zines.length > 0 &&
      (selectedZineId === 'preview_edition' || !zines.some((z) => z.id === selectedZineId))
    ) {
      setSelectedZineId(zines[0].id);
    }
  }, [initialZineId, zines, selectedZineId]);

  const activeZine = useMemo(
    () => zines.find((z) => z.id === selectedZineId) || zines[0] || null,
    [zines, selectedZineId]
  );

  const shareCtx = useMemo(
    () => extractZineShareContext(activeZine, pocketItems),
    [activeZine, pocketItems]
  );

  // Studio composition state (hydrated per zine from saved Share Kit snapshot)
  const [selectedPlateIds, setSelectedPlateIds] = useState<string[]>([]);
  const [activePlateId, setActivePlateId] = useState<string>('');
  const [templateId, setTemplateId] = useState<ShareCardTemplateId>('broadsheet');
  const [aspect, setAspect] = useState<ShareCardAspectPreset>('4:5');
  const [stamps, setStamps] = useState<ShareKitCardStamps>(DEFAULT_CARD_STAMPS);
  const [promotionAngle, setPromotionAngle] = useState<SharePromotionAngle>('curatorial');
  const [customPullQuotes, setCustomPullQuotes] = useState<Record<string, string>>({});
  const [customChannelCopy, setCustomChannelCopy] = useState<
    Partial<Record<ShareExecutionChannelId, string>>
  >({});
  const [qrConfig, setQrConfig] = useState<StyledQrConfig>(DEFAULT_STYLED_QR_CONFIG);
  const [printLayout, setPrintLayout] = useState<QrPrintLayout>('single');

  // UI feedback states
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [canvasRendering, setCanvasRendering] = useState(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hydratedZineRef = useRef<string | null>(null);

  // Hydrate saved state when active edition changes
  useEffect(() => {
    const saved = loadSavedShareKitSnapshot(uid, shareCtx.zineId);
    const validPlateIds = new Set(shareCtx.plates.map((p) => p.id));

    if (saved) {
      const validSelected = saved.selectedPlateIds.filter((id) => validPlateIds.has(id)).slice(0, 3);
      const nextSelected =
        validSelected.length > 0 ? validSelected : shareCtx.plates.slice(0, 1).map((p) => p.id);
      setSelectedPlateIds(nextSelected);
      setActivePlateId(
        validPlateIds.has(saved.activePlateId) ? saved.activePlateId : nextSelected[0] || ''
      );
      setTemplateId(saved.templateId || 'broadsheet');
      setAspect(saved.aspect || '4:5');
      setStamps({ ...DEFAULT_CARD_STAMPS, ...(saved.stamps || {}) });
      setPromotionAngle(saved.promotionAngle || 'curatorial');
      setCustomPullQuotes(saved.customPullQuotes || {});
      setCustomChannelCopy(saved.customChannelCopy || {});
      setQrConfig({
        ...DEFAULT_STYLED_QR_CONFIG,
        ...(saved.qr || {}),
        centerLabel: saved.qr?.centerLabel || shareCtx.issueShortCode || 'M',
      });
    } else {
      const defaultSelected = shareCtx.plates
        .slice(0, Math.min(3, Math.max(1, shareCtx.plates.length)))
        .map((p) => p.id);
      setSelectedPlateIds(defaultSelected.slice(0, 1));
      setActivePlateId(defaultSelected[0] || '');
      setTemplateId('broadsheet');
      setAspect('4:5');
      setStamps(DEFAULT_CARD_STAMPS);
      setPromotionAngle('curatorial');
      setCustomPullQuotes({});
      setCustomChannelCopy({});
      setQrConfig({
        ...DEFAULT_STYLED_QR_CONFIG,
        centerLabel: shareCtx.issueShortCode || 'M',
      });
    }
    hydratedZineRef.current = shareCtx.zineId;
  }, [uid, shareCtx.zineId, shareCtx.issueShortCode, shareCtx.plates]);

  // Persist Share Kit edits locally per zine (debounced)
  useEffect(() => {
    if (hydratedZineRef.current !== shareCtx.zineId || selectedPlateIds.length === 0) return;
    const timer = window.setTimeout(() => {
      saveShareKitSnapshot(uid, {
        zineId: shareCtx.zineId,
        selectedPlateIds,
        activePlateId,
        templateId,
        aspect,
        stamps,
        promotionAngle,
        customPullQuotes,
        customChannelCopy,
        qr: qrConfig,
        updatedAt: Date.now(),
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    uid,
    shareCtx.zineId,
    selectedPlateIds,
    activePlateId,
    templateId,
    aspect,
    stamps,
    promotionAngle,
    customPullQuotes,
    customChannelCopy,
    qrConfig,
  ]);

  const selectedPlates = useMemo(() => {
    const map = new Map(shareCtx.plates.map((p) => [p.id, p]));
    const resolved = selectedPlateIds
      .map((id) => map.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    return resolved.length > 0 ? resolved : shareCtx.plates.slice(0, 1);
  }, [shareCtx.plates, selectedPlateIds]);

  const activePlate = useMemo(() => {
    return (
      selectedPlates.find((p) => p.id === activePlateId) ||
      selectedPlates[0] ||
      shareCtx.plates[0]
    );
  }, [selectedPlates, activePlateId, shareCtx.plates]);

  const qrDestinationUrl = useMemo(
    () => resolveQrDestinationUrl(shareCtx, qrConfig),
    [shareCtx, qrConfig]
  );

  const qrScannability = useMemo(() => evaluateQrScannability(qrConfig), [qrConfig]);

  const activeDestinationMeta = useMemo(
    () =>
      DESTINATION_OPTIONS.find((d) => d.id === qrConfig.destinationType) ||
      DESTINATION_OPTIONS[0],
    [qrConfig.destinationType]
  );

  const styledQrSvg = useMemo(
    () =>
      buildStyledQrSvg(qrDestinationUrl, qrConfig, {
        title: shareCtx.title,
        issueLabel: shareCtx.issueLabel,
        authorHandle: shareCtx.authorHandle,
        destinationLabel: `Scan for ${activeDestinationMeta.label}`,
        includeFrame: qrConfig.includeFrameCaption,
      }),
    [qrDestinationUrl, qrConfig, shareCtx, activeDestinationMeta.label]
  );

  const executions = useMemo(
    () => buildChannelExecutions(shareCtx, promotionAngle, qrDestinationUrl, customChannelCopy),
    [shareCtx, promotionAngle, qrDestinationUrl, customChannelCopy]
  );

  // Live WYSIWYG Canvas Preview Render
  useEffect(() => {
    if (activeTab !== 'cards' || !previewCanvasRef.current || !activePlate) return;
    let cancelled = false;
    setCanvasRendering(true);
    void renderShareCardToCanvas(previewCanvasRef.current, {
      ctxData: shareCtx,
      plate: activePlate,
      pullQuoteOverride: customPullQuotes[activePlate.id],
      aspect,
      templateId,
      stamps,
      qrConfig,
      qrDestinationUrl,
    }).finally(() => {
      if (!cancelled) setCanvasRendering(false);
    });
    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    shareCtx,
    activePlate,
    customPullQuotes,
    aspect,
    templateId,
    stamps,
    qrConfig,
    qrDestinationUrl,
  ]);

  const flashCopied = useCallback((key: string, message?: string) => {
    setCopiedKey(key);
    if (message) setNotice(message);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }, []);

  const handleCopyText = useCallback(
    async (key: string, text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        flashCopied(key, `Copied ${label} to clipboard.`);
      } catch {
        setNotice(`Unable to copy ${label} automatically.`);
      }
    },
    [flashCopied]
  );

  const handleTogglePlateSelection = useCallback((plateId: string) => {
    setSelectedPlateIds((prev) => {
      if (prev.includes(plateId)) {
        if (prev.length === 1) return prev; // Keep at least 1 card selected
        const next = prev.filter((id) => id !== plateId);
        setActivePlateId((curr) => (curr === plateId ? next[0] || '' : curr));
        return next;
      }
      if (prev.length >= 3) {
        setNotice('A Share Kit mini-set holds up to 3 coordinated cards. Deselect one to swap.');
        return prev;
      }
      setActivePlateId(plateId);
      return [...prev, plateId];
    });
  }, []);

  const handleDownloadActiveCard = useCallback(async () => {
    if (!activePlate) return;
    setIsExportingCard(true);
    try {
      const dataUrl = await renderShareCardPngDataUrl({
        ctxData: shareCtx,
        plate: activePlate,
        pullQuoteOverride: customPullQuotes[activePlate.id],
        aspect,
        templateId,
        stamps,
        qrConfig,
        qrDestinationUrl,
      });
      const idx = Math.max(1, selectedPlates.findIndex((p) => p.id === activePlate.id) + 1);
      downloadDataUrlAsset(
        `${shareCtx.slug}-card-${idx}-${aspect.replace(':', 'x')}.png`,
        dataUrl
      );
      setNotice(`Downloaded ${SHARE_CARD_ASPECTS[aspect].shortLabel} share card PNG.`);
    } catch {
      setNotice('Could not export share card PNG.');
    } finally {
      setIsExportingCard(false);
    }
  }, [
    activePlate,
    shareCtx,
    customPullQuotes,
    aspect,
    templateId,
    stamps,
    qrConfig,
    qrDestinationUrl,
    selectedPlates,
  ]);

  const handleDownloadZipKit = useCallback(async () => {
    setIsExportingZip(true);
    try {
      const bundle = await buildShareKitZipBundle({
        ctx: shareCtx,
        selectedPlates,
        customPullQuotes,
        aspect,
        templateId,
        stamps,
        qrConfig,
        qrDestinationUrl,
        executions,
      });
      const blobUrl = URL.createObjectURL(bundle.zipBlob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = bundle.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      setNotice(
        `Exported Share Kit ZIP (${selectedPlates.length} card${selectedPlates.length === 1 ? '' : 's'}, styled QR SVG/PNG, and copy playbook).`
      );
    } catch {
      setNotice('Could not assemble Share Kit ZIP bundle.');
    } finally {
      setIsExportingZip(false);
    }
  }, [
    shareCtx,
    selectedPlates,
    customPullQuotes,
    aspect,
    templateId,
    stamps,
    qrConfig,
    qrDestinationUrl,
    executions,
  ]);

  const handleSaveKitToDrive = useCallback(async () => {
    setIsSavingDrive(true);
    try {
      const bundle = await buildShareKitZipBundle({
        ctx: shareCtx,
        selectedPlates,
        customPullQuotes,
        aspect,
        templateId,
        stamps,
        qrConfig,
        qrDestinationUrl,
        executions,
      });
      openGoogleDriveSaveModal({
        title: `Save Share Kit — ${shareCtx.title}`,
        description: `Save ${selectedPlates.length} editorial share card${selectedPlates.length === 1 ? '' : 's'}, styled QR marks (SVG & PNG), and channel copy playbook to Google Drive.`,
        defaultSubfolderPath: ['Mimi', 'Share Kits', shareCtx.title.slice(0, 60)],
        files: bundle.filesForDrive,
        onSaved: (res) => {
          setNotice(`Saved ${res.uploadedFiles.length} Share Kit files to Google Drive.`);
        },
      });
    } catch {
      setNotice('Could not prepare Share Kit files for Google Drive.');
    } finally {
      setIsSavingDrive(false);
    }
  }, [
    shareCtx,
    selectedPlates,
    customPullQuotes,
    aspect,
    templateId,
    stamps,
    qrConfig,
    qrDestinationUrl,
    executions,
  ]);

  const handleDownloadQrSvg = useCallback(() => {
    downloadTextAsset(`${shareCtx.slug}-qr-mark.svg`, styledQrSvg, 'image/svg+xml;charset=utf-8');
    setNotice('Downloaded vector QR SVG.');
  }, [shareCtx.slug, styledQrSvg]);

  const handleDownloadQrPng = useCallback(async () => {
    try {
      const pngUrl = await renderStyledQrPngDataUrl(qrDestinationUrl, qrConfig, {
        title: shareCtx.title,
        issueLabel: shareCtx.issueLabel,
        authorHandle: shareCtx.authorHandle,
        destinationLabel: `Scan for ${activeDestinationMeta.label}`,
        includeFrame: qrConfig.includeFrameCaption,
      });
      downloadDataUrlAsset(`${shareCtx.slug}-qr-mark.png`, pngUrl);
      setNotice('Downloaded high-resolution QR PNG.');
    } catch {
      setNotice('Could not export QR PNG.');
    }
  }, [qrDestinationUrl, qrConfig, shareCtx, activeDestinationMeta.label]);

  const handlePrintQrSheet = useCallback(() => {
    const finish = qrScannability.isInverted
      ? 'inverted'
      : qrConfig.paletteId === 'stark_gallery'
        ? 'stark'
        : 'archival';
    const ok = printZineQrSheet({
      url: qrDestinationUrl,
      displayUrl: qrDestinationUrl.replace(/^https?:\/\//i, '').replace(/^www\./i, ''),
      slug: shareCtx.slug,
      title: shareCtx.title,
      subtitle: shareCtx.subtitle,
      authorHandle: shareCtx.authorHandle,
      issueLabel: shareCtx.issueLabel,
      layout: printLayout,
      paperSize: 'letter',
      finish,
      errorCorrectionLevel: qrScannability.effectiveEcc,
      includeCaption: qrConfig.includeFrameCaption,
      includeCropMarks: true,
    });
    setNotice(
      ok
        ? `Opened print sheet (${printLayout === 'single' ? '1-up placard' : printLayout === 'quad' ? '4-up cards' : '9-up insert stickers'}).`
        : 'Unable to open browser print sheet.'
    );
  }, [qrScannability, qrConfig, qrDestinationUrl, shareCtx, printLayout]);

  const handleFixQrContrast = useCallback(() => {
    const safePalette = QR_PALETTE_PRESETS[0];
    setQrConfig((prev) => ({
      ...prev,
      paletteId: safePalette.id,
      fgHex: safePalette.fgHex,
      bgHex: safePalette.bgHex,
      quietZone: Math.max(4, prev.quietZone),
      errorCorrectionLevel: prev.centerMarkMode !== 'none' ? 'H' : prev.errorCorrectionLevel,
    }));
    setNotice('Restored high-contrast ink/paper pairing and 4-module quiet zone.');
  }, []);

  const handleExportChannelPair = useCallback(
    async (channelId: ShareExecutionChannelId, recommendedAspect: ShareCardAspectPreset, copyText: string) => {
      if (!activePlate) return;
      try {
        const pngUrl = await renderShareCardPngDataUrl({
          ctxData: shareCtx,
          plate: activePlate,
          pullQuoteOverride: customPullQuotes[activePlate.id],
          aspect: recommendedAspect,
          templateId,
          stamps,
          qrConfig,
          qrDestinationUrl,
        });
        downloadDataUrlAsset(
          `${shareCtx.slug}-${channelId}-${recommendedAspect.replace(':', 'x')}.png`,
          pngUrl
        );
        downloadTextAsset(
          `${shareCtx.slug}-${channelId}-copy.txt`,
          copyText,
          'text/plain;charset=utf-8'
        );
        setNotice(`Exported ${recommendedAspect} card PNG and accompanying copy.`);
      } catch {
        setNotice('Could not export channel card and copy.');
      }
    },
    [activePlate, shareCtx, customPullQuotes, templateId, stamps, qrConfig, qrDestinationUrl]
  );

  const previewAspectClass =
    aspect === '9:16'
      ? 'aspect-[9/16] max-w-[330px]'
      : aspect === '1:1'
        ? 'aspect-square max-w-[460px]'
        : aspect === '4:5'
          ? 'aspect-[4/5] max-w-[420px]'
          : 'aspect-video max-w-[640px]';

  return (
    <div
      data-testid="loom-share-kit-studio"
      className="min-h-screen bg-stone-50/70 dark:bg-zinc-950 text-stone-900 dark:text-zinc-100 pb-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Top Editorial Masthead & Edition Bar */}
        <header className="border-b border-stone-200 dark:border-zinc-800 pb-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-mono text-stone-500 dark:text-zinc-400">
                <span>The Loom</span>
                <span aria-hidden="true">·</span>
                <span>Share Kit Studio</span>
                <span aria-hidden="true">·</span>
                <span>Circulation & Discovery</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-stone-900 dark:text-zinc-50 text-balance">
                Assemble Share Cards, Styled QR Marks & Channel Copy
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenLegacyCampaigns && (
                <button
                  type="button"
                  onClick={onOpenLegacyCampaigns}
                  className="h-10 px-3.5 rounded-lg border border-stone-200 dark:border-zinc-800 text-xs font-medium text-stone-600 dark:text-zinc-300 hover:text-stone-900 dark:hover:text-zinc-100 hover:border-stone-400 dark:hover:border-zinc-600 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Layers size={13} aria-hidden="true" />
                  <span>Campaign Dossiers</span>
                </button>
              )}
              <button
                type="button"
                data-testid="share-kit-drive-btn"
                onClick={() => void handleSaveKitToDrive()}
                disabled={isSavingDrive}
                className="h-10 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-[#0D7A53] dark:hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isSavingDrive ? (
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <HardDrive size={13} aria-hidden="true" />
                )}
                <span>Save to Drive</span>
              </button>
              <button
                type="button"
                data-testid="share-kit-export-zip-btn"
                onClick={() => void handleDownloadZipKit()}
                disabled={isExportingZip}
                className="h-10 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-stone-50 dark:text-zinc-950 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isExportingZip ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Package size={14} aria-hidden="true" />
                )}
                <span>Export Share Kit (.zip)</span>
              </button>
            </div>
          </div>

          {/* Source-Aware Edition Selector & Live Link Ribbon */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="loom-edition-select"
                  className="text-xs font-mono text-stone-500 dark:text-zinc-400 whitespace-nowrap"
                >
                  Active Edition
                </label>
                {zines.length > 0 ? (
                  <select
                    id="loom-edition-select"
                    data-testid="share-kit-edition-select"
                    value={activeZine?.id || ''}
                    onChange={(e) => setSelectedZineId(e.target.value)}
                    className="h-10 max-w-[290px] sm:max-w-[360px] rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm font-medium text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A53]/30"
                  >
                    {zines.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.title || 'Untitled Zine'}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-serif italic text-stone-700 dark:text-zinc-300">
                      Preview Specimen (no bound zines yet)
                    </span>
                    {onOpenStudio && (
                      <button
                        type="button"
                        onClick={onOpenStudio}
                        className="text-xs font-medium text-[#0D7A53] dark:text-emerald-400 underline underline-offset-4 hover:opacity-80 whitespace-nowrap cursor-pointer"
                      >
                        Bind in Studio
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-zinc-400 font-mono tabular-nums">
                <span>{shareCtx.issueLabel}</span>
                <span aria-hidden="true">·</span>
                <span>@{shareCtx.authorHandle}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {shareCtx.plates.length} plate{shareCtx.plates.length === 1 ? '' : 's'}
                </span>
                {shareCtx.starTags.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#0D7A53] dark:text-emerald-400">
                      {shareCtx.starTags.slice(0, 3).join(' ')}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Live Destination URL Quick Copy */}
            <div className="flex items-center gap-2 text-xs font-mono text-stone-600 dark:text-zinc-400">
              <Link2 size={13} className="shrink-0 opacity-70" aria-hidden="true" />
              <span className="truncate max-w-[260px] sm:max-w-[320px]" title={qrDestinationUrl}>
                {qrDestinationUrl.replace(/^https?:\/\//i, '')}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyText('live_url', qrDestinationUrl, 'live URL')}
                className="h-8 px-2.5 rounded-md border border-stone-200 dark:border-zinc-800 hover:border-stone-400 dark:hover:border-zinc-600 text-stone-700 dark:text-zinc-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'live_url' ? (
                  <Check size={12} aria-hidden="true" />
                ) : (
                  <Copy size={12} aria-hidden="true" />
                )}
                <span>{copiedKey === 'live_url' ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          {/* Primary Studio Section Tabs */}
          <nav
            aria-label="Share Kit Studio sections"
            className="flex flex-wrap items-center justify-between gap-4 pt-1"
          >
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-zinc-900 border border-stone-200/80 dark:border-zinc-800">
              <button
                type="button"
                data-testid="share-kit-tab-cards"
                onClick={() => setActiveTab('cards')}
                className={`h-9 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer ${
                  activeTab === 'cards'
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                <ImageIcon size={13} aria-hidden="true" />
                <span>Share Cards ({selectedPlates.length}/3)</span>
              </button>
              <button
                type="button"
                data-testid="share-kit-tab-qr"
                onClick={() => setActiveTab('qr')}
                className={`h-9 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer ${
                  activeTab === 'qr'
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                <QrCode size={13} aria-hidden="true" />
                <span>QR Studio</span>
              </button>
              <button
                type="button"
                data-testid="share-kit-tab-executions"
                onClick={() => setActiveTab('executions')}
                className={`h-9 px-4 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer ${
                  activeTab === 'executions'
                    ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-50 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
                }`}
              >
                <Share2 size={13} aria-hidden="true" />
                <span>Executions & Copy</span>
              </button>
            </div>

            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Cards export as static PNGs; embedded QR marks resolve to your live{' '}
              <span className="text-stone-700 dark:text-zinc-200 font-medium">
                {activeDestinationMeta.label}
              </span>{' '}
              URL.
            </p>
          </nav>
        </header>

        {/* Feedback Notice */}
        {notice && (
          <div
            role="status"
            className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-stone-800 dark:text-zinc-200 flex items-center justify-between gap-4"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="underline text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ====================================================================
            TAB 1: SHARE CARDS COMPOSITION STUDIO
           ==================================================================== */}
        {activeTab === 'cards' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Stage: Live WYSIWYG Share Card Preview */}
            <section className="lg:col-span-7 space-y-5">
              <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100/80 dark:bg-zinc-900/70 p-6 sm:p-8 flex flex-col items-center justify-center min-h-[540px] relative">
                <div className="w-full flex items-center justify-between text-xs font-mono text-stone-500 dark:text-zinc-400 mb-5">
                  <span>
                    {SHARE_CARD_TEMPLATES[templateId].label} · {SHARE_CARD_ASPECTS[aspect].label}
                  </span>
                  <span className="tabular-nums">
                    {SHARE_CARD_ASPECTS[aspect].width} × {SHARE_CARD_ASPECTS[aspect].height}px
                  </span>
                </div>

                <div
                  className={`w-full ${previewAspectClass} mx-auto relative shadow-xl border border-stone-300/70 dark:border-zinc-700/70 bg-white dark:bg-zinc-950 overflow-hidden transition-opacity ${
                    canvasRendering ? 'opacity-80' : 'opacity-100'
                  }`}
                >
                  <canvas
                    ref={previewCanvasRef}
                    data-testid="share-kit-card-canvas"
                    className="w-full h-full block object-contain"
                  />
                </div>

                {/* Multi-Card Mini-Set Strip (1–3 Cards) */}
                <div className="w-full mt-6 pt-5 border-t border-stone-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono text-stone-500 dark:text-zinc-400 mr-1">
                      Mini-Set
                    </span>
                    {selectedPlates.map((plate, index) => {
                      const isCurrent = plate.id === activePlate?.id;
                      return (
                        <button
                          key={plate.id}
                          type="button"
                          onClick={() => setActivePlateId(plate.id)}
                          className={`h-9 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isCurrent
                              ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-300 hover:border-stone-400'
                          }`}
                        >
                          Card {index + 1} · {plate.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="share-kit-download-card-btn"
                      onClick={() => void handleDownloadActiveCard()}
                      disabled={isExportingCard}
                      className="h-9 px-3.5 rounded-lg bg-[#0D7A53] hover:bg-[#0B6847] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {isExportingCard ? (
                        <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Download size={13} aria-hidden="true" />
                      )}
                      <span>Download Card PNG</span>
                    </button>
                    {selectedPlates.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void handleDownloadZipKit()}
                        disabled={isExportingZip}
                        className="h-9 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Download All {selectedPlates.length} (.zip)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Right Column: Card Composition Controls */}
            <aside className="lg:col-span-5 space-y-7 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6">
              {/* 1. Multi-Card Plate Picker (1–3 slots) */}
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                    1. Select Plates & Passages (1–3 Cards)
                  </h2>
                  <span className="text-xs font-mono text-stone-500 dark:text-zinc-400 tabular-nums">
                    {selectedPlates.length} of 3 selected
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {shareCtx.plates.map((plate) => {
                    const isPicked = selectedPlateIds.includes(plate.id);
                    const isActive = activePlate?.id === plate.id;
                    return (
                      <div
                        key={plate.id}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                          isActive
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-50 dark:bg-zinc-800/70'
                            : isPicked
                              ? 'border-[#0D7A53]/60 dark:border-emerald-500/60 bg-emerald-50/30 dark:bg-emerald-950/20'
                              : 'border-stone-200 dark:border-zinc-800 hover:border-stone-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleTogglePlateSelection(plate.id)}
                          aria-pressed={isPicked}
                          aria-label={`${isPicked ? 'Remove' : 'Add'} ${plate.label} from mini-set`}
                          className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isPicked
                              ? 'bg-[#0D7A53] border-[#0D7A53] text-white'
                              : 'border-stone-300 dark:border-zinc-600 text-transparent hover:border-stone-500'
                          }`}
                        >
                          <Check size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isPicked) {
                              handleTogglePlateSelection(plate.id);
                            } else {
                              setActivePlateId(plate.id);
                            }
                          }}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          {plate.imageUrl ? (
                            <img
                              src={plate.imageUrl}
                              alt={plate.label}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-md object-cover shrink-0 border border-stone-200 dark:border-zinc-700"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-md bg-stone-100 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 flex items-center justify-center shrink-0 text-[10px] font-mono text-stone-500">
                              TXT
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-stone-900 dark:text-zinc-100 truncate">
                              {plate.label}
                            </div>
                            <div className="text-[11px] text-stone-500 dark:text-zinc-400 truncate">
                              {plate.headline}
                            </div>
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 2. Aspect & Format Presets */}
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                  2. Aspect & Format Preset
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(Object.keys(SHARE_CARD_ASPECTS) as ShareCardAspectPreset[]).map((key) => {
                    const preset = SHARE_CARD_ASPECTS[key];
                    const selected = aspect === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-testid={`share-kit-aspect-${key}`}
                        onClick={() => setAspect(key)}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400 dark:hover:border-zinc-600 text-stone-800 dark:text-zinc-200'
                        }`}
                      >
                        <div className="text-xs font-mono font-semibold tabular-nums">
                          {preset.shortLabel}
                        </div>
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            selected
                              ? 'text-stone-300 dark:text-zinc-700'
                              : 'text-stone-500 dark:text-zinc-400'
                          }`}
                        >
                          {preset.usage.split('&')[0].trim()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 3. Editorial Card Templates */}
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                  3. Print-House Template
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(SHARE_CARD_TEMPLATES) as ShareCardTemplateId[]).map((key) => {
                    const tpl = SHARE_CARD_TEMPLATES[key];
                    const selected = templateId === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-testid={`share-kit-template-${key}`}
                        onClick={() => setTemplateId(key)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-50 dark:bg-zinc-800/80'
                            : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                            {tpl.label}
                          </span>
                          <span
                            className="w-4 h-4 rounded-sm border border-stone-300 dark:border-zinc-600 shrink-0"
                            style={{ backgroundColor: tpl.bgHex }}
                            aria-hidden="true"
                          />
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-zinc-400 mt-1 leading-snug">
                          {tpl.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 4. Pull-Quote / Thesis Excerpt Override for Active Card */}
              {activePlate && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="share-kit-pull-quote"
                      className="text-sm font-medium text-stone-900 dark:text-zinc-100"
                    >
                      4. Pull-Quote / Thesis Line ({activePlate.label})
                    </label>
                    {customPullQuotes[activePlate.id] !== undefined && (
                      <button
                        type="button"
                        onClick={() =>
                          setCustomPullQuotes((prev) => {
                            const next = { ...prev };
                            delete next[activePlate.id];
                            return next;
                          })
                        }
                        className="text-[11px] text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={11} aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                  <textarea
                    id="share-kit-pull-quote"
                    rows={3}
                    value={customPullQuotes[activePlate.id] ?? activePlate.excerpt}
                    onChange={(e) =>
                      setCustomPullQuotes((prev) => ({
                        ...prev,
                        [activePlate.id]: e.target.value,
                      }))
                    }
                    placeholder="Concise thesis line or pull-quote from this plate..."
                    className="w-full rounded-xl border border-stone-200 dark:border-zinc-700 bg-stone-50/70 dark:bg-zinc-950 px-3 py-2 text-xs text-stone-900 dark:text-zinc-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0D7A53]/30"
                  />
                </div>
              )}

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 5. Toggleable Metadata Stamps & QR Bundle */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                    5. Metadata Stamps & QR Mark
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('qr')}
                    className="text-xs text-[#0D7A53] dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Style QR</span>
                    <ArrowUpRight size={12} aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      ['showIssueTag', 'Issue / Edition Stamp'],
                      ['showHandleCredit', 'Handle / Stand Credit'],
                      ['showExcerpt', 'Brief Excerpt / Pull-Quote'],
                      ['showStarTags', 'Linked *Star-Tag Credit'],
                      ['includeQrCode', 'Bundle Styled QR on Card'],
                    ] as Array<[keyof ShareKitCardStamps, string]>
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex items-center gap-2.5 py-1.5 text-stone-700 dark:text-zinc-300 cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={stamps[field]}
                        onChange={(e) =>
                          setStamps((prev) => ({ ...prev, [field]: e.target.checked }))
                        }
                        className="w-4 h-4 rounded border-stone-300 text-[#0D7A53] focus:ring-[#0D7A53]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* ====================================================================
            TAB 2: QR STUDIO (DESIGN, CONTRAST/SCANNABILITY & PRINT ROUTING)
           ==================================================================== */}
        {activeTab === 'qr' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Stage: Live Graphic QR Mark & Scannability Verification */}
            <section className="lg:col-span-6 space-y-5">
              <div className="rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-100/80 dark:bg-zinc-900/70 p-6 sm:p-8 flex flex-col items-center space-y-6">
                <div className="w-full flex items-center justify-between text-xs font-mono text-stone-500 dark:text-zinc-400">
                  <span>{activeDestinationMeta.label}</span>
                  <span className="tabular-nums">
                    ECC {qrScannability.effectiveEcc} · Quiet Zone {qrConfig.quietZone}m
                  </span>
                </div>

                {/* Live Crisp Vector SVG Preview */}
                <div
                  data-testid="share-kit-qr-preview"
                  className="w-full max-w-[360px] mx-auto shadow-lg border border-stone-300/70 dark:border-zinc-700 bg-white overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: styledQrSvg }}
                />

                {/* Live Scannability & Contrast Readout (Non-Hue-Only) */}
                <div
                  data-testid="share-kit-qr-scannability"
                  className={`w-full rounded-xl border p-4 space-y-2 text-xs ${
                    qrScannability.status === 'optimal'
                      ? 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-800'
                      : qrScannability.status === 'caution'
                        ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                        : 'bg-red-50/80 dark:bg-red-950/30 border-red-300 dark:border-red-800'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-stone-900 dark:text-zinc-100">
                      {qrScannability.status === 'optimal' ? (
                        <CheckCircle2
                          size={15}
                          className="text-[#0D7A53] dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          size={15}
                          className={
                            qrScannability.status === 'risk'
                              ? 'text-red-600 dark:text-red-400 shrink-0'
                              : 'text-amber-600 dark:text-amber-400 shrink-0'
                          }
                          aria-hidden="true"
                        />
                      )}
                      <span>{qrScannability.label}</span>
                    </div>

                    <div className="flex items-center gap-3 font-mono tabular-nums text-stone-600 dark:text-zinc-300">
                      <span>Contrast {qrScannability.contrastRatio.toFixed(1)}:1</span>
                      {qrScannability.status !== 'optimal' && (
                        <button
                          type="button"
                          onClick={handleFixQrContrast}
                          className="underline text-[#0D7A53] dark:text-emerald-400 font-sans font-medium cursor-pointer"
                        >
                          Fix Contrast
                        </button>
                      )}
                    </div>
                  </div>

                  {qrScannability.issues.length > 0 ? (
                    <ul className="space-y-1 text-stone-600 dark:text-zinc-300 list-disc pl-4">
                      {qrScannability.issues.map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-stone-600 dark:text-zinc-400">
                      High optical contrast and safe quiet-zone margins verified for camera scanning on screens, zine inserts, and exhibition placards.
                    </p>
                  )}
                </div>

                {/* Standalone Export & Print Actions */}
                <div className="w-full pt-2 border-t border-stone-200 dark:border-zinc-800 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="share-kit-qr-download-svg"
                      onClick={handleDownloadQrSvg}
                      className="h-10 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} aria-hidden="true" />
                      <span>Download SVG</span>
                    </button>
                    <button
                      type="button"
                      data-testid="share-kit-qr-download-png"
                      onClick={() => void handleDownloadQrPng()}
                      className="h-10 px-4 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} aria-hidden="true" />
                      <span>Download 300-DPI PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStamps((prev) => ({ ...prev, includeQrCode: true }));
                        setActiveTab('cards');
                        setNotice('Styled QR mark is bundled onto your Share Cards.');
                      }}
                      className="h-10 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:border-[#0D7A53] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Apply to Share Cards
                    </button>
                  </div>

                  {/* Physical Print Sheet Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-mono text-stone-500 dark:text-zinc-400 mr-1">
                        Print Sheet
                      </span>
                      {(
                        [
                          ['single', '1-Up Placard'],
                          ['quad', '4-Up Cards'],
                          ['stickers', '9-Up Inserts'],
                        ] as Array<[QrPrintLayout, string]>
                      ).map(([layoutKey, label]) => (
                        <button
                          key={layoutKey}
                          type="button"
                          onClick={() => setPrintLayout(layoutKey)}
                          className={`h-8 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            printLayout === layoutKey
                              ? 'bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 text-stone-600 dark:text-zinc-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handlePrintQrSheet}
                      className="h-8 px-3 rounded-md border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-stone-800 dark:text-zinc-200 hover:border-stone-500 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Printer size={12} aria-hidden="true" />
                      <span>Print Sheet</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Right Column: QR Destination, Palette & Geometry Controls */}
            <aside className="lg:col-span-6 space-y-6 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6">
              {/* 1. Destination Routing */}
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                  1. Routing Destination
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DESTINATION_OPTIONS.map((opt) => {
                    const active = qrConfig.destinationType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`share-kit-qr-dest-${opt.id}`}
                        onClick={() =>
                          setQrConfig((prev) => ({ ...prev, destinationType: opt.id }))
                        }
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-50 dark:bg-zinc-800/80'
                            : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="text-xs font-medium text-stone-900 dark:text-zinc-100">
                          {opt.label}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-zinc-400 mt-0.5">
                          {opt.description}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {qrConfig.destinationType === 'custom' && (
                  <input
                    type="url"
                    value={qrConfig.customUrl}
                    onChange={(e) =>
                      setQrConfig((prev) => ({ ...prev, customUrl: e.target.value }))
                    }
                    placeholder="https://mimi.you/..."
                    className="w-full h-10 rounded-xl border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-3 text-xs font-mono text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#0D7A53]/30"
                  />
                )}

                <div className="flex items-center justify-between gap-2 text-xs font-mono text-stone-500 dark:text-zinc-400 pt-1">
                  <span className="truncate">{qrDestinationUrl}</span>
                  <a
                    href={qrDestinationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-stone-700 dark:text-zinc-300 hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Test Link</span>
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                </div>
              </div>

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 2. Ink & Paper Palette Pairings */}
              <div className="space-y-3">
                <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                  2. Ink & Paper Palette
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {QR_PALETTE_PRESETS.map((p) => {
                    const selected =
                      qrConfig.paletteId === p.id &&
                      qrConfig.fgHex.toLowerCase() === p.fgHex.toLowerCase() &&
                      qrConfig.bgHex.toLowerCase() === p.bgHex.toLowerCase();
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setQrConfig((prev) => ({
                            ...prev,
                            paletteId: p.id,
                            fgHex: p.fgHex,
                            bgHex: p.bgHex,
                          }))
                        }
                        className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-50 dark:bg-zinc-800'
                            : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-5 h-5 rounded border border-stone-300 flex items-center justify-center shrink-0"
                            style={{ backgroundColor: p.bgHex }}
                            aria-hidden="true"
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-[2px]"
                              style={{ backgroundColor: p.fgHex }}
                            />
                          </span>
                          <span className="text-xs font-medium text-stone-800 dark:text-zinc-200 truncate">
                            {p.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Foreground / Background Color Pickers */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-800 text-xs">
                    <span className="text-stone-600 dark:text-zinc-400">Ink Color</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] uppercase tabular-nums">
                        {qrConfig.fgHex}
                      </span>
                      <input
                        type="color"
                        value={qrConfig.fgHex}
                        onChange={(e) =>
                          setQrConfig((prev) => ({
                            ...prev,
                            paletteId: 'custom',
                            fgHex: e.target.value,
                          }))
                        }
                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </div>
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-800 text-xs">
                    <span className="text-stone-600 dark:text-zinc-400">Paper Tone</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] uppercase tabular-nums">
                        {qrConfig.bgHex}
                      </span>
                      <input
                        type="color"
                        value={qrConfig.bgHex}
                        onChange={(e) =>
                          setQrConfig((prev) => ({
                            ...prev,
                            paletteId: 'custom',
                            bgHex: e.target.value,
                          }))
                        }
                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </div>
                  </label>
                </div>
              </div>

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 3. Module Geometry & Corner Finder Styling */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                    3. Module Geometry
                  </h2>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['square', 'Square'],
                        ['rounded', 'Rounded'],
                        ['dots', 'Dots'],
                      ] as Array<[QrModuleStyle, string]>
                    ).map(([styleKey, label]) => (
                      <button
                        key={styleKey}
                        type="button"
                        onClick={() =>
                          setQrConfig((prev) => ({ ...prev, moduleStyle: styleKey }))
                        }
                        className={`flex-1 h-9 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          qrConfig.moduleStyle === styleKey
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                    4. Corner Eyes
                  </h2>
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ['sharp', 'Sharp'],
                        ['rounded', 'Rounded'],
                        ['framed', 'Framed'],
                      ] as Array<[QrCornerStyle, string]>
                    ).map(([cornerKey, label]) => (
                      <button
                        key={cornerKey}
                        type="button"
                        onClick={() =>
                          setQrConfig((prev) => ({ ...prev, cornerStyle: cornerKey }))
                        }
                        className={`flex-1 h-9 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          qrConfig.cornerStyle === cornerKey
                            ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <hr className="border-stone-200 dark:border-zinc-800" />

              {/* 5. Center Emblem, Quiet Zone & Framing */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h2 className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                      5. Center Emblem
                    </h2>
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          ['none', 'None'],
                          ['monogram', 'Monogram'],
                          ['edition', 'Edition'],
                        ] as Array<[QrCenterMarkMode, string]>
                      ).map(([modeKey, label]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() =>
                            setQrConfig((prev) => ({
                              ...prev,
                              centerMarkMode: modeKey,
                              centerLabel:
                                modeKey === 'edition'
                                  ? shareCtx.issueShortCode
                                  : modeKey === 'monogram'
                                    ? prev.centerLabel || 'M'
                                    : prev.centerLabel,
                            }))
                          }
                          className={`flex-1 h-9 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            qrConfig.centerMarkMode === modeKey
                              ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {qrConfig.centerMarkMode !== 'none' && (
                    <div className="space-y-2">
                      <label
                        htmlFor="qr-center-label"
                        className="text-sm font-medium text-stone-900 dark:text-zinc-100 block"
                      >
                        Emblem Stamp (1–5 chars)
                      </label>
                      <input
                        id="qr-center-label"
                        type="text"
                        maxLength={5}
                        value={qrConfig.centerLabel}
                        onChange={(e) =>
                          setQrConfig((prev) => ({ ...prev, centerLabel: e.target.value }))
                        }
                        className="w-full h-9 rounded-lg border border-stone-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-950 px-3 text-xs font-mono uppercase text-stone-900 dark:text-zinc-100"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="qr-quiet-zone"
                        className="font-medium text-stone-800 dark:text-zinc-200"
                      >
                        Quiet Zone Margin
                      </label>
                      <span className="font-mono tabular-nums text-stone-500">
                        {qrConfig.quietZone} modules
                      </span>
                    </div>
                    <input
                      id="qr-quiet-zone"
                      type="range"
                      min={2}
                      max={6}
                      step={1}
                      value={qrConfig.quietZone}
                      onChange={(e) =>
                        setQrConfig((prev) => ({ ...prev, quietZone: Number(e.target.value) }))
                      }
                      className="w-full accent-[#0D7A53]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-stone-800 dark:text-zinc-200 block">
                      Error Correction
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(['M', 'Q', 'H'] as QrErrorCorrectionLevel[]).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          disabled={qrConfig.centerMarkMode !== 'none' && lvl !== 'H'}
                          onClick={() =>
                            setQrConfig((prev) => ({ ...prev, errorCorrectionLevel: lvl }))
                          }
                          className={`flex-1 h-8 rounded-md border text-xs font-mono transition-colors cursor-pointer disabled:opacity-40 ${
                            qrScannability.effectiveEcc === lvl
                              ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                              : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-xs text-stone-700 dark:text-zinc-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={qrConfig.includeFrameCaption}
                    onChange={(e) =>
                      setQrConfig((prev) => ({ ...prev, includeFrameCaption: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-stone-300 text-[#0D7A53] focus:ring-[#0D7A53]"
                  />
                  <span>Include editorial placard border, edition title, and scan caption</span>
                </label>
              </div>
            </aside>
          </div>
        )}

        {/* ====================================================================
            TAB 3: CROSS-FUNCTIONAL SHARE EXECUTIONS & PROMOTION PLAYBOOKS
           ==================================================================== */}
        {activeTab === 'executions' && (
          <section className="space-y-6">
            {/* Promotion Angle Switcher & Source Context Strip */}
            <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <h2 className="text-base font-medium text-stone-900 dark:text-zinc-100">
                  Promotion Angle & Source Framing
                </h2>
                <p className="text-xs text-stone-500 dark:text-zinc-400">
                  Derived directly from <span className="text-stone-800 dark:text-zinc-200 font-medium">{shareCtx.title}</span>
                  {shareCtx.starTags.length > 0
                    ? ` · ${shareCtx.starTags.slice(0, 4).join(' · ')}`
                    : ''}
                  {shareCtx.specimenNames.length > 0
                    ? ` · Specimens: ${shareCtx.specimenNames.slice(0, 2).join(', ')}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {PROMOTION_ANGLES.map((ang) => {
                  const selected = promotionAngle === ang.id;
                  return (
                    <button
                      key={ang.id}
                      type="button"
                      data-testid={`share-kit-angle-${ang.id}`}
                      onClick={() => {
                        setPromotionAngle(ang.id);
                        setCustomChannelCopy({});
                      }}
                      className={`h-10 px-4 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'border-stone-900 dark:border-zinc-100 bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                          : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-stone-400'
                      }`}
                    >
                      {ang.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    const md = buildShareKitCopyMarkdown(shareCtx, executions, qrDestinationUrl);
                    downloadTextAsset(
                      `${shareCtx.slug}-share-copy.md`,
                      md,
                      'text/markdown;charset=utf-8'
                    );
                    setNotice('Downloaded full promotion copy playbook (.md).');
                  }}
                  className="h-10 px-3.5 rounded-xl border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:border-stone-500 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Copy Playbook (.md)</span>
                </button>
              </div>
            </div>

            {/* 4 Channel-Specific Execution Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {executions.map((ex) => {
                const isEdited = customChannelCopy[ex.id] !== undefined;
                return (
                  <article
                    key={ex.id}
                    data-testid={`share-kit-execution-${ex.id}`}
                    className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-mono text-stone-500 dark:text-zinc-400">
                            {ex.recommendedAspect} · {ex.formatNote}
                          </div>
                          <h3 className="font-serif text-xl text-stone-900 dark:text-zinc-50 mt-1">
                            {ex.channelLabel}
                          </h3>
                        </div>
                        {isEdited && (
                          <button
                            type="button"
                            onClick={() =>
                              setCustomChannelCopy((prev) => {
                                const next = { ...prev };
                                delete next[ex.id];
                                return next;
                              })
                            }
                            className="text-[11px] text-stone-500 hover:text-stone-900 dark:hover:text-zinc-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw size={11} aria-hidden="true" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>

                      <textarea
                        rows={5}
                        aria-label={`${ex.channelLabel} promotional copy`}
                        value={ex.copy}
                        onChange={(e) =>
                          setCustomChannelCopy((prev) => ({
                            ...prev,
                            [ex.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950 p-3 text-xs text-stone-800 dark:text-zinc-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0D7A53]/30"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-200/80 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => {
                          setAspect(ex.recommendedAspect);
                          setActiveTab('cards');
                        }}
                        className="h-9 px-3 rounded-lg border border-stone-200 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:border-stone-500 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon size={12} aria-hidden="true" />
                        <span>Open {ex.recommendedAspect} Card</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(`exec_${ex.id}`, ex.copy, ex.channelLabel)
                          }
                          className="h-9 px-3 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === `exec_${ex.id}` ? (
                            <Check size={12} aria-hidden="true" />
                          ) : (
                            <Copy size={12} aria-hidden="true" />
                          )}
                          <span>{copiedKey === `exec_${ex.id}` ? 'Copied' : 'Copy Pitch'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleExportChannelPair(ex.id, ex.recommendedAspect, ex.copy)
                          }
                          className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-[#0D7A53] dark:text-emerald-400 hover:border-[#0D7A53] transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download size={12} aria-hidden="true" />
                          <span>Card + Copy</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export default LoomShareKitStudio;
