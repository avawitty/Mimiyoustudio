import test from 'node:test';
import assert from 'node:assert/strict';
import { collectZineBatchImageTargets, isDevelopedImageUrl } from './zineBatchImages';
import { resolveExportPlatesWithImages } from './exportRenderer';
import {
  getCanonicalChamberPath,
  isPublishedOrStandalonePath,
  resolveChamberFromLocation,
} from './chamberRoutes';
import { compileLoomCampaignSpecForStudio } from '../components/StudioLoomSpecPicker';
import { buildEditionManifestFromZine } from '../services/localArchive';
import type { LoomCampaignRecord, ZineMetadata } from '../types';

const makeSampleZine = (): ZineMetadata => ({
  id: 'zine_test_spread_01',
  userId: 'user_test_1',
  userHandle: 'atelier_tester',
  title: 'Archival Glass & Quiet Concrete',
  tone: 'Editorial',
  timestamp: Date.now(),
  likes: 0,
  coverImageUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
  content: {
    title: 'Archival Glass & Quiet Concrete',
    tombstone: {
      title: 'Archival Glass & Quiet Concrete',
      temporal_range: '2026',
      materials: 'Frosted glass and archival rag paper',
      source: 'Studio',
      accession_note: 'ISSUE_ID // 001',
    },
    oracular_mirror: 'Stillness holds the refraction longer than movement.',
    expanded_reflection: 'A study of quiet thresholds and light across frosted glass.',
    coverMediaUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
    coverImagePrompt: 'Frosted architectural glass panel at dawn, 35mm medium format',
    pages: [
      {
        pageNumber: 1,
        headline: 'Threshold One',
        subhead: 'Morning Light',
        bodyCopy: 'First plate body.',
        layoutType: 'editorial-spread',
        imagePrompt: 'Limestone corridor with diffused morning light',
        originalMediaUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
      },
      {
        pageNumber: 2,
        headline: 'Threshold Two',
        subhead: 'Interior Acoustic',
        bodyCopy: 'Second plate body.',
        layoutType: 'editorial-spread',
        imagePrompt: 'Brushed aluminum table with hand-bound monograph',
        originalMediaUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
      },
      {
        pageNumber: 3,
        headline: 'Threshold Three',
        subhead: 'Dusk Patina',
        bodyCopy: 'Third plate body.',
        layoutType: 'editorial-spread',
        imagePrompt: 'Deep indigo shadow across plaster wall',
        originalMediaUrl: 'data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E',
      },
    ],
    screenwritePlate: {
      id: 'sw_test_01',
      sceneHeading: 'INT. GLASS PAVILION - DUSK',
      setting: 'Quiet concrete hall',
      action: 'A beam of amber light crosses the archival table.',
      dialogue: [{ character: 'ARCHIVIST', line: 'Keep the edges unvarnished.' }],
      sensoryAtmosphere: 'Cool stone and warm paper',
      visualPrompt: '35mm cinema still of a glass pavilion at dusk',
    },
    voiceoverScript: '',
    ambientDirection: '',
  },
});

test('collectZineBatchImageTargets collects cover, every act spread plate, and screenwrite frame', () => {
  const zine = makeSampleZine();
  const targets = collectZineBatchImageTargets(zine);
  assert.deepEqual(
    targets.map((t) => t.key),
    ['cover', 'page_0', 'page_1', 'page_2', 'screenwrite']
  );
});

test('collectZineBatchImageTargets supports forceFullSpread when prefilled URLs exist on cover and acts', () => {
  const zine = makeSampleZine();
  zine.coverImageUrl = 'https://example.com/uploaded-cover.jpg';
  zine.content.pages[0].originalMediaUrl = 'https://example.com/uploaded-1.jpg';
  zine.content.pages[1].originalMediaUrl = 'https://example.com/uploaded-2.jpg';
  zine.content.pages[2].originalMediaUrl = 'https://example.com/uploaded-3.jpg';

  const defaultTargets = collectZineBatchImageTargets(zine);
  assert.deepEqual(
    defaultTargets.map((t) => t.key),
    ['screenwrite']
  );

  const fullSpreadTargets = collectZineBatchImageTargets(zine, { forceFullSpread: true });
  assert.deepEqual(
    fullSpreadTargets.map((t) => t.key),
    ['cover', 'page_0', 'page_1', 'page_2', 'screenwrite']
  );
});

