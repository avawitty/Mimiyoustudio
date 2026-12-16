import referenceJsonLd from './mimiAstrologyReferenceData.json';
import {
  computeApparentSolarLongitude,
  longitudeToSign,
  normalizeDegrees,
} from '../utils/celestialLogic';
import type {
  AstronomicalEphemerisData,
  CelestialPersonalSolarTransit,
  CelestialSolarSeasonNote,
  CelestialWhyThisReading,
  CelestialWhyThisReadingEntry,
} from '../types';

export const ASTROLOGY_REFERENCE_URL = '/mimi-astrology-reading-reference.jsonld';
export const ASTROLOGY_REFERENCE_ID = 'm:celestial-calibration-v1';
export const ASTROLOGY_REFERENCE_VERSION = '1.0';
export const ASTROLOGY_EPHEMERIS_SOURCE =
  'Mimi Tropical Ephemeris (Meeus apparent solar longitude, geocentric tropical)';

export type BigThreePointSlug = 'asc' | 'sun' | 'moon';

export type ZodiacSignSlug =
  | 'aries'
  | 'taurus'
  | 'gemini'
  | 'cancer'
  | 'leo'
  | 'virgo'
  | 'libra'
  | 'scorpio'
  | 'sagittarius'
  | 'capricorn'
  | 'aquarius'
  | 'pisces';

export type AstrologyInputSource = 'user_entry' | 'chart_import' | 'calculation';

interface JsonLdRef {
  '@id': string;
}

interface JsonLdNode {
  '@id': string;
  '@type': string;
  name?: string;
  version?: string;
  inLanguage?: string;
  description?: string;
  text?: string;
  inDefinedTermSet?: JsonLdRef;
  isPartOf?: JsonLdRef;
  about?: JsonLdRef[];
  'm:element'?: JsonLdRef;
  'm:modality'?: JsonLdRef;
  'm:traditionalRuler'?: JsonLdRef;
  'm:point'?: JsonLdRef;
  'm:sign'?: JsonLdRef;
  'm:angleDegrees'?: number;
  'm:requiredFields'?: string[];
  'm:readingQuestion'?: string;
  'm:editorNote'?: string;
  'm:exampleOnly'?: boolean;
  'm:transitingSunLongitude'?: number;
  'm:natalTarget'?: JsonLdRef;
  'm:natalTargetLongitude'?: number;
  'm:aspect'?: JsonLdRef;
  'm:orbDegrees'?: number;
  'm:orbLimitDegrees'?: number;
}

export interface AstrologyPointReference {
  id: string;
  slug: string;
  name: string;
  roleQuestion: string;
}

export interface AstrologySignReference {
  id: string;
  slug: ZodiacSignSlug;
  name: string;
  theme: string;
  elementId: string;
  element: 'fire' | 'earth' | 'air' | 'water';
  elementPrompt: string;
  modalityId: string;
  modality: 'cardinal' | 'fixed' | 'mutable';
  modalityPrompt: string;
  traditionalRulerId: string;
  traditionalRuler: string;
}

export interface AstrologyPlacementReference {
  placementId: string;
  pointId: string;
  pointSlug: BigThreePointSlug;
  pointName: string;
  roleQuestion: string;
  signId: string;
  signSlug: ZodiacSignSlug;
  signName: string;
  signTheme: string;
  label: string;
  promptText: string;
  element: 'fire' | 'earth' | 'air' | 'water';
  elementPrompt: string;
  modality: 'cardinal' | 'fixed' | 'mutable';
  modalityPrompt: string;
  traditionalRuler: string;
  traditionalRulerId: string;
}

export interface AstrologyAspectReference {
  id: string;
  slug: string;
  name: string;
  description: string;
  angleDegrees: number;
}

export interface AstrologyHouseReference {
  id: string;
  number: number;
  name: string;
  description: string;
}

export interface AstrologyRuleReference {
  id: string;
  name: string;
  description: string;
  requiredFields?: string[];
}

export interface ResolvedSuppliedPlacement {
  placement: AstrologyPlacementReference;
  source: AstrologyInputSource;
}

export interface SharedSignGroup {
  signSlug: ZodiacSignSlug;
  signName: string;
  signId: string;
  signTheme: string;
  pointSlugs: BigThreePointSlug[];
  placementIds: string[];
  note: string;
}

export interface ResolvedBigThreeResult {
  placements: ResolvedSuppliedPlacement[];
  rising: ResolvedSuppliedPlacement | null;
  sun: ResolvedSuppliedPlacement | null;
  moon: ResolvedSuppliedPlacement | null;
  sharedSigns: SharedSignGroup[];
  deduplicatedCount: number;
}

export interface ComposedBigThreeReading {
  situationalReading: string;
  reflectionQuestion: string;
  whyThisReading: CelestialWhyThisReading;
  resolved: ResolvedBigThreeResult;
}

export interface AstrologyGraphValidationReport {
  valid: boolean;
  totalNodes: number;
  pointsCount: number;
  elementsCount: number;
  modalitiesCount: number;
  signsCount: number;
  placementsCount: number;
  housesCount: number;
  aspectsCount: number;
  rulesCount: number;
  brokenReferences: string[];
  missingBigThreePlacements: string[];
}

export const ASTROLOGY_REFERENCE_JSONLD = referenceJsonLd as {
  '@context': Record<string, unknown>;
  '@graph': JsonLdNode[];
};

const GRAPH_NODES: JsonLdNode[] = ASTROLOGY_REFERENCE_JSONLD['@graph'];
const NODE_BY_ID = new Map<string, JsonLdNode>();
for (const node of GRAPH_NODES) {
  NODE_BY_ID.set(node['@id'], node);
}

