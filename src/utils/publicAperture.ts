import {
  ContinuumBridgeLineage,
  PublicationVisibility,
  ZineContent,
  ZineMetadata,
} from '../types';
import { sanitizeCelestialPlateForPublication } from './celestialProvider';
import { sanitizeTasteReadingForPublication } from './tasteReading';
import {
  isDocumentarySupportingSource,
  sanitizeZineProvenanceAndCitations,
} from './zineResearchIntelligence';
import { normalizeEditorialPresentation } from './editorialPresentation';
import { filterMaterialIndexForPublicExport } from './materialReferenceResolver';
import { filterConcordanceManifestForPublicExport } from './universalReferenceCompiler';
import { preserveFullUserPrompt } from './zineLogic';
import { resolveZineContinuumBridge } from './continuumBridge';

export interface PublicApertureSourceDisclosure {
  id: string;
  title: string;
  url?: string;
  attribution?: string;
  kind: 'citation' | 'reference' | 'external_link';
}

export interface PublicApertureReport {
  mode: 'public' | 'embed';
  publicPlatesCount: number;
  disclosedSourcesCount: number;
  withheldPrivateItemsCount: number;
  redactedCategories: string[];
  disclosedSources: PublicApertureSourceDisclosure[];
  compiledAt: string;
}

export interface PublicApertureProjection {
  zine: ZineMetadata;
  apertureReport: PublicApertureReport;
}

const PRIVATE_TOP_LEVEL_KEYS = [
  'userId',
  'ownerId',
  'ownerEmail',
  'userEmail',
  'privateNotes',
  'internalNotes',
  'researchNotes',
  'privatePocketReferences',
  'pocketReferences',
  'attachedPocketItems',
  'tailorDirectives',
  'styleDna',
  'activeStyleDna',
  'tasteProfile',
  'compiledPromptBlock',
  'providerConfig',
  'apiKey',
  'geminiApiKey',
  'xGeminiApiKey',
  'fundingMode',
  'modelConfig',
  'contextReceipt',
  'rawPrompt',
  'draftNotes',
  'privateAssets',
  'userPhotoUrl',
  'sourceAssetRef',
  'rawLikenessPhoto',
  'privateDollAnchors',
  'dollConditioningSources',
  'privateManifestations',
] as const;

const PRIVATE_CONTENT_KEYS = [
  'privateNotes',
  'internalNotes',
  'researchNotes',
  'privatePocketReferences',
  'pocketReferences',
  'attachedPocketItems',
  'tailorDirectives',
  'styleDna',
  'compiledPromptBlock',
  'providerConfig',
  'apiKey',
  'geminiApiKey',
  'modelConfig',
  'fundingMode',
  'contextReceipt',
  'rawPrompt',
  'ownerEmail',
  'userEmail',
  'privateAnnotations',
  'privateAttachments',
  'userPhotoUrl',
  'sourceAssetRef',
  'rawLikenessPhoto',
  'privateDollAnchors',
  'dollConditioningSources',
  'privateManifestations',
] as const;

function isExplicitlyPrivateItem(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  if (item.isPrivate === true || item.private === true) return true;
  const vis = String(item.visibility || item.audience || item.scope || '')
    .trim()
    .toLowerCase();
  if (vis === 'private' || vis === 'workspace' || vis === 'internal' || vis === 'draft') {
    return true;
  }
  if (item.approvedForPublic === false || item.publicDisclosure === false) {
    return true;
  }
  const src = String(item.source || item.origin || item.kind || '')
    .trim()
    .toLowerCase();
  if (
    (src.includes('pocket') || src.includes('private') || src.includes('tailor')) &&
    item.approvedForPublic !== true &&
    vis !== 'public'
  ) {
    return true;
  }
  return false;
}

function isApprovedPublicDisclosureItem(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  if (isExplicitlyPrivateItem(item)) return false;
  const vis = String(item.visibility || item.audience || '')
    .trim()
    .toLowerCase();
  if (item.approvedForPublic === true || vis === 'public') return true;
  // Standard bibliographic / documentary citations without private markers pass through
  if (typeof item.title === 'string' && item.title.trim().length > 0) {
    if (item.url || item.uri || item.domain || item.source || item.author || item.attribution) {
      return true;
    }
  }
  return false;
}

function buildPublicSlug(title: string, id: string, explicitSlug?: string): string {
  const base = (explicitSlug || title || id || 'edition')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || `edition-${String(id || '01').slice(-6).toLowerCase()}`;
}

function sanitizeBrandGovernanceForPublic(raw: any) {
  if (!raw || typeof raw !== 'object' || !raw.houseName) return undefined;
  return {
    version: Number(raw.version || 1),
    houseId: String(raw.houseId || ''),
    houseName: String(raw.houseName || ''),
    imprintType: raw.imprintType || 'house_press',
    sponsorshipStatus: raw.sponsorshipStatus || 'editorial_independent',
    ...(raw.sponsorEntity ? { sponsorEntity: String(raw.sponsorEntity) } : {}),
    disclosureStatement: String(raw.disclosureStatement || ''),
    ...(raw.campaignWindow ? { campaignWindow: String(raw.campaignWindow) } : {}),
    assetPermissions: Array.isArray(raw.assetPermissions)
      ? raw.assetPermissions.map((rule: any) => ({
          assetClass: rule.assetClass,
          label: String(rule.label || ''),
          tier: rule.tier || 'view_only',
          attributionRequired: Boolean(rule.attributionRequired ?? true),
          commercialReuseAllowed: Boolean(rule.commercialReuseAllowed ?? false),
          ...(rule.notes ? { notes: String(rule.notes) } : {}),
        }))
      : [],
    derivativePolicy: {
      allowPublicDerivatives: Boolean(raw.derivativePolicy?.allowPublicDerivatives ?? true),
      requireSourceAttribution: Boolean(raw.derivativePolicy?.requireSourceAttribution ?? true),
      requireSponsorshipCarryover: Boolean(raw.derivativePolicy?.requireSponsorshipCarryover ?? false),
      emblemRule: raw.derivativePolicy?.emblemRule || 'preserve_colophon_credit',
    },
    outboundPolicy: {
      allowVerifiedOutboundLinks: Boolean(raw.outboundPolicy?.allowVerifiedOutboundLinks ?? true),
      verifiedDomains: Array.isArray(raw.outboundPolicy?.verifiedDomains)
        ? raw.outboundPolicy.verifiedDomains.map(String)
        : [],
      outboundDisclosureLabel: String(
        raw.outboundPolicy?.outboundDisclosureLabel || 'Verified destination · External link'
      ),
    },
  };
}

/**
 * Compiles a strict allowlist public-only projection of a ZineMetadata record ("The Public Aperture").
 * Neither the Published Reader nor an external ?embed=true iframe can retrieve private Pocket references,
 * private Tailor directives, private research notes, provider/API configuration, or owner PII.
 */
