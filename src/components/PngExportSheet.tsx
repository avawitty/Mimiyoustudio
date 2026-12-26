import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquareText,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { openGoogleDriveSaveModal } from './GoogleDriveSaveModal';
import { useOptionalTheme } from '../contexts/ThemeContext';
import { useOptionalUser } from '../contexts/UserContext';
import {
  closePngExportSheet,
  copyPngAssetToClipboard,
  createPngExportAsset,
  detectPwaDistributionCapabilities,
  ExportFormatMode,
  ExportOrientation,
  ExportPaperSize,
  ExportSocialAspect,
  ExportVisualTheme,
  formatByteSize,
  PngDistributionRequest,
  PngExportAsset,
  resolveExportDimensions,
  sanitizePngFilename,
  sharePngAssetsViaWebShare,
  subscribePngExportSheet,
  triggerPngBlobDownload,
  updateActivePngExportRequest,
} from '../utils/pngExportEngine';
import {
  renderSocialSharePreview1200x630ToPngBlob,
  resolveSocialPreviewPaletteColors,
  resolveSocialPreviewSpecFromRequest,
  SOCIAL_PREVIEW_OG_HEIGHT,
  SOCIAL_PREVIEW_OG_WIDTH,
  SOCIAL_PREVIEW_TEMPLATES,
  SocialPreviewTemplateId,
  SocialPreviewWatermarkMode,
} from '../utils/socialShareCard9x16';

const SOCIAL_ASPECT_OPTIONS: Array<{
  id: ExportSocialAspect;
  label: string;
  detail: string;
}> = [
  { id: '4:5', label: '4:5 Feed', detail: '1080×1350' },
  { id: '9:16', label: '9:16 Story', detail: '1080×1920' },
  { id: '1:1', label: '1:1 Square', detail: '1080×1080' },
  { id: '16:9', label: '16:9 Wide', detail: '1920×1080' },
];

const VISUAL_THEME_OPTIONS: Array<{
  id: ExportVisualTheme;
  label: string;
  swatchBg: string;
  swatchBorder: string;
  swatchDot: string;
}> = [
  {
    id: 'alabaster',
    label: 'Alabaster',
    swatchBg: '#FFFFFF',
    swatchBorder: '#D8D3CA',
    swatchDot: '#0D7A53',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    swatchBg: '#141413',
    swatchBorder: '#32302C',
    swatchDot: '#27B882',
  },
  {
    id: 'fullbleed',
    label: 'Full-Bleed',
    swatchBg: 'linear-gradient(155deg, #2C302E 0%, #10100F 100%)',
    swatchBorder: '#3F4240',
    swatchDot: '#4BE0A8',
  },
  {
    id: 'parchment',
    label: 'Parchment',
    swatchBg: '#F6EFE2',
    swatchBorder: '#D7CCB9',
    swatchDot: '#0F7A52',
  },
];

interface GeneratedSocialPreviewState {
  asset: PngExportAsset;
  url: string;
  title: string;
  excerpt: string;
  paletteName: string;
  swatches: [string, string, string, string, string];
  watermarkLabel: string | null;
  template: SocialPreviewTemplateId;
}

