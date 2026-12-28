import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyEditorialPreset,
  derivePresentationFromTailorCalibration,
  loadTailorPresentationDefault,
  MIMI_TAILOR_PRESENTATION_UPDATED_EVENT,
  resolveEditorialPresentationTokens,
  saveTailorPresentationDefault,
} from '../src/utils/editorialPresentation';
import { prepareZineSave } from '../src/utils/zinePersistence';
import type { ZineContent } from '../src/types';

const ROOT = path.resolve(process.cwd());

test('resolveEditorialPresentationTokens translates all four presets into distinct desktop zine plate geometries', () => {
  const monograph = resolveEditorialPresentationTokens(
    applyEditorialPreset('asymmetric-monograph')
  );
  const monographP0 = monograph.getPlateGridSpans(0);
  const monographP1 = monograph.getPlateGridSpans(1);
  assert.equal(monographP0.variant, 'asymmetric-left');
  assert.equal(monographP1.variant, 'asymmetric-right');
  assert.equal(monographP0.mediaSpan, 7);
  assert.equal(monographP0.proseSpan, 5);
  assert.equal(monographP0.mediaOrder, 1);
  assert.equal(monographP1.mediaOrder, 2);
  assert.equal(monograph.isCenteredMasthead, false);

  const folio = resolveEditorialPresentationTokens(
    applyEditorialPreset('balanced-folio')
  );
  const folioP0 = folio.getPlateGridSpans(0);
  const folioP1 = folio.getPlateGridSpans(1);
  assert.equal(folioP0.variant, 'paired');
  assert.equal(folioP1.variant, 'paired');
  assert.equal(folioP0.mediaOrder, 1);
  assert.equal(folioP1.mediaOrder, 1);
  assert.equal(folio.isCenteredMasthead, true);

  const gallery = resolveEditorialPresentationTokens(
    applyEditorialPreset('gallery-plate')
  );
  const galleryP0 = gallery.getPlateGridSpans(0);
  assert.equal(galleryP0.variant, 'full-plate');
  assert.equal(galleryP0.isFullPlate, true);
  assert.equal(galleryP0.mediaSpan, 12);
  assert.equal(galleryP0.mediaAspectRatio, '16:9');

  const dossier = resolveEditorialPresentationTokens(
    applyEditorialPreset('dossier-broadsheet')
  );
  const dossierP0 = dossier.getPlateGridSpans(0);
  assert.equal(dossierP0.variant, 'essay-first');
  assert.equal(dossierP0.proseOrder, 1);
  assert.equal(dossierP0.mediaOrder, 2);
  assert.equal(dossierP0.mediaSpan, 5);
  assert.equal(dossierP0.proseSpan, 7);
  assert.equal(dossierP0.mediaAspectRatio, '4:3');
});

test('imageToTextRatio slider and independent imageCadence overrides translate cleanly to 12-column spans', () => {
  const narrowPlate = resolveEditorialPresentationTokens({
    preset: 'dossier-broadsheet',
    imageCadence: 'essay-led',
    imageToTextRatio: 30,
    symmetry: 20,
  }).getPlateGridSpans(0);
  assert.equal(narrowPlate.mediaSpan, 4);
  assert.equal(narrowPlate.proseSpan, 8);
  assert.match(narrowPlate.mediaColClass, /md:col-span-4/);
  assert.match(narrowPlate.proseColClass, /md:col-span-8/);

  const widePlate = resolveEditorialPresentationTokens({
    preset: 'asymmetric-monograph',
    imageCadence: 'cinematic-alternating',
    imageToTextRatio: 76,
    symmetry: 35,
  }).getPlateGridSpans(0);
  assert.equal(widePlate.mediaSpan, 8);
  assert.equal(widePlate.proseSpan, 4);
  assert.match(widePlate.mediaColClass, /md:col-span-8/);
  assert.match(widePlate.proseColClass, /md:col-span-4/);

  // Explicit imageCadence change overrides preset default cadence cleanly
  const galleryWithPairedCadence = resolveEditorialPresentationTokens({
    preset: 'gallery-plate',
    imageCadence: 'paired-spread',
    imageToTextRatio: 50,
    symmetry: 80,
  });
  const grid = galleryWithPairedCadence.getPlateGridSpans(0);
  assert.equal(grid.variant, 'paired');
  assert.equal(grid.isFullPlate, false);
  assert.equal(grid.mediaSpan, 6);
  assert.equal(grid.proseSpan, 6);
  assert.equal(galleryWithPairedCadence.isCenteredMasthead, true);
});

