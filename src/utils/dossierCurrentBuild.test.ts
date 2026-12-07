import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultFoundryPreset,
  renderFoundryPlateSvgString,
} from './foundryPlateEngine';
import { FOUNDRY_LAYOUT_TEMPLATES } from '../components/FoundryTemplateGallery';
import {
  reconcileAccountAestheticDossier,
  saveLocalTasteVersions,
} from '../services/localArchive';
import { buildAccountDossierJsonLd } from './dossierIntelligence';
import type { TasteProfileVersion, UserProfile } from '../types';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('Foundry layout templates produce distinct, non-mutating Imprint and Surface previews with valid SVG', () => {
  const base = createDefaultFoundryPreset({
    id: 'base_test',
    name: 'Base Study',
  });
  const baseSnapshot = JSON.stringify(base);

  const imprintTemplates = FOUNDRY_LAYOUT_TEMPLATES.filter((t) => t.category === 'imprint');
  const surfaceTemplates = FOUNDRY_LAYOUT_TEMPLATES.filter((t) => t.category === 'surface');
  assert.ok(imprintTemplates.length >= 4, 'Expected at least 4 Imprint templates');
  assert.ok(surfaceTemplates.length >= 6, 'Expected at least 6 Surface templates');

  const renderedSvgs = new Set<string>();
  for (const tpl of FOUNDRY_LAYOUT_TEMPLATES) {
    const patched = tpl.applyPatch(base);
    assert.equal(JSON.stringify(base), baseSnapshot, `Template ${tpl.id} must not mutate input draft`);
    const svg = renderFoundryPlateSvgString(patched, {
      role: 'interior',
      title: tpl.name,
      plateNumber: 1,
      totalPlates: 4,
      accountHandle: 'atelier_test',
    });
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `Template ${tpl.id} must render valid SVG envelope`);
    assert.equal(
      svg.includes('font-family=""'),
      false,
      `Template ${tpl.id} must not contain broken double-quoted font-family attributes`
    );
    renderedSvgs.add(svg);
  }
  assert.equal(renderedSvgs.size, FOUNDRY_LAYOUT_TEMPLATES.length, 'Every template must produce a distinct visual preview');
});

