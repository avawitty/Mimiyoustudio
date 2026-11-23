import {
  ClaimProvenanceState,
  GarmentClaimRecord,
  GarmentCondition,
  GarmentObservation,
  GarmentWearEvent,
  ObservationCategory,
  WardrobeCapsule,
  WardrobeItem,
  WardrobeOwnershipStatus,
} from '../types';
import { computeCryptographicLedger, formatStarTag } from './starTagLedger';
import { OMNI_WARDROBE_DEFAULTS } from './wardrobeDefaults';

export const OWNERSHIP_STATUS_META: Record<
  Exclude<WardrobeOwnershipStatus, 'wishlist'>,
  {
    label: string;
    shortLabel: string;
    chamberRole: 'Wardrobe (I have / I wear)' | 'Thimble (I want / I source)' | 'Archive';
    canLogWear: boolean;
    requiresDisclosureInEdit: boolean;
    disclosureText?: string;
  }
> = {
  owned: {
    label: 'Owned',
    shortLabel: 'Owned',
    chamberRole: 'Wardrobe (I have / I wear)',
    canLogWear: true,
    requiresDisclosureInEdit: false,
  },
  considering: {
    label: 'Considering (Thimble Sourcing)',
    shortLabel: 'Considering',
    chamberRole: 'Thimble (I want / I source)',
    canLogWear: false,
    requiresDisclosureInEdit: true,
    disclosureText: 'Sourcing evaluation only — piece is not yet owned or worn long-term.',
  },
  borrowed: {
    label: 'Borrowed (Pull / Press Loan)',
    shortLabel: 'Borrowed',
    chamberRole: 'Wardrobe (I have / I wear)',
    canLogWear: true,
    requiresDisclosureInEdit: true,
    disclosureText: 'Temporary press/stylist pull or borrowed garment.',
  },
  loaned: {
    label: 'Loaned Out',
    shortLabel: 'Loaned',
    chamberRole: 'Wardrobe (I have / I wear)',
    canLogWear: true,
    requiresDisclosureInEdit: false,
  },
  gifted: {
    label: 'Gifted / Seeded',
    shortLabel: 'Gifted',
    chamberRole: 'Wardrobe (I have / I wear)',
    canLogWear: true,
    requiresDisclosureInEdit: true,
    disclosureText: 'Disclosed: Garment was gifted/seeded by the brand or maker.',
  },
  archived: {
    label: 'Archived (Vaulted)',
    shortLabel: 'Archived',
    chamberRole: 'Archive',
    canLogWear: true,
    requiresDisclosureInEdit: false,
  },
};

export const CLAIM_PROVENANCE_META: Record<
  ClaimProvenanceState,
  {
    label: string;
    description: string;
    badgeTone: 'emerald' | 'stone' | 'amber' | 'zinc';
  }
> = {
  documented: {
    label: 'Documented',
    description: 'Supported by a receipt, label, wear log, repair record, or verifiable evidence.',
    badgeTone: 'emerald',
  },
  personal_observation: {
    label: 'Personal observation',
    description: 'Subjective lived experience, explicitly attributed to the wearer/stylist.',
    badgeTone: 'stone',
  },
  brand_reported: {
    label: 'Brand-reported',
    description: 'A manufacturer or label claim not independently verified in a lab.',
    badgeTone: 'amber',
  },
  unverified: {
    label: 'Unverified',
    description: 'A claim that requires comparative or material substantiation.',
    badgeTone: 'zinc',
  },
};

export function normalizeOwnershipStatus(
  status?: WardrobeOwnershipStatus
): Exclude<WardrobeOwnershipStatus, 'wishlist'> {
  if (!status || status === 'wishlist') return 'considering';
  return status;
}

export function canReportLongTermWear(status?: WardrobeOwnershipStatus): boolean {
  const normalized = normalizeOwnershipStatus(status);
  return OWNERSHIP_STATUS_META[normalized].canLogWear;
}

export function computeEconomicCostPerWear(
  purchasePrice?: number,
  wearCount?: number,
  status?: WardrobeOwnershipStatus
): number | null {
  const normalized = normalizeOwnershipStatus(status);
  if (normalized === 'considering') return null;
  if (!purchasePrice || purchasePrice <= 0) return null;
  const wears = Math.max(wearCount || 0, 1);
  return Math.round(purchasePrice / wears);
}

