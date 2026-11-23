import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDynamicRefractionAudit, calculatePocketCapacity } from './zineLogic';
import { PocketItem } from '../types';

test('generateDynamicRefractionAudit produces dynamic diagnosis title from collection items', () => {
  const surveillanceItems: PocketItem[] = [
    {
      id: 'pkt_surv_01',
      userId: 'test_u',
      type: 'image',
      savedAt: Date.now(),
      content: {
        prompt: '35mm silver halide medium-format surveillance camera rotunda, travertine reveal joint',
        aspectRatio: '1:1',
      },
    },
    {
      id: 'pkt_surv_02',
      userId: 'test_u',
      type: 'zine_card',
      savedAt: Date.now(),
      content: {
        zineTitle: 'The Fourth Wall Proscenium',
        zineArchetype: 'The Fourth Wall Director',
      },
    },
  ];

  const audit = generateDynamicRefractionAudit(surveillanceItems, {
    type: 'selected',
    itemIds: ['pkt_surv_01', 'pkt_surv_02'],
  });

  // Diagnostic title is dynamically generated based on items
  assert.ok((audit.diagnosisTitle || '').length > 5);
  assert.match(audit.diagnosisTitle || '', /Surveillance|Halide|Proscenium|Melancholia/i);

  // Distinct observed characteristics vs interpretive hypotheses
  assert.ok(audit.observedCharacteristics);
  assert.ok(audit.observedCharacteristics.materialsAndTextures.length > 0);
  assert.ok(
    audit.observedCharacteristics.materialsAndTextures.some((m: string) =>
      m.includes('silver halide') || m.includes('travertine')
    )
  );

  assert.ok(audit.interpretiveHypotheses);
  assert.ok(audit.interpretiveHypotheses.curatorialIntent.includes('Mimi'));
  assert.equal(audit.interpretiveHypotheses.culturalArchetype, 'The Fourth Wall Director');

  // Exact traceability citing source IDs
  assert.deepEqual(audit.sourceItemIds, ['pkt_surv_01', 'pkt_surv_02']);
  assert.equal(audit.scope?.type, 'selected');
});

test('generateDynamicRefractionAudit generates distinctive title for romantic epistolary collection', () => {
  const romanticItems: PocketItem[] = [
    {
      id: 'pkt_rom_01',
      userId: 'test_u',
      type: 'omen',
      savedAt: Date.now(),
      content: {
        omenText: 'Can I tell you a secret? Every whisper in the velvet confessional becomes a monument.',
      },
    },
    {
      id: 'pkt_rom_02',
      userId: 'test_u',
      type: 'zine_card',
      savedAt: Date.now(),
      content: {
        zineTitle: 'Bloom of the Unspoken Nocturne',
        zineArchetype: 'The Somnambulist',
      },
    },
  ];

  const audit = generateDynamicRefractionAudit(romanticItems, {
    type: 'folder',
    folderId: 'folder_omens',
    folderName: 'Omens',
    itemIds: ['pkt_rom_01', 'pkt_rom_02'],
  });

  assert.match(audit.diagnosisTitle || '', /Somnambulist|Epistolary|Bloom|Nocturne/i);
  assert.equal(audit.interpretiveHypotheses?.culturalArchetype, 'The Somnambulist');
  assert.deepEqual(audit.sourceItemIds, ['pkt_rom_01', 'pkt_rom_02']);
});

test('calculatePocketCapacity is uncapped and supports pagination', () => {
  const cap = calculatePocketCapacity(78);
  assert.equal(cap.isFull, false);
  assert.equal(cap.totalIndexed, 78);
  assert.equal(cap.remaining, Infinity);
});
