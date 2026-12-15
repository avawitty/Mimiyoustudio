/**
 * Firestore Security Rules Emulator Test Suite for `shared_publications`
 *
 * Run against the Firestore Emulator (requires Java 17+ / JRE and Firebase CLI):
 *   firebase emulators:exec --only firestore "npx tsx --test tests/firestore-shared-publications.emulator.test.ts"
 *
 * When executed without FIRESTORE_EMULATOR_HOST (e.g. headless CI without JRE),
 * the suite skips cleanly with an explicit diagnostic note.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;

function buildValidPubPayload(overrides: Record<string, unknown> = {}) {
  return {
    routeKey: 'the-architecture-of-desire',
    routeKind: 'slug',
    zineId: 'zine_001',
    ownerId: 'creator_alice',
    authorHandle: 'alice_atelier',
    slug: 'the-architecture-of-desire',
    visibility: 'public',
    status: 'published',
    title: 'The Architecture of Desire',
    subtitle: 'Architectural monograph',
    tone: 'Editorial',
    coverImageUrl: 'https://firebasestorage.googleapis.com/v0/b/mimiyou.firebasestorage.app/o/cover.jpg',
    allowComments: true,
    allowDownloadPdf: false,
    allowEmbed: true,
    allowSearchIndexing: true,
    searchKeywords: ['architecture', 'desire'],
    version: 1,
    publishedAtMs: Date.now(),
    payloadJson: JSON.stringify({ id: 'zine_001', title: 'The Architecture of Desire' }),
    ...overrides,
  };
}

test(
  'Firestore Emulator: authenticated creator can probe non-existent route, publish public & unlisted, revoke, and other users cannot hijack or list unlisted tokens',
  { skip: !EMULATOR_HOST ? 'Requires Firestore Emulator (set FIRESTORE_EMULATOR_HOST via firebase emulators:exec)' : false },
  async () => {
    const { initializeTestEnvironment, assertFails, assertSucceeds } = await import(
      '@firebase/rules-unit-testing'
    );
    const { doc, getDoc, setDoc, collection, query, where, getDocs } = await import(
      'firebase/firestore'
    );

    const [host, portStr] = String(EMULATOR_HOST).split(':');
    const port = Number(portStr) || 8080;
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

    const testEnv = await initializeTestEnvironment({
      projectId: 'mimiyou-test',
      firestore: { host, port, rules },
    });

    try {
      const alice = testEnv.authenticatedContext('creator_alice', {
        email: 'alice@example.com',
        email_verified: true,
      });
      const bob = testEnv.authenticatedContext('creator_bob', {
        email: 'bob@example.com',
        email_verified: true,
      });
      const anon = testEnv.unauthenticatedContext();

      const aliceDb = alice.firestore();
      const bobDb = bob.firestore();
      const anonDb = anon.firestore();

      // 1. Non-existent slug probe MUST succeed for authenticated publisher (root-cause fix)
      const slugRefAlice = doc(aliceDb, 'shared_publications', 'the-architecture-of-desire');
      const snapBefore = await assertSucceeds(getDoc(slugRefAlice));
      assert.equal(snapBefore.exists(), false);

      // 2. Non-existent slug probe MUST be denied for anonymous callers
      await assertFails(getDoc(doc(anonDb, 'shared_publications', 'the-architecture-of-desire')));

      // 3. Alice publishes a public edition
      await assertSucceeds(setDoc(slugRefAlice, buildValidPubPayload()));

      // 4. Anonymous reader can fetch the published public edition
      const anonSnap = await assertSucceeds(
        getDoc(doc(anonDb, 'shared_publications', 'the-architecture-of-desire'))
      );
      assert.equal(anonSnap.exists(), true);

      // 5. Bob CANNOT overwrite Alice's slug
      await assertFails(
        setDoc(
          doc(bobDb, 'shared_publications', 'the-architecture-of-desire'),
          buildValidPubPayload({ ownerId: 'creator_bob', zineId: 'zine_bob_hijack' })
        )
      );

      // 6. Alice creates an unlisted token with allowSearchIndexing: false
      const tokenKey = 'shr_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789';
      await assertSucceeds(
        setDoc(
          doc(aliceDb, 'shared_publications', tokenKey),
          buildValidPubPayload({
            routeKey: tokenKey,
            routeKind: 'token',
            visibility: 'unlisted',
            allowSearchIndexing: false,
            searchKeywords: [],
          })
        )
      );

      // 7. Firestore rules REJECT unlisted records attempting allowSearchIndexing: true
      const badTokenKey = 'shr_ZyXwVuTsRqPoNmLkJiHgFeDcBa9876543210';
      await assertFails(
        setDoc(
          doc(aliceDb, 'shared_publications', badTokenKey),
          buildValidPubPayload({
            routeKey: badTokenKey,
            routeKind: 'token',
            visibility: 'unlisted',
            allowSearchIndexing: true,
            searchKeywords: ['leaked'],
          })
        )
      );

      // 8. Anonymous reader CAN open unlisted token directly by key, CANNOT list unlisted tokens
      await assertSucceeds(getDoc(doc(anonDb, 'shared_publications', tokenKey)));
      await assertFails(
        getDocs(
          query(
            collection(anonDb, 'shared_publications'),
            where('visibility', '==', 'unlisted')
          )
        )
      );

      // 9. Anonymous reader CAN list public Proscenium editions
      const publicFeed = await assertSucceeds(
        getDocs(
          query(
            collection(anonDb, 'shared_publications'),
            where('status', '==', 'published'),
            where('visibility', '==', 'public'),
            where('routeKind', '==', 'slug')
          )
        )
      );
      assert.equal(publicFeed.size, 1);

      // 10. Revocation hides document from anonymous readers and Bob
      await assertSucceeds(
        setDoc(
          doc(aliceDb, 'shared_publications', tokenKey),
          buildValidPubPayload({
            routeKey: tokenKey,
            routeKind: 'token',
            visibility: 'private',
            status: 'revoked',
            allowSearchIndexing: false,
            searchKeywords: [],
            version: 2,
          })
        )
      );
      await assertFails(getDoc(doc(anonDb, 'shared_publications', tokenKey)));
      await assertFails(getDoc(doc(bobDb, 'shared_publications', tokenKey)));
    } finally {
      await testEnv.cleanup();
    }
  }
);
