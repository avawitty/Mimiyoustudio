import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, isCloudUser } from './firebase';
import type {
  CuratorTierGrantRecord,
  EditorialDispatchRecord,
  StageCurationRecord,
} from '../types';

export type ServerAdminRole = 'super_admin' | 'admin' | 'curator_admin' | null;
export type SubordinateAdminRole = 'admin' | 'curator_admin';

export interface AdminRoleDocSnapshot {
  uid: string;
  role: 'super_admin' | 'admin' | 'curator_admin';
  status: 'active' | 'revoked';
  active: boolean;
  grantedBy: string;
  grantSource: string;
  reason: string;
  grantedAt: number | null;
  updatedAt: number | null;
  revokedAt: number | null;
}

export const LOCAL_STAGE_CURATIONS_KEY = 'mimi_stage_curations_v1';
export const STAGE_CURATIONS_CHANGED_EVENT = 'mimi:stage-curations-changed';
export const LOCAL_EDITORIAL_DISPATCHES_KEY = 'mimi_editorial_dispatches_v1';
export const EDITORIAL_DISPATCHES_CHANGED_EVENT = 'mimi:editorial-dispatches-changed';
export const LAST_BACKUP_STORAGE_KEY = 'mimi_last_backup_at_v1';
export const MANAGED_CURATORS_STORAGE_KEY = 'mimi_managed_curators_v1';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function cleanFirestoreId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  if (!cleaned || !SAFE_ID_RE.test(cleaned)) {
    throw new Error('Invalid document identifier.');
  }
  return cleaned;
}

function toMillis(val: unknown): number | null {
  if (!val) return null;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'object' && val !== null) {
    const maybeTs = val as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') return maybeTs.toMillis();
    if (typeof maybeTs.seconds === 'number') return maybeTs.seconds * 1000;
  }
  return null;
}

function emitEvent(name: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(name));
    }
  } catch {
    // Non-fatal
  }
}

// ============================================================================
// PURE HELPERS (unit-testable, zero network side-effects)
// ============================================================================

export function isTierGrantActive(
  grant: CuratorTierGrantRecord | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!grant || grant.status !== 'active') return false;
  if (grant.expiresAt !== null && grant.expiresAt <= nowMs) return false;
  return grant.tier === 'corps' || grant.tier === 'atelier' || grant.tier === 'patron';
}

export function getActiveGrantedTier(
  grant: CuratorTierGrantRecord | null | undefined,
  nowMs: number = Date.now()
): 'corps' | 'atelier' | 'patron' | null {
  return isTierGrantActive(grant, nowMs) ? grant!.tier : null;
}

export function applyStageCurations<T extends { id: string }>(
  items: T[],
  curations: Record<string, StageCurationRecord>,
  includeHidden: boolean
): {
  ordered: T[];
  hiddenIds: Set<string>;
  spotlightIds: Set<string>;
} {
  const hiddenIds = new Set<string>();
  const spotlightMap = new Map<string, number>();

  Object.values(curations).forEach((rec) => {
    if (rec.action === 'hidden') {
      hiddenIds.add(rec.editionId);
    } else if (rec.action === 'spotlight') {
      spotlightMap.set(rec.editionId, rec.updatedAt || 0);
    }
  });

  const visible = includeHidden ? [...items] : items.filter((item) => !hiddenIds.has(item.id));

  const spotlights: T[] = [];
  const regular: T[] = [];
  const hidden: T[] = [];

  for (const item of visible) {
    if (hiddenIds.has(item.id)) {
      hidden.push(item);
    } else if (spotlightMap.has(item.id)) {
      spotlights.push(item);
    } else {
      regular.push(item);
    }
  }

  spotlights.sort((a, b) => (spotlightMap.get(b.id) || 0) - (spotlightMap.get(a.id) || 0));

  return {
    ordered: [...spotlights, ...regular, ...hidden],
    hiddenIds,
    spotlightIds: new Set(spotlightMap.keys()),
  };
}

