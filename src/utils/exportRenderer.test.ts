import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildA4ArchivalMonographHtml,
  buildImageRichEmbedPackage,
  buildVertical9x16DeckHtml,
  resolveExportPlatesWithImages,
  wrapEditorialLines,
} from './exportRenderer';
import { PublicationEditionManifest, ZineMetadata } from '../types';

const sampleZine: ZineMetadata = {
  id: 'zine_ghost_001',
  userId: 'user_ava',
  userHandle: 'avawitty',
  timestamp: Date.parse('2026-02-02T12:29:00Z'),
  title: 'The Architecture of Absence: A Protocol for the Visible Ghost',
  slug: 'the-architecture-of-absence',
  tone: 'Chic',
  likes: 0,
  isPublic: true,
  coverImageUrl: 'https://cdn.example.com/cover-ghost.jpg',
  content: {
    title: 'The Architecture of Absence: A Protocol for the Visible Ghost',
    tombstone: {
      title: 'The Architecture of Absence',
      temporal_range: 'Autumn 2026',
      materials: 'Raw unhemmed wool, matte paper, suede bag',
      source: 'Mimi Editorial Atelier',
      accession_note: 'LOG_0X8339',
    },
    oracular_mirror:
      'To photograph the self as a stranger is the ultimate act of luxury. You are not a body; you are a geometry.',
    expanded_reflection:
      'This aesthetic positions you as a competitor to the Over-Sharer. By adopting the Observer persona, you create a brand based on Exclusionary Luxury.',
    seedPrompt:
      'Extreme close-ups and Mimi the cat inside a suede brown bag peeking out.',
    provocation:
      'If they can read your diary, you wrote it too clearly. Legibility is for billboards; you are a rare manuscript.',
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'The Uniform: Operator Chic',
        subhead: 'PLATE_01 // MONASTIC LAYERING',
        bodyCopy:
          'You are shooting self-portraits, but you are not the subject; you are the composition.',
        imagePrompt: 'Architectural coat against travertine concrete',
        originalMediaUrl: 'https://cdn.example.com/plate-01.jpg',
      },
      {
        pageNumber: 2,
        layoutType: 'full-bleed-image',
        headline: 'The Accessory: Sentient Texture',
        subhead: 'PLATE_02 // TEXTURAL DISRUPTION',
        bodyCopy:
          'Regarding the cat, Mimi, in the suede bag: the focus must be on the bag, not the cat.',
        imagePrompt: 'Suede leather bag with subtle green eyes',
        originalMediaUrl: 'https://cdn.example.com/plate-02.jpg',
      },
    ],
    semioticTouchpoints: {
      numberCode: 'SEMIOTIC_06',
      subtitle: 'Refined Semiotic Touchpoints',
      object: {
        title: 'Burnt Sienna Suede Bag',
        category: 'Accessory',
        provenanceOrPrice: 'Atelier Archive',
        description: 'Architectural heavy leather with soft fold.',
      },
      lexicon: {
        term: 'Exclusionary Luxury',
        partOfSpeech: 'noun',
        etymologyOrCadence: 'Editorial discipline',
        definition: 'Monetizing the gap between what is seen and what is known.',
        contextualUsage: 'Observer stance',
      },
      inquiry: {
        fieldOrTopic: 'Seamless Carousel',
        guidingQuestion: 'How can ten frames move like a single film strip?',
        suggestedScryQuery: 'seamless panoramic gallery scroll',
      },
    },
    screenwritePlate: {
      id: 'sw_ghost_01',
      sceneHeading: 'INT. CONCRETE CORRIDOR - LATE AFTERNOON',
      setting: 'Travertine gallery threshold',
      action: 'A gloved hand steadies a compact black camera beside a leather notebook.',
      dialogue: [
        {
          character: 'OBSERVER',
          line: 'Crop the diary page until only the ink weight remains.',
        },
      ],
      sensoryAtmosphere: '10-slide 4:5 panoramic continuum with silver-halide grain.',
      visualPrompt: 'Black gloved hand holding fountain pen over ink blot',
      imageUrl: 'https://cdn.example.com/plate-screenwrite.jpg',
    },
    celestialCalibration: {
      enabled: true,
      isUserAuthorized: true,
      includedInPublication: true,
      sunSign: 'Scorpio',
      moonSign: 'Virgo',
      risingSign: 'Scorpio',
      dominantElement: 'Water',
      elementalPaletteBias: ['obsidian ink', 'travertine'],
      materialAffinity: ['suede', 'raw wool'],
      calculatedDataSummary: '12th House Observer Signature',
      scryThemeCrossover: 'Control the narrative while remaining hidden in plain sight.',
    },
    voiceoverScript: 'Observer protocol voiceover',
    ambientDirection: 'Low cello drone',
  },
};

