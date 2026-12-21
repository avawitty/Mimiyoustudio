import { createHash, randomBytes } from 'node:crypto';
import type { DistributedAiUsageBackend, DistributedTxContext } from './distributedAiUsageStore';
import { projectPublicAperture } from '../utils/publicAperture';
import { buildZineSlug } from '../utils/zineSlug';

// Server-only controls for the existing edition projection, not a second private archive.
export const PUBLICATION_CONTROLS = 'publication_controls_v1';
export const PUBLICATION_ROUTES = 'publication_routes_v1';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const idFor = (owner: string, source: string) => digest(`${owner}\0${source}`);
const validId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(id);
export class PublicationError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) { super(message); }
}
interface SourceRecord { ownerId: string; changeId: string; deleted: boolean; payload: string }
export type GrantFamily =
  | 'wardrobe'
  | 'editReports'
  | 'issues'
  | 'pocket'
  | 'specimens'
  | 'dossiers'
  | 'inquiries'
  | 'treatments';
interface Grant {
  family: GrantFamily;
  id: string;
  changeId: string;
  payloadDigest: string;
  grantSource?: 'material' | 'concordance';
  sourceType?: string;
}
interface Control {
  ownerId: string; sourceId: string; sourceChangeId: string; sourceDigest: string; version: number;
  visibility: 'public' | 'unlisted' | 'private'; slug: string; tokenHash: string | null;
  aliases: string[]; grants: Grant[]; projection: any; publication: any;
}
interface Route { controlId: string; kind: 'slug' | 'token' }
const sourceCollection = (owner: string, family: string) => `users/${owner}/records/${family}/items`;
function unpack(record: SourceRecord | null, owner: string): any {
  if (!record || record.deleted || record.ownerId !== owner || typeof record.changeId !== 'string' || !record.changeId || typeof record.payload !== 'string') throw new PublicationError(409, 'SOURCE_NOT_SYNCED', 'Save and sync the source to this account before publishing.');
  const envelope = JSON.parse(record.payload);
  // Do not fetch arbitrary chunk URLs with service credentials. Add a bounded trusted-storage reader separately.
  if (envelope.format !== 1 || !envelope.data) throw new PublicationError(409, 'SOURCE_REQUIRES_INLINE_PROJECTION', 'This large source needs a trusted media/projection reader before server publication. Your private record is retained.');
  return envelope.data;
}

const CONCORDANCE_TYPE_TO_FAMILY: Partial<Record<string, GrantFamily>> = {
  wardrobe_item: 'wardrobe',
  edit: 'editReports',
  previous_zine: 'issues',
  pocket_item: 'pocket',
  specimen: 'specimens',
  darkroom_treatment: 'treatments',
  scry_finding: 'inquiries',
  signature_dimension: 'dossiers',
};

function isSourceObjectAuthorizedForPublication(object: any): boolean {
  return (
    object?.publicationAuthorized === true ||
    object?.visibility === 'public' ||
    object?.isPublic === true
  );
}

function getSourceObjectVersion(object: any): number {
  if (typeof object?.version === 'number' && Number.isFinite(object.version)) return object.version;
  if (typeof object?.revisionNumber === 'number' && Number.isFinite(object.revisionNumber)) {
    return object.revisionNumber;
  }
  return 1;
}

