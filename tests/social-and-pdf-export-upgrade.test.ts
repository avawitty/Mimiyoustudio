import test from 'node:test';
import assert from 'node:assert/strict';
import {
  closePngExportSheet,
  getLastPngDistributionRequest,
  resolveExportDimensions,
} from '../src/utils/pngExportEngine';
import {
  buildSocialPostCaption,
  buildZineSocialCarouselSpecs,
  buildZineSocialShareSpec,
  extractCleanZineTitleForPreview,
  generateSocialPreviewExcerpt,
  normalizeSocialPreviewTemplate,
  openSocialShareCard9x16,
  resolveSocialPreviewPaletteColors,
  resolveSocialPreviewSpecFromRequest,
  resolveSocialPreviewWatermarkLabel,
  SOCIAL_PREVIEW_OG_HEIGHT,
  SOCIAL_PREVIEW_OG_WIDTH,
  SOCIAL_PREVIEW_TEMPLATES,
} from '../src/utils/socialShareCard9x16';
import { compilePageImagesToPdfBlob, isValidPdfSignature } from '../src/utils/pdfExportEngine';
import { buildA4ArchivalMonographHtml } from '../src/utils/exportRenderer';
import type { PublicationEditionManifest, ZineMetadata } from '../src/types';

const ONE_BY_ONE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const SAMPLE_ZINE: ZineMetadata = {
  id: 'zine_editorial_social_01',
  userId: 'uid_curator_01',
  userHandle: 'elena_archive',
  title: 'Travertine & Nocturne Monograph',
  tone: 'Archival' as any,
  timestamp: 1764000000000,
  likes: 12,
  slug: 'travertine-nocturne',
  coverImageUrl: 'https://images.example.com/cover.jpg',
  content: {
    title: 'Travertine & Nocturne Monograph',
    archetype_identity: 'The Neo-Brutalist Archivist',
    oracular_mirror: 'Quiet limestone interiors hold memory longer than noise.',
    expanded_reflection:
      'Architectural restraint rewards slow inspection across shadow, grain, and deliberate proportion.',
    provocation: 'What happens when a room refuses to perform for the feed?',
    tombstone: {
      title: 'Travertine & Nocturne',
      temporal_range: 'Autumn 2026',
      materials: 'Limestone, linen, brushed bronze',
      source: 'Studio Field Notes',
      accession_note: 'NM-204',
    },
    pages: [
      {
        headline: 'First Threshold in Warm Stone',
        subhead: 'ACT 01 · MATERIAL STUDY',
        bodyCopy:
          'Unsealed travertine softens noon glare into tactile warmth across the entry gallery.',
        imagePrompt: 'internal private prompt should never leak into caption',
        originalMediaUrl: 'https://images.example.com/plate1.jpg',
      },
      {
        headline: 'Evening Shadow Across Linen',
        subhead: 'ACT 02 · ACOUSTIC STILLNESS',
        bodyCopy:
          'Heavy raw linen dampens echo while framing the late horizon line in quiet contrast.',
        imagePrompt: 'internal private prompt 2',
        originalMediaUrl: 'https://images.example.com/plate2.jpg',
      },
    ],
  } as any,
};

const SAMPLE_MANIFEST: PublicationEditionManifest = {
  schemaVersion: 1,
  editionId: 'ed_zine_editorial_social_01',
  zineId: SAMPLE_ZINE.id,
  revisionId: 'rev_1',
  revisionNumber: 1,
  title: SAMPLE_ZINE.title,
  subtitle: 'Autumn 2026',
  description: SAMPLE_ZINE.content.expanded_reflection,
  abstract: SAMPLE_ZINE.content.expanded_reflection,
  authorHandle: SAMPLE_ZINE.userHandle,
  tone: SAMPLE_ZINE.tone,
  createdAt: SAMPLE_ZINE.timestamp,
  publishedAt: SAMPLE_ZINE.timestamp,
  slug: 'travertine-nocturne',
  visibility: 'public',
  publishedUrl: 'https://www.mimi.you/z/travertine-nocturne',
  provenanceCode: 'NM-204',
  coverMediaUrl: SAMPLE_ZINE.coverImageUrl || undefined,
  plates: [
    {
      plateNumber: 1,
      plateCode: 'PLATE 01 // ACT 01',
      headline: 'First Threshold in Warm Stone',
      subhead: 'ACT 01 · MATERIAL STUDY',
      bodyCopy:
        'Unsealed travertine softens noon glare into tactile warmth across the entry gallery.',
      imagePrompt: 'internal prompt',
      imageUrl: 'https://images.example.com/plate1.jpg',
      layoutType: 'editorial-spread',
    },
    {
      plateNumber: 2,
      plateCode: 'PLATE 02 // ACT 02',
      headline: 'Evening Shadow Across Linen',
      subhead: 'ACT 02 · ACOUSTIC STILLNESS',
      bodyCopy:
        'Heavy raw linen dampens echo while framing the late horizon line in quiet contrast.',
      imagePrompt: 'internal prompt 2',
      imageUrl: 'https://images.example.com/plate2.jpg',
      layoutType: 'editorial-spread',
    },
  ],
};

