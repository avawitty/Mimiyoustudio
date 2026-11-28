import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildPocketObjectHandoff,
  isPocketHandoffValidForOwner,
  findMatchingTasteNodeForHandoff,
  inferTailorAxisForHandoff,
} from '../src/utils/interiorContinuity';
import type { PocketItem, TasteNode } from '../src/types';

const rootDir = process.cwd();
const readSource = (relativePath: string) =>
  fs.readFileSync(path.join(rootDir, relativePath), 'utf8');

test('buildPocketObjectHandoff preserves media honestly and never fabricates images for text records', () => {
  const visualItem: PocketItem = {
    id: 'pkt_glass_04',
    userId: 'user_alice',
    type: 'image',
    savedAt: 1700000000000,
    anchorIds: ['anc_glass'],
    content: {
      imageUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      prompt: 'Material study no. 04 — Frosted glass and architectural geometry',
    },
  };

  const handoff = buildPocketObjectHandoff(visualItem, 'darkroom', 'user_alice');
  assert.equal(handoff.ownerId, 'user_alice');
  assert.equal(handoff.sourcePocketId, 'pkt_glass_04');
  assert.equal(handoff.targetChamber, 'darkroom');
  assert.equal(handoff.hasMedia, true);
  assert.equal(handoff.imageUrl, 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==');
  assert.deepEqual(handoff.anchorIds, ['anc_glass']);

  const textItem: PocketItem = {
    id: 'pkt_note_09',
    userId: 'user_alice',
    type: 'script',
    savedAt: 1700000001000,
    content: {
      prompt: 'Monograph voice note on negative space and restraint.',
    },
  };
  const textHandoff = buildPocketObjectHandoff(textItem, 'darkroom', 'user_alice');
  assert.equal(textHandoff.hasMedia, false);
  assert.equal(textHandoff.imageUrl, null);
});

test('isPocketHandoffValidForOwner enforces strict owner scoping across accounts', () => {
  const item: PocketItem = {
    id: 'pkt_owner_test',
    userId: 'user_alice',
    type: 'image',
    savedAt: 1700000002000,
    content: { imageUrl: 'https://example.com/plate.jpg', prompt: 'Private plate' },
  };
  const handoff = buildPocketObjectHandoff(item, 'taste_graph', 'user_alice');

  assert.equal(isPocketHandoffValidForOwner(handoff, 'user_alice'), true);
  assert.equal(isPocketHandoffValidForOwner(handoff, 'user_bob'), false);
  assert.equal(isPocketHandoffValidForOwner(handoff, 'ghost_user'), false);
  assert.equal(isPocketHandoffValidForOwner(handoff, ''), false);
  assert.equal(isPocketHandoffValidForOwner(null, 'user_alice'), false);
});

test('findMatchingTasteNodeForHandoff matches deterministically by linkedEntityId, anchorIds, title, and provenance', () => {
  const nodes: TasteNode[] = [
    {
      id: 'node_porcelain',
      label: 'Porcelain Quietude',
      source: 'user_stated',
      nodeType: 'approved_style',
      approvalState: 'approved',
      linkedEntityId: 'anc_porcelain',
    },
    {
      id: 'node_pocket_pkt_study',
      label: 'Frosted Glass Study',
      source: 'user_stated',
      nodeType: 'saved_asset',
      approvalState: 'proposed',
      linkedEntityId: 'pkt_study',
    },
  ];

  const exactMatchHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_study',
      userId: 'user_alice',
      type: 'image',
      savedAt: 1700000003000,
      content: { prompt: 'Unrelated title' },
    },
    'taste_graph',
    'user_alice'
  );
  assert.equal(findMatchingTasteNodeForHandoff(nodes, exactMatchHandoff)?.id, 'node_pocket_pkt_study');

  const anchorMatchHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_linked_anchor',
      userId: 'user_alice',
      type: 'image',
      savedAt: 1700000004000,
      anchorIds: ['anc_porcelain'],
      content: { prompt: 'Stone vessel' },
    },
    'taste_graph',
    'user_alice'
  );
  assert.equal(findMatchingTasteNodeForHandoff(nodes, anchorMatchHandoff)?.id, 'node_porcelain');

  const unmatchedHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_unmatched_99',
      userId: 'user_alice',
      type: 'image',
      savedAt: 1700000005000,
      content: { prompt: 'Brutalist concrete stairwell' },
    },
    'taste_graph',
    'user_alice'
  );
  assert.equal(findMatchingTasteNodeForHandoff(nodes, unmatchedHandoff), null);
});

