import {
  ClaimProvenanceState,
  GarmentClaimRecord,
  GarmentCondition,
  GarmentObservation,
  GarmentWearEvent,
  ObservationCategory,
  SpecimenRecord,
  WardrobeCapsule,
  WardrobeItem,
  WardrobeOwnershipStatus,
} from '../types';
import { computeCryptographicLedger, formatStarTag } from './starTagLedger';
import { buildCanonicalCuratorialWardrobeBaseItems } from './wardrobeCuratorialSeed';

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

function buildDefaultAliasForGarment(title: string, fallbackId: string): string {
  const camel = String(title || fallbackId)
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .slice(0, 4)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('');
  return `@${camel || fallbackId.replace(/[^a-zA-Z0-9_-]+/g, '') || 'Specimen'}`;
}

export function ensureUniqueWardrobeStarTag(
  preferredRaw: string,
  existingItems: Array<Pick<WardrobeItem, 'id' | 'starTag'>>,
  excludeItemId?: string
): string {
  const base = formatStarTag(preferredRaw || 'specimen', excludeItemId || 'specimen');
  const taken = new Set(
    (existingItems || [])
      .filter((item) => !excludeItemId || item.id !== excludeItemId)
      .map((item) => (item.starTag || '').trim().toLowerCase())
      .filter(Boolean)
  );
  if (!taken.has(base.toLowerCase())) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`.toLowerCase())) {
    suffix++;
  }
  return `${base}-${suffix}`;
}

export function buildSpecimenRecordFromWardrobeItem(
  ownerId: string,
  item: WardrobeItem
): SpecimenRecord {
  const now = Date.now();
  const starTag = formatStarTag(item.starTag || item.title, item.id);
  const rawPreview =
    item.images?.find((img) => img.isPrimary)?.url ||
    item.imageUrl ||
    item.assetDataUrl ||
    '';
  const safePreview =
    rawPreview &&
    (!rawPreview.startsWith('data:') || rawPreview.length <= 180_000)
      ? rawPreview
      : undefined;

  const materialParts = [
    item.materials || item.fiber,
    item.silhouette ? `Silhouette: ${item.silhouette}` : '',
    item.color ? `Color: ${item.color}` : '',
    item.care ? `Care: ${item.care}` : '',
  ].filter(Boolean);
  const materialNotes =
    materialParts.join(' · ') || 'Archival garment specimen with tactile drape and finish.';

  const obsNotes = (item.observations || [])
    .slice(0, 2)
    .map((o) => o.note)
    .filter(Boolean)
    .join(' ');
  const conceptualBrief = [
    item.stylingNotes,
    item.makerProvenanceNotes,
    obsNotes,
    item.brandOrMaker
      ? `${item.brandOrMaker} ${item.title} — ${item.category} study.`
      : `${item.title} — ${item.category} study.`,
  ]
    .filter(Boolean)
    .join(' ')
    .trim()
    .slice(0, 600);

  const descParts = [
    item.brandOrMaker ? `${item.brandOrMaker} — ${item.title}` : item.title,
    item.color ? `Color: ${item.color}` : '',
    item.materials || item.fiber ? `Materials: ${item.materials || item.fiber}` : '',
    item.silhouette ? `Silhouette: ${item.silhouette}` : '',
    item.care ? `Care: ${item.care}` : '',
    typeof item.purchasePrice === 'number' ? `Price: $${item.purchasePrice}` : '',
  ].filter(Boolean);
  const description = descParts.join(' · ');

  const structuredSpec: Record<string, string> = {
    SourceType: 'Wardrobe',
    Brand: item.brandOrMaker || 'Independent Atelier',
    Category: item.category,
    Color: item.color || 'Archival Neutral',
    SpecimenTag: starTag,
    Alias: item.aliases?.[0] || buildDefaultAliasForGarment(item.title, item.id),
  };
  if (item.materials || item.fiber) {
    structuredSpec.Materials = item.materials || item.fiber || '';
  }
  if (item.care) structuredSpec.Care = item.care;
  if (typeof item.purchasePrice === 'number') structuredSpec.Price = `$${item.purchasePrice}`;
  const productUrl =
    (item.sourceUrl || item.affiliateUrl || '').trim().match(/^https?:\/\//i)
      ? (item.sourceUrl || item.affiliateUrl || '').trim()
      : undefined;
  if (productUrl) {
    structuredSpec.Source = productUrl;
  }

  const colorCorpus = [
    item.color,
    item.materials,
    item.fiber,
    item.title,
    ...(item.aestheticTags || []),
  ]
    .filter(Boolean)
    .join(' ');
  const paletteHex: string[] = [];
  const hexMatches = colorCorpus.match(/#[0-9A-Fa-f]{6}\b/g) || [];
  for (const h of hexMatches) {
    const up = h.toUpperCase();
    if (!paletteHex.includes(up)) paletteHex.push(up);
  }
  const keywordColors: Array<[RegExp, string]> = [
    [/\b(obsidian|onyx|noir|black)\b/i, '#1C1917'],
    [/\b(charcoal|graphite|slate|ash)\b/i, '#3F3C3A'],
    [/\b(ivory|alabaster|cream|ecru|parchment|white)\b/i, '#F5F2EB'],
    [/\b(travertine|limestone|stone|oat|linen|taupe|camel|beige)\b/i, '#D6CEBE'],
    [/\b(terracotta|rust|sienna|ochre|cognac)\b/i, '#9A4B2E'],
    [/\b(espresso|walnut|bronze|brown)\b/i, '#4E3629'],
    [/\b(brass|gold|amber)\b/i, '#B08D57'],
    [/\b(silver|pewter|steel)\b/i, '#A8ADB3'],
    [/\b(moss|olive|sage|forest|emerald|green)\b/i, '#3D5A47'],
    [/\b(cobalt|indigo|navy|midnight|selvedge|denim|blue)\b/i, '#25395C'],
    [/\b(oxblood|burgundy|crimson|wine|red)\b/i, '#6B1F2A'],
  ];
  for (const [rx, hex] of keywordColors) {
    if (paletteHex.length >= 4) break;
    if (rx.test(colorCorpus) && !paletteHex.includes(hex)) paletteHex.push(hex);
  }
  if (paletteHex.length === 0) paletteHex.push('#1C1917', '#D6CEBE', '#F7F4EE');

  const tags = Array.from(
    new Set(
      [
        starTag,
        item.category.toLowerCase(),
        (item.brandOrMaker || '').toLowerCase(),
        (item.color || '').toLowerCase(),
        'wardrobe',
        ...(item.aestheticTags || []).map((t) => t.toLowerCase()),
      ].filter(Boolean)
    )
  );

  const specimenId = `spec_wardrobe_${item.id}`;
  const ledger =
    item.ledger ||
    computeCryptographicLedger({
      id: specimenId,
      starTag,
      title: item.title,
      category: item.category,
      description,
      assetPayload: safePreview,
      timestampMs: now,
      isApproved: true,
    });

  return {
    id: specimenId,
    ownerId: ownerId || 'ghost_user',
    createdAt: Date.parse(item.createdAt) || now,
    updatedAt: Date.parse(item.updatedAt) || now,
    schemaVersion: 2,
    source: 'wardrobe',
    sourceType: 'wardrobe',
    sourceRecordId: item.id,
    approvalState: 'approved',
    visibility: item.visibility || 'private',
    title: item.title,
    code: item.specimenCode || `WARDROBE // ${starTag.replace(/^\*/, '').toUpperCase()}`,
    starTag,
    category: item.category === 'Objects & Accessories' ? 'Object' : 'Garment',
    description,
    notes: conceptualBrief,
    materialNotes,
    conceptualBrief,
    paletteHex,
    productUrl,
    affiliateMeta:
      item.affiliateUrl || item.brandOrMaker || typeof item.purchasePrice === 'number'
        ? {
            merchant: item.brandOrMaker || undefined,
            affiliateUrl:
              item.affiliateUrl && /^https?:\/\//i.test(item.affiliateUrl)
                ? item.affiliateUrl
                : undefined,
            disclosure: item.affiliateUrl ? 'Curated affiliate link' : undefined,
            priceDisplay:
              typeof item.purchasePrice === 'number' ? `$${item.purchasePrice}` : undefined,
            currency: typeof item.purchasePrice === 'number' ? 'USD' : undefined,
          }
        : undefined,
    defaultVisibility: {
      showInlineInZine: true,
      showOutboundProductLink: Boolean(productUrl && item.visibility === 'public'),
    },
    tags,
    structuredSpec,
    imageUrl: safePreview,
    assetName: item.assetName,
    mimeType: item.assetMimeType || 'image/jpeg',
    ledger,
  };
}

