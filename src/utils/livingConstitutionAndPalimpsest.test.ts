import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBlankAccountIssueInitiation,
  enforceReferenceAuthorizationInvariant,
  getOriginalDirectiveVersion,
  createImmutableDirectiveProvenance,
  bindImmutableDirectiveToPlates,
  toRomanEdition,
  loadPersistedEdictPalimpsest,
  savePersistedEdictPalimpsest,
  EdictDirectiveVersion,
} from './livingConstitutionAndPalimpsest';
import { ReferenceBinding, ZinePage } from '../types';

test('§1.1 Living Constitution: Blank personal account can initiate an issue without seeded specimens or inferred taste', () => {
  const result = validateBlankAccountIssueInitiation({
    promptText: 'A quiet study of travertine geometry at dawn.',
    userProfile: null,
    attachedSpecimensCount: 0,
    activeAnchorsCount: 0,
    rawModeActive: false,
  });

  assert.equal(result.canInitiate, true);
  assert.equal(result.constitutionalRef, '§1.1');
  assert.equal(result.isBlankAccount, true);
  assert.equal(result.injectedPersonalSpecimensCount, 0);
  assert.equal(result.inferredTasteApplied, false);
  assert.equal(result.resolvedHandle, 'subject_01');
  assert.equal(result.normalizedPrompt, 'A quiet study of travertine geometry at dawn.');
});

test('§1.1 Living Constitution: Empty prompt is rejected with explicit validation error rather than silent fallback', () => {
  const result = validateBlankAccountIssueInitiation({
    promptText: '   ',
    userProfile: null,
  });

  assert.equal(result.canInitiate, false);
  assert.ok(result.validationError);
});

test('§1.2 Living Constitution: Unselected Pocket library references cannot enter the generation request', () => {
  const availablePocketLibrary = [
    { id: 'pocket_1', title: 'Brutalist Concrete Study' },
    { id: 'pocket_2', title: 'Unselected Private Note' },
    { id: 'pocket_3', title: 'Unselected Wardrobe Coat' },
  ];

  const explicitlyBoundReferences: ReferenceBinding[] = [
    {
      id: 'bind_1',
      sourceObjectId: 'pocket_1',
      sourceType: 'specimen',
      objectName: 'Brutalist Concrete Study',
      roles: ['aesthetic'],
      scope: 'zine',
      influenceStrength: 75,
      userInstruction: 'Use travertine texture only',
    },
  ];

  // Case A: 3 items in Pocket, only 1 explicitly bound -> other 2 are quarantined and excluded
  const resultA = enforceReferenceAuthorizationInvariant({
    availableLibraryItems: availablePocketLibrary,
    explicitlyBoundReferences,
  });

  assert.equal(resultA.constitutionalRef, '§1.2');
  assert.equal(resultA.availableCount, 3);
  assert.equal(resultA.authorizedCount, 1);
  assert.equal(resultA.authorizedBindings[0].sourceObjectId, 'pocket_1');
  assert.deepEqual(resultA.quarantinedUnselectedIds, ['pocket_2', 'pocket_3']);

  // Case B: 3 items in Pocket, 0 explicitly bound -> 0 items enter generation request
  const resultB = enforceReferenceAuthorizationInvariant({
    availableLibraryItems: availablePocketLibrary,
    explicitlyBoundReferences: [],
  });

  assert.equal(resultB.authorizedCount, 0);
  assert.deepEqual(resultB.authorizedBindings, []);
  assert.equal(resultB.quarantinedUnselectedIds.length, 3);

  // Case C: Explicit exclusion wins over bound reference
  const resultC = enforceReferenceAuthorizationInvariant({
    availableLibraryItems: availablePocketLibrary,
    explicitlyBoundReferences,
    explicitlyExcludedIds: ['pocket_1'],
  });

  assert.equal(resultC.authorizedCount, 0);
  assert.deepEqual(resultC.authorizedBindings, []);
});

