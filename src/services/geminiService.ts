import { shouldCompactUpload } from '../utils/uploadRetry';
import { GoogleGenAI } from '@google/genai';
import {
  AspectRatio,
  ClinicalAuditReport,
  RefractionAnalyticalLens,
  RefractionScope,
  MirrorReading,
  ImageReadingReport,
  ExtractedAesthetic,
  SonicDecouplingResult,
  ScryDiscoveryMode,
  ResearchFinding,
  VisualDirective,
  TaskIntelligenceItem,
  ChatMessage,
  ImageSize,
  PocketItem,
  SeasonReport,
  ToneTag,
  UserProfile,
  ZineContent,
  ZineMetadata,
  CommencerAnalysisResult,
  CommencerGridSlot,
  TailorCalibrationInput,
  TailorStudioGuideConfig,
  BrandDossierResult,
  StudioOutputType,
  StudioSessionConfig,
  StudioSessionProvenance,
  TreatmentRecipe,
  TreatmentMachineSpec,
  TreatmentExecutionMode,
  TreatmentStudioScope,
  MaterialIndexEntry,
  MaterialReference,
  ConcordanceManifestEntry,
  EditorialThesis,
  UniversalReference,
  MarketResearchBriefPlate,
} from '../types';
import { reconcileMaterialIndexWithZineOutput } from '../utils/materialReferenceResolver';
import { reconcileConcordanceManifestWithOutput } from '../utils/universalReferenceCompiler';
import { applyFoundryToZineContentStandInPlates } from '../utils/foundryPlateEngine';
import { applyStudioBindingsToZineContent } from '../utils/studioInheritance';
import { getLocalFoundryMotifs, resolveActiveFoundryPresetSync } from './foundryStore';
import {
  disableStaleByokEnvelopeForSession,
  ensureAccountByokHydrated,
  getActiveByokRequestHeaders,
} from '../utils/byokVault';
import {
  compileEditorialThesis,
  validateEditorialRelevance,
} from '../utils/editorialRelevanceEngine';
import {
  calibrationFromExtractedAesthetic,
  compileTreatmentSpecFromCalibration,
  normalizeTreatmentCalibration,
  assessTreatmentBatchCoherence,
  BatchCoherenceReport,
} from '../utils/treatmentCompiler';
import {
  compactMediaFilesForTransport,
  compactUserProfileForRequest,
  pruneEditorialBatonForTransport,
  stripHeavyMediaFromRequestOptions,
  stripInlineDataUrisDeep,
} from '../utils/studioSubmissionCompiler';
import {
  normalizeCreativeDirectionMode,
  resolveEditionProvocation,
} from '../utils/zineCompositionDirectives';
import {
  buildIssueCreationCelestialPlate,
  buildZinePlateFromPersonalProfile,
  hasConfiguredCelestialProfile,
} from '../utils/celestialReadingEngine';
import { createUnauthorizedCelestialPlate } from '../utils/celestialProvider';
import {
  buildDefaultMirrorReading,
  generateDynamicRefractionAudit,
  buildFallbackZine,
  createEditorialSvgDataUri,
  stripEditorialContextBundle,
  preserveFullUserPrompt,
  toEditorialTitleCase,
  synthesizeCommencerBaselineDeterministically,
  compileTailorGuidePromptBlocks,
} from '../utils/zineLogic';
import {
  computeDeterministicSemanticVector,
  createScryFindingSvgPlate,
  synthesizeDialecticalScryBundle,
} from '../utils/scryTelemetryAndVectors';
import { OMNI_LOOP_DEFAULTS, getDefaultAssetForChamber, getDefaultIntentionContract } from '../utils/omniLoopDefaults';
import {
  enforceAccessionAndFacadeIntegrity,
  buildDefaultAccessions,
  buildDefaultSemioticTouchpoints,
  buildDefaultCommentaryBlocks,
} from '../utils/editorialIntelligence';
import {
  Accession,
  CommentaryBlock,
  EditorialPosition,
  PalimpsestDirectiveProvenance,
  PersistedSemanticEmbedding,
  SemanticEmbeddingArtifactType,
  SemioticTouchpoint,
} from '../types';
import {
  auth,
  isCloudUser,
  saveSemanticEmbeddingsToCloud,
} from './firebase';
import {
  bindImmutableDirectiveToPlates,
  createImmutableDirectiveProvenance,
  loadPersistedEdictPalimpsest,
} from '../utils/livingConstitutionAndPalimpsest';
import {
  recordSovereignApiInvocation,
  isMimiSovereignToken,
  LEGACY_GEMINI_BYOK_KEY,
  migrateLegacySovereignTokenCollision,
} from '../utils/sovereignApiVault';
import {
  resolveZineTimeoutMs,
  ZineGenerationError,
} from '../utils/generationConfig';

export { ZineGenerationError };

export function redactGeminiSecrets(input: string): string {
  if (!input) return '';
  return input
    .replace(/AIza[A-Za-z0-9_-]{8,}/g, 'AIza***REDACTED***')
    .replace(/\bAQ\.[A-Za-z0-9._-]{8,}/g, 'AQ.***REDACTED***')
    .replace(/mimi_sov_[A-Za-z0-9_-]{6,}/g, 'mimi_sov_***REDACTED***')
    .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, 'Bearer ***REDACTED***');
}

/**
 * Reads an optional user-supplied Gemini BYOK credential from sessionStorage first
 * (preferred volatile storage) with fallback to legacy localStorage slot.
 * Guarantees Mimi Sovereign identity keys (`mimi_sov_*`) are migrated out of the
 * legacy key slot and never sent to Gemini AI routes.
 */
export function readIsolatedGeminiByokKey(): string {
  try {
    const sess =
      typeof sessionStorage !== 'undefined'
        ? sessionStorage
        : typeof window !== 'undefined' && window?.sessionStorage
        ? window.sessionStorage
        : null;
    const local =
      typeof localStorage !== 'undefined'
        ? localStorage
        : typeof window !== 'undefined' && window?.localStorage
        ? window.localStorage
        : null;
    if (!sess && !local) {
      return '';
    }
    if (sess?.getItem?.('mimi_byok_funding_enabled') === 'false') {
      return '';
    }
    if (local) {
      migrateLegacySovereignTokenCollision();
    }
    const rawSessionVal = sess?.getItem?.(LEGACY_GEMINI_BYOK_KEY);
    const rawSession = typeof rawSessionVal === 'string' ? rawSessionVal.trim() : '';
    if (rawSession) {
      if (isMimiSovereignToken(rawSession)) {
        sess?.removeItem?.(LEGACY_GEMINI_BYOK_KEY);
      } else {
        return rawSession;
      }
    }
    const rawLocalVal = local?.getItem?.(LEGACY_GEMINI_BYOK_KEY);
    const rawLocal = typeof rawLocalVal === 'string' ? rawLocalVal.trim() : '';
    if (!rawLocal || isMimiSovereignToken(rawLocal)) {
      if (isMimiSovereignToken(rawLocal)) {
        local?.removeItem?.(LEGACY_GEMINI_BYOK_KEY);
      }
      return '';
    }
    return rawLocal;
  } catch {
    return '';
  }
}

/**
 * Writes an optional Gemini BYOK key to volatile sessionStorage by default so
 * raw provider credentials do not persist unnecessarily across browser sessions.
 */
export function writeIsolatedGeminiByokKey(rawKey: string): void {
  try {
    const clean = (rawKey || '').trim();
    if (isMimiSovereignToken(clean)) {
      return;
    }
    if (typeof sessionStorage !== 'undefined') {
      if (clean) {
        sessionStorage.setItem(LEGACY_GEMINI_BYOK_KEY, clean);
        sessionStorage.setItem('mimi_byok_funding_enabled', 'true');
      } else {
        sessionStorage.removeItem(LEGACY_GEMINI_BYOK_KEY);
        sessionStorage.removeItem('mimi_byok_funding_enabled');
        sessionStorage.removeItem('mimi_byok_session_meta');
      }
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_GEMINI_BYOK_KEY);
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('mimi:byok-state-updated'));
    }
  } catch {
    // Ignore storage unavailable in non-browser tests
  }
}

