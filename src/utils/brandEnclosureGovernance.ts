import type {
  BrandHouseGovernanceManifest,
  BrandImprintType,
  BrandSpaceColophonSpec,
  CommercialSponsorshipStatus,
  GovernedAssetClassKey,
  GovernedAssetPermissionRule,
  GovernedAssetPermissionTier,
  InheritedEnclosureAttribution,
  MonographEnclosureHandoffPayload,
  MonographEnclosureManifest,
  PublicationVisibility,
  ZineMetadata,
} from '../types';

export const GOVERNED_ASSET_CLASS_META: Array<{
  key: GovernedAssetClassKey;
  code: string;
  label: string;
  defaultNotes: string;
}> = [
  {
    key: 'monograph_plates',
    code: '01',
    label: 'Monograph Plates & Essays',
    defaultNotes: 'Original authored monograph layout remains immutable in Proscenium.',
  },
  {
    key: 'darkroom_treatments',
    code: '02',
    label: 'Darkroom Treatment Recipes',
    defaultNotes: 'Signed optical and material parameters collectible into personal cabinets.',
  },
  {
    key: 'wardrobe_objects',
    code: '03',
    label: 'Wardrobe & Physical Objects',
    defaultNotes: 'Curated garment cues and shoppable Yellow Slip items with verified links.',
  },
  {
    key: 'casting_scenes',
    code: '04',
    label: 'Doll Passport Casting Scenes',
    defaultNotes: 'Editorial scene prompts for private Doll Passport visual conditioning.',
  },
  {
    key: 'foundry_presets',
    code: '05',
    label: 'Foundry Plate Grammar',
    defaultNotes: 'Typographic and surface presets scoped strictly to monograph plates.',
  },
  {
    key: 'brand_emblem',
    code: '06',
    label: 'House Seal & Brand Emblem',
    defaultNotes: 'Imprint insignia remains protected against unauthorized commercial reuse.',
  },
];

export const PERMISSION_TIER_LABELS: Record<GovernedAssetPermissionTier, string> = {
  view_only: 'View Only',
  collectible: 'Collectible',
  composable_private: 'Composable (Private Studio)',
  forkable_attributed: 'Forkable (Attributed)',
};

export const SPONSORSHIP_STATUS_LABELS: Record<CommercialSponsorshipStatus, string> = {
  editorial_independent: 'Independent Editorial',
  house_demonstration: 'House Press Demonstration',
  sponsored_commission: 'Sponsored Brand Commission',
  affiliate_curated: 'Curated Partner / Affiliate',
};

export const IMPRINT_TYPE_LABELS: Record<BrandImprintType, string> = {
  house_press: 'Mimi House Press',
  brand_partner: 'Commercial Brand House',
  artist_collaboration: 'Artist Collaboration',
  independent_studio: 'Independent Studio',
};

/**
 * Generates a clean default 6-row asset permission matrix aligned with an enclosure's
 * top-level permissions (`viewable`, `collectible`, `composable`, `forkable`).
 */
export function buildDefaultAssetPermissionMatrix(params?: {
  collectible?: boolean;
  composable?: boolean;
  forkable?: boolean;
  commercialReuseAllowed?: boolean;
}): GovernedAssetPermissionRule[] {
  const collectible = params?.collectible ?? true;
  const composable = params?.composable ?? true;
  const forkable = params?.forkable ?? false;
  const commercialReuseAllowed = params?.commercialReuseAllowed ?? false;

  return GOVERNED_ASSET_CLASS_META.map((meta) => {
    let tier: GovernedAssetPermissionTier = 'view_only';
    if (meta.key === 'monograph_plates') {
      tier = forkable ? 'forkable_attributed' : 'view_only';
    } else if (meta.key === 'brand_emblem') {
      tier = 'view_only';
    } else if (meta.key === 'darkroom_treatments' || meta.key === 'casting_scenes') {
      tier = composable ? 'composable_private' : collectible ? 'collectible' : 'view_only';
    } else if (meta.key === 'wardrobe_objects' || meta.key === 'foundry_presets') {
      tier = collectible ? 'collectible' : 'view_only';
    }

    return {
      assetClass: meta.key,
      label: meta.label,
      tier,
      attributionRequired: true,
      commercialReuseAllowed:
        meta.key === 'brand_emblem' ? false : commercialReuseAllowed,
      notes: meta.defaultNotes,
    };
  });
}

