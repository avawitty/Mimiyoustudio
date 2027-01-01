import { deleteDoc, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { TailorCalibrationInput, UserProfile, ZineMetadata } from '../types';
import {
  buildDefaultUserStandConfig,
  DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
  formatIssnSerial,
  isCustomDomainVerified,
  normalizeStandDomain,
  normalizeStandHandle,
  resolveActiveStandTheme,
  sanitizeSafeHttpUrl,
  summarizeZineForStand,
  type PublicStandEditionSummary,
  type PublicStandHandshakeCard,
  type PublicStandSnapshot,
  type UserStandConfig,
} from '../utils/standConfig';
import { getLocalZines } from './localArchive';
import { sanitizeTasteReadingForStand } from '../utils/tasteReading';

const LOCAL_STAND_KEY_PREFIX = 'mimi_stand_config_v1:';
const STAND_UPDATED_EVENT = 'mimi:stand-config-updated';

function getLocalStandKey(uid: string): string {
  return `${LOCAL_STAND_KEY_PREFIX}${uid || 'ghost_user'}`;
}

function readLocalStandConfig(uid: string): UserStandConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getLocalStandKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as UserStandConfig;
    }
  } catch {
    // ignore corrupted local storage
  }
  return null;
}

function writeLocalStandConfig(uid: string, config: UserStandConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLocalStandKey(uid), JSON.stringify(config));
    window.dispatchEvent(
      new CustomEvent(STAND_UPDATED_EVENT, { detail: { uid, config } })
    );
  } catch {
    // ignore quota errors
  }
}

export function subscribeStandConfigUpdated(
  listener: (detail: { uid: string; config: UserStandConfig }) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<{ uid: string; config: UserStandConfig }>;
    if (custom?.detail?.config) {
      listener(custom.detail);
    }
  };
  window.addEventListener(STAND_UPDATED_EVENT, handler);
  return () => window.removeEventListener(STAND_UPDATED_EVENT, handler);
}

export function sanitizeStandConfigPayload(
  raw: Partial<UserStandConfig>,
  uid: string,
  profile?: UserProfile | null,
  calibration?: TailorCalibrationInput | null
): UserStandConfig {
  const base = buildDefaultUserStandConfig(uid, profile, calibration);
  const handle = normalizeStandHandle(raw.handle || profile?.handle || base.handle) || 'curator';
  const outboundLinks = Array.isArray(raw.outboundLinks)
    ? raw.outboundLinks
        .map((link) => ({
          label: String(link?.label || '').trim().slice(0, 48),
          url: sanitizeSafeHttpUrl(link?.url),
        }))
        .filter((link) => link.label && link.url)
        .slice(0, 6)
    : base.outboundLinks;

  const customDomainRaw = raw.customDomain || base.customDomain;
  const cleanDomain = normalizeStandDomain(customDomainRaw.domain || '');

  return {
    ownerId: uid,
    handle,
    publicationTitle:
      String(raw.publicationTitle || base.publicationTitle).trim().slice(0, 120) ||
      base.publicationTitle,
    curatorStatement: String(
      raw.curatorStatement !== undefined ? raw.curatorStatement : base.curatorStatement
    )
      .trim()
      .slice(0, 320),
    outboundLinks,
    layoutMode:
      raw.layoutMode === 'archive_index' || raw.layoutMode === 'gallery_table'
        ? raw.layoutMode
        : 'broadsheet',
    pinnedIssueSlug: String(raw.pinnedIssueSlug || '').trim().slice(0, 120),
    syncWithBrandLikeness:
      typeof raw.syncWithBrandLikeness === 'boolean'
        ? raw.syncWithBrandLikeness
        : base.syncWithBrandLikeness,
    themeOverride: {
      ...base.themeOverride,
      ...(raw.themeOverride || {}),
    },
    customDomain: {
      domain: cleanDomain,
      status:
        cleanDomain &&
        (customDomainRaw.status === 'pending_dns' ||
          customDomainRaw.status === 'verified_ssl_provisioning' ||
          customDomainRaw.status === 'active_https')
          ? customDomainRaw.status
          : cleanDomain
          ? 'pending_dns'
          : 'unconfigured',
      cnameHost: String(customDomainRaw.cnameHost || '').trim().slice(0, 120),
      cnameTarget:
        String(customDomainRaw.cnameTarget || DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET)
          .trim()
          .slice(0, 180) || DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
      txtHost: String(customDomainRaw.txtHost || '_mimi-verify').trim().slice(0, 120),
      txtValue: String(customDomainRaw.txtValue || '').trim().slice(0, 120),
      verifiedAt: customDomainRaw.verifiedAt || null,
      lastCheckedAt: customDomainRaw.lastCheckedAt || null,
      lastCheckDetail: customDomainRaw.lastCheckDetail
        ? String(customDomainRaw.lastCheckDetail).slice(0, 260)
        : null,
    },
    ogConfig: {
      mode: raw.ogConfig?.mode === 'custom' ? 'custom' : 'brand_likeness',
      customTitle: String(raw.ogConfig?.customTitle || '').trim().slice(0, 120),
      customDescription: String(raw.ogConfig?.customDescription || '').trim().slice(0, 280),
      customImageUrl: sanitizeSafeHttpUrl(raw.ogConfig?.customImageUrl || '') ||
        (typeof raw.ogConfig?.customImageUrl === 'string' &&
        raw.ogConfig.customImageUrl.startsWith('data:image/') &&
        raw.ogConfig.customImageUrl.length <= 28000
          ? raw.ogConfig.customImageUrl
          : ''),
    },
    updatedAt: new Date().toISOString(),
  };
}