function createClientRequestId(): string {
  try {
    if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
      return `req_${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export async function buildAiRequestHeaders(
  explicitCustomKey?: string,
  options?: { forceRefreshAuth?: boolean; forceManaged?: boolean }
): Promise<Record<string, string>> {
  const baseHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-mimi-request-id': createClientRequestId(),
  };
  if (typeof window !== 'undefined') {
    try {
      const [{ getAuthenticatedBearerHeaders }, { auth }] = await Promise.all([
        import('./commerceClient'),
        import('./firebase'),
      ]);
      const authHeaders = await getAuthenticatedBearerHeaders({
        forceRefresh: options?.forceRefreshAuth,
      });
      if (authHeaders) {
        Object.assign(baseHeaders, authHeaders);
      }
      const currentUser = auth.currentUser;
      if (!options?.forceManaged && currentUser && !currentUser.isAnonymous && currentUser.uid) {
        await ensureAccountByokHydrated(currentUser.uid);
      }
    } catch {
      // Safe fallback in unit tests or offline shell
    }
  }
  const byokHeaders = getActiveByokRequestHeaders(explicitCustomKey, {
    forceManaged: options?.forceManaged,
  });
  Object.assign(baseHeaders, byokHeaders);
  return baseHeaders;
}

async function canRetryWithFreshFirebaseToken(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const { waitForSignedInFirebaseSession } = await import('./commerceClient');
    return await waitForSignedInFirebaseSession();
  } catch {
    return false;
  }
}

function createAuthRequiredError(
  message: string
): Error & { code: 'AUTH_REQUIRED'; status: number } {
  const err = new Error(message) as Error & { code: 'AUTH_REQUIRED'; status: number };
  err.code = 'AUTH_REQUIRED';
  err.status = 401;
  return err;
}

function isUnauthenticatedAiResponse(status: number, errCode: string, message: string): boolean {
  const normalizedCode = String(errCode || '').toUpperCase();
  if (
    [
      'BYOK_PROVIDER_REJECTED',
      'BYOK_VAULT_REENTER_REQUIRED',
      'INVALID_BYOK_ENVELOPE',
      'INVALID_BYOK_KEY',
    ].includes(normalizedCode)
  ) {
    return false;
  }
  if (status === 401) return true;
  if (['missing_token', 'UNAUTHENTICATED', 'token_expired', 'invalid_signature'].includes(errCode)) {
    return true;
  }
  return /missing firebase id token|authentication required|firebase id token/i.test(message);
}

export interface MediaFile {
  contextSourceVersionId?: string;
  id?: string;
  isFacade?: boolean;
  type: 'image' | 'video' | 'audio';
  url: string;
  data?: string;
  mimeType?: string;
  name?: string;
  analysis?: string;
  accessionId?: string;
  accessionCode?: string;
  targetPlateNumber?: number;
  targetSection?: 'cover' | 'act' | 'carousel' | 'semiotic' | 'conclusion';
  permissions?: {
    analyze: boolean;
    publish: boolean;
    transform: boolean;
  };
}

export const createZine = async (
  text: string,
  mediaFiles: MediaFile[],
  tone: ToneTag,
  userProfile: UserProfile | null,
  options: {
    editorialBaton?: import('../utils/editorialBaton').EditorialBatonPacket;
    useSearch?: boolean;
    useMaps?: boolean;
    deepThinking?: boolean;
    liteMode?: boolean;
    driftLevel?: number;
    compositionMode?: string;
    creativeMode?: import('../types').CreativeDirectionMode;
    compositionalIntent?: import('../types').CompositionalIntentInput;
    gatewayPacket?: import('../types').CompositionalGatewayPacket;
    activeAnchors?: any[];
    linkedContinuumTitles?: string[];
    activeReferenceBindings?: any[];
    materialReferences?: MaterialReference[];
    materialIndex?: MaterialIndexEntry[];
    concordanceReferences?: UniversalReference[];
    concordanceManifest?: ConcordanceManifestEntry[];
    editorialThesis?: EditorialThesis;
    entropySeed?: number;
    facadeUrl?: string | null;
    foundryUid?: string;
    semioticCulturalCurrency?: 'contemporary' | 'balanced' | 'archival';
    semioticGuidanceCue?: string;
    accessions?: Accession[];
    touchpoints?: SemioticTouchpoint[];
    commentary?: CommentaryBlock[];
    position?: EditorialPosition;
    activeTreatmentId?: string | null;
    activeTreatment?: TreatmentRecipe | null;
    treatmentNegative?: import('../types').TreatmentNegativeStamp | null;
    sonicSignature?: import('../types/sonicSignature').SonicColophonSpec | null;
    treatmentIntensity?: number;
    treatmentExecutionMode?: TreatmentExecutionMode;
    treatmentScope?: TreatmentStudioScope;
    treatmentSelectedPlates?: number[];
    worktableTitle?: string;
    worktableSubtitle?: string;
    biosemiotics?: { enabled?: boolean; mode?: string; analysis?: any };
    obsidianMirror?: { enabled?: boolean };
    celestial?: { enabled?: boolean };
    marketResearch?: { enabled?: boolean; focusTopic?: string };
    tailorGuide?: TailorStudioGuideConfig | null;
    brandLikeness?: boolean;
    brandLikenessOverlay?: import('../types').BrandLikenessOverlayConfig | null;
    rawModeActive?: boolean;
    directiveProvenance?: PalimpsestDirectiveProvenance;
    studioConfig?: StudioSessionConfig;
    sessionProvenance?: StudioSessionProvenance;
    outputType?: StudioOutputType;
    timeoutMsOverride?: number;
    allowFallbackDraft?: boolean;
    inheritedEnclosureState?: import('../types').StudioInheritedEnclosureState | null;
    standalonePlateBindings?: import('../types').StudioPlateBinding[];
    standaloneDollBinding?: import('../types').VerifiedDollConditioningBinding | null;
    availableDolls?: import('../types').DollRecord[];
    availableTreatments?: TreatmentRecipe[];
    idiolectContext?: import('../utils/idiolectPromptCompiler').IdiolectPromptPacket;
    rawUserPrompt?: string;
    signal?: AbortSignal;
  } = {}
): Promise<ZineContent> => {
  const entropySeed = options.entropySeed ?? Date.now();
  const palimpsestState = loadPersistedEdictPalimpsest();
  const resolvedDirectiveProvenance =
    options.directiveProvenance ||
    createImmutableDirectiveProvenance(
      palimpsestState.currentDirective,
      palimpsestState.originalDirective,
      entropySeed
    );
  const explicitFacade =
    options.facadeUrl ||
    mediaFiles.find((f) => f.isFacade || f.targetSection === 'cover')?.url ||
    null;
  const nonFacadeFiles = mediaFiles.filter(
    (f) => !f.isFacade && f.targetSection !== 'cover'
  );
  const analyzableFiles = nonFacadeFiles.filter(
    (f) => f.permissions?.analyze !== false
  );
  const publishableFiles = nonFacadeFiles.filter(
    (f) => f.permissions?.publish !== false
  );

  const cleanInputThought = stripEditorialContextBundle(text);
  const verbatimUserPrompt =
    (typeof options.rawUserPrompt === 'string' && options.rawUserPrompt.trim()) ||
    preserveFullUserPrompt(text) ||
    cleanInputThought;
  const resolvedPosition: EditorialPosition = options.position
    ? {
        ...options.position,
        thesis:
          stripEditorialContextBundle(options.position.thesis) ||
          cleanInputThought ||
          'A study in material, desire, and the things we choose to keep.',
      }
    : {
        subject: options.worktableTitle || 'Objects of Affection',
        thesis:
          cleanInputThought.slice(0, 240) ||
          'A study in material, desire, and the things we choose to keep.',
        perspective: 'critical',
        intent: 'critique',
        editorialDepth: options.deepThinking ? 'deep_think' : 'commentary',
      };

  const hasMedia = analyzableFiles.length > 0;
  const { mode, timeoutMs } = resolveZineTimeoutMs({
    compositionMode: options.compositionMode,
    deepThinking: options.deepThinking,
    liteMode: options.liteMode,
    hasMedia,
    useSearch: options.useSearch,
    timeoutMsOverride: options.timeoutMsOverride,
  });

  const customApiKey = readIsolatedGeminiByokKey();
  const requestHeaders = await Promise.race([
    buildAiRequestHeaders(customApiKey),
    new Promise<Record<string, string>>((resolve) =>
      setTimeout(
        () =>
          resolve({
            'Content-Type': 'application/json',
            'x-mimi-request-id': createClientRequestId(),
            ...getActiveByokRequestHeaders(customApiKey),
          }),
        6_500
      )
    ),
  ]);
  if (options.signal?.aborted) {
    const cancelErr = new Error('Generation cancelled by user.');
    cancelErr.name = 'AbortError';
    throw cancelErr;
  }
  let hasActiveByok = requestHeaders['x-mimi-funding-mode'] === 'byok';
  const compactProfile = compactUserProfileForRequest(userProfile);
  const cleanAnchors = stripInlineDataUrisDeep(options.activeAnchors ?? []);
  const cleanBindings = stripInlineDataUrisDeep(options.activeReferenceBindings ?? []);
  const cleanBrandOverlay = !options.rawModeActive
    ? stripInlineDataUrisDeep(options.brandLikenessOverlay ?? null)
    : null;
  const brandLikenessEnabled = Boolean(
    !options.rawModeActive &&
      (options.brandLikeness ??
        options.brandLikenessOverlay?.enabled ??
        options.tailorGuide?.applyBrandLikeness ??
        options.studioConfig?.studio?.intelligence?.brandLikeness)
  );

  const buildZineRequestBody = async (
    ultraCompact: boolean,
    opts?: { forceManaged?: boolean }
  ): Promise<string> => {
    const compactedMedia = await compactMediaFilesForTransport(
      analyzableFiles,
      ultraCompact
        ? {
            maxDimension: 720,
            jpegQuality: 0.58,
            perImageCompressThreshold: 60_000,
            maxTotalBase64Chars: 850_000,
            forceCompressAllImages: true,
          }
        : {
            maxDimension: 1280,
            jpegQuality: 0.78,
            perImageCompressThreshold: 220_000,
            maxTotalBase64Chars: 2_400_000,
          }
    );
    const presentBatonVersionIds = compactedMedia.files
      .map((f) => f.contextSourceVersionId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    const strippedOptions = stripHeavyMediaFromRequestOptions({
      ...options,
      entropySeed,
      editorialBaton: pruneEditorialBatonForTransport(
        options.editorialBaton,
        compactedMedia.droppedBatonVersionIds,
        presentBatonVersionIds
      ),
    });
    // Avoid duplicating large top-level arrays inside options
    delete (strippedOptions as any).activeAnchors;
    delete (strippedOptions as any).activeReferenceBindings;
    delete (strippedOptions as any).brandLikenessOverlay;

    const effectiveManaged = Boolean(opts?.forceManaged);
    return JSON.stringify({
      text,
      mediaFiles: compactedMedia.files,
      tone,
      userProfile: compactProfile,
      preferredLanguage: userProfile?.preferredLanguage || 'en',
      options: strippedOptions,
      brandLikeness: brandLikenessEnabled,
      brandLikenessOverlay: cleanBrandOverlay,
      activeAnchors: cleanAnchors,
      linkedContinuumTitles: options.linkedContinuumTitles ?? [],
      activeReferenceBindings: cleanBindings,
      entropySeed,
      allowFallbackDraft: Boolean(options.allowFallbackDraft),
      customApiKey: effectiveManaged ? '' : customApiKey,
      fundingMode: !effectiveManaged && hasActiveByok ? 'byok' : 'managed',
    });
  };

  let requestBodyString = await buildZineRequestBody(false);
  if (options.signal?.aborted) {
    const cancelErr = new Error('Generation cancelled by user.');
    cancelErr.name = 'AbortError';
    throw cancelErr;
  }
  const isUnsignedManagedVisitor = !hasActiveByok && !requestHeaders.Authorization;
  const startedAt = Date.now();
  const controller = new AbortController();
  let abortedByUser = false;
  const onExternalAbort = () => {
    abortedByUser = true;
    controller.abort();
  };
  if (options.signal) {
    if (options.signal.aborted) {
      onExternalAbort();
    } else {
      options.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  let usedGuestPreviewRoute = false;
  try {
    if (isUnsignedManagedVisitor) {
      usedGuestPreviewRoute = true;
      response = await fetch('/api/guest/text-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          kind: 'zine',
          text: (cleanInputThought || text || '').trim().slice(0, 1200),
          tone,
          creativeMode: normalizeCreativeDirectionMode(options.creativeMode),
          compositionalIntent: options.compositionalIntent,
          gatewayPacket: options.gatewayPacket,
          preferredLanguage: userProfile?.preferredLanguage || 'en',
          biosemiotics: options.biosemiotics,
          obsidianMirror: options.obsidianMirror,
          celestial: options.celestial,
          marketResearch: options.marketResearch,
          useSearch: Boolean(options.useSearch),
          idiolectContext: options.idiolectContext?.enabled ? options.idiolectContext : undefined,
        }),
      });
    } else {
      let activeHeaders = requestHeaders;
      response = await fetch('/api/gemini/zine', {
        method: 'POST',
        headers: activeHeaders,
        signal: controller.signal,
        body: requestBodyString,
      });
      if (await shouldCompactUpload(response)) {
        requestBodyString = await buildZineRequestBody(true);
        activeHeaders = { ...activeHeaders, 'x-mimi-request-id': createClientRequestId() };
        response = await fetch('/api/gemini/zine', {
          method: 'POST',
          headers: activeHeaders,
          signal: controller.signal,
          body: requestBodyString,
        });
      }
      // If an auto-hydrated Firestore BYOK envelope was sealed in a different environment,
      // disable the stale envelope for this session and fall back cleanly to managed mode.
      if (
        response.status === 401 &&
        Boolean(activeHeaders['x-mimi-byok-envelope']) &&
        !activeHeaders['x-gemini-api-key']
      ) {
        let byokErrCode = '';
        try {
          const peek = await response.clone().json();
          byokErrCode = String(peek?.code || '').toUpperCase();
        } catch {
          byokErrCode = '';
        }
        if (
          byokErrCode === 'BYOK_VAULT_REENTER_REQUIRED' ||
          byokErrCode === 'INVALID_BYOK_ENVELOPE'
        ) {
          disableStaleByokEnvelopeForSession();
          hasActiveByok = false;
          activeHeaders = await buildAiRequestHeaders(undefined, { forceManaged: true });
          requestBodyString = await buildZineRequestBody(false, { forceManaged: true });
          response = await fetch('/api/gemini/zine', {
            method: 'POST',
            headers: activeHeaders,
            signal: controller.signal,
            body: requestBodyString,
          });
          if (await shouldCompactUpload(response)) {
            requestBodyString = await buildZineRequestBody(true, { forceManaged: true });
            activeHeaders = { ...activeHeaders, 'x-mimi-request-id': createClientRequestId() };
            response = await fetch('/api/gemini/zine', {
              method: 'POST',
              headers: activeHeaders,
              signal: controller.signal,
              body: requestBodyString,
            });
          }
        }
      }
      if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
        activeHeaders = await buildAiRequestHeaders(hasActiveByok ? customApiKey : undefined, {
          forceRefreshAuth: true,
          forceManaged: !hasActiveByok,
        });
        response = await fetch('/api/gemini/zine', {
          method: 'POST',
          headers: activeHeaders,
          signal: controller.signal,
          body: requestBodyString,
        });
        if (await shouldCompactUpload(response)) {
          requestBodyString = await buildZineRequestBody(true, { forceManaged: !hasActiveByok });
          activeHeaders = { ...activeHeaders, 'x-mimi-request-id': createClientRequestId() };
          response = await fetch('/api/gemini/zine', {
            method: 'POST',
            headers: activeHeaders,
            signal: controller.signal,
            body: requestBodyString,
          });
        }
      } else if (response.status === 401 && !hasActiveByok) {
        usedGuestPreviewRoute = true;
        response = await fetch('/api/guest/text-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            kind: 'zine',
            text: (cleanInputThought || text || '').trim().slice(0, 1200),
            tone,
            creativeMode: normalizeCreativeDirectionMode(options.creativeMode),
            compositionalIntent: options.compositionalIntent,
            gatewayPacket: options.gatewayPacket,
            preferredLanguage: userProfile?.preferredLanguage || 'en',
            biosemiotics: options.biosemiotics,
            obsidianMirror: options.obsidianMirror,
            celestial: options.celestial,
            marketResearch: options.marketResearch,
            useSearch: Boolean(options.useSearch),
          }),
        });
      }
    }
  } catch (fetchErr: any) {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
    const elapsedMs = Date.now() - startedAt;
    if (abortedByUser || options.signal?.aborted) {
      const cancelErr = new Error('Generation cancelled by user.');
      cancelErr.name = 'AbortError';
      throw cancelErr;
    }
    if (fetchErr?.name === 'AbortError') {
      throw new ZineGenerationError(
        `AI generation (${mode} mode) exceeded the ${Math.round(timeoutMs / 1000)}s limit. Your prompt, media, and settings are preserved — retry or increase timeout.`,
        {
          code: 'TIMEOUT',
          mode,
          timeoutMs,
          elapsedMs,
          retryable: true,
          causeMessage: fetchErr?.message,
        }
      );
    }
    throw new ZineGenerationError(
      `Network connection interrupted while generating issue (${mode} mode). Your work is preserved.`,
      {
        code: 'NETWORK_ERROR',
        mode,
        timeoutMs,
        elapsedMs,
        retryable: true,
        causeMessage: fetchErr?.message,
      }
    );
  }

  const elapsedMs = Date.now() - startedAt;

  if (!response.ok) {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
    let errPayload: any = null;
    try {
      errPayload = await Promise.race([
        response.json(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 5_000)),
      ]);
    } catch {
      errPayload = null;
    }
    const serverMsg = redactGeminiSecrets(
      String(
        errPayload?.error ||
          (response.status === 413
            ? 'Your attached media or studio context exceeded the server upload size limit (HTTP 413). Try removing one large attachment or retrying.'
            : `Generation request failed with status ${response.status}.`)
      )
    );
    const errCode = String(errPayload?.code || '');
    const isExplicitAccessOrByokError =
      hasActiveByok ||
      [
        'INTRO_ALLOWANCE_EXHAUSTED',
        'DAILY_BUDGET_EXHAUSTED',
        'MONTHLY_BUDGET_EXHAUSTED',
        'PLATFORM_SPEND_CAP_REACHED',
        'AI_QUOTA_STORE_UNAVAILABLE',
        'AI_EMERGENCY_SHUTDOWN',
        'AI_ENDPOINT_PAUSED',
        'AI_MODEL_PAUSED',
        'DUPLICATE_REQUEST_IN_FLIGHT',
        'DUPLICATE_REQUEST_REPLAYED',
        'PLATFORM_TIER_REQUIRED',
        'TIER_UPGRADE_OR_BYOK_REQUIRED',
        'DEEP_MODE_REQUIRES_ATELIER_OR_BYOK',
        'INVALID_BYOK_KEY',
        'INVALID_BYOK_ENVELOPE',
        'BYOK_VAULT_REENTER_REQUIRED',
        'BYOK_PROVIDER_REJECTED',
        'EMAIL_VERIFICATION_REQUIRED',
        'BILLING_ACTION_REQUIRED',
        'SHARED_CREDENTIAL_REJECTED',
      ].includes(errCode);

    if (
      !isExplicitAccessOrByokError &&
      (errCode === 'credits_depleted' ||
        (response.status === 402 && /RESOURCE_EXHAUSTED|prepayment credits/i.test(serverMsg)))
    ) {
      console.warn('[Mimi Engine] AI Studio prepayment credits depleted (402). Gracefully falling back to local deterministic template draft.');
      const fallbackDraft = buildFallbackZine(text, tone, userProfile?.handle || 'Subject', {
        ...options,
        entropySeed,
      });
      fallbackDraft.generationMode = 'local-template';
      fallbackDraft.fallbackReason = 'AI Studio prepayment credits depleted (402 Resource Exhausted). Local synthesis engaged.';
      const foundryUid402 = options.foundryUid || userProfile?.uid;
      const { preset: fallback402Preset, customMotifs: fallback402Motifs } =
        resolveActiveFoundryPresetSync(foundryUid402);
      applyFoundryToZineContentStandInPlates(fallbackDraft, fallback402Preset, {
        accountHandle: userProfile?.handle,
        tone,
        motifCabinet:
          fallback402Motifs.length > 0
            ? fallback402Motifs
            : getLocalFoundryMotifs(foundryUid402),
      });
      fallbackDraft.seedPrompt =
        verbatimUserPrompt || preserveFullUserPrompt(fallbackDraft.seedPrompt || '') || cleanInputThought;
      fallbackDraft.celestialCalibration =
        options.celestial?.enabled === false
          ? createUnauthorizedCelestialPlate()
          : hasConfiguredCelestialProfile(userProfile?.celestialProfile)
            ? buildZinePlateFromPersonalProfile(userProfile!.celestialProfile!, {
                zineTitle: fallbackDraft.title,
                zineArchetype: fallbackDraft.archetype_identity,
                zineTone: tone,
                seedPrompt: fallbackDraft.seedPrompt || cleanInputThought,
                activeScryTags: fallbackDraft.analysis?.recurringThemes?.slice(0, 3),
                visualPalette: fallbackDraft.analysis?.visualPalette,
                entropySeed,
              })
            : buildIssueCreationCelestialPlate({
                createdAtMs: Date.now(),
                zineTitle: fallbackDraft.title,
                zineArchetype: fallbackDraft.archetype_identity,
                zineTone: tone,
                seedPrompt: fallbackDraft.seedPrompt || cleanInputThought,
                activeScryTags: fallbackDraft.analysis?.recurringThemes?.slice(0, 3),
                visualPalette: fallbackDraft.analysis?.visualPalette,
                entropySeed,
                includedInPublication: true,
              });
      return fallbackDraft;
    }

    const isGuestCapError =
      usedGuestPreviewRoute &&
      (errCode === 'GUEST_PREVIEW_CAP_REACHED' ||
        errCode === 'GUEST_PREVIEW_RATE_LIMITED' ||
        errCode === 'GUEST_GLOBAL_CAP_REACHED');
    const isAuthRequired =
      isGuestCapError || isUnauthenticatedAiResponse(response.status, errCode, serverMsg);
    const isNotConfigured =
      response.status === 503 && /not configured/i.test(String(serverMsg));
    const detailSafe = errPayload?.detail ? redactGeminiSecrets(String(errPayload.detail)) : undefined;
    throw new ZineGenerationError(
      isGuestCapError
        ? `${serverMsg} Your prompt and Studio settings are preserved below.`
        : isAuthRequired
        ? 'Sign in with Google to generate with Mimi AI. Your prompt, media, and settings are preserved.'
        : detailSafe
        ? `${serverMsg} (${detailSafe})`
        : serverMsg,
      {
        code: isAuthRequired
          ? 'AUTH_REQUIRED'
          : isNotConfigured
          ? 'NOT_CONFIGURED'
          : errCode === 'TIMEOUT'
          ? 'TIMEOUT'
          : 'AI_FAILED',
        statusCode: response.status,
        mode,
        timeoutMs,
        elapsedMs,
        retryable: errPayload?.retryable ?? (!isNotConfigured && response.status !== 403),
        attemptedModels: errPayload?.attemptedModels,
        causeMessage: isAuthRequired ? undefined : detailSafe,
      }
    );
  }

  let result: ZineContent;
  try {
    result = (await Promise.race([
      response.json(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Response body read timed out.')), 20_000)
      ),
    ])) as ZineContent;
  } catch (bodyErr: any) {
    throw new ZineGenerationError(
      `Connection stalled while receiving the generated issue (${mode} mode). Your prompt and settings are preserved — retry when ready.`,
      {
        code: 'TIMEOUT',
        mode,
        timeoutMs,
        elapsedMs: Date.now() - startedAt,
        retryable: true,
        causeMessage: bodyErr?.message,
      }
    );
  } finally {
    clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
  if (!result.title || !Array.isArray(result.pages) || result.pages.length === 0) {
    throw new ZineGenerationError(
      'AI returned an incomplete issue without pages or title.',
      {
        code: 'INCOMPLETE_RESPONSE',
        mode,
        timeoutMs,
        elapsedMs,
        retryable: true,
      }
    );
  }

  if (result.generationMode === 'local-template' && !options.allowFallbackDraft) {
    throw new ZineGenerationError(
      result.fallbackReason || 'AI models were unavailable; generation did not complete.',
      {
        code: 'AI_FAILED',
        mode,
        timeoutMs,
        elapsedMs,
        retryable: true,
      }
    );
  }

  result.generationMode = result.generationMode === 'local-template' ? 'local-template' : 'ai';
  if (result.generationMode === 'ai') {
    result.generationMetrics = {
      mode,
      latencyMs: result.generationMetrics?.latencyMs ?? elapsedMs,
      timeoutMs,
      modelUsed: result.generationMetrics?.modelUsed,
      textRouting: result.generationMetrics?.textRouting,
      attemptedModels: result.generationMetrics?.attemptedModels,
      searchGroundingUsed: result.generationMetrics?.searchGroundingUsed,
      searchGroundingCount: result.generationMetrics?.searchGroundingCount,
      groundingQueries: result.generationMetrics?.groundingQueries,
    };
  }

  const darkroomTreatmentPalette =
    Array.isArray(options.activeTreatment?.palette) && options.activeTreatment.palette.length >= 3
      ? options.activeTreatment.palette
          .filter((hex): hex is string => typeof hex === 'string' && hex.trim().length > 0)
          .slice(0, 6)
      : null;

  const palette = darkroomTreatmentPalette
    ? darkroomTreatmentPalette
    : Array.isArray(result.analysis?.visualPalette) && result.analysis.visualPalette.length >= 3
      ? result.analysis.visualPalette
      : ['#FBF9F5', '#18181B', '#27272A', '#109E6C', '#141413'];

  if (darkroomTreatmentPalette) {
    result.analysis = {
      ...(result.analysis || ({} as any)),
      visualPalette: darkroomTreatmentPalette.slice(0, 5),
      colorTheory:
        result.analysis?.colorTheory ||
        options.activeTreatment?.editorialCommentary ||
        options.activeTreatment?.description ||
        '',
    };
  }

  result.title = toEditorialTitleCase(result.title);
  result.seedPrompt =
    verbatimUserPrompt || preserveFullUserPrompt(result.seedPrompt || '') || cleanInputThought;
  if (explicitFacade) {
    result.coverMediaUrl = explicitFacade;
  } else if (!result.coverMediaUrl) {
    result.coverMediaUrl = createEditorialSvgDataUri(
      result.title,
      result.oracular_mirror || `${tone} · Cover Plate`,
      palette[0],
      palette[1],
      palette[2]
    );
  }

  if (Array.isArray(result.pages)) {
    const hasExplicitAccessions = Array.isArray(options.accessions) && options.accessions.length > 0;
    if (!hasExplicitAccessions) {
      const assignedIndices = new Set<number>();
      publishableFiles.forEach((file) => {
        if (
          file.targetSection !== 'cover' &&
          file.targetSection !== 'semiotic' &&
          file.targetSection !== 'conclusion' &&
          file.targetSection !== 'carousel' &&
          typeof file.targetPlateNumber === 'number' &&
          result.pages[file.targetPlateNumber - 1]
        ) {
          const targetIdx = file.targetPlateNumber - 1;
          result.pages[targetIdx].originalMediaUrl = file.url;
          result.pages[targetIdx].mediaType = file.type;
          assignedIndices.add(targetIdx);
        }
      });
      let fallbackCursor = 0;
      const unassignedFiles = publishableFiles.filter(
        (f) =>
          f.targetSection !== 'cover' &&
          f.targetSection !== 'semiotic' &&
          f.targetSection !== 'conclusion' &&
          f.targetSection !== 'carousel' &&
          typeof f.targetPlateNumber !== 'number'
      );
      result.pages.forEach((page, idx) => {
        if (!assignedIndices.has(idx) && fallbackCursor < unassignedFiles.length) {
          const uploaded = unassignedFiles[fallbackCursor++];
          page.originalMediaUrl = uploaded.url;
          page.mediaType = uploaded.type;
        }
      });
      const semioticFile = publishableFiles.find((f) => f.targetSection === 'semiotic');
      if (semioticFile?.url && result.semioticTouchpoints?.object) {
        result.semioticTouchpoints = {
          ...result.semioticTouchpoints,
          object: {
            ...result.semioticTouchpoints.object,
            imageUrl: semioticFile.url,
          },
        };
      }
      const conclusionFile = publishableFiles.find((f) => f.targetSection === 'conclusion');
      if (conclusionFile?.url && result.conclusionPlate) {
        result.conclusionPlate = {
          ...result.conclusionPlate,
          imageUrl: conclusionFile.url,
        };
      }
    }
    result.pages.forEach((page, idx) => {
      if (!page.originalMediaUrl) {
        page.originalMediaUrl = createEditorialSvgDataUri(
          page.headline || `Act 0${idx + 1}`,
          page.subhead || result.title,
          palette[idx % palette.length] || '#FBF9F5',
          palette[(idx + 1) % palette.length] || '#18181B',
          palette[(idx + 2) % palette.length] || '#6E1E24'
        );
      }
    });
    result.pages = bindImmutableDirectiveToPlates(
      result.pages,
      palimpsestState.currentDirective,
      palimpsestState.originalDirective,
      entropySeed
    );
  }
  result.directiveProvenance = { ...resolvedDirectiveProvenance };
  if (options.studioConfig) {
    result.studioConfig = options.studioConfig;
  }
  if (options.sessionProvenance) {
    result.sessionProvenance = options.sessionProvenance;
  }

  const finalZine = enforceAccessionAndFacadeIntegrity({
    zine: result,
    facadeUrl: explicitFacade,
    accessions: options.accessions ?? [],
    touchpoints: options.touchpoints ?? [],
    commentary: options.commentary ?? [],
    position: resolvedPosition,
    activeTreatmentId: options.activeTreatmentId || options.activeTreatment?.id || null,
    treatmentIntensity: options.treatmentIntensity,
    worktableTitle: options.worktableTitle || result.title,
    worktableSubtitle: options.worktableSubtitle || result.oracular_mirror,
    authorId: userProfile?.handle || 'subject_01',
  });
  if (options.activeTreatment) {
    finalZine.activeTreatment = options.activeTreatment;
    if (darkroomTreatmentPalette) {
      finalZine.analysis = {
        ...(finalZine.analysis || ({} as any)),
        visualPalette: darkroomTreatmentPalette.slice(0, 5),
      };
    }
  }
  if (options.treatmentNegative !== undefined) {
    finalZine.treatmentNegative = options.treatmentNegative;
  }
  if (options.sonicSignature !== undefined) {
    finalZine.sonicSignature = options.sonicSignature;
    if (options.sonicSignature?.audioAssetUrl) {
      finalZine.soundtrackUrl = options.sonicSignature.audioAssetUrl;
    }
  }
  if (Array.isArray(options.materialReferences) && options.materialReferences.length > 0) {
    finalZine.materialReferences = options.materialReferences.map((r) => ({ ...r }));
  }
  if (Array.isArray(options.materialIndex) && options.materialIndex.length > 0) {
    finalZine.materialIndex = reconcileMaterialIndexWithZineOutput(
      options.materialIndex,
      finalZine
    );
  }
  if (Array.isArray(options.concordanceReferences) && options.concordanceReferences.length > 0) {
    finalZine.concordanceReferences = options.concordanceReferences.map((r) => ({ ...r }));
  }
  if (Array.isArray(options.concordanceManifest) && options.concordanceManifest.length > 0) {
    finalZine.concordanceManifest = reconcileConcordanceManifestWithOutput(
      options.concordanceManifest,
      finalZine
    );
  }
  const activeThesis =
    options.editorialThesis ||
    compileEditorialThesis({
      inquiryText: text,
      tone,
      concordanceManifest: finalZine.concordanceManifest,
    });
  finalZine.editorialThesis = activeThesis;
  finalZine.editorialValidation = validateEditorialRelevance({
    thesis: activeThesis,
    content: finalZine,
  });
  if (finalZine.editorialBlueprint) {
    finalZine.editorialBlueprint = {
      ...finalZine.editorialBlueprint,
      ...(finalZine.concordanceManifest ? { concordanceManifest: finalZine.concordanceManifest } : {}),
      editorialThesis: activeThesis,
      editorialValidation: finalZine.editorialValidation,
    };
  }
  if (typeof options.treatmentIntensity === 'number') {
    finalZine.treatmentIntensity = options.treatmentIntensity;
  }
  if (!(Array.isArray(options.accessions) && options.accessions.length > 0)) {
    publishableFiles
      .filter((f) => f.targetSection === 'carousel' && typeof f.targetPlateNumber === 'number')
      .forEach((f) => {
        const slot = finalZine.editorialDocument?.plates?.[f.targetPlateNumber! - 1];
        if (slot && f.url) {
          slot.imageUrl = f.url;
        }
      });
  }
  finalZine.creativeDirectionMode = normalizeCreativeDirectionMode(
    options.creativeMode || finalZine.creativeDirectionMode
  );
  if (options.compositionalIntent) {
    finalZine.compositionalIntent = options.compositionalIntent;
  }
  if (options.gatewayPacket) {
    finalZine.gatewayPacket = options.gatewayPacket;
  }
  finalZine.provocation = resolveEditionProvocation(finalZine);
  if (options.celestial?.enabled === false) {
    finalZine.celestialCalibration = createUnauthorizedCelestialPlate();
  } else if (
    hasConfiguredCelestialProfile(userProfile?.celestialProfile) &&
    (!finalZine.celestialCalibration ||
      finalZine.celestialCalibration.sourceKind === 'issue_creation_chart')
  ) {
    finalZine.celestialCalibration = buildZinePlateFromPersonalProfile(
      userProfile!.celestialProfile!,
      {
        zineTitle: finalZine.title,
        zineArchetype: finalZine.archetype_identity,
        zineTone: tone,
        seedPrompt: finalZine.seedPrompt || cleanInputThought,
        activeScryTags: finalZine.analysis?.recurringThemes?.slice(0, 3),
        visualPalette: finalZine.analysis?.visualPalette,
        entropySeed,
      }
    );
  } else if (!finalZine.celestialCalibration) {
    finalZine.celestialCalibration = buildIssueCreationCelestialPlate({
      createdAtMs: Date.now(),
      zineTitle: finalZine.title,
      zineArchetype: finalZine.archetype_identity,
      zineTone: tone,
      seedPrompt: finalZine.seedPrompt || cleanInputThought,
      activeScryTags: finalZine.analysis?.recurringThemes?.slice(0, 3),
      visualPalette: finalZine.analysis?.visualPalette,
      entropySeed,
      includedInPublication: true,
    });
  }
  const resolvedFoundryUid = options.foundryUid || userProfile?.uid;
  const { preset: activeFoundryPreset, customMotifs: activeFoundryMotifs } =
    resolveActiveFoundryPresetSync(resolvedFoundryUid);
  applyFoundryToZineContentStandInPlates(finalZine, activeFoundryPreset, {
    accountHandle: userProfile?.handle,
    tone,
    motifCabinet:
      activeFoundryMotifs.length > 0
        ? activeFoundryMotifs
        : getLocalFoundryMotifs(resolvedFoundryUid),
  });
  return applyStudioBindingsToZineContent({
    content: finalZine,
    inheritanceState: options.inheritedEnclosureState ?? null,
    standalonePlateBindings: options.standalonePlateBindings,
    standaloneDollBinding: options.standaloneDollBinding ?? null,
    availableDolls: options.availableDolls,
    availableTreatments: options.availableTreatments,
    activeTreatment: options.activeTreatment ?? null,
  });
};

export const createExplicitFallbackDraft = (
  text: string,
  mediaFiles: MediaFile[],
  tone: ToneTag,
  userProfile: UserProfile | null,
  options: Parameters<typeof createZine>[4] & { fallbackReason?: string } = {}
): ZineContent => {
  const entropySeed = options.entropySeed ?? Date.now();
  const palimpsestState = loadPersistedEdictPalimpsest();
  const resolvedDirectiveProvenance =
    options.directiveProvenance ||
    createImmutableDirectiveProvenance(
      palimpsestState.currentDirective,
      palimpsestState.originalDirective,
      entropySeed
    );
  const explicitFacade =
    options.facadeUrl ||
    mediaFiles.find((f) => f.isFacade || f.targetSection === 'cover')?.url ||
    null;
  const nonFacadeFiles = mediaFiles.filter(
    (f) => !f.isFacade && f.targetSection !== 'cover'
  );
  const publishableFiles = nonFacadeFiles.filter(
    (f) => f.permissions?.publish !== false
  );
  const cleanInputThought = stripEditorialContextBundle(text);
  const resolvedPosition: EditorialPosition = options.position
    ? {
        ...options.position,
        thesis:
          stripEditorialContextBundle(options.position.thesis) ||
          cleanInputThought ||
          'A study in material, desire, and the things we choose to keep.',
      }
    : {
        subject: options.worktableTitle || 'Objects of Affection',
        thesis:
          cleanInputThought.slice(0, 240) ||
          'A study in material, desire, and the things we choose to keep.',
        perspective: 'critical',
        intent: 'critique',
        editorialDepth: options.deepThinking ? 'deep_think' : 'commentary',
      };

  const draft = buildFallbackZine(text, tone, userProfile?.handle || 'Subject', {
    ...options,
    entropySeed,
  });
  draft.generationMode = 'local-template';
  draft.fallbackReason = options.fallbackReason || 'User requested explicit local template draft';
  if (explicitFacade) {
    draft.coverMediaUrl = explicitFacade;
  }
  if (publishableFiles.length > 0 && Array.isArray(draft.pages) && !(options.accessions && options.accessions.length > 0)) {
    const assigned = new Set<number>();
    publishableFiles.forEach((file) => {
      if (
        file.targetSection !== 'cover' &&
        file.targetSection !== 'semiotic' &&
        file.targetSection !== 'conclusion' &&
        file.targetSection !== 'carousel' &&
        typeof file.targetPlateNumber === 'number' &&
        draft.pages[file.targetPlateNumber - 1]
      ) {
        const idx = file.targetPlateNumber - 1;
        draft.pages[idx].originalMediaUrl = file.url;
        draft.pages[idx].mediaType = file.type;
        assigned.add(idx);
      }
    });
    let cursor = 0;
    const unassigned = publishableFiles.filter(
      (f) =>
        f.targetSection !== 'cover' &&
        f.targetSection !== 'semiotic' &&
        f.targetSection !== 'conclusion' &&
        f.targetSection !== 'carousel' &&
        typeof f.targetPlateNumber !== 'number'
    );
    draft.pages.forEach((page, idx) => {
      if (!assigned.has(idx) && cursor < unassigned.length) {
        const file = unassigned[cursor++];
        page.originalMediaUrl = file.url;
        page.mediaType = file.type;
      }
    });
    const semioticFile = publishableFiles.find((f) => f.targetSection === 'semiotic');
    if (semioticFile?.url && draft.semioticTouchpoints?.object) {
      draft.semioticTouchpoints = {
        ...draft.semioticTouchpoints,
        object: {
          ...draft.semioticTouchpoints.object,
          imageUrl: semioticFile.url,
        },
      };
    }
    const conclusionFile = publishableFiles.find((f) => f.targetSection === 'conclusion');
    if (conclusionFile?.url && draft.conclusionPlate) {
      draft.conclusionPlate = {
        ...draft.conclusionPlate,
        imageUrl: conclusionFile.url,
      };
    }
  }
  if (Array.isArray(draft.pages)) {
    draft.pages = bindImmutableDirectiveToPlates(
      draft.pages,
      palimpsestState.currentDirective,
      palimpsestState.originalDirective,
      entropySeed
    );
  }
  draft.directiveProvenance = { ...resolvedDirectiveProvenance };
  if (options.studioConfig) {
    draft.studioConfig = options.studioConfig;
  }
  if (options.sessionProvenance) {
    draft.sessionProvenance = options.sessionProvenance;
  }

  const finalDraft = enforceAccessionAndFacadeIntegrity({
    zine: draft,
    facadeUrl: explicitFacade,
    accessions: options.accessions ?? [],
    touchpoints: options.touchpoints ?? [],
    commentary: options.commentary ?? [],
    position: resolvedPosition,
    activeTreatmentId: options.activeTreatmentId || options.activeTreatment?.id || null,
    treatmentIntensity: options.treatmentIntensity,
    worktableTitle: options.worktableTitle || draft.title,
    worktableSubtitle: options.worktableSubtitle || draft.oracular_mirror,
    authorId: userProfile?.handle || 'subject_01',
  });
  if (options.activeTreatment) {
    finalDraft.activeTreatment = options.activeTreatment;
    const draftTreatmentPalette =
      Array.isArray(options.activeTreatment.palette) && options.activeTreatment.palette.length >= 3
        ? options.activeTreatment.palette
            .filter((hex): hex is string => typeof hex === 'string' && hex.trim().length > 0)
            .slice(0, 5)
        : null;
    if (draftTreatmentPalette) {
      finalDraft.analysis = {
        ...(finalDraft.analysis || ({} as any)),
        visualPalette: draftTreatmentPalette,
        colorTheory:
          options.activeTreatment.editorialCommentary ||
          finalDraft.analysis?.colorTheory ||
          options.activeTreatment.description ||
          '',
      };
    }
  }
  if (options.treatmentNegative !== undefined) {
    finalDraft.treatmentNegative = options.treatmentNegative;
  }
  if (options.sonicSignature !== undefined) {
    finalDraft.sonicSignature = options.sonicSignature;
    if (options.sonicSignature?.audioAssetUrl) {
      finalDraft.soundtrackUrl = options.sonicSignature.audioAssetUrl;
    }
  }
  if (Array.isArray(options.materialReferences) && options.materialReferences.length > 0) {
    finalDraft.materialReferences = options.materialReferences.map((r) => ({ ...r }));
  }
  if (Array.isArray(options.materialIndex) && options.materialIndex.length > 0) {
    finalDraft.materialIndex = reconcileMaterialIndexWithZineOutput(
      options.materialIndex,
      finalDraft
    );
  }
  if (Array.isArray(options.concordanceReferences) && options.concordanceReferences.length > 0) {
    finalDraft.concordanceReferences = options.concordanceReferences.map((r) => ({ ...r }));
  }
  if (Array.isArray(options.concordanceManifest) && options.concordanceManifest.length > 0) {
    finalDraft.concordanceManifest = reconcileConcordanceManifestWithOutput(
      options.concordanceManifest,
      finalDraft
    );
  }
  const fallbackThesis =
    options.editorialThesis ||
    compileEditorialThesis({
      inquiryText: text,
      tone,
      concordanceManifest: finalDraft.concordanceManifest,
    });
  finalDraft.editorialThesis = fallbackThesis;
  finalDraft.editorialValidation = validateEditorialRelevance({
    thesis: fallbackThesis,
    content: finalDraft,
  });
  if (finalDraft.editorialBlueprint) {
    finalDraft.editorialBlueprint = {
      ...finalDraft.editorialBlueprint,
      ...(finalDraft.concordanceManifest ? { concordanceManifest: finalDraft.concordanceManifest } : {}),
      editorialThesis: fallbackThesis,
      editorialValidation: finalDraft.editorialValidation,
    };
  }
  if (typeof options.treatmentIntensity === 'number') {
    finalDraft.treatmentIntensity = options.treatmentIntensity;
  }
  if (options.treatmentExecutionMode) {
    finalDraft.treatmentExecutionMode = options.treatmentExecutionMode;
  }
  if (options.treatmentScope) {
    finalDraft.treatmentScope = options.treatmentScope;
  }
  if (Array.isArray(options.treatmentSelectedPlates)) {
    finalDraft.treatmentSelectedPlates = options.treatmentSelectedPlates;
  }
  if (!(options.accessions && options.accessions.length > 0)) {
    publishableFiles
      .filter((f) => f.targetSection === 'carousel' && typeof f.targetPlateNumber === 'number')
      .forEach((f) => {
        const slot = finalDraft.editorialDocument?.plates?.[f.targetPlateNumber! - 1];
        if (slot && f.url) {
          slot.imageUrl = f.url;
        }
      });
  }
  const fallbackEntropy = options.entropySeed ?? Date.now();
  finalDraft.celestialCalibration =
    options.celestial?.enabled === false
      ? createUnauthorizedCelestialPlate()
      : hasConfiguredCelestialProfile(userProfile?.celestialProfile)
        ? buildZinePlateFromPersonalProfile(userProfile!.celestialProfile!, {
            zineTitle: finalDraft.title,
            zineArchetype: finalDraft.archetype_identity,
            zineTone: tone,
            seedPrompt: finalDraft.seedPrompt || text,
            activeScryTags: finalDraft.analysis?.recurringThemes?.slice(0, 3),
            visualPalette: finalDraft.analysis?.visualPalette,
            entropySeed: fallbackEntropy,
          })
        : buildIssueCreationCelestialPlate({
            createdAtMs: Date.now(),
            zineTitle: finalDraft.title,
            zineArchetype: finalDraft.archetype_identity,
            zineTone: tone,
            seedPrompt: finalDraft.seedPrompt || text,
            activeScryTags: finalDraft.analysis?.recurringThemes?.slice(0, 3),
            visualPalette: finalDraft.analysis?.visualPalette,
            entropySeed: fallbackEntropy,
            includedInPublication: true,
          });
  const fallbackFoundryUid = options.foundryUid || userProfile?.uid;
  const { preset: fallbackFoundryPreset, customMotifs: fallbackFoundryMotifs } =
    resolveActiveFoundryPresetSync(fallbackFoundryUid);
  applyFoundryToZineContentStandInPlates(finalDraft, fallbackFoundryPreset, {
    accountHandle: userProfile?.handle,
    tone,
    motifCabinet:
      fallbackFoundryMotifs.length > 0
        ? fallbackFoundryMotifs
        : getLocalFoundryMotifs(fallbackFoundryUid),
  });
  return applyStudioBindingsToZineContent({
    content: finalDraft,
    inheritanceState: options.inheritedEnclosureState ?? null,
    standalonePlateBindings: options.standalonePlateBindings,
    standaloneDollBinding: options.standaloneDollBinding ?? null,
    availableDolls: options.availableDolls,
    availableTreatments: options.availableTreatments,
    activeTreatment: options.activeTreatment ?? null,
  });
};

export const enrichSpecializedPlates = async (
  text: string,
  mediaFiles: MediaFile[],
  tone: ToneTag,
  zineTitle: string,
  userProfile?: UserProfile | null,
  options?: any
): Promise<any> => {
  try {
    const customApiKey = readIsolatedGeminiByokKey();
    const analyzableFiles = mediaFiles.filter((f) => f.permissions?.analyze !== false);
    const compactedMedia = await compactMediaFilesForTransport(analyzableFiles, {
      maxDimension: 1024,
      jpegQuality: 0.72,
      maxTotalBase64Chars: 1_800_000,
    });
    const strippedOpts = options ? stripHeavyMediaFromRequestOptions(options) : {};
    const response = await fetch('/api/gemini/enrich-specialized-plates', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey),
      body: JSON.stringify({
        text,
        mediaFiles: compactedMedia.files.map((f) => ({
          type: f.type,
          data: f.data,
          mimeType: f.mimeType,
          url: f.url,
          name: f.name,
          analysis: f.analysis,
        })),
        tone,
        zineTitle,
        userProfile: compactUserProfileForRequest(userProfile),
        options: strippedOpts,
        activeAnchors: stripInlineDataUrisDeep(options?.activeAnchors || []),
        customApiKey,
      }),
    });
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }
    return await response.json();
  } catch (err) {
    console.warn('Specialized plates enrichment failed:', err);
    return null;
  }
};

export const generateFastSpark = async (
  text: string,
  tone: ToneTag,
  tailorGuide?: TailorStudioGuideConfig | null,
  brandLikenessOverlay?: import('../types').BrandLikenessOverlayConfig | null
): Promise<string> => {
  try {
    const customApiKey = readIsolatedGeminiByokKey();
    const brandLikeness = Boolean(
      brandLikenessOverlay?.enabled ?? tailorGuide?.applyBrandLikeness
    );
    const headers = await buildAiRequestHeaders(customApiKey);
    const hasActiveByok = headers['x-mimi-funding-mode'] === 'byok';
    const isUnsignedVisitor = !hasActiveByok && !headers.Authorization;
    let response: Response;
    if (isUnsignedVisitor) {
      response = await fetch('/api/guest/text-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'fast-spark',
          text: String(text || 'The silence of an empty gallery at dusk.').trim().slice(0, 320),
          tone,
        }),
      });
    } else {
      response = await fetch('/api/gemini/fast-spark', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text,
          tone,
          tailorGuide,
          brandLikeness,
          brandLikenessOverlay: brandLikeness ? brandLikenessOverlay ?? null : null,
          customApiKey,
        }),
      });
      if (response.status === 401 && !hasActiveByok && !(await canRetryWithFreshFirebaseToken())) {
        response = await fetch('/api/guest/text-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'fast-spark',
            text: String(text || 'The silence of an empty gallery at dusk.').trim().slice(0, 320),
            tone,
          }),
        });
      }
    }
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      console.warn('Fast spark response error:', err);
      const cleanRaw = String(text || 'The silence of an empty gallery at dusk.').trim().slice(0, 100);
      return `The surface tension of "${cleanRaw}" reveals an architectural void where desire and observation meet. A study in calculated restraint, stripping away performance until only physical reality remains.`;
    }
    const data = await response.json();
    return data.spark || '';
  } catch (err) {
    console.warn('Fast spark network fallback:', err);
    const cleanRaw = String(text || 'The silence of an empty gallery at dusk.').trim().slice(0, 100);
    return `The surface tension of "${cleanRaw}" reveals an architectural void where desire and observation meet. A study in calculated restraint, stripping away performance until only physical reality remains.`;
  }
};

/**
 * Extracts a representative dominant hex color from an image data URL or object URL using an offscreen Canvas.
 */
export const extractImageDominantHex = (imageUrl: string): Promise<string> => {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !imageUrl) {
      resolve('#1C1917');
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 24;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('#1C1917');
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3];
          if (alpha < 128) continue;
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
          count += 1;
        }
        if (count === 0) {
          resolve('#1C1917');
          return;
        }
        const r = Math.round(rSum / count);
        const g = Math.round(gSum / count);
        const b = Math.round(bSum / count);
        const hex = `#${[r, g, b]
          .map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0'))
          .join('')}`.toUpperCase();
        resolve(hex);
      } catch {
        resolve('#1C1917');
      }
    };
    img.onerror = () => resolve('#1C1917');
    img.src = imageUrl;
  });
};

/**
 * Analyzes the 3x3 Commencer contact-sheet grid using multimodal vision on /api/gemini/tailor-commencer,
 * falling back to deterministic synthesis when offline or if the API call fails.
 */
export const analyzeCommencerGrid = async (
  slots: CommencerGridSlot[],
  currentCalibration?: TailorCalibrationInput
): Promise<CommencerAnalysisResult> => {
  const populated = slots.filter((s) => Boolean(s.imageUrl));
  const deterministicBaseline = synthesizeCommencerBaselineDeterministically(
    slots,
    currentCalibration
  );
  if (populated.length === 0) {
    return deterministicBaseline;
  }

  try {
    const customApiKey = readIsolatedGeminiByokKey();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 16000);
    let response: Response;
    try {
      response = await fetch('/api/gemini/tailor-commencer', {
        method: 'POST',
        headers: await buildAiRequestHeaders(customApiKey),
        signal: controller.signal,
        body: JSON.stringify({
          slots: populated.map((s) => ({
            slotIndex: s.slotIndex,
            roleTag: s.roleTag,
            fileName: s.fileName,
            dominantHex: s.dominantHex,
            visionNote: s.visionNote,
            justification: s.justification,
            data: s.data,
            mimeType: s.mimeType,
          })),
          currentCalibration,
          customApiKey,
        }),
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      throw new Error(`Commencer endpoint returned ${response.status}`);
    }

    const result: CommencerAnalysisResult = await response.json();
    if (!result.collectiveSummary || !result.proposedCalibration) {
      throw new Error('Incomplete Commencer analysis payload');
    }
    const mergedAura = {
      ...deterministicBaseline.proposedAestheticAura!,
      ...(result.proposedAestheticAura || {}),
      conceptualAssociations:
        result.proposedAestheticAura?.conceptualAssociations?.length
          ? result.proposedAestheticAura.conceptualAssociations
          : deterministicBaseline.proposedAestheticAura!.conceptualAssociations,
      aestheticTensions:
        result.proposedAestheticAura?.aestheticTensions?.length
          ? result.proposedAestheticAura.aestheticTensions
          : deterministicBaseline.proposedAestheticAura!.aestheticTensions,
      whatBreaksAura:
        result.proposedAestheticAura?.whatBreaksAura?.length
          ? result.proposedAestheticAura.whatBreaksAura
          : deterministicBaseline.proposedAestheticAura!.whatBreaksAura,
    };
    const mergedWriteIns = {
      ...deterministicBaseline.proposedExpressiveWriteIns,
      ...(result.proposedExpressiveWriteIns || {}),
    };
    const compiledAuraSignals =
      result.compiledAuraSignals || deterministicBaseline.compiledAuraSignals;

    return {
      ...result,
      analyzedAt: Date.now(),
      slotCount: populated.length,
      proposedAestheticAura: mergedAura,
      proposedExpressiveWriteIns: mergedWriteIns,
      compiledAuraSignals,
      proposedCalibration: {
        ...result.proposedCalibration,
        commencerSlots: slots,
        expressiveOntology: {
          schemaVersion: 2,
          ...(result.proposedCalibration.expressiveOntology ||
            deterministicBaseline.proposedCalibration.expressiveOntology || {
              statements: [],
            }),
          aestheticAura: mergedAura,
          sensoryLanguageWriteIn:
            mergedWriteIns.sensoryLanguageWriteIn ||
            result.proposedCalibration.expressiveOntology?.sensoryLanguageWriteIn,
          perceptualGrammarWriteIn:
            mergedWriteIns.perceptualGrammarWriteIn ||
            result.proposedCalibration.expressiveOntology?.perceptualGrammarWriteIn,
          narrativeIntelligenceWriteIn:
            mergedWriteIns.narrativeIntelligenceWriteIn ||
            result.proposedCalibration.expressiveOntology?.narrativeIntelligenceWriteIn,
        },
      },
    };
  } catch (err) {
    console.warn('Using deterministic Commencer vision synthesis fallback:', err);
    return deterministicBaseline;
  }
};

export const analyzeUploadedMedia = async (
  file: MediaFile,
  customPrompt?: string
): Promise<string> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const compacted = await compactMediaFilesForTransport([file], {
    maxDimension: 1280,
    jpegQuality: 0.78,
    maxTotalBase64Chars: 2_400_000,
  });
  const payloadFile = compacted.files[0] || file;
  const response = await fetch('/api/gemini/analyze-media', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: JSON.stringify({
      data: payloadFile.data,
      mimeType: payloadFile.mimeType,
      mediaType: payloadFile.type,
      prompt: customPrompt,
      customApiKey,
    }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(
      redactGeminiSecrets(
        err.error ||
          (response.status === 413
            ? 'Uploaded media exceeded the analysis size limit (HTTP 413).'
            : 'Media analysis failed')
      )
    );
  }
  const data = await response.json();
  return data.analysis;
};

export interface AudioTranscriptionProvenanceResult {
  text: string;
  mode: 'verbatim' | 'editorial';
  model: string;
  transcriptionStatus: 'verified_model';
  translatedToLanguage?: string;
}

export const transcribeAudioWithProvenance = async (
  dataUrl: string,
  mimeType: string,
  mode: 'verbatim' | 'editorial' = 'editorial',
  translateTo?: string
): Promise<AudioTranscriptionProvenanceResult> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const requestBody = JSON.stringify({
    data: dataUrl,
    mimeType,
    mode,
    ...(translateTo ? { translateTo } : {}),
    customApiKey,
  });

  let response = await fetch('/api/gemini/transcribe', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: requestBody,
  });

  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/transcribe', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: requestBody,
    });
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const rawMsg = redactGeminiSecrets(
      String(err?.error || err?.message || 'Audio transcription failed')
    );
    const errCode = String(err?.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, rawMsg)) {
      const authError = new Error(
        'Voice memo recorded locally. Sign in with Google (or add a Gemini API key in Settings) to run AI transcription — or attach the audio memo directly.'
      ) as Error & { code?: string; statusCode?: number };
      authError.code = 'AUTH_REQUIRED';
      authError.statusCode = 401;
      throw authError;
    }
    throw new Error(rawMsg);
  }
  const data = await response.json();
  return {
    text: data.text || data.transcript || '',
    mode: data.mode === 'verbatim' ? 'verbatim' : 'editorial',
    model: typeof data.model === 'string' ? data.model : 'gemini-3.5-transcribe',
    transcriptionStatus: 'verified_model',
    ...(typeof data.translatedToLanguage === 'string'
      ? { translatedToLanguage: data.translatedToLanguage }
      : {}),
  };
};

export const transcribeAudio = async (
  dataUrl: string,
  mimeType: string,
  mode: 'verbatim' | 'editorial' = 'editorial',
  translateTo?: string
): Promise<string> => {
  const result = await transcribeAudioWithProvenance(dataUrl, mimeType, mode, translateTo);
  return result.text;
};

export const transcribeAudioMemo = transcribeAudio;

export const generateZineImage = async (
  prompt: string,
  aspectRatio: AspectRatio,
  size: ImageSize,
  studioQuality: boolean = false
): Promise<string> => {
  const customApiKey = readIsolatedGeminiByokKey();
  let hasActiveByok = Boolean(customApiKey);
  try {
    const bodyString = JSON.stringify({ prompt, aspectRatio, size, studioQuality, customApiKey });
    let headers = await buildAiRequestHeaders(customApiKey);
    hasActiveByok = headers['x-mimi-funding-mode'] === 'byok';
    let response = await fetch('/api/gemini/generate-image', {
      method: 'POST',
      headers,
      body: bodyString,
    });
    if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
      headers = await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true });
      hasActiveByok = headers['x-mimi-funding-mode'] === 'byok';
      response = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers,
        body: bodyString,
      });
    }
    if (!response.ok) {
      const errPayload = await response.json().catch(() => ({}));
      const errMsg = redactGeminiSecrets(errPayload?.error || '');
      const errCode = String(errPayload?.code || '');
      if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
        throw createAuthRequiredError(
          'Sign in with Google to synthesize images (your session token is missing or expired).'
        );
      }
      if (hasActiveByok && (response.status === 400 || response.status === 401 || response.status === 402 || response.status === 403 || response.status === 429)) {
        throw new Error(errMsg || `BYOK image generation rejected (${response.status})`);
      }
      throw new Error(errMsg || 'Image generation failed');
    }
    const data = await response.json();
    if (typeof data.imageUrl !== 'string' || !/^data:image\/(png|jpeg|webp|gif);base64,/.test(data.imageUrl)) {
      throw new Error('Image generation returned no usable raster image.');
    }
    return data.imageUrl;
  } catch (err) {
    if (hasActiveByok) {
      throw err;
    }
    throw err; // A failed generation is not an editable image; never fabricate SVG success.
  }
};

export interface VisualTranslationProviderResult {
  imageUrl: string;
  model: string;
  translationMode: 'reproduction' | 'translation' | 'interpretation';
  providerTranslationStatus: string;
  transmittedVisualRefIds: string[];
  rejectedRefs: Array<{ objectId: string; handle: string; reason: string }>;
  fallbackDisclosed: boolean;
  fallbackNotice?: string;
}

export const translateVisualAssetWithProvider = async (params: {
  prompt: string;
  aspectRatio: AspectRatio;
  size?: ImageSize;
  studioQuality?: boolean;
  translationMode: 'translation' | 'interpretation';
  referenceImages?: Array<{
    objectId: string;
    assetId?: string;
    sourceCollection?: string;
    handle: string;
    title?: string;
    role: string;
    imageInput?: string;
    allowGeneration?: boolean;
    preserveDirectives?: string[];
    excludeDirectives?: string[];
  }>;
  allowFallbackToInterpretation?: boolean;
}): Promise<VisualTranslationProviderResult> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const payloadString = JSON.stringify({
    prompt: params.prompt,
    aspectRatio: params.aspectRatio,
    size: params.size || '1K',
    studioQuality: Boolean(params.studioQuality),
    translationMode: params.translationMode,
    referenceImages: params.referenceImages || [],
    allowFallbackToInterpretation: Boolean(params.allowFallbackToInterpretation),
    customApiKey,
  });
  let response = await fetch('/api/gemini/generate-image', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: payloadString,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/generate-image', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payloadString,
    });
  }
  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(errPayload?.error || '');
    const errCode = String(errPayload?.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to run Darkroom Synthesis (your session token is missing or expired).'
      );
    }
    const err = new Error(
      errMsg || `Asset translation failed (${response.status})`
    ) as Error & { code?: string; status?: number; rejectedRefs?: any[] };
    err.code = errPayload?.code;
    err.status = response.status;
    err.rejectedRefs = errPayload?.rejectedRefs;
    throw err;
  }
  const data = await response.json();
  return {
    imageUrl: data.imageUrl,
    model: data.model || 'gemini-nano-banana-2.1',
    translationMode: data.translationMode || params.translationMode,
    providerTranslationStatus:
      data.providerTranslationStatus ||
      (params.translationMode === 'translation'
        ? 'native_visual_input'
        : 'text_only_interpretation'),
    transmittedVisualRefIds: Array.isArray(data.transmittedVisualRefIds)
      ? data.transmittedVisualRefIds
      : [],
    rejectedRefs: Array.isArray(data.rejectedRefs) ? data.rejectedRefs : [],
    fallbackDisclosed: Boolean(data.fallbackDisclosed),
    fallbackNotice: data.fallbackNotice,
  };
};

export const editZineImage = async (base64Image: string, prompt: string): Promise<string> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const payloadString = JSON.stringify({ base64Image, prompt, customApiKey });
  let response = await fetch('/api/gemini/edit-image', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: payloadString,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/edit-image', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payloadString,
    });
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(err.error || '');
    const errCode = String(err.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to edit images in Darkroom (your session token is missing or expired).'
      );
    }
    throw new Error(errMsg || 'Image refraction failed');
  }
  const data = await response.json();
  return data.imageUrl;
};

export const generateEditorialVideo = async (params: {
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
  aspectRatio: '16:9' | '9:16';
}): Promise<string> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const payloadString = JSON.stringify({ ...params, customApiKey });
  let response = await fetch('/api/gemini/generate-video', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: payloadString,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/generate-video', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payloadString,
    });
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(err.error || '');
    const errCode = String(err.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to synthesize Volumetric Video in Darkroom (your session token is missing or expired).'
      );
    }
    throw new Error(errMsg || 'Video generation failed');
  }
  const data = await response.json();
  return data.videoUrl;
};

export interface ZineTrailerJobResponse {
  interactionId: string;
  status: 'in_progress' | 'completed' | 'failed' | 'cancelled' | string;
  videoUrl?: string;
  mimeType?: string;
  aspectRatio?: '16:9' | '9:16';
  duration?: string;
  resolution?: '720p' | '1080p';
  conditionedFrames?: number;
  model?: string;
  error?: string;
}

export const startZineTrailerGeneration = async (params: {
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: string;
  resolution: '720p' | '1080p';
  referenceImages?: Array<{ dataUrl?: string; url?: string; label?: string }>;
  previousInteractionId?: string;
  mode?: 'generate' | 'extend' | 'refine';
}): Promise<ZineTrailerJobResponse> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const payloadString = JSON.stringify({ ...params, customApiKey });
  let response = await fetch('/api/gemini/zine-trailer', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: payloadString,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/zine-trailer', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payloadString,
    });
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(err.error || '');
    const errCode = String(err.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to direct and render cinematic edition trailers (your session token is missing or expired).'
      );
    }
    throw new Error(errMsg || 'Unable to start zine trailer rendering.');
  }
  return response.json();
};

export const pollZineTrailerStatus = async (
  interactionId: string
): Promise<ZineTrailerJobResponse> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const endpoint = `/api/gemini/zine-trailer/${encodeURIComponent(interactionId)}`;
  let response = await fetch(endpoint, {
    method: 'GET',
    headers: await buildAiRequestHeaders(customApiKey),
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch(endpoint, {
      method: 'GET',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
    });
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(err.error || '');
    const errCode = String(err.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError('Sign in to check your trailer render status.');
    }
    throw new Error(errMsg || 'Failed to poll trailer render progress.');
  }
  return response.json();
};

/**
 * Fetches an authenticated trailer media stream endpoint and returns a browser-playable Blob URL.
 * If the provided videoUrl is already a data: or blob: URL, returns it directly.
 */
export const resolvePlayableTrailerUrl = async (videoUrl: string): Promise<string> => {
  if (!videoUrl) return '';
  if (videoUrl.startsWith('data:') || videoUrl.startsWith('blob:')) {
    return videoUrl;
  }
  const customApiKey = readIsolatedGeminiByokKey();
  let response = await fetch(videoUrl, {
    method: 'GET',
    headers: await buildAiRequestHeaders(customApiKey),
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch(videoUrl, {
      method: 'GET',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
    });
  }
  if (!response.ok) {
    throw new Error('Could not load rendered trailer video stream.');
  }
  const blob = await response.blob();
  return URL.createObjectURL(blob);
};

const triggerBrowserSpeechFallback = (text: string): string | null => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const preferred =
    voices.find((v) => /Samantha|Google UK English Female|Victoria|Ava|Karen|Female/i.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith('en'));
  if (preferred) utterance.voice = preferred;
  utterance.rate = 0.94;
  utterance.pitch = 1.0;
  window.speechSynthesis.speak(utterance);
  return 'local_synthesis_triggered';
};

export const generateSpeechAudioUrl = async (text: string, voiceName = 'Aoede'): Promise<string> => {
  const customApiKey = readIsolatedGeminiByokKey();
  let hasActiveByok = Boolean(customApiKey);
  try {
    const headers = await buildAiRequestHeaders(customApiKey);
    hasActiveByok = headers['x-mimi-funding-mode'] === 'byok';
    const response = await fetch('/api/gemini/tts', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        text,
        voiceName: voiceName === 'Mimi' ? 'Aoede' : voiceName,
        customApiKey,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      const canFallbackLocally =
        !hasActiveByok &&
        (response.status === 401 ||
          response.status === 402 ||
          response.status === 429 ||
          response.status >= 500 ||
          err.code === 'credits_depleted');
      if (canFallbackLocally) {
        const localFallback = triggerBrowserSpeechFallback(text);
        if (localFallback) {
          console.warn('Using zero-cost browser Web Speech synthesis fallback.');
          return localFallback;
        }
      }
      throw new Error(redactGeminiSecrets(err.message || err.error || 'TTS generation failed'));
    }
    const data = await response.json();
    return data.audioDataUrl;
  } catch (err) {
    if (!hasActiveByok) {
      const localFallback = triggerBrowserSpeechFallback(text);
      if (localFallback) return localFallback;
    }
    console.error('TTS service error:', err);
    throw err;
  }
};

export const generateAmbientMusic = async (params: {
  prompt: string;
  durationType: 'clip' | 'full';
  imageBase64?: string;
}): Promise<{ audioDataUrl: string; lyrics: string; model: string }> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const headers = await buildAiRequestHeaders(customApiKey);
  const hasActiveByok = headers['x-mimi-funding-mode'] === 'byok';
  const payload = JSON.stringify({ ...params, customApiKey });
  let response = await fetch('/api/gemini/music', {
    method: 'POST',
    headers,
    body: payload,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/music', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payload,
    });
  }
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(err.error || '');
    const errCode = String(err.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      const authError = new Error('Sign in with Google to generate an optional AI soundtrack.');
      (authError as Error & { code?: string }).code = 'AUTH_REQUIRED';
      throw authError;
    }
    if (!hasActiveByok && (err.code === 'credits_depleted' || err.code === 'LYRIA_QUOTA_OR_CREDITS' || response.status === 402)) {
      throw new Error(
        errMsg ||
          'Lyria soundtrack synthesis is currently at quota. Connect a billing-enabled Gemini API key in Settings or try again shortly.'
      );
    }
    throw new Error(errMsg || 'Music generation failed');
  }
  return response.json();
};

export const sendSalonChatMessage = async (params: {
  messages: ChatMessage[];
  mode: 'fast' | 'general' | 'deep';
  useSearch?: boolean;
  useMaps?: boolean;
}): Promise<{
  reply: string;
  model: string;
  groundingSources: { title: string; uri: string }[];
}> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const response = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: JSON.stringify({ ...params, customApiKey }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(redactGeminiSecrets(err.error || 'Salon response failed'));
  }
  return response.json();
};

export interface ArchivistOracleDialogueResult {
  archivistReply: string;
  oracleReply: string;
  userInvitation: string;
  referencedMaterials: string[];
  suggestedReplies: string[];
  model: string;
}

function buildCompactSalonGuestContext(
  ctx: import('../types').ArchivistOracleContextSnapshot
): Record<string, unknown> {
  return {
    zineId: ctx.zineId,
    title: String(ctx.title || '').slice(0, 140),
    tone: String(ctx.tone || '').slice(0, 48),
    activeSectionLabel: String(ctx.activeSectionLabel || '').slice(0, 100),
    seedPrompt: String(ctx.seedPrompt || '').slice(0, 260),
    oracularMirror: String(ctx.oracularMirror || '').slice(0, 260),
    structuralConclusion: String(ctx.structuralConclusion || '').slice(0, 260),
    activePlate: ctx.activePlate
      ? {
          label: String(ctx.activePlate.label || '').slice(0, 60),
          headline: String(ctx.activePlate.headline || '').slice(0, 120),
          subhead: String(ctx.activePlate.subhead || '').slice(0, 120),
          bodyExcerpt: String(ctx.activePlate.bodyExcerpt || '').slice(0, 420),
          imagePrompt: String(ctx.activePlate.imagePrompt || '').slice(0, 200),
        }
      : undefined,
    plateInventory: Array.isArray(ctx.plateInventory)
      ? ctx.plateInventory.slice(0, 5).map((p) => ({
          label: String(p.label || '').slice(0, 48),
          headline: String(p.headline || '').slice(0, 100),
          summary: String(p.summary || '').slice(0, 160),
        }))
      : [],
    semioticTouchpoints: Array.isArray(ctx.semioticTouchpoints)
      ? ctx.semioticTouchpoints.slice(0, 4).map((tp) => ({
          category: String(tp.category || '').slice(0, 40),
          title: String(tp.title || '').slice(0, 80),
          note: String(tp.note || '').slice(0, 140),
        }))
      : [],
    materialCues: Array.isArray(ctx.materialCues)
      ? ctx.materialCues.slice(0, 6).map((m) => String(m).slice(0, 80))
      : [],
    referenceLinks: Array.isArray(ctx.referenceLinks)
      ? ctx.referenceLinks.slice(0, 4).map((r) => String(r).slice(0, 80))
      : [],
  };
}

async function callArchivistOracleEndpoint(params: {
  mode: 'dialogue' | 'synthesize';
  pageContext: import('../types').ArchivistOracleContextSnapshot;
  history: Array<{ speaker: import('../types').ArchivistOracleSpeaker; text: string }>;
  userPrompt?: string;
  addressTo?: 'both' | 'archivist' | 'oracle';
}): Promise<{ data: Record<string, any>; model: string }> {
  const customApiKey = readIsolatedGeminiByokKey();
  const authHeaders = await buildAiRequestHeaders(customApiKey);
  const hasActiveByok = authHeaders['x-mimi-funding-mode'] === 'byok';
  const isUnsignedVisitor = !hasActiveByok && !authHeaders.Authorization;

  const callGuestPreview = async () => {
    const guestResp = await fetch('/api/guest/text-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'archivist-oracle',
        mode: params.mode,
        pageContext: buildCompactSalonGuestContext(params.pageContext),
        history: (params.history || []).slice(-8).map((turn) => ({
          speaker: turn.speaker,
          text: String(turn.text || '').slice(0, 450),
        })),
        userPrompt: (params.userPrompt || '').slice(0, 500),
        addressTo: params.addressTo || 'both',
      }),
    });
    if (!guestResp.ok) {
      const err = await guestResp.json().catch(() => ({}));
      const errMsg = redactGeminiSecrets(err.error || '');
      const errCode = String(err.code || '');
      if (
        guestResp.status === 429 ||
        errCode === 'GUEST_PREVIEW_CAP_REACHED' ||
        errCode === 'GUEST_PREVIEW_RATE_LIMITED' ||
        errCode === 'GUEST_GLOBAL_CAP_REACHED'
      ) {
        throw createAuthRequiredError(
          errMsg || 'Sign in with Google for unlimited Archivist & Oracle Salon sessions.'
        );
      }
      if (isUnauthenticatedAiResponse(guestResp.status, errCode, errMsg)) {
        throw createAuthRequiredError(
          'Sign in with Google to continue your session with The Archivist & The Oracle.'
        );
      }
      throw new Error(errMsg || 'Archivist & Oracle guest preview failed');
    }
    return guestResp.json();
  };

  if (isUnsignedVisitor) {
    const payload = await callGuestPreview();
    return {
      data: payload?.data || {},
      model: String(payload?.model || 'gemini-3.1-flash-lite'),
    };
  }

  const requestBody = JSON.stringify({
    mode: params.mode,
    pageContext: params.pageContext,
    history: params.history,
    userPrompt: params.userPrompt || '',
    addressTo: params.addressTo || 'both',
    customApiKey,
  });

  let response = await fetch('/api/gemini/archivist-oracle', {
    method: 'POST',
    headers: authHeaders,
    body: requestBody,
  });

  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/archivist-oracle', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: requestBody,
    });
  }

  if (response.status === 401 && !hasActiveByok) {
    const guestPayload = await callGuestPreview();
    return {
      data: guestPayload?.data || {},
      model: String(guestPayload?.model || 'gemini-3.1-flash-lite'),
    };
  }

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(err.error || '');
    const errCode = String(err.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to continue your session with The Archivist & The Oracle.'
      );
    }
    throw new Error(
      errMsg ||
        (params.mode === 'synthesize'
          ? 'Attraction vector synthesis failed'
          : 'Archivist & Oracle dialogue failed')
    );
  }

  const payload = await response.json();
  return {
    data: payload?.data || {},
    model: String(payload?.model || 'gemini-4-hydrogen'),
  };
}

export const runArchivistOracleDialogue = async (params: {
  pageContext: import('../types').ArchivistOracleContextSnapshot;
  history: Array<{ speaker: import('../types').ArchivistOracleSpeaker; text: string }>;
  userPrompt?: string;
  addressTo?: 'both' | 'archivist' | 'oracle';
}): Promise<ArchivistOracleDialogueResult> => {
  const { data: d, model } = await callArchivistOracleEndpoint({
    mode: 'dialogue',
    pageContext: params.pageContext,
    history: params.history,
    userPrompt: params.userPrompt,
    addressTo: params.addressTo,
  });
  return {
    archivistReply: String(d.archivistReply || ''),
    oracleReply: String(d.oracleReply || ''),
    userInvitation: String(d.userInvitation || ''),
    referencedMaterials: Array.isArray(d.referencedMaterials)
      ? d.referencedMaterials.map((s: unknown) => String(s)).filter(Boolean)
      : [],
    suggestedReplies: Array.isArray(d.suggestedReplies)
      ? d.suggestedReplies.map((s: unknown) => String(s)).filter(Boolean)
      : [],
    model,
  };
};

export const synthesizeArchivistOracleVectors = async (params: {
  pageContext: import('../types').ArchivistOracleContextSnapshot;
  history: Array<{ speaker: import('../types').ArchivistOracleSpeaker; text: string }>;
}): Promise<import('../types').AttractionCuriositySynthesis> => {
  const { data: d } = await callArchivistOracleEndpoint({
    mode: 'synthesize',
    pageContext: params.pageContext,
    history: params.history,
  });
  return {
    id: `ao-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    zineId: params.pageContext.zineId,
    zineTitle: params.pageContext.title,
    generatedAt: Date.now(),
    summary: String(d.summary || ''),
    aestheticTension: String(d.aestheticTension || ''),
    uniqueContrast: String(d.uniqueContrast || ''),
    archivistAnchor: String(d.archivistAnchor || ''),
    oracleTrajectory: String(d.oracleTrajectory || ''),
    attractionVectors: Array.isArray(d.attractionVectors)
      ? d.attractionVectors.map((v: any) => ({
          label: String(v?.label || ''),
          dimension: String(v?.dimension || 'contrast'),
          intensity: Number.isFinite(Number(v?.intensity))
            ? Math.max(0, Math.min(1, Number(v.intensity)))
            : 0.5,
          evidence: String(v?.evidence || ''),
          trajectory: String(v?.trajectory || ''),
        }))
      : [],
    curiosityPoints: Array.isArray(d.curiosityPoints)
      ? d.curiosityPoints.map((c: any) => ({
          question: String(c?.question || ''),
          referencedMaterial: String(c?.referencedMaterial || ''),
          continuumSeed: String(c?.continuumSeed || ''),
        }))
      : [],
    audienceSignal: d.audienceSignal
      ? {
          culturalArchetype: String(d.audienceSignal.culturalArchetype || ''),
          consumerResonance: String(d.audienceSignal.consumerResonance || ''),
          microtrendAnchor: String(d.audienceSignal.microtrendAnchor || ''),
        }
      : undefined,
    suggestedContinuumPrompt: String(d.suggestedContinuumPrompt || ''),
    tags: Array.isArray(d.tags) ? d.tags.map((t: unknown) => String(t)).filter(Boolean) : [],
  };
};

