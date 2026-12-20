import type {
  ProductMention,
  SavedSemioticSlip,
  SemioticTouchpointObject,
  ZineLinkedEditCard,
  ZineMetadata,
} from '../types';
import type { EditObject } from './editIntelligenceDesk';
import { buildDefaultSemioticTouchpoints } from './zineLogic';

export function sanitizeCardExternalUrl(raw?: string | null): string | undefined {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function toStarTagSlug(text: string): string {
  const slug = String(text || 'item')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return `*${slug || 'specimen'}`;
}

function extractNumericPrice(raw?: string): number | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\$\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/);
  if (!match) return undefined;
  const parsed = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Converts a saved Semiotic Touchpoint Slip (Yellow Object, Pink Lexicon, White Inquiry)
 * into an accessionable EditObject inside The Edit Source Registry.
 */
export function buildEditObjectFromSemioticSlip(slip: SavedSemioticSlip): EditObject {
  const safeUrl = sanitizeCardExternalUrl(slip.sourceUrl);
  const inferredPrice = extractNumericPrice(slip.provenanceOrContext || slip.body);
  const isObjectSlip = slip.slipColor === 'yellow';
  const slipLabel =
    slip.slipColor === 'yellow'
      ? 'Yellow Object Touchpoint'
      : slip.slipColor === 'pink'
      ? 'Pink Lexicon Touchpoint'
      : 'White Inquiry Touchpoint';
  const starTag = toStarTagSlug(slip.title);

  return {
    id: `dossier_slip_${slip.id}`,
    kind: isObjectSlip && safeUrl ? 'product' : 'reference',
    title: slip.title.trim(),
    sourceIds: [slip.id],
    collectionIds: ['col_touchpoint_slips'],
    mediaIds: slip.imageUrl ? [`media_slip_${slip.id}`] : [],
    mediaUrl: slip.imageUrl,
    category: slip.subtitle || slipLabel,
    brandOrMaker: slip.sourceLabel || (slip.zineTitle ? `From ${slip.zineTitle}` : slipLabel),
    materials: slip.provenanceOrContext || slip.body || undefined,
    starTag,
    attributes: {
      slipId: slip.id,
      slipColor: slip.slipColor,
      zineId: slip.zineId,
      zineTitle: slip.zineTitle,
      suggestedScryQuery: slip.suggestedScryQuery,
      purchasePrice: inferredPrice,
    },
    semioticTags: Array.from(
      new Set([starTag, ...(slip.tags || []).map((t) => (t.startsWith('*') ? t : `*${t}`))])
    ),
    ownershipStatus: isObjectSlip ? 'desired' : 'reference',
    evidenceIds: [`ev_slip_${slip.id}`],
    evidenceRecords: [
      {
        id: `ev_slip_${slip.id}`,
        kind: 'source_citation',
        claim:
          slip.body ||
          `${slipLabel} saved${slip.zineTitle ? ` from "${slip.zineTitle}"` : ''}.`,
        sourceCitation: slip.zineTitle
          ? `Semiotic Touchpoint · ${slip.zineTitle}`
          : 'Semiotic Slips Cabinet',
        sourceUrl: safeUrl,
        verifiedAt: new Date(slip.updatedAt || slip.savedAt || Date.now()).toISOString(),
      },
    ],
    commerceOfferIds: safeUrl ? [`offer_slip_${slip.id}`] : [],
    commerceOffers: safeUrl
      ? [
          {
            id: `offer_slip_${slip.id}`,
            merchantName: slip.sourceLabel || new URL(safeUrl).hostname.replace(/^www\./, ''),
            merchantUrl: safeUrl,
            price: inferredPrice,
            currency: 'USD',
            availability: 'unknown',
            affiliateDisclosure: 'Compiled from Semiotic Touchpoint Slip · Independent link.',
            isVerifiedUrl: true,
          },
        ]
      : [],
    verificationStatus: safeUrl ? 'partially_verified' : 'unverified',
    provenance: {
      originalUrl: safeUrl,
      uploader: 'Touchpoint Cabinet',
      collection: slipLabel,
      captureDate: new Date(slip.savedAt || Date.now()).toISOString().split('T')[0],
      sourcePermissions: 'Curator saved semiotic touchpoint',
      whySaved: slip.personalNote || slip.body || slipLabel,
      sourceEcosystemKind: 'touchpoint',
    },
    notes: slip.personalNote || slip.body || undefined,
  };
}

