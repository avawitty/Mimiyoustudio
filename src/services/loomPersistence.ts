import {
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCampaignRecord,
} from '../types';
import {
  buildDefaultAudienceMatrix,
  buildDefaultMimiBrandDoctrine,
  buildDefaultSeedCampaign,
} from '../utils/loomIntelligenceEngine';
import { saveWorkspaceRecord, workspaceRecords } from './workspaceRecords';
import { getLocalPocket, getLocalZines, safeStorageSet } from './localArchive';

const LOOM_DOCTRINES_KEY = (uid: string) => `mimi_loom_doctrines_v1_${uid}`;
const LOOM_AUDIENCES_KEY = (uid: string) => `mimi_loom_audiences_v1_${uid}`;
const LOOM_CAMPAIGNS_KEY = (uid: string) => `mimi_loom_campaigns_v1_${uid}`;

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getLocalLoomDoctrines(uid: string = 'ghost_user'): LoomBrandDoctrine[] {
  const stored = readLocalJson<LoomBrandDoctrine[]>(LOOM_DOCTRINES_KEY(uid), []);
  if (stored.length > 0) return stored;
  return [buildDefaultMimiBrandDoctrine(uid)];
}

export function getLocalLoomAudiences(uid: string = 'ghost_user'): LoomAudienceSegment[] {
  const stored = readLocalJson<LoomAudienceSegment[]>(LOOM_AUDIENCES_KEY(uid), []);
  if (stored.length > 0) return stored;
  return buildDefaultAudienceMatrix(uid);
}

export function getLocalLoomCampaigns(
  uid: string = 'ghost_user',
  doctrines?: LoomBrandDoctrine[],
  audiences?: LoomAudienceSegment[]
): LoomCampaignRecord[] {
  const stored = readLocalJson<LoomCampaignRecord[]>(LOOM_CAMPAIGNS_KEY(uid), []);
  if (stored.length > 0) return stored;
  const effectiveDoctrines = doctrines || getLocalLoomDoctrines(uid);
  const effectiveAudiences = audiences || getLocalLoomAudiences(uid);
  return [
    buildDefaultSeedCampaign({
      uid,
      doctrine: effectiveDoctrines[0],
      audiences: effectiveAudiences,
      zines: getLocalZines(uid),
      pocketItems: getLocalPocket(uid),
    }),
  ];
}

export async function fetchLoomWorkspaceSnapshot(uid: string = 'ghost_user'): Promise<{
  doctrines: LoomBrandDoctrine[];
  audiences: LoomAudienceSegment[];
  campaigns: LoomCampaignRecord[];
}> {
  const localDoctrines = getLocalLoomDoctrines(uid);
  const localAudiences = getLocalLoomAudiences(uid);
  const localCampaigns = getLocalLoomCampaigns(uid, localDoctrines, localAudiences);

  let doctrines = localDoctrines;
  let audiences = localAudiences;
  let campaigns = localCampaigns;

  try {
    const remoteDoctrines = await workspaceRecords.list<LoomBrandDoctrine>(
      uid,
      'loomDoctrines',
      localDoctrines
    );
    if (remoteDoctrines.length > 0) {
      doctrines = remoteDoctrines.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      safeStorageSet(LOOM_DOCTRINES_KEY(uid), JSON.stringify(doctrines));
    }
  } catch {
    // Retain local doctrines when offline
  }

  try {
    const remoteAudiences = await workspaceRecords.list<LoomAudienceSegment>(
      uid,
      'loomAudiences',
      localAudiences
    );
    if (remoteAudiences.length > 0) {
      audiences = remoteAudiences;
      safeStorageSet(LOOM_AUDIENCES_KEY(uid), JSON.stringify(audiences));
    }
  } catch {
    // Retain local audience matrix when offline
  }

  try {
    const remoteCampaigns = await workspaceRecords.list<LoomCampaignRecord>(
      uid,
      'loomCampaigns',
      localCampaigns
    );
    if (remoteCampaigns.length > 0) {
      campaigns = remoteCampaigns.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      safeStorageSet(LOOM_CAMPAIGNS_KEY(uid), JSON.stringify(campaigns));
    }
  } catch {
    // Retain local campaigns when offline
  }

  return { doctrines, audiences, campaigns };
}

