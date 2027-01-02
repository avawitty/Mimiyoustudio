import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  Feather,
  Loader2,
  Mail,
  Pause,
  Play,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ViewMode } from './NavigationMenu';
import type { ZineMetadata } from '../types';
import {
  CASTING_SEASONS,
  type CastingSeason,
} from '../data/biofragmentCastingRepertoire';
import {
  buildRoomHotspots,
  EDITORIAL_COVENANT,
  extractSolitairianAttributes,
  fetchOmniLoopInviteByToken,
  fetchOmniLoopWorld,
  getLocalOmniLoopWorld,
  HOUSE_PRINCIPLES,
  isValidOmniLoopInviteToken,
  OMNI_LOOP_ROOMS,
  publishOmniLoopInvite,
  resolveAccessRoleLabel,
  revokeOmniLoopInvite,
  saveOmniLoopWorld,
  SOLITAIRIAN_CONDITIONS,
  THREE_TOUCHPOINTS,
  type OmniLoopArtifactHotspot,
  type OmniLoopBackdropSlot,
  type OmniLoopInvitePayload,
  type OmniLoopRoomId,
  type OmniLoopWorldArchetype,
  type OmniLoopWorldRecord,
} from '../services/omniLoopWorldStore';
import {
  getLocalDolls,
  getLocalPocket,
  getLocalSpecimens,
  getLocalWardrobeItems,
  getLocalZines,
} from '../services/localArchive';
import { saveCompletePocketItem } from '../services/workspaceRecords';
import { isCloudUser, uploadPublicTrailerToStorage } from '../services/firebase';

import titleWorldImg from '../assets/images/omni_loop_title_world_1798903156200.jpg';
import gardenRoomImg from '../assets/images/omni_loop_garden_room_1798903158749.jpg';
import atelierRoomImg from '../assets/images/omni_loop_atelier_room_1798903207884.jpg';
import archiveRoomImg from '../assets/images/omni_loop_archive_room_1798903159034.jpg';
import prosceniumRoomImg from '../assets/images/omni_loop_proscenium_room_1798903197089.jpg';

interface OmniLoopWorldProps {
  uid: string;
  authorHandle?: string;
  inviteToken?: string | null;
  onClearInviteToken?: () => void;
  onExit: () => void;
  onNavigateView?: (view: ViewMode) => void;
  onNotify?: (message: string) => void;
}

type ShellMode = 'TITLE' | 'TRILOGY' | 'WORLD' | 'PAUSED' | 'INVITE_PREVIEW';
type TrilogyAct = 1 | 2 | 3;

const ROOM_BACKDROPS: Record<OmniLoopRoomId, string> = {
  conservatory: gardenRoomImg,
  atelier: atelierRoomImg,
  archive: archiveRoomImg,
  proscenium: prosceniumRoomImg,
};

const HOUSE_AMBIENT_VIDEO_URL = '/assets/aistudio/mimi-one-film-under50_82c03800.MP4';

const AmbientBackdropMedia: React.FC<{
  videoUrl?: string;
  posterUrl: string;
  alt: string;
  className?: string;
}> = ({ videoUrl, posterUrl, alt, className = '' }) => {
  if (videoUrl) {
    return (
      <video
        key={videoUrl}
        src={videoUrl}
        poster={posterUrl}
        autoPlay
        loop
        muted
        playsInline
        className={`absolute inset-0 w-full h-full object-cover ${className}`}
      />
    );
  }
  return (
    <img
      src={posterUrl}
      alt={alt}
      draggable={false}
      className={`absolute inset-0 w-full h-full object-cover omni-loop-backdrop-drift ${className}`}
    />
  );
};

const SEASON_WASH: Record<CastingSeason, string> = {
  Blooming: 'rgba(236, 198, 206, 0.14)',
  Burning: 'rgba(112, 36, 44, 0.16)',
  Frozen: 'rgba(196, 212, 224, 0.15)',
  Rotting: 'rgba(92, 82, 66, 0.18)',
};

const WORLD_ARCHETYPES: OmniLoopWorldArchetype[] = [
  'atelier',
  'garden',
  'archive',
  'cinema',
  'palace',
  'boutique',
];

function usePorcelainChime(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  return useCallback(
    (kind: 'stamp' | 'step' | 'room' | 'merge' = 'stamp') => {
      if (muted || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctxRef.current) ctxRef.current = new AudioCtx();
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const now = ctx.currentTime;
        const notes =
          kind === 'merge'
            ? [523.25, 659.25, 783.99, 1046.5]
            : kind === 'room'
            ? [392.0, 523.25]
            : kind === 'step'
            ? [293.66]
            : [659.25, 880.0];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.065);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
          gain.gain.exponentialRampToValueAtTime(kind === 'step' ? 0.015 : 0.04, now + idx * 0.065 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + (kind === 'merge' ? 0.75 : 0.35));
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.065);
          osc.stop(now + idx * 0.065 + 0.85);
        });
      } catch {
        // Ignore audio restrictions silently
      }
    },
    [muted]
  );
}

