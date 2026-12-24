import type express from 'express';
import Stripe from 'stripe';
import {
  buildPublicCertificateSvg,
  buildPublicEditionJsonLd,
  createMimiMintService,
  CURRENT_MINT_TERMS_VERSION,
  MimiMintError,
  type MimiMintService,
} from '../services/mimiMintService';
import {
  resolveConfiguredStripeSecretKey,
  resolveConfiguredStripeWebhookSecret,
} from '../services/stripeCommerceService';
import type { DistributedAiUsageBackend } from '../services/distributedAiUsageStore';
import type { VerifiedFirebaseCaller } from '../services/firestoreV2AuthPoC';
import {
  ALL_MIMI_MINT_GRANT_SCOPES,
  type MimiMintGrantScope,
  type MimiMintReviewState,
} from '../types/mimiMint';

export interface RegisterMimiMintRoutesOptions {
  backend: DistributedAiUsageBackend;
  authenticateCaller: (authorizationHeader?: string | null) => Promise<VerifiedFirebaseCaller>;
  resolveRequestAssetOrigin: (req: express.Request) => string;
  mintServiceOverride?: MimiMintService;
  env?: Record<string, string | undefined>;
}

const SANDBOX_ACTOR_REGEX = /^(creator_orchid_studio|sandbox_[a-zA-Z0-9_-]{1,64}|ghost_[a-zA-Z0-9_-]{1,64})$/;

function isValidGrantScope(value: unknown): value is MimiMintGrantScope {
  return (
    typeof value === 'string' &&
    (ALL_MIMI_MINT_GRANT_SCOPES as readonly string[]).includes(value)
  );
}

function sendMintError(res: express.Response, error: unknown, fallbackMessage: string) {
  if (error instanceof MimiMintError) {
    return res.status(error.httpStatus).json({
      error: error.message,
      code: error.code,
      ...(error.details ? { details: error.details } : {}),
    });
  }
  const msg = error instanceof Error ? error.message : fallbackMessage;
  return res.status(500).json({
    error: msg || fallbackMessage,
    code: 'MIMI_MINT_INTERNAL_ERROR',
  });
}