test('resolveExportDimensions supports 4:5 Feed, 1:1 Square, and 16:9 Wide social presets alongside A4 and 9:16', () => {
  const feed = resolveExportDimensions({ format: '4:5' });
  assert.equal(feed.width, 1080);
  assert.equal(feed.height, 1350);
  assert.equal(feed.formatTag, '4:5 FEED');

  const square = resolveExportDimensions({ format: '1:1' });
  assert.equal(square.width, 1080);
  assert.equal(square.height, 1080);
  assert.equal(square.formatTag, '1:1 SQUARE');

  const wide = resolveExportDimensions({ format: '16:9' });
  assert.equal(wide.width, 1920);
  assert.equal(wide.height, 1080);
  assert.equal(wide.formatTag, '16:9 LANDSCAPE');

  // Backward compatibility checks
  const story = resolveExportDimensions({ format: '9:16', orientation: 'portrait' });
  assert.equal(story.width, 1080);
  assert.equal(story.height, 1920);
  assert.equal(story.formatTag, '9:16 PORTRAIT');
});

test('buildZineSocialCarouselSpecs builds ordered Cover + Plates + Closing Provocation slides', () => {
  const slides = buildZineSocialCarouselSpecs(SAMPLE_ZINE, SAMPLE_MANIFEST);

  // 1 Cover + 2 Plates + 1 Closing Provocation = 4 slides (0-indexed slideIndex)
  assert.equal(slides.length, 4);
  assert.equal(slides[0].slideIndex, 0);
  assert.equal(slides[0].totalSlides, 4);
  assert.equal(slides[0].title, SAMPLE_ZINE.title);
  assert.equal(slides[1].slideIndex, 1);
  assert.equal(slides[1].title, 'First Threshold in Warm Stone');
  assert.equal(slides[2].slideIndex, 2);
  assert.equal(slides[2].title, 'Evening Shadow Across Linen');
  assert.equal(slides[3].slideIndex, 3);
  assert.match(slides[3].title, /refuses to perform/i);
});

