import type { ZineMetadata } from '../types';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'your', 'about',
  'have', 'will', 'were', 'been', 'their', 'what', 'when', 'where', 'which',
  'while', 'through', 'between', 'under', 'over', 'after', 'before', 'untitled',
  'edition', 'issue', 'page', 'plate', 'mimi', 'studio', 'zine', 'notes',
]);

function normalizeKeywordToken(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\[[a-z0-9 _:/|-]{2,}\]/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

/**
 * Extracts up to `maxCount` Public-Aperture-safe discovery keywords from a zine's
 * public editorial metadata (title, subtitle, tone, explicit tags, plate headlines,
 * material tombstone, and curator handle) for search-engine and in-app discovery indexing.
 */
export function extractDiscoveryKeywords(
  zine: Partial<ZineMetadata> | Record<string, any> | null | undefined,
  maxCount = 16
): string[] {
  if (!zine || typeof zine !== 'object') return [];
  const cap = Math.max(1, Math.min(maxCount, 16));
  const seen = new Set<string>();
  const out: string[] = [];

  const pushPhraseOrWords = (raw: unknown, allowPhrase: boolean) => {
    if (out.length >= cap || typeof raw !== 'string') return;
    const cleaned = normalizeKeywordToken(raw);
    if (!cleaned) return;
    if (allowPhrase && cleaned.length >= 2 && cleaned.length <= 42 && !STOP_WORDS.has(cleaned)) {
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        out.push(cleaned);
      }
      if (out.length >= cap) return;
    }
    const tokens = cleaned.split(/[\s-]+/).filter(Boolean);
    for (const tok of tokens) {
      if (out.length >= cap) break;
      if (tok.length < 3 || tok.length > 36 || STOP_WORDS.has(tok)) continue;
      if (!seen.has(tok)) {
        seen.add(tok);
        out.push(tok);
      }
    }
  };

  // 1. Explicit author tags (highest signal)
  if (Array.isArray((zine as any).tags)) {
    for (const tag of (zine as any).tags) {
      pushPhraseOrWords(tag, true);
    }
  }

  // 2. Tone & edition taxonomy
  pushPhraseOrWords((zine as any).tone, true);

  // 3. Curator handle (strip leading @)
  const rawHandle = String((zine as any).userHandle || '').replace(/^@+/, '').trim();
  if (
    rawHandle &&
    !rawHandle.includes('@') &&
    rawHandle.toLowerCase() !== 'curator' &&
    rawHandle.toLowerCase() !== 'anonymous'
  ) {
    pushPhraseOrWords(rawHandle, true);
  }

  // 4. Title & subtitle keywords
  pushPhraseOrWords((zine as any).title || (zine as any).content?.title, false);
  pushPhraseOrWords((zine as any).subtitle, false);

  // 5. Materials tombstone & sequenced plate headlines
  pushPhraseOrWords((zine as any).content?.tombstone?.materials, false);
  const pages = Array.isArray((zine as any).content?.pages) ? (zine as any).content.pages : [];
  for (const page of pages.slice(0, 6)) {
    pushPhraseOrWords(page?.headline, false);
  }

  return out.slice(0, cap);
}

export interface DiscoverySearchMatch {
  score: number;
  matchedFields: string[];
}

/**
 * Ranks how strongly a public or searchable unlisted edition matches a reader's query
 * across title, keywords/tags, curator handle, plate headlines, thesis, and materials.
 */
export function scoreZineDiscoveryMatch(
  zine: ZineMetadata,
  rawQuery: string,
  extraKeywords: string[] = []
): DiscoverySearchMatch {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return { score: 0, matchedFields: [] };

  const terms = q.split(/\s+/).filter((t) => t.length >= 2);
  const title = String(zine.title || '').toLowerCase();
  const subtitle = String(zine.subtitle || '').toLowerCase();
  const tone = String(zine.tone || '').toLowerCase();
  const handle = String(zine.userHandle || '').replace(/^@+/, '').toLowerCase();
  const authorCredit = String(zine.authorCredit || '').toLowerCase();
  const slug = String(zine.slug || '').toLowerCase();
  const mirror = String(zine.content?.oracular_mirror || '').toLowerCase();
  const materials = String(zine.content?.tombstone?.materials || '').toLowerCase();
  const plateHeadlines = (Array.isArray(zine.content?.pages) ? zine.content.pages : [])
    .map((p) => `${p?.headline || ''} ${p?.subhead || ''}`)
    .join(' ')
    .toLowerCase();
  const keywords = [
    ...(Array.isArray(zine.tags) ? zine.tags : []),
    ...extraKeywords,
    ...(Array.isArray((zine as any).__searchKeywords) ? (zine as any).__searchKeywords : []),
  ]
    .map((k) => String(k || '').toLowerCase())
    .filter(Boolean);

  let score = 0;
  const matched = new Set<string>();

  if (title.includes(q)) {
    score += title.startsWith(q) ? 120 : 90;
    matched.add('title');
  }
  if (keywords.some((k) => k === q || k.includes(q))) {
    score += 75;
    matched.add('keyword');
  }
  if (handle && (handle === q.replace(/^@+/, '') || handle.includes(q.replace(/^@+/, '')))) {
    score += 70;
    matched.add('curator');
  }
  if (authorCredit.includes(q)) {
    score += 60;
    matched.add('curator');
  }
  if (tone.includes(q)) {
    score += 55;
    matched.add('tone');
  }
  if (subtitle.includes(q) || slug.includes(q)) {
    score += 50;
    matched.add('subtitle');
  }
  if (plateHeadlines.includes(q)) {
    score += 45;
    matched.add('plate');
  }
  if (materials.includes(q) || mirror.includes(q)) {
    score += 30;
    matched.add('thesis');
  }

  // Multi-term AND/partial match boost so queries like "porcelain brutalist" match across fields
  if (terms.length > 1) {
    const combined = [
      title,
      subtitle,
      tone,
      handle,
      authorCredit,
      slug,
      plateHeadlines,
      materials,
      mirror,
      keywords.join(' '),
    ].join(' ');
    const matchedTerms = terms.filter((t) => combined.includes(t));
    if (matchedTerms.length === terms.length) {
      score += 55;
      matched.add('multi-term');
    } else if (matchedTerms.length > 0 && score === 0) {
      score += matchedTerms.length * 14;
      matched.add('partial');
    }
  }

  return { score, matchedFields: Array.from(matched) };
}
