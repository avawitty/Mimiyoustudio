import { createHash, createVerify, randomBytes, timingSafeEqual } from 'node:crypto';
import type { ZineContent } from '../types';
import {
  projectCulturalAtlasFromIntelligence,
  sanitizeZineProvenanceAndCitations,
} from '../utils/zineResearchIntelligence';

export const GOOGLE_SECURETOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export const DEFAULT_FIREBASE_PROJECT_ID = 'mimiyou';
export const DEFAULT_FIRESTORE_DATABASE_ID = 'memeindex';
export const SHARE_TOKEN_PREFIX = 'shr_';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_SLUG_REGEX = /^[a-z0-9][a-z0-9-]{1,95}$/;
const VALID_SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;
const HIGH_ENTROPY_SHARE_TOKEN_REGEX = /^shr_[A-Za-z0-9_-]{43,86}$/;
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

const VALID_TONES = new Set([
  'Corporate',
  'Chic',
  'Unhinged',
  'Romantic',
  'Cryptic',
  '2014-Tumblr',
  'Academic',
]);

const VALID_CANONICAL_SURFACES = new Set([
  'continuum',
  'cover',
  'poster_monograph',
  'cultural_atlas',
  'screenwriter',
  'act_1',
  'act_2',
  'act_3',
  'act_4',
  'semiotics',
  'celestial',
  'conclusion',
  'carousel_plate',
]);

const VALID_ZODIAC_SIGNS = new Set([
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
]);

const VALID_ELEMENTS = new Set(['Fire', 'Earth', 'Air', 'Water']);
const VALID_MODALITIES = new Set(['Cardinal', 'Fixed', 'Mutable']);

const AUTHORIZED_CELESTIAL_KEYS = [
  'mode',
  'sunSign',
  'moonSign',
  'risingSign',
  'dominantElement',
  'dominantModality',
  'lunarPhaseLabel',
  'rulingPlanet',
  'archetypalHouse',
  'temperamentSummary',
  'canonicalSymbolism',
  'calculatedDataSummary',
  'elementalPaletteHexes',
  'materialAffinity',
  'symbolicDisclaimer',
] as const;