function dispatchLoomUpdated(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('mimi:loom-updated', { detail: { uid } }));
  } catch {
    // Non-fatal in non-DOM test environments
  }
}

export async function saveLoomDoctrine(
  uid: string,
  doctrine: LoomBrandDoctrine
): Promise<LoomBrandDoctrine[]> {
  const normalized: LoomBrandDoctrine = {
    ...doctrine,
    ownerId: uid,
    updatedAt: Date.now(),
  };
  const current = getLocalLoomDoctrines(uid);
  const next = [normalized, ...current.filter((d) => d.id !== normalized.id)];
  safeStorageSet(LOOM_DOCTRINES_KEY(uid), JSON.stringify(next));
  dispatchLoomUpdated(uid);
  try {
    await saveWorkspaceRecord(uid, 'loomDoctrines', normalized);
  } catch {
    // Local cache preserved; DurableRecordRepository queues retry
  }
  return next;
}

export async function saveLoomAudienceSegment(
  uid: string,
  segment: LoomAudienceSegment
): Promise<LoomAudienceSegment[]> {
  const normalized: LoomAudienceSegment = {
    ...segment,
    ownerId: uid,
    updatedAt: Date.now(),
  };
  const current = getLocalLoomAudiences(uid);
  const idx = current.findIndex((s) => s.id === normalized.id);
  const next =
    idx >= 0
      ? current.map((s) => (s.id === normalized.id ? normalized : s))
      : [...current, normalized];
  safeStorageSet(LOOM_AUDIENCES_KEY(uid), JSON.stringify(next));
  try {
    await saveWorkspaceRecord(uid, 'loomAudiences', normalized);
  } catch {
    // Local cache preserved
  }
  return next;
}

export async function removeLoomAudienceSegment(
  uid: string,
  segmentId: string
): Promise<LoomAudienceSegment[]> {
  const current = getLocalLoomAudiences(uid).filter((s) => s.id !== segmentId);
  const next = current.length > 0 ? current : buildDefaultAudienceMatrix(uid);
  safeStorageSet(LOOM_AUDIENCES_KEY(uid), JSON.stringify(next));
  try {
    await workspaceRecords.remove(uid, 'loomAudiences', segmentId);
  } catch {
    // Local removal preserved
  }
  return next;
}

export async function saveLoomCampaign(
  uid: string,
  campaign: LoomCampaignRecord
): Promise<LoomCampaignRecord[]> {
  const normalized: LoomCampaignRecord = {
    ...campaign,
    ownerId: uid,
    updatedAt: Date.now(),
  };
  const current = getLocalLoomCampaigns(uid);
  const next = [normalized, ...current.filter((c) => c.id !== normalized.id)];
  safeStorageSet(LOOM_CAMPAIGNS_KEY(uid), JSON.stringify(next));
  dispatchLoomUpdated(uid);
  try {
    await saveWorkspaceRecord(uid, 'loomCampaigns', normalized);
  } catch {
    // Local save preserved
  }
  return next;
}

export async function removeLoomCampaign(
  uid: string,
  campaignId: string
): Promise<LoomCampaignRecord[]> {
  const current = readLocalJson<LoomCampaignRecord[]>(LOOM_CAMPAIGNS_KEY(uid), []).filter(
    (c) => c.id !== campaignId
  );
  safeStorageSet(LOOM_CAMPAIGNS_KEY(uid), JSON.stringify(current));
  dispatchLoomUpdated(uid);
  try {
    await workspaceRecords.remove(uid, 'loomCampaigns', campaignId);
  } catch {
    // Local removal preserved
  }
  return current;
}