function buildPublicStandHandshakeCard(
  profile: UserProfile | null | undefined,
  cleanHandle: string,
  options?: { includeSvg?: boolean }
): PublicStandHandshakeCard | null {
  if (!profile?.tasteReadingProfile) return null;
  const sanitizedReading = sanitizeTasteReadingForStand(profile.tasteReadingProfile, options);
  if (!sanitizedReading) return null;
  if (sanitizedReading.showOnHandshakeCard === false && sanitizedReading.showOnStand !== true) {
    return null;
  }

  const safeAvatarUrl = sanitizeSafeHttpUrl(profile.photoURL || '') || undefined;
  const celestial = profile.celestialProfile;
  const celestialLine = celestial
    ? [
        celestial.sunSign ? `${celestial.sunSign} Sun` : null,
        celestial.moonSign ? `${celestial.moonSign} Moon` : null,
        celestial.risingSign ? `${celestial.risingSign} Rising` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  return {
    enabled: true,
    displayName: String(
      sanitizedReading.displayName || profile.displayName || `@${cleanHandle}`
    ).slice(0, 80),
    handle: cleanHandle,
    ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
    ...(profile.isSwan ? { isSwan: true } : {}),
    ...(celestialLine ? { celestialLine: celestialLine.slice(0, 100) } : {}),
    tasteReading: {
      ...sanitizedReading,
      curatorHandle: cleanHandle,
    },
  };
}

export function buildPublicStandSnapshot(
  config: UserStandConfig,
  profile?: UserProfile | null,
  calibration?: TailorCalibrationInput | null
): PublicStandSnapshot {
  const resolvedTheme = resolveActiveStandTheme(config, profile, calibration);
  const cleanHandle = normalizeStandHandle(config.handle || profile?.handle || 'curator') || 'curator';
  const handshakeCard = profile
    ? buildPublicStandHandshakeCard(profile, cleanHandle, { includeSvg: true })
    : null;
  return {
    ownerId: config.ownerId,
    handle: cleanHandle,
    issnSerial: formatIssnSerial(cleanHandle),
    publicationTitle: config.publicationTitle,
    curatorStatement: config.curatorStatement,
    outboundLinks: config.outboundLinks,
    layoutMode: config.layoutMode,
    pinnedIssueSlug: config.pinnedIssueSlug || undefined,
    resolvedTheme,
    customDomain: config.customDomain.domain
      ? {
          domain: config.customDomain.domain,
          status: config.customDomain.status,
        }
      : null,
    ogConfig: config.ogConfig,
    ...(handshakeCard !== null ? { handshakeCard } : { handshakeCard: null }),
    updatedAt: config.updatedAt,
  };
}

export async function loadUserStandConfig(
  uid: string,
  profile?: UserProfile | null,
  calibration?: TailorCalibrationInput | null
): Promise<UserStandConfig> {
  const local = readLocalStandConfig(uid);
  const signedInUid = auth?.currentUser?.uid;

  if (db && signedInUid && signedInUid === uid && !uid.startsWith('ghost_')) {
    const ref = doc(db, 'users', uid, 'standConfig', 'default');
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        if (typeof data?.payload === 'string') {
          const parsed = JSON.parse(data.payload) as Partial<UserStandConfig>;
          const hydrated = sanitizeStandConfigPayload(parsed, uid, profile, calibration);
          writeLocalStandConfig(uid, hydrated);
          return hydrated;
        }
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, `users/${uid}/standConfig/default`);
      } catch {
        // Fallback to local/default gracefully in preview or offline mode
      }
    }
  }

  return sanitizeStandConfigPayload(local || {}, uid, profile, calibration);
}

