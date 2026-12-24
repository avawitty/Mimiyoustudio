import test from 'node:test';
import assert from 'node:assert/strict';
import { embedSvgProvenanceManifest } from '../services/mimiMintService';
import { extractSlugFromUrnOrInput, parseSvgProvenanceManifest } from './mintProvenanceParser';

test('round-trips a manifest produced by embedSvgProvenanceManifest', () => {
  const rawSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" /></svg>';
  const stamped = embedSvgProvenanceManifest(rawSvg, {
    assetUrn: 'mimi:character:celeste-doll-001',
    editionId: 'ed_celeste_01',
    editionLabel: 'Celeste Ribbon Edition',
    mintKind: 'object',
    componentId: 'comp_ribbon_frame',
    componentRevision: 'rev-002',
    creatorHandle: '@claire',
    creatorCredit: 'Claire Atelier',
    licenseType: 'standard_mint',
    approvedByteDigest: 'sha256:abc123def456',
    canonicalUrl: 'https://mimi.you/editions/celeste-doll-001',
    issuedAtIso: '2026-12-23T01:00:00.000Z',
    ingredients: [],
  });

  const parsed = parseSvgProvenanceManifest(stamped);
  assert.equal(parsed.found, true);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.assetUrn, 'mimi:character:celeste-doll-001');
  assert.equal(parsed.editionId, 'ed_celeste_01');
  assert.equal(parsed.editionLabel, 'Celeste Ribbon Edition');
  assert.equal(parsed.creatorHandle, '@claire');
  assert.equal(parsed.creatorCredit, 'Claire Atelier');
  assert.equal(parsed.mintKind, 'object');
  assert.equal(parsed.componentId, 'comp_ribbon_frame');
  assert.equal(parsed.componentRevision, 'rev-002');
  assert.equal(parsed.approvedByteDigest, 'sha256:abc123def456');
  assert.equal(parsed.canonicalUrl, 'https://mimi.you/editions/celeste-doll-001');
  assert.equal(parsed.c2paAssertion?.label, 'c2pa.ingredient.v3');
  assert.match(parsed.provenanceNotice || '', /does not alone establish legal ownership/i);
});

test('rejects unsafe canonical URLs and preserves XML escaping safety', () => {
  const maliciousSvg = `<svg xmlns="http://www.w3.org/2000/svg"><metadata id="mimi-provenance-manifest" data-mimi-urn="mimi:frame:test-01">{&quot;assetUrn&quot;:&quot;mimi:frame:test-01&quot;,&quot;canonicalUrl&quot;:&quot;javascript:alert(1)&quot;,&quot;originalCreator&quot;:{&quot;name&quot;:&quot;&lt;script&gt;alert(1)&lt;/script&gt;&quot;}}</metadata></svg>`;
  const parsed = parseSvgProvenanceManifest(maliciousSvg);
  assert.equal(parsed.found, true);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.canonicalUrl, undefined);
  assert.equal(parsed.creatorCredit, '<script>alert(1)</script>');
});

test('handles empty, non-SVG, missing manifest, and malformed JSON safely', () => {
  assert.equal(parseSvgProvenanceManifest('').found, false);
  assert.equal(parseSvgProvenanceManifest('<div>not svg</div>').found, false);
  assert.equal(parseSvgProvenanceManifest('<svg></svg>').found, false);
  const badJson = parseSvgProvenanceManifest(
    '<svg><metadata id="mimi-provenance-manifest" data-mimi-urn="mimi:ornament:broken">{not-json</metadata></svg>'
  );
  assert.equal(badJson.found, true);
  assert.equal(badJson.valid, false);
  assert.equal(badJson.assetUrn, 'mimi:ornament:broken');
});

test('extractSlugFromUrnOrInput normalizes URNs, paths, and bare slugs', () => {
  assert.equal(extractSlugFromUrnOrInput('mimi:character:celeste-doll-001'), 'celeste-doll-001');
  assert.equal(extractSlugFromUrnOrInput('/editions/ribbon-frame-02'), 'ribbon-frame-02');
  assert.equal(extractSlugFromUrnOrInput('/mints/velvet-border'), 'velvet-border');
  assert.equal(extractSlugFromUrnOrInput('my-slug'), 'my-slug');
  assert.equal(extractSlugFromUrnOrInput('   '), '');
});