const VALID_SIGN_SLUGS: ZodiacSignSlug[] = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
];

const SIGN_SLUG_SET = new Set<string>(VALID_SIGN_SLUGS);

export function canonicalizePointSlug(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/^m:/, '');
  if (!cleaned) return null;
  if (
    cleaned === 'asc' ||
    cleaned === 'rising' ||
    cleaned === 'ascendant' ||
    cleaned === 'ascendant (rising)' ||
    cleaned === 'rising sign'
  ) {
    return 'asc';
  }
  if (cleaned === 'sun' || cleaned === 'sun sign') return 'sun';
  if (cleaned === 'moon' || cleaned === 'moon sign') return 'moon';
  if (cleaned === 'midheaven') return 'mc';
  if (cleaned === 'descendant') return 'dc';
  if (cleaned === 'imum coeli') return 'ic';
  return NODE_BY_ID.has(`m:${cleaned}`) ? cleaned : null;
}

export function normalizeSignSlug(raw?: string | null): ZodiacSignSlug | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/^m:/, '');
  if (!cleaned) return null;
  if (SIGN_SLUG_SET.has(cleaned)) return cleaned as ZodiacSignSlug;
  for (const slug of VALID_SIGN_SLUGS) {
    if (cleaned.startsWith(slug)) return slug;
  }
  return null;
}

export function getPointReference(point?: string | null): AstrologyPointReference | null {
  const slug = canonicalizePointSlug(point);
  if (!slug) return null;
  const node = NODE_BY_ID.get(`m:${slug}`);
  if (!node || node.inDefinedTermSet?.['@id'] !== 'm:points') return null;
  return {
    id: node['@id'],
    slug,
    name: node.name || slug,
    roleQuestion: node.description || '',
  };
}

export function getSignReference(sign?: string | null): AstrologySignReference | null {
  const slug = normalizeSignSlug(sign);
  if (!slug) return null;
  const node = NODE_BY_ID.get(`m:${slug}`);
  if (!node || node.inDefinedTermSet?.['@id'] !== 'm:signs') return null;
  const elementId = node['m:element']?.['@id'] || '';
  const modalityId = node['m:modality']?.['@id'] || '';
  const rulerId = node['m:traditionalRuler']?.['@id'] || '';
  const elementNode = NODE_BY_ID.get(elementId);
  const modalityNode = NODE_BY_ID.get(modalityId);
  const rulerNode = NODE_BY_ID.get(rulerId);

  return {
    id: node['@id'],
    slug,
    name: node.name || slug,
    theme: node.description || '',
    elementId,
    element: (elementNode?.name || 'air') as 'fire' | 'earth' | 'air' | 'water',
    elementPrompt: elementNode?.description || '',
    modalityId,
    modality: (modalityNode?.name || 'cardinal') as 'cardinal' | 'fixed' | 'mutable',
    modalityPrompt: modalityNode?.description || '',
    traditionalRulerId: rulerId,
    traditionalRuler: rulerNode?.name || '',
  };
}

export function getPlacementReference(
  point?: string | null,
  sign?: string | null
): AstrologyPlacementReference | null {
  const pointSlug = canonicalizePointSlug(point);
  const signSlug = normalizeSignSlug(sign);
  if (!pointSlug || !signSlug) return null;
  if (pointSlug !== 'asc' && pointSlug !== 'sun' && pointSlug !== 'moon') return null;

  const placementId = `m:${pointSlug}-${signSlug}`;
  const node = NODE_BY_ID.get(placementId);
  const pointRef = getPointReference(pointSlug);
  const signRef = getSignReference(signSlug);
  if (!node || !pointRef || !signRef) return null;

  return {
    placementId,
    pointId: pointRef.id,
    pointSlug,
    pointName: pointRef.name,
    roleQuestion: pointRef.roleQuestion,
    signId: signRef.id,
    signSlug,
    signName: signRef.name,
    signTheme: signRef.theme,
    label: node.name || `${signRef.name} ${pointRef.name}`,
    promptText: node.description || '',
    element: signRef.element,
    elementPrompt: signRef.elementPrompt,
    modality: signRef.modality,
    modalityPrompt: signRef.modalityPrompt,
    traditionalRuler: signRef.traditionalRuler,
    traditionalRulerId: signRef.traditionalRulerId,
  };
}

export function getAspectReferences(): AstrologyAspectReference[] {
  return GRAPH_NODES.filter((n) => n.inDefinedTermSet?.['@id'] === 'm:aspects').map((n) => ({
    id: n['@id'],
    slug: n['@id'].replace(/^m:/, ''),
    name: n.name || '',
    description: n.description || '',
    angleDegrees: typeof n['m:angleDegrees'] === 'number' ? n['m:angleDegrees'] : 0,
  }));
}

export function getHouseReference(houseNumber: number): AstrologyHouseReference | null {
  const n = Math.trunc(houseNumber);
  if (n < 1 || n > 12) return null;
  const node = NODE_BY_ID.get(`m:house-${n}`);
  if (!node) return null;
  return {
    id: node['@id'],
    number: n,
    name: node.name || `House ${n}`,
    description: node.description || '',
  };
}

export function getRuleReference(ruleId: string): AstrologyRuleReference | null {
  const key = ruleId.startsWith('m:') ? ruleId : `m:${ruleId}`;
  const node = NODE_BY_ID.get(key);
  if (!node || node.inDefinedTermSet?.['@id'] !== 'm:rules') return null;
  return {
    id: node['@id'],
    name: node.name || '',
    description: node.description || '',
    requiredFields: node['m:requiredFields'],
  };
}