export const PngExportSheet: React.FC = () => {
  const themeCtx = useOptionalTheme();
  const currentPalette = themeCtx?.currentPalette;
  const userCtx = useOptionalUser();

  const [request, setRequest] = useState<PngDistributionRequest | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedPaperSize, setSelectedPaperSize] = useState<ExportPaperSize>('a4');
  const [selectedOrientation, setSelectedOrientation] = useState<ExportOrientation>('portrait');
  const [selectedSocialAspect, setSelectedSocialAspect] = useState<ExportSocialAspect>('4:5');
  const [selectedTheme, setSelectedTheme] = useState<ExportVisualTheme>('alabaster');
  const [captionDraft, setCaptionDraft] = useState('');
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);

  const [socialPreview, setSocialPreview] = useState<GeneratedSocialPreviewState | null>(null);
  const [socialTemplate, setSocialTemplate] =
    useState<SocialPreviewTemplateId>('editorial-collage');
  const [includeWatermark, setIncludeWatermark] = useState<boolean>(true);
  const [watermarkMode, setWatermarkMode] = useState<SocialPreviewWatermarkMode>('wordmark');
  const [isGeneratingSocialPreview, setIsGeneratingSocialPreview] = useState(false);
  const [socialPreviewError, setSocialPreviewError] = useState<string | null>(null);
  const [copiedSocialPreview, setCopiedSocialPreview] = useState(false);
  const [isSharingSocialPreview, setIsSharingSocialPreview] = useState(false);

  const lastRequestIdRef = useRef<string | null>(null);
  const socialPreviewCardRef = useRef<HTMLDivElement | null>(null);

  const caps = useMemo(() => detectPwaDistributionCapabilities(), []);
  const activePalettePreview = useMemo(
    () => resolveSocialPreviewPaletteColors(currentPalette),
    [currentPalette]
  );

  const resolvedUserHandle = useMemo(() => {
    const profileHandle = String(userCtx?.profile?.handle || '')
      .trim()
      .replace(/^@+/, '');
    if (profileHandle) return profileHandle;
    const creatorLine = String(request?.socialPreviewContext?.creatorLine || '');
    const match = creatorLine.match(/@([a-zA-Z0-9_.-]{2,32})/);
    return match ? match[1].toLowerCase() : '';
  }, [userCtx?.profile?.handle, request?.socialPreviewContext?.creatorLine]);

  useEffect(() => {
    return subscribePngExportSheet((next) => {
      const nextId = next?.id ?? null;
      const isNewRequest = nextId !== lastRequestIdRef.current;
      lastRequestIdRef.current = nextId;

      setRequest(next);
      setActiveIndex(0);
      setStatusMessage(null);
      setGenerationError(null);
      setCopiedId(null);
      setCopiedCaption(false);
      setIsGenerating(false);
      setCaptionDraft(next?.captionText || '');

      if (isNewRequest) {
        setSocialPreview(null);
        setSocialPreviewError(null);
        setCopiedSocialPreview(false);
        setIsGeneratingSocialPreview(false);
      }

      if (next?.layoutConfig) {
        setSelectedPaperSize(next.layoutConfig.paperSize || 'a4');
        setSelectedOrientation(next.layoutConfig.orientation || 'portrait');
        setSelectedSocialAspect(
          next.layoutConfig.socialAspect ||
            (next.formatMode === '4:5' ||
            next.formatMode === '9:16' ||
            next.formatMode === '1:1' ||
            next.formatMode === '16:9'
              ? next.formatMode
              : '4:5')
        );
        setSelectedTheme(next.layoutConfig.theme || 'alabaster');
      } else {
        setSelectedPaperSize('a4');
        setSelectedOrientation('portrait');
        setSelectedSocialAspect('4:5');
        setSelectedTheme('alabaster');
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

  // Revoke social share preview object URL cleanly when replaced or unmounted
  useEffect(() => {
    const urlToRevoke = socialPreview?.url;
    return () => {
      if (urlToRevoke) {
        try {
          URL.revokeObjectURL(urlToRevoke);
        } catch {
          // Ignore revoke failures
        }
      }
    };
  }, [socialPreview?.url]);

  // Keyboard navigation: Escape closes sheet, Left/Right steps carousel slides
  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT');
      if (e.key === 'Escape' && !isGenerating) {
        closePngExportSheet();
      } else if (!isEditingText && request.assets.length > 1) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActiveIndex((prev) => (prev + 1) % request.assets.length);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActiveIndex((prev) => (prev - 1 + request.assets.length) % request.assets.length);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [request, isGenerating]);

  if (!request) return null;

  const hasAssets = request.assets.length > 0;
  const canConfigure = Boolean(request.generateAssets);
  if (!hasAssets && !canConfigure) return null;

  const formatMode = request.formatMode || 'plate-a4';
  const showSocialPresets = Boolean(request.supportsSocialPresets);
  const showThemeControl = request.supportsThemes ?? showSocialPresets;
  const showPaperSizeControl =
    request.supportsPaperSize ?? (!showSocialPresets && formatMode === 'plate-a4');
  const showOrientationControl = request.supportsOrientation ?? !showSocialPresets;

  const effectiveFormat: ExportFormatMode = showSocialPresets
    ? selectedSocialAspect
    : formatMode;
  const effectiveOrientation: ExportOrientation = showSocialPresets
    ? selectedSocialAspect === '16:9'
      ? 'landscape'
      : 'portrait'
    : selectedOrientation;

  const resolvedSpec = resolveExportDimensions({
    format: effectiveFormat,
    paperSize: selectedPaperSize,
    orientation: effectiveOrientation,
  });

  const isConfigChanged = Boolean(
    hasAssets &&
      request.layoutConfig &&
      ((showPaperSizeControl && request.layoutConfig.paperSize !== selectedPaperSize) ||
        (showOrientationControl && request.layoutConfig.orientation !== selectedOrientation) ||
        (showSocialPresets &&
          (request.layoutConfig.socialAspect || formatMode) !== selectedSocialAspect) ||
        (showThemeControl && (request.layoutConfig.theme || 'alabaster') !== selectedTheme))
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
        orientation: effectiveOrientation,
        socialAspect: showSocialPresets ? selectedSocialAspect : undefined,
        theme: showThemeControl ? selectedTheme : undefined,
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
          orientation: effectiveOrientation,
          socialAspect: showSocialPresets ? selectedSocialAspect : current.layoutConfig?.socialAspect,
          theme: showThemeControl ? selectedTheme : current.layoutConfig?.theme,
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
          : `Rendered ${generated.length} slides (${resolvedSpec.pageSizeLabel}).`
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
        text: captionDraft.trim() || request.shareText || request.subtitle || request.title,
      });
      if (result.ok) {
        flashStatus(
          targetAssets.length > 1
            ? `Shared ${targetAssets.length} slides via native share sheet.`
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

  const handleCopyCaption = async () => {
    const text = captionDraft.trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedCaption(true);
        flashStatus('Post caption copied to clipboard.');
        setTimeout(() => setCopiedCaption(false), 2200);
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedCaption(true);
      flashStatus('Post caption copied to clipboard.');
      setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      flashStatus('Select the caption text to copy manually.');
    }
  };

  const handleGenerateSocialSharePreview = async (overrides?: {
    template?: SocialPreviewTemplateId;
    includeWatermark?: boolean;
    watermarkMode?: SocialPreviewWatermarkMode;
  }) => {
    if (!request || isGeneratingSocialPreview) return;
    const nextTemplate = overrides?.template ?? socialTemplate;
    const nextIncludeWatermark = overrides?.includeWatermark ?? includeWatermark;
    const nextWatermarkMode = overrides?.watermarkMode ?? watermarkMode;
    setIsGeneratingSocialPreview(true);
    setSocialPreviewError(null);
    setCopiedSocialPreview(false);
    try {
      const spec = resolveSocialPreviewSpecFromRequest(request, captionDraft);
      const rendered = await renderSocialSharePreview1200x630ToPngBlob({
        spec,
        palette: currentPalette,
        template: nextTemplate,
        includeWatermark: nextIncludeWatermark,
        watermarkMode: nextWatermarkMode,
        userHandle: resolvedUserHandle || null,
      });
      const templateLabel =
        SOCIAL_PREVIEW_TEMPLATES.find((t) => t.id === rendered.template)?.label ||
        rendered.template;
      const filename = sanitizePngFilename(
        `mimi-${spec.title}-${rendered.template}-1200x630`,
        'mimi-social-preview-1200x630'
      );
      const asset = await createPngExportAsset({
        blob: rendered.blob,
        filename,
        width: rendered.width,
        height: rendered.height,
        label: `${spec.title} · Social Share Preview (${templateLabel})`,
        subtitle: `${rendered.paletteName} Palette · ${templateLabel} · ${SOCIAL_PREVIEW_OG_WIDTH}×${SOCIAL_PREVIEW_OG_HEIGHT}`,
        formatTag: rendered.formatTag,
      });
      const objectUrl = typeof URL !== 'undefined' ? URL.createObjectURL(asset.blob) : '';
      setSocialPreview({
        asset,
        url: objectUrl,
        title: spec.title,
        excerpt: spec.excerpt,
        paletteName: rendered.paletteName,
        swatches: rendered.swatches,
        watermarkLabel: rendered.watermarkLabel,
        template: rendered.template,
      });
      flashStatus(
        rendered.watermarkLabel
          ? `Generated ${rendered.width} × ${rendered.height} ${templateLabel} preview (${rendered.paletteName} · ${rendered.watermarkLabel}).`
          : `Generated ${rendered.width} × ${rendered.height} ${templateLabel} preview (${rendered.paletteName} · no watermark).`
      );
      if (!overrides) {
        setTimeout(() => {
          socialPreviewCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 60);
      }
    } catch (err) {
      setSocialPreviewError(
        err instanceof Error ? err.message : 'Unable to render 1200×630 social share preview.'
      );
    } finally {
      setIsGeneratingSocialPreview(false);
    }
  };

  const handleSelectSocialTemplate = (nextTemplate: SocialPreviewTemplateId) => {
    setSocialTemplate(nextTemplate);
    if (socialPreview) {
      void handleGenerateSocialSharePreview({
        template: nextTemplate,
        includeWatermark,
        watermarkMode,
      });
    }
  };

  const handleToggleWatermark = () => {
    const next = !includeWatermark;
    setIncludeWatermark(next);
    if (socialPreview) {
      void handleGenerateSocialSharePreview({
        template: socialTemplate,
        includeWatermark: next,
        watermarkMode,
      });
    }
  };

  const handleSelectWatermarkMode = (nextMode: SocialPreviewWatermarkMode) => {
    setWatermarkMode(nextMode);
    if (!includeWatermark) {
      setIncludeWatermark(true);
    }
    if (socialPreview) {
      void handleGenerateSocialSharePreview({
        template: socialTemplate,
        includeWatermark: true,
        watermarkMode: nextMode,
      });
    }
  };

  const handleDownloadSocialPreview = () => {
    if (!socialPreview) return;
    const ok = triggerPngBlobDownload(socialPreview.asset.blob, socialPreview.asset.filename);
    flashStatus(
      ok
        ? `Saved ${socialPreview.asset.filename} (${formatByteSize(socialPreview.asset.byteSize)}).`
        : 'Long-press the social preview image above to save it directly.'
    );
  };

  const handleCopySocialPreview = async () => {
    if (!socialPreview) return;
    const res = await copyPngAssetToClipboard(socialPreview.asset);
    if (res.ok) {
      setCopiedSocialPreview(true);
      flashStatus(`Copied ${socialPreview.asset.filename} to clipboard as PNG.`);
      setTimeout(() => setCopiedSocialPreview(false), 2200);
    } else {
      flashStatus(res.reason || 'Clipboard copy unavailable — use Download PNG.');
    }
  };

  const handleShareSocialPreview = async () => {
    if (!socialPreview || isSharingSocialPreview) return;
    setIsSharingSocialPreview(true);
    try {
      const result = await sharePngAssetsViaWebShare([socialPreview.asset], {
        title: socialPreview.title,
        text: `${socialPreview.title} — ${socialPreview.excerpt}`,
      });
      if (result.ok) {
        flashStatus(`Shared ${socialPreview.asset.filename}.`);
      } else if (!result.cancelled) {
        flashStatus(
          result.reason || 'Native sharing unavailable — use Download PNG or Copy PNG.'
        );
      }
    } finally {
      setIsSharingSocialPreview(false);
    }
  };

  const renderSocialSharePreviewSection = () => {
    const activeTemplateMeta =
      SOCIAL_PREVIEW_TEMPLATES.find((t) => t.id === socialTemplate) || SOCIAL_PREVIEW_TEMPLATES[2];
    const generatedTemplateLabel = socialPreview
      ? SOCIAL_PREVIEW_TEMPLATES.find((t) => t.id === socialPreview.template)?.label ||
        socialPreview.template
      : null;

    return (
      <div
        ref={socialPreviewCardRef}
        data-testid="png-social-preview-section"
        className="rounded-2xl border border-nous-border bg-nous-panel/75 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-[#34D399] font-bold">
              <Sparkles size={11} className="shrink-0" />
              <span>Open Graph Social Card</span>
              <span className="text-nous-subtle">·</span>
              <span className="text-nous-subtle tabular-nums">1200 × 630 px</span>
            </div>
            <p className="font-sans text-[11.5px] text-nous-subtle mt-0.5 leading-snug">
              Auto-styled with your active{' '}
              <span className="text-nous-text font-medium">{activePalettePreview.name}</span>{' '}
              palette, zine title, and generated editorial excerpt.
            </p>
          </div>

          <button
            type="button"
            data-testid="png-generate-social-preview-btn"
            disabled={isGeneratingSocialPreview || isGenerating}
            onClick={() => void handleGenerateSocialSharePreview()}
            className="px-3.5 py-2 rounded-full border border-nous-border bg-nous-surface hover:border-[#109E6C] text-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isGeneratingSocialPreview ? (
              <Loader2 size={12} className="animate-spin text-[#109E6C]" />
            ) : (
              <Sparkles size={12} className="text-[#109E6C]" />
            )}
            <span>
              {isGeneratingSocialPreview
                ? 'Generating Preview...'
                : 'Generate Social Share Preview'}
            </span>
            <span
              aria-hidden="true"
              className="inline-flex items-center -space-x-1 ml-0.5"
            >
              {activePalettePreview.swatches.slice(0, 3).map((hex, i) => (
                <span
                  key={`${hex}-${i}`}
                  className="w-2.5 h-2.5 rounded-full border border-nous-surface"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </span>
          </button>
        </div>

        {/* Social Preview Layout Template Selector */}
        <div className="space-y-1.5 pt-2 border-t border-nous-border/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-nous-subtle">
              Layout Template
            </span>
            <span className="font-sans text-[11px] text-nous-subtle">
              {activeTemplateMeta.description}
            </span>
          </div>
          <div
            role="group"
            aria-label="Social preview layout template"
            data-testid="png-social-template-selector"
            className="grid grid-cols-1 sm:grid-cols-3 gap-1.5"
          >
            {SOCIAL_PREVIEW_TEMPLATES.map((tpl) => {
              const active = socialTemplate === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  data-testid={`png-social-template-${tpl.id}`}
                  aria-pressed={active}
                  disabled={isGeneratingSocialPreview}
                  onClick={() => handleSelectSocialTemplate(tpl.id)}
                  className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2.5 ${
                    active
                      ? 'border-[#109E6C] bg-[#109E6C]/12 text-nous-text'
                      : 'border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
                  }`}
                >
                  {/* Miniature Layout Blueprint Glyph */}
                  <span
                    aria-hidden="true"
                    className={`w-8 h-5 rounded-[3px] border shrink-0 p-0.5 flex ${
                      active ? 'border-[#109E6C]/70 bg-nous-surface' : 'border-nous-border bg-nous-panel'
                    }`}
                  >
                    {tpl.id === 'minimalist' ? (
                      <span className="w-full h-full flex flex-col items-center justify-center gap-0.5">
                        <span className="w-3 h-[2px] rounded-full bg-current opacity-85" />
                        <span className="w-5 h-[1.5px] rounded-full bg-current opacity-40" />
                      </span>
                    ) : tpl.id === 'bold-typography' ? (
                      <span className="w-full h-full flex items-stretch gap-0.5">
                        <span className="flex-1 flex flex-col justify-center gap-0.5">
                          <span className="w-full h-[3px] rounded-[1px] bg-current opacity-90" />
                          <span className="w-3/4 h-[2px] rounded-[1px] bg-current opacity-60" />
                        </span>
                        <span
                          className="w-2 rounded-[1px]"
                          style={{ backgroundColor: activePalettePreview.accent }}
                        />
                      </span>
                    ) : (
                      <span className="w-full h-full flex items-stretch gap-0.5">
                        <span className="flex-1 flex flex-col justify-center gap-0.5">
                          <span className="w-full h-[2px] rounded-[1px] bg-current opacity-80" />
                          <span className="w-4/5 h-[1.5px] rounded-[1px] bg-current opacity-45" />
                        </span>
                        <span className="w-3 rounded-[1px] border border-current/40 bg-current/15" />
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[10px] font-semibold tracking-wide truncate">
                    {tpl.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Include Watermark Toggle + Wordmark / Handle Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-nous-border/70">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <button
              type="button"
              role="switch"
              aria-checked={includeWatermark}
              aria-label="Include Watermark"
              data-testid="png-social-preview-watermark-toggle"
              disabled={isGeneratingSocialPreview}
              onClick={handleToggleWatermark}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
                includeWatermark
                  ? 'bg-[#109E6C] border-[#0D7A53]'
                  : 'bg-nous-surface border-nous-border'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                  includeWatermark ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-nous-text font-semibold">
              Include Watermark
            </span>
          </label>

          {includeWatermark && (
            <div
              role="group"
              aria-label="Watermark style"
              className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-nous-border bg-nous-surface"
            >
              <button
                type="button"
                data-testid="png-watermark-mode-wordmark"
                aria-pressed={watermarkMode === 'wordmark'}
                disabled={isGeneratingSocialPreview}
                onClick={() => handleSelectWatermarkMode('wordmark')}
                className={`px-2.5 py-1 rounded-md font-serif italic text-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  watermarkMode === 'wordmark'
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Mimi::you
              </button>
              <button
                type="button"
                data-testid="png-watermark-mode-handle"
                aria-pressed={watermarkMode === 'handle'}
                disabled={isGeneratingSocialPreview || !resolvedUserHandle}
                title={
                  resolvedUserHandle
                    ? `Stamp @${resolvedUserHandle} on card`
                    : 'Sign in or set a handle to use handle watermark'
                }
                onClick={() => handleSelectWatermarkMode('handle')}
                className={`px-2.5 py-1 rounded-md font-mono text-[9.5px] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                  watermarkMode === 'handle'
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                {resolvedUserHandle ? `@${resolvedUserHandle}` : '@handle'}
              </button>
            </div>
          )}
        </div>

        {socialPreviewError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 font-mono text-[10px] flex items-center gap-2"
          >
            <AlertCircle size={12} className="shrink-0" />
            <span>{socialPreviewError}</span>
          </div>
        )}

        {socialPreview && (
          <div
            data-testid="png-social-preview-card"
            className="space-y-3 pt-1"
          >
            <div className="w-full rounded-xl overflow-hidden border border-nous-border bg-[#EAE5DC]/40 dark:bg-black/30 p-2">
              <img
                data-testid="png-social-preview-img"
                src={socialPreview.url}
                alt={`${socialPreview.title} — 1200×630 Social Share Preview`}
                className="w-full aspect-[1200/630] object-contain rounded-lg shadow-sm border border-nous-border/70"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 font-mono text-[9.5px] text-nous-subtle tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[#0D7A53] dark:text-[#34D399] font-bold uppercase tracking-wider">
                  PNG · 1200 × 630 px
                </span>
                <span aria-hidden="true">·</span>
                <span data-testid="png-social-preview-template-status">
                  {generatedTemplateLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatByteSize(socialPreview.asset.byteSize)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <span>{socialPreview.paletteName}</span>
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  {socialPreview.swatches.map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      className="w-2.5 h-2.5 rounded-xs border border-nous-border"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span data-testid="png-social-preview-watermark-status">
                {socialPreview.watermarkLabel
                  ? `Watermark: ${socialPreview.watermarkLabel}`
                  : 'No watermark'}
              </span>
            </div>
            <span className="truncate max-w-full opacity-80" title={socialPreview.asset.filename}>
              {socialPreview.asset.filename}
            </span>
          </div>

          <p
            data-testid="png-social-preview-excerpt"
            className="px-3 py-2 rounded-xl bg-nous-surface border border-nous-border/70 font-serif text-xs text-nous-subtle leading-relaxed"
          >
            “{socialPreview.excerpt}”
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="png-social-preview-download-btn"
              onClick={handleDownloadSocialPreview}
              className="px-3.5 py-2 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-mono text-[9.5px] font-bold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Download size={12} />
              <span>Download 1200×630 PNG</span>
            </button>

            {caps.canCopyPng && (
              <button
                type="button"
                data-testid="png-social-preview-copy-btn"
                onClick={() => void handleCopySocialPreview()}
                className="px-3.5 py-2 rounded-full border border-nous-border bg-nous-surface text-nous-text hover:border-nous-text font-mono text-[9.5px] font-bold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedSocialPreview ? (
                  <Check size={12} className="text-[#109E6C]" />
                ) : (
                  <Copy size={12} />
                )}
                <span>{copiedSocialPreview ? 'Copied PNG' : 'Copy PNG'}</span>
              </button>
            )}

            {caps.canShareFiles && (
              <button
                type="button"
                data-testid="png-social-preview-share-btn"
                disabled={isSharingSocialPreview}
                onClick={() => void handleShareSocialPreview()}
                className="px-3.5 py-2 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[9.5px] font-bold uppercase tracking-[0.15em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Share2 size={12} />
                <span>{isSharingSocialPreview ? 'Sharing...' : 'Share Card'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="png-social-preview-refresh-btn"
              disabled={isGeneratingSocialPreview}
              onClick={() => void handleGenerateSocialSharePreview()}
              className="px-3 py-2 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text hover:border-nous-text font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw size={11} />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      )}
    </div>
    );
  };

  const renderLayoutControls = (compactMode: boolean) => (
    <div
      data-testid="png-export-layout-controls"
      className={
        compactMode
          ? 'rounded-2xl border border-nous-border bg-nous-panel/70 p-3 flex flex-wrap items-center justify-between gap-2.5'
          : 'space-y-4'
      }
    >
      {/* Social Aspect Ratio Presets */}
      {showSocialPresets && (
        <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
            Social Format
          </span>
          <div
            role="group"
            aria-label="Social aspect ratio"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-surface"
          >
            {SOCIAL_ASPECT_OPTIONS.map((opt) => {
              const active = selectedSocialAspect === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`png-social-aspect-${opt.id}`}
                  aria-pressed={active}
                  disabled={isGenerating}
                  onClick={() => setSelectedSocialAspect(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    active
                      ? 'bg-[#109E6C] text-white font-semibold'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <span>{opt.label}</span>
                  {!compactMode && (
                    <span className={`ml-1.5 text-[8.5px] ${active ? 'text-white/85' : 'opacity-65'}`}>
                      {opt.detail}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Standard Paper Size + Orientation */}
      {(showPaperSizeControl || showOrientationControl) && (
        <div
          className={
            compactMode
              ? 'flex items-center gap-2.5 flex-wrap'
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
                      className={`px-3 py-1.5 rounded-lg font-mono text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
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
          )}
        </div>
      )}

      {/* Editorial Surface Theme Swatches */}
      {showThemeControl && (
        <div className={compactMode ? 'flex items-center gap-2 flex-wrap' : 'space-y-1.5'}>
          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle block">
            Visual Surface
          </span>
          <div
            role="group"
            aria-label="Visual card theme"
            className="inline-flex flex-wrap items-center gap-1.5"
          >
            {VISUAL_THEME_OPTIONS.map((t) => {
              const active = selectedTheme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`png-theme-${t.id}`}
                  aria-pressed={active}
                  disabled={isGenerating}
                  onClick={() => setSelectedTheme(t.id)}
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
                      background: t.swatchBg,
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
      )}

      {compactMode && isConfigChanged && (
        <button
          type="button"
          data-testid="png-export-regenerate-btn"
          disabled={isGenerating}
          onClick={() => void handleGenerateAssets()}
          className="px-3.5 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
          <span>{isGenerating ? 'RENDERING...' : 'REGENERATE PNG'}</span>
        </button>
      )}
    </div>
  );

  const schematicAspectClass =
    effectiveFormat === '4:5'
      ? 'w-44 aspect-[4/5]'
      : effectiveFormat === '1:1'
      ? 'w-44 aspect-square'
      : effectiveFormat === '16:9'
      ? 'w-64 aspect-[16/9]'
      : effectiveFormat === '9:16'
      ? effectiveOrientation === 'landscape'
        ? 'w-64 aspect-[16/9]'
        : 'w-32 aspect-[9/16]'
      : selectedPaperSize === 'letter'
      ? effectiveOrientation === 'landscape'
        ? 'w-56 aspect-[11/8.5]'
        : 'w-40 aspect-[8.5/11]'
      : effectiveOrientation === 'landscape'
      ? 'w-60 aspect-[297/210]'
      : 'w-40 aspect-[210/297]';

  const schematicThemeStyle =
    selectedTheme === 'obsidian'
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
      : selectedTheme === 'parchment'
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
      : selectedTheme === 'fullbleed'
      ? {
          card: 'bg-gradient-to-b from-[#2E3330] via-[#1C1E1D] to-[#0D0D0C] text-white border-[#3A3E3B]',
          rule: 'border-white/20',
          muted: 'text-white/75',
          accent: 'text-[#4BE0A8]',
          accentBg: 'bg-[#4BE0A8]',
          inkBg: 'bg-white/90',
          lineBg: 'bg-white/45',
          photoBg: 'bg-transparent',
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
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#0D7A53] dark:text-[#34D399] font-bold">
              <ImageIcon size={12} className="shrink-0" />
              <span>{hasAssets ? 'Post & Plate Studio' : 'Social & Plate Setup'}</span>
              <span className="text-nous-subtle">·</span>
              <span>
                {hasAssets
                  ? isBatch
                    ? `${request.assets.length} Slides Ready`
                    : 'PNG Ready'
                  : expectedCount > 1
                  ? `${expectedCount} Slides`
                  : 'Configure Canvas'}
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
                    className={`${schematicAspectClass} max-w-full ${schematicThemeStyle.card} border rounded-sm shadow-sm p-3 flex flex-col justify-between transition-all duration-200`}
                  >
                    <div
                      className={`flex items-center justify-between border-b ${schematicThemeStyle.rule} pb-1 font-mono text-[7px] uppercase tracking-widest ${schematicThemeStyle.muted}`}
                    >
                      <span>MIMI::YOU</span>
                      <span className={`${schematicThemeStyle.accent} font-semibold`}>
                        {showSocialPresets
                          ? selectedSocialAspect
                          : formatMode === '9:16'
                          ? selectedOrientation === 'landscape'
                            ? '16:9'
                            : '9:16'
                          : selectedPaperSize === 'letter'
                          ? 'LETTER'
                          : 'A4'}
                      </span>
                    </div>

                    {selectedTheme === 'fullbleed' ? (
                      <div className="flex-1 flex flex-col justify-end gap-1.5 py-2">
                        <div className={`h-1.5 w-10 ${schematicThemeStyle.accentBg}`} />
                        <div className={`h-2.5 w-4/5 ${schematicThemeStyle.inkBg}`} />
                        <div className={`h-1 w-full ${schematicThemeStyle.lineBg}`} />
                        <div className={`h-1 w-3/4 ${schematicThemeStyle.lineBg}`} />
                      </div>
                    ) : effectiveOrientation === 'landscape' ? (
                      <div className="flex-1 grid grid-cols-12 gap-2.5 py-2 items-stretch">
                        <div className={`col-span-7 rounded-[2px] ${schematicThemeStyle.photoBg}`} />
                        <div className="col-span-5 flex flex-col justify-center gap-1.5">
                          <div className={`h-1.5 w-10 ${schematicThemeStyle.accentBg}/80`} />
                          <div className={`h-2.5 w-full ${schematicThemeStyle.inkBg}`} />
                          <div className="border-l-2 border-[#109E6C] pl-1.5 space-y-1 mt-1">
                            <div className={`h-1 w-full ${schematicThemeStyle.lineBg}`} />
                            <div className={`h-1 w-4/5 ${schematicThemeStyle.lineBg}`} />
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
                      className={`flex items-center justify-between border-t ${schematicThemeStyle.rule} pt-1 font-mono text-[6.5px] uppercase tracking-wider ${schematicThemeStyle.muted}`}
                    >
                      <span>{showThemeControl ? selectedTheme : effectiveOrientation}</span>
                      <span className={schematicThemeStyle.accent}>PNG</span>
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
                    {showThemeControl && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{selectedTheme}</span>
                      </>
                    )}
                    {expectedCount > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{expectedCount} Slides</span>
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
                className="w-full py-3.5 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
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
                        ? `GENERATE ${expectedCount} ${resolvedSpec.formatTag} SLIDES`
                        : `GENERATE ${resolvedSpec.formatTag} PNG`}
                    </span>
                  </>
                )}
              </button>

              {statusMessage && (
                <div
                  data-testid="png-export-status"
                  className="px-3.5 py-2.5 rounded-xl border border-[#109E6C]/40 bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#34D399] font-mono text-[10px] tracking-wide flex items-center gap-2"
                >
                  <Check size={13} className="shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {renderSocialSharePreviewSection()}
            </>
          ) : (
            /* GENERATED PNG PREVIEW & DISTRIBUTION STAGE */
            activeAsset && (
              <>
                {canConfigure &&
                  (showPaperSizeControl ||
                    showOrientationControl ||
                    showSocialPresets ||
                    showThemeControl) &&
                  renderLayoutControls(true)}

                {generationError && (
                  <div
                    role="alert"
                    className="px-3.5 py-2.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 font-mono text-[10px] flex items-center gap-2"
                  >
                    <AlertCircle size={13} className="shrink-0" />
                    <span>{generationError}</span>
                  </div>
                )}

                {/* Preview Stage with Prev/Next Slide Stepping */}
                <div className="rounded-2xl border border-nous-border bg-nous-panel/70 p-3 sm:p-4 flex flex-col items-center justify-center gap-3">
                  {activePreviewUrl && (
                    <div className="relative w-full flex items-center justify-center bg-[#EAE5DC]/40 dark:bg-black/30 rounded-xl p-2 sm:p-3 overflow-hidden">
                      {isBatch && (
                        <button
                          type="button"
                          aria-label="Previous slide"
                          onClick={() =>
                            setActiveIndex(
                              (prev) => (prev - 1 + request.assets.length) % request.assets.length
                            )
                          }
                          className="absolute left-2.5 z-10 w-8 h-8 rounded-full bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                        >
                          <ChevronLeft size={16} />
                        </button>
                      )}
                      {activePreviewUrl && (
                        <img
                          data-testid="png-export-preview-img"
                          src={activePreviewUrl}
                          alt={activeAsset.label}
                          className="max-h-[42vh] w-auto max-w-full object-contain rounded-lg shadow-md border border-nous-border"
                        />
                      )}
                      {isBatch && (
                        <button
                          type="button"
                          aria-label="Next slide"
                          onClick={() =>
                            setActiveIndex((prev) => (prev + 1) % request.assets.length)
                          }
                          className="absolute right-2.5 z-10 w-8 h-8 rounded-full bg-nous-surface/90 border border-nous-border text-nous-text hover:border-nous-text flex items-center justify-center shadow-sm cursor-pointer transition-colors"
                        >
                          <ChevronRight size={16} />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Verified Format & Dimensions Bar */}
                  <div
                    data-testid="png-export-meta"
                    className="w-full flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-nous-subtle tabular-nums"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="text-[#0D7A53] dark:text-[#34D399] font-bold uppercase tracking-wider">
                        PNG{activeAsset.formatTag ? ` · ${activeAsset.formatTag}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeAsset.width} × {activeAsset.height} px
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatByteSize(activeAsset.byteSize)}</span>
                    </div>
                    <span
                      className="truncate max-w-full text-[9.5px] opacity-80"
                      title={activeAsset.filename}
                    >
                      {activeAsset.filename}
                    </span>
                  </div>
                </div>

                {/* Multi-Slide Carousel Strip */}
                {isBatch && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle tabular-nums">
                      <span className="flex items-center gap-1.5">
                        <Layers size={11} />
                        SLIDE {safeIndex + 1} / {request.assets.length}
                      </span>
                      <span className="truncate max-w-[60%]">{activeAsset.label}</span>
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
                          {previewUrls[idx] && (
                            <img
                              src={previewUrls[idx]}
                              alt={asset.label}
                              className={`${
                                asset.width > asset.height ? 'w-12 h-9' : 'w-9 h-11'
                              } object-cover rounded-md border border-nous-border shrink-0`}
                            />
                          )}
                          <div className="text-left">
                            <div className="font-mono text-[9.5px] font-bold uppercase tracking-wider">
                              {String(idx + 1).padStart(2, '0')}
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

                {/* Ready-to-Post Social Caption Box */}
                {captionDraft && (
                  <div className="rounded-2xl border border-nous-border bg-nous-panel/60 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-nous-subtle flex items-center gap-1.5">
                        <MessageSquareText size={11} className="text-[#0D7A53]" />
                        <span>Post Caption</span>
                      </span>
                      <button
                        type="button"
                        data-testid="png-export-copy-caption-btn"
                        onClick={() => void handleCopyCaption()}
                        className="px-2.5 py-1 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[9.5px] text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copiedCaption ? (
                          <Check size={11} className="text-[#109E6C]" />
                        ) : (
                          <Copy size={11} />
                        )}
                        <span>{copiedCaption ? 'Copied' : 'Copy Caption'}</span>
                      </button>
                    </div>
                    <textarea
                      aria-label="Editable post caption"
                      rows={3}
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-nous-surface border border-nous-border font-sans text-xs text-nous-text leading-relaxed focus:outline-none focus:border-[#109E6C] resize-none"
                    />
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
                      className="w-full py-3 px-4 rounded-full bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Share2 size={14} />
                      <span>
                        {isSharing
                          ? 'OPENING SHARE SHEET...'
                          : isBatch
                          ? `SHARE ALL (${request.assets.length} PNGs)`
                          : 'SHARE / SAVE TO PHOTOS'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="png-export-download-btn"
                    onClick={handleDownloadActive}
                    className={`w-full py-3 px-4 rounded-full font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap ${
                      caps.canShareFiles
                        ? 'border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text'
                        : 'bg-nous-text text-nous-base hover:opacity-90'
                    }`}
                  >
                    <Download size={14} />
                    <span>
                      {isBatch
                        ? `DOWNLOAD SLIDE ${String(safeIndex + 1).padStart(2, '0')}`
                        : 'DOWNLOAD PNG'}
                    </span>
                  </button>

                  {isBatch && (
                    <button
                      type="button"
                      data-testid="png-export-download-all-btn"
                      disabled={isDownloadingAll}
                      onClick={handleDownloadAll}
                      className="w-full py-2.5 px-4 rounded-full bg-nous-text text-nous-base hover:opacity-90 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap"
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
                      className="w-full py-2.5 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === activeAsset.id ? (
                        <Check size={13} className="text-[#109E6C]" />
                      ) : (
                        <Copy size={13} />
                      )}
                      <span>
                        {copiedId === activeAsset.id ? 'COPIED PNG' : 'COPY PNG TO CLIPBOARD'}
                      </span>
                    </button>
                  )}

                  {isBatch && caps.canShareFiles && (
                    <button
                      type="button"
                      data-testid="png-export-share-single-btn"
                      disabled={isSharing}
                      onClick={() => handleShare(false)}
                      className="w-full py-2.5 px-4 rounded-full border border-nous-border bg-nous-panel text-nous-text hover:border-nous-text font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <Share2 size={13} />
                      <span>SHARE ONLY SLIDE {String(safeIndex + 1).padStart(2, '0')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="png-export-save-drive-btn"
                    onClick={() => {
                      const filesToSave = isBatch ? request.assets : [activeAsset];
                      openGoogleDriveSaveModal({
                        title: isBatch
                          ? `Save ${filesToSave.length} PNGs to Google Drive`
                          : 'Save PNG to Google Drive',
                        description: `Upload ${
                          isBatch
                            ? `all ${filesToSave.length} rendered slides`
                            : `"${activeAsset.filename}"`
                        } directly to Google Drive.`,
                        defaultSubfolderPath: ['Mimi Archive', 'Image Exports'],
                        files: filesToSave.map((item) => ({
                          name: item.filename,
                          mimeType: item.blob.type || 'image/png',
                          content: item.blob,
                          byteSizeHint: item.byteSize,
                          description: item.label || request.title,
                        })),
                        onSaved: (res) => {
                          setStatusMessage(
                            `Saved ${res.uploadedFiles.length} ${
                              res.uploadedFiles.length === 1 ? 'PNG' : 'PNGs'
                            } to Google Drive folder "${res.folderName}".`
                          );
                        },
                      });
                    }}
                    className="w-full sm:col-span-2 py-2.5 px-4 rounded-full border border-[#109E6C]/45 bg-[#109E6C]/10 hover:bg-[#109E6C]/18 text-[#0D7A53] dark:text-[#34D399] font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <HardDrive size={13} />
                    <span>
                      {isBatch
                        ? `SAVE ALL (${request.assets.length} PNGs) TO GOOGLE DRIVE`
                        : 'SAVE PNG TO GOOGLE DRIVE'}
                    </span>
                  </button>
                </div>

                {renderSocialSharePreviewSection()}

                {/* Standalone PWA / iOS Save Note */}
                {(caps.isStandalonePwa || caps.isIOS || caps.isMobileOrTouch) && (
                  <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-nous-panel border border-nous-border text-nous-subtle font-sans text-[11.5px] leading-relaxed">
                    <Smartphone size={14} className="shrink-0 mt-0.5 text-[#0D7A53]" />
                    <span>
                      In installed PWA or mobile Safari, tap <strong>Share / Save to Photos</strong>{' '}
                      to save directly to your camera roll, or press and hold the preview image
                      above.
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
