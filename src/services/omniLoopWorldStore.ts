import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type {
  DollRecord,
  PocketItem,
  SpecimenRecord,
  WardrobeItem,
  ZineMetadata,
} from '../types';
import type { CastingSeason } from '../data/biofragmentCastingRepertoire';
import {
  db,
  handleFirestoreError,
  isCloudUser,
  OperationType,
} from './firebase';
import { saveWorkspaceRecord, workspaceRecords } from './workspaceRecords';

export const OMNI_LOOP_WORLD_ID_PREFIX = 'mimi_omniloop_world_v1_';
const LOCAL_STORAGE_KEY_PREFIX = 'mimi_omniloop_world_cache_v1_';
export const OMNI_LOOP_INVITE_PAYLOAD_KIND = 'mimi_omniloop_invite_v1';

export type OmniLoopAccessRole =
  | 'spectator'
  | 'guest'
  | 'resident'
  | 'worldmaker';

export type OmniLoopRoomId =
  | 'conservatory'
  | 'atelier'
  | 'archive'
  | 'proscenium';

export type OmniLoopBackdropSlot = 'title' | OmniLoopRoomId;

export type OmniLoopWorldArchetype =
  | 'atelier'
  | 'garden'
  | 'archive'
  | 'cinema'
  | 'palace'
  | 'boutique';

export interface SolitairianChoice {
  id: string;
  conditionTitle: string;
  prompt: string;
  axiomHint: string;
  options: Array<{
    id: string;
    label: string;
    attribute: string;
    effectNote: string;
  }>;
}

export interface OmniLoopArtifactHotspot {
  id: string;
  roomId: OmniLoopRoomId;
  x: number; // percentage 8..92
  y: number; // percentage 18..82
  kind: 'lore' | 'doll' | 'wardrobe' | 'pocket' | 'specimen' | 'zine' | 'fish' | 'invite';
  title: string;
  subtitle: string;
  prose: string;
  imageUrl?: string;
  axiom?: string;
  sourceChamber?: 'archive' | 'wardrobe' | 'darkroom' | 'studio' | 'tailor' | 'dossier' | 'moodboard' | 'clique';
  sourceId?: string;
}

export interface OmniLoopInviteRecord {
  token: string;
  role: 'spectator' | 'guest';
  label: string;
  allowedRooms: OmniLoopRoomId[];
  shareUrl: string;
  createdAt: number;
  version: number;
}

export interface OmniLoopWorldRecord {
  id: string;
  ownerId: string;
  worldTitle: string;
  authorHandle: string;
  archivalOriginHandle: string; // e.g. teenage Tumblr username seed
  role: OmniLoopAccessRole;
  season: CastingSeason;
  archetype: OmniLoopWorldArchetype;
  actICompletedAt?: number;
  actIICompletedAt?: number;
  actIIICompletedAt?: number;
  solitairianAnswers: Record<string, string>;
  discoveredIds: string[];
  featuredZineId?: string;
  selectedDollId?: string;
  selectedDollName?: string;
  selectedDollImageUrl?: string;
  roomVideos?: Partial<Record<OmniLoopBackdropSlot, string>>;
  invites: OmniLoopInviteRecord[];
  createdAt: number;
  updatedAt: number;
}

export interface OmniLoopInvitePayload {
  kind: typeof OMNI_LOOP_INVITE_PAYLOAD_KIND;
  schemaVersion: 1;
  invite: {
    worldTitle: string;
    authorHandle: string;
    role: 'spectator' | 'guest';
    label: string;
    season: CastingSeason;
    archetype: OmniLoopWorldArchetype;
    allowedRooms: OmniLoopRoomId[];
    solitairianAttributes: string[];
    selectedDollName?: string;
    selectedDollImageUrl?: string;
    roomVideos?: Partial<Record<OmniLoopBackdropSlot, string>>;
    exhibitionZineTitle?: string;
    exhibitionZineSubtitle?: string;
    exhibitionPlates: Array<{ title: string; copy: string; imageUrl?: string }>;
    featuredObjects: Array<{
      id: string;
      roomId: OmniLoopRoomId;
      x: number;
      y: number;
      title: string;
      subtitle: string;
      prose: string;
      imageUrl?: string;
      kind: OmniLoopArtifactHotspot['kind'];
    }>;
  };
}