const CELESTIAL_PII_KEY_MARKER_REGEX =
  /(birthDate|birthDateIso|birthTime|birthTime24h|birthLocation|birthPlaceLabel|utcOffset|utcOffsetMinutes|timezoneIana|inputSnapshot|coordinatesJson|ephemerisSnapshotJson|private_calibrations|localSiderealTimeDeg|julianDay)\s*["']?\s*[:=]/i;
const CELESTIAL_LAT_LON_KEY_REGEX =
  /(latitude|longitude)\s*["']?\s*[:=]\s*-?\d+(\.\d+)?/i;
const CELESTIAL_COORDINATE_PAIR_REGEX =
  /-?\d{1,2}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/;
const BIRTH_DATE_LITERAL_REGEX =
  /\b(19\d{2}|20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/;
const BIRTH_TIME_24H_LITERAL_REGEX = /\b([01]\d|2[0-3]):[0-5]\d\b/;
const DATA_URI_BINARY_REGEX = /data:(image|audio|video|application)\//i;

export interface VerifiedFirebaseCaller {
  /** Strictly proves caller identity to the Express server; grants ZERO privileged IAM DB bypass. */
  authMode: 'server_id_token_verified';
  uid: string;
  email: string | null;
  emailVerified: boolean;
  issuer: string;
  audience: string;
  issuedAtSec: number;
  expiresAtSec: number;
  authTimeSec: number;
  customClaims: {
    admin: boolean;
    role: string | null;
  };
  rawToken: string;
}

export type TokenVerificationFailureReason =
  | 'missing_token'
  | 'malformed_jwt'
  | 'unsupported_alg'
  | 'unknown_kid'
  | 'invalid_signature'
  | 'invalid_issuer'
  | 'invalid_audience'
  | 'invalid_subject'
  | 'token_expired'
  | 'token_not_yet_valid'
  | 'email_unverified';

export interface TokenVerificationResult {
  ok: boolean;
  caller?: VerifiedFirebaseCaller;
  error?: {
    reason: TokenVerificationFailureReason;
    message: string;
  };
}

export interface VerifyFirebaseIdTokenOptions {
  projectId?: string;
  requireEmailVerified?: boolean;
  nowMs?: number;
  clockSkewSec?: number;
  /** Optional injected cert map (kid -> X.509 PEM) for deterministic unit tests or custom caching */
  certificatesByKid?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

interface CachedCertEntry {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let cachedGoogleCerts: CachedCertEntry | null = null;

function decodeBase64UrlJson<T = Record<string, unknown>>(segment: string): T | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    return null;
  }
}

function decodeBase64UrlBuffer(segment: string): Buffer | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    return Buffer.from(padded, 'base64');
  } catch {
    return null;
  }
}

function parseMaxAgeSeconds(cacheControlHeader: string | null): number {
  if (!cacheControlHeader) return 300;
  const match = cacheControlHeader.match(/max-age=(\d+)/i);
  if (!match) return 300;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 300;
}

export async function fetchGoogleSecureTokenCertificates(
  fetchImpl: typeof fetch = fetch,
  forceRefresh = false
): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleCerts && cachedGoogleCerts.expiresAtMs > now) {
    return cachedGoogleCerts.certs;
  }

  const res = await fetchImpl(GOOGLE_SECURETOKEN_CERTS_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed fetching Google SecureToken X.509 certificates: HTTP ${res.status}`);
  }
  const body = (await res.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
  cachedGoogleCerts = {
    certs: body,
    expiresAtMs: now + maxAgeSec * 1000,
  };
  return body;
}

export function extractBearerToken(authorizationHeader?: string | null): string | null {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') return null;
  const trimmed = authorizationHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bearer ')) return null;
  const token = trimmed.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Cryptographically verifies a Firebase Auth ID Token (`RS256`) for Server Authentication.
 *
 * ARCHITECTURAL BOUNDARY:
 * - Passing this check proves to the Express server WHO the caller is (`uid`, `emailVerified`,
 *   verified custom claims).
 * - It does NOT grant the Express server Admin SDK bypass rights on Firestore. To read or write
 *   user-owned Firestore documents without a project-matching IAM service account, the server must
 *   forward `Authorization: Bearer <rawToken>` to the Firestore v1 REST API so `firestore.rules`
 *   enforces authorization as `request.auth.uid`.
 */
export async function verifyFirebaseIdToken(
  rawBearerOrToken: string | null | undefined,
  options: VerifyFirebaseIdTokenOptions = {}
): Promise<TokenVerificationResult> {
  const rawCandidate = rawBearerOrToken?.trim() || '';
  const token = rawCandidate.toLowerCase().startsWith('bearer ')
    ? extractBearerToken(rawCandidate) || ''
    : rawCandidate;

  if (!token) {
    return {
      ok: false,
      error: {
        reason: 'missing_token',
        message: 'Missing Firebase ID token.',
      },
    };
  }

  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return {
      ok: false,
      error: {
        reason: 'malformed_jwt',
        message: 'Firebase ID token must be a 3-segment JWT.',
      },
    };
  }

  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(parts[0]);
  const payload = decodeBase64UrlJson<Record<string, unknown>>(parts[1]);
  const signature = decodeBase64UrlBuffer(parts[2]);

  if (!header || !payload || !signature || signature.length === 0) {
    return {
      ok: false,
      error: {
        reason: 'malformed_jwt',
        message: 'Failed decoding JWT header, payload, or signature.',
      },
    };
  }

  if (header.alg !== 'RS256') {
    return {
      ok: false,
      error: {
        reason: 'unsupported_alg',
        message: `Unsupported JWT algorithm "${String(header.alg)}"; expected RS256.`,
      },
    };
  }

  const kid = typeof header.kid === 'string' ? header.kid.trim() : '';
  if (!kid) {
    return {
      ok: false,
      error: {
        reason: 'unknown_kid',
        message: 'JWT header is missing key ID (kid).',
      },
    };
  }

  const projectId = options.projectId || DEFAULT_FIREBASE_PROJECT_ID;
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    return {
      ok: false,
      error: {
        reason: 'invalid_audience',
        message: `JWT audience "${String(payload.aud)}" does not match project "${projectId}".`,
      },
    };
  }

  if (payload.iss !== expectedIssuer) {
    return {
      ok: false,
      error: {
        reason: 'invalid_issuer',
        message: `JWT issuer "${String(payload.iss)}" does not match "${expectedIssuer}".`,
      },
    };
  }

  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  if (!sub || !VALID_ID_REGEX.test(sub)) {
    return {
      ok: false,
      error: {
        reason: 'invalid_subject',
        message: 'JWT subject (uid) must be a valid 1..128 character identifier.',
      },
    };
  }

  const nowSec = Math.floor((options.nowMs ?? Date.now()) / 1000);
  const skewSec = options.clockSkewSec ?? 30;
  const expSec = typeof payload.exp === 'number' ? payload.exp : Number.NaN;
  const iatSec = typeof payload.iat === 'number' ? payload.iat : Number.NaN;
  const authTimeSec =
    typeof payload.auth_time === 'number' ? payload.auth_time : iatSec;

  if (!Number.isFinite(expSec) || expSec <= nowSec - skewSec) {
    return {
      ok: false,
      error: {
        reason: 'token_expired',
        message: 'Firebase ID token has expired.',
      },
    };
  }

  if (
    !Number.isFinite(iatSec) ||
    iatSec > nowSec + skewSec ||
    !Number.isFinite(authTimeSec) ||
    authTimeSec > nowSec + skewSec
  ) {
    return {
      ok: false,
      error: {
        reason: 'token_not_yet_valid',
        message: 'Firebase ID token iat/auth_time is in the future or invalid.',
      },
    };
  }

  const certs =
    options.certificatesByKid ||
    (await fetchGoogleSecureTokenCertificates(options.fetchImpl));
  const certPem = certs[kid];
  if (!certPem) {
    return {
      ok: false,
      error: {
        reason: 'unknown_kid',
        message: `No Google SecureToken X.509 certificate found for kid "${kid}".`,
      },
    };
  }

  const signingInput = `${parts[0]}.${parts[1]}`;
  let signatureValid = false;
  try {
    const verifier = createVerify('RSA-SHA256');
    verifier.update(signingInput);
    verifier.end();
    signatureValid = verifier.verify(certPem, signature);
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    return {
      ok: false,
      error: {
        reason: 'invalid_signature',
        message: 'RSA-SHA256 cryptographic signature verification failed.',
      },
    };
  }

  const emailVerified = payload.email_verified === true;
  if (options.requireEmailVerified && !emailVerified) {
    return {
      ok: false,
      error: {
        reason: 'email_unverified',
        message: 'Firebase ID token does not have a verified email (email_verified != true).',
      },
    };
  }

  return {
    ok: true,
    caller: {
      authMode: 'server_id_token_verified',
      uid: sub,
      email: typeof payload.email === 'string' ? payload.email : null,
      emailVerified,
      issuer: expectedIssuer,
      audience: projectId,
      issuedAtSec: iatSec,
      expiresAtSec: expSec,
      authTimeSec,
      customClaims: {
        admin: payload.admin === true,
        role: typeof payload.role === 'string' ? payload.role : null,
      },
      rawToken: token,
    },
  };
}

export interface ServerDatabaseCapabilityReport {
  targetFirebaseProjectId: string;
  targetFirestoreDatabaseId: string;
  hasExplicitServiceAccountEnv: boolean;
  metadataServerAvailable: boolean;
  hostGcpProjectId: string | null;
  hostServiceAccountEmail: string | null;
  crossProjectSandboxBoundary: boolean;
  adminIamFirestoreAccess: 'granted' | 'denied_403' | 'unavailable';
  secureTokenCertsReachable: boolean;
  supportedServerAccessMode:
    | 'user_delegated_firestore_rest_and_anonymous_public_reads'
    | 'admin_iam_and_user_delegated_rest';
}

export interface TrustedTargetProjectCredentialInput {
  project_id?: string;
  client_email?: string;
  private_key?: string;
}

export interface TrustedTargetProjectCredentialResult {
  ok: boolean;
  projectId?: string;
  serviceAccountEmail?: string;
  reason?:
    | 'missing_credential'
    | 'cross_project_or_sandbox_credential_rejected'
    | 'invalid_service_account_email'
    | 'missing_private_key';
  message?: string;
}

/**
 * Verifies that an explicit service-account credential belongs strictly to the target Firebase
 * project (`mimiyou`) and NEVER accepts cross-project preview sandbox identities (`ais-sandbox@...`).
 */
export function validateTrustedTargetProjectCredential(
  rawCredentialJsonOrObject: string | TrustedTargetProjectCredentialInput | null | undefined,
  targetProjectId: string = DEFAULT_FIREBASE_PROJECT_ID
): TrustedTargetProjectCredentialResult {
  if (!rawCredentialJsonOrObject) {
    return {
      ok: false,
      reason: 'missing_credential',
      message: 'No explicit target-project service account credential provided.',
    };
  }

  let parsed: TrustedTargetProjectCredentialInput | null = null;
  if (typeof rawCredentialJsonOrObject === 'string') {
    try {
      parsed = JSON.parse(rawCredentialJsonOrObject) as TrustedTargetProjectCredentialInput;
    } catch {
      return {
        ok: false,
        reason: 'missing_credential',
        message: 'Failed parsing service account credential JSON.',
      };
    }
  } else {
    parsed = rawCredentialJsonOrObject;
  }

  const credProjectId = typeof parsed?.project_id === 'string' ? parsed.project_id.trim() : '';
  const clientEmail = typeof parsed?.client_email === 'string' ? parsed.client_email.trim() : '';
  const privateKey = typeof parsed?.private_key === 'string' ? parsed.private_key.trim() : '';

  if (
    !credProjectId ||
    credProjectId !== targetProjectId ||
    clientEmail.toLowerCase().includes('ais-sandbox@')
  ) {
    return {
      ok: false,
      reason: 'cross_project_or_sandbox_credential_rejected',
      message: `Service account project "${credProjectId || 'unknown'}" (${clientEmail || 'no-email'}) is not trusted for target project "${targetProjectId}".`,
    };
  }

  const expectedDomain = `@${targetProjectId}.iam.gserviceaccount.com`;
  if (!clientEmail.endsWith(expectedDomain) || clientEmail.length <= expectedDomain.length) {
    return {
      ok: false,
      reason: 'invalid_service_account_email',
      message: `Service account email must end with "${expectedDomain}".`,
    };
  }

  if (!privateKey.includes('BEGIN PRIVATE KEY')) {
    return {
      ok: false,
      reason: 'missing_private_key',
      message: 'Service account credential is missing a PEM private key.',
    };
  }

  return {
    ok: true,
    projectId: credProjectId,
    serviceAccountEmail: clientEmail,
  };
}

/**
 * Hard guard preventing any server code path from silently falling back to ambient sandbox ADC
 * (`ais-sandbox@...`) for target-project privileged writes, admin claims, or unlisted token lookups.
 */
export function assertNoSandboxAdcFallback(
  report: ServerDatabaseCapabilityReport,
  operationName: string
): void {
  if (
    report.crossProjectSandboxBoundary ||
    report.adminIamFirestoreAccess !== 'granted' ||
    (report.hostServiceAccountEmail &&
      report.hostServiceAccountEmail.toLowerCase().includes('ais-sandbox@')) ||
    (report.hostGcpProjectId !== null &&
      report.hostGcpProjectId !== report.targetFirebaseProjectId)
  ) {
    throw new Error(
      `[sandbox_adc_fallback_blocked] Refusing "${operationName}" against target project "${report.targetFirebaseProjectId}" (database "${report.targetFirestoreDatabaseId}"): ambient host project "${report.hostGcpProjectId || 'none'}" (${report.hostServiceAccountEmail || 'no-sa'}) lacks verified target-project IAM credentials.`
    );
  }
}

function isLocalEmulatorApiUrl(baseApiUrl: string): boolean {
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(baseApiUrl.trim());
}

/**
 * Enforces that production Firestore REST calls target the named `memeindex` database and never
 * accidentally route to `(default)` or an arbitrary database ID.
 */
export function assertTargetDatabaseIsMemeindex(
  databaseId: string,
  options?: { baseApiUrl?: string; allowEmulatorDefaultDb?: boolean }
): void {
  const normalizedDb = (databaseId || '').trim();
  if (normalizedDb === DEFAULT_FIRESTORE_DATABASE_ID) {
    return;
  }
  if (
    options?.allowEmulatorDefaultDb === true &&
    normalizedDb === '(default)' &&
    options?.baseApiUrl &&
    isLocalEmulatorApiUrl(options.baseApiUrl)
  ) {
    return;
  }
  throw new Error(
    `[invalid_target_database_must_be_memeindex] Firestore database must be "${DEFAULT_FIRESTORE_DATABASE_ID}" (received "${databaseId}").`
  );
}

/**
 * Probes the runtime server environment to confirm available credentials and distinguish
 * privileged Admin IAM access from user-delegated / anonymous Firestore REST access.
 * Read-only diagnostic probe; performs zero database writes.
 */
export async function probeServerDatabaseCredentials(options?: {
  projectId?: string;
  databaseId?: string;
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
}): Promise<ServerDatabaseCapabilityReport> {
  const projectId = options?.projectId || DEFAULT_FIREBASE_PROJECT_ID;
  const databaseId = options?.databaseId || DEFAULT_FIRESTORE_DATABASE_ID;
  assertTargetDatabaseIsMemeindex(databaseId);

  const env = options?.env || process.env;
  const fetchFn = options?.fetchImpl || fetch;

  const hasExplicitServiceAccountEnv = Boolean(
    env.GOOGLE_APPLICATION_CREDENTIALS || env.FIREBASE_SERVICE_ACCOUNT_JSON
  );

  let metadataServerAvailable = false;
  let hostGcpProjectId: string | null = null;
  let hostServiceAccountEmail: string | null = null;
  let adcAccessToken: string | null = null;

  try {
    const metaHeaders = { 'Metadata-Flavor': 'Google' };
    const [projRes, emailRes, tokenRes] = await Promise.all([
      fetchFn('http://metadata.google.internal/computeMetadata/v1/project/project-id', {
        headers: metaHeaders,
      }),
      fetchFn(
        'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/email',
        { headers: metaHeaders }
      ),
      fetchFn(
        'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
        { headers: metaHeaders }
      ),
    ]);

    if (projRes.ok) {
      metadataServerAvailable = true;
      hostGcpProjectId = (await projRes.text()).trim() || null;
    }
    if (emailRes.ok) {
      hostServiceAccountEmail = (await emailRes.text()).trim() || null;
    }
    if (tokenRes.ok) {
      const tokenBody = (await tokenRes.json()) as { access_token?: string };
      adcAccessToken = tokenBody.access_token || null;
    }
  } catch {
    metadataServerAvailable = false;
  }

  const crossProjectSandboxBoundary = Boolean(
    (hostGcpProjectId && hostGcpProjectId !== projectId) ||
      (hostServiceAccountEmail &&
        hostServiceAccountEmail.toLowerCase().includes('ais-sandbox@'))
  );

  let adminIamFirestoreAccess: ServerDatabaseCapabilityReport['adminIamFirestoreAccess'] =
    'unavailable';
  if (adcAccessToken) {
    try {
      const probeUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        projectId
      )}/databases/${encodeURIComponent(databaseId)}/documents/test/connection`;
      const probeRes = await fetchFn(probeUrl, {
        method: 'GET',
        headers: { Authorization: `Bearer ${adcAccessToken}` },
      });
      if ((probeRes.status === 200 || probeRes.status === 404) && !crossProjectSandboxBoundary) {
        adminIamFirestoreAccess = 'granted';
      } else if (probeRes.status === 403 || probeRes.status === 401 || crossProjectSandboxBoundary) {
        adminIamFirestoreAccess = 'denied_403';
      }
    } catch {
      adminIamFirestoreAccess = 'unavailable';
    }
  }

  let secureTokenCertsReachable = false;
  try {
    const certs = await fetchGoogleSecureTokenCertificates(fetchFn);
    secureTokenCertsReachable = Object.keys(certs).length > 0;
  } catch {
    secureTokenCertsReachable = false;
  }

  const supportedServerAccessMode =
    adminIamFirestoreAccess === 'granted' && !crossProjectSandboxBoundary
      ? 'admin_iam_and_user_delegated_rest'
      : 'user_delegated_firestore_rest_and_anonymous_public_reads';

  return {
    targetFirebaseProjectId: projectId,
    targetFirestoreDatabaseId: databaseId,
    hasExplicitServiceAccountEnv,
    metadataServerAvailable,
    hostGcpProjectId,
    hostServiceAccountEmail,
    crossProjectSandboxBoundary,
    adminIamFirestoreAccess,
    secureTokenCertsReachable,
    supportedServerAccessMode,
  };
}