const sampleManifest: PublicationEditionManifest = {
  schemaVersion: 1,
  editionId: 'ed_ghost_001',
  zineId: sampleZine.id,
  revisionId: 'rev_ghost_1',
  revisionNumber: 1,
  title: sampleZine.title,
  subtitle: 'Autumn 2026',
  description: sampleZine.content.expanded_reflection,
  abstract: sampleZine.content.expanded_reflection,
  authorHandle: 'avawitty',
  tone: 'Chic',
  createdAt: sampleZine.timestamp,
  publishedAt: sampleZine.timestamp,
  slug: sampleZine.slug,
  visibility: 'public',
  publishedUrl: 'https://www.mimi.you/z/the-architecture-of-absence',
  provenanceCode: 'LOG_0X8339',
  coverMediaUrl: sampleZine.coverImageUrl || undefined,
  plates: [
    {
      plateNumber: 1,
      plateCode: 'PLATE 01 // ACT 01',
      headline: 'The Uniform: Operator Chic',
      subhead: 'PLATE_01 // MONASTIC LAYERING',
      bodyCopy: sampleZine.content.pages[0].bodyCopy || '',
      imagePrompt: sampleZine.content.pages[0].imagePrompt,
      imageUrl: 'https://cdn.example.com/plate-01.jpg',
      layoutType: 'editorial-spread',
    },
    {
      plateNumber: 2,
      plateCode: 'PLATE 02 // ACT 02',
      headline: 'The Accessory: Sentient Texture',
      subhead: 'PLATE_02 // TEXTURAL DISRUPTION',
      bodyCopy: sampleZine.content.pages[1].bodyCopy || '',
      imagePrompt: sampleZine.content.pages[1].imagePrompt,
      imageUrl: 'https://cdn.example.com/plate-02.jpg',
      layoutType: 'full-bleed-image',
    },
  ],
};

test('resolveExportPlatesWithImages preserves plate and fallback cover artwork', () => {
  const plates = resolveExportPlatesWithImages(sampleManifest, sampleZine);
  assert.equal(plates.length, 2);
  assert.equal(plates[0].imageUrl, 'https://cdn.example.com/plate-01.jpg');
  assert.equal(plates[1].imageUrl, 'https://cdn.example.com/plate-02.jpg');

  const manifestMissingCover: PublicationEditionManifest = {
    ...sampleManifest,
    plates: [
      { ...sampleManifest.plates[0], imageUrl: null },
      sampleManifest.plates[1],
    ],
  };
  const resolvedFallback = resolveExportPlatesWithImages(manifestMissingCover, sampleZine);
  assert.equal(resolvedFallback[0].imageUrl, 'https://cdn.example.com/cover-ghost.jpg');
});

test('buildA4ArchivalMonographHtml formats multi-page archival packet with clean footer, zero diagonal watermarks, and sanitized copy', () => {
  const html = buildA4ArchivalMonographHtml(sampleManifest, sampleZine);

  assert.match(html, /@page\s*\{[^}]*size:\s*A4 portrait/i);
  assert.match(html, /margin:\s*18mm/i);
  assert.match(html, /font-variant-ligatures:\s*none/);
  assert.match(html, /THE REFRACTION \/\/ EDITORIAL SYNTHESIS/);
  assert.match(html, /ORACULAR JUDGMENT &amp; POETIC INTERPRETATION/);
  assert.match(html, /CELESTIAL CALIBRATION/);
  assert.match(html, /Refined Semiotic Touchpoints/);
  assert.match(html, /Triplicate Slip &amp; Production Spec/);
  assert.match(html, /PHASE_01 \/\/ INCITING DEBRIS/);
  assert.match(html, /FINISHED_FORM \/\/ ARCHIVAL MONOGRAPH/);
  assert.match(html, /\(\( \)\) RAW DEBRIS \(THE IMPULSE\)/);
  assert.match(html, /MIMI&rsquo;S PROVOCATION/);
  assert.match(html, /https:\/\/cdn\.example\.com\/plate-01\.jpg/);
  assert.match(html, /https:\/\/cdn\.example\.com\/plate-02\.jpg/);

  // Single-line 8pt monospace archival footer format on every page (including final Context Colophon page)
  assert.match(html, /EDITION \/ COLOPHON/);
  assert.match(
    html,
    /MIMI::YOU \/\/ @AVAWITTY \| LOG_0X8339 \| mimi\.you\/z\/the-architecture-of-absence — PAGE 01 OF 12/
  );
  assert.match(
    html,
    /MIMI::YOU \/\/ @AVAWITTY \| LOG_0X8339 \| mimi\.you\/z\/the-architecture-of-absence — PAGE 12 OF 12/
  );

  // Zero diagonal watermark layers and zero interactive toolbar controls
  assert.doesNotMatch(html, /a4-watermark-layer/);
  assert.doesNotMatch(html, /a4-watermark-grid/);
  assert.doesNotMatch(html, />1K</);
  assert.doesNotMatch(html, />2K</);
  assert.doesNotMatch(html, />4K</);

  // Single-plate A4 export isolates only the requested plate
  const singleHtml = buildA4ArchivalMonographHtml(sampleManifest, sampleZine, {
    singlePlateIndex: 1,
  });
  assert.match(singleHtml, /PLATE 02 \/\/ ACT 02 \/\/ 02 OF 02/);
  assert.match(singleHtml, /https:\/\/cdn\.example\.com\/plate-02\.jpg/);
  assert.doesNotMatch(singleHtml, /https:\/\/cdn\.example\.com\/plate-01\.jpg/);
});

