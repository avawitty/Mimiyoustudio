import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFoundryToZineContentStandInPlates,
  countRestylableStandInPlates,
  createDefaultFoundryPreset,
  FOUNDRY_ARCHETYPE_CATALOG,
  FOUNDRY_SURFACE_CATALOG,
  isStandInPlateUrl,
  isValidPublishingDestination,
  renderFoundryPlateDataUri,
  renderFoundryPlateSvgString,
  restyleZineStandInPlatesWithFoundry,
  sanitizeFoundrySvgMarkup,
} from './foundryPlateEngine';
import { resolveChamberFromLocation, getCanonicalChamberPath } from './chamberRoutes';
import type { ZineContent, ZineMetadata } from '../types';

test('all 6 Foundry archetypes render valid tagged SVG data URIs', () => {
  const base = createDefaultFoundryPreset();
  for (const arch of FOUNDRY_ARCHETYPE_CATALOG) {
    const preset = createDefaultFoundryPreset({
      repertoire: {
        ...base.repertoire,
        archetype: arch.id,
        cycleAcrossSpreads: false,
      },
    });
    const uri = renderFoundryPlateDataUri(preset, {
      role: 'interior',
      title: `Study of ${arch.label}`,
      subtitle: 'Architectural specimen',
      actMarker: 'ACT I',
      plateNumber: 1,
      totalPlates: 4,
    });
    assert.ok(uri.startsWith('data:image/svg+xml;utf8,'));
    const decoded = decodeURIComponent(uri.slice('data:image/svg+xml;utf8,'.length));
    assert.ok(decoded.includes('data-mimi-foundry-plate="1"'));
    assert.ok(decoded.includes(`Study of ${arch.label}`));
  }
});

test('all Foundry surface treatments render cleanly without breaking SVG structure', () => {
  const base = createDefaultFoundryPreset();
  for (const surf of FOUNDRY_SURFACE_CATALOG) {
    const preset = createDefaultFoundryPreset({
      surface: {
        ...base.surface,
        treatment: surf.id,
        intensity: 0.7,
      },
    });
    const svg = renderFoundryPlateSvgString(preset, {
      role: 'cover',
      title: surf.label,
    });
    assert.ok(svg.startsWith('<svg '));
    assert.ok(svg.endsWith('</svg>'));
  }
});

test('editorial slots respect dynamic, custom, and hidden modes', () => {
  const base = createDefaultFoundryPreset();
  const preset = createDefaultFoundryPreset({
    composition: {
      ...base.composition,
      slots: {
        ...base.composition.slots,
        headline: { mode: 'custom', customText: 'Custom House Masthead' },
        subheadline: { mode: 'hidden' },
        colophon: { mode: 'custom', customText: 'PRINTED IN MONOLITH ARCHIVE' },
      },
    },
  });
  const svg = renderFoundryPlateSvgString(preset, {
    role: 'cover',
    title: 'Dynamic Title Ignored',
    subtitle: 'Should Not Render',
  });
  assert.ok(svg.includes('Custom House Masthead'));
  assert.ok(!svg.includes('Dynamic Title Ignored'));
  assert.ok(!svg.includes('Should Not Render'));
  assert.ok(svg.includes('PRINTED IN MONOLITH ARCHIVE'));
});

test('QR code rendering is strictly destination-gated to live /z/ or /s/ URLs', () => {
  assert.equal(isValidPublishingDestination(''), false);
  assert.equal(isValidPublishingDestination('https://example.com/random'), false);
  assert.equal(isValidPublishingDestination('/z/monumental-custody'), true);
  assert.equal(isValidPublishingDestination('https://mimi.you/s/unlisted-123'), true);

  const preset = createDefaultFoundryPreset({
    metadata: {
      ...createDefaultFoundryPreset().metadata,
      showQrCode: true,
    },
  });

  const draftSvg = renderFoundryPlateSvgString(preset, {
    role: 'closing',
    title: 'Draft Plate',
  });
  assert.ok(draftSvg.includes('LIVE ON PUBLISH'));

  const publishedSvg = renderFoundryPlateSvgString(preset, {
    role: 'closing',
    title: 'Published Plate',
    publishedUrl: 'https://mimi.you/z/monumental-custody',
  });
  assert.ok(!publishedSvg.includes('LIVE ON PUBLISH'));
  assert.ok((publishedSvg.match(/<rect /g) || []).length > 35);
});

test('SVG sanitizer strips scripts, event handlers, foreignObject, and javascript hrefs', () => {
  const malicious = `<svg viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><a href="javascript:alert(3)"><circle cx="50" cy="50" r="20" onclick="evil()"/></a></svg>`;
  const clean = sanitizeFoundrySvgMarkup(malicious);
  assert.ok(!/script/i.test(clean));
  assert.ok(!/onload/i.test(clean));
  assert.ok(!/onclick/i.test(clean));
  assert.ok(!/foreignObject/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));
  assert.ok(clean.includes('<circle'));
});

