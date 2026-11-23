import { test, describe } from 'node:test';
import assert from 'node:assert';
import { CHAPTERS_REGISTRY } from '../src/components/RibbonIndex.tsx';
import { EditReport } from '../src/types.ts';

describe('Mimi Folio Navigation & The Edit Architecture Tests', () => {
  test('Ribbon Index registry contains all 14 indexed chambers including The Edit, Wardrobe, and The Colophon', () => {
    assert.strictEqual(CHAPTERS_REGISTRY.length, 14);
    
    const wardrobe = CHAPTERS_REGISTRY.find((c) => c.id === 'wardrobe');
    assert.ok(wardrobe, 'The Wardrobe chamber must exist in Ribbon Index');
    assert.strictEqual(wardrobe?.code, '11');
    assert.strictEqual(wardrobe?.phase, 'Create');

    const theEdit = CHAPTERS_REGISTRY.find((c) => c.id === 'the_edit');
    assert.ok(theEdit, 'The Edit chamber must exist in Ribbon Index');
    assert.strictEqual(theEdit?.code, '10');
    assert.strictEqual(theEdit?.phase, 'Refine');

    const colophon = CHAPTERS_REGISTRY.find((c) => c.id === 'colophon');
    assert.ok(colophon, 'The Colophon chamber must exist in Ribbon Index');
    assert.strictEqual(colophon?.code, '13');
    assert.strictEqual(colophon?.phase, 'Origin');

    const studio = CHAPTERS_REGISTRY.find((c) => c.id === 'studio');
    assert.ok(studio);
    assert.strictEqual(studio?.code, '01');

    const dossier = CHAPTERS_REGISTRY.find((c) => c.id === 'dossier');
    assert.ok(dossier);
    assert.strictEqual(dossier?.code, '00');
  });

  test('EditReport contract separates observed facts from curatorial opinions', () => {
    const sampleReport: EditReport = {
      id: 'test_report_01',
      ownerId: 'curator_test',
      sourceSnapshotIds: ['art_1', 'art_2'],
      title: 'Monograph of Wool & Travertine',
      inquiryQuestion: 'Can raw selvage outerwear express architectural permanence?',
      editorialThesis: 'Materiality asserts sovereignty when stripped of ornament.',
      motifs: [
        {
          id: 'm1',
          label: 'Brutalist Monasticism',
          confidenceBand: 'established',
          evidenceArtifactIds: ['art_1'],
          editorialCommentary: 'Dense virgin wool unadorned by lining or shoulder structure.',
        },
      ],
      tensions: ['Heavy Wool vs Fluid Silk Lining'],
      recommendations: [
        {
          id: 'r1',
          action: 'Feature raw selvage edges in digital lookbook',
          rationale: 'Evidence of authentic textile craftsmanship.',
          category: 'positioning',
          evidenceArtifactIds: ['art_1'],
        },
      ],
      productMentions: [
        {
          productTitle: 'Raw Edge Duster Coat',
          brandOrMaker: 'Atelier Scarpa',
          observedFacts: ['100% boiled Italian virgin wool', 'Raw unhemmed cuffs'],
          curatorialOpinion: 'An uncompromising volume that commands negative space.',
          sourceUrl: 'https://example.com/duster',
        },
      ],
      status: 'approved',
      visibility: 'public',
      embedToken: 'mimi_test_token_123',
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    assert.strictEqual(sampleReport.motifs[0].confidenceBand, 'established');
    assert.strictEqual(sampleReport.productMentions[0].observedFacts.length, 2);
    assert.ok(sampleReport.productMentions[0].curatorialOpinion.includes('uncompromising volume'));
    assert.strictEqual(sampleReport.status, 'approved');
  });
});