async function validateGrants(tx: Pick<DistributedTxContext, 'get'>, owner: string, source: any): Promise<Grant[]> {
  const grantsByKey = new Map<string, Grant>();

  // 1. Verify Material Index entries against their canonical owner records.
  for (const entry of source.content?.materialIndex || []) {
    if (!entry.publicationPermission) continue; // existing Public Aperture omits it
    const family: GrantFamily | null =
      entry.sourceType === 'wardrobe_item' ? 'wardrobe' : entry.sourceType === 'edit' ? 'editReports' : null;
    if (!family || !validId(entry.sourceId)) throw new PublicationError(409, 'SOURCE_GRANT_UNSUPPORTED', 'A material reference needs a supported canonical publication grant.');
    const record = await tx.get<SourceRecord>(sourceCollection(owner, family), entry.sourceId);
    const object = unpack(record, owner);
    if (
      object.id !== entry.sourceId ||
      (object.ownerId && object.ownerId !== owner) ||
      (object.userId && object.userId !== owner) ||
      !isSourceObjectAuthorizedForPublication(object) ||
      getSourceObjectVersion(object) !== (entry.sourceVersion || 1)
    ) {
      throw new PublicationError(409, 'SOURCE_GRANT_REVOKED', 'A referenced source changed or is not authorized for publication.');
    }
    grantsByKey.set(`${family}:${entry.sourceId}`, {
      family,
      id: entry.sourceId,
      changeId: record!.changeId,
      payloadDigest: digest(record!.payload),
      grantSource: 'material',
      sourceType: entry.sourceType,
    });
  }

  // 2. Verify Concordance Manifest entries with publicationPermission against server-verifiable owner source grants.
  for (const entry of source.content?.concordanceManifest || []) {
    if (!entry?.publicationPermission) continue; // private Concordance entries are omitted by Public Aperture
    const family = CONCORDANCE_TYPE_TO_FAMILY[String(entry.sourceType || '')] || null;
    if (!family || !validId(entry.sourceId)) {
      throw new PublicationError(
        409,
        'CONCORDANCE_GRANT_UNSUPPORTED',
        `Concordance reference "${entry.sourceType || 'unknown'}" requires a supported canonical server-verifiable source grant.`
      );
    }
    const record = await tx.get<SourceRecord>(sourceCollection(owner, family), entry.sourceId);
    let object: any;
    try {
      object = unpack(record, owner);
    } catch {
      throw new PublicationError(
        409,
        'CONCORDANCE_GRANT_REVOKED',
        `Concordance source "${entry.sourceId}" is missing, deleted, or not synced to this account.`
      );
    }
    const matchesOwner =
      (!object.ownerId || object.ownerId === owner) &&
      (!object.userId || object.userId === owner);
    const expectedVersion = typeof entry.sourceVersion === 'number' ? entry.sourceVersion : 1;
    if (
      object.id !== entry.sourceId ||
      !matchesOwner ||
      !isSourceObjectAuthorizedForPublication(object) ||
      getSourceObjectVersion(object) !== expectedVersion
    ) {
      throw new PublicationError(
        409,
        'CONCORDANCE_GRANT_REVOKED',
        `Concordance source "${entry.sourceId}" changed version or lacks explicit publication authorization.`
      );
    }
    grantsByKey.set(`${family}:${entry.sourceId}`, {
      family,
      id: entry.sourceId,
      changeId: record!.changeId,
      payloadDigest: digest(record!.payload),
      grantSource: 'concordance',
      sourceType: String(entry.sourceType),
    });
  }

  return Array.from(grantsByKey.values());
}
export function createPublicationControl(backend: DistributedAiUsageBackend, reservedSlugs: ReadonlySet<string> = new Set()) {
  return {
    async publish(owner: string, input: any) {
      if (!validId(owner) || !validId(input?.zine?.id)) throw new PublicationError(400, 'INVALID_SOURCE', 'A valid account source identifier is required.');
      const visibility = input.visibility;
      if (!['public', 'unlisted', 'private'].includes(visibility)) throw new PublicationError(400, 'AUDIENCE_UNSUPPORTED', 'Only public, unlisted and private are supported. Shared audiences require a server membership gate.');
      if (input.approvedForPublication !== true) throw new PublicationError(400, 'APPROVAL_REQUIRED', 'Explicit publication or revocation approval is required.');
      const controlId = idFor(owner, input.zine.id);
      const token = visibility === 'unlisted' ? `shr_${randomBytes(32).toString('base64url')}` : null;
      return backend.runTransaction(async tx => {
        const previous = await tx.get<Control>(PUBLICATION_CONTROLS, controlId);
        const sourceRecord = visibility === 'private' ? null : await tx.get<SourceRecord>(sourceCollection(owner, 'issues'), input.zine.id);
        // Revocation is independent of source availability/deletion/changed grants.
        if (visibility === 'private' && !previous) return { zine: null, publication: { shareToken: undefined as string | undefined, id: `pub_${controlId}`, zineId: input.zine.id, slug: '', visibility: 'private', allowEmbed: false, livePath: null, version: 0, publishedAt: new Date().toISOString() } }; // idempotent revocation, no source needed
        const source = visibility === 'private' ? null : unpack(sourceRecord, owner);
        if (source && (source.id !== input.zine.id || source.userId !== owner || sourceRecord!.changeId !== input.sourceChangeId)) throw new PublicationError(409, 'SOURCE_REVISION_CHANGED', 'The confirmed source revision changed. Review and approve it again.');
        const slug = source ? buildZineSlug(source.title, source.id, source.slug) : previous!.slug;
        if (!/^[a-z0-9][a-z0-9-]{0,199}$/.test(slug)) throw new PublicationError(400, 'INVALID_SLUG', 'A valid publication slug is required.');
        if (reservedSlugs.has(slug)) throw new PublicationError(409, 'RESERVED_SLUG', 'Institutional slugs cannot be overwritten.');
        const aliases = [...new Set([...(previous?.aliases || []), ...(previous && previous.slug !== slug ? [previous.slug] : [])])];
        if (aliases.length > 100) throw new PublicationError(409, 'ALIAS_LIMIT', 'This edition needs an explicit alias-history migration before another rename.');
        // Reserve slugs across owners; tokens and slugs have disjoint namespaces.
        for (const alias of [slug, ...aliases]) {
          const route = await tx.get<Route>(PUBLICATION_ROUTES, digest(`slug:${alias}`));
          if (route && route.controlId !== controlId) throw new PublicationError(409, 'SLUG_TAKEN', 'This publication slug belongs to another edition.');
        }
        const grants = source ? await validateGrants(tx, owner, source) : [];
        const projection = source ? projectPublicAperture({ ...source, slug }, { visibility }).zine : null;
        if (projection?.content) {
          delete (projection.content as any).editorialBaton;
          delete (projection.content as any).usedContextReceipt;
        }
        const publication = {
          id: `pub_${controlId}`, zineId: input.zine.id, slug, visibility,
          version: (previous?.version || 0) + 1,
          allowComments: input.allowComments === true,
          allowDownloadPdf: input.allowDownload === true || input.allowDownloadPdf === true,
          allowEmbed: visibility === 'private' ? false : input.allowEmbed !== false,
          publishedAt: new Date().toISOString(),
          livePath: visibility === 'public' ? `/z/${slug}` : null,
        };
        const record: Control = { ownerId: owner, sourceId: input.zine.id, sourceChangeId: sourceRecord?.changeId || previous!.sourceChangeId,
          sourceDigest: sourceRecord ? digest(sourceRecord.payload) : previous!.sourceDigest,
          version: publication.version, visibility, slug, aliases, tokenHash: token ? digest(token) : null, grants, projection, publication };
        // Version history and control update are atomic. Nothing is indexed before durable commit.
        if (previous) await tx.set(`${PUBLICATION_CONTROLS}/${controlId}/history`, String(previous.version), previous);
        await tx.set(PUBLICATION_CONTROLS, controlId, record);
        for (const alias of [slug, ...aliases]) await tx.set(PUBLICATION_ROUTES, digest(`slug:${alias}`), { controlId, kind: 'slug' });
        if (previous?.tokenHash) await tx.delete(PUBLICATION_ROUTES, previous.tokenHash);
        if (token) await tx.set(PUBLICATION_ROUTES, digest(token), { controlId, kind: 'token' });
        // The capability is returned only to the publishing owner, never on anonymous slug reads.
        return { zine: projection, publication: { ...publication, ...(token ? { shareToken: token, livePath: `/s/${token}` } : {}) } };
      });
    },
    async read(key: string, embed = false) {
      // Transaction prevents torn reads across grant withdrawal/revocation and publication control.
      return backend.runTransaction(async tx => {
        const route = await tx.get<Route>(PUBLICATION_ROUTES, key.startsWith('shr_') ? digest(key) : digest(`slug:${key}`));
        if (!route) return null;
        const control = await tx.get<Control>(PUBLICATION_CONTROLS, route.controlId);
        if (!control || control.visibility === 'private' || (control.visibility === 'unlisted' && (route.kind !== 'token' || digest(key) !== control.tokenHash))) return null;
        if (embed && control.publication?.allowEmbed === false) {
          throw new PublicationError(403, 'EMBEDS_DISABLED', 'External embeds have been disabled or revoked for this edition.');
        }
        const source = await tx.get<SourceRecord>(sourceCollection(control.ownerId, 'issues'), control.sourceId);
        if (!source || source.deleted || source.ownerId !== control.ownerId || source.changeId !== control.sourceChangeId || digest(source.payload) !== control.sourceDigest) return null;
        for (const grant of control.grants) {
          const record = await tx.get<SourceRecord>(sourceCollection(control.ownerId, grant.family), grant.id);
          if (!record || record.deleted || record.ownerId !== control.ownerId || record.changeId !== grant.changeId || digest(record.payload) !== grant.payloadDigest) return null;
        }
        const { zine, apertureReport } = projectPublicAperture(control.projection, { visibility: control.visibility, embed });
        return { zine, publication: { ...control.publication, apertureMode: embed ? 'embed' : 'public', ...(control.visibility === 'unlisted' ? { livePath: `/s/${key}` } : {}) }, apertureReport };
      });
    },
  };
}
