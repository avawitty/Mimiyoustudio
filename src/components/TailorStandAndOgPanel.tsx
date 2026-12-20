import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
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
  Share2,
  Sparkles,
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
import { OpenGraphPreviewCard } from './OpenGraphPreviewCard';

interface TailorStandAndOgPanelProps {
  uid: string;
  profile?: UserProfile | null;
  calibration?: TailorCalibrationInput | null;
}

type UnfurlPlatform = 'imessage' | 'x' | 'slack';

const LAYOUT_MODE_OPTIONS: Array<{
  id: StandLayoutMode;
  label: string;
  caption: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'broadsheet',
    label: 'Broadsheet (Vitrine)',
    caption: 'Full-scale pinned hero edition with editor’s note and indexed archive below.',
    icon: Newspaper,
  },
  {
    id: 'archive_index',
    label: 'Archive Index',
    caption: 'Bibliographic catalog ledger with issue numbers, dates, plate counts, and tags.',
    icon: LayoutList,
  },
  {
    id: 'gallery_table',
    label: 'Gallery Table',
    caption: 'Asymmetric multi-column spread pairing cover art alongside specimen plates.',
    icon: LayoutGrid,
  },
];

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

  const featuredCoverUrl = useMemo(() => {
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
  }, [config?.pinnedIssueSlug, cloudEditions, localEditions]);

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

  if (isLoading || !config || !activeTheme) {
    return (
      <div className="rounded-md border border-nous-border bg-[#F7F4ED] p-6 text-xs font-mono text-nous-subtle">
        Loading User Stand &amp; Open Graph configuration…
      </div>
    );
  }

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
  const canonicalUrl = buildStandCanonicalUrl(config, origin);
  const rssUrls = buildStandRssUrls(config, origin);
  const ogPngUrl = buildStandOgImageUrl(config.handle, origin, config.updatedAt.slice(0, 19));
  const customDomainActive = isCustomDomainVerified(config.customDomain);
  const displayHost = customDomainActive
    ? config.customDomain.domain
    : `mimi.you/@${config.handle}`;
  const fontCss = getFontPairingCss(activeTheme.fontPairing);

  const previewTitle =
    config.ogConfig.mode === 'custom' && config.ogConfig.customTitle.trim()
      ? config.ogConfig.customTitle.trim()
      : config.publicationTitle;
  const previewDescription =
    config.ogConfig.mode === 'custom' && config.ogConfig.customDescription.trim()
      ? config.ogConfig.customDescription.trim()
      : config.curatorStatement || 'Archival print-house editions on mimi.you.';
  const previewImageUrl =
    config.ogConfig.mode === 'custom' && config.ogConfig.customImageUrl.trim()
      ? config.ogConfig.customImageUrl.trim()
      : featuredCoverUrl;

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
          ? `Synced @${saved.handle} across ${handleSyncCount} published ${handleSyncCount === 1 ? 'work' : 'works'} & updated Stand`
          : `Saved Stand (${refreshedCloud.length} live ${refreshedCloud.length === 1 ? 'edition' : 'editions'}) & synced Open Graph card`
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
            ? ` (updated username on ${reconciled.updated} ${reconciled.updated === 1 ? 'work' : 'works'})`
            : '')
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
            outboundLinks: [...prev.outboundLinks, { label: label.slice(0, 48), url: normalizedUrl }].slice(0, 6),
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

  const radiusClass =
    activeTheme.borderRadius === 'none'
      ? 'rounded-none'
      : activeTheme.borderRadius === 'sm'
      ? 'rounded-sm'
      : 'rounded-md';

  return (
    <section className="space-y-6 rounded-md border border-[#CFC7B8] bg-[#F7F4ED] p-5 text-[#171614] dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-100 sm:p-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DDD6C8] pb-4 dark:border-zinc-700/80">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D7A53]">
            <Newspaper className="h-3.5 w-3.5" />
            <span>USER STAND · CUSTOM DOMAIN · OPEN GRAPH SUITE</span>
          </div>
          <h3
            className="mt-1 text-2xl font-normal leading-tight"
            style={{ fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif' }}
          >
            Public Stand &amp; Editorial Unfurl Studio
          </h3>
          <p className="mt-1 max-w-2xl text-xs text-[#5E5A52] dark:text-zinc-400">
            Configure your public newsstand at <span className="font-mono">/@{config.handle}</span>, inherit your Tailor Brand Likeness automatically, connect your own domain, and preview how links unfurl in iMessage, X, and Slack.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="sync-stand-published-works-btn"
            onClick={() => void handleSyncPublishedWorks()}
            disabled={isSyncingWorks}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-white px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#171614] transition-colors hover:border-[#0D7A53] disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncingWorks ? 'animate-spin' : ''}`} />
            <span>
              {isSyncingWorks
                ? 'Syncing…'
                : `Sync Published Set (${cloudEditions.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsDomainModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#0D7A53] bg-[#0D7A53] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#0A6343] cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>
              {config.customDomain.domain ? 'Manage Custom Domain' : 'Connect Custom Domain'}
            </span>
          </button>

          <a
            href={`/@${encodeURIComponent(config.handle)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CFC7B8] bg-white px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#171614] transition-colors hover:border-[#171614] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            <span>Open Public Stand</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Domain & RSS Status Strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-md border border-[#DDD6C8] bg-[#F2EDE3]/80 px-3.5 py-2.5 dark:border-zinc-700 dark:bg-zinc-800/70">
          <div className="min-w-0">
            <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-400">
              Canonical Stand Address
            </div>
            <div className="mt-0.5 truncate font-mono text-xs font-medium">
              {canonicalUrl}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('stand-url', canonicalUrl)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1 font-mono text-[10px] text-[#171614] hover:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
          >
            {copiedKey === 'stand-url' ? <Check className="h-3 w-3 text-[#0D7A53]" /> : <Copy className="h-3 w-3" />}
            <span>{copiedKey === 'stand-url' ? 'Copied' : 'Copy URL'}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-md border border-[#DDD6C8] bg-[#F2EDE3]/80 px-3.5 py-2.5 dark:border-zinc-700 dark:bg-zinc-800/70">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-400">
              <Rss className="h-3 w-3 text-[#0D7A53]" />
              <span>Auto-Generated RSS Feed</span>
            </div>
            <div className="mt-0.5 truncate font-mono text-xs font-medium">
              {rssUrls.rssXmlUrl}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('rss-url', rssUrls.rssXmlUrl)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1 font-mono text-[10px] text-[#171614] hover:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
          >
            {copiedKey === 'rss-url' ? <Check className="h-3 w-3 text-[#0D7A53]" /> : <Copy className="h-3 w-3" />}
            <span>{copiedKey === 'rss-url' ? 'Copied' : 'Copy RSS Feed URL'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Editorial Grid: Left = Stand & Brand Likeness, Right = Open Graph & Live Unfurl */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN: STAND IDENTITY + BRAND LIKENESS SYNC + CURATORIAL LAYOUT */}
        <div className="space-y-5 xl:col-span-6">
          {/* Masthead Fields */}
          <div className="space-y-3 rounded-md border border-[#DDD6C8] bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800/60">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-300">
                Masthead &amp; Colophon
              </span>
              <span className="font-mono text-[10px] text-[#0D7A53]">
                {formatIssnSerial(config.handle)}
              </span>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.15em] text-[#5E5A52] dark:text-zinc-400">
                Publication Title
              </label>
              <input
                type="text"
                value={config.publicationTitle}
                onChange={(e) =>
                  setConfig((prev) =>
                    prev ? { ...prev, publicationTitle: e.target.value } : prev
                  )
                }
                maxLength={120}
                className="mt-1 w-full rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-3 py-2 text-sm text-[#171614] outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.15em] text-[#5E5A52] dark:text-zinc-400">
                Curator’s Statement
              </label>
              <textarea
                rows={2}
                value={config.curatorStatement}
                onChange={(e) =>
                  setConfig((prev) =>
                    prev ? { ...prev, curatorStatement: e.target.value } : prev
                  )
                }
                maxLength={320}
                className="mt-1 w-full rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-3 py-2 text-xs leading-relaxed text-[#171614] outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {/* Minimal Outbound Links */}
            <div className="space-y-2 pt-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-[#5E5A52] dark:text-zinc-400">
                Colophon Outbound Links ({config.outboundLinks.length}/6)
              </div>
              {config.outboundLinks.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {config.outboundLinks.map((lnk, idx) => (
                    <span
                      key={`${lnk.label}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#DDD6C8] bg-[#F7F4ED] px-2.5 py-1 font-mono text-[10px] text-[#171614] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      <span>{lnk.label}</span>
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
                        className="text-[#7C766C] hover:text-[#9B2C2C]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {config.outboundLinks.length < 6 && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newLinkLabel}
                    onChange={(e) => setNewLinkLabel(e.target.value)}
                    placeholder="Label (e.g. Portfolio)"
                    className="w-32 flex-1 rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900"
                  />
                  <input
                    type="text"
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://…"
                    className="w-40 flex-[1.5] rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="inline-flex items-center gap-1 rounded-md border border-[#CFC7B8] bg-[#F7F4ED] px-2.5 py-1.5 font-mono text-[10px] uppercase hover:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-800"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3 Curatorial Layout Modes */}
          <div className="space-y-2.5 rounded-md border border-[#DDD6C8] bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800/60">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-300">
              Curatorial Stand Layout
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {LAYOUT_MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = config.layoutMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => (prev ? { ...prev, layoutMode: opt.id } : prev))
                    }
                    className={`flex flex-col items-start gap-1.5 rounded-md border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#0D7A53] bg-[#EBF6F1] text-[#171614] dark:bg-emerald-950/40 dark:text-zinc-100'
                        : 'border-[#DDD6C8] bg-[#FAF8F4] text-[#3F3C36] hover:border-[#171614] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#0D7A53]' : 'text-[#7C766C]'}`} />
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em]">
                      {opt.label}
                    </span>
                    <span className="text-[11px] leading-snug opacity-80">{opt.caption}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brand Likeness Inheritance Toggle + Optional Overrides */}
          <div className="space-y-3 rounded-md border border-[#DDD6C8] bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800/60">
            <label className="flex cursor-pointer items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0D7A53]" />
                  <span>Sync Stand aesthetic with Brand Likeness</span>
                </div>
                <p className="mt-1 text-xs text-[#5E5A52] dark:text-zinc-400">
                  Automatically inherits your Tailor paper stock tint, ink &amp; accent palette, typography pairing, and paper grain so your Stand matches your zines.
                </p>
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
                className="mt-1 h-4 w-4 shrink-0 accent-[#0D7A53]"
              />
            </label>

            {/* Swatch Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[10px] text-[#5E5A52] dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#DDD6C8] bg-[#FAF8F4] px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
                <span
                  className="h-3 w-3 rounded-sm border border-black/15"
                  style={{ backgroundColor: activeTheme.paperTint }}
                />
                <span>Paper {activeTheme.paperTint}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#DDD6C8] bg-[#FAF8F4] px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
                <span
                  className="h-3 w-3 rounded-sm border border-black/15"
                  style={{ backgroundColor: activeTheme.inkColor }}
                />
                <span>Ink {activeTheme.inkColor}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#DDD6C8] bg-[#FAF8F4] px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
                <span
                  className="h-3 w-3 rounded-sm border border-black/15"
                  style={{ backgroundColor: activeTheme.accentColor }}
                />
                <span>Accent {activeTheme.accentColor}</span>
              </span>
            </div>

            {/* Stand-Specific Overrides when Sync is toggled OFF */}
            {!config.syncWithBrandLikeness && (
              <div className="grid grid-cols-2 gap-3 border-t border-[#EFEAE0] pt-3 sm:grid-cols-3 dark:border-zinc-700">
                <label className="block space-y-1 font-mono text-[10px] uppercase text-[#5E5A52] dark:text-zinc-400">
                  <span>Paper Tint</span>
                  <input
                    type="color"
                    value={config.themeOverride.paperTint}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: { ...prev.themeOverride, paperTint: e.target.value.toUpperCase() },
                            }
                          : prev
                      )
                    }
                    className="h-8 w-full cursor-pointer rounded-md border border-[#CFC7B8] bg-transparent p-0.5"
                  />
                </label>
                <label className="block space-y-1 font-mono text-[10px] uppercase text-[#5E5A52] dark:text-zinc-400">
                  <span>Ink</span>
                  <input
                    type="color"
                    value={config.themeOverride.inkColor}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: { ...prev.themeOverride, inkColor: e.target.value.toUpperCase() },
                            }
                          : prev
                      )
                    }
                    className="h-8 w-full cursor-pointer rounded-md border border-[#CFC7B8] bg-transparent p-0.5"
                  />
                </label>
                <label className="block space-y-1 font-mono text-[10px] uppercase text-[#5E5A52] dark:text-zinc-400">
                  <span>Accent</span>
                  <input
                    type="color"
                    value={config.themeOverride.accentColor}
                    onChange={(e) =>
                      setConfig((prev) =>
                        prev
                          ? {
                              ...prev,
                              themeOverride: { ...prev.themeOverride, accentColor: e.target.value.toUpperCase() },
                            }
                          : prev
                      )
                    }
                    className="h-8 w-full cursor-pointer rounded-md border border-[#CFC7B8] bg-transparent p-0.5"
                  />
                </label>

                <label className="col-span-2 block space-y-1 font-mono text-[10px] uppercase text-[#5E5A52] dark:text-zinc-400">
                  <span>Typography Pairing</span>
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
                    className="w-full rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#171614] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="cormorant_jetbrains">Cormorant Garamond + JetBrains Mono</option>
                    <option value="im_fell_ibm">IM Fell English + IBM Plex Mono</option>
                    <option value="editorial_classic">Cormorant Classic + IBM Plex Mono</option>
                  </select>
                </label>

                <label className="block space-y-1 font-mono text-[10px] uppercase text-[#5E5A52] dark:text-zinc-400">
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
                    className="w-full rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#171614] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="none">Square (0px)</option>
                    <option value="sm">Crisp (2px)</option>
                    <option value="md">Micro (6px)</option>
                  </select>
                </label>

                <label className="col-span-2 sm:col-span-3 block space-y-1 font-mono text-[10px] uppercase text-[#5E5A52] dark:text-zinc-400">
                  <div className="flex justify-between">
                    <span>Paper Stock Grain</span>
                    <span>{Math.round(config.themeOverride.paperGrain * 100)}%</span>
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
                    className="w-full accent-[#0D7A53]"
                  />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: OPEN GRAPH & SOCIAL CARD SUITE */}
        <div className="space-y-4 xl:col-span-6">
          <div className="space-y-4 rounded-md border border-[#DDD6C8] bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0D7A53]">
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Open Graph &amp; Social Card</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#5E5A52] dark:text-zinc-400">
                  Server-rendered 1200×630 print-house PNG active on <span className="font-mono">mimi.you/@{config.handle}</span> — no custom domain required.
                </p>
              </div>
              <a
                href={ogPngUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1 font-mono text-[10px] uppercase text-[#171614] hover:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <ImageIcon className="h-3 w-3" />
                <span>Live PNG ↗</span>
              </a>
            </div>

            {/* Mode Switcher: Auto-Sync with Brand Likeness vs Custom Social Card */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) =>
                    prev
                      ? { ...prev, ogConfig: { ...prev.ogConfig, mode: 'brand_likeness' } }
                      : prev
                  )
                }
                className={`rounded-md border px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                  config.ogConfig.mode === 'brand_likeness'
                    ? 'border-[#0D7A53] bg-[#EBF6F1] font-semibold text-[#171614] dark:bg-emerald-950/40 dark:text-zinc-100'
                    : 'border-[#DDD6C8] bg-[#FAF8F4] text-[#5E5A52] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                Auto-Sync Brand Likeness
              </button>
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) =>
                    prev
                      ? { ...prev, ogConfig: { ...prev.ogConfig, mode: 'custom' } }
                      : prev
                  )
                }
                className={`rounded-md border px-3 py-2 text-left font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                  config.ogConfig.mode === 'custom'
                    ? 'border-[#0D7A53] bg-[#EBF6F1] font-semibold text-[#171614] dark:bg-emerald-950/40 dark:text-zinc-100'
                    : 'border-[#DDD6C8] bg-[#FAF8F4] text-[#5E5A52] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                Custom Social Card
              </button>
            </div>

            {/* Custom Social Card Override Inputs */}
            {config.ogConfig.mode === 'custom' && (
              <div className="space-y-2.5 rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-3 dark:border-zinc-700 dark:bg-zinc-900/70">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5E5A52] dark:text-zinc-400">
                    Custom og:title
                  </label>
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
                    className="mt-1 w-full rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5E5A52] dark:text-zinc-400">
                    Custom og:description
                  </label>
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
                    className="mt-1 w-full rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-950"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#5E5A52] dark:text-zinc-400">
                    Custom 1200×630 Cover Image URL or Upload
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="text"
                      value={
                        config.ogConfig.customImageUrl.startsWith('data:image/')
                          ? '[Uploaded custom 1200×630 cover]'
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
                      placeholder="https://… or upload below"
                      className="flex-1 rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-950"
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
                      className="inline-flex items-center gap-1 rounded-md border border-[#CFC7B8] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase hover:border-[#0D7A53] dark:border-zinc-600 dark:bg-zinc-800"
                    >
                      <Upload className="h-3 w-3" />
                      <span>Upload</span>
                    </button>
                  </div>
                  {uploadError && (
                    <p className="mt-1 text-[11px] text-[#9B2C2C]">{uploadError}</p>
                  )}
                </div>
              </div>
            )}

            {/* LIVE 1200×630 UNFULR PREVIEW (iMessage / X / Slack) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5E5A52] dark:text-zinc-400">
                  Live Unfurl Preview (1200×630)
                </span>
                <div className="inline-flex rounded-md border border-[#DDD6C8] bg-[#FAF8F4] p-0.5 font-mono text-[10px] dark:border-zinc-700 dark:bg-zinc-900">
                  {(['imessage', 'x', 'slack'] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setUnfurlPlatform(plat)}
                      className={`rounded-sm px-2 py-0.5 uppercase transition-colors ${
                        unfurlPlatform === plat
                          ? 'bg-[#171614] text-white dark:bg-zinc-100 dark:text-zinc-900'
                          : 'text-[#5E5A52] hover:text-[#171614] dark:text-zinc-400'
                      }`}
                    >
                      {plat === 'imessage' ? 'iMessage' : plat === 'x' ? 'X' : 'Slack'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Platform Frame */}
              <div
                className={`overflow-hidden border ${
                  unfurlPlatform === 'slack'
                    ? 'border-l-4 border-[#DDD6C8] bg-white pl-3 py-2.5 pr-3 dark:border-zinc-700 dark:bg-zinc-900'
                    : 'rounded-md border-[#CFC7B8] bg-[#FAF8F4] dark:border-zinc-700 dark:bg-zinc-900'
                }`}
                style={
                  unfurlPlatform === 'slack'
                    ? { borderLeftColor: activeTheme.accentColor }
                    : undefined
                }
              >
                {unfurlPlatform === 'slack' && (
                  <div className="mb-2 space-y-0.5">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5E5A52] dark:text-zinc-400">
                      {displayHost}
                    </div>
                    <div className="text-xs font-semibold text-[#1264A3] dark:text-sky-400">
                      {previewTitle}
                    </div>
                    <div className="line-clamp-2 text-[11px] text-[#3F3C36] dark:text-zinc-300">
                      {previewDescription}
                    </div>
                  </div>
                )}

                {/* 1200×630 Live Print-House Composition */}
                <div
                  className={`relative aspect-[1200/630] w-full overflow-hidden border ${radiusClass}`}
                  style={{
                    backgroundColor: activeTheme.paperTint,
                    color: activeTheme.inkColor,
                    borderColor: activeTheme.borderColor,
                  }}
                >
                  {/* Subtle archival inner frame */}
                  <div
                    className="pointer-events-none absolute inset-2.5 border"
                    style={{ borderColor: activeTheme.borderColor }}
                  />
                  <div className="relative flex h-full w-full items-stretch justify-between gap-4 p-5 sm:p-6">
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="truncate text-[9px] uppercase tracking-[0.2em]"
                          style={{
                            fontFamily: fontCss.monoFamily,
                            color: activeTheme.accentColor,
                          }}
                        >
                          {formatIssnSerial(config.handle)}
                        </span>
                        <span
                          className="hidden sm:inline text-[9px] uppercase tracking-[0.16em]"
                          style={{
                            fontFamily: fontCss.monoFamily,
                            color: activeTheme.mutedInkColor,
                          }}
                        >
                          {localEditions.length > 0
                            ? `${localEditions.length} EDITIONS`
                            : 'ARCHIVAL STAND'}
                        </span>
                      </div>

                      <div className="my-auto py-1">
                        <div
                          className="line-clamp-2 text-xl leading-[1.06] sm:text-2xl"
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
                        className="flex items-center justify-between border-t pt-2 text-[9px] uppercase tracking-[0.16em]"
                        style={{
                          borderColor: activeTheme.borderColor,
                          fontFamily: fontCss.monoFamily,
                          color: activeTheme.mutedInkColor,
                        }}
                      >
                        <span className="truncate">{displayHost}</span>
                        <span style={{ color: activeTheme.accentColor }}>MIMI.YOU</span>
                      </div>
                    </div>

                    {/* Right Specimen Cover Plate */}
                    <div
                      className="hidden w-[34%] shrink-0 overflow-hidden border sm:flex sm:flex-col sm:justify-between"
                      style={{
                        borderColor: activeTheme.borderColor,
                        backgroundColor: 'rgba(0,0,0,0.03)',
                      }}
                    >
                      {previewImageUrl ? (
                        <img
                          src={previewImageUrl}
                          alt={previewTitle}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-3 text-center">
                          <span
                            className="text-[9px] uppercase tracking-[0.22em]"
                            style={{
                              fontFamily: fontCss.monoFamily,
                              color: activeTheme.accentColor,
                            }}
                          >
                            PLATE SPECIMEN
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

                {/* iMessage / X Lower Metadata Strip */}
                {unfurlPlatform !== 'slack' && (
                  <div className="border-t border-[#DDD6C8] bg-white px-3.5 py-2.5 dark:border-zinc-700 dark:bg-zinc-950">
                    <div className="truncate text-xs font-semibold text-[#171614] dark:text-zinc-100">
                      {previewTitle}
                    </div>
                    {unfurlPlatform === 'x' && (
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-[#5E5A52] dark:text-zinc-400">
                        {previewDescription}
                      </div>
                    )}
                    <div className="mt-0.5 font-mono text-[10px] text-[#7C766C]">{displayHost}</div>
                  </div>
                )}
              </div>

              {/* Dynamic Meta Tag Reflection */}
              <div className="rounded-md border border-[#E6E0D5] bg-[#FAF8F4] px-3 py-2 font-mono text-[10px] text-[#5E5A52] dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-400">
                <div className="truncate">
                  og:url → <span className="text-[#171614] dark:text-zinc-200">{canonicalUrl}</span>
                </div>
                <div className="truncate">
                  theme-color →{' '}
                  <span className="text-[#171614] dark:text-zinc-200">{activeTheme.paperTint}</span> ·
                  RSS → <span className="text-[#0D7A53]">{rssUrls.rssXmlUrl}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* OPENGRAPH & SOCIAL CARD UNFURL SPECIMEN LAB (X · Discord · Telegram) */}
      <div
        id="tailor-opengraph-specimen-lab"
        data-testid="tailor-opengraph-specimen-lab"
        className="space-y-5 border-t border-[#DDD6C8] pt-6 dark:border-zinc-700/80"
      >
        <div className="max-w-3xl space-y-1.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            OPENGRAPH &amp; SOCIAL CARDS · UNFURL SPECIMEN LAB
          </p>
          <h4
            className="font-serif italic text-2xl sm:text-3xl text-[#171614] dark:text-zinc-100 leading-tight"
            style={{ fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif' }}
          >
            Test Personalized Share Links &amp; Social Cards
          </h4>
          <p className="font-sans text-xs text-[#5E5A52] dark:text-zinc-400 leading-relaxed">
            Inspect how your live <code className="font-mono text-[11px]">1200×630</code> Open Graph PNG,
            Twitter summary card, and Schema.org metadata unfurl on X, Discord, and Telegram across{' '}
            <code className="font-mono text-[11px]">mimi.you/@{config.handle}</code> or your verified custom domain.
          </p>
        </div>

        <OpenGraphPreviewCard
          syncedStandDraft={{
            handle: config.handle,
            title: previewTitle,
            description: previewDescription,
            customDomain: customDomainActive ? config.customDomain.domain : '',
            customImageUrl:
              config.ogConfig.mode === 'custom' ? config.ogConfig.customImageUrl : '',
            mode: config.ogConfig.mode,
          }}
        />
      </div>

      {/* Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDD6C8] pt-4 dark:border-zinc-700/80">
        <div className="font-mono text-[11px] text-[#0D7A53]">
          {saveStamp || 'Changes sync to Firestore, your public /@handle Stand, RSS feed, and live OG PNG card.'}
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-md border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F4ED] transition-colors hover:border-[#0D7A53] hover:bg-[#0D7A53] disabled:opacity-50 dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          <span>{isSaving ? 'Publishing Stand…' : 'Save Stand & OG Settings'}</span>
        </button>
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