test('buildSocialPostCaption builds clean post copy with URL and optional hashtags', () => {
  const slides = buildZineSocialCarouselSpecs(SAMPLE_ZINE, SAMPLE_MANIFEST);
  const withTags = buildSocialPostCaption(slides[0], {
    includeUrl: true,
    includeTags: true,
    slideCount: slides.length,
  });

  assert.match(withTags, /Travertine & Nocturne Monograph/);
  assert.match(withTags, /mimi\.you\/z\/travertine-nocturne/);
  assert.match(withTags, /#mimiyou/i);
  assert.ok(!withTags.includes('internal private prompt'));

  const withoutTags = buildSocialPostCaption(slides[0], {
    includeUrl: true,
    includeTags: false,
  });
  assert.ok(!withoutTags.includes('#mimiyou'));
});

test('compilePageImagesToPdfBlob compiles a valid 4:5 Social Reader PDF alongside A4/Letter', async () => {
  const pdf = compilePageImagesToPdfBlob(
    [
      {
        dataUrl: ONE_BY_ONE_PNG_DATA_URL,
        format: 'PNG',
      },
    ],
    {
      paperSize: 'a4',
      orientation: 'portrait',
      layoutPreset: 'social-book',
      title: SAMPLE_ZINE.title,
    }
  );

  assert.equal(pdf.layoutPreset, 'social-book');
  assert.equal(pdf.pageSizeLabel, '4:5 Social Reader · 160 × 200 mm');
  const bytes = new Uint8Array(await pdf.blob.arrayBuffer());
  assert.equal(isValidPdfSignature(bytes), true);
});

test('buildA4ArchivalMonographHtml loads Source Serif 4 for readable body copy', () => {
  const html = buildA4ArchivalMonographHtml(SAMPLE_MANIFEST, SAMPLE_ZINE);
  assert.match(html, /Source\+Serif\+4/);
  assert.match(html, /'Source Serif 4', Georgia, serif/);
  assert.match(html, /@page \{\s*size: A4 portrait;\s*margin: 18mm;\s*\}/);
});

test('1200x630 social share preview resolves clean zine title, generated excerpt, and active palette colors', () => {
  assert.equal(SOCIAL_PREVIEW_OG_WIDTH, 1200);
  assert.equal(SOCIAL_PREVIEW_OG_HEIGHT, 630);

  // Title cleanup strips export suffixes when socialPreviewContext is absent
  assert.equal(
    extractCleanZineTitleForPreview('Travertine & Nocturne Monograph — Plate 01'),
    'Travertine & Nocturne Monograph'
  );
  assert.equal(
    extractCleanZineTitleForPreview('Travertine & Nocturne Monograph — Social Carousel (4 Slides)'),
    'Travertine & Nocturne Monograph'
  );

  // Excerpt generation prefers explicit excerpt, falls back to caption body, then synthesizes gracefully
  const explicitExcerpt = generateSocialPreviewExcerpt({
    title: SAMPLE_ZINE.title,
    explicitExcerpt: SAMPLE_ZINE.content.expanded_reflection,
  });
  assert.match(explicitExcerpt, /Architectural restraint rewards slow inspection/i);

  const fallbackExcerpt = generateSocialPreviewExcerpt({
    title: 'Silent Concrete Study',
    subtitle: 'Autumn 2026',
  });
  assert.match(fallbackExcerpt, /Silent Concrete Study/);
  assert.ok(fallbackExcerpt.length >= 40);

  // Palette color resolution preserves dark/light palette swatches and enforces readable contrast
  const darkPalette = resolveSocialPreviewPaletteColors({
    id: 'tabloid-blood',
    name: 'Tabloid Blood',
    base: '#120C0D',
    surface: '#1C1315',
    text: '#F7F1EB',
    subtle: '#B9A4A8',
    accent: '#D92638',
    border: '#3A2328',
    isDark: true,
    swatches: ['#120C0D', '#1C1315', '#D92638', '#F7F1EB', '#7A1C26'],
  });
  assert.equal(darkPalette.name, 'Tabloid Blood');
  assert.equal(darkPalette.isDark, true);
  assert.equal(darkPalette.accent, '#D92638');
  assert.equal(darkPalette.swatches.length, 5);
  assert.equal(darkPalette.swatches[2], '#D92638');

  // openSocialShareCard9x16 populates socialPreviewContext on the active PngExportSheet request
  const zineSpec = buildZineSocialShareSpec(SAMPLE_ZINE, SAMPLE_MANIFEST);
  openSocialShareCard9x16(zineSpec);
  const req = getLastPngDistributionRequest();
  assert.ok(req);
  assert.equal(req.socialPreviewContext?.zineTitle, SAMPLE_ZINE.title);
  const resolvedPreview = resolveSocialPreviewSpecFromRequest(req);
  assert.equal(resolvedPreview.title, SAMPLE_ZINE.title);
  assert.match(resolvedPreview.excerpt, /Architectural restraint/i);
  assert.equal(resolvedPreview.canonicalUrl, 'mimi.you/z/travertine-nocturne');
  closePngExportSheet();
});

test('resolveSocialPreviewWatermarkLabel handles toggle off, Mimi::you wordmark, user handle, and empty handle fallback', () => {
  assert.equal(
    resolveSocialPreviewWatermarkLabel({ includeWatermark: false, watermarkMode: 'wordmark' }),
    null
  );
  assert.equal(
    resolveSocialPreviewWatermarkLabel({
      includeWatermark: false,
      watermarkMode: 'handle',
      userHandle: 'elena_archive',
    }),
    null
  );
  assert.equal(
    resolveSocialPreviewWatermarkLabel({ includeWatermark: true, watermarkMode: 'wordmark' }),
    'Mimi::you'
  );
  assert.equal(
    resolveSocialPreviewWatermarkLabel({
      includeWatermark: true,
      watermarkMode: 'handle',
      userHandle: '@elena_archive',
    }),
    '@elena_archive'
  );
  assert.equal(
    resolveSocialPreviewWatermarkLabel({
      includeWatermark: true,
      watermarkMode: 'handle',
      userHandle: 'elena_archive',
    }),
    '@elena_archive'
  );
  assert.equal(
    resolveSocialPreviewWatermarkLabel({
      includeWatermark: true,
      watermarkMode: 'handle',
      userHandle: '   ',
    }),
    'Mimi::you'
  );
});

test('SOCIAL_PREVIEW_TEMPLATES exposes minimalist, bold-typography, and editorial-collage presets and normalizeSocialPreviewTemplate resolves variants', () => {
  assert.deepEqual(
    SOCIAL_PREVIEW_TEMPLATES.map((t) => t.id),
    ['minimalist', 'bold-typography', 'editorial-collage']
  );
  assert.deepEqual(
    SOCIAL_PREVIEW_TEMPLATES.map((t) => t.label),
    ['Minimalist', 'Bold Typography', 'Editorial Collage']
  );

  assert.equal(normalizeSocialPreviewTemplate('minimalist'), 'minimalist');
  assert.equal(normalizeSocialPreviewTemplate('Minimalist'), 'minimalist');
  assert.equal(normalizeSocialPreviewTemplate('bold-typography'), 'bold-typography');
  assert.equal(normalizeSocialPreviewTemplate('bold typography'), 'bold-typography');
  assert.equal(normalizeSocialPreviewTemplate('editorial-collage'), 'editorial-collage');
  assert.equal(normalizeSocialPreviewTemplate('editorial collage'), 'editorial-collage');
  assert.equal(normalizeSocialPreviewTemplate('unknown-preset'), 'editorial-collage');
  assert.equal(normalizeSocialPreviewTemplate(undefined), 'editorial-collage');
});
