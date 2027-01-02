import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChamberInterior, ChamberInstruments } from './ChamberInterior';
import { StandaloneImageStudio } from './StandaloneImageStudio';
import { SpecimenMatrixCorrelationPanel } from './SpecimenMatrixCorrelationPanel';
import { SalonTrailerStoryboardSuite } from './SalonTrailerStoryboardSuite';
import {
  ZineTrailerModal,
  type InitialTrailerStoryboardSeed,
  type RenderedTrailerCut,
} from './ZineTrailerModal';
import { useArchiveReferenceCatalog } from '../hooks/useArchiveReferenceCatalog';
import type { StandaloneReferenceItem } from '../utils/standaloneImageCompiler';
import type { ChatMessage, CinematicFrameSnapshot, ZineMetadata } from '../types';
import {
  sendSalonChatMessage,
  generateEditorialVideo,
  generateAmbientMusic,
} from '../services/geminiService';
import {
  fetchCompleteIssues,
  saveCompleteIssue,
  saveCompletePocketItem,
} from '../services/workspaceRecords';
import { getLocalZines, saveZineLocally } from '../services/localArchive';
import {
  deleteSalonStoryboard,
  fetchCompleteSalonStoryboards,
  getLocalSalonStoryboards,
  saveSalonStoryboard,
  type SalonStoryboardRecord,
} from '../services/salonStoryboardStore';
import { requestRealtimeWsTicket } from '../services/wsTicketClient';
import { useUser } from '../contexts/UserContext';
import { buildSalonPocketItem } from '../utils/salonArtifact';
import { describeSalonSessionBoundary } from '../utils/interiorContinuity';
import { isMotionVideoUrl } from './LivingMotionCover';
import {
  appendCinematicSnapshot,
  removeCinematicSnapshot,
} from '../utils/salonStoryboardPlayback';
import {
  Send,
  Loader2,
  Radio,
  Film,
  Music,
  Globe,
  MapPin,
  ExternalLink,
  Upload,
  PhoneOff,
  BookmarkPlus,
  ArrowRight,
  Check,
  Grid3X3,
  Image as ImageIcon,
  Clapperboard,
  MessageSquare,
} from 'lucide-react';

function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

const PRESET_CURATORIAL_PROMPTS = [
  {
    title: 'Exhibition Lighting Concept',
    prompt:
      'Suggest museum-grade architectural lighting specifications for a brutalist concrete gallery showcasing minimalist linen sculptures.',
  },
  {
    title: 'Trailer Pacing & Rhythm',
    prompt:
      'Design a 4-shot 10-second monograph trailer arc balancing architectural stillness with tactile macro textures.',
  },
  {
    title: 'Monograph Spread Critique',
    prompt:
      'How can we rebalance negative space and typography on Act II plates to achieve a more cinematic rhythm?',
  },
  {
    title: 'Archival Provenance Trace',
    prompt:
      'Trace the genealogical lineage of 2014 Tumblr minimalism and its evolution into modern sovereign digital zines.',
  },
];

type SalonWorkspaceMode =
  | 'dialogue'
  | 'trailers_suite'
  | 'storyboards'
  | 'matrix_correlation'
  | 'standalone_image';

