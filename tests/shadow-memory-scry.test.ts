import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudioBridgeFromShadowEntry,
  dismissShadowEntryId,
  getDismissedShadowIds,
  queryShadowMemory,
  restoreDismissedShadowIds,
} from '../src/utils/shadowMemoryEngine';
import { synthesizeDialecticalScryBundle } from '../src/utils/scryTelemetryAndVectors';
import { discoverWithScry } from '../src/services/geminiService';
import type {
  EditReport,
  LexicalRecord,
  PocketItem,
  ResearchFinding,
  WardrobeItem,
  WorktableDraft,
  ZineMetadata,
} from '../src/types';

// Minimal in-memory localStorage mock for Node test runner
const memStore = new Map<string, string>();
if (typeof (globalThis as any).localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
    setItem: (k: string, v: string) => memStore.set(k, String(v)),
    removeItem: (k: string) => memStore.delete(k),
    clear: () => memStore.clear(),
  };
}

const SAMPLE_SCRY: ResearchFinding[] = [
  {
    id: 'scry_glass_arcade',
    ownerId: 'u_test',
    createdAt: Date.now() - 50000,
    mode: 'Historical Lineage',
    query: 'cast iron glass arcades',
    title: 'Galerie Vivienne Cast-Iron Skylight',
    creatorOrEra: 'François-Jean Delannoy · 1823',
    category: 'Architecture',
    retrievedEvidence: 'Mosaic floor paving beneath glass-roofed wrought-iron arcade vaults in Paris.',
    modelInterpretation: 'Precursor to illuminated department store corridors.',
    whyItConnects: 'Links daylight filtration to commercial architecture.',
    sourceTitle: 'Paris Architectural Archive',
    approvalState: 'proposed',
  },
  {
    id: 'scry_botany_moss',
    ownerId: 'u_test',
    createdAt: Date.now() - 80000,
    mode: 'Direct Search',
    query: 'bryophyte wall moss',
    title: 'Kyoto Temple Moss Ecology',
    creatorOrEra: 'Saiho-ji · 14th Century',
    category: 'Botany',
    retrievedEvidence: 'Over 120 bryophyte species thriving in shaded stone microclimates.',
    modelInterpretation: 'Quiet biological patina across carved granite.',
    whyItConnects: 'Studies slow moisture absorption in porous stone.',
    sourceTitle: 'Botanical Monographs',
    approvalState: 'proposed',
  },
];

const SAMPLE_POCKET: PocketItem[] = [
  {
    id: 'pkt_mosaic',
    userId: 'u_test',
    type: 'image',
    savedAt: Date.now() - 20000,
    content: {
      prompt: 'Sunlit Parisian glass arcade floor with brass inlay strips',
      zineTitle: 'Arcade Light Fragment',
    },
  },
];

const SAMPLE_DRAFTS: WorktableDraft[] = [
  {
    id: 'draft_arcade',
    title: 'Notes on Wrought-Iron Skylights',
    input: 'Draft essay on cast iron glass arcades and morning reflections',
    tone: 'Editorial',
    mediaFiles: [],
    studioMediaItems: [],
    facadeFile: null,
    activeAnchorIds: [],
    selectedContinuumIds: [],
    createdAt: Date.now() - 10000,
    updatedAt: Date.now() - 10000,
  },
];

const SAMPLE_WARDROBE: WardrobeItem[] = [
  {
    id: 'w_brass_buckle',
    title: 'Brushed Brass Belt Buckle',
    category: 'Objects & Accessories',
    brandOrMaker: 'Foundry Studio',
    status: 'wishlist',
    imageUrl: '',
    materials: 'Solid unlacquered brass',
    silhouette: 'Squared frame',
    color: 'Brass',
    wearCount: 0,
    userCommentary: 'Reminds me of Parisian arcade hardware.',
    createdAt: '2026-10-01T00:00:00Z',
    updatedAt: '2026-10-01T00:00:00Z',
  },
];

