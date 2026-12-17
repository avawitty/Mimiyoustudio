import type {
  AestheticDossierRecord,
  LinguisticSignatureRecord,
} from '../types';
import { parseDossierJsonLd } from './dossierIntelligence';

export interface IdiolectPromptPacket {
  enabled: boolean;
  directives: string[];
  rhetoricalHabits: string[];
  cadenceSummary: string | null;
  sampleCount: number;
  sourceLabel: string;
  promptBlock: string;
}

const MAX_DIRECTIVES = 6;
const MAX_HABITS = 4;
const MAX_LINE_CHARS = 260;

const cleanLine = (raw: unknown): string => {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[-•*\d.)\s]+/, '')
    .trim()
    .slice(0, MAX_LINE_CHARS);
};

const dedupeNormalized = (items: string[], maxItems: number): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = cleanLine(raw);
    if (!cleaned || cleaned.length < 8) continue;
    const key = cleaned.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
};

const isProseOrVoiceReusableDirective = (entry: {
  title?: string;
  promptBlock?: string;
  medium?: 'editorial' | 'image' | 'spatial' | 'narrative';
}): boolean => {
  if (entry.medium === 'image' || entry.medium === 'spatial') return false;
  const haystack = `${entry.title || ''} ${entry.promptBlock || ''} ${entry.medium || ''}`.toLowerCase();
  return /prose|voice|cadence|idiolect|phrasing|sentence|rhetoric|syntax|pacing|tone|narrative|writing|question|fragment/.test(
    haystack
  );
};

export function summarizeStylometryCadence(
  sig?: LinguisticSignatureRecord | null
): string | null {
  const m = sig?.metrics;
  if (!m || !m.totalTokens || m.totalTokens < 12) return null;

  const avgLen = Number(m.averageSentenceLength || 0);
  const variance = Number(m.sentenceLengthVariance || 0);
  const dashes = Number(m.punctuationCadence?.dashesPer1k || 0);
  const semicolons = Number(m.punctuationCadence?.semicolonsPer1k || 0);
  const parens = Number(m.punctuationCadence?.parenthesesPer1k || 0);
  const hedging = Number(m.hedgingDensity || 0);

  const clauses: string[] = [];
  if (avgLen > 0) {
    const paceLabel =
      avgLen <= 12
        ? 'tight, clipped sentences'
        : avgLen >= 21
        ? 'long, unfolding sentences'
        : 'measured mid-length sentences';
    clauses.push(`${paceLabel} (~${avgLen.toFixed(1)} words avg)`);
  }
  if (variance >= 8) {
    clauses.push('deliberate short-after-long rhythm turns');
  } else if (variance > 0 && variance < 4) {
    clauses.push('even, disciplined sentence pacing');
  }
  if (dashes >= 10) {
    clauses.push('parenthetical em-dash pivots');
  }
  if (semicolons >= 6) {
    clauses.push('balanced semicolon clauses');
  }
  if (parens >= 6) {
    clauses.push('quiet parenthetical asides');
  }
  if (hedging >= 3.5) {
    clauses.push('calibrated epistemic restraint');
  } else if (hedging > 0 && hedging < 1.2) {
    clauses.push('direct, unhedged declarative conviction');
  }

  return clauses.length > 0 ? clauses.join('; ') : null;
}

export function buildIdiolectPromptBlock(params: {
  directives: string[];
  rhetoricalHabits: string[];
  cadenceSummary: string | null;
}): string {
  const { directives, rhetoricalHabits, cadenceSummary } = params;
  if (directives.length === 0 && rhetoricalHabits.length === 0 && !cadenceSummary) {
    return '';
  }

  const lines: string[] = [
    'AUTHOR IDIOLECT & APPROVED WRITING DIRECTIONS (FROM ACCOUNT DOSSIER):',
    'Carry the author’s phrasing, pacing, and rhetorical habits structurally into this new draft—even when the subject matter is completely unrelated to prior pieces. Apply the syntactic moves, rhythm, and turns of thought below without repeating old topics, names, or stock phrases.',
  ];

  if (directives.length > 0) {
    lines.push('Approved Writing Directions:');
    directives.forEach((dir, idx) => {
      lines.push(`${idx + 1}. ${dir}`);
    });
  }

  if (rhetoricalHabits.length > 0) {
    lines.push('Rhetorical Habits & Sentence Movement:');
    rhetoricalHabits.forEach((habit) => {
      lines.push(`- ${habit}`);
    });
  }

  if (cadenceSummary) {
    lines.push(`Pacing & Stylometry Baseline: ${cadenceSummary}.`);
  }

  return lines.join('\n');
}