export const generateSeasonReport = async (zines: ZineMetadata[]): Promise<SeasonReport> => {
  const customApiKey = readIsolatedGeminiByokKey();
  try {
    const response = await fetch('/api/gemini/season-report', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey),
      body: JSON.stringify({ titles: zines.map((z) => z.title), customApiKey }),
    });
    if (!response.ok) throw new Error('Season report request failed');
    return await response.json();
  } catch {
    return {
      currentVibe:
        zines.length > 0
          ? `Preliminary Study · ${zines[0].title}`
          : 'Editorial Study · Awaiting Eligible Artifacts',
      topScandal: {
        headline: 'Evidence Ledger Active in Seasonal Intelligence',
        summary:
          zines.length > 0
            ? `Grounded in ${zines.length} visible exhibition(s) without fabricated contributor claims.`
            : 'No eligible public exhibitions were loaded yet.',
        structuralRisk: 'Preliminary',
      },
      cliqueLogic:
        'Consult the Seasonal Intelligence ledger for evidence-backed synthesis and creative mandates.',
      timestamp: Date.now(),
    };
  }
};

export interface SeasonalSynthesisAgentPayload {
  scope: 'stage_public' | 'clique_collective' | 'my_current';
  observationWindow: { key: string; label: string; startMs: number; endMs: number };
  coldStartState: 'editorial_study' | 'preliminary_intelligence' | 'evidence_backed_synthesis';
  coldStartRationale: string;
  eligibleArtifactCount: number;
  distinctContributorCount: number;
  clusters: Array<{
    id: string;
    canonicalLabel: string;
    dimension: string;
    relatedTerms: string[];
    artifactIds: string[];
    contributorCount: number;
    salienceScore: number;
    saturationRisk: number;
    temporalStatus: string;
    mimiInfluencedCount: number;
  }>;
  representativeArtifacts: Array<{
    artifactId: string;
    artifactType: string;
    title: string;
    provenanceType: string;
    visibilityScope: string;
    mimiInfluenced?: boolean;
    excerpt?: string;
  }>;
  externalSources: Array<{
    id: string;
    title: string;
    publisher: string;
    canonicalUrl: string;
    publishedAt?: string;
    retrievedAt: string;
    evidenceExcerpt: string;
    evidenceSummary: string;
    verificationStatus: 'verified' | 'unverified' | 'excluded';
  }>;
  contradictions: Array<{ primary: string; counter: string; axis: string }>;
  previousEditionSummary?: {
    id: string;
    edition: string;
    activeCurrentTitle: string;
    topMotifs: string[];
    mandate: string;
  };
}

