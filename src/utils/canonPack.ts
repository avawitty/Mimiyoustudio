/**
 * MIMI CANON PACK - NON-TRAINING CULTURAL WORLD KNOWLEDGE SYSTEM
 * Guides retrieval and generation without requiring training on private archives.
 * Specification · November 9, 2026
 */

export interface CanonPackPermissions {
  allowPrivateUse: boolean;
  allowPublicPublication: boolean;
  expiresAt?: string;
  isRevoked: boolean;
}

export interface CanonPack {
  id: string;
  title: string;
  ownerId: string;
  version: number;
  provenanceSourceIds: string[];
  recurringSubjects: string[];
  recurringEnvironments: string[];
  recurringMotifs: string[];
  positiveConstraints: string[];
  negativeConstraints: string[];
  creatorKnowledgeLevel: 'novice' | 'practitioner' | 'curator' | 'academic';
  unacceptableFlatteningGuards: string[];
  permissions: CanonPackPermissions;
  updatedAt: string;
}

/**
 * Compile a Canon Pack into a provider-neutral prompt directive string.
 */
export function compileCanonPackDirective(pack: CanonPack): {
  systemPromptAddendum: string;
  negativePromptAddendum: string;
  isUsable: boolean;
} {
  if (pack.permissions.isRevoked) {
    return {
      systemPromptAddendum: '',
      negativePromptAddendum: '',
      isUsable: false,
    };
  }

  if (pack.permissions.expiresAt && new Date(pack.permissions.expiresAt) < new Date()) {
    return {
      systemPromptAddendum: '',
      negativePromptAddendum: '',
      isUsable: false,
    };
  }

  const systemPromptAddendum = [
    `[MIMI CANON PACK :: "${pack.title.toUpperCase()}"]`,
    `Knowledge Level: ${pack.creatorKnowledgeLevel.toUpperCase()}`,
    `Subjects: ${pack.recurringSubjects.join(', ')}`,
    `Environments: ${pack.recurringEnvironments.join(', ')}`,
    `Motifs: ${pack.recurringMotifs.join(', ')}`,
    `Positive Constraints: ${pack.positiveConstraints.join('; ')}`,
    `Flattening Safeguards: ${pack.unacceptableFlatteningGuards.join('; ')}`,
  ].join('\n');

  const negativePromptAddendum = pack.negativeConstraints.join(', ');

  return {
    systemPromptAddendum,
    negativePromptAddendum,
    isUsable: true,
  };
}

/**
 * Build default seed Canon Pack for Mimi Studio.
 */
export function buildDefaultCanonPack(ownerId: string = 'subject_01'): CanonPack {
  return {
    id: `canon_pack_scarpa_nous_${ownerId}`,
    title: 'Studio Nous Cultural Canon Pack',
    ownerId,
    version: 1,
    provenanceSourceIds: ['mio_src_scarpa', 'scarpa_monograph_01'],
    recurringSubjects: ['Travertine Column', 'Istrian Stone Threshold', 'Unhemmed Boiled Wool Column'],
    recurringEnvironments: ['Querini Stampalia Venetian Courtyard', 'Darkroom Safelight Gallery'],
    recurringMotifs: ['Monastic Brutalism', 'Silver Halide 35mm Grain', 'Chiaroscuro Side Light'],
    positiveConstraints: [
      'Render with 300gsm uncoated rag border rules',
      'Maintain deep shadow falloff and high structural contrast',
    ],
    negativeConstraints: [
      'oversaturated neon bloom',
      'glossy plastic glare',
      'generic cartoon flattening',
      'stock photo studio gradient',
    ],
    creatorKnowledgeLevel: 'curator',
    unacceptableFlatteningGuards: [
      'Never reduce Scarpa water joints to decorative gold trim',
      'Never replace tactile rag paper texture with smooth digital blur',
    ],
    permissions: {
      allowPrivateUse: true,
      allowPublicPublication: true,
      isRevoked: false,
    },
    updatedAt: new Date().toISOString(),
  };
}