export function hydrateWardrobeItemLedger(item: WardrobeItem, index: number = 0): WardrobeItem {
  const normalizedStatus = normalizeOwnershipStatus(item.status);
  const starTag = formatStarTag(item.starTag || item.title, item.id);
  const specimenCode =
    item.specimenCode || `WARDROBE / SPECIMEN ${String(index + 1).padStart(3, '0')}`;
  const obsSummary = (item.observations || [])
    .map((o) => `${o.category}:${o.note}`)
    .join('|');

  const ledger = computeCryptographicLedger({
    id: item.id,
    starTag,
    title: item.title,
    category: item.category,
    description: `${item.brandOrMaker} · ${item.materials} · ${item.silhouette} · wears:${item.wearCount} · ${obsSummary}`,
    assetPayload: item.assetDataUrl || item.imageUrl,
    timestampMs: Date.parse(item.updatedAt || item.createdAt) || 1761400000000,
    isApproved: normalizedStatus !== 'considering',
  });

  const defaultClaims: GarmentClaimRecord[] =
    item.claims && item.claims.length > 0
      ? item.claims
      : buildDefaultClaimsForItem({
          ...item,
          status: normalizedStatus,
        });

  return {
    ...item,
    status: normalizedStatus,
    starTag,
    specimenCode,
    condition: item.condition || (normalizedStatus === 'considering' ? 'Pristine' : 'Good'),
    ledger,
    claims: defaultClaims,
    observations: item.observations || [],
    wearEvents: item.wearEvents || [],
  };
}

export function buildDefaultClaimsForItem(item: WardrobeItem): GarmentClaimRecord[] {
  const normalized = normalizeOwnershipStatus(item.status);
  const cpw = computeEconomicCostPerWear(item.purchasePrice, item.wearCount, normalized);
  const claims: GarmentClaimRecord[] = [];

  if (normalized !== 'considering') {
    claims.push({
      id: `${item.id}_claim_wears`,
      signal: `${item.wearCount || 0} recorded wears`,
      statement: `Documented usage count logged in personal wardrobe ledger.`,
      provenance: 'documented',
      evidenceNote: 'Verified via Wear Event log',
    });
  } else {
    claims.push({
      id: `${item.id}_claim_considering`,
      signal: `0 recorded wears (Considering)`,
      statement: `Sourcing candidate in Thimble; long-term wear cannot be reported prior to acquisition.`,
      provenance: 'documented',
      evidenceNote: 'Ownership safeguard active',
    });
  }

  if (cpw !== null) {
    claims.push({
      id: `${item.id}_claim_cpw`,
      signal: `$${cpw} per wear`,
      statement: `An economic metric ($${item.purchasePrice} acquisition / ${Math.max(
        item.wearCount,
        1
      )} wears), not an environmental benefit claim.`,
      provenance: 'documented',
      evidenceNote: 'Calculated from acquisition price & wear log',
    });
  }

  if (item.materials) {
    claims.push({
      id: `${item.id}_claim_materials`,
      signal: item.materials,
      statement: `Manufacturer/label identifies composition as ${item.materials}; subject to source verification.`,
      provenance: 'brand_reported',
      evidenceNote: 'Garment care & composition tag',
    });
  }

  if (item.repairCount && item.repairCount > 0) {
    claims.push({
      id: `${item.id}_claim_repairs`,
      signal: `Repaired ${item.repairCount} ${item.repairCount === 1 ? 'time' : 'times'}`,
      statement: `Documented maintenance and mend history extending active garment life.`,
      provenance: 'documented',
      evidenceNote: 'Alteration & repair log',
    });
  }

  return claims;
}

