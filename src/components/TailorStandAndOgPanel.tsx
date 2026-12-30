import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Loader2,
  Newspaper,
  Plus,
  RefreshCw,
  Rss,
  Trash2,
  Upload,
} from 'lucide-react';
import type { TailorCalibrationInput, UserProfile, ZineMetadata } from '../types';
import {
  buildStandCanonicalUrl,
  buildStandOgImageUrl,
  buildStandRssUrls,
  formatIssnSerial,
  getFontPairingCss,
  isCustomDomainVerified,
  resolveActiveStandTheme,
  type PublicStandEditionSummary,
  type StandBorderRadius,
  type StandFontPairing,
  type StandLayoutMode,
  type UserStandConfig,
} from '../utils/standConfig';
import {
  loadUserStandConfig,
  saveUserStandConfig,
  subscribeStandConfigUpdated,
} from '../services/standService';
import { getLocalZines } from '../services/localArchive';
import {
  listPublicEditionsForCurator,
  syncOwnedPublicationHandles,
} from '../services/sharedPublicationStore';
import { CustomDomainSetupModal } from './CustomDomainSetupModal';

interface TailorStandAndOgPanelProps {
  uid: string;
  profile?: UserProfile | null;
  calibration?: TailorCalibrationInput | null;
}

type UnfurlPlatform = 'imessage' | 'x' | 'discord' | 'telegram' | 'slack';

const LAYOUT_MODE_OPTIONS: Array<{
  id: StandLayoutMode;
  label: string;
  caption: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'broadsheet',
    label: 'Broadsheet',
    caption: 'Pinned hero edition with editor’s note and indexed archive below.',
    icon: Newspaper,
  },
  {
    id: 'archive_index',
    label: 'Archive Index',
    caption: 'Bibliographic ledger with issue numbers, dates, plates, and tags.',
    icon: LayoutList,
  },
  {
    id: 'gallery_table',
    label: 'Gallery Table',
    caption: 'Multi-column spread pairing cover art alongside specimen plates.',
    icon: LayoutGrid,
  },
];

const UNFURL_PLATFORM_OPTIONS: Array<{ id: UnfurlPlatform; label: string }> = [
  { id: 'imessage', label: 'iMessage' },
  { id: 'x', label: 'X' },
  { id: 'discord', label: 'Discord' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'slack', label: 'Slack' },
];

