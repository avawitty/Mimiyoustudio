import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

import {
  applyEditorialPreset,
  EDITORIAL_MARGIN_PRESETS,
  normalizeEditorialPresentation,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';
import {
  EDITORIAL_HAPTIC_PATTERNS,
  resetEditorialHapticThrottleForTests,
  triggerEditorialHaptic,
} from '../src/utils/editorialHaptics';
import {
  buildHouseEmblemVectorSvg,
  buildWordmarkVectorSvg,
  buildZineZipArchive,
  planZineArchiveBundle,
} from '../src/utils/zineZipBundler';
import type { ZineMetadata } from '../src/types';

const TINY_PNG_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF9kAAAAASUVORK5CYII=';

function makeSampleZine(): ZineMetadata {
  return {
    id: 'zine_editorial_test_01',
    userId: 'user_atelier_01',
    timestamp: Date.now(),
    likes: 0,
    slug: 'porcelain-silence-issue-04',
    title: 'Porcelain Silence',
    tone: 'Archival Minimalism',
    userHandle: 'curatorial_atelier',
    revisionNumber: 2,
    coverImageUrl: TINY_PNG_DATA_URI,
    createdAt: '2026-12-09T00:00:00.000Z',
    editorialPresentation: {
      schemaVersion: 1,
      preset: 'asymmetric-monograph',
      typography: 'editorial-serif',
      spacing: 'generous',
      symmetry: 34,
      imageCadence: 'cinematic-alternating',
      imageToTextRatio: 64,
      readingMode: 'spread',
      opticalScale: 108,
      marginPreset: 'custom',
      customMargins: {
        inlinePx: 62,
        blockPx: 54,
        measureCh: 60,
      },
      hapticsEnabled: true,
    },
    content: {
      provocation: 'How optical proportion and quiet paperspace alter reading cadence.',
      oracular_mirror: 'Every margin is an instrument of attention.',
      expanded_reflection:
        'A museum catalog does not shout. It calibrates tracking, leading, and margin inset so typography breathes.',
      editorialTreatment: {
        id: 'trt_biopraxis_01',
        code: 'TRT-01',
        title: 'Biopraxis Origin',
        version: 2,
      } as any,
      editorialBlueprint: {
        aestheticDirection: 'Porcelain archival minimalism with emerald calibration marks.',
        colorPalette: ['#141413', '#0D7A53', '#FAF8F5'],
      } as any,
      pages: [
        {
          pageNumber: 1,
          headline: 'Aperture of Stillness',
          subhead: 'PLATE 01 · PORCELAIN STUDY',
          bodyCopy:
            'Optical sizing tightens display letter-spacing while relaxing body measure across generous archival margins.',
          imagePrompt: 'Minimalist porcelain gallery plate with diffused northern light.',
          originalMediaUrl: TINY_PNG_DATA_URI,
          layoutType: 'editorial-spread',
        },
        {
          pageNumber: 2,
          headline: 'Measured Cadence',
          subhead: 'PLATE 02 · MARGIN GEOMETRY',
          bodyCopy:
            'Custom horizontal and vertical plate insets adapt cleanly from exhibition screens to A4 print monographs.',
          imagePrompt: 'Archival linen paper folio resting on limestone plinth.',
          originalMediaUrl: TINY_PNG_DATA_URI,
          layoutType: 'editorial-spread',
        },
      ],
    },
  } as unknown as ZineMetadata;
}

test('optical typography hierarchy scales proportionally and tightens display tracking at higher optical scales', () => {
  const intimate = resolveEditorialPresentationTokens({
    typography: 'editorial-serif',
    opticalScale: 90,
  });
  const exhibition = resolveEditorialPresentationTokens({
    typography: 'editorial-serif',
    opticalScale: 100,
  });
  const largePrint = resolveEditorialPresentationTokens({
    typography: 'editorial-serif',
    opticalScale: 120,
  });

  assert.equal(intimate.optical.scalePct, 90);
  assert.equal(exhibition.optical.scalePct, 100);
  assert.equal(largePrint.optical.scalePct, 120);

  assert.ok(intimate.optical.bodyRem < exhibition.optical.bodyRem);
  assert.ok(exhibition.optical.bodyRem < largePrint.optical.bodyRem);
  assert.ok(intimate.optical.headlineMaxRem < largePrint.optical.headlineMaxRem);

  // Larger optical scales tighten display tracking and body leading slightly for optical poise
  const exhibitionTrack = parseFloat(exhibition.optical.plateHeadlineStyle.letterSpacing);
  const largeTrack = parseFloat(largePrint.optical.plateHeadlineStyle.letterSpacing);
  assert.ok(largeTrack < exhibitionTrack, 'display tracking should tighten at larger optical scales');
  assert.ok(
    largePrint.optical.bodyStyle.lineHeight < intimate.optical.bodyStyle.lineHeight,
    'body line-height should tighten subtly at larger optical scales vs intimate scales'
  );
});

test('custom margin settings clamp safely and remain backward-compatible with legacy presentations', () => {
  // Legacy object with no opticalScale / marginPreset / customMargins
  const legacy = normalizeEditorialPresentation({
    preset: 'balanced-folio',
    typography: 'book-serif',
    spacing: 'balanced',
    symmetry: 74,
    imageCadence: 'paired-spread',
    imageToTextRatio: 55,
    readingMode: 'scroll',
  });
  assert.equal(legacy.opticalScale, 100);
  assert.equal(legacy.marginPreset, 'archival');
  assert.equal(legacy.hapticsEnabled, true);

  // Custom margins clamped to valid bounds (16..96px, 46..80ch)
  const customTokens = resolveEditorialPresentationTokens({
    marginPreset: 'custom',
    customMargins: { inlinePx: 140, blockPx: 8, measureCh: 99 },
  });
  assert.equal(customTokens.margins.preset, 'custom');
  assert.equal(customTokens.margins.inlinePx, 96);
  assert.equal(customTokens.margins.blockPx, 16);
  assert.equal(customTokens.margins.measureCh, 80);
  assert.equal(customTokens.margins.proseMeasureStyle.maxWidth, '80ch');
  assert.match(customTokens.margins.platePaddingStyle.paddingInline, /96px/);

  // Applying a named layout preset restores its tuned margin preset
  const galleryPreset = applyEditorialPreset('gallery-plate');
  assert.equal(galleryPreset.marginPreset, 'gallery');
  assert.deepEqual(galleryPreset.customMargins, EDITORIAL_MARGIN_PRESETS.gallery.margins);
});

test('editorial haptics engine respects enabled flag, reducedMotion, and throttles slider ticks', () => {
  resetEditorialHapticThrottleForTests();

  assert.equal(
    triggerEditorialHaptic('page_turn', { enabled: false, reducedMotion: false }),
    false
  );
  assert.equal(
    triggerEditorialHaptic('page_turn', { enabled: true, reducedMotion: true }),
    false
  );
  assert.equal(
    triggerEditorialHaptic('page_turn', { enabled: true, reducedMotion: false, now: 1000 }),
    true
  );

  // margin_tick should fire once, throttle immediate follow-ups (<68ms), then fire again after cooldown
  assert.equal(
    triggerEditorialHaptic('margin_tick', { enabled: true, reducedMotion: false, now: 2000 }),
    true
  );
  assert.equal(
    triggerEditorialHaptic('margin_tick', { enabled: true, reducedMotion: false, now: 2020 }),
    false
  );
  assert.equal(
    triggerEditorialHaptic('margin_tick', { enabled: true, reducedMotion: false, now: 2100 }),
    true
  );

  assert.ok(Array.isArray(EDITORIAL_HAPTIC_PATTERNS.export_complete));
});

test('zine ZIP bundler plans and compiles real zipped archive containing zine plates, brand identity vectors, tokens, and archival files', async () => {
  const zine = makeSampleZine();
  const plan = planZineArchiveBundle(zine, {
    includePlates: true,
    includeBrandIdentity: true,
    includeHighResBrandPngs: true,
    includeEditorialArchive: true,
    brandPngWidth: 2400,
  });

  assert.equal(plan.archiveFileName, 'porcelain-silence-issue-04-archival-bundle.zip');
  assert.equal(plan.platesWithImages, 3); // cover + 2 plates
  assert.equal(plan.brand.emblemKey, 'biopraxis_origin');
  assert.equal(plan.brand.opticalScalePct, 108);
  assert.equal(plan.brand.inlineMarginPx, 62);
  assert.equal(plan.brand.measureCh, 60);

  // Verify vector SVG builders emit valid standalone SVG XML
  const wordmarkSvg = buildWordmarkVectorSvg({ fill: '#0E0D0D', widthPx: 2400 });
  assert.match(wordmarkSvg, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(wordmarkSvg, /width="2400"/);

  const emblemSvg = buildHouseEmblemVectorSvg('biopraxis_origin', {
    accentHex: '#0D7A53',
    sizePx: 2048,
  });
  assert.match(emblemSvg, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(emblemSvg, /#0D7A53/);

  // Compile actual ZIP archive via JSZip and read it back
  const progressEvents: number[] = [];
  const result = await buildZineZipArchive(
    zine,
    {
      includePlates: true,
      includeBrandIdentity: true,
      includeHighResBrandPngs: false, // Node headless mode has no DOM canvas; vectors + tokens + plates always package
      includeEditorialArchive: true,
      brandPngWidth: 2400,
    },
    (p) => progressEvents.push(p.percent)
  );

  assert.ok(result.uint8Array.byteLength > 500, 'ZIP archive should have real compressed bytes');
  assert.equal(progressEvents[progressEvents.length - 1], 100);
  assert.equal(result.summary.includedPlates, 3);
  assert.equal(result.summary.skippedAssets.length, 0);

  // Unzip and verify archive entries & contents
  const reopened = await JSZip.loadAsync(result.uint8Array);
  const paths = Object.keys(reopened.files).sort();

  assert.ok(paths.includes('00-COLOPHON-README.txt'));
  assert.ok(paths.includes('plates/00-cover.png'));
  assert.ok(paths.includes('plates/01-aperture-of-stillness.png'));
  assert.ok(paths.includes('plates/02-measured-cadence.png'));
  assert.ok(paths.includes('plates/plates-index.json'));
  assert.ok(paths.includes('brand-identity/mimi-wordmark-ink.svg'));
  assert.ok(paths.includes('brand-identity/mimi-wordmark-white.svg'));
  assert.ok(paths.includes('brand-identity/house-emblem-biopraxis_origin.svg'));
  assert.ok(paths.includes('brand-identity/brand-identity.json'));
  assert.ok(paths.includes('brand-identity/brand-tokens.css'));
  assert.ok(paths.includes('edition/edition.mimi.json'));
  assert.ok(paths.includes('edition/transcript.md'));
  assert.ok(paths.includes('edition/monograph-a4.html'));

  const brandCss = await reopened.file('brand-identity/brand-tokens.css')!.async('string');
  assert.match(brandCss, /--editorial-optical-scale: 1\.08;/);
  assert.match(brandCss, /--editorial-margin-inline: 62px;/);
  assert.match(brandCss, /--editorial-prose-measure: 60ch;/);

  const platesIndex = JSON.parse(
    await reopened.file('plates/plates-index.json')!.async('string')
  );
  assert.equal(platesIndex.bundledImageCount, 3);
  assert.equal(platesIndex.totalPlates, 2);
});
