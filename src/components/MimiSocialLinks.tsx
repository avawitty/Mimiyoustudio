import React from 'react';

export interface MimiSocialLinkItem {
  id: 'instagram' | 'tiktok' | 'youtube' | 'x';
  label: string;
  handle: string;
  href: string;
}

export const MIMI_SOCIAL_LINKS: MimiSocialLinkItem[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@themimizine',
    href: 'https://www.instagram.com/themimizine?bqrl=Y3htYW4ya3RoOTNm&utm_source=qr',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    handle: '@themimizine',
    href: 'https://www.tiktok.com/@themimizine?_r=1&_t=ZP-9C2sTPfIk98',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@mimiyoustudio',
    href: 'https://www.youtube.com/@mimiyoustudio',
  },
  {
    id: 'x',
    label: 'X',
    handle: '@themimizine',
    href: 'https://x.com/themimizine?s=11&t=7nhlPNa6MrEFML2l7Btm1A',
  },
];

const SocialGlyph: React.FC<{ id: MimiSocialLinkItem['id']; size?: number }> = ({
  id,
  size = 13,
}) => {
  switch (id) {
    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
          <circle cx="12" cy="12" r="4.2" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 3v11.5a3.5 3.5 0 1 1-3-3.46" />
          <path d="M14 6.5c1.4 1.6 3.2 2.5 5.5 2.5" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="5" width="19" height="14" rx="4" />
          <polygon points="10,9 16,12 10,15" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'x':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 4l16 16" />
          <path d="M20 4L4 20" />
        </svg>
      );
  }
};

interface MimiSocialLinksProps {
  variant?: 'footer' | 'menu' | 'compact';
  className?: string;
}

export const MimiSocialLinks: React.FC<MimiSocialLinksProps> = ({
  variant = 'footer',
  className = '',
}) => {
  if (variant === 'menu') {
    return (
      <div
        data-testid="mimi-social-links-menu"
        aria-label="Mimi official social links"
        className={`flex flex-wrap items-center gap-2 ${className}`}
      >
        {MIMI_SOCIAL_LINKS.map((item) => (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`mimi-social-${item.id}`}
            aria-label={`Mimi on ${item.label} (${item.handle})`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-nous-border bg-nous-base/60 hover:border-[#0D7A53] hover:text-[#0D7A53] text-nous-subtle font-mono text-[10px] uppercase tracking-[0.12em] transition-colors"
          >
            <SocialGlyph id={item.id} size={12} />
            <span>{item.label}</span>
          </a>
        ))}
      </div>
    );
  }

  return (
    <div
      data-testid="mimi-social-links-footer"
      aria-label="Mimi official social links"
      className={`flex flex-wrap items-center gap-x-3.5 gap-y-1.5 ${className}`}
    >
      {MIMI_SOCIAL_LINKS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          data-testid={`mimi-social-${item.id}`}
          title={`Mimi on ${item.label} (${item.handle})`}
          aria-label={`Mimi on ${item.label}`}
          className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-nous-subtle hover:text-[#0D7A53] dark:hover:text-emerald-300 transition-colors"
        >
          <SocialGlyph id={item.id} size={12} />
          <span>{item.label}</span>
        </a>
      ))}
    </div>
  );
};
