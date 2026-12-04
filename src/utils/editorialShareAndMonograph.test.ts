import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEditionShareProvenanceLine,
  normalizeShareCardAspect,
  resolveEditionShareMetadata,
  SHARE_CARD_DIMENSIONS,
} from './editorialShareCard';
import { renderEditorialShareCard } from '../services/editorialShareRenderer';
import { buildArchivalPrintPagesPlan } from './zineReaderHelpers';
import {
  buildA4ArchivalMonographHtml,
  buildVertical9x16DeckHtml,
} from './exportRenderer';
import { compileEditionContextColophon } from './intellectualLineage';
import {
  buildDarkroomSocialShareSpec,
  buildPocketSocialShareSpec,
  buildScrySocialShareSpec,
  buildWardrobeSocialShareSpec,
  buildZineSocialShareSpec,
} from './socialShareCard9x16';
import { PublicationEditionManifest, ZineMetadata } from '../types';

function readPngDimensions(buf: Buffer): { width: number; height: number } {
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  assert.equal(buf[0], 0x89);
  assert.equal(buf[1], 0x50);
  assert.equal(buf[2], 0x4e);
  assert.equal(buf[3], 0x47);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function makeFixtureZine(): ZineMetadata {
  // Valid 1x1 warm limestone PNG data URI for sharp compositing tests
  const sampleCoverPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  return {
    id: 'zine_colophon_test_01',
    slug: 'mineral-surfaces',
    title: 'The Semiotics of Mineral Surfaces',
    subtitle: 'Architectural stone and silent patina',
    tone: 'archival',
    visibility: 'public',
    isPublic: true,
    revisionNumber: 3,
    userHandle: 'mimi_curator',
    coverImageUrl: sampleCoverPng,
    relatedPublicationIds: ['zine_prev_01', 'zine_prev_02'],
    validatedInquiryId: 'inq_secret_internal_999',
    content: {
      title: 'The Semiotics of Mineral Surfaces',
      subtitle: 'Architectural stone and silent patina',
      expanded_reflection: 'Raw limestone holds geological memory across architectural thresholds.',
      provocation: 'Which surfaces quietly outlive their original intent?',
      pages: [
        {
          headline: 'Travertine Thresholds',
          subhead: 'PLATE_01 // MATERIAL',
          bodyCopy: 'Porous stone absorbs daylight and softens brutalist geometry.',
        },
      ],
      referenceLedger: [
        {
          id: 'ref_pub_1',
          title: 'Carlo Scarpa — Brion Sanctuary Notebook',
          uri: 'https://archive.example.org/scarpa-brion',
          domain: 'archive.example.org',
          approvedForPublic: true,
        },
        {
          id: 'ref_priv_1',
          title: 'PRIVATE DIARY: Secret Client Address & Raw Prompt',
          uri: 'https://private.internal.local/secret-notes',
          domain: 'private.internal.local',
          approvedForPublic: false,
          isPrivate: true,
        },
      ] as any,
    },
  } as unknown as ZineMetadata;
}

function makeFixtureManifest(zine: ZineMetadata): PublicationEditionManifest {
  const fullColophon = compileEditionContextColophon({
    zine,
    visibility: 'public',
  });
  return {
    editionId: zine.id,
    zineId: zine.id,
    slug: zine.slug,
    title: zine.title,
    subtitle: zine.subtitle,
    abstract: zine.content.expanded_reflection,
    authorHandle: zine.userHandle,
    provenanceCode: 'NM-003',
    visibility: 'public',
    plates: [
      {
        plateCode: 'PLATE_01',
        headline: 'Travertine Thresholds',
        subhead: 'MATERIAL STUDY',
        bodyCopy: 'Porous stone absorbs daylight and softens brutalist geometry.',
      },
    ],
    contextColophon: fullColophon,
  } as unknown as PublicationEditionManifest;
}

test('normalizeShareCardAspect supports 9:16 story aliases alongside portrait and landscape', () => {
  assert.equal(normalizeShareCardAspect('story'), 'story');
  assert.equal(normalizeShareCardAspect('9:16'), 'story');
  assert.equal(normalizeShareCardAspect('9x16'), 'story');
  assert.equal(normalizeShareCardAspect('vertical'), 'story');
  assert.equal(normalizeShareCardAspect('landscape'), 'landscape');
  assert.equal(normalizeShareCardAspect('portrait'), 'portrait');
  assert.deepEqual(SHARE_CARD_DIMENSIONS.story, { width: 1080, height: 1920 });
});

test('buildEditionShareProvenanceLine carries edition number, approved references, and lineage safely', () => {
  const zine = makeFixtureZine();
  const prov = buildEditionShareProvenanceLine({
    revisionNumber: zine.revisionNumber,
    approvedReferencesCount: 1,
    predecessorCount: zine.relatedPublicationIds?.length ?? 0,
    plateCount: zine.content.pages.length,
  });

  assert.equal(prov.editionNumberLabel, 'EDITION 003');
  assert.match(prov.provenanceLine, /EDITION 003/);
  assert.match(prov.provenanceLine, /1 APPROVED REFERENCE/);
  assert.match(prov.provenanceLine, /CONTINUES 2 EDITIONS/);
  assert.ok(!prov.provenanceLine.includes('inq_secret_internal_999'));
});

test('renderEditorialShareCard outputs crisp PNGs for 9:16 story, 3:4 portrait, and 1.91:1 landscape with provenance', async () => {
  const zine = makeFixtureZine();
  const meta = resolveEditionShareMetadata({
    zine,
    publication: {
      slug: zine.slug,
      visibility: 'public',
      version: zine.revisionNumber,
    },
    routeKey: zine.slug || 'mineral-surfaces',
    assetOrigin: 'https://www.mimi.you',
    canonicalOrigin: 'https://www.mimi.you',
  });

  assert.ok(meta, 'Expected resolved public edition share metadata');
  assert.match(meta.provenanceLine, /EDITION 003/);

  const story = await renderEditorialShareCard({ meta, mode: 'editorial', aspect: 'story' });
  assert.ok(story, 'Expected 9:16 story PNG output');
  assert.equal(story.contentType, 'image/png');
  assert.deepEqual(readPngDimensions(story.buffer), { width: 1080, height: 1920 });

  const portrait = await renderEditorialShareCard({ meta, mode: 'editorial', aspect: 'portrait' });
  assert.ok(portrait, 'Expected 3:4 portrait PNG output');
  assert.deepEqual(readPngDimensions(portrait.buffer), { width: 1200, height: 1600 });

  const landscape = await renderEditorialShareCard({ meta, mode: 'editorial', aspect: 'landscape' });
  assert.ok(landscape, 'Expected 1.91:1 landscape PNG output');
  assert.deepEqual(readPngDimensions(landscape.buffer), { width: 1200, height: 630 });
});

test('A4 Archival Monograph carries Public Context Colophon on its final page and strips private records', () => {
  const zine = makeFixtureZine();
  const manifest = makeFixtureManifest(zine);
  const plan = buildArchivalPrintPagesPlan(manifest, zine);

  assert.ok(plan.length >= 6);
  const lastPage = plan[plan.length - 1];
  assert.equal(lastPage.kind, 'context_colophon');
  assert.equal(lastPage.sectionCode, 'EDITION / COLOPHON');

  const html = buildA4ArchivalMonographHtml(manifest, zine);
  assert.match(html, /data-page-kind="context_colophon"/);
  assert.match(html, /EDITION \/ COLOPHON/);
  assert.match(html, /PUBLIC-FACING ACCOUNT/);
  assert.match(html, /PRODUCTION PROVENANCE/);
  assert.match(html, /Carlo Scarpa — Brion Sanctuary Notebook/);
  for (const rowName of ['Inquiry', 'Evidence', 'Tailor', 'Studio', 'Receipt', 'Approval']) {
    assert.ok(html.includes(rowName), `Expected Production Provenance row ${rowName}`);
  }
  // Strictly zero private leakage
  assert.ok(!html.includes('PRIVATE DIARY'));
  assert.ok(!html.includes('inq_secret_internal_999'));
  assert.ok(!html.includes('private.internal.local'));

  // 9:16 Vertical deck carries edition provenance line
  const deckHtml = buildVertical9x16DeckHtml(manifest, zine);
  assert.match(deckHtml, /EDITION 003/);
  assert.match(deckHtml, /story-provenance/);
});

test('App-wide 9:16 Social Share Card spec builders cover Zines, Wardrobe, Pocket, Darkroom, and Scry items', () => {
  const zine = makeFixtureZine();
  const manifest = makeFixtureManifest(zine);

  const zineSpec = buildZineSocialShareSpec(zine, manifest);
  assert.equal(zineSpec.kind, 'zine');
  assert.match(zineSpec.provenanceLine, /EDITION 003/);
  assert.equal(zineSpec.canonicalUrl, 'mimi.you/z/mineral-surfaces');

  const wardrobeSpec = buildWardrobeSocialShareSpec({
    id: 'w_01',
    title: 'Raw Selvedge Chore Jacket',
    brandOrMaker: 'Lemaire',
    category: 'Outerwear',
    color: 'Ecru',
    status: 'owned',
    specimenCode: 'WRD-014',
    materials: 'Unbleached Japanese cotton drill',
    silhouette: 'Boxy tailored',
  });
  assert.equal(wardrobeSpec.kind, 'wardrobe');
  assert.match(wardrobeSpec.provenanceLine, /WRD-014/);
  assert.match(wardrobeSpec.provenanceLine, /LEMAIRE/);

  const pocketSpec = buildPocketSocialShareSpec({
    id: 'p_01',
    userId: 'u_1',
    type: 'omen',
    savedAt: Date.UTC(2026, 10, 15),
    source: 'Studio Desk',
    content: {
      omenText: 'Form follows the stillness of raw limestone.',
      metaphor: 'Limestone Silence',
    },
  });
  assert.equal(pocketSpec.kind, 'pocket');
  assert.equal(pocketSpec.title, 'Limestone Silence');
  assert.match(pocketSpec.provenanceLine, /POCKET OMEN/);

  const darkroomSpec = buildDarkroomSocialShareSpec({
    id: 'dr_01',
    title: 'Silver Gelatin Veil',
    treatmentCode: 'TN-007',
    treatmentName: 'Tri-X High Contrast',
    prompt: 'Deep matte shadows with mineral grain.',
    palette: ['#141413', '#FAF8F5', '#0D7A53'],
  });
  assert.equal(darkroomSpec.kind, 'darkroom');
  assert.match(darkroomSpec.provenanceLine, /TN-007/);
  assert.equal(darkroomSpec.swatchColors?.length, 3);

  const scrySpec = buildScrySocialShareSpec({
    id: 'scry_01',
    title: 'Brion-Vega Tomb Interlocking Rings',
    creatorOrEra: 'Carlo Scarpa, 1969–1978',
    category: 'Architecture',
    sourceTitle: 'ArchDaily Monograph',
    sourceUri: 'https://www.archdaily.com/brion-tomb',
    relevanceSummary: 'Board-formed concrete meets cast bronze geometric framing.',
    provenanceLabel: 'Grounded External Source',
  });
  assert.equal(scrySpec.kind, 'scry');
  assert.match(scrySpec.provenanceLine, /SCRY ARCHIVE/);
  assert.match(scrySpec.provenanceLine, /ARCHDAILY\.COM/);
});
