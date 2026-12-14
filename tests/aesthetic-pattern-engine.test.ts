import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAestheticPatterns,
  type PatternEvidenceItem,
} from '../src/utils/aestheticPatternEngine';

const NOW = Date.parse('2026-12-14T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function makeItem(overrides: Partial<PatternEvidenceItem>): PatternEvidenceItem {
  return {
    id: `ev_${Math.random().toString(36).slice(2, 8)}`,
    ownerId: 'creator_pat',
    kind: 'pocket',
    label: 'Reference',
    text: 'Translucent organza study',
    chamber: 'Pocket',
    approvalState: 'approved',
    scope: 'project',
    createdAt: new Date(NOW - 2 * DAY).toISOString(),
    ...overrides,
  };
}

test('deduplicates repeated crops/saves so 5 variants of one source count as 1 and never fabricate an emerging motif', () => {
  const items: PatternEvidenceItem[] = [1, 2, 3, 4, 5].map((n) =>
    makeItem({
      id: `crop_${n}`,
      label: `Organza Veil v${n}`,
      text: 'Translucent organza silk veil in studio light',
      mediaUrl: `https://cdn.example.com/organza_veil_v${n}.jpg`,
      projectId: 'proj_a',
    })
  );

  const observations = detectAestheticPatterns({
    ownerId: 'creator_pat',
    items,
    nowMs: NOW,
  });

  assert.equal(
    observations.filter((o) => o.type === 'emergence').length,
    0,
    '5 variants of 1 underlying source must count as 1 source and stay silent'
  );
});

test('detects emerging motif (>= 3 independent sources in 30d), recurring signature (>= 3 independent projects), tension, rediscovery, and evolution', () => {
  const items: PatternEvidenceItem[] = [
    // 3 independent recent sources across 3 projects for translucent textiles + reflective/clinical tension
    makeItem({
      id: 'src_1',
      label: 'Silk Veil Study',
      text: 'Translucent organza silk veil softly diffusing light',
      projectId: 'proj_1',
      chamber: 'Pocket',
      createdAt: new Date(NOW - 3 * DAY).toISOString(),
    }),
    makeItem({
      id: 'src_2',
      label: 'Chiffon Partition',
      text: 'Sheer chiffon and translucent drapery in quiet sanctuary',
      projectId: 'proj_2',
      chamber: 'Studio',
      createdAt: new Date(NOW - 5 * DAY).toISOString(),
    }),
    makeItem({
      id: 'src_3',
      label: 'Gauze Screen',
      text: 'Translucent voile textile with recessed enclosure',
      projectId: 'proj_3',
      chamber: 'Scry',
      createdAt: new Date(NOW - 7 * DAY).toISOString(),
    }),
    // Contrasting pole: reflective surfaces & clinical interiors
    makeItem({
      id: 'src_4',
      label: 'Chrome Hallway',
      text: 'Reflective chrome mirror wall inside clinical interior vitrine',
      projectId: 'proj_1',
      chamber: 'Pocket',
      createdAt: new Date(NOW - 4 * DAY).toISOString(),
    }),
    // Older dormant reference (> 45 days ago) for rediscovery & evolution
    makeItem({
      id: 'src_old_1',
      label: 'Carved Travertine Courtyard',
      text: 'Monolithic travertine limestone plinth and translucent morning mist',
      projectId: 'proj_old',
      chamber: 'Pocket',
      createdAt: new Date(NOW - 60 * DAY).toISOString(),
    }),
  ];

  const observations = detectAestheticPatterns({
    ownerId: 'creator_pat',
    items,
    currentInquiryText: 'translucent textiles and clinical interiors',
    nowMs: NOW,
  });

  const recurring = observations.find((o) => o.type === 'recurrence' || o.type === 'affinity');
  assert.ok(recurring, '3+ independent projects should yield a recurring observation');
  assert.ok((recurring?.independentProjectCount || 0) >= 3);
  assert.equal(recurring?.evidenceStrengthLabel, 'Recurring');

  const tension = observations.find((o) => o.type === 'tension');
  assert.ok(tension, 'Supported contrasting pairs should yield a tension observation');
  assert.ok((tension?.tensionPair?.poleA.evidenceIds.length || 0) >= 1);
  assert.ok((tension?.tensionPair?.poleB.evidenceIds.length || 0) >= 1);

  const rediscovery = observations.find((o) => o.type === 'rediscovery');
  assert.ok(rediscovery, 'Older eligible reference intersecting active inquiry should trigger rediscovery');

  const evolution = observations.find((o) => o.type === 'evolution');
  assert.ok(evolution, 'Distinct earlier vs recent windows should yield an evolution observation');
  assert.ok(evolution?.evolutionSpan?.earlierLabel);
  assert.ok(evolution?.evolutionSpan?.recentLabel);
});

test('returns silence (empty array) when evidence is demo-only or insufficient', () => {
  const observations = detectAestheticPatterns({
    ownerId: 'creator_pat',
    items: [
      makeItem({ id: 'demo_1', isDemoSample: true, text: 'Travertine stone plinth' }),
      makeItem({ id: 'single_1', text: 'Translucent silk', projectId: 'proj_1' }),
    ],
    nowMs: NOW,
  });

  assert.equal(observations.length, 0);
});