/**
 * Extracts a Zine's primary Semiotic Touchpoint Object into The Edit Source Registry
 * so touchpoints across multiple zines can be compiled into one Edit or cross-linked.
 */
export function buildEditObjectFromZineTouchpoint(zine: ZineMetadata): EditObject | null {
  const obj = zine.content?.semioticTouchpoints?.object;
  if (!obj || !obj.title?.trim()) return null;

  const rawUrl =
    (obj as SemioticTouchpointObject & { shoppableUrl?: string; sourceUrl?: string })
      .shoppableUrl ||
    (obj as SemioticTouchpointObject & { sourceUrl?: string }).sourceUrl ||
    obj.sourceUri;
  const safeUrl = sanitizeCardExternalUrl(rawUrl);
  const inferredPrice = extractNumericPrice(obj.provenanceOrPrice || obj.description);
  const starTag = toStarTagSlug(obj.title);

  return {
    id: `dossier_ztp_${zine.id}`,
    kind: safeUrl ? 'product' : 'reference',
    title: obj.title.trim(),
    sourceIds: [zine.id],
    collectionIds: ['col_zine_touchpoints'],
    mediaIds: obj.imageUrl ? [`media_ztp_${zine.id}`] : [],
    mediaUrl: obj.imageUrl || zine.coverImageUrl || zine.content?.coverMediaUrl,
    category: obj.category || 'Zine Touchpoint Object',
    brandOrMaker: obj.sourceLabel || `Issue · ${zine.title}`,
    materials: obj.materialSubstrate || obj.provenanceOrPrice || undefined,
    starTag,
    attributes: {
      zineId: zine.id,
      zineTitle: zine.title,
      slipColor: 'yellow',
      signified: obj.signified,
      purchasePrice: inferredPrice,
    },
    semioticTags: [starTag, `*issue-${zine.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18)}`],
    ownershipStatus: safeUrl ? 'desired' : 'reference',
    evidenceIds: [`ev_ztp_${zine.id}`],
    evidenceRecords: [
      {
        id: `ev_ztp_${zine.id}`,
        kind: 'source_citation',
        claim: obj.description || obj.provocationNote || `Featured object touchpoint from "${zine.title}".`,
        sourceCitation: `Zine Semiotic Touchpoint · ${zine.title}`,
        sourceUrl: safeUrl,
        verifiedAt: new Date(zine.timestamp || Date.now()).toISOString(),
      },
    ],
    commerceOfferIds: safeUrl ? [`offer_ztp_${zine.id}`] : [],
    commerceOffers: safeUrl
      ? [
          {
            id: `offer_ztp_${zine.id}`,
            merchantName: obj.sourceLabel || new URL(safeUrl).hostname.replace(/^www\./, ''),
            merchantUrl: safeUrl,
            price: inferredPrice,
            currency: 'USD',
            availability: 'unknown',
            affiliateDisclosure: `Compiled from Zine "${zine.title}" · Independent link.`,
            isVerifiedUrl: true,
          },
        ]
      : [],
    verificationStatus: safeUrl ? 'partially_verified' : 'unverified',
    provenance: {
      originalUrl: safeUrl,
      uploader: 'Zine Archive',
      collection: `Zine Touchpoint · ${zine.title}`,
      captureDate: new Date(zine.timestamp || Date.now()).toISOString().split('T')[0],
      sourcePermissions: 'Author zine edition touchpoint',
      whySaved: obj.description || `Touchpoint object in ${zine.title}`,
      sourceEcosystemKind: 'zine',
    },
    notes: obj.description || obj.provenanceOrPrice || undefined,
  };
}

