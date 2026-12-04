import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchivalPrintPagesPlan,
  extractRawDebrisAndDirectives,
  formatArchivalPageFooter,
  resolveZineEntitlements,
  sanitizeEditorialCopy,
  shouldRenderCelestialModule,
} from './zineReaderHelpers';
import { buildFallbackZine, stripEditorialContextBundle } from './zineLogic';
import type { PublicationEditionManifest, ZineMetadata } from '../types';

test('sanitizeEditorialCopy strips [EDITORIAL THESIS // ...] and Subject: system prompt leakage', () => {
  const leaked =
    '[EDITORIAL THESIS // DOMAIN: FASHION (Garment Construction · Textile Provenance · Dress History)] Subject: A raw silk opera coat worn over wet cobblestone at dusk.';
  assert.equal(
    sanitizeEditorialCopy(leaked),
    'A raw silk opera coat worn over wet cobblestone at dusk.'
  );
  assert.equal(
    stripEditorialContextBundle(leaked),
    'A raw silk opera coat worn over wet cobblestone at dusk.'
  );
});

test('sanitizeEditorialCopy preserves clean editorial prose and strips nested system wrappers', () => {
  const multi =
    '[MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE]\nSome internal routing note\n\n[BIOSEMIOTIC LENS // SOMATIC] Subject: Quiet architecture of linen seams in humid light.';
  const cleaned = sanitizeEditorialCopy(multi);
  assert.equal(cleaned.includes('[EDITORIAL THESIS'), false);
  assert.equal(cleaned.includes('[BIOSEMIOTIC LENS'), false);
  assert.equal(cleaned.includes('Subject:'), false);
  assert.equal(cleaned, 'Quiet architecture of linen seams in humid light.');
});

test('extractRawDebrisAndDirectives separates user impulse from compact monospace system badges', () => {
  const fallback = buildFallbackZine(
    '[EDITORIAL THESIS // DOMAIN: FASHION] Subject: Velvet evening gloves inside a brutalist parking deck.',
    'Chic',
    'editor_01'
  );
  const zine: ZineMetadata = {
    id: 'zine_test_debris_01',
    userId: 'u1',
    userHandle: 'editor_01',
    title: 'Velvet Brutalism',
    tone: 'Chic',
    timestamp: 1700000000000,
    likes: 0,
    content: {
      ...fallback,
      seedPrompt:
        '[EDITORIAL THESIS // DOMAIN: FASHION] Subject: Velvet evening gloves inside a brutalist parking deck.',
      treatmentIntensity: 75,
    },
  };

  const payload = extractRawDebrisAndDirectives(zine, 'Editorial 75%');
  assert.equal(
    payload.rawInput,
    'Velvet evening gloves inside a brutalist parking deck.'
  );
  assert.match(payload.rawLogId, /^RAW_INPUT_LOG_\d{4}$/);
  assert.ok(payload.directives.some((d) => d.key === 'REGISTER' && d.value === 'CHIC'));
  assert.ok(payload.directives.some((d) => d.key === 'DEPTH' && d.value === 'NORMAL'));
  assert.ok(payload.directives.some((d) => d.key === 'LENS' && d.value === 'EDITORIAL 75%'));
  assert.ok(payload.directives.some((d) => d.key === 'TARGET CHAMBERS'));
});

test('shouldRenderCelestialModule omits disabled or unauthorized celestial plates completely', () => {
  const fallback = buildFallbackZine('Linen silhouette study', 'Chic', 'editor_01');
  // Unauthorized by default
  assert.equal(shouldRenderCelestialModule(fallback.celestialCalibration), false);
  assert.equal(
    shouldRenderCelestialModule(fallback.celestialCalibration, { isReadingMode: true }),
    false
  );

  // Authorized & included -> true
  const authorized = {
    ...fallback.celestialCalibration!,
    enabled: true,
    isUserAuthorized: true,
    includedInPublication: true,
    sunSign: 'Aquarius',
  };
  assert.equal(shouldRenderCelestialModule(authorized), true);
  assert.equal(shouldRenderCelestialModule(authorized, { forPublication: true }), true);

  // Explicitly excluded from publication -> omitted in reading/publication mode
  const hidden = { ...authorized, includedInPublication: false };
  assert.equal(shouldRenderCelestialModule(hidden, { isReadingMode: true }), false);
});

