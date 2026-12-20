/**
 * MIMI STUDIO / PRODUCT ARCHITECTURE / COMMERCE INTELLIGENCE
 * The Edit: Central system for intentional data compilation, aesthetic curation,
 * product intelligence, and marketplace publishing.
 *
 * "The Edit isn't simply where Mimi writes about objects. It's where objects become structured, reusable intelligence."
 */

import { buildCanonicalUrn } from './canonicalEntityRef';

export type EditObjectKind =
  | 'product'
  | 'material'
  | 'reference'
  | 'treatment_recipe'
  | 'treatment_pack';
export type EditOwnershipStatus = 'owned' | 'desired' | 'reference' | 'unknown';
export type EditVerificationStatus = 'unverified' | 'partially_verified' | 'verified';

export type EditEmbedArchetype =
  | 'garment'
  | 'leather_goods'
  | 'jewellery'
  | 'fragrance'
  | 'material_swatch'
  | 'editorial_reference';

export interface EditEmbedSpecHighlight {
  label: string;
  value: string;
}

export interface EditEmbedArchetypeMeta {
  id: EditEmbedArchetype;
  label: string;
  shortLabel: string;
  presentedScope: string;
  embedFields: string;
  exampleTemplates: EditOutputFormat[];
}

export type EditCompilationIntent =
  | 'curated_marketplace'
  | 'product_comparison'
  | 'material_research'
  | 'editorial_monograph';

export type EditOutputFormat =
  | 'field_review'
  | 'capsule_lookbook'
  | 'comparison_matrix'
  | 'citation_slip'
  | 'material_study';

export interface EditEvidenceRecord {
  id: string;
  kind: 'verified_fact' | 'inferred_attribute' | 'subjective_commentary' | 'source_citation';
  claim: string;
  sourceCitation?: string;
  sourceUrl?: string;
  verifiedAt?: string;
}

export interface EditCommerceOffer {
  id: string;
  merchantName: string;
  merchantUrl: string;
  price?: number;
  currency?: string;
  availability: 'in_stock' | 'preorder' | 'archive_only' | 'sold_out' | 'unknown';
  affiliateDisclosure?: string;
  isVerifiedUrl: boolean;
  notes?: string;
}

export interface EditObject {
  id: string;
  kind: EditObjectKind;
  title: string;
  sourceIds: string[];
  collectionIds: string[];
  mediaIds: string[];
  mediaUrl?: string;
  category: string;
  brandOrMaker: string;
  materials?: string;
  dimensions?: string;
  color?: string;
  starTag?: string;
  attributes: Record<string, unknown>;
  semioticTags: string[];
  ownershipStatus: EditOwnershipStatus;
  evidenceIds: string[];
  evidenceRecords: EditEvidenceRecord[];
  commerceOfferIds: string[];
  commerceOffers: EditCommerceOffer[];
  verificationStatus: EditVerificationStatus;
  provenance: {
    originalUrl?: string;
    uploader: string;
    collection: string;
    captureDate: string;
    sourcePermissions: string;
    whySaved?: string;
    sourceEcosystemKind: 'wardrobe' | 'pocket' | 'ascension_pile' | 'cover_material' | 'zine' | 'touchpoint' | 'external';
  };
  embedArchetype?: EditEmbedArchetype;
  embedHighlights?: EditEmbedSpecHighlight[];
  /** Optional collectible instrument target for Darkroom treatment recipes or packs (versioned URN reference, never duplicating mutable recipe payloads). */
  actionTarget?: {
    targetKind: 'treatment_recipe' | 'treatment_pack';
    targetId: string;
    canonicalUrn: string;
    sourceEditionSlug?: string;
    memberRecipeUrns?: string[];
    previewBeforeUrl?: string;
    previewAfterUrl?: string;
  };
  notes?: string;
}

export function createCollectibleTreatmentEditObject(params: {
  id: string;
  targetKind: 'treatment_recipe' | 'treatment_pack';
  targetId: string;
  version?: number;
  title: string;
  maker: string;
  collectionName: string;
  sourceEditionSlug?: string;
  capabilityNote: string;
  editorialNote?: string;
  semioticTags?: string[];
  memberRecipeIds?: string[];
  previewBeforeUrl?: string;
  previewAfterUrl?: string;
}): EditObject {
  const canonicalUrn = buildCanonicalUrn({
    entityType: params.targetKind,
    entityId: params.targetId,
    version: params.version || 1,
  });
  const memberRecipeUrns = (params.memberRecipeIds || []).map((recipeId) =>
    buildCanonicalUrn({
      entityType: 'treatment_recipe',
      entityId: recipeId,
      version: 1,
    })
  );
  return {
    id: params.id,
    kind: params.targetKind,
    title: params.title,
    sourceIds: [params.targetId],
    collectionIds: [params.collectionName],
    mediaIds: [],
    mediaUrl: params.previewAfterUrl || params.previewBeforeUrl,
    category: params.targetKind === 'treatment_pack' ? 'Darkroom Treatment Pack' : 'Darkroom Treatment Recipe',
    brandOrMaker: params.maker,
    attributes: {
      canonicalUrn,
      capabilityNote: params.capabilityNote,
      ...(params.editorialNote ? { editorialNote: params.editorialNote } : {}),
    },
    semioticTags: params.semioticTags || [],
    ownershipStatus: 'reference',
    evidenceIds: [],
    evidenceRecords: [
      {
        id: `ev_${params.id}_cap`,
        kind: 'verified_fact',
        claim: params.capabilityNote,
      },
    ],
    commerceOfferIds: [],
    commerceOffers: [],
    verificationStatus: 'verified',
    provenance: {
      uploader: params.maker,
      collection: params.collectionName,
      captureDate: new Date().toISOString().slice(0, 10),
      sourcePermissions: 'Mimi collectible instrument reference (versioned URN)',
      sourceEcosystemKind: 'zine',
    },
    embedArchetype: 'editorial_reference',
    embedHighlights: [
      { label: 'Instrument', value: params.targetKind === 'treatment_pack' ? 'Treatment Pack' : 'Darkroom Recipe' },
      { label: 'Canonical URN', value: canonicalUrn },
    ],
    actionTarget: {
      targetKind: params.targetKind,
      targetId: params.targetId,
      canonicalUrn,
      sourceEditionSlug: params.sourceEditionSlug,
      ...(memberRecipeUrns.length > 0 ? { memberRecipeUrns } : {}),
      previewBeforeUrl: params.previewBeforeUrl,
      previewAfterUrl: params.previewAfterUrl,
    },
    notes: params.editorialNote,
  };
}