export function compileIdiolectPromptPacket(params: {
  enabled: boolean;
  rawMode?: boolean;
  linguisticSignature?: LinguisticSignatureRecord | null;
  dossier?: AestheticDossierRecord | null;
}): IdiolectPromptPacket {
  const effectiveEnabled = Boolean(params.enabled && !params.rawMode);
  const sig = params.linguisticSignature || params.dossier?.linguisticSignature || null;
  const dossier = params.dossier || null;

  const rawDirectives: string[] = [];

  // 1. Primary source: Approved Linguistic Directives from Account Dossier (Section 09.6)
  if (Array.isArray(sig?.approvedDirectives)) {
    rawDirectives.push(...sig.approvedDirectives);
  }

  // 2. Imported personal JSON-LD dossier idiolect directives (if any)
  if (Array.isArray(dossier?.jsonLdSources)) {
    for (const src of dossier.jsonLdSources) {
      if (!src?.rawJson) continue;
      try {
        const parsed = parseDossierJsonLd(src.rawJson, src.label);
        if (parsed.ok && parsed.payload?.idiolectDirectives?.length) {
          rawDirectives.push(...parsed.payload.idiolectDirectives);
        }
      } catch {
        // Ignore malformed optional JSON-LD entries
      }
    }
  }

  // 3. Account Dossier emergent inferences in the idiolect category
  if (Array.isArray(dossier?.emergentInferences)) {
    for (const inf of dossier.emergentInferences) {
      if (inf?.category === 'idiolect') {
        if (inf.directiveHint) rawDirectives.push(inf.directiveHint);
        else if (inf.insight) rawDirectives.push(inf.insight);
      }
    }
  }

  // 4. Prose/voice reusable directives saved in the Account Dossier
  if (Array.isArray(dossier?.reusableDirectives)) {
    for (const item of dossier.reusableDirectives) {
      if (item && isProseOrVoiceReusableDirective(item) && item.promptBlock) {
        rawDirectives.push(item.promptBlock);
      }
    }
  }

  const directives = dedupeNormalized(rawDirectives, MAX_DIRECTIVES);

  // Extract approved rhetorical / syntactic habits from Idiolect observations
  const rawHabits: string[] = [];
  if (Array.isArray(sig?.observations)) {
    for (const obs of sig.observations) {
      if (!obs || obs.userApproved === false) continue;
      const claim = cleanLine(obs.claim);
      const explanation = cleanLine(obs.explanation);
      if (claim && explanation && explanation.toLowerCase() !== claim.toLowerCase()) {
        rawHabits.push(`${claim} (${explanation.slice(0, 150)})`);
      } else if (claim) {
        rawHabits.push(claim);
      }
    }
  }
  const rhetoricalHabits = dedupeNormalized(rawHabits, MAX_HABITS);

  const cadenceSummary = summarizeStylometryCadence(sig);
  const sampleCount = sig?.corpus?.sampleCount || sig?.corpus?.samples?.length || 0;

  if (!effectiveEnabled) {
    return {
      enabled: false,
      directives,
      rhetoricalHabits,
      cadenceSummary,
      sampleCount,
      sourceLabel: 'Off',
      promptBlock: '',
    };
  }

  const promptBlock = buildIdiolectPromptBlock({
    directives,
    rhetoricalHabits,
    cadenceSummary,
  });

  const sourceLabel =
    directives.length > 0
      ? `Account Dossier · ${directives.length} ${directives.length === 1 ? 'direction' : 'directions'}`
      : sampleCount > 0
      ? `Account Dossier · ${sampleCount} ${sampleCount === 1 ? 'sample' : 'samples'}`
      : 'Account Dossier · Active';

  return {
    enabled: true,
    directives,
    rhetoricalHabits,
    cadenceSummary,
    sampleCount,
    sourceLabel,
    promptBlock,
  };
}

/**
 * Server-side sanitizer for client-supplied Idiolect context payloads.
 * Rebuilds the prompt block strictly from bounded, sanitized strings.
 */
export function sanitizeIdiolectPromptPacketForServer(raw: unknown): {
  enabled: boolean;
  directives: string[];
  rhetoricalHabits: string[];
  cadenceSummary: string | null;
  promptBlock: string;
} {
  if (!raw || typeof raw !== 'object') {
    return {
      enabled: false,
      directives: [],
      rhetoricalHabits: [],
      cadenceSummary: null,
      promptBlock: '',
    };
  }
  const obj = raw as Record<string, unknown>;
  if (!obj.enabled) {
    return {
      enabled: false,
      directives: [],
      rhetoricalHabits: [],
      cadenceSummary: null,
      promptBlock: '',
    };
  }

  const directives = dedupeNormalized(
    Array.isArray(obj.directives) ? obj.directives.map(String) : [],
    MAX_DIRECTIVES
  );
  const rhetoricalHabits = dedupeNormalized(
    Array.isArray(obj.rhetoricalHabits) ? obj.rhetoricalHabits.map(String) : [],
    MAX_HABITS
  );
  const cadenceSummary = cleanLine(obj.cadenceSummary) || null;
  const promptBlock = buildIdiolectPromptBlock({
    directives,
    rhetoricalHabits,
    cadenceSummary,
  });

  return {
    enabled: Boolean(promptBlock),
    directives,
    rhetoricalHabits,
    cadenceSummary,
    promptBlock,
  };
}
