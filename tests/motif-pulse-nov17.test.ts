import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyTreatmentNegativeToTargetImage,
  buildTreatmentRecipeFromExtraction,
  createNewTreatmentRevision,
  formatTreatmentNegativeCode,
} from '../src/utils/treatmentCompiler';
import {
  resolveEditionSonicColophon,
  saveEditionSonicPreference,
} from '../src/services/sonicSignatureService';
import {
  buildEditionManifestFromZine,
  getLocalTreatmentDerivatives,
  getLocalTreatmentRecipes,
  saveLocalTreatmentDerivative,
  saveLocalTreatmentRecipe,
} from '../src/services/localArchive';
import { SEED_ZINES } from '../src/utils/zineLogic';
import {
  POCKET_EDITION_HEADLINE,
  POCKET_EDITION_TRUTH_DISCLOSURE,
  resolvePocketInstallPlatform,
  shouldShowPocketEditionPrompt,
} from '../src/utils/pocketEditionPwa';

// Minimal deterministic in-memory localStorage shim for Node test runtime
function installLocalStorageShim() {
  const map = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
  return map;
}

test('01. The Treatment Negative: stores transformation spec independently and generates distinct target derivatives without mutating source negative', () => {
  installLocalStorageShim();
  const uid = 'uid_motif_pulse_tn';

  assert.equal(formatTreatmentNegativeCode(1), 'TN-001');
  assert.equal(formatTreatmentNegativeCode(42), 'TN-042');

  // Plant: save an approved Treatment Negative derived from source specimen A
  const planted = buildTreatmentRecipeFromExtraction({
    ownerId: uid,
    title: 'Silver Halide Slate',
    catalogueSequence: 6,
    sourceImageId: 'specimen_default_oculi',
    sourceImageLabel: 'Travertine Oculi Specimen.jpeg',
    sourceAnalysis: 'Cool slate shadows with velvety highlight roll-off and fine silver grain.',
    editInstructions: 'Apply cool charcoal shadow toning, soft highlight roll-off, and 35mm matte grain.',
    editorialCommentary: 'Cool slate shadows with velvety highlight roll-off and fine silver grain.',
    referenceThumbnailUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
  });

  assert.equal(planted.catalogueCode, 'TN-006');
  assert.equal(planted.treatmentVersion, 1);
  assert.equal(planted.sourceImageId, 'specimen_default_oculi');
  saveLocalTreatmentRecipe(uid, planted);

  const snapshotBeforeJson = JSON.stringify(
    getLocalTreatmentRecipes(uid).find((r) => r.id === planted.id)
  );

  // Mutate: apply saved TN-006 to two distinct target images (targetImageId !== sourceImageId)
  const deriv1 = applyTreatmentNegativeToTargetImage({
    negative: planted,
    ownerId: uid,
    targetImageId: 'specimen_silver_mineral_ring_02',
    targetImageLabel: 'Silver Ring Mineral Form.jpeg',
    targetImageUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
    outputImageUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg#tn006-v1',
    intensity: 85,
  });
  const deriv2 = applyTreatmentNegativeToTargetImage({
    negative: planted,
    ownerId: uid,
    targetImageId: 'specimen_obsidian_vessel_03',
    targetImageLabel: 'Obsidian Vessel Specimen.jpeg',
    targetImageUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
    outputImageUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg#tn006-v1-b',
    intensity: 70,
  });

  assert.notEqual(deriv1.targetImageId, deriv1.sourceImageId);
  assert.notEqual(deriv1.derivativeId, deriv2.derivativeId);
  assert.equal(deriv1.catalogueCode, 'TN-006');
  assert.equal(deriv2.catalogueCode, 'TN-006');

  saveLocalTreatmentDerivative(uid, deriv1);
  saveLocalTreatmentDerivative(uid, deriv2);

  // Verify source Treatment Negative record was NOT mutated
  const snapshotAfterJson = JSON.stringify(
    getLocalTreatmentRecipes(uid).find((r) => r.id === planted.id)
  );
  assert.equal(
    snapshotAfterJson,
    snapshotBeforeJson,
    'Applying Treatment Negative to target images must never mutate the saved negative record'
  );

  // Callback: Continuum derivative ledger holds both distinct derivatives for TN-006
  const storedDerivs = getLocalTreatmentDerivatives(uid).filter(
    (d) => d.catalogueCode === 'TN-006'
  );
  assert.equal(storedDerivs.length, 2);

  // Revisioning preserves negativeId and catalogueCode while incrementing version
  const rev2 = createNewTreatmentRevision(planted, {
    note: 'Warmer highlight mist',
    editInstructions: 'Apply silver-ivory highlight mist over cool slate shadows.',
  });
  assert.equal(rev2.catalogueCode, 'TN-006');
  assert.equal(rev2.negativeId, planted.negativeId);
  assert.equal(rev2.version, 2);
  assert.equal(rev2.treatmentVersion, 2);
});