export const synthesizeSeasonalEditionWithAgent = async (
  payload: SeasonalSynthesisAgentPayload
): Promise<{
  synthesis: {
    activeCurrent: {
      title: string;
      thesis: string;
      supportingMotifs: string[];
      evidenceReferences: string[];
    };
    editorialCritique: {
      headline: string;
      summary: string;
      saturationPoint: string;
      observedGroundings: string[];
      evidenceReferences: string[];
    };
    curatorialMandate: {
      proposition: string;
      rationale: string;
      applications: {
        studio: string;
        darkroom: string;
        zineComposition: string;
        circulation: string;
        culturalAtlas: string;
      };
    };
    countercurrents: Array<{
      title: string;
      thesis: string;
      contrastAxis: string;
      evidenceReferences: string[];
    }>;
    countercurrentDisclosure?: string;
    semioticNotes: Array<{
      term: string;
      editorialNote: string;
      supportingArtifactIds: string[];
    }>;
    culturalLineage: Array<{
      referenceTitle: string;
      movementOrContext: string;
      relationshipType: 'verified_historical' | 'speculative_comparison';
      explanation: string;
      externalSourceId?: string;
      sourceUrl?: string;
      publishedAt?: string;
      supportingArtifactIds: string[];
    }>;
  };
  modelVersion: string;
  telemetry: {
    origin: 'live_gemini';
    latencyMs?: number;
    estimatedTokens?: number;
    validationStrippedIds?: number;
  };
}> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const response = await fetch('/api/gemini/seasonal-synthesis', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: JSON.stringify({ ...payload, customApiKey }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(redactGeminiSecrets(err.error || 'Seasonal synthesis generation failed.'));
  }
  return await response.json();
};