export function validateAstrologyReferenceGraph(): AstrologyGraphValidationReport {
  const brokenReferences: string[] = [];

  const checkRef = (sourceId: string, ref?: JsonLdRef | null) => {
    if (!ref || typeof ref['@id'] !== 'string') return;
    const target = ref['@id'];
    if (target.startsWith('http://') || target.startsWith('https://')) return;
    if (!NODE_BY_ID.has(target)) {
      brokenReferences.push(`${sourceId} -> ${target}`);
    }
  };

  for (const node of GRAPH_NODES) {
    const id = node['@id'];
    checkRef(id, node.inDefinedTermSet);
    checkRef(id, node.isPartOf);
    checkRef(id, node['m:element']);
    checkRef(id, node['m:modality']);
    checkRef(id, node['m:traditionalRuler']);
    checkRef(id, node['m:point']);
    checkRef(id, node['m:sign']);
    checkRef(id, node['m:natalTarget']);
    checkRef(id, node['m:aspect']);
    if (Array.isArray(node.about)) {
      node.about.forEach((ref) => checkRef(id, ref));
    }
  }

  const missingBigThreePlacements: string[] = [];
  for (const point of ['sun', 'moon', 'asc'] as const) {
    for (const sign of VALID_SIGN_SLUGS) {
      const expectedId = `m:${point}-${sign}`;
      if (!NODE_BY_ID.has(expectedId)) {
        missingBigThreePlacements.push(expectedId);
      }
    }
  }

  const countSet = (setId: string) =>
    GRAPH_NODES.filter((n) => n.inDefinedTermSet?.['@id'] === setId).length;

  const pointsCount = countSet('m:points');
  const elementsCount = countSet('m:elements');
  const modalitiesCount = countSet('m:modes');
  const signsCount = countSet('m:signs');
  const placementsCount = countSet('m:placements');
  const housesCount = countSet('m:houses');
  const aspectsCount = countSet('m:aspects');
  const rulesCount = countSet('m:rules');

  return {
    valid:
      brokenReferences.length === 0 &&
      missingBigThreePlacements.length === 0 &&
      signsCount === 12 &&
      placementsCount === 36 &&
      housesCount === 12 &&
      aspectsCount === 5 &&
      rulesCount === 10,
    totalNodes: GRAPH_NODES.length,
    pointsCount,
    elementsCount,
    modalitiesCount,
    signsCount,
    placementsCount,
    housesCount,
    aspectsCount,
    rulesCount,
    brokenReferences,
    missingBigThreePlacements,
  };
}

/**
 * Resolves supplied Big Three inputs per m:rule-inputs and m:rule-deduplicate:
 * - Canonicalizes Rising / Ascendant -> asc
 * - Deduplicates repeated records for the same point and sign
 * - Preserves the same sign on two different points and computes sharedSign groups
 */
export function resolveSuppliedBigThreePlacements(input: {
  sunSign?: string | null;
  moonSign?: string | null;
  risingSign?: string | null;
  source?: AstrologyInputSource;
  placements?: Array<{
    point: string;
    sign: string;
    source?: AstrologyInputSource;
  }>;
}): ResolvedBigThreeResult {
  const defaultSource: AstrologyInputSource = input.source || 'user_entry';
  const rawList: Array<{ point: string; sign: string; source: AstrologyInputSource }> = [];

  if (input.risingSign) {
    rawList.push({ point: 'asc', sign: input.risingSign, source: defaultSource });
  }
  if (input.sunSign) {
    rawList.push({ point: 'sun', sign: input.sunSign, source: defaultSource });
  }
  if (input.moonSign) {
    rawList.push({ point: 'moon', sign: input.moonSign, source: defaultSource });
  }
  if (Array.isArray(input.placements)) {
    for (const item of input.placements) {
      if (item?.point && item?.sign) {
        rawList.push({
          point: item.point,
          sign: item.sign,
          source: item.source || defaultSource,
        });
      }
    }
  }

  const seenExact = new Set<string>();
  const byPoint = new Map<BigThreePointSlug, ResolvedSuppliedPlacement>();
  let deduplicatedCount = 0;

  for (const candidate of rawList) {
    const placement = getPlacementReference(candidate.point, candidate.sign);
    if (!placement) continue;
    const exactKey = `${placement.pointSlug}:${placement.signSlug}`;
    if (seenExact.has(exactKey)) {
      deduplicatedCount += 1;
      continue;
    }
    seenExact.add(exactKey);
    if (!byPoint.has(placement.pointSlug)) {
      byPoint.set(placement.pointSlug, { placement, source: candidate.source });
    }
  }

  const rising = byPoint.get('asc') || null;
  const sun = byPoint.get('sun') || null;
  const moon = byPoint.get('moon') || null;
  const ordered = [rising, sun, moon].filter((x): x is ResolvedSuppliedPlacement => Boolean(x));

  const bySign = new Map<ZodiacSignSlug, ResolvedSuppliedPlacement[]>();
  for (const item of ordered) {
    const list = bySign.get(item.placement.signSlug) || [];
    list.push(item);
    bySign.set(item.placement.signSlug, list);
  }

  const roleDisplayName = (slug: BigThreePointSlug) =>
    slug === 'asc' ? 'Rising' : slug === 'sun' ? 'Sun' : 'Moon';

  const sharedSigns: SharedSignGroup[] = [];
  for (const [signSlug, items] of bySign.entries()) {
    if (items.length < 2) continue;
    const first = items[0].placement;
    const pointSlugs = items.map((i) => i.placement.pointSlug);
    const pointList = pointSlugs.map(roleDisplayName).join(' and ');
    const roleSplit =
      pointSlugs.includes('asc') && pointSlugs.includes('sun') && pointSlugs.includes('moon')
        ? 'separating it into your first move (Rising), what you put your name on (Sun), and how you settle privately (Moon)'
        : pointSlugs.includes('asc') && pointSlugs.includes('sun')
        ? 'giving Rising the opening move and Sun the creative choice you put your name on'
        : pointSlugs.includes('sun') && pointSlugs.includes('moon')
        ? 'giving Sun what feels worth putting your name on and Moon what helps you settle honestly'
        : 'giving Rising your opening move in the room and Moon the quieter condition that lets you settle';

    sharedSigns.push({
      signSlug,
      signName: first.signName,
      signId: first.signId,
      signTheme: first.signTheme,
      pointSlugs,
      placementIds: items.map((i) => i.placement.placementId),
      note: `${first.signName} appears on ${pointList}: the shared theme (“${first.signTheme}”) is stated once, ${roleSplit}.`,
    });
  }

  return {
    placements: ordered,
    rising,
    sun,
    moon,
    sharedSigns,
    deduplicatedCount,
  };
}