async function getBearerAuthHeader(): Promise<Record<string, string>> {
  try {
    const token = await auth?.currentUser?.getIdToken?.();
    if (token) return { Authorization: `Bearer ${token}` };
  } catch {
    // unauthenticated / ghost fallback
  }
  return {};
}

export async function saveUserStandConfig(
  config: UserStandConfig,
  options?: {
    profile?: UserProfile | null;
    calibration?: TailorCalibrationInput | null;
    previousDomain?: string;
    editions?: ZineMetadata[];
  }
): Promise<UserStandConfig> {
  const uid = config.ownerId || auth?.currentUser?.uid || 'ghost_user';
  const sanitized = sanitizeStandConfigPayload(
    config,
    uid,
    options?.profile,
    options?.calibration
  );
  writeLocalStandConfig(uid, sanitized);

  let snapshot = buildPublicStandSnapshot(
    sanitized,
    options?.profile,
    options?.calibration
  );
  let serializedSnapshot = JSON.stringify(snapshot);
  // Keep public_stands.payload safely under Firestore's 40,000-byte validation limit
  if (serializedSnapshot.length > 39000 && snapshot.handshakeCard?.tasteReading?.foundryPlate?.previewSvgDataUri) {
    const compactCard = options?.profile
      ? buildPublicStandHandshakeCard(options.profile, snapshot.handle, { includeSvg: false })
      : null;
    snapshot = {
      ...snapshot,
      handshakeCard: compactCard,
    };
    serializedSnapshot = JSON.stringify(snapshot);
  }
  const serializedConfig = JSON.stringify(sanitized).slice(0, 39500);
  serializedSnapshot = serializedSnapshot.slice(0, 39500);

  const signedInUid = auth?.currentUser?.uid;
  if (db && signedInUid && signedInUid === uid && !uid.startsWith('ghost_')) {
    const prevDomain = normalizeStandDomain(options?.previousDomain || '');
    const nextDomain = normalizeStandDomain(sanitized.customDomain.domain || '');

    // Commit owner standConfig, public stand projection, and active custom domain route atomically
    const batch = writeBatch(db);
    const configPath = `users/${uid}/standConfig/default`;

    batch.set(doc(db, 'users', uid, 'standConfig', 'default'), {
      ownerId: uid,
      handle: sanitized.handle,
      publicationTitle: sanitized.publicationTitle,
      layoutMode: sanitized.layoutMode,
      syncWithBrandLikeness: sanitized.syncWithBrandLikeness,
      customDomain: sanitized.customDomain.domain || '',
      customDomainStatus: sanitized.customDomain.status,
      payload: serializedConfig,
      schemaVersion: 1,
      updatedAt: serverTimestamp(),
    });

    if (sanitized.handle.length >= 3) {
      batch.set(doc(db, 'public_stands', sanitized.handle), {
        ownerId: uid,
        handle: sanitized.handle,
        publicationTitle: sanitized.publicationTitle,
        layoutMode: sanitized.layoutMode,
        customDomain: sanitized.customDomain.domain || '',
        customDomainStatus: sanitized.customDomain.status,
        payload: serializedSnapshot,
        schemaVersion: 1,
        updatedAt: serverTimestamp(),
      });
    }

    if (nextDomain && sanitized.customDomain.status !== 'unconfigured' && sanitized.handle.length >= 3) {
      batch.set(doc(db, 'custom_domain_routes', nextDomain), {
        ownerId: uid,
        domain: nextDomain,
        handle: sanitized.handle,
        status: sanitized.customDomain.status,
        schemaVersion: 1,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, configPath);
      } catch {
        console.warn('[StandService] Failed committing batched Stand config writes:', error);
      }
    }

    // Remove superseded custom domain route if the domain changed (kept outside batch in case doc didn't exist)
    if (prevDomain && prevDomain !== nextDomain) {
      try {
        await deleteDoc(doc(db, 'custom_domain_routes', prevDomain));
      } catch {
        // Ignore if not previously written
      }
    }
  }

  // 4. Sync lightweight public snapshot + merged live cloud & local edition summaries to Express server cache
  // so /@username, /feed.xml, /feed.json, and /api/stand/:handle/og-image work immediately in preview & Cloud Run.
  try {
    const localEditions = (options?.editions || getLocalZines(uid))
      .filter((z) => z.visibility === 'public' || !z.visibility)
      .slice(0, 24)
      .map((z, idx) => summarizeZineForStand(z, idx));

    let cloudEditions: PublicStandEditionSummary[] = [];
    if (uid && !uid.startsWith('ghost_')) {
      try {
        const { listPublicEditionsForCurator } = await import('./sharedPublicationStore');
        cloudEditions = await listPublicEditionsForCurator({
          ownerId: uid,
          handle: sanitized.handle,
        });
      } catch {
        cloudEditions = [];
      }
    }

    const mergedEditions = mergeStandEditionLists(cloudEditions, localEditions).slice(0, 30);

    const authHeaders = await getBearerAuthHeader();
    await fetch('/api/stand/sync-preview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        snapshot,
        editions: mergedEditions,
      }),
    });
  } catch {
    // Non-blocking sync; Firestore remains source of truth
  }

  return sanitized;
}

