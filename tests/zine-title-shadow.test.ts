import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_EDITORIAL_PRESENTATION,
  DEFAULT_TITLE_SHADOW_BLUR,
  DEFAULT_TITLE_SHADOW_INTENSITY,
  TITLE_SHADOW_BLUR_MAX,
  TITLE_SHADOW_BLUR_MIN,
  TITLE_SHADOW_INTENSITY_MAX,
  TITLE_SHADOW_INTENSITY_MIN,
  buildTitleTextShadowCss,
  formatTitleShadowElevationLabel,
  normalizeEditorialPresentation,
  normalizeTitleShadowBlur,
  normalizeTitleShadowIntensity,
  resolveEditorialPresentationTokens,
} from '../src/utils/editorialPresentation';

test('shadow intensity and blur normalization clamp cleanly to valid ranges', () => {
  assert.equal(DEFAULT_TITLE_SHADOW_INTENSITY, 0);
  assert.equal(DEFAULT_TITLE_SHADOW_BLUR, 6);

  assert.equal(normalizeTitleShadowIntensity(undefined), 0);
  assert.equal(normalizeTitleShadowIntensity(null), 0);
  assert.equal(normalizeTitleShadowIntensity(-15), TITLE_SHADOW_INTENSITY_MIN);
  assert.equal(normalizeTitleShadowIntensity(48.6), 49);
  assert.equal(normalizeTitleShadowIntensity(180), TITLE_SHADOW_INTENSITY_MAX);

  assert.equal(normalizeTitleShadowBlur(undefined), 6);
  assert.equal(normalizeTitleShadowBlur(null), 6);
  assert.equal(normalizeTitleShadowBlur(-4), TITLE_SHADOW_BLUR_MIN);
  assert.equal(normalizeTitleShadowBlur(11.4), 11);
  assert.equal(normalizeTitleShadowBlur(99), TITLE_SHADOW_BLUR_MAX);

  assert.equal(formatTitleShadowElevationLabel(0), 'Flat');
  assert.equal(formatTitleShadowElevationLabel(20), 'Subtle');
  assert.equal(formatTitleShadowElevationLabel(45), 'Lifted');
  assert.equal(formatTitleShadowElevationLabel(70), 'Elevated');
  assert.equal(formatTitleShadowElevationLabel(95), 'Deep');
});

test('buildTitleTextShadowCss returns undefined when intensity is 0 and layered CSS shadow when active', () => {
  assert.equal(buildTitleTextShadowCss(0, 8), undefined);
  assert.equal(buildTitleTextShadowCss(0, 0), undefined);

  const crisp = buildTitleTextShadowCss(40, 2);
  assert.ok(crisp);
  assert.match(crisp!, /^0 \d+px 2px rgba\(20, 20, 19, 0\.\d+\)$/);

  const soft = buildTitleTextShadowCss(70, 12);
  assert.ok(soft);
  assert.match(soft!, /^0 \d+px 12px rgba\(20, 20, 19, 0\.\d+\), 0 1px \d+px rgba\(20, 20, 19, 0\.\d+\)$/);
});

test('editorialPresentation preserves shadow intensity/blur and resolves textShadow in optical tokens', () => {
  const normalized = normalizeEditorialPresentation({
    ...DEFAULT_EDITORIAL_PRESENTATION,
    titleShadowIntensity: 55,
    titleShadowBlur: 10,
  });
  assert.equal(normalized.titleShadowIntensity, 55);
  assert.equal(normalized.titleShadowBlur, 10);

  const tokens = resolveEditorialPresentationTokens(normalized);
  assert.equal(tokens.optical.titleShadowIntensity, 55);
  assert.equal(tokens.optical.titleShadowBlur, 10);
  assert.ok(tokens.optical.titleTextShadow);
  assert.equal(
    (tokens.optical.mastheadStyle as { textShadow?: string }).textShadow,
    tokens.optical.titleTextShadow
  );

  const offTokens = resolveEditorialPresentationTokens({
    ...normalized,
    titleShadowIntensity: 0,
  });
  assert.equal(offTokens.optical.titleTextShadow, undefined);
  assert.equal(
    (offTokens.optical.mastheadStyle as { textShadow?: string }).textShadow,
    undefined
  );
});

test('ZineTitleShadowControl exposes inline drop-shadow intensity slider and blur controls inside .zine-title-bar', () => {
  const shadowSrc = fs.readFileSync(
    path.resolve('src/components/ZineTitleShadowControl.tsx'),
    'utf8'
  );
  assert.match(shadowSrc, /data-testid="zine-title-shadow-control"/);
  assert.match(shadowSrc, /data-testid="zine-title-drop-shadow-slider"/);
  assert.match(shadowSrc, /data-testid="zine-title-drop-shadow-readout"/);
  assert.match(shadowSrc, /data-shadow-elevation=/);
  assert.match(shadowSrc, /aria-label="Zine title drop-shadow intensity"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-trigger"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-menu"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-intensity-slider"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-blur-slider"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-blur-dec"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-blur-inc"/);
  assert.match(shadowSrc, /data-testid="zine-title-shadow-reset"/);
  assert.match(shadowSrc, /useReducedMotion/);

  const readerSrc = fs.readFileSync(
    path.resolve('src/components/PublishedZineReader.tsx'),
    'utf8'
  );
  assert.equal((readerSrc.match(/<ZineTitleShadowControl/g) || []).length, 2);
  assert.match(readerSrc, /textShadow=\{activeTitleTextShadow\}/);
  assert.match(readerSrc, /headingTextShadow=\{activeTitleTextShadow\}/);

  const studioSrc = fs.readFileSync(
    path.resolve('src/components/AnalysisDisplay.tsx'),
    'utf8'
  );
  assert.equal((studioSrc.match(/<ZineTitleShadowControl/g) || []).length, 2);
  assert.match(studioSrc, /headingTextShadow=\{activePresentationTokens\.optical\.titleTextShadow\}/);
  assert.match(studioSrc, /textShadow=\{activePresentationTokens\.optical\.titleTextShadow\}/);

  const mastheadSrc = fs.readFileSync(
    path.resolve('src/components/EditorialZineMasthead.tsx'),
    'utf8'
  );
  assert.equal((mastheadSrc.match(/data-text-shadow=\{hasExplicitShadow \? 'active' : 'none'\}/g) || []).length, 4);
});