export interface EditCompilation {
  id: string;
  intent: EditCompilationIntent;
  title: string;
  subtitle: string;
  thesis: string;
  objectIds: string[];
  sourceCollectionIds: string[];
  relationshipIds: string[];
  commentaryIds: string[];
  outputFormat: EditOutputFormat;
  status: 'draft' | 'review' | 'published';
  createdAt: string;
  updatedAt: string;
  approvedForTasteGraph?: boolean;
}

export interface IntelligenceAuditFlag {
  id: string;
  objectId?: string;
  objectTitle?: string;
  severity: 'flag' | 'warning' | 'info';
  type: 'missing_commerce_link' | 'duplicate_object' | 'uncertain_verification' | 'missing_provenance';
  message: string;
  suggestion: string;
}

export interface TasteGraphObservation {
  id: string;
  objectId: string;
  objectTitle: string;
  semioticTag: string;
  confidence: number;
  observationNote: string;
  sourceEditId: string;
  requiresUserApproval: boolean;
}

export const EDIT_COMPILATION_INTENTS: Array<{
  id: EditCompilationIntent;
  label: string;
  description: string;
  primaryOutput: string;
  iconName: string;
}> = [
  {
    id: 'curated_marketplace',
    label: 'Curated Marketplace Collection',
    description: 'A thematic selection assembled from objects, visual references, and verified outbound merchant links. Each object retains its own dossier.',
    primaryOutput: 'Curated collection, shop links, editorial commentary',
    iconName: 'ShoppingBag',
  },
  {
    id: 'product_comparison',
    label: 'Product Comparison',
    description: 'Compare material quality, design characteristics, prices, alternatives, and verified evidence across objects.',
    primaryOutput: 'Product matrix, sourcing guide, comparative monograph',
    iconName: 'Layers',
  },
  {
    id: 'material_research',
    label: 'Material or Aesthetic Research',
    description: 'Explore the relationship between a material’s physical qualities, cultural associations, visual language, and potential uses.',
    primaryOutput: 'Material dossier, reference network, related product discoveries',
    iconName: 'Compass',
  },
  {
    id: 'editorial_monograph',
    label: 'Editorial Monograph',
    description: 'Structured philosophical and aesthetic thesis synthesizing historical provenance, semiotic motifs, and worn citations.',
    primaryOutput: 'Editorial monograph, citation slip, museum label',
    iconName: 'BookOpen',
  },
];

export const EDIT_OUTPUT_FORMATS: Array<{
  id: EditOutputFormat;
  label: string;
  description: string;
  recommendedFor: EditCompilationIntent[];
}> = [
  {
    id: 'field_review',
    label: 'Field-Tested Review',
    description: 'First-person tactile wear report with construction inspection, laundering logs, and wear counts.',
    recommendedFor: ['curated_marketplace', 'editorial_monograph'],
  },
  {
    id: 'capsule_lookbook',
    label: 'Capsule Lookbook',
    description: 'Atmospheric visual catalog pairing garments with architectural references and color-grade palettes.',
    recommendedFor: ['curated_marketplace', 'material_research'],
  },
  {
    id: 'comparison_matrix',
    label: 'Comparison Matrix',
    description: 'Side-by-side tabular comparison of fibers, GSM weight, maker provenance, cost-per-wear, and merchant sourcing.',
    recommendedFor: ['product_comparison'],
  },
  {
    id: 'citation_slip',
    label: 'Citation Slip',
    description: 'Formal museum-label provenance slip documenting acquisition date, uploader, archival tags, and ethical rights.',
    recommendedFor: ['editorial_monograph', 'material_research'],
  },
  {
    id: 'material_study',
    label: 'Material Study',
    description: 'Deep dive into textile composition, tactile hand-feel, structural drape, and historical lineage.',
    recommendedFor: ['material_research', 'product_comparison'],
  },
];

/**
 * Full range of presented item archetypes supported across The Edit & its embeddable cards.
 * Communicates what can be curated and surfaced in a Lookbook, Field Review, Matrix, or Citation Slip.
 */
