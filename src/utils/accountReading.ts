import type {
  AestheticDossierRecord,
  UserProfile,
  ZineMetadata,
} from '../types';

export interface AccountReadingSwatch {
  hex: string;
  name: string;
  role?: string;
}

export interface AccountReadingJournalDigest {
  id: string;
  title: string;
  tone?: string;
  tags: string[];
  excerpt: string;
  dateLabel?: string;
}

export interface AccountReadingCitation {
  id?: string;
  title: string;
  tone?: string;
  dateLabel?: string;
  note: string;
}

export interface AccountReadingRequestPayload {
  accountKey: string;
  accountHandle: string;
  displayName: string;
  authoredStatement: string;
  palette: AccountReadingSwatch[];
  registerLabel: string;
  atmosphereKeywords: string[];
  materialities: string[];
  motifs: string[];
  journals: AccountReadingJournalDigest[];
  forceRefresh?: boolean;
}

export interface AccountReadingResponsePayload {
  livingCoreThesis: string;
  orientation: string;
  chromaticRead: string;
  journalCitations: AccountReadingCitation[];
  undercurrents: string[];
  openQuestion: string;
  sourceCounts: {
    journals: number;
    swatches: number;
    motifs: number;
  };
  generatedAt: number;
  cached?: boolean;
  source: 'ai' | 'account_fallback';
}

function formatJournalDate(raw: unknown): string | undefined {
  if (!raw) return undefined;
  let ts = 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    ts = raw;
  } else if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) ts = parsed;
  }
  if (!ts) return undefined;
  try {
    return new Date(ts).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return undefined;
  }
}

export function extractJournalExcerpt(zine: ZineMetadata): string {
  const candidates = [
    zine.conceptualThesis,
    zine.abstract,
    zine.content?.oracular_mirror,
    Array.isArray(zine.content?.pages) ? zine.content.pages[0]?.bodyCopy : '',
    Array.isArray(zine.content?.pages) ? zine.content.pages[1]?.bodyCopy : '',
    zine.subtitle,
  ];
  for (const c of candidates) {
    const clean = String(c || '').replace(/\s+/g, ' ').trim();
    if (clean.length >= 16) {
      return clean.length > 220 ? `${clean.slice(0, 219).trim()}…` : clean;
    }
  }
  return '';
}