test('reconcileAccountAestheticDossier surfaces Tailor V2 Aura, Brand Likeness, Chromatic Themes, Foundry, and Loom signals', () => {
  const prevWindow = (globalThis as any).window;
  const prevLocalStorage = (globalThis as any).localStorage;
  const storage = createMemoryStorage();
  (globalThis as any).localStorage = storage;
  (globalThis as any).window = { localStorage: storage, dispatchEvent: () => true };

  try {
    const uid = 'uid_current_build_test';

    // Seed Custom Chromatic Theme (Axis 02)
    storage.setItem(
      `mimi_chromatic_themes_v1_${uid}`,
      JSON.stringify([
        {
          id: 'theme_limestone_01',
          canonicalRef: 'theme:limestone',
          ownerId: uid,
          version: 1,
          name: 'Limestone Nocturne',
          sourceKind: 'manual',
          roles: {
            primary: '#1C1917',
            secondary: '#78716C',
            neutral: '#D6D0C4',
            accent: '#0D7A53',
            background: '#F4EFE6',
            foreground: '#1C1917',
          },
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ])
    );

    // Seed Foundry custom preset & motif
    const customPlate = createDefaultFoundryPreset({
      id: 'foundry_atelier_1',
      name: 'Nocturne Folio Plate',
      isDefault: true,
    });
    customPlate.repertoire.archetype = 'aperture';
    customPlate.surface.treatment = 'silver_grain';
    customPlate.imprint.houseName = 'ATELIER SOLSTICE';
    storage.setItem(`mimi_foundry_presets_v1_${uid}`, JSON.stringify([customPlate]));
    storage.setItem(
      `mimi_foundry_motifs_v1_${uid}`,
      JSON.stringify([
        {
          id: 'motif_custom_1',
          name: 'Solstice Seal',
          category: 'sigil',
          svgInnerMarkup: '<circle cx="60" cy="60" r="30" fill="none" stroke="currentColor" />',
          sourceKind: 'upload',
          createdAt: Date.now(),
        },
      ])
    );

    // Seed Loom doctrine & campaign (using exact LoomBrandDoctrine / LoomCampaignRecord fields)
    storage.setItem(
      `mimi_loom_doctrines_v1_${uid}`,
      JSON.stringify([
        {
          id: 'doc_1',
          ownerId: uid,
          canonicalRef: 'doctrine:atelier-solstice',
          brandSlug: 'atelier-solstice',
          brandName: 'Atelier Solstice',
          version: 1,
          versionLabel: 'v1.0',
          inheritedFromAxis10: true,
          personalTailorConditioned: true,
          dimensions: {
            brandThesis: 'Quiet architectural publications built on linen and daylight.',
            accessibleProposition: 'Tactile publishing',
            visualPromise: 'Museum restraint',
            contentPhilosophy: 'Research-first',
            editorialPhilosophy: 'Slow reading',
            communityPhilosophy: 'Intimate salon',
            brandDifferentiation: 'Material grounding',
            brandBoundaries: 'No neon gloss',
          },
          revisionHistory: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ])
    );
    storage.setItem(
      `mimi_loom_campaigns_v1_${uid}`,
      JSON.stringify([
        {
          id: 'camp_1',
          ownerId: uid,
          canonicalRef: 'campaign:autumn-monograph',
          name: 'Autumn Monograph Launch',
          brandDoctrineId: 'doc_1',
          brandDoctrineRef: 'doctrine:atelier-solstice',
          applyPersonalTailor: true,
          status: 'active',
          assetManifest: [{ id: 'd1' }, { id: 'd2' }],
          updatedAt: Date.now(),
        },
      ])
    );

    // Seed Tailor V2 TasteProfileVersion (where TailorChamber persists calibration)
    const tasteVersion: TasteProfileVersion = {
      id: 'tv_v2_test',
      ownerId: uid,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      schemaVersion: 2,
      source: 'tailor',
      approvalState: 'approved',
      visibility: 'private',
      versionNumber: 1,
      label: 'Current Build Calibration',
      calibration: {
        culturalLineage: ['Modernist Printmaking'],
        visualVocabulary: ['Limestone', 'Silver Gelatin'],
        materiality: ['Cotton Rag'],
        narrativeRegister: ['Measured Essay'],
        chromatics: {
          favoriteColors: ['#1C1917', '#F4EFE6'],
          rejectedColors: ['#FF00FF'],
          activeThemeRef: {
            themeId: 'theme_limestone_01',
            canonicalRef: 'theme:limestone',
            version: 1,
            adherenceMode: 'strict',
          },
        },
        creativeBoundaries: ['No glossy neon gradients'],
        composition: {
          typography: 'Editorial Serif',
          spacing: 'Generous',
          symmetry: 70,
          imageToTextRatio: 50,
        },
        expressiveOntology: {
          schemaVersion: 2,
          statements: [
            {
              id: 'st1',
              domain: 'aestheticAura',
              statement: 'Hold architectural calm above ornament.',
              scope: 'personal',
              evidenceRefs: [],
            },
          ],
          aestheticAura: {
            ambientIdentity: 'Quiet limestone gallery at dusk',
            emotionalAtmosphere: 'Composed, tactile restraint',
            conceptualAssociations: ['Archival Calm', 'Silver Halide'],
            perceptualIntention: 'Slow attentive reading',
            aestheticTensions: ['Monumental vs Intimate'],
            whatBreaksAura: ['Synthetic gloss'],
          },
          sensoryLanguageWriteIn: 'Unbleached cotton rag, matte charcoal ink, cool travertine.',
          perceptualGrammarWriteIn: 'Wide margins and deliberate negative space.',
          narrativeIntelligenceWriteIn: 'Declarative, concise, documentary prose.',
          influenceCalibration: {
            preset: 'faithful',
            conceptualIdentityWeight: 80,
            expressiveConventionsWeight: 70,
            executionFidelityWeight: 75,
            expansionTolerance: 35,
            dissonanceDial: 20,
            strictAreas: ['Typography'],
            flexibleRoom: ['Secondary accents'],
            transformReferences: true,
          },
          creativeLaws: [],
        },
        brandIdentity: {
          brandName: 'Atelier Solstice',
          brandThesis: 'Monographic permanence for independent publishing.',
          applyBrandKitAssets: true,
          likenessConditioning: {
            culturalPositioning: 'Independent archival press',
            authorityPosture: 'Curatorial',
            sensoryLanguage: 'Cotton paper and mineral pigment',
          },
        },
      },
    } as unknown as TasteProfileVersion;
    saveLocalTasteVersions([tasteVersion], uid);

    const profile: UserProfile = {
      uid,
      handle: 'solstice_curator',
      displayName: 'Solstice Curator',
      processingMode: 'movie',
      currentSeason: 'blooming',
      coreNeed: 'truth',
      createdAt: Date.now(),
    };

    const reconciled = reconcileAccountAestheticDossier(uid, profile, {
      userEmail: 'curator@solstice.press',
    });

    const snap = reconciled.currentBuildSnapshot;
    assert.ok(snap, 'Expected currentBuildSnapshot on reconciled dossier');
    assert.equal(snap.tailorV2?.auraAmbientIdentity, 'Quiet limestone gallery at dusk');
    assert.equal(snap.tailorV2?.sensoryLanguage, 'Unbleached cotton rag, matte charcoal ink, cool travertine.');
    assert.equal(snap.brandLikeness?.houseName, 'Atelier Solstice');
    assert.equal(snap.brandLikeness?.conditioningEnabled, true);
    assert.equal(snap.chromaticThemes.length, 1);
    assert.equal(snap.chromaticThemes[0].name, 'Limestone Nocturne');
    assert.equal(snap.chromaticThemes[0].isActive, true);
    assert.equal(snap.foundry?.activePresetName, 'Nocturne Folio Plate');
    assert.equal(snap.foundry?.archetype, 'aperture');
    assert.equal(snap.foundry?.customMotifCount, 1);
    assert.ok(snap.foundry?.previewSvgUri?.startsWith('data:image/svg+xml'));
    assert.equal(snap.loom?.hasUserAuthoredRecords, true);
    assert.equal(snap.loom?.campaignCount, 1);
    assert.equal(snap.loom?.deliverableCount, 2);
    assert.equal(snap.loom?.activeDoctrineThesis, 'Quiet architectural publications built on linen and daylight.');
    assert.equal(snap.loom?.latestCampaignTitle, 'Autumn Monograph Launch');

    // Verify chamberCounts reflect current-build chambers
    assert.equal(reconciled.accountAudit?.chamberCounts['Foundry Plates'], 2);
    assert.equal(reconciled.accountAudit?.chamberCounts['The Loom'], 2);
    assert.equal(reconciled.accountAudit?.chamberCounts['Chromatic Themes'], 1);

    // Verify grounded inferences include Tailor V2, Brand Likeness, Foundry, Chromatic Themes, and Loom
    const infIds = new Set((reconciled.emergentInferences || []).map((i) => i.id));
    assert.ok(infIds.has('inf_tailor_v2_aura'));
    assert.ok(infIds.has('inf_brand_likeness_house'));
    assert.ok(infIds.has('inf_foundry_plate_identity'));
    assert.ok(infIds.has('inf_chromatic_themes_library'));
    assert.ok(infIds.has('inf_loom_campaigns'));

    // Verify JSON-LD export includes currentBuildArchitecture cleanly without bloated SVG data URIs
    const jsonLd = buildAccountDossierJsonLd({ dossier: reconciled, profile }) as any;
    const grammarNode = jsonLd['@graph'].find((n: any) => String(n['@id']).endsWith('#aesthetic-grammar'));
    assert.ok(grammarNode?.currentBuildArchitecture);
    assert.equal(grammarNode.currentBuildArchitecture.foundry.activePresetName, 'Nocturne Folio Plate');
    assert.equal(grammarNode.currentBuildArchitecture.foundry.previewSvgUri, undefined);
    assert.equal(grammarNode.currentBuildArchitecture.loom.latestCampaignTitle, 'Autumn Monograph Launch');
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).localStorage = prevLocalStorage;
  }
});