/**
 * Syncs the creator's opted-in Taste Reading & Handshake profile card onto their public Stand
 * (`/@handle`) immediately whenever preferences change in Profile or Tailor.
 */
export async function syncProfileTasteCardToStand(
  uid: string,
  profile: UserProfile,
  calibration?: TailorCalibrationInput | null
): Promise<void> {
  const effectiveUid = uid || profile?.uid || 'ghost_user';
  const cfg = await loadUserStandConfig(effectiveUid, profile, calibration);
  const nextHandle = normalizeStandHandle(profile.handle || cfg.handle) || cfg.handle;
  await saveUserStandConfig(
    { ...cfg, ownerId: effectiveUid, handle: nextHandle },
    { profile, calibration }
  );
}

export interface DnsVerificationResponse {
  ok: boolean;
  domain: string;
  status: 'pending_dns' | 'verified_ssl_provisioning' | 'active_https';
  txtVerified: boolean;
  cnameVerified: boolean;
  httpsReachable: boolean;
  foundTxtRecords: string[];
  foundCnameRecords: string[];
  expectedTxtHost: string;
  expectedTxtValue: string;
  expectedCnameHost: string;
  expectedCnameTarget: string;
  detail: string;
  checkedAt: string;
}

export async function verifyStandCustomDomainDns(params: {
  domain: string;
  uid: string;
  handle: string;
  expectedTxtValue: string;
  expectedCnameTarget?: string;
}): Promise<DnsVerificationResponse> {
  const authHeaders = await getBearerAuthHeader();
  const resp = await fetch('/api/stand/verify-dns', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({
      domain: params.domain,
      uid: params.uid,
      handle: params.handle,
      expectedTxtValue: params.expectedTxtValue,
      expectedCnameTarget: params.expectedCnameTarget || DEFAULT_CUSTOM_DOMAIN_CNAME_TARGET,
    }),
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error || 'Could not verify DNS records right now.');
  }
  return data as DnsVerificationResponse;
}

export interface ResolvedPublicStandResponse {
  stand: PublicStandSnapshot;
  editions: PublicStandEditionSummary[];
  resolvedBy: 'handle' | 'custom_domain';
  canonicalUrl: string;
  rssXmlUrl: string;
  jsonFeedUrl: string;
  ogImageUrl: string;
}

