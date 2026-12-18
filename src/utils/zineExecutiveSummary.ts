import type { ContinuumBridgeLineage, ZineMetadata } from '../types';
import { formatBridgedVersionLabel, resolveZineContinuumBridge } from './continuumBridge';

export interface ZineExecutiveActItem {
  index: number;
  actNumber: string;
  headline: string;
  brief: string;
}

export interface ZineExecutiveSummary {
  title: string;
  subtitle: string | null;
  issueNumeral: string;
  registerLine: string;
  continuumBridge: ContinuumBridgeLineage | null;
  bridgedFromLine: string | null;
  coreThesis: string;
  keyTakeaways: string[];
  actOutline: ZineExecutiveActItem[];
  motifsAndTags: string[];
  closingProvocation: string | null;
  metrics: {
    plateCount: number;
    wordCount: number;
    estimatedReadMinutes: number;
    referenceCount: number;
    hasSemioticPlate: boolean;
    hasAudioScore: boolean;
    hasCelestialPlate: boolean;
  };
  plainTextBrief: string;
}

function cleanText(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentenceOrClip(raw?: string | null, maxLen = 220): string {
  const cleaned = cleanText(raw);
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const sentenceMatch = cleaned.match(/^(.{32,}?[.?!])(?:\s|$)/);
  if (sentenceMatch && sentenceMatch[1].length <= maxLen) {
    return sentenceMatch[1].trim();
  }
  const clipped = cleaned.slice(0, maxLen).replace(/\s+\S*$/, '').trim();
  return `${clipped}…`;
}

function countWords(text: string): number {
  const cleaned = cleanText(text);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Deterministically compiles a concise, structured executive summary for any Mimi zine construct
 * directly from its thesis, plates/acts, semiotic touchpoints, conclusion, and metadata.
 */
export function buildZineExecutiveSummary(zine: ZineMetadata): ZineExecutiveSummary {
  const content = zine?.content;
  const pages = Array.isArray(content?.pages) ? content.pages : [];
  const title = cleanText(zine?.title || content?.title) || 'Untitled Monograph';
  const subtitle =
    cleanText(zine?.subtitle || content?.coverComposite?.titleHierarchy?.subtitle) || null;
  const issueNumeral =
    cleanText(content?.coverComposite?.issueNumeral) || '01';

  const registerParts = [
    cleanText(zine?.tone),
    cleanText(content?.editorialRegister),
    cleanText(content?.archetype_identity),
  ].filter(Boolean);
  const registerLine = Array.from(new Set(registerParts)).slice(0, 3).join(' · ') || 'Editorial Monograph';

  // Core thesis precedence: structured thesis → conceptualThesis → abstract → central metaphor → oracular mirror → page 1
  const thesisCandidates = [
    content?.editorialThesis?.conceptualTension,
    content?.editorialThesis?.narrativeDirection,
    zine?.conceptualThesis,
    zine?.abstract,
    content?.analysis?.centralMetaphor,
    content?.oracular_mirror,
    content?.expanded_reflection,
    pages[0]?.bodyCopy,
  ];
  const coreThesis =
    thesisCandidates.map((c) => firstSentenceOrClip(c, 320)).find((c) => c.length >= 16) ||
    'A composed monograph construct assembling text, visual plates, and curatorial framing into a single navigable edition.';

  // Act-by-act structural outline
  const actOutline: ZineExecutiveActItem[] = pages.map((page, idx) => {
    const rawBody =
      page?.bodyCopy ||
      (page as any)?.editorialText ||
      (page as any)?.body ||
      page?.audioNotes ||
      '';
    return {
      index: idx,
      actNumber: String(idx + 1).padStart(2, '0'),
      headline: cleanText(page?.headline) || `Plate ${String(idx + 1).padStart(2, '0')}`,
      brief: firstSentenceOrClip(rawBody, 155) || 'Visual and editorial sequence plate.',
    };
  });

  // Key takeaways (deduplicated against coreThesis)
  const thesisNorm = coreThesis.toLowerCase().slice(0, 64);
  const keyTakeaways: string[] = [];
  const pushTakeaway = (candidate?: string | null) => {
    const snippet = firstSentenceOrClip(candidate, 185);
    if (!snippet || snippet.length < 18) return;
    const norm = snippet.toLowerCase().slice(0, 56);
    if (norm === thesisNorm.slice(0, 56)) return;
    if (keyTakeaways.some((t) => t.toLowerCase().slice(0, 48) === norm.slice(0, 48))) return;
    keyTakeaways.push(snippet);
  };

  pushTakeaway(content?.oracular_mirror);
  pushTakeaway(content?.expanded_reflection);
  pushTakeaway(content?.culturalContext);
  if (Array.isArray((content?.semioticTouchpoints as any)?.touchpoints)) {
    const firstTouchpoint = (content?.semioticTouchpoints as any).touchpoints[0];
    pushTakeaway(
      firstTouchpoint?.insight ||
        firstTouchpoint?.analysis ||
        firstTouchpoint?.description ||
        firstTouchpoint?.significance
    );
  }
  pushTakeaway(content?.structuralConclusion);

  const closingProvocation =
    [
      content?.provocation,
      (content?.conclusionPlate as any)?.closingProvocation,
      (content?.conclusionPlate as any)?.closingThesis,
      content?.structuralConclusion,
    ]
      .map((c) => firstSentenceOrClip(c, 220))
      .find((c) => c.length >= 12 && c.toLowerCase().slice(0, 48) !== thesisNorm.slice(0, 48)) ||
    null;

  // Deduplicated motifs & tags
  const tombstoneMaterials = cleanText(content?.tombstone?.materials)
    .split(/[,·/|]+/)
    .map((m) => m.trim())
    .filter(Boolean);
  const rawTags: string[] = [
    ...(Array.isArray(zine?.tags) ? zine.tags : []),
    ...(Array.isArray(zine?.disciplines) ? zine.disciplines : []),
    ...(Array.isArray(content?.analysis?.recurringThemes) ? content.analysis.recurringThemes : []),
    ...tombstoneMaterials,
  ];
  const seenTags = new Set<string>();
  const motifsAndTags: string[] = [];
  for (const tag of rawTags) {
    const cleaned = cleanText(tag);
    if (!cleaned || cleaned.length > 36) continue;
    const key = cleaned.toLowerCase();
    if (seenTags.has(key)) continue;
    seenTags.add(key);
    motifsAndTags.push(cleaned);
    if (motifsAndTags.length >= 6) break;
  }

  // Word count & read-time calculation across all prose fields
  const allProse = [
    title,
    subtitle || '',
    content?.oracular_mirror || '',
    content?.expanded_reflection || '',
    content?.structuralConclusion || '',
    content?.culturalContext || '',
    ...pages.map((p) => `${p?.headline || ''} ${p?.bodyCopy || ''} ${(p as any)?.editorialText || ''}`),
  ].join(' ');
  const wordCount = countWords(allProse);
  const estimatedReadMinutes = Math.max(1, Math.round(wordCount / 210));

  const referenceCount =
    (Array.isArray(content?.referenceLedger) ? content.referenceLedger.length : 0) +
    (Array.isArray(content?.externalLinks) ? content.externalLinks.length : 0) +
    (Array.isArray(content?.concordanceReferences) ? content.concordanceReferences.length : 0);

  const continuumBridge = resolveZineContinuumBridge(zine);
  const bridgedFromLine = continuumBridge
    ? `${formatBridgedVersionLabel(continuumBridge)} · From "${continuumBridge.parentTitle}"${
        continuumBridge.parentHandle ? ` (@${continuumBridge.parentHandle})` : ''
      }${
        continuumBridge.bridgedZines.length > 1
          ? ` + ${continuumBridge.bridgedZines.length - 1} in Continuum`
          : ''
      }`
    : null;

  const briefLines = [
    `${title}${subtitle ? ` — ${subtitle}` : ''} (NO.${issueNumeral})`,
    ...(bridgedFromLine ? [`Lineage: ${bridgedFromLine}`] : []),
    `Register: ${registerLine}`,
    `Scope: ${pages.length} ${pages.length === 1 ? 'plate' : 'plates'} · ${wordCount.toLocaleString()} words · ~${estimatedReadMinutes} min read`,
    '',
    `Core Thesis: ${coreThesis}`,
    ...(actOutline.length > 0
      ? [
          '',
          'Structure:',
          ...actOutline.map((a) => `${a.actNumber}. ${a.headline} — ${a.brief}`),
        ]
      : []),
    ...(closingProvocation ? ['', `Closing Question: ${closingProvocation}`] : []),
  ];

  return {
    title,
    subtitle,
    issueNumeral,
    registerLine,
    continuumBridge,
    bridgedFromLine,
    coreThesis,
    keyTakeaways: keyTakeaways.slice(0, 3),
    actOutline,
    motifsAndTags,
    closingProvocation,
    metrics: {
      plateCount: pages.length,
      wordCount,
      estimatedReadMinutes,
      referenceCount,
      hasSemioticPlate: Boolean(content?.semioticTouchpoints),
      hasAudioScore: Boolean(content?.soundtrackUrl || content?.voiceoverScript),
      hasCelestialPlate: Boolean(content?.celestialCalibration),
    },
    plainTextBrief: briefLines.join('\n'),
  };
}