export const CuratorialSalon: React.FC = () => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';

  // Multi-turn Chatbot State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_welcome',
      role: 'model',
      text: 'Welcome to the Curatorial Salon. Bring a rough draft, screen your edition trailers, assemble storyboards, or test a visual thesis. How shall we shape your next issue?',
      timestamp: Date.now(),
      modelUsed: 'Curatorial desk',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatMode, setChatMode] = useState<'fast' | 'general' | 'deep'>('general');
  const [salonWorkspaceMode, setSalonWorkspaceMode] = useState<SalonWorkspaceMode>('dialogue');
  const [standalonePromptSeed, setStandalonePromptSeed] = useState<string>('');
  const [standaloneBindingsSeed, setStandaloneBindingsSeed] = useState<StandaloneReferenceItem[]>(
    []
  );
  const [standaloneBindingsVersion, setStandaloneBindingsVersion] = useState<number>(0);
  const [standaloneCorrelationBrief, setStandaloneCorrelationBrief] = useState<string | null>(null);

  const {
    catalog: salonArchiveCatalog,
    dolls: salonDolls,
    isLoading: isLoadingSalonArchive,
    refresh: refreshSalonArchive,
  } = useArchiveReferenceCatalog(uid);

  // Trailers Suite & Storyboard Vault State
  const [salonZines, setSalonZines] = useState<ZineMetadata[]>(() => getLocalZines(uid));
  const [isLoadingZines, setIsLoadingZines] = useState(false);
  const [salonStoryboards, setSalonStoryboards] = useState<SalonStoryboardRecord[]>(() =>
    getLocalSalonStoryboards(uid)
  );
  const [activeTrailerDirector, setActiveTrailerDirector] = useState<{
    zine: ZineMetadata;
    seed?: InitialTrailerStoryboardSeed | null;
    storyboardId?: string;
  } | null>(null);

  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatValidationError, setChatValidationError] = useState<string | null>(null);
  const [salonStatusNotice, setSalonStatusNotice] = useState<string | null>(null);
  const [pinnedMessageIds, setPinnedMessageIds] = useState<Record<string, boolean>>({});
  const [sessionPinnedCount, setSessionPinnedCount] = useState(0);

  // Live API Voice Conversation State
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string>('Standby');
  const [liveTranscripts, setLiveTranscripts] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  // Video Generation & Photo-to-Video Studio State
  const [videoPrompt, setVideoPrompt] = useState(
    'Slow tracking shot through a sunlit travertine gallery with linen curtains moving in the breeze'
  );
  const [videoRatio, setVideoRatio] = useState<'16:9' | '9:16'>('16:9');
  const [videoPhotoBase64, setVideoPhotoBase64] = useState<string | null>(null);
  const [videoPhotoName, setVideoPhotoName] = useState<string | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoStatusMsg, setVideoStatusMsg] = useState<string | null>(null);
  const videoPhotoInputRef = useRef<HTMLInputElement>(null);

  // Music Studio State
  const [musicPrompt, setMusicPrompt] = useState(
    'Warm analog tape loops, sparse cello harmonics, and rain on gallery glass'
  );
  const [musicDuration, setMusicDuration] = useState<'clip' | 'full'>('clip');
  const [generatedMusicUrl, setGeneratedMusicUrl] = useState<string | null>(null);
  const [generatedLyrics, setGeneratedLyrics] = useState<string>('');
  const [isGeneratingMusic, setIsGeneratingMusic] = useState(false);
  const [musicStatusMsg, setMusicStatusMsg] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setSalonStatusNotice(msg);
    window.setTimeout(() => {
      setSalonStatusNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  // Hydrate saved editions and persisted storyboards for Trailers Suite & Storyboard Vault
  useEffect(() => {
    let active = true;
    setIsLoadingZines(true);
    void fetchCompleteIssues(uid)
      .then((issues) => {
        if (active && Array.isArray(issues)) {
          setSalonZines(
            [...issues].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          );
        }
      })
      .catch(() => {
        if (active) setSalonZines(getLocalZines(uid));
      })
      .finally(() => {
        if (active) setIsLoadingZines(false);
      });

    void fetchCompleteSalonStoryboards(uid)
      .then((boards) => {
        if (active) setSalonStoryboards(boards);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [uid]);

  const trailerCount = useMemo(
    () => salonZines.filter((z) => isMotionVideoUrl(z.mediaBindings?.trailerOrAudioUrl)).length,
    [salonZines]
  );

  const handleSaveSalonStoryboard = async (board: SalonStoryboardRecord) => {
    const updated = await saveSalonStoryboard(uid, board);
    setSalonStoryboards(updated);
    return updated;
  };

  const handleDeleteSalonStoryboard = async (storyboardId: string) => {
    const updated = await deleteSalonStoryboard(uid, storyboardId);
    setSalonStoryboards(updated);
    return updated;
  };

  const handleToggleZineLivingCover = async (zine: ZineMetadata, enabled: boolean) => {
    const updatedZine: ZineMetadata = {
      ...zine,
      userId: zine.userId || uid,
      mediaBindings: {
        ...zine.mediaBindings,
        livingCoverEnabled: enabled,
      },
    };
    saveZineLocally(updatedZine, uid);
    setSalonZines((prev) => prev.map((z) => (z.id === updatedZine.id ? updatedZine : z)));
    await saveCompleteIssue(updatedZine).catch(() => undefined);
    showNotice(
      enabled
        ? `Enabled Living Motion Cover for “${updatedZine.title || 'Edition'}”.`
        : `Paused Living Motion Cover for “${updatedZine.title || 'Edition'}”.`
    );
  };

  const handleSaveCinematicSnapshot = async (
    zine: ZineMetadata,
    snapshot: CinematicFrameSnapshot
  ) => {
    const nextBookmarks = appendCinematicSnapshot(
      zine.mediaBindings?.cinematicBookmarks,
      snapshot
    );
    const updatedZine: ZineMetadata = {
      ...zine,
      userId: zine.userId || uid,
      mediaBindings: {
        ...zine.mediaBindings,
        posterAspectRatio: snapshot.aspectRatio,
        cinematicBookmarks: nextBookmarks,
      },
    };
    saveZineLocally(updatedZine, uid);
    setSalonZines((prev) => prev.map((z) => (z.id === updatedZine.id ? updatedZine : z)));
    await saveCompleteIssue(updatedZine).catch(() => undefined);
    showNotice(
      `Saved ${snapshot.aspectRatio} frame snapshot (${snapshot.timecodeLabel}) to “${updatedZine.title || 'Edition'}”.`
    );
  };

  const handleDeleteCinematicSnapshot = async (zine: ZineMetadata, snapshotId: string) => {
    const nextBookmarks = removeCinematicSnapshot(
      zine.mediaBindings?.cinematicBookmarks,
      snapshotId
    );
    const updatedZine: ZineMetadata = {
      ...zine,
      userId: zine.userId || uid,
      mediaBindings: {
        ...zine.mediaBindings,
        cinematicBookmarks: nextBookmarks,
      },
    };
    saveZineLocally(updatedZine, uid);
    setSalonZines((prev) => prev.map((z) => (z.id === updatedZine.id ? updatedZine : z)));
    await saveCompleteIssue(updatedZine).catch(() => undefined);
    showNotice('Removed frame bookmark from edition session.');
  };

  const handleSaveDirectedTrailer = async (
    cut: RenderedTrailerCut,
    opts?: { enableLivingCover?: boolean }
  ) => {
    if (!activeTrailerDirector) return;
    const targetZine = activeTrailerDirector.zine;
    const livingCoverEnabled = opts?.enableLivingCover ?? true;
    const persistedUrl =
      cut.publicVideoUrl ||
      (cut.rawVideoUrl.startsWith('data:') && cut.interactionId
        ? `/api/gemini/zine-trailer/${encodeURIComponent(cut.interactionId)}/media`
        : cut.rawVideoUrl);

    const isRealEdition = salonZines.some((z) => z.id === targetZine.id);
    if (isRealEdition) {
      const updatedZine: ZineMetadata = {
        ...targetZine,
        userId: targetZine.userId || uid,
        mediaBindings: {
          ...targetZine.mediaBindings,
          trailerOrAudioUrl: persistedUrl,
          posterAspectRatio: cut.aspectRatio,
          livingCoverEnabled,
        },
      };
      saveZineLocally(updatedZine, uid);
      setSalonZines((prev) => prev.map((z) => (z.id === updatedZine.id ? updatedZine : z)));
      await saveCompleteIssue(updatedZine).catch(() => undefined);
    }

    if (activeTrailerDirector.storyboardId) {
      const existingBoard = salonStoryboards.find(
        (b) => b.id === activeTrailerDirector.storyboardId
      );
      if (existingBoard) {
        const updatedBoards = await saveSalonStoryboard(uid, {
          ...existingBoard,
          trailerUrl: persistedUrl,
          trailerAspectRatio: cut.aspectRatio,
          trailerLabel: `${cut.label} (${cut.duration})`,
        });
        setSalonStoryboards(updatedBoards);
      }
    }

    showNotice(
      isRealEdition
        ? `Saved ${cut.label} (${cut.duration}) to “${targetZine.title || 'Edition'}” in the Trailers Suite.`
        : `Attached ${cut.label} (${cut.duration}) to your storyboard in the Vault.`
    );
  };

  const handleSendChat = async (promptOverride?: string) => {
    const textToSend = promptOverride || chatInput;
    if (!textToSend.trim()) {
      setChatValidationError('Please enter a message for Mimi before sending.');
      return;
    }
    setChatValidationError(null);
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      text: textToSend.trim(),
      timestamp: Date.now(),
    };
    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    if (!promptOverride) setChatInput('');
    setIsSendingChat(true);

    try {
      const res = await sendSalonChatMessage({
        messages: updatedHistory,
        mode: chatMode,
        useSearch,
        useMaps,
      });
      const replyMsg: ChatMessage = {
        id: `msg_${Date.now() + 1}`,
        role: 'model',
        text: res.reply,
        timestamp: Date.now(),
        modelUsed: res.model,
        groundingSources: res.groundingSources,
      };
      setMessages((prev) => [...prev, replyMsg]);
    } catch {
      setChatValidationError(
        'Mimi could not reply. Your authored input has been retained below so you can retry or copy it into Studio.'
      );
      setChatInput(textToSend);
    } finally {
      setIsSendingChat(false);
    }
  };

  const playPcm24kChunk = (base64Pcm: string) => {
    if (!outputAudioCtxRef.current) {
      outputAudioCtxRef.current = new (window.AudioContext ||
        (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    const ctx = outputAudioCtxRef.current;
    const binary = atob(base64Pcm);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const int16 = new Int16Array(bytes.buffer);
    const audioBuffer = ctx.createBuffer(1, int16.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < int16.length; i++) {
      channelData[i] = int16[i] / 32768.0;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    const startTime = Math.max(ctx.currentTime, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;
  };

  const stopLiveSession = () => {
    wsRef.current?.close();
    wsRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    inputAudioCtxRef.current?.close().catch(() => {});
    inputAudioCtxRef.current = null;
    setIsLiveActive(false);
    setLiveStatus('Standby');
  };

  const startLiveSession = async () => {
    if (isLiveActive) {
      stopLiveSession();
      return;
    }
    try {
      setLiveStatus('Authorizing live session...');
      const { ticket } = await requestRealtimeWsTicket({ targetPath: '/live' });
      setLiveStatus('Connecting...');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/live?ticket=${encodeURIComponent(ticket)}`
      );
      wsRef.current = ws;

      ws.onopen = async () => {
        setIsLiveActive(true);
        setLiveStatus('Live · 16kHz / 24kHz');
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          micStreamRef.current = stream;
          const inputCtx = new (window.AudioContext ||
            (window as any).webkitAudioContext)({ sampleRate: 16000 });
          inputAudioCtxRef.current = inputCtx;
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          source.connect(processor);
          processor.connect(inputCtx.destination);
          processor.onaudioprocess = (e) => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              const base64 = floatTo16BitPCMBase64(e.inputBuffer.getChannelData(0));
              wsRef.current.send(JSON.stringify({ audio: base64 }));
            }
          };
        } catch {
          setLiveStatus('Connected · Audio Playback');
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.audio) {
            playPcm24kChunk(msg.audio);
          }
          if (msg.outputTranscript) {
            setLiveTranscripts((prev) => [...prev.slice(-6), `Mimi: ${msg.outputTranscript}`]);
          }
          if (msg.inputTranscript) {
            setLiveTranscripts((prev) => [...prev.slice(-6), `You: ${msg.inputTranscript}`]);
          }
          if (msg.interrupted) {
            nextStartTimeRef.current = 0;
          }
        } catch {}
      };

      ws.onclose = () => {
        setIsLiveActive(false);
        setLiveStatus('Standby');
      };
    } catch (e: any) {
      setLiveStatus(e.message || 'Could not open Live Voice channel');
    }
  };

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, []);

  const handleGenerateVideo = async () => {
    if (!videoPrompt.trim()) {
      setVideoStatusMsg('Please provide a video prompt.');
      return;
    }
    setIsGeneratingVideo(true);
    setVideoStatusMsg(null);
    try {
      const url = await generateEditorialVideo({
        prompt: videoPrompt,
        imageBase64: videoPhotoBase64 || undefined,
        aspectRatio: videoRatio,
      });
      setGeneratedVideoUrl(url);
      showNotice('Cinematic video synthesized successfully.');
    } catch (e: any) {
      setVideoStatusMsg(e.message || 'Video synthesis unavailable right now.');
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  const handleGenerateMusic = async () => {
    if (!musicPrompt.trim()) {
      setMusicStatusMsg('Please provide a music prompt.');
      return;
    }
    setIsGeneratingMusic(true);
    setMusicStatusMsg(null);
    try {
      const res = await generateAmbientMusic({
        prompt: musicPrompt,
        durationType: musicDuration,
      });
      setGeneratedMusicUrl(res.audioDataUrl);
      setGeneratedLyrics(res.lyrics || '');
      showNotice('Exhibition soundscape generated successfully.');
    } catch (e: any) {
      setMusicStatusMsg(e.message || 'Music generation unavailable right now.');
    } finally {
      setIsGeneratingMusic(false);
    }
  };

  const handleExportToStudio = (text: string) => {
    try {
      localStorage.setItem('mimi_pending_studio_prompt', text);
      window.dispatchEvent(
        new CustomEvent('mimi:bridge-to-studio', {
          detail: { promptText: text },
        })
      );
      showNotice('Exported prompt to Studio worktable.');
    } catch {
      showNotice('Could not export to Studio.');
    }
  };

  const handlePinToPocket = async (
    item: { type: string; title: string; url?: string; description?: string },
    messageId?: string
  ) => {
    try {
      await saveCompletePocketItem(uid, buildSalonPocketItem(uid, item));
      setSessionPinnedCount((count) => count + 1);
      if (messageId) {
        setPinnedMessageIds((prev) => ({ ...prev, [messageId]: true }));
      }
      showNotice(
        item.url
          ? 'Saved a media reference to your Pocket (private · proposed). Linked media depends on source availability.'
          : `Saved “${item.title}” to your Pocket (private · proposed).`
      );
    } catch (error) {
      showNotice(
        error instanceof Error
          ? error.message
          : 'Pocket could not save this artifact. Keep this session open and retry.'
      );
    }
  };

  const salonBoundary = describeSalonSessionBoundary({
    pinnedCount: sessionPinnedCount,
    isLiveActive,
    liveStatus,
  });

  const workspaceMeta: Record<SalonWorkspaceMode, { heading: string; subtitle: string }> = {
    dialogue: {
      heading: 'Editorial Dialogue & Critique',
      subtitle: 'Session-local conversation · Pin excerpts to Pocket to keep them',
    },
    trailers_suite: {
      heading: 'Trailers Screening Suite',
      subtitle: 'Screen edition trailers, toggle living covers, and direct new cuts',
    },
    storyboards: {
      heading: 'Storyboard Vault',
      subtitle: 'Store shot-by-shot visual blueprints synced across your archive',
    },
    matrix_correlation: {
      heading: 'Specimen Matrix & Correlation',
      subtitle: 'Correlate Dolls and archive specimens across editorial axes',
    },
    standalone_image: {
      heading: 'Standalone Plate Studio',
      subtitle: 'Synthesize single plates from Salon dialogue or archive references',
    },
  };

  const activeWorkspaceCopy = workspaceMeta[salonWorkspaceMode];

  const WORKSPACE_TABS: Array<{
    id: SalonWorkspaceMode;
    label: string;
    mobileLabel: string;
    testId?: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'dialogue',
      label: 'Dialogue',
      mobileLabel: 'Dialogue',
      testId: 'salon-dialogue-tab',
      icon: <MessageSquare size={13} />,
    },
    {
      id: 'trailers_suite',
      label: 'Trailers Suite',
      mobileLabel: 'Trailers',
      testId: 'salon-trailers-suite-tab',
      icon: <Film size={13} />,
      count: trailerCount > 0 ? trailerCount : undefined,
    },
    {
      id: 'storyboards',
      label: 'Storyboards',
      mobileLabel: 'Storyboards',
      testId: 'salon-storyboards-tab',
      icon: <Clapperboard size={13} />,
      count: salonStoryboards.length > 0 ? salonStoryboards.length : undefined,
    },
    {
      id: 'matrix_correlation',
      label: 'Matrix & Correlation',
      mobileLabel: 'Matrix',
      testId: 'salon-matrix-correlation-tab',
      icon: <Grid3X3 size={13} />,
    },
    {
      id: 'standalone_image',
      label: 'Standalone Plate',
      mobileLabel: 'Plate',
      testId: 'salon-standalone-image-tab',
      icon: <ImageIcon size={13} />,
    },
  ];

  return (
    <ChamberInterior
      chamber="salon"
      className="w-full max-w-7xl mx-auto px-3.5 sm:px-8 md:px-12 pt-4 sm:pt-10 pb-28 sm:pb-16 space-y-5 sm:space-y-8 overflow-x-clip"
    >
      {/* Editorial Chamber Header — Mobile-First Clarity & Clean Metadata */}
      <header className="border-b border-nous-border pb-5 sm:pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
        <div className="space-y-1.5 sm:space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            <span>Chamber 08</span>
            <span aria-hidden="true">·</span>
            <span>Curatorial Salon &amp; Trailers Suite</span>
          </div>
          <h1 className="font-serif italic text-3xl sm:text-5xl text-nous-text tracking-tight text-balance leading-[1.08]">
            The Curatorial Salon.
          </h1>
          <p className="font-sans text-xs sm:text-sm text-nous-subtle max-w-2xl leading-relaxed">
            Critique drafts with Mimi, screen and direct zine trailers, and store shot-by-shot storyboards in one mobile-ready curatorial suite.
          </p>
        </div>

        {/* Truthful Session & Vault Scope Notice (Unboxed on Mobile, Subtle Card on Desktop) */}
        <div
          data-testid="salon-session-status"
          className="pt-3 border-t border-nous-border/60 lg:pt-3.5 lg:px-4 lg:py-3.5 lg:rounded-2xl lg:border lg:border-nous-border lg:bg-nous-surface lg:max-w-sm space-y-1 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.16em]">
            <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
              {salonBoundary.sessionScopeLabel}
            </span>
            <span className="text-nous-subtle tabular-nums">
              {salonBoundary.pinnedCountLabel} · {salonStoryboards.length}{' '}
              {salonStoryboards.length === 1 ? 'board' : 'boards'}
            </span>
          </div>
          <p className="font-sans text-[11.5px] text-nous-subtle leading-relaxed">
            {salonBoundary.preservationHint} Storyboards &amp; edition trailers save durably to your archive.
          </p>
        </div>
      </header>

      {/* Always-Visible Stoppable Live Recording Banner */}
      {isLiveActive && salonBoundary.liveRecordingBannerLabel && (
        <div
          data-testid="salon-live-recording-banner"
          role="status"
          aria-live="assertive"
          className="px-4 sm:px-5 py-3 rounded-2xl bg-red-600/10 border border-red-500/50 text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 font-mono text-xs uppercase tracking-wider min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
            <span className="truncate">{salonBoundary.liveRecordingBannerLabel}</span>
          </div>
          <button
            type="button"
            onClick={stopLiveSession}
            className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer"
          >
            <PhoneOff size={13} />
            <span>Stop Voice Recording</span>
          </button>
        </div>
      )}

      {salonStatusNotice && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[#E6F7F0] dark:bg-emerald-950/70 border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 text-xs flex items-center justify-between gap-3"
        >
          <span className="leading-relaxed">{salonStatusNotice}</span>
          <button
            type="button"
            aria-label="Dismiss status notice"
            onClick={() => setSalonStatusNotice(null)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Primary Workspace Rail (Mobile Touch-Scrollable Single Row) */}
      <nav
        role="tablist"
        aria-label="Curatorial Salon workspace mode"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-nous-panel border border-nous-border/80 overflow-x-auto no-scrollbar -mx-0.5"
      >
        {WORKSPACE_TABS.map((tab) => {
          const active = salonWorkspaceMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-testid={tab.testId}
              aria-selected={active}
              onClick={() => setSalonWorkspaceMode(tab.id)}
              className={`min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-nous-text text-nous-base shadow-xs'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {tab.icon}
              <span className="sm:hidden">{tab.mobileLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="font-mono text-[10.5px] opacity-75 tabular-nums">
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main Responsive Two-Column Salon Spread */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-start">
        {/* Left 8 Cols: Active Salon Workspace */}
        <section
          aria-label={activeWorkspaceCopy.heading}
          className={`lg:col-span-8 min-w-0 border border-nous-border/80 bg-nous-surface paper-card rounded-3xl flex flex-col shadow-sm overflow-hidden ${
            salonWorkspaceMode === 'dialogue'
              ? 'h-[min(78dvh,640px)] sm:h-[700px]'
              : 'min-h-[520px] lg:min-h-[700px]'
          }`}
        >
          {/* Active Workspace Header */}
          <div className="px-4 py-3.5 sm:p-5 border-b border-nous-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-nous-panel">
            <div className="min-w-0">
              <h2 className="font-serif text-xl sm:text-2xl italic text-nous-text leading-tight">
                {activeWorkspaceCopy.heading}
              </h2>
              <p className="font-sans text-xs text-nous-subtle mt-0.5 leading-relaxed">
                {activeWorkspaceCopy.subtitle}
              </p>
            </div>

            {salonWorkspaceMode === 'dialogue' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {(
                  [
                    { id: 'fast', label: 'Fast' },
                    { id: 'general', label: 'Balanced' },
                    { id: 'deep', label: 'Deep' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={chatMode === m.id}
                    onClick={() => setChatMode(m.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      chatMode === m.id
                        ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                        : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {salonWorkspaceMode === 'trailers_suite' || salonWorkspaceMode === 'storyboards' ? (
            <div className="flex-1 min-w-0">
              <SalonTrailerStoryboardSuite
                uid={uid}
                mode={salonWorkspaceMode === 'trailers_suite' ? 'trailers' : 'storyboards'}
                zines={salonZines}
                isLoadingZines={isLoadingZines}
                storyboards={salonStoryboards}
                archiveCatalog={salonArchiveCatalog}
                onSaveStoryboard={handleSaveSalonStoryboard}
                onDeleteStoryboard={handleDeleteSalonStoryboard}
                onOpenTrailerDirector={(zine, seed, storyboardId) =>
                  setActiveTrailerDirector({ zine, seed, storyboardId })
                }
                onToggleLivingCover={handleToggleZineLivingCover}
                onSaveCinematicSnapshot={handleSaveCinematicSnapshot}
                onDeleteCinematicSnapshot={handleDeleteCinematicSnapshot}
                onSwitchMode={(next) =>
                  setSalonWorkspaceMode(next === 'trailers' ? 'trailers_suite' : 'storyboards')
                }
                onCritiqueInDialogue={(promptText) => {
                  setSalonWorkspaceMode('dialogue');
                  void handleSendChat(promptText);
                }}
                onExportToStudio={handleExportToStudio}
                onNotify={showNotice}
              />
            </div>
          ) : salonWorkspaceMode === 'matrix_correlation' ? (
            <div className="p-3.5 sm:p-5 flex-1 min-w-0">
              <SpecimenMatrixCorrelationPanel
                catalog={salonArchiveCatalog}
                dolls={salonDolls}
                isLoadingArchive={isLoadingSalonArchive}
                onRefreshArchive={() => void refreshSalonArchive(true)}
                layout="standalone"
                testId="salon-matrix-correlation-workbench"
                onCritiqueInSalon={(brief) => {
                  setSalonWorkspaceMode('dialogue');
                  void handleSendChat(brief);
                }}
                onSynthesizeCorrelated={(items, brief) => {
                  setStandaloneBindingsSeed(items);
                  setStandaloneBindingsVersion((v) => v + 1);
                  setStandaloneCorrelationBrief(brief);
                  setStandalonePromptSeed(brief);
                  setSalonWorkspaceMode('standalone_image');
                }}
              />
            </div>
          ) : salonWorkspaceMode === 'standalone_image' ? (
            <div className="p-3.5 sm:p-5 flex-1 min-w-0">
              <StandaloneImageStudio
                uid={uid}
                variant="salon"
                externalPrompt={standalonePromptSeed}
                externalBindings={standaloneBindingsSeed}
                externalBindingsVersion={standaloneBindingsVersion}
                externalCorrelationBrief={standaloneCorrelationBrief}
                onCritiqueInSalon={(brief) => {
                  setSalonWorkspaceMode('dialogue');
                  void handleSendChat(brief);
                }}
                onSavedToPocket={() => {
                  showNotice('Standalone plate saved to Pocket archive.');
                }}
              />
            </div>
          ) : (
            <>
              {/* Grounding Bar */}
              <div className="px-4 sm:px-5 py-2 border-b border-nous-border bg-nous-base flex items-center gap-2 overflow-x-auto no-scrollbar text-xs font-sans">
                <span className="font-mono text-[10px] text-nous-subtle uppercase tracking-wider shrink-0">
                  Grounding
                </span>
                <button
                  type="button"
                  aria-pressed={useSearch}
                  onClick={() => {
                    setUseSearch(!useSearch);
                    if (!useSearch) setUseMaps(false);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    useSearch
                      ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                      : 'border-nous-border text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <Globe size={12} />
                  <span>Google Search</span>
                </button>
                <button
                  type="button"
                  aria-pressed={useMaps}
                  onClick={() => {
                    setUseMaps(!useMaps);
                    if (!useMaps) setUseSearch(false);
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    useMaps
                      ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                      : 'border-nous-border text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  <MapPin size={12} />
                  <span>Google Maps</span>
                </button>
              </div>

              {/* Preset Curatorial Prompt Strip */}
              <div className="px-4 sm:px-5 py-2.5 border-b border-nous-border bg-nous-panel/50 overflow-x-auto no-scrollbar flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle shrink-0">
                  Prompts
                </span>
                {PRESET_CURATORIAL_PROMPTS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendChat(preset.prompt)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base font-serif italic text-xs text-nous-text hover:border-[#0D7A53] hover:text-[#0D7A53] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {preset.title}
                  </button>
                ))}
              </div>

              {/* Scrollable Message Thread */}
              <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-6 space-y-5 min-w-0">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col min-w-0 ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-sans text-nous-subtle mb-1">
                      <span>{msg.role === 'user' ? 'You' : 'Mimi Curator'}</span>
                      {msg.modelUsed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[11px]">{msg.modelUsed}</span>
                        </>
                      )}
                    </div>
                    <div
                      className={`max-w-[92%] sm:max-w-xl p-3.5 sm:p-4 rounded-2xl border min-w-0 break-words ${
                        msg.role === 'user'
                          ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                          : 'bg-nous-base text-nous-text border-nous-border'
                      }`}
                    >
                      <p className="font-serif text-[15px] sm:text-base leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>

                      {/* Quick Actions on Model Messages */}
                      {msg.role === 'model' && (
                        <div className="mt-3 pt-2.5 border-t border-nous-border/50 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <button
                              type="button"
                              onClick={() => handleExportToStudio(msg.text)}
                              className="min-h-[40px] text-xs font-medium text-[#0D7A53] dark:text-emerald-300 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <ArrowRight size={12} />
                              <span>Studio</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setStandalonePromptSeed(msg.text.slice(0, 600));
                                setSalonWorkspaceMode('standalone_image');
                              }}
                              className="min-h-[40px] text-xs font-medium text-nous-text hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <ImageIcon size={12} />
                              <span>Plate</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handlePinToPocket(
                                {
                                  type: 'zine_card',
                                  title: 'Curatorial Salon Insight',
                                  description: msg.text,
                                },
                                msg.id
                              )
                            }
                            className={`min-h-[40px] text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                              pinnedMessageIds[msg.id]
                                ? 'text-[#0D7A53] dark:text-emerald-300'
                                : 'text-nous-subtle hover:text-nous-text'
                            }`}
                          >
                            {pinnedMessageIds[msg.id] ? (
                              <Check size={12} />
                            ) : (
                              <BookmarkPlus size={12} />
                            )}
                            <span>{pinnedMessageIds[msg.id] ? 'Pinned' : 'Pin'}</span>
                          </button>
                        </div>
                      )}

                      {msg.groundingSources && msg.groundingSources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-nous-border/40 space-y-1">
                          {msg.groundingSources.map((s, idx) => (
                            <a
                              key={idx}
                              href={s.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-sans underline flex items-center gap-1 break-all"
                            >
                              <span>{s.title}</span>
                              <ExternalLink size={10} className="shrink-0" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Mobile-Safe Chat Input Composer */}
              <div className="p-3 sm:p-4 border-t border-nous-border bg-nous-panel space-y-2">
                {chatValidationError && (
                  <p className="text-xs text-red-600 font-sans">{chatValidationError}</p>
                )}
                <div className="flex items-center gap-2 min-w-0">
                  <label htmlFor="salon-chat-input" className="sr-only">
                    Ask Mimi a curatorial question
                  </label>
                  <input
                    id="salon-chat-input"
                    type="text"
                    value={chatInput}
                    onChange={(e) => {
                      setChatInput(e.target.value);
                      setChatValidationError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendChat();
                    }}
                    placeholder="Ask Mimi to critique a spread or trailer..."
                    className="flex-1 min-w-0 min-h-[44px] bg-nous-base border border-nous-border rounded-2xl px-3.5 sm:px-4 py-2.5 font-serif text-base text-nous-text focus:outline-none focus:border-[#0D7A53]"
                  />
                  <button
                    type="button"
                    onClick={() => handleSendChat()}
                    disabled={isSendingChat}
                    className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-2xl bg-[#0D7A53] text-white font-sans text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-[#0A6242] transition-colors cursor-pointer"
                  >
                    {isSendingChat ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    <span>Send</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right 4 Cols: Salon Instruments Rail */}
        <aside className="lg:col-span-4 min-w-0">
          <ChamberInstruments
            label={
              isLiveActive
                ? 'Voice session active · tap to manage instruments'
                : 'Salon instruments'
            }
            subtitle="Trailers, storyboards, live voice, video & sound"
            meta={`${trailerCount} reels · ${salonStoryboards.length} boards`}
            compact
          >
            {/* 0. Trailers Suite & Storyboard Vault Quick Launch */}
            <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                  Trailers &amp; Storyboards
                </span>
                <h3 className="font-serif text-xl italic text-nous-text">
                  Cinema Screening &amp; Vault
                </h3>
                <p className="text-xs font-sans text-nous-subtle leading-relaxed">
                  Screen every zine trailer in one suite, store shot-by-shot storyboards, or jump to Matrix and Standalone Plate tools.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setSalonWorkspaceMode('trailers_suite')}
                  className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-[#0D7A53] hover:bg-[#0A6242] text-white text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Film size={14} />
                  <span>Open Trailers Suite ({trailerCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSalonWorkspaceMode('storyboards')}
                  className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-nous-text text-nous-base text-xs font-medium flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer"
                >
                  <Clapperboard size={14} />
                  <span>Open Storyboard Vault ({salonStoryboards.length})</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSalonWorkspaceMode('matrix_correlation')}
                    className="min-h-[44px] py-2 px-3 rounded-xl border border-nous-border bg-nous-base text-nous-text text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[#0D7A53] transition-colors cursor-pointer"
                  >
                    <Grid3X3 size={13} />
                    <span>Matrix</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalonWorkspaceMode('standalone_image')}
                    className="min-h-[44px] py-2 px-3 rounded-xl border border-nous-border bg-nous-base text-nous-text text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[#0D7A53] transition-colors cursor-pointer"
                  >
                    <ImageIcon size={13} />
                    <span>Plate Studio</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 1. Real-Time Voice Conversation */}
            <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.16em]">
                  <span className="text-[#0D7A53] dark:text-emerald-400 font-semibold">
                    Live Voice Session
                  </span>
                  <span className="text-nous-subtle">{liveStatus}</span>
                </div>
                <h3 className="font-serif text-xl sm:text-2xl italic text-nous-text">
                  Mimi Live Conversation
                </h3>
              </div>

              {liveTranscripts.length > 0 && (
                <div className="p-3 bg-nous-base rounded-2xl border border-nous-border text-xs font-serif space-y-1.5 max-h-32 overflow-y-auto">
                  {liveTranscripts.map((t, i) => (
                    <p key={i} className="break-words">
                      {t}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startLiveSession}
                  className={`min-h-[44px] flex-1 py-2.5 px-4 rounded-xl text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isLiveActive
                      ? 'bg-red-600 text-white'
                      : 'bg-[#0D7A53] text-white hover:bg-[#0A6242]'
                  }`}
                >
                  {isLiveActive ? <PhoneOff size={14} /> : <Radio size={14} />}
                  <span>{isLiveActive ? 'End Live Voice' : 'Start Live Voice'}</span>
                </button>

                {liveTranscripts.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handlePinToPocket({
                          type: 'zine_card',
                          title: 'Live Voice Salon Transcript',
                          description: liveTranscripts.join('\n'),
                        })
                      }
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium hover:border-[#0D7A53] text-nous-text flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookmarkPlus size={13} />
                      <span>Pin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportToStudio(liveTranscripts.join('\n'))}
                      title="Export live transcript to Studio"
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium hover:border-[#0D7A53] text-nous-text cursor-pointer"
                    >
                      Studio
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* 2. Quick Motion Clip Animator */}
            <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xs">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                  Quick Clip Animator
                </span>
                <h3 className="font-serif text-xl sm:text-2xl italic text-nous-text">
                  Cinematic Video Animator
                </h3>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="salon-video-prompt"
                  className="block text-xs font-medium text-nous-subtle"
                >
                  Motion &amp; Scene Prompt
                </label>
                <textarea
                  id="salon-video-prompt"
                  value={videoPrompt}
                  onChange={(e) => setVideoPrompt(e.target.value)}
                  rows={2}
                  className="w-full bg-nous-base border border-nous-border rounded-2xl p-3 font-serif text-base sm:text-sm text-nous-text focus:outline-none focus:border-[#0D7A53]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
                <div className="flex items-center gap-1.5">
                  {(['16:9', '9:16'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={videoRatio === r}
                      onClick={() => setVideoRatio(r)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border font-mono text-xs cursor-pointer ${
                        videoRatio === r
                          ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                          : 'border-nous-border text-nous-subtle'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => videoPhotoInputRef.current?.click()}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base flex items-center gap-1.5 text-xs text-nous-text hover:border-[#0D7A53] cursor-pointer"
                >
                  <Upload size={13} />
                  <span className="max-w-[120px] truncate">
                    {videoPhotoName ? videoPhotoName : 'Upload Photo'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleGenerateVideo}
                disabled={isGeneratingVideo}
                className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-nous-text text-nous-base text-xs font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                {isGeneratingVideo ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Film size={14} />
                )}
                <span>
                  {videoPhotoBase64 ? 'Animate Photo into Video' : 'Generate Motion Clip'}
                </span>
              </button>

              {videoStatusMsg && (
                <p role="alert" className="text-xs font-sans text-nous-subtle">
                  {videoStatusMsg}
                </p>
              )}
              {generatedVideoUrl && (
                <div className="space-y-2">
                  <video
                    src={generatedVideoUrl}
                    controls
                    playsInline
                    loop
                    muted
                    className="w-full max-h-48 rounded-2xl bg-black border border-nous-border object-cover"
                  />
                  <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                    {salonBoundary.mediaStorageNotice}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handlePinToPocket({
                        type: 'zine_card',
                        title: 'Curatorial Video Output',
                        url: generatedVideoUrl,
                        description: videoPrompt,
                      })
                    }
                    className="min-h-[44px] w-full py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BookmarkPlus size={13} />
                    <span>Save Video Reference to Pocket</span>
                  </button>
                </div>
              )}
              <input
                type="file"
                ref={videoPhotoInputRef}
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setVideoPhotoName(file.name);
                    const reader = new FileReader();
                    reader.onload = (ev) => setVideoPhotoBase64(ev.target?.result as string);
                    reader.readAsDataURL(file);
                  }
                }}
                className="hidden"
              />
            </div>

            {/* 3. Exhibition Soundscape Atelier */}
            <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xs">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                  Soundscape Atelier
                </span>
                <h3 className="font-serif text-xl sm:text-2xl italic text-nous-text">
                  Exhibition Music Score
                </h3>
              </div>

              <input
                type="text"
                aria-label="Music Generation Prompt"
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value)}
                className="w-full min-h-[44px] bg-nous-base border border-nous-border rounded-2xl px-3.5 py-2.5 font-serif text-base sm:text-sm text-nous-text focus:outline-none focus:border-[#0D7A53]"
              />

              <div className="grid grid-cols-2 gap-2 text-xs font-sans">
                <button
                  type="button"
                  aria-pressed={musicDuration === 'clip'}
                  onClick={() => setMusicDuration('clip')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                    musicDuration === 'clip'
                      ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                      : 'border-nous-border text-nous-subtle'
                  }`}
                >
                  30s Clip
                </button>
                <button
                  type="button"
                  aria-pressed={musicDuration === 'full'}
                  onClick={() => setMusicDuration('full')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                    musicDuration === 'full'
                      ? 'bg-[#0D7A53] text-white border-[#0D7A53]'
                      : 'border-nous-border text-nous-subtle'
                  }`}
                >
                  Full Track
                </button>
              </div>

              <button
                type="button"
                onClick={handleGenerateMusic}
                disabled={isGeneratingMusic}
                className="min-h-[44px] w-full py-2.5 px-4 rounded-xl bg-nous-text text-nous-base text-xs font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                {isGeneratingMusic ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Music size={14} />
                )}
                <span>Generate Music Track</span>
              </button>

              {musicStatusMsg && (
                <p role="alert" className="text-xs font-sans text-nous-subtle">
                  {musicStatusMsg}
                </p>
              )}
              {generatedMusicUrl && (
                <div className="space-y-3">
                  <audio src={generatedMusicUrl} controls className="w-full h-10 rounded-xl" />
                  {generatedLyrics && (
                    <p className="font-serif italic text-xs text-nous-subtle bg-nous-base p-3 rounded-xl border border-nous-border">
                      {generatedLyrics}
                    </p>
                  )}
                  <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                    {salonBoundary.mediaStorageNotice}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      handlePinToPocket({
                        type: 'zine_card',
                        title: 'Exhibition Soundscape',
                        url: generatedMusicUrl,
                        description: musicPrompt,
                      })
                    }
                    className="min-h-[44px] w-full py-2 rounded-xl border border-nous-border bg-nous-base text-xs font-medium text-nous-text hover:border-[#0D7A53] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BookmarkPlus size={13} />
                    <span>Save Track Reference to Pocket</span>
                  </button>
                </div>
              )}
            </div>
          </ChamberInstruments>
        </aside>
      </div>

      {/* Salon Trailer Director Modal (Launched from Trailers Suite or Storyboard Vault) */}
      {activeTrailerDirector && (
        <ZineTrailerModal
          isOpen={Boolean(activeTrailerDirector)}
          onClose={() => setActiveTrailerDirector(null)}
          zine={activeTrailerDirector.zine}
          initialStoryboard={activeTrailerDirector.seed || null}
          onSaveTrailer={(cut, opts) => {
            void handleSaveDirectedTrailer(cut, opts);
          }}
        />
      )}
    </ChamberInterior>
  );
};