export const OmniLoopWorld: React.FC<OmniLoopWorldProps> = ({
  uid,
  authorHandle = 'author',
  inviteToken,
  onClearInviteToken,
  onExit,
  onNavigateView,
  onNotify,
}) => {
  const isInviteMode = Boolean(inviteToken && isValidOmniLoopInviteToken(inviteToken));

  const [mode, setMode] = useState<ShellMode>(isInviteMode ? 'INVITE_PREVIEW' : 'TITLE');
  const [trilogyAct, setTrilogyAct] = useState<TrilogyAct>(1);
  const [world, setWorld] = useState<OmniLoopWorldRecord>(() =>
    getLocalOmniLoopWorld(uid, authorHandle)
  );
  const [inviteData, setInviteData] = useState<OmniLoopInvitePayload['invite'] | null>(null);
  const [inviteLoading, setInviteLoading] = useState(isInviteMode);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [activeRoom, setActiveRoom] = useState<OmniLoopRoomId>('conservatory');
  const [avatarPos, setAvatarPos] = useState<{ x: number; y: number }>({ x: 50, y: 66 });
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [newInviteRole, setNewInviteRole] = useState<'spectator' | 'guest'>('guest');
  const [newInviteLabel, setNewInviteLabel] = useState('Private Conservatory Visit');
  const [newInviteRooms, setNewInviteRooms] = useState<OmniLoopRoomId[]>([
    'conservatory',
    'proscenium',
  ]);
  const [isPublishingInvite, setIsPublishingInvite] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [isSealingArtifact, setIsSealingArtifact] = useState(false);
  const [showCovenantModal, setShowCovenantModal] = useState(false);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaSlot, setMediaSlot] = useState<OmniLoopBackdropSlot>('title');
  const [mediaUrlDraft, setMediaUrlDraft] = useState('');
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);

  const playChime = usePorcelainChime(muted);
  const heldKeysRef = useRef<Set<string>>(new Set());

  // Local member archives
  const dolls = useMemo(() => getLocalDolls(uid), [uid]);
  const pocketItems = useMemo(() => getLocalPocket(uid), [uid]);
  const wardrobeItems = useMemo(() => getLocalWardrobeItems(uid), [uid]);
  const specimens = useMemo(() => getLocalSpecimens(uid), [uid]);
  const zines = useMemo<ZineMetadata[]>(() => getLocalZines(uid), [uid]);

  // Hydrate durable world state
  useEffect(() => {
    if (isInviteMode) return;
    let alive = true;
    fetchOmniLoopWorld(uid, authorHandle).then((loaded) => {
      if (alive) setWorld(loaded);
    });
    return () => {
      alive = false;
    };
  }, [uid, authorHandle, isInviteMode]);

  // Hydrate invited experience when ?invite=shr_... is present
  useEffect(() => {
    if (!isInviteMode || !inviteToken) {
      setInviteData(null);
      setInviteLoading(false);
      setInviteError(null);
      return;
    }
    let alive = true;
    setInviteLoading(true);
    setInviteError(null);
    setMode('INVITE_PREVIEW');
    fetchOmniLoopInviteByToken(inviteToken)
      .then((data) => {
        if (!alive) return;
        if (!data) {
          setInviteError('This invitation seal has expired or been revoked by the author.');
          setInviteData(null);
        } else {
          setInviteData(data);
          setActiveRoom(data.allowedRooms[0] || 'proscenium');
        }
      })
      .catch(() => {
        if (alive) setInviteError('Unable to open this invitation seal right now.');
      })
      .finally(() => {
        if (alive) setInviteLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isInviteMode, inviteToken]);

  const persistWorld = useCallback(
    (updater: (prev: OmniLoopWorldRecord) => OmniLoopWorldRecord) => {
      if (isInviteMode) return;
      setWorld((prev) => {
        const next = updater(prev);
        saveOmniLoopWorld(uid, next).catch(() => {});
        return next;
      });
    },
    [isInviteMode, uid]
  );

  const visibleRooms = useMemo(() => {
    if (isInviteMode && inviteData) {
      return OMNI_LOOP_ROOMS.filter((r) => inviteData.allowedRooms.includes(r.id));
    }
    return OMNI_LOOP_ROOMS;
  }, [isInviteMode, inviteData]);

  const allHotspots = useMemo<OmniLoopArtifactHotspot[]>(() => {
    if (isInviteMode && inviteData) {
      return inviteData.featuredObjects.map((o) => ({
        ...o,
        sourceChamber: undefined,
      }));
    }
    return buildRoomHotspots({
      world,
      dolls,
      pocketItems,
      wardrobeItems,
      specimens,
      zines,
    });
  }, [isInviteMode, inviteData, world, dolls, pocketItems, wardrobeItems, specimens, zines]);

  const roomHotspots = useMemo(
    () => allHotspots.filter((h) => h.roomId === activeRoom),
    [allHotspots, activeRoom]
  );

  const activeHotspot = useMemo(
    () => allHotspots.find((h) => h.id === activeHotspotId) || null,
    [allHotspots, activeHotspotId]
  );

  const featuredZine = useMemo(
    () => zines.find((z) => z.id === world.featuredZineId) || zines[0] || null,
    [zines, world.featuredZineId]
  );

  const activeSeason: CastingSeason = isInviteMode && inviteData ? inviteData.season : world.season;
  const activeRoleLabel = isInviteMode && inviteData
    ? resolveAccessRoleLabel(inviteData.role)
    : resolveAccessRoleLabel(world.role);

  const galleryFrames = useMemo(() => {
    if (isInviteMode && inviteData) {
      return inviteData.exhibitionPlates.slice(0, 3);
    }
    return (featuredZine?.content?.pages || []).slice(0, 3).map((p, idx) => ({
      title: String((p as any)?.headline || `Plate ${idx + 1}`),
      copy: String((p as any)?.bodyCopy || (p as any)?.subhead || ''),
      imageUrl: (p as any)?.imageUrl || (p as any)?.generatedImageUrl,
    }));
  }, [isInviteMode, inviteData, featuredZine]);

  const inspectHotspot = useCallback(
    (hotspot: OmniLoopArtifactHotspot) => {
      setActiveHotspotId(hotspot.id);
      playChime('stamp');
      if (hotspot.kind === 'invite' && !isInviteMode) {
        setInviteModalOpen(true);
      }
      if (!isInviteMode && !world.discoveredIds.includes(hotspot.id)) {
        persistWorld((prev) => ({
          ...prev,
          discoveredIds: Array.from(new Set([...prev.discoveredIds, hotspot.id])),
        }));
      }
    },
    [isInviteMode, world.discoveredIds, persistWorld, playChime]
  );

  // Smooth WASD / Arrow movement loop inside active WORLD
  useEffect(() => {
    if (mode !== 'WORLD') return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const held = heldKeysRef.current;
      let dx = 0;
      let dy = 0;
      if (held.has('keyw') || held.has('arrowup')) dy -= 1;
      if (held.has('keys') || held.has('arrowdown')) dy += 1;
      if (held.has('keya') || held.has('arrowleft')) dx -= 1;
      if (held.has('keyd') || held.has('arrowright')) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const speed = 28; // % of room per second
        setAvatarPos((prev) => ({
          x: Math.max(8, Math.min(92, prev.x + (dx / len) * speed * dt)),
          y: Math.max(24, Math.min(84, prev.y + (dy / len) * speed * dt)),
        }));
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (inInput) return;

      const code = e.code.toLowerCase();
      if (mode === 'TITLE' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        playChime('room');
        setMode(world.actIIICompletedAt ? 'WORLD' : 'TRILOGY');
        return;
      }

      if (e.key === 'Escape') {
        if (inviteModalOpen) {
          setInviteModalOpen(false);
          return;
        }
        if (showCovenantModal) {
          setShowCovenantModal(false);
          return;
        }
        if (activeHotspotId) {
          setActiveHotspotId(null);
          return;
        }
        if (mode === 'WORLD') {
          setMode('PAUSED');
        } else if (mode === 'PAUSED') {
          setMode('WORLD');
        }
        return;
      }

      if (code === 'keym') {
        setMuted((m) => !m);
        return;
      }

      if (mode === 'WORLD') {
        heldKeysRef.current.add(code);
        if (['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          const targetRoom = visibleRooms[idx];
          if (targetRoom) {
            setActiveRoom(targetRoom.id);
            setActiveHotspotId(null);
            playChime('room');
          }
        }
        if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
          if (roomHotspots.length > 0) {
            const nearest = [...roomHotspots].sort(
              (a, b) =>
                Math.hypot(a.x - avatarPos.x, a.y - avatarPos.y) -
                Math.hypot(b.x - avatarPos.x, b.y - avatarPos.y)
            )[0];
            if (nearest && Math.hypot(nearest.x - avatarPos.x, nearest.y - avatarPos.y) < 28) {
              inspectHotspot(nearest);
            }
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code.toLowerCase());
    };
    const onBlur = () => heldKeysRef.current.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    mode,
    world.actIIICompletedAt,
    inviteModalOpen,
    showCovenantModal,
    activeHotspotId,
    visibleRooms,
    roomHotspots,
    avatarPos,
    inspectHotspot,
    playChime,
  ]);

  const handleCompleteMerge = async () => {
    setIsSealingArtifact(true);
    playChime('merge');
    const now = Date.now();
    const attrs = extractSolitairianAttributes(world.solitairianAnswers);
    const updated: OmniLoopWorldRecord = {
      ...world,
      actICompletedAt: world.actICompletedAt || now,
      actIICompletedAt: world.actIICompletedAt || now,
      actIIICompletedAt: now,
      role: world.role === 'worldmaker' ? 'worldmaker' : 'resident',
      updatedAt: now,
    };
    setWorld(updated);
    await saveOmniLoopWorld(uid, updated);

    // Save a durable sealed passport artifact into The Pocket
    try {
      await saveCompletePocketItem(uid, {
        id: `pocket_omniloop_merge_${uid}_${now}`,
        userId: uid,
        type: 'script',
        savedAt: now,
        source: 'omni_loop',
        content: {
          plateHeadline: `${updated.worldTitle} — Biofragment Merge`,
          scriptHeadline: `Season: ${updated.season} · ${updated.archetype}`,
          scriptBody: `Authored world sealed via the Onboarding Trilogy. Attributes: ${
            attrs.join(', ') || 'Sovereign Authorship'
          }.`,
          textExcerpt: `I'm just a girl with a world. ${updated.worldTitle} (${updated.season}).`,
          sourceChamber: 'omni_loop',
          tags: ['omni-loop', 'biofragment-merge', updated.season.toLowerCase()],
        },
      });
    } catch {
      // Non-fatal
    }

    setIsSealingArtifact(false);
    setMode('WORLD');
    onNotify?.(`Entered ${updated.worldTitle}`);
  };

  const handleCreateInvite = async () => {
    if (isInviteMode) return;
    setIsPublishingInvite(true);
    try {
      const res = await publishOmniLoopInvite({
        world,
        uid,
        role: newInviteRole,
        label: newInviteLabel,
        allowedRooms: newInviteRooms,
        hotspots: allHotspots,
        featuredZine,
      });
      setWorld(res.world);
      playChime('stamp');
      try {
        await navigator.clipboard.writeText(res.invite.shareUrl);
        setCopiedToken(res.invite.token);
        window.setTimeout(() => setCopiedToken(null), 1800);
      } catch {}
      onNotify?.('Issued collectible invitation link');
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not issue invitation.');
    } finally {
      setIsPublishingInvite(false);
    }
  };

  const handleRevokeInvite = async (token: string) => {
    try {
      const updated = await revokeOmniLoopInvite(world, uid, token);
      setWorld(updated);
      onNotify?.('Revoked invitation link');
    } catch (err: any) {
      onNotify?.(err?.message || 'Could not revoke invitation.');
    }
  };

  const discoveryCount = world.discoveredIds.filter((id) =>
    allHotspots.some((h) => h.id === id)
  ).length;

  const activeRoomMeta =
    OMNI_LOOP_ROOMS.find((r) => r.id === activeRoom) || OMNI_LOOP_ROOMS[0];

  const solitairianAttrs = extractSolitairianAttributes(
    isInviteMode && inviteData ? {} : world.solitairianAnswers
  );

  // Full-Viewport Game Shell (zero site navbar/footer)
  return (
    <div className="fixed inset-0 z-[70] bg-[#121011] text-[#F5F0E8] overflow-hidden select-none font-sans">
      {/* ================================================================= */}
      {/* INVITE PREVIEW (Spectator / Guest Threshold)                      */}
      {/* ================================================================= */}
      {mode === 'INVITE_PREVIEW' && (
        <div className="relative w-full h-full flex items-center justify-center p-6">
          <AmbientBackdropMedia
            videoUrl={inviteData?.roomVideos?.title}
            posterUrl={titleWorldImg}
            alt="Omni Loop conservatory threshold"
            className="opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121011]/90 via-[#121011]/45 to-[#121011]/60" />

          <div className="relative z-10 max-w-lg w-full bg-[#F6F1E9] text-[#1A1616] border border-[#1A1616]/20 shadow-2xl p-8 space-y-5 text-center">
            {inviteLoading ? (
              <div className="py-12 flex flex-col items-center gap-3">
                <Loader2 className="animate-spin opacity-60" size={22} />
                <p className="font-serif text-lg">Unsealing invitation…</p>
              </div>
            ) : inviteError || !inviteData ? (
              <div className="space-y-4 py-4">
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#5E2329]">
                  Sealed Threshold
                </div>
                <h1 className="font-serif text-2xl">Invitation Unavailable</h1>
                <p className="text-xs leading-relaxed text-[#1A1616]/70">
                  {inviteError || 'This invitation link could not be verified.'}
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    onClick={() => {
                      onClearInviteToken?.();
                      setMode('TITLE');
                    }}
                    className="px-4 py-2 bg-[#1A1616] text-[#F6F1E9] text-[11px] font-mono uppercase tracking-[0.16em] cursor-pointer"
                  >
                    Open My World
                  </button>
                  <button
                    onClick={onExit}
                    className="px-4 py-2 border border-[#1A1616]/20 text-[11px] font-mono uppercase tracking-[0.16em] cursor-pointer"
                  >
                    Return to Studio
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-[#5E2329]">
                  <Mail size={12} />
                  <span>{resolveAccessRoleLabel(inviteData.role)} Invitation</span>
                </div>
                <h1 className="font-serif text-4xl leading-tight tracking-tight">
                  {inviteData.worldTitle}
                </h1>
                <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#1A1616]/60">
                  Authored by @{inviteData.authorHandle} · {inviteData.season} · {inviteData.archetype}
                </p>
                <p className="font-serif italic text-sm text-[#1A1616]/80">
                  “{inviteData.label}”
                </p>
                {inviteData.solitairianAttributes.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {inviteData.solitairianAttributes.map((attr) => (
                      <span
                        key={attr}
                        className="px-2 py-0.5 text-[9px] font-mono uppercase tracking-[0.12em] border border-[#1A1616]/20 text-[#1A1616]/70"
                      >
                        {attr}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-[#1A1616]/60 leading-relaxed">
                  You may explore {inviteData.allowedRooms.length} approved room
                  {inviteData.allowedRooms.length === 1 ? '' : 's'}. The author’s private archive
                  and Identity Vault remain sealed.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                  <button
                    onClick={() => {
                      playChime('room');
                      setMode('WORLD');
                    }}
                    className="px-6 py-3 bg-[#1A1616] text-[#F6F1E9] text-[11px] font-mono uppercase tracking-[0.18em] hover:opacity-90 cursor-pointer"
                  >
                    Cross Threshold
                  </button>
                  <button
                    onClick={onExit}
                    className="px-4 py-3 border border-[#1A1616]/20 text-[11px] font-mono uppercase tracking-[0.16em] hover:bg-black/5 cursor-pointer"
                  >
                    Leave
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TITLE SCREEN                                                      */}
      {/* ================================================================= */}
      {mode === 'TITLE' && (
        <div className="relative w-full h-full flex flex-col justify-between p-6 sm:p-12">
          <AmbientBackdropMedia
            videoUrl={world.roomVideos?.title}
            posterUrl={titleWorldImg}
            alt="Omni Loop Atelier"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#121011]/78 via-[#121011]/35 to-[#121011]/20" />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: SEASON_WASH[activeSeason] }}
          />

          {/* Top minimal edge */}
          <div className="relative z-10 flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#F5F0E8]/75">
              Mimi Studio · Playable Aesthetic Publishing
            </span>
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#F5F0E8]/75">
                {activeRoleLabel} · {activeSeason}
              </span>
              <button
                onClick={onExit}
                className="px-3 py-1.5 border border-white/25 bg-black/25 hover:bg-black/45 text-[10px] font-mono uppercase tracking-[0.16em] cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>

          {/* Left-anchored bespoke SVG lockup over calm negative space */}
          <div className="relative z-10 max-w-xl space-y-6 my-auto">
            <svg
              viewBox="0 0 420 92"
              className="w-[300px] sm:w-[410px] h-auto overflow-visible"
              role="img"
              aria-label="Omni Loop"
            >
              <line x1="2" y1="8" x2="112" y2="8" stroke="rgba(245,240,232,0.55)" strokeWidth="0.75" />
              <circle cx="120" cy="8" r="2.2" fill="#ECC6CE" />
              <text
                x="0"
                y="62"
                fill="#F5F0E8"
                fontFamily="Georgia, serif"
                fontSize="58"
                letterSpacing="7"
                fontWeight="400"
              >
                OMNI LOOP
              </text>
              <text
                x="2"
                y="84"
                fill="rgba(245,240,232,0.72)"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontSize="10.5"
                letterSpacing="4"
              >
                THE LIVE SIMULATION · ED. I
              </text>
            </svg>

            <p className="font-serif italic text-xl sm:text-2xl text-[#F5F0E8]/92 max-w-md leading-snug">
              “I’m just a girl with a world.”
            </p>
            <p className="text-xs sm:text-sm text-[#F5F0E8]/75 max-w-md leading-relaxed">
              The zine is the manuscript. The passport is the character. The world is the
              publication. Step through the Onboarding Trilogy into your own composed house of
              glass, archive, and playable exhibitions.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => {
                  playChime('room');
                  setMode(world.actIIICompletedAt ? 'WORLD' : 'TRILOGY');
                }}
                className="px-7 py-3 bg-[#F5F0E8] text-[#141212] text-[11px] font-mono uppercase tracking-[0.2em] hover:bg-[#ECC6CE] transition-colors cursor-pointer"
              >
                {world.actIIICompletedAt ? 'Enter World' : 'Begin Trilogy'}
              </button>

              {world.actIIICompletedAt ? (
                <button
                  onClick={() => {
                    setTrilogyAct(1);
                    setMode('TRILOGY');
                  }}
                  className="px-5 py-3 border border-white/30 bg-black/25 text-[11px] font-mono uppercase tracking-[0.16em] hover:bg-white/10 cursor-pointer"
                >
                  Replay Trilogy
                </button>
              ) : (
                <button
                  onClick={() => {
                    playChime('room');
                    setMode('WORLD');
                  }}
                  className="px-5 py-3 border border-white/30 bg-black/25 text-[11px] font-mono uppercase tracking-[0.16em] hover:bg-white/10 cursor-pointer"
                >
                  Peek Inside
                </button>
              )}

              <button
                onClick={() => setShowCovenantModal(true)}
                className="px-4 py-3 text-[11px] font-mono uppercase tracking-[0.16em] text-[#F5F0E8]/75 hover:text-[#F5F0E8] cursor-pointer flex items-center gap-1.5"
              >
                <Feather size={12} /> Brand Bible
              </button>
            </div>
          </div>

          {/* Single flat control-hint line */}
          <div className="relative z-10 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em] text-[#F5F0E8]/60">
            <span>WASD Move · Click Inspect · 1–4 Rooms · M Audio · Esc Pause</span>
            <span className="hidden sm:inline tabular-nums">
              {discoveryCount} / {allHotspots.length} Discovered
            </span>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ONBOARDING TRILOGY (Act I → Act II → Act III Biofragment Merge)   */}
      {/* ================================================================= */}
      {mode === 'TRILOGY' && (
        <div className="relative w-full h-full flex flex-col bg-[#F5F0E8] text-[#181515] overflow-y-auto">
          {/* Trilogy top hairline bar */}
          <div className="sticky top-0 z-20 px-5 sm:px-8 h-14 bg-[#F5F0E8]/95 border-b border-black/10 backdrop-blur flex items-center justify-between shrink-0">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setMode('TITLE')}
                className="text-[10px] font-mono uppercase tracking-[0.16em] text-black/60 hover:text-black flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={12} /> Title
              </button>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em]">
                {([1, 2, 3] as TrilogyAct[]).map((act) => (
                  <button
                    key={act}
                    onClick={() => setTrilogyAct(act)}
                    className={`px-2 py-1 cursor-pointer border-b ${
                      trilogyAct === act
                        ? 'border-[#5E2329] text-[#5E2329]'
                        : 'border-transparent text-black/45 hover:text-black'
                    }`}
                  >
                    Act {act === 1 ? 'I' : act === 2 ? 'II' : 'III'}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setMuted((m) => !m)}
              className="p-2 text-black/60 hover:text-black cursor-pointer"
              title="Toggle audio"
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>

          <div className="max-w-4xl w-full mx-auto px-6 py-10 space-y-8 flex-1 select-text">
            {/* ACT I: THE ORIGIN FRAGMENT */}
            {trilogyAct === 1 && (
              <>
                <div className="space-y-2 border-b border-black/10 pb-6">
                  <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#5E2329]">
                    Act I · The Origin Fragment
                  </div>
                  <h1 className="font-serif text-4xl sm:text-5xl font-light tracking-tight">
                    Three Integrative Touchpoints
                  </h1>
                  <p className="text-sm text-black/65 max-w-2xl leading-relaxed">
                    Intelligence, individuality, and the art of being a person on the internet.
                    Encounter the universe of the house before entering your own world.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {THREE_TOUCHPOINTS.map((tp) => (
                    <div
                      key={tp.id}
                      className="bg-white border border-black/12 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#5E2329]">
                          {tp.numeral} · {tp.subtitle}
                        </div>
                        <h2 className="font-serif text-2xl">{tp.title}</h2>
                        <p className="text-xs leading-relaxed text-black/70">{tp.summary}</p>
                      </div>
                      <p className="font-serif italic text-xs text-black/80 pt-3 border-t border-black/10">
                        “{tp.axiom}”
                      </p>
                    </div>
                  ))}
                </div>

                {/* Archival Origin Handle */}
                <div className="bg-[#FAF7F2] border border-black/12 p-5 space-y-3">
                  <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-black/55">
                    Optional · The Archival Origin Seed
                  </div>
                  <p className="text-xs text-black/70 leading-relaxed">
                    Solitairia’s fictional origin begins with a teenage Tumblr username—an
                    archival fragment of an earlier internet self. Record an optional handle or
                    word from your own internet history to seed your Conservatory.
                  </p>
                  <input
                    value={world.archivalOriginHandle}
                    onChange={(e) =>
                      persistWorld((prev) => ({
                        ...prev,
                        archivalOriginHandle: e.target.value,
                      }))
                    }
                    placeholder="e.g. pale-ribbon-archive (optional)"
                    className="w-full max-w-md px-3 py-2 text-xs font-mono bg-white border border-black/15 outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => {
                      playChime('stamp');
                      persistWorld((prev) => ({
                        ...prev,
                        actICompletedAt: prev.actICompletedAt || Date.now(),
                      }));
                      setTrilogyAct(2);
                    }}
                    className="flex items-center gap-2 px-6 py-3 bg-[#181515] text-[#F5F0E8] text-[11px] font-mono uppercase tracking-[0.18em] hover:opacity-90 cursor-pointer"
                  >
                    Stamp Origin Fragment <ArrowRight size={13} />
                  </button>
                </div>
              </>
            )}

            {/* ACT II: THE DOLL PASSPORT */}
            {trilogyAct === 2 && (
              <>
                <div className="space-y-2 border-b border-black/10 pb-6">
                  <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#5E2329]">
                    Act II · The Doll Passport
                  </div>
                  <h1 className="font-serif text-4xl sm:text-5xl font-light tracking-tight">
                    Collect Your Medium
                  </h1>
                  <p className="text-sm text-black/65 max-w-2xl leading-relaxed">
                    The doll is not an idealized replacement for the person. It is an artistic
                    medium through which you explore self-expression. Your existing archives
                    populate this world automatically.
                  </p>
                </div>

                {/* Live Archive Telemetry */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Doll Passports', count: dolls.length },
                    { label: 'Pocket Captures', count: pocketItems.length },
                    { label: 'Wardrobe Pieces', count: wardrobeItems.length },
                    { label: 'Zines (Playable)', count: zines.length },
                  ].map((stat) => (
                    <div key={stat.label} className="bg-white border border-black/12 p-4">
                      <div className="font-serif text-3xl tabular-nums">{stat.count}</div>
                      <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/55 mt-1">
                        {stat.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Choose World Title */}
                <div className="space-y-2">
                  <label className="text-[10px] font-mono uppercase tracking-[0.18em] text-black/55 block">
                    Title Your World
                  </label>
                  <input
                    value={world.worldTitle}
                    onChange={(e) =>
                      persistWorld((prev) => ({ ...prev, worldTitle: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 font-serif text-xl bg-white border border-black/15 outline-none"
                  />
                </div>

                {/* Pick Doll Manifestation */}
                {dolls.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-black/55">
                      Manifestation in the Atelier
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {dolls.slice(0, 8).map((doll) => {
                        const selected =
                          world.selectedDollId === doll.id ||
                          (!world.selectedDollId && dolls[0]?.id === doll.id);
                        const img =
                          doll.canonicalPortraitUrl ||
                          doll.characterMeta?.userPhotoUrl ||
                          doll.baseDollUrl;
                        return (
                          <button
                            key={doll.id}
                            onClick={() => {
                              playChime('stamp');
                              persistWorld((prev) => ({
                                ...prev,
                                selectedDollId: doll.id,
                                selectedDollName: doll.name,
                                selectedDollImageUrl: img,
                              }));
                            }}
                            className={`text-left border p-1.5 bg-white cursor-pointer transition-colors ${
                              selected ? 'border-[#5E2329] ring-1 ring-[#5E2329]' : 'border-black/12'
                            }`}
                          >
                            <div className="aspect-[3/4] bg-black/5 overflow-hidden mb-1.5">
                              {img ? (
                                <img
                                  src={img}
                                  alt={doll.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-black/40">
                                  DOLL
                                </div>
                              )}
                            </div>
                            <div className="font-serif text-xs truncate">{doll.name}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Mount Playable Zine */}
                {zines.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-black/55">
                      Mount a Playable Zine in The Proscenium Room
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {zines.slice(0, 6).map((z) => {
                        const selected =
                          world.featuredZineId === z.id ||
                          (!world.featuredZineId && zines[0]?.id === z.id);
                        return (
                          <button
                            key={z.id}
                            onClick={() => {
                              playChime('stamp');
                              persistWorld((prev) => ({ ...prev, featuredZineId: z.id }));
                            }}
                            className={`text-left p-3 border bg-white cursor-pointer ${
                              selected ? 'border-[#5E2329] bg-[#FBF4F5]' : 'border-black/12'
                            }`}
                          >
                            <div className="font-serif text-sm truncate">
                              {z.title || z.content?.title || 'Untitled Issue'}
                            </div>
                            <div className="text-[10px] font-mono text-black/50">
                              {z.content?.pages?.length || 0} plates
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => setTrilogyAct(1)}
                    className="px-4 py-2 text-[11px] font-mono uppercase tracking-[0.14em] text-black/60 hover:text-black cursor-pointer"
                  >
                    ← Act I
                  </button>
                  <button
                    onClick={() => {
                      playChime('stamp');
                      persistWorld((prev) => ({
                        ...prev,
                        actIICompletedAt: prev.actIICompletedAt || Date.now(),
                      }));
                      setTrilogyAct(3);
                    }}
                    className="flex items-center gap-2 px-6 py-3 bg-[#181515] text-[#F5F0E8] text-[11px] font-mono uppercase tracking-[0.18em] hover:opacity-90 cursor-pointer"
                  >
                    Enter Biofragment Merge <ArrowRight size={13} />
                  </button>
                </div>
              </>
            )}

            {/* ACT III: THE BIOFRAGMENT MERGE (Solitairian Conditions) */}
            {trilogyAct === 3 && (
              <>
                <div className="space-y-2 border-b border-black/10 pb-6">
                  <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#5E2329]">
                    Act III · The Biofragment Merge
                  </div>
                  <h1 className="font-serif text-4xl sm:text-5xl font-light tracking-tight">
                    Solitairian Conditions
                  </h1>
                  <p className="text-sm text-black/65 max-w-2xl leading-relaxed">
                    The culmination is not a perfected self, but an authored environment. Choose
                    the season, archetype, and narrative conditions that shape your world.
                  </p>
                </div>

                {/* Season + Archetype */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white border border-black/12 p-4 space-y-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-black/55">
                      Casting Season (Atmosphere)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {CASTING_SEASONS.map((season) => (
                        <button
                          key={season}
                          onClick={() => {
                            playChime('stamp');
                            persistWorld((prev) => ({ ...prev, season }));
                          }}
                          className={`px-3 py-2 text-xs font-serif border cursor-pointer ${
                            world.season === season
                              ? 'bg-[#181515] text-[#F5F0E8] border-[#181515]'
                              : 'bg-white border-black/12 hover:border-black/40'
                          }`}
                        >
                          {season}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white border border-black/12 p-4 space-y-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-black/55">
                      Primary World Archetype
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {WORLD_ARCHETYPES.map((arch) => (
                        <button
                          key={arch}
                          onClick={() => {
                            playChime('stamp');
                            persistWorld((prev) => ({ ...prev, archetype: arch }));
                          }}
                          className={`px-2 py-2 text-[11px] font-mono uppercase tracking-[0.08em] border cursor-pointer ${
                            world.archetype === arch
                              ? 'bg-[#5E2329] text-white border-[#5E2329]'
                              : 'bg-white border-black/12 hover:border-black/40'
                          }`}
                        >
                          {arch}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Four Solitairian Conditions */}
                <div className="space-y-4">
                  {SOLITAIRIAN_CONDITIONS.map((cond) => (
                    <div key={cond.id} className="bg-white border border-black/12 p-5 space-y-3">
                      <div>
                        <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#5E2329]">
                          {cond.conditionTitle}
                        </div>
                        <p className="font-serif text-lg mt-1">{cond.prompt}</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {cond.options.map((opt) => {
                          const picked = world.solitairianAnswers[cond.id] === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => {
                                playChime('stamp');
                                persistWorld((prev) => ({
                                  ...prev,
                                  solitairianAnswers: {
                                    ...prev.solitairianAnswers,
                                    [cond.id]: opt.id,
                                  },
                                }));
                              }}
                              className={`text-left p-3 border cursor-pointer transition-colors ${
                                picked
                                  ? 'bg-[#181515] text-[#F5F0E8] border-[#181515]'
                                  : 'bg-[#FAF7F2] border-black/10 hover:border-black/35'
                              }`}
                            >
                              <div className="text-xs font-serif mb-1">{opt.label}</div>
                              <div
                                className={`text-[9px] font-mono uppercase tracking-[0.12em] ${
                                  picked ? 'text-[#ECC6CE]' : 'text-[#5E2329]'
                                }`}
                              >
                                {opt.attribute}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => setTrilogyAct(2)}
                    className="px-4 py-2 text-[11px] font-mono uppercase tracking-[0.14em] text-black/60 hover:text-black cursor-pointer"
                  >
                    ← Act II
                  </button>
                  <button
                    onClick={handleCompleteMerge}
                    disabled={isSealingArtifact}
                    className="flex items-center gap-2 px-7 py-3 bg-[#5E2329] text-[#F5F0E8] text-[11px] font-mono uppercase tracking-[0.18em] hover:opacity-90 cursor-pointer disabled:opacity-60"
                  >
                    {isSealingArtifact ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Sparkles size={13} />
                    )}
                    Manifest World
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* PLAYABLE 2D WORLD (≥85% unobstructed spatial viewport)            */}
      {/* ================================================================= */}
      {(mode === 'WORLD' || mode === 'PAUSED') && (
        <div
          className="relative w-full h-full overflow-hidden cursor-crosshair"
          onClick={(e) => {
            if (mode !== 'WORLD') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
            const ny = Math.max(24, Math.min(84, ((e.clientY - rect.top) / rect.height) * 100));
            setAvatarPos({ x: nx, y: ny });
          }}
        >
          {/* Room Backdrop (looping ambient video when assigned, gentle Ken Burns still fallback) */}
          <AmbientBackdropMedia
            videoUrl={isInviteMode ? inviteData?.roomVideos?.[activeRoom] : world.roomVideos?.[activeRoom]}
            posterUrl={ROOM_BACKDROPS[activeRoom]}
            alt={activeRoomMeta.label}
            className="transition-opacity duration-300"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ backgroundColor: SEASON_WASH[activeSeason] }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121011]/55 via-transparent to-[#121011]/30 pointer-events-none" />

          {/* Inside The Proscenium Room: mount REAL Playable Zine plates directly inside gallery frames */}
          {activeRoom === 'proscenium' && galleryFrames.length > 0 && (
            <div className="absolute top-[38%] left-[44%] right-[16%] h-[20%] grid grid-cols-3 gap-[6%] pointer-events-none">
              {[0, 1, 2].map((slot) => {
                const frame = galleryFrames[slot];
                if (!frame) return <div key={slot} />;
                return (
                  <div
                    key={slot}
                    className="w-full h-full bg-[#F5F0E8] border border-white/60 shadow-md overflow-hidden flex items-center justify-center p-1"
                  >
                    {frame.imageUrl ? (
                      <img
                        src={frame.imageUrl}
                        alt={frame.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[8px] font-serif text-[#181515] text-center line-clamp-3 px-1">
                        {frame.title}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Top minimal perimeter room label */}
          <div
            className="absolute top-4 left-5 right-5 flex items-center justify-between pointer-events-none z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#121011]/55 px-3.5 py-2 border border-white/15">
              <div className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#ECC6CE]">
                {activeRoomMeta.numeral} · {isInviteMode && inviteData ? inviteData.worldTitle : world.worldTitle}
              </div>
              <div className="font-serif text-lg leading-tight">{activeRoomMeta.label}</div>
            </div>

            <div className="flex items-center gap-2 pointer-events-auto">
              <span className="hidden sm:inline bg-[#121011]/55 px-2.5 py-1.5 border border-white/15 text-[10px] font-mono uppercase tracking-[0.16em]">
                {activeRoleLabel}
              </span>
              {!isInviteMode && (
                <button
                  onClick={() => setInviteModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#F5F0E8] text-[#141212] text-[10px] font-mono uppercase tracking-[0.16em] hover:bg-[#ECC6CE] cursor-pointer"
                >
                  <Mail size={12} /> Invite
                </button>
              )}
              <button
                onClick={() => setMuted((m) => !m)}
                className="p-2 bg-[#121011]/60 border border-white/20 hover:bg-black/80 cursor-pointer"
                title={muted ? 'Unmute chimes' : 'Mute chimes'}
              >
                {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>
              <button
                onClick={() => setMode(mode === 'PAUSED' ? 'WORLD' : 'PAUSED')}
                className="p-2 bg-[#121011]/60 border border-white/20 hover:bg-black/80 cursor-pointer"
                title="Pause menu (Esc)"
              >
                {mode === 'PAUSED' ? <Play size={13} /> : <Pause size={13} />}
              </button>
            </div>
          </div>

          {/* Interactive Relic Hotspots */}
          {roomHotspots.map((spot) => {
            const discovered = world.discoveredIds.includes(spot.id);
            const dist = Math.hypot(spot.x - avatarPos.x, spot.y - avatarPos.y);
            const isNear = dist < 24;
            return (
              <button
                key={spot.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setAvatarPos({ x: spot.x, y: Math.min(82, spot.y + 8) });
                  inspectHotspot(spot);
                }}
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group cursor-pointer focus:outline-none"
                aria-label={`Inspect ${spot.title}`}
              >
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center border transition-transform duration-150 ${
                    isNear ? 'scale-115 bg-[#F5F0E8] text-[#141212] border-[#ECC6CE]' : 'bg-[#121011]/65 text-[#F5F0E8] border-white/55 group-hover:scale-110'
                  }`}
                >
                  {discovered ? <Check size={14} /> : <Sparkles size={13} />}
                </span>
                <span
                  className={`mt-1.5 block px-2 py-0.5 text-[9px] font-mono uppercase tracking-[0.14em] whitespace-nowrap bg-[#121011]/75 border border-white/20 transition-opacity duration-150 ${
                    isNear ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'
                  }`}
                >
                  {spot.title}
                </span>
              </button>
            );
          })}

          {/* Player Doll Avatar */}
          <div
            style={{
              left: `${avatarPos.x}%`,
              top: `${avatarPos.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute z-20 pointer-events-none transition-[left,top] duration-150 ease-out"
          >
            <div className="w-11 h-11 rounded-full border-2 border-[#ECC6CE] bg-[#F5F0E8] shadow-xl overflow-hidden flex items-center justify-center">
              {world.selectedDollImageUrl || inviteData?.selectedDollImageUrl ? (
                <img
                  src={inviteData?.selectedDollImageUrl || world.selectedDollImageUrl}
                  alt="Doll avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Compass size={16} className="text-[#5E2329]" />
              )}
            </div>
            <div className="w-6 h-1.5 rounded-full bg-black/45 mx-auto mt-1" />
          </div>

          {/* Bottom Flat Perimeter Room Bar */}
          <div
            className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-3 z-20 pointer-events-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1 bg-[#121011]/70 border border-white/15 p-1 pointer-events-auto">
              {visibleRooms.map((room, idx) => (
                <button
                  key={room.id}
                  onClick={() => {
                    setActiveRoom(room.id);
                    setActiveHotspotId(null);
                    playChime('room');
                  }}
                  className={`px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                    activeRoom === room.id
                      ? 'bg-[#F5F0E8] text-[#141212]'
                      : 'text-[#F5F0E8]/70 hover:text-white'
                  }`}
                >
                  <span className="hidden md:inline">{room.numeral} · </span>
                  {room.label.replace(/^The /, '')}
                  <span className="hidden lg:inline opacity-45 ml-1">{idx + 1}</span>
                </button>
              ))}
            </div>

            {!isInviteMode && (
              <div className="bg-[#121011]/70 border border-white/15 px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] tabular-nums">
                {discoveryCount} / {allHotspots.length} Artifacts
              </div>
            )}
          </div>

          {/* Active Relic Inspection Placard */}
          {activeHotspot && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-5 top-20 bottom-20 w-[320px] sm:w-[360px] max-w-[calc(100vw-40px)] bg-[#F6F1E9] text-[#181515] border border-[#181515]/20 shadow-2xl z-30 flex flex-col overflow-hidden select-text"
            >
              <div className="px-4 py-3 border-b border-black/10 flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#5E2329]">
                  {activeHotspot.subtitle}
                </span>
                <button
                  onClick={() => setActiveHotspotId(null)}
                  className="p-1 text-black/50 hover:text-black cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {activeHotspot.imageUrl && (
                  <div className="aspect-[4/3] w-full bg-black/5 overflow-hidden border border-black/10">
                    <img
                      src={activeHotspot.imageUrl}
                      alt={activeHotspot.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <h3 className="font-serif text-2xl leading-snug">{activeHotspot.title}</h3>
                <p className="text-xs leading-relaxed text-black/75">{activeHotspot.prose}</p>
                {activeHotspot.axiom && (
                  <blockquote className="border-l-2 border-[#5E2329] pl-3 font-serif italic text-xs text-black/80">
                    “{activeHotspot.axiom}”
                  </blockquote>
                )}

                {activeHotspot.kind === 'zine' && galleryFrames.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-black/10">
                    <div className="text-[9px] font-mono uppercase tracking-[0.16em] text-black/50">
                      Mounted Exhibition Plates
                    </div>
                    {galleryFrames.map((f, idx) => (
                      <div key={idx} className="bg-white border border-black/10 p-2.5">
                        <div className="font-serif text-xs">{f.title}</div>
                        {f.copy && (
                          <div className="text-[10px] text-black/60 line-clamp-2 mt-0.5">
                            {f.copy}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeHotspot.sourceChamber && !isInviteMode && onNavigateView && (
                <div className="p-3.5 border-t border-black/10 bg-white">
                  <button
                    onClick={() => onNavigateView(activeHotspot.sourceChamber!)}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-[#181515] text-[#F5F0E8] text-[10px] font-mono uppercase tracking-[0.16em] cursor-pointer hover:opacity-90"
                  >
                    Open in {activeHotspot.sourceChamber === 'archive' ? 'Pocket' : activeHotspot.sourceChamber === 'clique' ? 'Proscenium' : activeHotspot.sourceChamber}
                    <ExternalLink size={11} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* PAUSE OVERLAY */}
          {mode === 'PAUSED' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 bg-[#121011]/72 flex items-center justify-center p-6 z-40"
            >
              <div className="max-w-sm w-full bg-[#F6F1E9] text-[#181515] border border-black/20 p-7 space-y-5 text-center shadow-2xl">
                <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#5E2329]">
                  Paused
                </div>
                <h2 className="font-serif text-3xl">
                  {isInviteMode && inviteData ? inviteData.worldTitle : world.worldTitle}
                </h2>
                {solitairianAttrs.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {solitairianAttrs.map((a) => (
                      <span
                        key={a}
                        className="px-2 py-0.5 text-[9px] font-mono uppercase tracking-[0.1em] border border-black/15"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => setMode('WORLD')}
                    className="py-2.5 bg-[#181515] text-[#F5F0E8] text-[11px] font-mono uppercase tracking-[0.18em] cursor-pointer"
                  >
                    Resume World
                  </button>
                  {!isInviteMode && (
                    <button
                      onClick={() => {
                        setTrilogyAct(1);
                        setMode('TRILOGY');
                      }}
                      className="py-2.5 border border-black/15 text-[11px] font-mono uppercase tracking-[0.16em] hover:bg-black/5 cursor-pointer"
                    >
                      Revisit Trilogy
                    </button>
                  )}
                  {!isInviteMode && (
                    <button
                      onClick={() => {
                        setMediaSlot(activeRoom);
                        setMediaUrlDraft(world.roomVideos?.[activeRoom] || '');
                        setMediaModalOpen(true);
                      }}
                      className="py-2.5 border border-black/15 text-[11px] font-mono uppercase tracking-[0.16em] hover:bg-black/5 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Video size={12} /> Room Video Backdrops
                    </button>
                  )}
                  <button
                    onClick={() => setShowCovenantModal(true)}
                    className="py-2.5 border border-black/15 text-[11px] font-mono uppercase tracking-[0.16em] hover:bg-black/5 cursor-pointer"
                  >
                    Editorial Covenant
                  </button>
                  <button
                    onClick={onExit}
                    className="py-2 text-[11px] font-mono uppercase tracking-[0.16em] text-black/60 hover:text-black cursor-pointer"
                  >
                    Exit to Mimi Studio
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* INVITATION DESK MODAL (Spectator / Guest Revokable Links)         */}
      {/* ================================================================= */}
      {inviteModalOpen && !isInviteMode && (
        <div
          className="fixed inset-0 bg-black/55 flex items-center justify-center p-4 z-50"
          onClick={() => setInviteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#F6F1E9] text-[#181515] border border-black/20 shadow-2xl p-6 space-y-5 max-h-[88vh] overflow-y-auto select-text"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#5E2329]">
                  Selective Visitation
                </div>
                <h2 className="font-serif text-2xl">Issue Collectible Invitation</h2>
              </div>
              <button
                onClick={() => setInviteModalOpen(false)}
                className="p-1 text-black/50 hover:text-black cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {!isCloudUser(uid) ? (
              <p className="text-xs leading-relaxed text-black/70">
                Sign in with your account to issue live, revokable Spectator or Guest invitations
                that let chosen visitors peek into approved rooms without exposing your private
                archive.
              </p>
            ) : (
              <>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(['guest', 'spectator'] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setNewInviteRole(r)}
                        className={`p-3 border text-left cursor-pointer ${
                          newInviteRole === r
                            ? 'bg-[#181515] text-[#F5F0E8] border-[#181515]'
                            : 'bg-white border-black/12'
                        }`}
                      >
                        <div className="text-xs font-serif flex items-center gap-1.5">
                          {r === 'spectator' ? <Eye size={12} /> : <Mail size={12} />}
                          {resolveAccessRoleLabel(r)}
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 ${
                            newInviteRole === r ? 'text-white/70' : 'text-black/50'
                          }`}
                        >
                          {r === 'spectator'
                            ? 'Peek into approved exhibitions'
                            : 'Explore specific invited rooms'}
                        </div>
                      </button>
                    ))}
                  </div>

                  <input
                    value={newInviteLabel}
                    onChange={(e) => setNewInviteLabel(e.target.value)}
                    placeholder="Invitation note or exhibition title"
                    className="w-full px-3 py-2 text-xs bg-white border border-black/15 outline-none"
                  />

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/55">
                      Rooms Visitors May Enter
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {OMNI_LOOP_ROOMS.map((room) => {
                        const checked = newInviteRooms.includes(room.id);
                        return (
                          <button
                            key={room.id}
                            onClick={() =>
                              setNewInviteRooms((prev) =>
                                prev.includes(room.id)
                                  ? prev.length > 1
                                    ? prev.filter((id) => id !== room.id)
                                    : prev
                                  : [...prev, room.id]
                              )
                            }
                            className={`px-2.5 py-2 border text-[11px] font-mono text-left flex items-center justify-between cursor-pointer ${
                              checked
                                ? 'border-[#5E2329] bg-[#FBF4F5] text-[#5E2329]'
                                : 'border-black/12 bg-white text-black/60'
                            }`}
                          >
                            <span className="truncate">{room.label}</span>
                            {checked && <Check size={12} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    onClick={handleCreateInvite}
                    disabled={isPublishingInvite}
                    className="w-full py-2.5 bg-[#181515] text-[#F5F0E8] text-[11px] font-mono uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-60"
                  >
                    {isPublishingInvite ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Share2 size={13} />
                    )}
                    Mint & Copy Invitation Link
                  </button>
                </div>

                {world.invites.length > 0 && (
                  <div className="border-t border-black/10 pt-4 space-y-2">
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-black/55">
                      Issued Invitations ({world.invites.length})
                    </div>
                    {world.invites.map((inv) => (
                      <div
                        key={inv.token}
                        className="bg-white border border-black/12 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-serif text-xs truncate">{inv.label}</div>
                          <div className="text-[9px] font-mono uppercase text-black/50">
                            {resolveAccessRoleLabel(inv.role)} · {inv.allowedRooms.length} room
                            {inv.allowedRooms.length === 1 ? '' : 's'}
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(inv.shareUrl);
                              setCopiedToken(inv.token);
                              window.setTimeout(() => setCopiedToken(null), 1600);
                            } catch {}
                          }}
                          className="p-1.5 border border-black/12 hover:bg-black/5 cursor-pointer"
                          title="Copy invite URL"
                        >
                          {copiedToken === inv.token ? <Check size={12} /> : <Copy size={12} />}
                        </button>
                        <button
                          onClick={() => handleRevokeInvite(inv.token)}
                          className="p-1.5 border border-black/12 hover:text-red-700 cursor-pointer"
                          title="Revoke invite"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* BRAND BIBLE & EDITORIAL COVENANT MODAL                            */}
      {/* ================================================================= */}
      {showCovenantModal && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50"
          onClick={() => setShowCovenantModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#F6F1E9] text-[#181515] border border-black/20 shadow-2xl p-6 sm:p-8 space-y-6 max-h-[86vh] overflow-y-auto select-text"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#5E2329]">
                  Mimi Studio · Brand Bible
                </div>
                <h2 className="font-serif text-3xl">The Omni Loop Edition</h2>
              </div>
              <button
                onClick={() => setShowCovenantModal(false)}
                className="p-1 text-black/50 hover:text-black cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-black/50">
                Five Principles
              </div>
              <ul className="space-y-1.5 text-sm font-serif">
                {HOUSE_PRINCIPLES.map((p) => (
                  <li key={p} className="border-b border-black/8 pb-1.5">
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-black/50">
                The Editorial Covenant
              </div>
              <ul className="space-y-1.5 text-xs text-black/80 leading-relaxed list-disc pl-4">
                {EDITORIAL_COVENANT.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-black/10 text-xs font-serif text-black/75 space-y-0.5">
              <p>Psyche and the Feed is the research.</p>
              <p>Solitairia is the fiction.</p>
              <p>Mimi is the instrument.</p>
              <p>Omni Loop is the world.</p>
              <p className="text-[#5E2329] font-medium pt-1">The individual is the author.</p>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* ROOM VIDEO BACKDROPS MODAL                                        */}
      {/* ================================================================= */}
      {mediaModalOpen && !isInviteMode && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50"
          onClick={() => setMediaModalOpen(false)}
        >
          <input
            ref={videoFileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setIsUploadingVideo(true);
              try {
                let nextUrl: string | null = null;
                if (isCloudUser(uid)) {
                  nextUrl = await uploadPublicTrailerToStorage(
                    uid,
                    `${world.id}_${mediaSlot}`,
                    file,
                    `omniloop_${mediaSlot}.mp4`
                  );
                }
                if (!nextUrl) {
                  nextUrl = URL.createObjectURL(file);
                }
                persistWorld((prev) => ({
                  ...prev,
                  roomVideos: { ...(prev.roomVideos || {}), [mediaSlot]: nextUrl! },
                }));
                setMediaUrlDraft(nextUrl);
                onNotify?.(`Updated looping video for ${mediaSlot}`);
              } catch (err: any) {
                onNotify?.(err?.message || 'Could not upload room video.');
              } finally {
                setIsUploadingVideo(false);
              }
            }}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#F6F1E9] text-[#181515] border border-black/20 shadow-2xl p-6 space-y-4 select-text"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#5E2329]">
                  Ambient Loops
                </div>
                <h2 className="font-serif text-2xl">Room Video Backdrops</h2>
              </div>
              <button
                onClick={() => setMediaModalOpen(false)}
                className="p-1 text-black/50 hover:text-black cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['title', 'conservatory', 'atelier', 'archive', 'proscenium'] as OmniLoopBackdropSlot[]).map(
                (slot) => (
                  <button
                    key={slot}
                    onClick={() => {
                      setMediaSlot(slot);
                      setMediaUrlDraft(world.roomVideos?.[slot] || '');
                    }}
                    className={`px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.12em] border cursor-pointer ${
                      mediaSlot === slot
                        ? 'bg-[#181515] text-[#F5F0E8] border-[#181515]'
                        : 'bg-white border-black/12 text-black/65 hover:text-black'
                    }`}
                  >
                    {slot}
                    {world.roomVideos?.[slot] ? ' · ●' : ''}
                  </button>
                )
              )}
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-mono uppercase tracking-[0.14em] text-black/55 block">
                Video URL (MP4 / WebM)
              </label>
              <div className="flex gap-2">
                <input
                  value={mediaUrlDraft}
                  onChange={(e) => setMediaUrlDraft(e.target.value)}
                  placeholder="https://…/loop.mp4"
                  className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-black/15 outline-none"
                />
                <button
                  onClick={() => {
                    const trimmed = mediaUrlDraft.trim();
                    if (!trimmed || !/^(https?:\/\/|\/|blob:)/i.test(trimmed)) {
                      onNotify?.('Enter a valid https:// or relative video URL.');
                      return;
                    }
                    persistWorld((prev) => ({
                      ...prev,
                      roomVideos: { ...(prev.roomVideos || {}), [mediaSlot]: trimmed },
                    }));
                    onNotify?.(`Saved looping video for ${mediaSlot}`);
                  }}
                  className="px-3.5 py-2 bg-[#181515] text-[#F5F0E8] text-[10px] font-mono uppercase tracking-[0.14em] cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => videoFileInputRef.current?.click()}
                disabled={isUploadingVideo}
                className="flex items-center gap-1.5 px-3 py-2 border border-black/15 bg-white hover:bg-black/5 text-[10px] font-mono uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50"
              >
                {isUploadingVideo ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                Upload MP4 / WebM
              </button>
              <button
                onClick={() => {
                  persistWorld((prev) => ({
                    ...prev,
                    roomVideos: { ...(prev.roomVideos || {}), [mediaSlot]: HOUSE_AMBIENT_VIDEO_URL },
                  }));
                  setMediaUrlDraft(HOUSE_AMBIENT_VIDEO_URL);
                  onNotify?.(`Applied house reel to ${mediaSlot}`);
                }}
                className="flex items-center gap-1.5 px-3 py-2 border border-black/15 bg-white hover:bg-black/5 text-[10px] font-mono uppercase tracking-[0.14em] cursor-pointer"
              >
                <Video size={12} /> Use House Reel
              </button>
              {world.roomVideos?.[mediaSlot] && (
                <button
                  onClick={() => {
                    persistWorld((prev) => {
                      const next = { ...(prev.roomVideos || {}) };
                      delete next[mediaSlot];
                      return { ...prev, roomVideos: next };
                    });
                    setMediaUrlDraft('');
                    onNotify?.(`Restored still backdrop for ${mediaSlot}`);
                  }}
                  className="px-3 py-2 text-[10px] font-mono uppercase tracking-[0.14em] text-red-700 hover:underline cursor-pointer"
                >
                  Reset to Still
                </button>
              )}
            </div>

            <p className="text-[11px] text-black/55 leading-relaxed">
              Videos play silently in a continuous loop with your bespoke room photograph as the
              instant poster fallback. Assigned loops carry over into newly issued Spectator and
              Guest invitations.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default OmniLoopWorld;
