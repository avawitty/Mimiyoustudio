import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFoundryUid } from '../src/services/foundryStore';
import {
  applyFoundryToZineContentStandInPlates,
  createDefaultFoundryPreset,
  isStandInPlateUrl,
} from '../src/utils/foundryPlateEngine';
import {
  buildChromaticSwatchesForBigThree,
  buildIssueCreationCelestialPlate,
} from '../src/utils/celestialReadingEngine';
import { buildRegenerateInvocationRecord } from '../src/utils/brandLikeness';
import {
  compileCulturallyCurrentSemioticDirective,
  compileTailorGuidePromptBlocks,
} from '../src/utils/zineLogic';
import { mergeStudioAccessions } from '../src/utils/studioSubmissionCompiler';
import { MIMI_SOCIAL_LINKS } from '../src/components/MimiSocialLinks';
import type { StudioInvocationRecord, StudioMediaItem, ZineContent, ZineMetadata } from '../src/types';

test('Foundry UID normalization unifies empty, guest, and ghost_user keys', () => {
  assert.equal(normalizeFoundryUid(undefined), 'ghost_user');
  assert.equal(normalizeFoundryUid(null), 'ghost_user');
  assert.equal(normalizeFoundryUid(''), 'ghost_user');
  assert.equal(normalizeFoundryUid('guest'), 'ghost_user');
  assert.equal(normalizeFoundryUid('ghost_user'), 'ghost_user');
  assert.equal(normalizeFoundryUid('user_abc_123'), 'user_abc_123');
});

test('Foundry plate injection updates all stand-in slots while preserving user-uploaded images', () => {
  assert.equal(isStandInPlateUrl(undefined), true);
  assert.equal(isStandInPlateUrl(''), true);
  assert.equal(isStandInPlateUrl('data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E'), true);
  assert.equal(isStandInPlateUrl('blob:http://localhost:3000/fake-upload-id'), false);
  assert.equal(isStandInPlateUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), false);

  const preset = createDefaultFoundryPreset();
  const uploadedCover = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD';
  const uploadedBlob = 'blob:http://localhost:3000/user-photo-2';

  const draft: ZineContent = {
    title: 'Brutalist Porcelain Monograph',
    oracular_mirror: 'Quiet geometry in raw stone and wet cedar.',
    tombstone: {
      title: 'Brutalist Porcelain Monograph',
      temporal_range: '2026',
      materials: 'Porcelain, cedar, archival ink',
      source: 'Studio Test Fixture',
      accession_note: 'Test accession',
    },
    expanded_reflection: 'An architectural study in raw stone and quiet proportion.',
    voiceoverScript: 'Quiet geometry in raw stone and wet cedar.',
    ambientDirection: 'Low room tone with distant stone resonance.',
    coverMediaUrl: uploadedCover,
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Opening Study',
        bodyCopy: 'First spread text.',
        imagePrompt: 'Stone courtyard',
        originalMediaUrl: '',
      },
      {
        pageNumber: 2,
        layoutType: 'editorial-spread',
        headline: 'User Uploaded Spread',
        bodyCopy: 'Second spread text.',
        imagePrompt: 'Archival coat',
        originalMediaUrl: uploadedBlob,
      },
    ],
    editorialDocument: {
      title: 'Brutalist Porcelain Monograph',
      cover: {
        title: 'Brutalist Porcelain Monograph',
        sourceAssetUrl: '',
      },
      plates: [
        { plateNumber: 1, title: 'Opening Study', imageUrl: '' },
        { plateNumber: 2, title: 'User Uploaded Spread', imageUrl: uploadedBlob },
      ],
    } as any,
    conclusionPlate: {
      title: 'Coda',
      copy: 'Closing reflection.',
      imageUrl: '',
    } as any,
  };

  const result = applyFoundryToZineContentStandInPlates(draft, preset, {
    accountHandle: 'curator_test',
    tone: 'Chic',
  });

  // Uploaded cover and blob page must remain untouched
  assert.equal(result.coverMediaUrl, uploadedCover);
  assert.equal(result.pages[1].originalMediaUrl, uploadedBlob);

  // Stand-in Act I page, editorialDocument plate 1, and conclusionPlate must receive Foundry SVGs
  assert.ok(result.pages[0].originalMediaUrl?.startsWith('data:image/svg+xml'));
  assert.equal((result.pages[0] as any).imageUrl, result.pages[0].originalMediaUrl);
  assert.ok(result.editorialDocument?.plates?.[0]?.imageUrl?.startsWith('data:image/svg+xml'));
  assert.equal(result.editorialDocument?.plates?.[1]?.imageUrl, uploadedBlob);
  assert.ok((result.conclusionPlate as any)?.imageUrl?.startsWith('data:image/svg+xml'));
});

