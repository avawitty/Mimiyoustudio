import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTasteEvolutionTimeline } from '../src/utils/tasteEvolution';
import type { PatternEvidenceItem } from '../src/utils/aestheticPatternEngine';

const NOW = Date.parse('2026-12-14T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

test('buildTasteEvolutionTimeline separates earlier, recent, emerging, dormant, and personal vs project scopes', () => {
  const ownerId = 'owner_evo_1';
  const items: PatternEvidenceItem[] = [
    // Earlier approved personal preference (dormant — not active in last 30d)
    {
      id: 'old_stone',
      ownerId,
      kind: 'taste_node',
      label: 'Travertine plinths',
      text: 'Carved travertine limestone in measured negative space',
      approvalState: 'confirmed',
      scope: 'personal',
      createdAt: new Date(NOW - 75 * DAY).toISOString(),
    },
    // Recent project-only exploration (must stay tagged project, NOT overwrite personal taste)
    {
      id: 'recent_chrome',
      ownerId,
      kind: 'pocket',
      label: 'Clinical chrome study',
      text: 'Reflective chrome surfaces in clinical interiors',
      projectId: 'proj_active',
      approvalState: 'approved',
      scope: 'project',
      createdAt: new Date(NOW - 4 * DAY).toISOString(),
    },
    // Demo sample must never enter evolution timeline
    {
      id: 'demo_ignore',
      ownerId,
      kind: 'pocket',
      label: 'Demo Baroque',
      text: 'Playful ornate baroque collage',
      isDemoSample: true,
      createdAt: new Date(NOW - 2 * DAY).toISOString(),
    },
  ];

  const timeline = buildTasteEvolutionTimeline({
    ownerId,
    items,
    activeProjectId: 'proj_active',
    nowMs: NOW,
  });

  assert.equal(timeline.hasSufficientHistory, true);
  assert.ok(timeline.earlier.some((e) => e.canonicalKey === 'travertine_stone'));
  assert.ok(timeline.dormantInterests.some((d) => d.canonicalKey === 'travertine_stone'));
  assert.ok(timeline.longTermApproved.every((a) => a.scope === 'personal'));

  const recentChrome = timeline.recently.find((r) => r.canonicalKey === 'reflective_metal_glass');
  assert.ok(recentChrome);
  assert.equal(recentChrome?.scope, 'project', 'Recent project exploration must stay scoped to project');
  assert.ok(timeline.emerging.some((e) => e.canonicalKey === 'reflective_metal_glass'));
  assert.ok(
    !timeline.recently.some((r) => r.canonicalKey === 'playful_maximal'),
    'Demo sample must never enter evolution timeline'
  );
});
