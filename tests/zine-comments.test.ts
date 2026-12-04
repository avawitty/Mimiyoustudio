import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildZineCommentId,
  formatCommentErrorMessage,
  formatCommentRelativeTime,
  isValidCommentDocId,
  isZineEligibleForComments,
  MAX_ZINE_COMMENT_LENGTH,
  sanitizeSafeAvatarUrl,
  sanitizeZineCommentAuthor,
  sortZineComments,
  validateZineCommentBody,
  ZINE_COMMENTS_COLLECTION,
  type ZineComment,
} from '../src/utils/zineComments';
import { PublicationStatus, type ZineMetadata } from '../src/types';

const ROOT = path.resolve(process.cwd());

describe('Zine Comments Utilities & Validation', () => {
  it('uses the canonical Firestore comments collection name', () => {
    assert.equal(ZINE_COMMENTS_COLLECTION, 'comments');
  });

  it('validates and sanitizes comment bodies within length limits', () => {
    const empty = validateZineCommentBody('   \n\t  ');
    assert.equal(empty.valid, false);

    const clean = validateZineCommentBody('  Sharp study\r\n\r\n\r\n\r\nof silhouette.  ');
    assert.equal(clean.valid, true);
    assert.equal(clean.sanitized, 'Sharp study\n\nof silhouette.');

    const stripped = validateZineCommentBody('Note\u0000\u0007 text');
    assert.equal(stripped.valid, true);
    assert.equal(stripped.sanitized, 'Note text');

    const tooLong = validateZineCommentBody('a'.repeat(MAX_ZINE_COMMENT_LENGTH + 5));
    assert.equal(tooLong.valid, false);
    assert.match(tooLong.error || '', /1200/);
  });

  it('validates safe Firestore document IDs and generates compliant comment IDs', () => {
    assert.equal(isValidCommentDocId('edition_mimi_you_01'), true);
    assert.equal(isValidCommentDocId('zine_seed_velvet_gag_01'), true);
    assert.equal(isValidCommentDocId('../evil'), false);
    assert.equal(isValidCommentDocId('bad/id'), false);
    assert.equal(isValidCommentDocId(''), false);

    const id = buildZineCommentId();
    assert.equal(id.startsWith('cmt_'), true);
    assert.equal(isValidCommentDocId(id), true);
  });

  it('sanitizes avatar URLs and strips unsafe protocols', () => {
    assert.equal(
      sanitizeSafeAvatarUrl('https://cdn.example.com/avatar.jpg'),
      'https://cdn.example.com/avatar.jpg'
    );
    assert.equal(sanitizeSafeAvatarUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeSafeAvatarUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(sanitizeSafeAvatarUrl(''), '');
  });

  it('sanitizes author metadata without leaking PII and enforcing schema bounds', () => {
    const res = sanitizeZineCommentAuthor({
      handle: '@@avawitty!!',
      displayName: 'Ava\u0000 Wittkop',
      avatarUrl: 'javascript:evil()',
      zineTitle: '   Mimi::you Vol. I  ',
    });
    assert.equal(res.authorHandle, 'avawitty');
    assert.equal(res.authorDisplayName, 'Ava Wittkop');
    assert.equal(res.authorAvatarUrl, '');
    assert.equal(res.zineTitle, 'Mimi::you Vol. I');
  });

  it('sorts comments deterministically by newest or oldest', () => {
    const base: Omit<ZineComment, 'id' | 'createdAtMs' | 'updatedAtMs'> = {
      zineId: 'edition_mimi_you_01',
      zineTitle: 'Mimi::you',
      authorUid: 'user_1',
      authorHandle: 'curator',
      authorDisplayName: 'Curator',
      authorAvatarUrl: '',
      body: 'Note',
      visibility: 'public',
      edited: false,
    };
    const items: ZineComment[] = [
      { ...base, id: 'cmt_b', createdAtMs: 2000, updatedAtMs: 2000 },
      { ...base, id: 'cmt_a', createdAtMs: 1000, updatedAtMs: 1000 },
      { ...base, id: 'cmt_c', createdAtMs: 3000, updatedAtMs: 3000 },
    ];

    assert.deepEqual(
      sortZineComments(items, 'newest').map((c) => c.id),
      ['cmt_c', 'cmt_b', 'cmt_a']
    );
    assert.deepEqual(
      sortZineComments(items, 'oldest').map((c) => c.id),
      ['cmt_a', 'cmt_b', 'cmt_c']
    );
  });

  it('gates comment eligibility to published Proscenium and foundational zines', () => {
    const publicZine = {
      id: 'zine_pub_01',
      title: 'Public Study',
      isPublic: true,
      visibility: 'public',
      publicationStatus: PublicationStatus.PROSCENIUM,
    } as ZineMetadata;
    assert.equal(isZineEligibleForComments(publicZine), true);

    const foundationalZine = {
      id: 'edition_mimi_you_01',
      title: 'Mimi::you',
      edition: 'foundational',
      visibility: 'public',
      isPublic: true,
    } as ZineMetadata;
    assert.equal(isZineEligibleForComments(foundationalZine), true);

    const privateZine = {
      id: 'zine_priv_01',
      title: 'Private Draft',
      isPublic: false,
      visibility: 'private',
      publicationStatus: PublicationStatus.PRIVATE,
    } as ZineMetadata;
    assert.equal(isZineEligibleForComments(privateZine), false);
  });

  it('formats relative timestamps and friendly Firestore errors', () => {
    const now = 1_750_000_000_000;
    assert.equal(formatCommentRelativeTime(now - 10_000, now), 'Just now');
    assert.equal(formatCommentRelativeTime(now - 5 * 60_000, now), '5m ago');
    assert.equal(formatCommentRelativeTime(now - 3 * 3_600_000, now), '3h ago');
    assert.equal(formatCommentRelativeTime(now - 2 * 86_400_000, now), '2d ago');

    const wrapped = JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'create',
      path: 'comments/cmt_123',
    });
    assert.match(formatCommentErrorMessage(new Error(wrapped)), /verified account/i);
  });
});

