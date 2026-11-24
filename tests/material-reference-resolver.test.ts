import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  EditReport,
  MaterialReference,
  PublicationEditionManifest,
  WardrobeItem,
  ZineMetadata,
} from '../src/types';
import {
  buildEditAlias,
  buildWardrobeAlias,
  createEditMaterialReference,
  sendSavedEditToStudio,
  createWardrobeMaterialReference,
  filterMaterialIndexForPublicExport,
  getObjectLineageForWardrobeItem,
  reconcileMaterialIndexWithZineOutput,
  resolveMaterialReferences,
} from '../src/utils/materialReferenceResolver';
import { projectPublicAperture } from '../src/utils/publicAperture';
import { buildSovereignManuscriptPackage } from '../src/utils/sovereignManuscript';

const SILK_BLOUSE: WardrobeItem = {
  id: 'w_silk_blouse',
  title: 'Ivory Silk Blouse',
  aliases: ['@SilkBlouse'],
  category: 'Tops',
  brandOrMaker: 'Atelier Verre',
  status: 'owned',
  imageUrl: 'https://example.com/silk-blouse.jpg',
  materials: '100% Heavyweight Crepe de Chine Silk',
  silhouette: 'Fluid drop-shoulder drape',
  color: 'Warm Ivory',
  weight: '30 momme matte sheen',
  wearCount: 14,
  userCommentary: 'Inherited from my aunt in 2019; reminds me of quiet department store escalators.',
  visibility: 'public',
  publicationAuthorized: true,
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const VINTAGE_HANDBAG: WardrobeItem = {
  id: 'w_vintage_bag',
  title: 'Oxblood Box Calf Handbag',
  aliases: ['@VintageHandbag'],
  category: 'Objects & Accessories',
  brandOrMaker: 'Maison Cordier',
  status: 'owned',
  imageUrl: 'https://example.com/oxblood-bag.jpg',
  materials: 'Box calf leather, brushed brass clasp',
  silhouette: 'Structured trapezoidal frame',
  color: 'Deep Oxblood',
  wearCount: 42,
  userCommentary: 'Private journal note: carried during the Paris archive trip.',
  visibility: 'private',
  publicationAuthorized: false,
  version: 2,
  createdAt: '2026-02-01T00:00:00Z',
  updatedAt: '2026-02-01T00:00:00Z',
};

const UNSELECTED_TRENCH: WardrobeItem = {
  id: 'w_unselected_trench',
  title: 'Secret Gabardine Trench',
  aliases: ['@SecretTrench'],
  category: 'Outerwear',
  brandOrMaker: 'Hidden House',
  status: 'owned',
  imageUrl: 'https://example.com/trench.jpg',
  materials: 'Cotton gabardine',
  silhouette: 'Double-breasted storm flap',
  color: 'Storm Slate',
  wearCount: 5,
  visibility: 'private',
  publicationAuthorized: false,
  version: 1,
  createdAt: '2026-03-01T00:00:00Z',
  updatedAt: '2026-03-01T00:00:00Z',
};

const DEPARTMENT_STORE_EDIT: EditReport = {
  id: 'edit_dept_afterlife',
  ownerId: 'user_1',
  sourceSnapshotIds: ['w_silk_blouse', 'w_vintage_bag'],
  title: 'Department Store Afterlife',
  subtitle: 'Corporate nostalgia and tactile permanence',
  alias: '@DepartmentStoreAfterlife',
  inquiryQuestion: 'How do department-store materials outlast retail architecture?',
  editorialThesis: 'Polished brass, matte silk, and structured leather register quiet commercial ritual.',
  aestheticTags: ['corporate-nostalgia', 'tactile-permanence'],
  members: [
    { itemId: 'w_silk_blouse', itemVersion: 1, role: 'Primary luminous surface' },
    { itemId: 'w_vintage_bag', itemVersion: 2, role: 'Architectural brass counterweight' },
  ],
  relationships: [
    {
      id: 'rel_approved_1',
      sourceItemId: 'w_silk_blouse',
      targetItemId: 'w_vintage_bag',
      relationshipType: 'contrast',
      rationale: 'Matte liquid ivory drape against rigid lacquered oxblood geometry.',
      approvalState: 'approved',
    },
    {
      id: 'rel_proposed_1',
      sourceItemId: 'w_silk_blouse',
      targetItemId: 'w_vintage_bag',
      relationshipType: 'historical_lineage',
      rationale: 'Unapproved speculative linkage to 1978 Milanese arcades.',
      approvalState: 'proposed',
    },
  ],
  motifs: [],
  tensions: ['Soft Drape vs Architectural Frame'],
  recommendations: [],
  productMentions: [],
  status: 'approved',
  visibility: 'public',
  version: 3,
  createdAt: '2026-04-01T00:00:00Z',
  updatedAt: '2026-04-01T00:00:00Z',
};

test('1. Scoped Wardrobe selection compiles ONLY selected items without leaking unselected archive records', () => {
  const refs: MaterialReference[] = [
    createWardrobeMaterialReference(SILK_BLOUSE, { intent: 'material', fidelity: 'interpretive' }),
    createWardrobeMaterialReference(VINTAGE_HANDBAG, { intent: 'feature', fidelity: 'literal' }),
  ];

  const compiled = resolveMaterialReferences({
    references: refs,
    wardrobeItems: [SILK_BLOUSE, VINTAGE_HANDBAG, UNSELECTED_TRENCH],
    edits: [DEPARTMENT_STORE_EDIT],
  });

  assert.equal(compiled.resolved.length, 2);
  assert.equal(compiled.materialIndex.length, 2);
  assert.equal(compiled.missingReferences.length, 0);
  assert.ok(compiled.promptBlock.includes('Ivory Silk Blouse'));
  assert.ok(compiled.promptBlock.includes('Oxblood Box Calf Handbag'));
  assert.ok(!compiled.promptBlock.includes('Secret Gabardine Trench'));
  assert.ok(!compiled.promptBlock.includes('Hidden House'));
  assert.equal(compiled.materialIndex[0].catalogueCode, 'W / 001');
  assert.equal(compiled.materialIndex[1].catalogueCode, 'W / 002');
});

test('2. Material-only intent explicitly forbids literal garment depiction or product recommendation', () => {
  const ref = createWardrobeMaterialReference(SILK_BLOUSE, {
    intent: 'material',
    fidelity: 'abstract',
  });

  const compiled = resolveMaterialReferences({
    references: [ref],
    wardrobeItems: [SILK_BLOUSE],
    edits: [],
  });

  assert.match(
    compiled.promptBlock,
    /Extract texture, fabric, construction, and surface characteristics ONLY/i
  );
  assert.match(compiled.promptBlock, /Do NOT depict the literal garment/i);
  assert.ok(compiled.instrumentMap.darkroom.length > 0);
});

test('3. Referencing an Edit resolves canonical Wardrobe members, respects subset filter, and excludes unapproved relationships', () => {
  const fullEditRef = createEditMaterialReference(DEPARTMENT_STORE_EDIT, {
    intent: 'composition',
  });

  const fullCompiled = resolveMaterialReferences({
    references: [fullEditRef],
    wardrobeItems: [SILK_BLOUSE, VINTAGE_HANDBAG, UNSELECTED_TRENCH],
    edits: [DEPARTMENT_STORE_EDIT],
  });

  assert.equal(fullCompiled.resolved.length, 1);
  assert.equal(fullCompiled.resolved[0].resolvedItems.length, 2);
  assert.equal(fullCompiled.resolved[0].approvedRelationships.length, 1);
  assert.equal(fullCompiled.resolved[0].unapprovedRelationshipCount, 1);
  assert.ok(fullCompiled.promptBlock.includes('Matte liquid ivory drape'));
  assert.ok(!fullCompiled.promptBlock.includes('1978 Milanese arcades'));

  // Subset selection of only SILK_BLOUSE from the Edit
  const subsetRef = createEditMaterialReference(DEPARTMENT_STORE_EDIT, {
    intent: 'material',
    selectedItemIds: ['w_silk_blouse'],
  });
  const subsetCompiled = resolveMaterialReferences({
    references: [subsetRef],
    wardrobeItems: [SILK_BLOUSE, VINTAGE_HANDBAG],
    edits: [DEPARTMENT_STORE_EDIT],
  });

  assert.equal(subsetCompiled.resolved[0].resolvedItems.length, 1);
  assert.equal(subsetCompiled.resolved[0].resolvedItems[0].id, 'w_silk_blouse');
  assert.equal(subsetCompiled.materialIndex.length, 1);
  assert.equal(subsetCompiled.materialIndex[0].derivedFromEditTitle, 'Department Store Afterlife');
});

test('4. @Mention addressing resolves stable IDs for Wardrobe & Edits without duplicates', () => {
  assert.equal(buildWardrobeAlias(SILK_BLOUSE), '@SilkBlouse');
  assert.equal(buildEditAlias(DEPARTMENT_STORE_EDIT), '@DepartmentStoreAfterlife');

  const compiled = resolveMaterialReferences({
    references: [createWardrobeMaterialReference(SILK_BLOUSE)],
    promptText:
      'Explore corporate nostalgia via @SilkBlouse and @DepartmentStoreAfterlife in soft tungsten light.',
    wardrobeItems: [SILK_BLOUSE, VINTAGE_HANDBAG],
    edits: [DEPARTMENT_STORE_EDIT],
  });

  assert.equal(compiled.resolved.length, 2); // 1 explicit silk blouse + 1 auto-matched edit (no duplicate silk blouse)
  assert.ok(compiled.matchedAliasTokens.includes('@SilkBlouse'));
  assert.ok(compiled.matchedAliasTokens.includes('@DepartmentStoreAfterlife'));
});

test('5. Missing or unknown item/edit IDs are explicitly reported and never fabricated', () => {
  const brokenRef: MaterialReference = {
    referenceId: 'mref_missing_1',
    sourceType: 'wardrobe_item',
    sourceId: 'w_nonexistent_ghost',
    sourceVersion: 1,
    intent: 'feature',
    fidelity: 'literal',
    includeImages: false,
    includeMetadata: true,
    includeCommentary: false,
    publicationPermission: false,
  };

  const compiled = resolveMaterialReferences({
    references: [brokenRef],
    wardrobeItems: [SILK_BLOUSE],
    edits: [],
  });

  assert.equal(compiled.resolved.length, 0);
  assert.equal(compiled.materialIndex.length, 0);
  assert.equal(compiled.missingReferences.length, 1);
  assert.equal(compiled.missingReferences[0].sourceId, 'w_nonexistent_ghost');
  assert.match(compiled.missingReferences[0].reason, /could not be found/i);
});

test('6. Historical snapshot immutability & output reconciliation + Reverse Object Lineage', () => {
  const mutableItem: WardrobeItem = { ...SILK_BLOUSE };
  const compiled = resolveMaterialReferences({
    references: [
      createWardrobeMaterialReference(mutableItem, { intent: 'material' }),
      createWardrobeMaterialReference(VINTAGE_HANDBAG, { intent: 'semiotic' }),
    ],
    wardrobeItems: [mutableItem, VINTAGE_HANDBAG],
    edits: [],
  });

  const reconciled = reconcileMaterialIndexWithZineOutput(compiled.materialIndex, {
    title: 'Escalator Light & Crepe de Chine',
    oracular_mirror: 'Warm Ivory silk registers corporate stillness.',
    expanded_reflection: 'Quiet surfaces outlast their display cases.',
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'Ivory Silk Blouse Texture Study',
        bodyCopy: 'Heavyweight crepe de chine catches fluorescent sheen.',
        imagePrompt: 'Macro ivory silk texture study',
      },
    ],
  });

  // Silk Blouse is genuinely represented in prose; Handbag was only in request
  assert.equal(reconciled[0].attributionState, 'represented_in_output');
  assert.equal(reconciled[1].attributionState, 'included_in_model_request');

  // Mutate canonical Wardrobe item after generation
  mutableItem.title = 'Renamed Polyester Shirt';
  mutableItem.materials = 'Polyester';
  mutableItem.color = 'Neon Green';

  // Earlier zine snapshot must remain completely unchanged
  assert.equal(reconciled[0].title, 'Ivory Silk Blouse');
  assert.equal(reconciled[0].materialPassportSnapshot?.colors[0], 'Warm Ivory');

  // Reverse Object Lineage query across zine archive
  const zines: ZineMetadata[] = [
    {
      id: 'zine_old',
      userId: 'user_1',
      userHandle: 'ava',
      title: 'Issue 01: Escalator Light',
      slug: 'issue-01-escalator-light',
      tone: 'Editorial',
      timestamp: 1_700_000_000_000,
      likes: 0,
      content: {
        title: 'Issue 01: Escalator Light',
        tombstone: {
          title: 'Issue 01',
          temporal_range: '2026',
          materials: 'Digital',
          source: 'Studio',
          accession_note: 'A1',
        },
        oracular_mirror: 'Mirror',
        expanded_reflection: 'Reflection',
        pages: [],
        voiceoverScript: '',
        ambientDirection: '',
        materialIndex: reconciled,
      },
    },
    {
      id: 'zine_new',
      userId: 'user_1',
      userHandle: 'ava',
      title: 'Issue 02: Brass Counterweight',
      slug: 'issue-02-brass-counterweight',
      tone: 'Editorial',
      timestamp: 1_800_000_000_000,
      likes: 0,
      content: {
        title: 'Issue 02: Brass Counterweight',
        tombstone: {
          title: 'Issue 02',
          temporal_range: '2026',
          materials: 'Digital',
          source: 'Studio',
          accession_note: 'A2',
        },
        oracular_mirror: 'Mirror',
        expanded_reflection: 'Reflection',
        pages: [],
        voiceoverScript: '',
        ambientDirection: '',
        materialIndex: reconciled,
      },
    },
  ];

  const lineage = getObjectLineageForWardrobeItem('w_silk_blouse', zines);
  assert.equal(lineage.length, 2);
  assert.equal(lineage[0].zineId, 'zine_new'); // newest first
  assert.equal(lineage[1].zineId, 'zine_old');
  assert.equal(lineage[0].catalogueCode, 'W / 001');
});

