import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MIMI_CANON_FILMS,
  MIMI_CANON_SLOTS,
  compileBuildableCanonPrompt,
  getCanonSlotByEditionSlug,
  getDefaultPromptSelections,
} from '../src/data/mimiCanonSlots';
import { OMNI_LOOP_DRAFT_EDITIONS, OMNI_LOOP_MEDIA } from '../src/data/omniLoopHouseContent';
import {
  buildCanonMintCertificateSvg,
  computeCanonProvenanceHash,
  mintCanonSpinOffEdition,
} from '../src/services/canonMintLedger';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Mimi Proscenium Omni Loop Canon Imagery, Buildable Prompts, and Minting', () => {
  it('1. Verifies every local image and motion film asset in MIMI_CANON_SLOTS, MIMI_CANON_FILMS, and OMNI_LOOP_MEDIA exists on disk', () => {
    const assetUrls = new Set<string>();
    for (const url of Object.values(OMNI_LOOP_MEDIA)) {
      assetUrls.add(url);
    }
    for (const film of Object.values(MIMI_CANON_FILMS)) {
      assetUrls.add(film.assetUrl);
    }
    for (const slot of MIMI_CANON_SLOTS) {
      assetUrls.add(slot.primaryCoverUrl);
      assetUrls.add(slot.featuredFilm.assetUrl);
      for (const plate of slot.referencePlates) {
        assetUrls.add(plate.assetUrl);
      }
    }

    assert.ok(assetUrls.size >= 14, `Expected at least 14 distinct local canon assets, got ${assetUrls.size}`);
    for (const url of assetUrls) {
      assert.ok(url.startsWith('/assets/aistudio/'), `Expected local /assets/aistudio/ path: ${url}`);
      const fullPath = path.join(PUBLIC_DIR, url.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(fullPath), `Missing canon media file on disk: ${fullPath}`);
      const stat = fs.statSync(fullPath);
      assert.ok(stat.size > 0, `Empty canon media file on disk: ${fullPath}`);
    }
  });

  it('2. Synchronizes all three Omni Loop Proscenium editions with their canon slots and multi-plate reference sheets', () => {
    assert.equal(OMNI_LOOP_DRAFT_EDITIONS.length, 3);
    assert.equal(MIMI_CANON_SLOTS.length, 3);

    for (const ed of OMNI_LOOP_DRAFT_EDITIONS) {
      const slot = getCanonSlotByEditionSlug(ed.slug);
      assert.ok(slot, `Expected canon slot for ${ed.slug}`);
      assert.equal(ed.coverImageUrl, slot.primaryCoverUrl);
      assert.equal(ed.content.coverMediaUrl, slot.primaryCoverUrl);
      assert.equal(ed.content.dollCastingPlate?.referenceImageUrl, slot.primaryCoverUrl);
      assert.ok(slot.referencePlates.length >= 4, `Expected >=4 reference plates for ${ed.slug}`);
      assert.equal(slot.promptModules.length, 4, `Expected 4 modular prompt axes for ${ed.slug}`);
    }
  });

  it('3. Compiles modular buildable prompts dynamically with vessel tag normalization, reference anchor, and curator twist', () => {
    const slot = MIMI_CANON_SLOTS[0];
    const defaults = getDefaultPromptSelections(slot);
    const altRef = slot.referencePlates[1];

    const compiled = compileBuildableCanonPrompt({
      slot,
      selections: {
        ...defaults,
        subject: 'chromatic_anatomy',
        lighting: 'frozen_clinical',
      },
      dollTag: 'MimiGawd',
      selectedReference: altRef,
      customTwist: 'cobalt silk scarf and antique silver calipers',
    });

    assert.ok(compiled.includes('*MimiGawd'), 'Expected normalized *MimiGawd token');
    assert.ok(!compiled.includes('{{DOLL_TAG}}'), 'Expected no raw template token remaining');
    assert.ok(compiled.includes(altRef.label), 'Expected selected reference label in compiled prompt');
    assert.ok(compiled.includes('cobalt silk scarf'), 'Expected curator twist in compiled prompt');
    assert.ok(compiled.includes('Frozen-season'), 'Expected selected lighting module in compiled prompt');
  });

  it('4. Computes deterministic 64-hex SHA-256 provenance hashes, mints edition records, and generates archival SVG certificates', async () => {
    const hashA = await computeCanonProvenanceHash({
      canonPrefix: 'MIMI-CN-002',
      editionNumber: 1,
      slotSlug: 'omni-loop-002-supermodel-cult',
      creatorHandle: 'Mimigawd',
      dollTag: '*Mimi',
      selectedReferenceId: 'ref_002_quad_poster',
      compiledPrompt: 'Stage *Mimi inside a 2x2 print-house editorial poster.',
      inscription: 'Taste is infrastructure.',
      mintedAtIso: '2026-12-18T18:00:00.000Z',
    });
    const hashB = await computeCanonProvenanceHash({
      canonPrefix: 'MIMI-CN-002',
      editionNumber: 1,
      slotSlug: 'omni-loop-002-supermodel-cult',
      creatorHandle: 'mimigawd',
      dollTag: '*Mimi',
      selectedReferenceId: 'ref_002_quad_poster',
      compiledPrompt: 'Stage *Mimi inside a 2x2 print-house editorial poster.',
      inscription: 'Taste is infrastructure.',
      mintedAtIso: '2026-12-18T18:00:00.000Z',
    });

    assert.match(hashA, /^[a-f0-9]{64}$/);
    assert.equal(hashA, hashB, 'Expected deterministic provenance hash');

    const record = await mintCanonSpinOffEdition({
      slotSlug: 'omni-loop-002-supermodel-cult',
      slotCode: '002 / 003',
      slotTitle: 'The Supermodel Cult',
      canonPrefix: 'MIMI-CN-002',
      title: 'Print-House Contact Study',
      inscription: 'Part of the living Mimi canon.',
      creatorHandle: '@mimigawd',
      creatorUid: 'uid_test_1',
      dollTag: '*Mimi',
      selectedReferenceId: 'ref_002_quad_poster',
      selectedReferenceLabel: '2x2 Print-House Poster & Hang-Tag',
      selectedReferenceUrl: OMNI_LOOP_MEDIA.castingCover,
      resultImageUrl: OMNI_LOOP_MEDIA.castingCover,
      resultOrigin: 'canon_reference_edition',
      compiledPrompt: 'Stage *Mimi inside a 2x2 print-house monochrome editorial poster.',
      recipeSelections: { subject: 'quad_contact_poster' },
      customTwist: 'red twine',
      persistToPocket: false,
    });

    assert.equal(record.accessionCode, 'MIMI-CN-002 · ED.001');
    assert.equal(record.creatorHandle, 'mimigawd');
    assert.match(record.provenanceHash, /^[a-f0-9]{64}$/);

    const svg = buildCanonMintCertificateSvg(record);
    assert.ok(svg.startsWith('<?xml version="1.0"'));
    assert.ok(svg.includes('MIMI CANON LEDGER'));
    assert.ok(svg.includes('MIMI-CN-002 · ED.001'));
    assert.ok(svg.includes('@mimigawd'));
    assert.ok(svg.includes(record.provenanceHash));
  });
});