export function readLastBackupTimestamp(): number | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function stampBackupTimestamp(ms: number = Date.now()): number {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LAST_BACKUP_STORAGE_KEY, String(ms));
    }
  } catch {
    // Non-fatal
  }
  return ms;
}

export interface BackupReminderState {
  lastBackupAt: number | null;
  daysSinceBackup: number | null;
  isDue: boolean;
  label: string;
}

export function evaluateBackupReminder(
  lastBackupAt: number | null,
  nowMs: number = Date.now(),
  intervalDays: number = 7
): BackupReminderState {
  if (!lastBackupAt || !Number.isFinite(lastBackupAt) || lastBackupAt <= 0) {
    return {
      lastBackupAt: null,
      daysSinceBackup: null,
      isDue: true,
      label: 'No backup downloaded yet',
    };
  }
  const days = Math.max(0, Math.floor((nowMs - lastBackupAt) / (1000 * 60 * 60 * 24)));
  const isDue = days >= intervalDays;
  const label =
    days === 0
      ? 'Backed up today'
      : days === 1
      ? 'Backed up yesterday'
      : `Last backed up ${days} days ago`;
  return {
    lastBackupAt,
    daysSinceBackup: days,
    isDue,
    label,
  };
}

// ============================================================================
// SERVER ADMIN ROLE & DELEGATION (/admins/{adminUid})
// ============================================================================

export async function getServerAdminRole(uid?: string | null): Promise<ServerAdminRole> {
  const targetUid = uid || auth.currentUser?.uid || null;
  if (!targetUid || !isCloudUser(targetUid) || !auth.currentUser || auth.currentUser.isAnonymous) {
    return null;
  }
  try {
    const tokenResult = await auth.currentUser.getIdTokenResult();
    const claims = tokenResult?.claims || {};
    const emailVerified =
      auth.currentUser.emailVerified === true || claims.email_verified === true;
    if (!emailVerified) return null;

    const claimRole = typeof claims.role === 'string' ? claims.role : '';
    const claimSuperAdmin = claimRole === 'super_admin';
    const claimAdmin =
      claims.admin === true ||
      claimRole === 'admin' ||
      claimRole === 'curator_admin' ||
      claimSuperAdmin;

    try {
      const snap = await getDoc(doc(db, 'admins', cleanFirestoreId(targetUid)));
      if (snap.exists()) {
        const data = snap.data();
        if (
          data?.revoked === true ||
          data?.active === false ||
          data?.status === 'revoked'
        ) {
          return null;
        }
        const docRole = typeof data?.role === 'string' ? data.role : '';
        if (data?.active === true && data?.status !== 'revoked') {
          if (docRole === 'super_admin') return 'super_admin';
          if (docRole === 'admin') return claimSuperAdmin ? 'super_admin' : 'admin';
          if (docRole === 'curator_admin') {
            return claimSuperAdmin ? 'super_admin' : 'curator_admin';
          }
        }
      }
    } catch {
      // Fall back to verified token claims when admin doc cannot be read
    }

    if (claimSuperAdmin) return 'super_admin';
    if (claimRole === 'admin') return 'admin';
    if (claimRole === 'curator_admin') return 'curator_admin';
    if (claimAdmin) return 'admin';
    return null;
  } catch {
    return null;
  }
}

export async function fetchAdminRoleDoc(targetUid: string): Promise<AdminRoleDocSnapshot | null> {
  const safeUid = cleanFirestoreId(targetUid);
  const snap = await getDoc(doc(db, 'admins', safeUid));
  if (!snap.exists()) return null;
  const d = snap.data();
  const role =
    d?.role === 'super_admin' || d?.role === 'admin' || d?.role === 'curator_admin'
      ? d.role
      : 'curator_admin';
  return {
    uid: safeUid,
    role,
    status: d?.status === 'revoked' || d?.active === false ? 'revoked' : 'active',
    active: d?.active === true && d?.status !== 'revoked',
    grantedBy: typeof d?.grantedBy === 'string' ? d.grantedBy : '',
    grantSource: typeof d?.grantSource === 'string' ? d.grantSource : '',
    reason: typeof d?.reason === 'string' ? d.reason : '',
    grantedAt: toMillis(d?.grantedAt),
    updatedAt: toMillis(d?.updatedAt),
    revokedAt: toMillis(d?.revokedAt),
  };
}

