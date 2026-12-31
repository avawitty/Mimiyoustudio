import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTasteReadingSnapshot,
  deriveFourSwatchRoles,
  isPublishableTasteReadingPlate,
  resolveSharePaletteOptions,
  sanitizeTasteReadingForPublication,
} from '../src/utils/tasteReading';
import { projectPublicAperture } from '../src/utils/publicAperture';

test('deriveFourSwatchRoles produces 4 distinct semantic roles from house swatches', () => {
  const roles = deriveFourSwatchRoles(['#FAF8F4', '#141413', '#109E6C', '#E4DDD2']);
  assert.equal(roles.length, 4);
  assert.deepEqual(
    roles.map((r) => r.role),
    ['ground', 'surface', 'ink', 'accent']
  );
  assert.equal(roles[0].hex, '#FAF8F4');
  assert.equal(roles[2].hex, '#141413');
  assert.equal(roles[3].hex, '#109E6C');
});

test('resolveSharePaletteOptions exposes issue calibration, house swatches, and saved custom themes', () => {
  const opts = resolveSharePaletteOptions(
    {
      culturalLineage: [],
      visualVocabulary: [],
      materiality: [],
      narrativeRegister: [],
      creativeBoundaries: [],
      chromatics: {
        favoriteColors: ['#F9F7F2', '#1C1917', '#6E1E24', '#D8D3CA'],
        rejectedColors: [],
      },
      composition: {
        typography: 'Serif',
        spacing: 'generous',
        symmetry: 'balanced',
        imageToTextRatio: 60,
      },
    },
    [
      {
        id: 'theme_oxblood',
        canonicalRef: 'theme:theme_oxblood',
        ownerId: 'u1',
        version: 1,
        name: 'Oxblood Press',
        sourceKind: 'manual',
        adherenceMode: 'interpretive',
        creatorReviewed: true,
        roles: {
          primary: '#6E1E24',
          secondary: '#3A1C1F',
          neutral: '#E6DDD6',
          accent: '#9E3A3F',
          background: '#FAF6F2',
          foreground: '#1E1918',
        },
        createdAt: 1,
        updatedAt: 2,
      },
    ]
  );

  assert.equal(opts.length, 3);
  assert.equal(opts[0].id, 'issue_calibration');
  assert.equal(opts[1].id, 'house_swatches');
  assert.equal(opts[2].id, 'theme_oxblood');
  assert.equal(opts[2].swatches.length, 4);
});

test('Taste Reading keeps Tailor prompt block private by default and strips it in Public Aperture', () => {
  const snapshot = buildTasteReadingSnapshot({
    uid: 'u1',
    profile: { handle: 'ava', displayName: 'Ava', tasteProfile: { inspirations: 'Quiet monographs' } },
    calibration: {
      culturalLineage: [],
      visualVocabulary: ['travertine', 'linocut'],
      materiality: ['cotton rag'],
      narrativeRegister: ['Archival'],
      editorialIntent: 'Quiet architectural editions.',
      creativeBoundaries: [],
      chromatics: {
        favoriteColors: ['#FAF8F4', '#EBE6DF', '#141413', '#109E6C'],
        rejectedColors: [],
      },
      composition: {
        typography: 'Editorial serif',
        spacing: 'generous',
        symmetry: 'balanced',
        imageToTextRatio: 60,
      },
    },
    existing: {
      enabled: true,
      includePromptBlock: false,
      tailorPromptBlock: 'SECRET PRIVATE PROMPT',
    },
  });

  assert.equal(snapshot.enabled, true);
  assert.equal(snapshot.includePromptBlock, false);
  assert.equal(snapshot.tailorPromptBlock, undefined);

  const tampered = { ...snapshot, tailorPromptBlock: 'LEAKED PROMPT' };
  const sanitized = sanitizeTasteReadingForPublication(tampered);
  assert.ok(sanitized);
  assert.equal(sanitized.tailorPromptBlock, undefined);

  const projected = projectPublicAperture({
    id: 'zine_1',
    title: 'Test Issue',
    visibility: 'public',
    content: {
      title: 'Test Issue',
      pages: [],
      tasteReadingPlate: tampered,
    },
  });
  assert.ok(projected.zine.content.tasteReadingPlate);
  assert.equal(projected.zine.content.tasteReadingPlate.tailorPromptBlock, undefined);

  // Disabled Taste Reading is omitted completely
  const disabledProjected = projectPublicAperture({
    id: 'zine_2',
    title: 'Test Issue 2',
    visibility: 'public',
    content: {
      title: 'Test Issue 2',
      pages: [],
      tasteReadingPlate: { ...snapshot, enabled: false },
    },
  });
  assert.equal(disabledProjected.zine.content.tasteReadingPlate, undefined);
  assert.equal(isPublishableTasteReadingPlate({ ...snapshot, enabled: false }), false);
});

test('Taste Reading includes Tailor prompt block only when explicitly opted in', () => {
  const optedIn = buildTasteReadingSnapshot({
    uid: 'u1',
    profile: { handle: 'ava', displayName: 'Ava' },
    calibration: {
      culturalLineage: [],
      visualVocabulary: [],
      materiality: [],
      narrativeRegister: ['Lyrical'],
      editorialIntent: 'Warm nocturnal poetry.',
      creativeBoundaries: [],
      chromatics: {
        favoriteColors: ['#FAF8F4', '#141413', '#109E6C'],
        rejectedColors: [],
      },
      composition: {
        typography: 'Serif',
        spacing: 'generous',
        symmetry: 'balanced',
        imageToTextRatio: 50,
      },
    },
    existing: {
      enabled: true,
      includePromptBlock: true,
    },
  });

  assert.equal(optedIn.includePromptBlock, true);
  assert.ok(optedIn.tailorPromptBlock && optedIn.tailorPromptBlock.includes('Warm nocturnal poetry'));

  const sanitized = sanitizeTasteReadingForPublication(optedIn);
  assert.ok(sanitized?.tailorPromptBlock?.includes('Warm nocturnal poetry'));
});
