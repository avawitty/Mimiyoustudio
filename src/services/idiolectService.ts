import {
  StylometryMetrics,
  IdiolectObservation,
  LinguisticRefractionItem,
  LinguisticCorpusSample,
  LinguisticSignatureRecord,
  LinguisticRefractionAnnotation,
  ZineMetadata,
} from '../types';

export const DEMO_BASELINE_SAMPLE_IDS = new Set([
  'sample-01-scry-manifesto',
  'sample-02-memo-verbatim',
  'sample-03-journal-reflection',
]);

const STOP_WORDS_FOR_THEMES = new Set([
  'the', 'and', 'that', 'this', 'with', 'from', 'your', 'have', 'into', 'about',
  'they', 'their', 'there', 'which', 'would', 'could', 'should', 'where', 'when',
  'what', 'while', 'were', 'been', 'being', 'more', 'most', 'some', 'such', 'than',
  'then', 'them', 'very', 'just', 'like', 'also', 'only', 'even', 'over', 'after',
  'before', 'between', 'through', 'under', 'above', 'does', 'doing', 'done', 'made',
  'make', 'will', 'each', 'other', 'both', 'many', 'much', 'these', 'those', 'here',
  'still', 'within', 'without', 'against', 'around', 'because', 'rather', 'rather',
]);

/**
 Epistemic hedging and qualification markers in critical and creative discourse
 */
const HEDGING_TERMS = new Set([
  'perhaps',
  'possibly',
  'probably',
  'seemingly',
  'apparently',
  'somewhat',
  'arguably',
  'tentatively',
  'insofar',
  'partially',
  'partly',
  'potentially',
  'conceivably',
  'might',
  'may',
  'could',
  'suggests',
  'implies',
  'seems',
  'appears',
  'indicates',
  'presuming',
  'presumably',
]);

/**
 Subordination conjunctions and clauses
 */
const SUBORDINATION_MARKERS = new Set([
  'although',
  'even',
  'though',
  'while',
  'whereas',
  'since',
  'because',
  'unless',
  'despite',
  'notwithstanding',
  'inasmuch',
  'provided',
  'assuming',
  'whenever',
  'wherever',
  'if',
  'whether',
]);

/**
 Common function words used to estimate lexical density
 */
const FUNCTION_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'up', 'about', 'into', 'over', 'after', 'beneath', 'under', 'above',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
  'did', 'it', 'its', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'we',
  'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'our', 'their',
]);

/**
 Tokenizes text into lowercase words, stripping non-alphanumeric punctuation
 */
export function tokenizeWords(text: string): string[] {
  if (!text) return [];
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}'\s-]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^['-]+|['-]+$/g, ''))
    .filter((w) => w.length > 0);
  return words;
}

/**
 Splits text into sentences using standard typographic boundaries
 */
