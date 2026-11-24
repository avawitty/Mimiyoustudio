import test from 'node:test';
import assert from 'node:assert/strict';
import { assertReviewedPublicationSource } from './publicationSource';
import type { ZineMetadata } from '../types';
const issue = { id: 'source', userId: 'alice', title: 'Reviewed', content: { title: 'Reviewed', pages: [] } } as unknown as ZineMetadata;
test('publication requires the reviewed saved source without rewriting newer editions or crossing owners', () => {
  assert.doesNotThrow(() => assertReviewedPublicationSource(issue, structuredClone(issue)));
  assert.doesNotThrow(() => assertReviewedPublicationSource(issue, { ...issue, content: { pages: [], title: 'Reviewed' } } as unknown as ZineMetadata));
  assert.throws(() => assertReviewedPublicationSource(issue), /Save this exact edition/);
  assert.throws(() => assertReviewedPublicationSource(issue, { ...issue, title: 'Newer saved work' }), /not been overwritten/);
  assert.throws(() => assertReviewedPublicationSource(issue, { ...issue, userId: 'bob' }), /not been overwritten/);
});
