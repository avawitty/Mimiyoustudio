import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyStudioBindingsToZineContent,
  compileStudioInheritanceDirectives,
  createDefaultPlateBindings,
  resolveVerifiedDollConditioning,
} from '../src/utils/studioInheritance';
import {
  attachUploadedImageToDollPassport,
  buildAutoDollRecordFromMention,
  extractAutoDollMentionsFromText,
} from '../src/utils/dollPassport';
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

test('pre-generation plate bindings serve directly as Cover & Act image generation prompts and seed prompt history', async () => {
  const { collectZineBatchImageTargets } = await import('../src/utils/zineBatchImages');
  const bindings = createDefaultPlateBindings({
    wardrobeCues: [{ id: 'wardrobe_coat_01', label: 'Raw Silk Trench' }],
  });

  // Cover uses Direct Prompt mode (default when imagePrompt is provided)
  bindings[0].imagePrompt = 'Porcelain portrait framed by rain-streaked greenhouse glass, soft daylight';
  bindings[0].promptMode = 'direct';

  // Act I uses Direct Prompt mode
  bindings[1].imagePrompt = 'Empty travertine gallery bench with a single folded silk coat';
  bindings[1].promptMode = 'direct';

  // Act II uses Oracle Seed mode (blends with the generated prompt)
  bindings[2].imagePrompt = 'Twilight reflection in shallow water';
  bindings[2].promptMode = 'oracle_seed';

  const compiled = compileStudioInheritanceDirectives({
    inheritanceState: null,
    standalonePlateBindings: bindings,
  });
  assert.match(compiled.promptAppendix, /DirectImagePrompt="Porcelain portrait framed by rain-streaked greenhouse glass, soft daylight"/);
  assert.match(compiled.promptAppendix, /OraclePromptSeed="Twilight reflection in shallow water"/);

  const baseZine: ZineContent = {
    title: 'Oracle Zine',
    subtitle: 'Fortune Study',
    abstract: 'Abstract',
    coverImagePrompt: 'Generic model-written cover prompt',
    pages: [
      { pageNumber: 1, headline: 'Act I', bodyCopy: 'Body 1', layoutType: 'editorial-spread', imagePrompt: 'Generic Act I prompt' },
      { pageNumber: 2, headline: 'Act II', bodyCopy: 'Body 2', layoutType: 'editorial-spread', imagePrompt: 'Oracle woven architectural twilight' },
    ],
  } as unknown as ZineContent;

  const enriched = applyStudioBindingsToZineContent({
    content: baseZine,
    standalonePlateBindings: bindings,
  });

  // Direct prompts replace generic prompts & seed localized promptHistory
  assert.match(enriched.coverImagePrompt || '', /^Porcelain portrait framed by rain-streaked greenhouse glass, soft daylight/);
  assert.doesNotMatch(enriched.coverImagePrompt || '', /Generic model-written cover prompt/);
  assert.equal(enriched.coverPromptHistory?.[0]?.label, 'Pre-Gen Plate Binding');

  assert.match(enriched.pages[0].imagePrompt, /^Empty travertine gallery bench with a single folded silk coat/);
  assert.doesNotMatch(enriched.pages[0].imagePrompt, /Generic Act I prompt/);
  assert.equal(enriched.pages[0].promptHistory?.[0]?.label, 'Pre-Gen Plate Binding');

  // Oracle Seed mode blends user seed with oracle prompt
  assert.match(enriched.pages[1].imagePrompt, /Twilight reflection in shallow water/);
  assert.match(enriched.pages[1].imagePrompt, /Oracle woven architectural twilight/);

  const targets = collectZineBatchImageTargets({
    id: 'zine_oracle_1',
    userId: 'user_1',
    userHandle: 'subject_01',
    title: 'Oracle Zine',
    tone: 'Editorial' as any,
    timestamp: Date.now(),
    likes: 0,
    content: enriched,
    coverImagePrompt: enriched.coverImagePrompt,
  });
  const coverTarget = targets.find((t) => t.key === 'cover');
  const act1Target = targets.find((t) => t.key === 'page_0');
  assert.match(coverTarget?.prompt || '', /Porcelain portrait framed by rain-streaked greenhouse glass/);
  assert.match(act1Target?.prompt || '', /Empty travertine gallery bench with a single folded silk coat/);
});

