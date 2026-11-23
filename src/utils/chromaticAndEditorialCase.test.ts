import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackZine,
  formulateUniqueZineTitle,
  normalizeEditorialSentenceCase,
  SEED_ZINES,
  stripEditorialContextBundle,
  toEditorialTitleCase,
} from './zineLogic';
import { ALL_PALETTES, CORE_PALETTES, EXTENDED_PALETTES } from '../design-system/palettes';
import {
  getContrastRatio,
  resolvePalette,
  resolvePaletteId,
} from '../design-system/theme/resolveTheme';
import { MATERIAL_PRESETS } from '../design-system/tokens/materials';

describe('Zine Text Capitalization, Context Bundle Stripping & Unique Title Formulation', () => {
  it('strips bounded context bundles completely from prompts and leaked paragraphs', () => {
    const rawWithBundle = `The glitch is merely the seam where reality exceeds its frame. Perfection is a curated omission.

--- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] ---
WORKTABLE DRAFT: "Objects of Affection" — A study in material, desire, and the things we choose to keep.
EDITORIAL POSITION:
• Subject: The Burgundy Bag · Vegetable-tanned oxblood box calfskin with unbranded brass clasp
• Central Thesis: The glitch is merely the seam where reality exceeds its frame.
--- [END EDITORIAL CONTEXT BUNDLE] ---`;

    const stripped = stripEditorialContextBundle(rawWithBundle);
    assert.equal(
      stripped,
      'The glitch is merely the seam where reality exceeds its frame. Perfection is a curated omission.'
    );
    assert.ok(!stripped.includes('BOUNDED CONTEXT BUNDLE'));
    assert.ok(!stripped.includes('WORKTABLE DRAFT:'));

    // Also test the exact corrupted string from screenshot IMG_5167_08cb13bd.jpeg
    const corruptedFromScreenshot = `WE BEGIN WITH THE RAW ADMISSION: "THE GLITCH IS MERELY THE SEAM WHERE REALITY EXCEEDS ITS FRAME. PERFECTION IS A CURATED OMISSION. --- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] --- WORKTABLE DRAFT: "OBJECTS OF AFFECTION" — A STUDY IN MATERIAL, DESIRE, AND THE THINGS WE CHOOSE TO KEEP. EDITORIAL POSITION: · SUBJECT: THE BURGUNDY BAG". IN THIS CHIC CALIBRATION, THE SUBJECT IS FRAMED.`;
    const healed = normalizeEditorialSentenceCase(corruptedFromScreenshot);
    assert.ok(!healed.includes('BOUNDED CONTEXT BUNDLE'));
    assert.ok(!healed.includes('WORKTABLE DRAFT'));
    // Ensure healed text is in calm sentence case, not screaming all-caps
    const upperLetters = healed.replace(/[^A-Z]/g, '').length;
    const allLetters = healed.replace(/[^A-Za-z]/g, '').length;
    assert.ok(upperLetters / allLetters < 0.25, `Expected sentence case, got: ${healed}`);
  });

  it('formulates unique editorial Title-Case titles instead of parsed query slices or all-caps', () => {
    const query = 'can you tell me why this vintage burgundy leather bag feels so timeless';
    const title = formulateUniqueZineTitle(query, 'Chic', 42);

    assert.ok(title.length > 4);
    assert.notEqual(title, title.toUpperCase(), 'Title must not be ALL-CAPS');
    assert.ok(!title.toUpperCase().startsWith('THE CAN YOU'), 'Title must not be a parsed query slice');
    assert.equal(title, toEditorialTitleCase(title));
  });

  it('builds fallback zines with sentence-case body prose, Title-Case headlines, and zero bundle leakage', () => {
    const bundledInput = `The glitch is merely the seam where reality exceeds its frame.
--- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] ---
WORKTABLE DRAFT: "Objects of Affection"
EDITORIAL POSITION:
• Subject: The Burgundy Bag · Vegetable-tanned oxblood box calfskin with unbranded brass clasp
--- [END EDITORIAL CONTEXT BUNDLE] ---`;

    const zine = buildFallbackZine(bundledInput, 'Chic', 'subject_01');
    assert.notEqual(zine.title, zine.title.toUpperCase());
    assert.ok(!zine.seedPrompt?.includes('BOUNDED CONTEXT BUNDLE'));

    for (const page of zine.pages) {
      assert.ok(page.headline, 'Page headline should exist');
      assert.notEqual(page.headline, page.headline!.toUpperCase(), 'Headline should be Title Case, not ALL-CAPS');
      assert.ok(page.bodyCopy, 'Page bodyCopy should exist');
      assert.ok(!page.bodyCopy!.includes('BOUNDED CONTEXT BUNDLE'));
      const upperRatio =
        page.bodyCopy!.replace(/[^A-Z]/g, '').length /
        page.bodyCopy!.replace(/[^A-Za-z]/g, '').length;
      assert.ok(upperRatio < 0.2, `Page bodyCopy should be natural sentence case, got: ${page.bodyCopy}`);
    }
  });

  it('ensures SEED_ZINES use Title-Case titles and natural sentence-case prose', () => {
    for (const seed of SEED_ZINES) {
      assert.notEqual(seed.title, seed.title.toUpperCase(), `Seed title ${seed.title} should not be ALL-CAPS`);
      for (const page of seed.content.pages) {
        const upperRatio =
          (page.bodyCopy || '').replace(/[^A-Z]/g, '').length /
          Math.max(1, (page.bodyCopy || '').replace(/[^A-Za-z]/g, '').length);
        assert.ok(upperRatio < 0.2, `Seed page bodyCopy in ${seed.title} should be sentence case`);
      }
    }
  });
});