export const ingestVerifiedSeasonalResearch = async (params: {
  query?: string;
  focusTerms?: string[];
  domainContext?: string;
}): Promise<{
  sources: Array<{
    id: string;
    title: string;
    publisher: string;
    canonicalUrl: string;
    publishedAt?: string;
    retrievedAt: string;
    evidenceExcerpt: string;
    evidenceSummary: string;
    associatedSignalIds: string[];
    verificationStatus: 'verified';
    domainCategory?: string;
  }>;
  summaryNote: string;
  retrievedAt: string;
}> => {
  const customApiKey = readIsolatedGeminiByokKey();
  const response = await fetch('/api/gemini/seasonal-research', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: JSON.stringify({ ...params, customApiKey }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(redactGeminiSecrets(err.error || 'Verified cultural research ingestion failed.'));
  }
  return await response.json();
};


export const fetchObsidianOmen = async (params: {
  titles: string[];
  inspirations?: string;
  palette?: string[];
}): Promise<{ omen: string; dissonance: number; manifestationUrl: string | null }> => {
  const customApiKey = readIsolatedGeminiByokKey();
  try {
    const response = await fetch('/api/gemini/omen', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey),
      body: JSON.stringify({ ...params, customApiKey }),
    });
    if (!response.ok) throw new Error('Omen request failed');
    return await response.json();
  } catch {
    return {
      omen: 'Silence is the only architecture that never requires renovation.',
      dissonance: 34,
      manifestationUrl: createEditorialSvgDataUri(
        'Obsidian Omen',
        '34% Phase Dissonance',
        '#161412',
        '#F5F5F4',
        '#D6CEBE'
      ),
    };
  }
};

export const analyzePocketTaste = async (items: PocketItem[]): Promise<string> => {
  const customApiKey = readIsolatedGeminiByokKey();
  try {
    const response = await fetch('/api/gemini/taste-manifesto', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey),
      body: JSON.stringify({ items, customApiKey }),
    });
    if (!response.ok) throw new Error('Taste analysis failed');
    const data = await response.json();
    return data.manifesto;
  } catch {
    return 'The subject gravitates toward architectural quietude, warm travertine surfaces, and unhurried typographic margins. Primary archetype detected: The Silent Archivist.';
  }
};