// ============================================================================
// SECTION A: TRUSTED ADMINISTRATOR ROLE LIFECYCLE (ZERO HARDCODED EMAILS)
// ============================================================================

export type AdminRoleTier = 'super_admin' | 'admin' | 'curator_admin';
export type AdminRecordStatus = 'active' | 'revoked';
export type AdminGrantSource = 'iam_bootstrap' | 'super_admin_grant' | 'iam_break_glass';

export interface AdminRoleLedgerRecord {
  uid: string;
  role: AdminRoleTier;
  status: AdminRecordStatus;
  active: boolean;
  grantedBy: string;
  grantSource: AdminGrantSource;
  reason: string;
  grantedAt: string;
  updatedAt: string;
  revokedAt: string | null;
}

export interface CustomClaimAssignmentPlan {
  targetUid: string;
  claims: {
    admin: boolean;
    role: AdminRoleTier | null;
  };
  revokeRefreshTokens: boolean;
}

function isValidAdminRoleTier(role: unknown): role is AdminRoleTier {
  return role === 'super_admin' || role === 'admin' || role === 'curator_admin';
}

/**
 * Evaluates effective administrator status for a verified caller, honoring the synchronous
 * `/admins/{uid}` revocation kill-switch even when a 1-hour JWT still carries `admin: true`.
 */
export function isCallerEffectiveAdmin(
  caller: VerifiedFirebaseCaller | null | undefined,
  liveAdminRecord: AdminRoleLedgerRecord | null | undefined
): boolean {
  if (!caller || caller.authMode !== 'server_id_token_verified' || !caller.emailVerified) {
    return false;
  }
  if (
    liveAdminRecord &&
    (liveAdminRecord.active === false || liveAdminRecord.status === 'revoked')
  ) {
    return false;
  }
  const hasActiveLedgerDoc = Boolean(
    liveAdminRecord &&
      liveAdminRecord.uid === caller.uid &&
      liveAdminRecord.active === true &&
      liveAdminRecord.status === 'active' &&
      isValidAdminRoleTier(liveAdminRecord.role)
  );
  const hasVerifiedClaim =
    caller.customClaims.admin === true || isValidAdminRoleTier(caller.customClaims.role);

  return hasActiveLedgerDoc || hasVerifiedClaim;
}

export function isCallerEffectiveSuperAdmin(
  caller: VerifiedFirebaseCaller | null | undefined,
  liveAdminRecord: AdminRoleLedgerRecord | null | undefined
): boolean {
  if (!isCallerEffectiveAdmin(caller, liveAdminRecord) || !caller) {
    return false;
  }
  const hasSuperLedgerDoc = Boolean(
    liveAdminRecord &&
      liveAdminRecord.uid === caller.uid &&
      liveAdminRecord.active === true &&
      liveAdminRecord.status === 'active' &&
      liveAdminRecord.role === 'super_admin'
  );
  return hasSuperLedgerDoc || caller.customClaims.role === 'super_admin';
}

/**
 * Trusted out-of-band IAM bootstrap plan for the initial `super_admin`.
 * Cannot be invoked by ordinary users or cross-project sandbox ADC.
 */
