import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlateRefinementSuggestions,
  buildPlateReferenceFromDoll,
  buildPlateReferenceFromSpecimen,
} from './plateRefinementSuggestions';

test('buildPlateRefinementSuggestions extracts contextual visual cues from the plate write-up', () => {
  const suggestions = buildPlateRefinementSuggestions({
    prompt: 'A quiet room with a single chair.',
    headline: 'Travertine Courtyard at Dusk',
    bodyCopy: 'Raw linen drapes beside honed travertine walls under soft twilight shadow and brushed brass hardware.',
    zineTone: 'Archival',
  });

  const labels = suggestions.map((s) => s.label);
  assert.ok(labels.includes('Honed Stone Texture'));
  assert.ok(labels.includes('Woven Tactility'));
  assert.ok(labels.includes('Chiaroscuro Dusk'));
  assert.ok(suggestions.some((s) => s.source === 'writeup'));
});

test('buildPlateRefinementSuggestions fills prompt gaps without duplicating present cues', () => {
  const suggestions = buildPlateRefinementSuggestions({
    prompt: 'Close-up editorial photograph in soft diffused natural window light, 35mm film grain.',
    bodyCopy: '',
    zineTone: 'Minimal',
  });

  const ids = new Set(suggestions.map((s) => s.id));
  assert.equal(ids.has('prompt-gap-lighting'), false);
  assert.equal(ids.has('prompt-gap-framing'), false);
  assert.equal(ids.has('prompt-gap-lens'), false);
  assert.ok(ids.has('prompt-gap-material'));
});

test('buildPlateRefinementSuggestions includes Doll Passport and Treatment continuity cues', () => {
  const dollRef = buildPlateReferenceFromDoll({
    id: 'doll_01',
    name: 'Sora Vale',
    starTag: '@sora-vale',
    createdAt: Date.now(),
    appearanceTraits: ['bob haircut', 'amber eyes'],
    canonicalPortraitUrl: 'https://example.com/sora.jpg',
    passport: {} as any,
  });

  const specRef = buildPlateReferenceFromSpecimen({
    id: 'spec_01',
    title: 'Raw Selvedge Denim',
    starTag: '*raw-selvedge',
    category: 'texture',
    imageUrl: 'https://example.com/denim.jpg',
    createdAt: Date.now(),
    structuredSpec: {},
  });

  const suggestions = buildPlateRefinementSuggestions({
    prompt: 'Editorial portrait in a sunlit studio.',
    references: [dollRef, specRef],
    activeTreatment: {
      id: 'treat_silver',
      name: 'Silver Gelatin',
      description: 'Archival B&W',
    } as any,
  });

  assert.ok(suggestions.some((s) => s.source === 'reference' && s.label.includes('@sora-vale')));
  assert.ok(suggestions.some((s) => s.source === 'reference' && s.label.includes('Raw Selvedge')));
  assert.ok(suggestions.some((s) => s.source === 'treatment' && s.label.includes('Silver Gelatin')));
});

test('reference builders map Specimen Cabinet items and Doll Passports cleanly', () => {
  const specRef = buildPlateReferenceFromSpecimen({
    id: 'spec_99',
    title: 'Venetian Plaster',
    category: 'texture',
    imageUrl: 'https://example.com/plaster.jpg',
    createdAt: 1,
    visibility: 'public',
    structuredSpec: {},
  });
  assert.equal(specRef.sourceCollection, 'specimens');
  assert.equal(specRef.translationRole, 'material');
  assert.equal(specRef.handle, '*venetian-plaster');
  assert.equal(specRef.activeForGeneration, true);

  const dollRef = buildPlateReferenceFromDoll({
    id: 'doll_99',
    name: 'Mara Lin',
    appearanceTraits: ['silver hoop earrings'],
    baseDollUrl: 'https://example.com/mara.jpg',
    createdAt: 1,
    passport: {} as any,
  });
  assert.equal(dollRef.sourceCollection, 'dolls');
  assert.equal(dollRef.translationRole, 'character');
  assert.equal(dollRef.handle, '@mara-lin');
  assert.equal(dollRef.strength, 'strong');
});
