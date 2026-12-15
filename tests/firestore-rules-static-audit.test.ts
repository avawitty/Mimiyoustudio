import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const DRAFT_RULES_PATH = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const BLUEPRINT_PATH = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('Static Security Rules Audit — zero hardcoded emails and server-managed isFounderCurator()', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  if (fs.existsSync(DRAFT_RULES_PATH)) {
    const draftRules = fs.readFileSync(DRAFT_RULES_PATH, 'utf8');
    assert.equal(rules, draftRules, 'firestore.rules and DRAFT_firestore.rules must remain identical');
  }

  const emailsFound = rules.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  assert.deepEqual(emailsFound, [], 'firestore.rules must contain zero hardcoded email addresses');
  assert.match(
    rules,
    /function isFounderCurator\(\)\s*\{\s*return isAdmin\(\);\s*\}/,
    'isFounderCurator() must delegate strictly to server-managed isAdmin()'
  );
});

test('Static Security Rules Audit — legacy client-writable apiKeys & usageLogs retired and account_deletions_v1 server-only', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');

  const apiKeysBlock = rules.match(/match \/apiKeys\/\{keyId\}\s*\{[\s\S]*?\n    \}/);
  assert.ok(apiKeysBlock, 'match /apiKeys/{keyId} block must exist');
  assert.match(apiKeysBlock[0], /allow create, update:\s*if false;/);

  const usageLogsBlock = rules.match(/match \/usageLogs\/\{logId\}\s*\{[\s\S]*?\n    \}/);
  assert.ok(usageLogsBlock, 'match /usageLogs/{logId} block must exist');
  assert.match(usageLogsBlock[0], /allow create, update, delete:\s*if false;/);

  const deletionsBlock = rules.match(/match \/account_deletions_v1\/\{deletionId\}\s*\{[\s\S]*?\n    \}/);
  assert.ok(deletionsBlock, 'match /account_deletions_v1/{deletionId} block must exist');
  assert.match(deletionsBlock[0], /allow read, write:\s*if false;/);
});

test('Static Security Rules Audit — Phase II additive epistemic, semantic spine, and embedding space keys synced with firebase-blueprint.json', () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

  for (const field of ['canonicalRef', 'epistemicOrigin', 'claimKind', 'ratificationReceiptId', 'sourceUri', 'sourceDigest']) {
    assert.ok(rules.includes(`'${field}'`), `firestore.rules must allow additive field ${field}`);
    assert.ok(
      blueprint.entities.TasteEventRecord.properties[field],
      `firebase-blueprint.json TasteEventRecord must declare ${field}`
    );
  }

  for (const field of ['sourceRef', 'targetRef', 'sourceVersion', 'targetVersion', 'authorizationScope', 'lifecycleState']) {
    assert.ok(rules.includes(`'${field}'`), `firestore.rules must allow additive edge field ${field}`);
    assert.ok(
      blueprint.entities.TasteGraphEdgeRecord.properties[field],
      `firebase-blueprint.json TasteGraphEdgeRecord must declare ${field}`
    );
  }

  assert.ok(rules.includes(`'embeddingSpaceId'`));
  assert.ok(rules.includes(`'isDeterministicFallback'`));
  assert.ok(blueprint.entities.SemanticEmbeddingRecord.properties.embeddingSpaceId);
  assert.ok(blueprint.entities.SemanticEmbeddingRecord.properties.isDeterministicFallback);
  assert.ok(blueprint.firestore['/account_deletions_v1/{deletionId}']);
});
