import {
  EditorialProofState,
  SavePersistenceState,
  StyleDNA,
  TailorCalibrationInput,
  TasteProfileVersion,
} from '../types';

export interface ProofVersionDiff {
  baseCode: string;
  targetCode: string;
  addedVocabulary: string[];
  removedVocabulary: string[];
  addedSwatches: string[];
  removedSwatches: string[];
  registerChanged: boolean;
  summary: string;
}

/**
 * Formats a discreet editorial proof mark (e.g., P/01, P/02).
 * Only returns a mark when backed by an actual positive versionNumber.
 */
export function formatProofCode(versionNumber?: number | null): string | null {
  if (typeof versionNumber !== 'number' || !Number.isFinite(versionNumber) || versionNumber < 1) {
    return null;
  }
  return `P/${String(Math.floor(versionNumber)).padStart(2, '0')}`;
}

/**
 * Resolves the canonical 3-stage editorial proof state for any TasteProfileVersion,
 * maintaining full backwards compatibility with legacy records.
 */
export function resolveVersionProofState(
  version?: Pick<TasteProfileVersion, 'proofState' | 'approvalState'> | null
): EditorialProofState {
  if (!version) return 'draft';
  if (
    version.proofState === 'draft' ||
    version.proofState === 'anchored' ||
    version.proofState === 'approved'
  ) {
    return version.proofState;
  }
  if (version.approvalState === 'approved' || version.approvalState === 'applied') {
    return 'approved';
  }
  if (version.approvalState === 'proposed') {
    return 'anchored';
  }
  return 'draft';
}

/**
 * Truthfully describes where bytes are persisted so the interface never claims
 * durable cross-device saving when data lives only in browser localStorage.
 */
export function describePersistenceHonesty(saveState: SavePersistenceState): {
  label: string;
  detail: string;
  isDurableCrossDevice: boolean;
} {
  switch (saveState) {
    case 'saving':
      return {
        label: 'Saving draft',
        detail: 'Writing working edits to archive.',
        isDurableCrossDevice: false,
      };
    case 'saved_cloud':
      return {
        label: 'Cloud synced',
        detail: 'Verified on your signed-in account and synced across devices.',
        isDurableCrossDevice: true,
      };
    case 'saved_local':
      return {
        label: 'Local browser archive',
        detail: 'Saved on this device only. Sign in to verify cross-device cloud sync.',
        isDurableCrossDevice: false,
      };
    case 'save_error':
      return {
        label: 'Save failed',
        detail: 'Recent changes could not be written; retry before leaving.',
        isDurableCrossDevice: false,
      };
    case 'unsaved':
    default:
      return {
        label: 'Unsaved edits',
        detail: 'Working draft has unpersisted local modifications.',
        isDurableCrossDevice: false,
      };
  }
}

/**
 * Anchors a Tailor plate as an immutable, versioned Proof ('anchored' / 'proposed').
 * Deliberately does NOT mark the proof as 'approved'—anchoring expresses editorial intent
 * while approval explicitly authorizes Studio usage.
 */
export function createAnchoredProofVersion(params: {
  existingVersions: TasteProfileVersion[];
  ownerId: string;
  plateId: string;
  plateTitle: string;
  calibration: TailorCalibrationInput;
  styleDna: StyleDNA;
  saveState: SavePersistenceState;
  manifestationImageUrl?: string;
  manifestationPrompt?: string;
  now?: number;
}): TasteProfileVersion {
  const now = params.now ?? Date.now();
  const maxVersion = params.existingVersions.reduce(
    (max, v) => Math.max(max, v.versionNumber || 0),
    0
  );
  const nextNum = maxVersion + 1;
  const proofCode = formatProofCode(nextNum) || `P/${String(nextNum).padStart(2, '0')}`;

  return {
    id: `tailor_p${String(nextNum).padStart(2, '0')}_${now}`,
    ownerId: params.ownerId,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'user_stated',
    approvalState: 'proposed',
    proofState: 'anchored',
    saveState: params.saveState,
    proofCode,
    anchoredAt: now,
    plateId: params.plateId,
    plateTitle: params.plateTitle,
    visibility: 'private',
    versionNumber: nextNum,
    label: `${proofCode} · ${params.plateId} ${params.plateTitle}`,
    calibration: JSON.parse(JSON.stringify(params.calibration)),
    styleDna: JSON.parse(JSON.stringify(params.styleDna)),
    manifestationImageUrl: params.manifestationImageUrl || '',
    manifestationPrompt: params.manifestationPrompt || params.styleDna.compiledPromptBlock || '',
    parentVersionId: params.existingVersions[0]?.id || null,
  };
}

/**
 * Transitions an anchored proof version (by id) into an explicitly Approved usable directive,
 * without mutating any other historical version.
 */
export function approveProofVersion(
  versions: TasteProfileVersion[],
  targetVersionId: string,
  options: { saveState: SavePersistenceState; now?: number }
): { versions: TasteProfileVersion[]; approvedVersion: TasteProfileVersion | null } {
  const now = options.now ?? Date.now();
  let approvedVersion: TasteProfileVersion | null = null;

  const nextVersions = versions.map((ver) => {
    if (ver.id !== targetVersionId) return ver;
    const proofCode = ver.proofCode || formatProofCode(ver.versionNumber) || 'P/01';
    approvedVersion = {
      ...ver,
      proofCode,
      proofState: 'approved',
      approvalState: 'approved',
      saveState: options.saveState,
      approvedAt: now,
      updatedAt: now,
    };
    return approvedVersion;
  });

  return { versions: nextVersions, approvedVersion };
}