export async function grantSubordinateAdminRole(input: {
  targetUid: string;
  role: SubordinateAdminRole;
  reason: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Sign in with a verified super administrator account first.');
  }
  const safeTargetUid = cleanFirestoreId(input.targetUid);
  if (safeTargetUid === currentUser.uid) {
    throw new Error('You cannot modify your own administrator record.');
  }
  const reason = input.reason.trim().slice(0, 400);
  if (reason.length < 4) {
    throw new Error('Provide a brief audit reason (at least 4 characters).');
  }

  const ref = doc(db, 'admins', safeTargetUid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    if (existing.data()?.role === 'super_admin') {
      throw new Error('Super administrator records cannot be modified from the app.');
    }
    await updateDoc(ref, {
      role: input.role,
      status: 'active',
      active: true,
      reason,
      revokedAt: null,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      uid: safeTargetUid,
      role: input.role,
      status: 'active',
      active: true,
      grantedBy: currentUser.uid,
      grantSource: 'super_admin_grant',
      reason,
      grantedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      revokedAt: null,
    });
  }
}

export async function revokeSubordinateAdminRole(input: {
  targetUid: string;
  reason: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Sign in with a verified super administrator account first.');
  }
  const safeTargetUid = cleanFirestoreId(input.targetUid);
  if (safeTargetUid === currentUser.uid) {
    throw new Error('You cannot revoke your own administrator access.');
  }
  const reason = input.reason.trim().slice(0, 400);
  if (reason.length < 4) {
    throw new Error('Provide a brief revocation reason (at least 4 characters).');
  }

  const ref = doc(db, 'admins', safeTargetUid);
  await updateDoc(ref, {
    status: 'revoked',
    active: false,
    reason,
    revokedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ============================================================================
// STAGE SPOTLIGHT & MODERATION (/stage_curations/{editionId})
// ============================================================================

export function getCachedStageCurations(): Record<string, StageCurationRecord> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(LOCAL_STAGE_CURATIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StageCurationRecord>) : {};
  } catch {
    return {};
  }
}

function saveCachedStageCurations(map: Record<string, StageCurationRecord>): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_STAGE_CURATIONS_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage quota errors
  }
  emitEvent(STAGE_CURATIONS_CHANGED_EVENT);
}

export async function fetchStageCurationsFromCloud(): Promise<Record<string, StageCurationRecord>> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'stage_curations'),
        where('action', 'in', ['spotlight', 'hidden']),
        limit(200)
      )
    );
    const next: Record<string, StageCurationRecord> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.editionId !== 'string') return;
      if (d.action !== 'spotlight' && d.action !== 'hidden') return;
      next[d.editionId] = {
        editionId: d.editionId,
        action: d.action,
        reason: typeof d.reason === 'string' ? d.reason : '',
        curatorUid: typeof d.curatorUid === 'string' ? d.curatorUid : '',
        curatorHandle: typeof d.curatorHandle === 'string' ? d.curatorHandle : 'Curator',
        updatedAt: toMillis(d.updatedAt) || Date.now(),
      };
    });
    saveCachedStageCurations(next);
    return next;
  } catch {
    return getCachedStageCurations();
  }
}

