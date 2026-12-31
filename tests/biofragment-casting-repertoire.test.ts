import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BIOFRAGMENT_CASTING_REPERTOIRE,
  BIOFRAGMENT_CASTING_ROADMAP,
  buildCastingPresetJson,
  compileCastingPresetPrompt,
} from '../src/data/biofragmentCastingRepertoire.ts';
import { OMNI_LOOP_DRAFT_EDITIONS } from '../src/data/omniLoopHouseContent.ts';
import { projectPublicAperture } from '../src/utils/publicAperture.ts';

test('Biofragment Merge exposes all 4 inaugural casting plates with local baseline images', () => {
  assert.equal(BIOFRAGMENT_CASTING_REPERTOIRE.length, 4);
  const expectedIds = [
    'first_manifestation',
    'court_of_resemblance',
    'dollmakers_specification',
    'semiotics_of_becoming',
  ];
  assert.deepEqual(
    BIOFRAGMENT_CASTING_REPERTOIRE.map((p) => p.id),
    expectedIds
  );

  for (const plate of BIOFRAGMENT_CASTING_REPERTOIRE) {
    assert.ok(plate.referenceImageUrl.startsWith('/assets/casting/'));
    const diskPath = path.join(process.cwd(), 'public', plate.referenceImageUrl);
    assert.ok(fs.existsSync(diskPath), `Missing baseline plate image: ${diskPath}`);
  }
  assert.equal(BIOFRAGMENT_CASTING_ROADMAP.length, 10);
});

test('compileCastingPresetPrompt injects doll token, season, likeness direction, and only selected symbolic registers', () => {
  const plate = BIOFRAGMENT_CASTING_REPERTOIRE[1]; // Court of Resemblance
  const prompt = compileCastingPresetPrompt({
    plate,
    dollTag: '*Celeste',
    dollName: 'Celeste Moreau',
    season: 'Burning',
    likenessDirection: 'sculptural_reinterpretation',
    symbolicRegisters: ['ghost_mode', 'black_swan'],
  });

  assert.match(prompt, /\*Celeste/);
  assert.match(prompt, /Celeste Moreau/);
  assert.match(prompt, /BURNING SEASON/);
  assert.match(prompt, /Sculptural reinterpretation/);
  assert.match(prompt, /Ghost Mode/);
  assert.match(prompt, /Black Swan/);
  assert.doesNotMatch(prompt, /Symbolic Register — White Swan/);
  assert.doesNotMatch(prompt, /Symbolic Register — The Corps/);
});

test('buildCastingPresetJson conforms to mimi.casting.preset.v1 privacy and non-destructive defaults', () => {
  const plate = BIOFRAGMENT_CASTING_REPERTOIRE[0];
  const preset = buildCastingPresetJson({
    plate,
    characterRef: 'doll_abc',
    season: 'Blooming',
    likenessDirection: 'portrait_faithful',
    symbolicRegisters: ['white_swan'],
  });

  assert.equal(preset.schema, 'mimi.casting.preset.v1');
  assert.equal(preset.presetId, 'omni-loop.casting.001');
  assert.equal(preset.characterRef, 'doll_abc');
  assert.equal(preset.identityPolicy.preserveLikeness, true);
  assert.equal(preset.identityPolicy.allowUserDirectedRevision, true);
  assert.equal(preset.output.destination, 'doll_passport');
  assert.equal(preset.output.replaceCanonical, false);
  assert.equal(preset.output.updateAccountAvatar, false);
  assert.equal(preset.output.visibility, 'private');

  const imaginedPreset = buildCastingPresetJson({
    plate,
    characterRef: '*NewPersona',
    season: 'Frozen',
    likenessDirection: 'imagined_character',
    symbolicRegisters: ['ghost_mode'],
  });
  assert.equal(imaginedPreset.identityPolicy.preserveLikeness, false);
});

