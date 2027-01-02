import { saveCompleteIssue, fetchCompleteIssues, saveCompletePocketItem, fetchCompletePocket, workspaceRecords } from './workspaceRecords';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInWithPopup,
  linkWithPopup,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  verifyBeforeUpdateEmail,
  updatePassword,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type UserCredential,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  type FirestoreSettings,
  setLogLevel,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  runTransaction,
  writeBatch,
  startAfter,
} from 'firebase/firestore';
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from 'firebase/storage';
import defaultFirebaseConfig from '../../firebase-applet-config.json';
import { resolveFirebaseConfig } from './firebaseConfig';
import { assertRevision, serializeProfile, deserializeProfile } from './userStatePersistence';
import {
  MAX_TAILOR_INLINE_BYTES,
  TAILOR_CHUNK_BATCH_SIZE,
  buildFirestoreChunksUrl,
  createTailorChunkSaveId,
  isStoragePermissionFallbackError,
  parseFirestoreChunksUrl,
  splitPayloadIntoFirestoreChunks,
  tailorChunkDocId,
} from './tailorStateChunks';
import { prepareZineSave, type ZineSaveOptions } from '../utils/zinePersistence';
import {
  detectMimeTypeFromBytes,
  ensureFilenameMatchesMime,
  isDurableMediaUrl,
  normalizeMimeType,
  parseDataUrlToMediaPayload,
  persistZineMediaGraph,
} from '../utils/firebaseMediaPipeline';
import { optimizeImageBlobForStorage } from '../utils/imageNormalization';
import { isConstrainedMobileBrowser } from '../utils/mobileRuntime';
import {
  attachIntelligenceProvenanceToPages,
  projectCulturalAtlasFromIntelligence,
  sanitizeZineProvenanceAndCitations,
} from '../utils/zineResearchIntelligence';
import {
  AestheticDossierRecord,
  Echo,
  FieldGuidePromotionRecord,
  FoundationalOverrideRecord,
  PersistedSemanticEmbedding,
  PocketItem,
  SemanticEmbeddingArtifactType,
  TasteEdge,
  TasteEventRecord,
  TasteNode,
  TasteProfileVersion,
  ToneTag,
  UserProfile,
  ValidatedInquiryRecord,
  ZineContent,
  ZineLifecycleState,
  ZineMetadata,
} from '../types';
import {
  buildZineSlug,
  deletePocketItemLocally,
  getFoundationalOverrides,
  getFieldGuidePromotions,
  getLocalEchoes,
  getLocalPocket,
  getLocalTasteEvents,
  getLocalValidatedInquiries,
  getLocalZines,
  getProsceniumPublicZines,
  linkZineToLocalValidatedInquiry,
  recordLocalTasteEvent,
  registerCloudTastePersistenceSinks,
  removeFieldGuidePromotionLocal,
  replaceFieldGuidePromotionsCache,
  saveEchoLocally,
  saveFieldGuidePromotionLocal,
  saveFoundationalOverride,
  saveLocalTasteEvents,
  saveLocalValidatedInquiries,
  savePocketItemLocally,
  saveProfileLocally,
  saveZineLocally,
} from './localArchive';
import {
  buildZineGenerateTasteEvent,
  firestoreTimestampToMs,
  hydratePersistedEmbeddingFromCloud,
  mergeTasteEvents,
  normalizeTasteEvent,
  sanitizeBlueprintId,
  sanitizeSemanticEmbeddingForCloud,
  sanitizeTasteEventForCloud,
  sanitizeTasteGraphEdgeForCloud,
  sanitizeTasteGraphNodeForCloud,
} from '../utils/tasteLedger';
import {
  hydrateValidatedInquiryFromCloud,
  INQUIRY_BLUEPRINT_LIMITS,
  mergeInquiryQueries,
  mergeInquiryReceiptIds,
  mergeValidatedInquiries,
  sanitizeValidatedInquiryForCloud,
  VALID_INQUIRY_ORIGINS,
} from '../utils/inquiryLifecycle';
import {
  generateNeutralSubjectHandle,
  MAX_ECHO_LENGTH,
  MAX_HANDLE_LENGTH,
  MAX_TITLE_LENGTH,
  sanitizeId,
  truncateText,
} from '../utils/zineLogic';
import {
  generateSovereignApiKeyRecord,
  SovereignApiKeyRecord,
  SovereignKeyScope,
} from '../utils/sovereignApiVault';
import {
  assertValidUsername,
  coerceSafeFallbackUsername,
  normalizeUsername,
  validateUsername,
} from '../utils/usernameValidation';

/**
 * Checks whether the currently authenticated Firebase user holds a server-managed
 * administrator role via verified custom claims or an active `/admins/{uid}` document
 * (mirroring `firestore.rules` `isAdmin()`). Never checks client email strings.
 */