async function requestEditorial<T>(route: string, body: unknown): Promise<T> {
  const startedAt = Date.now();
  const customApiKey = readIsolatedGeminiByokKey();
  const payloadObj =
    body && typeof body === 'object' && !Array.isArray(body)
      ? { ...(body as Record<string, unknown>), customApiKey }
      : body;
  const payloadString = JSON.stringify(payloadObj);
  let response = await fetch(`/api/gemini/${route}`, {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: payloadString,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch(`/api/gemini/${route}`, {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payloadString,
    });
  }
  const latencyMs = Math.max(8, Date.now() - startedAt);
  const ownerId =
    (body && typeof body === 'object' && ('ownerId' in body || 'userId' in body)
      ? String((body as any).ownerId || (body as any).userId || 'ghost_user')
      : 'ghost_user');
  recordSovereignApiInvocation({
    userId: ownerId,
    endpoint: `/api/gemini/${route}`,
    latencyMs,
    status: response.ok ? 'ok' : 'fallback',
  });
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const errMsg = redactGeminiSecrets(errBody?.error || '');
    const errCode = String(errBody?.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to use AI analysis and synthesis (your session token is missing or expired).'
      );
    }
    throw new Error(errMsg || `${route} returned ${response.status}`);
  }
  return response.json();
}

export const extractTaskIntelligence = async (
  prompt: string, tone: ToneTag,
): Promise<TaskIntelligenceItem[]> => {
  const data = await requestEditorial<{ tasks: Omit<TaskIntelligenceItem, 'completed'>[] }>(
    'task-intelligence', { text: prompt, tone },
  );
  return (data.tasks || []).map(task => ({ ...task, completed: false }));
};

export interface QuickNoteMirrorReading {
  id: string;
  echoedNote: string;
  title: string;
  reflection: string;
  subtextTension: {
    poleA: string;
    poleB: string;
  };
  materialResonance: string;
  counterQuestion: string;
  alignment: 'Convergent' | 'Counterpoint' | 'Liminal' | 'Untethered';
  createdAt: number;
  model?: string;
}

export const generateQuickNoteMirrorReading = async (params: {
  droppedNote: string;
  personalizationEnabled?: boolean;
  approvedSummary?: string;
  astrologyContext?: string;
}): Promise<QuickNoteMirrorReading> => {
  const cleanNote = params.droppedNote.trim();
  if (!cleanNote) {
    throw new Error('Drop a sentence or short note before casting into the mirror.');
  }
  return requestEditorial<QuickNoteMirrorReading>('mirror-reading', {
    mode: 'quick-note',
    droppedNote: cleanNote,
    personalizationEnabled: params.personalizationEnabled ?? true,
    approvedSummary: params.approvedSummary || '',
    astrologyContext: params.astrologyContext || '',
  });
};

export const generateContemplativeMirrorReading = async (params: {
  ownerId: string;
  personalizationEnabled: boolean;
  approvedSummary?: string;
  recentTitles: string[];
  astrologyContext?: string;
}): Promise<MirrorReading> => {
  const base = buildDefaultMirrorReading(params.ownerId, params.personalizationEnabled);
  type ReadingResponse = Omit<Partial<MirrorReading>, 'recurringCreativeTension'> & {
    recurringCreativeTension?: { poleA?: string; poleB?: string; poles?: string[]; description: string; attributedTo: string };
  };
  const data = await requestEditorial<ReadingResponse>('mirror-reading', {
    ...params,
    mode: 'daily',
  });
  const tension = data.recurringCreativeTension;
  return {
    ...base,
    ...data,
    id: `mirror_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    source: 'live',
    recurringCreativeTension: tension
      ? {
          ...tension,
          poles:
            tension.poles ||
            [tension.poleA, tension.poleB].filter((pole): pole is string => Boolean(pole)),
        }
      : base.recurringCreativeTension,
  };
};

export const performSonicDecoupling = async (
  audioFile: MediaFile | null,
): Promise<SonicDecouplingResult> => {
  if (!audioFile) throw new Error('Attach audio or video before running sonic decoupling.');
  const data = await requestEditorial<Pick<SonicDecouplingResult, 'transcript' | 'tacticalManual'>>(
    'sonic-decouple', { data: audioFile.data, mimeType: audioFile.mimeType, mediaType: audioFile.type, sourceName: audioFile.name },
  );
  return { ...data, sourceName: audioFile.name || 'Uploaded media', timestamp: Date.now() };
};

export const performDarkroomImageReading = async (
  imageFile: MediaFile | null, prompt?: string,
): Promise<ImageReadingReport> => {
  if (!imageFile) throw new Error('Attach an image before running a Darkroom reading.');
  return requestEditorial<ImageReadingReport>('darkroom-read', {
    data: imageFile.data, mimeType: imageFile.mimeType, prompt,
  });
};

export interface DarkroomArtDirectionAnalysisResult {
  artDirectionSummary: string;
  compositionDirection: string;
  materialsAndTexture: string;
  lightingDirection: string;
  cameraAndFraming?: string;
  moodAndAtmosphere?: string;
  suggestedPalette?: string[];
  fallback?: boolean;
  fallbackReason?: string;
}

export const analyzeDarkroomArtDirection = async (params: {
  imageUrl?: string | null;
  imageName?: string;
  brief?: string;
}): Promise<DarkroomArtDirectionAnalysisResult> => {
  let dataPayload: string | undefined;
  let mimeType = 'image/png';
  const rawUrl = (params.imageUrl || '').trim();
  if (rawUrl) {
    if (rawUrl.startsWith('data:') || rawUrl.startsWith('/assets/')) {
      dataPayload = rawUrl;
      const mimeMatch = /^data:([^;]+);/.exec(rawUrl);
      if (mimeMatch) mimeType = mimeMatch[1];
    } else {
      try {
        dataPayload = await imageUrlToBase64(rawUrl);
      } catch {
        dataPayload = undefined;
      }
    }
  }

  const promptText = [
    'Analyze the Art Direction, Composition & Framing, Materials & Surface Tactility, and Lighting Direction.',
    params.brief?.trim() ? `Curatorial / Art Direction Brief: ${params.brief.trim()}` : '',
    'Provide concrete editorial art-director guidance covering framing geometry, tactile materials/surfaces, light source direction/quality, and atmospheric register.',
  ]
    .filter(Boolean)
    .join('\n');

  // If this is a text-only brief (no image attached) and the user is signed out,
  // route seamlessly through the strictly text-only /api/guest/text-preview endpoint.
  if (!dataPayload && params.brief?.trim()) {
    const customApiKey = readIsolatedGeminiByokKey();
    const authHeaders = await buildAiRequestHeaders(customApiKey);
    const hasActiveByok = authHeaders['x-mimi-funding-mode'] === 'byok';
    if (!hasActiveByok && !authHeaders.Authorization) {
      const guestResp = await fetch('/api/guest/text-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'darkroom-brief',
          brief: params.brief.trim().slice(0, 1200),
        }),
      });
      if (guestResp.ok) {
        const parsed = await guestResp.json();
        return {
          artDirectionSummary:
            String(parsed.artDirectionSummary || '').trim() ||
            params.brief.trim() ||
            'Disciplined gallery-monograph editorial art direction.',
          compositionDirection:
            String(parsed.compositionDirection || '').trim() ||
            'Measured editorial framing with poised negative space and clear spatial hierarchy.',
          materialsAndTexture:
            String(parsed.materialsAndTexture || '').trim() ||
            'Fine archival grain, matte architectural surfaces, and authentic tactile fabric weave.',
          lightingDirection:
            String(parsed.lightingDirection || '').trim() ||
            'Directional diffused key lighting with soft highlight roll-off and open shadow detail.',
          cameraAndFraming: String(parsed.cameraAndFraming || '').trim() || undefined,
          moodAndAtmosphere: String(parsed.moodAndAtmosphere || '').trim() || undefined,
          suggestedPalette: Array.isArray(parsed.suggestedPalette)
            ? parsed.suggestedPalette.map((c: unknown) => String(c)).filter(Boolean)
            : undefined,
        };
      }
      const err = await guestResp.json().catch(() => ({}));
      const errMsg = redactGeminiSecrets(err?.error || '');
      throw createAuthRequiredError(
        errMsg || 'Sign in with Google to run AI Darkroom art-direction analysis.'
      );
    }
  }

  const report = await requestEditorial<ImageReadingReport & { fallback?: boolean; fallbackReason?: string }>(
    'darkroom-read',
    {
      ...(dataPayload ? { data: dataPayload, mimeType } : {}),
      prompt: promptText,
    }
  );

  const facts = report.observedVisualFacts;
  const obs = report.extractedAesthetic?.observed;
  const inf = report.extractedAesthetic?.inferred;

  const artDirectionSummary =
    report.extractedAesthetic?.editorialCommentary ||
    report.interpretiveHypotheses?.curatorialTension ||
    facts?.subjectMatter ||
    params.brief?.trim() ||
    'Disciplined gallery-monograph editorial art direction.';

  const compositionDirection =
    obs?.composition ||
    facts?.compositionAndFraming ||
    'Measured editorial framing with poised negative space and clear spatial hierarchy.';

  const materialsAndTexture =
    [
      facts?.textureAndMedium,
      Array.isArray(obs?.texture) && obs.texture.length > 0 ? obs.texture.join(', ') : '',
    ]
      .filter(Boolean)
      .join(' · ') ||
    'Fine archival grain, matte architectural surfaces, and authentic tactile fabric weave.';

  const lightingDirection =
    obs?.lighting ||
    facts?.lightingAndContrast ||
    'Directional diffused key lighting with soft highlight roll-off and open shadow detail.';

  const moodAndAtmosphere =
    Array.isArray(inf?.atmosphere) && inf.atmosphere.length > 0
      ? inf.atmosphere.join(' · ')
      : report.interpretiveHypotheses?.symbolicReading || undefined;

  const suggestedPalette =
    Array.isArray(obs?.palette) && obs.palette.length > 0
      ? obs.palette
      : Array.isArray(facts?.dominantColors) && facts.dominantColors.length > 0
        ? facts.dominantColors
        : undefined;

  return {
    artDirectionSummary,
    compositionDirection,
    materialsAndTexture,
    lightingDirection,
    cameraAndFraming: facts?.compositionAndFraming || undefined,
    moodAndAtmosphere,
    suggestedPalette,
    fallback: (report as any).fallback,
    fallbackReason: (report as any).fallbackReason,
  };
};

export const extractAestheticFromImage = async (
  imageFile: MediaFile | null,
  customPrompt?: string
): Promise<ExtractedAesthetic> => {
  if (!imageFile) throw new Error('Attach an image before extracting aesthetic characteristics.');
  let payloadData = imageFile.data || '';
  if (!payloadData && imageFile.url) {
    if (imageFile.url.startsWith('data:') || imageFile.url.startsWith('/assets/')) {
      payloadData = imageFile.url;
    } else {
      try {
        payloadData = await imageUrlToBase64(imageFile.url);
      } catch {
        payloadData = imageFile.url;
      }
    }
  }
  try {
    const report = await performDarkroomImageReading(
      { ...imageFile, data: payloadData },
      customPrompt
    );
    if (report.extractedAesthetic) {
      const ext: ExtractedAesthetic = {
        ...report.extractedAesthetic,
        sourceAssetId: imageFile.name || `asset_${Date.now()}`,
        sourceImageUrl: imageFile.url,
      };
      const cal = calibrationFromExtractedAesthetic(ext);
      const commentary =
        ext.editorialCommentary ||
        (ext.inferred?.stylisticHypotheses?.length
          ? `${ext.observed?.lighting || 'Diffused directional lighting'}. ${ext.inferred.stylisticHypotheses.join(' ')}`
          : 'Restrained editorial grading preserving subject identity while unifying palette, shadow depth, and surface grain.');
      const spec = compileTreatmentSpecFromCalibration({
        title: ext.editableRecipe?.suggestedName || 'Extracted Treatment',
        editorialCommentary: commentary,
        calibration: cal,
        positiveInstructions:
          ext.machineEditSpec?.positiveInstructions || ext.editableRecipe?.generativeDirective,
        preservationConstraints:
          ext.machineEditSpec?.preservationConstraints || ext.editableRecipe?.preservationRules,
        negativeConstraints:
          ext.machineEditSpec?.negativeConstraints ||
          (ext.editableRecipe?.negativeDirective ? [ext.editableRecipe.negativeDirective] : undefined),
      });
      return {
        ...ext,
        editorialCommentary: commentary,
        calibration: cal,
        machineEditSpec: spec,
      };
    }
  } catch {
    // Soft fallback on network failure
  }

  const fallbackCal = normalizeTreatmentCalibration({
    grain: 42,
    contrast: 48,
    brightness: 52,
    saturation: 30,
    temperature: 36,
    highlightSoftness: 72,
    hsl: {
      hueShift: -6,
      saturationShift: 34,
      luminanceShift: 48,
      shadowDepth: 58,
      highlightRollOff: 74,
      shadowTint: 'cold blue charcoal',
      highlightTint: 'pale silver mist',
    },
  });
  const fallbackCommentary =
    'Diffused, low-key illumination cools shadows toward blue-charcoal slate while keeping highlights velvety and restrained. Fine 35mm silver-halide grain unifies midtones under muted chromatic saturation for cohesive editorial storytelling.';
  const fallbackSpec = compileTreatmentSpecFromCalibration({
    title: 'Vapor Monolith',
    editorialCommentary: fallbackCommentary,
    calibration: fallbackCal,
    positiveInstructions:
      'Apply cold diffused low-key silver-halide grading, muted chromatic saturation, soft highlight roll-off, and fine 35mm emulsion grain.',
    preservationConstraints: [
      'Preserve the target subject, likeness, pose, and composition boundaries',
      'Never duplicate literal figures, garments, or scenery from the inspiration reference',
    ],
    negativeConstraints: [
      'Warm neon saturation',
      'Harsh clipped highlights',
      'Plastic HDR oversharpening',
    ],
  });

  return {
    sourceAssetId: imageFile.name || `asset_${Date.now()}`,
    sourceImageUrl: imageFile.url,
    editorialCommentary: fallbackCommentary,
    calibration: fallbackCal,
    machineEditSpec: fallbackSpec,
    observed: {
      palette: ['#0B1317', '#1E323B', '#7A9A9E', '#EAF5F8'],
      contrast: 48,
      grain: 42,
      exposureBias: 4,
      colorTemperature: -28,
      composition: 'Transferable visual balance and quiet margin weight',
      lighting: 'Cold diffused low-key backlighting with restrained highlight roll-off',
      texture: ['Silver-halide fine grain', 'Velvety matte tonal curve'],
    },
    inferred: {
      atmosphere: ['Quiet, cinematic, archival', 'Cold spectral diffusion'],
      aestheticLineage: ['Helmut Newton tonal contrast', 'Nordic noir cinema', 'Monolith minimalism'],
      stylisticHypotheses: [
        'Low-key exposure with cool shadows unifies diverse subjects under a single archival mood',
        'Restrained highlight roll-off prevents harsh digital clipping across plates',
      ],
    },
    editableRecipe: {
      photographicOperations: [
        { type: 'grain', value: 42, label: 'Fine silver-halide grain' },
        { type: 'contrast', value: 48, label: 'Balanced soft contrast' },
        { type: 'highlightSoftness', value: 72, label: 'Highlight roll-off' },
      ],
      generativeDirective: fallbackSpec.positiveInstructions,
      negativeDirective: fallbackSpec.negativeConstraints.join('; '),
      preservationRules: fallbackSpec.preservationConstraints,
      suggestedName: 'Vapor Monolith',
      suggestedMode: 'hybrid',
    },
  };
};

export const imageUrlToBase64 = async (url: string): Promise<string> => {
  if (!url) throw new Error('Empty image URL');
  if (url.startsWith('data:')) return url;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Unable to read image asset (${response.status})`);
  }
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed converting image blob to base64'));
    reader.readAsDataURL(blob);
  });
};

export const editImageWithTreatmentSpec = async (params: {
  imageUrl: string;
  treatment: TreatmentRecipe;
  intensity?: number;
  customAdjustment?: string;
  aspectRatio?: AspectRatio;
  preferredModel?: 'gemini-nano-banana-2.1' | 'gemini-3.1-flash-lite-image';
}): Promise<{
  imageUrl: string;
  model: string;
  latencyMs: number;
  resolvedSpec: TreatmentMachineSpec;
}> => {
  const cal =
    params.treatment.calibration ||
    normalizeTreatmentCalibration(params.treatment.parameters);
  const compiledSpec = compileTreatmentSpecFromCalibration({
    title: params.treatment.name,
    editorialCommentary:
      params.treatment.editorialCommentary || params.treatment.description,
    calibration: cal,
    positiveInstructions:
      params.treatment.machineEditSpec?.positiveInstructions ||
      params.treatment.generativePrompt ||
      params.treatment.modelTransformPrompt,
    preservationConstraints: params.treatment.machineEditSpec?.preservationConstraints,
    negativeConstraints: params.treatment.machineEditSpec?.negativeConstraints,
    intensity: params.intensity ?? 80,
    targetModel: params.preferredModel || params.treatment.machineEditSpec?.targetModel,
  });

  const promptText = params.customAdjustment?.trim()
    ? `${compiledSpec.compiledPrompt}\nAdditional Plate Direction: ${params.customAdjustment.trim()}`
    : compiledSpec.compiledPrompt;

  // Allow server to read /assets/... directly, otherwise convert blob/remote url to data URI
  let base64Input = params.imageUrl;
  if (!base64Input.startsWith('data:') && !base64Input.startsWith('/assets/')) {
    base64Input = await imageUrlToBase64(base64Input);
  }

  const customApiKey = readIsolatedGeminiByokKey();
  const payloadString = JSON.stringify({
    base64Image: base64Input,
    prompt: promptText,
    aspectRatio: params.aspectRatio,
    preferredModel: compiledSpec.targetModel,
    customApiKey,
  });

  let response = await fetch('/api/gemini/edit-image', {
    method: 'POST',
    headers: await buildAiRequestHeaders(customApiKey),
    body: payloadString,
  });
  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/gemini/edit-image', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
      body: payloadString,
    });
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.imageUrl) {
    const errMsg = redactGeminiSecrets(payload?.error || '');
    const errCode = String(payload?.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      throw createAuthRequiredError(
        'Sign in with Google to apply Darkroom AI treatments (your session token is missing or expired).'
      );
    }
    throw new Error(
      errMsg || `Nano Banana edit pass failed (${response.status})`
    );
  }

  return {
    imageUrl: payload.imageUrl,
    model: payload.model || compiledSpec.targetModel || 'gemini-nano-banana-2.1',
    latencyMs: Number(payload.latencyMs) || 0,
    resolvedSpec: compiledSpec,
  };
};