export function splitSentences(text: string): string[] {
  if (!text) return [];
  // Match period, question mark, exclamation, or double newline
  const rawSentences = text
    .replace(/([.?!])\s*(?=[A-Z0-9“"'])/g, '$1|__SPLIT__|')
    .split('|__SPLIT__|')
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
  return rawSentences.length > 0 ? rawSentences : [text.trim()];
}

/**
 Computes deterministic stylometric measurements across an array of text samples
 */
export function computeDeterministicStylometry(texts: string[]): StylometryMetrics {
  const combinedText = texts.join('\n\n');
  const words = tokenizeWords(combinedText);
  const sentences = splitSentences(combinedText);

  const totalTokens = words.length;
  if (totalTokens === 0) {
    return {
      totalTokens: 0,
      uniqueTokens: 0,
      typeTokenRatio: 0,
      averageSentenceLength: 0,
      sentenceLengthVariance: 0,
      subordinationIndex: 0,
      punctuationCadence: {
        dashesPer1k: 0,
        semicolonsPer1k: 0,
        parenthesesPer1k: 0,
        colonsPer1k: 0,
      },
      hedgingDensity: 0,
      nominalRatio: 1.0,
    };
  }

  // Vocabulary Diversity (Type-Token Ratio)
  const uniqueTokensSet = new Set(words);
  const uniqueTokens = uniqueTokensSet.size;
  // Type-Token Ratio normalized
  const typeTokenRatio = Number((uniqueTokens / totalTokens).toFixed(3));

  // Sentence Length and Cadence Variance
  const sentenceLengths = sentences.map((s) => tokenizeWords(s).length).filter((l) => l > 0);
  const avgSentenceLength =
    sentenceLengths.length > 0
      ? Number(
          (
            sentenceLengths.reduce((acc, curr) => acc + curr, 0) / sentenceLengths.length
          ).toFixed(1)
        )
      : 0;

  const variance =
    sentenceLengths.length > 1
      ? Number(
          Math.sqrt(
            sentenceLengths.reduce((acc, curr) => acc + Math.pow(curr - avgSentenceLength, 2), 0) /
              sentenceLengths.length
          ).toFixed(1)
        )
      : 0;

  // Punctuation Cadence per 1,000 words
  const factor = 1000 / totalTokens;
  const dashesCount = (combinedText.match(/[—–]|--/g) || []).length;
  const semicolonsCount = (combinedText.match(/;/g) || []).length;
  const parensCount = (combinedText.match(/[()]/g) || []).length / 2;
  const colonsCount = (combinedText.match(/:/g) || []).length;

  const dashesPer1k = Number((dashesCount * factor).toFixed(1));
  const semicolonsPer1k = Number((semicolonsCount * factor).toFixed(1));
  const parenthesesPer1k = Number((parensCount * factor).toFixed(1));
  const colonsPer1k = Number((colonsCount * factor).toFixed(1));

  // Hedging Density
  let hedgingCount = 0;
  let subordinationCount = 0;
  let functionWordCount = 0;

  for (const w of words) {
    if (HEDGING_TERMS.has(w)) hedgingCount++;
    if (SUBORDINATION_MARKERS.has(w)) subordinationCount++;
    if (FUNCTION_WORDS.has(w)) functionWordCount++;
  }

  const hedgingDensity = Number(((hedgingCount / totalTokens) * 100).toFixed(2));
  const subordinationIndex = Number(((subordinationCount / totalTokens) * 100).toFixed(2));

  // Nominal / Stance ratio: ratio of content words vs function words as proxy
  const contentWordCount = totalTokens - functionWordCount;
  const nominalRatio = Number(
    (contentWordCount / Math.max(1, functionWordCount)).toFixed(2)
  );

  return {
    totalTokens,
    uniqueTokens,
    typeTokenRatio,
    averageSentenceLength: avgSentenceLength,
    sentenceLengthVariance: variance,
    subordinationIndex,
    punctuationCadence: {
      dashesPer1k,
      semicolonsPer1k,
      parenthesesPer1k,
      colonsPer1k,
    },
    hedgingDensity,
    nominalRatio,
  };
}

/**
 Generates structural annotations for a text segment for the Linguistic Refraction view
 */
export function extractStructuralAnnotations(text: string): LinguisticRefractionAnnotation[] {
  const annotations: LinguisticRefractionAnnotation[] = [];
  const words = text.split(/\s+/);

  for (const rawWord of words) {
    const clean = rawWord.toLowerCase().replace(/[^\p{L}]/gu, '');
    if (HEDGING_TERMS.has(clean)) {
      annotations.push({
        term: rawWord,
        annotationType: 'qualifier',
        explanation: 'Epistemic qualification: modulates assertion boundary without dogmatic claim.',
      });
    } else if (SUBORDINATION_MARKERS.has(clean)) {
      annotations.push({
        term: rawWord,
        annotationType: 'pivot',
        explanation: 'Discursive pivot: opens a conditional or dialectical contrast clause.',
      });
    }
  }

  // Check punctuation markers
  if (text.includes('—') || text.includes('--')) {
    annotations.push({
      term: '—',
      annotationType: 'cadence',
      explanation: 'Em-dash parenthetical break: introduces asynchronous self-correction or qualification.',
    });
  }
  if (text.includes('(') && text.includes(')')) {
    annotations.push({
      term: '(...)',
      annotationType: 'cadence',
      explanation: 'Metalinguistic aside: whispers supplementary context without breaking line cadence.',
    });
  }

  return annotations;
}

/**
 Generates a default, canonical baseline Linguistic Signature for an author based on existing Studio/Journal corpus
 */
export function generateDefaultLinguisticSignature(
  userId = 'subject_000a',
  existingSamples: LinguisticCorpusSample[] = []
): LinguisticSignatureRecord {
  const defaultSamples: LinguisticCorpusSample[] =
    existingSamples.length > 0
      ? existingSamples
      : [
          {
            id: 'sample-01-scry-manifesto',
            title: 'Architectural Shadow & Fragment Note',
            text: 'Travertine carries an unhurried, almost geological silence—perhaps because light doesn’t bounce off porous stone so much as nest within its cavities. We should resist glossy finishes; a room must remember dusk.',
            modality: 'writing',
            source: 'studio',
            createdAt: Date.now() - 86400000 * 2,
            wordCount: 36,
            consented: true,
          },
          {
            id: 'sample-02-memo-verbatim',
            title: 'Verbatim Studio Spoken Recording',
            text: 'I keep thinking about the binder—not the object itself, but the tension of the rings against the paper stock. It feels... well, somewhat monastic. When you turn an uncoated page, the friction is deliberate.',
            modality: 'speech',
            source: 'memo',
            createdAt: Date.now() - 86400000,
            wordCount: 39,
            consented: true,
            transcriptionType: 'verbatim',
          },
          {
            id: 'sample-03-journal-reflection',
            title: 'Journal: Nocturne & Epistemic Boundaries',
            text: 'What is a question you are too scared to ask? Often it is whether our restraint is genuine aesthetic conviction or merely an elaborate defense against vulgar exuberance. Insofar as silence remains articulate, we will honor the negative space.',
            modality: 'writing',
            source: 'journal',
            createdAt: Date.now() - 3600000 * 6,
            wordCount: 42,
            consented: true,
          },
        ];

  const metrics = computeDeterministicStylometry(
    defaultSamples.map((s) => s.text)
  );

  const observations: IdiolectObservation[] = [
    {
      id: 'obs-01-recursive-qualification',
      category: 'syntactic',
      claim: 'Recursive Qualification & Parenthetical Hesitation',
      explanation:
        'You frequently introduce an assertion, qualify its scope with an epistemic hedge ("perhaps", "somewhat"), and append an em-dash or aside before delivering the final thesis.',
      confidence: 0.94,
      userApproved: true,
      evidenceQuotes: [
        {
          sampleId: 'sample-01-scry-manifesto',
          sourceTitle: 'Architectural Shadow & Fragment Note',
          excerpt:
            'Travertine carries an unhurried, almost geological silence—perhaps because light doesn’t bounce off porous stone so much as nest within its cavities.',
          modality: 'writing',
        },
        {
          sampleId: 'sample-02-memo-verbatim',
          sourceTitle: 'Verbatim Studio Spoken Recording',
          excerpt:
            'It feels... well, somewhat monastic. When you turn an uncoated page, the friction is deliberate.',
          modality: 'speech',
        },
      ],
    },
    {
      id: 'obs-02-spatial-metaphors',
      category: 'lexical',
      claim: 'Architectural & Lithic Conceptual Metaphors',
      explanation:
        'Abstract psychological or philosophical ideas are consistently translated into tactile, physical substrates (e.g. travertine, cavities, cavities, paper friction, porous barriers).',
      confidence: 0.89,
      userApproved: true,
      evidenceQuotes: [
        {
          sampleId: 'sample-01-scry-manifesto',
          sourceTitle: 'Architectural Shadow & Fragment Note',
          excerpt:
            'light doesn’t bounce off porous stone so much as nest within its cavities. We should resist glossy finishes.',
          modality: 'writing',
        },
      ],
    },
    {
      id: 'obs-03-dialectical-tensions',
      category: 'discursive',
      claim: 'Dialectical Self-Interrogation',
      explanation:
        'Rather than declaring dogmatic conclusions, your rhetoric frequently presents dual contradictory poles ("genuine aesthetic conviction or merely an elaborate defense") before finding equilibrium.',
      confidence: 0.87,
      userApproved: true,
      evidenceQuotes: [
        {
          sampleId: 'sample-03-journal-reflection',
          sourceTitle: 'Journal: Nocturne & Epistemic Boundaries',
          excerpt:
            'Often it is whether our restraint is genuine aesthetic conviction or merely an elaborate defense against vulgar exuberance.',
          modality: 'writing',
        },
      ],
    },
    {
      id: 'obs-04-temporal-contrast',
      category: 'temporal',
      claim: 'Spoken Pauses Retained in Verbatim Registers',
      explanation:
        'Spoken memos contain conversational repair markers ("well...", "not the object itself, but") that evaporate in written essays, indicating intentional post-production tightening.',
      confidence: 0.91,
      userApproved: true,
      evidenceQuotes: [
        {
          sampleId: 'sample-02-memo-verbatim',
          sourceTitle: 'Verbatim Studio Spoken Recording',
          excerpt:
            'I keep thinking about the binder—not the object itself, but the tension of the rings against the paper stock. It feels... well, somewhat monastic.',
          modality: 'speech',
        },
      ],
    },
  ];

  const refractions: LinguisticRefractionItem[] = [
    {
      id: 'refract-01',
      sampleId: 'sample-02-memo-verbatim',
      originalText:
        'I keep thinking about the binder—not the object itself, but the tension of the rings against the paper stock. It feels... well, somewhat monastic.',
      structuralAnnotations: [
        {
          term: '—not the object itself, but',
          annotationType: 'pivot',
          explanation: 'Syntactic redirection: shifts focus from container to relational tension.',
        },
        {
          term: 'well, somewhat',
          annotationType: 'qualifier',
          explanation: 'Verbatim speech hedge: moderates ascetic tone.',
        },
        {
          term: 'monastic',
          annotationType: 'metaphor',
          explanation: 'Cultural lineage anchor to contemplative discipline.',
        },
      ],
      statedIntent: 'Convey the tactile intimacy and deliberate slowness of opening a physical monograph.',
      refractedTranslation:
        'The monograph binder commands tactile attention through mechanical resistance: iron rings pressing into heavy cotton rag evoke the measured quietude of an archival scriptorium.',
      intendedAudience: 'Curatorial Monograph / Academic Readers',
    },
    {
      id: 'refract-02',
      sampleId: 'sample-03-journal-reflection',
      originalText:
        'What is a question you are too scared to ask? Often it is whether our restraint is genuine aesthetic conviction or merely an elaborate defense against vulgar exuberance.',
      structuralAnnotations: [
        {
          term: 'whether... or merely',
          annotationType: 'pivot',
          explanation: 'Dialectical bifurcation: balances two competing psychological motives.',
        },
        {
          term: 'vulgar exuberance',
          annotationType: 'cadence',
          explanation: 'High-contrast aesthetic exclusion boundary.',
        },
      ],
      statedIntent: 'Question whether minimalist restraint is authentic or defensive posture.',
      refractedTranslation:
        'Minimalism faces its own interrogation: is our silence an authentic discipline of form, or a cultivated armor against noise?',
      intendedAudience: 'Public Manifesto / High Editorial Essay',
    },
  ];

  return {
    id: `idiolect_sig_${userId}_v1`,
    userId,
    version: 1,
    updatedAt: Date.now(),
    status: 'reviewed',
    corpus: {
      sampleCount: defaultSamples.length,
      totalTokens: metrics.totalTokens,
      modalities: ['writing', 'speech'],
      sampleIds: defaultSamples.map((s) => s.id),
      samples: defaultSamples,
    },
    metrics,
    semanticClusters: [
      {
        theme: 'Lithic & Travertine Architecture',
        sampleIds: ['sample-01-scry-manifesto'],
        sampleExcerpts: ['cavities', 'porous stone', 'geological silence'],
      },
      {
        theme: 'Archival Materiality & Tactile Friction',
        sampleIds: ['sample-02-memo-verbatim'],
        sampleExcerpts: ['tension of rings', 'uncoated page', 'monastic friction'],
      },
      {
        theme: 'Dialectics of Restraint & Exuberance',
        sampleIds: ['sample-03-journal-reflection'],
        sampleExcerpts: ['aesthetic conviction', 'defense against vulgar exuberance', 'articulate silence'],
      },
    ],
    observations,
    refractions,
    approvedDirectives: [
      'Preserve measured em-dash parenthetical cadence',
      'Anchor abstract discourse in lithic and tactile material metaphors',
      'Maintain dialectical tension prior to thesis resolution',
    ],
  };
}

/**
 Dispatches a client-side API call to /api/gemini/idiolect-synthesize or executes local synthesis
 */
export async function synthesizeLinguisticSignature(
  samples: LinguisticCorpusSample[],
  userId = 'subject_000a'
): Promise<LinguisticSignatureRecord> {
  const metrics = computeDeterministicStylometry(samples.map((s) => s.text));

  try {
    let customApiKey = '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (typeof window !== 'undefined') {
      try {
        const [{ readIsolatedGeminiByokKey }, { buildAuthenticatedAiHeaders }] = await Promise.all([
          import('./geminiService'),
          import('./commerceClient'),
        ]);
        customApiKey = readIsolatedGeminiByokKey();
        Object.assign(headers, await buildAuthenticatedAiHeaders(customApiKey));
      } catch {
        // Safe fallback if browser auth is unavailable
      }
    }
    const res = await fetch('/api/gemini/idiolect-synthesize', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        userId,
        samples: samples.map((s) => ({
          id: s.id,
          title: s.title,
          text: s.text,
          modality: s.modality,
          source: s.source,
          transcriptionType: s.transcriptionType,
        })),
        metrics,
        ...(customApiKey ? { customApiKey } : {}),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.observations && Array.isArray(data.observations)) {
        return {
          id: `idiolect_sig_${userId}_${Date.now()}`,
          userId,
          version: (data.version || 1) + 1,
          updatedAt: Date.now(),
          status: 'reviewed',
          corpus: {
            sampleCount: samples.length,
            totalTokens: metrics.totalTokens,
            modalities: Array.from(new Set(samples.map((s) => s.modality))),
            sampleIds: samples.map((s) => s.id),
            samples,
          },
          metrics,
          semanticClusters: data.semanticClusters || [],
          observations: data.observations,
          refractions: data.refractions || [],
          approvedDirectives: data.approvedDirectives || [
            'Preserve measured em-dash parenthetical cadence',
            'Anchor abstract discourse in lithic and tactile material metaphors',
          ],
        };
      }
    }
  } catch (err) {
    console.warn('[Idiolect Engine] Server synthesis unavailable, compiling deterministic local signature.', err);
  }

  // Graceful local generation grounded in the actual provided samples
  const deterministic = buildDeterministicObservationsFromSamples(samples, metrics);
  return {
    id: `idiolect_sig_${userId}_${Date.now()}`,
    userId,
    version: 2,
    updatedAt: Date.now(),
    status: 'reviewed',
    corpus: {
      sampleCount: samples.length,
      totalTokens: metrics.totalTokens,
      modalities: Array.from(new Set(samples.map((s) => s.modality))),
      sampleIds: samples.map((s) => s.id),
      samples,
    },
    metrics,
    semanticClusters: deterministic.semanticClusters,
    observations: deterministic.observations,
    refractions: deterministic.refractions,
    approvedDirectives: deterministic.approvedDirectives,
  };
}

const cleanProseFragment = (raw?: string | null): string => {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\[(?:Seasonal Intelligence|IDIOLECT CADENCE DIRECTIVE|OBJECT OF INTEREST|LEXICON ADDITION|RELATIVE INQUIRY)[^\]]*\]:?/gi, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

/**
 * Extracts real writing samples from a user's Zines for Idiometry / Idiolect analysis.
 * Pulls seed prompts, abstracts/theses, oracular mirrors, expanded reflections,
 * page body copy, conclusions, and voiceover scripts into clean corpus samples.
 */
export function extractWritingSamplesFromZines(
  zines: ZineMetadata[]
): LinguisticCorpusSample[] {
  const samples: LinguisticCorpusSample[] = [];

  for (const zine of zines || []) {
    if (!zine || !zine.id) continue;
    const content = zine.content;
    const rawParts: string[] = [];

    const pushIfDistinct = (val?: string | null) => {
      const cleaned = cleanProseFragment(val);
      if (!cleaned || cleaned.length < 18) return;
      const key = cleaned.slice(0, 72).toLowerCase();
      if (!rawParts.some((p) => p.slice(0, 72).toLowerCase() === key)) {
        rawParts.push(cleaned);
      }
    };

    // Prioritize user-authored seed prompt & thesis, then editorial reflections and plate copy
    pushIfDistinct(content?.seedPrompt);
    pushIfDistinct(zine.conceptualThesis);
    pushIfDistinct(zine.abstract);
    pushIfDistinct(content?.oracular_mirror);
    pushIfDistinct(content?.expanded_reflection);
    pushIfDistinct(content?.structuralConclusion);

    if (Array.isArray(content?.pages)) {
      for (const page of content.pages) {
        if (!page) continue;
        pushIfDistinct(page.bodyCopy);
        pushIfDistinct((page as any).editorialText);
        pushIfDistinct((page as any).body);
        pushIfDistinct(page.audioNotes);
      }
    }

    pushIfDistinct(content?.voiceoverScript);

    const combined = rawParts.join('\n\n').slice(0, 2800).trim();
    const tokens = tokenizeWords(combined);
    if (tokens.length < 10) continue;

    const zineTitle = (zine.title || content?.title || 'Untitled Edition').trim();
    samples.push({
      id: `zine-sample-${zine.id}`,
      title: `Zine: ${zineTitle}`,
      text: combined,
      modality: 'writing',
      source: 'zine',
      zineId: zine.id,
      zineTitle,
      createdAt: zine.timestamp || Date.now(),
      wordCount: tokens.length,
      consented: true,
      transcriptionType: 'none',
    });
  }

  return samples.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/**
 * Builds deterministic, evidence-quoted Idiolect observations, semantic clusters,
 * structural refractions, and voice directives directly from the provided corpus samples.
 */
export function buildDeterministicObservationsFromSamples(
  samples: LinguisticCorpusSample[],
  metrics: StylometryMetrics
): {
  observations: IdiolectObservation[];
  semanticClusters: LinguisticSignatureRecord['semanticClusters'];
  refractions: LinguisticRefractionItem[];
  approvedDirectives: string[];
} {
  const activeSamples = samples.filter((s) => s.consented !== false && s.text.trim().length > 0);
  if (activeSamples.length === 0) {
    return {
      observations: [],
      semanticClusters: [],
      refractions: [],
      approvedDirectives: [],
    };
  }

  const pickExcerpt = (
    predicate: (sentence: string) => boolean
  ): { sample: LinguisticCorpusSample; excerpt: string } => {
    for (const sample of activeSamples) {
      const sentences = splitSentences(sample.text);
      const match = sentences.find((s) => s.length >= 24 && predicate(s));
      if (match) return { sample, excerpt: match.slice(0, 240) };
    }
    const fallbackSample = activeSamples[0];
    const fallbackSentence = splitSentences(fallbackSample.text)[0] || fallbackSample.text;
    return { sample: fallbackSample, excerpt: fallbackSentence.slice(0, 240) };
  };

  // Top recurring content words (>= 5 chars, non-stopword)
  const wordFreq = new Map<string, { count: number; sampleIds: Set<string> }>();
  for (const sample of activeSamples) {
    for (const w of tokenizeWords(sample.text)) {
      if (w.length < 5 || STOP_WORDS_FOR_THEMES.has(w) || FUNCTION_WORDS.has(w)) continue;
      const entry = wordFreq.get(w) || { count: 0, sampleIds: new Set<string>() };
      entry.count += 1;
      entry.sampleIds.add(sample.id);
      wordFreq.set(w, entry);
    }
  }
  const rankedTerms = Array.from(wordFreq.entries())
    .sort((a, b) => b[1].count - a[1].count || b[0].length - a[0].length)
    .slice(0, 12);

  const observations: IdiolectObservation[] = [];

  // 1. Syntactic cadence observation
  const cadenceEvidence = pickExcerpt(
    (s) => s.includes('—') || s.includes('--') || s.includes(';') || tokenizeWords(s).length >= 16
  );
  const cadenceDescriptor =
    metrics.averageSentenceLength >= 20
      ? 'Extended Periodic Sentence Architecture'
      : metrics.averageSentenceLength <= 12
      ? 'Aphoristic & Clipped Sentence Cadence'
      : 'Balanced Editorial Clause Pacing';
  observations.push({
    id: 'obs-synth-cadence',
    category: 'syntactic',
    claim: cadenceDescriptor,
    explanation: `Across ${activeSamples.length} sample${activeSamples.length === 1 ? '' : 's'} (${metrics.totalTokens} words), sentences average ${metrics.averageSentenceLength} words with ±${metrics.sentenceLengthVariance} variance and ${metrics.punctuationCadence.dashesPer1k} em-dashes per 1k words.`,
    confidence: Math.min(0.95, Number((0.68 + Math.min(metrics.totalTokens, 600) / 2200).toFixed(2))),
    userApproved: true,
    evidenceQuotes: [
      {
        sampleId: cadenceEvidence.sample.id,
        sourceTitle: cadenceEvidence.sample.title,
        excerpt: cadenceEvidence.excerpt,
        modality: cadenceEvidence.sample.modality,
      },
    ],
  });

  // 2. Lexical range & recurring vocabulary observation
  const topWordsList = rankedTerms.slice(0, 5).map(([w]) => w);
  const lexicalEvidence = pickExcerpt((s) =>
    topWordsList.some((term) => s.toLowerCase().includes(term))
  );
  observations.push({
    id: 'obs-synth-lexical',
    category: 'lexical',
    claim:
      metrics.typeTokenRatio >= 0.62
        ? 'High-Specificity Lexical Range'
        : 'Focused Thematic Vocabulary Cohesion',
    explanation: `Type-token ratio measures ${(metrics.typeTokenRatio * 100).toFixed(0)}% (${metrics.uniqueTokens} distinct words of ${metrics.totalTokens}), anchored by recurring terms${topWordsList.length ? ` such as ${topWordsList.map((w) => `"${w}"`).join(', ')}` : ''}.`,
    confidence: Math.min(0.94, Number((0.7 + Math.min(metrics.uniqueTokens, 400) / 1800).toFixed(2))),
    userApproved: true,
    evidenceQuotes: [
      {
        sampleId: lexicalEvidence.sample.id,
        sourceTitle: lexicalEvidence.sample.title,
        excerpt: lexicalEvidence.excerpt,
        modality: lexicalEvidence.sample.modality,
      },
    ],
  });

  // 3. Discursive / Epistemic stance observation
  const stanceEvidence = pickExcerpt((s) =>
    tokenizeWords(s).some((w) => HEDGING_TERMS.has(w) || SUBORDINATION_MARKERS.has(w))
  );
  observations.push({
    id: 'obs-synth-discursive',
    category: 'discursive',
    claim:
      metrics.hedgingDensity >= 1.2
        ? 'Qualified, Exploratory Epistemic Stance'
        : 'Direct, Declarative Editorial Voice',
    explanation: `Epistemic hedging sits at ${metrics.hedgingDensity}% with a ${metrics.subordinationIndex}% subordination index and ${metrics.nominalRatio} content-to-function word ratio, shaping how firmly claims are framed.`,
    confidence: Math.min(0.92, Number((0.66 + Math.min(metrics.totalTokens, 500) / 2000).toFixed(2))),
    userApproved: true,
    evidenceQuotes: [
      {
        sampleId: stanceEvidence.sample.id,
        sourceTitle: stanceEvidence.sample.title,
        excerpt: stanceEvidence.excerpt,
        modality: stanceEvidence.sample.modality,
      },
    ],
  });

  // 4. Zine corpus provenance observation if Zine samples exist
  const zineSamples = activeSamples.filter((s) => s.source === 'zine');
  if (zineSamples.length > 0) {
    const zineWords = zineSamples.reduce((sum, s) => sum + (s.wordCount || 0), 0);
    const zineQuoteSample = zineSamples[0];
    const zineQuote = splitSentences(zineQuoteSample.text)[0] || zineQuoteSample.text.slice(0, 220);
    observations.push({
      id: 'obs-synth-zine-corpus',
      category: 'temporal',
      claim: `Cross-Zine Authored Voice (${zineSamples.length} Edition${zineSamples.length === 1 ? '' : 's'})`,
      explanation: `${zineWords.toLocaleString()} words drawn directly from your Zine archive contribute to this signature, grounding the reading in your real published and draft writing rather than synthetic prompts.`,
      confidence: 0.93,
      userApproved: true,
      evidenceQuotes: [
        {
          sampleId: zineQuoteSample.id,
          sourceTitle: zineQuoteSample.title,
          excerpt: zineQuote.slice(0, 240),
          modality: 'writing',
        },
      ],
    });
  }

  // Build up to 3 semantic clusters from the most frequent content terms
  const semanticClusters: LinguisticSignatureRecord['semanticClusters'] = [];
  const chunkSize = Math.max(2, Math.ceil(rankedTerms.length / 3));
  for (let i = 0; i < rankedTerms.length && semanticClusters.length < 3; i += chunkSize) {
    const slice = rankedTerms.slice(i, i + chunkSize);
    if (slice.length === 0) continue;
    const lead = slice[0][0];
    const clusterSampleIds = Array.from(
      new Set(slice.flatMap(([, info]) => Array.from(info.sampleIds)))
    );
    semanticClusters.push({
      theme: `${lead.charAt(0).toUpperCase()}${lead.slice(1)} & Adjacent Lexicon`,
      sampleIds: clusterSampleIds,
      sampleExcerpts: slice.map(([term]) => term),
    });
  }

  // Build up to 2 structural refractions from the user's real samples
  const refractions: LinguisticRefractionItem[] = activeSamples.slice(0, 2).map((sample, idx) => {
    const sentences = splitSentences(sample.text);
    const excerpt = (sentences.slice(0, 2).join(' ') || sample.text).slice(0, 280);
    const annotations = extractStructuralAnnotations(excerpt);
    const fallbackAnnotation: LinguisticRefractionAnnotation[] =
      annotations.length > 0
        ? annotations.slice(0, 3)
        : [
            {
              term: topWordsList[idx] || tokenizeWords(excerpt)[0] || 'cadence',
              annotationType: 'cadence',
              explanation: 'Primary lexical anchor establishing the rhythm of this passage.',
            },
          ];

    return {
      id: `refract-local-${sample.id}`,
      sampleId: sample.id,
      originalText: excerpt,
      structuralAnnotations: fallbackAnnotation,
      statedIntent: `Drawn from ${sample.title} (${sample.wordCount} words, ${sample.source.toUpperCase()}).`,
      refractedTranslation: excerpt,
      intendedAudience:
        sample.source === 'zine' ? 'Zine Monograph Voice' : 'Archival Editorial Register',
    };
  });

  const approvedDirectives = [
    metrics.averageSentenceLength >= 18
      ? `Preserve measured ~${Math.round(metrics.averageSentenceLength)}-word cadence with room for qualified dependent clauses`
      : `Keep sentences crisp (~${Math.max(8, Math.round(metrics.averageSentenceLength))} words) with deliberate pacing`,
    topWordsList.length >= 2
      ? `Echo recurring authored vocabulary (${topWordsList.slice(0, 4).join(', ')}) when appropriate`
      : 'Preserve authored vocabulary specificity and nominal density',
    metrics.hedgingDensity >= 1.0
      ? 'Retain exploratory, non-dogmatic qualification rather than flattening nuance'
      : 'Keep assertions direct, clear, and minimally hedged',
  ];

  return {
    observations,
    semanticClusters,
    refractions,
    approvedDirectives,
  };
}

/**
 * Merges writing samples extracted from the user's Zines into their LinguisticSignatureRecord,
 * preserving consent toggles on existing samples and recomputing stylometrics & observations.
 */
export function mergeZineSamplesIntoLinguisticSignature(
  current: LinguisticSignatureRecord,
  zines: ZineMetadata[],
  options?: {
    selectedZineIds?: string[];
    replaceDemoSamples?: boolean;
  }
): {
  signature: LinguisticSignatureRecord;
  importedCount: number;
  updatedCount: number;
  extractedSamples: LinguisticCorpusSample[];
} {
  const selectedSet = options?.selectedZineIds
    ? new Set(options.selectedZineIds)
    : null;
  const targetZines = selectedSet
    ? zines.filter((z) => selectedSet.has(z.id))
    : zines;

  const extractedSamples = extractWritingSamplesFromZines(targetZines);
  if (extractedSamples.length === 0) {
    return {
      signature: current,
      importedCount: 0,
      updatedCount: 0,
      extractedSamples: [],
    };
  }

  const existingSamples = current.corpus?.samples || [];
  const existingById = new Map(existingSamples.map((s) => [s.id, s]));

  let importedCount = 0;
  let updatedCount = 0;

  const nextSamplesMap = new Map<string, LinguisticCorpusSample>();

  // Keep existing non-demo samples (or all existing samples if replaceDemoSamples === false)
  const shouldStripDemo = options?.replaceDemoSamples !== false;
  for (const existing of existingSamples) {
    if (shouldStripDemo && DEMO_BASELINE_SAMPLE_IDS.has(existing.id)) {
      continue;
    }
    nextSamplesMap.set(existing.id, existing);
  }

  for (const extracted of extractedSamples) {
    const prev = existingById.get(extracted.id);
    if (prev) {
      updatedCount += 1;
      nextSamplesMap.set(extracted.id, {
        ...extracted,
        consented: prev.consented,
      });
    } else {
      importedCount += 1;
      nextSamplesMap.set(extracted.id, extracted);
    }
  }

  const mergedSamples = Array.from(nextSamplesMap.values()).sort(
    (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
  );
  const consentedSamples = mergedSamples.filter((s) => s.consented);
  const metrics = computeDeterministicStylometry(consentedSamples.map((s) => s.text));
  const deterministic = buildDeterministicObservationsFromSamples(consentedSamples, metrics);

  const signature: LinguisticSignatureRecord = {
    ...current,
    version: (current.version || 1) + 1,
    updatedAt: Date.now(),
    status: 'reviewed',
    corpus: {
      sampleCount: consentedSamples.length,
      totalTokens: metrics.totalTokens,
      modalities: Array.from(new Set(consentedSamples.map((s) => s.modality))),
      sampleIds: consentedSamples.map((s) => s.id),
      samples: mergedSamples,
    },
    metrics,
    semanticClusters:
      deterministic.semanticClusters.length > 0
        ? deterministic.semanticClusters
        : current.semanticClusters,
    observations:
      deterministic.observations.length > 0
        ? deterministic.observations
        : current.observations,
    refractions:
      deterministic.refractions.length > 0
        ? deterministic.refractions
        : current.refractions,
    approvedDirectives:
      deterministic.approvedDirectives.length > 0
        ? deterministic.approvedDirectives
        : current.approvedDirectives,
  };

  return {
    signature,
    importedCount,
    updatedCount,
    extractedSamples,
  };
}

export interface DistilledIdiolectDirection {
  direction: string;
  rationale: string;
  sourceExcerpt: string;
  source: 'ai' | 'deterministic';
}

const normalizeDirectiveKey = (d: string): string =>
  d
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Deterministic fallback that inspects saved lines (prioritizing standout zine highlights)
 * and extracts a concrete, topic-transferable phrasing/pacing direction not already present.
 */
export function distillDeterministicDirectionFromSamples(
  samples: LinguisticCorpusSample[],
  existingDirectives: string[] = []
): DistilledIdiolectDirection {
  const existingKeys = new Set(existingDirectives.map(normalizeDirectiveKey));
  const prioritized = [
    ...samples.filter((s) => s.source === 'zine' && s.consented !== false),
    ...samples.filter((s) => s.source !== 'zine' && s.consented !== false),
  ].filter((s) => s.text && s.text.trim().length >= 8);

  const combined = prioritized.map((s) => s.text).join('\n');
  const firstExcerpt = (prioritized[0]?.text || '').trim().slice(0, 140);

  const candidates: Array<{
    test: () => boolean;
    direction: string;
    rationale: string;
    findExcerpt: () => string;
  }> = [
    {
      test: () => /\?[^?]{1,45}\?/.test(combined),
      direction:
        'Follow a direct question with a short second question or fragment that makes the reader reconsider what they just heard.',
      rationale: 'Drawn from paired rhetorical questions that double back on the opening premise.',
      findExcerpt: () => {
        const hit = prioritized.find((s) => /\?[^?]{1,45}\?/.test(s.text));
        return (hit?.text || firstExcerpt).trim().slice(0, 140);
      },
    },
    {
      test: () => /—|--/.test(combined),
      direction:
        'Interrupt a steady declarative clause with an em-dash self-correction that narrows the claim before the period.',
      rationale: 'Captures the mid-sentence pivot and tonal tightening created by your em-dash breaks.',
      findExcerpt: () => {
        const hit = prioritized.find((s) => /—|--/.test(s.text));
        return (hit?.text || firstExcerpt).trim().slice(0, 140);
      },
    },
    {
      test: () =>
        prioritized.some((s) => {
          const sents = splitSentences(s.text);
          if (sents.length < 2) return false;
          const lengths = sents.map((x) => tokenizeWords(x).length);
          return Math.max(...lengths) >= 14 && Math.min(...lengths) <= 6;
        }),
      direction:
        'Set up an idea in one measured, multi-clause sentence, then land the turn in a crisp fragment of six words or fewer.',
      rationale: 'Mirrors the rhythmic contrast between extended clauses and sudden short endings in your saved lines.',
      findExcerpt: () => firstExcerpt,
    },
    {
      test: () => combined.includes(':'),
      direction:
        'Use a colon as a quiet hinge: state the surface observation first, then reveal the sharper implication after the pause.',
      rationale: 'Preserves the two-beat reveal rhythm found in your colon-hinged passages.',
      findExcerpt: () => {
        const hit = prioritized.find((s) => s.text.includes(':'));
        return (hit?.text || firstExcerpt).trim().slice(0, 140);
      },
    },
    {
      test: () =>
        tokenizeWords(combined).some((w) => HEDGING_TERMS.has(w) || SUBORDINATION_MARKERS.has(w)),
      direction:
        'Qualify a bold observation with a brief epistemic hinge before committing, keeping the voice exploratory rather than dogmatic.',
      rationale: 'Reflects the measured qualification and conditional framing across your saved lines.',
      findExcerpt: () => firstExcerpt,
    },
    {
      test: () => true,
      direction:
        'Open a paragraph with a concrete sensory anchor before stepping back into the larger claim.',
      rationale: 'Translates your preference for grounded, tactile openings into any new subject.',
      findExcerpt: () => firstExcerpt,
    },
    {
      test: () => true,
      direction:
        'End a key section with an unhurried counter-question rather than closing on a neat summary.',
      rationale: 'Keeps the closing cadence open and reflective in keeping with your saved corpus.',
      findExcerpt: () => firstExcerpt,
    },
  ];

  for (const candidate of candidates) {
    if (!candidate.test()) continue;
    if (!existingKeys.has(normalizeDirectiveKey(candidate.direction))) {
      return {
        direction: candidate.direction,
        rationale: candidate.rationale,
        sourceExcerpt: candidate.findExcerpt(),
        source: 'deterministic',
      };
    }
  }

  return {
    direction:
      'Let one deliberate pause—a short line break or brief aside—carry the emotional turn instead of spelling it out.',
    rationale: 'Adds a fresh rhythmic pacing rule grounded in your saved passages.',
    sourceExcerpt: firstExcerpt,
    source: 'deterministic',
  };
}

/**
 * Calls POST /api/gemini/idiolect-distill-direction to synthesize one concrete, topic-transferable
 * writing direction from saved zine highlights (or recent corpus samples), with deterministic fallback.
 */
export async function distillIdiolectDirectionFromSamples(
  samples: LinguisticCorpusSample[],
  existingDirectives: string[] = []
): Promise<DistilledIdiolectDirection> {
  const prioritized = [
    ...samples.filter((s) => s.source === 'zine' && s.consented !== false),
    ...samples.filter((s) => s.source !== 'zine' && s.consented !== false),
  ]
    .filter((s) => s.text && s.text.trim().length >= 8)
    .slice(0, 10);

  if (prioritized.length === 0) {
    return distillDeterministicDirectionFromSamples(samples, existingDirectives);
  }

  try {
    let customApiKey = '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (typeof window !== 'undefined') {
      try {
        const [{ readIsolatedGeminiByokKey }, { buildAuthenticatedAiHeaders }] = await Promise.all([
          import('./geminiService'),
          import('./commerceClient'),
        ]);
        customApiKey = readIsolatedGeminiByokKey();
        Object.assign(headers, await buildAuthenticatedAiHeaders(customApiKey));
      } catch {
        // Safe fallback if browser auth is unavailable
      }
    }

    const res = await fetch('/api/gemini/idiolect-distill-direction', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        samples: prioritized.map((s) => ({
          id: s.id,
          title: s.title,
          text: s.text,
          source: s.source,
        })),
        existingDirectives,
        ...(customApiKey ? { customApiKey } : {}),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const direction = typeof data?.direction === 'string' ? data.direction.trim() : '';
      if (direction.length >= 12) {
        return {
          direction,
          rationale:
            typeof data?.rationale === 'string' && data.rationale.trim()
              ? data.rationale.trim()
              : 'Synthesized from your saved lines.',
          sourceExcerpt:
            typeof data?.sourceExcerpt === 'string'
              ? data.sourceExcerpt.trim().slice(0, 180)
              : prioritized[0].text.trim().slice(0, 140),
          source: 'ai',
        };
      }
    }
  } catch (err) {
    console.warn('[Idiolect Engine] Direction distillation falling back to deterministic analysis.', err);
  }

  return distillDeterministicDirectionFromSamples(prioritized, existingDirectives);
}

/**
 * Appends a distilled writing direction to a LinguisticSignatureRecord's approvedDirectives
 * without duplicating an existing entry.
 */
export function appendApprovedDirectiveToSignature(
  signature: LinguisticSignatureRecord,
  direction: string
): { signature: LinguisticSignatureRecord; added: boolean } {
  const cleaned = direction.trim();
  if (!cleaned) return { signature, added: false };
  const existing = Array.isArray(signature.approvedDirectives) ? signature.approvedDirectives : [];
  const key = normalizeDirectiveKey(cleaned);
  if (existing.some((d) => normalizeDirectiveKey(d) === key)) {
    return { signature, added: false };
  }
  return {
    added: true,
    signature: {
      ...signature,
      version: (signature.version || 1) + 1,
      updatedAt: Date.now(),
      approvedDirectives: [cleaned, ...existing],
    },
  };
}