describe('Firestore Schema, Rules, and Proscenium Wiring', () => {
  it('defines ZineCommentRecord and /comments/{commentId} in firebase-blueprint.json', () => {
    const blueprint = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8')
    );
    assert.ok(blueprint.entities.ZineCommentRecord, 'ZineCommentRecord entity missing');
    assert.ok(blueprint.firestore['/comments/{commentId}'], '/comments/{commentId} mapping missing');
    assert.equal(
      blueprint.firestore['/comments/{commentId}'].schema.$ref,
      '#/entities/ZineCommentRecord'
    );
    // Ensure no PII email field is in comment schema
    assert.equal('email' in blueprint.entities.ZineCommentRecord.properties, false);
  });

  it('enforces hardened security rules on /comments/{commentId} in firestore.rules', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert.match(rules, /match \/comments\/\{commentId\}/);
    assert.match(rules, /function isValidZineComment\(data, commentId\)/);
    assert.match(rules, /function canCommentOnZine\(zineId\)/);
    assert.match(rules, /allow list:\s*if resource\.data\.visibility == 'public'/);
    assert.match(rules, /incoming\(\)\.authorUid == request\.auth\.uid/);
    assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['body', 'edited', 'updatedAt'\]\)/);
  });

  it('wires ZineCommentSection into ProsceniumView, PublicationCard, and AnalysisDisplay', () => {
    const proscenium = fs.readFileSync(
      path.join(ROOT, 'src/components/ProsceniumView.tsx'),
      'utf8'
    );
    const card = fs.readFileSync(
      path.join(ROOT, 'src/components/PublicationCard.tsx'),
      'utf8'
    );
    const reader = fs.readFileSync(
      path.join(ROOT, 'src/components/AnalysisDisplay.tsx'),
      'utf8'
    );
    const component = fs.readFileSync(
      path.join(ROOT, 'src/components/ZineCommentSection.tsx'),
      'utf8'
    );

    assert.match(proscenium, /import \{ ZineCommentSection \} from '\.\/ZineCommentSection'/);
    assert.match(proscenium, /<ZineCommentSection[\s\S]*zineMetadata=\{commentTargetZine\}/);
    assert.match(proscenium, /onOpenComments=/);

    assert.match(card, /onOpenComments\?:/);
    assert.match(card, /proscenium-card-comments-btn/);

    assert.match(reader, /import \{ ZineCommentSection \} from '\.\/ZineCommentSection'/);
    assert.match(reader, /<ZineCommentSection zineMetadata=\{metadata\} variant="inline" \/>/);

    // Ensure safe JSX rendering (zero raw HTML injection)
    assert.equal(component.includes('dangerouslySetInnerHTML'), false);
  });
});
