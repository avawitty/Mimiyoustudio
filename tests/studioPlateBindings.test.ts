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

test('each plate can reference any selected Doll Passport subject and multiple dolls simultaneously', () => {
  const SECOND_DOLL = {
    id: 'doll_sora_02',
    ownerId: 'user_test',
    name: 'Sora',
    starTag: '*Sora',
    summary: 'Second archival doll',
    canonicalPortraitUrl: '/assets/dolls/sora_portrait.png',
    manifestations: [
      {
        id: 'manif_silver_01',
        label: 'Silver Halide Nocturne',
        recipeName: 'Silver Halide',
        derivativeAssetUrl: '/assets/dolls/sora_silver.png',
        approvalState: 'approved',
        createdAt: Date.now(),
      },
    ],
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

  const mimiRef = resolveVerifiedDollConditioning(SAMPLE_DOLL, null)!;
  const soraRef = resolveVerifiedDollConditioning(SECOND_DOLL, null)!;
  const soraManifRef = resolveVerifiedDollConditioning(SECOND_DOLL, 'manif_silver_01')!;
  assert.ok(mimiRef.isVerifiedImageBound);
  assert.ok(soraRef.isVerifiedImageBound);
  assert.ok(soraManifRef.isVerifiedImageBound);

  const bindings = createDefaultPlateBindings({
    dollBinding: mimiRef,
    includeSubject: true,
  });

  // Cover references ONLY Sora (different from Studio default Mimi)
  bindings[0] = {
    ...bindings[0],
    includeSubject: true,
    subjectRefs: [soraRef],
    subjectDollId: soraRef.dollId,
    subjectLabel: soraRef.dollName,
    subjectImageUrl: soraRef.conditioningImageUrl,
  };

  // Act I references MULTIPLE dolls from Doll Passport simultaneously: Mimi + Sora · Silver Halide Nocturne
  bindings[1] = {
    ...bindings[1],
    includeSubject: true,
    subjectRefs: [mimiRef, soraManifRef],
    subjectDollId: mimiRef.dollId,
    subjectLabel: 'Mimi + Sora · Silver Halide Nocturne',
    subjectImageUrl: mimiRef.conditioningImageUrl,
  };

  // Act II has Subject Off
  bindings[2] = {
    ...bindings[2],
    includeSubject: false,
    subjectRefs: [],
  };

  const compiled = compileStudioInheritanceDirectives({
    inheritanceState: null,
    standalonePlateBindings: bindings,
    standaloneDollBinding: mimiRef,
    availableDolls: [SAMPLE_DOLL, SECOND_DOLL],
    activeTreatment: SAMPLE_TREATMENT,
  });

  assert.equal(compiled.plateReferencesBySlot.cover.length, 1);
  assert.equal(compiled.plateReferencesBySlot.cover[0].specimenId, 'doll_sora_02');

  assert.equal(compiled.plateReferencesBySlot.act_1.length, 2);
  assert.deepEqual(
    compiled.plateReferencesBySlot.act_1.map((r) => r.specimenId),
    ['doll_mimi_01', 'doll_sora_02::manif_silver_01']
  );

  assert.equal(compiled.plateReferencesBySlot.act_2.length, 0);
  assert.match(compiled.promptAppendix, /Subjects\(2\)=Mimi \[verified image\] \+ Sora · Silver Halide Nocturne \[verified image\]/);
  assert.ok(compiled.checkpointSummary.doubleTreatmentCautions.length >= 1);

  const baseZine: ZineContent = {
    title: 'Multi-Doll Editorial Issue',
    subtitle: 'Passport Study',
    abstract: 'Abstract',
    pages: [
      { pageNumber: 1, heading: 'Act I', body: 'Body 1', imagePrompt: 'Dual portrait study' },
      { pageNumber: 2, heading: 'Act II', body: 'Body 2', imagePrompt: 'Architectural hallway' },
    ],
  } as unknown as ZineContent;

  const enriched = applyStudioBindingsToZineContent({
    content: baseZine,
    inheritanceState: null,
    standalonePlateBindings: bindings,
    standaloneDollBinding: mimiRef,
    availableDolls: [SAMPLE_DOLL, SECOND_DOLL],
    availableTreatments: [SAMPLE_TREATMENT],
    activeTreatment: SAMPLE_TREATMENT,
  });

  assert.equal(enriched.coverConditioningReferences?.length, 1);
  assert.equal(enriched.coverConditioningReferences?.[0].specimenId, 'doll_sora_02');
  assert.equal(enriched.pages[0].references?.length, 2);
  assert.equal(enriched.pages[0].studioPlateBinding?.subjectRefs?.length, 2);
  assert.equal(enriched.pages[1].references, undefined);
});