test('Biofragment Merge distributes the 4 inaugural casting plates across its own pages and uses the standard casting plate', () => {
  const episode001 = OMNI_LOOP_DRAFT_EDITIONS.find(
    (z) => z.slug === 'omni-loop-001-origin-fragment'
  );
  assert.ok(episode001, 'Episode 001 (Biofragment Merge) must exist');
  assert.equal(
    episode001.content.dollCastingPlate?.castingRepertoireKey,
    undefined,
    'Biofragment Merge should distribute the 4 plates through its zine pages rather than using a separate multi-plate widget'
  );

  const pageUrls = (episode001.content.pages || []).map((p) => p.originalMediaUrl || '');
  assert.equal(pageUrls.length, 4);
  assert.equal(new Set(pageUrls).size, 4, 'All 4 Biofragment plates must have distinct images');
  assert.deepEqual(
    (episode001.content.pages || []).map((p) => (p.headline || '').slice(0, 3)),
    ['001', '002', '003', '004']
  );
  for (const url of pageUrls) {
    assert.ok(url.startsWith('/assets/casting/'));
    assert.ok(fs.existsSync(path.join(process.cwd(), 'public', url)), `Missing plate: ${url}`);
  }
  assert.ok(!JSON.stringify(episode001).includes('4A78D509'));

  // Confirm publicAperture still forwards castingRepertoireKey when explicitly present
  const projected = projectPublicAperture(
    {
      ...episode001,
      content: {
        ...episode001.content,
        dollCastingPlate: {
          ...episode001.content.dollCastingPlate!,
          castingRepertoireKey: 'biofragment_merge',
        },
      },
    },
    { visibility: 'public' }
  );
  assert.equal(
    projected.zine.content.dollCastingPlate?.castingRepertoireKey,
    'biofragment_merge'
  );
});

test('Supermodel Cult (MIMI-AUTE) replaces repeated cover plates with 5 distinct ghostly-form Exposition images on disk', () => {
  const episode002 = OMNI_LOOP_DRAFT_EDITIONS.find(
    (z) => z.slug === 'omni-loop-002-supermodel-cult'
  );
  assert.ok(episode002, 'Episode 002 (Supermodel Cult) must exist');
  const pages = episode002.content.pages || [];
  assert.equal(pages.length, 5);

  const pageUrls = pages.map((p) => p.originalMediaUrl || '');
  assert.equal(new Set(pageUrls).size, 5, 'All 5 Exposition pages must have distinct images');
  for (const url of pageUrls) {
    assert.ok(url.startsWith('/assets/casting/supermodel-'));
    const diskPath = path.join(process.cwd(), 'public', url);
    assert.ok(fs.existsSync(diskPath), `Missing Supermodel Cult plate image: ${diskPath}`);
  }
  assert.notEqual(
    episode002.content.dollCastingPlate?.referenceImageUrl,
    episode002.coverImageUrl
  );
  assert.ok(
    !JSON.stringify(episode002).includes('135e666b'),
    'Legacy red-text Mimi poster must not appear anywhere in Supermodel Cult'
  );
  assert.equal(
    episode002.content.dollCastingPlate?.castingRepertoireKey,
    undefined,
    'Supermodel Cult should reuse the existing casting plate component, not a brand new component set'
  );
});

test('The Interior (MIMI-MENT) distributes 5 distinct Obsidian Cybernetics plates and completes the 14-plate trilogy', () => {
  const episode003 = OMNI_LOOP_DRAFT_EDITIONS.find(
    (z) => z.slug === 'omni-loop-003-the-interior'
  );
  assert.ok(episode003, 'Episode 003 (The Interior) must exist');
  const pages = episode003.content.pages || [];
  assert.equal(pages.length, 5);

  const pageUrls = pages.map((p) => p.originalMediaUrl || '');
  assert.equal(new Set(pageUrls).size, 5, 'All 5 Interior study pages must have distinct images');
  for (const url of pageUrls) {
    assert.ok(url.startsWith('/assets/casting/interior-'));
    assert.ok(fs.existsSync(path.join(process.cwd(), 'public', url)), `Missing Interior plate: ${url}`);
  }
  assert.notEqual(
    episode003.content.dollCastingPlate?.referenceImageUrl,
    episode003.coverImageUrl
  );
  assert.ok(
    !JSON.stringify(episode003).includes('0232445c'),
    'Legacy interior cover must not appear anywhere in The Interior'
  );
  assert.equal(
    episode003.content.dollCastingPlate?.castingRepertoireKey,
    undefined,
    'The Interior should reuse the existing standard casting plate layout'
  );

  // Full trilogy check: 4 + 5 + 5 = 14 unique plates across all 3 editions
  const allTrilogyPageUrls = OMNI_LOOP_DRAFT_EDITIONS.flatMap((z) =>
    (z.content.pages || []).map((p) => p.originalMediaUrl || '')
  );
  assert.equal(allTrilogyPageUrls.length, 14);
  assert.equal(new Set(allTrilogyPageUrls).size, 14);
});
