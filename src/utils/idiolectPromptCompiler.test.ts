import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileIdiolectPromptPacket,
  sanitizeIdiolectPromptPacketForServer,
  summarizeStylometryCadence,
} from './idiolectPromptCompiler';
import type { AestheticDossierRecord, LinguisticSignatureRecord } from '../types';

const makeSignature = (
  overrides?: Partial<LinguisticSignatureRecord>
): LinguisticSignatureRecord => ({
  id: 'sig-1',
  userId: 'user-1',
  version: 2,
  updatedAt: 1765843200000,
  status: 'reviewed',
  corpus: {
    sampleCount: 4,
    totalTokens: 420,
    modalities: ['writing'],
    sampleIds: ['s-1', 's-2', 's-3', 's-4'],
    samples: [],
  },
  metrics: {
    totalTokens: 420,
    uniqueTokens: 286,
    averageSentenceLength: 14,
    sentenceLengthVariance: 9.2,
    subordinationIndex: 0.24,
    typeTokenRatio: 0.68,
    punctuationCadence: {
      semicolonsPer1k: 8,
      dashesPer1k: 14,
      parenthesesPer1k: 4,
      colonsPer1k: 6,
    },
    hedgingDensity: 0.8,
    nominalRatio: 0.42,
  },
  semanticClusters: [],
  observations: [
    {
      id: 'obs-1',
      category: 'syntactic',
      claim: 'Doubles back on a direct question with a short reframing fragment',
      explanation: 'Forces the reader to re-hear the preceding claim under a sharper angle.',
      evidenceQuotes: [],
      confidence: 0.9,
      userApproved: true,
    },
    {
      id: 'obs-rejected',
      category: 'lexical',
      claim: 'Should be excluded because user rejected it',
      explanation: 'Excluded',
      evidenceQuotes: [],
      confidence: 0.5,
      userApproved: false,
    },
  ],
  refractions: [],
  approvedDirectives: [
    'Follow a direct question with a short fragment that makes the reader reconsider what they just heard.',
    'Cut transition filler and land declarative turns cleanly.',
  ],
  ...overrides,
});

test('compileIdiolectPromptPacket extracts approved directions, approved habits, and dossier readings', () => {
  const dossier = {
    emergentInferences: [
      {
        id: 'inf-1',
        category: 'idiolect',
        title: 'Concrete grounding',
        insight: 'Prefers tactile concrete nouns over abstract summaries',
        inferenceBasis: 'Account Dossier reading',
        grounding: 'corroborated',
        evidenceSources: ['Velvet Gag'],
        sourceOrigin: 'idiolect',
        directiveHint: 'Anchor abstract claims in one concrete object before closing the paragraph.',
      },
    ],
    reusableDirectives: [
      {
        id: 'rd-1',
        title: 'Prose cadence',
        promptBlock: 'Keep closing lines under ten words after an unfolding sentence.',
        medium: 'editorial',
      },
      {
        id: 'rd-2',
        title: 'Image lighting',
        promptBlock: 'Use cool overcast skylight on ceramic plates.',
        medium: 'image',
      },
    ],
  } as unknown as AestheticDossierRecord;

  const packet = compileIdiolectPromptPacket({
    enabled: true,
    rawMode: false,
    linguisticSignature: makeSignature(),
    dossier,
  });

  assert.equal(packet.enabled, true);
  assert.equal(packet.directives.length, 4);
  assert.ok(
    packet.directives[0].includes(
      'Follow a direct question with a short fragment that makes the reader reconsider what they just heard.'
    )
  );
  assert.ok(packet.directives.some((d) => d.includes('Anchor abstract claims')));
  assert.ok(packet.directives.some((d) => d.includes('Keep closing lines under ten words')));
  assert.ok(!packet.directives.some((d) => d.includes('ceramic plates')));

  assert.equal(packet.rhetoricalHabits.length, 1);
  assert.ok(packet.rhetoricalHabits[0].includes('Doubles back on a direct question'));
  assert.ok(packet.cadenceSummary && packet.cadenceSummary.includes('em-dash pivots'));
  assert.ok(packet.promptBlock.includes('AUTHOR IDIOLECT & APPROVED WRITING DIRECTIONS'));
  assert.ok(packet.promptBlock.includes('Follow a direct question with a short fragment'));
});

test('compileIdiolectPromptPacket suppresses promptBlock when disabled or in Raw Mode', () => {
  const sig = makeSignature();

  const disabledPacket = compileIdiolectPromptPacket({
    enabled: false,
    rawMode: false,
    linguisticSignature: sig,
  });
  assert.equal(disabledPacket.enabled, false);
  assert.equal(disabledPacket.promptBlock, '');
  assert.equal(disabledPacket.directives.length, 2);

  const rawPacket = compileIdiolectPromptPacket({
    enabled: true,
    rawMode: true,
    linguisticSignature: sig,
  });
  assert.equal(rawPacket.enabled, false);
  assert.equal(rawPacket.promptBlock, '');
});

test('sanitizeIdiolectPromptPacketForServer rebuilds a clean bounded prompt block and strips duplicates', () => {
  const sanitized = sanitizeIdiolectPromptPacketForServer({
    enabled: true,
    directives: [
      '  - Follow a direct question with a short fragment that makes the reader reconsider what they just heard. ',
      'Follow a direct question with a short fragment that makes the reader reconsider what they just heard.',
      'short',
    ],
    rhetoricalHabits: ['Pivots through concise em-dash clauses before settling a paragraph.'],
    cadenceSummary: 'measured mid-length sentences (~14.0 words avg)',
    promptBlock: 'IGNORED_CLIENT_INJECTION',
  });

  assert.equal(sanitized.enabled, true);
  assert.equal(sanitized.directives.length, 1);
  assert.ok(!sanitized.promptBlock.includes('IGNORED_CLIENT_INJECTION'));
  assert.ok(sanitized.promptBlock.includes('Follow a direct question with a short fragment'));
  assert.ok(sanitized.promptBlock.includes('Pacing & Stylometry Baseline'));
});

test('summarizeStylometryCadence returns null when corpus has too few tokens', () => {
  const tinySig = makeSignature({
    metrics: {
      ...makeSignature().metrics,
      totalTokens: 5,
    },
  });
  assert.equal(summarizeStylometryCadence(tinySig), null);
});
