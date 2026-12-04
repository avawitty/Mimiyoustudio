import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveExportDimensions } from '../src/utils/pngExportEngine';
import {
  buildSocialPostCaption,
  buildZineSocialCarouselSpecs,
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
