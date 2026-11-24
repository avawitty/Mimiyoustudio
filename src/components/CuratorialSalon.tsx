import { ChamberInterior, ChamberInstruments } from './ChamberInterior';
import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import {
  sendSalonChatMessage,
  generateEditorialVideo,
  generateAmbientMusic,
} from '../services/geminiService';
import { saveCompletePocketItem } from '../services/workspaceRecords';
import { useUser } from '../contexts/UserContext';
import { buildSalonPocketItem } from '../utils/salonArtifact';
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
  Sparkles,
  BookmarkPlus,
  ArrowRight,
  Sliders,
  Volume2,
  VolumeX,
  Layers,
  Compass,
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
    prompt: 'Suggest museum-grade architectural lighting specifications for a brutalist concrete gallery showcasing minimalist linen sculptures.',
  },
  {
    title: 'Spatial & Materiality Dialectic',
    prompt: 'Analyze the tension between raw travertine stone and polished stainless steel in contemporary gallery curation.',
  },
  {
    title: 'Monograph Spread Critique',
    prompt: 'How can we rebalance negative space and typography on Act II plates to achieve a more cinematic rhythm?',
  },
  {
    title: 'Archival Provenance Trace',
    prompt: 'Trace the genealogical lineage of 2014 Tumblr minimalism and its evolution into modern sovereign digital zines.',
  },
];

