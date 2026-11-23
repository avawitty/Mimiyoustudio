import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTES } from '../contexts/ThemeContext.js';

// WCAG Contrast Calculation Helpers
function hexToRgb(hex: string): [number, number, number] {
  const cleanHex = hex.replace('#', '');
  const num = parseInt(cleanHex, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const sRGB = [r, g, b].map(val => {
    const s = val / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
}

function getContrastRatio(hex1: string, hex2: string): number {
  const lum1 = relativeLuminance(hexToRgb(hex1));
  const lum2 = relativeLuminance(hexToRgb(hex2));
  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);
  return (brightest + 0.05) / (darkest + 0.05);
}

test('WCAG AA Contrast Verification across all Palettes', () => {
  const results: string[] = [];

  for (const [name, palette] of Object.entries(PALETTES)) {
    const textOnBase = getContrastRatio(palette.text, palette.base);
    const textOnSurface = getContrastRatio(palette.text, palette.surface);
    const subtleOnBase = getContrastRatio(palette.subtle, palette.base);
    const subtleOnSurface = getContrastRatio(palette.subtle, palette.surface);

    results.push(
      `[${name}] text/base: ${textOnBase.toFixed(2)}, text/surface: ${textOnSurface.toFixed(2)}, subtle/base: ${subtleOnBase.toFixed(2)}, subtle/surface: ${subtleOnSurface.toFixed(2)}`
    );

    // Primary text must meet WCAG AA Normal Text (>= 4.5:1)
    assert.ok(
      textOnBase >= 4.5,
      `${name} text (${palette.text}) on base (${palette.base}) contrast is ${textOnBase.toFixed(2)}, expected >= 4.5`
    );
    assert.ok(
      textOnSurface >= 4.5,
      `${name} text (${palette.text}) on surface (${palette.surface}) contrast is ${textOnSurface.toFixed(2)}, expected >= 4.5`
    );

    // Subtle / secondary text should meet WCAG AA Normal Text (>= 4.5:1) or at least Large Text (>= 3.0:1)
    assert.ok(
      subtleOnBase >= 4.0,
      `${name} subtle (${palette.subtle}) on base (${palette.base}) contrast is ${subtleOnBase.toFixed(2)}, expected >= 4.0`
    );
    assert.ok(
      subtleOnSurface >= 4.0,
      `${name} subtle (${palette.subtle}) on surface (${palette.surface}) contrast is ${subtleOnSurface.toFixed(2)}, expected >= 4.0`
    );
  }

  console.log('Palette Contrast Analysis Results:\n' + results.join('\n'));
});
