import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_ZINES } from './zineLogic';
import {
  getLocalWorktableDrafts,
  saveWorktableDraft,
  deleteWorktableDraft,
  getWorktableDraftById,
  resolvePublishedZineBySlugOrToken,
  LOCAL_WORKTABLE_DRAFTS_KEY,
} from '../services/localArchive';
import { WorktableDraft } from '../types';

// Mock localStorage for node environment if not present
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  } as unknown as Storage;
}

test('Requirement 3: Retains at most 3 baseline example zines as optional templates', () => {
  assert.ok(SEED_ZINES.length <= 3, `Expected at most 3 seed zines, got ${SEED_ZINES.length}`);
  assert.ok(SEED_ZINES.length > 0, 'Baseline seed zines should exist for optional onboarding');
  
  // Verify their titles and keys
  const titles = SEED_ZINES.map((z) => z.title);
  assert.ok(titles.includes('The Velvet Gag'));
  assert.ok(titles.includes('The Taxonomy of Static'));
  assert.ok(titles.includes('Archive 01: The Confessional'));
});

test('Requirement 4 & 5: resolvePublishedZineBySlugOrToken does not silently fallback to seed zine on unknown slug', () => {
  const result = resolvePublishedZineBySlugOrToken('non-existent-unknown-slug-xyz-999');
  assert.equal(
    result,
    null,
    'Resolving an unknown slug must return null, not auto-select sample zine 0'
  );
});

test('Requirement 6: Worktable draft storage supports intentional save, retrieval, and deletion', () => {
  const uid = 'test_curator_01';
  localStorage.removeItem(LOCAL_WORKTABLE_DRAFTS_KEY);

  // Initial drafts should be empty
  const initialDrafts = getLocalWorktableDrafts(uid);
  assert.deepEqual(initialDrafts, [], 'New user session must start with 0 drafts');

  const draft: WorktableDraft = {
    id: 'draft_unit_test_101',
    ownerId: uid,
    title: 'Objects of Desire v1',
    input: 'Exploring tactile calfskin and quiet brutalism.',
    tone: 'Chic',
    activeAnchorIds: ['anchor_123'],
    selectedContinuumIds: [],
    mediaFiles: [],
    studioMediaItems: [],
    facadeFile: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  // Save draft
  const savedList = saveWorktableDraft(draft);
  assert.equal(savedList.length, 1);
  assert.equal(savedList[0].id, 'draft_unit_test_101');
  assert.equal(savedList[0].title, 'Objects of Desire v1');

  // Retrieve by ID
  const retrieved = getWorktableDraftById('draft_unit_test_101', uid);
  assert.ok(retrieved !== null);
  assert.equal(retrieved?.input, 'Exploring tactile calfskin and quiet brutalism.');
  assert.deepEqual(retrieved?.activeAnchorIds, ['anchor_123']);

  // Verify another user cannot access this draft (user isolation)
  const otherUserDrafts = getLocalWorktableDrafts('different_user_02');
  assert.equal(otherUserDrafts.length, 0, 'Drafts must be scoped to the owner');

  // Delete draft
  const afterDelete = deleteWorktableDraft('draft_unit_test_101', uid);
  assert.equal(afterDelete.length, 0);
  assert.equal(getWorktableDraftById('draft_unit_test_101', uid), null);
});