export function buildAccountReadingDigest(params: {
  uid: string;
  profile?: UserProfile | null;
  dossier: AestheticDossierRecord;
  journals: ZineMetadata[];
}): AccountReadingRequestPayload {
  const { uid, profile, dossier, journals } = params;
  const accountHandle = (profile?.handle || uid.slice(0, 10)).replace(/^@+/, '');
  const displayName = (profile?.displayName || accountHandle).trim();

  const palette: AccountReadingSwatch[] = (dossier.dimensions?.formal?.palette || [])
    .filter((p) => p && typeof p.hex === 'string' && p.hex.trim().length > 0)
    .slice(0, 6)
    .map((p) => ({
      hex: p.hex.trim().toUpperCase(),
      name: (p.name || p.hex).trim(),
      role: p.role ? p.role.trim() : undefined,
    }));

  const sortedJournals = [...(journals || [])].sort((a, b) => {
    const aTime = Number(a.timestamp || (a.publicationDate ? Date.parse(a.publicationDate) : 0) || 0) || 0;
    const bTime = Number(b.timestamp || (b.publicationDate ? Date.parse(b.publicationDate) : 0) || 0) || 0;
    return bTime - aTime;
  });

  const journalDigests: AccountReadingJournalDigest[] = sortedJournals
    .filter((z) => z && (z.title || '').trim().length > 0)
    .slice(0, 10)
    .map((z) => ({
      id: z.id,
      title: String(z.title).replace(/\s+/g, ' ').trim().slice(0, 120),
      tone: z.tone ? String(z.tone).trim().slice(0, 40) : undefined,
      tags: Array.isArray(z.tags)
        ? z.tags
            .slice(0, 5)
            .map((t) => String(t || '').replace(/^#/, '').trim())
            .filter(Boolean)
        : [],
      excerpt: extractJournalExcerpt(z),
      dateLabel: formatJournalDate(z.timestamp || z.publicationDate),
    }));

  const atmosphereKeywords = (dossier.dimensions?.atmospheric?.keywords || [])
    .map((k) => String(k || '').trim())
    .filter(Boolean)
    .slice(0, 6);

  const materialities = (dossier.dimensions?.formal?.textures || [])
    .map((t) => String(t || '').trim())
    .filter(Boolean)
    .slice(0, 5);

  const motifs = (dossier.dimensions?.symbolic?.motifs || [])
    .map((m) => String(m?.motif || '').trim())
    .filter(Boolean)
    .slice(0, 6);

  const temperature = dossier.dimensions?.atmospheric?.temperature || '';
  const registerParts = [
    profile?.processingMode,
    temperature,
    profile?.coreNeed,
  ].filter(Boolean);
  const registerLabel =
    registerParts.length > 0 ? registerParts.join(' · ') : 'Measured Editorial';

  return {
    accountKey: uid || accountHandle,
    accountHandle,
    displayName,
    authoredStatement: String(dossier.statement || '').replace(/\s+/g, ' ').trim().slice(0, 420),
    palette,
    registerLabel,
    atmosphereKeywords,
    materialities,
    motifs,
    journals: journalDigests,
  };
}

export function buildAccountReadingSignature(digest: AccountReadingRequestPayload): string {
  const jSig = digest.journals.map((j) => `${j.id}:${j.title}:${j.tone || ''}`).join('|');
  const pSig = digest.palette.map((p) => `${p.hex}:${p.name}`).join('|');
  const stmtSig = digest.authoredStatement.slice(0, 80);
  return `${digest.accountKey}::${stmtSig}::${pSig}::${jSig}`;
}

/**
 * Deterministic, strictly grounded account reading built solely from the user's real
 * dossier, chromatic palette, and journals (no fabricated citations or invented traits).
 */
export function buildGroundedAccountReadingFallback(
  digest: AccountReadingRequestPayload
): AccountReadingResponsePayload {
  const swatches = digest.palette;
  const swatchNames = swatches.map((s) => s.name).filter(Boolean);
  const journals = digest.journals;

  const citedTitles = journals
    .slice(0, 2)
    .map((j) => `“${j.title}”`);

  const toneSet = Array.from(
    new Set(journals.map((j) => (j.tone || '').trim()).filter(Boolean))
  ).slice(0, 3);

  const livingCoreThesis = (() => {
    if (journals.length >= 2) {
      const tonesClause =
        toneSet.length > 0
          ? `across ${toneSet.join(' and ').toLowerCase()} registers`
          : 'with measured editorial restraint';
      return `Across ${citedTitles.join(' and ')}${journals.length > 2 ? ` (plus ${journals.length - 2} other entries)` : ''}, your work returns to a steady preoccupation ${tonesClause}: preserving observation over spectacle.${digest.authoredStatement ? ` Your authored thesis anchors this direction: ${digest.authoredStatement}` : ''}`;
    }
    if (journals.length === 1) {
      return `In ${citedTitles[0]}, your account establishes an opening editorial line${toneSet[0] ? ` in a ${toneSet[0].toLowerCase()} register` : ''}.${digest.authoredStatement ? ` Read beside your authored thesis — ${digest.authoredStatement}` : ' Add more journal entries to deepen longitudinal pattern reading.'}`;
    }
    return (
      digest.authoredStatement ||
      'No journal entries are indexed yet for this account. Write or save your first edition to let Mimi synthesize an observable living core thesis grounded in your own work.'
    );
  })();

  const orientation = (() => {
    const cues = [
      digest.atmosphereKeywords.slice(0, 3).join(', '),
      digest.materialities.slice(0, 2).join(' and '),
    ].filter(Boolean);

    if (cues.length > 0) {
      return `Your dossier orients toward ${cues.join(' paired with ')}, framed through a ${digest.registerLabel.toLowerCase()} cadence.`;
    }
    if (digest.motifs.length > 0) {
      return `Recurring motifs currently center on ${digest.motifs.slice(0, 3).join(', ')}, guided by a ${digest.registerLabel.toLowerCase()} posture.`;
    }
    return `Currently calibrated to a ${digest.registerLabel.toLowerCase()} orientation. Record material notes and journals to sharpen how Mimi reads your direction.`;
  })();

  const chromaticRead = (() => {
    if (swatchNames.length === 0) {
      return 'No chromatic swatches are saved yet. Set house colors in Tailor or your Formal Chromatics tab to establish a reusable register.';
    }
    const leadList =
      swatchNames.length >= 3
        ? `${swatchNames.slice(0, 2).join(', ')}, and ${swatchNames[2]}`
        : swatchNames.join(' and ');
    const roleHints = swatches
      .slice(0, 2)
      .map((s) => (s.role ? `${s.name} (${s.role.toLowerCase()})` : s.name))
      .join('; ');
    return `Your chromatic register is held together by ${leadList}${swatches.length > 3 ? ` alongside ${swatches.length - 3} supporting ${swatches.length - 3 === 1 ? 'swatch' : 'swatches'}` : ''}. Structural balance rests on ${roleHints}.`;
  })();

  const journalCitations: AccountReadingCitation[] = journals.slice(0, 3).map((j) => ({
    id: j.id,
    title: j.title,
    tone: j.tone,
    dateLabel: j.dateLabel,
    note:
      j.excerpt ||
      `Indexed${j.tone ? ` in a ${j.tone.toLowerCase()} register` : ''}${j.tags.length > 0 ? ` · ${j.tags.slice(0, 3).join(', ')}` : ''}.`,
  }));

  const undercurrents = Array.from(
    new Set([
      ...digest.motifs.slice(0, 2),
      ...journals.flatMap((j) => j.tags).slice(0, 2),
      ...toneSet.slice(0, 1),
    ])
  )
    .filter(Boolean)
    .slice(0, 3);

  return {
    livingCoreThesis,
    orientation,
    chromaticRead,
    journalCitations,
    undercurrents:
      undercurrents.length > 0
        ? undercurrents
        : ['Quiet observation', 'Chromatic balance', 'Authored voice'],
    openQuestion:
      journals.length > 0
        ? `What tension or unspoken detail from ${citedTitles[0]} still wants room in your next journal?`
        : 'What recurring image, memory, or material should open your first journal entry?',
    sourceCounts: {
      journals: journals.length,
      swatches: swatches.length,
      motifs: digest.motifs.length,
    },
    generatedAt: Date.now(),
    source: 'account_fallback',
  };
}
