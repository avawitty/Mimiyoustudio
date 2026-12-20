import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useOptionalUser } from '../contexts/UserContext';
import {
  DEFAULT_MIMI_ORIGIN,
  DEFAULT_STAND_THEME,
  formatIssnSerial,
  isCustomDomainVerified,
  normalizeStandDomain,
  normalizeStandHandle,
  sanitizeHexColor,
  type PublicStandEditionSummary,
  type PublicStandSnapshot,
} from '../utils/standConfig';

type SocialPreviewPlatform = 'x' | 'discord' | 'telegram';
type CardSourceMode = 'live_png' | 'custom_image';

interface ResolvedStandApiResponse {
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  resolvedBy: 'handle' | 'custom_domain';
  canonicalUrl: string;
  rssXmlUrl: string;
  jsonFeedUrl: string;
  ogImageUrl: string;
}

export interface OpenGraphSyncedStandDraft {
  handle: string;
  title: string;
  description: string;
  customDomain?: string;
  customImageUrl?: string;
  mode?: 'brand_likeness' | 'custom';
}

interface OpenGraphPreviewCardProps {
  onOpenTailorStand?: () => void;
  syncedStandDraft?: OpenGraphSyncedStandDraft | null;
}

function escapeAttrForPreview(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export const OpenGraphPreviewCard: React.FC<OpenGraphPreviewCardProps> = ({
  onOpenTailorStand,
  syncedStandDraft,
}) => {
  const userCtx = useOptionalUser();
  const signedInHandle = useMemo(
    () => normalizeStandHandle(userCtx?.profile?.handle || ''),
    [userCtx?.profile?.handle]
  );

  const [platform, setPlatform] = useState<SocialPreviewPlatform>('x');
  const [xDarkSurface, setXDarkSurface] = useState<boolean>(true);
  const [handleInput, setHandleInput] = useState<string>(signedInHandle || 'mimi');
  const [selectedIssueSlug, setSelectedIssueSlug] = useState<string>('');
  const [titleText, setTitleText] = useState<string>(
    signedInHandle
      ? `${userCtx?.profile?.displayName || `@${signedInHandle}`} — Archival Print Stand`
      : 'Mimi.you — Archival Print-House Stand'
  );
  const [descriptionText, setDescriptionText] = useState<string>(
    'Bound zine monographs, visual dossiers, and personal semiotic editions served directly from your Mimi Stand.'
  );
  const [customDomain, setCustomDomain] = useState<string>('');
  const [cardMode, setCardMode] = useState<CardSourceMode>('live_png');
  const [customImagePreviewUrl, setCustomImagePreviewUrl] = useState<string>('');
  const [imageCacheBust, setImageCacheBust] = useState<number>(() => Date.now());
  const [livePngStatus, setLivePngStatus] = useState<'idle' | 'loading' | 'loaded' | 'fallback'>(
    'idle'
  );

  const [resolvedStand, setResolvedStand] = useState<PublicStandSnapshot | null>(null);
  const [resolvedEditions, setResolvedEditions] = useState<PublicStandEditionSummary[]>([]);
  const [isFetchingStand, setIsFetchingStand] = useState<boolean>(false);
  const [fetchNotice, setFetchNotice] = useState<string | null>(null);
  const [showMetaInspector, setShowMetaInspector] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hasSeededFromUserRef = useRef<boolean>(false);

  const cleanHandle = useMemo(
    () => normalizeStandHandle(handleInput) || 'curator',
    [handleInput]
  );

  const issnSerial = useMemo(
    () => resolvedStand?.issnSerial || formatIssnSerial(cleanHandle),
    [resolvedStand?.issnSerial, cleanHandle]
  );

  const theme = useMemo(() => {
    const resolved = resolvedStand?.resolvedTheme;
    return {
      paperTint: sanitizeHexColor(resolved?.paperTint, DEFAULT_STAND_THEME.paperTint),
      inkColor: sanitizeHexColor(resolved?.inkColor, DEFAULT_STAND_THEME.inkColor),
      accentColor: sanitizeHexColor(resolved?.accentColor, DEFAULT_STAND_THEME.accentColor),
      mutedInkColor: sanitizeHexColor(resolved?.mutedInkColor, DEFAULT_STAND_THEME.mutedInkColor),
      borderColor: sanitizeHexColor(resolved?.borderColor, DEFAULT_STAND_THEME.borderColor),
    };
  }, [resolvedStand?.resolvedTheme]);

  const activeIssue = useMemo(
    () =>
      selectedIssueSlug
        ? resolvedEditions.find((e) => e.slug === selectedIssueSlug) || null
        : null,
    [resolvedEditions, selectedIssueSlug]
  );

  const normalizedCustomDomain = useMemo(
    () => normalizeStandDomain(customDomain),
    [customDomain]
  );

  const displayOrigin = useMemo(() => {
    if (normalizedCustomDomain) return `https://${normalizedCustomDomain}`;
    return DEFAULT_MIMI_ORIGIN;
  }, [normalizedCustomDomain]);

  const displayHostLabel = useMemo(() => {
    if (normalizedCustomDomain) return normalizedCustomDomain;
    return `mimi.you/@${cleanHandle}`;
  }, [normalizedCustomDomain, cleanHandle]);

  const shareUrl = useMemo(() => {
    const base = normalizedCustomDomain
      ? `https://${normalizedCustomDomain}`
      : `${DEFAULT_MIMI_ORIGIN}/@${cleanHandle}`;
    return selectedIssueSlug ? `${base}/${encodeURIComponent(selectedIssueSlug)}` : base;
  }, [normalizedCustomDomain, cleanHandle, selectedIssueSlug]);

  const relativeOgImageEndpoint = useMemo(() => {
    const qs = new URLSearchParams();
    if (selectedIssueSlug) qs.set('issue', selectedIssueSlug);
    qs.set('v', String(imageCacheBust));
    return `/api/stand/${encodeURIComponent(cleanHandle)}/og-image?${qs.toString()}`;
  }, [cleanHandle, selectedIssueSlug, imageCacheBust]);

  const publicOgImageUrl = useMemo(() => {
    const qs = selectedIssueSlug ? `?issue=${encodeURIComponent(selectedIssueSlug)}` : '';
    return `${DEFAULT_MIMI_ORIGIN}/api/stand/${encodeURIComponent(cleanHandle)}/og-image${qs}`;
  }, [cleanHandle, selectedIssueSlug]);

  const effectiveTitle = useMemo(() => {
    const trimmed = titleText.trim();
    if (trimmed) return trimmed;
    return `${cleanHandle} Stand (${issnSerial})`;
  }, [titleText, cleanHandle, issnSerial]);

  const effectiveDescription = useMemo(() => {
    const trimmed = descriptionText.trim();
    if (trimmed) return trimmed;
    return 'Archival print-house zine stand on Mimi.';
  }, [descriptionText]);

  const handleLoadLiveStand = useCallback(
    async (targetHandle?: string) => {
      const h = normalizeStandHandle(targetHandle ?? handleInput);
      if (!h) {
        setFetchNotice('Enter a valid handle (letters, numbers, or hyphens) to inspect.');
        return;
      }
      setIsFetchingStand(true);
      setFetchNotice(null);
      try {
        const res = await fetch(`/api/stand/resolve?handle=${encodeURIComponent(h)}`, {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          setResolvedStand(null);
          setResolvedEditions([]);
          setSelectedIssueSlug('');
          setLivePngStatus('fallback');
          setFetchNotice(
            `No published Stand found for @${h} yet — showing live Print-House mockup preview.`
          );
          return;
        }
        const data = (await res.json()) as ResolvedStandApiResponse;
        setResolvedStand(data.stand);
        setResolvedEditions(Array.isArray(data.editions) ? data.editions : []);
        setSelectedIssueSlug('');
        const isCustom = data.stand.ogConfig?.mode === 'custom';
        setTitleText(
          isCustom && data.stand.ogConfig.customTitle
            ? data.stand.ogConfig.customTitle
            : `${data.stand.publicationTitle || `@${h} Stand`} (${data.stand.issnSerial || formatIssnSerial(h)})`
        );
        setDescriptionText(
          isCustom && data.stand.ogConfig.customDescription
            ? data.stand.ogConfig.customDescription
            : data.stand.curatorStatement || 'Archival print-house zine stand on Mimi.'
        );
        setCustomDomain(
          isCustomDomainVerified(data.stand.customDomain) && data.stand.customDomain?.domain
            ? normalizeStandDomain(data.stand.customDomain.domain)
            : ''
        );
        setCardMode('live_png');
        setLivePngStatus('loading');
        setImageCacheBust(Date.now());
        setFetchNotice(
          `Loaded live Stand for @${data.stand.handle} (${data.editions.length} ${
            data.editions.length === 1 ? 'edition' : 'editions'
          }).`
        );
      } catch {
        setResolvedStand(null);
        setResolvedEditions([]);
        setLivePngStatus('fallback');
        setFetchNotice('Could not reach live Stand resolver — showing local mockup preview.');
      } finally {
        setIsFetchingStand(false);
      }
    },
    [handleInput]
  );

  // Auto-seed once when signed-in user profile resolves (unless driven by Tailor Stand draft)
  useEffect(() => {
    if (syncedStandDraft) return;
    if (!hasSeededFromUserRef.current && signedInHandle) {
      hasSeededFromUserRef.current = true;
      setHandleInput(signedInHandle);
      void handleLoadLiveStand(signedInHandle);
    }
  }, [signedInHandle, handleLoadLiveStand, syncedStandDraft]);

  // Live-sync Tailor Stand & OG draft fields when embedded inside TailorStandAndOgPanel
  useEffect(() => {
    if (!syncedStandDraft) return;
    const nextHandle = normalizeStandHandle(syncedStandDraft.handle || '');
    if (nextHandle) {
      setHandleInput(nextHandle);
    }
    if (!selectedIssueSlug) {
      if (syncedStandDraft.title) setTitleText(syncedStandDraft.title);
      if (syncedStandDraft.description) setDescriptionText(syncedStandDraft.description);
    }
    setCustomDomain(
      syncedStandDraft.customDomain ? normalizeStandDomain(syncedStandDraft.customDomain) : ''
    );
    if (syncedStandDraft.mode === 'custom' && syncedStandDraft.customImageUrl?.trim()) {
      setCardMode('custom_image');
      setCustomImagePreviewUrl(syncedStandDraft.customImageUrl.trim());
    } else if (syncedStandDraft.mode === 'brand_likeness') {
      setCardMode('live_png');
    }
  }, [
    syncedStandDraft?.handle,
    syncedStandDraft?.title,
    syncedStandDraft?.description,
    syncedStandDraft?.customDomain,
    syncedStandDraft?.customImageUrl,
    syncedStandDraft?.mode,
    selectedIssueSlug,
  ]);

  // When switching issues from a loaded stand, update title/description to match crawler injection
  const handleSelectIssue = (slug: string) => {
    setSelectedIssueSlug(slug);
    setImageCacheBust(Date.now());
    if (!resolvedStand) return;
    if (!slug) {
      const isCustom = resolvedStand.ogConfig?.mode === 'custom';
      setTitleText(
        isCustom && resolvedStand.ogConfig.customTitle
          ? resolvedStand.ogConfig.customTitle
          : `${resolvedStand.publicationTitle} (${resolvedStand.issnSerial})`
      );
      setDescriptionText(
        isCustom && resolvedStand.ogConfig.customDescription
          ? resolvedStand.ogConfig.customDescription
          : resolvedStand.curatorStatement || 'Archival print-house zine stand on Mimi.'
      );
      return;
    }
    const found = resolvedEditions.find((e) => e.slug === slug);
    if (found) {
      setTitleText(`${found.title} — ${resolvedStand.publicationTitle}`);
      setDescriptionText(
        found.editorsNote || found.subtitle || resolvedStand.curatorStatement
      );
      setLivePngStatus('loading');
    }
  };

  const handleUploadPreviewFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.type.includes('svg')) {
      setFetchNotice('Please choose a PNG, JPEG, or WebP image for custom card testing.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        setCustomImagePreviewUrl(dataUrl);
        setCardMode('custom_image');
        setFetchNotice('Loaded local custom card preview (1200×630 crop).');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const copyText = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const generatedMetaSnippet = useMemo(() => {
    const ogType = selectedIssueSlug ? 'article' : 'profile';
    const imageMetaUrl =
      cardMode === 'custom_image' &&
      customImagePreviewUrl &&
      /^https?:\/\//i.test(customImagePreviewUrl)
        ? customImagePreviewUrl
        : publicOgImageUrl;

    const jsonLdObj = selectedIssueSlug
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: effectiveTitle,
          description: effectiveDescription,
          url: shareUrl,
          image: imageMetaUrl,
          author: {
            '@type': 'Person',
            name: resolvedStand?.publicationTitle || `@${cleanHandle}`,
            alternateName: `@${cleanHandle}`,
            url: displayOrigin === DEFAULT_MIMI_ORIGIN ? `${displayOrigin}/@${cleanHandle}` : displayOrigin,
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          name: effectiveTitle,
          description: effectiveDescription,
          url: shareUrl,
          primaryImageOfPage: {
            '@type': 'ImageObject',
            url: imageMetaUrl,
            width: 1200,
            height: 630,
          },
          mainEntity: {
            '@type': 'Person',
            name: resolvedStand?.publicationTitle || `@${cleanHandle}`,
            alternateName: `@${cleanHandle}`,
            url: shareUrl,
            identifier: issnSerial,
          },
        };

    return [
      `<title>${escapeAttrForPreview(effectiveTitle)}</title>`,
      `<meta name="description" content="${escapeAttrForPreview(effectiveDescription)}" />`,
      `<link rel="canonical" href="${escapeAttrForPreview(shareUrl)}" />`,
      `<meta property="og:type" content="${ogType}" />`,
      `<meta property="og:site_name" content="${escapeAttrForPreview(displayHostLabel)}" />`,
      `<meta property="og:title" content="${escapeAttrForPreview(effectiveTitle)}" />`,
      `<meta property="og:description" content="${escapeAttrForPreview(effectiveDescription)}" />`,
      `<meta property="og:url" content="${escapeAttrForPreview(shareUrl)}" />`,
      `<meta property="og:image" content="${escapeAttrForPreview(imageMetaUrl)}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${escapeAttrForPreview(effectiveTitle)}" />`,
      `<meta name="twitter:description" content="${escapeAttrForPreview(effectiveDescription)}" />`,
      `<meta name="twitter:image" content="${escapeAttrForPreview(imageMetaUrl)}" />`,
      `<script type="application/ld+json">`,
      JSON.stringify(jsonLdObj, null, 2),
      `</script>`,
    ].join('\n');
  }, [
    selectedIssueSlug,
    cardMode,
    customImagePreviewUrl,
    publicOgImageUrl,
    effectiveTitle,
    effectiveDescription,
    shareUrl,
    resolvedStand?.publicationTitle,
    cleanHandle,
    displayOrigin,
    issnSerial,
    displayHostLabel,
  ]);

  const showLivePng =
    cardMode === 'live_png' && resolvedStand !== null && livePngStatus !== 'fallback';

  const renderCardArtwork = (roundedClass = 'rounded-lg') => {
    if (cardMode === 'custom_image' && customImagePreviewUrl) {
      return (
        <div
          className={`relative w-full aspect-[1200/630] overflow-hidden bg-[#181817] ${roundedClass}`}
        >
          <img
            src={customImagePreviewUrl}
            alt={effectiveTitle}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }

    if (showLivePng) {
      return (
        <div
          className={`relative w-full aspect-[1200/630] overflow-hidden bg-[#F7F4EE] ${roundedClass}`}
        >
          <img
            src={relativeOgImageEndpoint}
            alt={effectiveTitle}
            onLoad={() => setLivePngStatus('loaded')}
            onError={() => setLivePngStatus('fallback')}
            className="w-full h-full object-cover"
          />
        </div>
      );
    }

    // Archival Print-House 1200x630 live specimen canvas (matches standOgRenderer.ts composition)
    return (
      <div
        className={`relative w-full aspect-[1200/630] overflow-hidden select-none p-4 sm:p-6 flex flex-col justify-between ${roundedClass}`}
        style={{
          backgroundColor: theme.paperTint,
          color: theme.inkColor,
        }}
      >
        <div
          className="absolute inset-2.5 sm:inset-3.5 rounded border pointer-events-none"
          style={{ borderColor: theme.borderColor }}
        />
        {/* Top Masthead */}
        <div
          className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b text-[9px] sm:text-[10px] font-mono tracking-[0.16em] uppercase"
          style={{ borderColor: theme.borderColor }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: theme.accentColor }}
            />
            <span className="font-semibold truncate" style={{ color: theme.accentColor }}>
              {issnSerial}
            </span>
          </div>
          <span className="truncate" style={{ color: theme.mutedInkColor }}>
            {activeIssue
              ? `${activeIssue.issueNumber || 'EDITION'} · ${activeIssue.plateCount} PLATES`
              : `${resolvedEditions.length || 3} BOUND EDITIONS · ARCHIVAL STAND`}
          </span>
        </div>

        {/* Center Typography */}
        <div className="relative z-10 my-auto py-2 pr-2 space-y-1.5">
          <p className="font-serif italic text-lg sm:text-2xl leading-[1.12] line-clamp-2">
            {effectiveTitle}
          </p>
          <p
            className="font-serif text-[11px] sm:text-xs leading-snug line-clamp-2 max-w-[92%]"
            style={{ color: theme.mutedInkColor }}
          >
            {effectiveDescription}
          </p>
        </div>

        {/* Bottom Colophon */}
        <div
          className="relative z-10 flex items-center justify-between gap-2 pt-2 border-t text-[9px] sm:text-[10px] font-mono tracking-[0.14em]"
          style={{ borderColor: theme.borderColor }}
        >
          <span className="font-semibold truncate">{displayHostLabel}</span>
          <span className="uppercase shrink-0" style={{ color: theme.mutedInkColor }}>
            MIMI.YOU // PRINT HOUSE
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="colophon-opengraph-preview"
      className="space-y-6"
    >
      {/* Controls + Live Unfurl Stage Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left: Stand & Card Inputs (5 cols) */}
        <div className="lg:col-span-5 space-y-5 rounded-2xl border border-nous-border/70 bg-nous-base/40 p-5">
          <div className="space-y-1.5">
            <label
              htmlFor="og-preview-handle"
              className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
            >
              Mimi Account Handle
            </label>
            <div className="flex items-stretch gap-2">
              <div className="relative flex-1 min-w-0">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-nous-subtle select-none">
                  @
                </span>
                <input
                  id="og-preview-handle"
                  type="text"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value.replace(/^@+/, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleLoadLiveStand();
                    }
                  }}
                  placeholder="your-handle"
                  className="w-full h-9 pl-7 pr-3 rounded-xl border border-nous-border/80 bg-nous-paper text-nous-text font-mono text-xs focus:outline-none focus:border-nous-text transition-colors"
                />
              </div>
              <button
                type="button"
                data-testid="og-load-live-stand-btn"
                onClick={() => void handleLoadLiveStand()}
                disabled={isFetchingStand}
                className="h-9 px-3.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 disabled:opacity-60 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                {isFetchingStand ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <RefreshCw size={13} />
                )}
                <span>Load Stand</span>
              </button>
            </div>
            {fetchNotice && (
              <p className="font-sans text-[11.5px] text-nous-subtle leading-snug pt-0.5">
                {fetchNotice}
              </p>
            )}
          </div>

          {resolvedEditions.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="og-preview-issue"
                className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
              >
                Share Target (Stand or Edition)
              </label>
              <select
                id="og-preview-issue"
                value={selectedIssueSlug}
                onChange={(e) => handleSelectIssue(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-nous-border/80 bg-nous-paper text-nous-text font-sans text-xs focus:outline-none focus:border-nous-text"
              >
                <option value="">Account Stand (/@{cleanHandle})</option>
                {resolvedEditions.map((ed) => (
                  <option key={ed.slug} value={ed.slug}>
                    {ed.issueNumber ? `${ed.issueNumber} — ` : ''}
                    {ed.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="og-preview-title"
              className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
            >
              OpenGraph Title (`og:title`)
            </label>
            <input
              id="og-preview-title"
              type="text"
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
              maxLength={110}
              className="w-full h-9 px-3 rounded-xl border border-nous-border/80 bg-nous-paper text-nous-text font-sans text-xs focus:outline-none focus:border-nous-text transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="og-preview-desc"
              className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
            >
              Card Description (`og:description`)
            </label>
            <textarea
              id="og-preview-desc"
              rows={3}
              value={descriptionText}
              onChange={(e) => setDescriptionText(e.target.value)}
              maxLength={220}
              className="w-full px-3 py-2 rounded-xl border border-nous-border/80 bg-nous-paper text-nous-text font-sans text-xs leading-relaxed resize-none focus:outline-none focus:border-nous-text transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="og-preview-domain"
              className="block font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle"
            >
              Custom Domain (Optional)
            </label>
            <input
              id="og-preview-domain"
              type="text"
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              placeholder="press.yourdomain.com (blank = mimi.you/@handle)"
              className="w-full h-9 px-3 rounded-xl border border-nous-border/80 bg-nous-paper text-nous-text font-mono text-xs focus:outline-none focus:border-nous-text transition-colors"
            />
          </div>

          {/* Card Artwork Source Toggle */}
          <div className="space-y-2.5 pt-2 border-t border-nous-border/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle">
                Card Artwork (`1200×630`)
              </span>
              <div className="inline-flex rounded-lg border border-nous-border/80 p-0.5 bg-nous-paper">
                <button
                  type="button"
                  onClick={() => {
                    setCardMode('live_png');
                    setImageCacheBust(Date.now());
                  }}
                  className={`px-2.5 py-1 rounded-md font-sans text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    cardMode === 'live_png'
                      ? 'bg-nous-text text-nous-base'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Print-House Card
                </button>
                <button
                  type="button"
                  onClick={() => setCardMode('custom_image')}
                  className={`px-2.5 py-1 rounded-md font-sans text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    cardMode === 'custom_image'
                      ? 'bg-nous-text text-nous-base'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  Custom Artwork
                </button>
              </div>
            </div>

            {cardMode === 'custom_image' && (
              <div className="flex items-stretch gap-2">
                <input
                  type="url"
                  value={customImagePreviewUrl.startsWith('data:') ? '' : customImagePreviewUrl}
                  onChange={(e) => setCustomImagePreviewUrl(e.target.value)}
                  placeholder="Paste https:// image URL or upload…"
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl border border-nous-border/80 bg-nous-paper text-nous-text font-mono text-[11px] focus:outline-none focus:border-nous-text"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadPreviewFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload size={13} />
                  <span>Upload</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Platform Unfurl Stage (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Platform Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Social preview platform"
              className="inline-flex items-center gap-1 p-1 rounded-xl border border-nous-border/80 bg-nous-base/50"
            >
              {(
                [
                  { id: 'x', label: 'X (Twitter)' },
                  { id: 'discord', label: 'Discord' },
                  { id: 'telegram', label: 'Telegram' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={platform === tab.id}
                  data-testid={`og-platform-tab-${tab.id}`}
                  onClick={() => setPlatform(tab.id)}
                  className={`h-8 px-3.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    platform === tab.id
                      ? 'bg-nous-text text-nous-base'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {platform === 'x' && (
              <button
                type="button"
                onClick={() => setXDarkSurface((prev) => !prev)}
                className="h-8 px-3 rounded-lg border border-nous-border/70 font-mono text-[10.5px] uppercase tracking-wider text-nous-subtle hover:text-nous-text transition-colors cursor-pointer whitespace-nowrap"
              >
                {xDarkSurface ? 'Surface: X Dark' : 'Surface: X Light'}
              </button>
            )}
          </div>

          {/* Unfurl Stage Container */}
          <div className="rounded-2xl border border-nous-border/80 bg-nous-base/30 p-4 sm:p-6">
            {/* X (TWITTER) PREVIEW */}
            {platform === 'x' && (
              <div
                data-testid="og-preview-stage-x"
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                  xDarkSurface
                    ? 'bg-[#000000] border-[#2F3336] text-[#E7E9EA]'
                    : 'bg-[#FFFFFF] border-[#CFD9DE] text-[#0F1419]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-serif italic text-base border"
                    style={{
                      backgroundColor: theme.paperTint,
                      color: theme.inkColor,
                      borderColor: theme.borderColor,
                    }}
                  >
                    {cleanHandle.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-[13px] leading-none">
                      <span className="font-sans font-bold truncate">
                        {resolvedStand?.publicationTitle || `@${cleanHandle}`}
                      </span>
                      <span
                        className={`font-sans truncate ${
                          xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'
                        }`}
                      >
                        @{cleanHandle} · 2m
                      </span>
                    </div>
                    <p className="font-sans text-[14px] leading-snug">
                      New archival edition bound on my stand:{' '}
                      <span className="text-[#1D9BF0] break-all">
                        {shareUrl.replace(/^https?:\/\//, '')}
                      </span>
                    </p>

                    {/* X summary_large_image Card */}
                    <div
                      className={`rounded-2xl border overflow-hidden ${
                        xDarkSurface ? 'border-[#2F3336]' : 'border-[#CFD9DE]'
                      }`}
                    >
                      <div className="relative">
                        {renderCardArtwork('rounded-none')}
                        <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-black/75 text-white font-sans text-[11px] font-medium max-w-[85%] truncate">
                          {effectiveTitle}
                        </div>
                      </div>
                      <div
                        className={`px-3.5 py-2.5 border-t space-y-0.5 ${
                          xDarkSurface
                            ? 'border-[#2F3336] bg-[#000000]'
                            : 'border-[#CFD9DE] bg-[#FFFFFF]'
                        }`}
                      >
                        <div
                          className={`font-sans text-[12px] truncate ${
                            xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'
                          }`}
                        >
                          {displayHostLabel}
                        </div>
                        <div className="font-sans text-[13px] font-medium line-clamp-1">
                          {effectiveTitle}
                        </div>
                        <div
                          className={`font-sans text-[12px] line-clamp-2 leading-snug ${
                            xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'
                          }`}
                        >
                          {effectiveDescription}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`font-sans text-[11px] ${
                        xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'
                      }`}
                    >
                      From {displayHostLabel} · twitter:card = summary_large_image
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* DISCORD PREVIEW */}
            {platform === 'discord' && (
              <div
                data-testid="og-preview-stage-discord"
                className="rounded-2xl bg-[#313338] text-[#DBDEE1] p-4 sm:p-5 border border-[#1E1F22]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-serif italic text-base border"
                    style={{
                      backgroundColor: theme.paperTint,
                      color: theme.inkColor,
                      borderColor: theme.borderColor,
                    }}
                  >
                    {cleanHandle.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-sans text-[14px] font-semibold text-[#F2F3F5]">
                        {cleanHandle}
                      </span>
                      <span className="font-sans text-[11px] text-[#949BA4]">Today at 14:20</span>
                    </div>
                    <p className="font-sans text-[13.5px] text-[#00A8FC] break-all leading-snug">
                      {shareUrl}
                    </p>

                    {/* Discord Rich Embed */}
                    <div
                      className="max-w-[460px] rounded bg-[#2B2D31] border-l-4 p-3.5 space-y-2.5"
                      style={{ borderLeftColor: theme.accentColor }}
                    >
                      <div className="font-sans text-[12px] text-[#B5BAC1] truncate">
                        {displayHostLabel}
                      </div>
                      <div className="font-sans text-[15px] font-semibold text-[#00A8FC] leading-snug">
                        {effectiveTitle}
                      </div>
                      <p className="font-sans text-[13px] text-[#DBDEE1] leading-relaxed line-clamp-3">
                        {effectiveDescription}
                      </p>
                      <div className="pt-0.5">{renderCardArtwork('rounded')}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TELEGRAM PREVIEW */}
            {platform === 'telegram' && (
              <div
                data-testid="og-preview-stage-telegram"
                className="rounded-2xl bg-[#0E1621] text-[#F5F5F5] p-4 sm:p-5 border border-[#1E2C3A]"
              >
                <div className="max-w-[440px] ml-auto rounded-2xl rounded-br-sm bg-[#2B5278] p-3.5 space-y-2.5 shadow-xs">
                  <p className="font-sans text-[13.5px] text-[#7CC4FA] underline underline-offset-2 break-all leading-snug">
                    {shareUrl}
                  </p>

                  {/* Telegram Instant Preview Block */}
                  <div className="rounded-md bg-[#224262]/85 border-l-2 border-[#64B5F6] pl-3 pr-2.5 py-2 space-y-2">
                    <div className="space-y-0.5">
                      <div className="font-sans text-[12px] font-semibold text-[#7CC4FA] truncate">
                        {displayHostLabel}
                      </div>
                      <div className="font-sans text-[13.5px] font-semibold text-white leading-snug line-clamp-2">
                        {effectiveTitle}
                      </div>
                      <div className="font-sans text-[12.5px] text-[#D7E6F4] leading-snug line-clamp-3">
                        {effectiveDescription}
                      </div>
                    </div>
                    {renderCardArtwork('rounded-md')}
                  </div>

                  <div className="flex items-center justify-end gap-1 font-mono text-[10px] text-[#A2C3E2]">
                    <span>14:22</span>
                    <span>✓✓</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Share Link & Quick Utility Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="og-copy-share-link-btn"
                onClick={() => copyText('share', shareUrl)}
                className="h-9 px-3.5 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'share' ? (
                  <Check size={13} className="text-[#0D7A53] dark:text-emerald-400" />
                ) : (
                  <Copy size={13} />
                )}
                <span>{copiedKey === 'share' ? 'Copied Link' : 'Copy Share Link'}</span>
              </button>

              <button
                type="button"
                onClick={() => copyText('ogimg', publicOgImageUrl)}
                className="h-9 px-3.5 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'ogimg' ? (
                  <Check size={13} className="text-[#0D7A53] dark:text-emerald-400" />
                ) : (
                  <ImageIcon size={13} />
                )}
                <span>{copiedKey === 'ogimg' ? 'Copied PNG URL' : 'Copy OG Image URL'}</span>
              </button>

              <button
                type="button"
                data-testid="og-toggle-meta-inspector-btn"
                onClick={() => setShowMetaInspector((prev) => !prev)}
                className="h-9 px-3.5 rounded-xl border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Code2 size={13} />
                <span>{showMetaInspector ? 'Hide Meta & JSON-LD' : 'Inspect Meta & JSON-LD'}</span>
              </button>
            </div>

            {onOpenTailorStand && (
              <button
                type="button"
                onClick={onOpenTailorStand}
                className="h-9 px-3.5 rounded-xl bg-nous-text text-nous-base hover:opacity-90 font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <span>Edit in Tailor</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Meta & JSON-LD Crawler Inspector */}
      {showMetaInspector && (
        <div
          data-testid="og-meta-inspector"
          className="rounded-2xl border border-nous-border/80 bg-nous-base/40 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-nous-subtle">
                Crawler Head Injection &amp; Schema.org JSON-LD
              </h3>
              <p className="font-sans text-xs text-nous-subtle pt-0.5">
                Served dynamically by <code className="font-mono text-[11px] text-nous-text">/api/server</code> for{' '}
                <code className="font-mono text-[11px] text-nous-text">/@{cleanHandle}</code> and verified custom domains.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-3 rounded-lg border border-nous-border/80 hover:border-nous-text font-sans text-xs text-nous-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>Open Share URL</span>
                <ExternalLink size={12} />
              </a>
              <button
                type="button"
                onClick={() => copyText('meta', generatedMetaSnippet)}
                className="h-8 px-3 rounded-lg border border-nous-border/80 hover:border-nous-text font-sans text-xs font-medium text-nous-text inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedKey === 'meta' ? (
                  <Check size={12} className="text-[#0D7A53] dark:text-emerald-400" />
                ) : (
                  <Copy size={12} />
                )}
                <span>{copiedKey === 'meta' ? 'Copied' : 'Copy Tags'}</span>
              </button>
            </div>
          </div>
          <pre className="rounded-xl border border-nous-border/80 bg-[#141413] text-[#FAF8F5] p-4 overflow-x-auto font-mono text-[11px] leading-relaxed">
            <code>{generatedMetaSnippet}</code>
          </pre>
        </div>
      )}
    </div>
  );
};
