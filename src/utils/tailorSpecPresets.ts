import type { TailorAestheticDetailing } from '../types';

export type TailorSpecCategory = 'all' | 'material' | 'optical' | 'prose';

export interface TailorSpecCategoryOption {
  id: TailorSpecCategory;
  label: string;
}

export const TAILOR_SPEC_CATEGORIES: TailorSpecCategoryOption[] = [
  { id: 'all', label: 'All (3)' },
  { id: 'material', label: 'Material & Print' },
  { id: 'optical', label: 'Optical & Visual' },
  { id: 'prose', label: 'Prose & Narrative' },
];

export interface TailorSpecPreset {
  id: string;
  label: string;
  summary: string;
  detailing: TailorAestheticDetailing;
}

export const TAILOR_SPEC_PRESETS: TailorSpecPreset[] = [
  {
    id: 'museum-monograph',
    label: 'Museum Monograph',
    summary: 'Cotton rag, overcast 6×7, curatorial cadence',
    detailing: {
      printFinishing: {
        paperStock: '300gsm Uncoated Cotton Rag',
        borderRule: '12mm Museum Shadow Gap',
        cornerStyle: 'Razor Sharp 0px',
        grainIntensity: 22,
      },
      opticalSignature: {
        lensCharacter: 'Medium Format 6x7',
        lightingKey: 'Overcast North-Light',
        filmEmulsion: 'Archival Digital Neutral',
        apertureDepth: 'f/11 Deep Architectural',
      },
      proseMechanics: {
        sentenceCadence: 'Measured Literary',
        marginaliaStyle: 'Footnotes & Catalog Codes',
        citationRegister: 'Curatorial Tombstone',
        syntaxDensity: 52,
      },
    },
  },
  {
    id: 'silver-gelatin-essay',
    label: 'Silver Gelatin Essay',
    summary: 'Washi vellum, Tri-X chiaroscuro, aphoristic voice',
    detailing: {
      printFinishing: {
        paperStock: 'Japanese Washi Vellum',
        borderRule: 'Hairline 0.5pt Rule',
        cornerStyle: 'Micro-Chamfer 4px',
        grainIntensity: 58,
      },
      opticalSignature: {
        lensCharacter: '50mm Standard Planar',
        lightingKey: 'Chiaroscuro Gallery',
        filmEmulsion: 'Silver Gelatin Tri-X',
        apertureDepth: 'f/4 Balanced Editorial',
      },
      proseMechanics: {
        sentenceCadence: 'Apothegmatic / Aphoristic',
        marginaliaStyle: 'Poetic Epigraphs',
        citationRegister: 'Continental Theory',
        syntaxDensity: 64,
      },
    },
  },
  {
    id: 'late-night-contact',
    label: 'Contact Sheet',
    summary: 'Newsprint, direct 35mm flash, clipped notes',
    detailing: {
      printFinishing: {
        paperStock: 'Newsprint 55gsm Pulp',
        borderRule: 'Crop Marks & Registration',
        cornerStyle: 'Razor Sharp 0px',
        grainIntensity: 74,
      },
      opticalSignature: {
        lensCharacter: '35mm Photojournalistic',
        lightingKey: 'Direct Flash Contact',
        filmEmulsion: 'Slide Chrome High-DMax',
        apertureDepth: 'f/1.4 Shallow Isolate',
      },
      proseMechanics: {
        sentenceCadence: 'Clipped Staccato',
        marginaliaStyle: 'Clinical Timestamps',
        citationRegister: 'Field Notebook',
        syntaxDensity: 34,
      },
    },
  },
  {
    id: 'sunlit-salon',
    label: 'Sunlit Salon Letter',
    summary: 'Silk folio, warm Portra rim light, whispered asides',
    detailing: {
      printFinishing: {
        paperStock: 'Silk-Coated Monograph',
        borderRule: 'Hairline 0.5pt Rule',
        cornerStyle: 'Soft Folio 12px',
        grainIntensity: 18,
      },
      opticalSignature: {
        lensCharacter: '85mm Portrait Compression',
        lightingKey: 'Golden Hour Rim',
        filmEmulsion: 'Portra Warm Halide',
        apertureDepth: 'f/1.4 Shallow Isolate',
      },
      proseMechanics: {
        sentenceCadence: 'Measured Literary',
        marginaliaStyle: 'Whispered Asides',
        citationRegister: 'Salon Letter',
        syntaxDensity: 46,
      },
    },
  },
  {
    id: 'brutalist-ledger',
    label: 'Brutalist Ledger',
    summary: 'Greyboard, anamorphic nocturne, layered prose',
    detailing: {
      printFinishing: {
        paperStock: 'Raw Greyboard Folio',
        borderRule: 'Double Archival Ledger',
        cornerStyle: 'Razor Sharp 0px',
        grainIntensity: 44,
      },
      opticalSignature: {
        lensCharacter: 'Anamorphic Wide',
        lightingKey: 'Tungsten Nocturne',
        filmEmulsion: 'Cyanotype / Wet Plate',
        apertureDepth: 'f/11 Deep Architectural',
      },
      proseMechanics: {
        sentenceCadence: 'Labyrinthine Periodic',
        marginaliaStyle: 'Footnotes & Catalog Codes',
        citationRegister: 'Field Notebook',
        syntaxDensity: 72,
      },
    },
  },
];

export function applyTailorSpecPreset(
  current: TailorAestheticDetailing,
  preset: TailorSpecPreset,
  scope: TailorSpecCategory
): TailorAestheticDetailing {
  if (scope === 'material') {
    return { ...current, printFinishing: { ...preset.detailing.printFinishing } };
  }
  if (scope === 'optical') {
    return { ...current, opticalSignature: { ...preset.detailing.opticalSignature } };
  }
  if (scope === 'prose') {
    return { ...current, proseMechanics: { ...preset.detailing.proseMechanics } };
  }
  return {
    printFinishing: { ...preset.detailing.printFinishing },
    opticalSignature: { ...preset.detailing.opticalSignature },
    proseMechanics: { ...preset.detailing.proseMechanics },
  };
}

function shallowEqual<T extends Record<string, string | number>>(a: T, b: T): boolean {
  const keys = Object.keys(a) as Array<keyof T>;
  return keys.every((k) => a[k] === b[k]);
}

export function doesTailorSpecPresetMatch(
  current: TailorAestheticDetailing,
  preset: TailorSpecPreset,
  scope: TailorSpecCategory
): boolean {
  if (scope === 'material') {
    return shallowEqual(current.printFinishing, preset.detailing.printFinishing);
  }
  if (scope === 'optical') {
    return shallowEqual(current.opticalSignature, preset.detailing.opticalSignature);
  }
  if (scope === 'prose') {
    return shallowEqual(current.proseMechanics, preset.detailing.proseMechanics);
  }
  return (
    shallowEqual(current.printFinishing, preset.detailing.printFinishing) &&
    shallowEqual(current.opticalSignature, preset.detailing.opticalSignature) &&
    shallowEqual(current.proseMechanics, preset.detailing.proseMechanics)
  );
}