export async function setStageCurationInCloud(input: {
  editionId: string;
  action: 'spotlight' | 'hidden';
  reason?: string;
  curatorHandle: string;
}): Promise<StageCurationRecord> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to curate the Stage.');
  }
  const safeId = cleanFirestoreId(input.editionId);
  const cleanHandle = (input.curatorHandle || 'Curator').trim().replace(/^@+/, '').slice(0, 60) || 'Curator';
  const cleanReason = (input.reason || '').trim().slice(0, 400);

  await setDoc(doc(db, 'stage_curations', safeId), {
    editionId: safeId,
    action: input.action,
    reason: cleanReason,
    curatorUid: currentUser.uid,
    curatorHandle: cleanHandle,
    updatedAt: serverTimestamp(),
  });

  const record: StageCurationRecord = {
    editionId: safeId,
    action: input.action,
    reason: cleanReason,
    curatorUid: currentUser.uid,
    curatorHandle: cleanHandle,
    updatedAt: Date.now(),
  };

  const currentMap = getCachedStageCurations();
  currentMap[safeId] = record;
  saveCachedStageCurations(currentMap);
  return record;
}

export async function clearStageCurationInCloud(editionId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to update the Stage.');
  }
  const safeId = cleanFirestoreId(editionId);
  await deleteDoc(doc(db, 'stage_curations', safeId));

  const currentMap = getCachedStageCurations();
  delete currentMap[safeId];
  saveCachedStageCurations(currentMap);
}

// ============================================================================
// COMPLIMENTARY TIER GRANTS (/curator_tier_grants/{targetUid})
// ============================================================================

function parseTierGrantDoc(id: string, d: Record<string, unknown>): CuratorTierGrantRecord | null {
  if (!d) return null;
  const tier = d.tier === 'corps' || d.tier === 'atelier' || d.tier === 'patron' ? d.tier : null;
  if (!tier) return null;
  return {
    targetUid: typeof d.targetUid === 'string' ? d.targetUid : id,
    targetHandle: typeof d.targetHandle === 'string' ? d.targetHandle : 'curator',
    tier,
    status: d.status === 'revoked' ? 'revoked' : 'active',
    expiresAt: toMillis(d.expiresAt),
    reason: typeof d.reason === 'string' ? d.reason : '',
    grantedByUid: typeof d.grantedByUid === 'string' ? d.grantedByUid : '',
    grantedByHandle: typeof d.grantedByHandle === 'string' ? d.grantedByHandle : 'Curator',
    grantedAt: toMillis(d.grantedAt) || 0,
    updatedAt: toMillis(d.updatedAt) || 0,
  };
}

export async function fetchMyActiveTierGrant(uid: string): Promise<CuratorTierGrantRecord | null> {
  if (!uid || !isCloudUser(uid)) return null;
  try {
    const snap = await getDoc(doc(db, 'curator_tier_grants', cleanFirestoreId(uid)));
    if (!snap.exists()) return null;
    const record = parseTierGrantDoc(snap.id, snap.data() as Record<string, unknown>);
    if (!record || !isTierGrantActive(record)) return null;
    return record;
  } catch {
    return null;
  }
}