test('Tailor calibration presentation round-trips through persistence, broadcasts updates, and survives prepareZineSave', () => {
  const storage = new Map<string, string>();
  const dispatched: Array<{ type: string; detail: unknown }> = [];
  const originalWindow = (globalThis as Record<string, unknown>).window;
  const originalLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  const originalCustomEvent = (globalThis as Record<string, unknown>).CustomEvent;

  const mockStorage = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storage.set(k, v);
    },
  };
  class MockCustomEvent<T = unknown> {
    type: string;
    detail: T;
    constructor(type: string, init?: { detail?: T }) {
      this.type = type;
      this.detail = init?.detail as T;
    }
  }
  (globalThis as Record<string, unknown>).localStorage = mockStorage;
  (globalThis as Record<string, unknown>).CustomEvent = MockCustomEvent;
  (globalThis as Record<string, unknown>).window = {
    localStorage: mockStorage,
    dispatchEvent: (ev: { type: string; detail: unknown }) => {
      dispatched.push(ev);
      return true;
    },
  };

  try {
    const derived = derivePresentationFromTailorCalibration({
      editorialPresentation: {
        schemaVersion: 1,
        preset: 'dossier-broadsheet',
        typography: 'book-serif',
        spacing: 'compact',
        symmetry: 72,
        imageCadence: 'essay-led',
        imageToTextRatio: 36,
        readingMode: 'spread',
        source: 'tailor-default',
      },
    });
    const saved = saveTailorPresentationDefault(derived, 'user_tailor_test');
    const reloaded = loadTailorPresentationDefault('user_tailor_test');

    assert.equal(reloaded.preset, 'dossier-broadsheet');
    assert.equal(reloaded.typography, 'book-serif');
    assert.equal(reloaded.imageToTextRatio, 36);
    assert.equal(reloaded.readingMode, 'spread');
    assert.equal(
      dispatched.some((e) => e.type === MIMI_TAILOR_PRESENTATION_UPDATED_EVENT),
      true
    );

    const sampleContent = {
      title: 'Travertine Architecture',
      oracular_mirror: 'Silence holds the threshold.',
      expanded_reflection: 'Limestone light and shadow.',
      archetype_identity: 'The Archivist',
      editorialPresentation: saved,
      pages: [
        {
          pageNumber: 1,
          headline: 'Plate One',
          subhead: 'Act I',
          bodyCopy: 'Measured editorial prose.',
          imagePrompt: 'Minimal stone colonnade',
          layoutType: 'editorial-spread',
        },
      ],
    } as unknown as ZineContent;

    const persistedMeta = prepareZineSave(
      'user_tailor_test',
      'archivist',
      undefined,
      sampleContent,
      'Chic'
    );
    assert.equal(persistedMeta.editorialPresentation?.preset, 'dossier-broadsheet');
    assert.equal(persistedMeta.editorialPresentation?.imageToTextRatio, 36);
    assert.equal(persistedMeta.content.editorialPresentation?.readingMode, 'spread');
  } finally {
    (globalThis as Record<string, unknown>).window = originalWindow;
    (globalThis as Record<string, unknown>).localStorage = originalLocalStorage;
    (globalThis as Record<string, unknown>).CustomEvent = originalCustomEvent;
  }
});

test('Tailor desktop Layout Plate [PL-04] is full-width, anchored, and EditorialPresentationControl avoids cramped 4-up compact grid', () => {
  const tailorSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/TailorChamber.tsx'),
    'utf8'
  );
  assert.match(tailorSrc, /id="tailor-axis-04"/);
  assert.match(tailorSrc, /data-testid="tailor-layout-plate"/);
  assert.match(tailorSrc, /data-testid="tailor-preview-layout-summary"/);

  const controlSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/EditorialPresentationControl.tsx'),
    'utf8'
  );
  // Compact mode must use 2-col preset cards (sm:grid-cols-2), not cramped lg:grid-cols-4
  assert.match(controlSrc, /compact\s*\?\s*'grid grid-cols-1 sm:grid-cols-2 gap-(?:3|x-3 gap-y-4)'/);
  assert.doesNotMatch(controlSrc, /lg:grid-cols-4/);
  assert.match(controlSrc, /data-testid="editorial-spread-blueprint"/);

  const readerSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  assert.match(readerSrc, /tokens\.getPlateGridSpans\(index\)/);
  assert.match(readerSrc, /data-plate-variant=\{plateGrid\.variant\}/);
  assert.match(readerSrc, /data-media-span=\{plateGrid\.mediaSpan\}/);

  const publishedSrc = fs.readFileSync(
    path.join(ROOT, 'src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  assert.match(publishedSrc, /editionPresentationTokens\.getPlateGridSpans\(plateIdx\)/);
});
