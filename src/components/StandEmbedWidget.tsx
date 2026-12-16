import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  DEFAULT_STAND_THEME,
  getFontPairingCss,
  normalizeStandHandle,
} from '../utils/standConfig';
import {
  fetchResolvedPublicStand,
  type ResolvedPublicStandResponse,
} from '../services/standService';

interface StandEmbedWidgetProps {
  mode: 'issue' | 'shelf';
  handle: string;
  issueSlug?: string;
}

export const StandEmbedWidget: React.FC<StandEmbedWidgetProps> = ({
  mode,
  handle,
  issueSlug,
}) => {
  const [resolved, setResolved] = useState<ResolvedPublicStandResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const clean = normalizeStandHandle(handle);
    fetchResolvedPublicStand({ handle: clean })
      .then((res) => {
        if (active) setResolved(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [handle]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F3EC] p-4 font-mono text-[10px] uppercase tracking-[0.2em] text-[#5E5A52]">
        Loading Mimi Stand Embed…
      </div>
    );
  }

  if (!resolved) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F3EC] p-4 font-mono text-[10px] uppercase tracking-[0.18em] text-[#5E5A52]">
        Stand unavailable
      </div>
    );
  }

  const { stand, editions, canonicalUrl } = resolved;
  const theme = stand.resolvedTheme || DEFAULT_STAND_THEME;
  const fontCss = getFontPairingCss(theme.fontPairing);
  const radiusClass =
    theme.borderRadius === 'none'
      ? 'rounded-none'
      : theme.borderRadius === 'sm'
      ? 'rounded-sm'
      : 'rounded-md';

  if (mode === 'issue') {
    const edition =
      (issueSlug && issueSlug !== 'latest'
        ? editions.find((e) => e.slug.toLowerCase() === issueSlug.toLowerCase())
        : null) || editions[0];

    if (!edition) {
      return (
        <div
          className="flex min-h-screen flex-col items-center justify-center p-5 text-center"
          style={{ backgroundColor: theme.paperTint, color: theme.inkColor }}
        >
          <div
            className="text-[10px] uppercase tracking-[0.2em]"
            style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
          >
            {stand.issnSerial}
          </div>
          <div className="mt-1 text-xl" style={{ fontFamily: fontCss.displayFamily }}>
            {stand.publicationTitle}
          </div>
          <a
            href={canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] hover:underline"
            style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
          >
            <span>Visit Stand ↗</span>
          </a>
        </div>
      );
    }

    const issueHref = `/z/${encodeURIComponent(edition.slug)}`;

    return (
      <div
        className="flex min-h-screen flex-col justify-between p-4"
        style={{ backgroundColor: theme.paperTint, color: theme.inkColor }}
      >
        <div className="flex items-start gap-4">
          <a
            href={issueHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`w-28 shrink-0 overflow-hidden border ${radiusClass}`}
            style={{ borderColor: theme.borderColor }}
          >
            {edition.coverImageUrl ? (
              <img
                src={edition.coverImageUrl}
                alt={edition.title}
                className="aspect-[3/4] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[3/4] w-full items-center justify-center p-2 text-center text-xs italic">
                {edition.issueNumber}
              </div>
            )}
          </a>

          <div className="min-w-0 flex-1">
            <div
              className="text-[9px] uppercase tracking-[0.2em]"
              style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
            >
              {stand.issnSerial} · {edition.issueNumber}
            </div>
            <h1
              className="mt-1 line-clamp-2 text-2xl font-normal leading-tight"
              style={{ fontFamily: fontCss.displayFamily }}
            >
              {edition.title}
            </h1>
            {edition.editorsNote && (
              <p
                className="mt-2 line-clamp-3 text-xs leading-relaxed"
                style={{ color: theme.mutedInkColor }}
              >
                {edition.editorsNote}
              </p>
            )}
          </div>
        </div>

        <div
          className="mt-4 flex items-center justify-between border-t pt-3"
          style={{ borderColor: theme.borderColor }}
        >
          <span
            className="text-[10px] uppercase tracking-[0.16em]"
            style={{ fontFamily: fontCss.monoFamily, color: theme.mutedInkColor }}
          >
            {edition.plateCount} PLATES · {stand.publicationTitle}
          </span>
          <a
            href={issueHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] ${radiusClass}`}
            style={{
              backgroundColor: theme.inkColor,
              borderColor: theme.inkColor,
              color: theme.paperTint,
              fontFamily: fontCss.monoFamily,
            }}
          >
            <span>Open Edition</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </div>
    );
  }

  // Latest Editions Shelf (Top 3)
  const latestThree = editions.slice(0, 3);
  return (
    <div
      className="flex min-h-screen flex-col justify-between p-4 sm:p-5"
      style={{ backgroundColor: theme.paperTint, color: theme.inkColor }}
    >
      <div>
        <div
          className="flex items-center justify-between border-b pb-2.5"
          style={{ borderColor: theme.borderColor }}
        >
          <div>
            <div
              className="text-[9px] uppercase tracking-[0.2em]"
              style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
            >
              {stand.issnSerial} · LATEST EDITIONS SHELF
            </div>
            <div
              className="text-xl font-normal leading-tight"
              style={{ fontFamily: fontCss.displayFamily }}
            >
              {stand.publicationTitle}
            </div>
          </div>
          <a
            href={canonicalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] hover:underline"
            style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
          >
            <span>All Issues ↗</span>
          </a>
        </div>

        {latestThree.length === 0 ? (
          <div
            className="py-10 text-center text-xs"
            style={{ color: theme.mutedInkColor }}
          >
            No published zines on this Stand yet.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {latestThree.map((ed) => (
              <a
                key={ed.slug}
                href={`/z/${encodeURIComponent(ed.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`group flex flex-col overflow-hidden border ${radiusClass}`}
                style={{ borderColor: theme.borderColor }}
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-black/5">
                  {ed.coverImageUrl ? (
                    <img
                      src={ed.coverImageUrl}
                      alt={ed.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-2 text-xs italic">
                      {ed.issueNumber}
                    </div>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-2.5">
                  <div>
                    <div
                      className="text-[9px] uppercase tracking-[0.16em]"
                      style={{ fontFamily: fontCss.monoFamily, color: theme.accentColor }}
                    >
                      {ed.issueNumber} · {ed.plateCount} PLATES
                    </div>
                    <div
                      className="mt-0.5 line-clamp-2 text-base font-normal leading-snug group-hover:underline"
                      style={{ fontFamily: fontCss.displayFamily }}
                    >
                      {ed.title}
                    </div>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StandEmbedWidget;