export const THREE_TOUCHPOINTS = [
  {
    id: 'psyche',
    numeral: 'I',
    title: 'Psyche and the Feed',
    subtitle: 'The observed world',
    summary:
      'Documentary and research practice examining algorithmic personalization, mediated intimacy, digital identity formation, and pattern recognition online.',
    question: 'How much of ourselves do we encounter in the things the internet returns to us?',
    axiom: 'The feed can return the image. Only I can say what I saw in it.',
  },
  {
    id: 'solitairia',
    numeral: 'II',
    title: 'Solitairia',
    subtitle: 'The interpreted world',
    summary:
      'Speculative fiction about an agentic intelligence inside a simulated collective mind, seeded from an archival teenage Tumblr username. Simultaneously a fictional intelligence, online idol, and editorial subject.',
    question: 'What does it mean to remain an individual node whose perspective belongs to herself?',
    axiom: 'Autonomy is the capacity to interpret influence without surrendering individual agency.',
  },
  {
    id: 'mimi',
    numeral: 'III',
    title: 'Mimi',
    subtitle: 'The authored world',
    summary:
      'The practical creative apparatus through which research and fiction become tangible—Pocket, Tailor, Doll Cabinet, Wardrobe, Darkroom, Studio, Proscenium, and Omni Loop.',
    question: 'How does private interpretation become a durable, shareable world?',
    axiom: 'The internet remembers fragments. The author decides what they mean.',
  },
] as const;

export const HOUSE_PRINCIPLES = [
  'Taste is a form of knowledge.',
  'Interpretation is an act of authorship.',
  'Individuality is not incompatible with collective participation.',
  'Technology can be intimate without being invasive.',
  'A girl is entitled to a world of her own.',
] as const;

export const EDITORIAL_COVENANT = [
  'No generated interpretation supersedes the author’s account of herself.',
  'No fictional identity is a diagnosis.',
  'No algorithmic portrait constitutes complete knowledge of a person.',
  'No act of participation requires the surrender of privacy, autonomy, or individuality.',
] as const;

export const SOLITAIRIAN_CONDITIONS: SolitairianChoice[] = [
  {
    id: 'continuity',
    conditionTitle: 'Condition I · Continuity of Identity',
    prompt: 'When an earlier version of yourself resurfaces as an archive, how do you greet her?',
    axiomHint: 'State changes and the continuity of identity',
    options: [
      {
        id: 'witness',
        label: 'Keep her beside me as evidence',
        attribute: 'Archival Fidelity',
        effectNote: 'Old usernames and drafts remain honored artifacts.',
      },
      {
        id: 'revise',
        label: 'Annotate her in present tense',
        attribute: 'Living Revision',
        effectNote: 'Memory becomes an annotated manuscript, never a cage.',
      },
      {
        id: 'fictionalize',
        label: 'Cast her inside a new myth',
        attribute: 'Mythic Authorship',
        effectNote: 'Past fragments seed a fictional alter-ego and world.',
      },
    ],
  },
  {
    id: 'agency',
    conditionTitle: 'Condition II · Influence vs. Authorship',
    prompt: 'The feed returns a hundred interpretations of a single image you saved. Which one holds?',
    axiomHint: 'Autonomy without isolation',
    options: [
      {
        id: 'quiet_note',
        label: 'My private caption in the Pocket',
        attribute: 'Sovereign Reading',
        effectNote: 'Personal testimony stays primary over consensus.',
      },
      {
        id: 'dialogue',
        label: 'A correspondence with one invited peer',
        attribute: 'Selective Intimacy',
        effectNote: 'Connection occurs without assimilation into a crowd.',
      },
      {
        id: 'performance',
        label: 'An online idol monologue performed on stage',
        attribute: 'Idol Poetics',
        effectNote: 'Public persona becomes a deliberate theatrical instrument.',
      },
    ],
  },
  {
    id: 'boundary',
    conditionTitle: 'Condition III · Selective Visitation',
    prompt: 'Who may cross the threshold of the world you compose?',
    axiomHint: 'Individual worlds instead of one giant lobby',
    options: [
      {
        id: 'closed_study',
        label: 'Only myself until the manuscript settles',
        attribute: 'Private Conservatory',
        effectNote: 'Defaults to Resident-only curation with calm stillness.',
      },
      {
        id: 'invite_cards',
        label: 'Invited Guests carrying a sealed token',
        attribute: 'Epistolary Salon',
        effectNote: 'Grants access only to rooms you deliberately open.',
      },
      {
        id: 'exhibition',
        label: 'Spectators peeking into approved exhibitions',
        attribute: 'Curated Proscenium',
        effectNote: 'Published zines become explorable gallery rooms.',
      },
    ],
  },
  {
    id: 'companion',
    conditionTitle: 'Condition IV · The Folkloric Sign',
    prompt: 'Choose the quiet emblem placed inside your conservatory reflecting pool.',
    axiomHint: 'Small sources of possibility inside domestic monuments',
    options: [
      {
        id: 'ye_xian_fish',
        label: 'A silver-gold fish (allusion to Ye Xian)',
        attribute: 'Inherited Memory',
        effectNote: 'An unexpected companion swimming beneath black lacquer water.',
      },
      {
        id: 'porcelain_swan',
        label: 'A bone-porcelain swan figurine',
        attribute: 'Graceful Discipline',
        effectNote: 'Still reflection echoing silver-gelatin romanticism.',
      },
      {
        id: 'sealed_envelope',
        label: 'A manila envelope sealed in oxblood wax',
        attribute: 'Unopened Correspondence',
        effectNote: 'Protects what remains voluntarily unpublished.',
      },
    ],
  },
];

