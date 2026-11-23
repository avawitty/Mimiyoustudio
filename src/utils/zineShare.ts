import { ZineMetadata } from '../types';
import { buildCanonicalZineUrl } from '../services/localArchive';

export interface ZineSharePayload {
  title: string;
  text: string;
  url: string;
}

export interface SocialShareTarget {
  id: 'x' | 'threads' | 'linkedin' | 'bluesky';
  label: string;
  href: string;
}

export interface NavigatorShareLike {
  share?: (data: ZineSharePayload) => Promise<void>;
  canShare?: (data: ZineSharePayload) => boolean;
}

export type ZineShareOutcome =
  | { status: 'shared'; url: string; payload: ZineSharePayload }
  | { status: 'aborted'; url: string; payload: ZineSharePayload }
  | { status: 'fallback-copied'; url: string; payload: ZineSharePayload }
  | { status: 'fallback-only'; url: string; payload: ZineSharePayload };

export interface ShareableZineLike {
  id: string;
  title: string;
  slug?: string;
  subtitle?: string;
  abstract?: string;
  content?: {
    oracular_mirror?: string;
  };
}

export function resolveZinePublicUrl(
  zine: ShareableZineLike,
  options: { origin?: string; publishedUrl?: string } = {}
): string {
  const explicit = options.publishedUrl?.trim();
  if (explicit && /^https?:\/\//i.test(explicit)) {
    return explicit;
  }

  const runtimeOrigin =
    options.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.mimi.you');

  return buildCanonicalZineUrl(
    {
      id: zine.id || 'issue-01',
      title: zine.title || 'Untitled Zine',
      slug: zine.slug,
    },
    runtimeOrigin
  );
}

export function buildZineSharePayload(
  zine: ShareableZineLike,
  options: { origin?: string; publishedUrl?: string } = {}
): ZineSharePayload {
  const title = (zine.title || 'Mimi::you Zine').trim();
  const excerpt = (
    zine.content?.oracular_mirror ||
    zine.subtitle ||
    zine.abstract ||
    `${title} — Mimi::you`
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  const url = resolveZinePublicUrl(zine, options);

  return {
    title,
    text: excerpt,
    url,
  };
}

export function buildSocialShareTargets(
  payload: ZineSharePayload
): SocialShareTarget[] {
  const encodedUrl = encodeURIComponent(payload.url);
  const encodedText = encodeURIComponent(`${payload.title} — ${payload.text}`);
  const encodedPostWithUrl = encodeURIComponent(
    `${payload.title} — ${payload.text} ${payload.url}`
  );

  return [
    {
      id: 'x',
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    },
    {
      id: 'threads',
      label: 'Threads',
      href: `https://www.threads.net/intent/post?text=${encodedPostWithUrl}`,
    },
    {
      id: 'bluesky',
      label: 'Bluesky',
      href: `https://bsky.app/intent/compose?text=${encodedPostWithUrl}`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
  ];
}

export async function executeZineWebShare(params: {
  zine: Parameters<typeof buildZineSharePayload>[0];
  origin?: string;
  publishedUrl?: string;
  nav?: NavigatorShareLike;
  copyToClipboard?: (text: string) => Promise<void>;
}): Promise<ZineShareOutcome> {
  const payload = buildZineSharePayload(params.zine, {
    origin: params.origin,
    publishedUrl: params.publishedUrl,
  });

  const nav: NavigatorShareLike | undefined =
    params.nav ?? (typeof navigator !== 'undefined' ? navigator : undefined);

  const canInvokeShare =
    typeof nav?.share === 'function' &&
    (typeof nav.canShare !== 'function' || nav.canShare(payload));

  if (canInvokeShare && nav.share) {
    try {
      await nav.share(payload);
      return { status: 'shared', url: payload.url, payload };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return { status: 'aborted', url: payload.url, payload };
      }
      // Fall through cleanly to clipboard / social links on non-abort failures
    }
  }

  const copyFn =
    params.copyToClipboard ??
    (typeof navigator !== 'undefined' && navigator.clipboard?.writeText
      ? (text: string) => navigator.clipboard.writeText(text)
      : undefined);

  if (copyFn) {
    try {
      await copyFn(payload.url);
      return { status: 'fallback-copied', url: payload.url, payload };
    } catch {
      // Clipboard blocked; return fallback-only so UI displays copyable link + social links
    }
  }

  return { status: 'fallback-only', url: payload.url, payload };
}