test('inferTailorAxisForHandoff maps Pocket artifacts to real Tailor axis IDs cleanly', () => {
  const paletteHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_pal',
      userId: 'u1',
      type: 'palette',
      savedAt: 1,
      content: { prompt: 'Muted violet and travertine swatch' },
    },
    'tailor',
    'u1'
  );
  assert.equal(inferTailorAxisForHandoff(paletteHandoff).axisId, 'tailor-axis-02');

  const materialHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_mat',
      userId: 'u1',
      type: 'image',
      savedAt: 1,
      content: { imageUrl: 'https://example.com/glass.jpg', prompt: 'Frosted glass texture study' },
    },
    'tailor',
    'u1'
  );
  assert.equal(inferTailorAxisForHandoff(materialHandoff).axisId, 'tailor-axis-03');

  const scriptHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_scr',
      userId: 'u1',
      type: 'script',
      savedAt: 1,
      content: { prompt: 'Editorial voice manifesto' },
    },
    'tailor',
    'u1'
  );
  assert.equal(inferTailorAxisForHandoff(scriptHandoff).axisId, 'tailor-axis-05');

  const mirrorHandoff = buildPocketObjectHandoff(
    {
      id: 'pkt_mir',
      userId: 'u1',
      type: 'mirror_reading',
      savedAt: 1,
      content: { prompt: 'Threshold motif' },
    },
    'tailor',
    'u1'
  );
  assert.equal(inferTailorAxisForHandoff(mirrorHandoff).axisId, 'tailor-axis-06');
});

test('Pocket, ArchiveView, and App pass concrete PocketItem through owner-scoped handoffs', () => {
  const pocketSrc = readSource('src/components/Pocket.tsx');
  const archiveSrc = readSource('src/components/ArchiveView.tsx');
  const appSrc = readSource('src/App.tsx');

  assert.match(pocketSrc, /onDevelopInDarkroom\?: \(item\?: PocketItem\) => void/);
  assert.match(pocketSrc, /onInspectInTasteGraph\?: \(item\?: PocketItem\) => void/);
  assert.match(pocketSrc, /onCalibrateInTailor\?: \(item\?: PocketItem\) => void/);
  assert.match(pocketSrc, /onDevelopInDarkroom\(item\)/);
  assert.match(pocketSrc, /onInspectInTasteGraph\(item\)/);
  assert.match(pocketSrc, /onCalibrateInTailor\(item\)/);

  assert.match(archiveSrc, /onDevelopInDarkroom\?: \(item\?: PocketItem\) => void/);
  assert.match(archiveSrc, /onInspectInTasteGraph\?: \(item\?: PocketItem\) => void/);
  assert.match(archiveSrc, /onCalibrateInTailor\?: \(item\?: PocketItem\) => void/);

  assert.match(appSrc, /activePocketHandoff/);
  assert.match(appSrc, /setActivePocketHandoff\(null\);\s*\}, \[user\?\.uid\]\)/);
  assert.match(appSrc, /buildPocketObjectHandoff\(item, 'darkroom'/);
  assert.match(appSrc, /buildPocketObjectHandoff\(item, 'taste_graph'/);
  assert.match(appSrc, /buildPocketObjectHandoff\(item, 'tailor'/);
});

test('Receiving chambers honor truthfulness, owner scoping, and non-auto-approval contracts', () => {
  const darkroomSrc = readSource('src/components/DarkroomView.tsx');
  const graphSrc = readSource('src/components/TasteGraphChamber.tsx');
  const tailorSrc = readSource('src/components/TailorChamber.tsx');

  // Darkroom
  assert.match(darkroomSrc, /isPocketHandoffValidForOwner\(incomingPocketHandoff, uid\)/);
  assert.match(darkroomSrc, /data-testid="darkroom-pocket-handoff-banner"/);
  assert.match(darkroomSrc, /setSynthCatalystIsSample\(false\)/);
  assert.match(darkroomSrc, /No substitute artwork was invented/);
  assert.match(darkroomSrc, /Derived from Pocket record/);

  // Taste Graph
  assert.match(graphSrc, /isPocketHandoffValidForOwner\(incomingPocketHandoff, uid\)/);
  assert.match(graphSrc, /data-testid="taste-graph-pocket-handoff-banner"/);
  assert.match(graphSrc, /data-testid="taste-graph-anchor-handoff-btn"/);
  assert.match(graphSrc, /approvalState: 'proposed'/);
  assert.match(graphSrc, /graph has not been mutated automatically/i);

  // Tailor
  assert.match(tailorSrc, /isPocketHandoffValidForOwner\(incomingPocketHandoff, uid\)/);
  assert.match(tailorSrc, /data-testid="tailor-pocket-handoff-banner"/);
  assert.match(tailorSrc, /data-testid="tailor-stage-pocket-draft-btn"/);
  assert.match(tailorSrc, /approved Tailor calibration is untouched until you edit and explicitly approve/i);
  assert.match(tailorSrc, /handleStagePocketNoteToDraft[\s\S]*?setApprovalStatus\('draft'\)/);
});