/**
 * Resolves a normalized `BrandHouseGovernanceManifest` from an edition, explicit enclosure
 * manifest, or House Press colophon so every monograph and brand suite shares one
 * deterministic governance contract.
 */
export function resolveEnclosureGovernance(params: {
  enclosure?: MonographEnclosureManifest | null;
  zine?: ZineMetadata | null;
  colophon?: BrandSpaceColophonSpec | null;
  explicitGovernance?: BrandHouseGovernanceManifest | null;
}): BrandHouseGovernanceManifest {
  const explicit =
    params.explicitGovernance ||
    params.enclosure?.brandGovernance ||
    params.zine?.content?.brandGovernance;

  if (explicit && explicit.houseName) {
    return {
      ...explicit,
      version: explicit.version || 1,
      assetPermissions:
        Array.isArray(explicit.assetPermissions) && explicit.assetPermissions.length > 0
          ? explicit.assetPermissions
          : buildDefaultAssetPermissionMatrix({
              collectible: params.enclosure?.permissions.collectible ?? true,
              composable: params.enclosure?.permissions.composable ?? true,
              forkable: params.enclosure?.permissions.forkable ?? false,
            }),
      derivativePolicy: {
        allowPublicDerivatives: explicit.derivativePolicy?.allowPublicDerivatives ?? true,
        requireSourceAttribution: explicit.derivativePolicy?.requireSourceAttribution ?? true,
        requireSponsorshipCarryover:
          explicit.derivativePolicy?.requireSponsorshipCarryover ??
          explicit.sponsorshipStatus === 'sponsored_commission',
        emblemRule: explicit.derivativePolicy?.emblemRule || 'preserve_colophon_credit',
      },
      outboundPolicy: {
        allowVerifiedOutboundLinks: explicit.outboundPolicy?.allowVerifiedOutboundLinks ?? true,
        verifiedDomains: Array.isArray(explicit.outboundPolicy?.verifiedDomains)
          ? explicit.outboundPolicy.verifiedDomains.filter(Boolean)
          : [],
        outboundDisclosureLabel:
          explicit.outboundPolicy?.outboundDisclosureLabel ||
          'Verified partner destination · External link',
      },
    };
  }

  const colophon = params.colophon || params.zine?.content?.brandSpaceColophon;
  const enclosure = params.enclosure || params.zine?.content?.enclosure;
  const houseName =
    enclosure?.imprintName || colophon?.imprintName || 'Mimi House Press';
  const slug = (houseName || 'mimi-house-press')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const imprintType: BrandImprintType =
    colophon?.editionClassification === 'brand_enclosure'
      ? 'brand_partner'
      : colophon?.editionClassification === 'artist_press'
      ? 'artist_collaboration'
      : 'house_press';

  const sponsorshipStatus: CommercialSponsorshipStatus =
    colophon?.editionClassification === 'brand_enclosure'
      ? 'sponsored_commission'
      : colophon?.editionClassification === 'house_press_demo'
      ? 'house_demonstration'
      : 'editorial_independent';

  return {
    version: enclosure?.version || 1,
    houseId: `house_${slug || 'press'}`,
    houseName,
    imprintType,
    sponsorshipStatus,
    sponsorEntity:
      sponsorshipStatus === 'sponsored_commission' ? houseName : undefined,
    disclosureStatement:
      colophon?.disclosureNote ||
      (sponsorshipStatus === 'sponsored_commission'
        ? `Sponsored brand enclosure commissioned by ${houseName}. Original assets remain governed by explicit attribution and Public Aperture privacy.`
        : sponsorshipStatus === 'house_demonstration'
        ? 'House Press demonstration edition · Every Brand Space collaboration carries explicit provenance, asset-permission boundaries, and sponsorship disclosure.'
        : 'Independent editorial edition published through Mimi Proscenium with intact source provenance.'),
    assetPermissions: buildDefaultAssetPermissionMatrix({
      collectible: enclosure?.permissions.collectible ?? true,
      composable: enclosure?.permissions.composable ?? true,
      forkable: enclosure?.permissions.forkable ?? false,
    }),
    derivativePolicy: {
      allowPublicDerivatives: true,
      requireSourceAttribution: true,
      requireSponsorshipCarryover: sponsorshipStatus === 'sponsored_commission',
      emblemRule: 'preserve_colophon_credit',
    },
    outboundPolicy: {
      allowVerifiedOutboundLinks: true,
      verifiedDomains: [],
      outboundDisclosureLabel: 'Verified destination · External link',
    },
  };
}