export async function listTierGrantsFromCloud(): Promise<CuratorTierGrantRecord[]> {
  const snap = await getDocs(
    query(
      collection(db, 'curator_tier_grants'),
      where('status', 'in', ['active', 'revoked']),
      limit(100)
    )
  );
  const rows: CuratorTierGrantRecord[] = [];
  snap.forEach((docSnap) => {
    const parsed = parseTierGrantDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
    if (parsed) rows.push(parsed);
  });
  return rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function grantComplimentaryTierInCloud(input: {
  targetUid: string;
  targetHandle: string;
  tier: 'corps' | 'atelier' | 'patron';
  durationDays: number | null;
  reason: string;
  grantedByHandle: string;
}): Promise<CuratorTierGrantRecord> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to grant complimentary tiers.');
  }
  const safeTargetUid = cleanFirestoreId(input.targetUid);
  const cleanTargetHandle = (input.targetHandle || 'curator').trim().replace(/^@+/, '').slice(0, 60) || 'curator';
  const cleanGranterHandle = (input.grantedByHandle || 'Curator').trim().replace(/^@+/, '').slice(0, 60) || 'Curator';
  const cleanReason = input.reason.trim().slice(0, 400);
  if (!cleanReason) {
    throw new Error('Provide a brief note describing why this tier access is granted.');
  }

  const expiresAtMs =
    typeof input.durationDays === 'number' && input.durationDays > 0
      ? Date.now() + input.durationDays * 24 * 60 * 60 * 1000
      : null;

  const ref = doc(db, 'curator_tier_grants', safeTargetUid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, {
      targetHandle: cleanTargetHandle,
      tier: input.tier,
      status: 'active',
      expiresAt: expiresAtMs ? Timestamp.fromMillis(expiresAtMs) : null,
      reason: cleanReason,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      targetUid: safeTargetUid,
      targetHandle: cleanTargetHandle,
      tier: input.tier,
      status: 'active',
      expiresAt: expiresAtMs ? Timestamp.fromMillis(expiresAtMs) : null,
      reason: cleanReason,
      grantedByUid: currentUser.uid,
      grantedByHandle: cleanGranterHandle,
      grantedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return {
    targetUid: safeTargetUid,
    targetHandle: cleanTargetHandle,
    tier: input.tier,
    status: 'active',
    expiresAt: expiresAtMs,
    reason: cleanReason,
    grantedByUid: currentUser.uid,
    grantedByHandle: cleanGranterHandle,
    grantedAt: existing.exists() ? toMillis(existing.data()?.grantedAt) || Date.now() : Date.now(),
    updatedAt: Date.now(),
  };
}

export async function revokeComplimentaryTierInCloud(targetUid: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to revoke a complimentary tier.');
  }
  const safeTargetUid = cleanFirestoreId(targetUid);
  await updateDoc(doc(db, 'curator_tier_grants', safeTargetUid), {
    status: 'revoked',
    updatedAt: serverTimestamp(),
  });
}

// ============================================================================
// EDITORIAL DISPATCHES (/editorial_dispatches/{dispatchId})
// ============================================================================

export function getCachedEditorialDispatches(): EditorialDispatchRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LOCAL_EDITORIAL_DISPATCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EditorialDispatchRecord[]) : [];
  } catch {
    return [];
  }
}

function saveCachedEditorialDispatches(list: EditorialDispatchRecord[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCAL_EDITORIAL_DISPATCHES_KEY, JSON.stringify(list));
    }
  } catch {
    // Non-fatal
  }
  emitEvent(EDITORIAL_DISPATCHES_CHANGED_EVENT);
}

export async function fetchEditorialDispatchesFromCloud(
  includeArchived = false
): Promise<EditorialDispatchRecord[]> {
  try {
    const colRef = collection(db, 'editorial_dispatches');
    const q = includeArchived
      ? query(colRef, orderBy('updatedAt', 'desc'), limit(50))
      : query(colRef, where('status', '==', 'published'), limit(50));
    const snap = await getDocs(q);
    const items: EditorialDispatchRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (!d || typeof d.dispatchId !== 'string') return;
      items.push({
        dispatchId: d.dispatchId,
        kind: d.kind === 'curated_suite' ? 'curated_suite' : 'seasonal_reading',
        title: typeof d.title === 'string' ? d.title : '',
        summary: typeof d.summary === 'string' ? d.summary : '',
        mandate: typeof d.mandate === 'string' ? d.mandate : '',
        editionLabel: typeof d.editionLabel === 'string' ? d.editionLabel : 'Edition',
        status: d.status === 'archived' ? 'archived' : 'published',
        authorUid: typeof d.authorUid === 'string' ? d.authorUid : '',
        authorHandle: typeof d.authorHandle === 'string' ? d.authorHandle : 'Curator',
        publishedAt: toMillis(d.publishedAt) || Date.now(),
        updatedAt: toMillis(d.updatedAt) || Date.now(),
      });
    });
    items.sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
    if (!includeArchived) {
      saveCachedEditorialDispatches(items);
    }
    return items;
  } catch {
    return getCachedEditorialDispatches();
  }
}