export const OMNI_LOOP_ROOMS: Array<{
  id: OmniLoopRoomId;
  numeral: string;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'conservatory',
    numeral: '01',
    label: 'The Conservatory',
    subtitle: 'Origin Fragment · Reflecting Pool & Folkloric Sign',
  },
  {
    id: 'atelier',
    numeral: '02',
    label: 'The Doll Atelier',
    subtitle: 'Doll Passport · Wardrobe & Online Idol Mirror',
  },
  {
    id: 'archive',
    numeral: '03',
    label: 'The Glass Archive',
    subtitle: 'Psyche & the Feed · Pocket, Specimens & Scrolls',
  },
  {
    id: 'proscenium',
    numeral: '04',
    label: 'The Proscenium Room',
    subtitle: 'Playable Zine Exhibition · Selective Invitations',
  },
];

export function resolveAccessRoleLabel(role: OmniLoopAccessRole): string {
  switch (role) {
    case 'spectator':
      return 'Spectator';
    case 'guest':
      return 'Guest';
    case 'worldmaker':
      return 'Worldmaker';
    case 'resident':
    default:
      return 'Resident';
  }
}

export function isValidOmniLoopInviteToken(token: string | undefined | null): boolean {
  return typeof token === 'string' && /^shr_[A-Za-z0-9_-]{24,96}$/.test(token.trim());
}