test('restyleZineStandInPlatesWithFoundry restyles stand-in SVGs while preserving developed photography', () => {
  const preset = createDefaultFoundryPreset({
    name: 'Obsidian Atelier',
    surface: {
      ...createDefaultFoundryPreset().surface,
      backgroundHex: '#121211',
      inkHex: '#F3EFE6',
      accentHex: '#C59B5F',
    },
  });

  const zine: ZineMetadata = {
    id: 'zine_test_1',
    title: 'Monumental Custody',
    tone: 'Chic' as any,
    timestamp: Date.now(),
    userId: 'user_1',
    userHandle: 'atelier_demo',
    coverImageUrl: 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E',
    content: {
      title: 'Monumental Custody',
      oracular_mirror: 'Quiet stone vaults',
      coverMediaUrl: 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E',
      pages: [
        {
          pageNumber: 1,
          headline: 'Act I: Marble Hall',
          subhead: 'Stand-in SVG plate',
          bodyCopy: 'An architectural reading.',
          originalMediaUrl: 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E',
        } as any,
        {
          pageNumber: 2,
          headline: 'Act II: Developed Film',
          subhead: 'Developed raster photo',
          bodyCopy: 'Should remain untouched.',
          originalMediaUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/developed-photo.jpg',
        } as any,
      ],
      screenwritePlate: {
        sceneHeading: 'INT. ARCHIVE — NIGHT',
        dialogue: 'Silence holds the frame.',
        visualPrompt: '35mm silver halide',
        imageUrl: 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E',
      } as any,
    } as ZineContent,
  } as any;

  assert.equal(isStandInPlateUrl(zine.coverImageUrl), true);
  assert.equal(
    isStandInPlateUrl('https://firebasestorage.googleapis.com/v0/b/demo/o/developed-photo.jpg'),
    false
  );
  assert.equal(countRestylableStandInPlates(zine), 3);

  const { updated, restyledCount } = restyleZineStandInPlatesWithFoundry(zine, preset, {
    accountHandle: 'atelier_demo',
  });
  assert.equal(restyledCount, 3);
  assert.ok(decodeURIComponent(updated.coverImageUrl || '').includes('data-mimi-foundry-plate="1"'));
  assert.ok(
    decodeURIComponent(updated.content.pages[0].originalMediaUrl || '').includes(
      'data-mimi-foundry-plate="1"'
    )
  );
  // Developed photography on page 2 MUST remain completely untouched
  assert.equal(
    updated.content.pages[1].originalMediaUrl,
    'https://firebasestorage.googleapis.com/v0/b/demo/o/developed-photo.jpg'
  );
  assert.ok(
    decodeURIComponent(updated.content.screenwritePlate?.imageUrl || '').includes(
      'data-mimi-foundry-plate="1"'
    )
  );
});

test('applyFoundryToZineContentStandInPlates styles newly generated ZineContent while preserving uploaded cover', () => {
  const preset = createDefaultFoundryPreset({ name: 'Editorial Rag' });
  const content = {
    title: 'Fresh Edition',
    oracular_mirror: 'Paper and ink',
    coverMediaUrl: 'https://cdn.example.com/user-uploaded-facade.jpg',
    pages: [
      {
        pageNumber: 1,
        headline: 'Act I',
        subhead: 'Opening plate',
        originalMediaUrl: 'data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E',
      },
    ],
  } as any as ZineContent;

  applyFoundryToZineContentStandInPlates(content, preset, {
    accountHandle: 'curator_01',
    tone: 'Archival',
  });

  assert.equal(content.coverMediaUrl, 'https://cdn.example.com/user-uploaded-facade.jpg');
  assert.ok(
    decodeURIComponent(content.pages[0].originalMediaUrl || '').includes(
      'data-mimi-foundry-plate="1"'
    )
  );
});

test('/foundry and /the-foundry resolve to the Foundry chamber route', () => {
  assert.deepEqual(resolveChamberFromLocation({ pathname: '/foundry' }), {
    viewMode: 'foundry',
    prosceniumTab: undefined,
  });
  assert.deepEqual(resolveChamberFromLocation({ pathname: '/the-foundry' }), {
    viewMode: 'foundry',
    prosceniumTab: undefined,
  });
  assert.deepEqual(getCanonicalChamberPath('foundry'), {
    path: '/foundry',
    title: 'Mimi::you · The Foundry',
  });
});

test('generated Foundry SVG never contains invalid nested double quotes in font-family or unescaped ampersands', () => {
  const base = createDefaultFoundryPreset();
  const styles = ['editorial_serif', 'archival_mono', 'modernist_grotesque', 'classical_roman'] as const;
  for (const style of styles) {
    const svg = renderFoundryPlateSvgString(
      {
        ...base,
        composition: { ...base.composition, typographyStyle: style },
      },
      {
        role: 'cover',
        title: 'Light & Shadow "Monograph"',
        subtitle: 'A & B Study',
        showAnatomyOverlay: true,
      }
    );
    assert.ok(!svg.includes('font-family=""'), `Nested double quotes found for ${style}`);
    assert.ok(!/&(?!(amp|lt|gt|quot|apos);)/.test(svg), `Unescaped ampersand found for ${style}`);
  }
});

test('Foundry export filenames include high-resolution pixel dimensions for raster exports', async () => {
  const { buildFoundryExportFilename } = await import('./foundryPlateExport');
  assert.equal(
    buildFoundryExportFilename('Atelier Classic', 'cover', 'png', 3),
    'atelier-classic-cover-2400x3000.png'
  );
  assert.equal(
    buildFoundryExportFilename('35mm Silver Halide', 'interior', 'webp', 2),
    '35mm-silver-halide-interior-1600x2000.webp'
  );
  assert.equal(
    buildFoundryExportFilename('Atelier Classic', 'closing', 'svg', 3),
    'atelier-classic-closing.svg'
  );
});

test('Colophon directory and House Lexicon include both The Loom and The Foundry', async () => {
  const { COLOPHON_CHAMBERS, COLOPHON_GRAMMAR_AND_VOCABULARY } = await import('../data/colophonData');
  assert.ok(COLOPHON_CHAMBERS.some((c) => c.id === 'the_loom'));
  assert.ok(COLOPHON_CHAMBERS.some((c) => c.id === 'foundry'));
  assert.ok(COLOPHON_GRAMMAR_AND_VOCABULARY.some((e) => e.term === 'The Loom'));
  assert.ok(COLOPHON_GRAMMAR_AND_VOCABULARY.some((e) => e.term === 'The Foundry'));
});