export function mergeStandEditionLists(
  primary: PublicStandEditionSummary[],
  secondary: PublicStandEditionSummary[]
): PublicStandEditionSummary[] {
  const bySlug = new Map<string, PublicStandEditionSummary>();
  for (const item of [...primary, ...secondary]) {
    const slug = String(item?.slug || '').trim().toLowerCase();
    if (!slug || slug.startsWith('shr_')) continue;
    const existing = bySlug.get(slug);
    if (!existing) {
      bySlug.set(slug, item);
    } else if (!existing.coverImageUrl && item.coverImageUrl) {
      bySlug.set(slug, { ...existing, coverImageUrl: item.coverImageUrl });
    }
  }
  return Array.from(bySlug.values())
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .map((ed, idx) => ({
      ...ed,
      issueNumber: `NO. ${String(idx + 1).padStart(2, '0')}`,
    }));
}

export async function fetchResolvedPublicStand(params: {
  handle?: string;
  host?: string;
  viewerUid?: string;
  viewerHandle?: string;
}): Promise<ResolvedPublicStandResponse | null> {
  const qs = new URLSearchParams();
  if (params.handle) qs.set('handle', normalizeStandHandle(params.handle));
  if (params.host) qs.set('host', normalizeStandDomain(params.host));

  let resolvedFromServer: ResolvedPublicStandResponse | null = null;
  try {
    const resp = await fetch(`/api/stand/resolve?${qs.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (resp.ok) {
      resolvedFromServer = (await resp.json()) as ResolvedPublicStandResponse;
    }
  } catch {
    // Fallback to direct client-side Firestore lookup if server cache misses
  }

  const lookupLiveEditions = async (
    standHandle: string,
    standOwnerId?: string
  ): Promise<PublicStandEditionSummary[]> => {
    try {
      const { listPublicEditionsForCurator } = await import('./sharedPublicationStore');
      const normalizedStand = normalizeStandHandle(standHandle);
      const normalizedViewer = normalizeStandHandle(params.viewerHandle || '');
      const effectiveOwnerId =
        standOwnerId ||
        (params.viewerUid && normalizedViewer && normalizedViewer === normalizedStand
          ? params.viewerUid
          : undefined);
      return await listPublicEditionsForCurator({
        ownerId: effectiveOwnerId,
        handle: normalizedStand,
      });
    } catch {
      return [];
    }
  };

  if (resolvedFromServer) {
    const liveEditions = await lookupLiveEditions(
      resolvedFromServer.stand.handle,
      resolvedFromServer.stand.ownerId
    );
    if (liveEditions.length > 0) {
      return {
        ...resolvedFromServer,
        editions: mergeStandEditionLists(liveEditions, resolvedFromServer.editions || []),
      };
    }
    return resolvedFromServer;
  }

  if (db && params.handle) {
    const cleanHandle = normalizeStandHandle(params.handle);
    if (cleanHandle.length >= 3) {
      try {
        const snap = await getDoc(doc(db, 'public_stands', cleanHandle));
        if (snap.exists()) {
          const rawPayload = snap.data()?.payload;
          if (typeof rawPayload === 'string') {
            const stand = JSON.parse(rawPayload) as PublicStandSnapshot;
            const liveEditions = await lookupLiveEditions(cleanHandle, stand.ownerId);
            const customActive = isCustomDomainVerified(stand.customDomain);
            const origin =
              typeof window !== 'undefined' ? window.location.origin : 'https://www.mimi.you';
            const canonicalUrl =
              customActive && stand.customDomain?.domain
                ? `https://${stand.customDomain.domain}`
                : `${origin}/@${encodeURIComponent(cleanHandle)}`;
            return {
              stand,
              editions: liveEditions,
              resolvedBy: 'handle',
              canonicalUrl,
              rssXmlUrl: `${canonicalUrl}/feed.xml`,
              jsonFeedUrl: `${canonicalUrl}/feed.json`,
              ogImageUrl: `${origin}/api/stand/${encodeURIComponent(cleanHandle)}/og-image`,
            };
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return null;
}