test('Celestial chromatic palettes are context-relevant and unique across generations', () => {
  const resultA = buildChromaticSwatchesForBigThree('Scorpio', 'Libra', 'Capricorn', {
    zineTitle: 'Saltwater Brutalism in Lisbon',
    zineTone: 'Monastic',
    seedPrompt: 'limestone tide pools and oxidized bronze',
    visualPalette: ['#2E4A52', '#C9B39B', '#6A4E3D'],
    entropySeed: 'gen-alpha-001',
  });
  const swatchesA = resultA.chromaticCalibration;

  const resultB = buildChromaticSwatchesForBigThree('Scorpio', 'Libra', 'Capricorn', {
    zineTitle: 'Velvet Disco Architecture in Milan',
    zineTone: 'Decadent',
    seedPrompt: 'chromium mirrors and crimson mohair',
    visualPalette: ['#8B1E3F', '#E2C044', '#1F1B24'],
    entropySeed: 'gen-beta-002',
  });
  const swatchesB = resultB.chromaticCalibration;

  assert.equal(swatchesA.length, 4);
  assert.equal(swatchesB.length, 4);

  const hexSetA = swatchesA.map((s) => s.hex).join(',');
  const hexSetB = swatchesB.map((s) => s.hex).join(',');
  assert.notEqual(hexSetA, hexSetB, 'Distinct zines must receive distinct chromatic palettes');

  // Even same zine title with a different entropySeed must produce a fresh variation
  const createdAtMs = Date.parse('2026-12-08T12:00:00.000Z');
  const plate1 = buildIssueCreationCelestialPlate({
    createdAtMs,
    zineTitle: 'Saltwater Brutalism in Lisbon',
    zineTone: 'Monastic',
    entropySeed: 'seed-1',
  });
  const plate2 = buildIssueCreationCelestialPlate({
    createdAtMs,
    zineTitle: 'Saltwater Brutalism in Lisbon',
    zineTone: 'Monastic',
    entropySeed: 'seed-2',
  });

  assert.notEqual(
    (plate1.chromaticCalibration || []).map((c) => c.hex).join(','),
    (plate2.chromaticCalibration || []).map((c) => c.hex).join(','),
    'New generations should yield unique chromatic calibrations'
  );
  assert.ok(
    swatchesA.some((s) => /Saltwater|Monastic/i.test(s.astrologicalRationale || '')),
    'Swatch rationale should reference the zine context'
  );
});

test('Regenerate invocation uses the attached/opened zine instead of an unrelated recent Studio flow', () => {
  const unrelatedRecentStudioFlow: StudioInvocationRecord = {
    text: 'Neon Cyberpunk Tokyo Ramen Bar 2099',
    mediaFiles: [{ mimeType: 'image/jpeg', data: 'UNRELATED_BYTES' }],
    tone: 'Biting',
    brandLikeness: false,
    brandLikenessOverlay: null,
    sourceZineId: 'zine_recent_999',
    options: {
      studioConfig: { mode: 'quick' } as any,
    },
  };

  const openedOlderZine: ZineMetadata = {
    id: 'zine_target_042',
    userId: 'u_test',
    userHandle: 'curator_test',
    likes: 0,
    title: 'Kyoto Moss & Raw Linen Tea Pavilion',
    timestamp: Date.now() - 86_400_000,
    tone: 'Monastic',
    coverImageUrl: 'data:image/jpeg;base64,/9j/TARGET_COVER_BYTES',
    content: {
      title: 'Kyoto Moss & Raw Linen Tea Pavilion',
      oracular_mirror: 'Cedar steam rising over slate flagstones.',
      tombstone: {
        title: 'Kyoto Moss & Raw Linen Tea Pavilion',
        temporal_range: '2026',
        materials: 'Moss, raw linen, slate',
        source: 'Studio Test Fixture',
        accession_note: 'Test accession',
      },
      expanded_reflection: 'A quiet study of damp stone and steamed cedar.',
      voiceoverScript: 'Cedar steam rising over slate flagstones.',
      ambientDirection: 'Soft kettle steam and distant rain on slate.',
      seedPrompt: 'Quiet moss tea pavilion in Kyoto with raw undyed linen curtains',
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial-spread',
          headline: 'Threshold',
          bodyCopy: 'Cedar beam and damp stone.',
          imagePrompt: 'Cedar doorway',
          originalMediaUrl: 'data:image/jpeg;base64,/9j/TARGET_PAGE_BYTES',
        },
      ],
    },
  };

  const regen = buildRegenerateInvocationRecord({
    baseInvocation: unrelatedRecentStudioFlow,
    currentZine: openedOlderZine,
    entropySeed: 12345,
  });

  assert.equal(regen.sourceZineId, 'zine_target_042');
  assert.equal(regen.text, 'Quiet moss tea pavilion in Kyoto with raw undyed linen curtains');
  assert.equal(regen.tone, 'Monastic');
  assert.ok(
    !regen.text.includes('Cyberpunk'),
    'Regeneration must never inherit an unrelated recent Studio prompt'
  );
  assert.ok(
    regen.mediaFiles.every((m: any) => m.data !== 'UNRELATED_BYTES'),
    'Regeneration must never carry media from an unrelated Studio invocation'
  );
  assert.ok(
    regen.mediaFiles.length >= 1,
    'Regeneration should reconstruct non-SVG photographic plates from the target zine'
  );
});

