import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildZineCompositionDirective,
  buildUniqueContinuumProvocation,
  isGenericProvocation,
  normalizeCreativeDirectionMode,
  resolveEditionProvocation,
  resolveToneVibeProfile,
} from '../src/utils/zineCompositionDirectives';
import {
  collectZineBatchImageTargets,
  isDevelopedImageUrl,
  runWithConcurrency,
} from '../src/utils/zineBatchImages';
import {
  buildContinuumFollowUpPrompt,
  buildFallbackZine,
} from '../src/utils/zineLogic';
import {
  buildIssueCreationCelestialPlate,
  buildZinePlateFromPersonalProfile,
} from '../src/utils/celestialReadingEngine';
import { sanitizeCelestialPlateForPublication } from '../src/utils/celestialProvider';
import { calculateAstronomicalEphemeris } from '../src/utils/celestialLogic';
import type { CelestialProfile, ZineMetadata } from '../src/types';

test('buildZineCompositionDirective enforces direct query adherence, tone-as-vibe, and fictional conceptual mode', () => {
  const editorial = buildZineCompositionDirective({
    userQuery: 'Brutalist concrete greenhouses in misty coastal Oregon',
    tone: 'Chic',
    creativeMode: 'editorial',
  });

  assert.match(editorial, /Brutalist concrete greenhouses in misty coastal Oregon/);
  assert.match(editorial, /PRIMARY COMPOSITIONAL BLUEPRINT/);
  assert.match(editorial, /TONE TAG AS MOOD \/ VIBE ONLY/);
  assert.match(editorial, /CREATIVE MODE: EDITORIAL & CURATORIAL COMPOSITION/);
  assert.match(editorial, /CLOSING PROVOCATION \(MANDATORY — UNIQUE & CONTINUUM-READY\)/);

  const fiction = buildZineCompositionDirective({
    userQuery: 'An underwater library tended by glass-winged archivists',
    tone: 'Cryptic',
    creativeMode: 'fictional_conceptual',
  });

  assert.match(fiction, /FICTIONAL & CONCEPTUAL COMPOSITION/);
  assert.match(fiction, /An underwater library tended by glass-winged archivists/);
  assert.equal(normalizeCreativeDirectionMode('fictional_conceptual'), 'fictional_conceptual');
  assert.equal(normalizeCreativeDirectionMode('unknown'), 'editorial');
  assert.ok(resolveToneVibeProfile('Romantic').voiceGuidance.length > 20);
});

test('provocations are unique per zine, detect generic fallbacks, and feed directly into Continuum prompts', () => {
  assert.equal(
    isGenericProvocation(
      'What if your compulsion to edit the experience while you are still inside it is the exact mechanism keeping you from ever being touched by it?'
    ),
    true
  );

  const zineA = buildFallbackZine('Saltwater acoustics inside abandoned grain silos', 'Melancholic', 'tester', {
    creativeMode: 'editorial',
  });
  const zineB = buildFallbackZine('A floating botanical opera house on Mars', 'Playful', 'tester', {
    creativeMode: 'fictional_conceptual',
  });

  assert.equal(zineB.creativeDirectionMode, 'fictional_conceptual');
  assert.equal(isGenericProvocation(zineA.provocation), false);
  assert.equal(isGenericProvocation(zineB.provocation), false);
  assert.notEqual(zineA.provocation, zineB.provocation);

  const resolvedFromGeneric = resolveEditionProvocation({
    title: 'Obsidian Salt Study',
    seedPrompt: 'Obsidian salt flats after winter rain',
    provocation:
      'What if your compulsion to edit the experience while you are still inside it is the exact mechanism keeping you from ever being touched by it?',
    pages: [
      {
        pageNumber: 1,
        headline: 'Tidal Glass Threshold',
        subhead: 'Act I',
        bodyCopy: 'The flats hold the sky like dark mercury.',
        imagePrompt: 'Obsidian salt flats',
        layoutType: 'editorial-spread',
      },
    ],
  });

  assert.equal(isGenericProvocation(resolvedFromGeneric), false);
  assert.match(resolvedFromGeneric, /Obsidian|Tidal Glass/i);

  const directUnique = buildUniqueContinuumProvocation({
    title: 'Velvet Telegraph',
    seedPrompt: 'Late-night switchboard operators inventing imaginary cities',
    creativeMode: 'fictional_conceptual',
  });
  assert.match(directUnique, /Velvet Telegraph|switchboard/i);

  const continuumPrompt = buildContinuumFollowUpPrompt(
    'Velvet Telegraph',
    'The city persists only while the line stays open.',
    'Late-night switchboard operators',
    directUnique
  );
  assert.match(continuumPrompt, /Continuum sequel to "Velvet Telegraph"/);
  assert.ok(continuumPrompt.includes(directUnique));
});