export function buildInitialSuperAdminBootstrapPlan(params: {
  targetUid: string;
  targetEmailVerified: boolean;
  reason: string;
  capabilityReport: ServerDatabaseCapabilityReport;
  nowIso?: string;
}): {
  adminDocPath: string;
  record: AdminRoleLedgerRecord;
  claimAssignment: CustomClaimAssignmentPlan;
} {
  assertNoSandboxAdcFallback(params.capabilityReport, 'admin_initial_bootstrap');

  if (!VALID_ID_REGEX.test(params.targetUid)) {
    throw new Error('[invalid_admin_uid] Target administrator UID is invalid.');
  }
  if (!params.targetEmailVerified) {
    throw new Error(
      '[admin_email_unverified] Cannot bootstrap an administrator whose Firebase email is unverified.'
    );
  }
  const reason = params.reason.trim();
  if (reason.length < 4 || reason.length > 400) {
    throw new Error('[invalid_admin_reason] Audit reason must be 4..400 characters.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  return {
    adminDocPath: `admins/${params.targetUid}`,
    record: {
      uid: params.targetUid,
      role: 'super_admin',
      status: 'active',
      active: true,
      grantedBy: 'system_iam_bootstrap',
      grantSource: 'iam_bootstrap',
      reason,
      grantedAt: nowIso,
      updatedAt: nowIso,
      revokedAt: null,
    },
    claimAssignment: {
      targetUid: params.targetUid,
      claims: { admin: true, role: 'super_admin' },
      revokeRefreshTokens: false,
    },
  };
}

/**
 * Subordinate administrator grant (`admin` or `curator_admin`) authorized strictly by an active,
 * email-verified `super_admin`. Ordinary users and subordinate admins are rejected.
 */
export function buildSubordinateAdminGrantPlan(params: {
  caller: VerifiedFirebaseCaller;
  callerLiveAdminRecord: AdminRoleLedgerRecord | null;
  targetUid: string;
  targetEmailVerified: boolean;
  role: 'admin' | 'curator_admin';
  reason: string;
  capabilityReport: ServerDatabaseCapabilityReport;
  nowIso?: string;
}): {
  adminDocPath: string;
  record: AdminRoleLedgerRecord;
  claimAssignment: CustomClaimAssignmentPlan;
} {
  if (!isCallerEffectiveSuperAdmin(params.caller, params.callerLiveAdminRecord)) {
    throw new Error(
      '[privilege_escalation_denied] Only an active, email-verified super_admin can grant subordinate administrator roles.'
    );
  }
  assertNoSandboxAdcFallback(params.capabilityReport, 'subordinate_admin_claim_grant');

  if (!VALID_ID_REGEX.test(params.targetUid)) {
    throw new Error('[invalid_admin_uid] Target administrator UID is invalid.');
  }
  if (params.targetUid === params.caller.uid) {
    throw new Error('[self_grant_denied] Administrators cannot self-grant or self-modify roles.');
  }
  if (!params.targetEmailVerified) {
    throw new Error(
      '[admin_email_unverified] Target user must have email_verified == true before receiving an administrator role.'
    );
  }
  if (params.role !== 'admin' && params.role !== 'curator_admin') {
    throw new Error(
      '[invalid_subordinate_role] Subordinate grants may only assign "admin" or "curator_admin".'
    );
  }
  const reason = params.reason.trim();
  if (reason.length < 4 || reason.length > 400) {
    throw new Error('[invalid_admin_reason] Audit reason must be 4..400 characters.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  return {
    adminDocPath: `admins/${params.targetUid}`,
    record: {
      uid: params.targetUid,
      role: params.role,
      status: 'active',
      active: true,
      grantedBy: params.caller.uid,
      grantSource: 'super_admin_grant',
      reason,
      grantedAt: nowIso,
      updatedAt: nowIso,
      revokedAt: null,
    },
    claimAssignment: {
      targetUid: params.targetUid,
      claims: { admin: true, role: params.role },
      revokeRefreshTokens: false,
    },
  };
}

/**
 * Synchronous subordinate administrator revocation (`active: false, status: 'revoked'`), paired
 * with custom-claim clearing and refresh-token revocation.
 */
export function buildAdminRevocationPlan(params: {
  caller: VerifiedFirebaseCaller;
  callerLiveAdminRecord: AdminRoleLedgerRecord | null;
  existingTargetRecord: AdminRoleLedgerRecord;
  reason: string;
  nowIso?: string;
}): {
  adminDocPath: string;
  revokedRecord: AdminRoleLedgerRecord;
  claimAssignment: CustomClaimAssignmentPlan;
} {
  if (!isCallerEffectiveSuperAdmin(params.caller, params.callerLiveAdminRecord)) {
    throw new Error(
      '[privilege_escalation_denied] Only an active, email-verified super_admin can revoke administrator roles.'
    );
  }
  if (params.existingTargetRecord.uid === params.caller.uid) {
    throw new Error('[self_revocation_denied] Use out-of-band IAM break-glass to rotate super_admin.');
  }
  if (params.existingTargetRecord.role === 'super_admin') {
    throw new Error(
      '[super_admin_protected] Revoking a super_admin requires out-of-band GCP IAM break-glass recovery.'
    );
  }
  const reason = params.reason.trim();
  if (reason.length < 4 || reason.length > 400) {
    throw new Error('[invalid_admin_reason] Audit reason must be 4..400 characters.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  return {
    adminDocPath: `admins/${params.existingTargetRecord.uid}`,
    revokedRecord: {
      ...params.existingTargetRecord,
      status: 'revoked',
      active: false,
      reason,
      updatedAt: nowIso,
      revokedAt: nowIso,
    },
    claimAssignment: {
      targetUid: params.existingTargetRecord.uid,
      claims: { admin: false, role: null },
      revokeRefreshTokens: true,
    },
  };
}

/**
 * Out-of-band GCP IAM break-glass recovery procedure when a `super_admin` account is lost or compromised.
 */
export function buildBreakGlassAdminRecoveryPlan(params: {
  compromisedRecord: AdminRoleLedgerRecord;
  replacementUid: string;
  replacementEmailVerified: boolean;
  reason: string;
  capabilityReport: ServerDatabaseCapabilityReport;
  nowIso?: string;
}): {
  revokedCompromisedRecord: AdminRoleLedgerRecord;
  compromisedClaimReset: CustomClaimAssignmentPlan;
  replacementRecord: AdminRoleLedgerRecord;
  replacementClaimAssignment: CustomClaimAssignmentPlan;
} {
  assertNoSandboxAdcFallback(params.capabilityReport, 'admin_break_glass_recovery');

  if (!VALID_ID_REGEX.test(params.replacementUid)) {
    throw new Error('[invalid_admin_uid] Replacement UID is invalid.');
  }
  if (params.replacementUid === params.compromisedRecord.uid) {
    throw new Error(
      '[invalid_break_glass_target] Replacement super_admin UID must differ from compromised UID.'
    );
  }
  if (!params.replacementEmailVerified) {
    throw new Error(
      '[admin_email_unverified] Replacement super_admin must have email_verified == true.'
    );
  }
  const reason = params.reason.trim();
  if (reason.length < 4 || reason.length > 400) {
    throw new Error('[invalid_admin_reason] Audit reason must be 4..400 characters.');
  }

  const nowIso = params.nowIso || new Date().toISOString();
  return {
    revokedCompromisedRecord: {
      ...params.compromisedRecord,
      status: 'revoked',
      active: false,
      reason: `BREAK-GLASS REVOCATION: ${reason}`,
      updatedAt: nowIso,
      revokedAt: nowIso,
    },
    compromisedClaimReset: {
      targetUid: params.compromisedRecord.uid,
      claims: { admin: false, role: null },
      revokeRefreshTokens: true,
    },
    replacementRecord: {
      uid: params.replacementUid,
      role: 'super_admin',
      status: 'active',
      active: true,
      grantedBy: 'system_iam_break_glass',
      grantSource: 'iam_break_glass',
      reason,
      grantedAt: nowIso,
      updatedAt: nowIso,
      revokedAt: null,
    },
    replacementClaimAssignment: {
      targetUid: params.replacementUid,
      claims: { admin: true, role: 'super_admin' },
      revokeRefreshTokens: false,
    },
  };
}

// ============================================================================
// SECTION B & C: HIGH-ENTROPY SHARE TOKENS, STRUCTURAL CELESTIAL VALIDATION,
//                UNTRUSTED-CLIENT PROJECTION BUILDER, & 4-TIER ACCESS GATE
// ============================================================================

export function generateHighEntropyShareToken(): string {
  return `${SHARE_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
}

export function isValidHighEntropyShareToken(token: unknown): token is string {
  return typeof token === 'string' && HIGH_ENTROPY_SHARE_TOKEN_REGEX.test(token);
}

export function hashShareTokenSha256(rawShareToken: string): string {
  if (!isValidHighEntropyShareToken(rawShareToken)) {
    throw new Error(
      '[invalid_share_token_entropy] Share token must be a high-entropy shr_<base64url> capability (>= 256 bits).'
    );
  }
  return createHash('sha256').update(rawShareToken, 'utf8').digest('hex');
}

export function verifyShareTokenConstantTime(
  candidateShareToken: unknown,
  expectedTokenHashHex: unknown
): boolean {
  if (
    !isValidHighEntropyShareToken(candidateShareToken) ||
    typeof expectedTokenHashHex !== 'string' ||
    !VALID_SHA256_HEX_REGEX.test(expectedTokenHashHex)
  ) {
    return false;
  }
  const candidateDigest = createHash('sha256').update(candidateShareToken, 'utf8').digest();
  const expectedDigest = Buffer.from(expectedTokenHashHex, 'hex');
  if (candidateDigest.length !== expectedDigest.length) {
    return false;
  }
  return timingSafeEqual(candidateDigest, expectedDigest);
}

export type StructuralCelestialProjection =
  | { mode: 'omitted' }
  | {
      mode: 'authorized_sanitized';
      sunSign: string;
      moonSign: string | null;
      risingSign: string | null;
      dominantElement: 'Fire' | 'Earth' | 'Air' | 'Water';
      dominantModality: 'Cardinal' | 'Fixed' | 'Mutable';
      lunarPhaseLabel: string | null;
      rulingPlanet: string;
      archetypalHouse: string;
      temperamentSummary: string;
      canonicalSymbolism: string;
      calculatedDataSummary: string;
      elementalPaletteHexes: string[];
      materialAffinity: string[];
      symbolicDisclaimer: string;
    };

export function containsProhibitedCelestialLeak(
  text: string,
  disallowBirthTemporalLiterals: boolean
): boolean {
  if (
    CELESTIAL_PII_KEY_MARKER_REGEX.test(text) ||
    CELESTIAL_LAT_LON_KEY_REGEX.test(text) ||
    CELESTIAL_COORDINATE_PAIR_REGEX.test(text)
  ) {
    return true;
  }
  if (
    disallowBirthTemporalLiterals &&
    (BIRTH_DATE_LITERAL_REGEX.test(text) || BIRTH_TIME_24H_LITERAL_REGEX.test(text))
  ) {
    return true;
  }
  return false;
}

export function validateStructuralCelestialProjection(
  candidate: unknown
): { ok: true; value: StructuralCelestialProjection } | { ok: false; reason: string } {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { ok: false, reason: 'celestial_not_a_map' };
  }
  const map = candidate as Record<string, unknown>;
  const keys = Object.keys(map);

  if (map.mode === 'omitted') {
    if (keys.length !== 1 || keys[0] !== 'mode') {
      return { ok: false, reason: 'omitted_celestial_contains_extra_keys' };
    }
    return { ok: true, value: { mode: 'omitted' } };
  }

  if (map.mode !== 'authorized_sanitized') {
    return { ok: false, reason: 'invalid_celestial_mode' };
  }

  if (keys.length !== AUTHORIZED_CELESTIAL_KEYS.length) {
    return { ok: false, reason: 'celestial_keys_mismatch_allowlist' };
  }
  for (const reqKey of AUTHORIZED_CELESTIAL_KEYS) {
    if (!(reqKey in map)) {
      return { ok: false, reason: `missing_celestial_key_${reqKey}` };
    }
  }

  if (typeof map.sunSign !== 'string' || !VALID_ZODIAC_SIGNS.has(map.sunSign)) {
    return { ok: false, reason: 'invalid_sun_sign' };
  }
  if (map.moonSign !== null && (typeof map.moonSign !== 'string' || !VALID_ZODIAC_SIGNS.has(map.moonSign))) {
    return { ok: false, reason: 'invalid_moon_sign' };
  }
  if (
    map.risingSign !== null &&
    (typeof map.risingSign !== 'string' || !VALID_ZODIAC_SIGNS.has(map.risingSign))
  ) {
    return { ok: false, reason: 'invalid_rising_sign' };
  }
  if (typeof map.dominantElement !== 'string' || !VALID_ELEMENTS.has(map.dominantElement)) {
    return { ok: false, reason: 'invalid_dominant_element' };
  }
  if (typeof map.dominantModality !== 'string' || !VALID_MODALITIES.has(map.dominantModality)) {
    return { ok: false, reason: 'invalid_dominant_modality' };
  }

  const boundedTextChecks: Array<[string, unknown, number, number]> = [
    ['rulingPlanet', map.rulingPlanet, 1, 60],
    ['archetypalHouse', map.archetypalHouse, 1, 140],
    ['temperamentSummary', map.temperamentSummary, 1, 400],
    ['canonicalSymbolism', map.canonicalSymbolism, 1, 800],
    ['calculatedDataSummary', map.calculatedDataSummary, 1, 400],
    ['symbolicDisclaimer', map.symbolicDisclaimer, 20, 240],
  ];

  for (const [label, val, minLen, maxLen] of boundedTextChecks) {
    if (typeof val !== 'string' || val.length < minLen || val.length > maxLen) {
      return { ok: false, reason: `invalid_${label}_bounds` };
    }
    if (containsProhibitedCelestialLeak(val, true)) {
      return { ok: false, reason: `prohibited_celestial_pii_in_${label}` };
    }
  }

  if (map.lunarPhaseLabel !== null) {
    if (
      typeof map.lunarPhaseLabel !== 'string' ||
      map.lunarPhaseLabel.length < 1 ||
      map.lunarPhaseLabel.length > 80 ||
      containsProhibitedCelestialLeak(map.lunarPhaseLabel, true)
    ) {
      return { ok: false, reason: 'invalid_or_leaky_lunarPhaseLabel' };
    }
  }

  if (
    !Array.isArray(map.elementalPaletteHexes) ||
    map.elementalPaletteHexes.length < 1 ||
    map.elementalPaletteHexes.length > 4 ||
    !map.elementalPaletteHexes.every((h) => typeof h === 'string' && HEX_COLOR_REGEX.test(h))
  ) {
    return { ok: false, reason: 'invalid_elementalPaletteHexes' };
  }

  if (
    !Array.isArray(map.materialAffinity) ||
    map.materialAffinity.length < 1 ||
    map.materialAffinity.length > 4 ||
    !map.materialAffinity.every(
      (m) =>
        typeof m === 'string' &&
        m.length >= 1 &&
        m.length <= 80 &&
        !containsProhibitedCelestialLeak(m, true)
    )
  ) {
    return { ok: false, reason: 'invalid_materialAffinity' };
  }

  return {
    ok: true,
    value: {
      mode: 'authorized_sanitized',
      sunSign: map.sunSign,
      moonSign: map.moonSign as string | null,
      risingSign: map.risingSign as string | null,
      dominantElement: map.dominantElement as 'Fire' | 'Earth' | 'Air' | 'Water',
      dominantModality: map.dominantModality as 'Cardinal' | 'Fixed' | 'Mutable',
      lunarPhaseLabel: map.lunarPhaseLabel as string | null,
      rulingPlanet: map.rulingPlanet as string,
      archetypalHouse: map.archetypalHouse as string,
      temperamentSummary: map.temperamentSummary as string,
      canonicalSymbolism: map.canonicalSymbolism as string,
      calculatedDataSummary: map.calculatedDataSummary as string,
      elementalPaletteHexes: [...(map.elementalPaletteHexes as string[])],
      materialAffinity: [...(map.materialAffinity as string[])],
      symbolicDisclaimer: map.symbolicDisclaimer as string,
    },
  };
}

export interface ReaderProjectionV2Shape {
  oracularMirror: string;
  expandedReflection: string;
  conclusionThesis: string;
  platesBodyJson: string;
  celestial: StructuralCelestialProjection;
}

export interface PublicationV2ControlShape {
  id: string;
  zineId: string;
  revisionId: string;
  ownerId: string;
  authorHandle: string;
  slug: string;
  visibility: 'public' | 'unlisted' | 'private';
  status: 'published' | 'revoked';
  shareTokenHash: string;
  shareTokenVersion: number;
  title: string;
  subtitle: string;
  tone: string;
  coverAssetId: string;
  coverImageUrl: string;
  activeSurfaces: string[];
  readerProjection: ReaderProjectionV2Shape;
  payloadSha256: string;
  publishedAt: string;
  updatedAt: string;
}

export interface PublicProjectionV2Shape {
  id: string;
  zineId: string;
  revisionId: string;
  ownerId: string;
  authorHandle: string;
  slug: string;
  visibility: 'public' | 'private';
  status: 'published' | 'revoked';
  title: string;
  subtitle: string;
  tone: string;
  coverImageUrl: string;
  activeSurfaces: string[];
  readerProjection: ReaderProjectionV2Shape;
  payloadSha256: string;
  publishedAt: string;
  updatedAt: string;
}

export interface SlugIndexV2Shape {
  slug: string;
  publicationId: string;
  zineId: string;
  ownerId: string;
  visibility: 'public' | 'unlisted' | 'private';
  status: 'active' | 'revoked';
  createdAt: string;
  updatedAt: string;
}

export interface ShareTokenIndexV2Shape {
  tokenHash: string;
  publicationId: string;
  zineId: string;
  ownerId: string;
  tokenVersion: number;
  status: 'active' | 'revoked';
  createdAt: string;
  updatedAt: string;
}

/**
 * Constructs a structurally validated V2 publication bundle from a verified caller and parent Zine.
 *
 * SECURITY INVARIANTS:
 * - Client-supplied `ownerId`, `ownerUid`, `celestialSanitized`, `isSanitized`, and `shareTokenHash`
 *   fields are NEVER trusted and are unconditionally discarded.
 * - Unauthorized Celestial interpretations are rejected unless BOTH `parentZine.celestialAuthorized`
 *   AND `privateCalibration.explicitOptIn && privateCalibration.includedInPublication` are true.
 * - Raw birth dates, birth times, coordinates, and calibration keys are structurally rejected across
 *   both `celestial` and prose fields (`title`, `subtitle`, `oracularMirror`, `platesBodyJson`, etc.).
 */
export function buildVerifiedPublicationBundle(params: {
  caller: VerifiedFirebaseCaller;
  parentZine: {
    id: string;
    ownerId: string;
    celestialAuthorized: boolean;
  };
  privateCalibration: {
    ownerId: string;
    explicitOptIn: boolean;
    includedInPublication: boolean;
  } | null;
  untrustedClientInput: Record<string, unknown>;
  nowIso?: string;
}): {
  publicationRecord: PublicationV2ControlShape;
  slugIndexRecord: SlugIndexV2Shape;
  publicProjectionRecord: PublicProjectionV2Shape | null;
  shareTokenRecord: ShareTokenIndexV2Shape | null;
  rawShareToken: string | null;
} {
  const { caller, parentZine, privateCalibration, untrustedClientInput } = params;
  if (caller.authMode !== 'server_id_token_verified' || !caller.emailVerified) {
    throw new Error('[unverified_caller] Publication requires a verified Firebase ID token.');
  }
  if (parentZine.ownerId !== caller.uid) {
    throw new Error(
      '[zine_ownership_mismatch] Authenticated caller does not own the target parent Zine.'
    );
  }

  // Deliberately ignore untrustedClientInput.ownerId, ownerUid, celestialSanitized, shareTokenHash
  const ownerId = caller.uid;

  const publicationId = String(untrustedClientInput.id || '').trim();
  const revisionId = String(untrustedClientInput.revisionId || '').trim();
  const authorHandle = String(untrustedClientInput.authorHandle || '').trim();
  const slug = String(untrustedClientInput.slug || '').trim();
  const visibility = String(untrustedClientInput.visibility || '').trim() as
    | 'public'
    | 'unlisted'
    | 'private';
  const title = String(untrustedClientInput.title || '').trim();
  const subtitle = String(untrustedClientInput.subtitle || '').trim();
  const tone = String(untrustedClientInput.tone || '').trim();
  const coverAssetId = String(untrustedClientInput.coverAssetId || '').trim();
  const coverImageUrl = String(untrustedClientInput.coverImageUrl || '').trim();

  if (!VALID_ID_REGEX.test(publicationId) || !VALID_ID_REGEX.test(revisionId)) {
    throw new Error('[invalid_publication_identifiers] Invalid publicationId or revisionId.');
  }
  if (!VALID_SLUG_REGEX.test(slug)) {
    throw new Error('[invalid_slug] Publication slug must match ^[a-z0-9][a-z0-9-]{1,95}$.');
  }
  if (visibility !== 'public' && visibility !== 'unlisted' && visibility !== 'private') {
    throw new Error('[invalid_visibility] Visibility must be public, unlisted, or private.');
  }
  if (!authorHandle || authorHandle.length > 60) {
    throw new Error('[invalid_author_handle] Author handle must be 1..60 chars.');
  }
  if (!title || title.length > 200 || subtitle.length > 240) {
    throw new Error('[invalid_title_bounds] Invalid title or subtitle length.');
  }
  if (!VALID_TONES.has(tone)) {
    throw new Error('[invalid_tone] Unsupported editorial tone.');
  }
  if (coverImageUrl.startsWith('data:') || coverImageUrl.length > 2000) {
    throw new Error('[invalid_cover_url] Cover URL must not be a data: URI or exceed 2000 chars.');
  }

  const rawActiveSurfaces = Array.isArray(untrustedClientInput.activeSurfaces)
    ? untrustedClientInput.activeSurfaces
    : [];
  if (
    rawActiveSurfaces.length < 1 ||
    rawActiveSurfaces.length > 15 ||
    !rawActiveSurfaces.every((s) => typeof s === 'string' && VALID_CANONICAL_SURFACES.has(s))
  ) {
    throw new Error('[invalid_active_surfaces] activeSurfaces must contain 1..15 canonical surfaces.');
  }
  const activeSurfaces = rawActiveSurfaces as string[];

  const rawProj =
    untrustedClientInput.readerProjection &&
    typeof untrustedClientInput.readerProjection === 'object' &&
    !Array.isArray(untrustedClientInput.readerProjection)
      ? (untrustedClientInput.readerProjection as Record<string, unknown>)
      : null;
  if (!rawProj) {
    throw new Error('[missing_reader_projection] Missing structured readerProjection map.');
  }

  const oracularMirror = typeof rawProj.oracularMirror === 'string' ? rawProj.oracularMirror : '';
  const expandedReflection =
    typeof rawProj.expandedReflection === 'string' ? rawProj.expandedReflection : '';
  const conclusionThesis =
    typeof rawProj.conclusionThesis === 'string' ? rawProj.conclusionThesis : '';
  const platesBodyJson =
    typeof rawProj.platesBodyJson === 'string' ? rawProj.platesBodyJson : '';

  if (
    !oracularMirror ||
    oracularMirror.length > 1200 ||
    !expandedReflection ||
    expandedReflection.length > 6000 ||
    conclusionThesis.length > 4000 ||
    platesBodyJson.length < 2 ||
    platesBodyJson.length > 180000 ||
    DATA_URI_BINARY_REGEX.test(platesBodyJson)
  ) {
    throw new Error('[invalid_reader_projection_bounds] Reader projection fields violate V2 bounds.');
  }

  if (
    containsProhibitedCelestialLeak(title, false) ||
    containsProhibitedCelestialLeak(subtitle, false) ||
    containsProhibitedCelestialLeak(oracularMirror, true) ||
    containsProhibitedCelestialLeak(expandedReflection, false) ||
    containsProhibitedCelestialLeak(conclusionThesis, false) ||
    containsProhibitedCelestialLeak(platesBodyJson, false)
  ) {
    throw new Error(
      '[prohibited_celestial_pii_leak] Publication prose or plates contain prohibited birth/coordinate calibration data.'
    );
  }

  const celestialValidation = validateStructuralCelestialProjection(
    rawProj.celestial ?? { mode: 'omitted' }
  );
  if (!celestialValidation.ok) {
    throw new Error(
      `[prohibited_celestial_pii_leak] Structural Celestial validation failed: ${celestialValidation.reason}`
    );
  }

  const hasLiveConsent = Boolean(
    parentZine.celestialAuthorized &&
      privateCalibration &&
      privateCalibration.ownerId === ownerId &&
      privateCalibration.explicitOptIn === true &&
      privateCalibration.includedInPublication === true
  );

  if (
    (celestialValidation.value.mode === 'authorized_sanitized' ||
      activeSurfaces.includes('celestial')) &&
    !hasLiveConsent
  ) {
    throw new Error(
      '[unauthorized_celestial_interpretation] Cannot publish Celestial content or surface without explicit Zine and publication opt-in.'
    );
  }

  if (activeSurfaces.includes('celestial') && celestialValidation.value.mode !== 'authorized_sanitized') {
    throw new Error(
      '[inconsistent_celestial_surface] activeSurfaces includes celestial while celestial.mode is omitted.'
    );
  }

  const readerProjection: ReaderProjectionV2Shape = {
    oracularMirror,
    expandedReflection,
    conclusionThesis,
    platesBodyJson,
    celestial: hasLiveConsent ? celestialValidation.value : { mode: 'omitted' },
  };

  const payloadSha256 = createHash('sha256')
    .update(JSON.stringify({ title, subtitle, tone, activeSurfaces, readerProjection }), 'utf8')
    .digest('hex');

  const nowIso = params.nowIso || new Date().toISOString();
  let rawShareToken: string | null = null;
  let shareTokenHash = '';
  let shareTokenVersion = 0;
  let shareTokenRecord: ShareTokenIndexV2Shape | null = null;

  if (visibility === 'unlisted') {
    rawShareToken = generateHighEntropyShareToken();
    shareTokenHash = hashShareTokenSha256(rawShareToken);
    shareTokenVersion = 1;
    shareTokenRecord = {
      tokenHash: shareTokenHash,
      publicationId,
      zineId: parentZine.id,
      ownerId,
      tokenVersion: shareTokenVersion,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  const publicationRecord: PublicationV2ControlShape = {
    id: publicationId,
    zineId: parentZine.id,
    revisionId,
    ownerId,
    authorHandle,
    slug,
    visibility,
    status: 'published',
    shareTokenHash,
    shareTokenVersion,
    title,
    subtitle,
    tone,
    coverAssetId,
    coverImageUrl,
    activeSurfaces,
    readerProjection,
    payloadSha256,
    publishedAt: nowIso,
    updatedAt: nowIso,
  };

  const slugIndexRecord: SlugIndexV2Shape = {
    slug,
    publicationId,
    zineId: parentZine.id,
    ownerId,
    visibility,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const publicProjectionRecord: PublicProjectionV2Shape | null =
    visibility === 'public'
      ? {
          id: publicationId,
          zineId: parentZine.id,
          revisionId,
          ownerId,
          authorHandle,
          slug,
          visibility: 'public',
          status: 'published',
          title,
          subtitle,
          tone,
          coverImageUrl,
          activeSurfaces,
          readerProjection,
          payloadSha256,
          publishedAt: nowIso,
          updatedAt: nowIso,
        }
      : null;

  return {
    publicationRecord,
    slugIndexRecord,
    publicProjectionRecord,
    shareTokenRecord,
    rawShareToken,
  };
}

/**
 * Serializes a ZineContent's plates, EditorialBlueprint, ResearchIntelligence,
 * InformationStacks, source provenance, epistemicSummaries, and cluster relationships
 * into a V2-compliant `platesBodyJson` string (<= 180,000 chars, zero `data:` URIs,
 * zero unsupported sourceIds, zero Celestial PII).
 * Note: PoC helper only — V2 production writes remain disabled pending authorization.
 */
export function serializeZineIntelligenceForV2Projection(
  rawContent: ZineContent
): string {
  const clean = sanitizeZineProvenanceAndCitations(rawContent);
  const stripDataUrl = (url?: string | null) =>
    url && !url.startsWith('data:') ? url : undefined;

  const payload = {
    schemaVersion: 'v2_projection_1.0',
    title: clean.title,
    pages: (clean.pages || []).map((p) => ({
      id: p.id,
      pageNumber: p.pageNumber,
      layoutType: p.layoutType,
      headline: p.headline,
      subhead: p.subhead,
      bodyCopy: p.bodyCopy,
      imagePrompt: p.imagePrompt,
      originalMediaUrl: stripDataUrl(p.originalMediaUrl),
      informationStackIds: p.informationStackIds,
      epistemicSummary: p.epistemicSummary,
      groundingCitations: p.groundingCitations,
      groundingSources: p.groundingSources,
      tactileLedger: p.tactileLedger,
    })),
    editorialBlueprint:
      clean.editorialBlueprint || clean.researchIntelligence?.blueprint,
    researchIntelligence: clean.researchIntelligence,
    culturalAtlas: clean.culturalAtlas,
    semioticTouchpoints: clean.semioticTouchpoints
      ? {
          ...clean.semioticTouchpoints,
          object: {
            ...clean.semioticTouchpoints.object,
            imageUrl: stripDataUrl(clean.semioticTouchpoints.object.imageUrl),
          },
        }
      : undefined,
    screenwritePlate: clean.screenwritePlate
      ? {
          ...clean.screenwritePlate,
          imageUrl: stripDataUrl(clean.screenwritePlate.imageUrl),
        }
      : undefined,
    conclusionPlate: clean.conclusionPlate
      ? {
          ...clean.conclusionPlate,
          imageUrl: stripDataUrl(clean.conclusionPlate.imageUrl),
        }
      : undefined,
    mirrorSpecimenPlate: clean.mirrorSpecimenPlate
      ? {
          ...clean.mirrorSpecimenPlate,
        }
      : undefined,
  };

  const json = JSON.stringify(payload);
  if (json.length > 180_000) {
    throw new Error('Serialized V2 readerProjection exceeds 180,000-character limit.');
  }
  return json;
}

/**
 * Parses and re-validates a V2 `readerProjection.platesBodyJson` payload,
 * restoring sanitized pages, EditorialBlueprint, ResearchIntelligence,
 * InformationStacks, source provenance, epistemicSummaries, and relationships.
 */
export function parseV2ReaderProjectionIntelligence(platesBodyJson: string): {
  pages: ZineContent['pages'];
  editorialBlueprint?: ZineContent['editorialBlueprint'];
  researchIntelligence?: ZineContent['researchIntelligence'];
  culturalAtlas?: ZineContent['culturalAtlas'];
} {
  const parsed = JSON.parse(platesBodyJson || '{}');
  const stubTombstone = {
    title: 'Projected Edition',
    temporal_range: '2026 Archive',
    materials: 'Projected digital edition',
    source: 'Mimi V2 Projection',
    accession_note: 'V2_PROJ',
  };
  if (Array.isArray(parsed)) {
    const sanitized = sanitizeZineProvenanceAndCitations({
      title: 'Projected Edition',
      tombstone: stubTombstone,
      oracular_mirror: '',
      expanded_reflection: '',
      voiceoverScript: '',
      ambientDirection: '',
      pages: parsed,
    });
    return { pages: sanitized.pages };
  }

  const sanitized = sanitizeZineProvenanceAndCitations({
    title: String(parsed.title || 'Projected Edition'),
    tombstone: stubTombstone,
    oracular_mirror: '',
    expanded_reflection: '',
    voiceoverScript: '',
    ambientDirection: '',
    pages: Array.isArray(parsed.pages) ? parsed.pages : [],
    editorialBlueprint: parsed.editorialBlueprint,
    researchIntelligence: parsed.researchIntelligence,
    culturalAtlas:
      parsed.culturalAtlas ||
      (parsed.researchIntelligence
        ? projectCulturalAtlasFromIntelligence(
            parsed.researchIntelligence,
            parsed.title
          )
        : undefined),
  });

  return {
    pages: sanitized.pages,
    editorialBlueprint: sanitized.editorialBlueprint,
    researchIntelligence: sanitized.researchIntelligence,
    culturalAtlas: sanitized.culturalAtlas,
  };
}

/**
 * Rotates an unlisted publication's share token atomically: invalidates the previous token hash,
 * increments `shareTokenVersion`, and mints a fresh 256-bit `shr_` capability token.
 */
export function rotatePublicationShareToken(params: {
  caller: VerifiedFirebaseCaller;
  existingPublication: PublicationV2ControlShape;
  existingShareTokenRecord: ShareTokenIndexV2Shape;
  nowIso?: string;
}): {
  rawNewShareToken: string;
  updatedPublication: PublicationV2ControlShape;
  revokedOldShareTokenRecord: ShareTokenIndexV2Shape;
  newShareTokenRecord: ShareTokenIndexV2Shape;
} {
  const { caller, existingPublication, existingShareTokenRecord } = params;
  if (caller.authMode !== 'server_id_token_verified' || !caller.emailVerified) {
    throw new Error('[unverified_caller] Share-token rotation requires a verified Firebase ID token.');
  }
  if (existingPublication.ownerId !== caller.uid) {
    throw new Error('[publication_owner_required] Only the publication owner can rotate share tokens.');
  }
  if (
    existingPublication.visibility !== 'unlisted' ||
    existingPublication.status !== 'published'
  ) {
    throw new Error(
      '[invalid_publication_state] Share tokens can only be rotated on active unlisted publications.'
    );
  }

  const nowIso = params.nowIso || new Date().toISOString();
  const rawNewShareToken = generateHighEntropyShareToken();
  const newTokenHash = hashShareTokenSha256(rawNewShareToken);
  const nextVersion = existingPublication.shareTokenVersion + 1;

  return {
    rawNewShareToken,
    updatedPublication: {
      ...existingPublication,
      shareTokenHash: newTokenHash,
      shareTokenVersion: nextVersion,
      updatedAt: nowIso,
    },
    revokedOldShareTokenRecord: {
      ...existingShareTokenRecord,
      status: 'revoked',
      updatedAt: nowIso,
    },
    newShareTokenRecord: {
      tokenHash: newTokenHash,
      publicationId: existingPublication.id,
      zineId: existingPublication.zineId,
      ownerId: existingPublication.ownerId,
      tokenVersion: nextVersion,
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  };
}

export class PublicProjectionCache {
  private readonly byPublicationId = new Map<string, PublicProjectionV2Shape>();
  private readonly pubIdBySlug = new Map<string, string>();

  set(projection: PublicProjectionV2Shape): void {
    if (projection.visibility !== 'public' || projection.status !== 'published') {
      return;
    }
    this.byPublicationId.set(projection.id, structuredClone(projection));
    this.pubIdBySlug.set(projection.slug, projection.id);
  }

  getBySlug(slug: string): PublicProjectionV2Shape | null {
    const pubId = this.pubIdBySlug.get(slug);
    if (!pubId) return null;
    const hit = this.byPublicationId.get(pubId);
    if (!hit || hit.slug !== slug || hit.status !== 'published' || hit.visibility !== 'public') {
      this.pubIdBySlug.delete(slug);
      return null;
    }
    return structuredClone(hit);
  }

  evictByPublication(publicationId: string, oldSlug?: string): void {
    const existing = this.byPublicationId.get(publicationId);
    if (existing) {
      this.pubIdBySlug.delete(existing.slug);
      this.byPublicationId.delete(publicationId);
    }
    if (oldSlug) {
      this.pubIdBySlug.delete(oldSlug);
    }
  }

  evictByZine(zineId: string): void {
    for (const [pubId, proj] of this.byPublicationId.entries()) {
      if (proj.zineId === zineId) {
        this.pubIdBySlug.delete(proj.slug);
        this.byPublicationId.delete(pubId);
      }
    }
  }
}

export interface V2PublicationStoreReader {
  getPublicSlugIndex(slug: string): Promise<SlugIndexV2Shape | null>;
  getPublicProjection(publicationId: string): Promise<PublicProjectionV2Shape | null>;
  getLiveCelestialConsent(zineId: string, ownerId: string): Promise<boolean>;
  /** Privileged target-project reader for `/share_tokens_v2` & `/publications_v2` (unlisted gate). */
  getTrustedShareTokenRecord?(tokenHash: string): Promise<ShareTokenIndexV2Shape | null>;
  getTrustedPublicationControlRecord?(
    publicationId: string
  ): Promise<PublicationV2ControlShape | null>;
  /** Owner-delegated reader for `/publications_v2/{publicationId}` (`private` retrieval). */
  getOwnerPublicationRecord?(
    publicationId: string,
    caller: VerifiedFirebaseCaller
  ): Promise<PublicationV2ControlShape | null>;
}

export type PublicationResolutionResponse =
  | {
      ok: true;
      httpStatus: 200;
      accessTier: 'public' | 'unlisted' | 'private';
      projection: PublicProjectionV2Shape;
    }
  | {
      ok: false;
      httpStatus: 404 | 503;
      reason:
        | 'not_found'
        | 'invalid_share_token'
        | 'revoked_or_deleted'
        | 'celestial_consent_revoked'
        | 'unlisted_server_credential_unavailable';
    };

function toReaderSafeProjection(pub: PublicationV2ControlShape): PublicProjectionV2Shape {
  return {
    id: pub.id,
    zineId: pub.zineId,
    revisionId: pub.revisionId,
    ownerId: pub.ownerId,
    authorHandle: pub.authorHandle,
    slug: pub.slug,
    visibility: pub.visibility === 'public' ? 'public' : 'private',
    status: pub.status,
    title: pub.title,
    subtitle: pub.subtitle,
    tone: pub.tone,
    coverImageUrl: pub.coverImageUrl,
    activeSurfaces: [...pub.activeSurfaces],
    readerProjection: structuredClone(pub.readerProjection),
    payloadSha256: pub.payloadSha256,
    publishedAt: pub.publishedAt,
    updatedAt: pub.updatedAt,
  };
}

/**
 * Enforces the 4-tier V2 Publication Access Policy across cached and persisted projections:
 * - `public`: anonymous retrieval via approved `/public_projections_v2` + live Celestial consent recheck.
 * - `unlisted`: requires high-entropy `shr_` capability token verified by trusted target-project server gate.
 * - `private`: strictly owner-only (`caller.uid === publication.ownerId`).
 * - `revoked` / deleted: returns `404` across every route and evicts stale cache entries.
 */
export async function resolveV2PublicationAccess(
  request:
    | { routeKind: 'slug'; slug: string }
    | { routeKind: 'share_token'; shareToken: string }
    | { routeKind: 'owner_private'; publicationId: string; caller: VerifiedFirebaseCaller | null },
  deps: {
    store: V2PublicationStoreReader;
    cache: PublicProjectionCache;
    capabilityReport: ServerDatabaseCapabilityReport;
  }
): Promise<PublicationResolutionResponse> {
  const { store, cache, capabilityReport } = deps;

  if (request.routeKind === 'slug') {
    if (!VALID_SLUG_REGEX.test(request.slug)) {
      return { ok: false, httpStatus: 404, reason: 'not_found' };
    }

    const slugDoc = await store.getPublicSlugIndex(request.slug);
    if (!slugDoc || slugDoc.status !== 'active' || slugDoc.visibility !== 'public') {
      cache.evictByPublication(slugDoc?.publicationId || '', request.slug);
      return { ok: false, httpStatus: 404, reason: 'not_found' };
    }

    const persisted = await store.getPublicProjection(slugDoc.publicationId);
    if (
      !persisted ||
      persisted.status !== 'published' ||
      persisted.visibility !== 'public' ||
      persisted.slug !== request.slug
    ) {
      cache.evictByPublication(slugDoc.publicationId, request.slug);
      return { ok: false, httpStatus: 404, reason: 'revoked_or_deleted' };
    }

    const candidate = cache.getBySlug(request.slug) || persisted;
    if (candidate.readerProjection.celestial.mode === 'authorized_sanitized') {
      const liveConsent = await store.getLiveCelestialConsent(
        candidate.zineId,
        candidate.ownerId
      );
      if (!liveConsent) {
        cache.evictByPublication(candidate.id, request.slug);
        return { ok: false, httpStatus: 404, reason: 'celestial_consent_revoked' };
      }
    }

    cache.set(persisted);
    return {
      ok: true,
      httpStatus: 200,
      accessTier: 'public',
      projection: persisted,
    };
  }

  if (request.routeKind === 'share_token') {
    if (!isValidHighEntropyShareToken(request.shareToken)) {
      return { ok: false, httpStatus: 404, reason: 'invalid_share_token' };
    }

    try {
      assertNoSandboxAdcFallback(capabilityReport, 'unlisted_share_token_lookup');
    } catch {
      return {
        ok: false,
        httpStatus: 503,
        reason: 'unlisted_server_credential_unavailable',
      };
    }

    if (!store.getTrustedShareTokenRecord || !store.getTrustedPublicationControlRecord) {
      return {
        ok: false,
        httpStatus: 503,
        reason: 'unlisted_server_credential_unavailable',
      };
    }

    const tokenHash = hashShareTokenSha256(request.shareToken);
    const tokenLedger = await store.getTrustedShareTokenRecord(tokenHash);
    if (!tokenLedger || tokenLedger.status !== 'active') {
      return { ok: false, httpStatus: 404, reason: 'not_found' };
    }

    const controlPub = await store.getTrustedPublicationControlRecord(tokenLedger.publicationId);
    if (
      !controlPub ||
      controlPub.status !== 'published' ||
      controlPub.visibility !== 'unlisted' ||
      controlPub.shareTokenVersion !== tokenLedger.tokenVersion ||
      !verifyShareTokenConstantTime(request.shareToken, controlPub.shareTokenHash)
    ) {
      return { ok: false, httpStatus: 404, reason: 'revoked_or_deleted' };
    }

    if (controlPub.readerProjection.celestial.mode === 'authorized_sanitized') {
      const liveConsent = await store.getLiveCelestialConsent(
        controlPub.zineId,
        controlPub.ownerId
      );
      if (!liveConsent) {
        return { ok: false, httpStatus: 404, reason: 'celestial_consent_revoked' };
      }
    }

    return {
      ok: true,
      httpStatus: 200,
      accessTier: 'unlisted',
      projection: toReaderSafeProjection(controlPub),
    };
  }

  // routeKind === 'owner_private'
  if (
    !request.caller ||
    request.caller.authMode !== 'server_id_token_verified' ||
    !VALID_ID_REGEX.test(request.publicationId) ||
    !store.getOwnerPublicationRecord
  ) {
    return { ok: false, httpStatus: 404, reason: 'not_found' };
  }

  const ownerDoc = await store.getOwnerPublicationRecord(request.publicationId, request.caller);
  if (!ownerDoc || ownerDoc.ownerId !== request.caller.uid || ownerDoc.status === 'revoked') {
    return { ok: false, httpStatus: 404, reason: 'not_found' };
  }

  return {
    ok: true,
    httpStatus: 200,
    accessTier: 'private',
    projection: toReaderSafeProjection(ownerDoc),
  };
}

// ============================================================================
// SECTION D: FIRESTORE V1 REST CLIENT (NAMED `memeindex` DB + TRANSACTIONS)
// ============================================================================

export interface FirestoreRestResponse<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  authorizationMode: 'anonymous_public_read' | 'user_delegated_bearer';
  data?: T;
  errorMessage?: string;
}

export interface FirestoreRestClientOptions {
  projectId?: string;
  databaseId?: string;
  /** Defaults to `https://firestore.googleapis.com/v1`; override with `http://127.0.0.1:<port>/v1` for Emulator tests */
  baseApiUrl?: string;
  /** Strictly for local Java Firestore Emulator testing when the emulator serves `(default)` */
  allowEmulatorDefaultDb?: boolean;
  fetchImpl?: typeof fetch;
}

function resolveVerifiedUserBearerToken(
  verifiedCallerOrToken: VerifiedFirebaseCaller | string,
  requireEmailVerifiedForMutation: boolean
): { ok: true; token: string } | { ok: false; status: number; message: string } {
  if (typeof verifiedCallerOrToken === 'string') {
    const trimmed = verifiedCallerOrToken.trim();
    if (!trimmed) {
      return {
        ok: false,
        status: 401,
        message: 'User-delegated Firestore REST request requires a non-empty Firebase ID token.',
      };
    }
    if (trimmed.startsWith('ya29.') || trimmed.includes('sandbox_adc')) {
      return {
        ok: false,
        status: 403,
        message:
          'Refusing ambient OAuth2 / sandbox ADC access token on user-delegated Firestore REST path.',
      };
    }
    return { ok: true, token: trimmed };
  }

  if (verifiedCallerOrToken.authMode !== 'server_id_token_verified' || !verifiedCallerOrToken.rawToken) {
    return {
      ok: false,
      status: 401,
      message: 'Invalid VerifiedFirebaseCaller object.',
    };
  }
  if (requireEmailVerifiedForMutation && !verifiedCallerOrToken.emailVerified) {
    return {
      ok: false,
      status: 403,
      message: 'Firestore write/transaction requires email_verified == true.',
    };
  }
  return { ok: true, token: verifiedCallerOrToken.rawToken };
}

/**
 * Firestore v1 REST Authorization Client (0A-3E Hardened).
 *
 * Enforces:
 * 1. Production requests MUST target named database `memeindex` (`(default)` is rejected).
 * 2. `getPublicDocument` omits `Authorization` (`request.auth == null`) and is restricted to
 *    approved public projection & public slug index reads.
 * 3. `getUserScopedDocument`, `commitUserScopedWrites`, and `beginUserTransaction` /
 *    `commitUserTransaction` / `rollbackUserTransaction` forward a verified user Bearer ID token
 *    and reject ambient sandbox OAuth2/ADC tokens (`ya29.*` / `sandbox_adc*`).
 */
export function createFirestoreRestClient(options: FirestoreRestClientOptions = {}) {
  const projectId = options.projectId || DEFAULT_FIREBASE_PROJECT_ID;
  const databaseId = options.databaseId || DEFAULT_FIRESTORE_DATABASE_ID;
  const baseApiUrl = (options.baseApiUrl || 'https://firestore.googleapis.com/v1').replace(
    /\/$/,
    ''
  );
  assertTargetDatabaseIsMemeindex(databaseId, {
    baseApiUrl,
    allowEmulatorDefaultDb: options.allowEmulatorDefaultDb,
  });

  const fetchFn = options.fetchImpl || fetch;

  const documentsRoot = `${baseApiUrl}/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;

  const normalizeRelPath = (docPath: string): string => {
    const clean = docPath.replace(/^\/+/, '').trim();
    if (!clean || clean.includes('..')) {
      throw new Error(`Invalid Firestore document path: "${docPath}"`);
    }
    return clean;
  };

  return {
    documentsRoot,
    projectId,
    databaseId,

    async getPublicDocument(
      docPath: string,
      transactionId?: string
    ): Promise<FirestoreRestResponse> {
      const rel = normalizeRelPath(docPath);
      const txQuery = transactionId ? `?transaction=${encodeURIComponent(transactionId)}` : '';
      const res = await fetchFn(`${documentsRoot}/${rel}${txQuery}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          authorizationMode: 'anonymous_public_read',
          errorMessage: body?.error?.message || `Firestore REST returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: res.status,
        authorizationMode: 'anonymous_public_read',
        data: body,
      };
    },

    async getUserScopedDocument(
      docPath: string,
      verifiedCallerOrToken: VerifiedFirebaseCaller | string,
      transactionId?: string
    ): Promise<FirestoreRestResponse> {
      const resolved = resolveVerifiedUserBearerToken(verifiedCallerOrToken, false);
      if (!resolved.ok) {
        return {
          ok: false,
          status: resolved.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: resolved.message,
        };
      }
      const rel = normalizeRelPath(docPath);
      const txQuery = transactionId ? `?transaction=${encodeURIComponent(transactionId)}` : '';
      const res = await fetchFn(`${documentsRoot}/${rel}${txQuery}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${resolved.token}`,
        },
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: body?.error?.message || `Firestore REST returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: res.status,
        authorizationMode: 'user_delegated_bearer',
        data: body,
      };
    },

    async commitUserScopedWrites(
      writes: Record<string, unknown>[],
      verifiedCallerOrToken: VerifiedFirebaseCaller | string
    ): Promise<FirestoreRestResponse> {
      const resolved = resolveVerifiedUserBearerToken(verifiedCallerOrToken, true);
      if (!resolved.ok) {
        return {
          ok: false,
          status: resolved.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: resolved.message,
        };
      }
      const res = await fetchFn(`${documentsRoot}:commit`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolved.token}`,
        },
        body: JSON.stringify({ writes }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: body?.error?.message || `Firestore REST commit returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: res.status,
        authorizationMode: 'user_delegated_bearer',
        data: body,
      };
    },

    async beginUserTransaction(
      verifiedCallerOrToken: VerifiedFirebaseCaller | string,
      readOnly = false
    ): Promise<FirestoreRestResponse<{ transaction: string }>> {
      const resolved = resolveVerifiedUserBearerToken(verifiedCallerOrToken, !readOnly);
      if (!resolved.ok) {
        return {
          ok: false,
          status: resolved.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: resolved.message,
        };
      }
      const optionsBody = readOnly ? { readOnly: {} } : { readWrite: {} };
      const res = await fetchFn(`${documentsRoot}:beginTransaction`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolved.token}`,
        },
        body: JSON.stringify({ options: optionsBody }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok || typeof body?.transaction !== 'string') {
        return {
          ok: false,
          status: res.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage:
            body?.error?.message || `Firestore REST beginTransaction returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: res.status,
        authorizationMode: 'user_delegated_bearer',
        data: { transaction: body.transaction },
      };
    },

    async commitUserTransaction(
      transactionId: string,
      writes: Record<string, unknown>[],
      verifiedCallerOrToken: VerifiedFirebaseCaller | string
    ): Promise<FirestoreRestResponse> {
      const resolved = resolveVerifiedUserBearerToken(verifiedCallerOrToken, true);
      if (!resolved.ok) {
        return {
          ok: false,
          status: resolved.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: resolved.message,
        };
      }
      if (!transactionId || !transactionId.trim()) {
        return {
          ok: false,
          status: 400,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: 'Missing Firestore transaction identifier.',
        };
      }
      const res = await fetchFn(`${documentsRoot}:commit`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolved.token}`,
        },
        body: JSON.stringify({ transaction: transactionId, writes }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage:
            body?.error?.message || `Firestore REST transactional commit returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: res.status,
        authorizationMode: 'user_delegated_bearer',
        data: body,
      };
    },

    async rollbackUserTransaction(
      transactionId: string,
      verifiedCallerOrToken: VerifiedFirebaseCaller | string
    ): Promise<FirestoreRestResponse> {
      const resolved = resolveVerifiedUserBearerToken(verifiedCallerOrToken, false);
      if (!resolved.ok) {
        return {
          ok: false,
          status: resolved.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage: resolved.message,
        };
      }
      const res = await fetchFn(`${documentsRoot}:rollback`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolved.token}`,
        },
        body: JSON.stringify({ transaction: transactionId }),
      });
      const body = (await res.json().catch(() => ({}))) as Record<string, any>;
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          authorizationMode: 'user_delegated_bearer',
          errorMessage:
            body?.error?.message || `Firestore REST rollback returned HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: res.status,
        authorizationMode: 'user_delegated_bearer',
        data: body,
      };
    },
  };
}