/**
 * Captures and approves the current working calibration as a brand-new immutable version,
 * leaving prior anchored/approved proofs untouched.
 */
export function createApprovedProofVersion(params: {
  existingVersions: TasteProfileVersion[];
  ownerId: string;
  label?: string;
  calibration: TailorCalibrationInput;
  styleDna: StyleDNA;
  saveState: SavePersistenceState;
  manifestationImageUrl?: string;
  manifestationPrompt?: string;
  now?: number;
}): TasteProfileVersion {
  const now = params.now ?? Date.now();
  const maxVersion = params.existingVersions.reduce(
    (max, v) => Math.max(max, v.versionNumber || 0),
    0
  );
  const nextNum = maxVersion + 1;
  const proofCode = formatProofCode(nextNum) || `P/${String(nextNum).padStart(2, '0')}`;
  const registerSummary = (params.calibration.narrativeRegister || []).join(' / ') || 'Editorial';

  return {
    id: `tailor_p${String(nextNum).padStart(2, '0')}_${now}`,
    ownerId: params.ownerId,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    source: 'user_stated',
    approvalState: 'approved',
    proofState: 'approved',
    saveState: params.saveState,
    proofCode,
    anchoredAt: now,
    approvedAt: now,
    visibility: 'private',
    versionNumber: nextNum,
    label: params.label || `${proofCode} · Style DNA — ${registerSummary}`,
    calibration: JSON.parse(JSON.stringify(params.calibration)),
    styleDna: JSON.parse(JSON.stringify(params.styleDna)),
    manifestationImageUrl: params.manifestationImageUrl || '',
    manifestationPrompt: params.manifestationPrompt || params.styleDna.compiledPromptBlock || '',
    parentVersionId: params.existingVersions[0]?.id || null,
  };
}

/**
 * Editing an anchored or approved plate forks the working buffer into a fresh 'draft'
 * rather than silently mutating an approved version.
 */
export function forkDraftFromWorkingEdit(
  currentState: EditorialProofState,
  activeVersionId?: string | null
): {
  nextProofState: EditorialProofState;
  forkedFromVersionId: string | null;
} {
  if (currentState === 'draft') {
    return {
      nextProofState: 'draft',
      forkedFromVersionId: activeVersionId || null,
    };
  }
  return {
    nextProofState: 'draft',
    forkedFromVersionId: activeVersionId || null,
  };
}

/**
 * Resolves the single latest explicitly Approved directive for Studio & Pre-flight.
 * Unapproved Anchored proofs ('proposed') and Drafts are strictly excluded from Studio consumption.
 */
export function resolveActiveApprovedProof(
  versions: TasteProfileVersion[]
): TasteProfileVersion | null {
  if (!Array.isArray(versions) || versions.length === 0) return null;
  const approved = versions.find((v) => resolveVersionProofState(v) === 'approved');
  return approved || null;
}

/**
 * Compares an earlier proof (e.g., P/01) with a later approved direction (e.g., P/02)
 * for Tailor & Continuum callback inspection.
 */
export function compareProofVersions(
  baseProof: TasteProfileVersion,
  targetProof: TasteProfileVersion
): ProofVersionDiff {
  const baseCode = baseProof.proofCode || formatProofCode(baseProof.versionNumber) || 'P/01';
  const targetCode =
    targetProof.proofCode || formatProofCode(targetProof.versionNumber) || 'P/02';

  const baseVocab = new Set((baseProof.calibration?.visualVocabulary || []).map((v) => v.trim()));
  const targetVocab = new Set(
    (targetProof.calibration?.visualVocabulary || []).map((v) => v.trim())
  );
  const addedVocabulary = Array.from(targetVocab).filter((v) => v && !baseVocab.has(v));
  const removedVocabulary = Array.from(baseVocab).filter((v) => v && !targetVocab.has(v));

  const baseSwatches = new Set(
    (baseProof.calibration?.chromatics?.favoriteColors || []).map((c) => c.toUpperCase())
  );
  const targetSwatches = new Set(
    (targetProof.calibration?.chromatics?.favoriteColors || []).map((c) => c.toUpperCase())
  );
  const addedSwatches = Array.from(targetSwatches).filter((c) => !baseSwatches.has(c));
  const removedSwatches = Array.from(baseSwatches).filter((c) => !targetSwatches.has(c));

  const baseReg = (baseProof.calibration?.narrativeRegister || []).join('|');
  const targetReg = (targetProof.calibration?.narrativeRegister || []).join('|');
  const registerChanged = baseReg !== targetReg;

  const parts: string[] = [];
  if (addedVocabulary.length > 0) parts.push(`+${addedVocabulary.length} visual references`);
  if (removedVocabulary.length > 0) parts.push(`-${removedVocabulary.length} removed`);
  if (addedSwatches.length > 0 || removedSwatches.length > 0) {
    parts.push(`${addedSwatches.length + removedSwatches.length} palette shifts`);
  }
  if (registerChanged) parts.push('register updated');

  return {
    baseCode,
    targetCode,
    addedVocabulary,
    removedVocabulary,
    addedSwatches,
    removedSwatches,
    registerChanged,
    summary:
      parts.length > 0
        ? `${baseCode} → ${targetCode}: ${parts.join(' · ')}`
        : `${baseCode} → ${targetCode}: identical calibration`,
  };
}