test('Tailor lens weight scales restrictiveness and culturally current semiotic directive incorporates Tailor artists', () => {
  const guide = {
    enabled: true,
    weight: 0.25,
    applyToText: true,
    applyToSuggestions: true,
    applyToImages: true,
    semioticCulturalCurrency: 'contemporary' as const,
    semioticGuidanceCue: '2025 Venice Architecture Biennale timber craft',
    calibration: {
      narrativeRegister: ['Chic', 'Monastic'],
      culturalLineage: ['Grace Wales Bonner', 'Peter Zumthor', 'Formafantasma'],
      visualVocabulary: ['sculptural restraint', 'timber joinery'],
      materiality: ['raw cedar', 'travertine'],
      editorialIntent: 'Sculptural restraint inspired by Peter Zumthor and Grace Wales Bonner',
      antiReferences: ['neon maximalism', 'logo mania'],
    } as any,
  };

  const subtle = compileTailorGuidePromptBlocks(guide);
  const strong = compileTailorGuidePromptBlocks({ ...guide, weight: 0.9 });

  assert.equal(subtle.weightBand, 'subtle');
  assert.equal(strong.weightBand, 'strong');
  assert.match(subtle.auraDirective || '', /SUBTLE WHISPER|faint atmospheric undertone/i);
  assert.match(subtle.textDirective, /LIGHT PROSE UNDERTONE/i);
  assert.match(strong.auraDirective || '', /STRONG SIGNATURE|high stylistic fidelity/i);
  assert.match(strong.textDirective, /TAILOR PROFILE GUIDE — TEXT & PROSE ACTIVE/i);

  const directive = compileCulturallyCurrentSemioticDirective({
    guide,
    culturalCurrency: 'contemporary',
    guidanceCue: guide.semioticGuidanceCue,
    currentYear: 2026,
  });

  assert.match(directive.directive, /2020s|2026|CONTEMPORARY/i);
  assert.match(directive.directive, /Grace Wales Bonner/i);
  assert.match(directive.directive, /Peter Zumthor/i);
  assert.match(directive.directive, /Venice Architecture Biennale/i);
  assert.ok(directive.searchQueryHint.length > 10);
});

test('Studio media plate mapping propagates targetSection and targetPlateNumber into merged accessions', () => {
  const mediaItems: StudioMediaItem[] = [
    {
      id: 'img_cover',
      type: 'image',
      url: 'data:image/jpeg;base64,/9j/4AAQ',
      data: '/9j/4AAQ',
      mimeType: 'image/jpeg',
      role: 'facade',
      editorialRoles: ['facade'],
      targetSection: 'cover',
      name: 'hero.jpg',
      timestamp: Date.now(),
    },
    {
      id: 'img_act2',
      type: 'image',
      url: 'data:image/jpeg;base64,/9j/4BBQ',
      data: '/9j/4BBQ',
      mimeType: 'image/jpeg',
      role: 'plate',
      editorialRoles: ['plate'],
      targetSection: 'act',
      targetPlateNumber: 2,
      name: 'act2.jpg',
      timestamp: Date.now(),
    },
  ];

  const accessions = mergeStudioAccessions(mediaItems, []);
  const coverAcc = accessions.find((a) => a.id === 'img_cover');
  const act2Acc = accessions.find((a) => a.id === 'img_act2');

  assert.equal(coverAcc?.role, 'cover_candidate');
  assert.equal(coverAcc?.targetSection, 'cover');
  assert.equal(act2Acc?.targetSection, 'act');
  assert.equal(act2Acc?.targetPlateNumber, 2);
});

test('Official Mimi social links match all four required URLs', () => {
  const byId = Object.fromEntries(MIMI_SOCIAL_LINKS.map((l) => [l.id, l.href]));
  assert.equal(
    byId.instagram,
    'https://www.instagram.com/themimizine?bqrl=Y3htYW4ya3RoOTNm&utm_source=qr'
  );
  assert.equal(
    byId.tiktok,
    'https://www.tiktok.com/@themimizine?_r=1&_t=ZP-9C2sTPfIk98'
  );
  assert.equal(byId.youtube, 'https://www.youtube.com/@mimiyoustudio');
  assert.equal(
    byId.x,
    'https://x.com/themimizine?s=11&t=7nhlPNa6MrEFML2l7Btm1A'
  );
});
