import { VisualPreset, VisualIntentionContract } from '../types';

export interface OmniLoopDefaultAsset {
  id: string;
  presetKey: 'the_relic' | 'the_institution' | 'the_specimen';
  title: string;
  subtitle: string;
  description: string;
  forChambers: string[];
  citationUrl: string;
  citationText: string;
  imageUrl: string;
}

export const OMNI_LOOP_DEFAULTS: Record<'the_relic' | 'the_institution' | 'the_specimen', OmniLoopDefaultAsset> = {
  the_relic: {
    id: 'default_relic_v1',
    presetKey: 'the_relic',
    title: '01 — The Relic',
    subtitle: 'Sculptural Specimen & Metallic Object Study',
    description:
      'Object-centered photography. Sculptural garments, metallic loops, ceramic specimens, and museum-like arrangements.',
    forChambers: ['the_edit', 'wardrobe', 'artifact_placeholders', 'product_treatments', 'tailor'],
    citationUrl: 'http://www.kfond.com/',
    citationText: 'KFOND Sculptural Specimen — http://www.kfond.com/',
    imageUrl: '/assets/aistudio/239A82D9-7A63-4F79-AEDD-1A5E3818C7DA_763a7fa0.jpeg',
  },
  the_institution: {
    id: 'default_institution_v1',
    presetKey: 'the_institution',
    title: '02 — The Institution',
    subtitle: 'Brutalist Travertine Corridor & Monastic Architecture',
    description:
      'Empty galleries, impossible corridors, circular architecture, and spaces that suggest a fictional organization without depicting a literal cult.',
    forChambers: ['studio', 'zine_covers', 'chapters', 'visual_interludes'],
    citationUrl: 'https://archief.glean.art/artikels/in-gesprek-met-renato-nicolodi',
    citationText: 'Renato Nicolodi Architectural Sanctuary — https://archief.glean.art/artikels/in-gesprek-met-renato-nicolodi',
    imageUrl: '/assets/aistudio/7B0DD81F-C56F-4D4C-94A3-C977F977EE90_87cb24b3.jpeg',
  },
  the_specimen: {
    id: 'default_specimen_v1',
    presetKey: 'the_specimen',
    title: '03 — The Specimen',
    subtitle: 'Cyanotype Botanical Photogram (1853)',
    description:
      'Cyanotypes, translucent materials, scientific photography, botanical fragments, and catalogued visual anomalies.',
    forChambers: ['scry', 'darkroom', 'research_lineage', 'evidence_illustrations', 'pocket'],
    citationUrl: 'https://www.moma.org/collection/works/5267',
    citationText: 'Anna Atkins. Aspidium Lobatum. 1853 | MoMA',
    imageUrl: '/assets/aistudio/2A6574F9-9171-49F4-BC01-41C278CE406A_c2e1a422.jpeg',
  },
};

/**
 * Returns the Omni Loop default asset for a given preset key or chamber.
 */
export function getDefaultAssetForPreset(presetKey?: VisualPreset): OmniLoopDefaultAsset {
  if (presetKey && OMNI_LOOP_DEFAULTS[presetKey]) {
    return OMNI_LOOP_DEFAULTS[presetKey];
  }
  return OMNI_LOOP_DEFAULTS.the_institution;
}

/**
 * Resolves the default asset based on active chamber context.
 */
export function getDefaultAssetForChamber(chamberName: string): OmniLoopDefaultAsset {
  const c = (chamberName || '').toLowerCase();
  if (['the_edit', 'wardrobe', 'tailor', 'garment', 'product'].some((k) => c.includes(k))) {
    return OMNI_LOOP_DEFAULTS.the_relic;
  }
  if (['scry', 'darkroom', 'pocket', 'evidence', 'lineage'].some((k) => c.includes(k))) {
    return OMNI_LOOP_DEFAULTS.the_specimen;
  }
  return OMNI_LOOP_DEFAULTS.the_institution;
}

/**
 * Constructs a default VisualIntentionContract for decorative fallbacks.
 */
export function getDefaultIntentionContract(
  presetKey?: VisualPreset,
  chamberName?: string
): VisualIntentionContract {
  const asset = presetKey
    ? getDefaultAssetForPreset(presetKey)
    : getDefaultAssetForChamber(chamberName || 'studio');

  return {
    imageRole: 'decorative_fallback',
    operation: 'interlude',
    fidelity: 'conceptual',
    exclusions: ['ui_elements', 'screenshots', 'browser_chrome', 'interface_buttons', 'app_frame'],
    preset: asset.presetKey,
    isFactualSource: false,
    provenanceVerified: true,
  };
}

/**
 * Checks if a given image URL belongs to a decorative fallback asset.
 */
export function isDecorativeFallbackUrl(url?: string | null): boolean {
  if (!url) return false;
  return Object.values(OMNI_LOOP_DEFAULTS).some((asset) => url.includes(asset.imageUrl));
}

/**
 * Safeguard: Prevents decorative fallback aesthetics from polluting user taste profiles.
 */
export function canInfluenceTasteProfile(contract?: VisualIntentionContract): boolean {
  if (!contract) return true;
  if (contract.isFactualSource === false || contract.imageRole === 'decorative_fallback') {
    return false;
  }
  return true;
}
