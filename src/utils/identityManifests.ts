import {
  UserProfile,
  PublicIdentityManifest,
  PersonalizationManifest,
  AccountDataExport,
} from '../types';
import { migrateLegacyFrequency } from './editorialFrequency';

/**
 * Builds safe, shareable Public Identity Manifest (for Clique & friend discovery).
 * Strictly omits private keys, birth details, private taste nodes, and uncirculated works.
 */
export function buildPublicIdentityManifest(profile: UserProfile): PublicIdentityManifest {
  const interests: string[] = [];
  if (profile.tasteProfile?.keywords) {
    interests.push(
      ...profile.tasteProfile.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
    );
  }

  return {
    schemaVersion: 1,
    kind: 'mimi.public_identity',
    handle: profile.handle || 'subject_01',
    displayName: profile.displayName || `@${profile.handle || 'subject_01'}`,
    avatarUrl: profile.photoURL || profile.mimiCharacter?.profileImageUrl,
    isSwan: Boolean(profile.isSwan),
    cliqueRole: profile.cliqueRole || 'Witness',
    joinedDate: new Date(profile.createdAt || Date.now()).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    }),
    publicInterests: interests.slice(0, 8),
    sunSign:
      profile.celestialProfile?.enabled === true &&
      profile.celestialProfile?.isUserAuthorized !== false &&
      profile.celestialProfile?.influenceStrength !== 'Off' &&
      profile.celestialProfile?.sunSign?.trim()
        ? profile.celestialProfile.sunSign
        : undefined,
    verifiedAt: Date.now(),
  };
}

/**
 * Builds Personalization Manifest for exporting/importing aesthetic preferences.
 */
export function buildPersonalizationManifest(profile: UserProfile): PersonalizationManifest {
  const freq = migrateLegacyFrequency(profile.frequencyProfile || profile.aestheticFrequency);

  return {
    schemaVersion: 1,
    kind: 'mimi.personalization',
    frequency: {
      melancholy: freq.melancholy,
      irony: freq.irony,
      glamour: freq.glamour,
      grit: freq.grit,
      esotericism: freq.esotericism,
    },
    generation: {
      defaultTreatmentId: null,
      applyFrequencyToText: true,
      applyFrequencyToImages: true,
      preserveExplicitInstructions: true,
    },
    sharing: {
      shareTasteWithFriends: false,
      discoverableByHandle: Boolean(profile.discoverableByHandle),
    },
    tailorPreferences: {
      dominantArchetype: profile.tasteProfile?.dominant_archetypes?.[0],
      inspirations: profile.tasteProfile?.inspirations,
      keywords: profile.tasteProfile?.keywords,
      palette: profile.tasteProfile?.primary_palette?.[0],
    },
    updatedAt: Date.now(),
  };
}

/**
 * Builds complete Account Data Archive.
 * Redacts credentials, tokens, and raw secrets.
 */
export function buildAccountDataExport(
  profile: UserProfile,
  stats: {
    totalZinesCount: number;
    totalPocketItemsCount: number;
    friendsCount: number;
  }
): AccountDataExport {
  return {
    schemaVersion: 1,
    kind: 'mimi.account_archive',
    uid: profile.uid,
    handle: profile.handle,
    exportedAt: Date.now(),
    publicIdentity: buildPublicIdentityManifest(profile),
    personalization: buildPersonalizationManifest(profile),
    summary: stats,
  };
}

export interface ManifestValidationResult {
  valid: boolean;
  isValid: boolean;
  kind?: string;
  data?: any;
  errors: string[];
}

/**
 * Validates any imported JSON string or object against the 3 Mimi Manifest schemas.
 */
export function validateManifest(rawJson: string | object): ManifestValidationResult {
  if (!rawJson) {
    return { valid: false, isValid: false, errors: ['JSON content is empty.'] };
  }

  let parsed: any;
  if (typeof rawJson === 'string') {
    if (!rawJson.trim()) {
      return { valid: false, isValid: false, errors: ['JSON content is empty.'] };
    }
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return { valid: false, isValid: false, errors: ['Invalid JSON syntax. Please verify bracket closures.'] };
    }
  } else {
    parsed = rawJson;
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, isValid: false, errors: ['Root value must be an object.'] };
  }

  const errors: string[] = [];
  const kind = parsed.kind;

  if (kind === 'mimi.public_identity') {
    if (!parsed.handle) errors.push('Missing required field: "handle"');
    if (!parsed.displayName) errors.push('Missing required field: "displayName"');
    const ok = errors.length === 0;
    return { valid: ok, isValid: ok, kind, data: parsed, errors };
  }

  if (kind === 'mimi.personalization') {
    if (!parsed.frequency || typeof parsed.frequency !== 'object') {
      errors.push('Missing required object: "frequency"');
    } else {
      const keys = ['melancholy', 'irony', 'glamour', 'grit', 'esotericism'];
      for (const k of keys) {
        if (typeof parsed.frequency[k] !== 'number') {
          errors.push(`frequency.${k} must be a number between 0 and 100`);
        }
      }
    }
    const ok = errors.length === 0;
    return { valid: ok, isValid: ok, kind, data: parsed, errors };
  }

  if (kind === 'mimi.account_archive') {
    if (!parsed.uid) errors.push('Missing required field: "uid"');
    if (!parsed.publicIdentity) errors.push('Missing required section: "publicIdentity"');
    if (!parsed.personalization) errors.push('Missing required section: "personalization"');
    const ok = errors.length === 0;
    return { valid: ok, isValid: ok, kind, data: parsed, errors };
  }

  return {
    valid: false,
    isValid: false,
    errors: [
      `Unrecognized manifest kind: "${kind || 'undefined'}". Expected "mimi.public_identity", "mimi.personalization", or "mimi.account_archive".`,
    ],
  };
}