test('buildArchivalPrintPagesPlan produces 14-15 pages for a 4-plate full issue and omits Celestial when disabled', () => {
  const baseContent = buildFallbackZine('Obsidian glass conservatory at dawn', 'Chic', 'avaawittkop');
  const fourPages = baseContent.pages.slice(0, 4);
  while (fourPages.length < 4) {
    fourPages.push({
      ...fourPages[0],
      headline: `Plate ${fourPages.length + 1}`,
    });
  }

  const zineNoCelestial: ZineMetadata = {
    id: 'zine_archival_01',
    userId: 'u_arch',
    userHandle: 'avaawittkop',
    title: 'Lepidoptera Panopticon',
    tone: 'Chic',
    timestamp: 1700000000000,
    likes: 0,
    content: {
      ...baseContent,
      pages: fourPages,
      biosemioticsPlate: undefined,
    },
  };

  const manifest = {
    editionId: 'ed_arch_01',
    zineId: 'zine_archival_01',
    slug: 'lepidoptera-panopticon',
    title: 'Lepidoptera Panopticon',
    subtitle: 'Archival Study',
    abstract: 'A study of structural wings.',
    tone: 'Chic',
    provenanceCode: 'MIMI-LP01',
    authorHandle: 'avaawittkop',
    visibility: 'private',
    publishedAt: 1700000000000,
    plates: [],
  } as unknown as PublicationEditionManifest;

  const planWithoutCelestial = buildArchivalPrintPagesPlan(manifest, zineNoCelestial);
  // 1 Cover + 1 Oracular + 8 Paired Visual/Commentary + 1 Semiotic + 1 Triplicate/Spec + 1 Raw Debris + 1 Provocation + 1 Context Colophon = 15
  assert.equal(planWithoutCelestial.length, 15);
  assert.equal(
    planWithoutCelestial.some((p) => p.kind === 'celestial_biosemiotic'),
    false
  );
  assert.equal(planWithoutCelestial[0].kind, 'cover_manifest');
  assert.equal(planWithoutCelestial[1].kind, 'oracular_mirror');
  assert.equal(planWithoutCelestial[planWithoutCelestial.length - 3].kind, 'raw_debris');
  assert.equal(planWithoutCelestial[planWithoutCelestial.length - 2].kind, 'provocation');
  assert.equal(planWithoutCelestial[planWithoutCelestial.length - 1].kind, 'context_colophon');

  // With authorized Celestial Calibration -> 16 pages
  const zineWithCelestial: ZineMetadata = {
    ...zineNoCelestial,
    content: {
      ...zineNoCelestial.content,
      celestialCalibration: {
        ...zineNoCelestial.content.celestialCalibration!,
        enabled: true,
        isUserAuthorized: true,
        includedInPublication: true,
        sunSign: 'Leo',
      },
    },
  };
  const planWithCelestial = buildArchivalPrintPagesPlan(manifest, zineWithCelestial);
  assert.equal(planWithCelestial.length, 16);
  assert.equal(planWithCelestial[2].kind, 'celestial_biosemiotic');
  assert.equal(planWithCelestial[planWithCelestial.length - 1].kind, 'context_colophon');
});

test('formatArchivalPageFooter outputs the single-line 8pt monospace archival footer format', () => {
  const footer = formatArchivalPageFooter(
    {
      handle: '@avaawittkop',
      issueId: 'MIMI-042',
      shortUrl: 'https://mimi.you/z/lepidoptera-panopticon',
    },
    3,
    15
  );
  assert.equal(
    footer,
    'MIMI::YOU // @AVAAWITTKOP | MIMI-042 | mimi.you/z/lepidoptera-panopticon — PAGE 03 OF 15'
  );
});

test('resolveZineEntitlements resolves server-verified patron tier and capability flags cleanly', () => {
  const curator = resolveZineEntitlements(null, {
    isPrivilegedCurator: true,
  });
  assert.equal(curator.tier, 'patron');
  assert.equal(curator.canExportUnwatermarked, true);
  assert.equal(curator.canUpscale4K, true);
  assert.equal(curator.canLinkWardrobeCommerce, true);
  assert.equal(curator.canChainContinuum, true);

  const corpsMember = resolveZineEntitlements(null, {
    activeTier: 'corps',
  });
  assert.equal(corpsMember.tier, 'corps');
});
