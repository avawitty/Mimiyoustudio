import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateEmbedAuthorization,
  buildAuthorizedEmbedDistributionPackage,
} from './embedDistribution';
import { createPublicationControl, PublicationError } from '../services/publicationControl';
import { createSharedMemoryDistributedAiUsageBackend } from '../services/distributedAiUsageStore';
import type { PublicationEditionManifest, ZineMetadata } from '../types';

const sampleZine: ZineMetadata = ({
  id: 'zine_test_embed_01',
  userId: 'user_alice',
  userHandle: 'alice_atelier',
  title: 'The Brutalist Travertine Study',
  tone: 'editorial',
  timestamp: Date.now(),
  likes: 0,
  visibility: 'public',
  isPublic: true,
  slug: 'brutalist-travertine-study',
  revisionNumber: 2,
  privateNotes: 'SECRET_WORKSPACE_NOTE_DO_NOT_LEAK',
  content: {
    title: 'The Brutalist Travertine Study',
    oracular_mirror: 'Quiet geometry holds heat longer than ornament.',
    pages: [
      {
        pageNumber: 1,
        headline: 'Plate One: Sun on Travertine',
        bodyCopy: 'Limestone steps absorb afternoon glare.',
        layoutType: 'editorial_full',
        imagePrompt: 'Travertine courtyard in late sunlight',
        originalMediaUrl: 'https://cdn.example.com/plate-1.jpg',
      },
    ],
    referenceLedger: [
      {
        id: 'ref_public',
        title: 'Carlo Scarpa Archive',
        url: 'https://archive.example.com/scarpa',
        visibility: 'public',
      },
      {
        id: 'ref_private_pocket',
        title: 'Private Pocket Diary',
        origin: 'pocket',
        isPrivate: true,
      },
    ],
  } as any,
} as unknown as ZineMetadata);

const sampleManifest: PublicationEditionManifest = {
  schemaVersion: 1,
  editionId: 'ed_01',
  zineId: sampleZine.id,
  slug: 'brutalist-travertine-study',
  revisionId: 'rev_2',
  revisionNumber: 2,
  title: sampleZine.title,
  description: 'A study of travertine.',
  authorHandle: 'alice_atelier',
  tone: 'editorial',
  createdAt: Date.now(),
  publishedAt: Date.now(),
  visibility: 'public',
  allowEmbed: true,
  publishedUrl: 'https://www.mimi.you/z/brutalist-travertine-study',
  provenanceCode: 'MIMI-002',
  plates: [
    {
      plateNumber: 1,
      plateCode: 'PLATE_01',
      subhead: 'PLATE 01',
      headline: 'Plate One: Sun on Travertine',
      bodyCopy: 'Limestone steps absorb afternoon glare.',
      imagePrompt: 'Travertine courtyard in late sunlight',
      layoutType: 'editorial_full',
      imageUrl: 'https://cdn.example.com/plate-1.jpg',
    },
  ],
};

test('Positive: authorized public edition generates responsive cookie-less iframe with canonical attribution and Public Aperture filtering', () => {
  const pkg = buildAuthorizedEmbedDistributionPackage(
    {
      manifest: sampleManifest,
      zine: sampleZine,
      isConfirmed: true,
      origin: 'https://www.mimi.you',
    },
    { aspect: '16:9', responsive: true, theme: 'light' }
  );

  assert.equal(pkg.authorization.allowed, true);
  assert.equal(pkg.authorization.requiresAuthCookies, false);
  assert.equal(pkg.authorization.canonicalUrl, 'https://www.mimi.you/z/brutalist-travertine-study');
  assert.ok(pkg.embedPackage);
  assert.match(pkg.embedPackage.embedUrl, /^https:\/\/www\.mimi\.you\/z\/brutalist-travertine-study\?embed=true/);
  assert.match(pkg.embedPackage.embedUrl, /aspect=16%3A9/);
  assert.match(pkg.embedPackage.iframeHtml, /<figure data-mimi-embed="brutalist-travertine-study"/);
  assert.match(pkg.embedPackage.iframeHtml, /Open Canonical Edition/);
  assert.match(pkg.embedPackage.iframeHtml, /referrerpolicy="strict-origin-when-cross-origin"/);

  // Public Aperture must strip private notes and private pocket references
  assert.equal((pkg.projectedZine as any)?.privateNotes, undefined);
  assert.ok((pkg.apertureReport?.withheldPrivateItemsCount || 0) >= 2);
});

test('Positive: authorized unlisted edition with high-entropy server token embeds via /s/:token without auth cookies', () => {
  const validToken = `shr_${'A'.repeat(43)}`;
  const pkg = buildAuthorizedEmbedDistributionPackage(
    {
      manifest: {
        ...sampleManifest,
        visibility: 'unlisted',
        shareToken: validToken,
      },
      zine: { ...sampleZine, visibility: 'unlisted', isPublic: false },
      isConfirmed: true,
      origin: 'https://www.mimi.you',
    },
    { aspect: '9:16', responsive: true }
  );

  assert.equal(pkg.authorization.allowed, true);
  assert.equal(pkg.authorization.requiresAuthCookies, false);
  assert.equal(pkg.embedPackage?.embedUrl.includes(`/s/${validToken}?embed=true`), true);
});