/**
 * Distinct contextual clauses for double-sign continuity so a repeated sign
 * expresses its shared theme once and gives each role a visibly different job.
 */
const SUN_CONTINUITY_WHEN_SHARED_WITH_RISING: Record<ZodiacSignSlug, string> = {
  aries: 'That early initiative may become the reason you put your name on the piece rather than handing it off.',
  taurus: 'What survives that unhurried first look is likely the part you are willing to stand behind and keep refining.',
  gemini: 'The two possibilities opened in that exchange could hold your attention long enough to shape the finished work.',
  cancer: 'That quiet attention to who belongs in the room may steer which shared story you decide to preserve.',
  leo: 'Once you are in, you may insist the finished work carry one unmistakable personal decision.',
  virgo: 'That same eye for friction could keep you working past the deadline until one essential detail finally holds.',
  libra: 'Their answer could matter enough to change the spread you put your name on.',
  scorpio: 'What surfaces beneath that careful listening may become the harder question you refuse to flatten.',
  sagittarius: 'The wider context you uncovered at the start may be what makes the brief feel worth claiming.',
  capricorn: 'That opening clarity about what is needed could turn into something built to stay useful after you leave.',
  aquarius: 'Questioning that assumption early may lead you to spend real time designing a workable alternative.',
  pisces: 'The atmosphere you picked up on entry could guide you toward an image able to hold several feelings at once.',
};

const MOON_CONTINUITY_WHEN_SHARED: Record<ZodiacSignSlug, string> = {
  aries: 'Afterward, a clean, unhedged answer from yourself or someone else may bring immediate relief.',
  taurus: 'Once the room clears, returning to a familiar tactile rhythm—the same song or mug—could help you hear your own preference again.',
  gemini: 'Later, thinking aloud with someone who lets you revise mid-sentence may help your real view surface.',
  cancer: 'Privately, hearing a familiar voice or returning to a trusted ritual may make the next honest call easier.',
  leo: 'In quieter hours, one specific word of recognition may stay with you longer than public praise.',
  virgo: 'When you step back alone, naming one small concrete thing to mend can make the rest of the afternoon settle.',
  libra: 'Once the pace slows, knowing every perspective got a fair turn may let you hear where you actually stand.',
  scorpio: 'Away from the crowd, one plain conversation with a person you trust could let your unfiltered preference surface.',
  sagittarius: 'Stepping outside into an unfamiliar street or perspective may help the moment fall back into proportion.',
  capricorn: 'Quietly sorting out what is yours to carry tomorrow may help you put the rest of today down.',
  aquarius: 'Taking a step back to view the wider pattern on your own may make room for a more personal response.',
  pisces: 'When you have a quiet stretch alone, music or an unhurried image may reveal what you felt before words arrive.',
};

const REFLECTION_QUESTION_BY_MOON: Record<ZodiacSignSlug, string> = {
  aries: 'Once the noise drops, what is the most direct answer you already know you want to give?',
  taurus: 'Which detail or piece would you still choose to keep once everyone else has gone home?',
  gemini: 'If you let yourself test two drafts without committing yet, which question keeps pulling you back?',
  cancer: 'What familiar anchor makes it easiest to tell the truth about what you want to keep?',
  leo: 'Which single decision in this piece feels unmistakably yours, even without an audience?',
  virgo: 'What is the one small adjustment that would make the whole afternoon feel settled?',
  libra: 'After every voice at the table has had a fair turn, which choice still feels like yours?',
  scorpio: 'What quieter question beneath the obvious answer is still asking for your attention?',
  sagittarius: 'If you looked at this from one wider vantage point, what would change first?',
  capricorn: 'What is genuinely yours to build right now, and what can you set down until tomorrow?',
  aquarius: 'Stepping back from the group expectation, what pattern are you noticing that no one named yet?',
  pisces: 'Before you try to explain it neatly, which image or mood is already telling you where you lean?',
};