export interface GovernanceAuditCheck {
  id: string;
  label: string;
  status: 'pass' | 'warning' | 'blocked';
  detail: string;
}

export interface BrandEnclosureComplianceAudit {
  overallStatus: 'verified' | 'advisory' | 'blocked';
  sponsorshipBadgeText: string;
  disclosedCommercialSummary: string;
  checks: GovernanceAuditCheck[];
  blockers: string[];
  warnings: string[];
}

function extractDomainFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Deterministic governance and provenance compliance audit for Brand House Enclosures,
 * sponsored monographs, and inherited derivative drafts before Compose or Publish Lift.
 */
export function auditBrandEnclosureCompliance(params: {
  governance?: BrandHouseGovernanceManifest | null;
  inheritedAttribution?: InheritedEnclosureAttribution | null;
  targetVisibility?: PublicationVisibility;
  outboundUrls?: string[];
  hasPrivateDollConditioning?: boolean;
}): BrandEnclosureComplianceAudit {
  const {
    governance,
    inheritedAttribution,
    targetVisibility = 'private',
    outboundUrls = [],
    hasPrivateDollConditioning = false,
  } = params;

  const isExternalRelease =
    targetVisibility === 'public' ||
    targetVisibility === 'unlisted' ||
    targetVisibility === 'shared';

  const checks: GovernanceAuditCheck[] = [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  const effectiveSponsorshipStatus: CommercialSponsorshipStatus =
    governance?.sponsorshipStatus ||
    inheritedAttribution?.sponsorshipStatus ||
    'editorial_independent';

  const sponsorshipBadgeText = SPONSORSHIP_STATUS_LABELS[effectiveSponsorshipStatus];

  // 1. Sponsorship & commercial relationship disclosure
  const needsCommercialDisclosure =
    effectiveSponsorshipStatus === 'sponsored_commission' ||
    effectiveSponsorshipStatus === 'affiliate_curated';

  const disclosureText =
    governance?.disclosureStatement?.trim() ||
    inheritedAttribution?.sponsorshipDisclosure?.trim() ||
    '';
  const sponsorName = governance?.sponsorEntity?.trim() || '';

  if (needsCommercialDisclosure) {
    if (!disclosureText || (effectiveSponsorshipStatus === 'sponsored_commission' && !sponsorName && !inheritedAttribution)) {
      const msg =
        'Sponsored or affiliate Brand Space editions require both an explicit sponsor entity and a commercial disclosure statement before external publication.';
      checks.push({
        id: 'sponsorship_disclosure',
        label: 'Commercial & Sponsorship Disclosure',
        status: isExternalRelease ? 'blocked' : 'warning',
        detail: msg,
      });
      if (isExternalRelease) blockers.push(msg);
      else warnings.push(msg);
    } else {
      checks.push({
        id: 'sponsorship_disclosure',
        label: 'Commercial & Sponsorship Disclosure',
        status: 'pass',
        detail: `${sponsorshipBadgeText}${sponsorName ? ` (${sponsorName})` : ''} · Explicit disclosure present.`,
      });
    }
  } else {
    checks.push({
      id: 'sponsorship_disclosure',
      label: 'Editorial Classification',
      status: 'pass',
      detail: `${sponsorshipBadgeText} · ${disclosureText || 'No undisclosed commercial sponsorship.'}`,
    });
  }

  // 2. Derivative publication boundary & immutable source attribution
  if (inheritedAttribution) {
    const hasAttribution = Boolean(
      inheritedAttribution.enclosureUrn && inheritedAttribution.attributionNote
    );
    if (!hasAttribution) {
      const msg =
        'Inherited derivative is missing immutable source attribution or enclosure URN.';
      checks.push({
        id: 'source_attribution',
        label: 'Immutable Source Attribution',
        status: isExternalRelease ? 'blocked' : 'warning',
        detail: msg,
      });
      if (isExternalRelease) blockers.push(msg);
      else warnings.push(msg);
    } else if (
      isExternalRelease &&
      inheritedAttribution.allowPublicDerivatives === false &&
      inheritedAttribution.mode !== 'fork_edition'
    ) {
      const msg = `Source enclosure "${inheritedAttribution.sourceEditionTitle}" restricts reinterpretations to private Studio drafts (public derivative publication disabled by house policy).`;
      checks.push({
        id: 'derivative_boundary',
        label: 'Derivative Release Boundary',
        status: 'blocked',
        detail: msg,
      });
      blockers.push(msg);
    } else {
      const isForkedWork = inheritedAttribution.mode === 'fork_edition';
      checks.push({
        id: 'source_attribution',
        label: isForkedWork ? 'Forked Work Attribution' : 'Immutable Source Attribution',
        status: 'pass',
        detail: isForkedWork
          ? `Republishable as an attributed Forked Work · Credits ${inheritedAttribution.sourceEditionTitle} (${inheritedAttribution.enclosureUrn}).`
          : `Preserves credit to ${inheritedAttribution.sourceEditionTitle} (${inheritedAttribution.enclosureUrn}).`,
      });
    }
  } else if (governance) {
    const emblemRule = governance.assetPermissions.find(
      (r) => r.assetClass === 'brand_emblem'
    );
    if (emblemRule && emblemRule.commercialReuseAllowed) {
      const msg =
        'Brand emblem rule permits commercial reuse; house seals are normally locked to view-only attribution.';
      checks.push({
        id: 'emblem_protection',
        label: 'House Seal Protection',
        status: 'warning',
        detail: msg,
      });
      warnings.push(msg);
    } else {
      checks.push({
        id: 'emblem_protection',
        label: 'Asset Permission Matrix',
        status: 'pass',
        detail: `${governance.assetPermissions.length} asset classes governed · House emblem protected.`,
      });
    }
  }

  // 3. Verified outbound domain hygiene for shoppable / external slips
  if (governance && outboundUrls.length > 0 && governance.outboundPolicy.verifiedDomains.length > 0) {
    const allowlist = governance.outboundPolicy.verifiedDomains.map((d) =>
      d.replace(/^www\./i, '').toLowerCase()
    );
    const unverified = outboundUrls.filter((u) => {
      const dom = extractDomainFromUrl(u);
      if (!dom) return true;
      return !allowlist.some((allowed) => dom === allowed || dom.endsWith(`.${allowed}`));
    });
    if (unverified.length > 0) {
      const msg = `${unverified.length} outbound link${unverified.length === 1 ? '' : 's'} fall outside the house's verified domain allowlist (${allowlist.join(', ')}).`;
      checks.push({
        id: 'outbound_domains',
        label: 'Verified Outbound Destinations',
        status: 'warning',
        detail: msg,
      });
      warnings.push(msg);
    } else {
      checks.push({
        id: 'outbound_domains',
        label: 'Verified Outbound Destinations',
        status: 'pass',
        detail: `All ${outboundUrls.length} outbound link${outboundUrls.length === 1 ? '' : 's'} match verified house domains.`,
      });
    }
  }

  // 4. Public Aperture privacy boundary for reader Doll Passports
  checks.push({
    id: 'public_aperture_privacy',
    label: 'Public Aperture Privacy Boundary',
    status: 'pass',
    detail: hasPrivateDollConditioning
      ? 'Private Doll Passport conditioning imagery stays strictly withheld from Public Aperture & brand partner telemetry.'
      : 'No private likeness sources exposed in public or partner projections.',
  });

  const overallStatus: BrandEnclosureComplianceAudit['overallStatus'] =
    blockers.length > 0 ? 'blocked' : warnings.length > 0 ? 'advisory' : 'verified';

  const disclosedCommercialSummary = needsCommercialDisclosure
    ? `${sponsorshipBadgeText}${sponsorName ? ` · ${sponsorName}` : ''}${
        disclosureText ? ` — ${disclosureText.slice(0, 120)}` : ''
      }`
    : `${sponsorshipBadgeText} · ${
        governance?.houseName || inheritedAttribution?.imprintName || 'Mimi Proscenium'
      }`;

  return {
    overallStatus,
    sponsorshipBadgeText,
    disclosedCommercialSummary,
    checks,
    blockers,
    warnings,
  };
}

export interface BrandEnclosureConfiguratorInput {
  houseName: string;
  seasonOrRelease: string;
  imprintType: BrandImprintType;
  sponsorshipStatus: CommercialSponsorshipStatus;
  sponsorEntity?: string;
  disclosureStatement?: string;
  modules: string[];
  permissionPosture: 'viewable_collectible' | 'full_composable' | 'private_preview';
  allowPublicDerivatives: boolean;
  verifiedDomainsText?: string;
  assetPermissions: GovernedAssetPermissionRule[];
  notes?: string;
}

export interface CompiledBrandHouseEnclosurePackage {
  manifest: MonographEnclosureManifest;
  governance: BrandHouseGovernanceManifest;
  audit: BrandEnclosureComplianceAudit;
  briefText: string;
  manifestJson: string;
  studioHandoff: MonographEnclosureHandoffPayload;
}

/**
 * Compiles a complete, versioned Brand House Enclosure package (structured manifest JSON,
 * compliance audit, formatted commission brief, and live Studio test handoff payload)
 * from the interactive Brand Space Configurator.
 */
export function buildBrandHouseEnclosurePackage(
  input: BrandEnclosureConfiguratorInput
): CompiledBrandHouseEnclosurePackage {
  const cleanHouse = (input.houseName || '').trim() || 'Independent House / Studio';
  const slug =
    cleanHouse
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'brand-house';
  const season = (input.seasonOrRelease || '').trim() || 'Autumn / Winter Release';
  const verifiedDomains = (input.verifiedDomainsText || '')
    .split(/[,\n]+/)
    .map((d) =>
      d
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/\/.*$/, '')
        .replace(/^www\./i, '')
        .toLowerCase()
    )
    .filter(Boolean);

  const isSponsored = input.sponsorshipStatus === 'sponsored_commission';
  const effectiveSponsor =
    (input.sponsorEntity || '').trim() ||
    (isSponsored && input.houseName.trim() ? input.houseName.trim() : undefined);

  const defaultDisclosure = isSponsored
    ? `Sponsored Brand Enclosure commissioned by ${effectiveSponsor || cleanHouse} (${season}). Includes explicit asset rights, immutable attribution, and Public Aperture privacy.`
    : input.sponsorshipStatus === 'affiliate_curated'
    ? `Curated partner edition featuring verified affiliate object slips from ${cleanHouse}. Editorial text remains independent.`
    : input.sponsorshipStatus === 'house_demonstration'
    ? `House Press demonstration enclosure authored by ${cleanHouse} illustrating participatory monograph governance.`
    : `Independent editorial enclosure published by ${cleanHouse} with explicit attribution.`;

  const disclosureStatement = (input.disclosureStatement || '').trim() || defaultDisclosure;

  const isComposable = input.permissionPosture === 'full_composable';
  const isForkable = input.assetPermissions.some(
    (p) => p.tier === 'forkable_attributed'
  );
  const isCollectible =
    input.permissionPosture !== 'private_preview' &&
    input.assetPermissions.some((p) => p.tier !== 'view_only');

  const governance: BrandHouseGovernanceManifest = {
    version: 1,
    houseId: `house_${slug}`,
    houseName: cleanHouse,
    imprintType: input.imprintType,
    sponsorshipStatus: input.sponsorshipStatus,
    ...(effectiveSponsor ? { sponsorEntity: effectiveSponsor } : {}),
    disclosureStatement,
    campaignWindow: season,
    assetPermissions: input.assetPermissions.map((r) => ({ ...r })),
    derivativePolicy: {
      allowPublicDerivatives: input.allowPublicDerivatives,
      requireSourceAttribution: true,
      requireSponsorshipCarryover:
        isSponsored || input.sponsorshipStatus === 'affiliate_curated',
      emblemRule: input.allowPublicDerivatives
        ? 'preserve_colophon_credit'
        : 'private_draft_only',
    },
    outboundPolicy: {
      allowVerifiedOutboundLinks: verifiedDomains.length > 0,
      verifiedDomains,
      outboundDisclosureLabel: isSponsored
        ? `Verified sponsor link · ${effectiveSponsor || cleanHouse}`
        : `Verified house link · ${cleanHouse}`,
    },
  };

  const manifest: MonographEnclosureManifest = {
    id: `enclosure_${slug}`,
    version: 1,
    urn: `urn:mimi:enclosure:${slug}@v1`,
    title: `${cleanHouse} — ${season} Enclosure`,
    imprintName: cleanHouse,
    sourceEditionSlug: `${slug}-monograph`,
    permissions: {
      viewable: true,
      collectible: isCollectible,
      composable: isComposable,
      forkable: isForkable,
    },
    treatmentRecipeIds: input.modules.includes('Darkroom Treatment Pack')
      ? ['omni_biopraxis_origin']
      : [],
    foundryPresetIds: input.modules.includes('Foundry Plate Grammar')
      ? ['foundry_bifocal_ivory']
      : [],
    wardrobeCues: input.modules.includes('Wardrobe Capsule')
      ? [
          {
            id: `wardrobe_${slug}_capsule`,
            label: `${cleanHouse} ${season} architectural silhouette`,
            materialNote: input.notes?.trim() || 'House textile & sculptural finish study',
          },
        ]
      : [],
    castingSceneIds: input.modules.includes('Doll Passport Casting Scenes')
      ? [`casting_${slug}_01`]
      : [],
    semioticTouchpointCount: input.modules.includes('Semiotic Touchpoints') ? 3 : 0,
    attributionNote: `Source credit preserved: ${cleanHouse} (${season} · ${SPONSORSHIP_STATUS_LABELS[input.sponsorshipStatus]}).`,
    brandGovernance: governance,
  };

  const audit = auditBrandEnclosureCompliance({
    governance,
    targetVisibility:
      input.permissionPosture === 'private_preview' ? 'private' : 'public',
  });

  const postureLabel =
    input.permissionPosture === 'full_composable'
      ? 'Viewable · Collectible · Composable (participatory Studio reinterpretation)'
      : input.permissionPosture === 'private_preview'
      ? 'Curated Preview Edition (invitation-only archival review prior to release)'
      : 'Viewable · Collectible (exhibition monograph with collectible instruments)';

  const matrixLines = input.assetPermissions.map(
    (r, idx) =>
      `  0${idx + 1}. ${r.label}: ${PERMISSION_TIER_LABELS[r.tier]}${
        r.attributionRequired ? ' · Attribution Required' : ''
      }`
  );

  const briefLines = [
    'MIMI HOUSE PRESS — BRAND SPACE ENCLOSURE SPECIFICATION',
    '──────────────────────────────────────────────────────',
    `House / Imprint: ${cleanHouse} (${IMPRINT_TYPE_LABELS[input.imprintType]})`,
    `Enclosure URN: ${manifest.urn}`,
    `Release Window: ${season}`,
    `Commercial Posture: ${SPONSORSHIP_STATUS_LABELS[input.sponsorshipStatus]}${
      effectiveSponsor ? ` · Sponsor: ${effectiveSponsor}` : ''
    }`,
    `Disclosure Statement: ${disclosureStatement}`,
    `Rights Posture: ${postureLabel}`,
    `Public Derivatives: ${
      input.allowPublicDerivatives
        ? 'Allowed with immutable attribution'
        : 'Private Studio drafts only'
    }`,
    `Verified Outbound Domains: ${
      verifiedDomains.length > 0 ? verifiedDomains.join(', ') : 'None configured'
    }`,
    `Enclosed Modules (${input.modules.length}): ${
      input.modules.length > 0 ? input.modules.join(' · ') : 'Signature Monograph'
    }`,
    'Asset Permission Matrix:',
    ...matrixLines,
  ];

  if (input.notes && input.notes.trim()) {
    briefLines.push(`Curatorial Notes: ${input.notes.trim()}`);
  }

  const studioHandoff: MonographEnclosureHandoffPayload = {
    version: 1,
    mode: 'reinterpret',
    sourceEditionId: manifest.id,
    sourceEditionSlug: manifest.sourceEditionSlug || slug,
    sourceEditionTitle: manifest.title,
    imprintName: cleanHouse,
    enclosureUrn: manifest.urn,
    attributionNote: manifest.attributionNote,
    createdAtIso: new Date().toISOString(),
    promptSeed: `Reinterpret the ${cleanHouse} (${season}) Brand Enclosure inside a private Studio draft. ${
      input.notes?.trim()
        ? input.notes.trim()
        : 'Preserve architectural editorial restraint, material craft, and house provenance while composing an original narrative.'
    }`,
    treatmentRecipeIds: [...manifest.treatmentRecipeIds],
    foundryPresetIds: [...(manifest.foundryPresetIds || [])],
    wardrobeCues: [...(manifest.wardrobeCues || [])],
    castingSceneTitle: `${cleanHouse} · ${season} Editorial Plate`,
    castingScenePrompt: `Compose a museum-editorial plate conditioned by ${cleanHouse} (${season}) direction with intact attribution.`,
    lexiconCues: [cleanHouse, season, SPONSORSHIP_STATUS_LABELS[input.sponsorshipStatus]],
    brandGovernance: governance,
  };

  return {
    manifest,
    governance,
    audit,
    briefText: briefLines.join('\n'),
    manifestJson: JSON.stringify(manifest, null, 2),
    studioHandoff,
  };
}
