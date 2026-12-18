import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  DESTINATION_GLYPHS,
  getDestinationGlyph,
  toggleDestinationRecord,
  getDestinationRecords,
  getPocketDestinationRecords,
  getOpenDeskDestinationRecords,
  getDestinationState,
  removeFromDestination,
  destinationRecordToUniversalReference,
  destinationRecordToReferenceBinding,
} from '../src/utils/destinationRegistry';
import {
  compileUniversalReferences,
  filterConcordanceManifestForPublicExport,
} from '../src/utils/universalReferenceCompiler';
import { getLocalPocket } from '../src/services/localArchive';
import { COLOPHON_GRAMMAR_AND_VOCABULARY } from '../src/data/colophonData';

// Minimal in-memory localStorage polyfill for Node test runtime
const memoryStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => (memoryStore.has(k) ? memoryStore.get(k)! : null),
      setItem: (k: string, v: string) => {
        memoryStore.set(k, String(v));
      },
      removeItem: (k: string) => {
        memoryStore.delete(k);
      },
      clear: () => {
        memoryStore.clear();
      },
    },
    configurable: true,
  });
}

test('Unicode iconography uses strict text-presentation glyphs (never color emojis)', () => {
  assert.equal(DESTINATION_GLYPHS.pocketInactive, '\u2661\uFE0E');
  assert.equal(DESTINATION_GLYPHS.pocketActive, '\u2665\uFE0E');
  assert.equal(DESTINATION_GLYPHS.openDeskInactive, '\u2667\uFE0E');
  assert.equal(DESTINATION_GLYPHS.openDeskActive, '\u2663\uFE0E');

  assert.equal(getDestinationGlyph('pocket', false), '♡\uFE0E');
  assert.equal(getDestinationGlyph('pocket', true), '♥\uFE0E');
  assert.equal(getDestinationGlyph('open_desk', false), '♧\uFE0E');
  assert.equal(getDestinationGlyph('open_desk', true), '♣\uFE0E');
});

test('Canonical destination registry supports simultaneous Pocket & Open Desk without duplicating records', () => {
  memoryStore.clear();
  const uid = 'curator_alpha';

  // Toggle Pocket ON for a zine plate
  const r1 = toggleDestinationRecord(
    uid,
    {
      canonicalObjectId: 'zine_42::plate_3',
      sourceType: 'previous_zine',
      sourceChamber: 'proscenium',
      title: 'Architectural Light Study · Plate 03',
      subtitle: 'Edition 42 · Quiet Editorial',
      excerpt: 'Travertine column shadow study in morning oblique light.',
      imageUrl: 'https://example.com/plate-03.png',
      tags: ['travertine', 'light', 'materiality'],
      editionId: 'zine_42',
      editionTitle: 'Silence in Stone',
      plateNumber: 3,
      sourceVersion: 2,
      visibility: 'private',
      publicationAuthorized: false,
    },
    'pocket'
  );
  assert.equal(r1.inPocket, true);
  assert.equal(r1.inOpenDesk, false);

  // Toggle Open Desk ON for the same canonical object
  const r2 = toggleDestinationRecord(
    uid,
    {
      canonicalObjectId: 'zine_42::plate_3',
      sourceType: 'previous_zine',
      sourceChamber: 'proscenium',
      title: 'Architectural Light Study · Plate 03',
      imageUrl: 'https://example.com/plate-03.png',
      editionId: 'zine_42',
      editionTitle: 'Silence in Stone',
      plateNumber: 3,
      sourceVersion: 2,
      visibility: 'private',
      publicationAuthorized: false,
    },
    'open_desk'
  );
  assert.equal(r2.inPocket, true);
  assert.equal(r2.inOpenDesk, true);

  // Zero duplicate records stored for canonical object
  const all = getDestinationRecords(uid);
  assert.equal(all.length, 1);
  assert.equal(all[0].canonicalObjectId, 'zine_42::plate_3');
  assert.equal(all[0].editionId, 'zine_42');
  assert.equal(all[0].plateNumber, 3);
  assert.equal(all[0].sourceVersion, 2);
  assert.equal(getPocketDestinationRecords(uid).length, 1);
  assert.equal(getOpenDeskDestinationRecords(uid).length, 1);

  // Synced into Pocket archive pointer without creating duplicate entries on re-toggle
  const pocketItems = getLocalPocket(uid);
  assert.equal(pocketItems.length, 1);
  assert.equal(pocketItems[0].content?.canonicalObjectId, 'zine_42::plate_3');

  // Non-destructive removal from Open Desk leaves Pocket intact
  removeFromDestination(uid, 'zine_42::plate_3', 'open_desk');
  const stAfterOpenDeskRemoval = getDestinationState(uid, 'zine_42::plate_3');
  assert.equal(stAfterOpenDeskRemoval.inPocket, true);
  assert.equal(stAfterOpenDeskRemoval.inOpenDesk, false);
  assert.equal(getLocalPocket(uid).length, 1);

  // Owner isolation: second user cannot see curator_alpha's destination relationships
  assert.equal(getDestinationRecords('curator_beta').length, 0);
  assert.equal(getDestinationState('curator_beta', 'zine_42::plate_3').inPocket, false);
});