export const EDIT_EMBED_ITEM_SPECTRUM: EditEmbedArchetypeMeta[] = [
  {
    id: 'garment',
    label: 'Architectural Garments',
    shortLabel: 'Garments',
    presentedScope: 'Tailoring, sculptural knitwear, and draped ready-to-wear',
    embedFields: 'Silhouette · Fiber composition · Season · Thimble vs. Owned wear ledger',
    exampleTemplates: ['capsule_lookbook', 'field_review', 'comparison_matrix'],
  },
  {
    id: 'leather_goods',
    label: 'Leather Goods & Footwear',
    shortLabel: 'Leather Goods',
    presentedScope: 'Sculptural clutches, structured bags, and architectural shoes',
    embedFields: 'Hide tannage · Hardware alloy · Dimensions · Visual vs. verified provenance',
    exampleTemplates: ['capsule_lookbook', 'citation_slip', 'comparison_matrix'],
  },
  {
    id: 'jewellery',
    label: 'Fine Jewellery & Hardware',
    shortLabel: 'Jewellery',
    presentedScope: 'Hand-forged metalwork, sculptural cuffs, and wearable objects',
    embedFields: 'Alloy purity · Stone cut · Gram weight · Studio edition & care patina',
    exampleTemplates: ['field_review', 'citation_slip', 'capsule_lookbook'],
  },
  {
    id: 'fragrance',
    label: 'Fragrance & Beauty Objects',
    shortLabel: 'Fragrance',
    presentedScope: 'Niche extrait flacons, apothecary vessels, and sensory studies',
    embedFields: 'Olfactory notes · Concentration & volume · Vessel material · Tactile impression',
    exampleTemplates: ['field_review', 'capsule_lookbook', 'citation_slip'],
  },
  {
    id: 'material_swatch',
    label: 'Materials & Tactile Swatches',
    shortLabel: 'Materials',
    presentedScope: 'Raw textiles, architectural stone, paper stock, and surface benchmarks',
    embedFields: 'Weave & finish · Quarry or mill origin · Non-commercial tactile anchor',
    exampleTemplates: ['material_study', 'citation_slip', 'comparison_matrix'],
  },
  {
    id: 'editorial_reference',
    label: 'Runway & Print References',
    shortLabel: 'Print & Runway',
    presentedScope: 'Archival runway plates, out-of-print monographs, and lookbook citations',
    embedFields: 'Publication lineage · Archive credit · Rights & citation slip metadata',
    exampleTemplates: ['citation_slip', 'material_study'],
  },
];

export const LEGACY_EDIT_SEED_IDS = new Set([
  'dossier_burgundy_bag',
  'dossier_boiled_wool_duster',
  'dossier_travertine_plinth',
  'dossier_glove_mule',
  'dossier_cyanotype_study',
]);

export function inferEditEmbedArchetype(obj: EditObject): EditEmbedArchetype {
  if (obj.embedArchetype) return obj.embedArchetype;
  const hay = `${obj.category} ${obj.title} ${obj.materials || ''}`.toLowerCase();
  if (/fragrance|parfum|extrait|scent|incense|beauty|apothecary|vessel|oil/.test(hay)) {
    return 'fragrance';
  }
  if (/jewel|sterling|silver|gold|cuff|ring|earring|pendant|quartz|brass|hardware/.test(hay)) {
    return 'jewellery';
  }
  if (/clutch|bag|tote|leather goods|footwear|boot|mule|shoe|loafer|pump|accessor/.test(hay)) {
    return 'leather_goods';
  }
  if (obj.kind === 'material' || /swatch|travertine|limestone|organza|material study|textile|stone|paper/.test(hay)) {
    return 'material_swatch';
  }
  if (obj.kind === 'reference' || /monograph|runway|print|zine|archive|cyanotype|plate|book|editorial/.test(hay)) {
    return 'editorial_reference';
  }
  return 'garment';
}

/**
 * Fashion-forward canonical Object Dossiers spanning the full range of embeddable item archetypes:
 * Architectural Garment (Drape), Tailoring Outerwear, Sculptural Leather Goods, Fine Jewellery,
 * Niche Fragrance Vessel, and Non-Commercial Material & Textile Swatch Reference.
 */
