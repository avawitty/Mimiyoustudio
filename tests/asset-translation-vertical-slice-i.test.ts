import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  ASCENSION_REFERENCE_CATEGORIES,
  VISUAL_REFERENCE_ROLES,
  buildDerivativeLineage,
  buildReferencePassport,
  compileAssetTranslationContext,
  getAscensionDrawerSelections,
  getProviderCapabilityMatrix,
  isRealVisualMediaUrl,
  isServerResolvableVisualInput,
  removeAscensionSelection,
  resolvePocketAsset,
  toPlateReferenceFromCanonical,
  upsertAscensionSelection,
} from '../src/utils/assetTranslation';
import { prepareProviderTranslationPayload } from '../src/utils/providerTranslationAdapter';
import { projectPublicAperture } from '../src/utils/publicAperture';
import { normalizeEndpointPolicyKey } from '../src/services/aiAccessControl';
import {
  BrandLikenessOverlayConfig,
  PocketItem,
  TailorStudioGuideConfig,
  TreatmentRecipe,
  ZineMetadata,
} from '../src/types';

// Minimal in-memory localStorage mock for Node test runner
const memoryStorage = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => memoryStorage.get(key) ?? null,
  setItem: (key: string, val: string) => {
    memoryStorage.set(key, String(val));
  },
  removeItem: (key: string) => {
    memoryStorage.delete(key);
  },
  clear: () => {
    memoryStorage.clear();
  },
};

(globalThis as any).window = {
  localStorage: mockLocalStorage,
};
(globalThis as any).localStorage = mockLocalStorage;

const VALID_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const SYNTHETIC_SVG_DATA_URL =
  'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E';

const SAMPLE_POCKET_ITEM: PocketItem = {
  id: 'pkt_obsidian_vase_01',
  userId: 'user_test_1',
  savedAt: 1732500000000,
  type: 'image',
  source: 'curatorial_salon',
  content: {
    plateHeadline: 'Brutalist Obsidian Amphora',
    imageUrl: VALID_PNG_DATA_URL,
    prompt: 'Sculptural matte obsidian ceramic amphora resting on raw limestone plinth',
    colors: ['#141413', '#B8AFA4', '#109E6C'],
  },
};

const SAMPLE_BRAND_OVERLAY: BrandLikenessOverlayConfig = {
  enabled: true,
  brandName: 'Maison Solitude',
  brandThesis: 'Monastic luxury with patinated bronze accents and archival paper grain.',
  primarySwatch: '#141413',
  accentSwatch: '#109E6C',
};

const SAMPLE_TAILOR_GUIDE: TailorStudioGuideConfig = {
  enabled: true,
  applyToText: true,
  applyToSuggestions: true,
  applyToImages: true,
  applyBrandLikeness: false,
  styleDna: {
    summaryStatement: 'Architectural quietude with dry tactile contrast.',
    visualDirection: 'Monolithic brutalist geometry with diffused daylight.',
    paletteHexes: ['#141413', '#B8AFA4'],
    materialDirectives: ['honed limestone', 'matte obsidian ceramic'],
    negativeConstraints: ['neon cyber glow'],
    compiledPromptBlock: 'Monolithic brutalist geometry with diffused daylight and matte obsidian ceramic.',
  },
};

const SAMPLE_MONO_TREATMENT: TreatmentRecipe = {
  id: 'treat_silver_gelatin',
  name: 'Silver Gelatin Monochrome',
  description: 'High-contrast black and white darkroom print with fine silver halide grain.',
  version: 2,
  parameters: {},
  createdAt: Date.now(),
  modelTransformPrompt:
    'Render as desaturated black and white silver gelatin monochrome archival photograph.',
  status: 'approved',
};

function decodeDataUriInline(imageInput: string) {
  const match = imageInput.match(/^data:(image\/[a-z]+);base64,(.+)$/i);
  if (!match) {
    throw new Error('Unsupported inline media payload.');
  }
  return { mimeType: match[1], data: match[2] };
}

