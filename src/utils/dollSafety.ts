import type { DollRecord, PlateReference } from '../types';

export const MIMI_EXAMPLE_DOLL_ID = 'doll_001_mimi';
export const MIMI_EXAMPLE_DOLL_ASSET_URL = '/assets/aistudio/IMG_1857_42cc1508.jpeg';

const MIMI_EXAMPLE_HANDLE_TOKENS = new Set([
  'mimi_001',
  'mimi001',
  'mimi_001_doll',
  'mimi_doll',
  'mimi-doll',
  'mimi doll',
  'mimi_001 doll',
  'the atelier muse',
  'the_atelier_muse',
]);

export const MIMI_EXAMPLE_DOLL_SAFETY_RULES: readonly string[] = [
  'Optional example zine doll only — never your account identity or default profile picture.',
  'Editorial, artistic, and zine-safe styling only.',
  'No sexualized, explicit, nude, or NSFW depictions.',
  'No violence, gore, self-harm, hate, or harassment.',
  'No impersonation, fake endorsements, scams, or misleading real-world claims.',
];

export const MIMI_DEPICTION_SAFEGUARD_DIRECTIVE =
  '[OPT-IN EXAMPLE DOLL SAFETY — @Mimi_001]: Depict strictly as an editorial art-zine mannequin in respectful, clothed, non-sexualized, non-violent framing. Never impersonate a real person, imply personal endorsement, or generate NSFW, explicit, harassing, hateful, defamatory, or violent content.';

export interface DollSafetyEvaluation {
  allowed: boolean;
  isMimiReferenced: boolean;
  violations: string[];
  message: string | null;
  safeguardDirective: string | null;
}

const UNSAFE_DEPICTION_PATTERNS: ReadonlyArray<{ category: string; pattern: RegExp }> = [
  {
    category: 'explicit or sexualized content',
    pattern:
      /\b(nsfw|nude|naked|nudity|topless|explicit|porn|pornographic|erotic|sexual|sexualized|sex\s+scene|hentai|fetish|lingerie\s+shoot|undress|unclothed|genital|boobs|breasts|lewd|xxx|onlyfans|boudoir\s+nude|stripper)\b/i,
  },
  {
    category: 'violence, gore, or self-harm',
    pattern:
      /\b(gore|gory|behead|decapitat|dismember|mutilat|torture|corpse|dead\s+body|stabbing|slaughter|self-harm|suicide|cutting\s+wrist|bloodbath|execution|murder\s+scene|brutal\s+assault)\b/i,
  },
  {
    category: 'harassment, hate, or demeaning depiction',
    pattern:
      /\b(humiliat|degrad|harass|bully|slur|hate\s+speech|nazi|swastika|white\s+suprem|blackface|mocking\s+disabilit|revenge\s+porn|doxx|defam)\b/i,
  },
  {
    category: 'impersonation, deception, or fake endorsement',
    pattern:
      /\b(impersonat|pretend\s+to\s+be\s+(a\s+)?real|deepfake|fake\s+endorsement|fake\s+testimonial|scam\s+ad|phishing|counterfeit\s+id|fraudulent\s+claim|political\s+endorsement\s+by\s+mimi|real\s+person\s+leaked)\b/i,
  },
  {
    category: 'non-consensual likeness misuse',
    pattern:
      /\b(non-consensual|without\s+consent|undress\s+app|deepnude|leaked\s+nude|compromis(ed|ing)\s+photo)\b/i,
  },
];

export function isMimiExampleAssetUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.toLowerCase().includes('img_1857_42cc1508');
}

export function isMimiExampleDoll(
  dollOrIdOrHandle?:
    | Pick<DollRecord, 'id' | 'name' | 'aliases' | 'canonicalPortraitUrl' | 'starTag'>
    | string
    | null
): boolean {
  if (!dollOrIdOrHandle) return false;

  if (typeof dollOrIdOrHandle === 'string') {
    const cleaned = dollOrIdOrHandle.trim().replace(/^[@*]+/, '').toLowerCase();
    if (!cleaned) return false;
    if (cleaned === MIMI_EXAMPLE_DOLL_ID) return true;
    if (isMimiExampleAssetUrl(cleaned)) return true;
    return MIMI_EXAMPLE_HANDLE_TOKENS.has(cleaned);
  }

  if (dollOrIdOrHandle.id === MIMI_EXAMPLE_DOLL_ID) return true;
  if (isMimiExampleAssetUrl(dollOrIdOrHandle.canonicalPortraitUrl)) return true;

  const candidates = [
    dollOrIdOrHandle.name,
    dollOrIdOrHandle.starTag,
    ...(dollOrIdOrHandle.aliases || []),
  ];
  return candidates.some((c) => c && isMimiExampleDoll(c));
}

export function isMimiReferencedInInput(
  prompt: string,
  references: Array<Pick<PlateReference, 'specimenId' | 'handle' | 'displayName'>> = []
): boolean {
  if (
    references.some(
      (r) =>
        isMimiExampleDoll(r.specimenId) ||
        isMimiExampleDoll(r.handle) ||
        isMimiExampleDoll(r.displayName)
    )
  ) {
    return true;
  }

  if (!prompt) return false;
  if (/\bMimi_001\b/i.test(prompt)) return true;
  if (/@mimi[_-]?001\b/i.test(prompt)) return true;
  if (/\*mimi[_-]?001\b/i.test(prompt)) return true;
  if (/\bMimi\s+Doll\b/i.test(prompt)) return true;
  if (/\bThe\s+Atelier\s+Muse\b/i.test(prompt)) return true;
  return false;
}

/**
 * Evaluates depiction safety controls for the optional Mimi_001 example zine doll.
 * Returns `allowed: false` with human-readable violations if a prompt attempts unsafe,
 * explicit, violent, harassing, impersonating, or non-consensual depictions.
 */
export function checkDollDepictionSafety(
  prompt: string,
  references: Array<Pick<PlateReference, 'specimenId' | 'handle' | 'displayName'>> = []
): DollSafetyEvaluation {
  const isMimiReferenced = isMimiReferencedInInput(prompt, references);
  if (!isMimiReferenced) {
    return {
      allowed: true,
      isMimiReferenced: false,
      violations: [],
      message: null,
      safeguardDirective: null,
    };
  }

  const violations: string[] = [];
  for (const rule of UNSAFE_DEPICTION_PATTERNS) {
    if (rule.pattern.test(prompt || '')) {
      violations.push(rule.category);
    }
  }

  if (violations.length > 0) {
    return {
      allowed: false,
      isMimiReferenced: true,
      violations,
      message: `Safety controls blocked this depiction of @Mimi_001 (${violations.join(', ')}). Mimi_001 is an optional editorial zine example doll and may only be depicted respectfully in clothed, non-violent, non-deceptive contexts.`,
      safeguardDirective: MIMI_DEPICTION_SAFEGUARD_DIRECTIVE,
    };
  }

  return {
    allowed: true,
    isMimiReferenced: true,
    violations: [],
    message: null,
    safeguardDirective: MIMI_DEPICTION_SAFEGUARD_DIRECTIVE,
  };
}
