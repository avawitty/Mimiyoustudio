import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEditObjectFromSemioticSlip,
  buildEditObjectFromZineTouchpoint,
  compileEditObjectToZineCard,
  mergeLinkedEditCardsIntoZine,
  removeLinkedEditCardFromZine,
  sanitizeCardExternalUrl,
} from '../src/utils/editZineBridge';
import type { SavedSemioticSlip, ZineMetadata } from '../src/types';

function createSampleZine(): ZineMetadata {
  return {
    id: 'zine_edit_bridge_1',
    userId: 'uid_curator',
    userHandle: 'curator',
    likes: 0,
    title: 'Obsidian Tailoring Field Notes',
    tone: 'Editorial',
    timestamp: Date.now(),
    content: {
      title: 'Obsidian Tailoring Field Notes',
      tombstone: {
        title: 'Obsidian Tailoring Field Notes',
        temporal_range: '2026',
        materials: 'Heavy wool twill',
        source: 'Atelier',
        accession_note: 'Edition 01',
      },
      oracular_mirror: 'Restraint sharpens silhouette.',
      expanded_reflection: 'Study in dense wool drapery.',
      pages: [],
      voiceoverScript: '',
      ambientDirection: '',
      semioticTouchpoints: {
        object: {
          title: 'Double-Breasted Barathea Blazer',
          category: 'Tailoring',
          description: 'Structured shoulder wool barathea jacket with horn buttons.',
          provenanceOrPrice: '$680 · London Archive',
          sourceUri: 'https://archive.example.com/barathea-blazer',
          sourceLabel: 'Archive Clothier',
          imageUrl: 'https://archive.example.com/blazer.jpg',
        },
        lexicon: {
          term: 'Barathea',
          partOfSpeech: 'noun',
          definition: 'Pebbled twill wool weave prized in evening tailoring.',
        },
        inquiry: {
          fieldOrTopic: 'Pebbled Wool Structure',
          guidingQuestion: 'Why does high-twist wool hold drape longer?',
          suggestedScryQuery: 'barathea wool weave drape history',
        },
      },
    },
  };
}

test('sanitizeCardExternalUrl allows http/https and rejects javascript/data schemes', () => {
  assert.equal(sanitizeCardExternalUrl('https://shop.example.com/item'), 'https://shop.example.com/item');
  assert.equal(sanitizeCardExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeCardExternalUrl('data:text/html,<script>alert(1)</script>'), undefined);
});

test('buildEditObjectFromSemioticSlip & buildEditObjectFromZineTouchpoint ingest touchpoints with pricing and safe links', () => {
  const slip: SavedSemioticSlip = {
    id: 'slip_yellow_01',
    userId: 'uid_curator',
    slipColor: 'yellow',
    status: 'saved',
    title: 'Travertine Incense Vessel',
    subtitle: 'Object of Interest',
    body: 'Hand-turned limestone burner.',
    provenanceOrContext: '$145 · Milan Studio',
    sourceUrl: 'https://studio.example.com/travertine-vessel',
    sourceLabel: 'Milan Studio',
    zineId: 'zine_orig',
    zineTitle: 'Stone & Smoke',
    savedAt: Date.now(),
    updatedAt: Date.now(),
  };

  const fromSlip = buildEditObjectFromSemioticSlip(slip);
  assert.equal(fromSlip.provenance.sourceEcosystemKind, 'touchpoint');
  assert.equal(fromSlip.commerceOffers.length, 1);
  assert.equal(fromSlip.commerceOffers[0].price, 145);
  assert.equal(fromSlip.commerceOffers[0].merchantUrl, 'https://studio.example.com/travertine-vessel');

  const zine = createSampleZine();
  const fromZine = buildEditObjectFromZineTouchpoint(zine);
  assert.ok(fromZine);
  assert.equal(fromZine.provenance.sourceEcosystemKind, 'zine');
  assert.equal(fromZine.commerceOffers[0].price, 680);
  assert.equal(fromZine.title, 'Double-Breasted Barathea Blazer');
});

test('compileEditObjectToZineCard, mergeLinkedEditCardsIntoZine, and removeLinkedEditCardFromZine round-trip cleanly', () => {
  const zine = createSampleZine();
  const fromZine = buildEditObjectFromZineTouchpoint(zine)!;
  const compiled = compileEditObjectToZineCard(fromZine, {
    editId: 'edit_01',
    editTitle: 'Autumn Monochrome Edit',
  });

  assert.equal(compiled.cardKind, 'commerce');
  assert.equal(compiled.price, 680);
  assert.equal(compiled.sourceEditTitle, 'Autumn Monochrome Edit');

  const firstMerge = mergeLinkedEditCardsIntoZine(zine, [compiled], {
    syncPrimaryTouchpointObject: true,
  });
  assert.equal(firstMerge.addedCount, 1);
  assert.equal(firstMerge.updatedZine.content.linkedEditCards?.length, 1);
  assert.equal(
    firstMerge.updatedZine.content.semioticTouchpoints?.object.title,
    'Double-Breasted Barathea Blazer'
  );

  // Deduplicates when re-linking the same card
  const secondMerge = mergeLinkedEditCardsIntoZine(firstMerge.updatedZine, [compiled]);
  assert.equal(secondMerge.addedCount, 0);
  assert.equal(secondMerge.updatedCount, 1);
  assert.equal(secondMerge.updatedZine.content.linkedEditCards?.length, 1);

  const afterRemove = removeLinkedEditCardFromZine(secondMerge.updatedZine, compiled.id);
  assert.equal(afterRemove.content.linkedEditCards?.length, 0);
});
