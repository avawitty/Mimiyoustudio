import { randomBytes } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type { DistributedAiUsageBackend } from '../services/distributedAiUsageStore';
import type { EntitlementTierId, MimiKeyScope } from '../types/commerce';

export const MCP_CONTEXT_COLLECTION = 'mcp_user_contexts_v1';
export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_SCOPES: ReadonlyArray<{
  scope: MimiKeyScope;
  label: string;
  description: string;
}> = [
  {
    scope: 'mcp:account:read',
    label: 'Account Summary',
    description: 'Read handle, display name, active tier, and key limits.',
  },
  {
    scope: 'mcp:zines:read',
    label: 'Zines & Manifests',
    description: 'List synced editions and fetch structured JSON manifests.',
  },
  {
    scope: 'mcp:tailor:read',
    label: 'Tailor Profile',
    description: 'Read Tailor aesthetic directives and voice signature.',
  },
  {
    scope: 'mcp:dossier:read',
    label: 'Brand Dossier',
    description: 'Read Brand Dossier updates and positioning notes.',
  },
  {
    scope: 'mcp:scribe:write',
    label: 'Scribe Drafts',
    description: 'Create new draft-only notes inside Scribe (never publishes).',
  },
];

export interface McpScribeDraftRecord {
  id: string;
  title: string;
  body: string;
  tags: string[];
  source: 'mcp' | 'app';
  status: 'draft';
  createdAt: string;
  keyPrefix?: string | null;
}

export interface McpZineEntry {
  id: string;
  slug?: string;
  title: string;
  tone?: string;
  visibility: 'public' | 'unlisted' | 'private';
  abstract?: string;
  updatedAt: string;
  manifest?: Record<string, unknown> | null;
}