export function buildCanonicalEditObjects(): EditObject[] {
  return [
    {
      id: 'dossier_edit_stagni_bodice',
      kind: 'product',
      embedArchetype: 'garment',
      title: 'Corsetry-Inspired Raw Silk Bodice',
      sourceIds: ['mimi_seed_stagni'],
      collectionIds: ['col_live_wardrobe', 'col_edit_showcase'],
      mediaIds: ['media_edit_stagni_bodice'],
      mediaUrl: '/assets/aistudio/PRE-ORDER_Raw_Silk_Draped_Bodice_-_Cloud_Cream__front__c4367349.jpeg',
      category: 'Garment · Draped Tops',
      brandOrMaker: 'ST. AGNI',
      materials: 'Tussah silk blend (exact composition pending garment-label verification)',
      dimensions: 'Architectural draped waist, concealed side closure',
      color: 'Cloud Cream',
      starTag: '*raw-silk-bodice',
      attributes: {
        season: 'SS',
        silhouette: 'Corsetry-inspired draped bodice with structured tension',
        statusNote: 'Thimble sourcing reference — pre-order candidate',
      },
      embedHighlights: [
        { label: 'Silhouette', value: 'Corsetry-inspired draped bodice' },
        { label: 'Fiber', value: 'Tussah silk blend (verify label)' },
        { label: 'Season & Custody', value: 'SS · Thimble Sourcing Reference' },
      ],
      semioticTags: ['*raw-silk', '*cloud-cream', '*corsetry-drape', '*sculptural-top'],
      ownershipStatus: 'desired',
      evidenceIds: ['ev_edit_stagni_01', 'ev_edit_stagni_02'],
      evidenceRecords: [
        {
          id: 'ev_edit_stagni_01',
          kind: 'inferred_attribute',
          claim: 'Listing specifies tussah silk blend with structural bodice pleating; exact percentage awaits physical care-tag verification.',
          sourceCitation: 'ST. AGNI Pre-Order Sourcing Sheet',
          verifiedAt: '2026-10-12T10:00:00Z',
        },
        {
          id: 'ev_edit_stagni_02',
          kind: 'subjective_commentary',
          claim: 'Balances raw slubbed silk hand-feel against crisp corsetry seams—anchors tonal ivory looks without evening-wear rigidity.',
          sourceCitation: 'Mimi Curatorial Desk',
        },
      ],
      commerceOfferIds: ['offer_edit_stagni_01'],
      commerceOffers: [
        {
          id: 'offer_edit_stagni_01',
          merchantName: 'ST. AGNI Studio',
          merchantUrl: 'https://www.st-agni.com',
          currency: 'USD',
          availability: 'preorder',
          affiliateDisclosure: 'Independent Thimble sourcing reference · Non-sponsored.',
          isVerifiedUrl: true,
          notes: 'Pre-order release; price and fiber verification recorded upon acquisition.',
        },
      ],
      verificationStatus: 'partially_verified',
      provenance: {
        originalUrl: 'https://www.st-agni.com',
        uploader: 'Curator Desk',
        collection: 'Wardrobe & Thimble · Ready-to-Wear',
        captureDate: '2026-10-12',
        sourcePermissions: 'Editorial & curatorial embed reference',
        whySaved: 'Primary draped garment anchor demonstrating how Thimble pre-order pieces present honestly in embeds.',
        sourceEcosystemKind: 'wardrobe',
      },
      notes: 'Demonstrates apparel & pre-order sourcing dossiers without fabricated wear history or unverified pricing.',
    },
    {
      id: 'dossier_edit_ichi_blazer',
      kind: 'product',
      embedArchetype: 'garment',
      title: 'Asymmetric-Closure Stand-Collar Blazer',
      sourceIds: ['mimi_seed_ichi'],
      collectionIds: ['col_live_wardrobe', 'col_edit_showcase'],
      mediaIds: ['media_edit_ichi_blazer'],
      mediaUrl: '/assets/aistudio/ICHI_Asymmetrical_Blazer_in_Black_at_Nordstrom__Size_36_8f7f770e.jpeg',
      category: 'Garment · Architectural Tailoring',
      brandOrMaker: 'ICHI',
      materials: 'Undocumented — awaiting physical care-label inspection',
      dimensions: 'Structured shoulder, off-center button placket, high stand collar',
      color: 'Obsidian Black',
      starTag: '*asymmetric-blazer',
      attributes: {
        season: 'All-Season',
        silhouette: 'Asymmetric wrap closure with architectural stand collar',
        tailoringNote: 'Clean waist shaping without conventional notch lapels',
      },
      embedHighlights: [
        { label: 'Silhouette', value: 'Asymmetric closure · stand collar' },
        { label: 'Fiber', value: 'Undocumented (verify care label)' },
        { label: 'Custody', value: 'Thimble · Tailoring Reference' },
      ],
      semioticTags: ['*asymmetric-tailoring', '*stand-collar', '*obsidian-black', '*minimalist-blazer'],
      ownershipStatus: 'desired',
      evidenceIds: ['ev_edit_ichi_01', 'ev_edit_ichi_02'],
      evidenceRecords: [
        {
          id: 'ev_edit_ichi_01',
          kind: 'source_citation',
          claim: 'Catalogued from front and back garment photographs; fiber composition deliberately kept undocumented until label verification.',
          sourceCitation: 'Mimi Wardrobe Curatorial Seed #005',
          verifiedAt: '2026-10-14T11:30:00Z',
        },
        {
          id: 'ev_edit_ichi_02',
          kind: 'subjective_commentary',
          claim: 'Diagonal front closure interrupts standard suiting symmetry and pairs effortlessly over raw silk or sculptural ivory knits.',
          sourceCitation: 'Mimi Curatorial Desk',
        },
      ],
      commerceOfferIds: ['offer_edit_ichi_01'],
      commerceOffers: [
        {
          id: 'offer_edit_ichi_01',
          merchantName: 'Nordstrom Archive Listing',
          merchantUrl: 'https://www.nordstrom.com',
          currency: 'USD',
          availability: 'archive_only',
          affiliateDisclosure: 'Independent sourcing citation · Non-sponsored.',
          isVerifiedUrl: true,
          notes: 'Size 36 archival retail listing reference.',
        },
      ],
      verificationStatus: 'partially_verified',
      provenance: {
        originalUrl: 'https://www.nordstrom.com',
        uploader: 'Curator Desk',
        collection: 'Wardrobe & Thimble · Outerwear',
        captureDate: '2026-10-14',
        sourcePermissions: 'Editorial & curatorial embed reference',
        whySaved: 'Sharp obsidian tailoring foil to cloud-cream silk and brushed silver hardware.',
        sourceEcosystemKind: 'wardrobe',
      },
      notes: 'Demonstrates tailoring silhouette embeds with transparent unknown-fiber epistemic boundaries.',
    },
    {
      id: 'dossier_edit_oxblood_clutch',
      kind: 'reference',
      embedArchetype: 'leather_goods',
      title: 'Faceted Glazed Calfskin Frame Clutch',
      sourceIds: ['source_pocket_clutch_01'],
      collectionIds: ['col_pocket_specimens', 'col_edit_showcase'],
      mediaIds: ['media_edit_oxblood_clutch'],
      mediaUrl: '/assets/edit/edit_oxblood_frame_clutch_1795894205765.jpg',
      category: 'Leather Goods · Sculptural Clutch',
      brandOrMaker: 'Archival Leather Study',
      materials: 'Glazed vegetable-tanned calfskin, brushed aged brass frame',
      dimensions: '24 cm × 14.5 cm × 7.5 cm',
      color: 'Deep Oxblood #4A1521',
      starTag: '*oxblood-frame-clutch',
      attributes: {
        hardware: 'Brushed aged brass dual-block clasp',
        structure: 'Faceted rigid origami-gusset body',
        finish: 'Semi-gloss glazed aniline leather',
      },
      embedHighlights: [
        { label: 'Hide & Finish', value: 'Glazed vegetable-tanned calfskin' },
        { label: 'Hardware', value: 'Brushed aged brass frame clasp' },
        { label: 'Dimensions', value: '24 × 14.5 × 7.5 cm · Reference' },
      ],
      semioticTags: ['*oxblood-leather', '*faceted-clutch', '*aged-brass', '*sculptural-accessory'],
      ownershipStatus: 'reference',
      evidenceIds: ['ev_edit_clutch_01', 'ev_edit_clutch_02'],
      evidenceRecords: [
        {
          id: 'ev_edit_clutch_01',
          kind: 'inferred_attribute',
          claim: 'Faceted seam architecture holds rigid geometric volume without external logos or decorative stitching.',
          sourceCitation: 'Pocket Visual Reference Inspection',
          verifiedAt: '2026-10-18T10:00:00Z',
        },
        {
          id: 'ev_edit_clutch_02',
          kind: 'subjective_commentary',
          claim: 'Provides the sole deep chromatic punctuation—blackened oxblood—against an otherwise monochrome ivory, charcoal, and stone palette.',
          sourceCitation: 'Mimi Curatorial Desk',
        },
      ],
      commerceOfferIds: [],
      commerceOffers: [],
      verificationStatus: 'unverified',
      provenance: {
        uploader: 'Curator Desk',
        collection: 'Pocket Specimens · Leather Goods',
        captureDate: '2026-10-18',
        sourcePermissions: 'Editorial & analytical reference specimen',
        whySaved: 'Demonstrates how unacquired visual leather-goods references embed alongside shoppable garments.',
        sourceEcosystemKind: 'pocket',
      },
      notes: 'Visual leather-goods reference; clearly disclosed as non-commercial reference inside embeds.',
    },
    {
      id: 'dossier_edit_sterling_cuff',
      kind: 'product',
      embedArchetype: 'jewellery',
      title: 'Hammered Sterling & Smoked Quartz Cuff',
      sourceIds: ['source_jewellery_kobo_01'],
      collectionIds: ['col_edit_showcase', 'col_live_wardrobe'],
      mediaIds: ['media_edit_sterling_cuff'],
      mediaUrl: '/assets/edit/edit_sterling_cuff_1795894206627.jpg',
      category: 'Fine Jewellery · Wearable Object',
      brandOrMaker: 'Studio Kōbō',
      materials: '925 hand-forged sterling silver, translucent smoked quartz cabochon',
      dimensions: '42 mm cuff width · 86 g weight · open architectural shank',
      color: 'Oxidized Sterling / Smoked Quartz',
      starTag: '*sterling-quartz-cuff',
      attributes: {
        alloy: '925 Solid Sterling Silver (unplated)',
        stone: 'Hand-bezeled smoked quartz cabochon',
        wearCount: 19,
        purchasePrice: 640,
        condition: 'Patina / Worn-In',
      },
      embedHighlights: [
        { label: 'Alloy & Stone', value: '925 hammered sterling · smoked quartz' },
        { label: 'Scale', value: '42 mm band · 86 g solid forged' },
        { label: 'Wear Record', value: 'Owned · 19 wears logged' },
      ],
      semioticTags: ['*hammered-sterling', '*smoked-quartz', '*sculptural-cuff', '*wearable-metalwork'],
      ownershipStatus: 'owned',
      evidenceIds: ['ev_edit_cuff_01', 'ev_edit_cuff_02'],
      evidenceRecords: [
        {
          id: 'ev_edit_cuff_01',
          kind: 'verified_fact',
          claim: 'Hand-forged 925 sterling silver develops darkened crevices along hammer marks after 19 wears while high ridges buff bright.',
          sourceCitation: 'Mimi Object Ledger · 19 Wears Logged',
          verifiedAt: '2026-10-20T15:00:00Z',
        },
        {
          id: 'ev_edit_cuff_02',
          kind: 'subjective_commentary',
          claim: 'Acts as sculptural punctuation pushed over a matte black blazer sleeve or bare wrist.',
          sourceCitation: 'Firsthand Curatorial Field Note',
        },
      ],
      commerceOfferIds: ['offer_edit_cuff_01'],
      commerceOffers: [
        {
          id: 'offer_edit_cuff_01',
          merchantName: 'Studio Kōbō Editions',
          merchantUrl: 'https://studiokobo.example.com/objects/sterling-smoked-quartz-cuff',
          price: 640,
          currency: 'USD',
          availability: 'preorder',
          affiliateDisclosure: 'Independent owned object · Non-sponsored review.',
          isVerifiedUrl: true,
          notes: 'Cast and hand-hammered to order in small seasonal runs.',
        },
      ],
      verificationStatus: 'verified',
      provenance: {
        originalUrl: 'https://studiokobo.example.com/objects/sterling-smoked-quartz-cuff',
        uploader: 'Wardrobe Owner',
        collection: 'Objects & Fine Jewellery',
        captureDate: '2026-10-20',
        sourcePermissions: 'Author verified · Full embed & press card rights',
        whySaved: 'Demonstrates how fine jewellery and metalwork embed with alloy, gram weight, and patina notes.',
        sourceEcosystemKind: 'wardrobe',
      },
      notes: 'Demonstrates wearable metalwork / fine jewellery embeds with verified wear economics.',
    },
    {
      id: 'dossier_edit_fragrance_vessel',
      kind: 'product',
      embedArchetype: 'fragrance',
      title: 'No. 04 Orris, Hinoki & Mineral Ash Extrait',
      sourceIds: ['source_apothecary_silice_04'],
      collectionIds: ['col_edit_showcase', 'col_pocket_specimens'],
      mediaIds: ['media_edit_fragrance_vessel'],
      mediaUrl: '/assets/edit/edit_fragrance_vessel_1795894207665.jpg',
      category: 'Fragrance · Olfactory Vessel',
      brandOrMaker: 'Maison Silice',
      materials: '32% Extrait de Parfum · Smoked charcoal glass flacon, carved basalt cap',
      dimensions: '50 ml · 11.2 cm height · Uncoated cotton rag label',
      color: 'Smoked Charcoal / Raw Basalt',
      starTag: '*orris-hinoki-extrait',
      attributes: {
        olfactoryNotes: 'Florentine orris butter, pale hinoki cedar, cold wet limestone, white vetiver',
        concentration: '32% Extrait de Parfum (50 ml)',
        vessel: 'Hand-blown smoked glass with solid volcanic basalt cap',
        purchasePrice: 285,
      },
      embedHighlights: [
        { label: 'Olfactory Notes', value: 'Orris root · hinoki · cold limestone' },
        { label: 'Concentration', value: '32% Extrait · 50 ml flacon' },
        { label: 'Vessel', value: 'Smoked glass & carved basalt cap' },
      ],
      semioticTags: ['*orris-root', '*hinoki-wood', '*mineral-scent', '*architectural-flacon'],
      ownershipStatus: 'owned',
      evidenceIds: ['ev_edit_fragrance_01', 'ev_edit_fragrance_02'],
      evidenceRecords: [
        {
          id: 'ev_edit_fragrance_01',
          kind: 'verified_fact',
          claim: '32% extrait concentration holds close to wool lapels for 10+ hours with a dry, powdery mineral dry-down.',
          sourceCitation: 'Personal Olfactory Field Log',
          verifiedAt: '2026-10-22T09:00:00Z',
        },
        {
          id: 'ev_edit_fragrance_02',
          kind: 'subjective_commentary',
          claim: 'Extends a fashion Edit beyond visual silhouette into atmosphere—the smoked glass and raw basalt mirror architectural tailoring.',
          sourceCitation: 'Mimi Curatorial Desk',
        },
      ],
      commerceOfferIds: ['offer_edit_fragrance_01'],
      commerceOffers: [
        {
          id: 'offer_edit_fragrance_01',
          merchantName: 'Maison Silice Apothecary',
          merchantUrl: 'https://maisonsilice.example.com/editions/no-04-orris-hinoki',
          price: 285,
          currency: 'USD',
          availability: 'in_stock',
          affiliateDisclosure: 'Independent purchase · No affiliate commission.',
          isVerifiedUrl: true,
          notes: 'Refillable flacon; numbered cotton rag label.',
        },
      ],
      verificationStatus: 'verified',
      provenance: {
        originalUrl: 'https://maisonsilice.example.com/editions/no-04-orris-hinoki',
        uploader: 'Curator Desk',
        collection: 'Beauty & Olfactory Objects',
        captureDate: '2026-10-22',
        sourcePermissions: 'Author verified · Full embed & press card rights',
        whySaved: 'Demonstrates how niche fragrance & beauty vessels embed with olfactory pyramids and vessel specs.',
        sourceEcosystemKind: 'pocket',
      },
      notes: 'Demonstrates sensory/apothecary embeds alongside garments and jewellery.',
    },
    {
      id: 'dossier_edit_material_swatch',
      kind: 'material',
      embedArchetype: 'material_swatch',
      title: 'Raw Silk Organza, Double-Faced Wool & Honed Travertine',
      sourceIds: ['source_material_triad_01'],
      collectionIds: ['col_ascension_pile', 'col_cover_materials', 'col_edit_showcase'],
      mediaIds: ['media_edit_material_swatch'],
      mediaUrl: '/assets/edit/edit_material_swatch_1795894208025.jpg',
      category: 'Material Study · Textile & Stone',
      brandOrMaker: 'Mimi Material Archive',
      materials: 'Unbleached raw silk organza, dense double-faced wool, unfilled honed Roman travertine',
      dimensions: 'Tactile Surface Triad · Non-Commercial Benchmark',
      color: 'Raw Ivory / Matte Obsidian / Mineral Chalk',
      starTag: '*silk-wool-travertine',
      attributes: {
        surfaceDialogue: 'Translucent crisp organza against opaque matte wool over porous stone',
        quarryAndMill: 'Tivoli honed limestone benchmark · archival textile swatches',
        commercialStatus: 'Non-commercial curatorial anchor',
      },
      embedHighlights: [
        { label: 'Textile Pair', value: 'Raw silk organza · double-faced wool' },
        { label: 'Surface Base', value: 'Unfilled honed Roman travertine' },
        { label: 'Embed Role', value: 'Non-commercial tactile reference' },
      ],
      semioticTags: ['*silk-organza', '*double-faced-wool', '*honed-travertine', '*tactile-triad'],
      ownershipStatus: 'reference',
      evidenceIds: ['ev_edit_material_01', 'ev_edit_material_02'],
      evidenceRecords: [
        {
          id: 'ev_edit_material_01',
          kind: 'source_citation',
          claim: 'Physical studio flat-lay pairing sheer unbleached silk organza and matte black wool directly on unfilled porous travertine.',
          sourceCitation: 'Mimi Ascension Material Index',
          verifiedAt: '2026-10-24T12:00:00Z',
        },
        {
          id: 'ev_edit_material_02',
          kind: 'subjective_commentary',
          claim: 'Establishes the chromatic and tactile thesis of the entire Edit—showing how non-shoppable material plates elevate commerce embeds into editorial monographs.',
          sourceCitation: 'Mimi Curatorial Desk',
        },
      ],
      commerceOfferIds: [],
      commerceOffers: [],
      verificationStatus: 'verified',
      provenance: {
        uploader: 'Curator Desk',
        collection: 'Ascension Pile · Material & Print Studies',
        captureDate: '2026-10-24',
        sourcePermissions: 'Original studio material study · Full editorial rights',
        whySaved: 'Demonstrates non-commercial material swatches & mood-plates embedded directly inside The Edit.',
        sourceEcosystemKind: 'ascension_pile',
      },
      notes: 'Demonstrates how textile swatches, stone samples, and editorial mood plates embed without requiring a merchant URL.',
    },
  ];
}