test('Negative: private drafts NEVER become externally accessible via embed generation', () => {
  const pkg = buildAuthorizedEmbedDistributionPackage({
    manifest: { ...sampleManifest, visibility: 'private' },
    zine: { ...sampleZine, visibility: 'private', isPublic: false },
    isConfirmed: true,
  });

  assert.equal(pkg.authorization.allowed, false);
  assert.equal(pkg.authorization.reason, 'private_draft');
  assert.equal(pkg.authorization.canonicalUrl, '');
  assert.equal(pkg.embedPackage, null);
});

test('Negative: revoked publication fails closed and blocks embed snippet issuance', () => {
  const pkg = buildAuthorizedEmbedDistributionPackage({
    manifest: sampleManifest,
    zine: sampleZine,
    isConfirmed: true,
    revoked: true,
  });

  assert.equal(pkg.authorization.allowed, false);
  assert.equal(pkg.authorization.reason, 'revoked');
  assert.equal(pkg.embedPackage, null);
});

test('Negative: publication with allowEmbed=false blocks embed code issuance', () => {
  const auth = evaluateEmbedAuthorization({
    manifest: { ...sampleManifest, allowEmbed: false },
    zine: sampleZine,
    isConfirmed: true,
  });

  assert.equal(auth.allowed, false);
  assert.equal(auth.reason, 'embeds_disabled');
  assert.equal(auth.canonicalUrl, '');
});

test('Negative: restricted circle audiences (clique/maison) and unconfirmed drafts cannot generate embeds', () => {
  const cliqueAuth = evaluateEmbedAuthorization({
    manifest: { ...sampleManifest, visibility: 'clique' },
    zine: sampleZine,
    isConfirmed: true,
  });
  assert.equal(cliqueAuth.allowed, false);
  assert.equal(cliqueAuth.reason, 'restricted_audience');

  const unconfirmedAuth = evaluateEmbedAuthorization({
    manifest: sampleManifest,
    zine: sampleZine,
    isConfirmed: false,
  });
  assert.equal(unconfirmedAuth.allowed, false);
  assert.equal(unconfirmedAuth.reason, 'unconfirmed_publication');
});

test('Negative: HTML injection in title or slug is escaped/sanitized in generated iframe HTML', () => {
  const pkg = buildAuthorizedEmbedDistributionPackage({
    manifest: {
      ...sampleManifest,
      title: '"><script>alert(1)</script>',
      slug: 'safe-slug"><script>',
    },
    zine: { ...sampleZine, title: '"><script>alert(1)</script>', slug: 'safe-slug"><script>' },
    isConfirmed: true,
    origin: 'https://www.mimi.you',
  });

  assert.equal(pkg.authorization.allowed, true);
  assert.ok(pkg.embedPackage);
  assert.equal(pkg.embedPackage.iframeHtml.includes('<script>'), false);
  assert.equal(pkg.embedPackage.embedUrl.includes('<script>'), false);
});

test('Server-side publicationControl enforces allowEmbed=false (403 EMBEDS_DISABLED) and private revocation (null/404) without auth cookies', async () => {
  const backend = createSharedMemoryDistributedAiUsageBackend();
  const control = createPublicationControl(backend);

  // Seed canonical owner issue source record
  await backend.runTransaction(async (tx) => {
    await tx.set('users/user_alice/records/issues/items', sampleZine.id, {
      ownerId: 'user_alice',
      changeId: 'chg_embed_1',
      deleted: false,
      payload: JSON.stringify({ format: 1, data: sampleZine }),
    });
  });

  // 1. Publish public with allowEmbed: false
  const pubDisabled = await control.publish('user_alice', {
    zine: { id: sampleZine.id },
    visibility: 'public',
    sourceChangeId: 'chg_embed_1',
    approvedForPublication: true,
    allowEmbed: false,
  });
  assert.equal(pubDisabled.publication.allowEmbed, false);

  // Standard public read works without cookies
  const normalRead = await control.read(pubDisabled.publication.slug, false);
  assert.ok(normalRead?.zine);
  assert.equal((normalRead.zine as any).privateNotes, undefined);

  // Negative: embed read (?embed=true) MUST reject with 403 EMBEDS_DISABLED
  await assert.rejects(
    () => control.read(pubDisabled.publication.slug, true),
    (err: unknown) =>
      err instanceof PublicationError &&
      err.status === 403 &&
      err.code === 'EMBEDS_DISABLED'
  );

  // 2. Re-enable embeds -> embed read succeeds without auth cookies
  await control.publish('user_alice', {
    zine: { id: sampleZine.id },
    visibility: 'public',
    sourceChangeId: 'chg_embed_1',
    approvedForPublication: true,
    allowEmbed: true,
  });
  const embedRead = await control.read(pubDisabled.publication.slug, true);
  assert.ok(embedRead?.zine);
  assert.equal(embedRead.publication.apertureMode, 'embed');
  assert.equal(embedRead.publication.allowEmbed, true);

  // 3. Revoke to private -> both standard and embed reads return null (404)
  await control.publish('user_alice', {
    zine: { id: sampleZine.id },
    visibility: 'private',
    approvedForPublication: true,
  });
  assert.equal(await control.read(pubDisabled.publication.slug, false), null);
  assert.equal(await control.read(pubDisabled.publication.slug, true), null);
});