export interface McpUserContextRecord {
  uid: string;
  profile: {
    handle?: string;
    displayName?: string;
    currentSeason?: string;
    bio?: string;
  };
  tailorProfile: Record<string, unknown> | null;
  brandDossier: Record<string, unknown> | null;
  zines: McpZineEntry[];
  scribeDrafts: McpScribeDraftRecord[];
  updatedAt: string;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  requiredScope: MimiKeyScope;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: ReadonlyArray<McpToolDefinition> = [
  {
    name: 'get_account_summary',
    description:
      'Returns the linked Mimi account summary (handle, display name, active tier, season, and available scopes).',
    requiredScope: 'mcp:account:read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'list_zines',
    description:
      'Lists synced Mimi zine editions belonging to the linked account (titles, slugs, tone, visibility, updatedAt, abstract).',
    requiredScope: 'mcp:zines:read',
    inputSchema: {
      type: 'object',
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'Maximum number of zines to return (default 20).',
        },
        query: {
          type: 'string',
          maxLength: 120,
          description: 'Optional case-insensitive title or tone filter.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_zine_manifest',
    description:
      'Fetches the structured JSON manifest for a specific zine by id or slug from the linked account (or a public edition slug).',
    requiredScope: 'mcp:zines:read',
    inputSchema: {
      type: 'object',
      properties: {
        idOrSlug: {
          type: 'string',
          minLength: 1,
          maxLength: 160,
          description: 'Zine ID or canonical slug.',
        },
      },
      required: ['idOrSlug'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_tailor_profile',
    description:
      'Returns the linked user Tailor profile, aesthetic preferences, and voice/idiolect directives so external AIs can write in their taste.',
    requiredScope: 'mcp:tailor:read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_brand_dossier',
    description:
      'Returns the linked user Brand Dossier summary, positioning, visual pillars, and latest updates.',
    requiredScope: 'mcp:dossier:read',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'create_scribe_draft',
    description:
      'Creates a new draft-only note inside Mimi Scribe for the linked account. Never auto-publishes or deletes existing drafts.',
    requiredScope: 'mcp:scribe:write',
    inputSchema: {
      type: 'object',
      properties: {
        title: {
          type: 'string',
          minLength: 1,
          maxLength: 180,
          description: 'Draft headline.',
        },
        body: {
          type: 'string',
          minLength: 1,
          maxLength: 20000,
          description: 'Draft prose or markdown body.',
        },
        tags: {
          type: 'array',
          maxItems: 8,
          items: { type: 'string', maxLength: 40 },
          description: 'Optional short topic tags.',
        },
      },
      required: ['title', 'body'],
      additionalProperties: false,
    },
  },
];

export interface McpServerDeps {
  backend: DistributedAiUsageBackend;
  validateMimiKey: (
    rawKey: string,
    requiredScope?: MimiKeyScope
  ) => Promise<{
    valid: boolean;
    uid?: string;
    keyId?: string;
    tier?: EntitlementTierId;
    rateLimitPerMinute?: number;
    scopes?: MimiKeyScope[];
    reason?: string;
  }>;
  recordInvocation?: (keyId: string) => Promise<void>;
  authenticateCaller: (authorizationHeader?: string | null) => Promise<{
    uid: string;
    email?: string | null;
  }>;
  lookupPublicZineBySlug?: (slug: string) => Promise<Record<string, unknown> | null>;
  nowFn?: () => number;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeJsonSnapshot(input: unknown, maxBytes: number): Record<string, unknown> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  try {
    const serialized = JSON.stringify(input);
    if (serialized.length > maxBytes) {
      return {
        truncated: true,
        preview: serialized.slice(0, Math.max(0, maxBytes - 120)),
      };
    }
    return JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractMimiKeyFromHeaders(headers: Request['headers']): string {
  const directHeader = headers['x-mimi-key'];
  if (typeof directHeader === 'string' && directHeader.trim()) {
    return directHeader.trim();
  }
  const authHeader = headers.authorization;
  if (typeof authHeader === 'string') {
    const match = authHeader.match(/^Bearer\s+(mimi_sov_\S+)$/i);
    if (match?.[1]) return match[1].trim();
  }
  return '';
}

function jsonRpcResult(id: string | number | null, result: unknown) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  data?: Record<string, unknown>
) {
  return {
    jsonrpc: '2.0',
    id,
    error: data ? { code, message, data } : { code, message },
  };
}

function buildDiscoveryDocument(req: Request) {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : req.protocol || 'https';
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'mimi.you')
    .split(',')[0]
    .trim();
  const origin = `${proto}://${host}`;
  return {
    name: 'mimi-studio-mcp',
    displayName: 'Mimi Studio MCP',
    version: '1.0.0',
    protocolVersion: MCP_PROTOCOL_VERSION,
    transport: 'streamable-http',
    endpoint: `${origin}/mcp`,
    authentication: {
      type: 'bearer_mimi_key',
      header: 'Authorization: Bearer mimi_sov_...',
      alternateHeader: 'X-Mimi-Key: mimi_sov_...',
      tokenFormat: 'mimi_sov_<48-hex-chars>',
      description:
        'Generate a scoped Account Linking Token (Mimi Key) inside your Mimi Account Vault. Revocable at any time.',
    },
    scopes: MCP_SCOPES,
    tools: MCP_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      requiredScope: t.requiredScope,
    })),
  };
}

export function createMcpRateLimiter(nowFn: () => number = () => Date.now()) {
  const buckets = new Map<string, number[]>();
  const WINDOW_MS = 60_000;

  return {
    allow(keyId: string, limitPerMinute: number): boolean {
      const now = nowFn();
      const safeLimit = Math.max(5, Math.min(240, Math.floor(limitPerMinute || 20)));
      const existing = (buckets.get(keyId) || []).filter((ts) => now - ts < WINDOW_MS);
      if (existing.length >= safeLimit) {
        buckets.set(keyId, existing);
        return false;
      }
      existing.push(now);
      buckets.set(keyId, existing);
      if (buckets.size > 1000) {
        const firstKey = buckets.keys().next().value;
        if (firstKey) buckets.delete(firstKey);
      }
      return true;
    },
  };
}

export function buildDefaultMcpContext(uid: string, nowIso: string): McpUserContextRecord {
  return {
    uid,
    profile: {},
    tailorProfile: null,
    brandDossier: null,
    zines: [],
    scribeDrafts: [],
    updatedAt: nowIso,
  };
}

export function registerMcpRoutes(app: Express, deps: McpServerDeps): void {
  const nowFn = deps.nowFn || (() => Date.now());
  const rateLimiter = createMcpRateLimiter(nowFn);

  // Public discovery endpoint (safe metadata only — zero user data or secrets)
  const handleDiscovery = (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(buildDiscoveryDocument(req));
  };
  app.get('/mcp', handleDiscovery);
  app.get('/.well-known/mcp.json', handleDiscovery);

  // Streamable HTTP preflight: reflect explicit same-origin/configured Origin only (never wildcard with auth)
  app.options('/mcp', (req: Request, res: Response) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim();
    if (reqOrigin) {
      try {
        const parsed = new URL(reqOrigin);
        if (
          parsed.host === host ||
          parsed.hostname === 'mimi.you' ||
          parsed.hostname.endsWith('.mimi.you')
        ) {
          res.setHeader('Access-Control-Allow-Origin', reqOrigin);
          res.setHeader('Vary', 'Origin');
        }
      } catch {
        // Invalid origin ignored
      }
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Mimi-Key');
    res.status(204).end();
  });

  // Main Streamable HTTP JSON-RPC 2.0 MCP endpoint
  app.post('/mcp', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json(jsonRpcError(null, -32700, 'Invalid JSON-RPC payload.'));
    }

    const rpcId =
      typeof body.id === 'string' || typeof body.id === 'number' || body.id === null
        ? body.id
        : null;
    const method = typeof body.method === 'string' ? body.method.trim() : '';
    const params =
      body.params && typeof body.params === 'object' && !Array.isArray(body.params)
        ? (body.params as Record<string, unknown>)
        : {};

    if (!method) {
      return res.status(400).json(jsonRpcError(rpcId, -32600, 'Missing JSON-RPC method.'));
    }

    // Standard MCP lifecycle notification (no auth required)
    if (method === 'notifications/initialized') {
      return res.status(202).end();
    }

    // Standard initialize handshake (returns server capabilities without exposing user data)
    if (method === 'initialize') {
      return res.json(
        jsonRpcResult(rpcId, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'mimi-studio-mcp',
            version: '1.0.0',
          },
          instructions:
            'Authenticate with a scoped Mimi Key (Authorization: Bearer mimi_sov_...) generated in Mimi Account Vault. Use create_scribe_draft to save draft-only notes.',
        })
      );
    }

    if (method === 'ping') {
      return res.json(jsonRpcResult(rpcId, {}));
    }

    // All tool discovery & execution calls require a valid server-issued Mimi Key
    const rawKey = extractMimiKeyFromHeaders(req.headers);
    if (!rawKey) {
      return res
        .status(401)
        .json(
          jsonRpcError(
            rpcId,
            -32001,
            'Missing Account Linking Token. Send Authorization: Bearer mimi_sov_... or X-Mimi-Key.'
          )
        );
    }

    const authCheck = await deps.validateMimiKey(rawKey);
    if (!authCheck.valid || !authCheck.uid || !authCheck.keyId) {
      const status = authCheck.reason === 'billing_action_required' ? 402 : 401;
      return res
        .status(status)
        .json(
          jsonRpcError(
            rpcId,
            -32001,
            `Mimi Key rejected (${authCheck.reason || 'unauthorized'}).`
          )
        );
    }

    const rpm = authCheck.rateLimitPerMinute || 20;
    if (!rateLimiter.allow(authCheck.keyId, rpm)) {
      return res
        .status(429)
        .json(
          jsonRpcError(rpcId, -32029, `Rate limit exceeded (${rpm} requests/min for this key).`)
        );
    }

    const grantedScopes = new Set<MimiKeyScope>(authCheck.scopes || []);

    if (method === 'tools/list') {
      const visibleTools = MCP_TOOLS.filter((tool) => grantedScopes.has(tool.requiredScope)).map(
        (tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
        })
      );
      return res.json(jsonRpcResult(rpcId, { tools: visibleTools }));
    }

    if (method === 'tools/call') {
      const toolName = typeof params.name === 'string' ? params.name.trim() : '';
      const toolArgs =
        params.arguments &&
        typeof params.arguments === 'object' &&
        !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};

      const toolDef = MCP_TOOLS.find((t) => t.name === toolName);
      if (!toolDef) {
        return res
          .status(404)
          .json(jsonRpcError(rpcId, -32601, `Unknown MCP tool: ${toolName || '(empty)'}.`));
      }

      if (!grantedScopes.has(toolDef.requiredScope)) {
        return res
          .status(403)
          .json(
            jsonRpcError(
              rpcId,
              -32003,
              `This Mimi Key lacks the required scope "${toolDef.requiredScope}" for ${toolDef.name}.`
            )
          );
      }

      try {
        const uid = authCheck.uid;
        const nowIso = new Date(nowFn()).toISOString();
        const storedCtx =
          (await deps.backend.getDocument<McpUserContextRecord>(MCP_CONTEXT_COLLECTION, uid)) ||
          buildDefaultMcpContext(uid, nowIso);

        let payload: unknown;

        switch (toolDef.name) {
          case 'get_account_summary': {
            payload = {
              uid,
              handle: storedCtx.profile?.handle || null,
              displayName: storedCtx.profile?.displayName || null,
              currentSeason: storedCtx.profile?.currentSeason || null,
              bio: storedCtx.profile?.bio || null,
              tier: authCheck.tier || 'free_reader',
              rateLimitPerMinute: rpm,
              grantedMcpScopes: Array.from(grantedScopes).filter((s) => s.startsWith('mcp:')),
              syncedZineCount: storedCtx.zines.length,
              scribeDraftCount: storedCtx.scribeDrafts.length,
              hasTailorProfile: Boolean(storedCtx.tailorProfile),
              hasBrandDossier: Boolean(storedCtx.brandDossier),
              lastSyncedAt: storedCtx.updatedAt,
            };
            break;
          }

          case 'list_zines': {
            const rawLimit = Number(toolArgs.limit);
            const limit = Number.isFinite(rawLimit)
              ? Math.max(1, Math.min(50, Math.floor(rawLimit)))
              : 20;
            const query = clampString(toolArgs.query, 120).toLowerCase();
            const filtered = storedCtx.zines
              .filter((z) => {
                if (!query) return true;
                return (
                  (z.title || '').toLowerCase().includes(query) ||
                  (z.tone || '').toLowerCase().includes(query) ||
                  (z.abstract || '').toLowerCase().includes(query)
                );
              })
              .slice(0, limit)
              .map((z) => ({
                id: z.id,
                slug: z.slug || null,
                title: z.title,
                tone: z.tone || null,
                visibility: z.visibility,
                abstract: z.abstract || null,
                updatedAt: z.updatedAt,
                hasManifest: Boolean(z.manifest),
              }));
            payload = {
              count: filtered.length,
              totalSynced: storedCtx.zines.length,
              zines: filtered,
            };
            break;
          }

          case 'get_zine_manifest': {
            const idOrSlug = clampString(toolArgs.idOrSlug, 160);
            if (!idOrSlug) {
              return res
                .status(400)
                .json(jsonRpcError(rpcId, -32602, 'Parameter "idOrSlug" is required.'));
            }
            const needle = idOrSlug.toLowerCase();
            const match = storedCtx.zines.find(
              (z) => z.id.toLowerCase() === needle || (z.slug || '').toLowerCase() === needle
            );
            if (match) {
              payload = {
                source: 'linked_account',
                zine: match,
              };
              break;
            }
            if (deps.lookupPublicZineBySlug) {
              const pub = await deps.lookupPublicZineBySlug(needle);
              if (pub) {
                payload = {
                  source: 'public_publication',
                  zine: pub,
                };
                break;
              }
            }
            return res
              .status(404)
              .json(
                jsonRpcError(
                  rpcId,
                  -32004,
                  `No synced or public zine found for "${idOrSlug}". Sync your account in Mimi Key Vault if this is a newer issue.`
                )
              );
          }

          case 'get_tailor_profile': {
            payload = {
              synced: Boolean(storedCtx.tailorProfile),
              lastSyncedAt: storedCtx.updatedAt,
              tailorProfile: storedCtx.tailorProfile,
              note: storedCtx.tailorProfile
                ? 'Apply these aesthetic and voice directives when drafting for this user.'
                : 'No Tailor profile has been synced yet. Open Account Vault in Mimi and click "Sync Account for MCP".',
            };
            break;
          }

          case 'get_brand_dossier': {
            payload = {
              synced: Boolean(storedCtx.brandDossier),
              lastSyncedAt: storedCtx.updatedAt,
              brandDossier: storedCtx.brandDossier,
              note: storedCtx.brandDossier
                ? 'Latest synced Brand Dossier context.'
                : 'No Brand Dossier has been synced yet. Open Account Vault in Mimi and click "Sync Account for MCP".',
            };
            break;
          }

          case 'create_scribe_draft': {
            const title = clampString(toolArgs.title, 180);
            const draftBody = clampString(toolArgs.body, 20000);
            if (!title || !draftBody) {
              return res
                .status(400)
                .json(
                  jsonRpcError(
                    rpcId,
                    -32602,
                    'Both "title" (max 180 chars) and "body" (max 20,000 chars) are required.'
                  )
                );
            }
            const tags = Array.isArray(toolArgs.tags)
              ? toolArgs.tags
                  .map((t) => clampString(t, 40))
                  .filter(Boolean)
                  .slice(0, 8)
              : [];
            const draft: McpScribeDraftRecord = {
              id: `scribe_mcp_${nowFn().toString(36)}_${randomBytes(4).toString('hex')}`,
              title,
              body: draftBody,
              tags,
              source: 'mcp',
              status: 'draft',
              createdAt: nowIso,
              keyPrefix: rawKey.slice(0, 15),
            };
            await deps.backend.runTransaction(async (tx) => {
              const latest =
                (await tx.get<McpUserContextRecord>(MCP_CONTEXT_COLLECTION, uid)) ||
                buildDefaultMcpContext(uid, nowIso);
              const nextDrafts = [draft, ...(latest.scribeDrafts || [])].slice(0, 100);
              await tx.set(MCP_CONTEXT_COLLECTION, uid, {
                ...latest,
                uid,
                scribeDrafts: nextDrafts,
                updatedAt: nowIso,
              });
            });
            payload = {
              created: true,
              status: 'draft',
              draft,
              message:
                'Saved as a draft in Mimi Scribe inbox. It will never auto-publish without review inside Mimi.',
            };
            break;
          }

          default:
            return res
              .status(404)
              .json(jsonRpcError(rpcId, -32601, `Unknown MCP tool: ${toolDef.name}.`));
        }

        if (deps.recordInvocation) {
          deps.recordInvocation(authCheck.keyId).catch(() => {});
        }

        return res.json(
          jsonRpcResult(rpcId, {
            content: [
              {
                type: 'text',
                text: JSON.stringify(payload, null, 2),
              },
            ],
            structuredContent: payload,
            isError: false,
          })
        );
      } catch (err: any) {
        return res
          .status(500)
          .json(
            jsonRpcError(
              rpcId,
              -32603,
              err?.message ? String(err.message).slice(0, 240) : 'Internal MCP execution error.'
            )
          );
      }
    }

    return res
      .status(404)
      .json(jsonRpcError(rpcId, -32601, `Unsupported MCP method: ${method}.`));
  });

  // Logged-in web app route: sync account context for MCP readers
  app.post('/api/mcp/sync', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    let caller: { uid: string; email?: string | null };
    try {
      caller = await deps.authenticateCaller(req.headers.authorization);
    } catch {
      return res.status(401).json({ error: 'Authentication required to sync MCP context.' });
    }

    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, any>) : {};
    const nowIso = new Date(nowFn()).toISOString();

    const rawProfile =
      body.profile && typeof body.profile === 'object' ? (body.profile as Record<string, any>) : {};
    const profile = {
      handle: clampString(rawProfile.handle, 64) || undefined,
      displayName: clampString(rawProfile.displayName, 100) || undefined,
      currentSeason: clampString(rawProfile.currentSeason, 80) || undefined,
      bio: clampString(rawProfile.bio, 500) || undefined,
    };

    const tailorProfile = sanitizeJsonSnapshot(body.tailorProfile, 30_000);
    const brandDossier = sanitizeJsonSnapshot(body.brandDossier, 40_000);

    const rawZines = Array.isArray(body.zines) ? body.zines.slice(0, 50) : [];
    const zines: McpZineEntry[] = rawZines
      .map((item: any) => {
        if (!item || typeof item !== 'object') return null;
        const id = clampString(item.id, 120);
        const title = clampString(item.title, 200);
        if (!id || !title) return null;
        const vis =
          item.visibility === 'public' || item.visibility === 'unlisted'
            ? item.visibility
            : 'private';
        return {
          id,
          slug: clampString(item.slug, 120) || undefined,
          title,
          tone: clampString(item.tone, 60) || undefined,
          visibility: vis,
          abstract: clampString(item.abstract, 600) || undefined,
          updatedAt: clampString(item.updatedAt, 64) || nowIso,
          manifest: sanitizeJsonSnapshot(item.manifest, 25_000),
        } as McpZineEntry;
      })
      .filter((entry): entry is McpZineEntry => Boolean(entry));

    try {
      const saved = await deps.backend.runTransaction(async (tx) => {
        const existing =
          (await tx.get<McpUserContextRecord>(MCP_CONTEXT_COLLECTION, caller.uid)) ||
          buildDefaultMcpContext(caller.uid, nowIso);
        const next: McpUserContextRecord = {
          uid: caller.uid,
          profile,
          tailorProfile: tailorProfile ?? existing.tailorProfile,
          brandDossier: brandDossier ?? existing.brandDossier,
          zines,
          scribeDrafts: existing.scribeDrafts || [],
          updatedAt: nowIso,
        };
        await tx.set(MCP_CONTEXT_COLLECTION, caller.uid, next);
        return next;
      });
      return res.json({
        updatedAt: saved.updatedAt,
        zineCount: saved.zines.length,
        hasTailorProfile: Boolean(saved.tailorProfile),
        hasBrandDossier: Boolean(saved.brandDossier),
        scribeDrafts: saved.scribeDrafts,
      });
    } catch (err: any) {
      return res.status(503).json({
        error: err?.message ? String(err.message).slice(0, 200) : 'MCP context store unavailable.',
      });
    }
  });

  // Logged-in web app route: inspect synced status & remote Scribe drafts created via MCP
  app.get('/api/mcp/state', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    let caller: { uid: string; email?: string | null };
    try {
      caller = await deps.authenticateCaller(req.headers.authorization);
    } catch {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    try {
      const existing = await deps.backend.getDocument<McpUserContextRecord>(
        MCP_CONTEXT_COLLECTION,
        caller.uid
      );
      if (!existing) {
        return res.json({
          updatedAt: null,
          zineCount: 0,
          hasTailorProfile: false,
          hasBrandDossier: false,
          scribeDrafts: [],
        });
      }
      return res.json({
        updatedAt: existing.updatedAt,
        zineCount: Array.isArray(existing.zines) ? existing.zines.length : 0,
        hasTailorProfile: Boolean(existing.tailorProfile),
        hasBrandDossier: Boolean(existing.brandDossier),
        scribeDrafts: Array.isArray(existing.scribeDrafts) ? existing.scribeDrafts : [],
      });
    } catch {
      return res.status(503).json({ error: 'MCP context store unavailable.' });
    }
  });
}