test('§2.1 The Palimpsest: Attaching directiveVersionId to a Studio plate remains immutable when Edict is later revised or restored', () => {
  const fixedDate = new Date('2026-11-09T12:00:00Z');
  const originalEdict = getOriginalDirectiveVersion(fixedDate);
  assert.equal(originalEdict.version, '1.0');
  assert.equal(originalEdict.editionRoman, 'I');

  // Creator revises the Edict to Edition II (v1.1)
  const revisedEdict: EdictDirectiveVersion = {
    id: 'edict_rev_1',
    version: '1.1',
    revisionNumber: 1,
    editionRoman: toRomanEdition(2),
    index: (originalEdict.index + 1) % 6,
    decree: 'Seek sharp edges and unhurried light in every frame.',
    directive: 'Monolithic Contrast · High-Tension Form',
    note: 'Revised note',
    timestamp: fixedDate.getTime() + 5000,
    source: 'edited',
  };

  assert.equal(revisedEdict.editionRoman, 'II');

  const rawPages: ZinePage[] = [
    {
      pageNumber: 1,
      layoutType: 'editorial-spread',
      headline: 'Act I: Cold Travertine',
      bodyCopy: 'Initial plate composition under Edition II.',
      imagePrompt: 'Architectural concrete and travertine shadow',
    },
  ];

  // Bind revised Edict (Edition II, v1.1) to generated Studio plate
  const boundPlates = bindImmutableDirectiveToPlates(
    rawPages,
    revisedEdict,
    originalEdict,
    fixedDate.getTime() + 6000
  );

  assert.equal(boundPlates[0].directiveVersionId, 'edict_rev_1');
  assert.equal(boundPlates[0].directiveProvenance?.directiveVersion, '1.1');
  assert.equal(boundPlates[0].directiveProvenance?.editionRoman, 'II');
  assert.equal(boundPlates[0].directiveProvenance?.revisionStatus, 'Revised');
  assert.equal(
    boundPlates[0].directiveProvenance?.originalDirectiveVersionId,
    originalEdict.id
  );

  // Now simulate the creator restoring the Edict back to Original (v1.0, Edition I)
  // and mutating the revisedEdict object in memory
  revisedEdict.version = '1.0';
  revisedEdict.decree = originalEdict.decree;

  // Verify the previously generated plate's historical record is untouched
  assert.equal(boundPlates[0].directiveVersionId, 'edict_rev_1');
  assert.equal(boundPlates[0].directiveProvenance?.directiveVersion, '1.1');
  assert.equal(boundPlates[0].directiveProvenance?.editionRoman, 'II');
  assert.equal(boundPlates[0].directiveProvenance?.revisionStatus, 'Revised');
  assert.equal(
    boundPlates[0].directiveProvenance?.decree,
    'Seek sharp edges and unhurried light in every frame.'
  );
});

test('§2.1 The Palimpsest: Cross-session storage persists Edict revision history for the current day', () => {
  const memoryStore: Record<string, string> = {};
  const mockStorage = {
    getItem: (k: string) => memoryStore[k] ?? null,
    setItem: (k: string, v: string) => {
      memoryStore[k] = v;
    },
  };

  const fixedDate = new Date('2026-11-09T12:00:00Z');
  const initial = loadPersistedEdictPalimpsest(fixedDate, mockStorage);
  assert.equal(initial.editHistory.length, 1);
  assert.equal(initial.currentDirective.editionRoman, 'I');

  const secondEdition: EdictDirectiveVersion = {
    ...initial.originalDirective,
    id: 'edict_rev_persisted_2',
    version: '1.1',
    revisionNumber: 1,
    editionRoman: 'II',
    directive: 'Custom Persisted Directive',
    source: 'edited',
  };

  savePersistedEdictPalimpsest(
    {
      seed: initial.seed,
      originalDirective: initial.originalDirective,
      editHistory: [initial.originalDirective, secondEdition],
      currentDirective: secondEdition,
    },
    mockStorage
  );

  const reloaded = loadPersistedEdictPalimpsest(fixedDate, mockStorage);
  assert.equal(reloaded.editHistory.length, 2);
  assert.equal(reloaded.currentDirective.id, 'edict_rev_persisted_2');
  assert.equal(reloaded.currentDirective.editionRoman, 'II');
  assert.equal(reloaded.originalDirective.editionRoman, 'I');

  const provenance = createImmutableDirectiveProvenance(
    reloaded.currentDirective,
    reloaded.originalDirective
  );
  assert.equal(provenance.revisionStatus, 'Revised');
  assert.equal(provenance.editionRoman, 'II');
});
