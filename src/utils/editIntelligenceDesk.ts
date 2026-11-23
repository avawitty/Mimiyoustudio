/**
 * MIMI STUDIO / PRODUCT ARCHITECTURE / COMMERCE INTELLIGENCE
 * The Edit: Central system for intentional data compilation, aesthetic curation,
 * product intelligence, and marketplace publishing.
 *
 * "The Edit isn't simply where Mimi writes about objects. It's where objects become structured, reusable intelligence."
 */

export type EditObjectKind = 'product' | 'material' | 'reference';
export type EditOwnershipStatus = 'owned' | 'desired' | 'reference' | 'unknown';
export type EditVerificationStatus = 'unverified' | 'partially_verified' | 'verified';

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
    sourceEcosystemKind: 'wardrobe' | 'pocket' | 'ascension_pile' | 'cover_material' | 'zine' | 'external';
  };
  notes?: string;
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
 * Seed canonical Object Dossiers representing real objects from Mimi's ecosystem
 */
export function buildCanonicalEditObjects(): EditObject[] {
  return [
    {
      id: 'dossier_burgundy_bag',
      kind: 'reference',
      title: 'Burgundy Leather Bag',
      sourceIds: ['source_pocket_ref_01'],
      collectionIds: ['col_pocket_specimens'],
      mediaIds: ['media_burgundy_bag'],
      mediaUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
      category: 'Accessories',
      brandOrMaker: 'Maker Unverified',
      materials: 'Leather, visually inferred',
      dimensions: 'Approx 28cm × 18cm × 8cm',
      color: 'Oxblood / Burgundy #4A1521',
      starTag: '*burgundy-leather-bag',
      attributes: {
        aesthetic: 'Oxblood / Structured / Archival',
        hardware: 'Brushed Brass, inferred',
        structure: 'Rigid Frame Box',
      },
      semioticTags: ['*burgundy-leather', '*archival-silhouette', '*cordovan-undertone', '*structured-box'],
      ownershipStatus: 'reference',
      evidenceIds: ['ev_bag_01', 'ev_bag_02'],
      evidenceRecords: [
        {
          id: 'ev_bag_01',
          kind: 'inferred_attribute',
          claim: 'Visually inferred full-grain vegetable tanned cowhide with glazed lacquer finish.',
          sourceCitation: 'Visual specimen inspection in Pocket',
          verifiedAt: '2026-03-20T10:00:00Z',
        },
        {
          id: 'ev_bag_02',
          kind: 'source_citation',
          claim: 'Saved as inspirational accessory reference for oxblood color-story and brutalist brass corners.',
          sourceCitation: 'Pocket Capture Specimen #84',
        },
      ],
      commerceOfferIds: [],
      commerceOffers: [],
      verificationStatus: 'unverified',
      provenance: {
        originalUrl: 'https://archive.example.org/specimens/burgundy-bag-1974',
        uploader: 'Curator Desk',
        collection: 'Pocket Specimens · Accessories',
        captureDate: '2026-03-20',
        sourcePermissions: 'Editorial & Analytical reference only',
        whySaved: 'Reference for deep oxblood leather patina and rigid geometric corners.',
        sourceEcosystemKind: 'pocket',
      },
      notes: 'Illustrative object record, not yet an identified or verified commercial product.',
    },
    {
      id: 'dossier_boiled_wool_duster',
      kind: 'product',
      title: 'Raw Edge Duster Coat',
      sourceIds: ['source_wardrobe_01'],
      collectionIds: ['col_live_wardrobe'],
      mediaIds: ['media_wool_duster'],
      mediaUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=800&q=80',
      category: 'Outerwear',
      brandOrMaker: 'Atelier Scarpa',
      materials: '100% Italian Virgin Boiled Wool',
      dimensions: 'Length 118cm, Drop Shoulder',
      color: 'Charcoal Melange #2D2D2E',
      starTag: '*boiled-wool-duster',
      attributes: {
        weight: '420 GSM',
        season: 'Autumn / Winter',
        closure: 'Raw horn buttons',
        hemline: 'Raw selvage unhemmed edge',
      },
      semioticTags: ['*boiled-wool', '*raw-selvage', '*austere-minimalism', '*unlined-drape'],
      ownershipStatus: 'owned',
      evidenceIds: ['ev_duster_01', 'ev_duster_02', 'ev_duster_03'],
      evidenceRecords: [
        {
          id: 'ev_duster_01',
          kind: 'verified_fact',
          claim: '100% Virgin Boiled Wool authenticated via physical garment wash tag & invoice.',
          sourceCitation: 'Atelier Scarpa Autumn Order #4912',
          verifiedAt: '2025-11-14T14:30:00Z',
        },
        {
          id: 'ev_duster_02',
          kind: 'verified_fact',
          claim: 'Field tested across 16 wear cycles. Unlined drape resists pilling in damp climates.',
          sourceCitation: 'Mimi Wardrobe Wear Ledger (16 wears recorded)',
          verifiedAt: '2026-02-18T09:15:00Z',
        },
        {
          id: 'ev_duster_03',
          kind: 'subjective_commentary',
          claim: 'Provides strict architectural silhouette without shoulder padding; softens organically over time.',
          sourceCitation: 'Curator tactile evaluation',
        },
      ],
      commerceOfferIds: ['offer_duster_01'],
      commerceOffers: [
        {
          id: 'offer_duster_01',
          merchantName: 'Atelier Scarpa Direct',
          merchantUrl: 'https://atelierscarpa.example.com/editions/raw-edge-duster',
          price: 688,
          currency: 'USD',
          availability: 'in_stock',
          affiliateDisclosure: 'Independent purchase. No commission or affiliate fee.',
          isVerifiedUrl: true,
          notes: 'Hand-cut in limited batches in Biella, Italy.',
        },
      ],
      verificationStatus: 'verified',
      provenance: {
        originalUrl: 'https://atelierscarpa.example.com/editions/raw-edge-duster',
        uploader: 'Wardrobe Owner',
        collection: 'Live Wardrobe · Outerwear',
        captureDate: '2025-11-14',
        sourcePermissions: 'Author verified, full publish & transform rights granted',
        whySaved: 'Anchor outerwear piece for transitional cooler weather.',
        sourceEcosystemKind: 'wardrobe',
      },
      notes: 'Fully verified garment record with verified outbound merchant link and wear history.',
    },
    {
      id: 'dossier_travertine_plinth',
      kind: 'material',
      title: 'Honed Roman Travertine Plinth',
      sourceIds: ['source_ascension_pile_01'],
      collectionIds: ['col_ascension_pile'],
      mediaIds: ['media_travertine_plinth'],
      mediaUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80',
      category: 'Architectural Material',
      brandOrMaker: 'Fondazione Querini Stampalia / Carlo Scarpa',
      materials: 'Honed Roman Travertine Limestone with unfilled porous veins',
      dimensions: 'Variable slab / Plinth module',
      color: 'Warm Mineral Chalk #DCD5C9',
      starTag: '*honed-travertine',
      attributes: {
        finish: 'Honed matte, unsealed open pores',
        origin: 'Tivoli Quarry, Lazio, Italy',
        waterReaction: 'Darkens deeply when damp, returns to chalk matte dry',
      },
      semioticTags: ['*travertine-limestone', '*mineral-warmth', '*carlo-scarpa', '*pitted-porosity'],
      ownershipStatus: 'reference',
      evidenceIds: ['ev_travertine_01'],
      evidenceRecords: [
        {
          id: 'ev_travertine_01',
          kind: 'source_citation',
          claim: 'Architectural reference from Carlo Scarpa’s 1961–1963 restoration of Fondazione Querini Stampalia, Venice.',
          sourceCitation: 'Archivio Carlo Scarpa, Fondazione Querini Stampalia',
          verifiedAt: '2026-01-10T11:00:00Z',
        },
      ],
      commerceOfferIds: [],
      commerceOffers: [],
      verificationStatus: 'partially_verified',
      provenance: {
        originalUrl: 'https://querinistampalia.org/scarpa-pavilion',
        uploader: 'Curator Desk',
        collection: 'Ascension Pile · Material Specimens',
        captureDate: '2026-01-10',
        sourcePermissions: 'Analytical evidence only; no commercial distribution',
        whySaved: 'Textural benchmark for matte mineral surfaces and weathered patina.',
        sourceEcosystemKind: 'ascension_pile',
      },
      notes: 'Material benchmark utilized for dialectical comparison against smooth calfskin and dry wool.',
    },
    {
      id: 'dossier_glove_mule',
      kind: 'product',
      title: 'Square-Toe Glove Mule',
      sourceIds: ['source_wardrobe_02'],
      collectionIds: ['col_live_wardrobe'],
      mediaIds: ['media_glove_mule'],
      mediaUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=800&q=80',
      category: 'Footwear',
      brandOrMaker: 'Fondazione Veneto',
      materials: '100% Unlined Calfskin, Stacked Leather Heel',
      dimensions: '15mm stacked heel, glove fit vamp',
      color: 'Chalk Bone #ECE7DC',
      starTag: '*glove-mule',
      attributes: {
        construction: 'Turned leather sole with Goodyear welt',
        breakIn: 'Softens immediately to foot contours within 3 wears',
      },
      semioticTags: ['*calfskin-glove', '*minimalist-footwear', '*chalk-bone', '*unadorned-vamp'],
      ownershipStatus: 'owned',
      evidenceIds: ['ev_mule_01'],
      evidenceRecords: [
        {
          id: 'ev_mule_01',
          kind: 'verified_fact',
          claim: '24 recorded wears with neutral beeswax care applied monthly.',
          sourceCitation: 'Mimi Wardrobe Wear Ledger',
          verifiedAt: '2026-03-01T16:00:00Z',
        },
      ],
      commerceOfferIds: ['offer_mule_01'],
      commerceOffers: [
        {
          id: 'offer_mule_01',
          merchantName: 'Fondazione Veneto Studio',
          merchantUrl: 'https://fondazioneveneto.example.com/footwear/glove-mule-chalk',
          price: 480,
          currency: 'USD',
          availability: 'preorder',
          affiliateDisclosure: 'Independent curation. Non-sponsored.',
          isVerifiedUrl: true,
          notes: 'Next seasonal production batch shipping in May.',
        },
      ],
      verificationStatus: 'verified',
      provenance: {
        originalUrl: 'https://fondazioneveneto.example.com/footwear/glove-mule-chalk',
        uploader: 'Wardrobe Owner',
        collection: 'Live Wardrobe · Footwear',
        captureDate: '2025-06-12',
        sourcePermissions: 'Author verified, full publish rights',
        whySaved: 'Daily architectural footwear staple.',
        sourceEcosystemKind: 'wardrobe',
      },
      notes: 'Verified footwear dossier with current merchant preorder availability.',
    },
    {
      id: 'dossier_cyanotype_study',
      kind: 'reference',
      title: '1842 Cyanotype Algae Study',
      sourceIds: ['source_specimen_10'],
      collectionIds: ['col_cover_materials'],
      mediaIds: ['media_cyanotype'],
      mediaUrl: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80',
      category: 'Historical Specimen',
      brandOrMaker: 'Anna Atkins Botanical Archive',
      materials: 'Ferric ammonium citrate & potassium ferricyanide on cotton rag paper',
      dimensions: 'Quarto Folio 26cm × 20cm',
      color: 'Prussian Blue #003153',
      starTag: '*cyanotype-plate',
      attributes: {
        printingDate: '1842-1853',
        technique: 'Direct sun photogram without camera lens',
      },
      semioticTags: ['*prussian-blue', '*historical-cyanotype', '*cotton-rag', '*botanical-negative'],
      ownershipStatus: 'reference',
      evidenceIds: ['ev_cyanotype_01'],
      evidenceRecords: [
        {
          id: 'ev_cyanotype_01',
          kind: 'source_citation',
          claim: 'Published in British Algae: Cyanotype Impressions (1843), the first book illustrated with photographs.',
          sourceCitation: 'British Library Rare Book & Special Collections',
          verifiedAt: '2026-02-01T12:00:00Z',
        },
      ],
      commerceOfferIds: [],
      commerceOffers: [],
      verificationStatus: 'verified',
      provenance: {
        originalUrl: 'https://bl.uk/collection-items/british-algae-anna-atkins',
        uploader: 'Curator Desk',
        collection: 'Cover Materials & Facades',
        captureDate: '2026-02-01',
        sourcePermissions: 'Public domain archival cultural heritage',
        whySaved: 'Cover facade color palette study for Prussian blue and cotton paper grain.',
        sourceEcosystemKind: 'cover_material',
      },
      notes: 'Cover-image material treated as a first-class source collection for color grading and paper texture.',
    },
  ];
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
 * Initial compilation record
 */
export function buildDefaultCompilation(objects: EditObject[]): EditCompilation {
  return {
    id: 'compilation_seed_001',
    intent: 'curated_marketplace',
    title: 'The Austere Capsule & Architectural Monograph',
    subtitle: 'A structured curation of raw wool, unlined calfskin, and Roman travertine',
    thesis: 'When garments are stripped of ornamental padding, the dialectic between fiber tension and spatial stone emerges as permanent aesthetic intelligence.',
    objectIds: objects.slice(0, 4).map((o) => o.id),
    sourceCollectionIds: ['col_live_wardrobe', 'col_pocket_specimens', 'col_ascension_pile'],
    relationshipIds: ['rel_wool_travertine', 'rel_cordovan_contrast'],
    commentaryIds: ['comm_austere_01', 'comm_austere_02'],
    outputFormat: 'capsule_lookbook',
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    approvedForTasteGraph: false,
  };
}
