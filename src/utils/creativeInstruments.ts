import type { ZineContent, ZineMetadata } from '../types';
import {
  buildDefaultCelestialPlate,
  buildDefaultConclusionPlate,
  buildDefaultScreenwritePlate,
  buildDefaultSemioticTouchpoints,
} from './zineLogic';
import { isPublishableCelestialPlate } from './celestialProvider';
import { buildCoverCompositeMonograph } from './plateIntelligence';

/**
 * Mimi::you 12 Creative Instruments Registry, Audit, & Selective Regeneration (MIMI-05)
 * Ensures every instrument:
 * 1. Separates semantic content from presentation styling (EditorialPresentation)
 * 2. Avoids unconditional injection of unrelated thematic or unauthorized celestial material
 * 3. Supports selective single-instrument regeneration without mutating sibling instruments
 * 4. Validates graceful fallbacks when optional instruments are omitted
 */

export type CreativeInstrumentId =
  | 'continuum'
  | 'cover'
  | 'poster'
  | 'atlas'
  | 'screenwrite'
  | 'acts'
  | 'semiotic'
  | 'celestial'
  | 'conclusion'
  | 'carousel'
  | 'export'
  | 'revisions';

export interface CreativeInstrumentSpec {
  id: CreativeInstrumentId;
  label: string;
  optional: boolean;
  supportsSelectiveRefresh: boolean;
  requiresExplicitAuthorization?: boolean;
}

export const TWELVE_CREATIVE_INSTRUMENTS: CreativeInstrumentSpec[] = [
  { id: 'continuum', label: 'Continuum', optional: false, supportsSelectiveRefresh: false },
  { id: 'cover', label: 'Cover', optional: false, supportsSelectiveRefresh: true },
  { id: 'poster', label: 'Poster & Monograph', optional: false, supportsSelectiveRefresh: true },
  { id: 'atlas', label: 'Cultural Atlas', optional: true, supportsSelectiveRefresh: false },
  { id: 'screenwrite', label: 'Screenwriter', optional: true, supportsSelectiveRefresh: true },
  { id: 'acts', label: 'Acts 1–4', optional: false, supportsSelectiveRefresh: true },
  { id: 'semiotic', label: 'Semiotics', optional: false, supportsSelectiveRefresh: true },
  {
    id: 'celestial',
    label: 'Celestial',
    optional: true,
    supportsSelectiveRefresh: false,
    requiresExplicitAuthorization: true,
  },
  { id: 'conclusion', label: 'Conclusion', optional: false, supportsSelectiveRefresh: true },
  { id: 'carousel', label: 'Five-Plate Carousel', optional: false, supportsSelectiveRefresh: false },
  { id: 'export', label: 'Export', optional: false, supportsSelectiveRefresh: false },
  { id: 'revisions', label: 'Revisions', optional: false, supportsSelectiveRefresh: false },
];

export interface InstrumentAuditReport {
  instrumentCount: number;
  presentInstruments: CreativeInstrumentId[];
  omittedOptionalInstruments: CreativeInstrumentId[];
  unauthorizedCelestialBlocked: boolean;
  presentationDecoupled: boolean;
  issues: string[];
}

export function auditEditionInstruments(zine: ZineMetadata): InstrumentAuditReport {
  const content = zine.content || ({} as ZineContent);
  const present: CreativeInstrumentId[] = ['continuum', 'cover', 'poster', 'carousel', 'export', 'revisions'];
  const omittedOptional: CreativeInstrumentId[] = [];
  const issues: string[] = [];

  if (Array.isArray(content.pages) && content.pages.length > 0) {
    present.push('acts');
  } else {
    issues.push('Edition contains zero Act spreads.');
  }

  if (content.culturalAtlas) present.push('atlas');
  else omittedOptional.push('atlas');

  if (content.screenwritePlate) present.push('screenwrite');
  else omittedOptional.push('screenwrite');

  if (content.semioticTouchpoints) present.push('semiotic');
  else issues.push('Semiotic touchpoints instrument missing (fallback required).');

  let unauthorizedCelestialBlocked = true;
  if (content.celestialCalibration) {
    if (isPublishableCelestialPlate(content.celestialCalibration)) {
      present.push('celestial');
    } else {
      omittedOptional.push('celestial');
      // Verify unauthorized celestial plate does not claim a fabricated sunSign
      if (
        content.celestialCalibration.isUserAuthorized !== true &&
        Boolean(content.celestialCalibration.sunSign?.trim())
      ) {
        unauthorizedCelestialBlocked = false;
        issues.push('Unauthorized celestial plate contains a populated sunSign.');
      }
    }
  } else {
    omittedOptional.push('celestial');
  }

  if (content.conclusionPlate || content.structuralConclusion) present.push('conclusion');
  else issues.push('Conclusion instrument missing (fallback required).');

  // Verify presentation contract is decoupled from semantic prose fields
  const presentationDecoupled =
    !('pages' in (content.editorialPresentation || {})) &&
    !('oracular_mirror' in (content.editorialPresentation || {}));

  return {
    instrumentCount: TWELVE_CREATIVE_INSTRUMENTS.length,
    presentInstruments: Array.from(new Set(present)),
    omittedOptionalInstruments: Array.from(new Set(omittedOptional)),
    unauthorizedCelestialBlocked,
    presentationDecoupled,
    issues,
  };
}

