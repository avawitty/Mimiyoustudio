export const ZINE_TITLE_MIN_LENGTH = 3;
export const ZINE_TITLE_NEAR_LIMIT_THRESHOLD = 100;
export const ZINE_TITLE_MAX_LENGTH = 120;

export type ZineTitleValidationStatus =
  | 'empty'
  | 'too-short'
  | 'valid'
  | 'near-limit'
  | 'too-long';

export interface ZineTitleValidationResult {
  status: ZineTitleValidationStatus;
  isValid: boolean;
  label: string;
  detail: string;
  length: number;
  trimmedLength: number;
  maxLength: number;
  remaining: number;
}

/**
 * Validates a zine title string and returns live character count metrics
 * along with explicit, accessible status messaging for the title bar input.
 */
export function validateZineTitle(rawValue: string): ZineTitleValidationResult {
  const safeValue = typeof rawValue === 'string' ? rawValue : '';
  const length = safeValue.length;
  const trimmedLength = safeValue.trim().length;
  const remaining = ZINE_TITLE_MAX_LENGTH - length;

  if (trimmedLength === 0) {
    return {
      status: 'empty',
      isValid: false,
      label: 'Title required',
      detail: `Enter at least ${ZINE_TITLE_MIN_LENGTH} characters`,
      length,
      trimmedLength,
      maxLength: ZINE_TITLE_MAX_LENGTH,
      remaining,
    };
  }

  if (trimmedLength < ZINE_TITLE_MIN_LENGTH) {
    const needed = ZINE_TITLE_MIN_LENGTH - trimmedLength;
    return {
      status: 'too-short',
      isValid: false,
      label: 'Too short',
      detail: `Add ${needed} more character${needed === 1 ? '' : 's'}`,
      length,
      trimmedLength,
      maxLength: ZINE_TITLE_MAX_LENGTH,
      remaining,
    };
  }

  if (length > ZINE_TITLE_MAX_LENGTH) {
    const over = length - ZINE_TITLE_MAX_LENGTH;
    return {
      status: 'too-long',
      isValid: false,
      label: 'Over limit',
      detail: `${over} character${over === 1 ? '' : 's'} over ${ZINE_TITLE_MAX_LENGTH} max`,
      length,
      trimmedLength,
      maxLength: ZINE_TITLE_MAX_LENGTH,
      remaining,
    };
  }

  if (length >= ZINE_TITLE_NEAR_LIMIT_THRESHOLD) {
    return {
      status: 'near-limit',
      isValid: true,
      label: 'Near limit',
      detail: `${remaining} character${remaining === 1 ? '' : 's'} remaining`,
      length,
      trimmedLength,
      maxLength: ZINE_TITLE_MAX_LENGTH,
      remaining,
    };
  }

  return {
    status: 'valid',
    isValid: true,
    label: 'Valid',
    detail: 'Ready for publication',
    length,
    trimmedLength,
    maxLength: ZINE_TITLE_MAX_LENGTH,
    remaining,
  };
}