export async function publishEditorialDispatchInCloud(input: {
  dispatchId?: string;
  kind: 'seasonal_reading' | 'curated_suite';
  title: string;
  summary: string;
  mandate?: string;
  editionLabel: string;
  authorHandle: string;
}): Promise<EditorialDispatchRecord> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to publish dispatches.');
  }
  const safeId = cleanFirestoreId(
    input.dispatchId || `dispatch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  );
  const title = input.title.trim().slice(0, 200);
  const summary = input.summary.trim().slice(0, 1200);
  const mandate = (input.mandate || '').trim().slice(0, 800);
  const editionLabel = (input.editionLabel || 'Current Issue').trim().slice(0, 80);
  const authorHandle = (input.authorHandle || 'Curator').trim().replace(/^@+/, '').slice(0, 60) || 'Curator';

  if (!title || !summary) {
    throw new Error('Title and summary are required to publish a dispatch.');
  }

  const ref = doc(db, 'editorial_dispatches', safeId);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, {
      kind: input.kind,
      title,
      summary,
      mandate,
      editionLabel,
      status: 'published',
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, {
      dispatchId: safeId,
      kind: input.kind,
      title,
      summary,
      mandate,
      editionLabel,
      status: 'published',
      authorUid: currentUser.uid,
      authorHandle,
      publishedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const record: EditorialDispatchRecord = {
    dispatchId: safeId,
    kind: input.kind,
    title,
    summary,
    mandate,
    editionLabel,
    status: 'published',
    authorUid: existing.exists() ? String(existing.data()?.authorUid || currentUser.uid) : currentUser.uid,
    authorHandle: existing.exists() ? String(existing.data()?.authorHandle || authorHandle) : authorHandle,
    publishedAt: existing.exists() ? toMillis(existing.data()?.publishedAt) || Date.now() : Date.now(),
    updatedAt: Date.now(),
  };

  const cached = getCachedEditorialDispatches().filter((x) => x.dispatchId !== safeId);
  saveCachedEditorialDispatches([record, ...cached]);
  return record;
}

export async function archiveEditorialDispatchInCloud(dispatchId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to archive dispatches.');
  }
  const safeId = cleanFirestoreId(dispatchId);
  await updateDoc(doc(db, 'editorial_dispatches', safeId), {
    status: 'archived',
    updatedAt: serverTimestamp(),
  });
  saveCachedEditorialDispatches(
    getCachedEditorialDispatches().filter((x) => x.dispatchId !== safeId)
  );
}

export async function deleteEditorialDispatchInCloud(dispatchId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous || !isCloudUser(currentUser.uid)) {
    throw new Error('Administrator sign-in is required to delete dispatches.');
  }
  const safeId = cleanFirestoreId(dispatchId);
  await deleteDoc(doc(db, 'editorial_dispatches', safeId));
  saveCachedEditorialDispatches(
    getCachedEditorialDispatches().filter((x) => x.dispatchId !== safeId)
  );
}

// Local convenience list of recently managed curator UIDs (since /admins blocks list queries)
export interface ManagedCuratorEntry {
  uid: string;
  handle: string;
  lastCheckedRole?: string;
  lastStatus?: 'active' | 'revoked' | 'none';
}

export function getLocalManagedCurators(): ManagedCuratorEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(MANAGED_CURATORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ManagedCuratorEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalManagedCurator(entry: ManagedCuratorEntry): ManagedCuratorEntry[] {
  const existing = getLocalManagedCurators().filter((item) => item.uid !== entry.uid);
  const next = [entry, ...existing].slice(0, 20);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(MANAGED_CURATORS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Non-fatal
  }
  return next;
}