describe('MIMI::YOU Canonical Asset Translation — Vertical Slice I (AT-001 to AT-025)', () => {
  beforeEach(() => {
    memoryStorage.clear();
  });

  it('AT-001 / AT-002: resolves Pocket asset by canonical ID without duplicating source and defaults Ascension staging to attached/inactive', () => {
    const resolved = resolvePocketAsset(SAMPLE_POCKET_ITEM);
    assert.equal(resolved.objectId, SAMPLE_POCKET_ITEM.id);
    assert.equal(resolved.sourceCollection, 'pocket');
    assert.equal(resolved.hasRealVisualMedia, true);
    assert.equal(resolved.permissions.allowGeneration, true);
    assert.equal(resolved.permissions.allowPublication, false);
    assert.equal(resolved.permissions.visibility, 'private');

    // Stage into Ascension Drawer: defaults to attached (activeForGeneration: false)
    const staged = upsertAscensionSelection('user_test_1', resolved);
    assert.equal(staged.length, 1);
    assert.equal(staged[0].objectId, SAMPLE_POCKET_ITEM.id);
    assert.equal(staged[0].activeForGeneration, false);
    assert.equal(staged[0].roleAssignmentOrigin, 'suggested');

    // Explicitly assign role & activate
    const updated = upsertAscensionSelection('user_test_1', resolved, {
      role: 'object',
      referenceCategory: 'visual',
      activeForGeneration: true,
      preserveDirectives: ['Preserve amphora silhouette', 'Preserve matte basalt glaze'],
    });
    assert.equal(updated.length, 1);
    assert.equal(updated[0].role, 'object');
    assert.equal(updated[0].roleAssignmentOrigin, 'explicit');
    assert.equal(updated[0].activeForGeneration, true);

    // Removing from Ascension Drawer never mutates or deletes the underlying Pocket record
    const afterRemove = removeAscensionSelection(
      'user_test_1',
      SAMPLE_POCKET_ITEM.id,
      'pocket'
    );
    assert.equal(afterRemove.length, 0);
    assert.equal(getAscensionDrawerSelections('user_test_1').length, 0);
    assert.equal(SAMPLE_POCKET_ITEM.content.imageUrl, VALID_PNG_DATA_URL);
  });

  it('AT-003 / AT-004: supports all 10 Visual Reference Roles, 6 Ascension Categories, and builds unified Human + JSON + JSON-LD Reference Passport', () => {
    assert.equal(VISUAL_REFERENCE_ROLES.length, 10);
    assert.equal(ASCENSION_REFERENCE_CATEGORIES.length, 6);

    const asset = resolvePocketAsset(SAMPLE_POCKET_ITEM);
    const passport = buildReferencePassport({
      asset,
      role: 'object',
      roleAssignmentOrigin: 'explicit',
      referenceCategory: 'visual',
      activeForGeneration: true,
      translationMode: 'translation',
      destinationType: 'ZineImagePlate',
      editionId: 'zine_01',
      plateId: 'plate_01',
    });

    assert.equal(passport.source.canonicalObjectId, SAMPLE_POCKET_ITEM.id);
    assert.equal(passport.conditioning.intendedRole, 'object');
    assert.equal(passport.conditioning.referenceCategory, 'visual');
    assert.equal(passport.providerTranslation.status, 'native_visual_input');
    assert.equal(passport.providerTranslation.nativeVisualInputSupported, true);
    assert.equal(passport.providerTranslation.nativeWeightingSupported, false);
    assert.equal(passport.providerTranslation.loraLikenessGuaranteed, false);

    // Canonical JSON & JSON-LD derive from the exact same canonical object
    assert.equal(
      passport.canonicalJson.source.canonicalObjectId,
      passport.source.canonicalObjectId
    );
    assert.equal(passport.jsonLd.identifier, passport.source.canonicalObjectId);
    assert.equal(passport.jsonLd['mimi:referenceRole'], 'object');
    assert.equal(passport.jsonLd['mimi:providerTranslationStatus'], 'native_visual_input');
    assert.match(passport.jsonLd['mimi:nativeVisualInputNote'], /inlineData/i);

    const matrix = getProviderCapabilityMatrix();
    assert.ok(matrix.length >= 3);
    assert.ok(matrix.every((m) => m.nativeVisualReferenceInput === true));
    assert.ok(matrix.every((m) => m.nativeNumericWeighting === false));
    assert.ok(matrix.every((m) => m.loraOrSubjectTraining === false));
    assert.ok(matrix.every((m) => m.externalHttpUrlFetch === 'unsupported_ssrf_blocked'));
  });

  it('AT-005: Direct Reproduction mode places authorized original with zero AI generation and rejects server generation calls', () => {
    const asset = resolvePocketAsset(SAMPLE_POCKET_ITEM);
    const compiled = compileAssetTranslationContext({
      translationMode: 'reproduction',
      references: [
        {
          asset,
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'image',
          activeForGeneration: true,
        },
      ],
      tailorEnabled: true,
      tailorGuide: SAMPLE_TAILOR_GUIDE,
      brandLikenessEnabled: true,
      brandLikenessOverlay: SAMPLE_BRAND_OVERLAY,
      treatment: SAMPLE_MONO_TREATMENT,
    });

    assert.equal(compiled.canExecute, true);
    assert.equal(compiled.providerTranslationStatus, 'direct_reproduction_no_ai');
    assert.equal(compiled.compiledPrompt, '');
    assert.equal(compiled.activeVisualInputs.length, 0);
    assert.equal(compiled.tailorApplied, false);
    assert.equal(compiled.brandLikenessApplied, false);
    assert.equal(compiled.treatmentApplied, false);

    // Server provider adapter must explicitly refuse generation in reproduction mode
    const adapterRes = prepareProviderTranslationPayload({
      prompt: 'should not invoke model',
      translationMode: 'reproduction',
      referenceImages: [
        {
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'image',
          imageInput: VALID_PNG_DATA_URL,
        },
      ],
      resolveInlineImage: decodeDataUriInline,
    });
    assert.equal(adapterRes.ok, false);
    assert.equal(adapterRes.httpStatus, 400);
    assert.equal(adapterRes.errorCode, 'REPRODUCTION_NO_GENERATION');
  });

  it('AT-006 / AT-007 / AT-021 / AT-022: Translation mode transmits actual multimodal inlineData, blocks SSRF/SVG/unauthorized without silent fallback, and supports disclosed fallback only when approved', () => {
    assert.equal(isRealVisualMediaUrl(VALID_PNG_DATA_URL), true);
    assert.equal(isRealVisualMediaUrl(SYNTHETIC_SVG_DATA_URL), false);
    assert.equal(isRealVisualMediaUrl('blob:https://example.com/123'), false);
    assert.equal(isServerResolvableVisualInput(VALID_PNG_DATA_URL), true);
    assert.equal(isServerResolvableVisualInput('/assets/aistudio/sample.png'), true);
    assert.equal(isServerResolvableVisualInput('https://evil.example.com/ssrf.png'), false);

    // 1. Valid Pocket PNG transmits real multimodal inlineData part
    const validRes = prepareProviderTranslationPayload({
      prompt: 'Place the amphora in sunlit travertine atrium',
      translationMode: 'translation',
      referenceImages: [
        {
          objectId: SAMPLE_POCKET_ITEM.id,
          handle: 'BrutalistObsidianAmphora',
          title: 'Brutalist Obsidian Amphora',
          role: 'object',
          imageInput: VALID_PNG_DATA_URL,
          preserveDirectives: ['Preserve amphora silhouette'],
          excludeDirectives: ['watermarks'],
          allowGeneration: true,
        },
      ],
      resolveInlineImage: decodeDataUriInline,
    });

    assert.equal(validRes.ok, true);
    assert.equal(validRes.providerTranslationStatus, 'native_visual_input');
    assert.deepEqual(validRes.transmittedVisualRefIds, [SAMPLE_POCKET_ITEM.id]);
    assert.equal(validRes.fallbackDisclosed, false);
    const inlineParts = validRes.parts.filter((p) => 'inlineData' in p);
    assert.equal(inlineParts.length, 1);
    assert.equal(inlineParts[0].inlineData?.mimeType, 'image/png');

    // 2. External HTTPS URL (SSRF) or Synthetic SVG MUST NOT silently fall back to text-only
    const blockedRes = prepareProviderTranslationPayload({
      prompt: 'Translate external image',
      translationMode: 'translation',
      referenceImages: [
        {
          objectId: 'pkt_remote_ssrf',
          handle: 'RemoteAsset',
          role: 'image',
          imageInput: 'https://external.example.com/private.jpg',
          allowGeneration: true,
        },
        {
          objectId: 'pkt_fake_svg',
          handle: 'FakeSvg',
          role: 'image',
          imageInput: SYNTHETIC_SVG_DATA_URL,
          allowGeneration: true,
        },
      ],
      allowFallbackToInterpretation: false,
      resolveInlineImage: decodeDataUriInline,
    });
    assert.equal(blockedRes.ok, false);
    assert.equal(blockedRes.httpStatus, 422);
    assert.equal(blockedRes.errorCode, 'VISUAL_REFERENCE_REQUIRED');

    // 3. Explicit user-approved fallback discloses text-only status transparently
    const fallbackRes = prepareProviderTranslationPayload({
      prompt: 'Translate external image with approved fallback',
      translationMode: 'translation',
      referenceImages: [
        {
          objectId: 'pkt_remote_ssrf',
          handle: 'RemoteAsset',
          role: 'image',
          imageInput: 'https://external.example.com/private.jpg',
          allowGeneration: true,
        },
      ],
      allowFallbackToInterpretation: true,
      resolveInlineImage: decodeDataUriInline,
    });
    assert.equal(fallbackRes.ok, true);
    assert.equal(fallbackRes.providerTranslationStatus, 'fallback_text_only_disclosed');
    assert.equal(fallbackRes.fallbackDisclosed, true);
    assert.ok(fallbackRes.fallbackNotice && fallbackRes.fallbackNotice.length > 10);
    assert.equal(fallbackRes.transmittedVisualRefIds.length, 0);

    // 4. Unauthorized asset (allowGeneration: false) returns 403 and never transmits
    const unauthRes = prepareProviderTranslationPayload({
      prompt: 'Should reject unauthorized',
      translationMode: 'translation',
      referenceImages: [
        {
          objectId: 'pkt_archived_01',
          handle: 'ArchivedItem',
          role: 'image',
          imageInput: VALID_PNG_DATA_URL,
          allowGeneration: false,
        },
      ],
      resolveInlineImage: decodeDataUriInline,
    });
    assert.equal(unauthRes.ok, false);
    assert.equal(unauthRes.httpStatus, 403);
    assert.equal(unauthRes.errorCode, 'VISUAL_REFERENCE_UNAUTHORIZED');
  });

  it('AT-008: Interpretation mode operates conceptually without sending visual pixel inputs', () => {
    const asset = resolvePocketAsset(SAMPLE_POCKET_ITEM);
    const compiled = compileAssetTranslationContext({
      translationMode: 'interpretation',
      references: [
        {
          asset,
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'style',
          activeForGeneration: true,
        },
      ],
      creativeDirective: 'Architectural stillness study',
      tailorEnabled: false,
      brandLikenessEnabled: false,
    });

    assert.equal(compiled.canExecute, true);
    assert.equal(compiled.providerTranslationStatus, 'text_only_interpretation');
    assert.equal(compiled.activeVisualInputs.length, 0);
    assert.match(compiled.compiledPrompt, /Conceptual Reference/);

    const adapterRes = prepareProviderTranslationPayload({
      prompt: compiled.compiledPrompt,
      translationMode: 'interpretation',
      referenceImages: [],
      resolveInlineImage: decodeDataUriInline,
    });
    assert.equal(adapterRes.ok, true);
    assert.equal(adapterRes.providerTranslationStatus, 'text_only_interpretation');
    assert.equal(adapterRes.parts.filter((p) => 'inlineData' in p).length, 0);
  });

  it('AT-010 to AT-014: enforces strict independence of Personal Tailor, Brand Likeness, and Treatment, and detects palette vs monochrome conflicts', () => {
    const asset = resolvePocketAsset(SAMPLE_POCKET_ITEM);

    // Case 1: Both Tailor OFF and Brand OFF -> neither appears in compiled prompt
    const neither = compileAssetTranslationContext({
      translationMode: 'translation',
      references: [
        {
          asset,
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'object',
          activeForGeneration: true,
        },
      ],
      creativeDirective: 'Clean baseline translation',
      tailorEnabled: false,
      tailorGuide: SAMPLE_TAILOR_GUIDE,
      brandLikenessEnabled: false,
      brandLikenessOverlay: SAMPLE_BRAND_OVERLAY,
      treatment: null,
    });
    assert.equal(neither.tailorApplied, false);
    assert.equal(neither.brandLikenessApplied, false);
    assert.doesNotMatch(neither.compiledPrompt, /PERSONAL TAILOR/i);
    assert.doesNotMatch(neither.compiledPrompt, /Maison Solitude/i);

    // Case 2: Brand ON only, Tailor OFF
    const brandOnly = compileAssetTranslationContext({
      translationMode: 'translation',
      references: [
        {
          asset,
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'object',
          activeForGeneration: true,
        },
      ],
      creativeDirective: 'Brand house campaign',
      tailorEnabled: false,
      tailorGuide: SAMPLE_TAILOR_GUIDE,
      brandLikenessEnabled: true,
      brandLikenessOverlay: SAMPLE_BRAND_OVERLAY,
      treatment: null,
    });
    assert.equal(brandOnly.tailorApplied, false);
    assert.equal(brandOnly.brandLikenessApplied, true);
    assert.doesNotMatch(brandOnly.compiledPrompt, /PERSONAL TAILOR/i);
    assert.match(brandOnly.compiledPrompt, /Maison Solitude/);

    // Case 3: Both Tailor ON and Brand ON + Monochrome Treatment alongside Palette Ref -> conflict surfaced
    const combinedWithConflict = compileAssetTranslationContext({
      translationMode: 'translation',
      references: [
        {
          asset,
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'palette',
          activeForGeneration: true,
        },
      ],
      creativeDirective: 'Chromatic study',
      tailorEnabled: true,
      tailorGuide: SAMPLE_TAILOR_GUIDE,
      brandLikenessEnabled: true,
      brandLikenessOverlay: SAMPLE_BRAND_OVERLAY,
      treatment: SAMPLE_MONO_TREATMENT,
    });
    assert.equal(combinedWithConflict.tailorApplied, true);
    assert.equal(combinedWithConflict.brandLikenessApplied, true);
    assert.equal(combinedWithConflict.treatmentApplied, true);
    assert.match(combinedWithConflict.compiledPrompt, /PERSONAL TAILOR/i);
    assert.match(combinedWithConflict.compiledPrompt, /Maison Solitude/);
    assert.match(combinedWithConflict.compiledPrompt, /Silver Gelatin Monochrome/);
    assert.equal(combinedWithConflict.conflicts.length, 1);
    assert.match(combinedWithConflict.conflicts[0], /monochrome/i);
  });

  it('AT-015 to AT-020 / AT-023: preserves PROV Derivative Lineage across save/reload and strips private references on Public Aperture projection', () => {
    const asset = resolvePocketAsset(SAMPLE_POCKET_ITEM);
    const plateRef = toPlateReferenceFromCanonical(asset, {
      role: 'object',
      roleAssignmentOrigin: 'explicit',
      activeForGeneration: true,
    });

    const compiled = compileAssetTranslationContext({
      editionId: 'zine_lineage_01',
      plateId: 'plate_01',
      translationMode: 'translation',
      references: [
        {
          asset,
          objectId: asset.objectId,
          handle: asset.handle,
          role: 'object',
          activeForGeneration: true,
        },
      ],
      creativeDirective: 'Editorial stillness',
      tailorEnabled: false,
      brandLikenessEnabled: false,
    });

    const lineage = buildDerivativeLineage({
      derivativeIdentifier: 'img_cand_1234',
      destinationIdentifier: 'zine_lineage_01:plate_01',
      context: compiled,
      generationProvider: 'gemini-nano-banana-2.1',
      treatment: null,
      creativeDirective: 'Editorial stillness',
    });

    assert.equal(lineage.translationMode, 'translation');
    assert.equal(lineage.outputRelationship, 'GeneratedDerivative');
    assert.equal(lineage.automaticPublication, false);
    assert.equal(lineage.sourceVisibilityPreserved, true);
    assert.equal(lineage.disclosureScope, 'private_workspace');
    assert.equal(lineage['prov:wasDerivedFrom'].length, 1);
    assert.equal(
      lineage['prov:wasDerivedFrom'][0].canonicalSourceIdentifier,
      SAMPLE_POCKET_ITEM.id
    );
    assert.equal(lineage['prov:wasDerivedFrom'][0].transmittedAsVisualInput, true);

    const zineRecord: ZineMetadata = {
      id: 'zine_lineage_01',
      userId: 'user_test_1',
      userHandle: 'atelier',
      title: 'Obsidian Architecture',
      tone: 'Editorial',
      timestamp: Date.now(),
      likes: 0,
      content: {
        title: 'Obsidian Architecture',
        culturalContext: 'Study of ceramic permanence.',
        tombstone: {
          title: 'Obsidian Architecture',
          temporal_range: 'Contemporary',
          materials: 'Matte obsidian ceramic & limestone',
          source: 'Private workspace',
          accession_note: 'Archival plate study',
        },
        oracular_mirror: 'Stillness carved in volcanic stone.',
        expanded_reflection: 'Ceramic form anchors light against dry travertine.',
        voiceoverScript: 'Plate one: obsidian amphora on raw stone.',
        ambientDirection: 'Quiet room tone.',
        pages: [
          {
            pageNumber: 1,
            headline: 'Plate 01 — Amphora',
            bodyCopy: 'An architectural meditation on raw stone.',
            imagePrompt: 'Obsidian amphora on limestone',
            layoutType: 'editorial-spread',
            originalMediaUrl: VALID_PNG_DATA_URL,
            references: [plateRef],
            translationMode: 'translation',
            sourceAssetRef: {
              objectId: asset.objectId,
              assetId: asset.assetId,
              sourceCollection: 'pocket',
              sourceRevision: asset.sourceRevision,
              handle: asset.handle,
              title: asset.title,
              mediaUrl: asset.mediaUrl,
            },
            derivativeLineage: lineage,
            tailorConditioningEnabled: false,
            brandLikenessConditioningEnabled: false,
          },
        ],
      },
    };

    // Save / Reload JSON round-trip preserves plate reference & lineage cleanly
    const reloaded = JSON.parse(JSON.stringify(zineRecord)) as ZineMetadata;
    assert.equal(reloaded.content.pages[0].references?.[0].specimenId, SAMPLE_POCKET_ITEM.id);
    assert.equal(reloaded.content.pages[0].sourceAssetRef?.objectId, SAMPLE_POCKET_ITEM.id);
    assert.equal(
      reloaded.content.pages[0].derivativeLineage?.derivativeIdentifier,
      'img_cand_1234'
    );

    // Public Aperture publication projection strips private references, sourceAssetRef & private lineage
    const projection = projectPublicAperture(reloaded);
    const pubPage = projection.zine.content.pages[0] as any;
    assert.equal(pubPage.originalMediaUrl, VALID_PNG_DATA_URL);
    assert.equal(pubPage.references, undefined);
    assert.equal(pubPage.sourceAssetRef, undefined);
    assert.equal(pubPage.derivativeLineage, undefined);
    assert.equal(pubPage.tailorConditioningEnabled, undefined);
    assert.equal(pubPage.brandLikenessConditioningEnabled, undefined);
    assert.ok(projection.apertureReport.withheldPrivateItemsCount >= 2);
    assert.ok(
      projection.apertureReport.redactedCategories.includes('private_pocket_references')
    );
    assert.ok(
      projection.apertureReport.redactedCategories.includes('private_reference_lineage')
    );
  });

  it('AT-024 / AT-025: Server route guard, multimodal handler, and Vertical Slice I UI contracts are wired end-to-end', () => {
    assert.equal(
      normalizeEndpointPolicyKey('/api/zines/z123/plates/plate_01/regenerate-image'),
      '/api/zines/regenerate-image'
    );

    const serverSource = fs.readFileSync(path.resolve('server.ts'), 'utf8');
    assert.match(serverSource, /createAiRouteGuard\("\/api\/zines\/regenerate-image"\)/);
    assert.match(serverSource, /prepareProviderTranslationPayload/);
    assert.match(serverSource, /runGeminiImageTranslation/);

    const pocketSource = fs.readFileSync(path.resolve('src/components/Pocket.tsx'), 'utf8');
    assert.match(pocketSource, /pocket-reference-in-ascension/);
    assert.match(pocketSource, /AscensionDrawerModal/);
    assert.match(pocketSource, /ReferencePassportPanel/);

    const plateModalSource = fs.readFileSync(
      path.resolve('src/components/StructuredPlateEditorModal.tsx'),
      'utf8'
    );
    assert.match(plateModalSource, /plate-open-ascension-drawer/);
    assert.match(plateModalSource, /plate-translation-mode-selector/);
    assert.match(plateModalSource, /plate-toggle-personal-tailor/);
    assert.match(plateModalSource, /plate-toggle-brand-likeness/);
    assert.match(plateModalSource, /approve-text-only-fallback/);
    assert.match(plateModalSource, /save-derivative-to-pocket/);
    assert.match(plateModalSource, /Place Original Asset \(No AI\)/);

    const visualizerSource = fs.readFileSync(
      path.resolve('src/components/Visualizer.tsx'),
      'utf8'
    );
    assert.match(visualizerSource, /translateVisualAssetWithProvider/);
    assert.match(visualizerSource, /visualizer-translation-provenance-/);

    const analysisSource = fs.readFileSync(
      path.resolve('src/components/AnalysisDisplay.tsx'),
      'utf8'
    );
    assert.match(analysisSource, /plateReferences=\{page\.references\}/);
    assert.match(analysisSource, /sourceAssetRef=\{page\.sourceAssetRef\}/);
    assert.match(analysisSource, /derivativeLineage=\{page\.derivativeLineage\}/);
  });
});
