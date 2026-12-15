import test from 'node:test';
import assert from 'node:assert/strict';
import { preserveFullUserPrompt, buildFallbackZine } from './zineLogic';
import {
  extractRawDebrisAndDirectives,
  resolveZineSourceUploads,
} from './zineReaderHelpers';
import { projectPublicAperture } from './publicAperture';
import { prepareZineSave } from './zinePersistence';
import type { ZineMetadata } from '../types';

test('preserveFullUserPrompt keeps long multi-paragraph prompts intact while stripping engine bundles', () => {
  const longPrompt = [
    'First paragraph exploring quiet architectural porcelain, wet basalt courtyards, and midnight silk pleats across a three-hundred-word meditation on permanence and gesture.',
    '',
    'Second paragraph adding concrete references: Kyoto moss pavilions, archival 1990s runway lookbooks, brass door hardware, and the exact hum of fluorescent studio tubes after 2am.',
    '',
    'Third paragraph ensuring nothing past 220 characters is ever clipped or flattened into a single line when the creator opens Source Notes or shares the issue.',
  ].join('\n');

  const wrapped = `${longPrompt}\n\n--- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] ---\nWORKTABLE DRAFT: "Internal"\n--- [END EDITORIAL CONTEXT BUNDLE] ---`;
  const preserved = preserveFullUserPrompt(wrapped);

  assert.equal(preserved, longPrompt);
  assert.ok(preserved.length > 400);
  assert.ok(preserved.includes('\n\nSecond paragraph'));
  assert.ok(preserved.includes('\n\nThird paragraph'));
});

test('extractRawDebrisAndDirectives and resolveZineSourceUploads return full prompt and uploaded media', () => {
  const multiParagraphPrompt =
    'Opening line of the studio impulse.\n\nSecond paragraph with full unclipped context exceeding two hundred and twenty characters so we can be certain nothing is sliced off in Closing Specification or Source Notes.';
  const fallback = buildFallbackZine(multiParagraphPrompt, 'Chic', 'ava');
  const zine: ZineMetadata = {
    id: 'zine_source_notes_01',
    userId: 'user_ava',
    userHandle: 'ava',
    title: 'Porcelain Study',
    tone: 'Chic',
    timestamp: 1700000000000,
    likes: 0,
    shareSourceNotes: true,
    content: {
      ...fallback,
      seedPrompt: multiParagraphPrompt,
      shareSourceNotes: true,
      sourceArtifacts: [
        {
          url: 'https://cdn.example.com/studio-reference-1.jpg',
          type: 'image',
          name: 'studio-reference-1.jpg',
          targetSection: 'cover',
        },
        {
          url: 'https://cdn.example.com/voice-memo.mp3',
          type: 'audio',
          name: 'voice-memo.mp3',
          role: 'reference',
        },
        {
          url: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
          type: 'image',
          name: 'placeholder.svg',
        },
      ],
    },
  };

  const debris = extractRawDebrisAndDirectives(zine);
  assert.equal(debris.rawInput, multiParagraphPrompt);

  const uploads = resolveZineSourceUploads(zine);
  assert.equal(uploads.length, 2);
  assert.equal(uploads[0].name, 'studio-reference-1.jpg');
  assert.equal(uploads[0].roleLabel, 'Cover Upload');
  assert.equal(uploads[1].type, 'audio');
});

test('projectPublicAperture honors shareSourceNotes ON vs OFF for full source prompt and source uploads', () => {
  const fullPrompt =
    'Full creator studio prompt paragraph one.\n\nParagraph two with notes meant to be toggled on or off for share links.';
  const fallback = buildFallbackZine(fullPrompt, 'Chic', 'ava');
  const savedOn = prepareZineSave(
    'user_ava',
    'ava',
    undefined,
    {
      ...fallback,
      seedPrompt: fullPrompt,
      shareSourceNotes: true,
      sourceArtifacts: [
        {
          url: 'https://cdn.example.com/upload-plate.png',
          type: 'image',
          name: 'upload-plate.png',
          targetPlateNumber: 2,
        },
      ],
    },
    'Chic'
  );

  // Toggle ON -> full prompt + uploads appear in public/unlisted share projection
  const projectedOn = projectPublicAperture(savedOn, { visibility: 'unlisted' });
  assert.equal(projectedOn.zine.shareSourceNotes, true);
  assert.equal(projectedOn.zine.content.seedPrompt, fullPrompt);
  assert.equal(projectedOn.zine.content.sourceArtifacts?.length, 1);
  assert.equal(projectedOn.zine.content.sourceArtifacts?.[0].name, 'upload-plate.png');

  // Toggle OFF -> prompt & uploads are withheld from shared projection
  const savedOff: ZineMetadata = {
    ...savedOn,
    shareSourceNotes: false,
    content: {
      ...savedOn.content,
      shareSourceNotes: false,
    },
  };
  const projectedOff = projectPublicAperture(savedOff, { visibility: 'unlisted' });
  assert.equal(projectedOff.zine.shareSourceNotes, false);
  assert.equal(projectedOff.zine.content.seedPrompt, undefined);
  assert.equal(projectedOff.zine.content.sourceArtifacts, undefined);
});