test('extractAutoDollMentionsFromText finds new @/* persona mentions while skipping existing dolls, emails, markdown, and excluded wardrobe tokens', () => {
  const prompt =
    'Cast *MimiSupermodel and @Vesper_02 beside *Mimi in @wool-trench under *soft* lighting, **bold** contrast, contact editor@mimi.you.';
  const mentions = extractAutoDollMentionsFromText(prompt, [SAMPLE_DOLL], ['@wool-trench']);

  assert.equal(mentions.length, 2);
  assert.equal(mentions[0].rawToken, '*MimiSupermodel');
  assert.equal(mentions[0].displayName, 'Mimi Supermodel');
  assert.equal(mentions[0].starTag, '*MimiSupermodel');
  assert.equal(mentions[1].rawToken, '@Vesper_02');
  assert.equal(mentions[1].displayName, 'Vesper 02');
  assert.equal(mentions[1].starTag, '*Vesper_02');
});

test('attachUploadedImageToDollPassport registers uploaded plate ref on existing Doll Passport or mints Auto-Doll for new mention', () => {
  const sampleDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0X8AAAAASUVORK5CYII=';

  const attachedExisting = attachUploadedImageToDollPassport({
    dataUrl: sampleDataUrl,
    fileName: 'midnight_salon_portrait.png',
    uid: 'user_test',
    targetDoll: SAMPLE_DOLL,
    slotLabel: 'Cover',
    editionSlug: 'omni-loop-002-supermodel-cult',
  });
  assert.equal(attachedExisting.createdNewDoll, false);
  assert.equal(attachedExisting.doll.id, SAMPLE_DOLL.id);
  assert.equal(attachedExisting.manifestation.allowPublication, false);
  assert.equal(attachedExisting.manifestation.role, 'haute_editorial');
  assert.equal(attachedExisting.doll.stamps?.[0]?.editionSlug, 'omni-loop-002-supermodel-cult');

  const attachedNewMention = attachUploadedImageToDollPassport({
    dataUrl: sampleDataUrl,
    fileName: 'vesper_cover.png',
    uid: 'user_test',
    targetDoll: SAMPLE_DOLL,
    slotLabel: 'Cover',
    editionSlug: 'omni-loop-002-supermodel-cult',
    autoMention: {
      rawToken: '@Vesper_02',
      handle: 'Vesper_02',
      displayName: 'Vesper 02',
      starTag: '*Vesper_02',
      contextExcerpt: 'Cast @Vesper_02 in the midnight Parisian salon',
    },
  });
  assert.equal(attachedNewMention.createdNewDoll, true);
  assert.equal(attachedNewMention.doll.name, 'Vesper 02');
  assert.equal(attachedNewMention.doll.starTag, '*Vesper_02');
  assert.equal(attachedNewMention.doll.canonicalPortraitUrl, sampleDataUrl);
  assert.equal(attachedNewMention.doll.characterMeta?.likenessUsage?.allowProfileAvatar, false);
  assert.equal(attachedNewMention.doll.passport.usagePermissions?.allowPublication, false);

  const textOnlyMentionDoll = buildAutoDollRecordFromMention({
    mention: {
      rawToken: '*MimiSupermodel',
      handle: 'MimiSupermodel',
      displayName: 'Mimi Supermodel',
      starTag: '*MimiSupermodel',
    },
    uid: 'user_test',
  });
  assert.equal(textOnlyMentionDoll.name, 'Mimi Supermodel');
  assert.equal(textOnlyMentionDoll.source, 'zine_mention_auto');
  assert.equal(textOnlyMentionDoll.visibility, 'private');
});



