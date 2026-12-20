/**
 * Pure scheduling and tokenization helpers for Mimi's Oracle Reveal animations:
 * - Self-writing ink inscription cadence (words + gentle punctuation breath)
 * - Image self-resurrection / darkroom manifestation timing & filter composition
 */

export interface OracleWordToken {
  text: string;
  trailingWhitespace: string;
  revealAtMs: number;
  index: number;
}

export interface OracleScheduleOptions {
  /** Base delay between ordinary words in ms (default 34) */
  baseWordDelayMs?: number;
  /** Maximum total inscription duration in ms so long passages never feel slow (default 2100) */
  maxDurationMs?: number;
  /** Initial lead-in pause before the first stroke appears (default 90) */
  initialDelayMs?: number;
}

/**
 * Splits prose into word tokens while preserving exact whitespace and punctuation
 * so pre-rendered layout geometry never shifts during inscription.
 */
export function tokenizeOracleProse(text: string): Array<{ text: string; trailingWhitespace: string }> {
  if (!text) return [];
  const matches = text.match(/\S+\s*/g);
  if (!matches) return [];
  return matches.map((chunk) => {
    const trimmedEnd = chunk.trimEnd();
    return {
      text: trimmedEnd,
      trailingWhitespace: chunk.slice(trimmedEnd.length),
    };
  });
}

/**
 * Computes a calligraphic word-by-word reveal schedule with subtle breath pauses
 * on sentence-ending punctuation (., ?, !, —, ;) and an automatic duration cap.
 */
export function computeOracleWordSchedule(
  text: string,
  options: OracleScheduleOptions = {}
): { tokens: OracleWordToken[]; totalDurationMs: number } {
  const rawTokens = tokenizeOracleProse(text);
  if (rawTokens.length === 0) {
    return { tokens: [], totalDurationMs: 0 };
  }

  const baseWordDelayMs = Math.max(8, options.baseWordDelayMs ?? 34);
  const maxDurationMs = Math.max(300, options.maxDurationMs ?? 2100);
  const initialDelayMs = Math.max(0, options.initialDelayMs ?? 90);

  const rawDelays: number[] = [];
  let rawCursor = 0;

  for (let i = 0; i < rawTokens.length; i += 1) {
    rawDelays.push(rawCursor);
    const word = rawTokens[i].text;
    let step = baseWordDelayMs;
    if (/[.!?…]["”’)]*$/.test(word)) {
      step = baseWordDelayMs * 2.4;
    } else if (/[,;:—–]["”’)]*$/.test(word)) {
      step = baseWordDelayMs * 1.45;
    }
    rawCursor += step;
  }

  const rawSpan = rawDelays[rawDelays.length - 1] || 0;
  const availableSpan = Math.max(120, maxDurationMs - initialDelayMs);
  const compression = rawSpan > availableSpan && rawSpan > 0 ? availableSpan / rawSpan : 1;

  const tokens: OracleWordToken[] = rawTokens.map((tok, index) => ({
    text: tok.text,
    trailingWhitespace: tok.trailingWhitespace,
    revealAtMs: Math.round(initialDelayMs + rawDelays[index] * compression),
    index,
  }));

  const totalDurationMs =
    tokens.length > 0 ? tokens[tokens.length - 1].revealAtMs + 260 : 0;

  return { tokens, totalDurationMs };
}

/**
 * Computes how many tokens should be visible at a given elapsed millisecond timestamp.
 */
export function countRevealedOracleTokens(
  tokens: OracleWordToken[],
  elapsedMs: number
): number {
  if (tokens.length === 0) return 0;
  let count = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    if (elapsedMs >= tokens[i].revealAtMs) {
      count = i + 1;
    } else {
      break;
    }
  }
  return count;
}

/**
 * Composes an image's manifested CSS filter cleanly with any active darkroom/treatment filter
 * so treatment grades remain intact once the image finishes self-resurrecting.
 */
export function composeManifestImageFilter(
  phase: 'latent' | 'manifesting' | 'settled',
  treatmentCssFilter?: string
): string | undefined {
  const baseFilter = treatmentCssFilter?.trim() || '';
  if (phase === 'settled') {
    return baseFilter || undefined;
  }
  if (phase === 'latent') {
    const latentFilter = 'blur(12px) saturate(0.18) contrast(1.16) sepia(0.18) brightness(0.92)';
    return baseFilter ? `${latentFilter} ${baseFilter}` : latentFilter;
  }
  // manifesting: gentle transitional softening before crisp settle
  const midFilter = 'blur(1.5px) saturate(0.75) contrast(1.04) sepia(0.05)';
  return baseFilter ? `${midFilter} ${baseFilter}` : midFilter;
}
