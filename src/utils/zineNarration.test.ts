import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ZineMetadata } from '../types';
import {
  cleanTextForNarration,
  compileFullZineNarration,
  formatNarrationDuration,
  splitProseIntoNarrationChunks,
} from './zineNarration';

describe('zineNarration compiler', () => {
  it('cleans markdown syntax and formats durations cleanly', () => {
    assert.equal(
      cleanTextForNarration('**Bold** [Link](https://example.com) and `code`'),
      'Bold Link and code'
    );
    assert.equal(formatNarrationDuration(0), '0:00');
    assert.equal(formatNarrationDuration(65), '1:05');
    assert.equal(formatNarrationDuration(125), '2:05');
  });

  it('splits long prose into sentence-bounded chunks under maxChars', () => {
    const longProse = Array.from(
      { length: 12 },
      (_, i) => `Sentence number ${i + 1} explores mineral architecture and quiet daylight.`
    ).join(' ');
    const chunks = splitProseIntoNarrationChunks(longProse, 200);
    assert.ok(chunks.length >= 3);
    for (const chunk of chunks) {
      assert.ok(chunk.length <= 200, `chunk exceeded 200 chars: ${chunk.length}`);
    }
  });

  it('compiles the entire zine sequentially from Cover through every Plate, Conclusion, and Colophon', () => {
    const sampleZine = {
      id: 'zine_narration_test',
      userId: 'user_1',
      userHandle: 'atelier_curatorial',
      authorCredit: 'Atelier Curatorial',
      title: 'The Semiotics of Mineral Surfaces',
      subtitle: 'Light, Limestone, and Quiet Tectonics',
      tone: 'Archival',
      timestamp: Date.now(),
      likes: 0,
      abstract: 'An architectural study of stone patina across coastal modernism.',
      content: {
        title: 'The Semiotics of Mineral Surfaces',
        voiceoverScript: '',
        ambientDirection: '',
        tombstone: {
          title: 'The Semiotics of Mineral Surfaces',
          temporal_range: '1964–2026',
          materials: 'Limestone, salt air, matte archival rag',
          source: 'Field Archive',
          accession_note: 'EDITION 001 // ARCHIVAL MONOGRAPH',
        },
        oracular_mirror: 'Every weathered wall remembers the sea before it remembers the mason.',
        expanded_reflection:
          'This issue traces how unsealed stone surfaces absorb seasonal light across two acts.',
        pages: [
          {
            pageNumber: 1,
            layoutType: 'editorial-spread',
            headline: 'Act I: Quarry Silence',
            subhead: 'Raw travertine in morning fog',
            bodyCopy: 'Before polish arrives, limestone carries a matte acoustic stillness.',
            imagePrompt: 'Raw travertine',
            audioNotes: 'Quiet wind over quarry stone.',
          },
          {
            pageNumber: 2,
            layoutType: 'editorial-spread',
            headline: 'Act II: Salt Patina',
            subhead: 'Coastal erosion as ornament',
            bodyCopy: 'Windborne mist carves micro-reliefs no blueprint could specify.',
            imagePrompt: 'Coastal limestone',
            epistemicSummary: 'Porosity determines tonal warmth.',
          },
        ],
        semioticTouchpoints: {
          subtitle: 'Mineral Vocabulary',
          object: {
            title: 'Limestone Porosity',
            category: 'Material',
            description: 'Functions as a visual register of humidity and age.',
          },
        },
        conclusionPlate: {
          id: 'conc_1',
          title: 'Enduring Patina',
          centralQuestionRevisited: 'How does architecture welcome time without decay?',
          keyDiscoveries: ['Unsealed stone records seasonal humidity'],
          unresolvedTensions: ['Preservation versus weathering'],
          finalEditorialObservation: 'Stone finishes itself in time.',
        },
        colophonProvenance: {
          id: 'prov_1',
          zineId: 'zine_narration_test',
          modelId: 'gemini-4-hydrogen',
          timestamp: new Date().toISOString(),
          resolvedReferences: [],
          activeScryTags: [],
          groundingSources: [],
          summaryNote:
            'Developed through selected architectural references and creator-approved interpretations.',
        },
      },
    } as unknown as ZineMetadata;

    const compiled = compileFullZineNarration(sampleZine);

    assert.equal(compiled.zineId, 'zine_narration_test');
    assert.equal(compiled.chapters.length, 8);
    assert.deepEqual(
      compiled.chapters.map((c) => c.kind),
      ['cover', 'epigraph', 'reflection', 'plate', 'plate', 'semiotic', 'conclusion', 'colophon']
    );

    // Verify plates retain plateIndex for active reader synchronization
    assert.equal(compiled.chapters[3].plateIndex, 0);
    assert.equal(compiled.chapters[4].plateIndex, 1);
    assert.ok(compiled.chapters[3].fullText.includes('Listening note: Quiet wind over quarry stone.'));
    assert.ok(compiled.chapters[4].fullText.includes('Porosity determines tonal warmth.'));
    assert.ok(compiled.chapters[6].fullText.includes('Stone finishes itself in time.'));
    assert.ok(compiled.chapters[7].fullText.includes('Temporal range: 1964–2026'));
    assert.ok(compiled.chunks.length >= compiled.chapters.length);
    assert.ok(compiled.totalWords > 80);
    assert.ok(compiled.totalEstimatedSeconds > 20);
  });
});