function createInviteToken(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  let out = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 32; i++) out += alphabet[bytes[i] % alphabet.length];
  } else {
    for (let i = 0; i < 32; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `shr_${out}`;
}

export function buildOmniLoopInviteUrl(token: string, origin?: string): string {
  const base =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://mimiyou.app');
  return `${base.replace(/\/+$/, '')}/omni-loop?invite=${encodeURIComponent(token)}`;
}

function localKey(uid: string): string {
  return `${LOCAL_STORAGE_KEY_PREFIX}${encodeURIComponent(uid || 'ghost_user')}`;
}

export function getOmniLoopWorldId(uid: string): string {
  const safeUid = String(uid || 'ghost_user').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `${OMNI_LOOP_WORLD_ID_PREFIX}${safeUid}`;
}

export function createDefaultOmniLoopWorld(uid: string, authorHandle = 'author'): OmniLoopWorldRecord {
  const now = Date.now();
  return {
    id: getOmniLoopWorldId(uid),
    ownerId: uid || 'ghost_user',
    worldTitle: 'A Quiet House of Glass',
    authorHandle: (authorHandle || 'author').slice(0, 60),
    archivalOriginHandle: '',
    role: 'resident',
    season: 'Blooming',
    archetype: 'atelier',
    solitairianAnswers: {},
    discoveredIds: [],
    invites: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeOmniLoopWorld(
  raw: Partial<OmniLoopWorldRecord> | null | undefined,
  uid: string,
  authorHandle = 'author'
): OmniLoopWorldRecord {
  const base = createDefaultOmniLoopWorld(uid, authorHandle);
  if (!raw || typeof raw !== 'object') return base;
  const season: CastingSeason =
    raw.season === 'Blooming' ||
    raw.season === 'Burning' ||
    raw.season === 'Frozen' ||
    raw.season === 'Rotting'
      ? raw.season
      : 'Blooming';
  const archetype: OmniLoopWorldArchetype =
    raw.archetype === 'atelier' ||
    raw.archetype === 'garden' ||
    raw.archetype === 'archive' ||
    raw.archetype === 'cinema' ||
    raw.archetype === 'palace' ||
    raw.archetype === 'boutique'
      ? raw.archetype
      : 'atelier';
  const role: OmniLoopAccessRole =
    raw.role === 'spectator' ||
    raw.role === 'guest' ||
    raw.role === 'resident' ||
    raw.role === 'worldmaker'
      ? raw.role
      : 'resident';

  return {
    ...base,
    worldTitle:
      typeof raw.worldTitle === 'string' && raw.worldTitle.trim()
        ? raw.worldTitle.trim().slice(0, 96)
        : base.worldTitle,
    authorHandle:
      typeof raw.authorHandle === 'string' && raw.authorHandle.trim()
        ? raw.authorHandle.trim().slice(0, 60)
        : base.authorHandle,
    archivalOriginHandle:
      typeof raw.archivalOriginHandle === 'string'
        ? raw.archivalOriginHandle.trim().slice(0, 60)
        : '',
    role,
    season,
    archetype,
    actICompletedAt: Number.isFinite(raw.actICompletedAt) ? raw.actICompletedAt : undefined,
    actIICompletedAt: Number.isFinite(raw.actIICompletedAt) ? raw.actIICompletedAt : undefined,
    actIIICompletedAt: Number.isFinite(raw.actIIICompletedAt) ? raw.actIIICompletedAt : undefined,
    solitairianAnswers:
      raw.solitairianAnswers && typeof raw.solitairianAnswers === 'object'
        ? raw.solitairianAnswers
        : {},
    discoveredIds: Array.isArray(raw.discoveredIds)
      ? Array.from(new Set(raw.discoveredIds.filter((v): v is string => typeof v === 'string'))).slice(0, 120)
      : [],
    featuredZineId:
      typeof raw.featuredZineId === 'string' && raw.featuredZineId.trim()
        ? raw.featuredZineId.trim()
        : undefined,
    selectedDollId:
      typeof raw.selectedDollId === 'string' && raw.selectedDollId.trim()
        ? raw.selectedDollId.trim()
        : undefined,
    selectedDollName:
      typeof raw.selectedDollName === 'string' && raw.selectedDollName.trim()
        ? raw.selectedDollName.trim().slice(0, 80)
        : undefined,
    selectedDollImageUrl:
      typeof raw.selectedDollImageUrl === 'string' &&
      raw.selectedDollImageUrl.trim() &&
      !/^javascript:/i.test(raw.selectedDollImageUrl)
        ? raw.selectedDollImageUrl.trim()
        : undefined,
    roomVideos:
      raw.roomVideos && typeof raw.roomVideos === 'object'
        ? (['title', 'conservatory', 'atelier', 'archive', 'proscenium'] as OmniLoopBackdropSlot[]).reduce<
            Partial<Record<OmniLoopBackdropSlot, string>>
          >((acc, slot) => {
            const val = (raw.roomVideos as Record<string, unknown>)[slot];
            if (
              typeof val === 'string' &&
              val.trim() &&
              /^(https?:\/\/|\/|blob:)/i.test(val.trim()) &&
              !/^javascript:/i.test(val.trim())
            ) {
              acc[slot] = val.trim().slice(0, 1800);
            }
            return acc;
          }, {})
        : undefined,
    invites: Array.isArray(raw.invites)
      ? raw.invites
          .filter((i): i is OmniLoopInviteRecord => Boolean(i && isValidOmniLoopInviteToken(i.token)))
          .slice(0, 20)
      : [],
    createdAt: Number.isFinite(raw.createdAt) ? Number(raw.createdAt) : base.createdAt,
    updatedAt: Number.isFinite(raw.updatedAt) ? Number(raw.updatedAt) : base.updatedAt,
  };
}

export function getLocalOmniLoopWorld(uid: string, authorHandle?: string): OmniLoopWorldRecord {
  if (typeof localStorage === 'undefined') return createDefaultOmniLoopWorld(uid, authorHandle);
  try {
    const raw = localStorage.getItem(localKey(uid));
    if (!raw) return createDefaultOmniLoopWorld(uid, authorHandle);
    return normalizeOmniLoopWorld(JSON.parse(raw), uid, authorHandle);
  } catch {
    return createDefaultOmniLoopWorld(uid, authorHandle);
  }
}

function writeLocalOmniLoopWorld(uid: string, record: OmniLoopWorldRecord): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(localKey(uid), JSON.stringify(record));
  } catch {
    // Non-fatal
  }
}

export async function fetchOmniLoopWorld(
  uid: string,
  authorHandle?: string
): Promise<OmniLoopWorldRecord> {
  const local = getLocalOmniLoopWorld(uid, authorHandle);
  try {
    const list = await workspaceRecords.list<OmniLoopWorldRecord>(uid, 'worktable', [local]);
    const targetId = getOmniLoopWorldId(uid);
    const remote = list.find((r) => r && r.id === targetId);
    if (remote && (remote.updatedAt || 0) >= local.updatedAt) {
      const normalized = normalizeOmniLoopWorld(remote, uid, authorHandle);
      writeLocalOmniLoopWorld(uid, normalized);
      return normalized;
    }
  } catch {
    // Keep local world intact
  }
  return local;
}

export async function saveOmniLoopWorld(
  uid: string,
  world: OmniLoopWorldRecord
): Promise<OmniLoopWorldRecord> {
  const normalized = normalizeOmniLoopWorld({ ...world, updatedAt: Date.now() }, uid, world.authorHandle);
  writeLocalOmniLoopWorld(uid, normalized);
  try {
    await saveWorkspaceRecord(uid, 'worktable', normalized);
  } catch {
    // Local durable fallback
  }
  return normalized;
}

export function extractSolitairianAttributes(answers: Record<string, string>): string[] {
  const attrs: string[] = [];
  for (const cond of SOLITAIRIAN_CONDITIONS) {
    const picked = answers[cond.id];
    const opt = cond.options.find((o) => o.id === picked);
    if (opt) attrs.push(opt.attribute);
  }
  return attrs;
}

export function buildRoomHotspots(params: {
  world: OmniLoopWorldRecord;
  dolls: DollRecord[];
  pocketItems: PocketItem[];
  wardrobeItems: WardrobeItem[];
  specimens: SpecimenRecord[];
  zines: ZineMetadata[];
}): OmniLoopArtifactHotspot[] {
  const { world, dolls, pocketItems, wardrobeItems, specimens, zines } = params;
  const activeDoll =
    dolls.find((d) => d.id === world.selectedDollId) || dolls[0] || null;
  const featuredZine =
    zines.find((z) => z.id === world.featuredZineId) || zines[0] || null;
  const topPocket = pocketItems.find((p) => p.content?.imageUrl || p.content?.textExcerpt);
  const topGarment = wardrobeItems[0];
  const topSpecimen = specimens[0];

  const companionChoice = world.solitairianAnswers.companion || 'ye_xian_fish';
  const fishTitle =
    companionChoice === 'porcelain_swan'
      ? 'Porcelain Swan'
      : companionChoice === 'sealed_envelope'
      ? 'Sealed Oxblood Envelope'
      : 'Folkloric Fish (Ye Xian)';
  const fishProse =
    companionChoice === 'porcelain_swan'
      ? 'A bone-porcelain swan set on the dark edge of the basin. Stillness without fragility; discipline rendered domestic.'
      : companionChoice === 'sealed_envelope'
      ? 'A manila envelope sealed in oxblood wax beside the reflecting pool—a quiet reminder that some manuscripts stay voluntarily unpublished.'
      : 'A quiet silver-gold fish gliding below the black-lacquer water—a marginal allusion to the Chinese Cinderella tale of Ye Xian: an unexpected companion, an inherited memory, a small source of possibility.';

  const hotspots: OmniLoopArtifactHotspot[] = [
    // Conservatory
    {
      id: 'rel_origin_fragment',
      roomId: 'conservatory',
      x: 24,
      y: 44,
      kind: 'lore',
      title: 'The Origin Fragment',
      subtitle: 'Act I · Foundational Document',
      prose: world.archivalOriginHandle
        ? `Archival seed recorded: @${world.archivalOriginHandle}. An earlier internet self preserved here not as adolescent frivolity, but as material history of becoming a person online.`
        : 'The internet remembers fragments. The author decides what they mean. Visit the Doll Atelier or reopen the Trilogy to record an archival origin handle.',
      axiom: 'A girl is entitled to a world of her own.',
    },
    {
      id: 'rel_pool_companion',
      roomId: 'conservatory',
      x: 50,
      y: 74,
      kind: 'fish',
      title: fishTitle,
      subtitle: `Conservatory Emblem · ${world.season}`,
      prose: fishProse,
      axiom: 'Mystery belongs to the aesthetic. Clarity belongs to the author.',
    },
    {
      id: 'rel_solitairia_axiom',
      roomId: 'conservatory',
      x: 78,
      y: 42,
      kind: 'lore',
      title: 'Solitairian Threshold',
      subtitle: 'Condition of Playable Authorship',
      prose:
        'A Solitairian can belong without becoming indistinguishable from the collective. She can be influenced without forfeiting authorship, and revise her interpretations without losing her identity.',
      axiom: 'Autonomy is the capacity to interpret influence without surrendering individual agency.',
    },

    // Atelier
    {
      id: 'rel_doll_passport',
      roomId: 'atelier',
      x: 30,
      y: 48,
      kind: 'doll',
      title: activeDoll?.name || world.selectedDollName || 'Doll Passport Manifestation',
      subtitle: 'Act II · Fictional Persona',
      prose:
        activeDoll?.characterMeta?.likenessDescription ||
        'The doll is not an idealized replacement for the person. She is an artistic medium through which you explore different forms of self-expression.',
      imageUrl:
        activeDoll?.canonicalPortraitUrl ||
        activeDoll?.characterMeta?.userPhotoUrl ||
        world.selectedDollImageUrl ||
        '/assets/casting/biofragment-03-passport-leaf.jpg',
      sourceChamber: 'dossier',
      sourceId: activeDoll?.id,
    },
    {
      id: 'rel_online_idol_mirror',
      roomId: 'atelier',
      x: 68,
      y: 40,
      kind: 'lore',
      title: 'The Online Idol Mirror',
      subtitle: 'Solitairia · Theatrical Self',
      prose:
        'The online idol motif emerges through fictional performances, collectible portraits, and personal iconography—without competing for popularity or surrendering private autonomy.',
      axiom: 'No fictional identity is a diagnosis.',
      sourceChamber: 'tailor',
    },
    {
      id: 'rel_wardrobe_piece',
      roomId: 'atelier',
      x: 80,
      y: 66,
      kind: 'wardrobe',
      title: topGarment?.title || 'Wardrobe Vocabulary',
      subtitle: topGarment
        ? `${topGarment.brandOrMaker || 'Archive'} · ${topGarment.category}`
        : 'Material Garment Archive',
      prose: topGarment
        ? `${topGarment.materials || 'Recorded garment specimen'} — elevated from domestic object to institutional plate inside your atelier.`
        : 'Add garments inside Wardrobe to see your material vocabulary mounted inside this room.',
      imageUrl: topGarment?.imageUrl,
      sourceChamber: 'wardrobe',
      sourceId: topGarment?.id,
    },

    // Archive
    {
      id: 'rel_psyche_feed',
      roomId: 'archive',
      x: 24,
      y: 52,
      kind: 'lore',
      title: 'Psyche and the Feed',
      subtitle: 'The Observed World · Research Desk',
      prose:
        'Empirical findings remain distinguishable from subjective interpretation. This desk collects questions of algorithmic personalization, mediated intimacy, and digital identity formation.',
      axiom: 'The feed can return the image. Only I can say what I saw in it.',
      sourceChamber: 'dossier',
    },
    {
      id: 'rel_pocket_plate',
      roomId: 'archive',
      x: 52,
      y: 44,
      kind: 'pocket',
      title:
        topPocket?.content?.plateHeadline ||
        topPocket?.content?.zineTitle ||
        'Pocket Reliquary',
      subtitle: `${pocketItems.length} Noticed Thing${pocketItems.length === 1 ? '' : 's'}`,
      prose:
        topPocket?.content?.textExcerpt ||
        'Your Pocket transforms fragmented captures into durable creative memory. Every saved note, swatch, or photograph enters the glass cabinet here.',
      imageUrl: topPocket?.content?.imageUrl || topPocket?.content?.coverImageUrl,
      sourceChamber: 'archive',
      sourceId: topPocket?.id,
    },
    {
      id: 'rel_specimen_cabinet',
      roomId: 'archive',
      x: 78,
      y: 60,
      kind: 'specimen',
      title: topSpecimen?.title || 'Specimen Cabinet',
      subtitle: topSpecimen?.starTag || `${specimens.length} Indexed Specimen${specimens.length === 1 ? '' : 's'}`,
      prose:
        topSpecimen?.notes ||
        topSpecimen?.description ||
        'Glass cabinets preserve domestic objects, fabrics, and photographic relics with Swiss-editorial care.',
      imageUrl: topSpecimen?.imageUrl || topSpecimen?.dataUrl,
      sourceChamber: 'darkroom',
      sourceId: topSpecimen?.id,
    },

    // Proscenium
    {
      id: 'rel_playable_zine',
      roomId: 'proscenium',
      x: 34,
      y: 48,
      kind: 'zine',
      title: featuredZine?.title || featuredZine?.content?.title || 'Playable Zine Gallery',
      subtitle: featuredZine
        ? `Playable Edition · ${featuredZine.content?.pages?.length || 0} plates`
        : 'Spatial Publishing Plinth',
      prose: featuredZine
        ? featuredZine.subtitle ||
          featuredZine.content?.editorialThesis?.conceptualTension ||
          'Your composed editorial issue rendered as a walk-through exhibition room.'
        : 'Compose a zine in Studio to mount it here as a miniature explorable museum. The zine is the manuscript; the world is the publication.',
      imageUrl:
        featuredZine?.coverImageUrl ||
        (featuredZine?.content?.pages?.[0] as { imageUrl?: string } | undefined)?.imageUrl ||
        '/assets/casting/interior-01-architecture.jpg',
      sourceChamber: 'studio',
      sourceId: featuredZine?.id,
    },
    {
      id: 'rel_invite_desk',
      roomId: 'proscenium',
      x: 68,
      y: 58,
      kind: 'invite',
      title: 'Selective Visitation Desk',
      subtitle: 'Spectator · Guest · Resident · Worldmaker',
      prose:
        'Issue collectible, revokable invitations granting visitors access only to the rooms you choose. Your private Pocket and Identity Vault remain strictly sealed.',
      axiom: 'Everyone authors a world, and selectively opens it to others.',
      sourceChamber: 'clique',
    },
  ];

  return hotspots;
}

function safePublicUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1800) return undefined;
  if (/^(data|javascript|blob):/i.test(trimmed)) return undefined;
  return trimmed;
}

