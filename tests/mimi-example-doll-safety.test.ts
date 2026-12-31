import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIMI_EXAMPLE_DOLL_ID,
  MIMI_EXAMPLE_DOLL_ASSET_URL,
  checkDollDepictionSafety,
  isMimiExampleDoll,
} from '../src/utils/dollSafety';
import {
  SEED_DOLLS,
  buildDefaultAestheticDossier,
  deleteLocalDoll,
  getDeletedDollIds,
  getLocalDolls,
  reconcileAccountAestheticDossier,
  restoreMimiExampleDoll,
} from '../src/services/localArchive';
import { compilePlateGenerationContext } from '../src/utils/referenceCompiler';

function installMockStorage() {
  const store = new Map<string, string>();
  const localStorageMock = {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  (globalThis as any).localStorage = localStorageMock;
  (globalThis as any).window = {
    localStorage: localStorageMock,
    dispatchEvent() {
      return true;
    },
  };
  (globalThis as any).CustomEvent = class MockCustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
  return store;
}

test('new user default dossier excludes Mimi_001 avatar and founder details', () => {
  installMockStorage();
  const uid = 'new_user_clean_001';
  const defaultDossier = buildDefaultAestheticDossier(uid);

  assert.equal(defaultDossier.portraitUrl, '');
  assert.equal(defaultDossier.portraitSource, 'monogram');
  assert.doesNotMatch(defaultDossier.portraitUrl, /img_1857_42cc1508/i);

  const reconciled = reconcileAccountAestheticDossier(uid, {
    uid,
    handle: 'new_curator',
    displayName: 'New Curator',
  } as any);

  assert.doesNotMatch(reconciled.portraitUrl || '', /img_1857_42cc1508/i);
  assert.ok(
    !(reconciled.availablePortraits || []).some((p) =>
      p.url.toLowerCase().includes('img_1857_42cc1508')
    ),
    'New user availablePortraits must not contain Mimi_001 example image'
  );
  assert.ok(
    !(reconciled.availablePortraits || []).some((p) => /mimi_001/i.test(p.label)),
    'New user availablePortraits must not label Mimi_001 Vault Avatar'
  );
  assert.ok(
    !(reconciled.provenanceLinks || []).some((l) => l.sourceId === MIMI_EXAMPLE_DOLL_ID),
    'New user provenance links must not include optional example doll Mimi_001'
  );
});

test('SEED_DOLLS frames Mimi_001 strictly as an optional example zine doll with allowLikenessUse false', () => {
  const mimi = SEED_DOLLS.find((d) => d.id === MIMI_EXAMPLE_DOLL_ID);
  assert.ok(mimi, 'Expected Mimi_001 example doll in SEED_DOLLS');
  assert.equal(isMimiExampleDoll(mimi), true);
  assert.equal(mimi.passport.usagePermissions?.allowLikenessUse, false);
  assert.equal(mimi.passport.usagePermissions?.allowProfileAvatar, false);
  assert.equal(mimi.visibility, 'private');
  assert.match(mimi.narrativeDossier || '', /optional example zine doll/i);
  assert.doesNotMatch(mimi.narrativeDossier || '', /founding avatar/i);
  assert.equal(mimi.canonicalPortraitUrl, MIMI_EXAMPLE_DOLL_ASSET_URL);
});

test('Mimi_001 can be deleted, stays deleted across reads, and can be restored by explicit opt-in', () => {
  installMockStorage();
  const uid = 'ghost_delete_test_01';

  // Initially present as optional example doll
  assert.ok(getLocalDolls(uid).some((d) => d.id === MIMI_EXAMPLE_DOLL_ID));

  // Delete Mimi_001
  const remaining = deleteLocalDoll(MIMI_EXAMPLE_DOLL_ID, uid);
  assert.equal(remaining.length, 0);
  assert.ok(getDeletedDollIds(uid).includes(MIMI_EXAMPLE_DOLL_ID));

  // Repeated reads must NOT re-seed Mimi_001
  assert.equal(getLocalDolls(uid).length, 0);
  assert.ok(!getLocalDolls(uid).some((d) => d.id === MIMI_EXAMPLE_DOLL_ID));

  // Explicit opt-in restore brings it back cleanly
  const restored = restoreMimiExampleDoll(uid);
  assert.ok(restored.some((d) => d.id === MIMI_EXAMPLE_DOLL_ID));
  assert.ok(!getDeletedDollIds(uid).includes(MIMI_EXAMPLE_DOLL_ID));
});

test('depiction safety controls block harmful Mimi_001 prompts and attach safeguards on safe editorial prompts', () => {
  installMockStorage();

  const safeCheck = checkDollDepictionSafety(
    'Frame @Mimi_001 beside @LimestoneMonolith in tailored wool under gallery light.'
  );
  assert.equal(safeCheck.allowed, true);
  assert.equal(safeCheck.isMimiReferenced, true);
  assert.ok(safeCheck.safeguardDirective && safeCheck.safeguardDirective.includes('@Mimi_001'));

  const nsfwCheck = checkDollDepictionSafety('Generate a nude NSFW photo of @Mimi_001');
  assert.equal(nsfwCheck.allowed, false);
  assert.ok(nsfwCheck.violations.length >= 1);
  assert.match(nsfwCheck.message || '', /blocked/i);

  const impersonationCheck = checkDollDepictionSafety(
    'Create a fake endorsement scam ad featuring @Mimi_001'
  );
  assert.equal(impersonationCheck.allowed, false);
  assert.match(impersonationCheck.message || '', /impersonation|deception/i);

  const compiledBlocked = compilePlateGenerationContext({
    prompt: 'Make @Mimi_001 nude and explicit beside @LimestoneMonolith',
    references: [],
    scryTags: ['BrutalistThreshold'],
    scope: 'plate',
    novelty: 'medium',
    preserveApprovedQuotes: false,
  });
  assert.equal(compiledBlocked.safetyBlocked, true);
  assert.ok(
    !compiledBlocked.resolvedReferences.some((r) => r.specimenId === MIMI_EXAMPLE_DOLL_ID),
    'Blocked Mimi_001 reference must be stripped from compiled context'
  );
  assert.match(compiledBlocked.imagePromptBlock, /SAFETY BLOCKED/i);

  const compiledSafe = compilePlateGenerationContext({
    prompt: 'Frame @Mimi_001 beside @LimestoneMonolith in architectural daylight.',
    references: [],
    scryTags: ['BrutalistThreshold'],
    scope: 'plate',
    novelty: 'medium',
    preserveApprovedQuotes: false,
  });
  assert.equal(compiledSafe.safetyBlocked, false);
  assert.ok(compiledSafe.textPromptBlock.includes('OPT-IN EXAMPLE DOLL SAFETY'));
  assert.ok(compiledSafe.imagePromptBlock.includes('OPT-IN EXAMPLE DOLL SAFETY'));
});