export function projectPublicAperture(
  rawZine: ZineMetadata | Record<string, any>,
  options: {
    embed?: boolean;
    visibility?: PublicationVisibility;
    compiledAt?: string;
  } = {}
): PublicApertureProjection {
  const isEmbed = Boolean(options.embed);
  const redactedCategories = new Set<string>();
  let withheldCount = 0;

  const zineAny = (rawZine || {}) as Record<string, any>;
  const contentAny = ((zineAny.content || {}) as Record<string, any>);

  // Track private top-level workspace fields that must be stripped
  for (const key of PRIVATE_TOP_LEVEL_KEYS) {
    if (zineAny[key] !== undefined && zineAny[key] !== null) {
      if (Array.isArray(zineAny[key])) {
        withheldCount += Math.max(1, zineAny[key].length);
      } else {
        withheldCount += 1;
      }
      if (key.toLowerCase().includes('pocket')) {
        redactedCategories.add('private_pocket_references');
      } else if (key.toLowerCase().includes('tailor') || key.toLowerCase().includes('style') || key.toLowerCase().includes('taste')) {
        redactedCategories.add('tailor_directives');
      } else if (key.toLowerCase().includes('provider') || key.toLowerCase().includes('api') || key.toLowerCase().includes('model') || key.toLowerCase().includes('funding')) {
        redactedCategories.add('provider_config');
      } else if (key.toLowerCase().includes('email') || key === 'userId' || key === 'ownerId') {
        redactedCategories.add('owner_pii');
      } else if (
        key.toLowerCase().includes('doll') ||
        key === 'userPhotoUrl' ||
        key === 'sourceAssetRef' ||
        key === 'rawLikenessPhoto' ||
        key === 'privateManifestations'
      ) {
        redactedCategories.add('private_doll_conditioning_sources');
      } else {
        redactedCategories.add('private_notes');
      }
    }
  }

  // Track private content-level workspace fields
  for (const key of PRIVATE_CONTENT_KEYS) {
    if (contentAny[key] !== undefined && contentAny[key] !== null) {
      if (Array.isArray(contentAny[key])) {
        withheldCount += Math.max(1, contentAny[key].length);
      } else {
        withheldCount += 1;
      }
      if (key.toLowerCase().includes('pocket')) {
        redactedCategories.add('private_pocket_references');
      } else if (key.toLowerCase().includes('tailor') || key.toLowerCase().includes('style') || key.toLowerCase().includes('prompt')) {
        redactedCategories.add('tailor_directives');
      } else if (key.toLowerCase().includes('provider') || key.toLowerCase().includes('api') || key.toLowerCase().includes('model') || key.toLowerCase().includes('funding')) {
        redactedCategories.add('provider_config');
      } else if (key.toLowerCase().includes('email')) {
        redactedCategories.add('owner_pii');
      } else if (
        key.toLowerCase().includes('doll') ||
        key === 'userPhotoUrl' ||
        key === 'sourceAssetRef' ||
        key === 'rawLikenessPhoto' ||
        key === 'privateManifestations'
      ) {
        redactedCategories.add('private_doll_conditioning_sources');
      } else {
        redactedCategories.add('private_notes');
      }
    }
  }

  // Filter referenceLedger & researchIntelligence sources through the Public Aperture
  const rawLedger = Array.isArray(contentAny.referenceLedger) ? contentAny.referenceLedger : [];
  const publicReferenceLedger: any[] = [];
  const disclosedSources: PublicApertureSourceDisclosure[] = [];
  const seenDisclosureKey = new Set<string>();

  for (let i = 0; i < rawLedger.length; i++) {
    const entry = rawLedger[i];
    if (isExplicitlyPrivateItem(entry)) {
      withheldCount += 1;
      redactedCategories.add('private_pocket_references');
      continue;
    }
    if (isApprovedPublicDisclosureItem(entry)) {
      const resolvedUrl = entry.url || entry.uri;
      const resolvedAttr = entry.attribution || entry.author || entry.domain;
      const cleanEntry = {
        id: String(entry.id || `ref_${i + 1}`),
        title: String(entry.title || 'Reference').trim(),
        ...(resolvedUrl ? { url: String(resolvedUrl), uri: String(resolvedUrl) } : {}),
        ...(resolvedAttr ? { attribution: String(resolvedAttr) } : {}),
        ...(entry.category ? { category: String(entry.category) } : {}),
        visibility: 'public' as const,
      };
      publicReferenceLedger.push(cleanEntry);
      const dedupeKey = `${cleanEntry.title.toLowerCase()}|${(cleanEntry.url || '').toLowerCase()}`;
      if (!seenDisclosureKey.has(dedupeKey)) {
        seenDisclosureKey.add(dedupeKey);
        disclosedSources.push({
          id: cleanEntry.id,
          title: cleanEntry.title,
          url: cleanEntry.url,
          attribution: cleanEntry.attribution,
          kind: 'reference',
        });
      }
    } else {
      withheldCount += 1;
      redactedCategories.add('unapproved_references');
    }
  }

  // Filter Material Index through Public Aperture (strips unauthorized Wardrobe items & private creator commentary)
  const materialExportFilter = filterMaterialIndexForPublicExport(
    Array.isArray(contentAny.materialIndex) ? contentAny.materialIndex : undefined
  );
  if (materialExportFilter.withheldCount > 0) {
    withheldCount += materialExportFilter.withheldCount;
    redactedCategories.add('private_material_references');
  }

  // Filter Universal Concordance Manifest through Public Aperture
  const concordanceExportFilter = filterConcordanceManifestForPublicExport(
    Array.isArray(contentAny.concordanceManifest) ? contentAny.concordanceManifest : undefined
  );
  if (concordanceExportFilter.withheldCount > 0) {
    withheldCount += concordanceExportFilter.withheldCount;
    redactedCategories.add('private_concordance_references');
  }

  // Sanitize standard provenance, citations, celestial opt-in, and taste reading opt-in
  const sanitizedTasteReading = sanitizeTasteReadingForPublication(contentAny.tasteReadingPlate);
  if (contentAny.tasteReadingPlate && !sanitizedTasteReading) {
    withheldCount += 1;
    redactedCategories.add('taste_reading');
  } else if (
    contentAny.tasteReadingPlate?.tailorPromptBlock &&
    !sanitizedTasteReading?.tailorPromptBlock
  ) {
    withheldCount += 1;
    redactedCategories.add('tailor_directives');
  }
  const baseSanitizedContent = sanitizeZineProvenanceAndCitations({
    ...(contentAny as ZineContent),
    celestialCalibration: sanitizeCelestialPlateForPublication(
      contentAny.celestialCalibration
    ),
    ...(sanitizedTasteReading ? { tasteReadingPlate: sanitizedTasteReading } : {}),
  });

  // Collect public-safe documentary sources from researchIntelligence
  const rawResearchSources = Array.isArray(baseSanitizedContent.researchIntelligence?.sources)
    ? baseSanitizedContent.researchIntelligence!.sources
    : [];
  const publicResearchSources = rawResearchSources.filter((src: any) => {
    if (isExplicitlyPrivateItem(src)) {
      withheldCount += 1;
      redactedCategories.add('private_notes');
      return false;
    }
    return isDocumentarySupportingSource(src);
  });

  for (let i = 0; i < publicResearchSources.length; i++) {
    const src = publicResearchSources[i] as any;
    const title = String(src.title || src.domain || 'Cited Source').trim();
    const dedupeKey = `${title.toLowerCase()}|${String(src.url || '').toLowerCase()}`;
    if (!seenDisclosureKey.has(dedupeKey)) {
      seenDisclosureKey.add(dedupeKey);
      disclosedSources.push({
        id: String(src.id || `cit_${i + 1}`),
        title,
        url: src.url ? String(src.url) : undefined,
        attribution: src.domain || src.publisher || undefined,
        kind: 'citation',
      });
    }
  }

  // Filter pages to public-safe allowlist fields (strip any per-page privateNotes / privatePocketIds / rawPrompt)
  const rawPages = Array.isArray(baseSanitizedContent.pages) ? baseSanitizedContent.pages : [];
  const publicPages = rawPages
    .filter((pg: any) => {
      if (isExplicitlyPrivateItem(pg)) {
        withheldCount += 1;
        redactedCategories.add('private_plates');
        return false;
      }
      return true;
    })
    .map((pg: any) => {
      if (pg.privateNotes || pg.internalNotes || pg.pocketItemId || pg.providerConfig) {
        withheldCount += 1;
        redactedCategories.add('private_notes');
      }
      if (Array.isArray(pg.references) && pg.references.length > 0) {
        const privateRefs = pg.references.filter(
          (r: any) => !r?.allowPublication && r?.visibility !== 'public'
        );
        if (privateRefs.length > 0) {
          withheldCount += privateRefs.length;
          redactedCategories.add('private_pocket_references');
        }
      }
      if (
        pg.sourceAssetRef ||
        pg.userPhotoUrl ||
        pg.rawLikenessPhoto ||
        (pg.derivativeLineage && pg.derivativeLineage.disclosureScope !== 'public_authorized')
      ) {
        withheldCount += 1;
        redactedCategories.add('private_doll_conditioning_sources');
      }
      if (pg.tailorConditioningEnabled || pg.brandLikenessConditioningEnabled) {
        withheldCount += 1;
        redactedCategories.add('tailor_directives');
      }
      const cleanPage: Record<string, any> = {
        pageNumber: pg.pageNumber,
        headline: pg.headline,
        ...(pg.commentary !== undefined ? { commentary: pg.commentary } : {}),
        ...(pg.bodyCopy !== undefined ? { bodyCopy: pg.bodyCopy } : {}),
        ...(pg.subhead ? { subhead: pg.subhead } : {}),
        ...(pg.layoutType ? { layoutType: pg.layoutType } : {}),
        ...(pg.visualPrompt && !isEmbed ? { visualPrompt: pg.visualPrompt } : {}),
        ...(pg.imagePrompt && !isEmbed ? { imagePrompt: pg.imagePrompt } : {}),
        ...(pg.originalMediaUrl ? { originalMediaUrl: pg.originalMediaUrl } : {}),
        ...(pg.imageUrl ? { imageUrl: pg.imageUrl } : {}),
        ...(pg.caption ? { caption: pg.caption } : {}),
        ...(pg.plateCode ? { plateCode: pg.plateCode } : {}),
        ...(pg.epistemicSummary && !isEmbed ? { epistemicSummary: pg.epistemicSummary } : {}),
        ...(Array.isArray(pg.informationStackIds) && !isEmbed
          ? { informationStackIds: pg.informationStackIds.map(String) }
          : {}),
        ...(Array.isArray(pg.groundingCitations) && !isEmbed
          ? { groundingCitations: pg.groundingCitations }
          : {}),
        ...(pg.customLayout && Array.isArray(pg.customLayout.elements) && !isEmbed
          ? {
              customLayout: {
                ...(pg.customLayout.backgroundColor
                  ? { backgroundColor: String(pg.customLayout.backgroundColor) }
                  : {}),
                elements: pg.customLayout.elements,
              },
            }
          : {}),
        ...(pg.treatmentNegative
          ? {
              treatmentNegative: {
                catalogueCode: pg.treatmentNegative.catalogueCode,
                title: pg.treatmentNegative.title,
                treatmentVersion: pg.treatmentNegative.treatmentVersion,
              },
            }
          : {}),
      };
      return cleanPage;
    });

  // External links explicitly authored or dropped in Studio for the public/unlisted audience
  const rawTopExternalLinks = Array.isArray(zineAny.externalLinks) ? zineAny.externalLinks : [];
  const rawContentExternalLinks = Array.isArray(zineAny.content?.externalLinks)
    ? zineAny.content.externalLinks
    : [];
  const rawExternalLinks = [...rawTopExternalLinks, ...rawContentExternalLinks];
  const seenExternalUrl = new Set<string>();
  const publicExternalLinks = rawExternalLinks.length > 0
    ? rawExternalLinks
        .filter((l: any) => {
          if (!l || typeof l.url !== 'string') return false;
          if (!/^https?:\/\//i.test(l.url.trim())) return false;
          if (isExplicitlyPrivateItem(l)) {
            withheldCount += 1;
            redactedCategories.add('unapproved_references');
            return false;
          }
          const key = l.url.trim().toLowerCase();
          if (seenExternalUrl.has(key)) return false;
          seenExternalUrl.add(key);
          return true;
        })
        .map((l: any) => ({
          label: String(l.label || l.url),
          url: String(l.url).trim(),
          ...(l.kind ? { kind: l.kind } : {}),
          ...(typeof l.domain === 'string' && l.domain.trim() ? { domain: l.domain.trim() } : {}),
          ...(typeof l.description === 'string' && l.description.trim()
            ? { description: l.description.trim().slice(0, 220) }
            : {}),
          ...(typeof l.thumbnailUrl === 'string' && /^https?:\/\//i.test(l.thumbnailUrl.trim())
            ? { thumbnailUrl: l.thumbnailUrl.trim() }
            : {}),
          ...(l.source ? { source: l.source } : {}),
        }))
    : undefined;

  if (publicExternalLinks) {
    for (let i = 0; i < publicExternalLinks.length; i++) {
      const link = publicExternalLinks[i];
      const dedupeKey = `${link.label.toLowerCase()}|${link.url.toLowerCase()}`;
      if (!seenDisclosureKey.has(dedupeKey)) {
        seenDisclosureKey.add(dedupeKey);
        disclosedSources.push({
          id: `ext_${i + 1}`,
          title: link.label,
          url: link.url,
          kind: 'external_link',
        });
      }
    }
  }

  // Build strict allowlist ZineContent
  const projectedContent: Record<string, any> = {
    title: baseSanitizedContent.title || zineAny.title || 'Untitled Edition',
    tombstone: baseSanitizedContent.tombstone
      ? {
          title: baseSanitizedContent.tombstone.title,
          temporal_range: baseSanitizedContent.tombstone.temporal_range,
          materials: baseSanitizedContent.tombstone.materials,
          source: baseSanitizedContent.tombstone.source,
          accession_note: baseSanitizedContent.tombstone.accession_note,
        }
      : {
          title: zineAny.title || 'Untitled Edition',
          temporal_range: 'Contemporary',
          materials: 'Digital Monograph',
          source: 'Mimi::you Proscenium',
          accession_note: 'PUBLIC EDITION',
        },
    oracular_mirror: baseSanitizedContent.oracular_mirror || '',
    expanded_reflection: baseSanitizedContent.expanded_reflection || '',
    pages: publicPages,
    voiceoverScript: isEmbed ? '' : baseSanitizedContent.voiceoverScript || '',
    ambientDirection: isEmbed ? '' : baseSanitizedContent.ambientDirection || '',
    ...(baseSanitizedContent.coverMediaUrl
      ? { coverMediaUrl: baseSanitizedContent.coverMediaUrl }
      : {}),
    ...(baseSanitizedContent.coverComposite && !isEmbed
      ? { coverComposite: baseSanitizedContent.coverComposite }
      : {}),
    ...(baseSanitizedContent.sonicSignature
      ? { sonicSignature: baseSanitizedContent.sonicSignature }
      : {}),
    ...(baseSanitizedContent.soundtrackUrl
      ? { soundtrackUrl: baseSanitizedContent.soundtrackUrl }
      : {}),
    ...(baseSanitizedContent.treatmentNegative
      ? {
          treatmentNegative: {
            catalogueCode: baseSanitizedContent.treatmentNegative.catalogueCode,
            title: baseSanitizedContent.treatmentNegative.title,
            treatmentVersion: baseSanitizedContent.treatmentNegative.treatmentVersion,
          },
        }
      : {}),
    ...(publicReferenceLedger.length > 0 ? { referenceLedger: publicReferenceLedger } : {}),
    ...(materialExportFilter.publicEntries.length > 0 && !isEmbed
      ? { materialIndex: materialExportFilter.publicEntries }
      : {}),
    ...(concordanceExportFilter.publicEntries.length > 0 && !isEmbed
      ? { concordanceManifest: concordanceExportFilter.publicEntries }
      : {}),
    ...(Array.isArray(baseSanitizedContent.embeddedCollectibleObjects) &&
    baseSanitizedContent.embeddedCollectibleObjects.length > 0 &&
    !isEmbed
      ? {
          embeddedCollectibleObjects: baseSanitizedContent.embeddedCollectibleObjects
            .filter((obj: any) => obj && !isExplicitlyPrivateItem(obj))
            .map((obj: any) => ({
              id: String(obj.id || ''),
              title: String(obj.title || 'Collectible Object'),
              ...(obj.subtitle ? { subtitle: String(obj.subtitle) } : {}),
              targetKind: obj.targetKind,
              targetUrn: String(obj.targetUrn || ''),
              targetId: String(obj.targetId || ''),
              ...(obj.sourceEditionSlug ? { sourceEditionSlug: String(obj.sourceEditionSlug) } : {}),
              capabilityNote: String(obj.capabilityNote || ''),
              ...(obj.editorialNote ? { editorialNote: String(obj.editorialNote) } : {}),
              ...(obj.previewBeforeUrl && !String(obj.previewBeforeUrl).startsWith('data:')
                ? { previewBeforeUrl: String(obj.previewBeforeUrl) }
                : {}),
              ...(obj.previewAfterUrl && !String(obj.previewAfterUrl).startsWith('data:')
                ? { previewAfterUrl: String(obj.previewAfterUrl) }
                : {}),
              ...(Array.isArray(obj.memberRecipeIds)
                ? { memberRecipeIds: obj.memberRecipeIds.map(String) }
                : {}),
              ...(obj.primaryActionLabel ? { primaryActionLabel: String(obj.primaryActionLabel) } : {}),
              ...(obj.secondaryActionLabel ? { secondaryActionLabel: String(obj.secondaryActionLabel) } : {}),
            })),
        }
      : {}),
    ...(Array.isArray(baseSanitizedContent.craftVocabulary) &&
    baseSanitizedContent.craftVocabulary.length > 0 &&
    !isEmbed
      ? {
          craftVocabulary: baseSanitizedContent.craftVocabulary.map((entry: any) => ({
            indexCode: String(entry.indexCode || ''),
            term: String(entry.term || ''),
            exteriorDefinition: String(entry.exteriorDefinition || ''),
            ...(entry.interiorTerm ? { interiorTerm: String(entry.interiorTerm) } : {}),
            ...(entry.interiorDefinition ? { interiorDefinition: String(entry.interiorDefinition) } : {}),
            ...(entry.mimiInstrument ? { mimiInstrument: String(entry.mimiInstrument) } : {}),
          })),
        }
      : {}),
    ...(baseSanitizedContent.episodeCode
      ? { episodeCode: String(baseSanitizedContent.episodeCode) }
      : {}),
    ...(baseSanitizedContent.editorialRegister
      ? { editorialRegister: String(baseSanitizedContent.editorialRegister) }
      : {}),
    ...(baseSanitizedContent.narrativeHeading
      ? { narrativeHeading: String(baseSanitizedContent.narrativeHeading) }
      : {}),
    ...(baseSanitizedContent.studioFieldGuide && !isEmbed
      ? {
          studioFieldGuide: {
            code: String(baseSanitizedContent.studioFieldGuide.code || ''),
            title: String(baseSanitizedContent.studioFieldGuide.title || ''),
            ...(baseSanitizedContent.studioFieldGuide.subtitle
              ? { subtitle: String(baseSanitizedContent.studioFieldGuide.subtitle) }
              : {}),
            steps: Array.isArray(baseSanitizedContent.studioFieldGuide.steps)
              ? baseSanitizedContent.studioFieldGuide.steps.map(String)
              : [],
            ...(baseSanitizedContent.studioFieldGuide.note
              ? { note: String(baseSanitizedContent.studioFieldGuide.note) }
              : {}),
            ...(baseSanitizedContent.studioFieldGuide.exampleDirectionTitle
              ? {
                  exampleDirectionTitle: String(
                    baseSanitizedContent.studioFieldGuide.exampleDirectionTitle
                  ),
                }
              : {}),
            ...(baseSanitizedContent.studioFieldGuide.exampleDirectionBody
              ? {
                  exampleDirectionBody: String(
                    baseSanitizedContent.studioFieldGuide.exampleDirectionBody
                  ),
                }
              : {}),
            ...(baseSanitizedContent.studioFieldGuide.actionKind
              ? { actionKind: baseSanitizedContent.studioFieldGuide.actionKind }
              : {}),
            ...(baseSanitizedContent.studioFieldGuide.actionLabel
              ? { actionLabel: String(baseSanitizedContent.studioFieldGuide.actionLabel) }
              : {}),
          },
        }
      : {}),
    ...(baseSanitizedContent.bifocalComparisonTable && !isEmbed
      ? {
          bifocalComparisonTable: {
            title: String(baseSanitizedContent.bifocalComparisonTable.title || ''),
            ...(baseSanitizedContent.bifocalComparisonTable.subtitle
              ? { subtitle: String(baseSanitizedContent.bifocalComparisonTable.subtitle) }
              : {}),
            leftColumnLabel: String(
              baseSanitizedContent.bifocalComparisonTable.leftColumnLabel || ''
            ),
            rightColumnLabel: String(
              baseSanitizedContent.bifocalComparisonTable.rightColumnLabel || ''
            ),
            ...(baseSanitizedContent.bifocalComparisonTable.footnote
              ? { footnote: String(baseSanitizedContent.bifocalComparisonTable.footnote) }
              : {}),
            rows: Array.isArray(baseSanitizedContent.bifocalComparisonTable.rows)
              ? baseSanitizedContent.bifocalComparisonTable.rows.map((row: any) => ({
                  dimension: String(row.dimension || ''),
                  leftValue: String(row.leftValue || ''),
                  rightValue: String(row.rightValue || ''),
                }))
              : [],
          },
        }
      : {}),
    ...(baseSanitizedContent.dispatchRibbon && !isEmbed
      ? {
          dispatchRibbon: {
            stampLabel: String(baseSanitizedContent.dispatchRibbon.stampLabel || 'SALON REPORT'),
            headlines: Array.isArray(baseSanitizedContent.dispatchRibbon.headlines)
              ? baseSanitizedContent.dispatchRibbon.headlines.map(String)
              : [],
          },
        }
      : {}),
    ...(baseSanitizedContent.archiveFrontispiece && !isEmbed
      ? {
          archiveFrontispiece: {
            accessionCode: String(baseSanitizedContent.archiveFrontispiece.accessionCode || ''),
            ...(baseSanitizedContent.archiveFrontispiece.provenanceLabel
              ? { provenanceLabel: String(baseSanitizedContent.archiveFrontispiece.provenanceLabel) }
              : {}),
            ...(baseSanitizedContent.archiveFrontispiece.sectionKicker
              ? { sectionKicker: String(baseSanitizedContent.archiveFrontispiece.sectionKicker) }
              : {}),
            ...(Array.isArray(baseSanitizedContent.archiveFrontispiece.vibeIndex)
              ? { vibeIndex: baseSanitizedContent.archiveFrontispiece.vibeIndex.map(String) }
              : {}),
            ...(Array.isArray(baseSanitizedContent.archiveFrontispiece.paletteSwatches)
              ? {
                  paletteSwatches: baseSanitizedContent.archiveFrontispiece.paletteSwatches.map(
                    (s: any) => ({ hex: String(s.hex || '#141413'), label: String(s.label || '') })
                  ),
                }
              : {}),
            ...(baseSanitizedContent.archiveFrontispiece.paletteNote
              ? { paletteNote: String(baseSanitizedContent.archiveFrontispiece.paletteNote) }
              : {}),
            ...(baseSanitizedContent.archiveFrontispiece.internalLogicTrace
              ? {
                  internalLogicTrace: String(
                    baseSanitizedContent.archiveFrontispiece.internalLogicTrace
                  ),
                }
              : {}),
          },
        }
      : {}),
    ...(Array.isArray(baseSanitizedContent.continuumDispatches) &&
    baseSanitizedContent.continuumDispatches.length > 0 &&
    !isEmbed
      ? {
          continuumDispatches: baseSanitizedContent.continuumDispatches.map((d: any) => ({
            id: String(d.id || ''),
            slug: String(d.slug || ''),
            episodeCode: String(d.episodeCode || ''),
            stamp: String(d.stamp || ''),
            headline: String(d.headline || ''),
            excerpt: String(d.excerpt || ''),
            motifs: Array.isArray(d.motifs) ? d.motifs.map(String) : [],
            ...(d.ctaLabel ? { ctaLabel: String(d.ctaLabel) } : {}),
          })),
        }
      : {}),
    ...(baseSanitizedContent.dollCastingPlate && !isEmbed
      ? {
          dollCastingPlate: {
            plateCode: String(baseSanitizedContent.dollCastingPlate.plateCode || ''),
            title: String(baseSanitizedContent.dollCastingPlate.title || ''),
            subtitle: String(baseSanitizedContent.dollCastingPlate.subtitle || ''),
            sceneSetting: String(baseSanitizedContent.dollCastingPlate.sceneSetting || ''),
            referenceImageUrl: String(baseSanitizedContent.dollCastingPlate.referenceImageUrl || ''),
            promptTemplate: String(baseSanitizedContent.dollCastingPlate.promptTemplate || ''),
            defaultDollPlaceholder: String(
              baseSanitizedContent.dollCastingPlate.defaultDollPlaceholder || '*Mimi'
            ),
            ...(baseSanitizedContent.dollCastingPlate.wardrobeCue
              ? { wardrobeCue: String(baseSanitizedContent.dollCastingPlate.wardrobeCue) }
              : {}),
            ...(baseSanitizedContent.dollCastingPlate.lightingCue
              ? { lightingCue: String(baseSanitizedContent.dollCastingPlate.lightingCue) }
              : {}),
            ...(baseSanitizedContent.dollCastingPlate.accountMotifTag
              ? { accountMotifTag: String(baseSanitizedContent.dollCastingPlate.accountMotifTag) }
              : {}),
            ...(baseSanitizedContent.dollCastingPlate.recommendedRecipeId
              ? {
                  recommendedRecipeId: String(
                    baseSanitizedContent.dollCastingPlate.recommendedRecipeId
                  ),
                }
              : {}),
            ...(baseSanitizedContent.dollCastingPlate.castingRepertoireKey
              ? {
                  castingRepertoireKey:
                    baseSanitizedContent.dollCastingPlate.castingRepertoireKey,
                }
              : {}),
          },
        }
      : {}),
    ...(baseSanitizedContent.celestialCalibration && !isEmbed
      ? { celestialCalibration: baseSanitizedContent.celestialCalibration }
      : {}),
    ...(sanitizedTasteReading && !isEmbed
      ? { tasteReadingPlate: sanitizedTasteReading }
      : {}),
    ...(baseSanitizedContent.publisherHeader && !isEmbed
      ? { publisherHeader: String(baseSanitizedContent.publisherHeader) }
      : {}),
    ...(baseSanitizedContent.issueFraction && !isEmbed
      ? { issueFraction: String(baseSanitizedContent.issueFraction) }
      : {}),
    ...(baseSanitizedContent.previewClassification && !isEmbed
      ? { previewClassification: baseSanitizedContent.previewClassification }
      : {}),
    ...(baseSanitizedContent.editorialEmblem && !isEmbed
      ? { editorialEmblem: baseSanitizedContent.editorialEmblem }
      : {}),
    ...(baseSanitizedContent.brandSpaceColophon && !isEmbed
      ? { brandSpaceColophon: baseSanitizedContent.brandSpaceColophon }
      : {}),
    ...(baseSanitizedContent.enclosure && !isEmbed
      ? {
          enclosure: {
            id: String(baseSanitizedContent.enclosure.id || ''),
            version: Number(baseSanitizedContent.enclosure.version || 1),
            urn: String(baseSanitizedContent.enclosure.urn || ''),
            title: String(baseSanitizedContent.enclosure.title || ''),
            imprintName: String(baseSanitizedContent.enclosure.imprintName || ''),
            ...(baseSanitizedContent.enclosure.sourceEditionSlug
              ? { sourceEditionSlug: String(baseSanitizedContent.enclosure.sourceEditionSlug) }
              : {}),
            ...(baseSanitizedContent.enclosure.suiteSlug
              ? { suiteSlug: String(baseSanitizedContent.enclosure.suiteSlug) }
              : {}),
            permissions: {
              viewable: Boolean(baseSanitizedContent.enclosure.permissions?.viewable ?? true),
              collectible: Boolean(baseSanitizedContent.enclosure.permissions?.collectible ?? false),
              composable: Boolean(baseSanitizedContent.enclosure.permissions?.composable ?? false),
              forkable: Boolean(baseSanitizedContent.enclosure.permissions?.forkable ?? false),
            },
            treatmentRecipeIds: Array.isArray(baseSanitizedContent.enclosure.treatmentRecipeIds)
              ? baseSanitizedContent.enclosure.treatmentRecipeIds.map(String)
              : [],
            ...(Array.isArray(baseSanitizedContent.enclosure.treatmentPackIds)
              ? {
                  treatmentPackIds: baseSanitizedContent.enclosure.treatmentPackIds.map(String),
                }
              : {}),
            ...(Array.isArray(baseSanitizedContent.enclosure.foundryPresetIds)
              ? {
                  foundryPresetIds: baseSanitizedContent.enclosure.foundryPresetIds.map(String),
                }
              : {}),
            ...(Array.isArray(baseSanitizedContent.enclosure.wardrobeCues)
              ? {
                  wardrobeCues: baseSanitizedContent.enclosure.wardrobeCues.map((cue: any) => ({
                    id: String(cue.id || ''),
                    label: String(cue.label || ''),
                    ...(cue.materialNote ? { materialNote: String(cue.materialNote) } : {}),
                  })),
                }
              : {}),
            ...(Array.isArray(baseSanitizedContent.enclosure.castingSceneIds)
              ? {
                  castingSceneIds: baseSanitizedContent.enclosure.castingSceneIds.map(String),
                }
              : {}),
            ...(typeof baseSanitizedContent.enclosure.semioticTouchpointCount === 'number'
              ? {
                  semioticTouchpointCount: baseSanitizedContent.enclosure.semioticTouchpointCount,
                }
              : {}),
            attributionNote: String(baseSanitizedContent.enclosure.attributionNote || ''),
            ...(baseSanitizedContent.enclosure.brandGovernance ||
            baseSanitizedContent.brandGovernance
              ? {
                  brandGovernance: sanitizeBrandGovernanceForPublic(
                    baseSanitizedContent.enclosure.brandGovernance ||
                      baseSanitizedContent.brandGovernance
                  ),
                }
              : {}),
          },
        }
      : {}),
    ...(baseSanitizedContent.brandGovernance && !isEmbed
      ? {
          brandGovernance: sanitizeBrandGovernanceForPublic(
            baseSanitizedContent.brandGovernance
          ),
        }
      : {}),
    ...(baseSanitizedContent.inheritedEnclosureAttribution && !isEmbed
      ? {
          inheritedEnclosureAttribution: {
            mode: baseSanitizedContent.inheritedEnclosureAttribution.mode,
            sourceEditionId: String(
              baseSanitizedContent.inheritedEnclosureAttribution.sourceEditionId || ''
            ),
            sourceEditionSlug: String(
              baseSanitizedContent.inheritedEnclosureAttribution.sourceEditionSlug || ''
            ),
            sourceEditionTitle: String(
              baseSanitizedContent.inheritedEnclosureAttribution.sourceEditionTitle || ''
            ),
            imprintName: String(
              baseSanitizedContent.inheritedEnclosureAttribution.imprintName || ''
            ),
            enclosureUrn: String(
              baseSanitizedContent.inheritedEnclosureAttribution.enclosureUrn || ''
            ),
            attributionNote: String(
              baseSanitizedContent.inheritedEnclosureAttribution.attributionNote || ''
            ),
            inheritedLayers: Array.isArray(
              baseSanitizedContent.inheritedEnclosureAttribution.inheritedLayers
            )
              ? baseSanitizedContent.inheritedEnclosureAttribution.inheritedLayers.map(String)
              : [],
            inheritedAtIso: String(
              baseSanitizedContent.inheritedEnclosureAttribution.inheritedAtIso || ''
            ),
            ...(baseSanitizedContent.inheritedEnclosureAttribution.sponsorshipStatus
              ? {
                  sponsorshipStatus:
                    baseSanitizedContent.inheritedEnclosureAttribution.sponsorshipStatus,
                }
              : {}),
            ...(baseSanitizedContent.inheritedEnclosureAttribution.sponsorshipDisclosure
              ? {
                  sponsorshipDisclosure: String(
                    baseSanitizedContent.inheritedEnclosureAttribution.sponsorshipDisclosure
                  ),
                }
              : {}),
            ...(typeof baseSanitizedContent.inheritedEnclosureAttribution.allowPublicDerivatives ===
            'boolean'
              ? {
                  allowPublicDerivatives:
                    baseSanitizedContent.inheritedEnclosureAttribution.allowPublicDerivatives,
                }
              : {}),
          },
        }
      : {}),
    ...(baseSanitizedContent.semioticTouchpoints && !isEmbed
      ? { semioticTouchpoints: baseSanitizedContent.semioticTouchpoints }
      : {}),
    ...(baseSanitizedContent.screenwritePlate && !isEmbed
      ? { screenwritePlate: baseSanitizedContent.screenwritePlate }
      : {}),
    ...(baseSanitizedContent.conclusionPlate && !isEmbed
      ? { conclusionPlate: baseSanitizedContent.conclusionPlate }
      : {}),
    ...(baseSanitizedContent.structuralConclusion && !isEmbed
      ? { structuralConclusion: baseSanitizedContent.structuralConclusion }
      : {}),
    ...(baseSanitizedContent.provocation && !isEmbed
      ? { provocation: baseSanitizedContent.provocation }
      : {}),
    ...(baseSanitizedContent.researchIntelligence && !isEmbed
      ? {
          researchIntelligence: {
            ...baseSanitizedContent.researchIntelligence,
            sources: publicResearchSources,
          },
        }
      : {}),
    ...((baseSanitizedContent.editorialBlueprint ||
      baseSanitizedContent.researchIntelligence?.blueprint) &&
    !isEmbed
      ? {
          editorialBlueprint:
            baseSanitizedContent.editorialBlueprint ||
            baseSanitizedContent.researchIntelligence?.blueprint,
        }
      : {}),
    ...(baseSanitizedContent.editorialPresentation || zineAny.editorialPresentation
      ? {
          editorialPresentation: normalizeEditorialPresentation(
            baseSanitizedContent.editorialPresentation || zineAny.editorialPresentation
          ),
        }
      : {}),
    ...(baseSanitizedContent.editorialTitleStyle
      ? { editorialTitleStyle: baseSanitizedContent.editorialTitleStyle }
      : {}),
    ...((zineAny.shareBrandingMode === 'calibration' ||
      baseSanitizedContent.shareBrandingMode === 'calibration')
      ? { shareBrandingMode: 'calibration' as const }
      : (zineAny.shareBrandingMode === 'cover' ||
          baseSanitizedContent.shareBrandingMode === 'cover')
      ? { shareBrandingMode: 'cover' as const }
      : {}),
    ...(baseSanitizedContent.editorialCalibration &&
    typeof baseSanitizedContent.editorialCalibration === 'object' &&
    baseSanitizedContent.editorialCalibration.workingDirections &&
    !isEmbed
      ? { editorialCalibration: baseSanitizedContent.editorialCalibration }
      : {}),
    // Source Notes (full source prompt + uploaded source media): disclosed on shared/public editions ONLY when creator enables shareSourceNotes
    ...((() => {
      const shareSourceNotesEnabled =
        (zineAny.shareSourceNotes ?? baseSanitizedContent.shareSourceNotes) === true;
      if (!shareSourceNotesEnabled || isEmbed) {
        if (
          (typeof baseSanitizedContent.seedPrompt === 'string' &&
            baseSanitizedContent.seedPrompt.trim().length > 0) ||
          (Array.isArray(baseSanitizedContent.sourceArtifacts) &&
            baseSanitizedContent.sourceArtifacts.length > 0)
        ) {
          withheldCount += 1;
          redactedCategories.add('source_notes');
        }
        return { shareSourceNotes: false };
      }

      const fullPrompt = preserveFullUserPrompt(
        String(baseSanitizedContent.seedPrompt || '')
      );
      const rawArtifacts = Array.isArray(baseSanitizedContent.sourceArtifacts)
        ? baseSanitizedContent.sourceArtifacts
        : [];
      const publicArtifacts = rawArtifacts
        .filter((art: any) => {
          if (!art || typeof art.url !== 'string') return false;
          const url = art.url.trim();
          if (!url || url.startsWith('blob:') || url.startsWith('data:image/svg+xml')) {
            return false;
          }
          if (art.isPrivate || isExplicitlyPrivateItem(art)) {
            withheldCount += 1;
            redactedCategories.add('source_uploads');
            return false;
          }
          return true;
        })
        .map((art: any) => ({
          url: String(art.url).trim(),
          type:
            art.type === 'video' || art.type === 'audio' ? art.type : ('image' as const),
          ...(typeof art.name === 'string' && art.name.trim() ? { name: art.name.trim() } : {}),
          ...(typeof art.mimeType === 'string' && art.mimeType.trim()
            ? { mimeType: art.mimeType.trim() }
            : {}),
          ...(typeof art.role === 'string' && art.role.trim() ? { role: art.role.trim() } : {}),
          ...(typeof art.targetSection === 'string' && art.targetSection.trim()
            ? { targetSection: art.targetSection.trim() }
            : {}),
          ...(typeof art.targetPlateNumber === 'number'
            ? { targetPlateNumber: art.targetPlateNumber }
            : {}),
        }));

      return {
        shareSourceNotes: true,
        ...(fullPrompt ? { seedPrompt: fullPrompt } : {}),
        ...(publicArtifacts.length > 0 ? { sourceArtifacts: publicArtifacts } : {}),
      };
    })()),
    // Never leak private sessionProvenance (bound private Pocket/Tailor IDs); keep only public proof code if explicitly marked public
    ...((baseSanitizedContent.sessionProvenance as Record<string, any> | undefined)?.publicProofCode
      ? {
          sessionProvenance: {
            publicProofCode: String(
              (baseSanitizedContent.sessionProvenance as Record<string, any>).publicProofCode
            ),
          },
        }
      : {}),
  };

  // Preserve public-safe Forked Work / Continuum Bridge attribution lineage
  const resolvedBridge = resolveZineContinuumBridge(zineAny as Partial<ZineMetadata>);
  const publicContinuumBridge: ContinuumBridgeLineage | undefined =
    resolvedBridge && resolvedBridge.parentTitle
      ? {
          kind: resolvedBridge.kind === 'continuum_bridge' ? 'continuum_bridge' : 'bridged_fork',
          parentZineId: String(resolvedBridge.parentZineId || '').trim(),
          parentTitle: String(resolvedBridge.parentTitle || '').trim(),
          ...(resolvedBridge.parentHandle
            ? { parentHandle: String(resolvedBridge.parentHandle).replace(/^@+/, '').trim() }
            : {}),
          ...(resolvedBridge.parentSlug
            ? { parentSlug: String(resolvedBridge.parentSlug).trim() }
            : {}),
          ...(resolvedBridge.parentIssueNumeral
            ? { parentIssueNumeral: String(resolvedBridge.parentIssueNumeral).trim() }
            : {}),
          bridgedZines: (Array.isArray(resolvedBridge.bridgedZines)
            ? resolvedBridge.bridgedZines
            : []
          )
            .filter((entry) => entry && entry.title)
            .slice(0, 6)
            .map((entry) => {
              const rawCover =
                typeof entry.coverImageUrl === 'string' ? entry.coverImageUrl.trim() : '';
              const safeCover =
                rawCover &&
                !rawCover.startsWith('blob:') &&
                !rawCover.startsWith('data:image/svg+xml')
                  ? rawCover
                  : null;
              return {
                zineId: String(entry.zineId || '').trim(),
                title: String(entry.title || '').trim(),
                ...(entry.userHandle
                  ? { userHandle: String(entry.userHandle).replace(/^@+/, '').trim() }
                  : {}),
                ...(entry.slug ? { slug: String(entry.slug).trim() } : {}),
                ...(entry.issueNumeral
                  ? { issueNumeral: String(entry.issueNumeral).trim() }
                  : {}),
                ...(entry.tone ? { tone: entry.tone } : {}),
                ...(safeCover ? { coverImageUrl: safeCover } : {}),
                ...(entry.excerpt ? { excerpt: String(entry.excerpt).trim().slice(0, 240) } : {}),
              };
            }),
          ...(resolvedBridge.bridgeNote
            ? { bridgeNote: String(resolvedBridge.bridgeNote).trim().slice(0, 320) }
            : {}),
          generation:
            typeof resolvedBridge.generation === 'number' && resolvedBridge.generation >= 1
              ? Math.floor(resolvedBridge.generation)
              : 1,
          bridgedAtIso: String(resolvedBridge.bridgedAtIso || new Date().toISOString()),
        }
      : undefined;

  if (publicContinuumBridge) {
    projectedContent.continuumBridge = publicContinuumBridge;
  }

  const rawProv = baseSanitizedContent.sessionProvenance as Record<string, any> | undefined;
  if (rawProv && !rawProv.publicProofCode) {
    if (
      (Array.isArray(rawProv.boundAnchorLabels) && rawProv.boundAnchorLabels.length > 0) ||
      (Array.isArray(rawProv.boundSpecimenLabels) && rawProv.boundSpecimenLabels.length > 0)
    ) {
      withheldCount += 1;
      redactedCategories.add('workspace_provenance');
    }
  }

  const effectiveVisibility: PublicationVisibility =
    options.visibility || (zineAny.visibility as PublicationVisibility) || 'public';
  const slug = buildPublicSlug(
    String(zineAny.title || projectedContent.title || 'edition'),
    String(zineAny.id || 'pub'),
    typeof zineAny.slug === 'string' ? zineAny.slug : undefined
  );

  const sanitizePublicMediaUrl = (raw: unknown, allowVideoData = false): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    if (trimmed.startsWith('blob:') || /^javascript:/i.test(trimmed)) return undefined;
    if (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.startsWith('/assets/') ||
      trimmed.startsWith('/images/') ||
      /^\/api\/gemini\/zine-trailer\/[^/]+\/media/i.test(trimmed) ||
      trimmed.startsWith('data:image/') ||
      (allowVideoData && trimmed.startsWith('data:video/'))
    ) {
      return trimmed;
    }
    return undefined;
  };
  const rawBindings = zineAny.mediaBindings;
  const publicMediaBindings =
    rawBindings && typeof rawBindings === 'object'
      ? (() => {
          const coverPlateUrl = sanitizePublicMediaUrl(rawBindings.coverPlateUrl);
          const specimenStillUrl = sanitizePublicMediaUrl(rawBindings.specimenStillUrl);
          const trailerOrAudioUrl = sanitizePublicMediaUrl(rawBindings.trailerOrAudioUrl, true);
          const audioEmbedUrl =
            typeof rawBindings.audioEmbedUrl === 'string' &&
            /^https?:\/\//i.test(rawBindings.audioEmbedUrl.trim())
              ? rawBindings.audioEmbedUrl.trim()
              : undefined;
          const posterAspectRatio =
            typeof rawBindings.posterAspectRatio === 'string' &&
            rawBindings.posterAspectRatio.trim()
              ? rawBindings.posterAspectRatio.trim().slice(0, 32)
              : undefined;
          const livingCoverEnabled =
            typeof rawBindings.livingCoverEnabled === 'boolean'
              ? rawBindings.livingCoverEnabled
              : undefined;
          if (
            !coverPlateUrl &&
            !specimenStillUrl &&
            !trailerOrAudioUrl &&
            !audioEmbedUrl &&
            !posterAspectRatio &&
            livingCoverEnabled === undefined
          ) {
            return undefined;
          }
          return {
            ...(coverPlateUrl ? { coverPlateUrl } : {}),
            ...(specimenStillUrl ? { specimenStillUrl } : {}),
            ...(trailerOrAudioUrl ? { trailerOrAudioUrl } : {}),
            ...(audioEmbedUrl ? { audioEmbedUrl } : {}),
            ...(posterAspectRatio ? { posterAspectRatio } : {}),
            ...(livingCoverEnabled !== undefined ? { livingCoverEnabled } : {}),
          };
        })()
      : undefined;

  // Strict allowlist top-level ZineMetadata (owner UID/email/private workspace fields omitted)
  const projectedZine: ZineMetadata = {
    id: String(zineAny.id || `pub_${slug}`),
    slug,
    ...(Array.isArray(zineAny.slugAliases) && zineAny.slugAliases.length > 0
      ? { slugAliases: zineAny.slugAliases.map(String) }
      : {}),
    userId: 'public_edition',
    userHandle: String(zineAny.userHandle || 'curator'),
    title: String(zineAny.title || projectedContent.title || 'Untitled Edition'),
    ...(zineAny.subtitle ? { subtitle: String(zineAny.subtitle) } : {}),
    ...(zineAny.abstract ? { abstract: String(zineAny.abstract) } : {}),
    ...(zineAny.conceptualThesis ? { conceptualThesis: String(zineAny.conceptualThesis) } : {}),
    tone: String(zineAny.tone || 'Editorial'),
    timestamp: typeof zineAny.timestamp === 'number' ? zineAny.timestamp : Date.now(),
    likes: typeof zineAny.likes === 'number' ? zineAny.likes : 0,
    ...(zineAny.edition ? { edition: zineAny.edition } : {}),
    ...(zineAny.coverImageUrl ? { coverImageUrl: String(zineAny.coverImageUrl) } : {}),
    ...(publicMediaBindings ? { mediaBindings: publicMediaBindings } : {}),
    ...(Array.isArray(zineAny.disciplines) && !isEmbed
      ? { disciplines: zineAny.disciplines.map(String) }
      : {}),
    ...(publicExternalLinks && publicExternalLinks.length > 0
      ? { externalLinks: publicExternalLinks }
      : {}),
    ...(Array.isArray(zineAny.relatedPublicationIds) && !isEmbed
      ? { relatedPublicationIds: zineAny.relatedPublicationIds.map(String) }
      : {}),
    ...(typeof zineAny.revisionNumber === 'number'
      ? { revisionNumber: zineAny.revisionNumber }
      : {}),
    ...(zineAny.publicationDate ? { publicationDate: String(zineAny.publicationDate) } : {}),
    ...(zineAny.authorCredit ? { authorCredit: String(zineAny.authorCredit) } : {}),
    ...(Array.isArray(zineAny.tags) && !isEmbed
      ? { tags: zineAny.tags.map(String) }
      : {}),
    ...(projectedContent.editorialPresentation
      ? { editorialPresentation: projectedContent.editorialPresentation }
      : {}),
    ...(typeof projectedContent.shareSourceNotes === 'boolean'
      ? { shareSourceNotes: projectedContent.shareSourceNotes }
      : {}),
    ...(projectedContent.shareBrandingMode === 'calibration' ||
    projectedContent.shareBrandingMode === 'cover'
      ? { shareBrandingMode: projectedContent.shareBrandingMode }
      : {}),
    ...(zineAny.parentZineId
      ? { parentZineId: String(zineAny.parentZineId) }
      : publicContinuumBridge?.parentZineId
      ? { parentZineId: publicContinuumBridge.parentZineId }
      : {}),
    ...(zineAny.branchLabel
      ? { branchLabel: String(zineAny.branchLabel) }
      : publicContinuumBridge?.parentTitle
      ? { branchLabel: `Forked from ${publicContinuumBridge.parentTitle}` }
      : {}),
    ...(publicContinuumBridge ? { continuumBridge: publicContinuumBridge } : {}),
    visibility: effectiveVisibility,
    isPublic: effectiveVisibility === 'public' || effectiveVisibility === 'unlisted',
    content: projectedContent as ZineContent,
  };

  const apertureReport: PublicApertureReport = {
    mode: isEmbed ? 'embed' : 'public',
    publicPlatesCount: publicPages.length,
    disclosedSourcesCount: disclosedSources.length,
    withheldPrivateItemsCount: withheldCount,
    redactedCategories: Array.from(redactedCategories),
    disclosedSources,
    compiledAt: options.compiledAt || new Date().toISOString(),
  };

  return {
    zine: projectedZine,
    apertureReport,
  };
}

export function projectPublicApertureForEmbed(
  rawZine: ZineMetadata | Record<string, any>,
  options: { visibility?: PublicationVisibility; compiledAt?: string } = {}
): PublicApertureProjection {
  return projectPublicAperture(rawZine, {
    ...options,
    embed: true,
  });
}
