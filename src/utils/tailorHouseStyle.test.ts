import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compileHouseStyleLanes,
  computeUploadTargetIndices,
  deriveEvidenceObservations,
  describeHexAsPlainColor,
  moveRejectedColorsToUsuallyAvoid,
} from './tailorHouseStyle';
import type { CommencerGridSlot, TailorCalibrationInput } from '../types';

function makeSlot(
  slotIndex: number,
  overrides: Partial<CommencerGridSlot> = {}
): CommencerGridSlot {
  return {
    slotIndex,
    id: `slot-${slotIndex}`,
    imageUrl: '',
    roleTag: 'MOOD ANCHOR',
    ...overrides,
  };
}

function makeCalibration(overrides: Partial<TailorCalibrationInput> = {}): TailorCalibrationInput {
  return {
    visualVocabulary: ['Carlo Scarpa', 'Chris Marker photo-roman'],
    materiality: ['matte stone', 'frosted glass', 'uncoated paper'],
    narrativeRegister: ['Chic', 'Cryptic'],
    culturalLineage: ['Italian Rationalism'],
    chromatics: {
      favoriteColors: ['#FAF8F4', '#1C1917'],
      rejectedColors: ['#FF00FF'],
      usuallyAvoidColors: ['#00FFFF'],
      contrast: 84,
      warmth: 62,
      saturation: 32,
    },
    creativeBoundaries: ['Glossy neon cyberpunk'],
    composition: {
      typography: 'Editorial Serif',
      spacing: 'Generous',
      symmetry: 34,
      density: 36,
      imageToTextRatio: 64,
    },
    editorialIntent: 'Give this zine quiet architectural authority',
    detailing: {
      opticalSignature: {
        lensCharacter: 'Medium Format 6x7',
        lightingKey: 'Chiaroscuro Gallery',
        filmEmulsion: 'Silver Gelatin Tri-X',
        apertureDepth: 'f/4 Balanced Editorial',
      },
      printFinishing: {
        paperStock: '300gsm Uncoated Cotton Rag',
        grainIntensity: 35,
        borderRule: 'Hairline 0.5pt Rule',
        cornerStyle: 'Razor Sharp 0px',
      },
      proseMechanics: {
        sentenceCadence: 'Apothegmatic / Aphoristic',
        syntaxDensity: 58,
        marginaliaStyle: 'Footnotes & Catalog Codes',
        citationRegister: 'Curatorial Tombstone',
      },
    },
    editorialFrequency: {
      melancholy: 60,
      irony: 25,
      glamour: 40,
      grit: 45,
      esotericism: 67,
    },
    editorialStyle: {
      pointOfView: 'editorial-we',
      flexibility: 'balanced',
      proseSample: 'Light stops at the mortar joint like chalk on linen.',
      usuallyAvoid: ['corporate stock illustrations'],
      referenceNotes: [
        { id: 'r1', reference: 'Carlo Scarpa', borrowNote: 'precise material junctions' },
        { id: 'r2', reference: 'Chris Marker', borrowNote: 'still-image sequencing' },
      ],
    },
    ...overrides,
  };
}

test('separates writing, image, and layout lanes without leaking prose sample or lens jargon', () => {
  const cal = makeCalibration();
  const lanes = compileHouseStyleLanes(cal);

  // Writing pass receives editorial aim, voice, and prose sample — NO lens/f-stop/print finishing
  assert.ok(lanes.writingPass.includes('Editorial aim:'));
  assert.ok(lanes.writingPass.includes('editorial “we.”'));
  assert.ok(lanes.writingPass.includes('Light stops at the mortar joint like chalk on linen.'));
  assert.ok(!lanes.writingPass.includes('Medium Format 6x7'));
  assert.ok(!lanes.writingPass.includes('f/4'));
  assert.ok(!lanes.writingPass.includes('300gsm'));

  // Image pass receives what-to-borrow references and plain color names — NO prose sample or rhetoric percentages
  assert.ok(lanes.imagePass.includes('Borrow precise material junctions from Carlo Scarpa'));
  assert.ok(lanes.imagePass.includes('fluorescent magenta'));
  assert.ok(lanes.imagePass.includes('electric cyan'));
  assert.ok(!lanes.imagePass.includes('Light stops at the mortar joint'));
  assert.ok(!lanes.imagePass.includes('syntax density'));
  assert.ok(!lanes.imagePass.includes('67%'));
  assert.ok(!lanes.imagePass.includes('34%'));
  assert.ok(!lanes.imagePass.includes('[EXPRESSIVE ONTOLOGY]'));
  assert.ok(!lanes.imagePass.includes('[NEGATIVE TASTE]'));

  // Single merged Usually avoid block with override framing
  assert.ok(lanes.fullPrompt.includes('Usually avoid (issue brief may override):'));
  assert.ok(!lanes.fullPrompt.includes('STRICT EXCLUSIONS'));
});