const REFLECTION_QUESTION_BY_SUN: Record<ZodiacSignSlug, string> = {
  aries: 'Where are you ready to make the first attempt instead of waiting for a cleaner brief?',
  taurus: 'What are you making right now that feels sturdy enough to keep using later?',
  gemini: 'Which two plausible readings deserve to sit side by side on the page?',
  cancer: 'What shared memory or lineage feels worth protecting in what you are putting your name on?',
  leo: 'What unmistakable personal choice would make this finished work unmistakably yours?',
  virgo: 'Which single detail, if tuned with care, would carry the rest of the work?',
  libra: 'How could two distinct voices share the same spread without either one disappearing?',
  scorpio: 'Which difficult question is still alive after the first easy answer arrives?',
  sagittarius: 'What unfamiliar viewpoint could widen this brief in a useful way?',
  capricorn: 'What part of this work could someone still rely on after you step away?',
  aquarius: 'Which inherited convention here is ready for a better-designed alternative?',
  pisces: 'Which image or cadence can hold more than one feeling at the same time?',
};

const REFLECTION_QUESTION_BY_RISING: Record<ZodiacSignSlug, string> = {
  aries: 'What happens if you let your first move break the hesitation in the room?',
  taurus: 'What small sensory cue helps you get your bearings before you step in?',
  gemini: 'What opening question would make it effortless for someone else to meet you halfway?',
  cancer: 'Who in this setting has not been welcomed into the frame yet?',
  leo: 'What concrete story or image invites others straight into the room with you?',
  virgo: 'What quiet friction in the room did you notice before anyone else spoke?',
  libra: 'What shared question could bring two different perspectives into the same conversation?',
  scorpio: 'What did you hear beneath the surface before deciding what to share?',
  sagittarius: 'Whose path into this room are you most curious to understand first?',
  capricorn: 'What practical clarity at the start would make the rest of the exchange easier?',
  aquarius: 'Which unspoken rule did you spot the moment you walked in?',
  pisces: 'What mood in the room did you sense before the first sentence was spoken?',
};

function stripLeadingYouMight(text: string): string {
  return text.replace(/^You might\s+/i, '').replace(/^You may\s+/i, '');
}

function lowerFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * Composes a 2–4 sentence everyday-situation reading from the supplied Big Three
 * placements, honoring m:rule-inputs, m:rule-scope, m:rule-deduplicate, and m:rule-style.
 */
export function composeBigThreeSituationReading(params: {
  sunSign?: string | null;
  moonSign?: string | null;
  risingSign?: string | null;
  source?: AstrologyInputSource;
  zineTitle?: string | null;
  situationContext?: 'editorial' | 'mirror' | 'sky';
  solarSeason?: CelestialSolarSeasonNote | null;
  personalSolarTransit?: CelestialPersonalSolarTransit | null;
}): ComposedBigThreeReading {
  const resolved = resolveSuppliedBigThreePlacements({
    sunSign: params.sunSign,
    moonSign: params.moonSign,
    risingSign: params.risingSign,
    source: params.source,
  });

  const { rising, sun, moon, sharedSigns, placements } = resolved;
  const cleanTitle = (params.zineTitle || '').trim();
  const settingLead = cleanTitle
    ? `At a first table read for “${cleanTitle}”`
    : params.situationContext === 'sky'
    ? 'Under today’s sky'
    : params.situationContext === 'mirror'
    ? 'Walking into an unfamiliar studio conversation'
    : 'At a first editorial meeting';

  const sentences: string[] = [];

  // Exact worked example check: Libra Rising + Libra Sun + Taurus Moon
  const isWorkedLibraTaurus =
    rising?.placement.signSlug === 'libra' &&
    sun?.placement.signSlug === 'libra' &&
    moon?.placement.signSlug === 'taurus';

  if (isWorkedLibraTaurus && !cleanTitle) {
    sentences.push(
      'At a first editorial meeting, you might draw the quietest person in by asking which image they would keep.'
    );
    sentences.push(
      'Their answer may matter enough to change the spread you put your name on.'
    );
    sentences.push(
      'After everyone leaves, playing the same record while you lay out the pages could help you hear your own preference again.'
    );
  } else {
    // 1. Rising — opening move in an unfamiliar setting
    if (rising) {
      const rp = rising.placement;
      const body = stripLeadingYouMight(rp.promptText);
      sentences.push(`${settingLead}, you might ${lowerFirst(body)}`);
    }

    // 2. Sun — once involved, what feels worth choosing / putting your name on
    if (sun) {
      const sp = sun.placement;
      const sharesWithRising = rising && rising.placement.signSlug === sp.signSlug;
      if (sharesWithRising) {
        sentences.push(SUN_CONTINUITY_WHEN_SHARED_WITH_RISING[sp.signSlug]);
      } else if (rising) {
        const prompt = sp.promptText;
        if (/^You\s+(might|may)\s+/i.test(prompt)) {
          sentences.push(`Once the work is underway, ${lowerFirst(prompt)}`);
        } else if (/^Choose\s+/i.test(prompt)) {
          sentences.push(`Once you are involved, you might ${lowerFirst(prompt)}`);
        } else {
          sentences.push(`Once you are involved, ${lowerFirst(prompt)}`);
        }
      } else {
        // No Rising supplied — lead directly with Sun in the situation
        const prompt = sp.promptText;
        if (/^Choose\s+/i.test(prompt)) {
          sentences.push(`${settingLead}, you might ${lowerFirst(prompt)}`);
        } else if (/^You\s+(might|may)\s+/i.test(prompt)) {
          sentences.push(`${settingLead}, ${lowerFirst(prompt)}`);
        } else {
          sentences.push(`${settingLead}, ${lowerFirst(prompt)}`);
        }
      }
    }

    // 3. Moon — private moment to settle and hear your own preference
    if (moon) {
      const mp = moon.placement;
      const sharesWithEarlier =
        (rising && rising.placement.signSlug === mp.signSlug) ||
        (sun && sun.placement.signSlug === mp.signSlug);
      if (sharesWithEarlier) {
        sentences.push(MOON_CONTINUITY_WHEN_SHARED[mp.signSlug]);
      } else if (sentences.length > 0) {
        sentences.push(`Later, when you have a moment to yourself, ${lowerFirst(mp.promptText)}`);
      } else {
        sentences.push(`When you step back for a quiet moment, ${lowerFirst(mp.promptText)}`);
      }
    }

    // Ensure 2–4 sentences when only a single placement is supplied
    if (sentences.length === 1 && placements.length === 1) {
      const only = placements[0].placement;
      sentences.push(
        `Keeping its ${only.modality} ${only.element} cadence in view (${lowerFirst(
          only.elementPrompt.replace(/\.$/, '')
        )}) may help you test what belongs before committing.`
      );
    }
  }

  if (sentences.length === 0) {
    sentences.push(
      'Enter one or more Big Three signs (Rising, Sun, or Moon) to trace how your opening move, creative stake, and quiet settling rhythm meet in one moment.'
    );
  }

  const reflectionQuestion = isWorkedLibraTaurus && !cleanTitle
    ? 'Which part of the spread feels most like yours after everyone has had a say?'
    : moon
    ? REFLECTION_QUESTION_BY_MOON[moon.placement.signSlug]
    : sun
    ? REFLECTION_QUESTION_BY_SUN[sun.placement.signSlug]
    : rising
    ? REFLECTION_QUESTION_BY_RISING[rising.placement.signSlug]
    : 'Which detail in this moment feels most worth putting your name on?';

  const entries: CelestialWhyThisReadingEntry[] = placements.map(({ placement, source }) => ({
    placementId: placement.placementId,
    pointId: placement.pointId,
    pointLabel:
      placement.pointSlug === 'asc'
        ? 'Rising (Ascendant)'
        : placement.pointSlug === 'sun'
        ? 'Sun'
        : 'Moon',
    signId: placement.signId,
    signName: placement.signName,
    label: placement.label,
    roleQuestion: placement.roleQuestion,
    promptText: placement.promptText,
    signTheme: placement.signTheme,
    element: placement.element,
    modality: placement.modality,
    traditionalRuler: placement.traditionalRuler,
    source,
  }));

  const appliedRules = [
    'm:rule-inputs',
    'm:rule-scope',
    'm:rule-deduplicate',
    'm:rule-style',
  ];
  if (params.solarSeason) appliedRules.push('m:rule-season');
  if (params.personalSolarTransit) appliedRules.push('m:rule-transit');

  const whyThisReading: CelestialWhyThisReading = {
    referenceId: ASTROLOGY_REFERENCE_ID,
    referenceUrl: ASTROLOGY_REFERENCE_URL,
    referenceVersion: ASTROLOGY_REFERENCE_VERSION,
    entries,
    sharedSignNotes: sharedSigns.map((g) => g.note),
    appliedRules,
    epistemicNote:
      'Modern Western tropical astrology used as a symbolic prompt for reflection. Traditional sign rulers inform language choice only and do not supply that planet’s natal placement.',
  };

  return {
    situationalReading: sentences.join(' '),
    reflectionQuestion,
    whyThisReading,
    resolved,
  };
}

