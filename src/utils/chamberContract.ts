/**
 * MIMI CHAMBER CONTRACT REGISTRY & AUDIT SYSTEM
 *
 * Enforces stable operational meanings for shared interface controls across
 * Studio, Pocket, and Darkroom while adapting contextual actions and labels.
 *
 * Five Shared Controls:
 * 1. Attachments (⊕ / +): Intake & Material Specimen Attachment
 * 2. Treatments (◇): Transformation Configuration & Visual Shaders
 * 3. Anchors (⌁): Continuity, Linkage & Star-tag Reference Binding
 * 4. Protocol (☷): Editorial Guidelines, Constraints & Preservations
 * 5. Pre-flight (∴): Context Synthesis & Pre-flight Execution Checkpoint
 */

export type SharedActionKey = 'attachments' | 'treatments' | 'anchors' | 'protocol' | 'preflight';
export type ChamberId = 'studio' | 'pocket' | 'darkroom';

export interface ChamberActionContract {
  actionKey: SharedActionKey;
  chamberId: ChamberId;
  symbol: string;
  name: string;
  invariantMeaning: string;
  contextualAction: string;
  resultingState: string;
  badgeLabel: string;
}

const CONTRACT_REGISTRY: Record<SharedActionKey, Record<ChamberId, ChamberActionContract>> = {
  attachments: {
    studio: {
      actionKey: 'attachments',
      chamberId: 'studio',
      symbol: '⊕',
      name: 'Universal Intake',
      invariantMeaning: 'Add material specimens or typed reference files to active workspace.',
      contextualAction: 'Open Common Aperture intake drawer to attach images, audio, video, text, links, or saved library items.',
      resultingState: 'Typed asset records bound to manuscript draft context.',
      badgeLabel: 'Studio intake drawer open',
    },
    pocket: {
      actionKey: 'attachments',
      chamberId: 'pocket',
      symbol: '⊕',
      name: 'Specimen Accession',
      invariantMeaning: 'Add material specimens or typed reference files to active workspace.',
      contextualAction: 'Accession specimen directly into personal archive vault or collection stack.',
      resultingState: 'Specimen stored in Taste Vault with SHA-256 cryptographic provenance.',
      badgeLabel: 'Specimen accessioned to vault',
    },
    darkroom: {
      actionKey: 'attachments',
      chamberId: 'darkroom',
      symbol: '⊕',
      name: 'Optical Stage Intake',
      invariantMeaning: 'Add material specimens or typed reference files to active workspace.',
      contextualAction: 'Stage raw visual specimen on darkroom plate for aesthetic extraction and image reading.',
      resultingState: 'Raw image loaded into Darkroom analysis and recipe extraction pipeline.',
      badgeLabel: 'Specimen staged on optical plate',
    },
  },
  treatments: {
    studio: {
      actionKey: 'treatments',
      chamberId: 'studio',
      symbol: '◇',
      name: 'Composition Treatment',
      invariantMeaning: 'Approved visual or structural transformation configuration.',
      contextualAction: 'Select or attach visual treatment recipe (e.g. Scarpa Travertine, Silver Halide) to active journal draft.',
      resultingState: 'Composition treatment ID bound to draft layout styling.',
      badgeLabel: 'Treatment bound to draft',
    },
    pocket: {
      actionKey: 'treatments',
      chamberId: 'pocket',
      symbol: '◇',
      name: 'Archived Recipe Inspector',
      invariantMeaning: 'Approved visual or structural transformation configuration.',
      contextualAction: 'Inspect treatments and optical shaders attached to saved references without mutating original files.',
      resultingState: 'Treatment history and optical parameters displayed in read-only inspector.',
      badgeLabel: 'Reference treatment inspected',
    },
    darkroom: {
      actionKey: 'treatments',
      chamberId: 'darkroom',
      symbol: '◇',
      name: 'Optical Shader Calibration',
      invariantMeaning: 'Approved visual or structural transformation configuration.',
      contextualAction: 'Extract, calibrate, and fine-tune contrast, grain, temperature, and shadow falloff operations.',
      resultingState: 'Optical shader recipe compiled and saved to user recipe catalog.',
      badgeLabel: 'Shader recipe calibrated',
    },
  },
  anchors: {
    studio: {
      actionKey: 'anchors',
      chamberId: 'studio',
      symbol: '⌁',
      name: 'Continuity Binding',
      invariantMeaning: 'Linkage to established taste references, star-tags, and historical continuity.',
      contextualAction: 'Bind reference tag (*tag) or taste anchor to manuscript to preserve cross-issue continuity.',
      resultingState: 'Anchor marker embedded in draft metadata and referenced in pre-flight.',
      badgeLabel: 'Anchor linked to manuscript',
    },
    pocket: {
      actionKey: 'anchors',
      chamberId: 'pocket',
      symbol: '⌁',
      name: 'Taste Graph Linkage',
      invariantMeaning: 'Linkage to established taste references, star-tags, and historical continuity.',
      contextualAction: 'Map connections between saved items, scry research findings, and aesthetic constellations.',
      resultingState: 'Node and edge relationship recorded in Taste Graph network.',
      badgeLabel: 'Graph linkage mapped',
    },
    darkroom: {
      actionKey: 'anchors',
      chamberId: 'darkroom',
      symbol: '⌁',
      name: 'Optical Baseline Anchor',
      invariantMeaning: 'Linkage to established taste references, star-tags, and historical continuity.',
      contextualAction: 'Pin master photographic reference image as baseline for batch color/grain calibration.',
      resultingState: 'Master optical specimen locked for plate comparison.',
      badgeLabel: 'Baseline anchor locked',
    },
  },
  protocol: {
    studio: {
      actionKey: 'protocol',
      chamberId: 'studio',
      symbol: '☷',
      name: 'Editorial Guidelines',
      invariantMeaning: 'Editorial rules, tone discipline, and constraint boundaries.',
      contextualAction: 'Toggle Tailor Guide and enforce active tone protocol (CHIC, CRYPTIC, MONASTIC, etc.).',
      resultingState: 'Prose filter and constraint guidelines active in composer.',
      badgeLabel: 'Tailor guide active',
    },
    pocket: {
      actionKey: 'protocol',
      chamberId: 'pocket',
      symbol: '☷',
      name: 'Provenance Policy',
      invariantMeaning: 'Editorial rules, tone discipline, and constraint boundaries.',
      contextualAction: 'Configure archive retention, attribution rules, and public circulation permissions.',
      resultingState: 'Accession policy flags saved on collection objects.',
      badgeLabel: 'Retention policy set',
    },
    darkroom: {
      actionKey: 'protocol',
      chamberId: 'darkroom',
      symbol: '☷',
      name: 'Preservation Boundaries',
      invariantMeaning: 'Editorial rules, tone discipline, and constraint boundaries.',
      contextualAction: 'Set preservation rules to prevent destructive over-processing (e.g., preserve dark shadow falloff).',
      resultingState: 'Negative directives and preservation bounds active in rendering engine.',
      badgeLabel: 'Preservation bounds set',
    },
  },
  preflight: {
    studio: {
      actionKey: 'preflight',
      chamberId: 'studio',
      symbol: '∴',
      name: 'Composition Synthesis',
      invariantMeaning: 'Context synthesis and pre-flight validation checkpoint before generation.',
      contextualAction: 'Validate 01-06 Obsidian Muse Direction Register, review attachments, and initiate compilation.',
      resultingState: 'Zine spread or journal issue generated with full provenance log.',
      badgeLabel: 'Pre-flight validated & compiled',
    },
    pocket: {
      actionKey: 'preflight',
      chamberId: 'pocket',
      symbol: '∴',
      name: 'Export Pre-flight',
      invariantMeaning: 'Context synthesis and pre-flight validation checkpoint before generation.',
      contextualAction: 'Verify completeness of specimen metadata, citations, and images prior to PDF/PNG export.',
      resultingState: 'Collection readiness score generated and export enabled.',
      badgeLabel: 'Export pre-flight verified',
    },
    darkroom: {
      actionKey: 'preflight',
      chamberId: 'darkroom',
      symbol: '∴',
      name: 'Render Pre-flight',
      invariantMeaning: 'Context synthesis and pre-flight validation checkpoint before generation.',
      contextualAction: 'Check optical recipe parameter bounds and prompt directives before final photographic render.',
      resultingState: 'Optical render pipeline executed with verified parameters.',
      badgeLabel: 'Optical render pre-flight passed',
    },
  },
};