test('Open Desk references compile into Studio Reference Compiler & enforce privacy on public export', () => {
  memoryStore.clear();
  const uid = 'curator_studio';

  const record = toggleDestinationRecord(
    uid,
    {
      canonicalObjectId: 'wardrobe_coat_9',
      sourceType: 'wardrobe_item',
      sourceChamber: 'wardrobe',
      title: 'Raw Boiled Wool Overcoat',
      subtitle: 'Tailoring · Unlined',
      excerpt: 'Architectural drop shoulder, raw selvedge edge.',
      tags: ['wool', 'tailoring', 'monastic'],
      sourceVersion: 3,
      visibility: 'private',
      publicationAuthorized: false,
    },
    'open_desk'
  );

  const universalRef = destinationRecordToUniversalReference(record);
  assert.equal(universalRef.sourceId, 'wardrobe_coat_9');
  assert.equal(universalRef.sourceVersion, 3);
  assert.equal(universalRef.publicationPermission, false);

  const binding = destinationRecordToReferenceBinding(record);
  assert.equal(binding.sourceObjectId, 'wardrobe_coat_9');
  assert.equal(binding.sourceType, 'specimen');

  const compiled = compileUniversalReferences({
    references: [universalRef],
    promptText: 'Compose an architectural silhouette study.',
    library: {
      wardrobeItems: [],
      edits: [],
      pocketItems: [],
      specimens: [],
      treatments: [],
      scryFindings: [],
      linguisticSignature: null,
      aestheticSignature: null,
      previousZines: [],
      motifs: [],
      destinationRecords: [record],
    },
  });

  assert.equal(compiled.resolved.length, 1);
  assert.equal(compiled.resolved[0].title, 'Raw Boiled Wool Overcoat');
  assert.match(compiled.promptBlock, /Raw Boiled Wool Overcoat/);
  assert.match(compiled.promptBlock, /v3/);
  assert.equal(compiled.manifest.length, 1);
  assert.equal(compiled.manifest[0].publicationPermission, false);

  // Public export boundary must withhold unauthorized private Open Desk items
  const publicSafe = filterConcordanceManifestForPublicExport(compiled.manifest);
  assert.equal(publicSafe.publicEntries.length, 0);
  assert.equal(publicSafe.withheldCount, 1);
});

test('Colophon vocabulary defines both Pocket (♡) and Open Desk (♧) distinction', () => {
  const pocketEntry = COLOPHON_GRAMMAR_AND_VOCABULARY.find((entry) =>
    entry.term.includes('Pocket')
  );
  const openDeskEntry = COLOPHON_GRAMMAR_AND_VOCABULARY.find((entry) =>
    entry.term.includes('Open Desk')
  );
  assert.ok(pocketEntry, 'Pocket entry must exist in Colophon vocabulary');
  assert.ok(openDeskEntry, 'Open Desk entry must exist in Colophon vocabulary');
  assert.match(pocketEntry!.term, /♡/);
  assert.match(openDeskEntry!.term, /♧/);
});

test('All chambers, plates, and Studio surfaces wire universal Pocket (♡) & Open Desk (♧) iconography', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  // CSS enforces monochrome text-presentation glyphs
  const css = read('src/index.css');
  assert.match(css, /\.unicode-glyph/);
  assert.match(css, /font-variant-emoji:\s*text/);

  // Studio consolidates References (Wardrobe, Anchors, Continuum, Search Grounding) and houses Desk + Pocket archive access in the Desk area
  const inputStudio = read('src/components/InputStudio.tsx');
  assert.match(inputStudio, /data-testid="studio-desk-pocket-icon-btn"/);
  assert.match(inputStudio, /data-testid="studio-desk-open-desk-icon-btn"/);
  assert.match(inputStudio, /data-testid="studio-desk-saved-items"/);
  assert.doesNotMatch(inputStudio, /data-testid="quick-access-pocket"/);
  assert.doesNotMatch(inputStudio, /data-testid="quick-access-open-desk"/);
  assert.match(inputStudio, /destinationRecords:\s*\[\.\.\.canonicalOpenDeskRecords/);

  // Unified Studio Reference Drawer supports Open Desk, Pocket, search, preview, multi-select, and non-destructive unbind
  const drawer = read('src/components/PocketReferencePicker.tsx');
  assert.match(drawer, /data-testid="studio-unified-reference-drawer"/);
  assert.match(drawer, /data-testid="reference-drawer-search-input"/);
  assert.match(drawer, /data-testid="reference-drawer-preview-card"/);
  assert.match(drawer, /data-testid="reference-drawer-insert-selected-btn"/);

  // Visual plates & publications expose DestinationControls overlays
  for (const rel of [
    'src/components/Visualizer.tsx',
    'src/components/FormatFluidPlate.tsx',
    'src/components/PublicationCard.tsx',
    'src/components/ZineCard.tsx',
    'src/components/WardrobeChamber.tsx',
    'src/components/TheEditChamber.tsx',
    'src/components/DarkroomView.tsx',
    'src/components/ScryChamber.tsx',
    'src/components/AestheticDossier.tsx',
    'src/components/Pocket.tsx',
  ]) {
    const src = read(rel);
    assert.match(src, /DestinationControls/, `${rel} must render DestinationControls`);
  }
});