/**
 * Compiles an EditObject (commerce dossier or touchpoint specimen) into a structured card
 * that can be embedded directly inside any Mimi Zine.
 */
export function compileEditObjectToZineCard(
  obj: EditObject,
  context?: { editId?: string; editTitle?: string }
): ZineLinkedEditCard {
  const offer = obj.commerceOffers?.[0];
  const safeMerchantUrl = sanitizeCardExternalUrl(offer?.merchantUrl || obj.provenance?.originalUrl);
  const rawPrice =
    typeof offer?.price === 'number'
      ? offer.price
      : typeof obj.attributes?.purchasePrice === 'number'
      ? (obj.attributes.purchasePrice as number)
      : undefined;
  const wearCount =
    typeof obj.attributes?.wearCount === 'number'
      ? (obj.attributes.wearCount as number)
      : undefined;
  const costPerWear =
    rawPrice && rawPrice > 0 && wearCount && wearCount > 0
      ? Math.round(rawPrice / wearCount)
      : undefined;

  const isTouchpointSource =
    obj.provenance?.sourceEcosystemKind === 'touchpoint' ||
    obj.provenance?.sourceEcosystemKind === 'zine' ||
    (!safeMerchantUrl && (obj.kind === 'reference' || obj.kind === 'material'));

  const slipColorAttr = obj.attributes?.slipColor;
  const slipColor: 'yellow' | 'pink' | 'white' | undefined =
    slipColorAttr === 'yellow' || slipColorAttr === 'pink' || slipColorAttr === 'white'
      ? slipColorAttr
      : isTouchpointSource
      ? 'yellow'
      : undefined;

  const primaryEvidence = obj.evidenceRecords?.[0]?.claim;

  return {
    id: `edit_card_${obj.id}`,
    sourceEditId: context?.editId,
    sourceEditTitle: context?.editTitle,
    cardKind: isTouchpointSource && !offer?.merchantUrl ? 'touchpoint' : 'commerce',
    title: obj.title.trim(),
    brandOrMaker: obj.brandOrMaker || 'Independent Maker',
    category: obj.category || 'Curated Object',
    summary: (obj.notes || primaryEvidence || obj.provenance?.whySaved || '').trim() || undefined,
    materials: obj.materials || undefined,
    imageUrl: obj.mediaUrl || undefined,
    starTag: obj.starTag || undefined,
    merchantName: offer?.merchantName || (safeMerchantUrl ? obj.brandOrMaker : undefined),
    merchantUrl: safeMerchantUrl,
    price: rawPrice,
    currency: offer?.currency || 'USD',
    affiliateDisclosure:
      offer?.affiliateDisclosure ||
      (safeMerchantUrl ? 'Independent curated link from The Edit.' : undefined),
    wearCount,
    costPerWear,
    slipColor,
    verificationStatus: obj.verificationStatus,
    linkedAt: new Date().toISOString(),
  };
}

/**
 * Compiles a saved EditReport ProductMention into a ZineLinkedEditCard so zines
 * can import cards directly from previously saved Edit compilations.
 */
