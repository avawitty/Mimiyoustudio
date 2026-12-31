import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccountReadingDigest,
  buildAccountReadingSignature,
  buildGroundedAccountReadingFallback,
} from '../src/utils/accountReading.ts';
import type { AestheticDossierRecord, UserProfile, ZineMetadata } from '../src/types.ts';

function makeDossier(overrides: Partial<AestheticDossierRecord> = {}): AestheticDossierRecord {
  return {
    id: 'dossier_test',
    uid: 'user_1',
    versionLabel: 'v1.0',
    statement: 'Keep observation unhurried and anchored in natural stone.',
    updatedAt: 1730000000000,
    dimensions: {
      formal: {
        palette: [
          { hex: '#f4f0e8', name: 'Warm Limestone', role: 'ground' },
          { hex: '#1c1b19', name: 'Carbon Ink', role: 'ink' },
          { hex: '#0d7a53', name: 'Botanical Emerald', role: 'accent' },
        ],
        textures: ['uncoated cotton', 'travertine'],
      },
      atmospheric: {
        temperature: 'Neutral-Warm',
        keywords: ['quiet light', 'architectural stillness'],
      },
      symbolic: {
        motifs: [{ motif: 'windowsill shadows', count: 3 } as any],
      },
    },
    ...overrides,
  } as AestheticDossierRecord;
}

function makeJournal(overrides: Partial<ZineMetadata> = {}): ZineMetadata {
  return {
    id: 'zine_1',
    title: 'After the Rain on Rue de Seine',
    tone: 'Nocturnal',
    tags: ['rain', 'solitude'],
    conceptualThesis:
      'Collecting small architectural reflections before the streetlamps cool down for the evening.',
    timestamp: 1730001000000,
    ...overrides,
  } as ZineMetadata;
}

test('buildAccountReadingDigest extracts real palette, journals, and register', () => {
  const profile = {
    uid: 'user_1',
    handle: '@claire_v',
    displayName: 'Claire',
    processingMode: 'movie',
    currentSeason: 'blooming',
    coreNeed: 'truth',
    createdAt: 1700000000000,
  } as UserProfile;

  const digest = buildAccountReadingDigest({
    uid: 'user_1',
    profile,
    dossier: makeDossier(),
    journals: [
      makeJournal({ id: 'z_old', title: 'Older Note', timestamp: 1700000000000 }),
      makeJournal({ id: 'z_new', title: 'Newest Note', timestamp: 1730002000000 }),
    ],
  });

  assert.equal(digest.accountHandle, 'claire_v');
  assert.equal(digest.displayName, 'Claire');
  assert.equal(digest.palette.length, 3);
  assert.equal(digest.palette[0].hex, '#F4F0E8');
  assert.equal(digest.journals[0].title, 'Newest Note');
  assert.equal(digest.journals[1].title, 'Older Note');
  assert.match(digest.registerLabel, /movie/);
  assert.match(digest.registerLabel, /Neutral-Warm/);
});

test('buildGroundedAccountReadingFallback cites real journals and swatches without hallucinating', () => {
  const digest = buildAccountReadingDigest({
    uid: 'user_1',
    profile: { uid: 'user_1', handle: 'claire_v' } as UserProfile,
    dossier: makeDossier(),
    journals: [
      makeJournal({ id: 'z_1', title: 'After the Rain on Rue de Seine', tone: 'Nocturnal' }),
      makeJournal({ id: 'z_2', title: 'Porcelain Afternoon', tone: 'Quiet' }),
    ],
  });

  const reading = buildGroundedAccountReadingFallback(digest);

  assert.equal(reading.source, 'account_fallback');
  assert.equal(reading.journalCitations.length, 2);
  assert.equal(reading.journalCitations[0].title, 'After the Rain on Rue de Seine');
  assert.equal(reading.journalCitations[1].title, 'Porcelain Afternoon');
  assert.match(reading.livingCoreThesis, /After the Rain on Rue de Seine/);
  assert.match(reading.chromaticRead, /Warm Limestone/);
  assert.match(reading.chromaticRead, /Carbon Ink/);
  assert.equal(reading.sourceCounts.journals, 2);
  assert.equal(reading.sourceCounts.swatches, 3);
});

test('buildGroundedAccountReadingFallback returns zero journal citations honestly when empty', () => {
  const digest = buildAccountReadingDigest({
    uid: 'new_user',
    profile: { uid: 'new_user', handle: 'fresh_account' } as UserProfile,
    dossier: makeDossier({
      statement: '',
      dimensions: {
        formal: { palette: [], textures: [] },
        atmospheric: { temperature: '', keywords: [] },
        symbolic: { motifs: [] },
      } as any,
    }),
    journals: [],
  });

  const reading = buildGroundedAccountReadingFallback(digest);

  assert.deepEqual(reading.journalCitations, []);
  assert.equal(reading.sourceCounts.journals, 0);
  assert.equal(reading.sourceCounts.swatches, 0);
  assert.match(reading.livingCoreThesis, /No journal entries/i);
  assert.match(reading.chromaticRead, /No chromatic swatches/i);
});

test('buildAccountReadingSignature updates when journals or swatches change', () => {
  const baseDigest = buildAccountReadingDigest({
    uid: 'user_1',
    dossier: makeDossier(),
    journals: [makeJournal({ id: 'z_1', title: 'First Entry' })],
  });
  const baseSig = buildAccountReadingSignature(baseDigest);

  const addedJournalSig = buildAccountReadingSignature(
    buildAccountReadingDigest({
      uid: 'user_1',
      dossier: makeDossier(),
      journals: [
        makeJournal({ id: 'z_1', title: 'First Entry' }),
        makeJournal({ id: 'z_2', title: 'Second Entry' }),
      ],
    })
  );

  const changedSwatchSig = buildAccountReadingSignature(
    buildAccountReadingDigest({
      uid: 'user_1',
      dossier: makeDossier({
        dimensions: {
          formal: {
            palette: [{ hex: '#112233', name: 'Slate Indigo', role: 'accent' }],
            textures: [],
          },
        } as any,
      }),
      journals: [makeJournal({ id: 'z_1', title: 'First Entry' })],
    })
  );

  assert.notEqual(baseSig, addedJournalSig);
  assert.notEqual(baseSig, changedSwatchSig);
});