test('02. The Sonic Colophon: resolves inherited, overridden, and omitted metadata without requiring audio generation', () => {
  installLocalStorageShim();
  const userId = 'uid_motif_sonic';

  // 1. Default inherited Sonic Colophon works with zero generated audio
  const inherited = resolveEditionSonicColophon({
    userId,
    zineId: 'zine_01',
    editionCode: 'MIMI-0101',
  });
  assert.ok(inherited, 'Inherited Sonic Colophon should resolve metadata');
  assert.equal(inherited!.sourceMode, 'inherited');
  assert.equal(inherited!.audioAssetUrl, null, 'Audio generation must remain optional');
  assert.match(inherited!.registrationCode, /^SC-/);

  // 2. Per-issue override stores distinct credit line and registration code
  const overridden = saveEditionSonicPreference({
    userId,
    zineId: 'zine_02',
    mode: 'overridden',
    stylePrompt: 'Solo bowed cello harmonics with room air at 58 BPM',
    title: 'Chamber Cello Register',
  });
  assert.ok(overridden);
  assert.equal(overridden!.sourceMode, 'overridden');
  assert.equal(overridden!.title, 'Chamber Cello Register');

  // 3. Explicit omission returns null cleanly so reader hides colophon
  const omitted = saveEditionSonicPreference({
    userId,
    zineId: 'zine_03',
    mode: 'omitted',
  });
  assert.equal(omitted, null);
  assert.equal(resolveEditionSonicColophon({ userId, zineId: 'zine_03' }), null);

  // 4. Published Edition Manifest carries sonicSignature and treatmentNegative stamps
  const sampleZine = {
    ...SEED_ZINES[0],
    userId,
    content: {
      ...SEED_ZINES[0].content,
      sonicSignature: overridden,
      treatmentNegative: {
        negativeId: 'tn_seed_001',
        catalogueCode: 'TN-001',
        title: 'Vapor Monolith',
        treatmentVersion: 1,
        sourceImageId: 'specimen_default_oculi',
        intensity: 80,
      },
    },
  };
  const manifest = buildEditionManifestFromZine(sampleZine, 'public');
  assert.equal(manifest.sonicSignature?.title, 'Chamber Cello Register');
  assert.equal(manifest.treatmentNegative?.catalogueCode, 'TN-001');
  assert.equal(manifest.plates[0].treatmentNegative?.catalogueCode, 'TN-001');
});

test('03. The Pocket Edition: manifest, PNG dimensions, service worker API bypass, and post-interaction prompt gating', () => {
  const rootDir = process.cwd();
  const manifestRaw = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'public/manifest.json'), 'utf8')
  );

  assert.equal(manifestRaw.id, '/');
  assert.equal(manifestRaw.start_url, '/');
  assert.equal(manifestRaw.scope, '/');
  assert.equal(manifestRaw.display, 'standalone');
  assert.ok(manifestRaw.short_name.length <= 12, 'short_name must be <= 12 characters');

  const purposes = manifestRaw.icons.map((i: any) => `${i.sizes}:${i.purpose}`);
  assert.ok(purposes.includes('192x192:any'));
  assert.ok(purposes.includes('512x512:any'));
  assert.ok(purposes.includes('512x512:maskable'));

  // Inspect actual binary PNG headers & IHDR dimensions
  const expectedIcons: Array<[string, number, number]> = [
    ['public/pwa-192x192.png', 192, 192],
    ['public/pwa-512x512.png', 512, 512],
    ['public/pwa-maskable-512x512.png', 512, 512],
    ['public/apple-touch-icon.png', 180, 180],
  ];
  for (const [relPath, expW, expH] of expectedIcons) {
    const buf = fs.readFileSync(path.join(rootDir, relPath));
    // PNG magic signature: 89 50 4E 47 0D 0A 1A 0A
    assert.equal(buf[0], 0x89);
    assert.equal(buf.toString('ascii', 1, 4), 'PNG');
    assert.equal(buf.toString('ascii', 12, 16), 'IHDR');
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, expW, `${relPath} width must equal ${expW}`);
    assert.equal(height, expH, `${relPath} height must equal ${expH}`);
  }

  // Service worker strictly bypasses /api/ and /live
  const swSource = fs.readFileSync(path.join(rootDir, 'public/sw.js'), 'utf8');
  assert.match(swSource, /url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(swSource, /url\.pathname === '\/live'/);

  // Grounded copy & post-interaction gating
  assert.equal(
    POCKET_EDITION_HEADLINE,
    'Give Mimi a place on your home screen. Your studio, one touch away.'
  );
  assert.match(POCKET_EDITION_TRUTH_DISCLOSURE, /requires an internet connection/i);
  assert.match(POCKET_EDITION_TRUTH_DISCLOSURE, /does not create or claim an account/i);

  assert.equal(
    shouldShowPocketEditionPrompt({
      isStandalone: false,
      isDismissed: false,
      hasMeaningfulInteraction: false,
    }),
    false,
    'Never show install prompt on cold arrival before meaningful interaction'
  );
  assert.equal(
    shouldShowPocketEditionPrompt({
      isStandalone: false,
      isDismissed: false,
      hasMeaningfulInteraction: true,
    }),
    true
  );
  assert.equal(
    shouldShowPocketEditionPrompt({
      isStandalone: true,
      isDismissed: false,
      hasMeaningfulInteraction: true,
    }),
    false,
    'Never show install prompt when already running in standalone mode'
  );

  assert.equal(
    resolvePocketInstallPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', false),
    'ios_safari'
  );
  assert.equal(resolvePocketInstallPlatform('Mozilla/5.0 Chrome/130.0', true), 'chromium_prompt');
});
