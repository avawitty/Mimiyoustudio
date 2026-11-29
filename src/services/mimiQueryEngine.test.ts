import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQueryableSwatchCatalog,
  classifyHexToFamily,
  compileMimiQuery,
  executeMimiQuery,
  buildStudioRoutePayloadFromQueryItems,
} from './mimiQueryEngine';
import { computeReadableOnAccent } from '../design-system/theme/ThemeProvider';
import { savePocketItemLocally } from './localArchive';

// Minimal browser storage polyfills for node:test
if (typeof (globalThis as any).window === 'undefined') {
  (globalThis as any).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}
if (typeof (globalThis as any).CustomEvent === 'undefined') {
  (globalThis as any).CustomEvent = class CustomEvent {
    type: string;
    detail: any;
    constructor(type: string, params: any = {}) {
      this.type = type;
      this.detail = params.detail;
    }
  };
}

const mockStore = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => mockStore.get(key) ?? null,
  setItem: (key: string, val: string) => mockStore.set(key, String(val)),
  removeItem: (key: string) => mockStore.delete(key),
  clear: () => mockStore.clear(),
};

test('compileMimiQuery parses structured JSON swatch action and requires confirmation', () => {
  const { compiled, blockedSources } = compileMimiQuery(
    JSON.stringify({
      query: 'swatch_0042',
      action: 'apply_to_theme',
      target: 'accent',
    }),
    {
      permissions: {
        ownerId: 'u_test',
        allowedSources: ['tailor', 'pocket'],
        includePrivate: true,
        allowMutation: true,
      },
    }
  );

  assert.equal(compiled.query, 'swatch_0042');
  assert.equal(compiled.queryType, 'action');
  assert.deepEqual(compiled.reference_ids, ['swatch_0042']);
  assert.equal(compiled.action?.type, 'apply_to_theme');
  assert.equal(compiled.action?.requiresConfirmation, true);
  assert.equal(blockedSources.length, 0);
});

test('Concordance authorization strictly blocks queries from reaching unselected chambers', () => {
  const { compiled, blockedSources } = compileMimiQuery(
    JSON.stringify({
      query: 'travertine',
      sources: ['pocket', 'wardrobe', 'tailor'],
    }),
    {
      permissions: {
        ownerId: 'u_test',
        allowedSources: ['pocket'],
        includePrivate: true,
        allowMutation: false,
      },
    }
  );

  assert.deepEqual(compiled.sources, ['pocket']);
  assert.deepEqual(blockedSources, ['wardrobe', 'tailor']);
  assert.equal(compiled.permissions.allowMutation, false);
});

test('Addressable swatch catalog resolves Infrared (#8F263D) by ID, name, and red family', () => {
  mockStore.clear();
  const catalog = buildQueryableSwatchCatalog('u_test', ['#A3472A']);
  const infrared = catalog.find((s) => s.id === 'swatch_0042');
  assert.ok(infrared, 'Expected swatch_0042 Infrared in catalog');
  assert.equal(infrared.hex, '#8F263D');
  assert.equal(infrared.family, 'red');
  assert.equal(classifyHexToFamily('#8F263D'), 'red');
  assert.equal(computeReadableOnAccent('#8F263D'), '#FFFFFF');
  assert.equal(computeReadableOnAccent('#DDD5C7'), '#141413');

  const res = executeMimiQuery('swatch_0042', {
    uid: 'u_test',
    permissions: {
      ownerId: 'u_test',
      allowedSources: ['tailor'],
      includePrivate: true,
      allowMutation: true,
    },
  });
  assert.ok(res.swatches.some((s) => s.id === 'swatch_0042'));
});

test('Pocket & Wardrobe cross-chamber retrieval respects owner scope and builds Studio route payload', () => {
  mockStore.clear();
  const uid = 'u_cross';

  savePocketItemLocally(
    {
      id: 'pocket_travertine_1',
      userId: uid,
      type: 'zine_card',
      savedAt: Date.now(),
      content: {
        zineTitle: 'Travertine Plinth Study',
        prompt: 'Sculptural mineral interior with warm limestone grain',
        tags: ['travertine', 'mineral'],
      },
    },
    uid
  );

  localStorage.setItem(
    `mimi_collection_v1_${encodeURIComponent(uid)}_wardrobe`,
    JSON.stringify([
      {
        id: 'ward_linen_coat',
        title: 'Raw Linen Travertine Trench',
        category: 'Outerwear',
        brandOrMaker: 'Atelier Studio',
        status: 'owned',
        imageUrl: '',
        materials: 'raw linen textile',
        silhouette: 'Architectural longline',
        color: 'travertine stone',
        wearCount: 3,
        aestheticTags: ['mineral', 'linen', 'travertine'],
        visibility: 'private',
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ])
  );

  const result = executeMimiQuery('travertine', {
    uid,
    permissions: {
      ownerId: uid,
      allowedSources: ['pocket', 'wardrobe', 'tailor'],
      includePrivate: true,
      allowMutation: true,
    },
  });

  assert.ok(result.items.some((i) => i.sourceChamber === 'pocket' && i.canonicalId === 'pocket_travertine_1'));
  assert.ok(result.items.some((i) => i.sourceChamber === 'wardrobe' && i.canonicalId === 'ward_linen_coat'));

  const routable = result.items.filter((i) => i.kind !== 'swatch');
  const routePayload = buildStudioRoutePayloadFromQueryItems(uid, routable, 'travertine');
  assert.equal(routePayload.bindings.length, routable.length);
  assert.equal(routePayload.universalRefs.length, routable.length);
  assert.ok(routePayload.universalRefs.some((r) => r.sourceType === 'wardrobe_item'));

  // When includePrivate is false, private Wardrobe piece must NOT be returned
  const publicOnly = executeMimiQuery('travertine', {
    uid,
    permissions: {
      ownerId: uid,
      allowedSources: ['pocket', 'wardrobe'],
      includePrivate: false,
      allowMutation: false,
    },
  });
  assert.equal(publicOnly.items.length, 0);
});
