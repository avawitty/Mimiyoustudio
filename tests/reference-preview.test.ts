import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MediaManagerDrawer } from '../src/components/MediaManagerDrawer';
import { mergeStudioAccessions } from '../src/utils/studioSubmissionCompiler';
import { enforceAccessionAndFacadeIntegrity } from '../src/utils/editorialIntelligence';
import { buildFallbackZine } from '../src/utils/zineLogic';
import { resolveReferenceUrl } from '../src/services/referenceResolver';

test('unfetched page labels render without requesting the page as an image; direct image previews remain', async () => {
  for (const url of ['https://example.com/archive', 'https://example.com/photo.jpg']) {
    const reference = await resolveReferenceUrl(url);
    const isImage = reference.type === 'external_image';
    const markup = renderToStaticMarkup(React.createElement(MediaManagerDrawer, {
      isOpen: true, onClose() {}, onAddMedia() {}, onRemoveMedia() {}, onUpdateRole() {},
      mediaItems: [{ id: reference.id, name: reference.title, type: 'image', role: 'reference',
        url: reference.url, data: '', mimeType: isImage ? 'image/jpeg' : 'text/uri-list', timestamp: 1 }],
    }));
    assert.match(markup, /unverified/);
    const imageSources = [...markup.matchAll(/<img\b[^>]*\bsrc="([^"]*)"/g)].map(match => match[1]);
    assert.equal(imageSources.includes(url), isImage);
  }
});

test('page references stay source links and cannot become cover or plate media', () => {
  const url = 'https://example.com/archival-reference';
  // Include a legacy saved link with no permissions and a stale UI publish selection.
  for (const permissions of [undefined, { analyze: true, publish: true, transform: true }]) {
    const accessions = mergeStudioAccessions([{ id: 'page-link', type: 'image', role: 'facade',
      name: 'Unverified page reference', data: '', mimeType: 'text/uri-list', url, timestamp: 1, permissions }], []);
    assert.equal(accessions[0].sourceUrl, url);
    assert.equal(accessions[0].sourceKind, 'external_url');
    assert.equal(accessions[0].mediaUrl, undefined);
    assert.equal(accessions[0].permissions.publish, false);
    assert.equal(accessions[0].permissions.transform, false);
    const issue = enforceAccessionAndFacadeIntegrity({
      zine: buildFallbackZine('Authored issue', 'Chic', 'owner'), accessions,
      touchpoints: [], commentary: [], position: { subject: 'Authored issue', thesis: 'A source link is not an illustration.',
        perspective: 'critical', intent: 'critique', editorialDepth: 'essay' },
    });
    assert.notEqual(issue.coverMediaUrl, url);
    assert.ok(issue.pages.every(page => page.originalMediaUrl !== url));
  }
});
