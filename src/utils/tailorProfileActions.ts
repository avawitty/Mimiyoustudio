export type TailorProfileKind =
  | 'chromatic_theme'
  | 'influence_posture'
  | 'editorial_layout_preset'
  | 'custom_editorial_preset'
  | 'proof_version';

export interface TailorProfileDnaPayload<T = Record<string, unknown>> {
  schema: 'tailor.profile.dna.v1';
  exportedAt: string;
  profileType: TailorProfileKind;
  id: string;
  name: string;
  summary?: string;
  attributes?: Record<string, unknown>;
  dna: T;
}

/**
 * Generates a collision-safe display name for a cloned profile card.
 */
export function buildClonedProfileName(name: string, existingNames: string[]): string {
  const base = String(name || 'Profile')
    .replace(/\s*\(Copy(?:\s+\d+)?\)\s*$/i, '')
    .trim() || 'Profile';
  const taken = new Set(existingNames.map((n) => String(n || '').trim().toLowerCase()));
  const firstCandidate = `${base} (Copy)`;
  if (!taken.has(firstCandidate.toLowerCase())) return firstCandidate;

  let index = 2;
  while (taken.has(`${base} (Copy ${index})`.toLowerCase())) {
    index += 1;
  }
  return `${base} (Copy ${index})`;
}

/**
 * Builds a clean kebab-case filename for exported profile DNA JSON.
 */
export function slugifyProfileFilename(name: string, suffix = 'dna'): string {
  const slug = String(name || 'profile')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'profile'}-${suffix}.json`;
}

/**
 * Wraps profile metadata and calibration attributes into a canonical DNA export envelope.
 */
export function buildProfileDnaPayload<T>(params: {
  profileType: TailorProfileKind;
  id: string;
  name: string;
  summary?: string;
  attributes?: Record<string, unknown>;
  dna: T;
  exportedAt?: string;
}): TailorProfileDnaPayload<T> {
  return {
    schema: 'tailor.profile.dna.v1',
    exportedAt: params.exportedAt || new Date().toISOString(),
    profileType: params.profileType,
    id: params.id,
    name: params.name,
    ...(params.summary ? { summary: params.summary } : {}),
    ...(params.attributes ? { attributes: params.attributes } : {}),
    dna: params.dna,
  };
}

/**
 * Triggers a browser JSON download for a serialized Tailor profile DNA envelope.
 */
export function exportProfileDnaJson<T>(
  payload: TailorProfileDnaPayload<T>,
  filename?: string
): string {
  const resolvedName = filename || slugifyProfileFilename(payload.name);
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return resolvedName;
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = resolvedName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return resolvedName;
}