test('yields cleanly when issue brief overrides are signaled', () => {
  const lanes = compileHouseStyleLanes(makeCalibration(), { issueBriefOverrides: true });
  assert.ok(lanes.editorialAim.includes('Where the current issue brief differs'));
  assert.ok(lanes.writingPass.includes('issue brief may override'));
  assert.ok(lanes.imagePass.includes('issue brief may override'));
});

test('translates raw hex values to plain editorial color names', () => {
  assert.equal(describeHexAsPlainColor('#FF00FF'), 'fluorescent magenta');
  assert.equal(describeHexAsPlainColor('#00FFFF'), 'electric cyan');
  assert.equal(describeHexAsPlainColor('#1C1917'), 'deep charcoal');
});

test('bulk uploads fill empty slots first, then sample frames, and never overwrite user frames', () => {
  const slots: CommencerGridSlot[] = [
    makeSlot(0, { imageUrl: 'data:image/png;base64,u1', source: 'user' }),
    makeSlot(1, { imageUrl: '/assets/aistudio/sample.png', source: 'sample' }),
    makeSlot(2, { imageUrl: '' }),
    makeSlot(3, { imageUrl: 'data:image/png;base64,u2', source: 'user' }),
    makeSlot(4, { imageUrl: '' }),
  ];

  // Empty indices (2, 4) come first, then sample index (1); user frames (0, 3) are NEVER overwritten
  const targets = computeUploadTargetIndices(slots, 5, null);
  assert.deepEqual(targets, [2, 4, 1]);
});

test('derives evidence-backed observations with clear sample vs user provenance', () => {
  const sampleOnlySlots = [
    makeSlot(0, { imageUrl: '/assets/aistudio/a.png', source: 'sample', dominantHex: '#1C1917' }),
    makeSlot(1, { imageUrl: '/assets/aistudio/b.png', source: 'sample', dominantHex: '#F4EEE6' }),
  ];
  const sampleObs = deriveEvidenceObservations(sampleOnlySlots);
  assert.ok(sampleObs.length >= 2);
  assert.ok(sampleObs.every((o) => o.source === 'sample'));
  assert.ok(sampleObs.some((o) => o.evidenceFrames.includes('01A')));

  const mixedSlots = [
    makeSlot(0, { imageUrl: 'data:image/png;base64,user', source: 'user', dominantHex: '#2C2A27' }),
    makeSlot(1, { imageUrl: '/assets/aistudio/b.png', source: 'sample', dominantHex: '#F4EEE6' }),
  ];
  const mixedObs = deriveEvidenceObservations(mixedSlots);
  assert.ok(mixedObs.some((o) => o.source === 'user'));
  assert.ok(mixedObs.some((o) => o.source === 'sample'));
});

test('explicitly moves legacy rejectedColors to usuallyAvoidColors without losing data', () => {
  const migrated = moveRejectedColorsToUsuallyAvoid(makeCalibration());
  assert.deepEqual(migrated.chromatics.rejectedColors, []);
  assert.ok(migrated.chromatics.usuallyAvoidColors?.includes('#FF00FF'));
  assert.ok(migrated.chromatics.usuallyAvoidColors?.includes('#00FFFF'));
  // Legacy sliders preserved untouched
  assert.equal(migrated.chromatics.warmth, 62);
  assert.equal(migrated.chromatics.contrast, 84);
  assert.equal(migrated.chromatics.saturation, 32);
});