test('7. Public/Private Export Boundary strips unauthorized Wardrobe items and private commentary across Public Aperture & Sovereign Manuscript', () => {
  const compiled = resolveMaterialReferences({
    references: [
      createWardrobeMaterialReference(SILK_BLOUSE, {
        intent: 'material',
        includeCommentary: true,
        publicationPermission: true,
      }),
      createWardrobeMaterialReference(VINTAGE_HANDBAG, {
        intent: 'feature',
        includeCommentary: true,
        publicationPermission: false,
      }),
    ],
    wardrobeItems: [SILK_BLOUSE, VINTAGE_HANDBAG],
    edits: [],
  });

  // Direct boundary filter check
  const filtered = filterMaterialIndexForPublicExport(compiled.materialIndex);
  assert.equal(filtered.publicEntries.length, 1);
  assert.equal(filtered.publicEntries[0].sourceId, 'w_silk_blouse');
  assert.equal(filtered.publicEntries[0].privateUserCommentary, undefined);
  assert.ok(filtered.withheldCount >= 2); // 1 unauthorized handbag + 1 stripped private commentary

  const sampleZine: ZineMetadata = {
    id: 'zine_pub_1',
    userId: 'user_private_uid',
    userHandle: 'ava',
    title: 'Department Store Monograph',
    slug: 'department-store-monograph',
    tone: 'Editorial',
    timestamp: 1_760_000_000_000,
    likes: 0,
    visibility: 'public',
    isPublic: true,
    content: {
      title: 'Department Store Monograph',
      tombstone: {
        title: 'Department Store Monograph',
        temporal_range: '2026',
        materials: 'Monograph',
        source: 'Studio',
        accession_note: 'PUB-01',
      },
      oracular_mirror: 'Quiet silk and brass.',
      expanded_reflection: 'Study.',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
      materialIndex: compiled.materialIndex,
    },
  };

  // Public Aperture projection
  const projection = projectPublicAperture(sampleZine);
  assert.equal(projection.zine.content.materialIndex?.length, 1);
  assert.equal(projection.zine.content.materialIndex?.[0].sourceId, 'w_silk_blouse');
  assert.equal(projection.zine.content.materialIndex?.[0].privateUserCommentary, undefined);
  assert.ok(projection.apertureReport.redactedCategories.includes('private_material_references'));
  assert.ok(!JSON.stringify(projection.zine).includes('Paris archive trip'));
  assert.ok(!JSON.stringify(projection.zine).includes('Inherited from my aunt'));

  // Sovereign Manuscript export
  const manifest: PublicationEditionManifest = {
    schemaVersion: 1,
    editionId: 'ed_1',
    zineId: sampleZine.id,
    slug: 'department-store-monograph',
    revisionId: 'rev_1',
    revisionNumber: 1,
    title: sampleZine.title,
    description: 'Corporate nostalgia and tactile permanence.',
    authorHandle: 'ava',
    tone: 'Editorial',
    createdAt: sampleZine.timestamp,
    publishedAt: sampleZine.timestamp,
    visibility: 'public',
    publishedUrl: 'https://www.mimi.you/z/department-store-monograph',
    provenanceCode: 'NM-0001',
    plates: [
      {
        plateNumber: 1,
        plateCode: 'P01',
        headline: 'Plate One',
        subhead: 'Crepe de Chine Study',
        bodyCopy: 'Crepe de chine silk study.',
        imagePrompt: 'Macro ivory silk texture',
        imageUrl: 'https://example.com/plate-1.jpg',
        layoutType: 'editorial-spread',
      },
    ],
  };

  const pkg = buildSovereignManuscriptPackage({
    zine: sampleZine,
    manifest,
  });

  assert.equal(pkg.privacyAudit.passed, true);
  assert.equal(pkg.files['manuscript.json'].materialIndex?.length, 1);
  assert.equal(pkg.files['manuscript.json'].materialIndex?.[0].privateUserCommentary, undefined);
  assert.ok(
    pkg.files.assets.excludedPrivateMaterial.some((e) => e.field.startsWith('materialIndex.'))
  );
  assert.ok(!JSON.stringify(pkg).includes('Paris archive trip'));
});


test('Edit handoff waits for confirmed saving and preserves private canonical reference identity', async () => {
  const report = { ...DEPARTMENT_STORE_EDIT, visibility: 'private' as const };
  const calls: string[] = [];
  assert.equal(await sendSavedEditToStudio(report, async () => { calls.push('save'); return false; }, () => calls.push('navigate')), false);
  assert.deepEqual(calls, ['save']);
  assert.equal(await sendSavedEditToStudio(report, async () => { calls.push('saved'); return true; }, (reference, prompt) => {
    calls.push('navigate');
    assert.equal(reference.sourceId, report.id);
    assert.equal(reference.sourceVersion, report.version);
    assert.equal(reference.publicationPermission, false);
    assert.ok(prompt.includes(reference.aliasToken!));
  }), true);
  assert.deepEqual(calls, ['save', 'saved', 'navigate']);
});