export const generateAndTreatZineImage = async (params: {
  prompt: string;
  aspectRatio: AspectRatio;
  size: ImageSize;
  studioQuality?: boolean;
  treatment?: TreatmentRecipe | null;
  intensity?: number;
  executionMode?: TreatmentExecutionMode;
}): Promise<{
  imageUrl: string;
  baseImageUrl: string;
  treatedApplied: boolean;
  model?: string;
  latencyMs?: number;
  treatmentError?: string;
  resolvedSpec?: TreatmentMachineSpec | null;
}> => {
  const { prompt, aspectRatio, size, studioQuality = false, treatment, intensity = 80 } = params;
  const mode: TreatmentExecutionMode =
    params.executionMode || treatment?.generationBehavior || 'generate_then_treat';

  if (!treatment) {
    const generated = await generateZineImage(prompt, aspectRatio, size, studioQuality);
    return {
      imageUrl: generated,
      baseImageUrl: generated,
      treatedApplied: false,
      resolvedSpec: null,
    };
  }

  const cal = treatment.calibration || normalizeTreatmentCalibration(treatment.parameters);
  const resolvedSpec = compileTreatmentSpecFromCalibration({
    title: treatment.name,
    editorialCommentary: treatment.editorialCommentary || treatment.description,
    calibration: cal,
    positiveInstructions:
      treatment.machineEditSpec?.positiveInstructions ||
      treatment.generativePrompt ||
      treatment.modelTransformPrompt,
    preservationConstraints: treatment.machineEditSpec?.preservationConstraints,
    negativeConstraints: treatment.machineEditSpec?.negativeConstraints,
    intensity,
    targetModel: treatment.machineEditSpec?.targetModel,
  });

  if (mode === 'art_direction') {
    const directedPrompt = `${prompt}\n\n[ART DIRECTION TREATMENT: "${treatment.name}" (${intensity}%)]\n${resolvedSpec.positiveInstructions}\nTone & Grain Targets: Grain ${cal.grain}/100, Contrast ${cal.contrast}/100, Brightness ${cal.brightness}/100, Saturation ${cal.saturation}/100, Temperature ${cal.temperature}/100, Highlight Softness ${cal.highlightSoftness}/100.`;
    const generated = await generateZineImage(directedPrompt, aspectRatio, size, studioQuality);
    return {
      imageUrl: generated,
      baseImageUrl: generated,
      treatedApplied: true,
      model: 'art-direction-prompt-guided',
      resolvedSpec,
    };
  }

  // Preferred default: Generate base composition first, then run Nano Banana treatment pass
  const baseImageUrl = await generateZineImage(prompt, aspectRatio, size, studioQuality);
  try {
    const edited = await editImageWithTreatmentSpec({
      imageUrl: baseImageUrl,
      treatment,
      intensity,
      aspectRatio,
    });
    return {
      imageUrl: edited.imageUrl,
      baseImageUrl,
      treatedApplied: true,
      model: edited.model,
      latencyMs: edited.latencyMs,
      resolvedSpec: edited.resolvedSpec,
    };
  } catch (err: any) {
    return {
      imageUrl: baseImageUrl,
      baseImageUrl,
      treatedApplied: false,
      treatmentError: err?.message || 'Nano Banana treatment pass failed; base plate preserved.',
      resolvedSpec,
    };
  }
};

export const analyzeTreatmentBatchCoherence = async (params: {
  treatmentTitle: string;
  treatmentSpec: string;
  items: Array<{
    id: string;
    name: string;
    imageUrl?: string;
    status: 'queued' | 'processing' | 'completed' | 'failed';
    model?: string;
    latencyMs?: number;
    error?: string;
  }>;
}): Promise<BatchCoherenceReport> => {
  const completedWithImg = params.items.filter(
    (i) => i.status === 'completed' && Boolean(i.imageUrl)
  );
  if (completedWithImg.length > 0) {
    const customApiKey = readIsolatedGeminiByokKey();
    try {
      const payloadString = JSON.stringify({
        treatmentTitle: params.treatmentTitle,
        treatmentSpec: params.treatmentSpec,
        items: completedWithImg.map((i) => ({
          id: i.id,
          name: i.name,
          imageUrl: i.imageUrl,
        })),
        customApiKey,
      });
      let response = await fetch('/api/gemini/treatment-coherence', {
        method: 'POST',
        headers: await buildAiRequestHeaders(customApiKey),
        body: payloadString,
      });
      if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
        response = await fetch('/api/gemini/treatment-coherence', {
          method: 'POST',
          headers: await buildAiRequestHeaders(customApiKey, { forceRefreshAuth: true }),
          body: payloadString,
        });
      }
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallback to deterministic contact sheet audit
    }
  }
  return assessTreatmentBatchCoherence(params.items, params.treatmentTitle);
};

export const discoverWithScry = async (params: {
  ownerId: string;
  query: string;
  mode: ScryDiscoveryMode;
  approvedContext?: string;
}): Promise<{
  findings: ResearchFinding[];
  directives: VisualDirective[];
  directAnswer: string;
  keyTakeaways: string[];
  groundedSources: { title: string; uri: string }[];
  resultOrigin: 'live_grounded' | 'live_model' | 'local_fallback';
}> => {
  try {
    const customApiKey = readIsolatedGeminiByokKey();
    const authHeaders = await buildAiRequestHeaders(customApiKey);
    const hasActiveByok = authHeaders['x-mimi-funding-mode'] === 'byok';
    const isUnsignedVisitor = !hasActiveByok && !authHeaders.Authorization;

    let data: {
      directAnswer?: string;
      keyTakeaways?: string[];
      findings: Omit<ResearchFinding, 'id' | 'createdAt' | 'mode' | 'query'>[];
      directives: VisualDirective[];
      groundedSources?: { title: string; uri: string }[];
      resultOrigin?: 'live_grounded' | 'live_model' | 'local_fallback';
    };

    if (isUnsignedVisitor) {
      const guestResp = await fetch('/api/guest/text-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'scry',
          query: String(params.query || '').trim().slice(0, 320),
          mode: params.mode,
        }),
      });
      if (!guestResp.ok) {
        throw new Error(`Guest Scry preview returned ${guestResp.status}`);
      }
      data = await guestResp.json();
    } else {
      try {
        data = await requestEditorial<typeof data>('scry-discover', params);
      } catch (authErr) {
        if (!hasActiveByok && !(await canRetryWithFreshFirebaseToken())) {
          const guestResp = await fetch('/api/guest/text-preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              kind: 'scry',
              query: String(params.query || '').trim().slice(0, 320),
              mode: params.mode,
            }),
          });
          if (!guestResp.ok) throw authErr;
          data = await guestResp.json();
        } else {
          throw authErr;
        }
      }
    }
    const now = Date.now();
    const rawFindings = data.findings || [];
    if (rawFindings.length === 0) {
      const localBundle = synthesizeDialecticalScryBundle({
        ownerId: params.ownerId,
        query: params.query,
        mode: params.mode,
        searchTarget: 'web',
      });
      return {
        findings: localBundle.findings,
        directives: localBundle.directives,
        directAnswer: localBundle.directAnswer || localBundle.synthesisSummary,
        keyTakeaways: localBundle.keyTakeaways || [],
        groundedSources: [],
        resultOrigin: 'local_fallback',
      };
    }
    const mappedFindings: ResearchFinding[] = rawFindings.map((finding, i) => ({
      ...finding,
      id: `scry_${now}_${i}`,
      ownerId: params.ownerId,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'ai_inferred',
      approvalState: 'proposed',
      visibility: 'private',
      mode: params.mode,
      query: params.query,
      creatorOrEra: finding.creatorOrEra || `${params.mode} · Archival Provenance`,
      category: finding.category || 'Cultural Lineage',
      relevanceSummary:
        finding.relevanceSummary ||
        finding.whyItConnects ||
        `Addresses “${params.query}” in ${params.mode} mode.`,
      whyItConnects:
        finding.whyItConnects ||
        `Connects to “${params.query}” via ${params.mode}.`,
      sourceTitle: finding.sourceTitle || 'Verified Cultural Index',
      sourceUri:
        finding.sourceUri ||
        `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(
          finding.title || params.query
        )}`,
      visualPreviewUrl:
        finding.visualPreviewUrl ||
        createScryFindingSvgPlate({
          title: finding.title || params.query,
          creatorOrEra: finding.creatorOrEra || params.mode,
          category: finding.category || 'Archival Study',
          mode: params.mode,
          query: params.query,
          index: i,
        }),
      proposedNodeLabel:
        finding.proposedNodeLabel || (finding.title || params.query).slice(0, 26),
      proposedRelation: finding.proposedRelation || 'Lineage Precursor',
      sourceChamber: 'Web Archives',
      grounded: Boolean(finding.grounded),
    }));
    const groundedSources = Array.isArray(data.groundedSources) ? data.groundedSources : [];
    const resultOrigin =
      data.resultOrigin || (groundedSources.length > 0 ? 'live_grounded' : 'live_model');
    return {
      findings: mappedFindings,
      directives: data.directives || [],
      directAnswer:
        data.directAnswer ||
        `Surfaced ${mappedFindings.length} reference${mappedFindings.length === 1 ? '' : 's'} for “${params.query}” (${params.mode}).`,
      keyTakeaways:
        Array.isArray(data.keyTakeaways) && data.keyTakeaways.length > 0
          ? data.keyTakeaways
          : mappedFindings
              .slice(0, 3)
              .map((f) => `${f.title}: ${f.relevanceSummary || f.whyItConnects}`),
      groundedSources,
      resultOrigin,
    };
  } catch {
    const localBundle = synthesizeDialecticalScryBundle({
      ownerId: params.ownerId,
      query: params.query,
      mode: params.mode,
      searchTarget: 'web',
    });
    return {
      findings: localBundle.findings,
      directives: localBundle.directives,
      directAnswer: localBundle.directAnswer || localBundle.synthesisSummary,
      keyTakeaways: localBundle.keyTakeaways || [],
      groundedSources: [],
      resultOrigin: 'local_fallback',
    };
  }
};

export const generateClinicalAudit = async (
  items: PocketItem[],
  scope?: RefractionScope,
  options?: {
    analyticalLens?: RefractionAnalyticalLens;
    curatorFocusPrompt?: string;
    curatorAnnotation?: string;
  }
): Promise<ClinicalAuditReport> => {
  const fallback = generateDynamicRefractionAudit(items, scope, options);
  try {
    const data = await requestEditorial<Partial<ClinicalAuditReport>>('clinical-audit', {
      items,
      scope,
      analyticalLens: options?.analyticalLens || 'comprehensive',
      curatorFocusPrompt: options?.curatorFocusPrompt || '',
    });
    return {
      ...fallback,
      ...data,
      analyticalLens: options?.analyticalLens || fallback.analyticalLens || 'comprehensive',
      curatorFocusPrompt: options?.curatorFocusPrompt || fallback.curatorFocusPrompt,
      curatorAnnotation: options?.curatorAnnotation || fallback.curatorAnnotation,
      sourceItemIds: items.map((item) => item.id),
    };
  } catch {
    return fallback;
  }
};

const EMBEDDING_CACHE_KEY = 'mimi_semantic_embeddings_cache_v2';

interface CachedNeuralEmbeddingEntry {
  values: number[];
  model: string;
  source: 'gemini_neural';
  updatedAt: number;
}

export const hydrateNeuralEmbeddingsCache = (
  entries: PersistedSemanticEmbedding[]
): Record<string, number[]> => {
  let neuralCache: Record<string, CachedNeuralEmbeddingEntry> = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(EMBEDDING_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const [k, entry] of Object.entries(parsed as Record<string, any>)) {
            if (
              entry &&
              entry.source === 'gemini_neural' &&
              Array.isArray(entry.values) &&
              entry.values.length === 64
            ) {
              neuralCache[k] = entry as CachedNeuralEmbeddingEntry;
            }
          }
        }
      }
    }
  } catch {}

  let changed = false;
  for (const item of entries || []) {
    if (
      !item ||
      item.source !== 'gemini_neural' ||
      !item.normalizedText ||
      !Array.isArray(item.values) ||
      item.values.length !== 64
    ) {
      continue;
    }
    const key = item.normalizedText.trim().toLowerCase();
    const existing = neuralCache[key];
    if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
      neuralCache[key] = {
        values: item.values,
        model: item.model || 'gemini-embedding-2',
        source: 'gemini_neural',
        updatedAt: item.updatedAt || Date.now(),
      };
      changed = true;
    }
  }

  if (changed) {
    try {
      if (typeof localStorage !== 'undefined') {
        const keys = Object.keys(neuralCache);
        if (keys.length > 140) {
          const trimmed: Record<string, CachedNeuralEmbeddingEntry> = {};
          for (const k of keys.slice(-120)) trimmed[k] = neuralCache[k];
          neuralCache = trimmed;
        }
        localStorage.setItem(EMBEDDING_CACHE_KEY, JSON.stringify(neuralCache));
      }
    } catch {}
  }

  const out: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(neuralCache)) {
    out[k] = v.values;
  }
  return out;
};

export const generateSemanticEmbeddings = async (
  texts: string[],
  options?: {
    ownerId?: string;
    artifactType?: SemanticEmbeddingArtifactType;
    artifactId?: string;
  }
): Promise<{
  vectors: Record<string, number[]>;
  fromServer: boolean;
  source: 'gemini_neural' | 'deterministic_local';
  model: string;
  neuralCount: number;
}> => {
  const cleanTexts = Array.from(
    new Set(texts.map((t) => (t || '').trim()).filter(Boolean))
  ).slice(0, 24);

  let neuralCache: Record<string, CachedNeuralEmbeddingEntry> = {};
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(EMBEDDING_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          for (const [k, entry] of Object.entries(parsed as Record<string, any>)) {
            if (
              entry &&
              entry.source === 'gemini_neural' &&
              Array.isArray(entry.values) &&
              entry.values.length > 0
            ) {
              neuralCache[k] = entry as CachedNeuralEmbeddingEntry;
            }
          }
        }
      }
    }
  } catch {}

  const extractCachedVectors = (
    cacheObj: Record<string, CachedNeuralEmbeddingEntry>
  ): Record<string, number[]> => {
    const out: Record<string, number[]> = {};
    for (const [k, v] of Object.entries(cacheObj)) {
      out[k] = v.values;
    }
    return out;
  };

  const missing = cleanTexts.filter((t) => !neuralCache[t.toLowerCase()]);
  if (missing.length === 0) {
    const cachedVectors = extractCachedVectors(neuralCache);
    const hitCount = cleanTexts.filter((t) => Boolean(neuralCache[t.toLowerCase()])).length;
    return {
      vectors: cachedVectors,
      fromServer: hitCount > 0,
      source: hitCount > 0 ? 'gemini_neural' : 'deterministic_local',
      model: hitCount > 0 ? 'gemini-embedding-2' : 'deterministic-local-64d',
      neuralCount: hitCount,
    };
  }

  try {
    const data = await requestEditorial<{
      embeddings: { text: string; values: number[]; source?: 'gemini_neural' | 'deterministic_local' }[];
      model?: string;
      source?: 'gemini_neural' | 'deterministic_local';
      fallback?: boolean;
    }>('embeddings', { texts: missing });

    const serverUsedFallback =
      Boolean(data?.fallback) || data?.source === 'deterministic_local';
    let newlyCachedNeural = 0;
    const newlyVerifiedForCloud: Array<{
      text: string;
      values: number[];
      source: 'gemini_neural';
      model: string;
      artifactType?: SemanticEmbeddingArtifactType;
      artifactId?: string;
    }> = [];

    for (const item of data?.embeddings || []) {
      const isNeuralItem =
        !serverUsedFallback &&
        item.source !== 'deterministic_local' &&
        Boolean(item.text) &&
        Array.isArray(item.values) &&
        item.values.length > 0;
      if (!isNeuralItem) continue;

      // Fold/pool to 64 dimensions for compact local storage & fast cosine math
      const targetDim = 64;
      const out = new Array(targetDim).fill(0);
      const counts = new Array(targetDim).fill(0);
      for (let i = 0; i < item.values.length; i++) {
        const slot = i % targetDim;
        out[slot] += Number(item.values[i]) || 0;
        counts[slot] += 1;
      }
      let sumSq = 0;
      for (let j = 0; j < targetDim; j++) {
        if (counts[j] > 0) out[j] /= counts[j];
        sumSq += out[j] * out[j];
      }
      const mag = Math.sqrt(sumSq) || 1;
      const normalizedValues = out.map((v) => Number((v / mag).toFixed(5)));
      const modelUsed = data?.model || 'gemini-embedding-2';
      neuralCache[item.text.trim().toLowerCase()] = {
        values: normalizedValues,
        model: modelUsed,
        source: 'gemini_neural',
        updatedAt: Date.now(),
      };
      newlyVerifiedForCloud.push({
        text: item.text,
        values: normalizedValues,
        source: 'gemini_neural',
        model: modelUsed,
        artifactType: options?.artifactType,
        artifactId: options?.artifactId,
      });
      newlyCachedNeural += 1;
    }

    if (newlyCachedNeural > 0) {
      try {
        if (typeof localStorage !== 'undefined') {
          const keys = Object.keys(neuralCache);
          if (keys.length > 140) {
            const trimmed: Record<string, CachedNeuralEmbeddingEntry> = {};
            for (const k of keys.slice(-120)) trimmed[k] = neuralCache[k];
            neuralCache = trimmed;
          }
          localStorage.setItem(EMBEDDING_CACHE_KEY, JSON.stringify(neuralCache));
        }
      } catch {}

      const targetUid = options?.ownerId || auth.currentUser?.uid;
      if (targetUid && isCloudUser(targetUid) && newlyVerifiedForCloud.length > 0) {
        void saveSemanticEmbeddingsToCloud(targetUid, newlyVerifiedForCloud).catch(() => {
          // Non-fatal: verified neural vectors remain cached locally
        });
      }
    }

    const neuralVectors = extractCachedVectors(neuralCache);
    const totalNeuralHits = cleanTexts.filter((t) => Boolean(neuralVectors[t.toLowerCase()])).length;
    const hasVerifiedNeural = !serverUsedFallback && newlyCachedNeural > 0;

    return {
      vectors: neuralVectors,
      fromServer: hasVerifiedNeural || totalNeuralHits > 0,
      source: hasVerifiedNeural || totalNeuralHits > 0 ? 'gemini_neural' : 'deterministic_local',
      model:
        hasVerifiedNeural || totalNeuralHits > 0
          ? data?.model || 'gemini-embedding-2'
          : 'deterministic-local-64d',
      neuralCount: totalNeuralHits,
    };
  } catch {
    const neuralVectors = extractCachedVectors(neuralCache);
    const totalNeuralHits = cleanTexts.filter((t) => Boolean(neuralVectors[t.toLowerCase()])).length;
    return {
      vectors: neuralVectors,
      fromServer: totalNeuralHits > 0,
      source: totalNeuralHits > 0 ? 'gemini_neural' : 'deterministic_local',
      model: totalNeuralHits > 0 ? 'gemini-embedding-2' : 'deterministic-local-64d',
      neuralCount: totalNeuralHits,
    };
  }
};

