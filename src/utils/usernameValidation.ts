/**
 * Canonical Username / Curator Handle Validation Schema
 *
 * Synchronized verbatim across:
 * 1. Client forms (`OnboardingModal`, `UserProfileView`)
 * 2. Cloud persistence (`src/services/firebase.ts` atomic `/usernames/{handleKey}` transaction)
 * 3. `firebase-blueprint.json` schema definition
 * 4. `firestore.rules` (`isValidHandle` + `/usernames/{handleKey}` claim lock)
 */

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;

/**
 * Pattern enforced verbatim in firebase-blueprint.json & firestore.rules:
 * - Starts with lowercase ASCII letter [a-z]
 * - Ends with lowercase ASCII letter or digit [a-z0-9]
 * - Middle characters may include [a-z0-9._-]
 * - Total length 3..30 characters
 */
export const USERNAME_PATTERN_SOURCE = '^[a-z][a-z0-9._-]{1,28}[a-z0-9]$';
export const USERNAME_REGEX = new RegExp(USERNAME_PATTERN_SOURCE);

/**
 * Consecutive punctuation symbols (e.g. "..", "__", "--", "._") are disallowed
 * in both client validation and Firestore Security Rules.
 */
export const USERNAME_CONSECUTIVE_PUNCT_REGEX = /[._-]{2}/;

/**
 * Reserved system, security, and platform route handles.
 * Synchronized with `isReservedHandle()` in `firestore.rules`.
 */
export const RESERVED_USERNAMES = new Set<string>([
  'admin',
  'administrator',
  'root',
  'system',
  'support',
  'moderator',
  'mod',
  'staff',
  'security',
  'official',
  'mimi',
  'mimiyou',
  'mimi_you',
  'mimi.you',
  'proscenium',
  'studio',
  'tailor',
  'scry',
  'colophon',
  'null',
  'undefined',
  'ghost',
  'anonymous',
  'api',
  'auth',
  'login',
  'signup',
  'settings',
  'profile',
  'help',
  'billing',
  'stripe',
]);

export type UsernameValidationCode =
  | 'ok'
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'invalid_start'
  | 'invalid_end'
  | 'invalid_chars'
  | 'consecutive_punctuation'
  | 'reserved';

export interface UsernameValidationResult {
  valid: boolean;
  normalized: string;
  code: UsernameValidationCode;
  error?: string;
}

/**
 * Normalizes raw user input into the canonical handle format used as the
 * Firestore `/usernames/{handleKey}` document ID.
 */
export function normalizeUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function validateUsername(
  raw: string,
  options?: { allowFounderReserved?: boolean }
): UsernameValidationResult {
  const normalized = normalizeUsername(raw);

  if (!normalized) {
    return {
      valid: false,
      normalized,
      code: 'empty',
      error: 'Curator handle is required.',
    };
  }

  if (normalized.length < USERNAME_MIN_LENGTH) {
    return {
      valid: false,
      normalized,
      code: 'too_short',
      error: `Handle must be at least ${USERNAME_MIN_LENGTH} characters.`,
    };
  }

  if (normalized.length > USERNAME_MAX_LENGTH) {
    return {
      valid: false,
      normalized,
      code: 'too_long',
      error: `Handle cannot exceed ${USERNAME_MAX_LENGTH} characters.`,
    };
  }

  if (!/^[a-z]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      code: 'invalid_start',
      error: 'Handle must start with a letter (a-z).',
    };
  }

  if (!/[a-z0-9]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      code: 'invalid_end',
      error: 'Handle must end with a letter or number.',
    };
  }

  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      code: 'invalid_chars',
      error: 'Use only lowercase letters, numbers, dots (.), underscores (_), or hyphens (-).',
    };
  }

  if (USERNAME_CONSECUTIVE_PUNCT_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      code: 'consecutive_punctuation',
      error: 'Handle cannot contain consecutive dots, underscores, or hyphens.',
    };
  }

  if (!options?.allowFounderReserved && RESERVED_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      code: 'reserved',
      error: `The handle "@${normalized}" is reserved by Mimi.you.`,
    };
  }

  return {
    valid: true,
    normalized,
    code: 'ok',
  };
}

export function assertValidUsername(
  raw: string,
  options?: { allowFounderReserved?: boolean }
): string {
  const result = validateUsername(raw, options);
  if (!result.valid) {
    throw new Error(result.error || 'Invalid curator handle.');
  }
  return result.normalized;
}

/**
 * Ensures any legacy or auto-generated handle conforms to the strict Firebase handle schema.
 */
export function coerceSafeFallbackUsername(raw: string, seed = '01'): string {
  const normalized = normalizeUsername(raw)
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/[._-]{2,}/g, '_')
    .replace(/^[^a-z]+/, '')
    .replace(/[^a-z0-9]+$/, '')
    .slice(0, USERNAME_MAX_LENGTH);

  const check = validateUsername(normalized);
  if (check.valid) return check.normalized;

  const cleanSeed = String(seed || '01')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || '01';
  return `subject_${cleanSeed}`;
}