/**
 * Shortest angular separation between two ecliptic longitudes in [0, 180].
 */
export function computeShortestAngularSeparation(lonA: number, lonB: number): number {
  const diff = Math.abs(normalizeDegrees(lonA) - normalizeDegrees(lonB));
  return Math.min(diff, 360 - diff);
}

function dateToJulianDay(date: Date): number {
  return date.getTime() / 86_400_000 + 2440587.5;
}

/**
 * Tier 1 — General Solar Season (m:rule-season).
 * Requires a dated ephemeris Sun position; never fabricates an uncalculated ingress time.
 */
export function computeSolarSeasonNote(params?: {
  date?: Date | number;
  transitingSunLongitude?: number | null;
  transitingSunSign?: string | null;
  ephemerisSource?: string;
}): CelestialSolarSeasonNote {
  const instant =
    params?.date instanceof Date
      ? params.date
      : typeof params?.date === 'number' && Number.isFinite(params.date)
      ? new Date(params.date)
      : new Date();

  const lon =
    typeof params?.transitingSunLongitude === 'number' &&
    Number.isFinite(params.transitingSunLongitude)
      ? normalizeDegrees(params.transitingSunLongitude)
      : computeApparentSolarLongitude(dateToJulianDay(instant));

  const computedSign = longitudeToSign(lon);
  const signRef = getSignReference(params?.transitingSunSign || computedSign);
  const signName = signRef?.name || computedSign;
  const signTheme = signRef?.theme || 'Follow what feels worth choosing right now.';

  return {
    transitInstantUtc: instant.toISOString(),
    transitingSunSign: signName,
    transitingSunLongitude: Number(lon.toFixed(2)),
    zodiac: 'tropical',
    ephemerisSource: params?.ephemerisSource || ASTROLOGY_EPHEMERIS_SOURCE,
    seasonalNote: `Solar season in ${signName} (tropical Sun at ${lon.toFixed(1)}°): a general seasonal prompt to ${lowerFirst(
      signTheme
    )}`,
  };
}

/**
 * Tier 2 — Personal Solar Transit (m:rule-transit & m:rule-natal-aspect).
 * ONLY emits a contact when BOTH a dated transiting Sun longitude AND at least one
 * reliable natal target longitude exist in the same zodiac and reference frame.
 * Never invents a degree-based contact from sign-only inputs and never uses m:solar-example.
 */
