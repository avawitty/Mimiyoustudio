import test from 'node:test';
import assert from 'node:assert/strict';
import type { ReferenceBinding, WardrobeItem, ZineReferenceSnapshot } from '../types';
import {
  buildSemanticMarkerAnchor,
  buildSpecimenFromEditObject,
  buildSpecimenFromWardrobeItem,
  compileImagePlateReferenceDirectives,
  compileTextCompositionReferenceBlock,
  doesDirectiveApplyToPlate,
  findProposedMarkersForComposition,
  sanitizeReferenceManifestForPublic,
  suggestAttributeMarkersForSpecimen,
} from './specimenCabinetSync';
import { computeCryptographicLedger, type StarTagCatalogItem } from './starTagLedger';

const sampleWardrobeItem: WardrobeItem = {
  id: 'w_kendo_coat_01',
  ownerId: 'user_123',
  title: 'Obsidian Raw-Selvedge Trench',
  category: 'Outerwear',
  brandOrMaker: 'Lemaire Archive',
  silhouette: 'Columnar trench with dropped raglan shoulder',
  materials: 'Raw selvedge Japanese wool gabardine with brushed brass hardware',
  color: 'Obsidian',
  aestheticTags: ['archival', 'sculptural', 'obsidian'],
  stylingNotes: 'Heavy architectural drape with matte obsidian sheen and warm tarnished brass closures.',
  imageUrl: 'https://cdn.example.com/wardrobe/obsidian-trench.jpg',
  sourceUrl: 'https://shop.example.com/obsidian-trench',
  status: 'owned',
  wearCount: 4,
  visibility: 'public',
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

test('captures full Wardrobe dossier with sourceType=wardrobe, paletteHex, materialNotes, conceptualBrief, and productUrl', () => {
  const specimen = buildSpecimenFromWardrobeItem('user_123', sampleWardrobeItem);
  assert.equal(specimen.sourceType, 'wardrobe');
  assert.equal(specimen.sourceRecordId, 'w_kendo_coat_01');
  assert.equal(specimen.title, 'Obsidian Raw-Selvedge Trench');
  assert.equal(specimen.category, 'Garment');
  assert.equal(specimen.imageUrl, 'https://cdn.example.com/wardrobe/obsidian-trench.jpg');
  assert.ok(specimen.paletteHex?.includes('#1C1917'));
  assert.ok(specimen.materialNotes?.includes('Raw selvedge Japanese wool gabardine'));
  assert.ok(specimen.conceptualBrief?.includes('matte obsidian sheen'));
  assert.equal(specimen.productUrl, 'https://shop.example.com/obsidian-trench');
  assert.match(specimen.starTag || '', /^\*[a-z0-9-]+$/);
  assert.deepEqual(specimen.defaultVisibility, {
    showInlineInZine: true,
    showOutboundProductLink: true,
  });
});

test('captures full Edit dossier with sourceType=edit, productUrl, and affiliateMeta', () => {
  const specimen = buildSpecimenFromEditObject(
    'user_123',
    {
      id: 'edit_kendo_tote_04',
      title: 'Honed Travertine Bookend & Kendo Tote',
      category: 'object',
      brand: 'Studio Monolith',
      merchant: 'SSENSE',
      price: '$640',
      imageUrl: 'https://cdn.example.com/edit/travertine.jpg',
      productUrl: 'https://ssense.example.com/kendo-tote',
      affiliateUrl: 'https://aff.example.com/kendo-tote?ref=mimi',
      materialNotes: 'Honed travertine plinth paired with raw selvedge canvas and brushed brass patina',
      conceptualBrief: 'Brutalist domestic stillness meeting tactile studio utility.',
      colorPalette: ['#E6DFD3', '#2B2622'],
    },
    { id: 'edit_01', title: 'Winter Objects' }
  );

  assert.equal(specimen.sourceType, 'edit');
  assert.equal(specimen.sourceRecordId, 'edit_kendo_tote_04');
  assert.ok(specimen.paletteHex?.includes('#E6DFD3'));
  assert.ok(specimen.paletteHex?.includes('#2B2622'));
  assert.equal(specimen.productUrl, 'https://ssense.example.com/kendo-tote');
  assert.equal(specimen.affiliateMeta?.merchant, 'SSENSE');
  assert.equal(specimen.affiliateMeta?.affiliateUrl, 'https://aff.example.com/kendo-tote?ref=mimi');
  assert.equal(specimen.defaultVisibility?.showInlineInZine, true);
});

test('extracts deterministic material and conceptual attribute *star-tag suggestions', () => {
  const specimen = buildSpecimenFromEditObject('user_123', {
    id: 'edit_stone_01',
    title: 'Travertine Table Lamp',
    materialNotes: 'Honed travertine base with brushed brass patina and raw selvedge linen shade',
    conceptualBrief: 'Architectural shadow play and obsidian sheen.',
    colorPalette: ['#E5DDD0', '#121212'],
  });

  const suggestions = suggestAttributeMarkersForSpecimen({
    title: specimen.title,
    materialNotes: specimen.materialNotes,
    conceptualBrief: specimen.conceptualBrief,
    category: specimen.category,
    tags: specimen.tags,
    wholeItemStarTag: specimen.starTag,
  });
  const tags = suggestions.map((s) => s.starTag);
  assert.ok(tags.some((t) => t.includes('honed-travertine')));
  assert.ok(tags.some((t) => t.includes('brushed-brass')));
  assert.ok(tags.some((t) => t.includes('raw-selvedge')));
});

test('mints ledger-stamped whole-item and attribute semantic markers linked to specimenId', () => {
  const specimen = buildSpecimenFromWardrobeItem('user_123', sampleWardrobeItem);
  const wholeMarker = buildSemanticMarkerAnchor({
    ownerId: 'user_123',
    specimen,
    starTag: specimen.starTag || '*obsidian-raw-selvedge-trench',
    label: specimen.title,
    markerScope: 'whole_item',
    materialDefinition: specimen.materialNotes || '',
    visibility: { showInlineInZine: true, showOutboundProductLink: false },
  });

  assert.equal(wholeMarker.specimenId, specimen.id);
  assert.equal(wholeMarker.markerScope, 'whole_item');
  assert.equal(wholeMarker.sourceType, 'wardrobe');
  assert.equal(wholeMarker.starTag, specimen.starTag);
  assert.match(wholeMarker.ledger?.sha256 || '', /^[a-f0-9]{64}$/);
  assert.deepEqual(wholeMarker.defaultVisibility, {
    showInlineInZine: true,
    showOutboundProductLink: false,
  });
});

test('proposes matching specimen markers when Studio Composition mentions material or conceptual keywords', () => {
  const travertineLedger = computeCryptographicLedger({
    id: 'anchor_travertine',
    starTag: '*honed-travertine',
    title: 'Honed Travertine Plinth',
    category: 'material_attribute',
  });
  const velvetLedger = computeCryptographicLedger({
    id: 'anchor_velvet',
    starTag: '*crushed-velvet',
    title: 'Crushed Velvet Cape',
    category: 'material_attribute',
  });

  const catalog: StarTagCatalogItem[] = [
    {
      id: 'anchor_travertine',
      starTag: '*honed-travertine',
      title: 'Honed Travertine Plinth',
      kind: 'semantic_marker',
      category: 'material_attribute',
      sourceType: 'edit',
      markerScope: 'attribute',
      materialNotes: 'Honed travertine stone with porous matte surface',
      conceptualBrief: 'Quiet brutalist domestic monolith',
      paletteHex: ['#E6DFD3'],
      imageUrl: 'https://cdn.example.com/travertine.jpg',
      description: 'Honed travertine stone',
      ledger: travertineLedger,
      promptDirective: 'Honed travertine stone surface',
    },
    {
      id: 'anchor_velvet',
      starTag: '*crushed-velvet',
      title: 'Crushed Velvet Cape',
      kind: 'semantic_marker',
      category: 'material_attribute',
      sourceType: 'wardrobe',
      markerScope: 'attribute',
      materialNotes: 'Heavy burgundy silk velvet',
      conceptualBrief: 'Opera box melodrama',
      description: 'Silk velvet',
      ledger: velvetLedger,
      promptDirective: 'Heavy silk velvet',
    },
  ];

  const proposals = findProposedMarkersForComposition(
    'An essay on brutalist rooms carved from travertine stone at dusk',
    catalog,
    [],
    []
  );
  assert.ok(proposals.length > 0);
  assert.equal(proposals[0].catalogItem.starTag, '*honed-travertine');
});

test('strictly partitions Image Gen vs Text Composition routing and honors plate-scoped directives', () => {
  const bindings: ReferenceBinding[] = [
    {
      id: 'b_img',
      sourceObjectId: 'spec_wardrobe_1',
      sourceType: 'specimen',
      objectName: 'Obsidian Raw-Selvedge Trench',
      starTag: '*obsidian-raw-selvedge-trench',
      originSourceType: 'wardrobe',
      applicationTarget: 'image',
      directive: 'Adopt drape and obsidian sheen for Cover plate only',
      userInstruction: 'Adopt drape and obsidian sheen for Cover plate only',
      scope: 'plate',
      influenceStrength: 85,
      roles: ['aesthetic', 'generate'],
      materialNotes: 'Raw selvedge wool gabardine',
      conceptualBrief: 'Architectural drape',
      paletteHex: ['#151517'],
      previewUrl: 'https://cdn.example.com/trench.jpg',
    },
    {
      id: 'b_txt',
      sourceObjectId: 'marker_travertine_1',
      sourceType: 'specimen',
      objectName: 'Honed Travertine Monograph',
      starTag: '*honed-travertine',
      originSourceType: 'edit',
      applicationTarget: 'text',
      directive: 'Cite mineral stillness in essay thesis only',
      userInstruction: 'Cite mineral stillness in essay thesis only',
      scope: 'zine',
      influenceStrength: 70,
      roles: ['narrative', 'citation'],
      materialNotes: 'Honed travertine',
      conceptualBrief: 'Quiet stone permanence',
    },
    {
      id: 'b_both',
      sourceObjectId: 'marker_brass_1',
      sourceType: 'specimen',
      objectName: 'Brushed Brass Patina',
      starTag: '*brushed-brass-patina',
      originSourceType: 'edit',
      applicationTarget: 'both',
      directive: 'Carry warm metallic oxidation across prose and all plates',
      userInstruction: 'Carry warm metallic oxidation across prose and all plates',
      scope: 'zine',
      influenceStrength: 75,
      roles: ['aesthetic', 'generate', 'narrative', 'citation'],
      materialNotes: 'Aged brushed brass',
      paletteHex: ['#B89B5E'],
    },
  ];

  const textBlock = compileTextCompositionReferenceBlock(bindings);
  assert.ok(textBlock.includes('*honed-travertine'));
  assert.ok(textBlock.includes('*brushed-brass-patina'));
  assert.ok(!textBlock.includes('*obsidian-raw-selvedge-trench'));

  assert.equal(
    doesDirectiveApplyToPlate('Adopt drape and obsidian sheen for Cover plate only', {
      isCover: true,
    }),
    true
  );
  assert.equal(
    doesDirectiveApplyToPlate('Adopt drape and obsidian sheen for Cover plate only', {
      isCover: false,
      plateIndex: 2,
    }),
    false
  );

  const coverDirectives = compileImagePlateReferenceDirectives(bindings, {
    isCover: true,
    plateTitle: 'Cover',
  });
  assert.ok(coverDirectives.promptBlock.includes('*obsidian-raw-selvedge-trench'));
  assert.ok(coverDirectives.promptBlock.includes('*brushed-brass-patina'));
  assert.ok(!coverDirectives.promptBlock.includes('*honed-travertine'));
  assert.deepEqual(coverDirectives.visualMediaUrls, ['https://cdn.example.com/trench.jpg']);

  const plate2Directives = compileImagePlateReferenceDirectives(bindings, {
    isCover: false,
    plateIndex: 1,
    plateTitle: 'Act II',
  });
  assert.ok(!plate2Directives.promptBlock.includes('*obsidian-raw-selvedge-trench'));
  assert.ok(plate2Directives.promptBlock.includes('*brushed-brass-patina'));
  assert.ok(!plate2Directives.promptBlock.includes('*honed-travertine'));
});

test('sanitizes public Zine referenceManifest strictly according to inline visibility toggles', () => {
  const manifest: ZineReferenceSnapshot[] = [
    {
      id: 'ref_public_with_link',
      starTag: '*obsidian-trench',
      title: 'Obsidian Trench',
      sourceType: 'wardrobe',
      applicationTarget: 'both',
      productUrl: 'https://shop.example.com/trench',
      affiliateMeta: {
        merchant: 'Atelier',
        affiliateUrl: 'https://aff.example.com/trench',
      },
      visibility: { showInlineInZine: true, showOutboundProductLink: true },
    },
    {
      id: 'ref_public_no_link',
      starTag: '*honed-travertine',
      title: 'Honed Travertine',
      sourceType: 'edit',
      applicationTarget: 'text',
      productUrl: 'https://shop.example.com/stone',
      affiliateMeta: {
        merchant: 'Gallery',
        affiliateUrl: 'https://aff.example.com/stone',
      },
      visibility: { showInlineInZine: true, showOutboundProductLink: false },
    },
    {
      id: 'ref_hidden_inline',
      starTag: '*private-heirloom',
      title: 'Private Heirloom',
      sourceType: 'wardrobe',
      applicationTarget: 'image',
      productUrl: 'https://shop.example.com/private',
      visibility: { showInlineInZine: false, showOutboundProductLink: true },
    },
  ];

  const publicManifest = sanitizeReferenceManifestForPublic(manifest);
  assert.deepEqual(
    publicManifest.map((item) => item.id),
    ['ref_public_with_link', 'ref_public_no_link']
  );
  assert.equal(publicManifest[0].productUrl, 'https://shop.example.com/trench');
  assert.equal(publicManifest[0].affiliateMeta?.affiliateUrl, 'https://aff.example.com/trench');
  assert.equal(publicManifest[1].productUrl, undefined);
  assert.equal(publicManifest[1].affiliateMeta, undefined);
});
