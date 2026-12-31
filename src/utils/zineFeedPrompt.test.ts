import test from 'node:test';
import assert from 'node:assert/strict';
import type { ZineMetadata } from '../types';
import {
  buildPrefilledStudioUrl,
  buildPublicCompiledPromptBlock,
  buildZineStudioPrompt,
  describePromptCustomization,
  extractZineChromaticRegister,
  extractZineDossierSummary,
  hasEditedPrefilledPrompt,
  parsePrefilledStudioParams,
} from './zineFeedPrompt';

function createMockZine(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  return {
    id: 'zine_travertine_01',
    slug: 'travertine-silence',
    userId: 'user_123',
    userHandle: 'marcel_archive',
    title: 'Travertine Silence',
    tone: 'Archival' as any,
    timestamp: 1760000000000,
    likes: 42,
    visualAnchor: 'Honed travertine, winter skylight',
    content: {
      title: 'Travertine Silence',
      tombstone: {
        title: 'Travertine Silence',
        temporal_range: 'Autumn 2026',
        materials: 'Limestone paper, silver gelatin',
        source: 'Proscenium Stage',
        accession_note: 'ACC. 2026.10.14',
      },
      oracular_mirror: 'Quiet stone absorbs the room before anyone speaks.',
      expanded_reflection: 'A meditation on acoustic restraint and warm mineral light.',
      voiceoverScript: '',
      ambientDirection: 'Muted hall reverb and porcelain stillness.',
      analysis: {
        visualPalette: ['Alabaster (#F7F4EE)', 'Oxblood (#6E1E24)', 'Warm Limestone'],
        colorTheory: 'Low-chroma mineral grounds anchored by a single Venetian oxblood pulse.',
        emotionalPalette: ['Stillness'],
        recurringThemes: ['Acoustic architecture', 'Finite objects'],
        centralMetaphor: 'A room carved from warm stone.',
        vibeIndex: ['Archival'],
      },
      pages: [
        { pageNumber: 1, layout: 'editorial', text: 'Opening plate' } as any,
        { pageNumber: 2, layout: 'editorial', text: 'Second plate' } as any,
      ],
    },
    ...overrides,
  };
}

test('extractZineChromaticRegister parses hexes and named pigments without duplicates', () => {
  const zine = createMockZine();
  const swatches = extractZineChromaticRegister(zine);
  assert.ok(swatches.length >= 3);
  assert.equal(swatches[0].hex, '#F7F4EE');
  assert.equal(swatches[1].hex, '#6E1E24');
  assert.equal(swatches[2].hex, '#D6CEBE');
  const uniqueHexes = new Set(swatches.map((s) => s.hex));
  assert.equal(uniqueHexes.size, swatches.length);
});

test('extractZineDossierSummary returns editorial notes, chromatic register, credits, and citations', () => {
  const zine = createMockZine();
  const summary = extractZineDossierSummary(zine);
  assert.ok(summary.notes.length >= 2);
  assert.ok(summary.chromaticRegister.length >= 3);
  assert.ok(summary.chromaticRegister.length <= 4);
  assert.ok(summary.credits.some((c) => c.label === 'Curator' && c.value.includes('@marcel_archive')));
  assert.ok(summary.credits.some((c) => c.label === 'Sequence' && c.value === '2 Plates'));
  assert.ok(summary.suggestedTypeface.length > 0);
  assert.ok(summary.citations.some((c) => c.scope === 'color'));
  assert.ok(summary.citations.some((c) => c.scope === 'type'));
  assert.ok(summary.previewLine.includes('@marcel_archive'));
});

test('buildPublicCompiledPromptBlock includes direct prefilled Studio source URL', () => {
  const zine = createMockZine();
  const result = buildPublicCompiledPromptBlock(zine, 'https://mimi.you');
  assert.ok(result.studioPrompt.includes('Travertine Silence'));
  assert.ok(result.studioPrompt.includes('#F7F4EE'));
  assert.ok(result.studioUrl.startsWith('https://mimi.you/studio?'));
  assert.ok(result.clipboardBlock.includes('Try in Mimi Studio (prefilled): https://mimi.you/studio?'));
  assert.ok(result.clipboardBlock.includes('@marcel_archive'));
});

test('buildPrefilledStudioUrl round-trips cleanly through parsePrefilledStudioParams', () => {
  const zine = createMockZine();
  const studioPrompt = buildZineStudioPrompt(zine);
  const url = buildPrefilledStudioUrl(zine, studioPrompt, 'https://mimi.you');
  const parsedUrl = new URL(url);
  const attribution = parsePrefilledStudioParams(parsedUrl.search);

  assert.ok(attribution);
  assert.equal(attribution.slug, 'travertine-silence');
  assert.equal(attribution.title, 'Travertine Silence');
  assert.equal(attribution.userHandle, 'marcel_archive');
  assert.equal(attribution.entryOrigin, 'shared_link');
  assert.equal(attribution.prefilledPrompt, studioPrompt);
});

test('hasEditedPrefilledPrompt stays false until visitor changes the prompt', () => {
  const zine = createMockZine();
  const studioPrompt = buildZineStudioPrompt(zine);
  const attribution = {
    zineId: zine.id,
    title: zine.title,
    userHandle: zine.userHandle,
    prefilledPrompt: studioPrompt,
    entryOrigin: 'feed' as const,
    stagedAtIso: new Date().toISOString(),
  };

  assert.equal(hasEditedPrefilledPrompt(studioPrompt, attribution), false);
  assert.equal(hasEditedPrefilledPrompt(`  ${studioPrompt}  `, attribution), false);
  assert.equal(hasEditedPrefilledPrompt('', attribution), false);
  assert.equal(
    hasEditedPrefilledPrompt(`${studioPrompt}\nShift the light to coastal fog at dusk.`, attribution),
    true
  );
});

test('describePromptCustomization reports calm word deltas for edited prefilled prompts', () => {
  const attribution = {
    zineId: 'zine_1',
    title: 'Travertine Silence',
    prefilledPrompt: 'Warm limestone corridor at dusk.',
    entryOrigin: 'feed' as const,
    stagedAtIso: new Date().toISOString(),
  };

  const untouched = describePromptCustomization('Warm limestone corridor at dusk.', attribution);
  assert.equal(untouched.isCustomized, false);
  assert.equal(untouched.wordDelta, 0);

  const expanded = describePromptCustomization(
    'Warm limestone corridor at dusk with winter fog.',
    attribution
  );
  assert.equal(expanded.isCustomized, true);
  assert.equal(expanded.wordDelta, 3);
  assert.equal(expanded.label, 'Customized · +3 words');

  const swapped = describePromptCustomization('Cold granite atrium at dawn.', attribution);
  assert.equal(swapped.isCustomized, true);
  assert.equal(swapped.wordDelta, 0);
  assert.equal(swapped.label, 'Customized');
});