test('buildVertical9x16DeckHtml builds 9:16 vertical cards including plate artwork images', () => {
  const html = buildVertical9x16DeckHtml(sampleManifest, sampleZine);
  assert.match(html, /size:\s*108mm 192mm/);
  assert.match(html, /width:\s*405px;\s*height:\s*720px/);
  assert.match(html, /https:\/\/cdn\.example\.com\/plate-01\.jpg/);
  assert.match(html, /https:\/\/cdn\.example\.com\/plate-02\.jpg/);
  assert.match(html, /PLATE_01 OF 02/);
  assert.match(html, /PLATE_02 OF 02/);
});

test('buildImageRichEmbedPackage generates image-inclusive iframe, static HTML card, and Markdown snippets', () => {
  const pkg = buildImageRichEmbedPackage(sampleManifest, sampleZine, {
    origin: 'https://www.mimi.you',
    aspect: '9:16',
    theme: 'dark',
    plateIndex: 1,
    includeAllPlates: true,
  });

  assert.equal(
    pkg.embedUrl,
    'https://www.mimi.you/z/the-architecture-of-absence?embed=true&aspect=9%3A16&theme=dark&plate=2'
  );
  assert.match(pkg.iframeHtml, /width="405" height="720"/);
  assert.match(pkg.iframeHtml, /embed=true/);
  assert.match(pkg.staticHtmlWithImages, /<img src="https:\/\/cdn\.example\.com\/plate-01\.jpg"/);
  assert.match(pkg.staticHtmlWithImages, /<img src="https:\/\/cdn\.example\.com\/plate-02\.jpg"/);
  assert.match(pkg.markdownImageCard, /\[!\[.*\]\(https:\/\/cdn\.example\.com\/plate-02\.jpg\)\]/);
});

test('wrapEditorialLines wraps long headlines and prose cleanly without overflow', () => {
  const lines = wrapEditorialLines(
    'If they can read your diary, you wrote it too clearly. Legibility is for billboards.',
    28,
    3
  );
  assert.equal(lines.length, 3);
  for (const line of lines) {
    assert.ok(line.length <= 29, `Line exceeded limit: ${line}`);
  }
});

test('unlisted embeds and linked cards use the issued capability, never an inaccessible public slug', () => {
  const token = `shr_${'A'.repeat(43)}`;
  const unlisted = { ...sampleManifest, visibility: 'unlisted', shareToken: token } as PublicationEditionManifest;
  const result = buildImageRichEmbedPackage(unlisted, sampleZine, { origin: 'https://example.com' });
  assert.ok(result.embedUrl.startsWith(`https://example.com/s/${token}?embed=true`));
  assert.ok(result.staticHtmlWithImages.includes(`/s/${token}`));
  assert.ok(result.markdownImageCard.includes(`/s/${token}`));
  assert.ok(!result.iframeHtml.includes('/z/'));
  const missing = buildImageRichEmbedPackage({ ...unlisted, shareToken: 'shr_predictable_legacy' }, sampleZine);
  assert.equal(missing.embedUrl, '');
  assert.ok(!missing.iframeHtml.includes('<iframe'));
});
