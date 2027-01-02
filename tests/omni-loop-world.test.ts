import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOmniLoopInviteUrl,
  buildRoomHotspots,
  createDefaultOmniLoopWorld,
  extractSolitairianAttributes,
  getOmniLoopWorldId,
  isValidOmniLoopInviteToken,
  normalizeOmniLoopWorld,
  resolveAccessRoleLabel,
} from '../src/services/omniLoopWorldStore';

test('normalizeOmniLoopWorld sets safe defaults and world ID prefix', () => {
  const world = normalizeOmniLoopWorld(
    {
      worldTitle: '   Ballet Glasshouse   ',
      season: 'Frozen',
      archetype: 'archive',
      role: 'worldmaker',
      discoveredIds: ['rel_origin_fragment', 'rel_origin_fragment', 'rel_pool_companion'],
      selectedDollImageUrl: 'javascript:alert(1)',
    },
    'user_abc',
    'solitairia'
  );

  assert.equal(world.id, getOmniLoopWorldId('user_abc'));
  assert.ok(world.id.startsWith('mimi_omniloop_world_v1_'));
  assert.equal(world.worldTitle, 'Ballet Glasshouse');
  assert.equal(world.season, 'Frozen');
  assert.equal(world.archetype, 'archive');
  assert.equal(world.role, 'worldmaker');
  assert.equal(resolveAccessRoleLabel(world.role), 'Worldmaker');
  assert.equal(world.discoveredIds.length, 2);
  assert.equal(world.selectedDollImageUrl, undefined);
});

test('extractSolitairianAttributes and buildRoomHotspots reflect player choices', () => {
  const world = createDefaultOmniLoopWorld('user_1', 'ava');
  world.archivalOriginHandle = 'silver-tumblr-09';
  world.solitairianAnswers = {
    continuity: 'fictionalize',
    agency: 'performance',
    boundary: 'invite_cards',
    companion: 'ye_xian_fish',
  };

  const attrs = extractSolitairianAttributes(world.solitairianAnswers);
  assert.deepEqual(attrs, [
    'Mythic Authorship',
    'Idol Poetics',
    'Epistolary Salon',
    'Inherited Memory',
  ]);

  const hotspots = buildRoomHotspots({
    world,
    dolls: [],
    pocketItems: [],
    wardrobeItems: [],
    specimens: [],
    zines: [
      {
        id: 'z_1',
        title: 'Porcelain Monograph',
        subtitle: 'Issue I',
        content: { title: 'Porcelain Monograph', pages: [{ headline: 'Plate 01' }] },
      } as any,
    ],
  });

  const origin = hotspots.find((h) => h.id === 'rel_origin_fragment');
  assert.ok(origin?.prose.includes('@silver-tumblr-09'));

  const fish = hotspots.find((h) => h.id === 'rel_pool_companion');
  assert.equal(fish?.title, 'Folkloric Fish (Ye Xian)');

  const zine = hotspots.find((h) => h.id === 'rel_playable_zine');
  assert.equal(zine?.title, 'Porcelain Monograph');

  assert.equal(hotspots.some((h) => h.roomId === 'conservatory'), true);
  assert.equal(hotspots.some((h) => h.roomId === 'atelier'), true);
  assert.equal(hotspots.some((h) => h.roomId === 'archive'), true);
  assert.equal(hotspots.some((h) => h.roomId === 'proscenium'), true);
});

test('invite URL builder and token validator follow capability-token constraints', () => {
  const token = 'shr_AbCdEfGhIjKlMnOpQrStUvWxYz123456';
  assert.equal(isValidOmniLoopInviteToken(token), true);
  assert.equal(isValidOmniLoopInviteToken('invalid'), false);
  assert.equal(
    buildOmniLoopInviteUrl(token, 'https://mimiyou.app'),
    `https://mimiyou.app/omni-loop?invite=${token}`
  );
});
