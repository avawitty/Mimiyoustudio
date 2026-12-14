import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { compileContinuityBuildBrief } from '../src/utils/crossChamberContinuity';
import { generateSurfaceSuggestions } from '../src/services/aestheticIntelligenceService';
import { mimiIntelligenceService } from '../src/services/mimiIntelligenceService';
import type { AestheticObservation } from '../src/types/aestheticIntelligence';

function makeObs(overrides: Partial<AestheticObservation>): AestheticObservation {
  return {
    id: `obs_${Math.random().toString(36).slice(2, 7)}`,
    ownerId: 'owner_cc',
    type: 'recurrence',
    label: 'Translucent linen',
    summary: 'Recurring translucent textile motif',
    dimensions: ['material'],
    evidenceIds: ['ev_1', 'ev_2'],
    sourceMioIds: ['mio_1'],
    relatedGraphNodeIds: [],
    independentSourceCount: 2,
    independentProjectCount: 2,
    confidence: 0.95,
    evidenceStrengthLabel: 'Confirmed by you',
    evidenceStrengthScore: 0.95,
    scope: 'personal',
    status: 'confirmed',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

test('compileContinuityBuildBrief includes confirmed personal observations and excludes proposed/project/dismissed/revoked/cross-owner ones', () => {
  const confirmedPersonal = makeObs({
    id: 'obs_ok_personal',
    label: 'Diffused architectural daylight',
    scope: 'personal',
    status: 'confirmed',
  });
  const correctedPersonal = makeObs({
    id: 'obs_ok_corrected',
    label: 'Raw plaster',
    correctedLabel: 'Hand-troweled limewash',
    scope: 'personal',
    status: 'corrected',
  });
  const proposedObs = makeObs({
    id: 'obs_proposed',
    label: 'Unconfirmed chrome',
    scope: 'personal',
    status: 'proposed',
  });
  const projectOnlyObs = makeObs({
    id: 'obs_project_only',
    label: 'Temporary stage lighting',
    scope: 'project',
    status: 'confirmed',
  });
  const dismissedObs = makeObs({
    id: 'obs_dismissed',
    label: 'Dismissed glossy lacquer',
    scope: 'personal',
    status: 'dismissed',
  });
  const suppressedObs = makeObs({
    id: 'obs_suppressed',
    label: 'Suppressed neon',
    scope: 'personal',
    status: 'suppressed',
  });
  const revokedMioBackedObs = makeObs({
    id: 'obs_revoked_mio',
    label: 'Revoked motif',
    scope: 'personal',
    status: 'confirmed',
    sourceMioIds: ['mio_revoked_99'],
  });
  const crossOwnerObs = makeObs({
    id: 'obs_other_owner',
    ownerId: 'someone_else',
    label: 'Other creator taste',
    scope: 'personal',
    status: 'confirmed',
  });

  const brief = compileContinuityBuildBrief({
    ownerId: 'owner_cc',
    aestheticObservations: [
      confirmedPersonal,
      correctedPersonal,
      proposedObs,
      projectOnlyObs,
      dismissedObs,
      suppressedObs,
      revokedMioBackedObs,
      crossOwnerObs,
    ],
    revokedIds: ['mio_revoked_99'],
  });

  assert.ok(brief.tasteAnchors.includes('Diffused architectural daylight'));
  assert.ok(brief.tasteAnchors.includes('Hand-troweled limewash'));
  assert.equal(brief.tasteAnchors.includes('Unconfirmed chrome'), false);
  assert.equal(brief.tasteAnchors.includes('Temporary stage lighting'), false);
  assert.equal(brief.tasteAnchors.includes('Dismissed glossy lacquer'), false);
  assert.equal(brief.tasteAnchors.includes('Suppressed neon'), false);
  assert.equal(brief.tasteAnchors.includes('Revoked motif'), false);
  assert.equal(brief.tasteAnchors.includes('Other creator taste'), false);

  for (const excludedId of [
    'obs_proposed',
    'obs_project_only',
    'obs_dismissed',
    'obs_suppressed',
    'obs_revoked_mio',
    'obs_other_owner',
  ]) {
    assert.ok(
      brief.excludedEntryIds.includes(excludedId),
      `Expected ${excludedId} to appear in excludedEntryIds`
    );
  }
});

test('generateSurfaceSuggestions adapts per chamber surface and provides non-destructive Studio preview patch', async () => {
  const ownerId = `owner_surf_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(ownerId);
  await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Translucent linen drapery over raw travertine plinths in quiet daylight',
    chamberOrigin: 'Pocket',
  });
  await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Sheer translucent organza paired with matte stone and diffused north light',
    chamberOrigin: 'Studio',
  });
  await mimiIntelligenceService.ingest({
    ownerId,
    text: 'Translucent chiffon veil beside carved limestone column',
    chamberOrigin: 'Scry',
  });

  const mios = mimiIntelligenceService.getAllMios(ownerId);

  // Studio surface: max 1 suggestion, includes non-destructive preview_studio patch
  const studioSuggestions = generateSurfaceSuggestions({
    snapshot: { ownerId, mios, activeProjectId: 'proj_s1' },
    surface: 'studio',
    isUserActivelyEditing: false,
  });
  assert.ok(studioSuggestions.length <= 1);
  if (studioSuggestions.length === 1) {
    const previewAction = studioSuggestions[0].actions.find((a) => a.type === 'preview_studio');
    assert.ok(previewAction?.studioPreviewPatch, 'Studio suggestion must include non-destructive preview patch');
    assert.equal(studioSuggestions[0].voiceRole, 'editor');
  }

  // Active editing guard silences Studio suggestions
  const whileTyping = generateSurfaceSuggestions({
    snapshot: { ownerId, mios, activeProjectId: 'proj_s1' },
    surface: 'studio',
    isUserActivelyEditing: true,
  });
  assert.equal(whileTyping.length, 0, 'Must never interrupt active typing in Studio');

  // Home surface: max 1 proactive observation
  const homeSuggestions = generateSurfaceSuggestions({
    snapshot: { ownerId, mios },
    surface: 'home',
    proactiveSurfacedThisSession: 0,
  });
  assert.ok(homeSuggestions.length <= 1);

  // Pocket surface: max 1 proactive observation
  const pocketSuggestions = generateSurfaceSuggestions({
    snapshot: { ownerId, mios },
    surface: 'pocket',
    proactiveSurfacedThisSession: 0,
  });
  assert.ok(pocketSuggestions.length <= 1);
});

test('TasteGraphChamber and ScryChamber preserve required structural markers and Intuition surfaces', () => {
  const tasteGraphSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/TasteGraphChamber.tsx'),
    'utf-8'
  );
  const scrySource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ScryChamber.tsx'),
    'utf-8'
  );

  assert.ok(
    tasteGraphSource.includes('data-testid="taste-graph-top-tabs"'),
    'TasteGraphChamber must render editorial top-level tabs'
  );
  assert.equal(
    scrySource.includes('Travertine shadow joints'),
    false,
    'ScryChamber must not hardcode "Travertine shadow joints"'
  );
});