export async function checkIsServerAdminUser(uid?: string | null): Promise<boolean> {
  const targetUid = uid || auth.currentUser?.uid || null;
  if (!targetUid || !isCloudUser(targetUid) || !auth.currentUser || auth.currentUser.isAnonymous) {
    return false;
  }
  try {
    const tokenResult = await auth.currentUser.getIdTokenResult();
    const claims = tokenResult?.claims || {};
    const emailVerified =
      auth.currentUser.emailVerified === true || claims.email_verified === true;
    if (!emailVerified) {
      return false;
    }
    const claimRole = typeof claims.role === 'string' ? claims.role : '';
    const claimAdmin =
      claims.admin === true ||
      claimRole === 'admin' ||
      claimRole === 'super_admin' ||
      claimRole === 'curator_admin' ||
      claims.mimiRole === 'founder_curator';
    try {
      const adminSnap = await getDoc(doc(db, 'admins', sanitizeId(targetUid)));
      if (adminSnap.exists()) {
        const data = adminSnap.data();
        if (
          data?.revoked === true ||
          data?.active === false ||
          data?.status === 'revoked'
        ) {
          return false;
        }
        const role = typeof data?.role === 'string' ? data.role : '';
        if (
          data?.active === true &&
          data?.status === 'active' &&
          (role === 'super_admin' || role === 'admin' || role === 'curator_admin')
        ) {
          return true;
        }
        return claimAdmin;
      }
    } catch {
      // Non-admin accounts cannot read absent admin docs if restricted; fall back to verified claims
    }
    return claimAdmin;
  } catch {
    return false;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Silence non-fatal Firestore network timeout warnings in dev/preview
setLogLevel('error');

const firebaseConfig = resolveFirebaseConfig(defaultFirebaseConfig, import.meta.env);
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

type BrowserFirestoreSettings = FirestoreSettings & {
  useFetchStreams?: boolean;
};

// In sandboxed preview iframes and buffering proxies, HTTP/2 Fetch streaming + auto-detect
// WebChannel probes can stall past Firestore's 10s online-state timeout. Forcing XHR
// long-polling in browsers connects reliably without passing browser-only flags to Node gRPC.
const dbSettings: BrowserFirestoreSettings =
  typeof window !== 'undefined'
    ? {
        experimentalForceLongPolling: true,
        useFetchStreams: false,
      }
    : {};

const databaseId =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? firebaseConfig.firestoreDatabaseId
    : undefined;

function createFirestoreInstance() {
  try {
    return databaseId
      ? initializeFirestore(app, dbSettings, databaseId)
      : initializeFirestore(app, dbSettings);
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();

export const auth = getAuth(app);
export const storage = getStorage(
  app,
  firebaseConfig.storageBucket?.startsWith('gs://')
    ? firebaseConfig.storageBucket
    : `gs://${firebaseConfig.storageBucket || 'mimiyou.firebasestorage.app'}`
);

async function testConnection() {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const isCloudUser = (uid?: string | null): boolean => {
  return Boolean(
    uid &&
      !uid.startsWith('ghost_') &&
      auth.currentUser &&
      auth.currentUser.uid === uid &&
      auth.currentUser.emailVerified
  );
};

export const GOOGLE_DRIVE_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

// Strictly in-memory OAuth access token cache (never persisted to localStorage/sessionStorage).
let cachedGoogleAccessToken: string | null = null;
const googleTokenListeners = new Set<(token: string | null) => void>();

function setCachedGoogleAccessToken(token: string | null) {
  cachedGoogleAccessToken = token;
  googleTokenListeners.forEach((listener) => {
    try {
      listener(token);
    } catch {
      // Ignore listener errors
    }
  });
}

// Clear cached token automatically whenever Firebase Auth signs out.
onAuthStateChanged(auth, (user) => {
  if (!user) {
    setCachedGoogleAccessToken(null);
  }
});

export const getGoogleDriveAccessToken = (): string | null => cachedGoogleAccessToken;

export const hasGoogleDriveAccessToken = (): boolean => Boolean(cachedGoogleAccessToken);

export const clearGoogleDriveAccessToken = (): void => {
  setCachedGoogleAccessToken(null);
};

export const subscribeToGoogleDriveToken = (
  listener: (token: string | null) => void
): (() => void) => {
  googleTokenListeners.add(listener);
  return () => {
    googleTokenListeners.delete(listener);
  };
};

function createGoogleAuthProvider(includeDriveScopes = true, forceConsent = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  if (includeDriveScopes) {
    for (const scope of GOOGLE_DRIVE_SCOPES) {
      provider.addScope(scope);
    }
  }
  if (forceConsent) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  return provider;
}

function captureGoogleAccessTokenFromResult(result: UserCredential): string | null {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || null;
  if (accessToken) {
    setCachedGoogleAccessToken(accessToken);
  }
  return accessToken;
}

export const signInWithGoogle = async (includeDriveScopes = true): Promise<UserCredential> => {
  try {
    const provider = createGoogleAuthProvider(includeDriveScopes);
    const result = await signInWithPopup(auth, provider);
    captureGoogleAccessTokenFromResult(result);
    return result;
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
};

export const linkGoogleAccount = async (includeDriveScopes = true): Promise<UserCredential> => {
  if (!auth.currentUser) {
    return signInWithGoogle(includeDriveScopes);
  }
  const hasGoogle = auth.currentUser.providerData.some((p) => p.providerId === 'google.com');
  try {
    const provider = createGoogleAuthProvider(includeDriveScopes);
    const result = hasGoogle
      ? await reauthenticateWithPopup(auth.currentUser, provider)
      : await linkWithPopup(auth.currentUser, provider);
    captureGoogleAccessTokenFromResult(result);
    return result;
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
};

export const connectGoogleDriveAccount = async (): Promise<{
  credential: UserCredential;
  accessToken: string;
  wasNewlyLinked: boolean;
}> => {
  const currentUser = auth.currentUser;
  const hadGoogle = Boolean(
    currentUser?.providerData.some((p) => p.providerId === 'google.com')
  );
  try {
    const provider = createGoogleAuthProvider(true, !hadGoogle);
    let result: UserCredential;
    if (!currentUser) {
      result = await signInWithPopup(auth, provider);
    } else if (!hadGoogle) {
      result = await linkWithPopup(currentUser, provider);
    } else {
      result = await reauthenticateWithPopup(currentUser, provider);
    }
    const accessToken = captureGoogleAccessTokenFromResult(result);
    if (!accessToken) {
      throw new Error(
        'Google connected, but no Drive access token was returned. Please retry and grant Google Drive access.'
      );
    }
    return {
      credential: result,
      accessToken,
      wasNewlyLinked: Boolean(currentUser && !hadGoogle),
    };
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
};

export interface CloudUserState {
  revision: number;
  payload: string;
}

let tailorStorageChunkFallbackActive = false;

async function readChunkedCloudUserState(
  uid: string,
  kind: 'account' | 'tailor',
  saveId: string,
  count: number
): Promise<string> {
  const cleanUid = sanitizeId(uid);
  const parts: string[] = new Array(count);
  const readBatchSize = 10;
  for (let start = 0; start < count; start += readBatchSize) {
    const end = Math.min(count, start + readBatchSize);
    const batch = Array.from({ length: end - start }, (_, offset) => start + offset);
    const snaps = await Promise.all(
      batch.map((index) =>
        getDoc(doc(db, 'users', cleanUid, 'private_state', kind, 'chunks', tailorChunkDocId(saveId, index)))
      )
    );
    for (let i = 0; i < snaps.length; i += 1) {
      const snap = snaps[i];
      const chunkData = snap.exists() ? snap.data()?.data : null;
      if (typeof chunkData !== 'string') {
        throw new Error('Could not load the saved profile chunks. Your local draft has been retained.');
      }
      parts[batch[i]] = chunkData;
    }
  }
  return parts.join('');
}

async function writeChunkedTailorState(cleanUid: string, payload: string): Promise<string> {
  const chunks = splitPayloadIntoFirestoreChunks(payload);
  const saveId = createTailorChunkSaveId();
  for (let start = 0; start < chunks.length; start += TAILOR_CHUNK_BATCH_SIZE) {
    const batch = writeBatch(db);
    const end = Math.min(chunks.length, start + TAILOR_CHUNK_BATCH_SIZE);
    for (let index = start; index < end; index += 1) {
      const chunkRef = doc(
        db,
        'users',
        cleanUid,
        'private_state',
        'tailor',
        'chunks',
        tailorChunkDocId(saveId, index)
      );
      batch.set(chunkRef, {
        ownerId: cleanUid,
        schemaVersion: 1,
        saveId,
        index,
        data: chunks[index],
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  return buildFirestoreChunksUrl(saveId, chunks.length);
}

export async function getCloudUserState(uid: string, kind: 'account' | 'tailor'): Promise<CloudUserState | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || uid.startsWith('ghost_')) return null;
  const snap = await getDoc(doc(db, 'users', uid, 'private_state', kind));
  if (!snap.exists()) return null;
  const data = snap.data();
  let payload = data.payload;
  if (data.payloadURL) {
    const chunkRef = parseFirestoreChunksUrl(data.payloadURL);
    if (chunkRef) {
      payload = await readChunkedCloudUserState(uid, kind, chunkRef.saveId, chunkRef.count);
    } else {
      const response = await fetch(data.payloadURL);
      if (!response.ok) throw new Error('Could not load the saved profile. Your local draft has been retained.');
      payload = await response.text();
    }
  }
  return { revision: data.revision, payload };
}

export interface UsernameAvailabilityResult {
  valid: boolean;
  available: boolean;
  normalized: string;
  cloudChecked: boolean;
  reason?: string;
}

/**
 * Validates username format against the canonical Mimi schema and checks
 * `/usernames/{normalizedHandle}` in Firestore when a verified cloud user is signed in.
 */
export async function checkUsernameAvailability(
  rawHandle: string,
  currentUid?: string | null
): Promise<UsernameAvailabilityResult> {
  const effectiveUid = currentUid || auth.currentUser?.uid || null;
  const allowFounderReserved = await checkIsServerAdminUser(effectiveUid);
  const validation = validateUsername(rawHandle, { allowFounderReserved });
  if (!validation.valid) {
    return {
      valid: false,
      available: false,
      normalized: validation.normalized,
      cloudChecked: false,
      reason: validation.error,
    };
  }

  if (!auth.currentUser || auth.currentUser.isAnonymous || (effectiveUid && effectiveUid.startsWith('ghost_'))) {
    return {
      valid: true,
      available: true,
      normalized: validation.normalized,
      cloudChecked: false,
    };
  }

  const path = `usernames/${validation.normalized}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', validation.normalized));
    if (!snap.exists()) {
      return {
        valid: true,
        available: true,
        normalized: validation.normalized,
        cloudChecked: true,
      };
    }
    const claimedByUid = snap.data()?.uid;
    const isOwnedBySelf = Boolean(effectiveUid && claimedByUid === sanitizeId(effectiveUid));
    return {
      valid: true,
      available: isOwnedBySelf,
      normalized: validation.normalized,
      cloudChecked: true,
      reason: isOwnedBySelf
        ? undefined
        : `The curator handle "@${validation.normalized}" is already claimed.`,
    };
  } catch (error) {
    console.warn(`[Firebase] checkUsernameAvailability(${path}) deferred:`, error);
    return {
      valid: true,
      available: true,
      normalized: validation.normalized,
      cloudChecked: false,
    };
  }
}

/** Compare-and-swap prevents old tabs/devices from silently overwriting newer saves. */
export async function saveCloudUserState(
  uid: string, kind: 'account' | 'tailor', payload: string, expectedRevision: number,
  legacyPayload?: Record<string, unknown>
): Promise<number | null> {
  if (!isCloudUser(uid)) return null;
  const byteLength = new TextEncoder().encode(payload).length;
  if (byteLength >= 50 * 1024 * 1024) throw new Error('This draft exceeds the 50 MB cloud asset limit. It remains saved on this device.');
  const cleanUid = sanitizeId(uid);
  let payloadURL = '';
  if (byteLength > MAX_TAILOR_INLINE_BYTES) {
    if (kind === 'tailor' && tailorStorageChunkFallbackActive) {
      payloadURL = await writeChunkedTailorState(cleanUid, payload);
    } else {
      try {
        payloadURL = await uploadMediaToStorage(
          uid,
          'exports',
          new Blob([payload], { type: 'application/json' }),
          `tailor_${crypto.randomUUID()}.json`
        );
      } catch (error) {
        if (kind === 'tailor' && isStoragePermissionFallbackError(error)) {
          tailorStorageChunkFallbackActive = true;
          payloadURL = await writeChunkedTailorState(cleanUid, payload);
        } else {
          throw error;
        }
      }
    }
  }
  const ref = doc(db, 'users', cleanUid, 'private_state', kind);
  const allowFounderReserved = await checkIsServerAdminUser(cleanUid);

  const requestedHandle =
    kind === 'account' && typeof legacyPayload?.handle === 'string'
      ? assertValidUsername(legacyPayload.handle, { allowFounderReserved })
      : null;

  return runTransaction(db, async (tx) => {
    // 1. Perform ALL transaction reads before any writes
    const current = await tx.get(ref);
    const legacyRef = doc(db, 'users', cleanUid);
    const legacy = legacyPayload ? await tx.get(legacyRef) : null;

    const newHandleRef = requestedHandle ? doc(db, 'usernames', requestedHandle) : null;
    const newHandleSnap = newHandleRef ? await tx.get(newHandleRef) : null;

    const previousRawHandle =
      legacy?.exists() && typeof legacy.data()?.handle === 'string'
        ? normalizeUsername(legacy.data().handle)
        : null;
    const previousValid =
      previousRawHandle &&
      previousRawHandle !== requestedHandle &&
      validateUsername(previousRawHandle, { allowFounderReserved: true }).valid
        ? previousRawHandle
        : null;
    const prevHandleRef = previousValid ? doc(db, 'usernames', previousValid) : null;
    const prevHandleSnap = prevHandleRef ? await tx.get(prevHandleRef) : null;

    // 2. Validate CAS revision & atomic username ownership
    assertRevision(expectedRevision, current.exists() ? current.data().revision : 0);

    if (requestedHandle && newHandleSnap?.exists()) {
      const existingOwner = newHandleSnap.data()?.uid;
      if (existingOwner && existingOwner !== cleanUid) {
        throw new Error(
          `The curator handle "@${requestedHandle}" is already claimed by another account.`
        );
      }
    }

    const revision = expectedRevision + 1;

    // 3. Perform atomic writes
    if (requestedHandle && newHandleRef && !newHandleSnap?.exists()) {
      tx.set(newHandleRef, {
        handle: requestedHandle,
        uid: cleanUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (prevHandleRef && prevHandleSnap?.exists() && prevHandleSnap.data()?.uid === cleanUid) {
      tx.delete(prevHandleRef);
    }

    tx.set(ref, {
      ownerId: cleanUid,
      schemaVersion: 1,
      revision,
      payload: payloadURL ? '' : payload,
      payloadURL,
      updatedAt: serverTimestamp(),
    });
    if (legacyPayload) {
      tx.set(legacyRef, {
        ...legacyPayload,
        ...(requestedHandle ? { handle: requestedHandle } : {}),
        createdAt: legacy?.exists() ? legacy.data().createdAt : serverTimestamp(),
      });
    }
    return revision;
  });
}

export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  if (!uid || uid.startsWith('ghost_') || !auth.currentUser) return null;
  const state = await getCloudUserState(uid, 'account');
  if (state) return { ...deserializeProfile(state.payload, uid), cloudRevision: state.revision };
  const snap = await getDoc(doc(db, 'users', sanitizeId(uid)));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    uid,
    handle: data.handle || generateNeutralSubjectHandle(uid),
    photoURL: data.photoURL || undefined,
    processingMode: data.processingMode || 'movie',
    currentSeason: data.currentSeason || 'blooming',
    coreNeed: data.coreNeed || 'truth',
    createdAt: data.createdAt?.toMillis?.() || Date.now(),
    tasteProfile: {
      inspirations: data.inspirations || '', keywords: data.keywords || '',
      primary_palette: [data.paletteName || 'Porcelain'],
      dominant_archetypes: [data.performanceMode || 'white-swan'],
    },
    cloudRevision: 0,
  };
};

export const saveUserProfile = async (profile: UserProfile): Promise<number | null> => {
  const allowFounderReserved = await checkIsServerAdminUser(profile.uid);
  const rawHandle = profile.handle?.trim()
    ? profile.handle
    : coerceSafeFallbackUsername(generateNeutralSubjectHandle(profile.uid), profile.uid);
  const validatedHandle = assertValidUsername(rawHandle, { allowFounderReserved });

  if (!isCloudUser(profile.uid)) return null;
  const cleanUid = sanitizeId(profile.uid);
  let resolvedPhotoUrl = profile.photoURL || '';
  if (resolvedPhotoUrl.startsWith('data:image/')) {
    try {
      resolvedPhotoUrl = await uploadMediaToStorage(
        cleanUid,
        'portraits',
        resolvedPhotoUrl,
        `profile_${crypto.randomUUID()}.webp`
      );
    } catch {
      // Keep compact data URI intact in users/{uid}/private_state/account so portrait still persists in Firestore
    }
  }

  const normalizedProfile: UserProfile = {
    ...profile,
    handle: validatedHandle,
    ...(resolvedPhotoUrl ? { photoURL: resolvedPhotoUrl } : { photoURL: '' }),
  };
  const legacyPayload = {
    uid: cleanUid,
    handle: validatedHandle,
    photoURL: resolvedPhotoUrl.startsWith('data:')
      ? ''
      : truncateText(resolvedPhotoUrl, 2000),
    processingMode: ['movie', 'list', 'fever-dream'].includes(normalizedProfile.processingMode)
      ? normalizedProfile.processingMode
      : 'movie',
    currentSeason: ['rotting', 'blooming', 'frozen', 'burning'].includes(normalizedProfile.currentSeason)
      ? normalizedProfile.currentSeason
      : 'blooming',
    coreNeed: ['truth', 'comfort', 'chaos', 'silence'].includes(normalizedProfile.coreNeed)
      ? normalizedProfile.coreNeed
      : 'truth',
    performanceMode: (() => {
      const archetype = normalizedProfile.tasteProfile?.dominant_archetypes?.[0] || '';
      if (archetype === 'ghost') return 'black-swan';
      return ['white-swan', 'black-swan', 'the-corps'].includes(archetype)
        ? archetype
        : 'white-swan';
    })(),
    inspirations: truncateText(normalizedProfile.tasteProfile?.inspirations || '', 500),
    keywords: truncateText(normalizedProfile.tasteProfile?.keywords || '', 500),
    paletteName:
      truncateText(normalizedProfile.tasteProfile?.primary_palette?.[0] || 'Porcelain', 40) ||
      'Porcelain',
    updatedAt: serverTimestamp(),
  };

  return saveCloudUserState(
    normalizedProfile.uid,
    'account',
    serializeProfile(normalizedProfile),
    normalizedProfile.cloudRevision || 0,
    legacyPayload
  );
};

export function serializeV1CloudPagesSummary(
  rawZine: ZineContent,
  resolvedCoverImageUrl?: string | null
): string {
  const zine = sanitizeZineProvenanceAndCitations(rawZine);
  const intel = zine.researchIntelligence;
  const durableCoverUrl = isDurableMediaUrl(resolvedCoverImageUrl)
    ? truncateText(resolvedCoverImageUrl, 2000)
    : isDurableMediaUrl(zine.coverMediaUrl)
    ? truncateText(zine.coverMediaUrl, 2000)
    : isDurableMediaUrl(zine.coverComposite?.coverMediaUrl)
    ? truncateText(zine.coverComposite!.coverMediaUrl, 2000)
    : undefined;

  const buildEnvelope = (bodyLimit: number, descLimit: number, includeResearch = true) => {
    let wasBodyTruncated = false;
    const compactPages = (zine.pages || []).map((p) => {
      const rawBody = p.bodyCopy || '';
      const storedBody = truncateText(rawBody, bodyLimit);
      if (rawBody.trim().length > bodyLimit) {
        wasBodyTruncated = true;
      }
      const durableOriginalMediaUrl = isDurableMediaUrl(p.originalMediaUrl)
        ? truncateText(p.originalMediaUrl, 2000)
        : undefined;
      const durableVideoUrl = isDurableMediaUrl(p.generatedVideoUrl)
        ? truncateText(p.generatedVideoUrl, 2000)
        : undefined;
      const durableVoiceUrl = isDurableMediaUrl(p.voiceNoteUrl)
        ? truncateText(p.voiceNoteUrl, 2000)
        : undefined;
      const durableCandidates = p.imageCandidates
        ?.filter((c) => isDurableMediaUrl(c?.imageUrl))
        .slice(0, 4)
        .map((c) => ({
          ...c,
          imageUrl: truncateText(c.imageUrl, 2000),
          ...(isDurableMediaUrl(c.sourceAssetUrl)
            ? { sourceAssetUrl: truncateText(c.sourceAssetUrl, 2000) }
            : { sourceAssetUrl: undefined }),
          prompt: truncateText(c.prompt || '', Math.min(180, descLimit)),
        }));

      return {
        pageNumber: p.pageNumber,
        layoutType: p.layoutType,
        headline: truncateText(p.headline || '', 180),
        subhead: truncateText(p.subhead || '', 180),
        bodyCopy: storedBody,
        imagePrompt: includeResearch
          ? truncateText(p.imagePrompt || '', Math.min(280, Math.max(120, bodyLimit)))
          : '',
        ...(durableOriginalMediaUrl ? { originalMediaUrl: durableOriginalMediaUrl } : {}),
        ...(p.mediaType ? { mediaType: p.mediaType } : {}),
        ...(durableVideoUrl ? { generatedVideoUrl: durableVideoUrl } : {}),
        ...(durableVoiceUrl ? { voiceNoteUrl: durableVoiceUrl } : {}),
        ...(includeResearch && durableCandidates && durableCandidates.length > 0
          ? { imageCandidates: durableCandidates }
          : {}),
        ...(includeResearch ? { informationStackIds: p.informationStackIds } : {}),
        epistemicSummary:
          includeResearch && p.epistemicSummary
            ? truncateText(p.epistemicSummary, Math.min(220, descLimit + 60))
            : undefined,
        // Reconstructed deterministically from researchIntelligence stacks + sources in hydrateCloudZine
        groundingCitations:
          !includeResearch || intel
            ? undefined
            : p.groundingCitations?.map((gc) => ({
                ...gc,
                sourceTitle: truncateText(gc.sourceTitle || '', 120),
                citationText: truncateText(gc.citationText || '', Math.min(140, descLimit)),
              })),
        groundingSources: !includeResearch || intel ? undefined : p.groundingSources,
        customLayout: p.customLayout
          ? {
              elements: p.customLayout.elements.filter(
                (el) =>
                  typeof el.content === 'string' &&
                  !el.content.startsWith('data:') &&
                  !el.content.startsWith('blob:')
              ),
            }
          : undefined,
      };
    });

    const compactBlueprint = includeResearch ? zine.editorialBlueprint || intel?.blueprint : undefined;
    const boundedBlueprint = compactBlueprint
      ? {
          editorialRegister: truncateText(compactBlueprint.editorialRegister || '', descLimit),
          actCount: compactBlueprint.actCount,
          activeInstruments: Object.fromEntries(
            Object.entries(compactBlueprint.activeInstruments || {}).map(([key, spec]) => [
              key,
              {
                status: spec.status,
                rationale: truncateText(spec.rationale || '', Math.min(90, descLimit)),
              },
            ])
          ),
          instrumentBriefs: compactBlueprint.instrumentBriefs
            ? {
                culturalAtlasFocus: truncateText(
                  compactBlueprint.instrumentBriefs.culturalAtlasFocus || '',
                  descLimit
                ),
                semioticsFocus: truncateText(
                  compactBlueprint.instrumentBriefs.semioticsFocus || '',
                  descLimit
                ),
                actsArc: (compactBlueprint.instrumentBriefs.actsArc || []).map((a) =>
                  truncateText(a || '', descLimit)
                ),
                screenwriterTension: truncateText(
                  compactBlueprint.instrumentBriefs.screenwriterTension || '',
                  descLimit
                ),
                conclusionMandate: truncateText(
                  compactBlueprint.instrumentBriefs.conclusionMandate || '',
                  descLimit
                ),
                carouselDistillationNote: truncateText(
                  compactBlueprint.instrumentBriefs.carouselDistillationNote || '',
                  descLimit
                ),
              }
            : compactBlueprint.instrumentBriefs,
        }
      : undefined;

    const compactIntel = includeResearch && intel
      ? {
          ...intel,
          inquiryInterpretation: intel.inquiryInterpretation
            ? {
                cleanInquiry: truncateText(
                  intel.inquiryInterpretation.cleanInquiry || '',
                  descLimit
                ),
                primarySubject: truncateText(
                  intel.inquiryInterpretation.primarySubject || '',
                  Math.min(120, descLimit)
                ),
                editorialIntent: truncateText(
                  intel.inquiryInterpretation.editorialIntent || '',
                  descLimit
                ),
                suppliedMaterialSummary: truncateText(
                  intel.inquiryInterpretation.suppliedMaterialSummary || '',
                  Math.min(120, descLimit)
                ),
                requestedOutputType: intel.inquiryInterpretation.requestedOutputType,
              }
            : intel.inquiryInterpretation,
          researchPlan: intel.researchPlan
            ? {
                objective: truncateText(intel.researchPlan.objective || '', descLimit),
                retrievalQueries: (intel.researchPlan.retrievalQueries || []).map((q) =>
                  truncateText(q || '', Math.min(120, descLimit))
                ),
              }
            : intel.researchPlan,
          sources: (intel.sources || []).map((s) => ({
            ...s,
            title: truncateText(s.title || '', 140),
            excerptOrNote: s.excerptOrNote
              ? truncateText(s.excerptOrNote, descLimit)
              : undefined,
          })),
          editorialSynthesis: truncateText(intel.editorialSynthesis || '', descLimit),
          temporalDynamics: intel.temporalDynamics
            ? {
                ...intel.temporalDynamics,
                modelName: truncateText(intel.temporalDynamics.modelName || '', 100),
                horizonSubtitle: intel.temporalDynamics.horizonSubtitle
                  ? truncateText(intel.temporalDynamics.horizonSubtitle, 120)
                  : undefined,
                legacyClock: {
                  cadence: truncateText(intel.temporalDynamics.legacyClock?.cadence || '', 90),
                  trendDuration: truncateText(
                    intel.temporalDynamics.legacyClock?.trendDuration || '',
                    90
                  ),
                  gatekeepers: truncateText(
                    intel.temporalDynamics.legacyClock?.gatekeepers || '',
                    Math.min(110, descLimit)
                  ),
                  conversion: truncateText(
                    intel.temporalDynamics.legacyClock?.conversion || '',
                    Math.min(110, descLimit)
                  ),
                },
                streamClock: {
                  cadence: truncateText(intel.temporalDynamics.streamClock?.cadence || '', 90),
                  trendDuration: truncateText(
                    intel.temporalDynamics.streamClock?.trendDuration || '',
                    90
                  ),
                  gatekeepers: truncateText(
                    intel.temporalDynamics.streamClock?.gatekeepers || '',
                    Math.min(110, descLimit)
                  ),
                  conversion: truncateText(
                    intel.temporalDynamics.streamClock?.conversion || '',
                    Math.min(110, descLimit)
                  ),
                },
                keyShifts: (intel.temporalDynamics.keyShifts || []).map((ks) =>
                  truncateText(ks || '', descLimit)
                ),
              }
            : intel.temporalDynamics,
          contradictionsAndOpenQuestions: (intel.contradictionsAndOpenQuestions || []).map((q) =>
            truncateText(q || '', descLimit)
          ),
          clusters: intel.clusters.map((c) => ({
            ...c,
            definition: truncateText(c.definition || '', descLimit),
            beautyCodes: truncateText(c.beautyCodes || '', descLimit),
            psychologicalDrivers: truncateText(c.psychologicalDrivers || '', descLimit),
            visualCodes: (c.visualCodes || []).map((vc) =>
              truncateText(vc || '', Math.min(80, descLimit))
            ),
            brandAnchors: (c.brandAnchors || []).map((ba) =>
              truncateText(ba || '', Math.min(80, descLimit))
            ),
            evidenceLimitations: c.evidenceLimitations
              ? truncateText(c.evidenceLimitations, descLimit)
              : undefined,
            citations: [],
          })),
          informationStacks: intel.informationStacks.map((st) => ({
            ...st,
            sources: [],
            claims: st.claims.map((cl) => ({
              ...cl,
              statement: truncateText(cl.statement || '', descLimit),
              provenanceNote: cl.provenanceNote
                ? truncateText(cl.provenanceNote, Math.min(130, descLimit))
                : undefined,
            })),
            evidenceLimitations: truncateText(st.evidenceLimitations || '', descLimit),
            instrumentApplications: st.instrumentApplications
              ? {
                  culturalAtlas: truncateText(
                    st.instrumentApplications.culturalAtlas || '',
                    Math.min(120, descLimit)
                  ),
                  semiotics: truncateText(
                    st.instrumentApplications.semiotics || '',
                    Math.min(120, descLimit)
                  ),
                  editorialActs: truncateText(
                    st.instrumentApplications.editorialActs || '',
                    Math.min(120, descLimit)
                  ),
                  screenwriter: truncateText(
                    st.instrumentApplications.screenwriter || '',
                    Math.min(120, descLimit)
                  ),
                  conclusion: truncateText(
                    st.instrumentApplications.conclusion || '',
                    Math.min(120, descLimit)
                  ),
                }
              : st.instrumentApplications,
          })),
          relationships: intel.relationships.map((r) => ({
            ...r,
            tensionSummary: truncateText(r.tensionSummary || '', descLimit),
            interpretiveOpportunity: truncateText(r.interpretiveOpportunity || '', descLimit),
          })),
          blueprint: boundedBlueprint || intel.blueprint,
        }
      : undefined;

    const resolvedEffortMode =
      zine.sessionProvenance?.effortMode || zine.studioConfig?.studio?.mode || undefined;
    return JSON.stringify({
      __mimiV1Envelope: 2,
      ...(zine.generationMode ? { generationMode: zine.generationMode } : {}),
      ...(resolvedEffortMode ? { __mimiEffortMode: resolvedEffortMode } : {}),
      ...(wasBodyTruncated ? { __mimiSummaryTruncated: true } : {}),
      ...(durableCoverUrl ? { coverImageUrl: durableCoverUrl } : {}),
      pages: compactPages,
      editorialBlueprint: compactIntel ? undefined : boundedBlueprint,
      researchIntelligence: compactIntel,
    });
  };

  // Preserve full plate prose FIRST: shed optional research/blueprint metadata before ever trimming bodyCopy.
  const attempts: Array<[number, number, boolean]> = [
    [4000, 300, true],
    [4000, 0, false],
    [2200, 0, false],
    [1200, 0, false],
    [700, 0, false],
    [420, 0, false],
    [220, 0, false],
    [120, 0, false],
  ];
  let pagesSummary = '';
  for (const [bodyLimit, descLimit, includeResearch] of attempts) {
    pagesSummary = buildEnvelope(bodyLimit, descLimit, includeResearch);
    if (pagesSummary.length <= 19500) {
      return pagesSummary;
    }
  }
  throw new Error('This issue is saved locally; the cloud page summary is too large.');
}

export const saveZineToProfile = async (
  uid: string,
  handle: string,
  avatar: string | undefined,
  zine: ZineContent,
  tone: ToneTag,
  coverUrl?: string,
  deep?: boolean,
  options?: ZineSaveOptions
): Promise<string> => {
  const existing = options?.existing || (options?.existingId
    ? getLocalZines(uid).find(issue => issue.id === options.existingId)
    : undefined);
  const initialMeta = prepareZineSave(uid, handle, avatar, zine, tone, coverUrl, deep, { ...options, existing });
  const targetId = initialMeta.id;

  // Materialize ephemeral blob: URLs and upload data: images/audio (PNG/JPEG/WebP/GIF/SVG/WebM)
  // to Firebase Storage before persisting to durable workspace records and Firestore /zines/{id}.
  const persistedMedia = await persistZineMediaGraph({
    zineId: targetId,
    zine,
    coverUrl: coverUrl || initialMeta.coverImageUrl || undefined,
    deps: {
      uploadAsset: (assetUrl, folder, stem) =>
        uploadMediaToStorage(uid, folder, assetUrl, stem),
      materializeBlobUrl: async (blobUrl) => {
        const res = await fetch(blobUrl);
        if (!res.ok) throw new Error('Could not read local blob media.');
        return blobToDataURL(await res.blob());
      },
    },
  });

  const meta = prepareZineSave(
    uid,
    handle,
    avatar,
    persistedMedia.zine,
    tone,
    persistedMedia.coverUrl,
    deep,
    { ...options, existing, existingId: targetId }
  );

  await saveCompleteIssue(meta);

  // Phase P1: Emit provenance-rich 'generate' TasteEvent on zine save/publish (local-first + cloud sink)
  try {
    const generateEvent = buildZineGenerateTasteEvent(meta, uid);
    recordLocalTasteEvent(generateEvent, uid);
  } catch {
    // Non-fatal: issue save remains durable
  }

  // Phase P2: Bidirectional lineage — link saved Zine back to its seeding Validated Inquiry
  const linkedInquiryId = meta.validatedInquiryId || options?.existing?.validatedInquiryId;
  if (linkedInquiryId) {
    try {
      linkZineToLocalValidatedInquiry(linkedInquiryId, targetId, uid);
    } catch {
      // Non-fatal
    }
  }

  if (!isCloudUser(uid)) return targetId;

  const path = `zines/${targetId}`;
  try {
    const durableCoverUrl = isDurableMediaUrl(meta.coverImageUrl)
      ? truncateText(meta.coverImageUrl, 2000)
      : '';
    const pagesSummary = serializeV1CloudPagesSummary(meta.content, durableCoverUrl || null);

    const docRef = doc(db, 'zines', targetId);
    const cloudWritePromise = (async () => {
      const existingCloudSnap = await getDoc(docRef).catch(() => null);
      if (existingCloudSnap?.exists()) {
        await updateDoc(docRef, {
          title: truncateText(meta.title || meta.content.title || 'Untitled Issue', MAX_TITLE_LENGTH) || 'Untitled Issue',
          coverImageUrl: durableCoverUrl,
          pagesSummary,
          updatedAt: serverTimestamp(),
        });
        return;
      }
      await setDoc(docRef, {
        id: targetId,
        userId: sanitizeId(uid),
        userHandle:
          truncateText(handle || generateNeutralSubjectHandle(uid), MAX_HANDLE_LENGTH) ||
          'subject_11e2',
        userAvatar: truncateText(
          avatar && !avatar.startsWith('data:') && !avatar.startsWith('blob:') ? avatar : '',
          2000
        ),
        title: truncateText(meta.content.title || 'Untitled Issue', MAX_TITLE_LENGTH) || 'Untitled Issue',
        tone,
        oracularMirror: truncateText(meta.content.oracular_mirror || 'Silence is structural.', 600),
        expandedReflection: truncateText(meta.content.expanded_reflection || 'Archival reflection.', 2500),
        archetypeIdentity: truncateText(meta.content.archetype_identity || 'The Subject', 120),
        colorTheory: truncateText(
          meta.content.analysis?.colorTheory || 'Neutral monochrome balance.',
          600
        ),
        centralMetaphor: truncateText(
          meta.content.analysis?.centralMetaphor || 'A quiet corridor.',
          400
        ),
        voiceoverScript: truncateText(
          meta.content.voiceoverScript || meta.content.oracular_mirror || 'Transmission.',
          2000
        ),
        ambientDirection: truncateText(meta.content.ambientDirection || 'Room tone.', 600),
        coverImageUrl: durableCoverUrl,
        pagesSummary,
        likes: 0,
        isPublic: false,
        isDeepThinking: Boolean(deep),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    })();
    await Promise.race([
      cloudWritePromise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Cloud zine sync timed out after 12s.')), 12_000)
      ),
    ]);
    return targetId;
  } catch (error) {
    console.warn(`[Firebase] saveZineToProfile cloud sync skipped for ${path}; saved durably via workspaceRecords:`, error);
    return targetId;
  }
};

export function hydrateCloudZine(data: any): ZineMetadata {
  let pages: any[] = [];
  let envelopeCoverUrl: string | null = null;
  let editorialBlueprint: ZineContent['editorialBlueprint'] = undefined;
  let researchIntelligence: ZineContent['researchIntelligence'] = undefined;
  let envelopeGenerationMode: ZineContent['generationMode'] = undefined;
  let envelopeEffortMode: string | undefined = undefined;
  let summaryTruncated = false;
  try {
    const parsed = JSON.parse(data.pagesSummary || '[]');
    if (Array.isArray(parsed)) {
      pages = parsed;
    } else if (parsed && typeof parsed === 'object' && parsed.__mimiV1Envelope === 2) {
      pages = Array.isArray(parsed.pages) ? parsed.pages : [];
      if (isDurableMediaUrl(parsed.coverImageUrl)) {
        envelopeCoverUrl = parsed.coverImageUrl;
      }
      editorialBlueprint = parsed.editorialBlueprint;
      researchIntelligence = parsed.researchIntelligence;
      envelopeGenerationMode = parsed.generationMode;
      envelopeEffortMode = typeof parsed.__mimiEffortMode === 'string' ? parsed.__mimiEffortMode : undefined;
      summaryTruncated = Boolean(parsed.__mimiSummaryTruncated);
    }
  } catch {
    pages = [];
  }

  const firstPageMedia =
    pages.find((p) => isDurableMediaUrl(p?.originalMediaUrl))?.originalMediaUrl || null;
  const resolvedCoverImageUrl = isDurableMediaUrl(data.coverImageUrl)
    ? data.coverImageUrl
    : envelopeCoverUrl || firstPageMedia || null;

  const resolvedTone: ToneTag = data.tone || 'Academic';
  const rawContent: ZineContent = {
    title: data.title,
    archetype_identity: data.archetypeIdentity || 'The Subject',
    tombstone: {
      title: data.title,
      temporal_range: '2026 Archive',
      materials: 'Archival digital edition',
      source: `@${data.userHandle || 'subject'}`,
      accession_note: `ACC. ${String(data.id).slice(-6).toUpperCase()}`,
    },
    oracular_mirror: data.oracularMirror,
    expanded_reflection: data.expandedReflection,
    ...(resolvedCoverImageUrl ? { coverMediaUrl: resolvedCoverImageUrl } : {}),
    analysis: {
      visualPalette: ['#FBF9F5', '#EBE6DF', '#78716C', '#109E6C', '#141413'],
      colorTheory: data.colorTheory,
      emotionalPalette: ['Composure', 'Clarity'],
      recurringThemes: ['Restraint', 'Form'],
      centralMetaphor: data.centralMetaphor,
      vibeIndex: [String(resolvedTone).toLowerCase()],
    },
    pages: researchIntelligence
      ? attachIntelligenceProvenanceToPages(pages, researchIntelligence)
      : pages,
    editorialBlueprint: editorialBlueprint || researchIntelligence?.blueprint,
    researchIntelligence,
    culturalAtlas: researchIntelligence
      ? projectCulturalAtlasFromIntelligence(researchIntelligence, data.title)
      : undefined,
    voiceoverScript: data.voiceoverScript,
    ambientDirection: data.ambientDirection,
    ...(envelopeGenerationMode ? { generationMode: envelopeGenerationMode } : {}),
    ...(envelopeEffortMode ? { __mimiEffortMode: envelopeEffortMode } : {}),
    ...(summaryTruncated ? { __mimiSummaryTruncated: true } : {}),
  } as ZineContent;

  return {
    id: data.id,
    userId: data.userId,
    userHandle: data.userHandle || generateNeutralSubjectHandle(data.userId),
    userAvatar: data.userAvatar || undefined,
    title: data.title,
    tone: resolvedTone,
    coverImageUrl: resolvedCoverImageUrl,
    timestamp: data.createdAt?.toMillis?.() || Date.now(),
    likes: data.likes || 0,
    isDeepThinking: Boolean(data.isDeepThinking),
    isPublic: Boolean(data.isPublic),
    lifecycleState: 'composing',
    revisionId: `rev_${String(data.id).slice(-6)}`,
    revisionNumber: 1,
    content: sanitizeZineProvenanceAndCitations(rawContent),
  };
}

async function fetchLegacyCollection(
  name: string,
  uid: string,
  maxPages = 5,
  pageSize = 100
) {
  const safePageSize = Math.max(1, Math.min(100, pageSize));
  const safeMaxPages = Math.max(1, Math.min(10, maxPages));
  const documents: any[] = [];
  let cursor: any = null;
  let pagesFetched = 0;
  do {
    const page = await getDocs(
      query(
        collection(db, name),
        where('userId', '==', sanitizeId(uid)),
        orderBy('createdAt', 'desc'),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(safePageSize)
      )
    );
    documents.push(...page.docs);
    pagesFetched += 1;
    cursor = page.size === safePageSize && pagesFetched < safeMaxPages ? page.docs.at(-1) : null;
  } while (cursor);
  return documents;
}

export const fetchUserZines = async (uid: string): Promise<ZineMetadata[]> => {
  const local = getLocalZines(uid);
  if (!isCloudUser(uid)) return fetchCompleteIssues(uid, local);
  try {
    const documents = await fetchLegacyCollection('zines', uid);
    const cloud = documents.map(d => hydrateCloudZine(d.data()));
    const cloudMap = new Map<string, ZineMetadata>();
    cloud.forEach((z) => cloudMap.set(z.id, z));

    const merged = new Map<string, ZineMetadata>();
    // Preserve full local zine content/media first; merge cloud engagement, visibility, and durable media URLs
    local.forEach((localZine) => {
      const cloudMatch = cloudMap.get(localZine.id);
      if (cloudMatch) {
        const localCoverValid =
          Boolean(localZine.coverImageUrl) && !String(localZine.coverImageUrl).startsWith('blob:');
        const mergedCover = localCoverValid
          ? localZine.coverImageUrl
          : cloudMatch.coverImageUrl || localZine.coverImageUrl || null;
        const mergedPages = (localZine.content?.pages || []).map((lp, idx) => {
          const cp =
            cloudMatch.content?.pages?.find((p) => p.pageNumber === lp.pageNumber) ||
            cloudMatch.content?.pages?.[idx];
          const localMediaValid =
            Boolean(lp.originalMediaUrl) && !String(lp.originalMediaUrl).startsWith('blob:');
          return {
            ...lp,
            originalMediaUrl: localMediaValid
              ? lp.originalMediaUrl
              : cp?.originalMediaUrl || lp.originalMediaUrl,
          };
        });
        merged.set(localZine.id, {
          ...localZine,
          coverImageUrl: mergedCover,
          content: {
            ...localZine.content,
            ...(mergedCover ? { coverMediaUrl: mergedCover } : {}),
            pages: mergedPages,
          },
          likes: Math.max(localZine.likes || 0, cloudMatch.likes || 0),
          isPublic: Boolean(localZine.isPublic || cloudMatch.isPublic),
        });
      } else {
        merged.set(localZine.id, localZine);
      }
    });
    cloud.forEach((cloudZine) => {
      if (!merged.has(cloudZine.id)) {
        merged.set(cloudZine.id, cloudZine);
      }
    });
    return fetchCompleteIssues(uid, Array.from(merged.values()));
  } catch (error) {
    console.warn('[Firebase] fetchUserZines skipped cloud query; local archive active:', error);
    return fetchCompleteIssues(uid, local);
  }
};

export const fetchCommunityZines = async (count = 60): Promise<ZineMetadata[]> => {
  const baseline = getProsceniumPublicZines(auth.currentUser?.uid);
  const merged = new Map<string, ZineMetadata>();

  // 1. Primary cross-device Proscenium feed from /shared_publications (visibility=public, status=published, routeKind=slug)
  try {
    const { fetchPublicProsceniumEditionsFromCloud } = await import('./sharedPublicationStore');
    const sharedPublic = await fetchPublicProsceniumEditionsFromCloud(count);
    sharedPublic.forEach((z) => {
      if (z?.id) merged.set(z.id, z);
    });
  } catch (error) {
    console.warn('[Firebase] fetchCommunityZines shared_publications read skipped:', error);
  }

  // 2. Legacy public zines collection (bounded to UI feed cap; sorted in JS)
  const boundedCount = Math.max(1, Math.min(60, count));
  try {
    const q = query(
      collection(db, 'zines'),
      where('isPublic', '==', true),
      orderBy('createdAt', 'desc'),
      limit(boundedCount)
    );
    const snap = await getDocs(q);
    const cloud = snap.docs
      .map((d) => hydrateCloudZine(d.data()))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    cloud.forEach((z) => {
      if (!merged.has(z.id)) merged.set(z.id, z);
    });
  } catch (error) {
    console.warn('[Firebase] fetchCommunityZines legacy zines query skipped:', error);
  }

  // 3. Baseline / local public editions
  baseline.forEach((z) => {
    if (!merged.has(z.id)) merged.set(z.id, z);
  });

  return Array.from(merged.values());
};

export const fetchPublicZineBySlugOrIdFromCloud = async (
  slugOrToken: string
): Promise<ZineMetadata | null> => {
  const clean = String(slugOrToken || '')
    .replace(/^\/?(z|s)\//, '')
    .replace(/^#zine\//, '')
    .split('?')[0]
    .trim();
  if (!clean) return null;

  // 1. Authoritative shared_publications lookup (supports both public slugs AND unlisted shr_ tokens)
  try {
    const { fetchSharedPublicationFromCloud } = await import('./sharedPublicationStore');
    const shared = await fetchSharedPublicationFromCloud(clean);
    if (shared?.zine) {
      return shared.zine;
    }
  } catch (error: any) {
    if (error?.code === 'EMBEDS_DISABLED' || error?.status === 403) {
      throw error;
    }
    console.warn('[Firebase] fetchSharedPublicationFromCloud skipped:', error);
  }

  // Unlisted tokens only resolve via shared_publications, never legacy zines fallback
  if (clean.startsWith('shr_')) {
    return null;
  }

  try {
    const directSnap = await getDoc(doc(db, 'zines', sanitizeId(clean)));
    if (directSnap.exists()) {
      const data = directSnap.data();
      if (data?.isPublic === true) {
        return hydrateCloudZine(data);
      }
    }

    const q = query(
      collection(db, 'zines'),
      where('isPublic', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data();
      const hydrated = hydrateCloudZine(data);
      const derivedSlug = buildZineSlug(hydrated.title, hydrated.id, hydrated.slug);
      if (
        hydrated.id === clean ||
        derivedSlug.toLowerCase() === clean.toLowerCase()
      ) {
        return hydrated;
      }
    }
    return null;
  } catch (error) {
    console.warn('[Firebase] fetchPublicZineBySlugOrIdFromCloud skipped:', error);
    return null;
  }
};

export const saveFoundationalOverrideToCloud = async (
  override: FoundationalOverrideRecord
): Promise<void> => {
  const isAuthorizedAdmin = await checkIsServerAdminUser(auth.currentUser?.uid);
  if (!isAuthorizedAdmin) {
    throw new Error('Only a server-verified administrator curator can edit Foundational Folio metadata.');
  }

  saveFoundationalOverride(override.editionId, override);
  const activeUid = override.curatorUid || auth.currentUser?.uid;
  if (!isCloudUser(activeUid)) return;

  const cleanId = sanitizeId(override.editionId);
  const path = `foundational_overrides/${cleanId}`;
  try {
    await setDoc(
      doc(db, 'foundational_overrides', cleanId),
      {
        editionId: cleanId,
        curatorUid: sanitizeId(activeUid!),
        title: truncateText(override.title || '', MAX_TITLE_LENGTH),
        subtitle: truncateText(override.subtitle || '', 240),
        abstract: truncateText(override.abstract || '', 1200),
        conceptualThesis: truncateText(override.conceptualThesis || '', 1200),
        authorCredit: truncateText(override.authorCredit || '', 120),
        oracularMirror: truncateText(override.oracular_mirror || '', 600),
        expandedReflection: truncateText(override.expanded_reflection || '', 2500),
        coverImageUrl: truncateText(override.coverImageUrl || '', 2000),
        featured: override.featured ?? true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
};

export const fetchFoundationalOverridesFromCloud = async (): Promise<
  Record<string, FoundationalOverrideRecord>
> => {
  const local = getFoundationalOverrides();
  try {
    const snap = await getDocs(
      query(
        collection(db, 'foundational_overrides'),
        where('featured', 'in', [true, false]),
        limit(12)
      )
    );
    snap.docs.forEach((d) => {
      const data = d.data();
      if (data?.editionId) {
        saveFoundationalOverride(data.editionId, {
          editionId: data.editionId,
          curatorUid: data.curatorUid,
          title: data.title || undefined,
          subtitle: data.subtitle || undefined,
          abstract: data.abstract || undefined,
          conceptualThesis: data.conceptualThesis || undefined,
          authorCredit: data.authorCredit || undefined,
          oracular_mirror: data.oracularMirror || undefined,
          expanded_reflection: data.expandedReflection || undefined,
          coverImageUrl: data.coverImageUrl || undefined,
          featured: typeof data.featured === 'boolean' ? data.featured : undefined,
          updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
        });
      }
    });
    return getFoundationalOverrides();
  } catch {
    return local;
  }
};

export const promoteEditionToFieldGuideInCloud = async (
  zine: ZineMetadata,
  options?: {
    curatorialNote?: string;
    disciplines?: string[];
    featured?: boolean;
    curatorHandle?: string;
  }
): Promise<FieldGuidePromotionRecord> => {
  const isAuthorizedAdmin = await checkIsServerAdminUser(auth.currentUser?.uid);
  if (!isAuthorizedAdmin || !auth.currentUser?.uid) {
    throw new Error(
      'Only a server-verified administrator curator can promote editions to the Field Guide.'
    );
  }

  const cleanId = sanitizeId(zine.id);
  const cleanOwnerId = sanitizeId(zine.userId || auth.currentUser.uid);
  const cleanAdminUid = sanitizeId(auth.currentUser.uid);
  const cleanSlug = (buildZineSlug(zine.title || 'edition', zine.id, zine.slug) || 'edition')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 120) || 'edition';

  const rawCover = (zine.coverImageUrl || zine.content?.coverMediaUrl || '').trim();
  const safeCover =
    rawCover && !rawCover.startsWith('data:') ? truncateText(rawCover, 2000) : '';

  const normalizedDisciplines = (
    options?.disciplines && options.disciplines.length > 0
      ? options.disciplines
      : zine.disciplines && zine.disciplines.length > 0
      ? zine.disciplines
      : [zine.tone || 'Editorial Monograph']
  )
    .map((d) => truncateText(String(d || '').trim(), 60))
    .filter(Boolean)
    .slice(0, 6);

  const authorHandle = truncateText(
    (zine.userHandle || 'curator').replace(/^@+/, '').trim() || 'curator',
    60
  );
  const curatorHandle = truncateText(
    (options?.curatorHandle || 'curator').replace(/^@+/, '').trim() || 'curator',
    60
  );

  const nowMs = Date.now();
  const existingLocal = getFieldGuidePromotions()[cleanId];
  const localRecord: FieldGuidePromotionRecord = {
    editionId: cleanId,
    sourceZineId: cleanId,
    sourceOwnerId: cleanOwnerId,
    title: truncateText((zine.title || 'Untitled Edition').trim() || 'Untitled Edition', MAX_TITLE_LENGTH),
    subtitle: truncateText((zine.subtitle || '').trim(), 240),
    abstract: truncateText(
      (zine.abstract || zine.content?.oracular_mirror || '').trim(),
      1200
    ),
    conceptualThesis: truncateText((zine.conceptualThesis || '').trim(), 1200),
    authorCredit: truncateText((zine.authorCredit || `@${authorHandle}`).trim(), 120),
    userHandle: authorHandle,
    slug: cleanSlug,
    tone: truncateText((zine.tone || 'Chic').trim() || 'Chic', 40),
    oracularMirror: truncateText((zine.content?.oracular_mirror || '').trim(), 600),
    coverImageUrl: safeCover,
    disciplines: normalizedDisciplines,
    curatorialNote: truncateText((options?.curatorialNote || '').trim(), 600),
    featured: Boolean(options?.featured),
    status: 'active',
    promotedByUid: existingLocal?.promotedByUid || cleanAdminUid,
    promotedByHandle: curatorHandle,
    promotedAt: existingLocal?.promotedAt || nowMs,
    updatedAt: nowMs,
  };

  const path = `field_guide_promotions/${cleanId}`;
  const docRef = doc(db, 'field_guide_promotions', cleanId);
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        title: localRecord.title,
        subtitle: localRecord.subtitle || '',
        abstract: localRecord.abstract,
        conceptualThesis: localRecord.conceptualThesis || '',
        authorCredit: localRecord.authorCredit || '',
        userHandle: localRecord.userHandle,
        slug: localRecord.slug,
        tone: localRecord.tone,
        oracularMirror: localRecord.oracularMirror || '',
        coverImageUrl: localRecord.coverImageUrl || '',
        disciplines: localRecord.disciplines,
        curatorialNote: localRecord.curatorialNote || '',
        featured: localRecord.featured,
        status: 'active',
        promotedByHandle: localRecord.promotedByHandle,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        editionId: cleanId,
        sourceZineId: cleanId,
        sourceOwnerId: cleanOwnerId,
        title: localRecord.title,
        subtitle: localRecord.subtitle || '',
        abstract: localRecord.abstract,
        conceptualThesis: localRecord.conceptualThesis || '',
        authorCredit: localRecord.authorCredit || '',
        userHandle: localRecord.userHandle,
        slug: localRecord.slug,
        tone: localRecord.tone,
        oracularMirror: localRecord.oracularMirror || '',
        coverImageUrl: localRecord.coverImageUrl || '',
        disciplines: localRecord.disciplines,
        curatorialNote: localRecord.curatorialNote || '',
        featured: localRecord.featured,
        status: 'active',
        promotedByUid: cleanAdminUid,
        promotedByHandle: localRecord.promotedByHandle,
        promotedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    saveFieldGuidePromotionLocal(localRecord);
    return localRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
};

export const removeEditionFromFieldGuideInCloud = async (
  editionId: string
): Promise<void> => {
  const isAuthorizedAdmin = await checkIsServerAdminUser(auth.currentUser?.uid);
  if (!isAuthorizedAdmin || !auth.currentUser?.uid) {
    throw new Error(
      'Only a server-verified administrator curator can remove promoted Field Guide editions.'
    );
  }
  const cleanId = sanitizeId(editionId);
  const path = `field_guide_promotions/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'field_guide_promotions', cleanId));
    removeFieldGuidePromotionLocal(cleanId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
};

export const fetchFieldGuidePromotionsFromCloud = async (): Promise<
  FieldGuidePromotionRecord[]
> => {
  const fallback = Object.values(getFieldGuidePromotions()).filter(
    (item) => item?.status === 'active'
  );
  try {
    const snap = await getDocs(
      query(
        collection(db, 'field_guide_promotions'),
        where('status', '==', 'active'),
        limit(24)
      )
    );
    const records: FieldGuidePromotionRecord[] = [];
    snap.docs.forEach((d) => {
      const data = d.data();
      if (!data?.editionId || data.status !== 'active') return;
      records.push({
        editionId: String(data.editionId),
        sourceZineId: String(data.sourceZineId || data.editionId),
        sourceOwnerId: String(data.sourceOwnerId || 'system'),
        title: String(data.title || 'Untitled Edition'),
        subtitle: typeof data.subtitle === 'string' && data.subtitle ? data.subtitle : undefined,
        abstract: String(data.abstract || ''),
        conceptualThesis:
          typeof data.conceptualThesis === 'string' && data.conceptualThesis
            ? data.conceptualThesis
            : undefined,
        authorCredit:
          typeof data.authorCredit === 'string' && data.authorCredit
            ? data.authorCredit
            : undefined,
        userHandle: String(data.userHandle || 'curator'),
        slug: String(data.slug || buildZineSlug(String(data.title || 'edition'), String(data.editionId))),
        tone: String(data.tone || 'Chic'),
        oracularMirror:
          typeof data.oracularMirror === 'string' && data.oracularMirror
            ? data.oracularMirror
            : undefined,
        coverImageUrl:
          typeof data.coverImageUrl === 'string' && data.coverImageUrl
            ? data.coverImageUrl
            : undefined,
        disciplines: Array.isArray(data.disciplines)
          ? data.disciplines.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
          : [],
        curatorialNote:
          typeof data.curatorialNote === 'string' && data.curatorialNote
            ? data.curatorialNote
            : undefined,
        featured: Boolean(data.featured),
        status: 'active',
        promotedByUid: String(data.promotedByUid || ''),
        promotedByHandle: String(data.promotedByHandle || 'curator'),
        promotedAt: data.promotedAt?.toMillis?.() || Date.now(),
        updatedAt: data.updatedAt?.toMillis?.() || Date.now(),
      });
    });
    replaceFieldGuidePromotionsCache(records);
    return records;
  } catch {
    return fallback;
  }
};

export const addEcho = async (zineId: string, echo: Omit<Echo, 'id'>): Promise<void> => {
  const echoId = sanitizeId(`echo_${Date.now()}`);
  const fullEcho: Echo = { ...echo, id: echoId };
  saveEchoLocally(zineId, fullEcho);

  if (!isCloudUser(echo.userId) || zineId.startsWith('zine_seed_') || zineId.startsWith('local_')) {
    return;
  }

  const cleanZineId = sanitizeId(zineId);
  try {
    await setDoc(doc(db, 'zines', cleanZineId, 'echoes', echoId), {
      id: echoId,
      zineId: cleanZineId,
      userId: sanitizeId(echo.userId),
      userHandle: truncateText(echo.userHandle || 'Witness', MAX_HANDLE_LENGTH) || 'Witness',
      userAvatar: truncateText(
        echo.userAvatar && !echo.userAvatar.startsWith('data:') ? echo.userAvatar : '',
        2000
      ),
      text: truncateText(echo.text || '', MAX_ECHO_LENGTH) || 'Resonance noted.',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('[Firebase] addEcho cloud sync skipped; saved locally:', error);
  }
};

export const fetchEchoes = async (zineId: string, maxItems = 100): Promise<Echo[]> => {
  const local = getLocalEchoes(zineId);
  if (!auth.currentUser || zineId.startsWith('zine_seed_') || zineId.startsWith('local_')) {
    return local;
  }
  const cleanZineId = sanitizeId(zineId);
  const boundedLimit = Math.max(1, Math.min(200, maxItems));
  try {
    const q = query(
      collection(db, 'zines', cleanZineId, 'echoes'),
      where('zineId', '==', cleanZineId),
      orderBy('createdAt', 'asc'),
      limit(boundedLimit)
    );
    const snap = await getDocs(q);
    const cloud: Echo[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        userId: data.userId,
        userHandle: data.userHandle,
        userAvatar: data.userAvatar || undefined,
        type: 'text',
        text: data.text,
        timestamp: data.createdAt?.toMillis?.() || Date.now(),
      };
    });
    const merged = new Map<string, Echo>();
    cloud.forEach((e) => merged.set(e.id, e));
    local.forEach((e) => {
      if (!merged.has(e.id)) merged.set(e.id, e);
    });
    return Array.from(merged.values());
  } catch (error) {
    console.warn('[Firebase] fetchEchoes cloud sync skipped; local echoes active:', error);
    return local;
  }
};

export const addToPocket = async (
  uid: string,
  type: PocketItem['type'],
  content: PocketItem['content'],
  options?: {
    folderId?: string;
    anchorIds?: string[];
    source?: PocketItem['source'];
    approvalState?: PocketItem['approvalState'];
    archived?: boolean;
    pinned?: boolean;
  }
): Promise<string> => {
  const defaultFolderByType: Record<PocketItem['type'], string> = {
    image: 'folder_plates',
    video: 'folder_plates',
    audio: 'folder_exhibitions',
    file: 'folder_exhibitions',
    saved_plate: 'folder_plates',
    zine_card: 'folder_exhibitions',
    mirror_reading: 'folder_omens',
    omen: 'folder_omens',
    refraction_report: 'folder_exhibitions',
    script: 'folder_exhibitions',
    echo: 'folder_exhibitions',
    palette: 'folder_plates',
  };

  const itemId = sanitizeId(`pkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const item: PocketItem = {
    id: itemId,
    userId: uid,
    folderId: options?.folderId !== undefined ? options.folderId : defaultFolderByType[type] || 'folder_exhibitions',
    anchorIds: options?.anchorIds || [],
    source: options?.source || 'user_stated',
    approvalState: options?.approvalState || 'approved',
    archived: Boolean(options?.archived),
    pinned: Boolean(options?.pinned),
    type,
    savedAt: Date.now(),
    content,
  };
  await saveCompletePocketItem(uid, item);

  if (!isCloudUser(uid)) return itemId;

  const safeDurableUrl = (url?: string) => (isDurableMediaUrl(url) ? url : undefined);

  try {
    await setDoc(doc(db, 'pocket', itemId), {
      id: itemId,
      userId: sanitizeId(uid),
      type,
      title:
        truncateText(
          content.savedReport?.diagnosisTitle ||
            content.mirrorReading?.todaysMotif?.title ||
            content.plateHeadline ||
            content.fileName ||
            content.zineTitle ||
            content.prompt ||
            content.omenText ||
            'Archival Fragment',
          300
        ) || 'Archival Fragment',
      body: truncateText(
        content.savedReport?.summaryQuote ||
          content.mirrorReading?.reflectiveInterpretation ||
          content.textExcerpt ||
          content.omenText ||
          content.prompt ||
          content.scriptBody ||
          '',
        2000
      ),
      meta: truncateText(
        JSON.stringify({
          aspectRatio: content.aspectRatio,
          zineId: content.zineId,
          zineTitle: content.zineTitle,
          zineTone: content.zineTone,
          plateNumber: content.plateNumber,
          plateHeadline: content.plateHeadline,
          plateLayout: content.plateLayout,
          fileName: content.fileName,
          mimeType: content.mimeType,
          fileSize: content.fileSize,
          duration: content.duration,
          imageUrl: safeDurableUrl(content.imageUrl),
          videoUrl: safeDurableUrl(content.videoUrl),
          posterImageUrl: safeDurableUrl(content.posterImageUrl),
          audioUrl: safeDurableUrl(content.audioUrl),
          fileUrl: safeDurableUrl(content.fileUrl),
          colors: content.colors,
          tags: content.tags,
          folderId: item.folderId,
          anchorIds: item.anchorIds,
          archived: item.archived,
          pinned: item.pinned,
        }),
        2000
      ),
      createdAt: serverTimestamp(),
    });
    return itemId;
  } catch (error) {
    console.warn('[Firebase] addToPocket cloud sync skipped; saved locally:', error);
    return itemId;
  }
};

export const fetchPocketItems = async (uid: string): Promise<PocketItem[]> => {
  const local = getLocalPocket(uid);
  if (!isCloudUser(uid)) return fetchCompletePocket(uid, local);
  try {
    const documents = await fetchLegacyCollection('pocket', uid);
    const cloud: PocketItem[] = documents.map((d) => {
      const data = d.data();
      let parsedMeta: any = {};
      try {
        parsedMeta = JSON.parse(data.meta || '{}');
      } catch {}
      return {
        id: data.id,
        userId: data.userId,
        folderId: parsedMeta.folderId || 'folder_exhibitions',
        anchorIds: parsedMeta.anchorIds || [],
        archived: Boolean(parsedMeta.archived),
        pinned: Boolean(parsedMeta.pinned),
        source: 'user_stated',
        approvalState: 'approved',
        type: data.type,
        savedAt: data.createdAt?.toMillis?.() || Date.now(),
        content: {
          zineTitle: parsedMeta.zineTitle || data.title,
          prompt: data.title,
          omenText: data.body || data.title,
          ...parsedMeta,
        },
      };
    });
    const merged = new Map<string, PocketItem>();
    local.forEach((i) => merged.set(i.id, i));
    cloud.forEach((i) => {
      if (!merged.has(i.id)) merged.set(i.id, i);
    });
    return fetchCompletePocket(uid, Array.from(merged.values()));
  } catch (error) {
    console.warn('[Firebase] fetchPocketItems cloud sync skipped; local pocket active:', error);
    return fetchCompletePocket(uid, local);
  }
};

export const deleteFromPocket = async (uid: string, itemId: string): Promise<void> => {
  await fetchCompletePocket(uid);
  await workspaceRecords.remove(uid, 'pocket', itemId);
  deletePocketItemLocally(itemId, uid);
  if (!isCloudUser(uid) || itemId.startsWith('pkt_seed_')) return;
  const cleanId = sanitizeId(itemId);
  try {
    await deleteDoc(doc(db, 'pocket', cleanId));
  } catch (error) {
    console.warn('[Firebase] deleteFromPocket cloud sync skipped; removed locally:', error);
  }
};

/**
 * Uploads a binary media asset (File, Blob, or Data URI) to Firebase Storage.
 * Target: gs://mimiyou.firebasestorage.app/users/{userId}/{folder}/{filename}
 */
async function decodeImageForPortrait(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dw: number, dh: number) => void; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, sx, sy, sw, sh, dw, dh) => ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dw, dh),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement for mobile formats where createImageBitmap rejects
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, sx, sy, sw, sh, dw, dh) => ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

async function renderSquarePortraitBlob(
  decoded: { width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dw: number, dh: number) => void },
  maxEdge: number,
  quality: number
): Promise<{ blob: Blob; ext: 'webp' | 'jpg' }> {
  const side = Math.min(decoded.width, decoded.height);
  const sx = Math.max(0, Math.floor((decoded.width - side) / 2));
  const sy = Math.max(0, Math.floor((decoded.height - side) / 2));
  const target = Math.max(1, Math.min(maxEdge, side));

  const canvas = document.createElement('canvas');
  canvas.width = target;
  canvas.height = target;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable. Please retry in another browser.');
  decoded.draw(context, sx, sy, side, side, target, target);

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/webp', quality)
  );
  if (webpBlob && webpBlob.type === 'image/webp') {
    return { blob: webpBlob, ext: 'webp' };
  }
  const jpegBlob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not prepare portrait.'))),
      'image/jpeg',
      quality
    )
  );
  return { blob: jpegBlob, ext: 'jpg' };
}

/**
 * Uploads a cropped square profile portrait to Firebase Storage when signed in,
 * with an automatic compact WebP/JPEG fallback that persists inside Firestore
 * `users/{uid}/private_state/account` (and locally in IndexedDB/localStorage in Ghost mode).
 */
export async function uploadProfilePortrait(uid: string, file: File): Promise<string> {
  const isHeicPortrait =
    /\.(heic|heif)$/i.test(file.name || '') ||
    file.type === 'image/heic' ||
    file.type === 'image/heif';
  if (!file.type.startsWith('image/') && !isHeicPortrait) {
    throw new Error('Choose an image for your portrait.');
  }
  if (file.size > 50 * 1024 * 1024) throw new Error('Choose an image smaller than 50 MB.');

  let sourceFile: File = file;
  if (isHeicPortrait) {
    const { convertHeicBlobToJpeg } = await import('../utils/imageNormalization');
    const jpegBlob = await convertHeicBlobToJpeg(file, 0.9);
    sourceFile = new File([jpegBlob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), {
      type: 'image/jpeg',
    });
  }

  const decoded = await decodeImageForPortrait(sourceFile);
  try {
    if (isCloudUser(uid)) {
      const { blob, ext } = await renderSquarePortraitBlob(decoded, 1024, 0.9);
      try {
        return await uploadMediaToStorage(
          uid,
          'portraits',
          blob,
          `profile_${crypto.randomUUID()}.${ext}`
        );
      } catch (storageError) {
        console.warn(
          '[Firebase] Storage portrait upload unavailable; falling back to compact Firestore portrait:',
          storageError
        );
      }
    }

    // Compact 512px portrait persists reliably in Firestore private_state/account & IndexedDB/localStorage
    const { blob: compactBlob } = await renderSquarePortraitBlob(decoded, 512, 0.84);
    return blobToDataURL(compactBlob);
  } finally {
    decoded.cleanup();
  }
}

export const blobToDataURL = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error || new Error('Could not read the selected file.'));
  reader.readAsDataURL(blob);
});

const storageUploadDedupeCache = new Map<string, string>();
const storageUploadInflight = new Map<string, Promise<string>>();
let cachedR2UploadAvailability: { checkedAt: number; available: boolean } | null = null;

async function computeUploadSha256Hex(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback deterministic hex fingerprint when SubtleCrypto is unavailable
  }
  const bytes = new Uint8Array(buf);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((b + i) & 0xff), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}${bytes.length
    .toString(16)
    .padStart(8, '0')}`;
}

async function isServerR2CdnAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  const now = Date.now();
  if (cachedR2UploadAvailability && now - cachedR2UploadAvailability.checkedAt < 5 * 60 * 1000) {
    return cachedR2UploadAvailability.available;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    const res = await fetch('/api/storage/status', {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      cachedR2UploadAvailability = { checkedAt: now, available: false };
      return false;
    }
    const status = (await res.json()) as { r2Configured?: boolean };
    const available = Boolean(status?.r2Configured);
    cachedR2UploadAvailability = { checkedAt: now, available };
    return available;
  } catch {
    cachedR2UploadAvailability = { checkedAt: now, available: false };
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function tryUploadToServerR2Cdn(params: {
  blob: Blob;
  folder: 'specimens' | 'covers' | 'portraits' | 'echoes' | 'exports' | 'publications';
  scope: 'private' | 'public';
  contentType: string;
  filename: string;
}): Promise<string | null> {
  // Keep base64 API payload lean on mobile to avoid WebKit RAM spikes; larger blobs stream directly to Firebase Storage
  const isMobile =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent || '');
  const maxApiBytes = isMobile ? 4 * 1024 * 1024 : 10 * 1024 * 1024;
  if (params.blob.size > maxApiBytes) return null;
  if (!(await isServerR2CdnAvailable())) return null;
  const user = auth.currentUser;
  if (!user) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const idToken = await Promise.race([
      user.getIdToken(),
      new Promise<string>((_, reject) =>
        setTimeout(() => reject(new Error('Token refresh timed out')), 4_000)
      ),
    ]);
    const dataUrl = await blobToDataURL(params.blob);
    const resp = await fetch('/api/storage/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        dataBase64: dataUrl,
        contentType: params.contentType,
        folder: params.folder,
        scope: params.scope,
        filename: params.filename,
      }),
    });
    if (resp.status === 501) {
      cachedR2UploadAvailability = { checkedAt: Date.now(), available: false };
      return null;
    }
    if (!resp.ok) {
      console.warn(`[Cloudflare R2] Upload returned HTTP ${resp.status}; falling back to Firebase Storage.`);
      return null;
    }
    const json = (await resp.json()) as { cdnUrl?: string; url?: string };
    const resolved = json?.cdnUrl || json?.url || '';
    return /^https?:\/\//i.test(resolved) ? resolved : null;
  } catch (err) {
    console.warn('[Cloudflare R2] Upload unavailable; falling back to Firebase Storage:', err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const uploadMediaToStorage = async (
  uid: string,
  folder: 'specimens' | 'covers' | 'portraits' | 'echoes' | 'exports' | 'publications' | 'trailers',
  dataOrBlob: Blob | File | string,
  filename?: string,
  options?: { scope?: 'private' | 'public' }
): Promise<string> => {
  // Resolve ephemeral blob: URLs to real Blobs immediately so they never leak into persistence
  let resolvedInput: Blob | File | string = dataOrBlob;
  if (typeof resolvedInput === 'string' && resolvedInput.startsWith('blob:')) {
    const response = await fetch(resolvedInput);
    if (!response.ok) {
      throw new Error('Could not read selected media blob before upload.');
    }
    resolvedInput = await response.blob();
  }

  // Already a durable external or bundled asset URL
  if (typeof resolvedInput === 'string' && !resolvedInput.startsWith('data:')) {
    return resolvedInput;
  }

  // Guest / unauthenticated fallback: compress raster images to compact WebP so they never blow localStorage quota
  if (!isCloudUser(uid)) {
    if (typeof resolvedInput === 'string') {
      if (resolvedInput.startsWith('data:image/') && resolvedInput.length > 140_000) {
        try {
          const parsed = parseDataUrlToMediaPayload(resolvedInput, filename);
          const exactBytes = new Uint8Array(parsed.bytes.byteLength);
          exactBytes.set(parsed.bytes);
          const rawBlob = new Blob([exactBytes.buffer], { type: parsed.mimeType });
          const optimized = await optimizeImageBlobForStorage(rawBlob, {
            maxEdge: 1400,
            quality: 0.8,
          });
          if (optimized.compressed && optimized.optimizedBytes < optimized.originalBytes) {
            return await blobToDataURL(optimized.blob);
          }
        } catch {
          // Keep original data URL if compression fails
        }
      }
      return resolvedInput;
    }
    if (resolvedInput.type.startsWith('image/')) {
      try {
        const optimized = await optimizeImageBlobForStorage(resolvedInput, {
          maxEdge: 1400,
          quality: 0.8,
        });
        return await blobToDataURL(optimized.blob);
      } catch {
        // Fallback to raw blob data URL
      }
    }
    return blobToDataURL(resolvedInput);
  }

  let uploadBlob: Blob;
  let contentType: string;

  if (typeof resolvedInput === 'string') {
    const parsed = parseDataUrlToMediaPayload(resolvedInput, filename);
    contentType = parsed.mimeType;
    const exactBytes = new Uint8Array(parsed.bytes.byteLength);
    exactBytes.set(parsed.bytes);
    uploadBlob = new Blob([exactBytes.buffer], { type: contentType });
  } else {
    const rawType = resolvedInput.type || '';
    let detectedMime: string | null = null;
    if (
      !rawType ||
      rawType === 'application/octet-stream' ||
      rawType === 'binary/octet-stream'
    ) {
      try {
        const headerBytes = new Uint8Array(await resolvedInput.slice(0, 64).arrayBuffer());
        detectedMime = detectMimeTypeFromBytes(headerBytes);
      } catch {
        detectedMime = null;
      }
    }
    const blobName =
      filename ||
      (typeof File !== 'undefined' && resolvedInput instanceof File ? resolvedInput.name : undefined);
    contentType = normalizeMimeType(rawType || detectedMime || undefined, blobName);
    uploadBlob =
      resolvedInput.type === contentType
        ? resolvedInput
        : new Blob([resolvedInput], { type: contentType });
  }

  // Phase 1 optimization: transcode oversized raster images to crisp WebP before cloud upload
  // for 5-15x smaller storage footprint, faster uploads, and lower CDN egress.
  if (contentType.startsWith('image/') && contentType !== 'image/svg+xml' && contentType !== 'image/gif') {
    try {
      const optimized = await optimizeImageBlobForStorage(uploadBlob, {
        maxEdge: isConstrainedMobileBrowser() ? 1280 : 1600,
        quality: 0.82,
      });
      if (optimized.compressed && optimized.optimizedBytes < optimized.originalBytes) {
        uploadBlob = optimized.blob;
        contentType = optimized.mimeType;
      }
    } catch {
      // Proceed with original uploadBlob if WebP optimization fails
    }
  }

  const cleanUid = sanitizeId(uid);
  const isPublicScope = options?.scope === 'public' || folder === 'publications';
  const scopeLabel: 'public' | 'private' = isPublicScope ? 'public' : 'private';

  // Content-addressed SHA-256 deduplication: identical media is stored once and served as immutable
  const contentHash = await computeUploadSha256Hex(uploadBlob);
  const resolvedName = ensureFilenameMatchesMime(
    `${folder}_${contentHash.slice(0, 32)}`,
    contentType
  );
  const dedupeKey = `${scopeLabel}:${cleanUid}:${folder}:${resolvedName}`;

  const cachedUrl = storageUploadDedupeCache.get(dedupeKey);
  if (cachedUrl) return cachedUrl;

  const inflight = storageUploadInflight.get(dedupeKey);
  if (inflight) return inflight;

  const uploadTask = (async () => {
    // Primary zero-egress path: Cloudflare R2 CDN when configured on the deployment
    // (Trailers stream directly to Firebase Storage public/{uid}/trailers/ for durable public MP4 playback.)
    if (folder !== 'trailers') {
      const r2CdnUrl = await tryUploadToServerR2Cdn({
        blob: uploadBlob,
        folder,
        scope: scopeLabel,
        contentType,
        filename: resolvedName,
      });
      if (r2CdnUrl) {
        storageUploadDedupeCache.set(dedupeKey, r2CdnUrl);
        return r2CdnUrl;
      }
    }

    // Standard path: Firebase Storage with content-addressed immutable CDN caching
    const path = isPublicScope
      ? `public/${cleanUid}/${folder}/${resolvedName}`
      : `users/${cleanUid}/${folder}/${resolvedName}`;
    const fileRef = storageRef(storage, path);

    try {
      const uploadAndResolve = (async () => {
        await uploadBytes(fileRef, uploadBlob, {
          contentType,
          cacheControl: isPublicScope
            ? 'public, max-age=31536000, immutable'
            : 'private, max-age=31536000, immutable',
        });
        return await getDownloadURL(fileRef);
      })();
      const timeoutMs = contentType.startsWith('video/') ? 60_000 : 18_000;
      const url = await Promise.race([
        uploadAndResolve,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Storage upload timed out for ${path}`)), timeoutMs)
        ),
      ]);
      storageUploadDedupeCache.set(dedupeKey, url);
      return url;
    } catch (error) {
      console.warn(
        `[Firebase Storage] Upload failed for ${path} (${contentType}); existing asset retained:`,
        error
      );
      throw error;
    }
  })();

  storageUploadInflight.set(dedupeKey, uploadTask);
  try {
    return await uploadTask;
  } finally {
    storageUploadInflight.delete(dedupeKey);
  }
};

/**
 * Uploads audio recording for an echo to Firebase Storage.
 */
export const uploadAudioEcho = async (
  uid: string,
  zineId: string,
  audioBlob: Blob
): Promise<string> => {
  return uploadMediaToStorage(uid, 'echoes', audioBlob, `echo_${zineId}_${Date.now()}.webm`);
};

/**
 * Uploads a rendered edition trailer MP4 to Firebase Storage under `public/{uid}/trailers/`
 * so saved trailers remain durably playable across sessions, restarts, and signed-out public views.
 * Returns null if the user is not signed in to a cloud account.
 */
export const uploadPublicTrailerToStorage = async (
  uid: string,
  zineId: string,
  videoBlob: Blob | File,
  filenameHint?: string
): Promise<string | null> => {
  if (!isCloudUser(uid)) return null;
  const safeZineId = sanitizeId(zineId || 'edition');
  const rawName = (filenameHint || `trailer_${safeZineId}_${Date.now()}.mp4`)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 96);
  const finalName = /\.(mp4|webm|mov)$/i.test(rawName) ? rawName : `${rawName}.mp4`;
  const normalizedBlob =
    videoBlob.type && /^video\//i.test(videoBlob.type)
      ? videoBlob
      : new Blob([videoBlob], { type: 'video/mp4' });
  const uploadedUrl = await uploadMediaToStorage(
    uid,
    'trailers',
    normalizedBlob,
    finalName,
    { scope: 'public' }
  );
  return /^https?:\/\//i.test(uploadedUrl) ? uploadedUrl : null;
};

/**
 * Uploads a living portrait for Aesthetic Dossier.
 */
export const uploadDossierPortrait = async (
  uid: string,
  portraitDataUri: string
): Promise<string> => {
  return uploadMediaToStorage(uid, 'portraits', portraitDataUri, `portrait_${Date.now()}.png`);
};

/**
 * Syncs an Aesthetic Dossier to Firestore.
 */
export const saveDossierToCloud = async (
  dossier: AestheticDossierRecord
): Promise<void> => {
  if (!isCloudUser(dossier.ownerId)) return;
  const cleanId = sanitizeId(dossier.id);

  try {
    const docRef = doc(db, 'dossiers', cleanId);
    const payload = {
      id: cleanId,
      ownerId: sanitizeId(dossier.ownerId),
      version: dossier.version || 1,
      versionLabel: truncateText(dossier.versionLabel || 'Genesis', 80),
      statement: truncateText(dossier.statement || 'Sovereign taste thesis.', 2000),
      dimensionsJson: truncateText(JSON.stringify(dossier.dimensions || {}), 20000),
      dialecticsJson: truncateText(JSON.stringify(dossier.dialectics || []), 10000),
      boundariesJson: truncateText(JSON.stringify(dossier.boundaries || []), 10000),
      provenanceLinksJson: truncateText(JSON.stringify(dossier.provenanceLinks || []), 10000),
      portraitUrl: truncateText(dossier.portraitUrl || '', 2000),
      updatedAt: serverTimestamp(),
    };

    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('[Firebase] saveDossierToCloud cloud sync skipped; saved locally:', error);
  }
};

export function formatFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email or password is incorrect. You can also use Reset Password below.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in or resetting your password.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters.';
    case 'auth/operation-not-allowed':
      return 'Email & Password sign-in is not yet enabled in this Firebase project. Enable it under Firebase Console → Authentication → Sign-in method → Email/Password.';
    case 'auth/requires-recent-login':
      return 'For your security, please re-enter your current password or sign in again before changing your email or password.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in was canceled before completion.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication settings.';
    case 'auth/credential-already-in-use':
      return 'That Google account is already linked to another Mimi account. Sign out and sign in directly with Google, or pick a different Google account.';
    case 'auth/provider-already-linked':
      return 'A Google account is already linked to this Mimi account.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email under another sign-in method. Sign in with your email & password first, then link Google in Account Access.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase Authentication. Check your connection and retry.';
    default:
      if (error instanceof Error && error.message) {
        return error.message.replace(/^Firebase:\s*/i, '').replace(/\s*\(auth\/[^)]+\)\.?$/i, '').trim() || 'Authentication request failed.';
      }
      return 'Authentication request failed. Please try again.';
  }
}

export async function signInWithEmail(email: string, pass: string) {
  try {
    return await signInWithEmailAndPassword(auth, email.trim(), pass);
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

const CANONICAL_AUTH_CONTINUE_URL = 'https://www.mimi.you';
const APPROVED_AUTH_CONTINUE_HOSTS = new Set([
  'www.mimi.you',
  'mimi.you',
  'localhost',
  '127.0.0.1',
  'www.mimi.fish',
  'mimi.fish',
  'www.mimi.asia',
  'mimi.asia',
  'mimiyou.vercel.app',
  'mimiyoustudio.vercel.app',
]);

function getAuthActionCodeSettings() {
  if (typeof window !== 'undefined' && window.location?.origin) {
    try {
      const parsed = new URL(window.location.origin);
      const host = parsed.hostname.toLowerCase();
      if (
        APPROVED_AUTH_CONTINUE_HOSTS.has(host) ||
        host.endsWith('.us-east1.run.app')
      ) {
        return { url: parsed.origin };
      }
    } catch {
      // Fall back to canonical production origin
    }
  }
  return { url: CANONICAL_AUTH_CONTINUE_URL };
}

export async function signUpWithEmail(email: string, pass: string) {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    try {
      await sendEmailVerification(credential.user, getAuthActionCodeSettings());
    } catch {
      // Non-fatal if verification email is rate-limited; user can resend from Identity Vault.
    }
    return credential;
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail, getAuthActionCodeSettings());
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('Sign in with an account email before requesting verification.');
  }
  try {
    await sendEmailVerification(currentUser, getAuthActionCodeSettings());
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function requestEmailUpdate(
  newEmail: string,
  currentPassword?: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Sign in to a cloud account before updating your email address.');
  }
  const cleanNewEmail = newEmail.trim();
  if (!cleanNewEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNewEmail)) {
    throw new Error('Please enter a valid new email address.');
  }
  if (currentUser.email && currentUser.email.toLowerCase() === cleanNewEmail.toLowerCase()) {
    throw new Error('That email address is already linked to your account.');
  }

  const providerIds = currentUser.providerData.map((p) => p.providerId);
  const hasPasswordProvider = providerIds.includes('password');
  const hasGoogleProvider = providerIds.includes('google.com');

  try {
    if (hasPasswordProvider && currentUser.email) {
      if (!currentPassword) {
        throw new Error('Please enter your current password to confirm this email change.');
      }
      const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, cred);
    } else if (hasGoogleProvider) {
      await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
    }
    await verifyBeforeUpdateEmail(currentUser, cleanNewEmail, getAuthActionCodeSettings());
  } catch (error) {
    if (error instanceof Error && !('code' in error)) {
      throw error;
    }
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email || currentUser.isAnonymous) {
    throw new Error('Sign in with an email and password account to change your password.');
  }
  if (!currentPassword) {
    throw new Error('Please enter your current password.');
  }
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  try {
    const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
    await reauthenticateWithCredential(currentUser, cred);
    await updatePassword(currentUser, newPassword);
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function signOutAccount(): Promise<void> {
  try {
    setCachedGoogleAccessToken(null);
    await firebaseSignOut(auth);
  } catch (error) {
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function generateApiKey(
  userId: string,
  options?: { label?: string; scopes?: SovereignKeyScope[]; rateLimitPerMinute?: number }
): Promise<{
  rawKey: string;
  keyPrefix: string;
  record: SovereignApiKeyRecord;
  allKeys: SovereignApiKeyRecord[];
}> {
  const generated = await generateSovereignApiKeyRecord({
    userId: userId || 'ghost_user',
    label: options?.label,
    scopes: options?.scopes,
    rateLimitPerMinute: options?.rateLimitPerMinute,
  });

  // Legacy client-writable Firestore `apiKeys` collection is retired;
  // server-issued API keys are persisted exclusively in server-only `mimi_keys_v2`.
  return {
    rawKey: generated.rawKey,
    keyPrefix: generated.keyPrefix,
    record: generated.record,
    allKeys: generated.allKeys,
  };
}

// ============================================================================
// PHASE P1 — PERSISTENT TASTE LEDGER, TASTE GRAPH, & VERIFIED NEURAL EMBEDDINGS
// ============================================================================

export async function saveTasteEventToCloud(
  uid: string,
  event: TasteEventRecord
): Promise<boolean> {
  if (!isCloudUser(uid)) return false;
  const payload = sanitizeTasteEventForCloud(event, uid);
  const path = `users/${payload.ownerId}/taste_events/${payload.id}`;
  try {
    const docRef = doc(db, 'users', payload.ownerId, 'taste_events', payload.id);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await updateDoc(docRef, {
        polarity: payload.polarity,
        origin: payload.origin,
        approvalState: payload.approvalState,
        label: payload.label,
        note: payload.note,
        fragmentIds: payload.fragmentIds,
        dimensionTags: payload.dimensionTags,
        weight: payload.weight,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTasteEventsFromCloud(
  uid: string,
  maxItems = 120
): Promise<TasteEventRecord[]> {
  const local = getLocalTasteEvents(uid);
  if (!isCloudUser(uid)) return local;

  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const path = `users/${cleanUid}/taste_events`;
  try {
    const q = query(
      collection(db, 'users', cleanUid, 'taste_events'),
      where('ownerId', '==', cleanUid),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(200, maxItems)))
    );
    const snap = await getDocs(q);
    const cloudEvents: TasteEventRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      cloudEvents.push(
        normalizeTasteEvent(
          {
            ...data,
            id: docSnap.id,
            createdAt: firestoreTimestampToMs(data.createdAt),
            updatedAt: firestoreTimestampToMs(data.updatedAt),
          },
          cleanUid
        )
      );
    });
    const merged = mergeTasteEvents(local, cloudEvents, 150);
    saveLocalTasteEvents(merged, uid);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncTasteGraphToCloud(
  uid: string,
  graph: { nodes: TasteNode[]; edges: TasteEdge[] }
): Promise<{ nodesSynced: number; edgesSynced: number }> {
  if (!isCloudUser(uid)) return { nodesSynced: 0, edgesSynced: 0 };
  const cleanUid = sanitizeBlueprintId(uid, 'usr');

  // Prioritize explicit user-stated / approved / rejected nodes first within write budget
  const prioritizedNodes = [...(graph.nodes || [])]
    .sort((a, b) => {
      const score = (n: TasteNode) =>
        (n.source === 'user_stated' ? 30 : 0) +
        (n.approvalState === 'rejected' || n.nodeType === 'rejected_characteristic' ? 25 : 0) +
        (n.approvalState === 'approved' || n.approvalState === 'applied' ? 15 : 0) +
        (n.weight || 0);
      return score(b) - score(a);
    })
    .slice(0, 48);

  // Determine existing document IDs in 2 bounded queries instead of up to 120 individual getDoc() round-trips
  const [existingNodesSnap, existingEdgesSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'users', cleanUid, 'taste_graph_nodes'),
        where('ownerId', '==', cleanUid),
        limit(200)
      )
    ).catch(() => null),
    getDocs(
      query(
        collection(db, 'users', cleanUid, 'taste_graph_edges'),
        where('ownerId', '==', cleanUid),
        limit(250)
      )
    ).catch(() => null),
  ]);
  const existingNodeIds = new Set<string>(existingNodesSnap?.docs.map((d) => d.id) || []);
  const existingEdgeIds = new Set<string>(existingEdgesSnap?.docs.map((d) => d.id) || []);

  const syncedNodeIds = new Set<string>();
  const batch = writeBatch(db);
  let nodesSynced = 0;

  for (const node of prioritizedNodes) {
    const payload = sanitizeTasteGraphNodeForCloud(node, cleanUid);
    syncedNodeIds.add(payload.id);
    const docRef = doc(db, 'users', cleanUid, 'taste_graph_nodes', payload.id);
    if (existingNodeIds.has(payload.id)) {
      batch.update(docRef, {
        label: payload.label,
        nodeType: payload.nodeType,
        source: payload.source,
        approvalState: payload.approvalState,
        visibility: payload.visibility,
        semanticRing: payload.semanticRing,
        subtitle: payload.subtitle,
        description: payload.description,
        colorHex: payload.colorHex,
        provenanceNote: payload.provenanceNote,
        linkedEntityId: payload.linkedEntityId,
        sourceChamber: payload.sourceChamber,
        accessionCode: payload.accessionCode,
        weight: payload.weight,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    nodesSynced += 1;
  }

  let edgesSynced = 0;
  const candidateEdges = (graph.edges || []).slice(0, 72);
  for (const edge of candidateEdges) {
    const payload = sanitizeTasteGraphEdgeForCloud(edge, cleanUid);
    if (!payload) continue;
    if (!syncedNodeIds.has(payload.sourceNodeId) || !syncedNodeIds.has(payload.targetNodeId)) {
      continue;
    }
    const docRef = doc(db, 'users', cleanUid, 'taste_graph_edges', payload.id);
    if (existingEdgeIds.has(payload.id)) {
      batch.update(docRef, {
        relation: payload.relation,
        approvalState: payload.approvalState,
        source: payload.source,
        rationale: payload.rationale,
        weight: payload.weight,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    edgesSynced += 1;
  }

  if (nodesSynced > 0 || edgesSynced > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${cleanUid}/taste_graph_nodes`);
    }
  }

  return { nodesSynced, edgesSynced };
}

export async function fetchTasteGraphFromCloud(
  uid: string
): Promise<{ nodes: TasteNode[]; edges: TasteEdge[] } | null> {
  if (!isCloudUser(uid)) return null;
  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const nodesPath = `users/${cleanUid}/taste_graph_nodes`;
  const edgesPath = `users/${cleanUid}/taste_graph_edges`;

  try {
    const [nodesSnap, edgesSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', cleanUid, 'taste_graph_nodes'),
          where('ownerId', '==', cleanUid),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', cleanUid, 'taste_graph_edges'),
          where('ownerId', '==', cleanUid),
          limit(150)
        )
      ),
    ]);

    const nodes: TasteNode[] = [];
    nodesSnap.forEach((docSnap) => {
      const d = docSnap.data();
      nodes.push({
        id: docSnap.id,
        ownerId: cleanUid,
        label: String(d.label || 'Taste Node'),
        nodeType: String(d.nodeType || 'cultural_reference'),
        source: String(d.source || 'user_stated'),
        approvalState: d.approvalState || 'approved',
        visibility: d.visibility || 'private',
        semanticRing: d.semanticRing || 'references',
        subtitle: d.subtitle || undefined,
        description: d.description || undefined,
        colorHex: d.colorHex || undefined,
        provenanceNote: d.provenanceNote || undefined,
        linkedEntityId: d.linkedEntityId || undefined,
        sourceChamber: d.sourceChamber || undefined,
        accessionCode: d.accessionCode || undefined,
        weight: typeof d.weight === 'number' ? d.weight : 5,
        schemaVersion: 1,
        createdAt: firestoreTimestampToMs(d.createdAt),
        updatedAt: firestoreTimestampToMs(d.updatedAt),
      });
    });

    const edges: TasteEdge[] = [];
    edgesSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d.sourceNodeId || !d.targetNodeId || d.sourceNodeId === d.targetNodeId) return;
      edges.push({
        id: docSnap.id,
        ownerId: cleanUid,
        sourceNodeId: String(d.sourceNodeId),
        targetNodeId: String(d.targetNodeId),
        relation: d.relation || 'references',
        approvalState: d.approvalState || 'approved',
        source: String(d.source || 'user_stated'),
        rationale: d.rationale || undefined,
        weight: typeof d.weight === 'number' ? d.weight : 1,
        schemaVersion: 1,
        createdAt: firestoreTimestampToMs(d.createdAt),
        updatedAt: firestoreTimestampToMs(d.updatedAt),
      });
    });

    return { nodes, edges };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `${nodesPath} | ${edgesPath}`);
  }
}

export async function saveSemanticEmbeddingsToCloud(
  uid: string,
  entries: Array<{
    text: string;
    values: number[];
    source: string;
    model?: string;
    artifactType?: SemanticEmbeddingArtifactType;
    artifactId?: string;
  }>
): Promise<number> {
  if (!isCloudUser(uid)) return 0;
  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const validPayloads = entries
    .slice(0, 24)
    .map((rawEntry) => sanitizeSemanticEmbeddingForCloud(rawEntry, cleanUid))
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (validPayloads.length === 0) return 0;

  // Check existing embedding IDs in parallel, then commit all writes in one atomic writeBatch
  const existingSnaps = await Promise.all(
    validPayloads.map((payload) =>
      getDoc(doc(db, 'users', cleanUid, 'semantic_embeddings', payload.id)).catch(() => null)
    )
  );

  const batch = writeBatch(db);
  validPayloads.forEach((payload, idx) => {
    const docRef = doc(db, 'users', cleanUid, 'semantic_embeddings', payload.id);
    if (existingSnaps[idx]?.exists()) {
      batch.update(docRef, {
        normalizedText: payload.normalizedText,
        artifactType: payload.artifactType,
        artifactId: payload.artifactId,
        model: payload.model,
        source: payload.source,
        dimensions: payload.dimensions,
        values: payload.values,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });

  try {
    await batch.commit();
    return validPayloads.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${cleanUid}/semantic_embeddings`);
  }
}

export async function fetchSemanticEmbeddingsFromCloud(
  uid: string,
  maxItems = 120
): Promise<PersistedSemanticEmbedding[]> {
  if (!isCloudUser(uid)) return [];
  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const path = `users/${cleanUid}/semantic_embeddings`;
  try {
    const q = query(
      collection(db, 'users', cleanUid, 'semantic_embeddings'),
      where('ownerId', '==', cleanUid),
      limit(Math.max(1, Math.min(200, maxItems)))
    );
    const snap = await getDocs(q);
    const out: PersistedSemanticEmbedding[] = [];
    snap.forEach((docSnap) => {
      const hydrated = hydratePersistedEmbeddingFromCloud({
        ...docSnap.data(),
        id: docSnap.id,
      });
      if (hydrated) out.push(hydrated);
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ============================================================================
// PHASE P2 — VALIDATED INQUIRIES & KNOWLEDGE RECORDS (FIRESTORE)
// ============================================================================

export async function saveValidatedInquiryToCloud(
  uid: string,
  record: ValidatedInquiryRecord
): Promise<boolean> {
  if (!isCloudUser(uid)) return false;
  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const payload = sanitizeValidatedInquiryForCloud(record, cleanUid);
  const docRef = doc(db, 'users', cleanUid, 'validated_inquiries', payload.id);
  const path = `users/${cleanUid}/validated_inquiries/${payload.id}`;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() || {};
      if (existingData.status === 'archived') {
        return false;
      }
      const existingRev = Number(existingData.revisionCount || 0);
      const preservedOrigin =
        typeof existingData.origin === 'string' &&
        (VALID_INQUIRY_ORIGINS as readonly string[]).includes(existingData.origin)
          ? existingData.origin
          : payload.origin;
      const mergedQueries = mergeInquiryQueries(
        existingData.queries,
        payload.queries,
        record.updatedAt || Date.now()
      );
      const mergedReceiptIds = mergeInquiryReceiptIds(
        existingData.receiptIds,
        payload.receiptIds
      );
      const mergedLinkedZineIds = Array.from(
        new Set([
          ...(Array.isArray(existingData.linkedZineIds) ? existingData.linkedZineIds : []),
          ...payload.linkedZineIds,
        ])
      )
        .map((zid) => sanitizeBlueprintId(String(zid || ''), ''))
        .filter(Boolean)
        .slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedZineIdsMaxCount);
      const mergedLinkedScryQueries = Array.from(
        new Set([
          ...(Array.isArray(existingData.linkedScryQueries) ? existingData.linkedScryQueries : []),
          ...payload.linkedScryQueries,
        ])
      )
        .map((sq) =>
          String(sq || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedScryQueryMaxLength)
        )
        .filter(Boolean)
        .slice(0, INQUIRY_BLUEPRINT_LIMITS.linkedScryQueriesMaxCount);

      await updateDoc(docRef, {
        title: payload.title,
        originalThought: payload.originalThought,
        intent: payload.intent,
        intentRationale: payload.intentRationale,
        stage: payload.stage,
        status: payload.status,
        coreThesis: payload.coreThesis,
        conceptualTension: payload.conceptualTension,
        scopeNote: payload.scopeNote,
        guidingQuestions: payload.guidingQuestions,
        aestheticDimensions: payload.aestheticDimensions,
        supportingContextIds: payload.supportingContextIds,
        supportingContextSummary: payload.supportingContextSummary,
        proposalSummary: payload.proposalSummary,
        editorialAngle: payload.editorialAngle,
        researchDirections: payload.researchDirections,
        suggestedNextAction: payload.suggestedNextAction,
        generationSource: payload.generationSource,
        userReviewNotes: payload.userReviewNotes,
        revisionCount: Math.max(existingRev, payload.revisionCount),
        linkedZineIds: mergedLinkedZineIds,
        linkedScryQueries: mergedLinkedScryQueries,
        tasteEventId: payload.tasteEventId,
        origin: preservedOrigin,
        queries: mergedQueries,
        receiptIds: mergedReceiptIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchValidatedInquiriesFromCloud(
  uid: string,
  maxItems = 60
): Promise<ValidatedInquiryRecord[]> {
  if (!isCloudUser(uid)) return [];
  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const path = `users/${cleanUid}/validated_inquiries`;
  try {
    const q = query(
      collection(db, 'users', cleanUid, 'validated_inquiries'),
      where('ownerId', '==', cleanUid),
      limit(Math.max(1, Math.min(100, maxItems)))
    );
    const snap = await getDocs(q);
    const cloudRecords: ValidatedInquiryRecord[] = [];
    snap.forEach((docSnap) => {
      const hydrated = hydrateValidatedInquiryFromCloud(docSnap.data(), docSnap.id);
      if (hydrated) cloudRecords.push(hydrated);
    });
    const localRecords = getLocalValidatedInquiries(uid);
    const merged = mergeValidatedInquiries(localRecords, cloudRecords);
    saveLocalValidatedInquiries(merged, uid);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteValidatedInquiryFromCloud(
  uid: string,
  inquiryId: string
): Promise<boolean> {
  if (!isCloudUser(uid)) return false;
  const cleanUid = sanitizeBlueprintId(uid, 'usr');
  const cleanId = sanitizeBlueprintId(inquiryId, '');
  if (!cleanId) return false;
  const path = `users/${cleanUid}/validated_inquiries/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', cleanUid, 'validated_inquiries', cleanId));
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Wire non-blocking cloud persistence sinks for localArchive mutations (debounced for graph writes)
const pendingGraphSyncTimers = new Map<string, ReturnType<typeof setTimeout>>();

const wireCloudTastePersistenceSinks = () => {
  registerCloudTastePersistenceSinks({
    onTasteEvent: (uid, event) => {
      if (!isCloudUser(uid)) return;
      void saveTasteEventToCloud(uid, event).catch(() => {
        // Structured Firestore error already emitted by handleFirestoreError; local ledger remains intact
      });
    },
    onTasteGraph: (uid, graph) => {
      if (!isCloudUser(uid)) return;
      const prevTimer = pendingGraphSyncTimers.get(uid);
      if (prevTimer) clearTimeout(prevTimer);
      const timer = setTimeout(() => {
        pendingGraphSyncTimers.delete(uid);
        void syncTasteGraphToCloud(uid, graph).catch(() => {
          // Structured Firestore error already emitted by handleFirestoreError; local graph remains intact
        });
      }, 800);
      pendingGraphSyncTimers.set(uid, timer);
    },
    onValidatedInquiry: (uid, record) => {
      if (!isCloudUser(uid)) return;
      void saveValidatedInquiryToCloud(uid, record).catch(() => {
        // Structured Firestore error already emitted by handleFirestoreError; local record remains intact
      });
    },
    onDeleteValidatedInquiry: (uid, inquiryId) => {
      if (!isCloudUser(uid)) return;
      void deleteValidatedInquiryFromCloud(uid, inquiryId).catch(() => {
        // Structured Firestore error already emitted by handleFirestoreError
      });
    },
  });
};

if (typeof queueMicrotask === 'function') {
  queueMicrotask(wireCloudTastePersistenceSinks);
} else {
  setTimeout(wireCloudTastePersistenceSinks, 0);
}

// ============================================================================
// BYOK (Bring Your Own Key) Encrypted Account Vault Persistence
// Strictly owner-only subcollection: users/{uid}/private_vault/byok_gemini
// Plaintext Gemini API keys are rejected client-side and by firestore.rules.
// ============================================================================

export const PRIVATE_BYOK_VAULT_SUBCOLLECTION = 'private_vault';
export const PRIVATE_BYOK_GEMINI_DOC_ID = 'byok_gemini';

export const BYOK_ENVELOPE_TOKEN_CLIENT_REGEX =
  /^v1\.[A-Za-z0-9_-]{12,32}\.[A-Za-z0-9_-]{16,32}\.[A-Za-z0-9_-]{16,512}$/;

export interface UserByokSettings {
  ownerId: string;
  provider: 'google-gemini';
  envelopeVersion: 1;
  envelopeToken: string;
  maskedKey: string;
  enabled: boolean;
  verified: boolean;
  verifiedAt: string;
  modelChecked: string;
  latencyMs: number;
}

export interface SaveUserByokSettingsInput {
  envelopeVersion?: 1;
  envelopeToken: string;
  maskedKey: string;
  enabled?: boolean;
  verified?: boolean;
  verifiedAt?: string;
  modelChecked?: string;
  latencyMs?: number;
}

function isCloudByokUid(uid?: string | null): uid is string {
  return Boolean(
    uid &&
      typeof uid === 'string' &&
      !uid.startsWith('ghost_') &&
      /^[a-zA-Z0-9_-]{1,128}$/.test(uid)
  );
}

function getByokVaultPath(uid: string): string {
  return `users/${uid}/${PRIVATE_BYOK_VAULT_SUBCOLLECTION}/${PRIVATE_BYOK_GEMINI_DOC_ID}`;
}

function sanitizeByokSettingsInput(
  input: SaveUserByokSettingsInput
): Required<SaveUserByokSettingsInput> {
  const token = String(input.envelopeToken || '').trim();
  if (!BYOK_ENVELOPE_TOKEN_CLIENT_REGEX.test(token) || token.length > 1024) {
    throw new Error(
      'Encrypted BYOK envelope token is malformed and cannot be saved to Firestore.'
    );
  }
  const maskedKey = String(input.maskedKey || '').trim().slice(0, 32);
  if (!maskedKey || maskedKey.length < 3) {
    throw new Error('Masked key preview is required to save account BYOK settings.');
  }
  const verifiedAt = String(input.verifiedAt || new Date().toISOString()).trim().slice(0, 64);
  const modelChecked = String(input.modelChecked || 'gemini-4-hydrogen').trim().slice(0, 80);
  const latencyMs =
    typeof input.latencyMs === 'number' && Number.isFinite(input.latencyMs) && input.latencyMs >= 0
      ? Math.min(120000, Math.round(input.latencyMs))
      : 0;

  return {
    envelopeVersion: 1,
    envelopeToken: token,
    maskedKey,
    enabled: input.enabled !== false,
    verified: input.verified !== false,
    verifiedAt,
    modelChecked,
    latencyMs,
  };
}

/**
 * Loads the signed-in user's encrypted BYOK Gemini settings from their owner-only
 * Firestore profile vault (`users/{uid}/private_vault/byok_gemini`).
 */
export async function loadUserByokSettings(uid: string): Promise<UserByokSettings | null> {
  if (!isCloudByokUid(uid) || !auth.currentUser || auth.currentUser.uid !== uid) {
    return null;
  }
  const ref = doc(db, 'users', uid, PRIVATE_BYOK_VAULT_SUBCOLLECTION, PRIVATE_BYOK_GEMINI_DOC_ID);
  try {
    const snap = await Promise.race([
      getDoc(ref),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('BYOK vault read timed out after 4s.')), 4_000)
      ),
    ]);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const token = typeof data.envelopeToken === 'string' ? data.envelopeToken.trim() : '';
    const maskedKey = typeof data.maskedKey === 'string' ? data.maskedKey.trim() : '';
    if (!BYOK_ENVELOPE_TOKEN_CLIENT_REGEX.test(token) || !maskedKey) {
      return null;
    }
    return {
      ownerId: uid,
      provider: 'google-gemini',
      envelopeVersion: 1,
      envelopeToken: token,
      maskedKey,
      enabled: data.enabled !== false,
      verified: Boolean(data.verified),
      verifiedAt: typeof data.verifiedAt === 'string' ? data.verifiedAt : '',
      modelChecked:
        typeof data.modelChecked === 'string' ? data.modelChecked : 'gemini-4-hydrogen',
      latencyMs:
        typeof data.latencyMs === 'number' && Number.isFinite(data.latencyMs) ? data.latencyMs : 0,
    };
  } catch (error) {
    console.warn(
      '[BYOK Vault] Unable to load user BYOK settings:',
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
}

/**
 * Saves a user's server-sealed AES-256-GCM BYOK settings to their owner-only Firestore
 * vault (`users/{uid}/private_vault/byok_gemini`). Never writes plaintext API keys.
 */
export async function saveUserByokSettings(
  uid: string,
  settings: SaveUserByokSettingsInput
): Promise<UserByokSettings> {
  if (!isCloudByokUid(uid) || !auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in with a verified cloud account to save your BYOK settings.');
  }

  const sanitized = sanitizeByokSettingsInput(settings);
  const path = getByokVaultPath(uid);
  const ref = doc(db, 'users', uid, PRIVATE_BYOK_VAULT_SUBCOLLECTION, PRIVATE_BYOK_GEMINI_DOC_ID);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        envelopeVersion: sanitized.envelopeVersion,
        envelopeToken: sanitized.envelopeToken,
        maskedKey: sanitized.maskedKey,
        enabled: sanitized.enabled,
        verified: sanitized.verified,
        verifiedAt: sanitized.verifiedAt,
        modelChecked: sanitized.modelChecked,
        latencyMs: sanitized.latencyMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        provider: 'google-gemini',
        envelopeVersion: sanitized.envelopeVersion,
        envelopeToken: sanitized.envelopeToken,
        maskedKey: sanitized.maskedKey,
        enabled: sanitized.enabled,
        verified: sanitized.verified,
        verifiedAt: sanitized.verifiedAt,
        modelChecked: sanitized.modelChecked,
        latencyMs: sanitized.latencyMs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      ownerId: uid,
      provider: 'google-gemini',
      ...sanitized,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Persists only the `enabled` routing preference on the user's Firestore BYOK settings.
 */
export async function updateUserByokSettingsEnabled(
  uid: string,
  enabled: boolean
): Promise<boolean> {
  if (!isCloudByokUid(uid) || !auth.currentUser || auth.currentUser.uid !== uid) {
    return false;
  }
  const path = getByokVaultPath(uid);
  const ref = doc(db, 'users', uid, PRIVATE_BYOK_VAULT_SUBCOLLECTION, PRIVATE_BYOK_GEMINI_DOC_ID);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) return false;
    await updateDoc(ref, {
      enabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Permanently removes the user's encrypted BYOK settings document from Firestore.
 */
export async function clearUserByokSettings(uid: string): Promise<void> {
  if (!isCloudByokUid(uid) || !auth.currentUser || auth.currentUser.uid !== uid) {
    return;
  }
  const path = getByokVaultPath(uid);
  const ref = doc(db, 'users', uid, PRIVATE_BYOK_VAULT_SUBCOLLECTION, PRIVATE_BYOK_GEMINI_DOC_ID);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}