function escapeAttrForPreview(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function compressImageFileToOgDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read uploaded image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const targetW = 1200;
        const targetH = 630;
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        ctx.drawImage(img, (targetW - drawW) / 2, (targetH - drawH) / 2, drawW, drawH);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const TailorStandAndOgPanel: React.FC<TailorStandAndOgPanelProps> = ({
  uid,
  profile,
  calibration,
}) => {
  const [config, setConfig] = useState<UserStandConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStamp, setSaveStamp] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDomainModalOpen, setIsDomainModalOpen] = useState(false);
  const [unfurlPlatform, setUnfurlPlatform] = useState<UnfurlPlatform>('imessage');
  const [xDarkSurface, setXDarkSurface] = useState(true);
  const [selectedIssueSlug, setSelectedIssueSlug] = useState('');
  const [showMetaInspector, setShowMetaInspector] = useState(false);
  const [brokenCoverUrl, setBrokenCoverUrl] = useState<string | null>(null);
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cloudEditions, setCloudEditions] = useState<PublicStandEditionSummary[]>([]);
  const [isSyncingWorks, setIsSyncingWorks] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const localEditions: ZineMetadata[] = useMemo(() => {
    try {
      return getLocalZines(uid);
    } catch {
      return [];
    }
  }, [uid]);

  useEffect(() => {
    let active = true;
    const loadCloud = async () => {
      try {
        const list = await listPublicEditionsForCurator({
          ownerId: uid && !uid.startsWith('ghost_') ? uid : undefined,
          handle: profile?.handle,
        });
        if (active) setCloudEditions(list);
      } catch {
        // Non-fatal fallback to local editions
      }
    };
    void loadCloud();
    const onProsceniumUpdated = () => {
      void loadCloud();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('mimi:proscenium-updated', onProsceniumUpdated);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('mimi:proscenium-updated', onProsceniumUpdated);
      }
    };
  }, [uid, profile?.handle]);

  const selectedEdition = useMemo(
    () =>
      selectedIssueSlug
        ? cloudEditions.find((e) => e.slug === selectedIssueSlug) || null
        : null,
    [cloudEditions, selectedIssueSlug]
  );

  const featuredCoverUrl = useMemo(() => {
    if (selectedEdition?.coverImageUrl) return selectedEdition.coverImageUrl;

    const pinnedCloud = config?.pinnedIssueSlug
      ? cloudEditions.find(
          (e) => e.slug === config.pinnedIssueSlug || e.id === config.pinnedIssueSlug
        )
      : null;
    if (pinnedCloud?.coverImageUrl) return pinnedCloud.coverImageUrl;

    const pinnedLocal = config?.pinnedIssueSlug
      ? localEditions.find(
          (z) => z.slug === config.pinnedIssueSlug || z.id === config.pinnedIssueSlug
        )
      : null;
    const candidate = pinnedLocal || localEditions[0];
    return (
      cloudEditions[0]?.coverImageUrl ||
      candidate?.coverImageUrl ||
      candidate?.mediaBindings?.coverPlateUrl ||
      candidate?.content?.pages?.[0]?.originalMediaUrl ||
      ''
    );
  }, [selectedEdition, config?.pinnedIssueSlug, cloudEditions, localEditions]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    loadUserStandConfig(uid, profile, calibration)
      .then((loaded) => {
        if (active) setConfig(loaded);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    const unsub = subscribeStandConfigUpdated((detail) => {
      if (detail.uid === uid && active) {
        setConfig(detail.config);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [uid, profile?.handle]);

  const activeTheme = useMemo(() => {
    if (!config) return null;
    return resolveActiveStandTheme(config, profile, calibration);
  }, [config, profile, calibration]);

  const previewTitle = useMemo(() => {
    if (!config) return '';
    if (selectedEdition) return `${selectedEdition.title} — ${config.publicationTitle}`;
    return config.ogConfig.mode === 'custom' && config.ogConfig.customTitle.trim()
      ? config.ogConfig.customTitle.trim()
      : config.publicationTitle;
  }, [config, selectedEdition]);

  const previewDescription = useMemo(() => {
    if (!config) return '';
    if (selectedEdition) {
      return (
        selectedEdition.editorsNote ||
        selectedEdition.subtitle ||
        config.curatorStatement ||
        'Archival print-house editions on mimi.you.'
      );
    }
    return config.ogConfig.mode === 'custom' && config.ogConfig.customDescription.trim()
      ? config.ogConfig.customDescription.trim()
      : config.curatorStatement || 'Archival print-house editions on mimi.you.';
  }, [config, selectedEdition]);

  const previewImageUrl = useMemo(() => {
    if (!config) return '';
    if (selectedEdition?.coverImageUrl) return selectedEdition.coverImageUrl;
    return config.ogConfig.mode === 'custom' && config.ogConfig.customImageUrl.trim()
      ? config.ogConfig.customImageUrl.trim()
      : featuredCoverUrl;
  }, [config, selectedEdition, featuredCoverUrl]);

  useEffect(() => {
    setBrokenCoverUrl(null);
  }, [previewImageUrl]);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
  const canonicalUrl = config ? buildStandCanonicalUrl(config, origin) : '';
  const rssUrls = config ? buildStandRssUrls(config, origin) : { rssXmlUrl: '', jsonFeedUrl: '' };
  const shareUrl = selectedEdition
    ? `${canonicalUrl.replace(/\/+$/, '')}/${encodeURIComponent(selectedEdition.slug)}`
    : canonicalUrl;
  const ogPngUrl = config
    ? buildStandOgImageUrl(
        config.handle,
        origin,
        `${config.updatedAt.slice(0, 19)}${selectedEdition ? `-${selectedEdition.slug}` : ''}`
      ) + (selectedEdition ? `&issue=${encodeURIComponent(selectedEdition.slug)}` : '')
    : '';
  const issnSerial = config ? formatIssnSerial(config.handle) : '';
  const customDomainActive = config ? isCustomDomainVerified(config.customDomain) : false;
  const displayHost = config
    ? customDomainActive
      ? config.customDomain.domain
      : `mimi.you/@${config.handle}`
    : '';

  const generatedMetaSnippet = useMemo(() => {
    if (!config) return '';
    const ogType = selectedEdition ? 'article' : 'profile';
    const jsonLd = selectedEdition
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: previewTitle,
          description: previewDescription,
          url: shareUrl,
          image: ogPngUrl,
          author: {
            '@type': 'Person',
            name: config.publicationTitle || `@${config.handle}`,
            alternateName: `@${config.handle}`,
            url: canonicalUrl,
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          name: previewTitle,
          description: previewDescription,
          url: shareUrl,
          primaryImageOfPage: {
            '@type': 'ImageObject',
            url: ogPngUrl,
            width: 1200,
            height: 630,
          },
          mainEntity: {
            '@type': 'Person',
            name: config.publicationTitle || `@${config.handle}`,
            alternateName: `@${config.handle}`,
            url: shareUrl,
            identifier: issnSerial,
          },
        };

    return [
      `<title>${escapeAttrForPreview(previewTitle)}</title>`,
      `<meta name="description" content="${escapeAttrForPreview(previewDescription)}" />`,
      `<link rel="canonical" href="${escapeAttrForPreview(shareUrl)}" />`,
      `<meta property="og:type" content="${ogType}" />`,
      `<meta property="og:site_name" content="${escapeAttrForPreview(displayHost)}" />`,
      `<meta property="og:title" content="${escapeAttrForPreview(previewTitle)}" />`,
      `<meta property="og:description" content="${escapeAttrForPreview(previewDescription)}" />`,
      `<meta property="og:url" content="${escapeAttrForPreview(shareUrl)}" />`,
      `<meta property="og:image" content="${escapeAttrForPreview(ogPngUrl)}" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${escapeAttrForPreview(previewTitle)}" />`,
      `<meta name="twitter:description" content="${escapeAttrForPreview(previewDescription)}" />`,
      `<meta name="twitter:image" content="${escapeAttrForPreview(ogPngUrl)}" />`,
      `<script type="application/ld+json">`,
      JSON.stringify(jsonLd, null, 2),
      `</script>`,
    ].join('\n');
  }, [
    config,
    selectedEdition,
    previewTitle,
    previewDescription,
    shareUrl,
    ogPngUrl,
    canonicalUrl,
    displayHost,
    issnSerial,
  ]);

  if (isLoading || !config || !activeTheme) {
    return (
      <section className="border-t border-nous-border pt-8 text-xs text-nous-subtle">
        Loading Public Stand…
      </section>
    );
  }

  const fontCss = getFontPairingCss(activeTheme.fontPairing);
  const selectedLayout =
    LAYOUT_MODE_OPTIONS.find((opt) => opt.id === config.layoutMode) || LAYOUT_MODE_OPTIONS[0];
  const radiusClass =
    activeTheme.borderRadius === 'none'
      ? 'rounded-none'
      : activeTheme.borderRadius === 'sm'
      ? 'rounded-sm'
      : 'rounded-md';
  const liveEditionCount = cloudEditions.length || localEditions.length;
  const hasUsableImage = Boolean(previewImageUrl) && brokenCoverUrl !== previewImageUrl;

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let handleSyncCount = 0;
      if (uid && !uid.startsWith('ghost_') && config.handle) {
        const reconciled = await syncOwnedPublicationHandles(uid, config.handle).catch(() => ({
          updated: 0,
          slugs: [],
        }));
        handleSyncCount = reconciled.updated;
      }
      const saved = await saveUserStandConfig(config, {
        profile,
        calibration,
        editions: localEditions,
      });
      const refreshedCloud = await listPublicEditionsForCurator({
        ownerId: uid && !uid.startsWith('ghost_') ? uid : undefined,
        handle: saved.handle,
      }).catch(() => cloudEditions);
      setCloudEditions(refreshedCloud);
      setConfig(saved);
      setSaveStamp(
        handleSyncCount > 0
          ? `Saved and synced @${saved.handle} across ${handleSyncCount} published ${handleSyncCount === 1 ? 'work' : 'works'}.`
          : `Saved Stand (${refreshedCloud.length} live ${refreshedCloud.length === 1 ? 'edition' : 'editions'}).`
      );
      window.setTimeout(() => setSaveStamp(null), 4000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncPublishedWorks = async () => {
    setIsSyncingWorks(true);
    try {
      const reconciled =
        uid && !uid.startsWith('ghost_') && config.handle
          ? await syncOwnedPublicationHandles(uid, config.handle)
          : { updated: 0, slugs: [] };
      const saved = await saveUserStandConfig(config, {
        profile,
        calibration,
        editions: localEditions,
      });
      const refreshedCloud = await listPublicEditionsForCurator({
        ownerId: uid && !uid.startsWith('ghost_') ? uid : undefined,
        handle: saved.handle,
      });
      setCloudEditions(refreshedCloud);
      setConfig(saved);
      setSaveStamp(
        `Synced ${refreshedCloud.length} live ${refreshedCloud.length === 1 ? 'edition' : 'editions'} to @${saved.handle}` +
          (reconciled.updated > 0
            ? ` (${reconciled.updated} ${reconciled.updated === 1 ? 'work' : 'works'} updated).`
            : '.')
      );
      window.setTimeout(() => setSaveStamp(null), 4500);
    } finally {
      setIsSyncingWorks(false);
    }
  };

  const handleAddLink = () => {
    const label = newLinkLabel.trim();
    const rawUrl = newLinkUrl.trim();
    if (!label || !rawUrl) return;
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    setConfig((prev) =>
      prev
        ? {
            ...prev,
            outboundLinks: [
              ...prev.outboundLinks,
              { label: label.slice(0, 48), url: normalizedUrl },
            ].slice(0, 6),
          }
        : prev
    );
    setNewLinkLabel('');
    setNewLinkUrl('');
  };

  const handleUploadCustomOg = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressImageFileToOgDataUrl(file);
      setConfig((prev) =>
        prev
          ? {
              ...prev,
              ogConfig: {
                ...prev.ogConfig,
                mode: 'custom',
                customImageUrl: dataUrl,
              },
            }
          : prev
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      ev.target.value = '';
    }
  };

  const renderCardArtwork = (frameClass = radiusClass) => (
    <div
      className={`relative aspect-[1200/630] w-full overflow-hidden ${frameClass}`}
      style={{
        backgroundColor: activeTheme.paperTint,
        color: activeTheme.inkColor,
      }}
    >
      <div
        className="pointer-events-none absolute inset-2.5 border"
        style={{ borderColor: activeTheme.borderColor }}
      />
      <div className="relative flex h-full w-full items-stretch justify-between gap-4 p-5 sm:p-6">
        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-[10px] tracking-[0.12em]">
            <span
              className="truncate font-mono"
              style={{ fontFamily: fontCss.monoFamily, color: activeTheme.accentColor }}
            >
              {issnSerial}
            </span>
            <span
              className="hidden shrink-0 font-mono sm:inline"
              style={{ fontFamily: fontCss.monoFamily, color: activeTheme.mutedInkColor }}
            >
              {selectedEdition
                ? selectedEdition.issueNumber || 'Edition'
                : `${liveEditionCount} ${liveEditionCount === 1 ? 'edition' : 'editions'}`}
            </span>
          </div>

          <div className="my-auto py-1">
            <div
              className="line-clamp-2 text-xl leading-[1.08] sm:text-2xl"
              style={{ fontFamily: fontCss.displayFamily }}
            >
              {previewTitle}
            </div>
            <p
              className="mt-1.5 line-clamp-2 text-[11px] leading-snug"
              style={{ color: activeTheme.mutedInkColor }}
            >
              {previewDescription}
            </p>
          </div>

          <div
            className="flex items-center justify-between border-t pt-2 text-[10px]"
            style={{
              borderColor: activeTheme.borderColor,
              fontFamily: fontCss.monoFamily,
              color: activeTheme.mutedInkColor,
            }}
          >
            <span className="truncate">{displayHost}</span>
            <span className="shrink-0" style={{ color: activeTheme.accentColor }}>
              mimi.you
            </span>
          </div>
        </div>

        <div
          className="hidden w-[34%] shrink-0 overflow-hidden border sm:flex sm:flex-col sm:justify-between"
          style={{
            borderColor: activeTheme.borderColor,
            backgroundColor: 'rgba(0,0,0,0.03)',
          }}
        >
          {hasUsableImage ? (
            <img
              src={previewImageUrl}
              alt={previewTitle}
              referrerPolicy="no-referrer"
              onError={() => setBrokenCoverUrl(previewImageUrl)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-3 text-center">
              <span
                className="text-[10px] tracking-[0.14em]"
                style={{
                  fontFamily: fontCss.monoFamily,
                  color: activeTheme.accentColor,
                }}
              >
                Specimen
              </span>
              <span
                className="mt-1 text-base italic opacity-75"
                style={{ fontFamily: fontCss.displayFamily }}
              >
                Vol. I
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <section
      data-testid="tailor-public-stand-section"
      className="space-y-8 border-t border-nous-border pt-8 text-nous-text"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-nous-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <h3
            className="text-3xl font-normal leading-tight tracking-tight text-nous-text"
            style={{
              fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif',
              textWrap: 'balance',
            }}
          >
            Public Stand
          </h3>

          {/* Clean unboxed metadata + inline quick actions */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-nous-subtle tabular-nums">
            <span className="font-mono text-nous-text">{displayHost}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{issnSerial}</span>
            <span aria-hidden="true">·</span>
            <span>
              {liveEditionCount} {liveEditionCount === 1 ? 'edition' : 'editions'}
            </span>
            {customDomainActive && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0D7A53] dark:text-[#109E6C]">Custom domain active</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleCopy('stand-url', canonicalUrl)}
              className="inline-flex items-center gap-1.5 text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedKey === 'stand-url' ? (
                <Check className="h-3.5 w-3.5 text-[#0D7A53] dark:text-[#109E6C]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey === 'stand-url' ? 'Link copied' : 'Copy link'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy('rss-url', rssUrls.rssXmlUrl)}
              className="inline-flex items-center gap-1.5 text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedKey === 'rss-url' ? (
                <Check className="h-3.5 w-3.5 text-[#0D7A53] dark:text-[#109E6C]" />
              ) : (
                <Rss className="h-3.5 w-3.5" />
              )}
              <span>{copiedKey === 'rss-url' ? 'RSS copied' : 'Copy RSS'}</span>
            </button>

            <a
              href={`/@${encodeURIComponent(config.handle)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-nous-subtle transition-colors hover:text-nous-text whitespace-nowrap shrink-0"
            >
              <span>Open stand</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="sync-stand-published-works-btn"
            onClick={() => void handleSyncPublishedWorks()}
            disabled={isSyncingWorks}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-text transition-colors hover:bg-nous-surface disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncingWorks ? 'animate-spin' : ''}`} />
            <span>{isSyncingWorks ? 'Syncing…' : 'Sync works'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDomainModalOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-xs font-medium text-nous-text transition-colors hover:bg-nous-surface cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{config.customDomain.domain ? 'Manage domain' : 'Custom domain'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0D7A53] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#0A6343] disabled:opacity-50 dark:bg-[#109E6C] dark:hover:bg-[#0D7A53] cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span>{isSaving ? 'Saving…' : 'Save Stand'}</span>
          </button>
        </div>
      </div>

      {saveStamp && (
        <p
          role="status"
          className="text-xs font-medium text-[#0D7A53] dark:text-[#109E6C]"
        >
          {saveStamp}
        </p>
      )}

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-12">
        {/* LEFT COLUMN: Masthead, Layout, Appearance */}
        <div className="space-y-8 xl:col-span-5">
          {/* Masthead */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-nous-text">Masthead</h4>

            <div className="space-y-1.5">
              <label
                htmlFor="stand-publication-title"
                className="block text-xs text-nous-subtle"
              >
                Publication title
              </label>
              <input
                id="stand-publication-title"
                type="text"
                value={config.publicationTitle}
                onChange={(e) =>
                  setConfig((prev) =>
                    prev ? { ...prev, publicationTitle: e.target.value } : prev
                  )
                }
                maxLength={120}
                className="w-full rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-sm text-nous-text outline-none transition-colors focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="stand-curator-statement"
                className="block text-xs text-nous-subtle"
              >
                Curator’s statement
              </label>
              <textarea
                id="stand-curator-statement"
                rows={3}
                value={config.curatorStatement}
                onChange={(e) =>
                  setConfig((prev) =>
                    prev ? { ...prev, curatorStatement: e.target.value } : prev
                  )
                }
                maxLength={320}
                className="w-full rounded-lg border border-nous-border bg-nous-base px-3.5 py-2 text-sm leading-relaxed text-nous-text outline-none transition-colors focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
              />
            </div>

            {/* Outbound Links */}
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs text-nous-subtle tabular-nums">
                <span>Outbound links</span>
                <span>{config.outboundLinks.length} of 6</span>
              </div>

              {config.outboundLinks.length > 0 && (
                <ul className="divide-y divide-nous-border border-y border-nous-border">
                  {config.outboundLinks.map((lnk, idx) => (
                    <li
                      key={`${lnk.label}-${idx}`}
                      className="flex items-center justify-between gap-3 py-2 text-xs"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-medium text-nous-text">{lnk.label}</span>
                        <span className="mx-1.5 text-nous-subtle" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-nous-subtle">{lnk.url}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  outboundLinks: prev.outboundLinks.filter((_, i) => i !== idx),
                                }
                              : prev
                          )
                        }
                        aria-label={`Remove ${lnk.label}`}
                        className="shrink-0 p-1 text-nous-subtle transition-colors hover:text-[#9B2C2C] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {config.outboundLinks.length < 6 && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newLinkLabel}
                    onChange={(e) => setNewLinkLabel(e.target.value)}
                    placeholder="Label"
                    aria-label="Outbound link label"
                    className="w-28 flex-1 rounded-lg border border-nous-border bg-nous-base px-3 py-1.5 text-xs text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                  />
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddLink();
                      }
                    }}
                    placeholder="https://…"
                    aria-label="Outbound link URL"
                    className="w-40 flex-[1.6] rounded-lg border border-nous-border bg-nous-base px-3 py-1.5 font-mono text-xs text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="inline-flex items-center gap-1 rounded-lg border border-nous-border bg-nous-surface px-3 py-1.5 text-xs font-medium text-nous-text transition-colors hover:border-nous-text cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Layout */}
          <div className="space-y-3 border-t border-nous-border pt-6">
            <h4 className="text-sm font-semibold text-nous-text">Stand layout</h4>
            <div
              role="group"
              aria-label="Stand layout"
              className="grid grid-cols-3 gap-1 rounded-lg bg-nous-surface p-1"
            >
              {LAYOUT_MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = config.layoutMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setConfig((prev) => (prev ? { ...prev, layoutMode: opt.id } : prev))
                    }
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-nous-base text-nous-text shadow-xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-[#0D7A53] dark:text-[#109E6C]' : ''
                      }`}
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs leading-relaxed text-nous-subtle">{selectedLayout.caption}</p>
          </div>

          {/* Appearance */}
          <div className="space-y-4 border-t border-nous-border pt-6">
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="block text-sm font-semibold text-nous-text">
                  Match Brand Likeness
                </span>
                <span className="block text-xs leading-relaxed text-nous-subtle">
                  Inherits your Tailor paper tint, ink palette, type pairing, and grain.
                </span>
              </div>
              <input
                type="checkbox"
                checked={config.syncWithBrandLikeness}
                onChange={(e) =>
                  setConfig((prev) =>
                    prev
                      ? {
                          ...prev,
                          syncWithBrandLikeness: e.target.checked,
                          themeOverride: e.target.checked ? prev.themeOverride : activeTheme,
                        }
                      : prev
                  )
                }
                className="mt-1 h-4 w-4 shrink-0 accent-[#0D7A53] dark:accent-[#109E6C]"
              />
            </label>

            {/* Unboxed palette summary */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-nous-subtle">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3 w-3 rounded-sm border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: activeTheme.paperTint }}
                />
                <span>Paper</span>
                <span className="font-mono text-nous-text">{activeTheme.paperTint}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3 w-3 rounded-sm border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: activeTheme.inkColor }}
                />
                <span>Ink</span>
                <span className="font-mono text-nous-text">{activeTheme.inkColor}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-3 w-3 rounded-sm border border-black/15 dark:border-white/20"
                  style={{ backgroundColor: activeTheme.accentColor }}
                />
                <span>Accent</span>
                <span className="font-mono text-nous-text">{activeTheme.accentColor}</span>
              </span>
            </div>

            {!config.syncWithBrandLikeness && (
              <div className="grid grid-cols-3 gap-3 border-t border-nous-border pt-4">
                <label className="block space-y-1.5 text-xs text-nous-subtle">
                  <span>Paper tint</span>
                  <input
                    type="color"
                    value={config.themeOverride.paperTint}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: {
                                ...prev.themeOverride,
                                paperTint: e.target.value.toUpperCase(),
                              },
                            }
                          : prev
                      )
                    }
                    className="h-9 w-full cursor-pointer rounded-lg border border-nous-border bg-transparent p-0.5"
                  />
                </label>

                <label className="block space-y-1.5 text-xs text-nous-subtle">
                  <span>Ink</span>
                  <input
                    type="color"
                    value={config.themeOverride.inkColor}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: {
                                ...prev.themeOverride,
                                inkColor: e.target.value.toUpperCase(),
                              },
                            }
                          : prev
                      )
                    }
                    className="h-9 w-full cursor-pointer rounded-lg border border-nous-border bg-transparent p-0.5"
                  />
                </label>

                <label className="block space-y-1.5 text-xs text-nous-subtle">
                  <span>Accent</span>
                  <input
                    type="color"
                    value={config.themeOverride.accentColor}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: {
                                ...prev.themeOverride,
                                accentColor: e.target.value.toUpperCase(),
                              },
                            }
                          : prev
                      )
                    }
                    className="h-9 w-full cursor-pointer rounded-lg border border-nous-border bg-transparent p-0.5"
                  />
                </label>

                <label className="col-span-2 block space-y-1.5 text-xs text-nous-subtle">
                  <span>Typography</span>
                  <select
                    value={config.themeOverride.fontPairing}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: {
                                ...prev.themeOverride,
                                fontPairing: e.target.value as StandFontPairing,
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full rounded-lg border border-nous-border bg-nous-base px-3 py-2 text-xs text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                  >
                    <option value="cormorant_jetbrains">Cormorant Garamond + JetBrains Mono</option>
                    <option value="im_fell_ibm">IM Fell English + IBM Plex Mono</option>
                    <option value="editorial_classic">Cormorant Classic + IBM Plex Mono</option>
                  </select>
                </label>

                <label className="block space-y-1.5 text-xs text-nous-subtle">
                  <span>Corners</span>
                  <select
                    value={config.themeOverride.borderRadius}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: {
                                ...prev.themeOverride,
                                borderRadius: e.target.value as StandBorderRadius,
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full rounded-lg border border-nous-border bg-nous-base px-3 py-2 text-xs text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                  >
                    <option value="none">Square</option>
                    <option value="sm">Crisp</option>
                    <option value="md">Rounded</option>
                  </select>
                </label>

                <label className="col-span-3 block space-y-1.5 text-xs text-nous-subtle">
                  <div className="flex justify-between tabular-nums">
                    <span>Paper grain</span>
                    <span className="font-mono text-nous-text">
                      {Math.round(config.themeOverride.paperGrain * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.themeOverride.paperGrain}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: {
                                ...prev.themeOverride,
                                paperGrain: Number(e.target.value),
                              },
                            }
                          : prev
                      )
                    }
                    className="w-full accent-[#0D7A53] dark:accent-[#109E6C]"
                  />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Unified Share Card Preview */}
        <div className="space-y-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-3">
              <h4 className="text-sm font-semibold text-nous-text">Share card</h4>
              <a
                href={ogPngUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-nous-subtle transition-colors hover:text-nous-text whitespace-nowrap shrink-0"
              >
                <span>Open PNG</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div
              role="group"
              aria-label="Share card source"
              className="inline-flex rounded-lg bg-nous-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={config.ogConfig.mode === 'brand_likeness'}
                onClick={() =>
                  setConfig((prev) =>
                    prev
                      ? { ...prev, ogConfig: { ...prev.ogConfig, mode: 'brand_likeness' } }
                      : prev
                  )
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  config.ogConfig.mode === 'brand_likeness'
                    ? 'bg-nous-base text-nous-text shadow-xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Auto from Stand
              </button>
              <button
                type="button"
                aria-pressed={config.ogConfig.mode === 'custom'}
                onClick={() =>
                  setConfig((prev) =>
                    prev
                      ? { ...prev, ogConfig: { ...prev.ogConfig, mode: 'custom' } }
                      : prev
                  )
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  config.ogConfig.mode === 'custom'
                    ? 'bg-nous-base text-nous-text shadow-xs'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Custom
              </button>
            </div>
          </div>

          {/* Optional Custom Social Card Overrides */}
          {config.ogConfig.mode === 'custom' && (
            <div className="space-y-3 border-y border-nous-border py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs text-nous-subtle">
                  <span>Custom title</span>
                  <input
                    type="text"
                    value={config.ogConfig.customTitle}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              ogConfig: { ...prev.ogConfig, customTitle: e.target.value },
                            }
                          : prev
                      )
                    }
                    placeholder={config.publicationTitle}
                    maxLength={120}
                    className="w-full rounded-lg border border-nous-border bg-nous-base px-3 py-1.5 text-xs text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                  />
                </label>

                <label className="block space-y-1 text-xs text-nous-subtle">
                  <span>Cover image (1200×630)</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={
                        config.ogConfig.customImageUrl.startsWith('data:image/')
                          ? 'Uploaded custom cover'
                          : config.ogConfig.customImageUrl
                      }
                      onChange={(e) =>
                        setConfig((prev) =>
                          prev
                            ? {
                                ...prev,
                                ogConfig: { ...prev.ogConfig, customImageUrl: e.target.value },
                              }
                            : prev
                        )
                      }
                      placeholder="https://… or upload"
                      className="min-w-0 flex-1 rounded-lg border border-nous-border bg-nous-base px-3 py-1.5 font-mono text-xs text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadCustomOg}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-nous-border bg-nous-surface px-3 py-1.5 text-xs font-medium text-nous-text transition-colors hover:border-nous-text cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload</span>
                    </button>
                  </div>
                </label>
              </div>

              <label className="block space-y-1 text-xs text-nous-subtle">
                <span>Custom description</span>
                <textarea
                  rows={2}
                  value={config.ogConfig.customDescription}
                  onChange={(e) =>
                    setConfig((prev) =>
                      prev
                        ? {
                            ...prev,
                            ogConfig: { ...prev.ogConfig, customDescription: e.target.value },
                          }
                        : prev
                    )
                  }
                  placeholder={config.curatorStatement}
                  maxLength={280}
                  className="w-full rounded-lg border border-nous-border bg-nous-base px-3 py-1.5 text-xs leading-relaxed text-nous-text outline-none focus:border-[#0D7A53] dark:focus:border-[#109E6C]"
                />
              </label>

              {uploadError && <p className="text-xs text-[#9B2C2C]">{uploadError}</p>}
            </div>
          )}

          {/* Platform & Edition Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div
              role="tablist"
              aria-label="Preview platform"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-nous-surface p-0.5"
            >
              {UNFURL_PLATFORM_OPTIONS.map((plat) => (
                <button
                  key={plat.id}
                  role="tab"
                  type="button"
                  aria-selected={unfurlPlatform === plat.id}
                  onClick={() => setUnfurlPlatform(plat.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    unfurlPlatform === plat.id
                      ? 'bg-nous-base text-nous-text shadow-xs'
                      : 'text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {plat.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {unfurlPlatform === 'x' && (
                <button
                  type="button"
                  onClick={() => setXDarkSurface((prev) => !prev)}
                  className="rounded-md border border-nous-border px-2.5 py-1 text-xs text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap"
                >
                  {xDarkSurface ? 'Dark feed' : 'Light feed'}
                </button>
              )}

              {cloudEditions.length > 0 && (
                <select
                  aria-label="Preview target"
                  value={selectedIssueSlug}
                  onChange={(e) => setSelectedIssueSlug(e.target.value)}
                  className="max-w-[200px] rounded-md border border-nous-border bg-nous-base px-2.5 py-1 text-xs text-nous-text outline-none focus:border-[#0D7A53]"
                >
                  <option value="">Main Stand</option>
                  {cloudEditions.map((ed) => (
                    <option key={ed.slug} value={ed.slug}>
                      {ed.issueNumber ? `${ed.issueNumber} — ` : ''}
                      {ed.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Unified Preview Stage */}
          <div className="rounded-xl bg-nous-surface p-4 sm:p-5">
            {unfurlPlatform === 'imessage' && (
              <div className="mx-auto max-w-[520px] overflow-hidden rounded-xl border border-nous-border bg-nous-base">
                {renderCardArtwork('rounded-none')}
                <div className="border-t border-nous-border px-3.5 py-2.5">
                  <div className="truncate text-xs font-semibold text-nous-text">
                    {previewTitle}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-nous-subtle">{displayHost}</div>
                </div>
              </div>
            )}

            {unfurlPlatform === 'x' && (
              <div
                className={`mx-auto max-w-[520px] rounded-xl border p-4 transition-colors ${
                  xDarkSurface
                    ? 'border-[#2F3336] bg-[#000000] text-[#E7E9EA]'
                    : 'border-[#CFD9DE] bg-[#FFFFFF] text-[#0F1419]'
                }`}
              >
                <div className="mb-2.5 flex items-center gap-2 text-xs">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-serif italic text-sm"
                    style={{
                      backgroundColor: activeTheme.paperTint,
                      color: activeTheme.inkColor,
                      borderColor: activeTheme.borderColor,
                    }}
                  >
                    {config.handle.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate font-semibold">{config.publicationTitle}</span>
                  <span className={xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'}>
                    @{config.handle}
                  </span>
                </div>
                <div
                  className={`overflow-hidden rounded-xl border ${
                    xDarkSurface ? 'border-[#2F3336]' : 'border-[#CFD9DE]'
                  }`}
                >
                  {renderCardArtwork('rounded-none')}
                  <div
                    className={`border-t px-3.5 py-2.5 ${
                      xDarkSurface ? 'border-[#2F3336]' : 'border-[#CFD9DE]'
                    }`}
                  >
                    <div
                      className={`truncate text-[11px] ${
                        xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'
                      }`}
                    >
                      {displayHost}
                    </div>
                    <div className="truncate text-xs font-medium">{previewTitle}</div>
                    <div
                      className={`mt-0.5 line-clamp-1 text-[11px] ${
                        xDarkSurface ? 'text-[#71767B]' : 'text-[#536471]'
                      }`}
                    >
                      {previewDescription}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {unfurlPlatform === 'discord' && (
              <div className="mx-auto max-w-[520px] rounded-xl border border-[#1E1F22] bg-[#313338] p-4 text-[#DBDEE1]">
                <div className="space-y-2 rounded-lg bg-[#2B2D31] p-3.5">
                  <div className="truncate text-[11px] text-[#B5BAC1]">{displayHost}</div>
                  <div className="text-sm font-semibold text-[#00A8FC]">{previewTitle}</div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-[#DBDEE1]">
                    {previewDescription}
                  </p>
                  <div className="pt-1">{renderCardArtwork('rounded-md')}</div>
                </div>
              </div>
            )}

            {unfurlPlatform === 'telegram' && (
              <div className="mx-auto max-w-[520px] rounded-xl border border-[#1E2C3A] bg-[#0E1621] p-4 text-[#F5F5F5]">
                <div className="ml-auto max-w-[440px] space-y-2 rounded-xl rounded-br-sm bg-[#2B5278] p-3">
                  <div className="truncate text-xs text-[#7CC4FA]">{shareUrl}</div>
                  <div className="space-y-2 rounded-md bg-[#224262]/90 p-2.5">
                    <div>
                      <div className="truncate text-[11px] font-semibold text-[#7CC4FA]">
                        {displayHost}
                      </div>
                      <div className="line-clamp-1 text-xs font-semibold text-white">
                        {previewTitle}
                      </div>
                      <div className="line-clamp-2 text-[11px] text-[#D7E6F4]">
                        {previewDescription}
                      </div>
                    </div>
                    {renderCardArtwork('rounded-sm')}
                  </div>
                </div>
              </div>
            )}

            {unfurlPlatform === 'slack' && (
              <div className="mx-auto max-w-[520px] rounded-xl border border-nous-border bg-nous-base p-4">
                <div className="mb-2.5 space-y-0.5">
                  <div className="text-[11px] font-semibold text-nous-subtle">{displayHost}</div>
                  <div className="text-xs font-semibold text-[#1264A3] dark:text-sky-400">
                    {previewTitle}
                  </div>
                  <div className="line-clamp-2 text-xs text-nous-text">{previewDescription}</div>
                </div>
                {renderCardArtwork('rounded-md')}
              </div>
            )}
          </div>

          {/* Utility Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => handleCopy('share-url', shareUrl)}
                className="inline-flex items-center gap-1.5 text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'share-url' ? (
                  <Check className="h-3.5 w-3.5 text-[#0D7A53] dark:text-[#109E6C]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === 'share-url' ? 'Share link copied' : 'Copy share link'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy('og-img-url', ogPngUrl)}
                className="inline-flex items-center gap-1.5 text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'og-img-url' ? (
                  <Check className="h-3.5 w-3.5 text-[#0D7A53] dark:text-[#109E6C]" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                <span>{copiedKey === 'og-img-url' ? 'Image URL copied' : 'Copy image URL'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowMetaInspector((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-nous-subtle transition-colors hover:text-nous-text cursor-pointer whitespace-nowrap shrink-0"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{showMetaInspector ? 'Hide meta tags' : 'Meta tags'}</span>
            </button>
          </div>

          {showMetaInspector && (
            <div className="space-y-2 border-t border-nous-border pt-3">
              <div className="flex items-center justify-between text-xs text-nous-subtle">
                <span>HTML meta &amp; JSON-LD</span>
                <button
                  type="button"
                  onClick={() => handleCopy('meta-tags', generatedMetaSnippet)}
                  className="inline-flex items-center gap-1 text-nous-text hover:text-[#0D7A53] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedKey === 'meta-tags' ? (
                    <Check className="h-3.5 w-3.5 text-[#0D7A53] dark:text-[#109E6C]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === 'meta-tags' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-[#141413] p-4 font-mono text-[11px] leading-relaxed text-[#FAF8F5]">
                <code>{generatedMetaSnippet}</code>
              </pre>
            </div>
          )}
        </div>
      </div>

      <CustomDomainSetupModal
        isOpen={isDomainModalOpen}
        onClose={() => setIsDomainModalOpen(false)}
        standConfig={config}
        profile={profile}
        calibration={calibration}
        editions={localEditions}
        onStandConfigSaved={(updated) => setConfig(updated)}
      />
    </section>
  );
};

export default TailorStandAndOgPanel;
