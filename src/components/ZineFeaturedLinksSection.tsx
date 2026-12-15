import React from 'react';
import { ArrowUpRight, Disc3, ExternalLink, Film, Globe, Library } from 'lucide-react';
import type { ZineFeaturedLink } from '../utils/zineFeaturedLinks';
import { formatLinkDomain } from '../utils/zineFeaturedLinks';

interface ZineFeaturedLinksSectionProps {
  links: ZineFeaturedLink[];
  variant?: 'zine' | 'monograph';
  authorHandle?: string;
  compact?: boolean;
}

const renderKindIcon = (kind?: ZineFeaturedLink['kind']) => {
  switch (kind) {
    case 'video':
      return <Film size={12} />;
    case 'audio':
      return <Disc3 size={12} />;
    case 'archive':
      return <Library size={12} />;
    default:
      return <Globe size={12} />;
  }
};

const kindBadgeLabel = (kind?: ZineFeaturedLink['kind']) => {
  switch (kind) {
    case 'video':
      return 'Screening';
    case 'audio':
      return 'Listening';
    case 'archive':
      return 'Reference';
    default:
      return 'Featured Link';
  }
};

export const ZineFeaturedLinksSection: React.FC<ZineFeaturedLinksSectionProps> = ({
  links,
  variant = 'zine',
  authorHandle,
  compact = false,
}) => {
  if (!links || links.length === 0) return null;

  const isMonograph = variant === 'monograph';

  return (
    <section
      data-testid="zine-featured-links-section"
      aria-label="Creator Featured Links"
      className={
        isMonograph
          ? `${compact ? 'py-5' : 'py-8'} border-y border-[#D8D3CA] space-y-5`
          : `${compact ? 'py-6' : 'py-10'} border-t border-nous-border/70 space-y-5`
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-1">
          <span
            className={`font-mono text-[10px] uppercase tracking-[0.24em] font-semibold block ${
              isMonograph ? 'text-[#0D7A53]' : 'text-[#0D7A53] dark:text-[#109E6C]'
            }`}
          >
            CREATOR DISPATCH · FEATURED {links.length === 1 ? 'LINK' : 'LINKS'}
          </span>
          <h3
            className={`font-serif italic text-xl sm:text-2xl ${
              isMonograph ? 'text-[#141413]' : 'text-nous-text'
            }`}
          >
            {authorHandle
              ? `Shared by @${authorHandle.replace(/^@/, '')}`
              : 'Links Included With This Issue'}
          </h3>
        </div>
        <span
          className={`font-mono text-[9.5px] uppercase tracking-[0.18em] ${
            isMonograph ? 'text-[#6E6A63]' : 'text-nous-subtle'
          }`}
        >
          {links.length} {links.length === 1 ? 'DESTINATION' : 'DESTINATIONS'}
        </span>
      </div>

      <div
        className={`grid gap-3.5 ${
          links.length === 1 ? 'grid-cols-1 max-w-2xl' : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        {links.map((link) => {
          const domain = link.domain || formatLinkDomain(link.url);
          return (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="zine-featured-link-card"
              className={`group flex items-stretch gap-3.5 p-4 rounded-[12px] border transition-all duration-200 ${
                isMonograph
                  ? 'border-[#D8D3CA] bg-white hover:border-[#0D7A53] hover:shadow-sm'
                  : 'border-nous-border bg-white/85 dark:bg-zinc-900/75 hover:border-[#0D7A53] dark:hover:border-[#109E6C] hover:shadow-sm'
              }`}
            >
              {link.thumbnailUrl && (
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[8px] overflow-hidden border border-[#E5E0D8] dark:border-zinc-700 bg-[#141413] shrink-0">
                  <img
                    src={link.thumbnailUrl}
                    alt={link.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
              )}

              <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.18em] truncate ${
                        isMonograph ? 'text-[#0D7A53]' : 'text-[#0D7A53] dark:text-[#109E6C]'
                      }`}
                    >
                      {renderKindIcon(link.kind)}
                      <span className="truncate">{domain}</span>
                    </span>
                    <span
                      className={`font-mono text-[8.5px] uppercase tracking-[0.16em] shrink-0 ${
                        isMonograph ? 'text-[#6E6A63]' : 'text-nous-subtle'
                      }`}
                    >
                      {kindBadgeLabel(link.kind)}
                    </span>
                  </div>

                  <p
                    className={`font-serif text-base sm:text-[17px] leading-snug line-clamp-2 group-hover:underline underline-offset-4 ${
                      isMonograph ? 'text-[#141413]' : 'text-nous-text'
                    }`}
                  >
                    {link.label}
                  </p>

                  {link.description && (
                    <p
                      className={`font-sans text-xs leading-relaxed line-clamp-2 ${
                        isMonograph ? 'text-[#524E48]' : 'text-nous-subtle'
                      }`}
                    >
                      {link.description}
                    </p>
                  )}
                </div>

                <div
                  className={`pt-1 flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.16em] ${
                    isMonograph
                      ? 'text-[#141413] group-hover:text-[#0D7A53]'
                      : 'text-nous-text group-hover:text-[#0D7A53] dark:group-hover:text-[#109E6C]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span>Visit Link</span>
                    <ArrowUpRight
                      size={12}
                      className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </span>
                  <ExternalLink size={11} className="opacity-50" />
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
};
