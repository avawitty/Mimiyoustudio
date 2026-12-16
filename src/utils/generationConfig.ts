export type ZineGenerationEffortMode = 'lite' | 'standard' | 'deep';

export type ZineGenerationErrorCode =
  | 'AUTH_REQUIRED'
  | 'TIMEOUT'
  | 'NOT_CONFIGURED'
  | 'AI_FAILED'
  | 'INCOMPLETE_RESPONSE'
  | 'NETWORK_ERROR';

export interface ZineTimeoutConfig {
  liteMs: number;
  standardMs: number;
  deepMs: number;
  mediaAddonMs: number;
  searchAddonMs: number;
}

// Calibrated from live empirical Gemini 200 OK latency measurements:
// lite (gemini-3.1-flash-lite): ~7.3s | standard: ~33.3s | deep (gemini-4-argon HIGH): ~117.1s + ~13.9s search grounding (~131.0s total)
export const DEFAULT_ZINE_TIMEOUT_CONFIG: ZineTimeoutConfig = {
  liteMs: 45_000,
  standardMs: 120_000,
  deepMs: 180_000,
  mediaAddonMs: 30_000,
  searchAddonMs: 30_000,
};

export interface ResolveZineTimeoutInput {
  compositionMode?: string;
  deepThinking?: boolean;
  liteMode?: boolean;
  hasMedia?: boolean;
  useSearch?: boolean;
  timeoutMsOverride?: number;
  configOverrides?: Partial<ZineTimeoutConfig>;
}

export function resolveGenerationMode(input?: {
  compositionMode?: string;
  deepThinking?: boolean;
  liteMode?: boolean;
}): ZineGenerationEffortMode {
  const normalized = String(input?.compositionMode || '').trim().toLowerCase();
  if (normalized === 'deep' || input?.deepThinking) return 'deep';
  if (normalized === 'lite' || input?.liteMode) return 'lite';
  return 'standard';
}

function readConfiguredTimeoutOverride(): number | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('mimi_zine_timeout_ms');
      const parsed = raw ? Number(raw) : NaN;
      if (Number.isFinite(parsed) && parsed >= 1000) return Math.round(parsed);
    }
  } catch {
    // Ignore storage access errors in non-browser or locked contexts
  }
  try {
    const envVal = (import.meta as any)?.env?.VITE_MIMI_ZINE_TIMEOUT_MS;
    const parsed = envVal ? Number(envVal) : NaN;
    if (Number.isFinite(parsed) && parsed >= 1000) return Math.round(parsed);
  } catch {
    // Ignore when import.meta.env is absent
  }
  return null;
}

export function resolveZineTimeoutMs(input: ResolveZineTimeoutInput = {}): {
  mode: ZineGenerationEffortMode;
  timeoutMs: number;
  source: 'explicit_override' | 'runtime_config' | 'mode_default';
} {
  const mode = resolveGenerationMode(input);

  if (
    typeof input.timeoutMsOverride === 'number' &&
    Number.isFinite(input.timeoutMsOverride) &&
    input.timeoutMsOverride > 0
  ) {
    return {
      mode,
      timeoutMs: Math.round(input.timeoutMsOverride),
      source: 'explicit_override',
    };
  }

  const runtimeOverride = readConfiguredTimeoutOverride();
  if (runtimeOverride !== null) {
    return {
      mode,
      timeoutMs: runtimeOverride,
      source: 'runtime_config',
    };
  }

  const cfg: ZineTimeoutConfig = {
    ...DEFAULT_ZINE_TIMEOUT_CONFIG,
    ...(input.configOverrides || {}),
  };

  const baseMs =
    mode === 'deep'
      ? cfg.deepMs
      : mode === 'lite'
      ? cfg.liteMs
      : cfg.standardMs;

  const mediaBonus = input.hasMedia ? cfg.mediaAddonMs : 0;
  const searchBonus = input.useSearch ? cfg.searchAddonMs : 0;

  return {
    mode,
    timeoutMs: baseMs + mediaBonus + searchBonus,
    source: 'mode_default',
  };
}

export class ZineGenerationError extends Error {
  readonly code: ZineGenerationErrorCode;
  readonly statusCode?: number;
  readonly mode: ZineGenerationEffortMode;
  readonly timeoutMs: number;
  readonly elapsedMs: number;
  readonly retryable: boolean;
  readonly attemptedModels?: string[];
  readonly causeMessage?: string;

  constructor(
    message: string,
    details: {
      code: ZineGenerationErrorCode;
      statusCode?: number;
      mode: ZineGenerationEffortMode;
      timeoutMs: number;
      elapsedMs: number;
      retryable?: boolean;
      attemptedModels?: string[];
      causeMessage?: string;
    }
  ) {
    super(message);
    this.name = 'ZineGenerationError';
    this.code = details.code;
    this.statusCode = details.statusCode;
    this.mode = details.mode;
    this.timeoutMs = details.timeoutMs;
    this.elapsedMs = details.elapsedMs;
    this.retryable = details.retryable ?? details.code !== 'NOT_CONFIGURED';
    this.attemptedModels = details.attemptedModels;
    this.causeMessage = details.causeMessage;
  }
}

export function extractReadableGenerationError(rawDetail?: string): string {
  if (!rawDetail) return 'AI models could not complete this request.';
  const trimmed = String(rawDetail).trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const inner = parsed?.error || parsed;
      if (inner?.message) {
        const cleanMsg = String(inner.message).split('\n')[0].trim();
        const statusTag = inner?.status || inner?.code;
        return statusTag ? `${cleanMsg} (${statusTag})` : cleanMsg;
      }
    } catch {
      // Fall back to string trimming below
    }
  }
  return trimmed.length > 220 ? `${trimmed.slice(0, 217)}...` : trimmed;
}

export function formatGenerationFailureBanner(err: unknown, mode: ZineGenerationEffortMode = 'standard'): {
  message: string;
  code: ZineGenerationErrorCode;
  mode: ZineGenerationEffortMode;
  timeoutMs?: number;
  elapsedMs?: number;
  retryable: boolean;
  attemptedModels?: string[];
} {
  if (err instanceof ZineGenerationError) {
    return {
      message: extractReadableGenerationError(err.causeMessage) !== 'AI models could not complete this request.' && err.causeMessage
        ? `${err.message.split(' ({"')[0]} — ${extractReadableGenerationError(err.causeMessage)}`
        : err.message,
      code: err.code,
      mode: err.mode,
      timeoutMs: err.timeoutMs,
      elapsedMs: err.elapsedMs,
      retryable: err.retryable,
      attemptedModels: err.attemptedModels,
    };
  }
  const msg =
    err instanceof Error && err.message
      ? extractReadableGenerationError(err.message)
      : 'AI generation failed unexpectedly.';
  return {
    message: msg,
    code: 'AI_FAILED',
    mode,
    retryable: true,
  };
}