export function synthesizeAuditableClaimStatement(item: WardrobeItem): string {
  const normalized = normalizeOwnershipStatus(item.status);
  const cpw = computeEconomicCostPerWear(item.purchasePrice, item.wearCount, normalized);

  if (normalized === 'considering') {
    return `This piece (${item.title} by ${item.brandOrMaker}) is currently marked as Considering in Thimble. The manufacturer identifies the fabric as ${item.materials} [Brand-reported]. No personal wear claims are asserted prior to acquisition.`;
  }

  const parts: string[] = [];
  const longevityPart = item.yearsInUse
    ? `${item.yearsInUse} ${item.yearsInUse === 1 ? 'year' : 'years'} of regular wear (${item.wearCount} logged wears)`
    : `${item.wearCount} logged ${item.wearCount === 1 ? 'wear' : 'wears'}`;

  if (item.repairCount && item.repairCount > 0) {
    parts.push(
      `The owner reports ${longevityPart} and ${item.repairCount} documented ${
        item.repairCount === 1 ? 'repair' : 'repairs'
      }`
    );
  } else {
    parts.push(`The owner reports ${longevityPart}`);
  }

  parts.push(`the manufacturer identifies the fabric as ${item.materials} [Brand-reported]`);

  let sentence = `${parts.join('; ')}.`;
  if (cpw !== null) {
    sentence += ` Current cost-per-wear is $${cpw} (an economic metric, not an established environmental impact claim).`;
  }
  if (normalized === 'gifted') {
    sentence += ` Disclosure: This garment was gifted/seeded by ${item.brandOrMaker}.`;
  }
  return sentence;
}

export function transitionSourcingToAcquired(
  item: WardrobeItem,
  acquisitionPrice?: number,
  sourceChannel?: string,
  options?: {
    verifiedReceipt?: boolean;
    initialWearCount?: number;
  }
): WardrobeItem {
  const nowIso = new Date().toISOString();
  const transitionObservation: GarmentObservation = {
    id: `obs_acq_${Date.now()}`,
    garmentId: item.id,
    category: 'Value',
    note: `Transitioned from Considering (Thimble) to Owned on persistent record ${item.id}. Preserved prior sourcing notes.`,
    provenance: 'documented',
    createdAt: nowIso,
    context: 'Thimble → Wardrobe Acquisition',
  };

  const updated: WardrobeItem = {
    ...item,
    status: 'owned',
    purchasePrice: acquisitionPrice ?? item.purchasePrice,
    wearCount: options?.initialWearCount ?? item.wearCount ?? 0,
    condition: item.condition || 'Pristine',
    sourcingHistory: {
      consideredAt: item.sourcingHistory?.consideredAt || item.createdAt,
      acquiredAt: nowIso,
      sourceChannel: sourceChannel || item.sourcingHistory?.sourceChannel || item.provenance || 'Direct Acquisition',
      receiptVerified: options?.verifiedReceipt ?? item.sourcingHistory?.receiptVerified ?? false,
    },
    observations: [transitionObservation, ...(item.observations || [])],
    claims: [],
    updatedAt: nowIso,
  };

  return hydrateWardrobeItemLedger(updated);
}

export function appendGarmentObservation(
  item: WardrobeItem,
  input: {
    category: ObservationCategory;
    note: string;
    provenance?: ClaimProvenanceState;
    context?: string;
  }
): WardrobeItem {
  const nowIso = new Date().toISOString();
  const newObs: GarmentObservation = {
    id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    garmentId: item.id,
    category: input.category,
    note: input.note.trim(),
    provenance: input.provenance || 'personal_observation',
    createdAt: nowIso,
    context: input.context?.trim() || undefined,
  };

  const updated: WardrobeItem = {
    ...item,
    observations: [newObs, ...(item.observations || [])],
    updatedAt: nowIso,
  };

  return hydrateWardrobeItemLedger(updated);
}