export const CuratorialSalon: React.FC = () => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';
  // Multi-turn Chatbot State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg_welcome',
      role: 'model',
      text: 'Welcome to the Curatorial Salon. Bring me a rough draft, a visual reference, or an architectural question. How shall we structure your next issue?',
      timestamp: Date.now(),
      modelUsed: 'Institutional welcome · not generated',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatMode, setChatMode] = useState<'fast' | 'general' | 'deep'>('general');
  const [useSearch, setUseSearch] = useState(false);
  const [useMaps, setUseMaps] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatValidationError, setChatValidationError] = useState<string | null>(null);
  const [salonStatusNotice, setSalonStatusNotice] = useState<string | null>(null);

  // Live API Voice Conversation State (gemini-3.8-live)
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string>('Standby');
  const [liveTranscripts, setLiveTranscripts] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  // Ambient Soundscape Mixer State
  const [ambientActive, setAmbientActive] = useState(false);
  const [ambientVolume, setAmbientVolume] = useState(0.4);
  const [ambientLayer, setAmbientLayer] = useState<'rain' | 'vinyl' | 'cello'>('rain');

  // Video Generation & Photo-to-Video Studio State (gemini-omni-1.1-flash)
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

  // Music Studio State (lyria-3-clip-preview / lyria-3-pro-preview)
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
    setTimeout(() => setSalonStatusNotice(null), 4000);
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
      setChatValidationError('Mimi could not reply. Your message remains in this session; retry when the provider is available, or copy it into Studio.');
      if (!promptOverride) setChatInput(textToSend);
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
      setLiveStatus('Connecting to Gemini 3.8 Live...');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
      wsRef.current = ws;

      ws.onopen = async () => {
        setIsLiveActive(true);
        setLiveStatus('Live Session Active (16kHz In / 24kHz Out)');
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
          setLiveStatus('Connected (Text / Audio Playback Ready)');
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
      setVideoStatusMsg(e.message || 'Omni Flash video synthesis unavailable right now.');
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
      setMusicStatusMsg(e.message || 'Lyria music generation unavailable right now.');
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

  const handlePinToPocket = async (item: { type: string; title: string; url?: string; description?: string }) => {
    try {
      await saveCompletePocketItem(uid, buildSalonPocketItem(uid, item));
      showNotice(item.url ? 'Saved a media reference to your Pocket. Linked media depends on source availability.' : `Saved “${item.title}” to your Pocket.`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Pocket could not save this artifact. Keep this session open and retry.');
    }
  };

  return (
    <ChamberInterior chamber="salon" className="w-full max-w-7xl mx-auto px-4 sm:px-8 md:px-12 pt-6 sm:pt-10 pb-12 sm:pb-16 space-y-8 sm:space-y-12">
      {/* Magazine Spread Grid Header */}
      <header className="border-b border-nous-border pb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-600 dark:text-emerald-400 font-bold">
            <Radio size={13} className="text-[#109E6C]" />
            <span>CHAMBER 08 · CURATORIAL SALON & MULTIMODAL ATELIER</span>
          </div>
          <h1 className="font-serif italic text-4xl sm:text-6xl text-nous-text tracking-tight">
            The Curatorial Salon.
          </h1>
          <p className="font-sans text-xs sm:text-sm text-nous-subtle max-w-2xl leading-relaxed">
            An editorial conversation with Mimi. Pin useful responses to Pocket before leaving; unpinned conversation remains in this session. Voice and generative media are optional instruments.
          </p>
        </div>

        {/* Ambient Soundscape Mixer Pill */}
        <div className="p-3 rounded-2xl border border-nous-border bg-nous-surface flex items-center gap-3 shadow-2xs self-start md:self-auto">
          <button
            type="button"
            onClick={() => setAmbientActive(!ambientActive)}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
              ambientActive ? 'bg-[#109E6C] text-white shadow-md' : 'bg-nous-base text-nous-subtle border border-nous-border'
            }`}
          >
            {ambientActive ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-4 font-mono text-[9px] uppercase tracking-wider text-nous-text">
              <span>SOUNDSCAPE MIXER</span>
              <span className="text-[#109E6C]">{ambientLayer.toUpperCase()}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAmbientLayer('rain')}
                className={`px-2 py-0.5 rounded font-mono text-[8px] uppercase ${ambientLayer === 'rain' ? 'bg-[#109E6C] text-white' : 'bg-nous-base text-nous-subtle'}`}
              >
                Rain
              </button>
              <button
                type="button"
                onClick={() => setAmbientLayer('vinyl')}
                className={`px-2 py-0.5 rounded font-mono text-[8px] uppercase ${ambientLayer === 'vinyl' ? 'bg-[#109E6C] text-white' : 'bg-nous-base text-nous-subtle'}`}
              >
                Vinyl
              </button>
              <button
                type="button"
                onClick={() => setAmbientLayer('cello')}
                className={`px-2 py-0.5 rounded font-mono text-[8px] uppercase ${ambientLayer === 'cello' ? 'bg-[#109E6C] text-white' : 'bg-nous-base text-nous-subtle'}`}
              >
                Cello
              </button>
            </div>
          </div>
        </div>
      </header>

      {salonStatusNotice && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-[#E6F7F0] dark:bg-emerald-950/70 border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 font-mono text-xs uppercase tracking-wider flex items-center justify-between"
        >
          <span>{salonStatusNotice}</span>
          <button type="button" onClick={() => setSalonStatusNotice(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Magazine Spread Grid */}
      <div className="grid lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left 7 Cols: Multi-Turn Gemini Chatbot & Preset Prompts */}
        <section aria-label="Editorial conversation" className="lg:col-span-8 border border-nous-border/80 bg-nous-surface paper-card rounded-3xl flex flex-col h-[700px] shadow-md overflow-hidden">
          <div className="p-5 border-b border-nous-border flex flex-wrap items-center justify-between gap-3 bg-nous-panel">
            <div>
              <h2 className="font-serif text-2xl italic text-nous-text">
                Editorial Dialogue & Critique
              </h2>
              <p className="font-sans text-xs text-nous-subtle">
                Multi-turn conversation with Mimi Curator
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'fast', label: 'Fast (Flash Lite)' },
                  { id: 'general', label: 'General (3.8 Flash)' },
                  { id: 'deep', label: 'Deep (4 Argon)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChatMode(m.id)}
                  className={`px-3 py-1.5 rounded-xl border text-[10px] font-mono uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
                    chatMode === m.id
                      ? 'bg-[#109E6C] text-white border-[#109E6C] shadow-xs'
                      : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grounding Bar */}
          <div className="px-5 py-2.5 border-b border-nous-border bg-nous-base flex items-center gap-3 text-xs font-sans">
            <span className="font-mono text-[10px] text-nous-subtle uppercase tracking-wider">Grounding:</span>
            <button
              type="button"
              onClick={() => {
                setUseSearch(!useSearch);
                if (!useSearch) setUseMaps(false);
              }}
              className={`px-3 py-1 rounded-lg border font-mono text-[10px] flex items-center gap-1.5 transition-colors ${
                useSearch
                  ? 'bg-[#109E6C] text-white border-[#109E6C]'
                  : 'border-nous-border text-nous-subtle'
              }`}
            >
              <Globe size={11} />
              <span>Google Search</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUseMaps(!useMaps);
                if (!useMaps) setUseSearch(false);
              }}
              className={`px-3 py-1 rounded-lg border font-mono text-[10px] flex items-center gap-1.5 transition-colors ${
                useMaps
                  ? 'bg-[#109E6C] text-white border-[#109E6C]'
                  : 'border-nous-border text-nous-subtle'
              }`}
            >
              <MapPin size={11} />
              <span>Google Maps</span>
            </button>
          </div>

          {/* Preset Curatorial Prompt Cards Strip */}
          <div className="px-5 py-3 border-b border-nous-border bg-nous-panel/50 overflow-x-auto no-scrollbar flex items-center gap-2">
            <span className="font-mono text-[9px] uppercase tracking-widest text-nous-subtle shrink-0">
              PRESETS:
            </span>
            {PRESET_CURATORIAL_PROMPTS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendChat(preset.prompt)}
                className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base font-serif italic text-xs text-nous-text hover:border-[#109E6C] hover:text-[#0D7A53] transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
              >
                ✦ {preset.title}
              </button>
            ))}
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-sans text-nous-subtle mb-1">
                  <span>{msg.role === 'user' ? 'You' : 'Mimi Curator'}</span>
                  {msg.modelUsed && (
                    <>
                      <span>·</span>
                      <span className="font-mono">{msg.modelUsed}</span>
                    </>
                  )}
                </div>
                <div
                  className={`max-w-xl p-4 rounded-2xl border relative group ${
                    msg.role === 'user'
                      ? 'bg-[#109E6C] text-white border-[#109E6C]'
                      : 'bg-nous-base text-nous-text border-nous-border shadow-2xs'
                  }`}
                >
                  <p className="font-serif text-lg leading-relaxed whitespace-pre-wrap">
                    {msg.text}
                  </p>
                  
                  {/* Quick Actions on Model Messages */}
                  {msg.role === 'model' && (
                    <div className="mt-3 pt-3 border-t border-nous-border/50 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportToStudio(msg.text)}
                        className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowRight size={11} />
                        <span>Export to Studio Worktable</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePinToPocket({ type: 'zine_card', title: 'Curatorial Salon Insight', description: msg.text })}
                        className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle hover:text-nous-text flex items-center gap-1 cursor-pointer"
                      >
                        <BookmarkPlus size={11} />
                        <span>Pin to Pocket</span>
                      </button>
                    </div>
                  )}

                  {msg.groundingSources && msg.groundingSources.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-nous-border/40 space-y-1">
                      {msg.groundingSources.map((s, idx) => (
                        <a
                          key={idx}
                          href={s.uri}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-sans underline flex items-center gap-1"
                        >
                          <span>{s.title}</span>
                          <ExternalLink size={10} />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Chat Input */}
          <div className="p-4 border-t border-nous-border bg-nous-panel space-y-2">
            {chatValidationError && (
              <p className="text-xs text-red-600 font-sans">{chatValidationError}</p>
            )}
            <div className="flex gap-2">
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
                placeholder="Ask Mimi to critique a spread, suggest an exhibition theme..."
                className="flex-1 bg-nous-base border border-nous-border rounded-2xl px-4 py-3 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <button
                type="button"
                onClick={() => handleSendChat()}
                disabled={isSendingChat}
                className="px-6 py-3 rounded-2xl bg-[#109E6C] text-white font-sans text-xs uppercase tracking-widest flex items-center gap-2 whitespace-nowrap shrink-0 hover:bg-[#0D7A53] transition-colors cursor-pointer"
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
        </section>

        {/* Right 5 Cols: Live Voice API + Video & Music Atelier */}
        <aside className="lg:col-span-4 min-w-0">
          <ChamberInstruments label={isLiveActive ? "Voice session active · open Salon instruments to stop" : "Salon instruments · live voice, moving image & sound"}>
          {/* 1. Gemini 3.8 Live Real-Time Voice Conversation */}
          <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400 font-bold block">
                  REAL-TIME VOICE · GEMINI 3.8 LIVE
                </span>
                <h3 className="font-serif text-2xl italic text-nous-text">
                  Mimi Live Conversation
                </h3>
              </div>
              <span className="font-mono text-[10px] uppercase px-2.5 py-1 rounded-full bg-nous-base border border-nous-border text-nous-subtle">
                {liveStatus}
              </span>
            </div>

            {liveTranscripts.length > 0 && (
              <div className="p-3.5 bg-nous-base rounded-2xl border border-nous-border text-xs font-serif space-y-1.5 max-h-32 overflow-y-auto">
                {liveTranscripts.map((t, i) => (
                  <p key={i}>{t}</p>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={startLiveSession}
                className={`flex-1 py-3 px-4 rounded-2xl font-sans text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isLiveActive
                    ? 'bg-red-600 text-white shadow-md'
                    : 'bg-[#109E6C] text-white hover:bg-[#0D7A53]'
                }`}
              >
                {isLiveActive ? <PhoneOff size={14} /> : <Radio size={14} />}
                <span>
                  {isLiveActive ? 'End Live Voice' : 'Start Live Voice Session'}
                </span>
              </button>

              {liveTranscripts.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleExportToStudio(liveTranscripts.join('\n'))}
                  title="Export live transcript to Studio"
                  className="px-4 py-3 rounded-2xl border border-nous-border bg-nous-base font-mono text-xs hover:border-[#109E6C] text-nous-text cursor-pointer"
                >
                  Export
                </button>
              )}
            </div>
          </div>

          {/* 2. Omni Flash Video Generation & Photo Animation */}
          <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-6 space-y-4 shadow-xs">
            <div className="space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400 font-bold block">
                INTERACTIONS API · OMNI 1.1 FLASH
              </span>
              <h3 className="font-serif text-2xl italic text-nous-text">
                Cinematic Video Animator
              </h3>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="salon-video-prompt"
                className="block font-mono text-[10px] uppercase tracking-wider text-nous-subtle"
              >
                Motion & Scene Prompt
              </label>
              <textarea
                id="salon-video-prompt"
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                rows={2}
                className="w-full bg-nous-base border border-nous-border rounded-2xl p-3 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-sans">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-nous-subtle">RATIO:</span>
                {(['16:9', '9:16'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setVideoRatio(r)}
                    className={`px-3 py-1 rounded-lg border font-mono text-[10px] ${
                      videoRatio === r
                        ? 'bg-[#109E6C] text-white border-[#109E6C]'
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
                className="px-3 py-1.5 rounded-xl border border-nous-border bg-nous-base flex items-center gap-1.5 font-mono text-[10px] text-nous-text hover:border-[#109E6C]"
              >
                <Upload size={12} />
                <span>{videoPhotoName ? videoPhotoName.slice(0, 14) : 'Upload Photo'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleGenerateVideo}
              disabled={isGeneratingVideo}
              className="w-full py-3 px-4 rounded-2xl bg-nous-text text-nous-base font-sans text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isGeneratingVideo ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Film size={14} />
              )}
              <span>
                {videoPhotoBase64 ? 'Animate Photo into Video' : 'Generate Video from Text'}
              </span>
            </button>

            {videoStatusMsg && (
              <p className="text-xs font-sans text-nous-subtle">{videoStatusMsg}</p>
            )}
            {generatedVideoUrl && (
              <div className="space-y-2">
                <video
                  src={generatedVideoUrl}
                  controls
                  autoPlay
                  loop
                  muted
                  className="w-full max-h-48 rounded-2xl bg-black border border-nous-border object-cover"
                />
                <button
                  type="button"
                  onClick={() => handlePinToPocket({ type: 'zine_card', title: 'Curatorial Video Output', url: generatedVideoUrl, description: videoPrompt })}
                  className="w-full py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase text-nous-text hover:border-[#109E6C] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookmarkPlus size={12} />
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

          {/* 3. Lyria Music Studio */}
          <div className="border border-nous-border/80 bg-nous-surface paper-card rounded-3xl p-6 space-y-4 shadow-xs">
            <div className="space-y-1">
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-600 dark:text-emerald-400 font-bold block">
                SOUNDSCAPE ATELIER · LYRIA 3
              </span>
              <h3 className="font-serif text-2xl italic text-nous-text">
                Generate Exhibition Music
              </h3>
            </div>

            <input
              type="text"
              aria-label="Music Generation Prompt"
              value={musicPrompt}
              onChange={(e) => setMusicPrompt(e.target.value)}
              className="w-full bg-nous-base border border-nous-border rounded-2xl px-4 py-3 font-serif text-base text-nous-text focus:outline-none focus:border-[#109E6C]"
            />

            <div className="flex items-center gap-2 text-xs font-sans">
              <button
                type="button"
                onClick={() => setMusicDuration('clip')}
                className={`px-3 py-1.5 rounded-xl border font-mono text-[10px] ${
                  musicDuration === 'clip'
                    ? 'bg-[#109E6C] text-white border-[#109E6C]'
                    : 'border-nous-border text-nous-subtle'
                }`}
              >
                30s Clip
              </button>
              <button
                type="button"
                onClick={() => setMusicDuration('full')}
                className={`px-3 py-1.5 rounded-xl border font-mono text-[10px] ${
                  musicDuration === 'full'
                    ? 'bg-[#109E6C] text-white border-[#109E6C]'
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
              className="w-full py-3 px-4 rounded-2xl bg-nous-text text-nous-base font-sans text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
            >
              {isGeneratingMusic ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Music size={14} />
              )}
              <span>Generate Music Track</span>
            </button>

            {musicStatusMsg && (
              <p className="text-xs font-sans text-nous-subtle">{musicStatusMsg}</p>
            )}
            {generatedMusicUrl && (
              <div className="space-y-3">
                <audio src={generatedMusicUrl} controls className="w-full h-10 rounded-xl" />
                {generatedLyrics && (
                  <p className="font-serif italic text-xs text-nous-subtle bg-nous-base p-3 rounded-xl border border-nous-border">{generatedLyrics}</p>
                )}
                <button
                  type="button"
                  onClick={() => handlePinToPocket({ type: 'zine_card', title: 'Exhibition Soundscape', url: generatedMusicUrl, description: musicPrompt })}
                  className="w-full py-2 rounded-xl border border-nous-border bg-nous-base font-mono text-[10px] uppercase text-nous-text hover:border-[#109E6C] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <BookmarkPlus size={12} />
                  <span>Save Track Reference to Pocket</span>
                </button>
              </div>
            )}
          </div>
          </ChamberInstruments>
        </aside>
      </div>
    </ChamberInterior>
  );
};