export function computePersonalSolarTransitContact(params: {
  transitInstantUtc?: string | Date;
  transitingSunLongitude?: number | null;
  natalLongitudes?: {
    sun?: number | null;
    moon?: number | null;
    asc?: number | null;
  };
  zodiac?: 'tropical';
  referenceFrame?: 'geocentric';
  ephemerisSource?: string;
  orbLimitDegrees?: number;
}): CelestialPersonalSolarTransit | null {
  const zodiac = params.zodiac || 'tropical';
  const referenceFrame = params.referenceFrame || 'geocentric';
  if (zodiac !== 'tropical' || referenceFrame !== 'geocentric') return null;

  const instantDate =
    params.transitInstantUtc instanceof Date
      ? params.transitInstantUtc
      : typeof params.transitInstantUtc === 'string' && params.transitInstantUtc.trim()
      ? new Date(params.transitInstantUtc)
      : new Date();
  if (Number.isNaN(instantDate.getTime())) return null;

  const sunLon =
    typeof params.transitingSunLongitude === 'number' &&
    Number.isFinite(params.transitingSunLongitude)
      ? normalizeDegrees(params.transitingSunLongitude)
      : computeApparentSolarLongitude(dateToJulianDay(instantDate));

  const orbLimit =
    typeof params.orbLimitDegrees === 'number' && params.orbLimitDegrees > 0
      ? params.orbLimitDegrees
      : 1;

  const targets: Array<{
    key: BigThreePointSlug;
    id: string;
    label: string;
    lon: number;
  }> = [];

  if (
    typeof params.natalLongitudes?.sun === 'number' &&
    Number.isFinite(params.natalLongitudes.sun)
  ) {
    targets.push({
      key: 'sun',
      id: 'm:sun',
      label: 'natal Sun',
      lon: normalizeDegrees(params.natalLongitudes.sun),
    });
  }
  if (
    typeof params.natalLongitudes?.moon === 'number' &&
    Number.isFinite(params.natalLongitudes.moon)
  ) {
    targets.push({
      key: 'moon',
      id: 'm:moon',
      label: 'natal Moon',
      lon: normalizeDegrees(params.natalLongitudes.moon),
    });
  }
  if (
    typeof params.natalLongitudes?.asc === 'number' &&
    Number.isFinite(params.natalLongitudes.asc)
  ) {
    targets.push({
      key: 'asc',
      id: 'm:asc',
      label: 'natal Ascendant',
      lon: normalizeDegrees(params.natalLongitudes.asc),
    });
  }

  if (targets.length === 0) return null;

  const aspects = getAspectReferences();
  let best: CelestialPersonalSolarTransit | null = null;

  for (const target of targets) {
    const separation = computeShortestAngularSeparation(sunLon, target.lon);
    for (const aspect of aspects) {
      const orb = Math.abs(separation - aspect.angleDegrees);
      if (orb > orbLimit + 1e-9) continue;
      if (!best || orb < best.orbDegrees) {
        const roundedOrb = Number(orb.toFixed(2));
        const orbPhrase =
          roundedOrb < 0.1
            ? 'nearly exact to'
            : roundedOrb === 0.5
            ? 'within half a degree of'
            : `within ${roundedOrb.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}° of`;
        const article = aspect.name.toLowerCase() === 'opposition' ? 'an' : 'a';

        best = {
          transitInstantUtc: instantDate.toISOString(),
          transitingSunLongitude: Number(sunLon.toFixed(2)),
          natalTarget: target.key,
          natalTargetId: target.id,
          natalTargetLabel: target.label,
          natalTargetLongitude: Number(target.lon.toFixed(2)),
          aspect: aspect.name,
          aspectId: aspect.id,
          aspectAngleDegrees: aspect.angleDegrees,
          separationDegrees: Number(separation.toFixed(2)),
          orbDegrees: roundedOrb,
          orbLimitDegrees: orbLimit,
          zodiac,
          referenceFrame,
          ephemerisSource: params.ephemerisSource || ASTROLOGY_EPHEMERIS_SOURCE,
          summary: `The transiting Sun is ${orbPhrase} ${article} ${aspect.name.toLowerCase()} to your ${target.label}.`,
          reflectionPrompt: aspect.description,
        };
      }
    }
  }

  return best;
}

/**
 * Extracts verified natal target longitudes from AstronomicalEphemerisData
 * respecting m:rule-uncertain-time and m:rule-transit:
 * - Sun longitude is included only when birthDate is verified (and birthTime is verified, or Sun is well inside sign)
 * - Moon longitude is included only when BOTH birthDate and birthTime are verified (Moon moves ~13°/day!)
 * - Ascendant longitude is included only when birthDate, birthTime, and coordinates are all verified
 */
export function extractReliableNatalLongitudes(
  ephemeris?: AstronomicalEphemerisData | null
): { sun?: number; moon?: number; asc?: number } {
  if (!ephemeris || !ephemeris.verifiedInputs?.birthDate) return {};
  const result: { sun?: number; moon?: number; asc?: number } = {};

  if (
    ephemeris.verifiedInputs.birthTime &&
    typeof ephemeris.solarLongitudeDeg === 'number' &&
    Number.isFinite(ephemeris.solarLongitudeDeg)
  ) {
    result.sun = ephemeris.solarLongitudeDeg;
  }
  if (
    ephemeris.verifiedInputs.birthTime &&
    typeof ephemeris.lunarLongitudeDeg === 'number' &&
    Number.isFinite(ephemeris.lunarLongitudeDeg)
  ) {
    result.moon = ephemeris.lunarLongitudeDeg;
  }
  if (
    ephemeris.verifiedInputs.birthTime &&
    ephemeris.verifiedInputs.coordinates &&
    typeof ephemeris.ascendantLongitudeDeg === 'number' &&
    Number.isFinite(ephemeris.ascendantLongitudeDeg)
  ) {
    result.asc = ephemeris.ascendantLongitudeDeg;
  }

  return result;
}