/**
 * Non-destructively replaces untouched legacy Unsplash Edit defaults with the refined
 * fashion-forward curatorial collection, preserving all user-authored or Wardrobe-bridged dossiers.
 */
export function migrateLegacyEditObjects(existing: EditObject[]): {
  items: EditObject[];
  changed: boolean;
} {
  if (!Array.isArray(existing) || existing.length === 0) {
    return { items: existing, changed: false };
  }
  const hasLegacyIds = existing.some((obj) => LEGACY_EDIT_SEED_IDS.has(obj.id));
  if (!hasLegacyIds) {
    return { items: existing, changed: false };
  }

  const canonical = buildCanonicalEditObjects();
  const canonicalIds = new Set(canonical.map((c) => c.id));
  const preservedUserItems = existing.filter(
    (obj) => !LEGACY_EDIT_SEED_IDS.has(obj.id) && !canonicalIds.has(obj.id)
  );
  return {
    items: [...canonical, ...preservedUserItems],
    changed: true,
  };
}

/**
 * Updates an untouched legacy seed compilation if it still points to deprecated Unsplash dossier IDs.
 */
export function migrateLegacyEditCompilation(
  compilation: EditCompilation,
  availableObjects: EditObject[]
): EditCompilation {
  const pointsToLegacy = compilation.objectIds.some((id) => LEGACY_EDIT_SEED_IDS.has(id));
  if (!pointsToLegacy) return compilation;

  const isLegacySeedTitle =
    compilation.id === 'compilation_seed_001' &&
    compilation.title === 'The Austere Capsule & Architectural Monograph';

  const canonical = buildCanonicalEditObjects();
  const preservedObjectIds = compilation.objectIds.filter((id) => !LEGACY_EDIT_SEED_IDS.has(id));
  const nextObjectIds = Array.from(
    new Set([
      ...canonical.map((o) => o.id),
      ...preservedObjectIds.filter((id) => availableObjects.some((o) => o.id === id)),
    ])
  );

  if (isLegacySeedTitle) {
    return {
      ...buildDefaultCompilation(canonical),
      objectIds: nextObjectIds,
      createdAt: compilation.createdAt,
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    ...compilation,
    objectIds: nextObjectIds,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Audit compilation for missing merchant links, duplicates, and uncertain verifications
 */
export function auditEditCompilation(
  compilation: EditCompilation,
  objects: EditObject[]
): IntelligenceAuditFlag[] {
  const flags: IntelligenceAuditFlag[] = [];
  const selectedObjects = objects.filter((o) => compilation.objectIds.includes(o.id));

  // 1. Missing commerce link check
  for (const obj of selectedObjects) {
    if (obj.kind === 'product' || obj.ownershipStatus === 'desired') {
      const hasOffer = obj.commerceOffers && obj.commerceOffers.length > 0;
      const hasVerifiedOffer = hasOffer && obj.commerceOffers.some((o) => o.isVerifiedUrl && Boolean(o.merchantUrl));

      if (!hasOffer) {
        flags.push({
          id: `audit_missing_link_${obj.id}`,
          objectId: obj.id,
          objectTitle: obj.title,
          severity: 'warning',
          type: 'missing_commerce_link',
          message: `Product or desired item "${obj.title}" has no outbound merchant offer.`,
          suggestion: 'Add an outbound merchant URL, price, and affiliate disclosure to make it shoppable.',
        });
      } else if (!hasVerifiedOffer) {
        flags.push({
          id: `audit_unverified_link_${obj.id}`,
          objectId: obj.id,
          objectTitle: obj.title,
          severity: 'flag',
          type: 'missing_commerce_link',
          message: `Merchant offer for "${obj.title}" requires URL verification.`,
          suggestion: 'Verify the merchant destination and confirm stock availability status.',
        });
      }
    }

    // 2. Uncertain verification status check
    if (obj.verificationStatus === 'unverified') {
      flags.push({
        id: `audit_unverified_${obj.id}`,
        objectId: obj.id,
        objectTitle: obj.title,
        severity: 'info',
        type: 'uncertain_verification',
        message: `"${obj.title}" is marked as Unverified reference.`,
        suggestion: 'Ensure provenance citations are documented so readers know this is inspirational, not a verified claim.',
      });
    }

    // 3. Provenance check
    if (!obj.provenance.whySaved || !obj.provenance.collection) {
      flags.push({
        id: `audit_provenance_${obj.id}`,
        objectId: obj.id,
        objectTitle: obj.title,
        severity: 'info',
        type: 'missing_provenance',
        message: `Provenance record for "${obj.title}" is missing context.`,
        suggestion: 'Specify why this item was accessioned and its collection origin.',
      });
    }
  }

  // 4. Duplicate object check
  const seenTitles = new Map<string, string>();
  for (const obj of selectedObjects) {
    const normalized = obj.title.toLowerCase().trim();
    if (seenTitles.has(normalized)) {
      flags.push({
        id: `audit_dup_${obj.id}`,
        objectId: obj.id,
        objectTitle: obj.title,
        severity: 'warning',
        type: 'duplicate_object',
        message: `Possible duplicate object identified: "${obj.title}".`,
        suggestion: 'Review duplicate entries and merge evidence into a single canonical dossier.',
      });
    } else {
      seenTitles.set(normalized, obj.id);
    }
  }

  return flags;
}

/**
 * Extract candidate aesthetic observations to write back to Mimi's Taste Graph.
 * None of these updates should silently change a user's personal Taste Profile without explicit approval.
 */
export function extractTasteGraphObservations(
  compilation: EditCompilation,
  objects: EditObject[]
): TasteGraphObservation[] {
  const selectedObjects = objects.filter((o) => compilation.objectIds.includes(o.id));
  const observations: TasteGraphObservation[] = [];

  for (const obj of selectedObjects) {
    for (const tag of obj.semioticTags) {
      observations.push({
        id: `taste_obs_${compilation.id}_${obj.id}_${tag.replace(/[^a-z0-9]+/gi, '_')}`,
        objectId: obj.id,
        objectTitle: obj.title,
        semioticTag: tag,
        confidence: obj.verificationStatus === 'verified' ? 0.95 : 0.72,
        observationNote: `Aesthetic relation identified in "${compilation.title}" (${compilation.intent}): ${obj.title} correlates with ${tag}.`,
        sourceEditId: compilation.id,
        requiresUserApproval: true,
      });
    }
  }

  return observations;
}

/**
 * Initial compilation record — showcases all 6 fashion-forward embeddable archetypes
 */
export function buildDefaultCompilation(objects: EditObject[]): EditCompilation {
  return {
    id: 'compilation_seed_001',
    intent: 'curated_marketplace',
    title: 'Sculptural Restraint: Silhouette, Object & Surface',
    subtitle: 'A cross-disciplinary Edit spanning draped silk, asymmetric tailoring, leather goods, metalwork, scent, and tactile stone',
    thesis: 'When architectural tailoring, hand-forged sterling, smoked-glass scent, and raw material swatches share a single editorial plane, an Edit transcends a shopping list and becomes a complete material world.',
    objectIds: objects.slice(0, 6).map((o) => o.id),
    sourceCollectionIds: ['col_live_wardrobe', 'col_pocket_specimens', 'col_ascension_pile'],
    relationshipIds: ['rel_silk_obsidian', 'rel_sterling_basalt'],
    commentaryIds: ['comm_sculptural_01', 'comm_sculptural_02'],
    outputFormat: 'capsule_lookbook',
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    approvedForTasteGraph: false,
  };
}
