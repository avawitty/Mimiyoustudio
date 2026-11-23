import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDefaultCanonPack, compileCanonPackDirective } from './canonPack';

test('buildDefaultCanonPack constructs valid non-training Canon Pack', () => {
  const pack = buildDefaultCanonPack('test_subject');
  assert.equal(pack.ownerId, 'test_subject');
  assert.ok(pack.recurringMotifs.includes('Monastic Brutalism'));
  assert.equal(pack.permissions.isRevoked, false);
});

test('compileCanonPackDirective formats system and negative directives', () => {
  const pack = buildDefaultCanonPack('test_subject');
  const compiled = compileCanonPackDirective(pack);

  assert.equal(compiled.isUsable, true);
  assert.match(compiled.systemPromptAddendum, /STUDIO NOUS CULTURAL CANON PACK/);
  assert.match(compiled.systemPromptAddendum, /Knowledge Level: CURATOR/);
  assert.match(compiled.negativePromptAddendum, /oversaturated neon bloom/);
});

test('compileCanonPackDirective respects revocation and expiration permissions', () => {
  const pack = buildDefaultCanonPack('test_subject');
  pack.permissions.isRevoked = true;

  const compiled = compileCanonPackDirective(pack);
  assert.equal(compiled.isUsable, false);
  assert.equal(compiled.systemPromptAddendum, '');
});
