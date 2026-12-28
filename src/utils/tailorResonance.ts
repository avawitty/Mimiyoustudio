export interface ResonanceClampOptions {
  min?: number;
  max?: number;
}

export function clampResonanceScore(value: number, opts?: ResonanceClampOptions): number {
  const min = opts?.min ?? 0;
  const max = opts?.max ?? 100;
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export interface ChromaticThemeResonanceInput {
  id: string;
  version: number;
  creatorReviewed: boolean;
  tonalAtmosphere?: string;
  chromaticRelationships?: string;
  contrastNotes?: string;
  saturationNotes?: string;
  gradientDirection?: string;
  roles?: Partial<{
    primary: string;
    secondary: string;
    neutral: string;
    accent: string;
    background: string;
    foreground: string;
  }>;
}

/**
 * Computes a 0–100 resonance match score for a saved chromatic theme against
 * the creator's active theme reference and favorite palette colors.
 */
export function scoreChromaticThemeResonance(
  theme: ChromaticThemeResonanceInput,
  activeThemeId?: string | null,
  favoriteColors: string[] = []
): number {
  let score = 0;
  if (activeThemeId && activeThemeId === theme.id) score += 35;
  if (theme.creatorReviewed) score += 20;
  const populatedNotes = [
    theme.tonalAtmosphere,
    theme.chromaticRelationships,
    theme.contrastNotes,
    theme.saturationNotes,
    theme.gradientDirection,
  ].filter(Boolean).length;
  score += Math.min(30, populatedNotes * 6);
  const activePalette = favoriteColors.map((c) => String(c || '').toLowerCase());
  const roleHexes = Object.values(theme.roles || {}).map((hex) => String(hex || '').toLowerCase());
  if (activePalette.length > 0 && roleHexes.some((hex) => activePalette.includes(hex))) {
    score += 15;
  } else {
    score += Math.min(10, Math.max(0, theme.version) * 2);
  }
  return clampResonanceScore(score);
}

export interface InfluenceWeightVector {
  conceptualIdentityWeight: number;
  expressiveConventionsWeight: number;
  executionFidelityWeight: number;
  expansionTolerance: number;
  dissonanceDial: number;
}

/**
 * Computes a 0–100 proximity score comparing an influence posture's five weights
 * directly against the creator's active influence calibration.
 */
export function scoreInfluencePostureResonance(
  candidate: InfluenceWeightVector,
  active: InfluenceWeightVector
): number {
  const avgDelta =
    (Math.abs(candidate.conceptualIdentityWeight - active.conceptualIdentityWeight) +
      Math.abs(candidate.expressiveConventionsWeight - active.expressiveConventionsWeight) +
      Math.abs(candidate.executionFidelityWeight - active.executionFidelityWeight) +
      Math.abs(candidate.expansionTolerance - active.expansionTolerance) +
      Math.abs(candidate.dissonanceDial - active.dissonanceDial)) /
    5;
  return clampResonanceScore(100 - avgDelta);
}

export interface EditorialPresetResonanceInput {
  preset?: string;
  spacing?: string;
  imageCadence?: string;
  typography?: string;
}

/**
 * Computes a 0–100 affinity score between a built-in layout preset and the
 * creator's currently active editorial presentation.
 */
export function scoreEditorialLayoutPresetResonance(
  presetId: string,
  defaults: Omit<EditorialPresetResonanceInput, 'preset'>,
  active: EditorialPresetResonanceInput
): number {
  let score = 0;
  if (active.preset === presetId) score += 45;
  if (active.spacing === defaults.spacing) score += 20;
  if (active.imageCadence === defaults.imageCadence) score += 20;
  if (active.typography === defaults.typography) score += 15;
  return clampResonanceScore(score);
}

/**
 * Computes a 0–100 affinity score for a saved custom editorial preset against the
 * active presentation and favorite flag.
 */
export function scoreCustomEditorialPresetResonance(
  candidateId: string,
  candidatePresentation: EditorialPresetResonanceInput,
  isFavorite: boolean,
  activeCustomId: string | null | undefined,
  activePresentation: EditorialPresetResonanceInput
): number {
  let score = 0;
  if (activeCustomId && activeCustomId === candidateId) score += 40;
  if (candidatePresentation.preset === activePresentation.preset) score += 20;
  if (candidatePresentation.spacing === activePresentation.spacing) score += 12;
  if (candidatePresentation.imageCadence === activePresentation.imageCadence) score += 12;
  if (candidatePresentation.typography === activePresentation.typography) score += 8;
  if (isFavorite) score += 8;
  return clampResonanceScore(score);
}

export interface ProofVersionResonanceInput {
  id: string;
  proofState: string;
  visualVocabulary?: string[];
  materiality?: string[];
  culturalLineage?: string[];
  narrativeRegister?: string[];
}

/**
 * Computes a 0–100 resonance match score for a proof archive version based on
 * proof state, active binding, term overlap with the working calibration, and
 * linked journal touchpoints.
 */
export function scoreProofVersionResonance(
  proof: ProofVersionResonanceInput,
  activeProofId: string | null | undefined,
  activeTerms: Set<string>,
  linkedJournalCount: number
): number {
  let score = 0;
  if (activeProofId && activeProofId === proof.id) score += 25;
  if (proof.proofState === 'approved') score += 20;
  else if (proof.proofState === 'anchored') score += 12;

  const terms = [
    ...(proof.visualVocabulary || []),
    ...(proof.materiality || []),
    ...(proof.culturalLineage || []),
    ...(proof.narrativeRegister || []),
  ].map((term) => String(term || '').trim().toLowerCase());

  if (terms.length > 0 && activeTerms.size > 0) {
    const overlap = terms.filter((t) => activeTerms.has(t)).length;
    score += Math.min(40, Math.round((overlap / Math.max(1, activeTerms.size)) * 40));
  }
  score += Math.min(15, Math.max(0, linkedJournalCount) * 3);
  return clampResonanceScore(score);
}