/**
 * Retrieve contract specification for a shared action in a given chamber.
 */
export function getChamberContract(actionKey: SharedActionKey, chamberId: ChamberId): ChamberActionContract {
  return CONTRACT_REGISTRY[actionKey]?.[chamberId] || {
    actionKey,
    chamberId,
    symbol: '⁂',
    name: 'Shared Instrument',
    invariantMeaning: 'Mimi core editorial action.',
    contextualAction: 'Execute chamber-specific operation.',
    resultingState: 'Action completed.',
    badgeLabel: 'Action completed',
  };
}

/**
 * Format informative tooltip combining invariant meaning + chamber contextual action.
 */
export function formatChamberActionTooltip(actionKey: SharedActionKey, chamberId: ChamberId): string {
  const contract = getChamberContract(actionKey, chamberId);
  return `${contract.symbol} ${contract.name} [${chamberId.toUpperCase()}]\n• Core: ${contract.invariantMeaning}\n• Action: ${contract.contextualAction}\n• Result: ${contract.resultingState}`;
}

/**
 * Perform audit across all five shared actions and three chambers.
 */
export function auditChamberContracts(): {
  totalActionsAudited: number;
  allContracts: ChamberActionContract[];
  isValid: boolean;
  issues: string[];
} {
  const actions: SharedActionKey[] = ['attachments', 'treatments', 'anchors', 'protocol', 'preflight'];
  const chambers: ChamberId[] = ['studio', 'pocket', 'darkroom'];
  const allContracts: ChamberActionContract[] = [];
  const issues: string[] = [];

  for (const actionKey of actions) {
    const invariantSample = CONTRACT_REGISTRY[actionKey]?.['studio']?.invariantMeaning;
    for (const chamberId of chambers) {
      const contract = getChamberContract(actionKey, chamberId);
      allContracts.push(contract);
      if (!contract.invariantMeaning) {
        issues.push(`Missing invariant meaning for ${actionKey} in ${chamberId}`);
      }
      if (contract.invariantMeaning !== invariantSample) {
        issues.push(`Invariant meaning drift for ${actionKey} in ${chamberId}`);
      }
      if (!contract.contextualAction) {
        issues.push(`Missing contextual action for ${actionKey} in ${chamberId}`);
      }
      if (!contract.resultingState) {
        issues.push(`Missing resulting state for ${actionKey} in ${chamberId}`);
      }
    }
  }

  return {
    totalActionsAudited: allContracts.length,
    allContracts,
    isValid: issues.length === 0,
    issues,
  };
}