/**
 * Selectively regenerates a single instrument without overwriting sibling instruments,
 * approved act prose, manual customLayout placements, or editorialPresentation.
 */
export function regenerateSingleInstrument(
  zine: ZineMetadata,
  instrument: 'cover' | 'poster' | 'screenwrite' | 'semiotic' | 'conclusion',
  options?: { seedSuffix?: string }
): ZineMetadata {
  const content = zine.content;
  const seed = [content.seedPrompt || zine.title, options?.seedSuffix].filter(Boolean).join(' · ');
  const runSalt = `${zine.id}_${Date.now()}`;

  if (instrument === 'semiotic') {
    const nextSemiotic = buildDefaultSemioticTouchpoints(
      zine.title,
      zine.tone,
      seed,
      runSalt
    );
    return {
      ...zine,
      content: {
        ...content,
        semioticTouchpoints: nextSemiotic,
      },
    };
  }

  if (instrument === 'screenwrite') {
    const nextScreenwrite = buildDefaultScreenwritePlate(zine.title, seed, zine.tone);
    return {
      ...zine,
      content: {
        ...content,
        screenwritePlate: nextScreenwrite,
      },
    };
  }

  if (instrument === 'conclusion') {
    const nextConclusion = buildDefaultConclusionPlate(
      zine.title,
      content.structuralConclusion,
      content.provocation,
      seed
    );
    return {
      ...zine,
      content: {
        ...content,
        conclusionPlate: nextConclusion,
      },
    };
  }

  if (instrument === 'cover' || instrument === 'poster') {
    const nextComposite = buildCoverCompositeMonograph({
      title: zine.title,
      subtitle: zine.subtitle || content.tombstone?.accession_note,
      handle: zine.userHandle || 'studio_edition',
      coverMediaUrl:
        zine.coverImageUrl ||
        content.coverMediaUrl ||
        content.pages?.[0]?.originalMediaUrl ||
        undefined,
      intelligence: content.researchIntelligence,
      tone: zine.tone,
      shareUrl: `https://www.mimi.you/z/${zine.slug || zine.id}`,
    });
    return {
      ...zine,
      content: {
        ...content,
        coverComposite: nextComposite,
      },
    };
  }

  return zine;
}

/**
 * Resolves safe fallback plates for optional instruments without unconditionally
 * injecting unauthorized celestial data or unrelated thematic material.
 */
export function resolveSafeInstrumentFallbacks(zine: ZineMetadata) {
  const content = zine.content;
  return {
    semioticTouchpoints:
      content.semioticTouchpoints ||
      buildDefaultSemioticTouchpoints(
        zine.title,
        zine.tone,
        content.seedPrompt || '',
        zine.id
      ),
    celestialCalibration:
      content.celestialCalibration || buildDefaultCelestialPlate(null, zine.title),
    screenwritePlate:
      content.screenwritePlate ||
      buildDefaultScreenwritePlate(zine.title, content.seedPrompt || '', zine.tone),
    conclusionPlate:
      content.conclusionPlate ||
      buildDefaultConclusionPlate(
        zine.title,
        content.structuralConclusion,
        content.provocation,
        content.seedPrompt || ''
      ),
  };
}
