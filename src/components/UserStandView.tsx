import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  LayoutList,
  LogIn,
  Newspaper,
  Rss,
  Share2,
  X,
} from 'lucide-react';
import { AccountAccessPanel } from './AccountAccessPanel';
import { TasteReadingCard } from './TasteReadingCard';
import { createEditorialSvgDataUri } from '../utils/zineLogic';
import { resolveCdnMediaUrl } from '../services/mediaCdn';
import {
  buildStandEmbedSnippets,
  DEFAULT_STAND_THEME,
  formatIssnSerial,
  getFontPairingCss,
  normalizeStandHandle,
  sanitizeSafeHttpUrl,
  summarizeZineForStand,
  type PublicStandEditionSummary,
  type StandLayoutMode,
} from '../utils/standConfig';
import {
  fetchResolvedPublicStand,
  loadUserStandConfig,
  buildPublicStandSnapshot,
  type ResolvedPublicStandResponse,
} from '../services/standService';
import { getLocalZines } from '../services/localArchive';
import { useUser } from '../contexts/UserContext';

interface UserStandViewProps {
  handle?: string;
  customDomainHost?: string;
  initialIssueSlug?: string;
}

function formatCatalogDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return 'ARCHIVAL';
  return new Date(parsed).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export const UserStandView: React.FC<UserStandViewProps> = ({
  handle,
  customDomainHost,
  initialIssueSlug,
}) => {
  const { user, profile } = useUser();
  const [resolved, setResolved] = useState<ResolvedPublicStandResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [layoutMode, setLayoutMode] = useState<StandLayoutMode>('broadsheet');
  const [isShareDrawerOpen, setIsShareDrawerOpen] = useState(false);
  const [isSignInModalOpen, setIsSignInModalOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedEmbedIssueSlug, setSelectedEmbedIssueSlug] = useState<string>('');

  const normalizedHandle = useMemo(() => normalizeStandHandle(handle || ''), [handle]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);

    const resolveStand = async () => {
      const fromServer = await fetchResolvedPublicStand({
        handle: normalizedHandle || undefined,
        host: !normalizedHandle ? customDomainHost : undefined,
        viewerUid: user?.uid || profile?.uid,
        viewerHandle: profile?.handle,
      });

      if (fromServer && active) {
        setResolved(fromServer);
        setLayoutMode(fromServer.stand.layoutMode || 'broadsheet');
        if (fromServer.editions[0]) {
          setSelectedEmbedIssueSlug(fromServer.editions[0].slug);
        }
        setIsLoading(false);
        return;
      }

      // If viewing own handle locally before first server sync, hydrate gracefully from local Stand config
      const ownHandle = normalizeStandHandle(profile?.handle || '');
      const uid = user?.uid || profile?.uid || 'ghost_user';
      if (normalizedHandle && (normalizedHandle === ownHandle || normalizedHandle === 'curator')) {
        const localCfg = await loadUserStandConfig(uid, profile);
        const snapshot = buildPublicStandSnapshot(localCfg, profile);
        const editions = getLocalZines(uid)
          .filter((z) => z.visibility === 'public' || !z.visibility)
          .map((z, idx) => summarizeZineForStand(z, idx));
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
        const canonicalUrl = `${origin}/@${encodeURIComponent(snapshot.handle)}`;
        if (active) {
          setResolved({
            stand: snapshot,
            editions,
            resolvedBy: 'handle',
            canonicalUrl,
            rssXmlUrl: `${canonicalUrl}/feed.xml`,
            jsonFeedUrl: `${canonicalUrl}/feed.json`,
            ogImageUrl: `${origin}/api/stand/${encodeURIComponent(snapshot.handle)}/og-image`,
          });
          setLayoutMode(snapshot.layoutMode || 'broadsheet');
          if (editions[0]) setSelectedEmbedIssueSlug(editions[0].slug);
          setIsLoading(false);
        }
        return;
      }

      if (active) {
        setResolved(null);
        setIsLoading(false);
      }
    };

    void resolveStand();
    const handleProsceniumUpdated = () => {
      void resolveStand();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('mimi:proscenium-updated', handleProsceniumUpdated);
    }
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener('mimi:proscenium-updated', handleProsceniumUpdated);
      }
    };
  }, [normalizedHandle, customDomainHost, profile?.handle, user?.uid]);

  useEffect(() => {
    if (!resolved) return;
    document.title = `${resolved.stand.publicationTitle} — ${resolved.stand.issnSerial}`;
  }, [resolved]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1800);
    } catch {
      // ignore
    }
  };

  if (isLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[#F6F3EC] px-6 text-[#171614]"
        style={{ fontFamily: '"JetBrains Mono", monospace' }}
      >
        <div className="space-y-2 text-center">
          <div className="text-[11px] uppercase tracking-[0.24em] text-[#0D7A53]">
            MIMI.YOU · ARCHIVAL STAND
          </div>
          <div className="text-xs text-[#5E5A52]">Composing edition ledger…</div>
        </div>
      </div>
    );
  }

  if (!resolved) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F3EC] px-6 text-center text-[#171614]">
        <div className="max-w-md space-y-4 rounded-md border border-[#DDD6C8] bg-[#FAF8F4] p-8">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#5E5A52]">
            404 // STAND NOT FOUND
          </div>
          <h1
            className="text-3xl font-normal"
            style={{ fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif' }}
          >
            This Publication Stand Is Unlisted
          </h1>
          <p className="text-xs leading-relaxed text-[#5E5A52]">
            No public Stand was found for{' '}
            <span className="font-mono text-[#171614]">
              {normalizedHandle ? `@${normalizedHandle}` : customDomainHost || 'this address'}
            </span>
            .
          </p>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#F6F3EC] hover:bg-[#0D7A53] hover:border-[#0D7A53]"
          >
            <span>Return to mimi.you</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  const { stand, editions, canonicalUrl, rssXmlUrl, jsonFeedUrl, ogImageUrl } = resolved;
  const theme = stand.resolvedTheme || DEFAULT_STAND_THEME;
  const fontCss = getFontPairingCss(theme.fontPairing);
  const radiusClass =
    theme.borderRadius === 'none'
      ? 'rounded-none'
      : theme.borderRadius === 'sm'
      ? 'rounded-lg'
      : 'rounded-xl';
  const cardRadiusClass =
    theme.borderRadius === 'none'
      ? 'rounded-none'
      : theme.borderRadius === 'sm'
      ? 'rounded-xl'
      : 'rounded-2xl';

  const heroEdition: PublicStandEditionSummary | null = (() => {
    if (initialIssueSlug) {
      const exact = editions.find(
        (e) => e.slug.toLowerCase() === initialIssueSlug.toLowerCase()
      );
      if (exact) return exact;
    }
    if (stand.pinnedIssueSlug) {
      const pinned = editions.find((e) => e.slug === stand.pinnedIssueSlug);
      if (pinned) return pinned;
    }
    return editions[0] || null;
  })();

  const remainingEditions = heroEdition
    ? editions.filter((e) => e.slug !== heroEdition.slug)
    : editions;

  const selectedEmbedEdition =
    editions.find((e) => e.slug === selectedEmbedIssueSlug) || heroEdition || editions[0] || null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
  const embedSnippets = buildStandEmbedSnippets({
    handle: stand.handle,
    publicationTitle: stand.publicationTitle,
    canonicalBaseOrigin: origin,
    latestIssue: selectedEmbedEdition
      ? { slug: selectedEmbedEdition.slug, title: selectedEmbedEdition.title }
      : null,
  });

  const buildIssueHref = (slug: string): string => `/z/${encodeURIComponent(slug)}`;

  return (
    <div
      className="relative min-h-screen transition-colors"
      style={{
        backgroundColor: theme.paperTint,
        color: theme.inkColor,
      }}
    >
      {/* Subtle Tactile Paper Grain Overlay */}
      {theme.paperGrain > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            opacity: Math.min(0.22, theme.paperGrain * 0.25),
            backgroundImage:
              'radial-gradient(rgba(0,0,0,0.16) 0.5px, transparent 0.5px)',
            backgroundSize: '3px 3px',
          }}
        />
      )}

      <div className="relative z-10 mx-auto max-w-6xl px-5 py-7 sm:px-10 sm:py-12">
        {/* TOP RUNNING HEADLINE */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b pb-3.5 text-[10px] uppercase tracking-[0.22em]"
          style={{
            borderColor: theme.borderColor,
            fontFamily: fontCss.monoFamily,
            color: theme.mutedInkColor,
          }}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/"
              className="font-serif italic normal-case tracking-normal text-sm hover:opacity-75 transition-opacity"
              style={{ color: theme.inkColor }}
            >
              mimi.you
            </a>
            <span aria-hidden="true">·</span>
            <span style={{ color: theme.accentColor, fontWeight: 600 }}>
              {stand.issnSerial || formatIssnSerial(stand.handle)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {editions.length} {editions.length === 1 ? 'EDITION' : 'EDITIONS'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={rssXmlUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4"
              style={{ color: theme.accentColor }}
            >
              <span>RSS ↗</span>
            </a>
            <button
              type="button"
              onClick={() => setIsShareDrawerOpen(true)}
              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] transition-opacity hover:opacity-80 cursor-pointer ${radiusClass}`}
              style={{
                borderColor: theme.borderColor,
                color: theme.inkColor,
              }}
            >
              <Share2 className="h-3 w-3" />
              <span>Share</span>
            </button>
            {!user ? (
              <button
                type="button"
                data-testid="stand-signin-btn"
                onClick={() => setIsSignInModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] transition-opacity hover:opacity-90 cursor-pointer ${radiusClass}`}
                style={{
                  backgroundColor: theme.inkColor,
                  color: theme.paperTint,
                }}
              >
                <LogIn className="h-3 w-3" />
                <span>Sign In</span>
              </button>
            ) : (
              <a
                href="/"
                className={`inline-flex items-center gap-1 border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] transition-opacity hover:opacity-80 ${radiusClass}`}
                style={{
                  borderColor: theme.borderColor,
                  color: theme.inkColor,
                }}
              >
                <span>Open Studio</span>
                <ArrowUpRight className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* MUSEUM PORTFOLIO MASTHEAD & COLOPHON HEADER */}
        <header
          data-testid="user-stand-masthead"
          className="border-b py-9 sm:py-14"
          style={{ borderColor: theme.borderColor }}
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8 space-y-4">
              <div
                className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.22em]"
                style={{
                  fontFamily: fontCss.monoFamily,
                  color: theme.mutedInkColor,
                }}
              >
                <span>Publication Stand</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: theme.accentColor }}>@{stand.handle}</span>
              </div>

              <h1
                className="text-4xl font-normal leading-[1.03] tracking-tight sm:text-6xl"
                style={{ fontFamily: fontCss.displayFamily }}
              >
                {stand.publicationTitle}
              </h1>

              {stand.curatorStatement && (
                <p
                  className="max-w-2xl text-sm leading-[1.7] sm:text-[15.5px]"
                  style={{ color: theme.mutedInkColor }}
                >
                  {stand.curatorStatement}
                </p>
              )}

              {/* Minimal Outbound Links (Hairline Middle-Dot Separated) */}
              {stand.outboundLinks.length > 0 && (
                <nav
                  aria-label="Curator outbound links"
                  className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-[10.5px] uppercase tracking-[0.16em]"
                  style={{ fontFamily: fontCss.monoFamily }}
                >
                  {stand.outboundLinks.map((lnk, idx) => {
                    const safeHref = sanitizeSafeHttpUrl(lnk.url);
                    if (!safeHref) return null;
                    return (
                      <React.Fragment key={`${lnk.label}-${idx}`}>
                        {idx > 0 && (
                          <span aria-hidden="true" style={{ color: theme.borderColor }}>
                            ·
                          </span>
                        )}
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
                          style={{ color: theme.inkColor }}
                        >
                          <span>{lnk.label}</span>
                          <ArrowUpRight className="h-3 w-3 opacity-70" />
                        </a>
                      </React.Fragment>
                    );
                  })}
                </nav>
              )}
            </div>

            {/* Curatorial Layout Switcher */}
            <div className="flex flex-col items-start gap-2 lg:col-span-4 lg:items-end">
              <span
                className="text-[9.5px] uppercase tracking-[0.22em]"
                style={{
                  fontFamily: fontCss.monoFamily,
                  color: theme.mutedInkColor,
                }}
              >
                Reading View
              </span>
              <div
                className={`inline-flex border p-1 ${radiusClass}`}
                style={{
                  borderColor: theme.borderColor,
                  fontFamily: fontCss.monoFamily,
                }}
              >
                {(
                  [
                    { id: 'broadsheet' as const, label: 'Broadsheet', icon: Newspaper },
                    { id: 'archive_index' as const, label: 'Index', icon: LayoutList },
                    { id: 'gallery_table' as const, label: 'Gallery', icon: LayoutGrid },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = layoutMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setLayoutMode(mode.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                        theme.borderRadius === 'none' ? 'rounded-none' : 'rounded-lg'
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: theme.inkColor,
                              color: theme.paperTint,
                            }
                          : { color: theme.mutedInkColor }
                      }
                    >
                      <Icon className="h-3 w-3" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </header>

        {/* OPTED-IN TASTE READING & HANDSHAKE PROFILE CARD */}
        {stand.handshakeCard?.enabled &&
          stand.handshakeCard.tasteReading?.enabled &&
          stand.handshakeCard.tasteReading.showOnStand !== false && (
            <section
              data-testid="stand-handshake-profile-card"
              aria-label={`Curator profile card for @${stand.handle}`}
              className="border-b py-8 sm:py-10"
              style={{ borderColor: theme.borderColor }}
            >
              <div className="mx-auto max-w-2xl">
                <TasteReadingCard
                  reading={stand.handshakeCard.tasteReading}
                  variant="handshake"
                  isReadingMode
                  avatarUrl={
                    stand.handshakeCard.avatarUrl ||
                    createEditorialSvgDataUri(stand.handle, 'Editorial')
                  }
                  celestialLine={stand.handshakeCard.celestialLine}
                  roleLine={`Stand Curator · @${stand.handle}`}
                  isSwan={Boolean(stand.handshakeCard.isSwan)}
                  footerSlot={
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(
                            'handshake',
                            `${origin}/#handshake/@${encodeURIComponent(stand.handle)}`
                          )
                        }
                        className={`flex-1 py-2 px-3.5 font-sans text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer ${radiusClass}`}
                        style={{
                          backgroundColor: theme.accentColor,
                          color: theme.paperTint,
                        }}
                      >
                        {copiedKey === 'handshake' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedKey === 'handshake'
                            ? 'Handshake Link Copied'
                            : 'Copy Handshake Link'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const shareUrl = `${origin}/#handshake/@${encodeURIComponent(stand.handle)}`;
                          if (typeof navigator !== 'undefined' && navigator.share) {
                            void navigator
                              .share({
                                title: `${stand.handshakeCard?.displayName || `@${stand.handle}`} · mimi.you`,
                                text: `View @${stand.handle}'s taste reading and Stand on mimi.you`,
                                url: shareUrl,
                              })
                              .catch(() => {});
                          } else {
                            void handleCopy('handshake', shareUrl);
                          }
                        }}
                        className={`px-3.5 py-2 border font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-opacity hover:opacity-80 cursor-pointer ${radiusClass}`}
                        style={{
                          borderColor: theme.borderColor,
                          color: theme.inkColor,
                        }}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>Share</span>
                      </button>
                    </div>
                  }
                />
              </div>
            </section>
          )}

        {/* MAIN EDITION CATALOG */}
        <main className="py-10 sm:py-14">
          {editions.length === 0 ? (
            <div
              className={`border p-12 text-center ${cardRadiusClass}`}
              style={{ borderColor: theme.borderColor }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.22em]"
                style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
              >
                FIRST PRESSING PENDING
              </div>
              <h2
                className="mt-2.5 text-3xl font-normal"
                style={{ fontFamily: fontCss.displayFamily }}
              >
                No Public Editions Shelved Yet
              </h2>
              <p
                className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed sm:text-sm"
                style={{ color: theme.mutedInkColor }}
              >
                Publish any monograph as Public from the Mimi Studio to shelve it automatically on this Stand and syndicate it via RSS.
              </p>
            </div>
          ) : (
            <>
              {/* MODE 1: BROADSHEET (MUSEUM VITRINE) */}
              {layoutMode === 'broadsheet' && heroEdition && (
                <div className="space-y-14">
                  {/* Full-Scale Featured Monograph Plate */}
                  <article
                    data-testid="stand-hero-vitrine"
                    className={`grid grid-cols-1 gap-8 border p-6 sm:p-9 lg:grid-cols-12 lg:gap-10 ${cardRadiusClass}`}
                    style={{
                      borderColor: theme.borderColor,
                      backgroundColor: 'rgba(255,255,255,0.42)',
                    }}
                  >
                    <div className="lg:col-span-7">
                      <a
                        href={buildIssueHref(heroEdition.slug)}
                        className={`group block overflow-hidden border ${radiusClass}`}
                        style={{ borderColor: theme.borderColor }}
                      >
                        {heroEdition.coverImageUrl ? (
                          <img
                            src={resolveCdnMediaUrl(heroEdition.coverImageUrl, { width: 1080, quality: 82 })}
                            alt={heroEdition.title}
                            decoding="async"
                            className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                          />
                        ) : (
                          <div
                            className="flex aspect-[4/3] w-full flex-col items-center justify-center p-10 text-center"
                            style={{ backgroundColor: 'rgba(0,0,0,0.03)' }}
                          >
                            <span
                              className="text-[10px] uppercase tracking-[0.24em]"
                              style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
                            >
                              {heroEdition.issueNumber}
                            </span>
                            <span
                              className="mt-2.5 text-3xl italic"
                              style={{ fontFamily: fontCss.displayFamily }}
                            >
                              {heroEdition.title}
                            </span>
                          </div>
                        )}
                      </a>
                    </div>

                    <div className="flex flex-col justify-between gap-7 lg:col-span-5">
                      <div>
                        <div
                          className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.2em]"
                          style={{
                            fontFamily: fontCss.monoFamily,
                            color: theme.accentColor,
                          }}
                        >
                          <span>FEATURED EDITION · {heroEdition.issueNumber}</span>
                          <span className="tabular-nums" style={{ color: theme.mutedInkColor }}>
                            {formatCatalogDate(heroEdition.publishedAt)}
                          </span>
                        </div>

                        <h2
                          className="mt-3.5 text-3xl font-normal leading-[1.08] sm:text-[42px]"
                          style={{ fontFamily: fontCss.displayFamily }}
                        >
                          <a
                            href={buildIssueHref(heroEdition.slug)}
                            className="hover:underline decoration-1 underline-offset-4"
                          >
                            {heroEdition.title}
                          </a>
                        </h2>

                        {heroEdition.forkedFrom && (
                          <div
                            data-testid="stand-hero-forked-badge"
                            className="mt-2.5 inline-flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.16em]"
                            style={{
                              fontFamily: fontCss.monoFamily,
                              color: theme.accentColor,
                            }}
                          >
                            <GitBranch className="h-3 w-3 shrink-0" />
                            <span>
                              {heroEdition.forkedFrom.kind === 'bridged_fork'
                                ? 'FORKED WORK'
                                : 'BRIDGED EDITION'}
                              {' · FROM '}
                              {heroEdition.forkedFrom.slug ? (
                                <a
                                  href={buildIssueHref(heroEdition.forkedFrom.slug)}
                                  className="underline underline-offset-2"
                                >
                                  “{heroEdition.forkedFrom.title}”
                                </a>
                              ) : (
                                `“${heroEdition.forkedFrom.title}”`
                              )}
                              {heroEdition.forkedFrom.handle
                                ? ` (@${heroEdition.forkedFrom.handle.replace(/^@+/, '')})`
                                : ''}
                            </span>
                          </div>
                        )}

                        {heroEdition.subtitle && (
                          <p
                            className="mt-2.5 text-base italic leading-snug"
                            style={{
                              fontFamily: fontCss.displayFamily,
                              color: theme.mutedInkColor,
                            }}
                          >
                            {heroEdition.subtitle}
                          </p>
                        )}

                        {heroEdition.editorsNote && (
                          <div
                            className="mt-6 border-l pl-4 text-xs leading-[1.7] sm:text-sm"
                            style={{
                              borderColor: theme.accentColor,
                              color: theme.mutedInkColor,
                            }}
                          >
                            <div
                              className="mb-1 text-[9px] uppercase tracking-[0.22em]"
                              style={{ fontFamily: fontCss.monoFamily, color: theme.inkColor }}
                            >
                              Curator’s Note
                            </div>
                            {heroEdition.editorsNote}
                          </div>
                        )}

                        {heroEdition.tags.length > 0 && (
                          <p
                            className="mt-6 text-[10px] uppercase tracking-[0.18em] leading-relaxed"
                            style={{
                              fontFamily: fontCss.monoFamily,
                              color: theme.mutedInkColor,
                            }}
                          >
                            {heroEdition.tags.join('  ·  ')}
                          </p>
                        )}
                      </div>

                      <div
                        className="flex items-center justify-between border-t pt-4"
                        style={{ borderColor: theme.borderColor }}
                      >
                        <span
                          className="text-[10px] uppercase tracking-[0.18em] tabular-nums"
                          style={{
                            fontFamily: fontCss.monoFamily,
                            color: theme.mutedInkColor,
                          }}
                        >
                          {heroEdition.plateCount} PLATES
                        </span>
                        <a
                          href={buildIssueHref(heroEdition.slug)}
                          className={`inline-flex items-center gap-1.5 border px-4 py-2 text-[10px] uppercase tracking-[0.16em] transition-opacity hover:opacity-85 ${radiusClass}`}
                          style={{
                            backgroundColor: theme.inkColor,
                            borderColor: theme.inkColor,
                            color: theme.paperTint,
                            fontFamily: fontCss.monoFamily,
                          }}
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Read Edition ↗</span>
                        </a>
                      </div>
                    </div>
                  </article>

                  {/* Indexed Archive List Below */}
                  {remainingEditions.length > 0 && (
                    <section className="space-y-4">
                      <div
                        className="flex items-center justify-between border-b pb-2 text-[10px] uppercase tracking-[0.22em]"
                        style={{
                          borderColor: theme.borderColor,
                          fontFamily: fontCss.monoFamily,
                          color: theme.mutedInkColor,
                        }}
                      >
                        <span>Backlist &amp; Indexed Archive</span>
                        <span>{remainingEditions.length} ISSUES</span>
                      </div>
                      <div
                        className="divide-y"
                        style={{ borderColor: theme.borderColor }}
                      >
                        {remainingEditions.map((ed) => (
                          <a
                            key={ed.slug}
                            href={buildIssueHref(ed.slug)}
                            className="group flex flex-col justify-between gap-3 py-4 transition-opacity hover:opacity-80 sm:flex-row sm:items-center"
                            style={{ borderColor: theme.borderColor }}
                          >
                            <div className="flex items-baseline gap-4 min-w-0">
                              <span
                                className="shrink-0 text-[10px] uppercase tracking-[0.18em]"
                                style={{
                                  fontFamily: fontCss.monoFamily,
                                  color: theme.accentColor,
                                }}
                              >
                                {ed.issueNumber}
                              </span>
                              <div className="min-w-0">
                                <div
                                  className="truncate text-xl font-normal group-hover:underline"
                                  style={{ fontFamily: fontCss.displayFamily }}
                                >
                                  {ed.title}
                                </div>
                                {ed.forkedFrom && (
                                  <div
                                    className="mt-0.5 flex items-center gap-1 truncate text-[9.5px] uppercase tracking-[0.15em]"
                                    style={{
                                      fontFamily: fontCss.monoFamily,
                                      color: theme.accentColor,
                                    }}
                                  >
                                    <GitBranch className="h-2.5 w-2.5 shrink-0" />
                                    <span className="truncate">
                                      Forked Work · From “{ed.forkedFrom.title}”
                                      {ed.forkedFrom.handle
                                        ? ` (@${ed.forkedFrom.handle.replace(/^@+/, '')})`
                                        : ''}
                                    </span>
                                  </div>
                                )}
                                {ed.subtitle && (
                                  <div
                                    className="truncate text-xs"
                                    style={{ color: theme.mutedInkColor }}
                                  >
                                    {ed.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div
                              className="flex shrink-0 items-center gap-4 text-[10px] uppercase tracking-[0.16em]"
                              style={{
                                fontFamily: fontCss.monoFamily,
                                color: theme.mutedInkColor,
                              }}
                            >
                              <span>{ed.plateCount} PLATES</span>
                              <span>{formatCatalogDate(ed.publishedAt)}</span>
                              <ArrowUpRight className="h-3.5 w-3.5" style={{ color: theme.accentColor }} />
                            </div>
                          </a>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* MODE 2: ARCHIVE INDEX (Bibliographic Catalog Table) */}
              {layoutMode === 'archive_index' && (
                <div
                  className={`overflow-x-auto border ${cardRadiusClass}`}
                  style={{
                    borderColor: theme.borderColor,
                    backgroundColor: 'rgba(255,255,255,0.4)',
                  }}
                >
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr
                        className="border-b text-[10px] uppercase tracking-[0.2em]"
                        style={{
                          borderColor: theme.borderColor,
                          fontFamily: fontCss.monoFamily,
                          color: theme.mutedInkColor,
                        }}
                      >
                        <th className="px-4 py-3 font-medium">Issue</th>
                        <th className="px-4 py-3 font-medium">Title &amp; Abstract</th>
                        <th className="px-4 py-3 font-medium">Published</th>
                        <th className="px-4 py-3 font-medium">Plates</th>
                        <th className="px-4 py-3 font-medium">Mood / Axis Tags</th>
                        <th className="px-4 py-3 text-right font-medium">Edition</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: theme.borderColor }}>
                      {editions.map((ed) => (
                        <tr
                          key={ed.slug}
                          className="transition-colors hover:bg-black/[0.025]"
                          style={{ borderColor: theme.borderColor }}
                        >
                          <td
                            className="whitespace-nowrap px-4 py-4 align-top text-[11px] font-medium"
                            style={{
                              fontFamily: fontCss.monoFamily,
                              color: theme.accentColor,
                            }}
                          >
                            {ed.issueNumber}
                          </td>
                          <td className="px-4 py-4 align-top">
                            <a
                              href={buildIssueHref(ed.slug)}
                              className="text-xl font-normal hover:underline"
                              style={{ fontFamily: fontCss.displayFamily }}
                            >
                              {ed.title}
                            </a>
                            {ed.forkedFrom && (
                              <div
                                className="mt-1 flex items-center gap-1 text-[9.5px] uppercase tracking-[0.14em]"
                                style={{
                                  fontFamily: fontCss.monoFamily,
                                  color: theme.accentColor,
                                }}
                              >
                                <GitBranch className="h-2.5 w-2.5 shrink-0" />
                                <span>
                                  Forked Work · From “{ed.forkedFrom.title}”
                                  {ed.forkedFrom.handle
                                    ? ` (@${ed.forkedFrom.handle.replace(/^@+/, '')})`
                                    : ''}
                                </span>
                              </div>
                            )}
                            {(ed.subtitle || ed.editorsNote) && (
                              <p
                                className="mt-1 line-clamp-2 max-w-md text-xs"
                                style={{ color: theme.mutedInkColor }}
                              >
                                {ed.subtitle || ed.editorsNote}
                              </p>
                            )}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-4 align-top text-[11px]"
                            style={{
                              fontFamily: fontCss.monoFamily,
                              color: theme.mutedInkColor,
                            }}
                          >
                            {formatCatalogDate(ed.publishedAt)}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-4 align-top text-[11px]"
                            style={{ fontFamily: fontCss.monoFamily }}
                          >
                            {ed.plateCount}
                          </td>
                          <td className="px-4 py-4 align-top">
                            <div
                              className="text-[9.5px] uppercase tracking-[0.16em] leading-relaxed"
                              style={{
                                fontFamily: fontCss.monoFamily,
                                color: theme.mutedInkColor,
                              }}
                            >
                              {ed.tags.length > 0 ? ed.tags.join(' · ') : '—'}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-right align-top">
                            <a
                              href={buildIssueHref(ed.slug)}
                              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] hover:underline"
                              style={{
                                fontFamily: fontCss.monoFamily,
                                color: theme.accentColor,
                              }}
                            >
                              <span>Open</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* MODE 3: GALLERY TABLE (Asymmetric Multi-Column Visual Spread) */}
              {layoutMode === 'gallery_table' && (
                <div className="space-y-10">
                  {editions.map((ed, idx) => {
                    const isEven = idx % 2 === 0;
                    const specimenPlates = ed.specimenPlateUrls
                      .filter((u) => u && u !== ed.coverImageUrl)
                      .slice(0, 2);
                    return (
                      <article
                        key={ed.slug}
                        className={`grid grid-cols-1 gap-6 border p-5 sm:p-7 lg:grid-cols-12 ${cardRadiusClass}`}
                        style={{
                          borderColor: theme.borderColor,
                          backgroundColor: 'rgba(255,255,255,0.4)',
                        }}
                      >
                        <div
                          className={
                            isEven ? 'lg:col-span-6' : 'lg:col-span-6 lg:order-2'
                          }
                        >
                          <a
                            href={buildIssueHref(ed.slug)}
                            className={`group block overflow-hidden border ${radiusClass}`}
                            style={{ borderColor: theme.borderColor }}
                          >
                            {ed.coverImageUrl ? (
                              <img
                                src={resolveCdnMediaUrl(ed.coverImageUrl, { width: 640, quality: 80 })}
                                alt={ed.title}
                                loading="lazy"
                                decoding="async"
                                className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                              />
                            ) : (
                              <div className="flex aspect-[4/5] w-full items-center justify-center p-6 text-center italic">
                                <span
                                  className="text-3xl"
                                  style={{ fontFamily: fontCss.displayFamily }}
                                >
                                  {ed.title}
                                </span>
                              </div>
                            )}
                          </a>
                        </div>

                        <div
                          className={`flex flex-col justify-between gap-5 ${
                            isEven ? 'lg:col-span-6' : 'lg:col-span-6 lg:order-1'
                          }`}
                        >
                          <div>
                            <div
                              className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em]"
                              style={{
                                fontFamily: fontCss.monoFamily,
                                color: theme.accentColor,
                              }}
                            >
                              <span>
                                {ed.issueNumber}
                                {ed.forkedFrom ? ' · FORKED WORK' : ''}
                              </span>
                              <span style={{ color: theme.mutedInkColor }}>
                                {formatCatalogDate(ed.publishedAt)} · {ed.plateCount} PLATES
                              </span>
                            </div>
                            {ed.forkedFrom && (
                              <div
                                className="mt-1.5 flex items-center gap-1 text-[9.5px] uppercase tracking-[0.14em]"
                                style={{
                                  fontFamily: fontCss.monoFamily,
                                  color: theme.accentColor,
                                }}
                              >
                                <GitBranch className="h-2.5 w-2.5 shrink-0" />
                                <span className="truncate">
                                  Forked from “{ed.forkedFrom.title}”
                                  {ed.forkedFrom.handle
                                    ? ` (@${ed.forkedFrom.handle.replace(/^@+/, '')})`
                                    : ''}
                                </span>
                              </div>
                            )}
                            <h2
                              className="mt-2 text-3xl font-normal leading-tight"
                              style={{ fontFamily: fontCss.displayFamily }}
                            >
                              <a
                                href={buildIssueHref(ed.slug)}
                                className="hover:underline underline-offset-4"
                              >
                                {ed.title}
                              </a>
                            </h2>
                            {(ed.editorsNote || ed.subtitle) && (
                              <p
                                className="mt-2 text-xs leading-relaxed sm:text-sm"
                                style={{ color: theme.mutedInkColor }}
                              >
                                {ed.editorsNote || ed.subtitle}
                              </p>
                            )}
                          </div>

                          {/* Specimen Plates Side-by-Side */}
                          {specimenPlates.length > 0 && (
                            <div className="grid grid-cols-2 gap-3">
                              {specimenPlates.map((plateUrl, pIdx) => (
                                <a
                                  key={`${ed.slug}-plate-${pIdx}`}
                                  href={buildIssueHref(ed.slug)}
                                  className={`overflow-hidden border ${radiusClass}`}
                                  style={{ borderColor: theme.borderColor }}
                                >
                                  {resolveCdnMediaUrl(plateUrl, { width: 480, quality: 78 }) && (
                                    <img
                                      src={resolveCdnMediaUrl(plateUrl, { width: 480, quality: 78 }) || undefined}
                                      alt={`${ed.title} specimen plate ${pIdx + 1}`}
                                      loading="lazy"
                                      decoding="async"
                                      className="aspect-[3/4] w-full object-cover"
                                    />
                                  )}
                                </a>
                              ))}
                            </div>
                          )}

                          <div
                            className="flex items-center justify-between border-t pt-3"
                            style={{ borderColor: theme.borderColor }}
                          >
                            <div
                              className="text-[9.5px] uppercase tracking-[0.16em]"
                              style={{
                                fontFamily: fontCss.monoFamily,
                                color: theme.mutedInkColor,
                              }}
                            >
                              {ed.tags.slice(0, 4).join(' · ')}
                            </div>
                            <a
                              href={buildIssueHref(ed.slug)}
                              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] hover:underline"
                              style={{
                                fontFamily: fontCss.monoFamily,
                                color: theme.accentColor,
                              }}
                            >
                              <span>Open Edition ↗</span>
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>

        {/* COLOPHON FOOTER */}
        <footer
          className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-[10px] uppercase tracking-[0.2em]"
          style={{
            borderColor: theme.borderColor,
            fontFamily: fontCss.monoFamily,
            color: theme.mutedInkColor,
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span>{stand.issnSerial}</span>
            <span>·</span>
            <span>{stand.publicationTitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={rssXmlUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
              style={{ color: theme.accentColor }}
            >
              RSS ↗
            </a>
            <a
              href={jsonFeedUrl}
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
              style={{ color: theme.mutedInkColor }}
            >
              JSON FEED ↗
            </a>
            {!user ? (
              <button
                type="button"
                onClick={() => setIsSignInModalOpen(true)}
                className="hover:underline cursor-pointer uppercase tracking-[0.2em]"
                style={{ color: theme.inkColor }}
              >
                Press your own Stand on mimi.you →
              </button>
            ) : (
              <a href="/" className="hover:underline" style={{ color: theme.inkColor }}>
                Published via mimi.you
              </a>
            )}
          </div>
        </footer>
      </div>

      {/* SIGN IN MODAL FOR STAND VISITORS */}
      {isSignInModalOpen && !user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Sign in to mimi.you"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSignInModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-[#141413] shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-500">
                  MIMI.YOU · ACCOUNT
                </p>
                <h2 className="mt-1 font-serif text-2xl font-normal text-[#141413]">
                  Sign in or open your Stand
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close sign in dialog"
                onClick={() => setIsSignInModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:border-[#141413] hover:text-[#141413] transition-colors cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AccountAccessPanel initialAuthMode="signin" />
          </div>
        </div>
      )}

      {/* SHARE & EMBED DRAWER */}
      {isShareDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Share and embed Stand"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsShareDrawerOpen(false);
          }}
        >
          <div
            className="flex h-full w-full max-w-lg flex-col overflow-y-auto border-l bg-[#F7F4ED] p-6 text-[#171614] shadow-2xl"
            style={{ borderColor: '#CFC7B8' }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#DDD6C8] pb-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53]">
                  Share · Syndicate · Embed
                </div>
                <h2
                  className="mt-1 text-2xl font-normal"
                  style={{ fontFamily: '"Cormorant Garamond", "IM Fell English", Georgia, serif' }}
                >
                  {stand.publicationTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsShareDrawerOpen(false)}
                aria-label="Close Share drawer"
                className="rounded-md border border-[#CFC7B8] bg-white p-1.5 text-[#5E5A52] hover:text-[#171614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Stand URL + RSS URL */}
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5A52]">
                    <span>Stand URL</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('drawer-stand-url', canonicalUrl)}
                      className="inline-flex items-center gap-1 text-[#0D7A53] hover:underline"
                    >
                      {copiedKey === 'drawer-stand-url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedKey === 'drawer-stand-url' ? 'Copied' : 'Copy Stand URL'}</span>
                    </button>
                  </div>
                  <div className="mt-1 truncate rounded-md border border-[#DDD6C8] bg-white px-3 py-2 font-mono text-xs">
                    {canonicalUrl}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#5E5A52]">
                    <span className="inline-flex items-center gap-1">
                      <Rss className="h-3 w-3 text-[#0D7A53]" />
                      <span>RSS Feed URL</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('drawer-rss-url', rssXmlUrl)}
                      className="inline-flex items-center gap-1 text-[#0D7A53] hover:underline"
                    >
                      {copiedKey === 'drawer-rss-url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedKey === 'drawer-rss-url' ? 'Copied' : 'Copy RSS Feed URL'}</span>
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 rounded-md border border-[#DDD6C8] bg-white px-3 py-2 font-mono text-xs">
                    <span className="truncate">{rssXmlUrl}</span>
                    <a
                      href={rssXmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-[#0D7A53]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Live Open Graph Social Preview Card */}
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#5E5A52]">
                  Live Open Graph Social Card (1200×630)
                </div>
                <div className="overflow-hidden rounded-md border border-[#CFC7B8] bg-white">
                  {ogImageUrl?.trim() && (
                    <img
                      src={ogImageUrl.trim()}
                      alt={`${stand.publicationTitle} Open Graph social card`}
                      className="aspect-[1200/630] w-full object-cover"
                    />
                  )}
                  <div className="border-t border-[#E6E0D5] px-3.5 py-2.5">
                    <div className="truncate text-xs font-semibold text-[#171614]">
                      {stand.publicationTitle}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-[#7C766C]">
                      {canonicalUrl.replace(/^https?:\/\//, '')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Portable Embed Snippet 1: Single Issue Folio Card */}
              <div className="space-y-2 rounded-md border border-[#DDD6C8] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
                    <Code2 className="h-3.5 w-3.5 text-[#0D7A53]" />
                    <span>Embed 1 · Single Issue Folio Card</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('embed-folio', embedSnippets.singleIssueFolioSnippet)
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1 font-mono text-[10px] hover:border-[#0D7A53]"
                  >
                    {copiedKey === 'embed-folio' ? (
                      <Check className="h-3 w-3 text-[#0D7A53]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedKey === 'embed-folio' ? 'Copied HTML' : 'Copy Embed'}</span>
                  </button>
                </div>

                {editions.length > 1 && (
                  <select
                    aria-label="Choose issue for folio embed"
                    value={selectedEmbedEdition?.slug || ''}
                    onChange={(e) => setSelectedEmbedIssueSlug(e.target.value)}
                    className="w-full rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px]"
                  >
                    {editions.map((ed) => (
                      <option key={ed.slug} value={ed.slug}>
                        {ed.issueNumber} — {ed.title}
                      </option>
                    ))}
                  </select>
                )}

                <pre className="overflow-x-auto rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-2.5 font-mono text-[10px] leading-relaxed text-[#3F3C36]">
                  <code>{embedSnippets.singleIssueFolioSnippet}</code>
                </pre>
              </div>

              {/* Portable Embed Snippet 2: Latest Editions Shelf */}
              <div className="space-y-2 rounded-md border border-[#DDD6C8] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
                    <Code2 className="h-3.5 w-3.5 text-[#0D7A53]" />
                    <span>Embed 2 · Latest Editions Shelf (Top 3)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('embed-shelf', embedSnippets.latestShelfSnippet)
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#CFC7B8] bg-[#FAF8F4] px-2.5 py-1 font-mono text-[10px] hover:border-[#0D7A53]"
                  >
                    {copiedKey === 'embed-shelf' ? (
                      <Check className="h-3 w-3 text-[#0D7A53]" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedKey === 'embed-shelf' ? 'Copied HTML' : 'Copy Embed'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#5E5A52]">
                  Auto-updating editorial strip showcasing your 3 most recent published zines with your Brand Likeness styling.
                </p>
                <pre className="overflow-x-auto rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-2.5 font-mono text-[10px] leading-relaxed text-[#3F3C36]">
                  <code>{embedSnippets.latestShelfSnippet}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserStandView;
