import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveFirebaseConfig } from './firebaseConfig';

test('Vercel Firebase settings override the checked-in public defaults', () => {
  const config = resolveFirebaseConfig({ projectId: 'old-project', authDomain: 'old.example', firestoreDatabaseId: 'memeindex' }, {
    VITE_FIREBASE_PROJECT_ID: ' current-project ', VITE_FIREBASE_AUTH_DOMAIN: 'current.example',
    VITE_FIREBASE_DATABASE_ID: 'custom-archive',
  });
  assert.equal(config.projectId, 'current-project');
  assert.equal(config.authDomain, 'current.example');
  assert.equal(config.firestoreDatabaseId, 'custom-archive');
});

test('missing or blank overrides retain the custom database and web defaults', () => {
  const config = resolveFirebaseConfig({ projectId: 'mimiyou', firestoreDatabaseId: 'memeindex' }, { VITE_FIREBASE_PROJECT_ID: ' ' });
  assert.equal(config.projectId, 'mimiyou');
  assert.equal(config.firestoreDatabaseId, 'memeindex');
  assert.equal(resolveFirebaseConfig({}, {}).firestoreDatabaseId, '(default)');
});
