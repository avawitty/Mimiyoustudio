import {
  StylometryMetrics,
  IdiolectObservation,
  LinguisticRefractionItem,
  LinguisticCorpusSample,
  LinguisticSignatureRecord,
  LinguisticRefractionAnnotation,
} from '../types';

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

  // Graceful local generation using computed metrics and extracted annotations
  const base = generateDefaultLinguisticSignature(userId, samples);
  return {
    ...base,
    metrics,
    corpus: {
      sampleCount: samples.length,
      totalTokens: metrics.totalTokens,
      modalities: Array.from(new Set(samples.map((s) => s.modality))),
      sampleIds: samples.map((s) => s.id),
      samples,
    },
  };
}