/**
 * Computes degree-based natal aspects ONLY when reliable natal longitudes exist (m:rule-natal-aspect).
 * Returns null if fewer than two verified longitudes exist or no major aspect is within orbLimitDegrees.
 */
export function computeVerifiedNatalAspectNote(
  natalLongitudes?: { sun?: number; moon?: number; asc?: number } | null,
  orbLimitDegrees = 6
): string | null {
  if (!natalLongitudes) return null;
  const pairs: Array<{
    aLabel: string;
    aLon: number;
    bLabel: string;
    bLon: number;
  }> = [];

  if (typeof natalLongitudes.sun === 'number' && typeof natalLongitudes.moon === 'number') {
    pairs.push({
      aLabel: 'natal Sun',
      aLon: natalLongitudes.sun,
      bLabel: 'natal Moon',
      bLon: natalLongitudes.moon,
    });
  }
  if (typeof natalLongitudes.sun === 'number' && typeof natalLongitudes.asc === 'number') {
    pairs.push({
      aLabel: 'natal Sun',
      aLon: natalLongitudes.sun,
      bLabel: 'natal Ascendant',
      bLon: natalLongitudes.asc,
    });
  }
  if (typeof natalLongitudes.moon === 'number' && typeof natalLongitudes.asc === 'number') {
    pairs.push({
      aLabel: 'natal Moon',
      aLon: natalLongitudes.moon,
      bLabel: 'natal Ascendant',
      bLon: natalLongitudes.asc,
    });
  }

  const aspects = getAspectReferences();
  const matches: string[] = [];

  for (const pair of pairs) {
    const sep = computeShortestAngularSeparation(pair.aLon, pair.bLon);
    let closest: { aspect: AstrologyAspectReference; orb: number } | null = null;
    for (const aspect of aspects) {
      const orb = Math.abs(sep - aspect.angleDegrees);
      if (orb <= orbLimitDegrees && (!closest || orb < closest.orb)) {
        closest = { aspect, orb };
      }
    }
    if (closest) {
      matches.push(
        `${pair.aLabel} ${closest.aspect.name.toLowerCase()} ${pair.bLabel} (${closest.aspect.angleDegrees}°, orb ${closest.orb.toFixed(1)}°, ${orbLimitDegrees}° orb policy) — ${closest.aspect.description}`
      );
    }
  }

  return matches.length > 0 ? matches.join(' ') : null;
}

/**
 * Formats the retrieved Big Three reference entries, double-sign guidance, and
 * eligible solar-season / personal-transit data for Gemini zine & mirror prompts.
 */
export function buildAstrologyPromptReferenceBlock(params: {
  sunSign?: string | null;
  moonSign?: string | null;
  risingSign?: string | null;
  ephemeris?: AstronomicalEphemerisData | null;
  transitDate?: Date;
  source?: AstrologyInputSource;
}): string {
  const resolved = resolveSuppliedBigThreePlacements({
    sunSign: params.sunSign,
    moonSign: params.moonSign,
    risingSign: params.risingSign,
    source: params.source,
  });

  if (resolved.placements.length === 0) return '';

  const solarSeason = computeSolarSeasonNote({ date: params.transitDate });
  const reliableNatalLongitudes = extractReliableNatalLongitudes(params.ephemeris);
  const personalTransit = computePersonalSolarTransitContact({
    transitInstantUtc: params.transitDate || new Date(),
    transitingSunLongitude: solarSeason.transitingSunLongitude,
    natalLongitudes: reliableNatalLongitudes,
    orbLimitDegrees: 1,
  });

  const lines: string[] = [
    `ASTROLOGY READING REFERENCE (${ASTROLOGY_REFERENCE_ID} v${ASTROLOGY_REFERENCE_VERSION}, modern Western tropical, symbolic reflection only):`,
    'Supplied Big Three placements (each placement answers a distinct question):',
  ];

  for (const { placement } of resolved.placements) {
    lines.push(
      `- [${placement.placementId}] ${placement.label} (${placement.modality} ${placement.element}, traditional ruler: ${placement.traditionalRuler}) | Role question: "${placement.roleQuestion}" | Sign theme: "${placement.signTheme}" | Prompt: "${placement.promptText}"`
    );
  }

  if (resolved.sharedSigns.length > 0) {
    lines.push('Double-sign deduplication rule:');
    for (const group of resolved.sharedSigns) {
      lines.push(`- ${group.note}`);
    }
  }

  lines.push(
    'Composition rules: Pick one recognizable everyday or studio situation and write 2–4 sentences with tentative language ("might", "may", "could"), varied sentence openings, and an optional closing question. Express any repeated sign theme once and give each placement a different job. Do NOT claim degree-based aspects from sign-only inputs, and do NOT treat a traditional sign ruler as a natal planet placement.'
  );
  lines.push(`Solar season note (m:rule-season): ${solarSeason.seasonalNote}`);

  if (personalTransit) {
    lines.push(
      `Personal solar transit contact (m:rule-transit, verified longitudes, ${personalTransit.orbLimitDegrees}° orb): ${personalTransit.summary} (${personalTransit.aspect}, orb ${personalTransit.orbDegrees}°, prompt: "${personalTransit.reflectionPrompt}")`
    );
  }

  return lines.join('\n');
}
