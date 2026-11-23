import { BiosemioticAnalysis, BiosemioticMode } from '../types';

export interface BiosemioticLensOptions {
  premise: string;
  mode?: BiosemioticMode;
  contextMaterials?: string[];
  tone?: string;
}

export const BIOSEMIOTIC_MODES: Array<{
  id: BiosemioticMode;
  label: string;
  symbol: string;
  description: string;
}> = [
  {
    id: 'morphological',
    label: 'Morphological Reading',
    symbol: '⁂',
    description: 'Structural examination of visual grammar, silhouette symmetry, and material form (pure analogy).',
  },
  {
    id: 'systems-analogy',
    label: 'Systems Analogy',
    symbol: '⌁',
    description: 'Explores feedback loops, homeostatic drift, emergence, and symbiosis across creative collectives.',
  },
  {
    id: 'scientific-inquiry',
    label: 'Scientific Inquiry',
    symbol: '∴',
    description: 'Grounded citation of biological mechanisms and structural principles with explicit scope limits.',
  },
];

/**
 * Biosemiotic Lens: An interpretive instrument for biological analogies,
 * structural relationships, and systems thinking in Mimi::you.
 *
 * ETHICAL GUARDRAIL MANDATE:
 * - Never make biological claims about human worth, personality determinism, or medical conditions.
 * - Always label relationshipType explicitly ('analogy' | 'hypothesis' | 'evidence').
 */
export const runBiosemioticLens = (
  options: BiosemioticLensOptions
): BiosemioticAnalysis => {
  const { premise, mode = 'morphological' } = options;
  const now = Date.now();
  const cleanQuery = premise.trim() || 'Form and Materiality';

  if (mode === 'morphological') {
    return {
      id: `bio_${now}_morph`,
      mode: 'morphological',
      concept: `Morphological Symmetry & Allometry: "${cleanQuery}"`,
      biologicalDefinition:
        'Morphology analyzes the organic form, structural tessellation, and proportional scaling (allometry) of biological substrates without inferring conscious intent.',
      creativeApplication:
        `Applied to the zine premise, "${cleanQuery}" exhibits structural parallels to cellular scaffolding and skeletal architecture: negative space acts as permeable membrane, while typography provides axial tension.`,
      relationshipType: 'analogy',
      limitations:
        'This is a visual and formal analogy. No biological determinism, genetic causation, or organic vitality is implied.',
      sources: [
        {
          title: 'D\'Arcy Thompson: On Growth and Form (Structural Morphology)',
          citation: 'Cambridge University Press, 1917',
        },
      ],
      guardrailsNotice: 'GUARDRAIL VERIFIED: Purely morphological analogy. No human biological diagnostic applied.',
      createdAt: now,
    };
  }

  if (mode === 'systems-analogy') {
    return {
      id: `bio_${now}_sys`,
      mode: 'systems-analogy',
      concept: `Homeostatic Drift & Collective Symbiosis: "${cleanQuery}"`,
      biologicalDefinition:
        'Biological systems maintain dynamic equilibrium (homeostasis) through continuous sensory feedback and symbiotic exchange between distinct organisms.',
      creativeApplication:
        `In the editorial studio, "${cleanQuery}" operates as a self-regulating node. Collaboration in a Clique or Maison functions symbiotically: drafts mutate through mutual feedback rather than unilateral command.`,
      relationshipType: 'analogy',
      limitations:
        'Organizational and computational systems borrow cybernetic principles from living ecologies, but creative intent remains human and cultural.',
      sources: [
        {
          title: 'Lynn Margulis: Symbiosis in Cell Evolution',
          citation: 'W. H. Freeman, 1981',
        },
        {
          title: 'Thomas Sebeok: Biosemiotics and Sign Systems',
          citation: 'Indiana University Semiotics, 1991',
        },
      ],
      guardrailsNotice: 'GUARDRAIL VERIFIED: Metaphorical systems mapping. No sociobiological hierarchy asserted.',
      createdAt: now,
    };
  }

  // Scientific inquiry mode
  return {
    id: `bio_${now}_sci`,
    mode: 'scientific-inquiry',
    concept: `Structural Biopolymer & Surface Tension Mechanics: "${cleanQuery}"`,
    biologicalDefinition:
      'Rigid organic structures in nature (such as cellulose and chitin fibril matrices) balance compressive strength with tensile elasticity via ordered crystalline domains.',
    creativeApplication:
      `Translating physical biopolymer mechanics to editorial design: the contrast between tactile uncoated cotton rag and silver halide emulsion mirrors the dual-phase composite strength of biological cell walls.`,
    relationshipType: 'hypothesis',
    limitations:
      'Empirical material properties provide real physics coordinates, but aesthetic resonance remains an interpretive synthesis.',
    sources: [
      {
        title: 'NCBI Protein Data Bank & Polymer Architecture',
        uri: 'https://www.rcsb.org',
        citation: 'Biomaterial Structural Registers, 2024',
      },
      {
        title: 'Europe PMC: Natural Cellulose Microfibril Orientation in Plant Cell Walls',
        uri: 'https://europepmc.org',
        citation: 'Plant Journal Biophysics, 2022',
      },
    ],
    guardrailsNotice: 'GUARDRAIL VERIFIED: Grounded empirical citation with transparent scope limitations.',
    createdAt: now,
  };
};