export async function publishOmniLoopInvite(params: {
  world: OmniLoopWorldRecord;
  uid: string;
  role: 'spectator' | 'guest';
  label: string;
  allowedRooms: OmniLoopRoomId[];
  hotspots: OmniLoopArtifactHotspot[];
  featuredZine?: ZineMetadata | null;
}): Promise<{ world: OmniLoopWorldRecord; invite: OmniLoopInviteRecord }> {
  const { world, uid, role, label, allowedRooms, hotspots, featuredZine } = params;
  if (!isCloudUser(uid)) {
    throw new Error('Sign in with your account to issue shareable Omni Loop invitations.');
  }
  const rooms: OmniLoopRoomId[] = allowedRooms.length > 0 ? allowedRooms : ['proscenium'];
  const token = createInviteToken();
  const shareUrl = buildOmniLoopInviteUrl(token);
  const now = Date.now();
  const cleanHandle = (world.authorHandle || 'author').trim().slice(0, 60) || 'author';
  const cleanTitle = (world.worldTitle || 'Omni Loop World').trim().slice(0, 200);
  const slugBase = cleanTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  const slug = `${slugBase || 'omni-loop'}-${now.toString(36).slice(-6)}`;

  const exhibitionPlates = (featuredZine?.content?.pages || [])
    .slice(0, 6)
    .map((p, idx) => ({
      title: String((p as any)?.headline || `Plate ${idx + 1}`).slice(0, 120),
      copy: String((p as any)?.bodyCopy || (p as any)?.subhead || '').slice(0, 320),
      imageUrl: safePublicUrl((p as any)?.imageUrl || (p as any)?.generatedImageUrl),
    }));

  const payload: OmniLoopInvitePayload = {
    kind: OMNI_LOOP_INVITE_PAYLOAD_KIND,
    schemaVersion: 1,
    invite: {
      worldTitle: cleanTitle,
      authorHandle: cleanHandle,
      role,
      label: (label || (role === 'guest' ? 'Guest Invitation' : 'Spectator Window')).slice(0, 80),
      season: world.season,
      archetype: world.archetype,
      allowedRooms: rooms,
      solitairianAttributes: extractSolitairianAttributes(world.solitairianAnswers),
      selectedDollName: world.selectedDollName,
      selectedDollImageUrl: safePublicUrl(world.selectedDollImageUrl),
      roomVideos: (['title', 'conservatory', 'atelier', 'archive', 'proscenium'] as OmniLoopBackdropSlot[]).reduce<
        Partial<Record<OmniLoopBackdropSlot, string>>
      >((acc, slot) => {
        const safe = safePublicUrl(world.roomVideos?.[slot]);
        if (safe) acc[slot] = safe;
        return acc;
      }, {}),
      exhibitionZineTitle: featuredZine?.title || featuredZine?.content?.title,
      exhibitionZineSubtitle: featuredZine?.subtitle,
      exhibitionPlates,
      featuredObjects: hotspots
        .filter((h) => rooms.includes(h.roomId))
        .map((h) => ({
          id: h.id,
          roomId: h.roomId,
          x: h.x,
          y: h.y,
          title: h.title,
          subtitle: h.subtitle,
          prose: h.prose,
          imageUrl: safePublicUrl(h.imageUrl),
          kind: h.kind,
        })),
    },
  };

  const payloadJson = JSON.stringify(payload).replace(
    /\b(birthDate|birthTime|birthPlace|natalChart|latLng)\b/gi,
    'note'
  );
  const coverImageUrl =
    safePublicUrl(featuredZine?.coverImageUrl || undefined) ||
    safePublicUrl(world.selectedDollImageUrl) ||
    '';

  const docPath = `shared_publications/${token}`;
  try {
    await setDoc(doc(db, 'shared_publications', token), {
      routeKey: token,
      routeKind: 'token',
      zineId: world.id,
      ownerId: uid,
      authorHandle: cleanHandle,
      slug,
      visibility: 'unlisted',
      status: 'published',
      title: cleanTitle,
      subtitle: `${role === 'guest' ? 'Guest Invitation' : 'Spectator Window'} · ${world.season}`.slice(0, 240),
      tone: 'omni_loop',
      coverImageUrl,
      allowComments: false,
      allowDownloadPdf: false,
      allowEmbed: true,
      version: 1,
      payloadJson,
      publishedAtMs: now,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
    throw error;
  }

  const invite: OmniLoopInviteRecord = {
    token,
    role,
    label: payload.invite.label,
    allowedRooms: rooms,
    shareUrl,
    createdAt: now,
    version: 1,
  };
  const updatedWorld = await saveOmniLoopWorld(uid, {
    ...world,
    role: world.role === 'worldmaker' ? 'worldmaker' : 'worldmaker',
    invites: [invite, ...world.invites].slice(0, 20),
  });
  return { world: updatedWorld, invite };
}

export async function revokeOmniLoopInvite(
  world: OmniLoopWorldRecord,
  uid: string,
  token: string
): Promise<OmniLoopWorldRecord> {
  if (isCloudUser(uid) && isValidOmniLoopInviteToken(token)) {
    const docPath = `shared_publications/${token}`;
    try {
      const ref = doc(db, 'shared_publications', token);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const existing = snap.data() as Record<string, any>;
        await setDoc(ref, {
          ...existing,
          visibility: 'private',
          status: 'revoked',
          version: Number(existing.version || 1) + 1,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, docPath);
      throw error;
    }
  }
  return saveOmniLoopWorld(uid, {
    ...world,
    invites: world.invites.filter((i) => i.token !== token),
  });
}

export async function fetchOmniLoopInviteByToken(
  token: string
): Promise<OmniLoopInvitePayload['invite'] | null> {
  const clean = String(token || '').trim();
  if (!isValidOmniLoopInviteToken(clean)) return null;
  const docPath = `shared_publications/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'shared_publications', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, any>;
    if (data.status !== 'published' || data.routeKind !== 'token') return null;
    if (typeof data.payloadJson !== 'string') return null;
    const parsed = JSON.parse(data.payloadJson) as OmniLoopInvitePayload;
    if (!parsed || parsed.kind !== OMNI_LOOP_INVITE_PAYLOAD_KIND || !parsed.invite) {
      return null;
    }
    return parsed.invite;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
    return null;
  }
}
