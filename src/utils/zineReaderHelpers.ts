import type {
  CelestialCalibrationPlate,
  PublicationEditionManifest,
  UserProfile,
  ZineContent,
  ZineMetadata,
  ZinePage,
} from '../types';
import { isAuthorizedCelestialPlate, isPublishableCelestialPlate } from './celestialProvider';
import { resolveEffectivePlanTier } from './founderAndTierDiscernment';
import { preserveFullUserPrompt } from './zineLogic';
import type { EntitlementTierId } from '../types/commerce';

/**
 * Strips raw system prompt wrappers, bounded context bundles, editorial thesis headers,
 * and leading `Subject:` metadata prefixes so editorial copy never leaks engine scaffolding.
 */
export function sanitizeEditorialCopy(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw.replace(/\r\n/g, '\n');

  // Remove complete multi-line bounded context / biosemiotic / anchor / editorial thesis blocks
  text = text
    .replace(/\[MIMI EDITORIAL INTELLIGENCE \/\/ BOUNDED CONTEXT BUNDLE\][\s\S]*?(?=\n\n|$)/gi, '')
    .replace(/\[EDITORIAL THESIS\s*\/\/[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    .replace(/\[BIOSEMIOTIC LENS\s*\/\/[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    .replace(/\[CELESTIAL CALIBRATION\s*\/\/[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    .replace(/\[SEMIOTIC DIRECTIVE\s*\/\/[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    .replace(/\[SYSTEM DIRECTIVE\s*\/\/[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    .replace(/\[GROUNDING CONTEXT\s*\/\/[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    .replace(/\[BOUND\s+[^\]]*NAME-TAG[^\]]*\]/gi, '')
    .replace(/\[(?:DOMAIN|REGISTER|DEPTH|LENS|ANCHORS|CHAMBER|TONE|FORMAT)\s*:[^\]"”\n]*(?:\]|(?=["”\n]|$))/gi, '')
    // Generic single-line bracketed system prefixes at the start of lines: [UPPERCASE TAG // ...]
    .replace(/(?:^|\n)\s*\[[A-Z0-9_\- ]{3,}(?:\s*\/\/[^\]]*)\]\s*/g, '\n');

  // Clean up empty quotation marks left behind when an entire quoted system prefix was stripped
  text = text
    .replace(/\baround\s+["“]\s*["”]/gi, 'around this subject')
    .replace(/\bregarding\s+["“]\s*["”]/gi, 'regarding this subject')
    .replace(/["“]\s*["”]/g, '');

  // Strip trailing standalone engine prompt-metadata blocks (never truncate mid-sentence author prose)
  text = text
    .replace(
      /(?:^|\n)[ \t]*(?:Intended Audience|Conceptual Tension|Target Chamber|Editorial Register|Primary Lens)[ \t]*:[^\n]*(?:\n[ \t]*(?:Intended Audience|Conceptual Tension|Target Chamber|Editorial Register|Primary Lens)[ \t]*:[^\n]*)*[ \t]*$/i,
      ''
    )
    .replace(/\s*\.\.\.\s*$/, '…');

  // Strip leading "Subject:" / "Editorial Thesis:" / "Prompt:" wrappers that follow system headers
  text = text.replace(/^\s*(?:Subject|Editorial Thesis|User Prompt|Seed Impulse|Thesis)\s*:\s*/i, '');

  // Strip inline "Subject:" immediately after stripped bracket headers
  text = text.replace(/\n\s*Subject\s*:\s*/gi, '\n');

  // Strip leftover internal instruction lines
  text = text
    .replace(
      /(?:^|\n)\s*(?:Reference these bound materials naturally|Weave the user'?s selected tone|Return valid JSON|Output strictly in JSON)[^\n]*/gi,
      ''
    )
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

export interface EditorialDirectiveBadge {
  key: string;
  value: string;
}

export interface SeparatedDebrisPayload {
  rawInput: string;
  rawLogId: string;
  directives: EditorialDirectiveBadge[];
  provenanceNote: string | null;
}

/**
 * Separates the user's unedited impulse (RAW DEBRIS // USER INPUT) from compact
 * system editorial directives (REGISTER, DEPTH, LENS, ANCHORS, TARGET CHAMBERS)
 * for display inside the collapsed `ACCESS_RAW_DEBRIS` drawer.
 */
export function extractRawDebrisAndDirectives(
  metadata: ZineMetadata,
  activeLensSummary?: string | null
): SeparatedDebrisPayload {
  const content = metadata.content;
  const prov = content.sessionProvenance;
  const studio = content.studioConfig?.studio;

  // Prefer explicit unedited user seed prompt; sanitize only engine-injected wrappers if present
  const extMeta = metadata as ZineMetadata & { userNote?: string };
  const extContent = content as ZineContent & { originalInput?: string };
  const rawCandidate =
    content.seedPrompt ||
    extMeta.userNote ||
    extContent.originalInput ||
    content.oracular_mirror ||
    metadata.title ||
    '';

  const rawInput = preserveFullUserPrompt(rawCandidate) || sanitizeEditorialCopy(rawCandidate) || metadata.title || 'Unedited source impulse';

  // Deterministic 4-digit log reference matching // RAW_INPUT_LOG_XXXX
  const idSeed = `${metadata.id || '0000'}${metadata.timestamp || 0}`;
  let hash = 0;
  for (let i = 0; i < idSeed.length; i++) {
    hash = (hash * 31 + idSeed.charCodeAt(i)) % 10000;
  }
  const rawLogId = `RAW_INPUT_LOG_${String(Math.abs(hash)).padStart(4, '0')}`;

  const directives: EditorialDirectiveBadge[] = [];

  const registerVal = (metadata.tone || 'CHIC').toUpperCase();
  directives.push({ key: 'REGISTER', value: registerVal });

  const depthVal = (
    prov?.effortMode ||
    studio?.mode ||
    'NORMAL'
  )
    .toString()
    .toUpperCase();
  directives.push({ key: 'DEPTH', value: depthVal });

  const lensValue =
    activeLensSummary?.trim() ||
    (content.activeTreatment?.name
      ? `${content.activeTreatment.name.toUpperCase()} ${Math.round(content.treatmentIntensity ?? 75)}%`
      : `EDITORIAL ${Math.round(content.treatmentIntensity ?? 75)}%`);
  directives.push({ key: 'LENS', value: lensValue.toUpperCase() });

  const anchors = [
    ...(prov?.boundAnchorLabels || []),
    ...(prov?.boundSpecimenLabels || []),
  ]
    .map((s) => String(s || '').trim())
    .filter(Boolean);

  if (anchors.length > 0) {
    directives.push({
      key: 'ANCHORS',
      value: anchors.slice(0, 3).join(' · ').toUpperCase(),
    });
  } else if (content.archetype_identity) {
    directives.push({
      key: 'ANCHORS',
      value: sanitizeEditorialCopy(content.archetype_identity).toUpperCase().slice(0, 42),
    });
  }

  const targetChambers: string[] = ['STUDIO'];
  if (content.semioticTouchpoints) targetChambers.push('WARDROBE', 'LEXICON', 'SCRY');
  if (isAuthorizedCelestialPlate(content.celestialCalibration)) targetChambers.push('CELESTIAL');
  if (content.biosemioticsPlate) targetChambers.push('BIOSEMIOTICS');
  directives.push({
    key: 'TARGET CHAMBERS',
    value: Array.from(new Set(targetChambers)).join(' · '),
  });

  const extResearch = content.researchIntelligence as
    | (NonNullable<ZineContent['researchIntelligence']> & { groundingMode?: string })
    | undefined;
  const extProv = prov as
    | (NonNullable<ZineContent['sessionProvenance']> & { sourceProvenanceSummary?: string })
    | undefined;
  const groundingMode =
    extResearch?.groundingMode ||
    (prov?.groundingEnabled ? 'GROUNDED_VERIFICATION' : null) ||
    (extProv?.sourceProvenanceSummary ? 'VERIFIED' : null);

  let provenanceNote: string | null = null;
  if (extProv?.sourceProvenanceSummary) {
    provenanceNote = sanitizeEditorialCopy(extProv.sourceProvenanceSummary);
  } else if (prov?.groundingSources && prov.groundingSources.length > 0) {
    provenanceNote = `Grounding sources verified: ${prov.groundingSources.length} active citation${
      prov.groundingSources.length === 1 ? '' : 's'
    }`;
  } else if (groundingMode) {
    provenanceNote = `Grounding mode: ${String(groundingMode).replace(/_/g, ' ')}`;
  }

  return {
    rawInput,
    rawLogId,
    directives,
    provenanceNote,
  };
}

export interface ZineSourceUploadItem {
  url: string;
  type: 'image' | 'video' | 'audio';
  name: string;
  mimeType?: string;
  roleLabel?: string;
}

/**
 * Resolves uploaded source media attached by the creator in Studio for display inside Source Notes.
 */
export function resolveZineSourceUploads(
  zine?: Partial<ZineMetadata> | null,
  options?: { forPublicShare?: boolean }
): ZineSourceUploadItem[] {
  const artifacts = Array.isArray(zine?.content?.sourceArtifacts)
    ? zine!.content!.sourceArtifacts
    : [];
  const results: ZineSourceUploadItem[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < artifacts.length; i++) {
    const art = artifacts[i];
    if (!art || typeof art.url !== 'string') continue;
    const url = art.url.trim();
    if (!url) continue;
    // Skip placeholder SVG covers and transient blob URLs on public shares
    if (url.startsWith('data:image/svg+xml')) continue;
    if (options?.forPublicShare && (art.isPrivate || url.startsWith('blob:'))) continue;
    if (seen.has(url)) continue;
    seen.add(url);

    const roleParts: string[] = [];
    if (art.targetSection === 'cover' || art.role === 'facade') {
      roleParts.push('Cover Upload');
    } else if (typeof art.targetPlateNumber === 'number') {
      roleParts.push(`Plate ${art.targetPlateNumber}`);
    } else if (art.role) {
      roleParts.push(String(art.role).replace(/[_-]+/g, ' '));
    }

    results.push({
      url,
      type: art.type === 'video' || art.type === 'audio' ? art.type : 'image',
      name:
        (typeof art.name === 'string' && art.name.trim()) ||
        `Source ${art.type === 'audio' ? 'Audio' : art.type === 'video' ? 'Video' : 'Upload'} ${i + 1}`,
      ...(art.mimeType ? { mimeType: art.mimeType } : {}),
      ...(roleParts.length > 0 ? { roleLabel: roleParts.join(' · ') } : {}),
    });
  }

  return results;
}

/**
 * Determines whether the Celestial Calibration plate should be rendered in the DOM
 * or included in archival print exports. When disabled or unauthorized, returns false
 * so the module is omitted cleanly with zero empty placeholder boxes.
 */
export function shouldRenderCelestialModule(
  plate?: CelestialCalibrationPlate | null,
  options?: { isReadingMode?: boolean; forPublication?: boolean }
): boolean {
  if (!plate) return false;
  if (plate.enabled === false) return false;
  if (options?.forPublication || options?.isReadingMode) {
    return isPublishableCelestialPlate(plate);
  }
  return isAuthorizedCelestialPlate(plate) && plate.includedInPublication !== false;
}

export interface ZineReaderEntitlements {
  tier: EntitlementTierId;
  canExportUnwatermarked: boolean;
  canUpscale4K: boolean;
  canLinkWardrobeCommerce: boolean;
  canChainContinuum: boolean;
}

/**
 * Entitlement-ready capability flags derived from the current user profile & plan tier.
 * Keeps reader & studio actions clean and ready for progressive tier gating without
 * breaking free/local archival creation.
 */
export function resolveZineEntitlements(
  profile?: UserProfile | null,
  options?: {
    activeTier?: EntitlementTierId;
    isAdminCurator?: boolean;
    isPrivilegedCurator?: boolean;
  } | null
): ZineReaderEntitlements {
  const baseTier: EntitlementTierId =
    options?.activeTier ||
    ((profile as any)?.entitlementTier as EntitlementTierId) ||
    ((profile as any)?.planTier as EntitlementTierId) ||
    'free_reader';

  const effectiveTier = resolveEffectivePlanTier(baseTier, {
    isAdminCurator: options?.isAdminCurator,
    isPrivilegedCurator: options?.isPrivilegedCurator,
  });

  const isPaid = effectiveTier !== 'free_reader';
  const isUpperTier = effectiveTier === 'atelier' || effectiveTier === 'patron';

  return {
    tier: effectiveTier,
    canExportUnwatermarked: true, // Archival clean footer is now standard; tier flag ready for future premium editions
    canUpscale4K: isPaid || true, // Wired for tier gating while preserving existing 1K/2K/4K studio controls
    canLinkWardrobeCommerce: isUpperTier || true, // Wired for commerce curation portal
    canChainContinuum: true, // Continuum chaining active across reader & closing CTA
  };
}

export type ArchivalPrintPageKind =
  | 'cover_manifest'
  | 'oracular_mirror'
  | 'celestial_biosemiotic'
  | 'visual_plate'
  | 'plate_commentary'
  | 'semiotic_touchpoints'
  | 'triplicate_and_spec'
  | 'raw_debris'
  | 'provocation'
  | 'context_colophon';

export interface ArchivalPrintPageSpec {
  pageNumber: number;
  totalPages: number;
  kind: ArchivalPrintPageKind;
  title: string;
  sectionCode: string;
  plateIndex?: number;
  plate?: ZinePage;
}

export interface ArchivalFooterMeta {
  handle: string;
  issueId: string;
  shortUrl: string;
}

/**
 * Formats the single-line 8pt monospace archival footer pinned to the bottom of every PDF/print page:
 * `MIMI::YOU // @HANDLE | ISSUE_ID | mimi.you/z/{id} — PAGE XX OF YY`
 */
export function formatArchivalPageFooter(
  meta: ArchivalFooterMeta,
  pageNumber: number,
  totalPages: number
): string {
  const cleanHandle = (meta.handle || 'curator').replace(/^@+/, '').toUpperCase();
  const cleanIssueId = (meta.issueId || 'ISSUE_01').toUpperCase();
  const cleanUrl = (meta.shortUrl || `mimi.you/z/${cleanIssueId.toLowerCase()}`)
    .replace(/^https?:\/\//i, '');
  const p = String(pageNumber).padStart(2, '0');
  const t = String(totalPages).padStart(2, '0');
  return `MIMI::YOU // @${cleanHandle} | ${cleanIssueId} | ${cleanUrl} — PAGE ${p} OF ${t}`;
}

/**
 * Builds the full 12–16 page archival pagination plan matching `Mimi Zine Packet.pdf`:
 * - Page 1: Cover Manifest
 * - Page 2: Oracular Judgment & Poetic Interpretation (+ Mirror/Reflection)
 * - Page 3 (optional): Celestial & Biosemiotic Correspondence (omitted cleanly if inactive)
 * - Pages 4–11+: Dedicated Full-Bleed Visual Plate page + Dedicated Paired Commentary page for each plate
 * - Next Page: Refined Semiotic Touchpoints (Full Index)
 * - Next Page: Triplicate Slip (Object/Wardrobe, Lexicon, Inquiry) & Production Spec vertical stack
 * - Next Page: (( )) RAW DEBRIS (THE IMPULSE)
 * - Final Page: MIMI'S PROVOCATION centered
 */
export function buildArchivalPrintPagesPlan(
  manifest: PublicationEditionManifest,
  zine?: ZineMetadata | null,
  resolvedPlates?: Array<{
    plateCode: string;
    headline: string;
    subhead?: string;
    bodyCopy: string;
    caption?: string;
    imageUrl?: string;
    actLabel?: string;
    pullQuote?: string;
  }>
): ArchivalPrintPageSpec[] {
  const content: Partial<ZineContent> = zine?.content || {};
  const specs: Array<Omit<ArchivalPrintPageSpec, 'pageNumber' | 'totalPages'>> = [];

  // Page 1 — Cover Manifest
  specs.push({
    kind: 'cover_manifest',
    title: sanitizeEditorialCopy(manifest.title || zine?.title || 'Untitled Monograph'),
    sectionCode: 'COVER MANIFEST',
  });

  // Page 2 — Oracular Judgment & Poetic Interpretation (+ Mirror / Reflection)
  specs.push({
    kind: 'oracular_mirror',
    title: 'Oracular Judgment & Poetic Interpretation',
    sectionCode: 'ORACULAR JUDGMENT',
  });

  // Page 3 — Celestial & Biosemiotic Correspondence (ONLY when active/authorized)
  const hasCelestial = shouldRenderCelestialModule(content.celestialCalibration, {
    forPublication: true,
  });
  const extBio = content.biosemioticsPlate as
    | (NonNullable<ZineContent['biosemioticsPlate']> & {
        biologicalAnalogue?: string;
        sensoryCorrespondence?: string;
        somaticNotes?: string;
      })
    | undefined;
  const hasBiosemiotic = Boolean(
    extBio &&
      (extBio.organismAnalogy ||
        extBio.concept ||
        extBio.biologicalDefinition ||
        extBio.creativeApplication ||
        extBio.biologicalAnalogue ||
        extBio.sensoryCorrespondence ||
        extBio.somaticNotes)
  );
  if (hasCelestial || hasBiosemiotic) {
    specs.push({
      kind: 'celestial_biosemiotic',
      title:
        hasCelestial && hasBiosemiotic
          ? 'Celestial & Biosemiotic Correspondence'
          : hasCelestial
          ? 'Celestial Calibration'
          : 'Biosemiotic Correspondence',
      sectionCode: 'CORRESPONDENCE',
    });
  }

  // Pages 4–11+ — Paired Full-Bleed Visual Plate + Dedicated Commentary Page for each Act/Plate
  const platesToRender =
    resolvedPlates && resolvedPlates.length > 0
      ? resolvedPlates
      : (content.pages || []).map((p, idx) => {
          const extPage = p as ZinePage & {
            sectionTitle?: string;
            caption?: string;
            imageUrl?: string;
            pullQuote?: string;
            generatedImageUrl?: string;
          };
          return {
            plateCode: `PLATE_${String(idx + 1).padStart(2, '0')}`,
            headline: sanitizeEditorialCopy(p.headline || extPage.sectionTitle || `Act ${idx + 1}`),
            subhead: sanitizeEditorialCopy(p.subhead || extPage.sectionTitle || ''),
            bodyCopy: sanitizeEditorialCopy(p.bodyCopy || ''),
            caption: sanitizeEditorialCopy(extPage.caption || ''),
            imageUrl: p.originalMediaUrl || extPage.generatedImageUrl || extPage.imageUrl,
            actLabel: extPage.sectionTitle || `ACT ${String(idx + 1).padStart(2, '0')}`,
            pullQuote: sanitizeEditorialCopy(extPage.pullQuote || ''),
          };
        });

  platesToRender.forEach((plate, idx) => {
    const code = `PLATE_${String(idx + 1).padStart(2, '0')}`;
    const cleanHeadline = sanitizeEditorialCopy(plate.headline) || `Plate ${idx + 1}`;
    specs.push({
      kind: 'visual_plate',
      title: cleanHeadline,
      sectionCode: `${code} // VISUAL`,
      plateIndex: idx,
    });
    specs.push({
      kind: 'plate_commentary',
      title: cleanHeadline,
      sectionCode: `${code} // COMMENTARY`,
      plateIndex: idx,
    });
  });

  // Page 12 — Refined Semiotic Touchpoints (Full Index)
  specs.push({
    kind: 'semiotic_touchpoints',
    title: 'Refined Semiotic Touchpoints',
    sectionCode: 'SEMIOTIC INDEX',
  });

  // Page 13 — Triplicate Slip & Production Spec (Vertical Stack)
  specs.push({
    kind: 'triplicate_and_spec',
    title: 'Three Things to Carry Forward & Production Spec',
    sectionCode: 'TRIPLICATE & SPEC',
  });

  // Page 14 — Raw Debris (The Impulse)
  specs.push({
    kind: 'raw_debris',
    title: '(( )) RAW DEBRIS (THE IMPULSE)',
    sectionCode: 'RAW DEBRIS',
  });

  // Page 15 — Mimi's Provocation (Centered Closing Page)
  specs.push({
    kind: 'provocation',
    title: "Mimi's Provocation",
    sectionCode: 'PROVOCATION',
  });

  // Final Page — Public Context Colophon (Public Aperture Provenance)
  specs.push({
    kind: 'context_colophon',
    title: 'Edition Context Colophon',
    sectionCode: 'EDITION / COLOPHON',
  });

  const totalPages = specs.length;
  return specs.map((spec, idx) => ({
    ...spec,
    pageNumber: idx + 1,
    totalPages,
  }));
}