const SAMPLE_EDITS: EditReport[] = [
  {
    id: 'edit_iron',
    ownerId: 'u_test',
    sourceSnapshotIds: [],
    title: 'Civic Glass & Brass Study',
    inquiryQuestion: 'How does unlacquered brass echo 19th-century arcade glasswork?',
    editorialThesis: 'Material dialogue between glass skylights and brass trim.',
    motifs: [],
    tensions: [],
    recommendations: [],
    productMentions: [],
    status: 'draft',
    visibility: 'private',
    version: 1,
    members: [],
    createdAt: '2026-10-02T00:00:00Z',
    updatedAt: '2026-10-02T00:00:00Z',
    relationships: [
      {
        id: 'rel_1',
        sourceItemId: 'w_brass_buckle',
        targetItemId: 'w_brass_buckle',
        relationshipType: 'material_rhyme',
        rationale: 'Unlacquered brass patina echoes 19th-century arcade railings.',
        approvalState: 'proposed',
      },
    ],
  },
];

const SAMPLE_LEXICON: LexicalRecord[] = [
  {
    id: 'lex_vitrine',
    term: 'Vitrine Stillness',
    partOfSpeech: 'noun phrase',
    adoptionState: 'encountered',
    externalDefinition: 'A glass display case for curated objects.',
    studioMeaning: 'Suspended quiet behind architectural glass.',
    sourceRefs: [],
    createdAt: Date.now() - 30000,
    updatedAt: Date.now() - 30000,
  },
];

const SAMPLE_ZINES: ZineMetadata[] = [
  {
    id: 'z_botany',
    userId: 'u_test',
    userHandle: '@tester',
    title: 'Shaded Stone & Bryophytes',
    tone: 'Editorial',
    timestamp: Date.now() - 90000,
    likes: 0,
    content: {
      title: 'Shaded Stone & Bryophytes',
      tombstone: {
        title: 'Shaded Stone & Bryophytes',
        temporal_range: '2026',
        materials: 'Granite & moss',
        source: 'Field archive',
        accession_note: 'Test fixture',
      },
      oracular_mirror: 'Quiet moisture across shaded granite.',
      expanded_reflection: 'Studies slow bryophyte colonization on carved stone.',
      seedPrompt: 'Kyoto moss gardens and granite moisture studies',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
    },
  },
];

test('queryShadowMemory aggregates all chambers, ranks relevant matches first, and supports dismiss/restore', () => {
  const result = queryShadowMemory(
    {
      scryFindings: SAMPLE_SCRY,
      pocketItems: SAMPLE_POCKET,
      drafts: SAMPLE_DRAFTS,
      wardrobeItems: SAMPLE_WARDROBE,
      edits: SAMPLE_EDITS,
      lexiconTerms: SAMPLE_LEXICON,
      zines: SAMPLE_ZINES,
    },
    { query: 'glass arcade brass' }
  );

  assert.equal(result.totalCorpusCount, 8);
  assert.ok(result.entries.length >= 3);
  // Top matches must be arcade/brass records, NOT unrelated Kyoto moss botany
  const topTitles = result.entries.slice(0, 3).map((e) => e.title);
  assert.ok(
    topTitles.some((t) => /Galerie Vivienne|Arcade Light|Wrought-Iron|Brass/i.test(t)),
    `Expected arcade/brass records at top, got: ${topTitles.join(', ')}`
  );
  assert.ok(result.entries[0].matchedTerms.length > 0);
  assert.match(result.entries[0].matchReason, /Matched/i);

  // Studio bridge produces valid typed Concordance reference for supported chambers
  const scryEntry = result.entries.find((e) => e.kind === 'scry_finding')!;
  const bridge = buildStudioBridgeFromShadowEntry(scryEntry);
  assert.equal(bridge.concordanceRef?.sourceType, 'scry_finding');
  assert.equal(bridge.concordanceRef?.sourceId, 'scry_glass_arcade');

  // Dismiss and restore persistence
  const dismissed = dismissShadowEntryId(scryEntry.id, 'u_test');
  assert.ok(dismissed.includes(scryEntry.id));
  assert.deepEqual(getDismissedShadowIds('u_test'), dismissed);
  const afterDismiss = queryShadowMemory(
    {
      scryFindings: SAMPLE_SCRY,
      pocketItems: SAMPLE_POCKET,
      dismissedIds: dismissed,
    },
    { query: 'glass arcade' }
  );
  assert.ok(!afterDismiss.entries.some((e) => e.id === scryEntry.id));
  restoreDismissedShadowIds('u_test');
  assert.equal(getDismissedShadowIds('u_test').length, 0);
});