export function logGarmentWearEvent(
  item: WardrobeItem,
  eventInput: {
    occasion: string;
    durationHours?: number;
    notes?: string;
    date?: string;
  }
): WardrobeItem {
  if (!canReportLongTermWear(item.status)) {
    return item;
  }
  const nowIso = new Date().toISOString();
  const wearEvent: GarmentWearEvent = {
    id: `wear_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    garmentId: item.id,
    date: eventInput.date || nowIso.slice(0, 10),
    occasion: eventInput.occasion.trim() || 'Daily Studio & Street Wear',
    durationHours: eventInput.durationHours,
    notes: eventInput.notes?.trim() || undefined,
  };

  const nextWearCount = (item.wearCount || 0) + 1;
  const updated: WardrobeItem = {
    ...item,
    wearCount: nextWearCount,
    wearEvents: [wearEvent, ...(item.wearEvents || [])],
    claims: [],
    updatedAt: nowIso,
  };

  return hydrateWardrobeItemLedger(updated);
}

export function formatObservationForMimi(
  item: WardrobeItem,
  observation?: GarmentObservation
): string {
  const starTag = formatStarTag(item.starTag || item.title, item.id);
  const cpw = computeEconomicCostPerWear(item.purchasePrice, item.wearCount, item.status);
  const targetObs = observation || item.observations?.[0];
  const header = `[${item.specimenCode || 'WARDROBE'} // ${starTag} — ${item.title} (${item.brandOrMaker} · ${
    OWNERSHIP_STATUS_META[normalizeOwnershipStatus(item.status)].shortLabel
  })]`;
  const metrics = `Wears: ${item.wearCount}${cpw ? ` · Cost/Wear: $${cpw} (economic)` : ''} · Condition: ${
    item.condition || 'Good'
  }`;
  const obsLine = targetObs
    ? `Observation [${targetObs.category} · ${CLAIM_PROVENANCE_META[targetObs.provenance].label}]: "${targetObs.note}"`
    : `Material & Silhouette: ${item.materials} — ${item.silhouette}`;
  const auditLine = `Provenance Synthesis: ${synthesizeAuditableClaimStatement(item)}`;

  return `${header}\n${metrics}\n${obsLine}\n${auditLine}`;
}

export function buildDefaultWardrobeItems(): WardrobeItem[] {
  const rawItems: WardrobeItem[] = [
    {
      id: 'wardrobe_01',
      specimenCode: 'WARDROBE / SPECIMEN 001',
      starTag: '*boiled-wool-duster',
      title: 'Boiled Wool Duster',
      category: 'Outerwear',
      brandOrMaker: 'Atelier Scarpa',
      status: 'owned',
      condition: 'Good',
      isDemoRecord: true,
      placeholderStatus: 'omni_default',
      imageUrl: OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri,
      images: [
        {
          id: 'img_w1_main',
          role: 'main',
          url: OMNI_WARDROBE_DEFAULTS.garment_placeholder.svgDataUri,
          label: 'Atelier Linen Form Specimen',
          isPrimary: true,
        },
        {
          id: 'img_w1_detail',
          role: 'detail',
          url: OMNI_WARDROBE_DEFAULTS.material_detail.svgDataUri,
          label: 'Felted Virgin Wool Grain',
        },
        {
          id: 'img_w1_seal',
          role: 'label',
          url: OMNI_WARDROBE_DEFAULTS.provenance_seal.svgDataUri,
          label: 'Milan Archive Seal',
        },
      ],
      materials: '100% boiled Italian virgin wool',
      fiber: '100% boiled Italian virgin wool',
      silhouette: 'Oversized, columnar, unpadded shoulder, raw selvage hem',
      color: 'Charcoal Basalt',
      care: 'Specialist dry clean only',
      season: 'Autumn / Winter',
      purchasePrice: 688,
      wearCount: 16,
      repairCount: 2,
      yearsInUse: 4,
      sourceUrl: 'https://example.com/scarpa-duster',
      stylingNotes: 'Best worn over sheer silk shirts or bare collarbone.',
      provenance: 'Milan archive acquisition · Receipt & care label logged',
      scope: 'personal',
      sourcingHistory: {
        consideredAt: '2022-09-14T10:00:00.000Z',
        acquiredAt: '2022-10-02T14:30:00.000Z',
        sourceChannel: 'Milan Archive Flagship',
        receiptVerified: true,
      },
      observations: [
        {
          id: 'obs_001_material',
          garmentId: 'wardrobe_01',
          category: 'Material',
          note: 'Dense felted virgin wool absorbs harsh studio strobe light with zero specular glare; raw selvage edges hold crisp architectural geometry without fraying.',
          provenance: 'personal_observation',
          createdAt: '2026-10-12T09:30:00.000Z',
          context: 'Studio Lighting & Editorial Shoot',
        },
        {
          id: 'obs_001_fit',
          garmentId: 'wardrobe_01',
          category: 'Fit',
          note: 'Unpadded raglan-cut shoulder drapes cleanly over both bare collarbones and heavy gauge knitwear without pulling at the armscye.',
          provenance: 'personal_observation',
          createdAt: '2026-09-28T18:15:00.000Z',
          context: 'Autumn Evening Transit',
        },
        {
          id: 'obs_001_critique',
          garmentId: 'wardrobe_01',
          category: 'Critique',
          note: 'Horn button shank at the center-front required reinforcement twice over four winters; textile weight itself exceeds every brand durability claim.',
          provenance: 'documented',
          createdAt: '2026-08-19T12:00:00.000Z',
          context: '4-Year Longevity & Repair Audit',
        },
      ],
      wearEvents: [
        {
          id: 'wear_001_1',
          garmentId: 'wardrobe_01',
          date: '2026-10-20',
          occasion: 'Fondazione Prada Gallery Opening',
          durationHours: 7,
          notes: 'Paired with chalk calfskin glove mules and raw silk blouse.',
        },
        {
          id: 'wear_001_2',
          garmentId: 'wardrobe_01',
          date: '2026-10-04',
          occasion: 'Late-night darkroom & editorial layout session',
          durationHours: 5,
        },
      ],
      createdAt: '2025-10-01T12:00:00.000Z',
      updatedAt: '2026-10-20T12:00:00.000Z',
    },
    {
      id: 'wardrobe_02',
      specimenCode: 'WARDROBE / SPECIMEN 002',
      starTag: '*square-toe-glove-mule',
      title: 'Square-Toe Glove Mule',
      category: 'Footwear',
      brandOrMaker: 'The Row Archive',
      status: 'owned',
      condition: 'Good',
      isDemoRecord: true,
      placeholderStatus: 'omni_default',
      imageUrl: OMNI_WARDROBE_DEFAULTS.material_detail.svgDataUri,
      images: [
        {
          id: 'img_w2_main',
          role: 'main',
          url: OMNI_WARDROBE_DEFAULTS.material_detail.svgDataUri,
          label: 'Calfskin & Stacked Heel',
          isPrimary: true,
        },
      ],
      materials: 'Unlined buttery calfskin leather, 15mm stacked wood heel',
      fiber: '100% buttery calfskin leather',
      silhouette: 'Minimalist glove fit, architectural square toe box',
      color: 'Chalk Alabaster',
      care: 'Condition with leather balm; Vibram protective half-sole',
      season: 'Permanent / All Seasons',
      purchasePrice: 790,
      wearCount: 24,
      repairCount: 1,
      yearsInUse: 2,
      sourceUrl: 'https://example.com/glove-mule',
      stylingNotes: 'Anchors neutral tone against heavy textured dark trousers.',
      provenance: 'Venice acquisition · Vibram half-sole added',
      scope: 'personal',
      observations: [
        {
          id: 'obs_002_wear',
          garmentId: 'wardrobe_02',
          category: 'Wear',
          note: 'Remains comfortable for 5 hours on gallery terrazzo floors; after 6+ hours of cobble walking the thin leather sole requires a protective Vibram Topy.',
          provenance: 'personal_observation',
          createdAt: '2026-10-08T16:00:00.000Z',
          context: '6-Hour Walking Endurance Test',
        },
      ],
      createdAt: '2025-11-12T12:00:00.000Z',
      updatedAt: '2026-10-08T16:00:00.000Z',
    },
    {
      id: 'wardrobe_03',
      specimenCode: 'WARDROBE / SPECIMEN 003',
      starTag: '*shuttle-loom-kimono-jacket',
      title: 'Shuttle Loom 14oz Denim Kimono Jacket',
      category: 'Tailoring',
      brandOrMaker: 'Kapital Archive',
      status: 'owned',
      condition: 'Patina / Worn-In',
      isDemoRecord: true,
      placeholderStatus: 'omni_default',
      imageUrl: OMNI_WARDROBE_DEFAULTS.look_composition.svgDataUri,
      images: [
        {
          id: 'img_w3_main',
          role: 'main',
          url: OMNI_WARDROBE_DEFAULTS.look_composition.svgDataUri,
          label: 'Kimono Cut & Sashiko Motif',
          isPrimary: true,
        },
      ],
      materials: '14oz natural indigo plant-vat selvage denim',
      fiber: '100% natural indigo shuttle-loom cotton',
      silhouette: 'Drop-shoulder wrap closure, sashiko hand stitch reinforcement',
      color: 'Prussian Indigo',
      care: 'Cold soak only; hang dry away from direct UV',
      season: 'All Seasons',
      purchasePrice: 460,
      wearCount: 19,
      repairCount: 0,
      yearsInUse: 3,
      stylingNotes: 'Architectural volume; high-contrast electric blue vertical fades along the forearm creases.',
      provenance: 'Okayama denim guild',
      scope: 'personal',
      observations: [
        {
          id: 'obs_003_material',
          garmentId: 'wardrobe_03',
          category: 'Material',
          note: 'Slubby low-tension shuttle weave catches raking side-light beautifully in monochrome 35mm plates.',
          provenance: 'personal_observation',
          createdAt: '2026-09-19T14:20:00.000Z',
          context: 'Darkroom Plate Test',
        },
      ],
      createdAt: '2025-12-01T12:00:00.000Z',
      updatedAt: '2026-09-19T14:20:00.000Z',
    },
    {
      id: 'wardrobe_04',
      specimenCode: 'WARDROBE / SPECIMEN 004',
      starTag: '*travertine-brass-signet',
      title: 'Travertine & Oxidized Brass Signet',
      category: 'Objects & Accessories',
      brandOrMaker: 'Sophie Buhai Specimen',
      status: 'gifted',
      condition: 'Excellent',
      isDemoRecord: true,
      placeholderStatus: 'omni_default',
      imageUrl: OMNI_WARDROBE_DEFAULTS.provenance_seal.svgDataUri,
      images: [
        {
          id: 'img_w4_main',
          role: 'main',
          url: OMNI_WARDROBE_DEFAULTS.provenance_seal.svgDataUri,
          label: 'Travertine Seal Specimen',
          isPrimary: true,
        },
      ],
      materials: 'Raw porous Roman travertine stone, brushed brass shank',
      fiber: 'Roman travertine stone & solid brass',
      silhouette: 'Monolithic rectangular seal',
      color: 'Warm Ivory / Antique Brass',
      care: 'Wipe with microfiber or soft chamois',
      season: 'Permanent',
      purchasePrice: 220,
      wearCount: 52,
      yearsInUse: 2,
      stylingNotes: 'Tactile daily anchor; echoes gallery architecture.',
      provenance: 'Los Angeles studio edition (Gifted by studio)',
      scope: 'personal',
      observations: [
        {
          id: 'obs_004_value',
          garmentId: 'wardrobe_04',
          category: 'Value',
          note: 'Carved travertine bezel has developed a warm skin-oil patina while brass shank oxidizes into a muted museum bronze.',
          provenance: 'personal_observation',
          createdAt: '2026-10-01T11:00:00.000Z',
        },
      ],
      createdAt: '2026-01-10T12:00:00.000Z',
      updatedAt: '2026-10-01T11:00:00.000Z',
    },
    {
      id: 'wardrobe_05',
      specimenCode: 'WARDROBE / SPECIMEN 005',
      starTag: '*washed-silk-epistolary-blouse',
      title: 'Fluid Washed Silk Epistolary Blouse',
      category: 'Tops',
      brandOrMaker: 'Lemaire Studio',
      status: 'considering',
      condition: 'Pristine',
      isDemoRecord: true,
      placeholderStatus: 'omni_default',
      imageUrl: OMNI_WARDROBE_DEFAULTS.wishlist_thimble.svgDataUri,
      images: [
        {
          id: 'img_w5_main',
          role: 'main',
          url: OMNI_WARDROBE_DEFAULTS.wishlist_thimble.svgDataUri,
          label: 'Sourcing Target Specimen',
          isPrimary: true,
        },
      ],
      materials: '100% sand-washed mulberry silk habotai',
      fiber: '100% sand-washed mulberry silk habotai',
      silhouette: 'Generous collar drape, mother-of-pearl buttons',
      color: 'Raw Parchment',
      care: 'Dry clean or gentle cold silk hand wash',
      season: 'Spring / Summer',
      purchasePrice: 380,
      wearCount: 0,
      sourceUrl: 'https://example.com/lemaire-blouse',
      stylingNotes: 'Target piece in Thimble to soften brutalist wool tailoring.',
      provenance: 'Thimble Sourcing Queue · Paris Showroom Reference',
      scope: 'personal',
      sourcingHistory: {
        consideredAt: '2026-10-15T10:00:00.000Z',
        sourceChannel: 'Marais Flagship / Showroom Fitting',
        receiptVerified: false,
      },
      observations: [
        {
          id: 'obs_005_fit',
          garmentId: 'wardrobe_05',
          category: 'Fit',
          note: 'Tried on Size 36 in showroom: collar drape frames the clavicle cleanly underneath the Scarpa Boiled Wool Duster.',
          provenance: 'personal_observation',
          createdAt: '2026-10-15T11:20:00.000Z',
          context: 'Thimble Showroom Fitting Note',
        },
      ],
      createdAt: '2026-10-15T10:00:00.000Z',
      updatedAt: '2026-10-15T11:20:00.000Z',
    },
    {
      id: 'wardrobe_06',
      specimenCode: 'WARDROBE / SPECIMEN 006',
      starTag: '*deep-pleat-raw-trouser',
      title: 'Deep Pleat Wide-Leg Raw Trouser',
      category: 'Bottoms',
      brandOrMaker: 'Studio Nicholson',
      status: 'borrowed',
      condition: 'Excellent',
      isDemoRecord: true,
      placeholderStatus: 'omni_default',
      imageUrl: OMNI_WARDROBE_DEFAULTS.archive_orbit.svgDataUri,
      images: [
        {
          id: 'img_w6_main',
          role: 'main',
          url: OMNI_WARDROBE_DEFAULTS.archive_orbit.svgDataUri,
          label: 'Vaulted Silhouette Study',
          isPrimary: true,
        },
      ],
      materials: 'Heavy Japanese compact cotton twill',
      fiber: '100% Japanese compact cotton twill',
      silhouette: 'Curved balloon leg with deep double forward pleats',
      color: 'Dark Navy',
      care: 'Machine wash 30°C inside out; line dry',
      season: 'Autumn / Winter',
      purchasePrice: 320,
      wearCount: 6,
      stylingNotes: 'Pulled for Act II architectural study; forms a sculptural lower column.',
      provenance: 'Showroom Pull · Client Brief: Autumn Lookbook',
      scope: 'client_brief',
      clientName: 'Studio A.V. Autumn Lookbook',
      observations: [
        {
          id: 'obs_006_critique',
          garmentId: 'wardrobe_06',
          category: 'Critique',
          note: 'High-density twill holds its barrel curve in motion without collapsing at the ankle; waist tab adjuster eliminates belt bulk.',
          provenance: 'personal_observation',
          createdAt: '2026-10-18T15:00:00.000Z',
          context: 'Client Lookbook Pull Evaluation',
        },
      ],
      createdAt: '2026-10-10T12:00:00.000Z',
      updatedAt: '2026-10-18T15:00:00.000Z',
    },
  ];

  return rawItems.map((item, idx) => hydrateWardrobeItemLedger(item, idx));
}

export function buildDefaultWardrobeCapsules(): WardrobeCapsule[] {
  return [
    {
      id: 'capsule_monastic_autumn',
      starTag: '*capsule-monastic-autumn',
      title: 'Monastic Autumn Architecture',
      theme: 'Boiled virgin wool, chalk calfskin, and porous travertine against gallery concrete.',
      purpose: 'creative_project',
      visibility: 'studio_export',
      itemIds: ['wardrobe_01', 'wardrobe_02', 'wardrobe_04'],
      notes: 'Primary silhouette study for Issue VII editorial spread.',
      createdAt: '2026-10-10T12:00:00.000Z',
      updatedAt: '2026-10-20T12:00:00.000Z',
    },
    {
      id: 'capsule_indigo_workwear',
      starTag: '*capsule-indigo-workwear',
      title: 'Okayama Indigo & Raw Twill Study',
      theme: '14oz shuttle-loom selvage kimono tailoring paired with sculptural pleated twill.',
      purpose: 'occasion',
      visibility: 'private',
      itemIds: ['wardrobe_03', 'wardrobe_06'],
      notes: 'Tactile studio uniform for darkroom & archive work.',
      createdAt: '2026-10-12T12:00:00.000Z',
      updatedAt: '2026-10-18T12:00:00.000Z',
    },
    {
      id: 'capsule_client_lookbook',
      starTag: '*capsule-client-lookbook',
      title: 'Client Brief: Studio A.V. Editorial Pull',
      theme: 'Isolated client styling pull combining showroom trousers with washed silk.',
      purpose: 'client_brief',
      visibility: 'collaborative',
      clientScope: 'Studio A.V. Autumn Lookbook',
      itemIds: ['wardrobe_05', 'wardrobe_06'],
      notes: 'Client-scoped capsule — isolated from personal wardrobe permissions.',
      createdAt: '2026-10-15T12:00:00.000Z',
      updatedAt: '2026-10-19T12:00:00.000Z',
    },
  ];
}
