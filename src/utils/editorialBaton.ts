import type { PocketItem, ReferenceBinding } from '../types';
import type { MediaFile } from '../services/geminiService';

/** First vertical slice only: local Pocket images, not authorization for other context families. */
export interface EditorialBatonPacket {
  schemaVersion: '1.0-draft';
  coverage: 'local_pocket_images';
  custody: 'client_asserted';
  packetId: string;
  compositionId: string;
  ownerId: string;
  selectedSourceVersionIds: string[];
  excludedSourceIds: string[];
  grants: Array<{
    sourceId: string;
    sourceVersionId: string;
    intent: 'visual_reference';
    targetPlates: ['issue'];
    permission: 'approved_for_this_composition';
    approvedBy: string;
  }>;
}

export interface UsedContextReceipt {
  schemaVersion: '1.0-draft';
  coverage: 'local_pocket_images';
  custody: 'client_asserted';
  packetId: string;
  compositionId: string;
  runId: string;
  actuallyDispatchedSourceIds: string[];
  inputManifestDigest: string;
  model: string;
  provider: 'gemini';
}

export async function sha256(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return `sha256:${Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')}`;
}

export async function compilePocketBaton(params: {
  ownerId: string;
  compositionId: string;
  bindings: ReferenceBinding[];
  items: PocketItem[];
  excludedSourceIds?: string[];
}): Promise<{ packet: EditorialBatonPacket; mediaFiles: MediaFile[] }> {
  const packet: EditorialBatonPacket = {
    schemaVersion: '1.0-draft', coverage: 'local_pocket_images', custody: 'client_asserted',
    packetId: `baton_${params.compositionId}`, compositionId: params.compositionId, ownerId: params.ownerId,
    selectedSourceVersionIds: [], excludedSourceIds: [...(params.excludedSourceIds || [])], grants: [],
  };
  const mediaFiles: MediaFile[] = [];
  const seen = new Set<string>();
  for (const binding of params.bindings) {
    if (!binding.pocketSource || packet.excludedSourceIds.includes(binding.sourceObjectId)) continue;
    if (seen.has(binding.sourceObjectId)) continue;
    seen.add(binding.sourceObjectId);
    const source = params.items.find(item => item.id === binding.sourceObjectId);
    if (!source || source.archived || source.userId !== params.ownerId ||
        binding.pocketSource.ownerId !== params.ownerId || source.savedAt !== binding.pocketSource.savedAt ||
        !(binding.influenceStrength > 0) || binding.scope !== 'zine' || !binding.roles.some(role => ['identity', 'generate', 'aesthetic'].includes(role))) {
      throw new Error('Pocket context unavailable, changed, or not granted for issue-wide visual reference. Rebind it in Pocket.');
    }
    const match = source.content.imageUrl?.match(/^data:(image\/(?:png|jpeg|webp|heic|heif));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match || match[2].length > 15 * 1024 * 1024 || match[2].length % 4 === 1) {
      throw new Error('Pocket context requires an available supported inline image. Upload the original image in Studio.');
    }
    const contentDigest = await sha256(source.content.imageUrl!);
    if (contentDigest !== binding.pocketSource.contentDigest) throw new Error('Pocket context unavailable: selected image changed. Rebind it in Pocket.');
    const sourceVersionId = `${source.id}@${source.savedAt}:${contentDigest}`;
    packet.selectedSourceVersionIds.push(sourceVersionId);
    packet.grants.push({ sourceId: source.id, sourceVersionId, intent: 'visual_reference', targetPlates: ['issue'],
      permission: 'approved_for_this_composition', approvedBy: params.ownerId });
    mediaFiles.push({ type: 'image', url: '', data: match[2], mimeType: match[1], name: binding.objectName,
      contextSourceVersionId: sourceVersionId, permissions: { analyze: true, publish: false, transform: false } });
  }
  return { packet, mediaFiles };
}

/** Validate assertions and dispatch membership, not remote custody or Firebase identity. */
export function validatePocketBatonDispatch(packet: unknown, files: MediaFile[], ownerId: string): string[] {
  const tagged = files.filter(file => file.contextSourceVersionId);
  if (!packet && tagged.length === 0) return [];
  const p = packet as EditorialBatonPacket;
  const fail = () => { throw new Error('Invalid Pocket Baton'); };
  if (!p || p.schemaVersion !== '1.0-draft' || p.coverage !== 'local_pocket_images' || p.custody !== 'client_asserted' ||
      !p.packetId || !p.compositionId || !ownerId || p.ownerId !== ownerId ||
      !Array.isArray(p.grants) || !Array.isArray(p.selectedSourceVersionIds) || !Array.isArray(p.excludedSourceIds)) return fail();
  if (new Set(p.selectedSourceVersionIds).size !== p.selectedSourceVersionIds.length ||
      p.grants.length !== p.selectedSourceVersionIds.length || tagged.length !== p.grants.length) return fail();
  const grantIds = new Set<string>();
  for (const grant of p.grants) {
    if (!grant || typeof grant.sourceId !== 'string' || !grant.sourceId ||
        !grant.sourceVersionId?.startsWith(`${grant.sourceId}@`) ||
        grant.permission !== 'approved_for_this_composition' || grant.approvedBy !== ownerId ||
        grant.intent !== 'visual_reference' || JSON.stringify(grant.targetPlates) !== '["issue"]' ||
        p.excludedSourceIds.includes(grant.sourceId) || !p.selectedSourceVersionIds.includes(grant.sourceVersionId) ||
        grantIds.has(grant.sourceVersionId)) return fail();
    grantIds.add(grant.sourceVersionId);
  }
  const dispatched = new Set<string>();
  for (const file of tagged) {
    if (!grantIds.has(file.contextSourceVersionId!) || dispatched.has(file.contextSourceVersionId!) ||
        file.permissions?.analyze !== true || file.type !== 'image' ||
        !/^image\/(png|jpeg|webp|heic|heif)$/.test(file.mimeType || '') ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(file.data || '') || (file.data!.length % 4 === 1) ||
        file.data!.length > 15 * 1024 * 1024) return fail();
    dispatched.add(file.contextSourceVersionId!);
  }
  return [...dispatched];
}