test('synthesizeDialecticalScryBundle uses real Shadow Memory & Own Archive relevance instead of generic placeholders', () => {
  const shadowMatches = queryShadowMemory(
    {
      scryFindings: SAMPLE_SCRY,
      pocketItems: SAMPLE_POCKET,
      drafts: SAMPLE_DRAFTS,
      wardrobeItems: SAMPLE_WARDROBE,
    },
    { query: 'glass arcade' }
  ).entries;

  const shadowBundle = synthesizeDialecticalScryBundle({
    ownerId: 'u_test',
    query: 'glass arcade',
    mode: 'Shadow Memory',
    searchTarget: 'shadow_memory',
    shadowEntries: shadowMatches,
  });

  assert.ok(shadowBundle.findings.length >= 2);
  assert.ok(
    shadowBundle.findings.some((f) => f.title.includes('Galerie Vivienne')),
    'Shadow Memory Scry should return actual matching user Scry finding'
  );
  assert.ok(shadowBundle.directAnswer.includes('Shadow Memory Recall'));
  assert.ok(shadowBundle.keyTakeaways.length >= 2);
  assert.ok(shadowBundle.findings[0].relevanceSummary);

  const ownBundle = synthesizeDialecticalScryBundle({
    ownerId: 'u_test',
    query: 'Kyoto moss granite',
    mode: 'Direct Search',
    searchTarget: 'own_items',
    zines: SAMPLE_ZINES,
    pocket: SAMPLE_POCKET,
  });

  assert.ok(ownBundle.findings[0].title.includes('Shaded Stone & Bryophytes'));
  assert.ok(ownBundle.directAnswer.includes('personal library'));
  assert.ok(ownBundle.keyTakeaways.length >= 1);
});

test('discoverWithScry propagates directAnswer, keyTakeaways, groundedSources, and resultOrigin cleanly', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      directAnswer: 'Galerie Vivienne (1823) pioneered cast-iron skylight commercial arcades in Paris.',
      keyTakeaways: [
        'Glass-and-iron passages introduced controlled zenithal daylight to pedestrian interiors.',
        'Mosaic floor geometry guided visitor movement between vitrines.',
      ],
      findings: [
        {
          title: 'Galerie Vivienne',
          creatorOrEra: 'François-Jean Delannoy (1823)',
          category: 'Architecture',
          relevanceSummary: 'Direct 19th-century architectural precedent for glass-roofed arcades.',
          retrievedEvidence: 'Constructed in 1823 near the Palais-Royal with polychrome mosaics by Giandomenico Facchina.',
          modelInterpretation: 'Use overhead glass grid geometry as a compositional pacing device.',
          whyItConnects: 'Matches cast-iron glass skylight inquiry directly.',
          sourceTitle: 'Monuments Historiques',
          sourceUri: 'https://example.org/galerie-vivienne',
          grounded: true,
        },
      ],
      directives: [
        {
          numberCode: '01',
          title: 'Zenithal Light',
          category: 'Lighting',
          directiveQuote: 'Favor diffused overhead daylight over harsh lateral spotlights.',
        },
      ],
      groundedSources: [{ title: 'Monuments Historiques', uri: 'https://example.org/galerie-vivienne' }],
      resultOrigin: 'live_grounded',
    })
  );

  const res = await discoverWithScry({
    ownerId: 'u_test',
    query: 'Paris cast iron glass arcades',
    mode: 'Historical Lineage',
  });

  assert.equal(res.resultOrigin, 'live_grounded');
  assert.ok(res.directAnswer.includes('Galerie Vivienne'));
  assert.equal(res.keyTakeaways.length, 2);
  assert.equal(res.groundedSources.length, 1);
  assert.equal(res.findings[0].grounded, true);
  assert.ok(res.findings[0].relevanceSummary?.includes('architectural precedent'));
});