export function compileProductMentionToZineCard(
  mention: ProductMention,
  context?: { editId?: string; editTitle?: string }
): ZineLinkedEditCard {
  const safeMerchantUrl = sanitizeCardExternalUrl(mention.sourceUrl);
  return {
    id: `edit_card_${mention.productId || mention.productTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    sourceEditId: context?.editId,
    sourceEditTitle: context?.editTitle,
    cardKind: safeMerchantUrl || mention.purchasePrice ? 'commerce' : 'touchpoint',
    title: mention.productTitle,
    brandOrMaker: mention.brandOrMaker || 'Independent Maker',
    category: mention.category || 'Curated Object',
    summary: mention.curatorialOpinion || mention.observedFacts?.[0] || undefined,
    materials: mention.fiber || mention.weight || undefined,
    imageUrl: mention.imageUrl || undefined,
    starTag: mention.starTag || undefined,
    merchantName: mention.brandOrMaker || undefined,
    merchantUrl: safeMerchantUrl,
    price: mention.purchasePrice,
    currency: 'USD',
    affiliateDisclosure: mention.affiliateDisclosure || undefined,
    wearCount: mention.wearCount,
    costPerWear: mention.costPerWear,
    verificationStatus: safeMerchantUrl ? 'verified' : 'partially_verified',
    linkedAt: new Date().toISOString(),
  };
}

/**
 * Merges compiled Touchpoint & Commerce cards into a target Zine, deduplicating by card ID
 * (or normalized title + maker), and optionally syncing the primary card into the Zine's
 * Yellow Object Semiotic Touchpoint slot.
 */
export function mergeLinkedEditCardsIntoZine(
  zine: ZineMetadata,
  incomingCards: ZineLinkedEditCard[],
  options?: { syncPrimaryTouchpointObject?: boolean }
): { updatedZine: ZineMetadata; addedCount: number; updatedCount: number } {
  const existing = Array.isArray(zine.content?.linkedEditCards)
    ? [...zine.content.linkedEditCards]
    : [];
  const next = [...existing];
  let addedCount = 0;
  let updatedCount = 0;

  for (const card of incomingCards) {
    if (!card || !card.title?.trim()) continue;
    const normTitle = card.title.trim().toLowerCase();
    const normMaker = (card.brandOrMaker || '').trim().toLowerCase();
    const idx = next.findIndex(
      (c) =>
        c.id === card.id ||
        (c.title.trim().toLowerCase() === normTitle &&
          (c.brandOrMaker || '').trim().toLowerCase() === normMaker)
    );
    if (idx >= 0) {
      next[idx] = { ...next[idx], ...card, linkedAt: new Date().toISOString() };
      updatedCount += 1;
    } else {
      next.push(card);
      addedCount += 1;
    }
  }

  let nextSemiotic = zine.content.semioticTouchpoints;
  const primaryCard = incomingCards[0];
  if (options?.syncPrimaryTouchpointObject && primaryCard) {
    const basePlate =
      nextSemiotic ||
      buildDefaultSemioticTouchpoints(zine.title, zine.tone, zine.content?.seedPrompt);
    const provenanceParts = [
      primaryCard.brandOrMaker,
      primaryCard.price ? `$${primaryCard.price}` : null,
      primaryCard.materials,
    ].filter(Boolean);

    nextSemiotic = {
      ...basePlate,
      object: {
        ...basePlate.object,
        id: primaryCard.id,
        title: primaryCard.title,
        category: primaryCard.category || basePlate.object.category,
        description: primaryCard.summary || basePlate.object.description,
        provenanceOrPrice: provenanceParts.join(' · ') || basePlate.object.provenanceOrPrice,
        sourceUri: primaryCard.merchantUrl || basePlate.object.sourceUri,
        sourceLabel:
          primaryCard.merchantName || primaryCard.brandOrMaker || basePlate.object.sourceLabel,
        imageUrl: primaryCard.imageUrl || basePlate.object.imageUrl,
        materialSubstrate: primaryCard.materials || basePlate.object.materialSubstrate,
      },
    };
  }

  const updatedZine: ZineMetadata = {
    ...zine,
    content: {
      ...zine.content,
      linkedEditCards: next,
      ...(nextSemiotic ? { semioticTouchpoints: nextSemiotic } : {}),
    },
  };

  return { updatedZine, addedCount, updatedCount };
}

export function removeLinkedEditCardFromZine(
  zine: ZineMetadata,
  cardId: string
): ZineMetadata {
  const existing = Array.isArray(zine.content?.linkedEditCards)
    ? zine.content.linkedEditCards
    : [];
  return {
    ...zine,
    content: {
      ...zine.content,
      linkedEditCards: existing.filter((c) => c.id !== cardId),
    },
  };
}
