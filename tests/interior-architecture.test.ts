import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CHAMBER_ARCHITECTURE, INTERIOR_TYPOLOGIES, type InteriorChamberId } from '../src/data/chamberArchitecture';
import { CHAPTERS_REGISTRY } from '../src/components/RibbonIndex';
import { ChamberInterior, ChamberInstruments } from '../src/components/ChamberInterior';

test('all fourteen canonical chambers inherit one of six interiors without new route identifiers', () => {
  assert.equal(Object.keys(INTERIOR_TYPOLOGIES).length, 6);
  assert.deepEqual(Object.keys(CHAMBER_ARCHITECTURE).sort(), CHAPTERS_REGISTRY.map(chapter => chapter.id).sort());
  for (const id of Object.keys(CHAMBER_ARCHITECTURE) as InteriorChamberId[]) {
    const interior = CHAMBER_ARCHITECTURE[id];
    const html = renderToStaticMarkup(React.createElement(ChamberInterior, { chamber: id, 'aria-label': `Working ${id}` }, 'Authored work'));
    assert.ok(html.includes(`data-interior="${interior.typology}"`));
    assert.ok(html.includes(`data-chamber="${id}"`));
    assert.ok(html.includes(`aria-label="Working ${id}"`));
    assert.ok(html.includes('Authored work'));
    assert.ok(interior.independent.length > 20);
  }
});

test('contextual instruments are native, initially closed and preserve their working children', () => {
  const html = renderToStaticMarkup(React.createElement(ChamberInstruments, { label: 'Evidence', children: React.createElement('button', { type: 'button' }, 'Inspect artifact') }));
  assert.ok(html.startsWith('<details'));
  assert.ok(html.includes('<summary>Evidence</summary>'));
  assert.ok(html.includes('Inspect artifact'));
  assert.ok(!html.includes(' open=""'));
});

test('private Edit preview never offers a demo-token embed as a publication', async () => {
  const { EmbedPreviewModal } = await import('../src/components/EmbedPreviewModal');
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'https://example.com' } } });
  try {
    const html = renderToStaticMarkup(React.createElement(EmbedPreviewModal, {
      isOpen: true, onClose() {}, report: {
        id: 'private_edit', ownerId: 'owner', title: 'Private thesis', inquiryQuestion: 'Question', editorialThesis: 'Authored private draft',
        sourceSnapshotIds: [], motifs: [], tensions: [], recommendations: [], productMentions: [],
        status: 'draft', visibility: 'private', version: 1, createdAt: '2026-11-24', updatedAt: '2026-11-24',
      },
    }));
    assert.ok(html.includes('No published embed is available'));
    assert.ok(!html.includes('mimi_demo_token'));
    assert.ok(!html.includes('&lt;iframe'));
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