export function registerMimiMintPilotRoutes(
  app: express.Express,
  options: RegisterMimiMintRoutesOptions
): MimiMintService {
  const env = options.env || process.env;
  const pilotEnabled = (env.MIMI_MINT_PILOT_ENABLED || 'true').toLowerCase() !== 'false';
  const sandboxAllowed =
    env.NODE_ENV !== 'production' ||
    (env.MIMI_MINT_SANDBOX_MODE || 'true').toLowerCase() === 'true';

  const poolFundingShareBps = Number(env.MIMI_MINT_POOL_FUNDING_BPS || '') || 2000;
  const defaultDirectSplitCreatorBps = Number(env.MIMI_MINT_DIRECT_CREATOR_BPS || '') || 7000;

  const mintService =
    options.mintServiceOverride ||
    createMimiMintService({
      backend: options.backend,
      signingSecret: env.MIMI_MINT_RECEIPT_SECRET,
      flags: {
        pilotEnabled,
        livePayoutsEnabled: false,
        poolFundingShareBps,
        defaultDirectSplitCreatorBps,
      },
      defaultOrigin: env.APP_ORIGIN || 'https://mimi.you',
    });

  let pilotSeedPromise: Promise<void> | null = null;
  const ensureSeededOnce = async () => {
    if (!pilotEnabled) return;
    if (!pilotSeedPromise) {
      pilotSeedPromise = mintService
        .ensureOrchidCameoPilotFixture()
        .then(() => undefined)
        .catch(() => {
          pilotSeedPromise = null;
        });
    }
    await pilotSeedPromise;
  };

  /**
   * Resolves the authenticated caller for protected Mint pilot routes.
   * - If Authorization header is present, ALWAYS verifies via Firebase token verifier (rejects invalid tokens with 401).
   * - Otherwise, only in sandbox mode, accepts an allowlisted sandbox actor header (`x-mimi-sandbox-actor`).
   */
  const resolveActor = async (
    req: express.Request
  ): Promise<{ uid: string; handle: string; isSandboxActor: boolean; isAdmin: boolean }> => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.trim()) {
      try {
        const caller = await options.authenticateCaller(authHeader);
        return {
          uid: caller.uid,
          handle: caller.email ? caller.email.split('@')[0] : caller.uid,
          isSandboxActor: false,
          isAdmin: Boolean((caller as any).isAdmin),
        };
      } catch {
        throw new MimiMintError(401, 'AUTH_INVALID', 'Sign in with a valid account token to access this route.');
      }
    }

    const sandboxHeader = String(req.headers['x-mimi-sandbox-actor'] || '').trim();
    if (sandboxAllowed && sandboxHeader && SANDBOX_ACTOR_REGEX.test(sandboxHeader)) {
      return {
        uid: sandboxHeader,
        handle: sandboxHeader === 'creator_orchid_studio' ? 'orchid_studio' : sandboxHeader,
        isSandboxActor: true,
        isAdmin: false,
      };
    }

    throw new MimiMintError(401, 'AUTH_REQUIRED', 'Sign in to access Mimi Mint creator and licensing operations.');
  };

  // =========================================================================
  // 1. PUBLIC ALLOWLISTED EDITION, EMBED, JSON-LD, CERTIFICATE & CATALOG ROUTES
  // =========================================================================

  const getStripeStatus = () => {
    const key = resolveConfiguredStripeSecretKey(env);
    if (!key) {
      return { configured: false, mode: 'unconfigured' as const, key: '' };
    }
    if (key.startsWith('sk_live_') || key.startsWith('rk_live_')) {
      return { configured: true, mode: 'live' as const, key };
    }
    if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) {
      return { configured: true, mode: 'test' as const, key };
    }
    return { configured: false, mode: 'unconfigured' as const, key: '' };
  };

  app.get('/api/mint/config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const stripeStatus = getStripeStatus();
    return res.json({
      flags: mintService.flags,
      termsVersion: CURRENT_MINT_TERMS_VERSION,
      sandboxMode: sandboxAllowed,
      stripeConfigured: stripeStatus.configured,
      stripeMode: stripeStatus.mode,
    });
  });

  app.get('/api/mint/editions', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=30, must-revalidate');
    try {
      await ensureSeededOnce();
      const editions = await mintService.listPublicEditions({
        creatorHandle:
          typeof req.query.creator === 'string' ? req.query.creator : undefined,
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
        tag: typeof req.query.tag === 'string' ? req.query.tag : undefined,
        componentType:
          typeof req.query.componentType === 'string' ? req.query.componentType : undefined,
        permittedUse:
          req.query.permittedUse === 'subscriber' || req.query.permittedUse === 'direct'
            ? req.query.permittedUse
            : undefined,
      });
      return res.json({
        editions,
        count: editions.length,
        livePayoutsEnabled: false,
      });
    } catch (error) {
      return sendMintError(res, error, 'Failed to list public Mimi Mint editions.');
    }
  });

  app.get('/api/mint/editions/:editionIdOrSlug', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const view = await mintService.getPublicEdition(String(req.params.editionIdOrSlug || ''));
      if (!view) {
        return res.status(404).json({ error: 'Public edition not found or unpublished.', code: 'EDITION_NOT_FOUND' });
      }
      return res.json({ edition: view });
    } catch (error) {
      return sendMintError(res, error, 'Failed to load public edition.');
    }
  });

  app.get('/api/mint/editions/:editionIdOrSlug/export.jsonld', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const view = await mintService.getPublicEdition(String(req.params.editionIdOrSlug || ''));
      if (!view) {
        return res.status(404).json({ error: 'Public edition not found.', code: 'EDITION_NOT_FOUND' });
      }
      const origin = options.resolveRequestAssetOrigin(req);
      const jsonLd = buildPublicEditionJsonLd(view, origin);
      res.setHeader('Content-Type', 'application/ld+json; charset=utf-8');
      return res.send(JSON.stringify(jsonLd, null, 2));
    } catch (error) {
      return sendMintError(res, error, 'Failed to export edition JSON-LD.');
    }
  });

  app.get('/api/mint/editions/:editionIdOrSlug/certificate.svg', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const view = await mintService.getPublicEdition(String(req.params.editionIdOrSlug || ''));
      if (!view) {
        return res.status(404).send('Edition certificate not found.');
      }
      const origin = options.resolveRequestAssetOrigin(req);
      const svg = buildPublicCertificateSvg(view, origin);
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      return res.send(svg);
    } catch (error) {
      return sendMintError(res, error, 'Failed to generate Certificate of Edition.');
    }
  });

  app.get('/api/mint/editions/:editionIdOrSlug/asset.svg', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const origin = options.resolveRequestAssetOrigin(req);
      const result = await mintService.getEditionProvenanceSvg(
        String(req.params.editionIdOrSlug || ''),
        origin
      );
      if (!result) {
        return res.status(404).send('Approved Mint SVG asset not found.');
      }
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="${result.filename}"`);
      return res.send(result.svg);
    } catch (error) {
      return sendMintError(res, error, 'Failed to generate provenance-embedded SVG.');
    }
  });

  app.get('/api/mint/editions/:editionIdOrSlug/lineage', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const view = await mintService.getPublicEdition(String(req.params.editionIdOrSlug || ''));
      if (!view) {
        return res.status(404).json({ error: 'Public edition not found.', code: 'EDITION_NOT_FOUND' });
      }
      return res.json({
        editionId: view.editionId,
        slug: view.slug,
        assetUrn: view.assetUrn,
        mintKind: view.mintKind,
        creatorCredit: view.creatorCredit,
        creatorHandle: view.creatorHandle,
        compositionIngredients: view.compositionIngredients || [],
        characterIdentity: view.characterIdentity || null,
        provenanceSvgPath: view.provenanceSvgPath || null,
        attributionNote:
          'Embedded provenance records authorship and authorized lineage on Mimi. It does not alone establish legal ownership or infringement.',
      });
    } catch (error) {
      return sendMintError(res, error, 'Failed to load edition lineage.');
    }
  });

  app.get('/api/mint/my-editions', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const editions = await mintService.listEditionsByCreator(actor.uid);
      return res.json({ editions, count: editions.length });
    } catch (error) {
      return sendMintError(res, error, 'Failed to load your Mint Tin editions.');
    }
  });

  app.get('/api/mint/creators/:creatorHandle/catalog', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const handle = String(req.params.creatorHandle || '').trim();
      const editions = await mintService.listPublicEditions({ creatorHandle: handle });
      return res.json({
        creatorHandle: handle,
        editions,
        count: editions.length,
      });
    } catch (error) {
      return sendMintError(res, error, 'Failed to load creator edition catalog.');
    }
  });

  app.post('/api/mint/editions/:editionIdOrSlug/discovery', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const allowedKinds = new Set([
        'view',
        'embed_view',
        'embed_click',
        'studio_open',
        'selection_abandoned',
      ]);
      const eventKind = allowedKinds.has(body.eventKind) ? body.eventKind : 'view';
      const event = await mintService.recordDiscoveryEvent({
        editionId: String(req.params.editionIdOrSlug || ''),
        componentRevision:
          typeof body.componentRevision === 'string' ? body.componentRevision : undefined,
        eventKind,
        sourceDomain:
          typeof body.sourceDomain === 'string'
            ? body.sourceDomain.slice(0, 120)
            : String(req.headers.origin || req.get('host') || '').slice(0, 120),
        actorUid: typeof body.actorUid === 'string' ? body.actorUid.slice(0, 120) : null,
      });
      return res.status(201).json({ event });
    } catch (error) {
      return sendMintError(res, error, 'Failed to record discovery event.');
    }
  });

  // =========================================================================
  // 2. CREATOR MINT PROPOSAL, GRANTS, RIGHTS RECHECK & EVIDENCE ROUTES
  // =========================================================================

  app.post('/api/mint/propose', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};

      const contributors =
        Array.isArray(body.contributors) && body.contributors.length > 0
          ? body.contributors
          : [
              {
                contributorId: actor.uid,
                displayName: String(body.creatorDisplayName || actor.handle),
                handle: String(body.creatorHandle || actor.handle),
                role: 'Primary Creator',
                shareBps: 10_000,
              },
            ];

      const result = await mintService.proposeMintEdition({
        creatorUid: actor.uid,
        creatorHandle: String(body.creatorHandle || actor.handle),
        creatorDisplayName: String(body.creatorDisplayName || body.creatorHandle || actor.handle),
        verifiedPublishingDomain:
          typeof body.verifiedPublishingDomain === 'string'
            ? body.verifiedPublishingDomain
            : 'mimi.you',
        editionId: typeof body.editionId === 'string' ? body.editionId : undefined,
        slug: typeof body.slug === 'string' ? body.slug : undefined,
        editionNumber:
          typeof body.editionNumber === 'number' ? body.editionNumber : undefined,
        editionLabel: String(body.editionLabel || body.title || 'Untitled Edition'),
        title: String(body.title || body.editionLabel || 'Untitled Edition'),
        description: String(body.description || 'Approved creator component edition.'),
        tags: Array.isArray(body.tags) ? body.tags : [],
        componentId: String(body.componentId || 'component'),
        componentRevision:
          typeof body.componentRevision === 'string' ? body.componentRevision : 'v1',
        componentLabel: String(body.componentLabel || 'Approved component'),
        componentType:
          typeof body.componentType === 'string' ? body.componentType : 'component',
        assetKind: body.assetKind || 'doll_passport_component',
        mintKind: typeof body.mintKind === 'string' ? body.mintKind : undefined,
        category: typeof body.category === 'string' ? body.category : undefined,
        reviewState:
          body.reviewState === 'pending_review' || body.reviewState === 'in_circulation'
            ? body.reviewState
            : undefined,
        directLicensePriceMinor:
          body.directLicensePriceMinor === null
            ? null
            : typeof body.directLicensePriceMinor === 'number'
              ? Math.round(body.directLicensePriceMinor)
              : undefined,
        characterIdentity:
          body.characterIdentity && typeof body.characterIdentity === 'object'
            ? body.characterIdentity
            : undefined,
        compositionIngredients: Array.isArray(body.compositionIngredients)
          ? body.compositionIngredients
          : undefined,
        svgMarkup: String(body.svgMarkup || ''),
        isDerivedReconstruction: Boolean(body.isDerivedReconstruction),
        parentComponentId: body.parentComponentId || null,
        parentRevision: body.parentRevision || null,
        contributors,
        authorityEvidence: body.authorityEvidence || {
          rightsHolderId: actor.uid,
          rightsHolderName: String(body.creatorDisplayName || actor.handle),
          authorityKind: 'original_creator',
          subjectReleaseDocumented: false,
          photographerReleaseDocumented: false,
          attestedAtIso: new Date().toISOString(),
        },
        requestedScopes:
          body.requestedScopes && typeof body.requestedScopes === 'object'
            ? body.requestedScopes
            : { publicPreview: true, subscriberComposition: true },
        approvedProviders: Array.isArray(body.approvedProviders)
          ? body.approvedProviders
          : ['mimi-foundry-renderer'],
        purpose: typeof body.purpose === 'string' ? body.purpose : undefined,
        medium: typeof body.medium === 'string' ? body.medium : undefined,
        term: typeof body.term === 'string' ? body.term : undefined,
        territory: typeof body.territory === 'string' ? body.territory : undefined,
        retentionPolicy:
          typeof body.retentionPolicy === 'string' ? body.retentionPolicy : undefined,
        acceptedTermsVersion: String(body.acceptedTermsVersion || CURRENT_MINT_TERMS_VERSION),
        authorizedEmbedDomains: Array.isArray(body.authorizedEmbedDomains)
          ? body.authorizedEmbedDomains
          : undefined,
        privateSource: {
          sourceKind: body.privateSource?.sourceKind || 'doll_passport',
          sourceRecordId: String(body.privateSource?.sourceRecordId || 'cabinet_item'),
          privatePortraitRef: body.privateSource?.privatePortraitRef,
          privatePortraitLabel: body.privateSource?.privatePortraitLabel,
          rawOriginalAssetRef: body.privateSource?.rawOriginalAssetRef,
          ownerUid: actor.uid,
        },
        isolatedPreviewApproved: Boolean(body.isolatedPreviewApproved),
      });

      return res.status(result.status === 'issued' ? 201 : 200).json({
        status: result.status,
        edition: result.publicView,
        grants: result.grants,
        dependencyScan: result.dependencyScan,
        isolatedPreviewDataUri: result.isolatedPreviewDataUri,
        message: result.message,
      });
    } catch (error) {
      return sendMintError(res, error, 'Failed to propose Mimi Mint edition.');
    }
  });

  app.post('/api/mint/editions/:editionId/grants/scope', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (!isValidGrantScope(body.scope)) {
        return res.status(400).json({ error: 'Invalid grant scope.', code: 'INVALID_SCOPE' });
      }
      const grant = await mintService.updateOrRevokeGrantScope({
        editionId: String(req.params.editionId || ''),
        creatorUid: actor.uid,
        scope: body.scope,
        enabled: Boolean(body.enabled),
        reason: typeof body.reason === 'string' ? body.reason : undefined,
        approvedProviders: Array.isArray(body.approvedProviders)
          ? body.approvedProviders
          : undefined,
      });
      return res.json({ grant });
    } catch (error) {
      return sendMintError(res, error, 'Failed to update edition grant scope.');
    }
  });

  app.post('/api/mint/editions/:editionId/pricing', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const rawPrice = body.priceMinor;
      let priceMinor: number | null;
      if (rawPrice === null || rawPrice === undefined || rawPrice === '') {
        priceMinor = null;
      } else {
        const parsed = Number(rawPrice);
        if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 100 || parsed > 5_000_000) {
          return res.status(400).json({
            error: 'Commercial license price must be between $1.00 and $50,000.00 (100 to 5,000,000 cents).',
            code: 'INVALID_PRICE',
          });
        }
        priceMinor = parsed;
      }
      const edition = await mintService.updateEditionLicensePrice({
        editionId: String(req.params.editionId || ''),
        creatorUid: actor.uid,
        priceMinor,
      });
      return res.json({ edition });
    } catch (error) {
      return sendMintError(res, error, 'Failed to update edition license price.');
    }
  });

  app.post('/api/mint/editions/:editionId/review', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const allowedStates = new Set<MimiMintReviewState>([
        'pending_review',
        'in_circulation',
        'changes_requested',
        'withdrawn',
      ]);
      const nextState = String(body.reviewState || '') as MimiMintReviewState;
      if (!allowedStates.has(nextState)) {
        return res.status(400).json({ error: 'Invalid reviewState value.', code: 'INVALID_REVIEW_STATE' });
      }
      const edition = await mintService.updateEditionReviewState({
        editionId: String(req.params.editionId || ''),
        actorUid: actor.uid,
        isAdmin: actor.isAdmin,
        reviewState: nextState,
        reviewNote: typeof body.reviewNote === 'string' ? body.reviewNote.slice(0, 500) : undefined,
      });
      return res.json({ edition });
    } catch (error) {
      return sendMintError(res, error, 'Failed to update Mint review state.');
    }
  });

  app.post('/api/mint/editions/:editionId/appearances', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const title = String(body.title || '').trim().slice(0, 140);
      if (!title) {
        return res.status(400).json({ error: 'Appearance title is required.', code: 'MISSING_TITLE' });
      }
      const appearance = await mintService.recordAuthorizedAppearance({
        editionId: String(req.params.editionId || ''),
        title,
        interpreterHandle: String(body.interpreterHandle || actor.handle).trim().slice(0, 64),
        interpreterDisplayName: String(body.interpreterDisplayName || actor.handle).trim().slice(0, 100),
        roleSummary: String(body.roleSummary || 'Authorized appearance and interpretation').trim().slice(0, 200),
        publicationPath:
          typeof body.publicationPath === 'string' && body.publicationPath.startsWith('/')
            ? body.publicationPath.slice(0, 200)
            : undefined,
        ingredients: Array.isArray(body.ingredients) ? body.ingredients : undefined,
      });
      return res.status(201).json({ appearance });
    } catch (error) {
      return sendMintError(res, error, 'Failed to record authorized appearance.');
    }
  });

  app.post('/api/mint/rights/recheck', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (!isValidGrantScope(body.requestedScope)) {
        return res.status(400).json({ error: 'Valid requestedScope is required.', code: 'INVALID_SCOPE' });
      }
      const result = await mintService.evaluateMintRightsPreflight({
        editionId: String(body.editionId || ''),
        componentId: typeof body.componentId === 'string' ? body.componentId : undefined,
        componentRevision: String(body.componentRevision || 'v1'),
        requestedScope: body.requestedScope,
        actorUid: actor.uid,
        provider: typeof body.provider === 'string' ? body.provider : undefined,
        attemptedAssetRef:
          typeof body.attemptedAssetRef === 'string' ? body.attemptedAssetRef : undefined,
        svgPayloadToDispatch:
          typeof body.svgPayloadToDispatch === 'string' ? body.svgPayloadToDispatch : undefined,
        directLicenseOrderId:
          typeof body.directLicenseOrderId === 'string' ? body.directLicenseOrderId : null,
      });
      return res.status(result.allowed ? 200 : 403).json(result);
    } catch (error) {
      return sendMintError(res, error, 'Failed to recheck rights.');
    }
  });

  app.post('/api/mint/evidence', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const event = await mintService.recordEvidenceEvent({
        runId: String(body.runId || `run_${Date.now().toString(36)}`),
        attemptNumber: typeof body.attemptNumber === 'number' ? body.attemptNumber : 1,
        editionId: String(body.editionId || ''),
        componentId: typeof body.componentId === 'string' ? body.componentId : undefined,
        componentRevision:
          typeof body.componentRevision === 'string' ? body.componentRevision : undefined,
        actorUid: actor.uid,
        workspaceId: String(body.workspaceId || `ws_${actor.uid}`),
        designId: typeof body.designId === 'string' ? body.designId : undefined,
        state: body.state || 'selected',
        approvedByteDigest:
          typeof body.approvedByteDigest === 'string' ? body.approvedByteDigest : undefined,
        provider: typeof body.provider === 'string' ? body.provider : undefined,
        model: typeof body.model === 'string' ? body.model : undefined,
        resultRef: typeof body.resultRef === 'string' ? body.resultRef : undefined,
        resemblanceScore:
          typeof body.resemblanceScore === 'number' ? body.resemblanceScore : undefined,
      });
      return res.status(201).json({ evidence: event });
    } catch (error) {
      return sendMintError(res, error, 'Failed to record evidence event.');
    }
  });

  // =========================================================================
  // 3. FOUNDRY EXPORT RECEIPTS & MONTHLY SUBSCRIPTION POOL ROUTES
  // =========================================================================

  app.post('/api/mint/exports', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = await mintService.recordFoundryExportReceipt({
        workspaceId: String(body.workspaceId || `ws_${actor.uid}`),
        designId: String(body.designId || `design_${Date.now().toString(36)}`),
        materialRevisionId: String(body.materialRevisionId || 'rev_1'),
        exporterUid: actor.uid,
        exporterPlanTier: String(body.exporterPlanTier || 'atelier'),
        exportFormat: body.exportFormat || 'png',
        manifestItems: Array.isArray(body.manifestItems) ? body.manifestItems : [],
        recordedAtIso:
          typeof body.recordedAtIso === 'string' ? body.recordedAtIso : undefined,
      });
      return res.status(201).json(result);
    } catch (error) {
      return sendMintError(res, error, 'Failed to record Foundry export receipt.');
    }
  });

  app.get('/api/mint/pools', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const pools = await mintService.listAllPools();
      const enriched = await Promise.all(
        pools.map(async (pool) => {
          if (pool.status === 'closed') return pool;
          const preview = await mintService.computePoolAllocationsPreview(pool);
          return {
            ...pool,
            totalEligibleUnits: preview.totalEligibleUnits,
            editionUnitCounts: preview.editionUnitCounts,
            allocations: preview.allocations,
          };
        })
      );
      return res.json({ pools: enriched.sort((a, b) => b.periodKey.localeCompare(a.periodKey)) });
    } catch (error) {
      return sendMintError(res, error, 'Failed to load monthly pools.');
    }
  });

  app.post('/api/mint/pools/configure', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const pool = await mintService.configureMonthlyPool({
        periodKey: String(body.periodKey || ''),
        fundedMinor: Number(body.fundedMinor ?? 30000),
        fundingSourceLabel:
          typeof body.fundingSourceLabel === 'string' ? body.fundingSourceLabel : undefined,
        cutoffAtIso: typeof body.cutoffAtIso === 'string' ? body.cutoffAtIso : undefined,
      });
      return res.json({ pool });
    } catch (error) {
      return sendMintError(res, error, 'Failed to configure monthly pool.');
    }
  });

  app.post('/api/mint/pools/:periodKey/close', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = await mintService.closeMonthlyPoolPeriod({
        periodKey: String(req.params.periodKey || ''),
        fundedMinor:
          typeof body.fundedMinor === 'number' ? body.fundedMinor : undefined,
        fundingSourceLabel:
          typeof body.fundingSourceLabel === 'string' ? body.fundingSourceLabel : undefined,
        cutoffAtIso: typeof body.cutoffAtIso === 'string' ? body.cutoffAtIso : undefined,
      });
      return res.json(result);
    } catch (error) {
      return sendMintError(res, error, 'Failed to close monthly pool.');
    }
  });

  app.post('/api/mint/pools/:periodKey/adjust', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const adjustment = await mintService.recordPoolAdjustment({
        periodKey: String(req.params.periodKey || ''),
        editionId: String(body.editionId || ''),
        contributorId: String(body.contributorId || ''),
        deltaMinor: Number(body.deltaMinor || 0),
        reason: String(body.reason || 'Post-close accounting adjustment'),
        linkedReceiptId:
          typeof body.linkedReceiptId === 'string' ? body.linkedReceiptId : undefined,
      });
      return res.status(201).json({ adjustment });
    } catch (error) {
      return sendMintError(res, error, 'Failed to record pool adjustment.');
    }
  });

  // =========================================================================
  // 4. DIRECT SPECIAL-USE LICENSE SANDBOX ORDERS, WEBHOOKS & OUTBOX WORKER
  // =========================================================================

  app.post('/api/mint/direct-orders', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const order = await mintService.createDirectLicenseOrder({
        editionId: String(body.editionId || ''),
        componentRevision: String(body.componentRevision || 'v2'),
        buyerUid: actor.uid,
        buyerOrganization: String(body.buyerOrganization || 'Sandbox Brand Studio'),
        buyerIdentityDisclosure: body.buyerIdentityDisclosure || 'named_organization',
        commercialScope: String(
          body.commercialScope || 'Internal concept-board generation (1 completed deliverable)'
        ),
        projectName: String(body.projectName || 'AW26 Orchid Concept Board'),
        approvedProvider: String(body.approvedProvider || 'gemini-managed'),
        grossMinor: typeof body.grossMinor === 'number' ? body.grossMinor : 1000,
        creatorShareBps:
          typeof body.creatorShareBps === 'number' ? body.creatorShareBps : 7000,
        acceptedTermsVersion: String(body.acceptedTermsVersion || CURRENT_MINT_TERMS_VERSION),
        paymentProvider: 'local_sandbox_simulated',
      });
      return res.status(201).json({ order });
    } catch (error) {
      return sendMintError(res, error, 'Failed to create direct license sandbox order.');
    }
  });

  app.post('/api/mint/direct-orders/:orderId/webhook', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = await mintService.processDirectLicenseWebhook({
        webhookEventId: String(body.webhookEventId || `evt_sandbox_${req.params.orderId}`),
        orderId: String(req.params.orderId || ''),
        eventType: body.eventType || 'payment_intent.succeeded',
        paymentIntentId:
          typeof body.paymentIntentId === 'string' ? body.paymentIntentId : undefined,
        verifiedSignature: body.verifiedSignature !== false,
      });
      return res.json(result);
    } catch (error) {
      return sendMintError(res, error, 'Failed to process direct license webhook.');
    }
  });

  app.post('/api/mint/direct-orders/:orderId/fulfill', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const order = await mintService.recordDirectLicenseUseCompletion({
        orderId: String(req.params.orderId || ''),
        runId: String(body.runId || `run_${req.params.orderId}`),
        provider: String(body.provider || 'gemini-managed'),
        model: typeof body.model === 'string' ? body.model : 'gemini-managed-concept-board',
        resultRef: String(body.resultRef || `artifact://concept-board/${req.params.orderId}.png`),
      });
      return res.json({ order });
    } catch (error) {
      return sendMintError(res, error, 'Failed to complete contracted direct-license use.');
    }
  });

  app.post('/api/mint/direct-orders/:orderId/refund', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const order = await mintService.reconcileDirectLicenseRefund({
        orderId: String(req.params.orderId || ''),
        reason: String(body.reason || 'Sandbox refund reconciliation'),
      });
      return res.json({ order });
    } catch (error) {
      return sendMintError(res, error, 'Failed to reconcile direct license refund.');
    }
  });

  app.post('/api/mint/transfers/process', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      await resolveActor(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const transfers = await mintService.processTransferOutboxWorker({
        transferId: typeof body.transferId === 'string' ? body.transferId : undefined,
        simulateOutcome: body.simulateOutcome || 'transferred',
        failureReason: typeof body.failureReason === 'string' ? body.failureReason : undefined,
      });
      return res.json({ transfers, livePayoutsEnabled: false });
    } catch (error) {
      return sendMintError(res, error, 'Failed to process sandbox transfer outbox.');
    }
  });

  // =========================================================================
  // 4b. REAL STRIPE CHECKOUT & WEBHOOK FOR SETTABLE COMMERCIAL LICENSES
  // =========================================================================

  app.post('/api/mint/stripe/checkout', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const stripeStatus = getStripeStatus();
      if (!stripeStatus.configured) {
        return res.status(503).json({
          code: 'STRIPE_NOT_CONFIGURED',
          error:
            'Stripe checkout is not configured yet. Add STRIPE_SECRET_KEY (and STRIPE_WEBHOOK_SECRET) in your environment to accept live or test license payments.',
        });
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const editionIdOrSlug = String(body.editionId || '').trim();
      const view = await mintService.getPublicEdition(editionIdOrSlug);
      if (!view) {
        return res.status(404).json({ error: 'Public edition not found.', code: 'EDITION_NOT_FOUND' });
      }
      if (!view.directLicenseAvailable) {
        return res.status(403).json({
          error: 'Direct commercial licensing is not enabled for this edition.',
          code: 'DIRECT_LICENSE_UNAVAILABLE',
        });
      }

      // Server-authoritative pricing: NEVER trust a client-supplied price.
      const authoritativePriceMinor = view.directLicensePriceMinor;
      if (
        typeof authoritativePriceMinor !== 'number' ||
        !Number.isInteger(authoritativePriceMinor) ||
        authoritativePriceMinor < 100
      ) {
        return res.status(400).json({
          error: 'The creator has not set a commercial license price for this edition yet.',
          code: 'PRICE_NOT_SET',
        });
      }

      const buyerOrganization = String(body.buyerOrganization || actor.handle).trim().slice(0, 120);
      const projectName = String(body.projectName || `${view.editionLabel} License`).trim().slice(0, 140);
      const commercialScope = String(
        body.commercialScope || 'Commercial single-project license (non-exclusive)'
      )
        .trim()
        .slice(0, 240);

      const order = await mintService.createDirectLicenseOrder({
        editionId: view.editionId,
        componentRevision: view.componentRevision,
        buyerUid: actor.uid,
        buyerOrganization,
        buyerIdentityDisclosure: 'named_organization',
        commercialScope,
        projectName,
        approvedProvider: String(body.approvedProvider || 'gemini-managed'),
        grossMinor: authoritativePriceMinor,
        creatorShareBps: defaultDirectSplitCreatorBps,
        acceptedTermsVersion: CURRENT_MINT_TERMS_VERSION,
        paymentProvider: 'stripe_checkout',
      });

      const origin = options.resolveRequestAssetOrigin(req).replace(/\/+$/, '');
      const returnPath = view.canonicalEditionPath || `/mints/${encodeURIComponent(view.slug)}`;
      const stripe = new Stripe(stripeStatus.key);
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: authoritativePriceMinor,
              product_data: {
                name: `${view.editionLabel} — Commercial License`,
                description: `${commercialScope} (${view.assetUrn || view.editionId})`,
              },
            },
          },
        ],
        metadata: {
          mimiKind: 'mint_direct_license',
          orderId: order.orderId,
          editionId: view.editionId,
          buyerUid: actor.uid,
          assetUrn: view.assetUrn || '',
        },
        success_url: `${origin}${returnPath}?license=success&orderId=${encodeURIComponent(order.orderId)}`,
        cancel_url: `${origin}${returnPath}?license=cancelled`,
      });

      return res.status(201).json({
        mode: 'stripe_checkout',
        stripeMode: stripeStatus.mode,
        orderId: order.orderId,
        sessionId: session.id,
        checkoutUrl: session.url,
        amountMinor: authoritativePriceMinor,
        currency: 'usd',
      });
    } catch (error) {
      return sendMintError(res, error, 'Failed to initiate Stripe checkout for this Mint license.');
    }
  });

  app.post('/api/mint/stripe/webhook', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const stripeStatus = getStripeStatus();
      const webhookSecret = resolveConfiguredStripeWebhookSecret(env, stripeStatus.mode === 'live' ? 'live' : 'test');
      if (!stripeStatus.configured || !webhookSecret) {
        return res.status(503).json({
          code: 'STRIPE_WEBHOOK_NOT_CONFIGURED',
          error: 'Stripe webhook secret is not configured.',
        });
      }

      const signature = req.headers['stripe-signature'];
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.isBuffer((req as any).rawBody)
          ? (req as any).rawBody
          : typeof req.body === 'string'
            ? Buffer.from(req.body, 'utf8')
            : null;

      if (!signature || typeof signature !== 'string' || !rawBody) {
        return res.status(400).json({ error: 'Missing Stripe signature or raw webhook body.', code: 'BAD_WEBHOOK' });
      }

      const stripe = new Stripe(stripeStatus.key);
      let event: Stripe.Event;
      try {
        event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
      } catch {
        return res.status(400).json({ error: 'Invalid Stripe webhook signature.', code: 'INVALID_SIGNATURE' });
      }

      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.orderId;
        if (orderId && session.metadata?.mimiKind === 'mint_direct_license') {
          const result = await mintService.processDirectLicenseWebhook({
            webhookEventId: event.id,
            orderId,
            eventType: 'payment_intent.succeeded',
            paymentIntentId:
              typeof session.payment_intent === 'string' ? session.payment_intent : undefined,
            verifiedSignature: true,
          });
          return res.json({ received: true, ...result });
        }
      } else if (event.type === 'charge.refunded') {
        const charge = event.data.object as Stripe.Charge;
        const orderId = charge.metadata?.orderId;
        if (orderId) {
          const result = await mintService.processDirectLicenseWebhook({
            webhookEventId: event.id,
            orderId,
            eventType: 'charge.refunded',
            paymentIntentId:
              typeof charge.payment_intent === 'string' ? charge.payment_intent : undefined,
            verifiedSignature: true,
          });
          return res.json({ received: true, ...result });
        }
      }

      return res.json({ received: true, ignoredEventType: event.type });
    } catch (error) {
      return sendMintError(res, error, 'Failed to process Stripe Mint webhook.');
    }
  });

  // =========================================================================
  // 5. CREATOR STATEMENT & RECONCILIATION DOSSIER (STRICTLY OWNER-SCOPED)
  // =========================================================================

  app.get('/api/mint/statement', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      await ensureSeededOnce();
      const actor = await resolveActor(req);
      const requestedCreatorUid =
        typeof req.query.creatorUid === 'string' && req.query.creatorUid.trim()
          ? req.query.creatorUid.trim()
          : actor.uid;

      // Owner isolation: non-admin callers can strictly only read their own statement
      if (requestedCreatorUid !== actor.uid && !actor.isAdmin) {
        return res.status(403).json({
          error: 'Creator statements and underlying receipts are scoped strictly to authorized parties.',
          code: 'STATEMENT_FORBIDDEN',
        });
      }

      const statement = await mintService.getCreatorStatement(requestedCreatorUid);
      return res.json({ statement });
    } catch (error) {
      return sendMintError(res, error, 'Failed to load creator statement.');
    }
  });

  // Sandbox interactive walkthrough helper (populates Orchid Cameo 001 + sample pool & direct order)
  app.post('/api/mint/sandbox/bootstrap', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!sandboxAllowed) {
      return res.status(403).json({ error: 'Sandbox bootstrap is disabled in production.', code: 'SANDBOX_DISABLED' });
    }
    try {
      const actor = await resolveActor(req);
      const seeded = await mintService.ensureOrchidCameoPilotFixture();
      const statement = await mintService.getCreatorStatement(seeded.edition.creatorUid);
      return res.json({
        edition: seeded.publicView,
        statement,
        actorUid: actor.uid,
        livePayoutsEnabled: false,
      });
    } catch (error) {
      return sendMintError(res, error, 'Failed to bootstrap Mimi Mint sandbox fixture.');
    }
  });

  return mintService;
}