test('celestial calibration pre-renders rich personal profile readings and strips PII on publication', () => {
  const ephemeris = calculateAstronomicalEphemeris({
    birthDate: '1993-08-14',
    birthTime: '06:45',
    utcOffsetMinutes: -420,
    latitude: 45.5152,
    longitude: -122.6784,
  });

  const profileCelestial: CelestialProfile = {
    enabled: true,
    inputMode: 'birth_chart',
    birthDate: '1993-08-14',
    birthTime: '06:45',
    birthLocation: 'Portland, OR',
    latitude: 45.5152,
    longitude: -122.6784,
    utcOffsetMinutes: -420,
    sunSign: ephemeris?.sunSign || 'Leo',
    moonSign: ephemeris?.moonSign || 'Cancer',
    risingSign: ephemeris?.risingSign || 'Virgo',
    elementalBalance: {
      dominantElement: 'Fire',
      dominantModality: 'Fixed',
      temperamentSummary: 'Radiant composure tempered by tidal memory.',
    },
    symbolicTranslation: {
      paletteBias: ['#9A2A2A', '#E6E0D6'],
      materialityAndTexture: ['Cedar', 'Silver Halide'],
      recurringMotifs: ['Warm dusk light'],
    },
    astronomical: ephemeris || undefined,
    computedAt: Date.now(),
  };

  const plate = buildZinePlateFromPersonalProfile(profileCelestial, {
    zineTitle: 'Cedar & Silver Light',
    zineArchetype: 'Pacific Minimalism',
    zineTone: 'Editorial',
    seedPrompt: 'Cedar rain cabins and silver halide prints',
  });

  assert.equal(plate.sourceKind, 'personal_natal');
  assert.equal(plate.isUserAuthorized, true);
  assert.ok(plate.bigThreeSynthesis?.planetaryRulershipNote && plate.bigThreeSynthesis.planetaryRulershipNote.length > 20);
  assert.ok(plate.bigThreeSynthesis?.aspectualTension && plate.bigThreeSynthesis.aspectualTension.length > 20);
  assert.ok(plate.bigThreeSynthesis?.modalityDynamics && plate.bigThreeSynthesis.modalityDynamics.length > 20);
  assert.equal(plate.bigThreeSynthesis?.elementalBreakdown?.length, 4);
  assert.ok(plate.bigThreeSynthesis?.editorialResonance?.includes('Cedar & Silver Light'));
  assert.ok(plate.bigThreeSynthesis?.ritualPrompt && plate.bigThreeSynthesis.ritualPrompt.length > 20);

  const sanitized = sanitizeCelestialPlateForPublication(plate);
  assert.ok(sanitized);
  assert.equal(sanitized.inputSnapshot ?? null, null);
  assert.equal(sanitized.sourceKind, 'personal_natal');
  assert.ok(sanitized.bigThreeSynthesis?.aspectualTension);

  const creationChart = buildIssueCreationCelestialPlate({
    createdAtMs: Date.UTC(2026, 11, 4, 18, 0, 0),
    zineTitle: 'Winter Monograph',
    zineTone: 'Chic',
    userExplicitOverride: true,
  });
  assert.equal(creationChart.userExplicitOverride, true);
  assert.ok(creationChart.bigThreeSynthesis?.editorialResonance?.includes('Winter Monograph'));
});

test('batch image collection detects SVG placeholders and runs bounded concurrency cleanly', async () => {
  assert.equal(isDevelopedImageUrl(''), false);
  assert.equal(isDevelopedImageUrl('data:image/svg+xml;utf8,<svg/>'), false);
  assert.equal(isDevelopedImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isDevelopedImageUrl('https://storage.googleapis.com/example/plate.jpg'), true);

  const mockZine: ZineMetadata = {
    id: 'zine_batch_test',
    userId: 'user_1',
    userHandle: 'tester',
    title: 'Glass Aviary',
    tone: 'Editorial',
    timestamp: Date.now(),
    likes: 0,
    coverImageUrl: 'data:image/svg+xml;utf8,<svg/>',
    coverImagePrompt: 'Botanical glass aviary at dawn',
    content: {
      title: 'Glass Aviary',
      creativeDirectionMode: 'fictional_conceptual',
      oracular_mirror: 'Feathers cast cathedral shadows.',
      expanded_reflection: 'A study of glass wings.',
      archetype_identity: 'Nocturnal Botanist',
      voiceoverScript: 'Glass wings catch the early light.',
      ambientDirection: 'Soft cello harmonic and distant rain.',
      tombstone: {
        title: 'Glass Aviary',
        materials: 'Glass, brass',
        temporal_range: '2026',
        source: 'Atelier',
        accession_note: 'Test',
      },
      pages: [
        {
          pageNumber: 1,
          headline: 'Act I',
          subhead: 'Entry',
          bodyCopy: 'Stepping inside.',
          imagePrompt: 'Brass doorframe in mist',
          layoutType: 'editorial-spread',
          originalMediaUrl: 'https://example.com/already-done.png',
        },
        {
          pageNumber: 2,
          headline: 'Act II',
          subhead: 'Flight',
          bodyCopy: 'Light bends through glass feathers.',
          imagePrompt: 'Refracted feathers on slate floor',
          layoutType: 'editorial-spread',
        },
      ],
      screenwritePlate: {
        id: 'sw_test_1',
        sceneHeading: 'INT. AVIARY - DAWN',
        setting: 'Mist-filled atrium',
        action: 'The caretaker unlocks the skylight.',
        dialogue: [],
        sensoryAtmosphere: 'Cold brass and eucalyptus',
        visualPrompt: '35mm film still of sunlit aviary atrium',
      },
    },
  };

  // Undeveloped targets only (skips Act I which already has a real URL)
  const targets = collectZineBatchImageTargets(mockZine);
  assert.equal(targets.length, 3);
  assert.deepEqual(
    targets.map((t) => t.key),
    ['cover', 'page_1', 'screenwrite']
  );
  assert.match(targets[0].prompt, /Conceptual art-editorial photography/);

  let maxActive = 0;
  let active = 0;
  const results = await runWithConcurrency(targets, 2, async (target) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 15));
    active -= 1;
    return `rendered:${target.key}`;
  });

  assert.equal(maxActive <= 2, true);
  assert.deepEqual(
    results.map((r) => r.result),
    ['rendered:cover', 'rendered:page_1', 'rendered:screenwrite']
  );
});
