import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  describeObsidianMirrorMode,
  describeDarkroomWorkbenchState,
  describeSalonSessionBoundary,
} from '../src/utils/interiorContinuity';

const ROOT = process.cwd();
const readSource = (relativePath: string) =>
  fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

// =============================================================================
// 1. PURE ADAPTER UNIT TESTS
// =============================================================================

test('describeObsidianMirrorMode maps all four existing modes to Section 06 labels and zero-AI load guarantees', () => {
  const reflection = describeObsidianMirrorMode({
    mode: 'obsidian-reading',
    cachedReadingCount: 3,
    hasPersonalCosmic: false,
  });
  assert.equal(reflection.organizationalLabel, 'Reflection');
  assert.equal(reflection.usesAiOnLoad, false);
  assert.match(reflection.epistemicBadge, /Symbolic/i);
  assert.match(reflection.epistemicBadge, /Non-Diagnostic/i);
  assert.match(reflection.privacyBoundary, /never publishes/i);
  assert.match(reflection.historyLabel, /3 cached local readings available without AI/i);

  const celestial = describeObsidianMirrorMode({
    mode: 'cosmic-reading',
    cachedReadingCount: 0,
    hasPersonalCosmic: true,
    hideCosmicOnShare: true,
  });
  assert.equal(celestial.organizationalLabel, 'Celestial');
  assert.equal(celestial.usesAiOnLoad, false);
  assert.match(celestial.privacyBoundary, /hidden on shared editions/i);

  const structural = describeObsidianMirrorMode({
    mode: 'site-graph',
    cachedReadingCount: 1,
    hasPersonalCosmic: false,
  });
  assert.equal(structural.organizationalLabel, 'Structural');
  assert.match(structural.epistemicBadge, /Zero AI Calls/i);

  const semantic = describeObsidianMirrorMode({
    mode: 'semantic-inventory',
    cachedReadingCount: 1,
    hasPersonalCosmic: false,
  });
  assert.equal(semantic.organizationalLabel, 'Semantic');
  assert.match(semantic.privacyBoundary, /withheld from Public-Safe JSON-LD/i);
});

test('describeDarkroomWorkbenchState maps all eight instruments onto Section 07 lifecycle and distinguishes sample specimens', () => {
  const synthSample = describeDarkroomWorkbenchState({
    activeTab: 'synthesis',
    activeRecipeName: 'Monolith Haze',
    activeRecipeVersion: 2,
    activeRecipeSource: 'extracted',
    recipeCount: 4,
    isIllustrativeSpecimenActive: true,
  });
  assert.equal(synthSample.lifecycleStage, 'Develop');
  assert.match(synthSample.recipeIdentityLabel, /Monolith Haze \(v2 · extracted\)/);
  assert.match(synthSample.provenanceSummary, /Illustrative sample specimen/i);
  assert.match(synthSample.nonDestructiveNotice, /non-destructive/i);

  const liveSonic = describeDarkroomWorkbenchState({
    activeTab: 'sonic',
    activeRecipeName: null,
    recipeCount: 2,
    isIllustrativeSpecimenActive: false,
  });
  assert.equal(liveSonic.lifecycleStage, 'Transpose');
  assert.match(liveSonic.provenanceSummary, /User-supplied or live-session media/i);
  assert.match(liveSonic.recipeIdentityLabel, /2 saved treatment recipes/);

  const compare = describeDarkroomWorkbenchState({
    activeTab: 'treatments',
    activeRecipeName: 'Silver Obscura',
    activeRecipeVersion: 1,
    recipeCount: 3,
    isIllustrativeSpecimenActive: true,
  });
  assert.equal(compare.lifecycleStage, 'Compare');
});

test('describeSalonSessionBoundary communicates session-only scope, private Pocket pins, and live recording banner', () => {
  const idle = describeSalonSessionBoundary({
    pinnedCount: 0,
    isLiveActive: false,
    liveStatus: 'Standby',
  });
  assert.equal(idle.sessionScopeLabel, 'Session-Only Dialogue');
  assert.match(idle.preservationHint, /browser session only/i);
  assert.match(idle.preservationHint, /never added to global taste memory/i);
  assert.equal(idle.liveRecordingBannerLabel, null);

  const live = describeSalonSessionBoundary({
    pinnedCount: 2,
    isLiveActive: true,
    liveStatus: 'Live Session Active',
  });
  assert.match(live.pinnedCountLabel, /2 pinned to Pocket \(private · proposed\)/);
  assert.match(live.mediaStorageNotice, /temporary blob links cannot be archived/i);
  assert.match(live.liveRecordingBannerLabel || '', /Microphone live · Live Session Active/);
});