export const compileBrandDossier = async (
  payload: {
    houseName?: string;
    thesis?: string;
    typographySystem?: string;
    primarySwatch?: string;
    accentSwatch?: string;
    detailing?: any;
    scryDirectives?: string[];
  }
): Promise<BrandDossierResult> => {
  const customApiKey = readIsolatedGeminiByokKey();
  try {
    const response = await fetch('/api/gemini/brand-dossier', {
      method: 'POST',
      headers: await buildAiRequestHeaders(customApiKey),
      body: JSON.stringify({ ...payload, customApiKey }),
    });
    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }
    return await response.json();
  } catch (err) {
    console.warn('Brand dossier fallback synthesis:', err);
    return {
      compiledAt: Date.now(),
      houseName: payload.houseName || 'STUDIO NOUS',
      thesis: payload.thesis || 'Architectural quietude, warm travertine, and unhurried edit',
      curatorialSummary: `The Apparatus of ${payload.houseName || 'STUDIO NOUS'} operates as an architectural mechanism of restraint. Founded upon ${payload.thesis || 'quietude and material presence'}, the house privileges structural proportion over ephemeral novelty.`,
      typographicDirectives: [
        `Primary Type Pairing: ${payload.typographySystem || 'Editorial Serif & Indexical Mono'}`,
        'Title hierarchy mandates Title-Case serif display with relaxed leading.',
        'Colophon, accession stamps, and technical marginalia rendered in subdued monospaced capitals.',
      ],
      materialAndSubstrateRules: [
        `Substrate: ${payload.detailing?.printFinishing?.paperStock || '300gsm Uncoated Cotton Rag'}`,
        `Framing: ${payload.detailing?.printFinishing?.borderRule || 'Hairline 0.5pt Rule'}`,
        `Texture: ${payload.detailing?.printFinishing?.grainIntensity ?? 38}% tactile surface grain density`,
      ],
      cameraAndOpticalDirectives: [
        `Focal Signature: ${payload.detailing?.opticalSignature?.lensCharacter || '35mm Photojournalistic'}`,
        `Illumination: ${payload.detailing?.opticalSignature?.lightingKey || 'Chiaroscuro Gallery'}`,
        `Substrate Emulsion: ${payload.detailing?.opticalSignature?.filmEmulsion || 'Silver Gelatin Tri-X'}`,
      ],
      proseBehaviors: [
        `Cadence: ${payload.detailing?.proseMechanics?.sentenceCadence || 'Measured Literary'}`,
        `Register: ${payload.detailing?.proseMechanics?.citationRegister || 'Curatorial Tombstone'}`,
        `Marginalia: ${payload.detailing?.proseMechanics?.marginaliaStyle || 'Footnotes & Catalog Codes'}`,
      ],
      brandBehaviors: [
        'Say less; let spatial omission convey high-status aesthetic sovereignty.',
        `Primary ink anchored to ${payload.primarySwatch || '#1C1917'}; active focal highlights restrained to ${payload.accentSwatch || '#109E6C'}.`,
        'No unprompted explanation; every plate stands as an authenticated specimen.',
      ],
      manifestText: `--- [MIMI APPARATUS // BRAND MANIFEST] ---\nHOUSE: ${payload.houseName || 'STUDIO NOUS'}\nTHESIS: ${payload.thesis || 'Architectural quietude'}\nTYPOGRAPHY: ${payload.typographySystem || 'Editorial Serif'}\nSTATUS: APPARATUS ACTIVE & VERIFIED`,
    };
  }
};

export interface OpenGraphScrapedResult {
  imageUrl?: string;
  base64Data?: string;
  mimeType?: string;
  title?: string;
  description?: string;
  domain?: string;
  resolvedUrl?: string;
  sourceUrl?: string;
  hasImage?: boolean;
  error?: string;
}

export const scrapeOpenGraphLink = async (url: string): Promise<OpenGraphScrapedResult> => {
  const trimmed = url.trim();
  const normalizedUrl = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const payload = JSON.stringify({ url: normalizedUrl });

  let response = await fetch('/api/scrape/opengraph', {
    method: 'POST',
    headers: await buildAiRequestHeaders(undefined, { forceManaged: true }),
    body: payload,
  });

  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/scrape/opengraph', {
      method: 'POST',
      headers: await buildAiRequestHeaders(undefined, {
        forceRefreshAuth: true,
        forceManaged: true,
      }),
      body: payload,
    });
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = redactGeminiSecrets(data.error || `Scrape failed with status ${response.status}`);
    const errCode = String(data.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      const authError = new Error('Sign in with Google to extract live OpenGraph link previews.');
      (authError as Error & { code?: string }).code = 'AUTH_REQUIRED';
      throw authError;
    }
    throw new Error(errMsg);
  }
  return data;
};

export const importWardrobeFromUrl = async (
  url: string,
  options?: { mode?: 'auto' | 'single' | 'collection'; maxItems?: number }
): Promise<import('../utils/wardrobeLinkImport').WardrobeLinkImportResult> => {
  const trimmed = url.trim();
  const normalizedUrl = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const payload = JSON.stringify({
    url: normalizedUrl,
    mode: options?.mode || 'auto',
    maxItems: options?.maxItems ?? 18,
  });

  let response = await fetch('/api/wardrobe/import-url', {
    method: 'POST',
    headers: await buildAiRequestHeaders(undefined, { forceManaged: true }),
    body: payload,
  });

  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    response = await fetch('/api/wardrobe/import-url', {
      method: 'POST',
      headers: await buildAiRequestHeaders(undefined, {
        forceRefreshAuth: true,
        forceManaged: true,
      }),
      body: payload,
    });
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errMsg = redactGeminiSecrets(
      data.error || `Link import failed with status ${response.status}`
    );
    const errCode = String(data.code || '');
    if (isUnauthenticatedAiResponse(response.status, errCode, errMsg)) {
      const authError = new Error('Sign in with Google to import garments or collections from external links.');
      (authError as Error & { code?: string }).code = 'AUTH_REQUIRED';
      throw authError;
    }
    throw new Error(errMsg);
  }
  return data;
};

// ---------------------------------------------------------------------------
// Server-side SDK Client Configuration & API Key Validation Utilities
// ---------------------------------------------------------------------------

/**
 * Read an explicitly configured Gemini credential, never a Mimi identity credential.
 * Legacy installations may contain a Mimi key prefix in the old override slot.
 */
function getBrowserGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    const stored = window.localStorage.getItem('mimi_custom_gemini_api_key')?.trim() || '';
    return stored.startsWith('mimi_sov_') ? '' : stored;
  } catch {
    return '';
  }
}

export interface GeminiKeyValidationResult {
  isValid: boolean;
  error?: string;
  key?: string;
}

/**
 * Validates the GEMINI_API_KEY from environment variables or custom overrides.
 * Ensures the key is non-empty, sanitized, and not an accidental placeholder.
 */
export function validateGeminiApiKey(
  customKey?: string,
  options?: { allowPlatformFallback?: boolean }
): GeminiKeyValidationResult {
  const allowFallback = options?.allowPlatformFallback !== false;
  const trimmedCustom = typeof customKey === 'string' ? customKey.trim() : '';

  if (trimmedCustom && isMimiSovereignToken(trimmedCustom)) {
    return {
      isValid: false,
      error: 'Invalid token: a Mimi Key (mimi_sov_...) cannot be used as a Google Gemini BYOK provider key.',
    };
  }

  const candidateKey = trimmedCustom
    ? trimmedCustom
    : allowFallback && typeof process !== 'undefined' && process.env?.GEMINI_API_KEY
    ? process.env.GEMINI_API_KEY.trim()
    : '';

  if (!candidateKey) {
    return {
      isValid: false,
      error: allowFallback
        ? 'GEMINI_API_KEY is not defined. Please configure it in your environment variables or Settings > Secrets.'
        : 'BYOK Gemini API key is required and platform-funded fallback is disabled.',
    };
  }

  // Reject placeholder or corrupted tokens
  const placeholderPatterns = [
    /^YOUR_API_KEY$/i,
    /^UNDEFINED$/i,
    /^NULL$/i,
    /^PLACEHOLDER$/i,
    /^CHANGE_ME$/i,
    /^MOCK_/i,
  ];

  if (candidateKey.startsWith('mimi_sov_') || placeholderPatterns.some((p) => p.test(candidateKey)) || candidateKey.length < 8) {
    return {
      isValid: false,
      error: 'GEMINI_API_KEY appears to be an unconfigured placeholder or invalid token.',
    };
  }

  return {
    isValid: true,
    key: candidateKey,
  };
}

/**
 * Checks whether a valid Gemini API key is available in the current environment.
 */
export function isGeminiConfigured(
  customKey?: string,
  options?: { allowPlatformFallback?: boolean }
): boolean {
  return validateGeminiApiKey(customKey, options).isValid;
}

/**
 * Securely configures and returns the @google/genai GoogleGenAI SDK client on the server side.
 * When `allowPlatformFallback: false` is passed (BYOK execution), rejects empty/invalid keys
 * without ever falling back to `process.env.GEMINI_API_KEY`.
 */
export function configureServerGeminiClient(
  customKey?: string,
  options?: {
    userAgent?: string;
    allowPlatformFallback?: boolean;
    apiVersion?: string;
    timeout?: number;
    vertexai?: boolean;
  }
): GoogleGenAI {
  const validation = validateGeminiApiKey(customKey, {
    allowPlatformFallback: options?.allowPlatformFallback,
  });
  if (!validation.isValid || !validation.key) {
    throw new Error(
      `Failed to initialize Gemini SDK client: ${validation.error || 'Invalid API Key'}`
    );
  }

  return new GoogleGenAI({
    apiKey: validation.key,
    ...(options?.vertexai ? { vertexai: true } : {}),
    ...(options?.apiVersion ? { apiVersion: options.apiVersion } : {}),
    httpOptions: {
      ...(options?.apiVersion ? { apiVersion: options.apiVersion } : {}),
      ...(typeof options?.timeout === 'number' ? { timeout: options.timeout } : {}),
      headers: {
        'User-Agent': options?.userAgent || 'aistudio-build',
      },
    },
  });
}

/**
 * Alias helper for retrieving a validated Gemini SDK client instance.
 */
export const getValidatedGeminiClient = configureServerGeminiClient;

// ============================================================================
// APP-WIDE GEMINI CAPABILITY CLIENTS (Decisions, Docs, Multimodal Match, Deep Research)
// ============================================================================

export type DecisionPresetId =
  | 'studio_inquiry_routing'
  | 'pocket_specimen_triage'
  | 'zine_editorial_rubric';

export interface DecisionNoulAnswer {
  type: 'noul';
  noul: number;
  confidence: number;
}

export interface DecisionChoiceAnswer {
  type: 'choice';
  choice: string;
  probabilities: Record<string, number>;
  confidence: number;
}

export interface DecisionScoreAnswer {
  type: 'score';
  score: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
  confidence: number;
}

export type DecisionAnswer = DecisionNoulAnswer | DecisionChoiceAnswer | DecisionScoreAnswer;

export interface CalibratedDecisionResult {
  model: string;
  preset?: DecisionPresetId;
  answers: Record<string, DecisionAnswer>;
  totalOutputTokens: number;
}

export async function runCalibratedDecisions(params: {
  input: string | Array<Record<string, any>>;
  preset?: DecisionPresetId;
  questions?: Record<string, any>;
  customApiKey?: string;
}): Promise<CalibratedDecisionResult> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/decisions', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      input: params.input,
      ...(params.preset ? { preset: params.preset } : {}),
      ...(params.questions ? { questions: params.questions } : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Decision evaluation failed (${response.status}).`);
  }
  return data as CalibratedDecisionResult;
}

export interface DocumentAnalysisSummaryResult {
  mode: 'analysis';
  model: string;
  fileName: string;
  mimeType: string;
  transport: 'inline' | 'files_api';
  analysis: {
    title: string;
    documentType: string;
    summary: string;
    keyPoints: string[];
    extractedData: Array<{ label: string; value: string; location?: string }>;
    entities: string[];
    editorialAngles: string[];
    suggestedQuestions: string[];
  };
}

export interface DocumentAnalysisQaResult {
  mode: 'qa';
  model: string;
  fileName: string;
  mimeType: string;
  transport: 'inline' | 'files_api';
  qa: {
    answer: string;
    citations: Array<{ location: string; excerpt: string }>;
    confidence: string;
  };
}

export async function analyzeDocumentFile(params: {
  fileData: string;
  fileName: string;
  mimeType?: string;
  question?: string;
  focusPrompt?: string;
  customApiKey?: string;
}): Promise<DocumentAnalysisSummaryResult | DocumentAnalysisQaResult> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/analyze-document', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      fileData: params.fileData,
      fileName: params.fileName,
      mimeType: params.mimeType,
      ...(params.question ? { question: params.question } : {}),
      ...(params.focusPrompt ? { focusPrompt: params.focusPrompt } : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Document analysis failed (${response.status}).`);
  }
  return data as DocumentAnalysisSummaryResult | DocumentAnalysisQaResult;
}

export interface SmartMatchCandidateInput {
  id: string;
  label?: string;
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  audioBase64?: string;
  audioMimeType?: string;
}

export interface SmartSemanticMatchResponse {
  model: string;
  embeddingSpaceId: string;
  dimensions: number;
  queryModalities: Array<'text' | 'image' | 'audio'>;
  matches: Array<{
    id: string;
    label?: string;
    similarity: number;
    matchPercent: number;
    modalities: Array<'text' | 'image' | 'audio'>;
  }>;
}

export async function runSmartSemanticMatch(params: {
  query: SmartMatchCandidateInput;
  candidates: SmartMatchCandidateInput[];
  topK?: number;
  customApiKey?: string;
}): Promise<SmartSemanticMatchResponse> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/semantic-match', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: params.query,
      candidates: params.candidates,
      ...(typeof params.topK === 'number' ? { topK: params.topK } : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Smart semantic match failed (${response.status}).`);
  }
  return data as SmartSemanticMatchResponse;
}

export interface DeepResearchStep {
  index: number;
  type: string;
  label: string;
  detail?: string;
}

export interface DeepResearchResponse {
  id: string;
  interactionId: string;
  agent: string;
  status: string;
  fullReportText: string;
  steps: DeepResearchStep[];
  citations: Array<{ title: string; uri: string }>;
  images: Array<{ dataUrl: string; mimeType: string }>;
  isFollowUp?: boolean;
  error?: string;
}

export async function startDeepResearch(params: {
  prompt: string;
  collaborativePlanning?: boolean;
  visualization?: boolean;
  depth?: 'standard' | 'max';
  followUp?: boolean;
  previousInteractionId?: string;
  attachments?: Array<{ type: 'image' | 'document'; data: string; mimeType: string }>;
  customApiKey?: string;
}): Promise<DeepResearchResponse> {
  const headers = await buildAiRequestHeaders(params.customApiKey);
  const response = await fetch('/api/gemini/deep-research', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: params.prompt,
      collaborativePlanning: Boolean(params.collaborativePlanning),
      visualization: Boolean(params.visualization),
      depth: params.depth === 'max' ? 'max' : 'standard',
      followUp: Boolean(params.followUp),
      ...(params.previousInteractionId
        ? { previousInteractionId: params.previousInteractionId }
        : {}),
      ...(Array.isArray(params.attachments) && params.attachments.length > 0
        ? { attachments: params.attachments }
        : {}),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(
      data?.error || `Deep Research failed to start (${response.status}).`
    ) as Error & { status?: number; code?: string };
    err.status = response.status;
    err.code = typeof data?.code === 'string' ? data.code : undefined;
    throw err;
  }
  return data as DeepResearchResponse;
}

export async function pollDeepResearchStatus(
  interactionId: string,
  customApiKey?: string
): Promise<DeepResearchResponse> {
  const headers = await buildAiRequestHeaders(customApiKey);
  const response = await fetch(`/api/gemini/deep-research/${encodeURIComponent(interactionId)}`, {
    method: 'GET',
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Failed to fetch Deep Research status (${response.status}).`);
  }
  return data as DeepResearchResponse;
}

export async function fetchStudioCulturalNewsContext(
  query: string,
  options?: { tone?: string; customApiKey?: string }
): Promise<import('../types').StudioCulturalContextBrief> {
  const cleanQuery =
    (query || '').trim().slice(0, 400) ||
    'current contemporary art, architecture, fashion, design, and cultural news';
  const customApiKey = options?.customApiKey;
  const hasActiveByok = Boolean(customApiKey && customApiKey.trim().length > 0);
  const headers = await buildAiRequestHeaders(customApiKey);
  const isUnsignedManagedVisitor = !hasActiveByok && !headers.Authorization;

  const callGuestCulturalContext = async () => {
    const guestResp = await fetch('/api/guest/text-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'cultural-context',
        query: cleanQuery,
        tone: options?.tone || 'Editorial',
      }),
    });
    const guestData = await guestResp.json().catch(() => ({}));
    if (!guestResp.ok) {
      throw new Error(
        guestData?.error || `Live cultural context request failed (${guestResp.status}).`
      );
    }
    return guestData as import('../types').StudioCulturalContextBrief;
  };

  if (isUnsignedManagedVisitor) {
    return callGuestCulturalContext();
  }

  let response = await fetch('/api/gemini/cultural-context', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: cleanQuery,
      tone: options?.tone || 'Editorial',
      useSearch: true,
    }),
  });

  if (response.status === 401 && (await canRetryWithFreshFirebaseToken())) {
    const refreshedHeaders = await buildAiRequestHeaders(customApiKey, {
      forceRefreshAuth: true,
    });
    response = await fetch('/api/gemini/cultural-context', {
      method: 'POST',
      headers: refreshedHeaders,
      body: JSON.stringify({
        query: cleanQuery,
        tone: options?.tone || 'Editorial',
        useSearch: true,
      }),
    });
  }

  if (response.status === 401 && !hasActiveByok) {
    return callGuestCulturalContext();
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data?.error || `Failed to load cultural events and news context (${response.status}).`
    );
  }
  return data as import('../types').StudioCulturalContextBrief;
}

export async function requestMarketResearchBrief(params: {
  subject: string;
  context?: string;
  tone?: string;
}): Promise<MarketResearchBriefPlate> {
  const cleanSubject = params.subject.trim();
  if (!cleanSubject) {
    throw new Error('Enter a company, brand, or market topic to generate a brief.');
  }
  const headers = await buildAiRequestHeaders();
  const response = await fetch('/api/market-research/brief', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      subject: cleanSubject,
      context: params.context?.trim() || '',
      tone: params.tone || 'Editorial',
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.plate) {
    throw new Error(
      payload?.error || `Live market research brief failed (${response.status}).`
    );
  }
  return payload.plate as MarketResearchBriefPlate;
}
