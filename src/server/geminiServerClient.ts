import { GoogleGenAI } from '@google/genai';

function isMimiSovereignTokenValue(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().startsWith('mimi_sov_');
}

export interface GeminiKeyValidationResult {
  isValid: boolean;
  error?: string;
  key?: string;
}

/**
 * Validates the GEMINI_API_KEY from environment variables or custom overrides.
 * Ensures the key is non-empty, sanitized, and not an accidental placeholder.
 */
export function validateGeminiApiKey(
  customKey?: string,
  options?: { allowPlatformFallback?: boolean }
): GeminiKeyValidationResult {
  const allowFallback = options?.allowPlatformFallback !== false;
  const trimmedCustom = typeof customKey === 'string' ? customKey.trim() : '';

  if (trimmedCustom && isMimiSovereignTokenValue(trimmedCustom)) {
    return {
      isValid: false,
      error: 'Invalid token: a Mimi Key (mimi_sov_...) cannot be used as a Google Gemini BYOK provider key.',
    };
  }

  const candidateKey = trimmedCustom
    ? trimmedCustom
    : allowFallback && typeof process !== 'undefined' && process.env?.GEMINI_API_KEY
    ? process.env.GEMINI_API_KEY.trim()
    : '';

  if (!candidateKey) {
    return {
      isValid: false,
      error: allowFallback
        ? 'GEMINI_API_KEY is not defined. Please configure it in your environment variables or Settings > Secrets.'
        : 'BYOK Gemini API key is required and platform-funded fallback is disabled.',
    };
  }

  const placeholderPatterns = [
    /^YOUR_API_KEY$/i,
    /^UNDEFINED$/i,
    /^NULL$/i,
    /^PLACEHOLDER$/i,
    /^CHANGE_ME$/i,
    /^MOCK_/i,
  ];

  if (
    candidateKey.startsWith('mimi_sov_') ||
    placeholderPatterns.some((p) => p.test(candidateKey)) ||
    candidateKey.length < 8
  ) {
    return {
      isValid: false,
      error: 'GEMINI_API_KEY appears to be an unconfigured placeholder or invalid token.',
    };
  }

  return {
    isValid: true,
    key: candidateKey,
  };
}

/**
 * Checks whether a valid Gemini API key is available in the current environment.
 */
export function isGeminiConfigured(
  customKey?: string,
  options?: { allowPlatformFallback?: boolean }
): boolean {
  return validateGeminiApiKey(customKey, options).isValid;
}

/**
 * Securely configures and returns the @google/genai GoogleGenAI SDK client on the server side.
 * When `allowPlatformFallback: false` is passed (BYOK execution), rejects empty/invalid keys
 * without ever falling back to `process.env.GEMINI_API_KEY`.
 */
export function configureServerGeminiClient(
  customKey?: string,
  options?: {
    userAgent?: string;
    allowPlatformFallback?: boolean;
    apiVersion?: string;
    timeout?: number;
    vertexai?: boolean;
  }
): GoogleGenAI {
  const validation = validateGeminiApiKey(customKey, {
    allowPlatformFallback: options?.allowPlatformFallback,
  });
  if (!validation.isValid || !validation.key) {
    throw new Error(
      `Failed to initialize Gemini SDK client: ${validation.error || 'Invalid API Key'}`
    );
  }

  return new GoogleGenAI({
    apiKey: validation.key,
    ...(options?.vertexai ? { vertexai: true } : {}),
    ...(options?.apiVersion ? { apiVersion: options.apiVersion } : {}),
    httpOptions: {
      ...(options?.apiVersion ? { apiVersion: options.apiVersion } : {}),
      ...(typeof options?.timeout === 'number' ? { timeout: options.timeout } : {}),
      headers: {
        'User-Agent': options?.userAgent || 'aistudio-build',
      },
    },
  });
}

/**
 * Alias helper for retrieving a validated Gemini SDK client instance.
 */
export const getValidatedGeminiClient = configureServerGeminiClient;