export function hydrateWardrobeItemLedger(item: WardrobeItem, index: number = 0): WardrobeItem {
  const normalizedStatus = normalizeOwnershipStatus(item.status);
  const starTag = formatStarTag(item.starTag || item.title, item.id);
  const specimenCode =
    item.specimenCode || `WARDROBE / SPECIMEN ${String(index + 1).padStart(3, '0')}`;
  const aliases =
    Array.isArray(item.aliases) && item.aliases.some((a) => a && a.trim().length > 0)
      ? item.aliases
      : [buildDefaultAliasForGarment(item.title, item.id)];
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
    aliases,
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

  const materialText = (item.materials || item.fiber || '').trim();
  if (materialText) {
    const isExplicitlyUnverified = /\b(unverified|verify)\b/i.test(materialText);
    claims.push({
      id: `${item.id}_claim_materials`,
      signal: materialText,
      statement: isExplicitlyUnverified
        ? `Listed composition (${materialText}) is unverified and requires physical care-label confirmation.`
        : `Manufacturer/label identifies composition as ${materialText}; subject to source verification.`,
      provenance: isExplicitlyUnverified ? 'unverified' : 'brand_reported',
      evidenceNote: isExplicitlyUnverified
        ? 'Unverified retail listing reference'
        : 'Garment care & composition tag',
    });
  } else {
    claims.push({
      id: `${item.id}_claim_materials_unknown`,
      signal: 'Material composition undocumented',
      statement: `Fiber composition and textile weight have not been verified or recorded for this specimen.`,
      provenance: 'unverified',
      evidenceNote: 'Awaiting care label or verified source listing',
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
  const materialText = (item.materials || item.fiber || '').trim();
  const isMaterialUnverified = !materialText || /\b(unverified|verify)\b/i.test(materialText);

  if (normalized === 'considering') {
    const materialSentence = materialText
      ? isMaterialUnverified
        ? `Listed fabric details note ${materialText} [Unverified].`
        : `The manufacturer identifies the fabric as ${materialText} [Brand-reported].`
      : `Fabric composition and textile weight are currently undocumented [Unverified].`;
    return `This piece (${item.title} by ${item.brandOrMaker}) is currently marked as Considering in Thimble. ${materialSentence} No personal wear claims are asserted prior to acquisition.`;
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

  if (materialText) {
    parts.push(
      isMaterialUnverified
        ? `listed fabric details note ${materialText} [Unverified]`
        : `the manufacturer identifies the fabric as ${materialText} [Brand-reported]`
    );
  } else {
    parts.push(`fabric composition is undocumented [Unverified]`);
  }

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
  const rawItems = buildCanonicalCuratorialWardrobeBaseItems();
  return rawItems.map((item, idx) => hydrateWardrobeItemLedger(item, idx));
}

export function buildDefaultWardrobeCapsules(): WardrobeCapsule[] {
  return [
    {
      id: 'capsule_sculptural_monochrome',
      starTag: '*capsule-sculptural-monochrome',
      title: 'Sculptural Monochrome Sourcing Study',
      theme: 'Architectural black outerwear paired with ivory virgin wool volume and draped white silk satin.',
      purpose: 'creative_project',
      visibility: 'studio_export',
      itemIds: ['mimi_seed_rohe', 'mimi_seed_julia', 'mimi_seed_maxmara'],
      notes: 'Thimble sourcing study — all pieces remain unacquired curatorial references.',
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
    },
    {
      id: 'capsule_tactile_evening_proportion',
      starTag: '*capsule-tactile-evening',
      title: 'Asymmetric Tailoring & Raw Silk Study',
      theme: 'Stand-collar asymmetric jacket layered over corsetry-inspired cloud cream silk blend.',
      purpose: 'occasion',
      visibility: 'private',
      itemIds: ['mimi_seed_ichi', 'mimi_seed_stagni'],
      notes: 'Proportion and drape reference in Thimble.',
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
    },
  ];
}
