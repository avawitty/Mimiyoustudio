import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyStudioBindingsToZineContent,
  compileStudioInheritanceDirectives,
  createDefaultPlateBindings,
  resolveVerifiedDollConditioning,
} from '../src/utils/studioInheritance';
import type { DollRecord, TreatmentRecipe, ZineContent } from '../src/types';

const SAMPLE_DOLL = {
  id: 'doll_mimi_01',
  ownerId: 'user_test',
  name: 'Mimi',
  starTag: '*Mimi',
  summary: 'Archival specimen doll',
  canonicalPortraitUrl: '/assets/dolls/mimi_portrait.png',
  characterMeta: {
    likenessUsage: {
      allowSelfGeneration: true,
      allowProfileAvatar: true,
      allowPublication: false,
      friendAccessMode: 'private_only',
    },
  },
  createdAt: Date.now(),
  updatedAt: Date.now(),
} as unknown as DollRecord;

const SAMPLE_TREATMENT = {
  id: 'omni_biofragment_merge',
  name: 'Biofragment Merge',
  catalogueCode: 'TN-03',
  description: 'Rococo futurism chromatic treatment',
  createdAt: Date.now(),
  updatedAt: Date.now(),
} as TreatmentRecipe;

test('standalone Studio plate bindings compile all 4 slots with subject, wardrobe, treatment, and scene', () => {
  const dollBinding = resolveVerifiedDollConditioning(SAMPLE_DOLL, null);
  assert.ok(dollBinding?.isVerifiedImageBound);

  const bindings = createDefaultPlateBindings({
    dollBinding,
    includeSubject: true,
    wardrobeCues: [
      { id: 'wardrobe_coat_01', label: 'Raw Silk Trench · Margiela' },
      { id: 'wardrobe_boot_02', label: 'Sculpted Tabi · Atelier' },
    ],
    primaryTreatmentId: SAMPLE_TREATMENT.id,
    primaryTreatmentLabel: SAMPLE_TREATMENT.name,
    includeTreatment: true,
  });

  assert.equal(bindings.length, 4);
  bindings[0].sceneNote = 'Mimi awakens inside a mauve Rococo Futurism biofragment capsule.';
  bindings[1].wardrobeCueId = 'wardrobe_coat_01';
  bindings[1].wardrobeLabel = 'Raw Silk Trench · Margiela';
  bindings[1].treatmentMode = 'override';
  bindings[1].treatmentRecipeId = SAMPLE_TREATMENT.id;
  bindings[1].treatmentLabel = SAMPLE_TREATMENT.name;
  bindings[1].sceneNote = 'Windowside chiaroscuro profile study.';

  const compiled = compileStudioInheritanceDirectives({
    inheritanceState: null,
    standalonePlateBindings: bindings,
    standaloneDollBinding: dollBinding,
    activeTreatment: SAMPLE_TREATMENT,
  });

  assert.equal(compiled.plateReferencesBySlot.cover.length, 1);
  assert.equal(compiled.plateReferencesBySlot.act_1.length, 1);
  assert.equal(compiled.plateReferencesBySlot.act_2.length, 1);
  assert.equal(compiled.plateReferencesBySlot.conclusion.length, 0);
  assert.match(compiled.promptAppendix, /\[PRE-GENERATION PLATE BINDINGS\]/);
  assert.match(compiled.promptAppendix, /Wardrobe="Raw Silk Trench · Margiela"/);
  assert.match(compiled.promptAppendix, /Scene="Mimi awakens inside a mauve Rococo Futurism biofragment capsule\."/);
  assert.ok(compiled.checkpointSummary.plateBindingsSummary);
});

test('applyStudioBindingsToZineContent attaches standalone plate bindings, references, and wardrobe cues onto generated plates', () => {
  const dollBinding = resolveVerifiedDollConditioning(SAMPLE_DOLL, null);
  const bindings = createDefaultPlateBindings({
    dollBinding,
    includeSubject: true,
    wardrobeCues: [{ id: 'wardrobe_coat_01', label: 'Raw Silk Trench · Margiela' }],
  });
  bindings[1].sceneNote = 'Close botanical glass study';

  const baseZine: ZineContent = {
    title: 'Standalone Studio Entry',
    subtitle: 'Edition Test',
    abstract: 'Abstract',
    pages: [
      { pageNumber: 1, heading: 'Act I', body: 'Body 1', imagePrompt: 'Editorial studio frame' },
      { pageNumber: 2, heading: 'Act II', body: 'Body 2', imagePrompt: 'Architectural hallway' },
      { pageNumber: 3, heading: 'Conclusion', body: 'Body 3', imagePrompt: 'Quiet still life' },
    ],
  } as unknown as ZineContent;

  const enriched = applyStudioBindingsToZineContent({
    content: baseZine,
    inheritanceState: null,
    standalonePlateBindings: bindings,
    standaloneDollBinding: dollBinding,
    availableTreatments: [SAMPLE_TREATMENT],
    activeTreatment: SAMPLE_TREATMENT,
  });

  assert.equal(enriched.studioPlateBindings?.length, 4);
  assert.equal(enriched.coverConditioningReferences?.length, 1);
  assert.equal(enriched.pages[0].references?.length, 1);
  assert.match(enriched.pages[0].imagePrompt || '', /Wardrobe: Raw Silk Trench · Margiela/);
  assert.match(enriched.pages[0].imagePrompt || '', /Scene direction: Close botanical glass study/);
});