describe('Mimi:: Chromatic System Architecture (Palettes, Modes, Materials & WCAG Contrast)', () => {
  it('defines Core 4 and Extended 5 palettes and retires Moss as a standalone palette', () => {
    assert.equal(CORE_PALETTES.length, 4);
    assert.deepEqual(
      CORE_PALETTES.map((p) => p.id),
      ['porcelain', 'atelier', 'void', 'tabloid-blood']
    );

    assert.equal(EXTENDED_PALETTES.length, 5);
    assert.deepEqual(
      EXTENDED_PALETTES.map((p) => p.id),
      ['wild-berry', 'winter-sky', 'orchid-study', 'oxide', 'stone']
    );

    assert.equal(ALL_PALETTES.length, 9);
    assert.ok(!ALL_PALETTES.some((p) => p.id === 'moss'));

    // Legacy "moss" migrates gracefully to "orchid-study"
    assert.equal(resolvePaletteId('moss'), 'orchid-study');
    assert.equal(resolvePalette('Moss').id, 'orchid-study');
  });

  it('defines material surface presets separate from color hexes', () => {
    assert.ok(MATERIAL_PRESETS['lead-grain'].textureUrl?.endsWith('lead-grain.webp'));
    assert.ok(MATERIAL_PRESETS['paper-fine'].textureUrl?.endsWith('uncoated-paper.webp'));
    assert.ok(MATERIAL_PRESETS['canvas-fine'].textureUrl?.endsWith('canvas-fine.webp'));
    assert.equal(MATERIAL_PRESETS['lacquer'].textureOpacity, 0);
  });

  it('enacts baseline Porcelain theme with clean white #FFFFFF base and true black #000000 dark mode', () => {
    const porcelain = resolvePalette('porcelain');
    assert.equal(porcelain.id, 'porcelain');
    assert.equal(porcelain.light.colors.canvas, '#FFFFFF', 'Baseline light canvas must be clean white #FFFFFF');
    assert.equal(porcelain.dark.colors.canvas, '#000000', 'Baseline dark canvas must be true black #000000');
    assert.equal(porcelain.light.colors.surfaceRaised, '#FFFFFF');

    const voidPaletteDef = resolvePalette('void');
    assert.equal(voidPaletteDef.dark.colors.canvas, '#000000', 'Void dark canvas must be true black #000000');
  });

  it('enforces WCAG AA contrast (>= 4.5:1) across all 9 palettes in both Light and Dark modes (including header surface, buttons, and selection)', () => {
    for (const palette of ALL_PALETTES) {
      for (const mode of ['light', 'dark'] as const) {
        const { colors } = palette[mode];
        const fgOnCanvas = getContrastRatio(colors.foreground, colors.canvas);
        const fgOnSurface = getContrastRatio(colors.foreground, colors.surface);
        const fgOnSurfaceRaised = getContrastRatio(colors.foreground, colors.surfaceRaised);
        const fgOnSelection = getContrastRatio(colors.foreground, colors.selection);
        const mutedOnCanvas = getContrastRatio(colors.foregroundMuted, colors.canvas);
        const mutedOnSurface = getContrastRatio(colors.foregroundMuted, colors.surface);
        const onAccentContrast = getContrastRatio(colors.onAccent, colors.accent);

        assert.ok(
          fgOnCanvas >= 4.5,
          `${palette.name} (${mode}) foreground on canvas contrast ${fgOnCanvas.toFixed(2)} < 4.5`
        );
        assert.ok(
          fgOnSurface >= 4.5,
          `${palette.name} (${mode}) header foreground on surface contrast ${fgOnSurface.toFixed(2)} < 4.5`
        );
        assert.ok(
          fgOnSurfaceRaised >= 4.5,
          `${palette.name} (${mode}) header button foreground on surfaceRaised contrast ${fgOnSurfaceRaised.toFixed(2)} < 4.5`
        );
        assert.ok(
          fgOnSelection >= 4.5,
          `${palette.name} (${mode}) foreground on selection contrast ${fgOnSelection.toFixed(2)} < 4.5`
        );
        assert.ok(
          mutedOnCanvas >= 4.5,
          `${palette.name} (${mode}) foregroundMuted on canvas contrast ${mutedOnCanvas.toFixed(2)} < 4.5`
        );
        assert.ok(
          mutedOnSurface >= 4.5,
          `${palette.name} (${mode}) foregroundMuted on surface contrast ${mutedOnSurface.toFixed(2)} < 4.5`
        );
        assert.ok(
          onAccentContrast >= 4.5,
          `${palette.name} (${mode}) onAccent on accent contrast ${onAccentContrast.toFixed(2)} < 4.5`
        );
      }
    }
  });
});
