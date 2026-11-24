import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSalonPocketItem } from './salonArtifact';

test('Salon pins use the active owner and preserve complete text, not approved taste', () => {
  const item = buildSalonPocketItem('owner_A', { title: 'Critique', description: 'A complete conversation excerpt' }, 1);
  assert.equal(item.userId, 'owner_A');
  assert.equal(item.type, 'script');
  assert.equal(item.content.scriptBody, 'A complete conversation excerpt');
  assert.equal(item.approvalState, 'proposed');
  assert.notEqual(item.id, buildSalonPocketItem('owner_B', { title: 'Other' }, 1).id);
});

test('Salon media pins are honest references and temporary blob links fail before saving', () => {
  const item = buildSalonPocketItem('owner_A', { title: 'Soundscape', url: 'https://example.com/track.wav' });
  assert.equal(item.content.imageUrl, undefined);
  assert.ok(item.content.scriptBody!.includes('Media reference:'));
  assert.throws(() => buildSalonPocketItem('owner_A', { title: 'Video', url: 'blob:temporary' }), /temporary/);
  assert.throws(() => buildSalonPocketItem('', { title: 'Unowned' }), /owner/);
});
