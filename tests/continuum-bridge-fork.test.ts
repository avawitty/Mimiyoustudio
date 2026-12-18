import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { ZineMetadata } from '../src/types';
import {
  buildContinuumBridgePromptBlock,
  buildPendingContinuumBridgeFromZine,
  compileContinuumBridgeLineage,
  formatBridgedVersionLabel,
  resolveZineContinuumBridge,
} from '../src/utils/continuumBridge';
import { prepareZineSave } from '../src/utils/zinePersistence';
import { buildZineExecutiveSummary } from '../src/utils/zineExecutiveSummary';

function makeZine(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  return {
    id: overrides.id || 'zine_velvet_01',
    userId: 'u_ava',
    userHandle: 'ava',
    title: overrides.title || 'Velvet Gag',
    subtitle: 'Applause and Restraint',
    tone: 'Chic',
    timestamp: 1765843200000,
    likes: 0,
    content: {
      title: overrides.title || 'Velvet Gag',
      oracular_mirror: 'Do you hear that? The applause?',
      structuralConclusion: 'Hold the pause longer than the room expects.',
      provocation: 'What survives when the curtain never rises?',
      pages: [
        {
          pageNumber: 1,
          layoutType: 'editorial',
          headline: 'Curtain Weight',
          bodyCopy: 'Heavy wool absorbs the echo before a line is spoken.',
          imagePrompt: 'velvet curtain',
        },
      ],
      ...(overrides.content || {}),
    } as any,
    ...overrides,
  };
}

test('Staging a zine into Continuum before continuing preserves parent provenance and allows adding extra Continuum zines', () => {
  const parentZine = makeZine({ id: 'zine_parent_01', title: 'Velvet Gag' });
  const extraContinuumZine = makeZine({ id: 'zine_extra_02', title: 'Travertine Silence' });

  const staged = buildPendingContinuumBridgeFromZine(parentZine, {
    kind: 'bridged_fork',
    bridgeNote: 'Counter-reading in winter light',
  });

  assert.equal(staged.parent.zineId, 'zine_parent_01');
  assert.equal(staged.parent.title, 'Velvet Gag');
  assert.equal(staged.parentGeneration, 0);
  assert.ok(staged.suggestedPrompt.length > 10);

  // User adds a second zine to the Continuum in Studio before composing
  const compiled = compileContinuumBridgeLineage({
    stagedBridge: staged,
    linkedZines: [parentZine, extraContinuumZine],
    bridgeNote: 'Counter-reading in winter light',
  });

  assert.ok(compiled);
  assert.equal(compiled!.kind, 'bridged_fork');
  assert.equal(compiled!.parentZineId, 'zine_parent_01');
  assert.equal(compiled!.parentTitle, 'Velvet Gag');
  assert.equal(compiled!.generation, 1);
  assert.equal(compiled!.bridgedZines.length, 2);
  assert.equal(compiled!.bridgedZines[1].title, 'Travertine Silence');
  assert.equal(compiled!.bridgeNote, 'Counter-reading in winter light');
  assert.equal(formatBridgedVersionLabel(compiled!), 'Bridged Fork');

  const promptBlock = buildContinuumBridgePromptBlock(compiled!);
  assert.match(promptBlock, /BRIDGED FORK EDITION/);
  assert.match(promptBlock, /Velvet Gag/);
  assert.match(promptBlock, /Travertine Silence/);
  assert.match(promptBlock, /Counter-reading in winter light/);
});

test('Persisting a bridged zine denotes it as a Bridged Version across saves, Gen-2 forks, and Executive Summary', () => {
  const gen1Parent = makeZine({ id: 'zine_root', title: 'Velvet Gag' });
  const gen1Lineage = compileContinuumBridgeLineage({
    stagedBridge: buildPendingContinuumBridgeFromZine(gen1Parent, { kind: 'bridged_fork' }),
    linkedZines: [gen1Parent],
  })!;

  const savedGen1 = prepareZineSave(
    'u_ava',
    'ava',
    undefined,
    {
      ...gen1Parent.content,
      title: 'Velvet Gag II: After the Curtain',
    },
    'Chic',
    undefined,
    true,
    {
      continuumBridge: gen1Lineage,
      parentZineId: gen1Lineage.parentZineId,
      edition: 'continuum',
    }
  );

  assert.equal(savedGen1.parentZineId, 'zine_root');
  assert.equal(savedGen1.edition, 'continuum');
  assert.equal(savedGen1.branchLabel, 'Bridged from Velvet Gag');
  assert.equal(savedGen1.continuumBridge?.parentTitle, 'Velvet Gag');
  assert.equal(savedGen1.content.continuumBridge?.parentTitle, 'Velvet Gag');

  // Executive summary includes Bridged Version lineage
  const summary = buildZineExecutiveSummary(savedGen1);
  assert.ok(summary.continuumBridge);
  assert.match(summary.bridgedFromLine || '', /Bridged Fork · From "Velvet Gag"/);
  assert.match(summary.plainTextBrief, /Lineage: Bridged Fork · From "Velvet Gag"/);

  // Forking a bridged version increments generation to Gen 2
  const gen2Staged = buildPendingContinuumBridgeFromZine(savedGen1, { kind: 'bridged_fork' });
  assert.equal(gen2Staged.parentGeneration, 1);
  const gen2Lineage = compileContinuumBridgeLineage({
    stagedBridge: gen2Staged,
    linkedZines: [savedGen1],
  })!;
  assert.equal(gen2Lineage.generation, 2);
  assert.equal(formatBridgedVersionLabel(gen2Lineage), 'Bridged Fork · Gen 2');
  assert.equal(resolveZineContinuumBridge(savedGen1)?.parentZineId, 'zine_root');
});

test('Studio, Zine Workspace, Shared Reader, Continuum Drawer, and Proscenium wire the end-to-end Bridged Continuum workflow', () => {
  const read = (rel: string) => fs.readFileSync(path.resolve(rel), 'utf8');

  const studio = read('src/components/InputStudio.tsx');
  const display = read('src/components/AnalysisDisplay.tsx');
  const reader = read('src/components/PublishedZineReader.tsx');
  const continuum = read('src/components/ContinuumDrawer.tsx');
  const proscenium = read('src/components/ProsceniumView.tsx');

  assert.match(studio, /data-testid="studio-continuum-bridge-banner"/);
  assert.match(studio, /data-testid="studio-bridge-add-continuum-btn"/);
  assert.match(studio, /buildContinuumBridgePromptBlock/);
  assert.match(display, /data-testid="zine-bridge-continuum-btn"/);
  assert.match(display, /<BridgedVersionBadge/);
  assert.match(reader, /data-testid="reader-bridge-continuum-btn"/);
  assert.match(reader, /<BridgedVersionBadge/);
  assert.match(continuum, /<BridgedVersionBadge/);
  assert.match(proscenium, /stagePendingContinuumBridge/);
});