// =============================================================================
// 2. CHAMBER SOURCE CONTRACT TESTS (SECTIONS 06, 07, 08)
// =============================================================================

test('ObsidianMirror preserves dark obsidian surface, deterministic site graph, Section 06 labels, and Archive history instrument', () => {
  const src = readSource('src/components/ObsidianMirror.tsx');

  // Visual Preservation: deliberate obsidian-black interior
  assert.ok(src.includes('bg-black text-white'), 'Obsidian Mirror must preserve deliberate dark interior');
  assert.ok(src.includes('data-testid="obsidian-mirror-observatory"'));

  // Section 06 organizational labels mapped onto existing 4 modes
  assert.ok(src.includes('CHAMBER 06 · INTERIOR'));
  assert.ok(src.includes('role="tablist"'));
  assert.ok(src.includes('data-testid="mirror-mode-reading"'));
  assert.ok(src.includes('data-testid="mirror-mode-cosmic"'));
  assert.ok(src.includes('data-testid="mirror-mode-site-graph"'));
  assert.ok(src.includes('data-testid="mirror-mode-semantic-inventory"'));
  assert.match(src, />\s*Reflection\s*</);
  assert.match(src, />\s*Celestial\s*</);
  assert.match(src, />\s*Structural\s*</);
  assert.match(src, />\s*Semantic\s*</);

  // Epistemic ledger and explicit Archive instrument for cached history without AI
  assert.ok(src.includes('data-testid="mirror-epistemic-strip"'));
  assert.ok(src.includes('data-testid="mirror-history-archive-instrument"'));
  assert.ok(src.includes('<ChamberInstruments'));
  assert.ok(src.includes('available without AI'));
});

test('DarkroomView aligns with Section 07 Atelier contract, removes fabricated logs/telemetry, and surfaces sample/error truth', () => {
  const src = readSource('src/components/DarkroomView.tsx');

  // Section 07 header & lifecycle
  assert.ok(src.includes('CHAMBER 07 · ATELIER'));
  assert.ok(src.includes('EXTRACT → CALIBRATE → DEVELOP → COMPARE → PRESERVE → TRANSPOSE'));
  assert.ok(src.includes('data-testid="darkroom-atelier-status"'));

  // Zero decorative system code, zero fabricated pre-populated console timestamps, zero "VERIFIABLE TELEMETRY"
  assert.ok(!src.includes('SYS.OP.8821-X'), 'Decorative fake system op code must be removed');
  assert.ok(!src.includes('[22:57:22]'), 'Fabricated pre-populated synthesis logs must be removed');
  assert.ok(!src.includes('VERIFIABLE TELEMETRY'), 'Model-generated reading must not claim verifiable telemetry');

  // Honest sample specimen labeling, accessible Sonic upload control, and provider failure surfacing
  assert.ok(src.includes('ILLUSTRATIVE SAMPLE SPECIMEN'));
  assert.ok(src.includes('data-testid="darkroom-sonic-upload-btn"'));
  assert.ok(src.includes('Upload Audio / Video'));
  assert.ok(src.includes('OBSERVED VISUAL ATTRIBUTES (DRAFT ANALYSIS)'));
  assert.ok(src.includes('darkroom-mobile-instrument'));
  assert.ok(src.includes('role="alert"'));
});

test('CuratorialSalon aligns with Section 08 Interior contract, removes dead mixer, and keeps recording visible and stoppable outside collapsed instruments', () => {
  const src = readSource('src/components/CuratorialSalon.tsx');

  // Section 08 header & 8/12 + 4/12 layout with ChamberInstruments
  assert.ok(src.includes('CHAMBER 08 · INTERIOR · CURATORIAL SALON'));
  assert.ok(src.includes('lg:col-span-8'));
  assert.ok(src.includes('lg:col-span-4'));
  assert.ok(src.includes('<ChamberInstruments'));

  // Session-only preservation boundary & visible stoppable recording banner outside collapsed disclosure
  assert.ok(src.includes('data-testid="salon-session-status"'));
  assert.ok(src.includes('data-testid="salon-live-recording-banner"'));
  assert.ok(src.includes('Stop Voice Recording'));

  // Dead decorative Ambient Soundscape Mixer removed
  assert.ok(!src.includes('SOUNDSCAPE MIXER'), 'Dead unwired soundscape mixer must be removed');
  assert.ok(!src.includes('ambientLayer'), 'Unused ambient mixer state must be removed');

  // Preserves active owner/proposed-state Pocket pinning contract
  assert.ok(src.includes('buildSalonPocketItem'));
  assert.ok(src.includes('saveCompletePocketItem'));
  assert.ok(src.includes('aria-pressed='));
});