test('isDevelopedImageUrl treats blob and SVG placeholders as undeveloped while accepting real raster/remote URLs', () => {
  assert.equal(isDevelopedImageUrl('data:image/svg+xml;utf8,<svg/>'), false);
  assert.equal(isDevelopedImageUrl('blob:https://mimi.you/1234'), false);
  assert.equal(isDevelopedImageUrl('https://storage.googleapis.com/bucket/img.webp'), true);
  assert.equal(isDevelopedImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
});

test('resolveExportPlatesWithImages preserves generated cover, screenwrite, and act images for shares and exports', () => {
  const zine = makeSampleZine();
  zine.coverImageUrl = 'https://cdn.example.com/cover.webp';
  zine.content.coverMediaUrl = 'https://cdn.example.com/cover.webp';
  zine.content.pages[0].originalMediaUrl = 'https://cdn.example.com/act1.webp';
  zine.content.pages[1].originalMediaUrl = 'https://cdn.example.com/act2.webp';
  zine.content.pages[2].originalMediaUrl = 'https://cdn.example.com/act3.webp';
  zine.content.screenwritePlate!.imageUrl = 'https://cdn.example.com/screenwrite.webp';

  const manifest = buildEditionManifestFromZine(zine, 'unlisted');
  const resolved = resolveExportPlatesWithImages(manifest, zine);

  assert.equal(resolved[0].imageUrl, 'https://cdn.example.com/cover.webp');
  assert.equal(resolved[1].imageUrl, 'https://cdn.example.com/screenwrite.webp');
  assert.equal(resolved[2].imageUrl, 'https://cdn.example.com/act1.webp');
  assert.equal(resolved[3].imageUrl, 'https://cdn.example.com/act2.webp');
  assert.equal(resolved[4].imageUrl, 'https://cdn.example.com/act3.webp');
});

test('resolveChamberFromLocation maps every chamber URL cleanly and leaves /z/ and /s/ routes untouched', () => {
  assert.equal(resolveChamberFromLocation({ pathname: '/tailor' })?.viewMode, 'tailor');
  assert.equal(resolveChamberFromLocation({ pathname: '/studio' })?.viewMode, 'studio');
  assert.equal(resolveChamberFromLocation({ pathname: '/pocket' })?.viewMode, 'archive');
  assert.equal(resolveChamberFromLocation({ pathname: '/loom' })?.viewMode, 'the_loom');
  assert.equal(resolveChamberFromLocation({ pathname: '/scry' })?.viewMode, 'scry');
  assert.equal(resolveChamberFromLocation({ pathname: '/dossier' })?.viewMode, 'dossier');
  assert.equal(resolveChamberFromLocation({ pathname: '/profile' })?.viewMode, 'profile');
  assert.equal(resolveChamberFromLocation({ pathname: '/edit' })?.viewMode, 'the_edit');
  assert.deepEqual(resolveChamberFromLocation({ pathname: '/proscenium' }), {
    viewMode: 'clique',
    prosceniumTab: 'stage',
  });
  assert.deepEqual(resolveChamberFromLocation({ pathname: '/field-guide' }), {
    viewMode: 'clique',
    prosceniumTab: 'field-guide',
  });

  assert.equal(isPublishedOrStandalonePath('/s/shr_abc123456789012345678901234', ''), true);
  assert.equal(isPublishedOrStandalonePath('/z/quiet-concrete', ''), true);
  assert.equal(
    resolveChamberFromLocation({ pathname: '/s/shr_abc123456789012345678901234' }),
    null
  );
});

test('getCanonicalChamberPath produces clean shareable URLs and document titles', () => {
  assert.deepEqual(getCanonicalChamberPath('tailor'), {
    path: '/tailor',
    title: 'Mimi::you · Tailor',
  });
  assert.deepEqual(getCanonicalChamberPath('archive'), {
    path: '/pocket',
    title: 'Mimi::you · Pocket',
  });
  assert.deepEqual(getCanonicalChamberPath('the_loom'), {
    path: '/loom',
    title: 'Mimi::you · Loom',
  });
  assert.deepEqual(getCanonicalChamberPath('clique', 'stage'), {
    path: '/proscenium',
    title: 'Mimi::you · Proscenium',
  });
});

test('compileLoomCampaignSpecForStudio compiles a Loom asset deliverable and its uploaded references for Studio', () => {
  const campaign = {
    id: 'camp_1',
    ownerId: 'u1',
    canonicalRef: 'loom:camp_1',
    name: 'Autumn Monograph Launch',
    brandDoctrineId: 'doc_1',
    brandDoctrineRef: 'doctrine:1',
    applyPersonalTailor: true,
    sourceCampaign: {
      originMode: 'original',
      headlineSeed: 'Autumn Monograph Launch',
      intention: 'Introduce the tactile winter collection',
      canonicalThesis: 'Quiet architectural drapery photographed in raw north light',
      objective: 'Build collector anticipation',
      productEntryPoint: 'Monograph pre-order',
      distributionMode: 'organic',
      unstructuredBrief: '',
      referenceLinks: [],
      concordanceTokens: [],
      resolvedConcordanceBindings: [],
      selectedChannelIds: [],
      selectedAudienceIds: [],
      sessionAuraOverride: 'cool north-light restraint',
      sessionChromaticThemeRef: { themeId: 'theme_1', version: 1, adherenceMode: 'interpretive' },
    },
    customChannels: [],
    creativeApproaches: [
      {
        id: 'app_1',
        code: 'A1',
        title: 'Stillness over spectacle',
        leadStrategy: 'Editorial calm',
        hook: 'Single silhouette in quiet daylight',
        suitability: 'High',
        rationale: 'Differentiates from loud campaigns',
        status: 'approved',
      },
    ],
    platformDossiers: [],
    assetManifest: [
      {
        id: 'asset_1',
        masterKey: 'hero_film',
        title: 'Hero Editorial Plate',
        subtitle: 'Opening monograph cover study',
        action: 'create',
        status: 'planned',
        isSharedMaster: true,
        derivativeChannelIds: ['instagram'],
        destinationChannelNames: ['Instagram'],
        sourceChamberLabel: 'Studio',
        dispatchChamber: 'studio',
        originatingApproachIds: ['app_1'],
        targetAudienceNames: ['Design Collectors'],
        sourceProvenanceRef: 'loom:camp_1:asset_1',
        dependencies: [],
        references: [
          {
            id: 'ref_1',
            fileName: 'fabric-swatch.png',
            mimeType: 'image/png',
            kind: 'image',
            previewDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
            sizeBytes: 120,
            uploadedAt: Date.now(),
            note: 'Raw boiled wool texture',
          },
        ],
        specification: {
          composition: 'Asymmetric 3:4 portrait',
          subject: 'Sculptural wool coat on travertine plinth',
          visualHierarchy: 'Garment silhouette first',
          dimensionsOrFormat: '3:4 Vertical',
          typography: 'Editorial Serif',
          palette: 'Limestone & charcoal',
          motion: 'Still frame',
          sonicDirection: 'Felt piano & room tone',
          accessibilityRequirements: 'High contrast alt text',
        },
      },
    ],
    evaluationFramework: {
      primarySuccessSignals: [],
      organicNonGoalsEnforced: true,
      crossChamberLineageNote: '',
    },
    observations: [],
    revision: 1,
    revisionHistory: [],
    status: 'draft',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  } as unknown as LoomCampaignRecord;

  const pulled = compileLoomCampaignSpecForStudio(campaign, campaign.assetManifest[0]);
  assert.equal(pulled.sourceLabel, 'Autumn Monograph Launch · Hero Editorial Plate');
  assert.match(pulled.promptText, /Hero Editorial Plate/);
  assert.match(pulled.promptText, /Sculptural wool coat on travertine plinth/);
  assert.equal(pulled.sessionAuraOverride, 'cool north-light restraint');
  assert.equal(pulled.chromaticThemeId, 'theme_1');
  assert.equal(pulled.referenceMedia.length, 1);
  assert.equal(pulled.referenceMedia[0].name, 'fabric-swatch.png');
});
