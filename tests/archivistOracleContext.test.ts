import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArchivistOracleContextSnapshot,
  buildContinuumPromptFromSynthesis,
  formatSynthesisAsJson,
  synthesisToContinuumDispatch,
} from '../src/utils/archivistOracleContext';
import type { AttractionCuriositySynthesis, ZineMetadata } from '../src/types';

const sampleZine: ZineMetadata = {
  id: 'zine-porcelain-01',
  title: 'Glazed Porcelain & Ghost Mode',
  tone: 'Editorial',
  timestamp: 1730000000000,
  userId: 'user-1',
  userHandle: 'ava',
  likes: 0,
  content: {
    title: 'Glazed Porcelain & Ghost Mode',
    seedPrompt: 'Ball-jointed porcelain silhouette dissolved in double-exposure film grain',
    oracular_mirror: 'Hard ceramic permanence haunted by temporal drift.',
    structuralConclusion: 'Porcelain cladding conceals nothing when joints stay exposed.',
    coverImagePrompt: 'Zero-text studio portrait of porcelain figure with soft-focus double exposure',
    pages: [
      {
        pageNumber: 1,
        layoutType: 'editorial-spread',
        headline: 'The Mechanical Truth of Cladding',
        subhead: 'Visible joints beneath soft halation',
        bodyCopy:
          'On one side stands the glazed porcelain envelope; on the other, Ghost Mode double exposure dissolves ceramic boundaries into analog film grain.',
        imagePrompt: 'Medium format 3:4 portrait with analog halation and porcelain sheen',
      },
      {
        pageNumber: 2,
        layoutType: 'editorial-spread',
        headline: 'Load-Bearing Quietude',
        bodyCopy: 'Translucent echoes register the passage of light and time across a static form.',
        imagePrompt: 'Architectural shadow across warm archival paper',
      },
    ],
    semioticTouchpoints: [
      {
        category: 'Architecture',
        title: 'Gottfried Semper Dressing Principle',
        note: 'Cladding as structural honesty rather than disguise.',
      } as any,
    ],
    materialIndex: [
      { title: 'Glazed Bisque Porcelain' } as any,
      { title: 'Analog Halation Film Grain' } as any,
    ],
    referenceLedger: [
      {
        title: 'Cormorant Garamond Specimen',
        domain: 'fonts.google.com',
        uri: 'https://fonts.google.com/specimen/Cormorant+Garamond',
      } as any,
    ],
  } as any,
};

const sampleSynthesis: AttractionCuriositySynthesis = {
  id: 'syn-001',
  zineId: 'zine-porcelain-01',
  zineTitle: 'Glazed Porcelain & Ghost Mode',
  generatedAt: 1730000100000,
  summary:
    'The edition balances clinical ceramic restraint with spectral temporal drift, gravitating toward exposed mechanics.',
  aestheticTension: 'Glazed porcelain permanence + feral double-exposure drift',
  uniqueContrast:
    'Instead of smooth clean-girl minimalism, expose mechanical seams and optical ghosts inside warm paper.',
  archivistAnchor: 'Anchored to classical sculptural portraiture and quiet architectural typography.',
  oracleTrajectory: 'Fracture the stillness with kinetic translucent layering and raw tactile wear.',
  attractionVectors: [
    {
      label: 'Exposed Structural Seams',
      dimension: 'severity',
      intensity: 0.84,
      evidence: 'Visible shoulder and elbow ball joints in Plate 01.',
      trajectory: 'Carry overt structural joinery into garments and industrial hardware.',
    },
  ],
  curiosityPoints: [
    {
      question: 'What happens when soft-focus optical ghosts meet utilitarian heavy wool?',
      referencedMaterial: 'Plate 01 · The Mechanical Truth of Cladding',
      continuumSeed: 'Explore heavy tailored wool photographed through double-exposure glass prisms.',
    },
  ],
  audienceSignal: {
    culturalArchetype: 'Archival Minimalist Technologist',
    consumerResonance: 'Values visible craft mechanics over polished mass luxury.',
    microtrendAnchor: 'Post-clean-girl tactile surrealism',
  },
  suggestedContinuumPrompt:
    'Stage an issue contrasting rigid architectural tailoring against blurred kinetic glass reflections.',
  tags: ['porcelain-mechanics', 'optical-drift', 'archival-contrast'],
};

test('buildArchivistOracleContextSnapshot grounds dialogue in active plate and loaded materials', () => {
  const snapshot = buildArchivistOracleContextSnapshot(sampleZine, 0);
  assert.equal(snapshot.zineId, 'zine-porcelain-01');
  assert.equal(snapshot.activeSectionLabel, 'Act 01');
  assert.equal(snapshot.activePlate?.headline, 'The Mechanical Truth of Cladding');
  assert.equal(snapshot.plateInventory.length, 2);
  assert.equal(snapshot.semioticTouchpoints.length, 1);
  assert.deepEqual(snapshot.materialCues, ['Glazed Bisque Porcelain', 'Analog Halation Film Grain']);
  assert.ok(snapshot.loadedSummaryChips.includes('Act 01'));
  assert.ok(snapshot.loadedSummaryChips.includes('2 Plates'));
});

test('buildContinuumPromptFromSynthesis produces structured Continuum prompt with vectors and curiosity points', () => {
  const prompt = buildContinuumPromptFromSynthesis(sampleSynthesis, sampleZine.title);
  assert.match(prompt, /Glazed Porcelain & Ghost Mode/);
  assert.match(prompt, /Exposed Structural Seams \(severity, 84%\)/);
  assert.match(prompt, /What happens when soft-focus optical ghosts meet utilitarian heavy wool/);
  assert.match(prompt, /porcelain-mechanics/);
});

test('synthesisToContinuumDispatch and formatSynthesisAsJson output valid Continuum dispatch & strict JSON', () => {
  const dispatch = synthesisToContinuumDispatch(sampleSynthesis);
  assert.equal(dispatch.episodeCode, 'ARCHIVIST × ORACLE');
  assert.equal(dispatch.headline, sampleSynthesis.aestheticTension);
  assert.deepEqual(dispatch.motifs, sampleSynthesis.tags);

  const parsed = JSON.parse(formatSynthesisAsJson(sampleSynthesis));
  assert.equal(parsed.schema, 'mimi.continuum.attraction_vectors.v1');
  assert.equal(parsed.attractionVectors[0].intensity, 0.84);
  assert.equal(parsed.audienceSignal.culturalArchetype, 'Archival Minimalist Technologist');
});
